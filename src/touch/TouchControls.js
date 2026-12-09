// On-screen controls for phones and tablets (shown only while input.mode is 'touch').
//
//   left half   floating joystick: appears under the thumb and follows it; push further to run,
//               double-tap and hold to sprint
//   right half  drag to turn the camera, pinch with two fingers to zoom
//   cluster     Attack (tap = sword, hold = heavy), Jump (also opens the glider), Dash, Climb, Sprint
//   interact    the nearest interaction as a large button above the cluster, other nearby ones as chips
//   HUD         pause, quest path and field pack buttons; minimap → map, quest tracker → quest log
//
// The controls drive the game the same way the keyboard does (controller.keys / tapLight / gripPressed)
// plus controller.analog for the stick, so gameplay code needs no touch-specific branches.
import {input,device,touchPrefs,onTouchPref,setTouchPref,vibrate} from './device.js';
import {cameraConfig} from '../data/cameraConfig.js';
import {itemIcon,iconUrl} from '../ui/itemIcons.js';
import {Vector3} from 'three';

const cfg=cameraConfig.orbit;
const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const clamp=(v,a,b)=>Math.min(b,Math.max(a,v));
const ICONS={
  bag:'<path d="M6 8h12l1 13H5z"/><path d="M9 8V6a3 3 0 0 1 6 0v2M9 12h6"/>',
  compass:'<circle cx="12" cy="12" r="9"/><path d="m15.5 8.5-2 5-5 2 2-5z"/>',
  pause:'<path d="M8 5v14M16 5v14" stroke-width="3"/>',
};
const icon=name=>{const s=document.createElementNS('http://www.w3.org/2000/svg','svg');s.setAttribute('viewBox','0 0 24 24');s.setAttribute('aria-hidden','true');s.innerHTML=ICONS[name];return s};
// Button centers measured from the bottom-right corner (mirrored for left-handed mode), in px at
// size 1. The layout editor stores its own positions in touchPrefs.layout.
export const BUTTONS={
  attack:{label:'Attack',size:78,at:[74,74],icon:'⚔'},
  jump:{label:'Jump',size:62,at:[168,56],icon:'⤒'},
  dash:{label:'Dash',size:56,at:[62,168],icon:'»'},
  climb:{label:'Climb',size:52,at:[146,146],icon:'⛰'},
  sprint:{label:'Sprint',size:48,at:[244,44],icon:'≫'},
};
const STICK=58;
const capture=(node,e)=>{try{node.setPointerCapture(e.pointerId)}catch{}};// joystick radius in px

export class TouchControls{
  constructor(game){
    this.g=game;this.c=game.controller;
    const world=document.querySelector('#world'),hud=document.querySelector('#hud');
    // The gesture surface sits under the HUD, so HUD buttons still take their own taps.
    this.surface=el('div','touch-surface');world.insertBefore(this.surface,hud);
    this.root=el('div','touch-controls');this.root.setAttribute('aria-label','Touch controls');world.append(this.root);
    this.stickBase=el('div','touch-stick');this.knob=el('i','touch-knob');this.stickBase.append(this.knob);this.surface.append(this.stickBase);
    this.buttons={};
    for(const [id,def] of Object.entries(BUTTONS)){
      const b=el('button','touch-btn tb-'+id);b.type='button';b.dataset.quiet='';b.setAttribute('aria-label',def.label);
      b.append(el('b','',def.icon),el('span','',def.label));this.root.append(b);this.buttons[id]=b;
    }
    this.interact=el('button','touch-interact');this.interact.type='button';this.interact.dataset.quiet='';this.interact.hidden=true;
    this.chips=el('div','touch-chips');this.root.append(this.chips,this.interact);
    // HUD additions: field pack next to the quest tracker, quest path and pause by the minimap.
    this.bag=el('button','touch-hud tb-bag');this.bag.setAttribute('aria-label','Field pack');this.bag.append(icon('bag'));
    this.path=el('button','touch-hud tb-path');this.path.setAttribute('aria-label','Show quest path');this.path.append(icon('compass'));
    this.pause=el('button','touch-hud tb-pause');this.pause.setAttribute('aria-label','Pause');this.pause.append(icon('pause'));
    for(const b of [this.bag,this.path,this.pause]){b.type='button';hud.append(b)}
    this.bag.onclick=()=>this.playing&&game.menus.show('bag');
    this.path.onclick=()=>this.playing&&game.guidance.trigger();
    this.pause.onclick=()=>this.playing&&game.menus.show('pause');

    this.touches=new Map();this.stick=null;this.lastStickEnd=0;this.sprintToggle=false;this.addedShift=false;this.point=new Vector3();
    this.bindSurface();this.bindButtons();this.bindInteract();this.applyPrefs();
    onTouchPref(()=>this.applyPrefs());
    addEventListener('resize',()=>this.applyPrefs());
    input.onChange(()=>this.release());
    this.feedback();this.lifecycle();
    const loop=()=>{this.update();requestAnimationFrame(loop)};requestAnimationFrame(loop);
  }
  get playing(){return this.g.menus?.page==='play'&&this.c.enabled!==false}

  // ---- Joystick and camera ----
  bindSurface(){
    const s=this.surface;
    s.addEventListener('pointerdown',e=>{
      if(e.pointerType==='mouse'||!this.playing)return;
      e.preventDefault();capture(s,e);
      const left=e.clientX<innerWidth*.5!==touchPrefs.leftHanded;
      if(left&&!this.stick){
        const now=performance.now();
        this.stick={id:e.pointerId,ox:e.clientX,oy:e.clientY,x:e.clientX,y:e.clientY,sprint:now-this.lastStickEnd<300};
        this.showStick();this.applyStick();return;
      }
      this.touches.set(e.pointerId,{x:e.clientX,y:e.clientY});
      if(this.touches.size===2){const [a,b]=[...this.touches.values()];this.pinch={d:Math.hypot(a.x-b.x,a.y-b.y)||1,zoom:this.c.zoom}}
    });
    s.addEventListener('pointermove',e=>{
      if(this.stick?.id===e.pointerId){
        const st=this.stick;st.x=e.clientX;st.y=e.clientY;
        // The base follows the thumb once it is pushed past the edge.
        const dx=st.x-st.ox,dy=st.y-st.oy,d=Math.hypot(dx,dy),r=STICK*touchPrefs.size;
        if(d>r){st.ox=st.x-dx/d*r;st.oy=st.y-dy/d*r}
        this.showStick();this.applyStick();return;
      }
      const t=this.touches.get(e.pointerId);if(!t)return;
      if(this.touches.size>=2&&this.pinch){
        t.x=e.clientX;t.y=e.clientY;const [a,b]=[...this.touches.values()];
        this.c.zoom=clamp(this.pinch.zoom*this.pinch.d/(Math.hypot(a.x-b.x,a.y-b.y)||1),cfg.minDistance,cfg.maxDistance);return;
      }
      this.look(e.clientX-t.x,e.clientY-t.y);t.x=e.clientX;t.y=e.clientY;
    });
    const end=e=>{
      if(this.stick?.id===e.pointerId){this.lastStickEnd=performance.now();this.stick=null;this.applyStick();this.showStick();return}
      this.touches.delete(e.pointerId);if(this.touches.size<2)this.pinch=null;
    };
    s.addEventListener('pointerup',end);s.addEventListener('pointercancel',end);s.addEventListener('lostpointercapture',end);
    // iOS: block page pinch-zoom and the magnifier while playing.
    for(const n of ['gesturestart','gesturechange'])document.addEventListener(n,e=>{if(input.touch)e.preventDefault()},{passive:false});
    s.addEventListener('touchstart',e=>e.preventDefault(),{passive:false});
    s.addEventListener('contextmenu',e=>e.preventDefault());
  }
  look(dx,dy){
    const c=this.c,gain=cfg.radiansPerPixel*1.45*touchPrefs.sensitivity;
    c.yaw-=dx*gain;c.lastLook=performance.now();
    c.pitch=clamp(c.pitch+dy*gain*(touchPrefs.invertY?-1:1),cfg.minPitch,cfg.maxPitch);
  }
  applyStick(){
    const a=this.c.analog,st=this.stick;
    if(!st){a.active=false;a.x=a.y=0;if(this.sprintToggle)this.setSprint(false);this.syncShift();return}
    const r=STICK*touchPrefs.size;a.active=true;a.x=clamp((st.x-st.ox)/r,-1,1);a.y=clamp(-(st.y-st.oy)/r,-1,1);
    this.syncShift();
  }
  showStick(){
    const st=this.stick,b=this.stickBase;b.classList.toggle('active',!!st);b.classList.toggle('sprint',!!st?.sprint||this.sprintToggle);
    if(!st){b.style.removeProperty('left');b.style.removeProperty('top');this.knob.style.transform='';return}
    b.style.left=st.ox+'px';b.style.top=st.oy+'px';this.knob.style.transform=`translate(${st.x-st.ox}px,${st.y-st.oy}px)`;
  }
  // Sprint: the toggle button, or a double-tap-and-hold on the stick. Shift is what the
  // controller reads for sprinting, so add it while either is on.
  setSprint(on){this.sprintToggle=on;this.buttons.sprint.classList.toggle('on',on);this.showStick();this.syncShift()}
  syncShift(){
    const want=!!(this.sprintToggle||this.stick?.sprint)&&this.playing,keys=this.c.keys;
    if(want)keys.add('shift');else if(this.addedShift)keys.delete('shift');this.addedShift=want;
  }

  // ---- Action buttons ----
  bindButtons(){
    const c=this.c,B=this.buttons;
    const press=(b,down,up)=>{
      b.addEventListener('pointerdown',e=>{
        if(e.pointerType==='mouse'&&!this.root.classList.contains('editing'))return;
        e.preventDefault();e.stopPropagation();
        if(this.root.classList.contains('editing')){this.drag(b,e);return}
        if(!this.playing)return;
        capture(b,e);b.classList.add('pressed');down(e);
      });
      const lift=e=>{if(!b.classList.contains('pressed'))return;b.classList.remove('pressed');up?.(e)};
      b.addEventListener('pointerup',lift);b.addEventListener('pointercancel',lift);b.addEventListener('lostpointercapture',lift);
      b.addEventListener('contextmenu',e=>e.preventDefault());
    };
    // Attack: a tap swings the sword on release; holding past 0.32 s swings the heavy attack.
    press(B.attack,()=>{this.heavyDone=false;clearTimeout(this.heavyTimer);this.heavyTimer=setTimeout(()=>{if(B.attack.classList.contains('pressed')&&this.playing){c.tapHeavy=true;this.heavyDone=true;vibrate(12)}},320)},
      ()=>{clearTimeout(this.heavyTimer);if(!this.heavyDone&&this.playing)c.tapLight=true});
    press(B.jump,()=>c.keys.add(' '),()=>c.keys.delete(' '));
    press(B.dash,()=>c.keys.add('q'),()=>c.keys.delete('q'));
    press(B.climb,()=>{if(this.sprintToggle)this.setSprint(false);c.gripPressed=true});
    press(B.sprint,()=>this.setSprint(!this.sprintToggle));
  }

  // ---- Interactions ----
  bindInteract(){
    const g=this.g;
    const use=option=>{
      if(!this.playing)return;
      if(g.interactionSystem.interact(option)){g.controller.interactTime=.5;g.audio.click?.();vibrate(8)}
    };
    // Tap = interact with the nearest option; hold = collect every drop around (like holding F).
    this.interact.addEventListener('pointerdown',e=>{
      e.preventDefault();e.stopPropagation();if(!this.playing)return;
      this.interact.classList.add('pressed');this.looted=false;clearTimeout(this.lootTimer);
      this.lootTimer=setTimeout(()=>{if(this.interact.classList.contains('pressed')&&this.playing){this.looted=g.interactionSystem.lootAll()>0;if(this.looted)vibrate(15)}},420);
    });
    const lift=e=>{if(!this.interact.classList.contains('pressed'))return;this.interact.classList.remove('pressed');clearTimeout(this.lootTimer);if(!this.looted&&e.type==='pointerup')use(this.shown)};
    this.interact.addEventListener('pointerup',lift);this.interact.addEventListener('pointercancel',lift);
    this.interact.addEventListener('contextmenu',e=>e.preventDefault());
    this.chips.addEventListener('click',e=>{const chip=e.target.closest('.touch-chip');if(chip)use(chip.option)});
  }
  presentInteract(){
    const sys=this.g.interactionSystem,active=this.playing?sys.active:null;
    if(active!==this.shown||active?.label!==this.shownLabel){
      this.shown=active;this.shownLabel=active?.label;this.interact.hidden=!active;
      if(active){
        const url=active.item&&iconUrl(active.item);
        this.interact.replaceChildren(url?itemIcon(active.item,34):el('b','touch-i-mark','✋'),el('span','',active.label));
      }
    }
    const others=active?sys.options.filter(o=>o!==active).slice(0,3):[];
    const key=others.map(o=>o.label).join('|');
    if(key!==this.chipKey){
      this.chipKey=key;
      this.chips.replaceChildren(...others.map(o=>{const b=el('button','touch-chip');b.type='button';b.dataset.quiet='';b.option=o;
        if(o.item&&iconUrl(o.item))b.append(itemIcon(o.item,22));b.append(el('span','',o.label));return b}));
    }
    // Keep the chips clear of Akari: they may only reach as far left as her projected right side.
    if(others.length){
      const g=this.g,canvas=g.canvas,w=canvas.clientWidth,p=this.point;
      p.copy(g.controller.renderPosition);p.y+=1.1;p.applyMatrix4(g.camera.matrixWorldInverse);p.x+=.45;p.applyMatrix4(g.camera.projectionMatrix);
      const hero=(p.x+1)*w/2,box=this.interact.getBoundingClientRect(),cs=this.chips.style;
      cs.bottom=(innerHeight-box.bottom+(box.height-44)/2)+'px';
      if(touchPrefs.leftHanded){
        // Mirrored: chips to the right of the pill, kept clear of Akari's left side.
        p.copy(g.controller.renderPosition);p.y+=1.1;p.applyMatrix4(g.camera.matrixWorldInverse);p.x-=.45;p.applyMatrix4(g.camera.projectionMatrix);
        cs.left=box.right+8+'px';cs.right='';cs.maxWidth=Math.max(0,(p.x+1)*w/2-12-box.right-8)+'px';
      }else{cs.right=(innerWidth-box.left+8)+'px';cs.left='';cs.maxWidth=Math.max(0,box.left-hero-20)+'px'}
    }
  }

  // ---- Per frame: button states and labels ----
  update(){
    const touch=input.touch;
    if(!touch||!this.playing){if(this.stick||this.touches.size)this.release();return}
    const c=this.c,B=this.buttons;
    const glide=c.canGlide&&!c.gliding;B.jump.classList.toggle('glide',glide);
    B.jump.lastChild.textContent=c.gliding?'Close':glide?'Glide':'Jump';
    B.climb.lastChild.textContent=c.climbing?'Let go':'Climb';B.climb.classList.toggle('on',!!c.climbing);
    B.attack.style.setProperty('--cd',(c.attacking/c.attackDuration||0)*360+'deg');
    B.dash.style.setProperty('--cd',(c.dash/.22||0)*360+'deg');B.dash.classList.toggle('off',c.stamina<=.2);
    this.presentInteract();
    if(this.addedShift!==!!((this.sprintToggle||this.stick?.sprint)&&this.playing))this.syncShift();
  }
  // Drop every held control (menu opened, input switched to the mouse, app backgrounded).
  release(){
    this.stick=null;this.touches.clear();this.pinch=null;
    const a=this.c.analog;a.active=false;a.x=a.y=0;
    for(const b of Object.values(this.buttons))b.classList.remove('pressed');
    for(const k of [' ','q'])this.c.keys.delete(k);
    if(this.sprintToggle)this.setSprint(false);this.syncShift();this.showStick();
  }

  // ---- Settings: size, opacity, left-handed, custom layout ----
  applyPrefs(){
    const r=this.root.style,s=touchPrefs.size;
    document.documentElement.style.setProperty('--touch-opacity',touchPrefs.opacity);
    document.documentElement.style.setProperty('--touch-size',s);
    document.documentElement.classList.toggle('touch-left',!!touchPrefs.leftHanded);
    // Small screens get slightly smaller buttons so the cluster never reaches the middle.
    const fit=Math.min(1,Math.max(.78,Math.min(innerWidth,innerHeight)/400));
    for(const [id,def] of Object.entries(BUTTONS)){
      const b=this.buttons[id],[x,y]=touchPrefs.layout[id]||def.at.map(v=>v*fit*s);
      b.style.setProperty('--x',x+'px');b.style.setProperty('--y',y+'px');b.style.setProperty('--d',def.size*s*fit+'px');
    }
    const at=touchPrefs.layout.interact||[132*fit*s,236*fit*s];
    this.interact.style.setProperty('--x',at[0]+'px');this.interact.style.setProperty('--y',at[1]+'px');
    r.setProperty('--stick',STICK*s+'px');
  }
  drag(b,e){
    const id=Object.keys(this.buttons).find(k=>this.buttons[k]===b)||'interact';
    capture(b,e);b.classList.add('dragging');
    const move=m=>{
      const x=touchPrefs.leftHanded?m.clientX:innerWidth-m.clientX,y=innerHeight-m.clientY;
      this.layout[id]=[clamp(x,24,innerWidth-24),clamp(y,24,innerHeight-24)];
      b.style.setProperty('--x',this.layout[id][0]+'px');b.style.setProperty('--y',this.layout[id][1]+'px');
    };
    const up=()=>{b.classList.remove('dragging');b.removeEventListener('pointermove',move);b.removeEventListener('pointerup',up);b.removeEventListener('pointercancel',up)};
    b.addEventListener('pointermove',move);b.addEventListener('pointerup',up);b.addEventListener('pointercancel',up);
  }
  // Layout editor: the controls over a dimmed screen; drag any of them, then Save or Reset.
  editLayout(){
    return new Promise(resolve=>{
      this.layout={...touchPrefs.layout};this.root.classList.add('editing');
      this.interact.hidden=false;this.interact.replaceChildren(el('b','touch-i-mark','✋'),el('span','','Interact'));this.shown=undefined;
      if(!this.interactDrag){this.interactDrag=true;this.interact.addEventListener('pointerdown',e=>{if(this.root.classList.contains('editing')){e.stopImmediatePropagation();this.drag(this.interact,e)}},true)}
      const bar=el('div','touch-edit-bar');bar.append(el('p','','Drag the buttons where your thumbs rest.'));
      const done=(save)=>{
        if(save)setTouchPref('layout',this.layout);
        bar.remove();this.root.classList.remove('editing');this.chipKey=null;this.shown=undefined;this.applyPrefs();resolve(save);
      };
      for(const [text,fn] of [['Reset',()=>{this.layout={};setTouchPref('layout',{});this.applyPrefs()}],['Cancel',()=>done(false)],['Save',()=>done(true)]]){
        const b=el('button','',text);b.type='button';b.onclick=fn;bar.append(b);
      }
      this.root.append(bar);
    });
  }

  // ---- Vibration on hits and pickups (Android; iOS has no vibration API) ----
  feedback(){
    const g=this.g,impact=g.combat.onImpact;
    g.combat.onImpact=(...args)=>{impact?.(...args);vibrate(args[2]?28:14)};
    const pickup=g.hud.pickup.bind(g.hud);g.hud.pickup=(...args)=>{pickup(...args);vibrate(10)};
    const hurt=g.takeDamage.bind(g);g.takeDamage=d=>{const before=g.health;hurt(d);if(g.health<before)vibrate(35)};
  }

  // ---- Phone life cycle: backgrounded app, rotation ----
  // Leaving the app (home button, app switcher, a call) pauses the game and saves; on return the
  // pause menu is waiting and audio resumes. Turning the phone to portrait pauses too.
  lifecycle(){
    const g=this.g;
    const away=()=>{
      try{g.save()}catch{}
      this.release();
      if((device.mobile||input.touch)&&g.menus?.page==='play')g.menus.show('pause');
    };
    document.addEventListener('visibilitychange',()=>{if(document.hidden)away();else this.resumeAudio()});
    addEventListener('pagehide',()=>{try{g.save()}catch{}});
    addEventListener('freeze',()=>{try{g.save()}catch{}});
    const portrait=matchMedia('(orientation: portrait)');
    const turned=()=>{if(portrait.matches&&device.mobile&&g.menus?.page==='play'){this.release();g.menus.show('pause')}};
    portrait.addEventListener?.('change',turned);addEventListener('resize',turned);addEventListener('orientationchange',turned);
    const resume=()=>this.resumeAudio();
    for(const n of ['touchend','pointerup'])addEventListener(n,resume,{capture:true,passive:true});
  }
  resumeAudio(){const ctx=this.g.audio?.ctx;if(ctx&&ctx.state!=='running'&&!document.hidden)ctx.resume().catch(()=>{})}
}
