import {scaleFigure} from './ScaleFigure.js';
import {regions,regionAt} from '../terrain/frontiers.js';
import {drawWestmere} from './villageMap.js';
import {MaskGallery} from './MaskGallery.js';
import {Dialogue} from './Dialogue.js';
import {maskPortrait} from './maskPortrait.js';
import {drawGuide} from './guideTrail.js';
import {QuestJournal} from './QuestJournal.js';
import {loadCameraControls} from './cameraControls.js';
import {FreeCursor} from './FreeCursor.js';
import {cameraConfig} from '../data/cameraConfig.js';
import {GaitPanel} from './GaitPanel.js';
import {itemIcon,clearItemTip} from './itemIcons.js';
import {mainCharacter,playableCharacters,heroPortraits} from '../characters/config.js';
import * as T from 'three';
import {actor} from '../characters/vrmLoader.js';
import {crownvale} from '../data/crownvale.js';
import {route,riverX} from '../terrain/region.js';
import {SaveSystem} from '../systems/SaveSystem.js';

import {setUiAudio,dialogs,confirmDialog} from './components/index.js';
import {SettingsScreen} from './settingsScreen.js';
import {ControlsScreen,CreditsScreen,BagScreen,CharacterScreen,MapScreen,ShopScreen,CookingScreen,innScreen} from './gameScreens.js';
import {keyContext} from '../core/keyBindings.js';
import {input} from '../touch/device.js';
import {TitleScreen} from './titleScreen.js';
const subtitles={westmere:'The Warden’s watch',greenwake:'Along the old king’s road',hollowroot:'Beneath the briar canopy',archive:'The road beneath the hill'};
function button(parent,text,action,primary=false){
  const b=document.createElement('button');b.textContent=text;b.onclick=action;if(primary)b.className='primary';parent.append(b);return b;
}
export class Menus{
  constructor(game){
    this.game=game;setUiAudio(game.audio);keyContext.playing=()=>this.page==='play'&&!dialogs.top;this.settings=new SettingsScreen(this);this.journal=new QuestJournal(this);this.dialogue=new Dialogue(this);this.host=document.querySelector('#world');this.overlay=document.querySelector('#overlay');
    // First start: the title screen already runs (EarlyTitle) and is shared, not rebuilt.
    this.titleScreen=game.earlyTitle?.adopt(this)??new TitleScreen(this);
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
    // Title flyover: a slow back-and-forth drift framed so the left third (behind the menu) stays calm.
    this.titleShot={from:[5,15,-3],to:[55,3,44],drift:[3,1.5,-4],speed:.035};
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
    this.figure.userData.ready.then(async()=>{
      // Compile the hero's materials for the portrait renderer off the main thread first, and upload
      // its textures one per frame, so drawing the portrait does not freeze the title screen.
      await this.painter.compileAsync(this.studio,this.lens);
      const textures=new Set();this.figure.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))for(const v of [...Object.values(m),...Object.values(m.uniforms??{}).map(u=>u?.value)])if(v?.isTexture)textures.add(v)});
      for(const texture of textures){this.painter.initTexture(texture);await new Promise(r=>{requestAnimationFrame(r);setTimeout(r,50)})}
      const head=this.figure.userData.vrm?.humanoid.getRawBoneNode('head')?.getWorldPosition(new T.Vector3());
      const faceY=head?head.y+.07:1.64;
      this.lens.position.set(.06,faceY+.04,.98);this.lens.lookAt(0,faceY,0);this.painter.render(this.studio,this.lens);if(!heroPortraits[game.hero])document.querySelector('#portrait').src=this.previewCanvas.toDataURL();this.lens.position.set(0,1.06,4.25);this.lens.lookAt(0,1,0)});
    if(heroPortraits[game.hero])document.querySelector('#portrait').src=heroPortraits[game.hero];
    document.querySelector('#hero-name').textContent=game.hero;
    const starting=sessionStorage.getItem('crownvale-start');sessionStorage.removeItem('crownvale-start');
    if(!game.earlyTitle)this.show(starting?'play':'title');if(starting)game.hud.toast(input.touch?'Left thumb to move · drag the right side to look · tap the glowing button to interact':'WASD to move · F to interact · V — Show quest path',10000);
  }
  key(e){
    if(this.titleScreen.menus!==this)return;// the early title still owns input
    if(this.page==='talk'){this.dialogue.key(e);return}
    if(this.resting){e.preventDefault();e.stopImmediatePropagation();return}
    const swallow=()=>{e.preventDefault();e.stopImmediatePropagation()};
    if(dialogs.top){if(!['f11'].includes(e.key.toLowerCase())){swallow();dialogs.top.key(e);return}}
    if(this.active?.key(e)){swallow();return}
    if(this.titleScreen.owns(this.page)&&this.titleScreen.key(e))return;const k=e.key.toLowerCase();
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
      if(this.page==='play')this.show('pause');
      else if(['choose','confirm','quit'].includes(this.page))this.show('title');else if(this.page==='map'&&this.subBack==='pause')this.show('pause');else if(this.page!=='title')this.show('play');return;
    }
    const next={i:'bag',b:'bag',m:'map',l:'quests',j:'quests'}[k];if(next&&(this.page==='play'||this.page===next)){e.preventDefault();e.stopImmediatePropagation();this.show(this.page==='play'?next:'play')}
  }
  fullscreen(){const job=document.fullscreenElement?document.exitFullscreen():this.host.requestFullscreen?.();job?.catch(()=>this.game.hud.toast('Fullscreen is unavailable in this browser view.'))}
  // reuse: take over the screen already shown (the early title) without rebuilding it.
  show(page,{reuse=false}={}){
    clearItemTip();
    if(page!=='play'){this.gaitPanel.panel.hidden=true;this.groundDebug.hidden=true}
    const oldPage=this.page;if(oldPage==='masks')this.gallery.close();this.active?.dispose?.();this.active=null;dialogs.top?.close(false);
    const g=this.game;if(page==='talk'||page==='shop')g.player.root.userData.blade?.stow();this.page=page;this.host.dataset.screen=page;g.controller.enabled=page==='play';
    this.cursor.pageChanged(oldPage,page);
    g.controller.keys.clear();g.controller.gripPressed=false;g.controller.clickAttack=false;g.controller.orbitInput.cancel();g.controller.queuedSkill=null;
    if(page!=='play'&&document.pointerLockElement)document.exitPointerLock();
    if(page!=='map')this.mapObjective=null;
    if(!reuse)this.overlay.replaceChildren();if(page==='masks'){this.gallery??=new MaskGallery(this);this.gallery.open(this.overlay);return}if(page==='talk'){this.dialogue.open(this.speaker,this.overlay);return}if(page==='quests'){this.journal.open(this.overlay);return}
    if(this.titleScreen.owns(page)){if(!reuse)this.titleScreen.open(page);return}
    this.titleScreen.leave();this.titleScreen.backdropFor(page);// hide the title art as soon as play starts
    if(page==='play')this.subBack=null;
    if(page==='play'){g.canvas.focus({preventScroll:true});if(oldPage!=='talk')this.host.animate([{opacity:.35},{opacity:1}],{duration:330});return}
    const screens={settings:()=>this.settings,controls:()=>new ControlsScreen(this),credits:()=>new CreditsScreen(this),bag:()=>new BagScreen(this),
      character:()=>new CharacterScreen(this),map:()=>new MapScreen(this),shop:()=>new ShopScreen(this),cooking:()=>new CookingScreen(this)};
    if(page==='audio'){this.page='settings';this.host.dataset.screen='settings';this.settings.tab='audio';page='settings'}
    if(page==='inn'){innScreen(this,this.overlay);return}
    if(screens[page]){this.active=screens[page]();this.active.open(this.overlay);g.audio.uiTick?.()}
  }
  refreshSlots(){
    const p=this.game.provisions;
    Array.from(this.bar.children).forEach((b,i)=>{
      const name=p.slots[i];b.textContent=(i+1)+' · '+(name?name+' ×'+(p.food[name]||0):'—');
      if(name)b.prepend(itemIcon(name,28));b.title=name||'Assign food in the field pack';b.disabled=!name;
    });
  }
  quickUse(i){const p=this.game.provisions;if(p.slots[i]){this.game.hud.toast(p.eat(p.slots[i]));this.refreshSlots()}}
  async newGame(){if(this.resting)return;this.resting=true;this.overlay.querySelectorAll('button').forEach(b=>b.disabled=true);await this.game.audio.fadeBeforeRestart();SaveSystem.save({heroSelectionVersion:2,hero:this.choice});sessionStorage.setItem('crownvale-start','1');location.reload()}
  map(container){
    const canvas=document.createElement('canvas');canvas.width=920;canvas.height=560;canvas.className='map-sheet';container.append(canvas);
    const g=this.game,p=g.player.root.position;
    // Touch: drag to pan, pinch to zoom; reset each time the map opens.
    const view={x:0,z:0,zoom:1,scale:1},fingers=new Map(),origin={x:0,z:0};let pinch=null;
    const redraw=()=>this.drawMap?.();
    canvas.addEventListener('pointerdown',e=>{if(e.pointerType!=='touch')return;try{canvas.setPointerCapture(e.pointerId)}catch{}fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(fingers.size===2){const [a,b]=[...fingers.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,zoom:view.zoom}}});
    canvas.addEventListener('pointermove',e=>{const f=fingers.get(e.pointerId);if(!f)return;
      if(fingers.size>=2&&pinch){f.x=e.clientX;f.y=e.clientY;const [a,b]=[...fingers.values()];view.zoom=Math.min(8,Math.max(.4,pinch.zoom*(Math.hypot(a.x-b.x,a.y-b.y)||1)/pinch.d));redraw();return}
      const px=canvas.width/2/canvas.clientWidth;// css px → map units
      view.x-=(e.clientX-f.x)*px/view.scale;view.z-=(e.clientY-f.y)*px/view.scale;f.x=e.clientX;f.y=e.clientY;redraw()});
    const lift=e=>{fingers.delete(e.pointerId);if(fingers.size<2)pinch=null};
    canvas.addEventListener('pointerup',lift);canvas.addEventListener('pointercancel',lift);
    this.drawMap=()=>{
      const overview=!!this.mapOverview;
      const ctx=canvas.getContext('2d');ctx.resetTransform();ctx.clearRect(0,0,920,560);ctx.scale(2,2);
      const focus=(!overview&&this.mapObjective?.point)||origin;
      if(focus!==view.focus){view.focus=focus;view.x=view.z=0}
      const center={x:focus.x+view.x,z:focus.z+view.z};
      const points=[p,...g.guidance.path,g.guidance.target?.point].filter(Boolean);
      const radius=(overview?760:Math.max(40,...points.map(v=>Math.max(Math.abs(v.x-focus.x),Math.abs(v.z-focus.z))+5)))/view.zoom,scale=125/radius;view.scale=scale;
      ctx.translate(230,140);ctx.scale(scale,scale);ctx.translate(-center.x,-center.z);
      if(overview){
        for(let z=-750;z<750;z+=50)for(let x=-750;x<750;x+=50){ctx.fillStyle=regionAt(x+25,z+25).color;ctx.fillRect(x,z,50,50)}
        for(const region of regions){ctx.fillStyle='#172b31';ctx.font=10/scale+'px sans-serif';ctx.textAlign='center';ctx.fillText(region.name,region.x,region.z+55)}
        ctx.textAlign='start';
      }
      ctx.strokeStyle='#6ea7a5';ctx.lineWidth=3;ctx.beginPath();for(let z=Math.max(-223,center.z-radius);z<Math.min(223,center.z+radius);z++)ctx.lineTo(riverX(z),z);ctx.stroke();
      drawWestmere(ctx);ctx.strokeStyle='#c0ab7f';ctx.lineWidth=.9;ctx.beginPath();route.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke();
      const known=crownvale.landmarks.filter(l=>g.discovered.has(l.id));for(const l of known){ctx.fillStyle='#f4ce81';ctx.fillRect(l.x-1,l.z-1,2,2);ctx.fillStyle='#fff1d1';ctx.font=(12/scale)+'px sans-serif';ctx.fillText(l.name,l.x+2,l.z-1)}
      drawGuide(ctx,g.guidance,scale,p);
      if(this.mapObjective){
        ctx.save();ctx.translate(focus.x,focus.z);ctx.rotate(Math.PI/4);ctx.fillStyle='#ffdb82';
        ctx.fillRect(-4/scale,-4/scale,8/scale,8/scale);ctx.restore();
        ctx.fillStyle='#fff4cf';ctx.font=12/scale+'px sans-serif';ctx.fillText(this.mapObjective.name,focus.x+7/scale,focus.z-6/scale);
      }
      ctx.fillStyle='#9cffee';ctx.beginPath();ctx.arc(p.x,p.z,Math.max(2,2/scale),0,7);ctx.fill();
    };this.drawMap();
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
    dialogs.top?.tick(dt);if(!dialogs.top)this.active?.tick?.(dt);
    if(this.page==='play'){
      g.played=(g.played??g.saved.played??0)+dt;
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
    if(this.titleScreen.owns(this.page)&&!this.titleScreen.isTitle(this.page))this.titleScreen.tick(dt);
    const artwork=this.titleScreen.backdropFor(this.page);
    if(artwork&&this.titleScreen.isTitle(this.page))this.titleScreen.tick(dt);
    if(!artwork&&(this.titleScreen.isTitle(this.page)||(['settings','controls','credits'].includes(this.page)&&this.back==='title'))){
      this.titleScreen.tick(dt);
      this.clock+=dt;const shot=this.titleShot,k=.5-.5*Math.cos(this.clock*shot.speed);
      g.camera.position.set(...shot.from.map((v,i)=>v+(shot.drift[i])*k));g.camera.lookAt(...shot.to.map((v,i)=>v+shot.drift[i]*k*.6));
      g.world.update(this.clock,g.camera.position,g.player.root.position,g.shrineLights.size===3,16.8,g.clock.day);// golden hour for the title flyover
    }
    if(this.page==='map'){g.guidance.advanceSearch();this.drawMap()}
    if(this.page==='character'){this.figure.rotation.y+=dt*.65;this.figure.userData.animate?.('idle',dt);this.painter.render(this.studio,this.lens)}
    if(artwork)return true;// the artwork covers the screen: no need to draw the world behind it
    g.post.render();this.titleScreen.captureArt(g.renderer.domElement);return true;
  }
}
