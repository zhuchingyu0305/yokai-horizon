import {scaleFigure} from './ScaleFigure.js';
import {drawWestmere} from './villageMap.js';
import {MaskGallery} from './MaskGallery.js';
import {Dialogue} from './Dialogue.js';
import {maskPortrait} from './maskPortrait.js';
import {audioSettings,audioCredits} from './audioMenu.js';
import {drawGuide} from './guideTrail.js';
import {QuestJournal} from './QuestJournal.js';
import {loadCameraControls,showCameraControls} from './cameraControls.js';
import {FreeCursor} from './FreeCursor.js';
import {cameraConfig} from '../data/cameraConfig.js';
import {GaitPanel} from './GaitPanel.js';
import {itemIcon,clearItemTip} from './itemIcons.js';
import {mainCharacter,playableCharacters} from '../characters/config.js';
import {shopMenu} from './shop.js';
import * as T from 'three';
import {actor} from '../characters/vrmLoader.js';
import {crownvale} from '../data/crownvale.js';
import {route,riverX} from '../terrain/region.js';
import {SaveSystem} from '../systems/SaveSystem.js';

import {recipes} from '../systems/Provisions.js';
const controls=[['WASD / arrows','Run · hold X to walk or Z to jog'],['Mouse','Look around'],['Left or right drag','Orbit with cursor shown'],['Wheel','Zoom'],['Shift / Q','Sprint / dash'],['Space','Jump / open glider while falling from 6 m'],['Jump toward a ledge','Auto vault, mantle or grab'],['W / Space · S · A/D on a ledge','Pull up · drop · shimmy'],['C / hold forward','Grip a climbable face'],['WASD while climbing','Climb up, down or sideways'],['Space / Shift + Space','Climb jump / jump away'],['H / click / K','Sword / heavy attack'],['F / hold F','Interact / collect nearby loot'],['Wheel / ↑ ↓','Select nearby interaction'],['V','Show quest path'],['L / J','Quest log'],['F4','Advance three hours'],['I or B / M / tap C','Bag / map / character'],['1–4','Eat assigned food'],['F3','Show colliders and ledge probes'],['F5','Live gait tuning'],['F6','Ground and animation diagnostics'],['F7','Show character skeleton'],['F8','Show frame rate'],['F9','Artisan mask gallery'],['Esc / F11','Pause / fullscreen']];
const labels={audio:'Audio',credits:'Audio credits',inn:'Westmere Inn',shop:'Trade',talk:'Conversation',cooking:'Cooking pot',pause:'Pause',bag:'Field pack',map:'Map of Crownvale',character:'Character',settings:'Settings',controls:'Controls',quests:'Quest log',choose:'Choose your wayfarer'};
const subtitles={westmere:'The Warden’s watch',greenwake:'Along the old king’s road',hollowroot:'Beneath the briar canopy',archive:'The road beneath the hill'};
function button(parent,text,action,primary=false){
  const b=document.createElement('button');b.textContent=text;b.onclick=action;if(primary)b.className='primary';parent.append(b);return b;
}
export class Menus{
  constructor(game){
    this.game=game;this.journal=new QuestJournal(this);this.dialogue=new Dialogue(this);this.host=document.querySelector('#world');this.overlay=document.querySelector('#overlay');
    this.groundDebug=document.createElement('pre');
    this.groundDebug.className='ground-debug';this.groundDebug.hidden=true;
    this.groundDebug.setAttribute('aria-label','Ground and animation diagnostics');
    this.host.append(this.groundDebug);
    this.fps=document.createElement('output');this.fps.className='fps-counter';this.fps.hidden=true;this.host.append(this.fps);
    this.sampleFrames=0;this.sampleStart=0;
    this.reference=scaleFigure();this.reference.visible=localStorage.getItem('crownvale-scale-reference')==='true';game.player.root.add(this.reference);
    this.gaitPanel=new GaitPanel(this.host);
    this.cursor=new FreeCursor(this);
    loadCameraControls(game.controller.orbitInput);
    const savedShake=localStorage.getItem('crownvale-camera-shake');
    if(Object.hasOwn(cameraConfig.shake.levels,savedShake))game.controller.followCamera.shakeLevel=savedShake;
    this.bar=document.querySelector('#quick-food');
    for(let i=0;i<4;i++)button(this.bar,'',()=>this.quickUse(i));
    this.refreshSlots();this.clock=0;this.back='title';
    document.querySelector('#pause').onclick=()=>this.show('pause');document.querySelector('#map-button').onclick=()=>this.show('map');
    document.querySelector('#quest-button').onclick=()=>this.show('quests');
    document.querySelector('#character-button').onclick=()=>this.show('character');
    for(const b of document.querySelectorAll('[data-key]')){
      let cursorPress=false;
      b.onpointerdown=()=>{cursorPress=this.cursor.state==='free'};
      b.onclick=e=>{
        if(this.page!=='play')return;
        const key=b.dataset.key;
        const inspect=this.cursor.state==='free'||(e.detail>0&&cursorPress);cursorPress=false;
        if(inspect&&(key==='h'||key==='k')){
          game.hud.toast(key==='h'?'Sword · Press H for a light attack.':'Heavy attack · Press K for a heavy swing.');
        }else game.controller.queuedSkill=key;
      };
    }
    window.addEventListener('keydown',e=>this.key(e),true);
    window.addEventListener('keyup',e=>{if(e.key.toLowerCase()==='c'&&this.cStart){const tap=performance.now()-this.cStart<230;this.cStart=0;if(game.controller.gripPressed&&this.page==='play'){const c=game.controller,dir=new T.Vector3(Math.sin(c.player.rotation.y),0,Math.cos(c.player.rotation.y));if(c.wall.active||c.wall.face(c,dir))return;c.gripPressed=false}if(game.controller.usedClimbKey){game.controller.usedClimbKey=false;return}if(tap&&['play','character'].includes(this.page))this.show(this.page==='play'?'character':'play')}},true);
    this.previewCanvas=document.createElement('canvas');this.previewCanvas.className='hero-preview';this.previewCanvas.setAttribute('aria-label','Rotating character model');
    this.studio=new T.Scene();this.lens=new T.PerspectiveCamera(28,1,.04,15);
    this.studio.add(new T.HemisphereLight(0xfff5df,0xb3ccda,2.1));const sun=new T.DirectionalLight(0xffe7c9,2);sun.position.set(2,4,3);this.studio.add(sun);
    this.painter=new T.WebGLRenderer({canvas:this.previewCanvas,antialias:true,alpha:true});this.painter.setSize(220,230,false);
    this.figure=actor(game.hero);this.studio.add(this.figure);
    this.figure.userData.ready.then(()=>{
      const head=this.figure.userData.vrm?.humanoid.getRawBoneNode('head')?.getWorldPosition(new T.Vector3());
      const faceY=head?head.y+.07:1.64;
      this.lens.position.set(.06,faceY+.04,.98);this.lens.lookAt(0,faceY,0);this.painter.render(this.studio,this.lens);document.querySelector('#portrait').src=this.previewCanvas.toDataURL();this.lens.position.set(0,1.06,4.25);this.lens.lookAt(0,1,0)});
    document.querySelector('#hero-name').textContent=game.hero;
    const starting=sessionStorage.getItem('crownvale-start');sessionStorage.removeItem('crownvale-start');
    this.show(starting?'play':'title');if(starting)game.hud.toast('WASD to move · F to interact · V — Show quest path',10000);
  }
  key(e){
    if(this.page==='talk'){this.dialogue.key(e);return}
    if(this.resting){e.preventDefault();e.stopImmediatePropagation();return}const k=e.key.toLowerCase();
    if(k==='f8'){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat){this.fps.hidden=!this.fps.hidden;this.sampleStart=performance.now();this.sampleFrames=0;this.fps.textContent='… FPS'}return}
    if(k==='f9'&&['play','masks'].includes(this.page)){e.preventDefault();e.stopImmediatePropagation();if(!e.repeat)this.show(this.page==='masks'?'play':'masks');return}
    if(this.page==='quests'&&(!e.repeat||['w','s','arrowup','arrowdown'].includes(k))&&this.journal.key(k)){e.preventDefault();e.stopImmediatePropagation();return}
    if(this.page==='play'&&this.gaitPanel.panel.hidden&&['arrowup','arrowdown'].includes(k)&&this.game.interactionSystem.scroll(k==='arrowup'?-1:1)){
      e.preventDefault();e.stopImmediatePropagation();return;
    }
    if(k==='f7'&&this.page==='play'){
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat){
        this.skeletonVisible=!this.skeletonVisible;
        const rig=this.game.player.root.userData;
        rig.ready.then(()=>{
          if(!this.skeleton&&this.skeletonVisible&&rig.vrm){
            this.skeleton=new T.SkeletonHelper(rig.vrm.humanoid.getRawBoneNode('hips'));
            this.skeleton.frustumCulled=false;this.skeleton.renderOrder=100;
            this.game.scene.add(this.skeleton);
          }
          if(this.skeleton)this.skeleton.visible=this.skeletonVisible;
        });
      }
      return;
    }
    if(k==='f6'&&this.page==='play'){
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat)this.groundDebug.hidden=!this.groundDebug.hidden;
      return;
    }
    if(k==='f5'){
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat&&this.page==='play')this.gaitPanel.toggle();
      return;
    }
    if(!this.gaitPanel.panel.hidden){
      if(k==='escape'){e.preventDefault();e.stopImmediatePropagation();this.gaitPanel.toggle();return}
      if(this.gaitPanel.panel.contains(e.target)&&['arrowleft','arrowright','arrowup','arrowdown',' '].includes(k)){
        e.stopImmediatePropagation();return;
      }
    }
    if(k==='f11'){e.preventDefault();if(!e.repeat)this.fullscreen();return}
    if(e.repeat)return;
    if((k==='v'||k==='t')&&this.page==='play'){
      e.preventDefault();this.game.guidance.trigger();return;
    }
    if(this.page==='play'&&/^[1-4]$/.test(k)){this.quickUse(Number(k)-1);return}
    if(k==='c'&&['play','character'].includes(this.page)){this.cStart=performance.now();return}
    if(k==='escape'){
      e.preventDefault();e.stopImmediatePropagation();
      if(this.page==='play')this.show('pause');else if(this.page==='audio')this.show('settings');else if(this.page==='credits')this.show(this.back);else if(this.page==='settings')this.show(this.back);else if(this.page==='controls')this.show(this.controlsBack);
      else if(this.page==='choose'||this.page==='confirm')this.show('title');else if(this.page!=='title')this.show('play');return;
    }
    const next={i:'bag',b:'bag',m:'map',l:'quests',j:'quests'}[k];if(next&&(this.page==='play'||this.page===next)){e.preventDefault();e.stopImmediatePropagation();this.show(this.page==='play'?next:'play')}
  }
  fullscreen(){const job=document.fullscreenElement?document.exitFullscreen():this.host.requestFullscreen?.();job?.catch(()=>this.game.hud.toast('Fullscreen is unavailable in this browser view.'))}
  show(page){
    clearItemTip();
    if(page!=='play'){this.gaitPanel.panel.hidden=true;this.groundDebug.hidden=true}
    const oldPage=this.page;if(oldPage==='masks')this.gallery.close();
    const g=this.game;if(page==='talk'||page==='shop')g.player.root.userData.blade?.stow();this.cookJob=null;this.page=page;this.host.dataset.screen=page;g.controller.enabled=page==='play';
    this.cursor.pageChanged(oldPage,page);
    g.controller.keys.clear();g.controller.gripPressed=false;g.controller.clickAttack=false;g.controller.orbitInput.cancel();g.controller.queuedSkill=null;
    if(page!=='play'&&document.pointerLockElement)document.exitPointerLock();
    if(page!=='map')this.mapObjective=null;
    this.overlay.replaceChildren();if(page==='masks'){this.gallery??=new MaskGallery(this);this.gallery.open(this.overlay);return}if(page==='talk'){this.dialogue.open(this.speaker,this.overlay);return}if(page==='quests'){this.journal.open(this.overlay);return}
    if(page==='play'){g.canvas.focus({preventScroll:true});if(oldPage!=='talk')this.host.animate([{opacity:.35},{opacity:1}],{duration:330});return}
    const card=document.createElement('div');card.className='menu'+(page==='title'||page==='choose'?' cover':'');this.overlay.append(card);
    const tag=document.createElement('small');tag.textContent='Crownvale';card.append(tag);
    const title=document.createElement(page==='title'?'h1':'h2');title.textContent=page==='title'?'Yokai Horizon':labels[page]||'Begin a new journey?';card.append(title);
    const actions=document.createElement('div');actions.className='actions';
    const go=(name,target)=>button(actions,name,()=>this.show(target));
    if(page==='title'){
      button(actions,'Continue',()=>this.show('play'),true).disabled=!SaveSystem.load();
      go('New Game','choose');button(actions,'Credits',()=>{this.back='title';this.show('credits')});button(actions,'Settings',()=>{this.back='title';this.show('settings')});
    }else if(page==='choose'){
      for(const name of playableCharacters)button(actions,name===mainCharacter?name:name+' · '+(name==='Liora'?'Silver ribbon':'Ember scarf'),()=>{this.choice=name;if(SaveSystem.load())this.show('confirm');else this.newGame()},name===mainCharacter);
      go('Back','title');
    }else if(page==='confirm'){
      const p=document.createElement('p');p.textContent='Starting as '+this.choice+' replaces the current local save.';card.append(p);
      button(actions,'Start new game',()=>this.newGame(),true);go('Keep current journey','title');
    }else if(page==='pause'){
      go('Resume','play');button(actions,'Credits',()=>{this.back='pause';this.show('credits')});for(const target of ['settings','controls'])button(actions,labels[target],()=>{this.back='pause';this.controlsBack='pause';this.show(target)});
      button(actions,'Quit to title',()=>{g.save();this.show('title')});
    }else if(page==='credits'){
      audioCredits(card);go('Back',this.back);
    }else if(page==='audio'){
      audioSettings(card,g.audio);go('Back','settings');
    }else if(page==='settings'){
      go('Audio','audio');
      const label=document.createElement('label');
      const shake=document.createElement('select');
      for(const level of Object.keys(cameraConfig.shake.levels))shake.add(new Option(level,level));
      shake.value=g.controller.followCamera.shakeLevel;
      shake.onchange=()=>{
        g.controller.followCamera.shakeLevel=shake.value;
        g.controller.followCamera.shakeTime=0;
        localStorage.setItem('crownvale-camera-shake',shake.value);
      };
      label.append('Camera shake ',shake);
      const scaleLabel=document.createElement('label'),reference=document.createElement('input');
      reference.type='checkbox';reference.checked=this.reference.visible;
      reference.onchange=()=>{this.reference.visible=reference.checked;localStorage.setItem('crownvale-scale-reference',String(reference.checked))};
      scaleLabel.append(reference,' Show 1.6 m scale figure beside Ana');card.append(g.region.select,label,scaleLabel);this.guidanceSettings(card);button(actions,'Controls',()=>{this.controlsBack='settings';this.show('controls')});button(actions,'Toggle fullscreen',()=>this.fullscreen());go('Back',this.back);
    }else if(page==='controls'){
      this.cursor.settings(card);showCameraControls(card,g.controller.orbitInput);
      const resetKey='Middle click';
      this.list(card,[this.cursor.controlRow,[resetKey,'Reset camera behind Ana'],...controls]);go('Back',this.controlsBack);
    }else if(page==='bag'){
      this.pack(card);go('Close','play');
    }else if(page==='inn'){
      const info=document.createElement('p');info.textContent='A bed until 07:00 tomorrow · Full vitality · 10 Crowns';card.append(info);
      const rent=button(actions,'Rent bed',()=>{
        if(g.inventory.crowns<10||this.resting)return;
        this.resting=true;card.querySelectorAll('button').forEach(b=>b.disabled=true);
        this.host.classList.add('sleeping');
        setTimeout(()=>{g.inventory.crowns-=10;g.clock.sleep();g.trading.restock(g.clock.morning);g.health=g.healthMax;g.hud.health(g.health,g.healthMax);g.save();this.show('play');this.resting=false;this.host.classList.remove('sleeping')},520);
      });rent.disabled=g.inventory.crowns<10;if(rent.disabled)info.append(' · Not enough Crowns');go('Leave','play');
    }else if(page==='shop'){
      title.textContent={general:'General Store',forge:'Westmere Forge',herbs:'Herbalist',traveler:'Traveling Merchant'}[this.speaker.userData.def.shop];
      const portrait=new Image();portrait.className='shop-mask';maskPortrait(this,this.speaker,portrait);card.prepend(portrait);
      shopMenu(card,this);go('Leave shop','play');
    }else if(page==='cooking'){
      this.kitchen(card);go('Leave pot','play');
    }else if(page==='map'){
      this.map(card);go('Close','play');
    }else if(page==='character'){
      card.append(this.previewCanvas);this.list(card,[['Wayfarer',g.hero+' · Level 1'],['Vitality',g.health+' / 100'],['Stamina',Math.round(g.controller.stamina*100)+' / 100'],['Weapon',g.hud.equipped]]);go('Close','play');
    }
    card.append(actions);actions.querySelector('button:not(:disabled)')?.focus({preventScroll:true});
  }
  guidanceSettings(card){
    const guide=this.game.guidance;
    const choice=(label,options,value,change)=>{
      const row=document.createElement('label'),select=document.createElement('select');
      for(const [key,name] of options)select.add(new Option(name,key));
      select.value=value;select.onchange=()=>change(select.value);row.append(label+' ',select);card.append(row);
    };
    choice('Turn camera toward objective',[['on','On'],['off','Off']],guide.turn?'on':'off',v=>{
      guide.turn=v==='on';localStorage.setItem('crownvale-guide-camera',v);
    });
    choice('Quest marker',[['always','Always visible'],['key','Only when V or T is pressed']],guide.always?'always':'key',v=>{
      guide.always=v==='always';localStorage.setItem('crownvale-guide-marker',v);
    });
    choice('Trail duration',[5,10,15,20].map(n=>[String(n),n+' seconds']),String(guide.duration),v=>{
      guide.duration=Number(v);localStorage.setItem('crownvale-guide-duration',v);
    });
  }
  refreshSlots(){
    const p=this.game.provisions;
    Array.from(this.bar.children).forEach((b,i)=>{
      const name=p.slots[i];b.textContent=(i+1)+' · '+(name?name+' ×'+(p.food[name]||0):'—');
      if(name)b.prepend(itemIcon(name,28));b.title=name||'Assign food in the field pack';b.disabled=!name;
    });
  }
  quickUse(i){const p=this.game.provisions;if(p.slots[i]){this.game.hud.toast(p.eat(p.slots[i]));this.refreshSlots()}}
  pack(card){
    const g=this.game,p=g.provisions;
    for(const tab of ['Materials','Food'])button(card,tab,()=>{this.foodTab=tab==='Food';this.show('bag')},(tab==='Food')===!!this.foodTab);
    const grid=document.createElement('div');grid.className='pack-grid';card.append(grid);
    if(!this.foodTab){
      const amounts=new Map([['Crowns',g.inventory.crowns],['Iron',g.inventory.iron],['Herbs',g.inventory.herbs],...Object.entries(p.store)]);
      amounts.set(g.hud.equipped,Math.max(1,amounts.get(g.hud.equipped)||0));
      if(g.wisps.size)amounts.set('Waylight',g.wisps.size);
      for(const [name,n] of amounts){const cell=document.createElement('div');cell.className='pack-cell';cell.append(itemIcon(name,48),name+' ×'+n);grid.append(cell);
        if(name===g.hud.equipped)cell.append(' · Equipped');
        if(n&&['Healing Potion','Stamina Potion'].includes(name))button(cell,'Drink',()=>{g.trading.drink(name);this.show('play')})}
      return;
    }
    const meals=Object.entries(p.food);
    if(!meals.length){const text=document.createElement('p');text.textContent='Cook a meal at a fire or the inn.';card.append(text)}
    for(const [name,n] of meals){
      const row=document.createElement('div');row.className='pack-cell';grid.append(row);
      row.append(itemIcon(name,48),name+' ×'+n+' ');
      button(row,'Eat',()=>{const message=p.eat(name);if(message.startsWith('Ate ')){this.show('play');g.hud.toast(message)}else{this.show('bag');this.overlay.querySelector('.menu').append(message)}this.refreshSlots()}).disabled=!n;
      const select=document.createElement('select');select.setAttribute('aria-label','Assign '+name);
      select.add(new Option('Assign slot',''));for(let i=0;i<4;i++)select.add(new Option('Slot '+(i+1),i));
      select.onchange=()=>{if(select.value==='')return;p.slots[Number(select.value)]=name;g.save();this.refreshSlots();this.show('bag')};row.append(select);
      const slots=p.slots.flatMap((s,i)=>s===name?[i+1]:[]);if(slots.length)row.append(' · '+slots.join(', '));
    }
  }
  kitchen(card){
    const p=this.game.provisions;
    for(const r of recipes){
      const row=document.createElement('div');row.className='recipe';card.append(row);
      const title=document.createElement('strong');title.textContent=p.known(r)?r.name:'???';if(p.known(r))title.prepend(itemIcon(r.name));row.append(title);
      const counts=document.createElement('small');for(const [item,n] of Object.entries(r.ingredients)){const ingredient=document.createElement('span');ingredient.className='ingredient';ingredient.append(itemIcon(item,24),item+' '+p.count(item)+'/'+n);counts.append(ingredient)}row.append(counts);
      const cook=button(row,'Cook',()=>{
        if(this.cookJob||!p.canCook(r))return;
        const progress=document.createElement('progress');progress.max=1;progress.value=0;row.append(progress);
        for(const b of card.querySelectorAll('.recipe button'))b.disabled=true;
        this.cookJob={r,progress,elapsed:0};
      });cook.disabled=!p.canCook(r);
    }
    if(this.cooked){const msg=document.createElement('p');msg.textContent='Prepared '+this.cooked;card.append(msg);this.cooked=null}
  }
  async newGame(){if(this.resting)return;this.resting=true;this.overlay.querySelectorAll('button').forEach(b=>b.disabled=true);await this.game.audio.fadeBeforeRestart();SaveSystem.save({heroSelectionVersion:2,hero:this.choice});sessionStorage.setItem('crownvale-start','1');location.reload()}
  list(card,rows){const dl=document.createElement('dl');for(const [key,val] of rows){const a=document.createElement('dt'),b=document.createElement('dd');a.textContent=key;b.textContent=val;dl.append(a,b)}card.append(dl)}
  map(card){
    const canvas=document.createElement('canvas');canvas.width=460;canvas.height=280;canvas.className='map-sheet';card.append(canvas);
    const g=this.game,p=g.player.root.position;
    this.drawMap=()=>{
      const ctx=canvas.getContext('2d');ctx.resetTransform();ctx.clearRect(0,0,460,280);
      const center=this.mapObjective?.point??{x:0,z:0};
      const points=[p,...g.guidance.path,g.guidance.target?.point].filter(Boolean);
      const radius=Math.max(40,...points.map(v=>Math.max(Math.abs(v.x-center.x),Math.abs(v.z-center.z))+5)),scale=125/radius;
      ctx.translate(230,140);ctx.scale(scale,scale);ctx.translate(-center.x,-center.z);
      ctx.strokeStyle='#6ea7a5';ctx.lineWidth=3;ctx.beginPath();for(let z=center.z-radius;z<center.z+radius;z++)ctx.lineTo(riverX(z),z);ctx.stroke();
      drawWestmere(ctx);ctx.strokeStyle='#c0ab7f';ctx.lineWidth=.9;ctx.beginPath();route.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke();
      const known=crownvale.landmarks.filter(l=>g.discovered.has(l.id));for(const l of known){ctx.fillStyle='#f4ce81';ctx.fillRect(l.x-1,l.z-1,2,2);ctx.fillStyle='#fff1d1';ctx.font=(12/scale)+'px sans-serif';ctx.fillText(l.name,l.x+2,l.z-1)}
      drawGuide(ctx,g.guidance,scale,p);
      if(this.mapObjective){
        ctx.save();ctx.translate(center.x,center.z);ctx.rotate(Math.PI/4);ctx.fillStyle='#ffdb82';
        ctx.fillRect(-4/scale,-4/scale,8/scale,8/scale);ctx.restore();
        ctx.fillStyle='#fff4cf';ctx.font=12/scale+'px sans-serif';ctx.fillText(this.mapObjective.name,center.x+7/scale,center.z-6/scale);
      }
      ctx.fillStyle='#9cffee';ctx.beginPath();ctx.arc(p.x,p.z,2,0,7);ctx.fill();
    };this.drawMap();
    this.list(card,crownvale.landmarks.filter(l=>g.discovered.has(l.id)).map(l=>[l.name,l.id==='westmere'?'Safe':'Danger']));
  }
  tick(dt){
    if(!this.fps.hidden){
      const now=performance.now();this.sampleFrames++;
      if(now-this.sampleStart>=700){this.fps.textContent=Math.round(this.sampleFrames*1000/(now-this.sampleStart))+' FPS';this.sampleFrames=0;this.sampleStart=now}
    }
    const g=this.game;
    if(this.page==='masks'){this.gallery.tick(dt);return true}
    if(['talk','shop'].includes(this.page)&&g.player.root.userData.blade?.mode==='sheathing'){
      const rig=g.player.root.userData;rig.blade.tick(dt,{forced:true});if(this.page!=='talk')rig.animate?.('idle',dt);
    }
    if(this.page==='talk'){this.dialogue.tick(dt);g.elapsed=(g.elapsed||0)+dt;g.world.animateWater(g.elapsed);g.post.render();return true}
    if(this.page==='cooking'&&this.cookJob){
      const job=this.cookJob;job.elapsed+=dt;job.progress.value=job.elapsed;
      if(job.elapsed>=1){if(g.provisions.cook(job.r))this.cooked=job.r.name;this.refreshSlots();this.show('cooking')}
    }
    if(this.page==='play'){
      this.gaitPanel.update(g.player.root.userData);
      if(!this.groundDebug.hidden){
        const c=g.controller, gait=c.player.userData.gait;
        this.groundDebug.textContent=[
          'Grounded  '+(c.onGround?'yes':'no'),
          'Vertical velocity  '+c.velocityY.toFixed(2)+' m/s',
          'Hip offset  '+(100*(gait?.hipOffset??0)).toFixed(1)+' cm',
          'Terrain IK  '+(100*(gait?.lower??0)).toFixed(1)+' cm',
          'Animation  '+c.state,
        ].join('\n');
      }
      const p=g.player.root.position;const l=crownvale.landmarks.find(l=>Math.hypot(p.x-l.x,p.z-l.z)<7);
      if(l?.id!==this.zone){this.zone=l?.id;if(l)g.hud.zoneTitle(l.name,subtitles[l.id])}
      for(const b of document.querySelectorAll('[data-key]')){const c=g.controller;b.style.setProperty('--cd',(b.dataset.key==='q'?c.dash/.22:c.attacking/c.attackDuration)*360+'deg')}
      return false;
    }
    if(['title','choose','confirm'].includes(this.page)||(this.page==='settings'&&this.back==='title')){
      this.clock+=dt;const a=this.clock*.055+.76;g.camera.position.set(26*Math.cos(a),11+Math.sin(a*2)*2,24*Math.sin(a));g.camera.lookAt(-2,3,-5);
      g.world.update(this.clock,g.camera.position,g.player.root.position,g.shrineLights.size===3,g.clock.hour,g.clock.day);
    }
    if(this.page==='map'){g.guidance.advanceSearch();this.drawMap()}
    if(this.page==='character'){this.figure.rotation.y+=dt*.65;this.figure.userData.animate?.('idle',dt);this.painter.render(this.studio,this.lens)}
    g.post.render();return true;
  }
}
