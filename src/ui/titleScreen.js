import './title.css';
import {SaveSystem} from '../systems/SaveSystem.js';
import {crownvale} from '../data/crownvale.js';
import {regionAt} from '../terrain/frontiers.js';
import {mainCharacter,playableCharacters,heroPortraits,savedCharacter} from '../characters/config.js';
import {version} from '../../package.json';
import {loadingScreen} from './loadingScreen.js';
import {createTitleScene,titleArt} from './titleScene.js';
import {MenuItem,KeyHints,confirmDialog,uiSound,dialogs} from './components/index.js';

// Main-menu family: title, new-journey confirmation, hero choice and quit. Plain text items with a
// gold diamond, underline and light streak on the selected one; mouse, keyboard and gamepad drive it.
const TITLE_PAGES=new Set(['title','confirm','choose','quit']);
const PAGES=new Set([...TITLE_PAGES,'pause','leave']);// leave = quit-to-title confirmation
const heroNotes={Liora:'Silver ribbon',Rowan:'Ember scarf'};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
// Title artwork (public/assets/art). While it is missing the 3D flyover stays as a fallback.
export const TITLE_ART='assets/art/title_background.jpg';
export const MOTION_KEY='yokai-menu-motion';
// Saved level (an older 'on' means full). Default: off with reduced motion, light on weak devices.
export function motionLevel(){
  const saved=localStorage.getItem(MOTION_KEY);
  if(saved==='on'||saved==='full')return 'full';if(saved==='light'||saved==='off')return saved;
  if(matchMedia('(prefers-reduced-motion: reduce)').matches)return 'off';
  return (navigator.hardwareConcurrency||8)<=4||(navigator.deviceMemory||8)<=4?'light':'full';
}

export function placeName(x,z){
  const near=crownvale.landmarks.map(l=>[Math.hypot(x-l.x,z-l.z),l]).sort((a,b)=>a[0]-b[0])[0];
  return near&&near[0]<45?near[1].name:regionAt(x,z).name;
}
const playTime=seconds=>{const s=Math.round(seconds||0);return (s>=3600?Math.floor(s/3600)+'h ':'')+Math.floor(s%3600/60)+'m'};
export function saveSummary(save){
  if(!save)return '';
  const p=save.position,parts=[];
  if(p&&Number.isFinite(p.x))parts.push(placeName(p.x,p.z));
  if(Number.isFinite(save.time))parts.push('Day '+(Math.floor(save.time/24)+1));
  if((save.played||0)>=60)parts.push(playTime(save.played)+' played');
  return parts.join(' · ');
}

export class TitleScreen{
  constructor(menus){
    // started: the start screen (logo + "Press Start") has been passed this session.
    this.menus=menus;this.index=0;this.started=false;this.startedAt=0;this.items=[];this.busy=false;this.pad={};
    this.motion=motionLevel();
    this.backdrop=document.createElement('div');this.backdrop.className='title-art';this.backdrop.setAttribute('aria-hidden','true');
    const frame=document.createElement('div');frame.className='title-art-frame';const art=new Image();art.alt='';art.decoding='async';
    const sun=document.createElement('i');sun.className='title-sun';frame.append(art,sun);this.backdrop.append(frame);
    menus.host.insertBefore(this.backdrop,menus.host.querySelector('#overlay'));
    this.artReady=false;
    if(!titleArt.layered)art.src=TITLE_ART;else art.remove();
    this.motes=new Motes(menus.host);
    this.scene=createTitleScene(frame,titleArt.layered?null:art);
    // Nothing shows until the artwork is decoded (the page stays dark indigo), then the scene and
    // the menu fade in together.
    // If the scene fails to start (WebGL or texture errors) or the artwork is very slow, the screen
    // must not stay empty: after 4 s the title shows with whatever is there.
    menus.host.classList.add('title-wait');
    // shown: resolves once the fade-in has finished, so heavy loading can start without stalling it.
    this.shown=new Promise(resolve=>{this.markShown=resolve});
    const show=()=>{if(!menus.host.classList.contains('title-wait'))return;menus.host.classList.remove('title-wait');this.root?.classList.add('first');setTimeout(this.markShown,500)};
    setTimeout(show,4000);
    this.scene.ready.catch(error=>{console.error('Title scene failed to start:',error);return false}).then(ok=>{
      this.artReady=ok;menus.host.classList.toggle('art-ready',ok);menus.host.classList.toggle('living',ok&&this.scene.webgl);
      show();
      if(ok)this.scene.begin();
      this.applyMotion();
    });
    // Start screen: any click or tap passes it (keys and gamepad in key() and tick()).
    window.addEventListener('pointerdown',()=>{if(this.waiting())this.start()});
    this.applyMotion();
    this.veil=document.createElement('div');this.veil.className='title-veil';menus.host.append(this.veil);
    window.addEventListener('pointermove',e=>{this.pointer={x:e.clientX,y:e.clientY}},{capture:true,passive:true});
  }
  owns(page){return PAGES.has(page)}
  isTitle(page){return TITLE_PAGES.has(page)}
  // The artwork covers title pages and the panels opened from the title.
  backdropFor(page){
    const on=this.isTitle(page)||(this.menus.back==='title'&&['settings','controls','audio','credits'].includes(page));
    this.backdrop.classList.toggle('on',on);return on&&this.artReady;
  }
  // Menu background motion: 'full', 'light' (fewer particles, no shader effects) or 'off' (still image).
  setMotion(level){this.motion=level;localStorage.setItem(MOTION_KEY,level);this.applyMotion()}
  applyMotion(){
    this.backdrop.classList.toggle('still',this.motion==='off');
    this.scene.setLevel(this.motion);
    if(this.artReady)this.motes.show(false);
  }

  open(page){
    const save=SaveSystem.load();
    const inGame=!this.isTitle(page);this.motes.show(!inGame&&!this.artReady);
    const root=document.createElement('div');root.className='title-screen live page-'+page+(inGame?' in-game':'')+(page!=='title'||this.started?' awake':'');
    this.root=root;this.menus.overlay.append(root);
    if(!inGame){
      const logo=document.createElement('header');logo.className='title-logo';
      logo.innerHTML='<h1>Yokai Horizon</h1><i class="ornament" aria-hidden="true"></i>';
      root.append(logo);
    }
    const body=document.createElement('div');body.className='title-body';root.append(body);
    const heading=(text,note)=>{
      const h=document.createElement('h2');h.textContent=text;body.append(h);
      if(note){const p=document.createElement('p');p.className='title-note';p.textContent=note;body.append(p)}
    };
    const items=[];const add=(label,action,sub,minor=false)=>items.push({label,action,sub,minor});
    const m=this.menus,g=m.game;
    const paused=()=>{const h=document.createElement('div');h.className='pause-heading';h.setAttribute('role','heading');h.setAttribute('aria-level','1');h.innerHTML='<span class="pause-title"></span><i class="ornament" aria-hidden="true"></i>';h.querySelector('.pause-title').textContent=page==='pause'?'Paused':'Return to title?';body.append(h)};
    if(page==='title'){
      if(save)add('Continue',()=>this.enterGame(),saveSummary(save));
      add('New Game',()=>m.show(save?'confirm':'choose'));
      add('Settings',()=>{m.back='title';m.show('settings')});
      add('Credits',()=>{m.back='title';m.creditsBack='title';m.show('credits')});
      add('Quit',()=>{try{window.close()}catch{};m.show('quit')});
    }else if(page==='confirm'){
      heading('Start a new journey?','Your current progress will be overwritten.');
      add('Begin anew',()=>m.show('choose'));add('Keep my journey',()=>m.show('title'));
      this.index=1;
    }else if(page==='choose'){
      heading('Choose your wayfarer');
      for(const name of playableCharacters)add(name,()=>this.begin(name),heroNotes[name]||'The wayfarer of Crownvale');
      add('Back',()=>m.show('title'));
      this.index=Math.max(0,playableCharacters.indexOf(m.game.hero??mainCharacter));
    }else if(page==='pause'){
      paused();
      add('Resume',()=>m.show('play'));
      add('Map',()=>{m.subBack='pause';m.show('map')});
      add('Quest Log',()=>{m.subBack='pause';m.show('quests')});
      add('Settings',()=>{m.back='pause';m.show('settings')});
      add('Controls',()=>{m.controlsBack='pause';m.show('controls')});
      add('Unstuck',async()=>{
        const yes=await confirmDialog({title:'Move to safe ground?',message:'You will be placed at the nearest safe spot nearby. Use this if you are stuck in terrain or a building.',yes:'Move me',no:'Cancel'});
        if(m.page!=='pause')return;
        if(!yes){this.busy=false;this.root.classList.remove('leaving');this.items[this.index].button.classList.remove('chosen');return}
        const moved=g.controller.safety.recover();m.show('play');
        if(moved){g.save();g.hud.toast('Returned to safe ground.')}else g.hud.toast('No safer spot nearby.');
      },'Move to the nearest safe spot',true);
      add('Quit to Title',()=>{g.save();m.show('leave')});
      this.index=0;root.append(this.statusCard());
    }else if(page==='leave'){
      paused();
      const note=document.createElement('p');note.className='title-note';note.textContent='Progress saved. You can continue from the title screen.';body.append(note);
      add('Yes',()=>{this.started=true;m.show('title')});add('No',()=>m.show('pause'));// Quit to Title: straight to the menu
      this.index=1;
    }else if(page==='quit'){
      heading('Until next time, wayfarer.','Your journey is saved. You can close this tab now.');
      add('Return to title',()=>m.show('title'));
    }
    if(page==='title')this.index=0;
    const nav=document.createElement('nav');nav.className='title-menu';nav.setAttribute('aria-label','Main menu');
    const reserve=items.some(item=>item.sub);const list=document.createElement('ul');if(reserve)list.className='reserve';nav.append(list);body.append(nav);
    this.items=items.map((item,i)=>{
      const row=document.createElement('li');row.style.setProperty('--i',i);
      const b=MenuItem({label:item.label,sub:reserve?item.sub||'':undefined,minor:item.minor}).el;
      b.onpointerenter=b.onpointermove=()=>{if(this.hoverArmed&&this.index!==i)this.select(i,true)};
      b.onfocus=()=>this.select(i,false);
      b.onclick=()=>{if(performance.now()-this.startedAt<450)return;this.select(i,false);this.confirm()};// not the tap that passed the start screen
      row.append(b);list.append(row);return {...item,button:b};
    });
    // Save slot: the saved hero's face beside Continue.
    const slotFace=save&&page==='title'&&heroPortraits[savedCharacter(save)];
    if(slotFace){const face=document.createElement('img');face.className='save-portrait';face.src=slotFace;face.alt='';this.items[0].button.prepend(face)}
    if(page==='title'){
      const touch=matchMedia('(pointer: coarse)').matches&&!matchMedia('(pointer: fine)').matches;
      const prompt=document.createElement('p');prompt.className='title-prompt';prompt.setAttribute('aria-live','polite');
      prompt.innerHTML='<i class="spark" aria-hidden="true"></i><span></span><i class="spark" aria-hidden="true"></i><b class="petal" aria-hidden="true"></b>';
      prompt.querySelector('span').textContent=touch?'Tap to Start':'Press Start';root.append(prompt);
    }else{
      const hints=KeyHints([{keys:['↑','↓'],label:'Select'},{keys:['Enter'],label:'Confirm',action:()=>this.confirm()},{keys:['Esc'],label:page==='pause'?'Resume':'Back',action:()=>this.back()}]);
      hints.el.classList.add('title-hints');root.append(hints.el);
    }
    const foot=document.createElement('footer');foot.className='title-foot';foot.textContent='v'+version+'  ·  © 2026';root.append(foot);
    this.busy=false;this.select(Math.min(this.index,this.items.length-1),false,true);
    this.armHover();
  }

  // A cursor resting where the menu appears must not steal the default selection: hover only
  // counts once the pointer has really moved since the screen opened.
  armHover(){
    this.hoverArmed=false;this.disarm?.();
    // Browsers send synthetic moves at the same spot when content appears under the cursor.
    let start=this.pointer;
    const move=e=>{
      if(!start){start={x:e.clientX,y:e.clientY};return}
      if(Math.hypot(e.clientX-start.x,e.clientY-start.y)<4)return;
      this.hoverArmed=true;this.disarm();
    };
    window.addEventListener('pointermove',move,true);this.disarm=()=>{window.removeEventListener('pointermove',move,true);this.disarm=null};
  }
  select(i,sound,silent=false){
    if(!this.items.length)return;
    i=(i+this.items.length)%this.items.length;
    if(i!==this.index&&sound&&!silent)this.menus.game.audio.uiTick?.();
    this.index=i;
    this.items.forEach((item,k)=>{item.button.classList.toggle('selected',k===i);item.button.setAttribute('aria-current',k===i?'true':'false')});
    if(document.activeElement!==this.items[i].button&&this.root?.classList.contains('awake'))this.items[i].button.focus({preventScroll:true});
  }
  move(step){this.select(this.index+step,true)}
  // On the start screen, ready for the first key, click or tap (the title is already visible).
  waiting(){return this.menus.page==='title'&&!this.started&&!this.busy&&!this.menus.host.classList.contains('title-wait')}
  // Passes the start screen: a soft chime, the prompt fades out, the menu fades in item by item.
  start(){
    if(this.started)return;this.started=true;this.startedAt=performance.now();
    this.menus.game.audio.uiChime?.(true);
    this.select(0,false,true);this.root?.classList.add('awake');
    setTimeout(()=>this.items[this.index]?.button.focus({preventScroll:true}),60);
  }
  async confirm(){
    const item=this.items[this.index];if(!item||this.busy)return;
    this.busy=true;this.menus.game.audio.uiChime?.();
    item.button.classList.add('chosen');this.root.classList.add('leaving');
    await wait(230);item.action();
  }
  back(){
    if(this.busy)return true;const page=this.menus.page;
    if(page==='title'){// Esc on the menu: back to the start screen
      if(!this.started)return true;
      this.started=false;this.busy=true;uiSound('back');this.root.classList.add('leaving');
      wait(200).then(()=>this.menus.show('title'));return true;
    }
    const target={pause:'play',leave:'pause'}[page]??'title';
    this.busy=true;uiSound('back');this.root.classList.add('leaving');
    wait(200).then(()=>this.menus.show(target));return true;
  }
  statusCard(){
    const g=this.menus.game,p=g.player.root.position,card=document.createElement('aside');card.className='pause-status';card.setAttribute('aria-label','Journey status');
    const row=(label,value,extra)=>{if(!value)return;const r=document.createElement('div');const l=document.createElement('small');l.textContent=label;const v=document.createElement('strong');v.textContent=value;r.append(l,v);if(extra){const e=document.createElement('span');e.textContent=extra;r.append(e)}card.append(r)};
    row('Location',placeName(p.x,p.z));
    row('Time',g.clock.label.replace(/^[☀☾] /,'')+'  ·  Day '+(g.clock.day+1));
    row('Played',playTime(g.played??g.saved.played));
    const quest=document.querySelector('#quest-title')?.textContent.trim(),step=document.querySelector('#quest-line')?.textContent.trim();
    row('Quest',quest,step);
    return card;
  }
  async fadeToBlack(){this.veil.classList.add('on');await wait(520)}
  async enterGame(){
    if(this.menus.need)await this.menus.need();// before the game exists: wait for it (loading screen)
    const {finishLoading}=await import('../core/bootSteps.js');
    const g=this.menus.game;
    // Through the loading screen: it finishes whatever is still loading and prepares the first frame.
    await finishLoading(g,()=>{this.motes.show(false);this.menus.show('play')});
  }
  async begin(name){
    // Straight to the loading screen: the page reloads into play, and the reloaded page opens on
    // the same screen, so the player never waits on a bare title picture.
    this.menus.choice=name;loadingScreen.open(['code']);await wait(450);this.menus.newGame();
  }

  // Returns true when the key belongs to the menu.
  key(e){
    const k=e.key.toLowerCase();
    const swallow=()=>{e.preventDefault();e.stopImmediatePropagation();return true};
    if(this.menus.page==='title'&&!this.started){// start screen: any key passes it
      if(['meta','control','alt','shift','tab','capslock'].includes(k)||/^f\d+$/.test(k))return false;
      if(this.waiting()&&!e.repeat)this.start();return swallow();
    }
    if(['w','arrowup'].includes(k)){this.move(-1);return swallow()}
    if(['s','arrowdown','tab'].includes(k)){this.move(e.shiftKey&&k==='tab'?-1:1);return swallow()}
    if(['enter',' ','f'].includes(k)){if(!e.repeat)this.confirm();return swallow()}
    if(k==='escape'){this.back();return swallow()}
    return false;
  }

  tick(dt){
    this.motes.tick(dt);
    if(this.artReady&&this.backdrop.classList.contains('on'))this.scene.tick(dt,this.pointer);
    const pad=[...(navigator.getGamepads?.()||[])].find(Boolean);if(!pad||dialogs.top)return;
    const press=(i,name)=>{const down=!!pad.buttons[i]?.pressed;const edge=down&&!this.pad[name];this.pad[name]=down;return edge};
    const y=pad.axes[1]||0,dir=pad.buttons[12]?.pressed||y<-.55?-1:pad.buttons[13]?.pressed||y>.55?1:0;
    this.padRepeat=Math.max(0,(this.padRepeat||0)-dt);
    if(dir!==this.padDir||(dir&&this.padRepeat===0)){if(dir&&this.root?.classList.contains('awake'))this.move(dir);this.padRepeat=dir===this.padDir?.16:.38;this.padDir=dir}
    const a=press(0,'a'),b=press(1,'b'),start=press(9,'start');
    if(this.menus.page==='title'&&!this.started){if((a||b||start)&&this.waiting())this.start();return}
    if(a||start)this.confirm();else if(b)this.back();
  }
  leave(){this.motes.show(false)}
  // Once per session, keep a small frame of the title flyover to paint behind loading screens.
  captureArt(canvas){
    if(this.captured||this.artReady||this.menus.page!=='title'||this.menus.clock<3)return;
    this.captured=true;
    const width=960,height=Math.round(width*canvas.height/Math.max(1,canvas.width)),copy=document.createElement('canvas');
    copy.width=width;copy.height=height;copy.getContext('2d').drawImage(canvas,0,0,width,height);
    loadingScreen.rememberArt(copy.toDataURL('image/jpeg',.78));
  }
}

// Drifting light motes and a few petals over the flyover.
class Motes{
  constructor(host){
    this.canvas=document.createElement('canvas');this.canvas.className='title-motes';this.canvas.setAttribute('aria-hidden','true');
    host.insertBefore(this.canvas,host.querySelector('#overlay'));
    this.ctx=this.canvas.getContext('2d');this.parts=[];this.visible=false;
    const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;this.count=reduce?0:70;
    for(let i=0;i<this.count;i++)this.parts.push(this.spawn(true));
  }
  spawn(anywhere){
    const petal=Math.random()<.22;
    return {petal,x:Math.random(),y:anywhere?Math.random():petal?-.05:1.05,r:petal?3+Math.random()*3:1+Math.random()*2.4,
      vx:(petal?.018:.006)+Math.random()*.012,vy:petal?.02+Math.random()*.02:-(.006+Math.random()*.014),
      spin:Math.random()*6,spinRate:(Math.random()-.5)*2,phase:Math.random()*6,glow:.35+Math.random()*.6};
  }
  show(on){this.visible=on;this.canvas.classList.toggle('on',on)}
  tick(dt){
    if(!this.visible||!this.count)return;
    const c=this.canvas,ratio=Math.min(devicePixelRatio||1,1.5),w=Math.round(c.clientWidth*ratio),h=Math.round(c.clientHeight*ratio);
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    const g=this.ctx;g.clearRect(0,0,w,h);const t=performance.now()/1000;
    for(let i=0;i<this.parts.length;i++){
      const p=this.parts[i];
      p.x+=p.vx*dt+Math.sin(t*.6+p.phase)*.0006;p.y+=p.vy*dt;p.spin+=p.spinRate*dt;
      if(p.x>1.05||p.y<-.08||p.y>1.08){this.parts[i]=this.spawn(false);this.parts[i].x=Math.random()*.9-.1;continue}
      const x=p.x*w,y=p.y*h,r=p.r*ratio,twinkle=.65+.35*Math.sin(t*1.7+p.phase*3);
      if(p.petal){
        g.save();g.translate(x,y);g.rotate(p.spin);g.scale(1,.55+.35*Math.sin(p.spin*1.3));
        g.fillStyle=`rgba(246,190,200,${.5*p.glow})`;g.beginPath();g.ellipse(0,0,r,r*.6,0,0,Math.PI*2);g.fill();g.restore();
      }else{
        const glow=g.createRadialGradient(x,y,0,x,y,r*4);
        glow.addColorStop(0,`rgba(255,236,190,${.75*p.glow*twinkle})`);glow.addColorStop(.35,`rgba(255,214,150,${.22*p.glow*twinkle})`);glow.addColorStop(1,'rgba(255,210,140,0)');
        g.fillStyle=glow;g.fillRect(x-r*4,y-r*4,r*8,r*8);
      }
    }
  }
}
