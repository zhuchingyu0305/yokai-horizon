import {migrateVillage} from '../systems/westmereSave.js';
import {bed,chair,inn,lots,lotPoint} from '../data/westmere.js';
import {lookoutQuest} from '../data/questGuidance.js';
import {QuestGuidance} from '../systems/QuestGuidance.js';
import {cameraConfig} from '../data/cameraConfig.js';
import {weaponPose} from '../data/weaponPose.js';
import {savedCharacter} from '../characters/config.js';
import {WorldClock} from '../systems/WorldClock.js';
import {VillageHUD} from '../ui/villageHUD.js';
import {Trading} from '../systems/Trading.js';
import {Provisions} from '../systems/Provisions.js';
import {Menus} from '../ui/menus.js';
import {FramePacer} from './frameRate.js';
import {RegionHUD} from '../ui/RegionHUD.js';
import {GraphicsSettings} from './graphicsSettings.js';
import {Soundscape} from '../audio/soundscape.js';
import {finishing} from '../environment/post.js';
import * as THREE from 'three';
import { crownvale } from '../data/crownvale.js';
import { createCrownvale } from '../world/createCrownvale.js';
import { createPlayer } from '../actors/createCharacter.js';
import { PlayerController } from '../systems/PlayerController.js';
import { CombatSystem } from '../systems/CombatSystem.js';
import { InteractionSystem } from '../systems/InteractionSystem.js';
import { QuestSystem } from '../systems/QuestSystem.js';
import { SaveSystem } from '../systems/SaveSystem.js';
import { FootstepEffects } from '../systems/FootstepEffects.js';
import { HUD } from '../ui/HUD.js';

import {waterWake} from '../environment/waterWake.js';
import {TouchControls} from '../touch/TouchControls.js';
import {returnsAt} from '../data/respawn.js';
export class Game {
  // Built in phases (await game.init(canvas,phase)) so the loading screen can report real progress.
  async init(canvas,phase=async()=>{}){
    await phase('renderer');
    this.canvas=canvas;this.scene=new THREE.Scene();this.camera=new THREE.PerspectiveCamera(54,1,.1,560);
    THREE.Texture.DEFAULT_ANISOTROPY=16;// every texture made from here on (three clamps to the GPU maximum): sharp at grazing angles
    this.renderer=new THREE.WebGLRenderer({canvas,antialias:true});this.renderer.setPixelRatio(Math.min(devicePixelRatio,2));this.renderer.shadowMap.enabled=true;this.renderer.shadowMap.type=THREE.PCFShadowMap;this.renderer.outputColorSpace=THREE.SRGBColorSpace;this.renderer.toneMapping=THREE.NeutralToneMapping;this.renderer.toneMappingExposure=1.3;
    this.hud=new HUD();this.saved=migrateVillage(SaveSystem.load()||{});this.clock=new WorldClock(this.saved.time);this.villageHUD=new VillageHUD();await phase('world');this.world=await createCrownvale(this.scene);this.hero=savedCharacter(this.saved);this.player=createPlayer(this.hero);this.scene.add(this.player.root);const px=this.saved.position?.x??crownvale.playerStart.x,pz=this.saved.position?.z??crownvale.playerStart.z;this.player.root.position.set(px,this.world.sampleHeight(px,pz),pz);this.effects=new FootstepEffects(this.scene);
    this.world.collision.body(this.player.root);this.controller=new PlayerController(this.player.root,this.camera,canvas,crownvale.bounds,this.world.sampleHeight,this.world.collision);if(Number.isFinite(this.saved.position?.y))this.player.root.position.y=Math.max(this.player.root.position.y,this.saved.position.y);this.controller.safety.restore(this.saved.indoorBuilding,this.saved.safeOutdoor);this.controller.followCamera.interior=this.world.interior;this.controller.yaw=this.saved.yaw??0;this.controller.resetPresentation();this.health=this.saved.health??100;this.inventory={crowns:this.saved.crowns??0,iron:this.saved.iron??0,herbs:this.saved.herbs??0};this.discovered=new Set(this.saved.discovered||['westmere']);this.outlookClaimed=!!this.saved.outlookClaimed;this.openedChest=!!this.saved.openedChest;this.gatheredHerb=!!this.saved.gatheredHerb;this.leverPulled=!!this.saved.leverPulled;this.puzzleIndex=this.saved.puzzleIndex??0;// Defeated encounters: id → clock hour of the defeat (respawn.js says when each kind returns).
    // Older saves stored bare ids: those count as defeated now.
    this.defeated=new Map((this.saved.defeated||[]).map(e=>typeof e==='string'?[e,this.clock.hours]:e));this.dropReturned();
    await phase('save');
    this.quest=new QuestSystem(this.saved,this.hud);this.quest.stage=this.saved.questStage??0;this.quest.completed=!!this.saved.completed;this.quest.refresh();
    for(let i=0;i<this.world.runeStones.length;i++)if(i<this.puzzleIndex){this.world.runeStones[i].lit=true;this.world.runeStones[i].mark.material.emissiveIntensity=3;this.world.runeStones[i].mark.material.color.set('#bbfff0');}
    this.provisions=new Provisions(this,this.saved.provisions);
    const enemyDefs=this.world.enemyDefs.filter(e=>e.passive||!this.defeated.has(e.id));this.combat=new CombatSystem(this.scene,enemyDefs,this.hud,enemy=>{this.provisions.roll(enemy);this.defeated.set(enemy.userData.definition.id,this.clock.hours);this.save();},damage=>this.takeDamage(damage),this.world.sampleHeight,this.world.collision);this.combat.damageMultiplier=this.quest.completed?1.35:1;
    // Kodama stay in the world once befriended; their id in `defeated` only marks the gift as given.
    for(const e of this.combat.enemies)if(e.userData.definition.passive&&this.defeated.has(e.userData.definition.id))e.userData.befriended=true;
    this.combat.onBefriend=enemy=>{this.provisions.roll(enemy);this.defeated.set(enemy.userData.definition.id,this.clock.hours);this.audio.uiChime?.(true);this.save()};this.controller.targetProvider=()=>this.combat.enemies.filter(e=>!e.userData.dead&&e.visible&&!e.userData.definition.passive&&!e.userData.disguised);this.hud.weapon(this.quest.completed?'Westmere Ironblade':'Roadside Sword');
    this.trading=new Trading(this,this.saved.trade);this.trading.equipped();
    this.post=finishing(this.renderer,this.scene,this.camera);this.pacer=new FramePacer({onScale:scale=>{this.post.renderScale(scale);this.resize()}});this.pacer.renderInfo=()=>this.post.info();this.post.sky=this.world.sky;this.post.sunDir=this.world.sunDir;
    this.audio=new Soundscape(this);this.wake=waterWake(this.scene);
    this.controller.onWaterPulse=splash=>{this.wake.emit(this.player.root.position,splash);this.audio.splash(splash)};
    this.controller.onWaterRescue=()=>{this.health=Math.max(1,this.health-12);this.hud.health(this.health,this.healthMax);this.hud.toast('Recovered on shore');this.canvas.animate([{opacity:0},{opacity:1}],650);this.save()};
    this.controller.onDebugView=view=>this.hud.toast('F10 · '+view);this.player.root.userData.blade.onDraw=()=>{this.audio.draw()};this.controller.onGlideOpen=()=>this.audio.whoosh();this.glideHint=document.querySelector('#glide-hint');
    this.graphics=new GraphicsSettings(this);this.region=new RegionHUD(canvas,level=>{this.post.quality(level);this.world.stream.radius={Low:1,Medium:2,High:3,Mobile:1}[level]??2;this.graphics.apply(level);this.resize()});
    this.shrineLights=new Set(this.saved.shrineLights||[]);
    for(const i of this.shrineLights)if(this.world.shrine.stones[i])this.world.shrine.stones[i].crystal.material.emissiveIntensity=2;
    this.wisps=new Set(this.saved.wisps||[]);
    for(const orb of this.world.orbs)orb.mesh.visible=!this.wisps.has(orb.id);
    this.interactions=this.makeInteractions();this.interactionSystem=new InteractionSystem(this.player.root,this.interactions,this.hud,this.provisions);
    this.controller.orbitInput.selectInteraction=direction=>{
      if(this.menus?.page!=='play'||this.interactionSystem.options.length<2)return false;
      const now=performance.now();if(now>=(this.wheelAt||0)){this.interactionSystem.scroll(direction);this.wheelAt=now+120}return true;
    };
    this.healthMax=100;this.hud.health(this.health,this.healthMax);this.syncInventory();for(const id of this.discovered)this.hud.discover(id);this.last=performance.now();this.saveTimer=0;this.running=false;
    this.resizeObserver=new ResizeObserver(()=>this.resize());this.resizeObserver.observe(canvas);this.resize();
    this.guidance=new QuestGuidance(this);this.menus=new Menus(this);this.world.npc.userData.target=this.player.root;
    this.onKey=e=>{if(e.repeat||this.menus.page!=='play')return;const k=e.key.toLowerCase();if(k==='['||k===']')this.interactionSystem.scroll(k==='['?-1:1);if(k==='f4'){e.preventDefault();this.clock.hours+=3;this.save()}if(k==='f3'){e.preventDefault();this.world.collision.toggle()}if(k==='f'){if(this.interactionSystem.active){this.hud.interactions.press();this.audio.click()}this.fHeld=true;this.looted=false;this.holdTimer=setTimeout(()=>{if(this.fHeld&&this.menus.page==='play')this.looted=this.interactionSystem.lootAll()>0},320)}};window.addEventListener('keydown',this.onKey);
    window.addEventListener('keyup',e=>{
      if(e.key.toLowerCase()!=='f'||!this.fHeld)return;clearTimeout(this.holdTimer);this.fHeld=false;
      if(this.menus.page!=='play'||this.looted)return;
      this.interactionSystem.interact();this.controller.interactTime=.5;
    });
    window.addEventListener('blur',()=>{clearTimeout(this.holdTimer);this.fHeld=false});
    this.combat.onCue=(kind,event,distance)=>{this.audio.yokai?.(kind,event,distance);this.menus?.journal.yokaiEvent(kind,event)};this.combat.onImpact=(enemy,damage,heavy)=>{this.audio.hit(heavy);this.hitStop=.05;this.hud.damage(enemy.position,this.camera,damage);if(heavy)this.controller.followCamera.impact(cameraConfig.shake.heavyHit)};
    this.hud.onGuardianDefeated=()=>{if(this.quest.stage>=1&&this.quest.stage<=2)this.hud.toast('The Archive guardian falls. The runes still sleep.');this.save();};
    this.touch=new TouchControls(this);// phones and tablets (hidden until the screen is touched)
    return this;
  }
  makeInteractions(){const I=[];

    I.push({object:this.world.chest,position:{x:15,z:6},range:3,label:'Open field chest',enabled:()=>!this.openedChest,action:()=>{this.openedChest=true;this.audio.coin();this.inventory.crowns+=5;this.inventory.iron+=1;this.hud.reward({crowns:5,iron:1});this.hud.toast('Chest found · +5 crowns, +1 iron');this.save();}});
    I.push({object:this.world.herb,position:{x:7,z:-14},range:2.4,label:'Gather moonmint',enabled:()=>!this.gatheredHerb,action:()=>{this.gatheredHerb=true;this.audio.pickup();this.provisions.change('Herbs',1);this.hud.reward({herbs:1});this.hud.toast('Moonmint gathered · +1 herb');this.save();}});
    I.push({object:this.world.lever,position:{x:-14,z:-29},range:3,label:this.leverPulled?'Inspect the open archive gate':'Pull the archive lever',enabled:()=>true,action:()=>{if(this.quest.stage===0){this.hud.toast('The lever is jammed. Ask Elowen about the Archive first.');return;}if(!this.leverPulled){this.leverPulled=true;this.world.lever.rotation.z=-.85;this.quest.reachedRuin();this.hud.toast('The old stone gate grinds open.');this.save();}else this.hud.toast('The gate remains open. Three Veil runes hum within.');}});
    this.world.runeStones.forEach((stone,index)=>I.push({object:stone.root,position:{x:-25+index*3,z:-35},range:2.4,item:'Veil Rune',label:`Activate Veil rune ${index+1}`,enabled:()=>this.leverPulled&&!stone.lit&&this.quest.stage===2,action:()=>{if(index!==this.puzzleIndex){this.puzzleIndex=0;this.world.runeStones.forEach(s=>{s.lit=false;s.mark.material.emissiveIntensity=.5;});this.hud.toast('The runes dim. Start again at the leftmost stone.');}else{stone.lit=true;stone.mark.material.emissiveIntensity=3;stone.mark.material.color.set('#bbfff0');this.puzzleIndex++;if(this.puzzleIndex===3){this.world.seal.material.emissiveIntensity=3;this.quest.sealRestored();this.hud.toast('The Veil seal is restored. Return to Westmere.');}else this.hud.toast(`Veil rune ${index+1} aligned · continue right`);this.save();}}}));
    this.world.shrine.stones.forEach((stone,i)=>I.push({object:stone.crystal,position:stone,range:2,label:'Light the shrine pillar',enabled:()=>!this.shrineLights.has(i),action:()=>{
      this.shrineLights.add(i);stone.crystal.material.emissiveIntensity=2;this.audio.pickup();
      this.hud.toast(this.shrineLights.size===3?'The shrine opens. A waylight waits inside.':this.shrineLights.size+' of 3 shrine pillars lit');this.save();
    }}));
    for(const orb of this.world.orbs)I.push({object:orb.mesh,position:orb,range:2.6,item:'Waylight',label:'Gather a waylight',enabled:()=>!this.wisps.has(orb.id)&&(orb.id!=='wisp-0'||this.shrineLights.size===3),action:()=>{this.wisps.add(orb.id);orb.mesh.visible=false;this.inventory.crowns+=3;this.audio.pickup();this.effects.emit(orb.x,orb.mesh.position.y,orb.z,0,12);this.syncInventory();this.hud.reward({Waylight:1,crowns:3});this.save()}});
    for(const v of this.world.people)I.push({object:v,position:v.position,range:3,label:'Talk to '+v.name,enabled:()=>v.visible,priority:()=>v===this.world.npc&&!this.quest.completed&&(this.quest.stage===0||this.quest.stage===3)?2:.6,action:()=>{this.menus.speaker=v;this.menus.show('talk')}});
    I.push({position:{...bed,y:this.world.sampleHeight(bed.x,bed.z)+.18},range:2.1,label:'Rent bed · 10 Crowns',enabled:()=>true,action:()=>this.menus.show('inn')});
    I.push({object:this.world.lookoutChest,position:this.world.lookoutChest.position,range:1.8,label:'Open lookout chest',enabled:()=>!this.outlookClaimed,action:()=>{this.outlookClaimed=true;this.inventory.crowns+=lookoutQuest.reward.crowns;this.hud.questComplete(lookoutQuest);this.audio.fanfare();this.audio.coin();this.hud.pickup('Crowns',18);this.save()}});
    const door=this.world.innDoor;
    I.push({position:door.frame,range:2.25,get label(){return door.open?'Close inn door':'Open inn door'},enabled:()=>true,
      action:()=>{if(!door.toggle())this.hud.toast('Step clear of the doorway.')}});
    for(const lot of lots.filter(lot=>!lot.enterable)){
      I.push({position:lotPoint(lot,0,lot.d/2+.18),range:1.8,label:'Try door',enabled:()=>true,
        action:()=>this.hud.toast('The door is locked')});
    }
    const seat={...chair,y:this.world.sampleHeight(inn.x,inn.z)+.18};
    const controller=this.controller;
    const seatAction={position:seat,range:1.45,get label(){return controller.seat?'Stand up':'Sit on chair'},
      enabled:()=>controller.seat||controller.onGround,action:()=>controller.toggleSeat(seat,inn.yaw+Math.PI)};
    I.push(seatAction);

    for(const [x,z,line] of [[4,14,'Westmere · Inn and market ahead'],[12,-3,'East bridge · Hollowroot Wood'],[-8,-25,'Drowned Archive · Follow the old stones']])I.push({position:{x,z},range:2,label:'Read sign',enabled:()=>true,action:()=>this.hud.toast(line)});
    return I.concat(this.provisions.interactions()).map(item=>{
      if(item!==seatAction){const available=item.enabled;item.enabled=()=>!controller.seat&&available()}return item;
    });
  }
  start(){if(this.running)return;this.running=true;requestAnimationFrame(t=>this.frame(t));}
  resize(){const r=this.canvas.getBoundingClientRect();if(!r.width||!r.height)return;this.renderer.setSize(r.width,r.height,false);this.post?.resize(r.width,r.height);this.camera.aspect=r.width/r.height;this.camera.updateProjectionMatrix();}
  takeDamage(damage){if(this.falling||performance.now()<(this.invulnerableUntil||0))return;this.audio.hit(false);this.controller.hurtTime=.32;this.hud.damage(this.player.root.position,this.camera,damage);this.health=Math.max(0,this.health-damage);this.hud.health(this.health,this.healthMax);if(this.health===0)this.fall();else this.save();}
  // Defeat: fade out, enemies forget the player, respawn in Westmere behind the fade, then a short window of safety.
  fall(){
    this.falling=true;this.controller.deathTime=.62;this.controller.enabled=false;this.controller.keys.clear();this.combat.resetAggro();
    let veil=document.querySelector('#fall-veil');
    if(!veil){veil=document.createElement('div');veil.id='fall-veil';veil.innerHTML='<strong>You fall</strong><span>The lanterns of Westmere carry you home.</span>';document.querySelector('#world').append(veil)}
    veil.classList.add('on');
    setTimeout(()=>{
      this.health=75;this.player.root.position.set(0,this.world.sampleHeight(0,5),5);this.controller.velocity.set(0,0,0);this.controller.velocityY=0;
      this.controller.followCamera.reset();this.controller.resetPresentation();this.hud.health(this.health,this.healthMax);
      this.invulnerableUntil=performance.now()+4000;this.falling=false;this.controller.enabled=true;veil.classList.remove('on');
      this.hud.toast('You wake in Westmere · health restored to 75.');this.save();
    },1400);
  }
  syncInventory(){this.hud.syncInventory(this.inventory);}
  // Forgets defeats whose creature is due back; returns their ids.
  dropReturned(){
    const kinds=new Map(this.world.enemyDefs.map(e=>[e.id,e.kind])),back=[];
    for(const [id,at] of this.defeated)if(returnsAt(kinds.get(id),at)<=this.clock.hours)back.push(id);
    for(const id of back)this.defeated.delete(id);return back;
  }
  // Every two seconds of play: creatures due back reappear at home once the player is away from it.
  respawnDue(){
    const kinds=new Map(this.world.enemyDefs.map(e=>[e.id,e])),p=this.player.root;
    for(const [id,at] of [...this.defeated]){const def=kinds.get(id);
      if(def&&returnsAt(def.kind,at)<=this.clock.hours&&this.combat.respawn(def,p))this.defeated.delete(id)}
  }
  save(){this.syncInventory();SaveSystem.save({westmereLayout:1,indoorBuilding:this.controller.safety.inside?.plan.id??null,safeOutdoor:this.controller.safety.lastSafe,journal:this.menus?.journal.state??this.saved.journal,trackedQuest:this.guidance.tracked,lookoutLocated:this.guidance.located,outlookClaimed:this.outlookClaimed,time:this.clock.hours,trade:this.trading.state,heroSelectionVersion:2,hero:this.hero,provisions:this.provisions.snapshot(),played:Math.round(this.played??this.saved.played??0),position:{x:this.player.root.position.x,y:this.player.root.position.y,z:this.player.root.position.z},shrineLights:[...this.shrineLights],wisps:[...this.wisps],yaw:this.controller.yaw,health:this.health,crowns:this.inventory.crowns,iron:this.inventory.iron,herbs:this.inventory.herbs,questStage:this.quest.stage,completed:this.quest.completed,weapon:this.hud.equipped,openedChest:this.openedChest,gatheredHerb:this.gatheredHerb,leverPulled:this.leverPulled,puzzleIndex:this.puzzleIndex,discovered:[...this.discovered],defeated:[...this.defeated].map(([id,at])=>[id,+at.toFixed(3)])});}
  // requestAnimationFrame drives the loop; the pacer decides which refreshes are rendered.
  // Nothing renders while the tab is hidden.
  frame(now){if(!this.running)return;requestAnimationFrame(t=>this.frame(t));if(document.hidden){this.last=now;return}if(!this.pacer.shouldRender(now))return;const work=performance.now();this.tick(now);this.pacer.record(now,performance.now()-work)}
  // One rendered frame. dt is the real time since the previous one (capped at 0.1 s so a hitch
  // can't launch anything); the player's physics consumes it in fixed 1/60 s steps.
  tick(now){const dt=Math.min(Math.max(0,(now-this.last)/1000),.1);const seconds=Math.max(0,(now-this.last)/1000);this.last=now;this.audio.update();if(this.menus.tick(dt))return;this.clock.advance(seconds);this.trading.restock(this.clock.morning);if(this.hitStop>0){this.hitStop-=dt;return}const previousSteps=this.controller.steps,previousLandings=this.controller.landings,previousAttack=this.controller.attackId;this.controller.lookTarget=this.world.people.find(v=>v.visible&&v.position.distanceToSquared(this.player.root.position)<9);this.controller.enemyNear=this.combat.enemies.some(e=>e.visible&&!e.userData.dead&&e.position.distanceToSquared(this.player.root.position)<weaponPose.enemyRange**2);this.world.stream.update(this.player.root.position);this.controller.update(dt);if(this.controller.attackId!==previousAttack)this.audio.swing(this.controller.heavy);this.glideHint.hidden=!this.controller.canGlide||this.controller.gliding;const p=this.player.root.position;this.provisions.update(dt,p);this.elapsed=(this.elapsed||0)+dt;this.world.update(this.elapsed,this.camera.position,p,this.shrineLights.size===3,this.clock.hour,this.clock.day);this.effects.update(dt);this.wake.update(dt);if(this.controller.steps>previousSteps&&this.controller.water.wade>.08)this.wake.emit(p,false);if(this.controller.steps>previousSteps){this.audio.step(this.world.surface(p.x,p.z,this.controller.support));const side=this.controller.steps%2===0?.18:-.18;if(this.controller.water.wade<.08)this.effects.emit(p.x,p.y,p.z,side);}if(this.controller.landings>previousLandings)this.effects.emit(p.x,p.y,p.z,0,8);
    this.combat.night=!this.clock.open;this.respawnClock=(this.respawnClock??2)-dt;if(this.respawnClock<=0){this.respawnClock=2;this.respawnDue()}this.combat.update(dt,this.player.root,this.player.root.userData.attackTime,this.player.root.userData.heavyAttack);
    this.interactionSystem.update();if(this.quest.stage===1&&this.guidance.tracked!==crownvale.quest.id&&Math.hypot(p.x+22,p.z+28)<5){this.quest.reachedRuin();this.save();}
    for(const poi of crownvale.landmarks)if(!this.discovered.has(poi.id)&&Math.hypot(p.x-poi.x,p.z-poi.z)<5){this.discovered.add(poi.id);this.hud.discover(poi.id);this.hud.toast(`Discovered · ${poi.name}`);this.save();}
    this.saveTimer+=dt;if(this.saveTimer>2){this.saveTimer=0;this.save();}
    this.guidance.update(seconds);
    this.controller.followCamera.update(seconds,this.controller);this.guidance.project(this.camera);this.hud.interactions.project(this);
    this.region.update(p,this.controller.yaw,this.controller.stamina,this.guidance,this.world.people);
    this.menus.cursor.update(now);
    this.villageHUD.update(this,this.elapsed);
    this.post.render();
  }
}
