// Settings: full screen over the dimmed, blurred title art or paused game. Tabs on top, option
// rows on the left, a description pane on the right, key hints at the bottom. Every change
// applies at once; options that only take effect after a restart say so.
import {el,Tabs,OptionRow,Selector,Slider,Toggle,Action,Navigator,screenFrame,describe,confirmDialog,SectionRow,uiSound} from './components/index.js';
import {cameraConfig} from '../data/cameraConfig.js';
import {cursorKeys} from './FreeCursor.js';
import {motionLevel,MOTION_KEY,TITLE_ART} from './titleScreen.js';
import {guideConfig} from '../data/questGuidance.js';
import {device,input,touchPrefs,setTouchPref,resetTouchPrefs} from '../touch/device.js';

const TABS=[{id:'graphics',label:'Graphics'},{id:'display',label:'Display'},{id:'audio',label:'Audio'},{id:'controls',label:'Controls'},{id:'gameplay',label:'Gameplay'},{id:'language',label:'Language'}];
const TAB_KEY='crownvale-settings-tab';
const orbitKey='crownvale-orbit-';

export class SettingsScreen{
  constructor(menus){this.m=menus;this.tab=sessionStorage.getItem(TAB_KEY)||'graphics';if(!TABS.some(t=>t.id===this.tab))this.tab='graphics'}
  open(host,tab){
    if(tab)this.tab=tab;
    this.tabs=Tabs({tabs:TABS,value:this.tab,onChange:id=>{this.tab=id;sessionStorage.setItem(TAB_KEY,id);this.render(0)}});
    this.frame=screenFrame({title:'Settings',kicker:this.m.back==='title'?'Yokai Horizon':'Paused',tabs:this.tabs,className:'settings-screen'});
    this.frame.hints.set([
      {keys:['Esc'],label:'Back',action:()=>{uiSound('back');this.close()}},
      {keys:['R'],label:'Reset to default',action:()=>this.reset()},
    ]);
    host.append(this.frame.root);
    this.listener=()=>this.sync();this.m.game.pacer.listeners.add(this.listener);
    this.fullscreen=()=>this.sync();document.addEventListener('fullscreenchange',this.fullscreen);
    this.render(0);this.frame.root.focus({preventScroll:true});
  }
  dispose(){this.m.game.pacer.listeners.delete(this.listener);document.removeEventListener('fullscreenchange',this.fullscreen)}
  close(){if(this.leaving)return;this.leaving=true;this.frame.root.classList.add('leaving');setTimeout(()=>{this.leaving=false;this.m.show(this.m.back)},180)}
  render(index){
    const defs=this.defs()[this.tab];
    this.rows=defs.map(d=>d.section?SectionRow(d.section):this.row(d));
    this.frame.list.replaceChildren(...this.rows.map(r=>r.el));this.frame.list.scrollTop=0;
    this.nav=new Navigator(this.rows,{index,onBack:()=>this.close(),onSelect:r=>describe(this.frame.pane,r.info),
      keys:{q:()=>this.tabs.step(-1),e:()=>this.tabs.step(1),r:()=>this.reset()}});
  }
  // d: {label, kind:'select'|'slider'|'toggle'|'action', get, set, options, min, max, step, format, desc, perf, note, restart, preview, disabled}
  row(d){
    let control;
    if(d.kind==='select')control=Selector({options:d.options(),value:d.get(),onChange:v=>{d.set(v);this.sync(d)},label:d.label,wrap:d.wrap??true});
    else if(d.kind==='slider')control=Slider({min:d.min,max:d.max,step:d.step,value:d.get(),format:d.format,onChange:v=>{d.set(v);this.sync(d)},label:d.label});
    else if(d.kind==='toggle'){control=Toggle({value:d.get(),onChange:v=>{d.set(v);this.sync(d)},label:d.label,labels:d.labels});if(d.disabled?.())control.setDisabled(true)}
    else control=Action({text:d.text,onActivate:d.run});
    const row=OptionRow({label:d.label,control,info:{desc:d.desc,perf:d.perf,note:d.note,restart:d.restart,preview:d.preview}});
    row.def=d;if(d.disabled?.())row.el.classList.add('disabled');
    return row;
  }
  // After a change, other rows may follow (a preset changes features; features make it Custom).
  sync(changed){
    for(const r of this.rows||[]){
      const d=r.def;if(!d||d===changed||!r.control?.set)continue;
      if(d.kind==='select'){r.control.setOptions(d.options());r.control.set(d.get(),true)}
      else r.control.set(d.get(),true);
    }
    if(this.nav?.current?.info)describe(this.frame.pane,this.nav.current.info);
  }
  async reset(){
    const label=TABS.find(t=>t.id===this.tab).label;
    const yes=await confirmDialog({title:'Reset to default?',message:`Every ${label} setting returns to its default value.`,yes:'Reset',no:'Cancel'});
    if(!yes)return;
    for(const d of this.defs()[this.tab])d.reset?.();
    this.sync();this.m.game.hud.toast(label+' settings reset.');
  }
  key(e){
    if(e.key.toLowerCase()==='f8'||e.key==='F11')return false;
    return this.nav.key(e);
  }
  tick(dt){this.nav?.tick(dt)}

  // Settings → Controls → Touch (phones, tablets and touch screens).
  touchDefs(){
    const m=this.m,touch=m.game.touch,pct=v=>Math.round(v*100)+'%';
    const pref=(key,label,extra)=>({label,get:()=>touchPrefs[key],set:v=>setTouchPref(key,v),reset:()=>setTouchPref(key,{size:1,opacity:.6,sensitivity:1}[key]??false),...extra});
    return [
      {section:'Touch'},
      pref('size','Button size',{kind:'slider',min:.7,max:1.4,step:.05,format:pct,desc:'Size of the on-screen joystick and action buttons.'}),
      pref('opacity','Button opacity',{kind:'slider',min:.25,max:1,step:.05,format:pct,desc:'How see-through the on-screen controls are when not pressed.'}),
      pref('sensitivity','Camera sensitivity',{kind:'slider',min:.3,max:3,step:.1,format:v=>v.toFixed(1)+'×',desc:'How far the camera turns when you drag on the right side of the screen.'}),
      pref('invertY','Invert vertical drag',{kind:'toggle',desc:'Dragging up tilts the camera down.'}),
      pref('leftHanded','Left-handed layout',{kind:'toggle',desc:'Joystick on the right, action buttons on the left.'}),
      pref('vibrate','Vibration',{kind:'toggle',reset:()=>setTouchPref('vibrate',true),desc:'A short buzz on hits and pickups (Android phones; iPhones do not allow it in the browser).'}),
      {label:'Button layout',kind:'action',text:'Edit',run:async()=>{if(!touch)return;input.set('touch');this.frame.root.style.visibility='hidden';await touch.editLayout();this.frame.root.style.visibility=''},
        desc:'Drag the action and interact buttons where your thumbs rest. The joystick appears wherever your left thumb touches. Save keeps your layout; Reset returns to the default.'},
    ];
  }
  defs(){
    const m=this.m,g=m.game,pacer=g.pacer,gx=g.graphics,audio=g.audio,orbit=g.controller.orbitInput,guide=g.guidance,cam=g.controller.followCamera;
    const pct=v=>Math.round(v)+'%',onOff=(get,set,dflt)=>({kind:'toggle',get,set,reset:()=>set(dflt)});
    const store=(k,v)=>localStorage.setItem(k,String(v));
    const audioRow=(key,label,desc)=>({label,kind:'slider',min:0,max:100,step:5,format:pct,get:()=>Math.round(audio.settings[key]*100),set:v=>audio.set(key,v/100),reset:()=>audio.set(key,{master:1,music:.5}[key]??.7),desc});
    return {
      graphics:[
        {label:'Quality preset',kind:'select',
          options:()=>[['Low','Low'],['Medium','Medium'],['High','High'],...(device.touch||gx.quality==='Mobile'?[['Mobile','Mobile']]:[]),{value:'Custom',label:'Custom',hidden:true}],
          get:()=>gx.custom?'Custom':gx.quality,set:v=>{if(v!=='Custom')gx.setQuality(v)},reset:()=>gx.reset(),
          desc:'Sets resolution, shadows, ambient occlusion, bloom, grass and view distance together. Changing any of those below turns the preset into Custom; picking a preset again clears your changes.',
          perf:()=>({Low:'Lightest: 1× pixel ratio, no shadows, no post effects, short view distance.',Medium:'Balanced: up to 2× pixel ratio, shadows, bloom and 4× MSAA, medium view distance.',High:'Heaviest: up to 2× pixel ratio, ambient occlusion, 4× MSAA, long view distance (trees and grass reach 40% further).',Mobile:'For phones and tablets: 70% resolution, one small shadow map, light bloom, sparse grass, short view distance.'})[gx.quality]},
        {label:'Frame rate',kind:'select',
          options:()=>pacer.options.map(o=>[o,o==='unlimited'?`Unlimited (${pacer.display})`:o+' FPS']),
          get:()=>pacer.shownChoice,set:v=>pacer.set('choice',v),reset:()=>pacer.set('choice','60'),
          desc:()=>`Caps how often a frame is drawn. Only rates your display can show are offered. Your display: ${pacer.display} Hz.`,
          perf:'Lower caps save battery and keep fans quiet. Gameplay runs at a fixed rate either way.'},
        {label:'Render scale',kind:'slider',min:50,max:100,step:5,format:pct,
          get:()=>Math.round(gx.value('scale')*100),set:v=>gx.set('scale',v/100),reset:()=>gx.set('scale',1),
          desc:'Draws the world at a fraction of the screen resolution and scales it up. The interface stays sharp.',
          perf:'The strongest single setting for speed on high-resolution screens.',
          note:()=>pacer.keep?'Keep target FPS is on: it may lower the resolution further, down to 70% of this.':''},
        {label:'Keep target FPS',...onOff(()=>pacer.keep,v=>pacer.set('keep',v),false),
          desc:'Dynamic resolution: when frames take too long, the render scale drops in small steps (to 70%) and rises again once there is headroom.',
          perf:'Smooth frame rate first, sharpness second.'},
        {label:'Limit to 30 FPS on battery',...onOff(()=>pacer.batteryCap,v=>pacer.set('battery',v),false),disabled:()=>!pacer.batterySupported,
          desc:'While the device runs on battery, the frame rate is capped at 30.',
          note:()=>pacer.batterySupported?(pacer.onBattery?'Running on battery now.':'Plugged in now.'):'This browser does not report battery state, so this option is unavailable.'},
        ...(device.mobile||gx.saver?[{label:'Battery saver',...onOff(()=>gx.saver,v=>gx.setSaver(v),false),
          desc:'Caps the frame rate at 30 and lowers the resolution a little, for longer play on a charge.',perf:'Saves battery and keeps the phone cooler.'}]:[]),
        {section:'Effects'},
        {label:'Shadows',...onOff(()=>gx.value('shadows'),v=>gx.set('shadows',v),null),reset:null,
          desc:'Soft shadows from the sun and moon, cast by characters, trees and buildings.',perf:'Moderate cost; noticeable on integrated graphics.'},
        {label:'Ambient occlusion',...onOff(()=>gx.value('ao'),v=>gx.set('ao',v),null),reset:null,
          desc:'Darkens creases and contact points (under eaves, between grass and stones) so the world feels grounded.',
          perf:'Expensive: the heaviest effect in the game. On Low it also switches on the post-processing chain.'},
        {label:'Bloom',...onOff(()=>gx.value('bloom'),v=>gx.set('bloom',v),null),reset:null,
          desc:'A soft glow around bright light: lanterns, the sun on water, shrine fire.',perf:'Light cost. On Low it also switches on the post-processing chain.'},
        {label:'Grass density',kind:'slider',min:0,max:100,step:5,format:pct,get:()=>Math.round(gx.value('grass')*100),set:v=>gx.set('grass',v/100),reset:null,
          desc:'How many grass blades and flowers are drawn in the meadows.',perf:'Dense grass is costly when the camera is low.'},
        {label:'Sharpening',kind:'slider',min:0,max:100,step:5,format:pct,get:()=>Math.round(gx.value('sharpen')*100),set:v=>gx.set('sharpen',v/100),reset:()=>gx.set('sharpen',.3),
          desc:'Contrast-adaptive sharpening: firms up edges and texture detail without halos. 0% turns it off.',perf:'Very light. Not applied on the Low preset, which skips post-processing.'},
        {section:'Menus'},
        {label:'Menu background motion',kind:'select',options:()=>[['full','Full'],['light','Light'],['off','Off']],
          get:()=>m.titleScreen.motion,set:v=>m.titleScreen.setMotion(v),reset:()=>{localStorage.removeItem(MOTION_KEY);m.titleScreen.setMotion(motionLevel())},
          desc:'Movement behind the title and menus: drifting light and petals (Full), a calmer version (Light) or a still painting (Off).',
          perf:'Off and Light save power on laptops.',preview:TITLE_ART},
      ],
      display:[
        {label:'Fullscreen',...onOff(()=>!!document.fullscreenElement,v=>{if(v!==!!document.fullscreenElement)m.fullscreen()},false),reset:null,
          desc:'Fill the whole screen. F11 also toggles it.',note:'Some embedded browser views do not allow fullscreen.'},
        {label:'Show FPS counter',...onOff(()=>pacer.counter.visible,v=>{pacer.counter.show(v);store('crownvale-fps-counter',v)},false),
          desc:'Frame rate, frame time and a small graph of recent frames in the lower-left corner.'},
        {label:'Camera shake',kind:'select',options:()=>Object.keys(cameraConfig.shake.levels).map(l=>[l,l]),
          get:()=>cam.shakeLevel,set:v=>{cam.shakeLevel=v;cam.shakeTime=0;store('crownvale-camera-shake',v)},reset:()=>{cam.shakeLevel=cameraConfig.shake.defaultLevel;localStorage.removeItem('crownvale-camera-shake')},
          desc:'A short jolt of the camera on heavy hits and hard landings.'},
        {label:'Scale figure',...onOff(()=>m.reference.visible,v=>{m.reference.visible=v;store('crownvale-scale-reference',v)},false),
          desc:'Shows a 1.6 m reference figure beside the wayfarer, for judging heights and gaps.'},
      ],
      audio:[
        audioRow('master','Master volume','Overall loudness of the game.'),
        audioRow('music','Music','Area themes, night and combat music.'),
        audioRow('ambient','Ambience','Wind, birds, the river and village life.'),
        audioRow('effects','Sound effects','Footsteps, combat, pickups and interface sounds.'),
        audioRow('voice','Voices','Character voices in conversations.'),
        {label:'Mute in background',...onOff(()=>audio.settings.muteBlur,v=>audio.set('muteBlur',v),true),
          desc:'Silence the game while its window or tab is not focused.'},
        {label:'Audio credits',kind:'action',text:'View',run:()=>{m.creditsBack='settings';m.show('credits')},
          desc:'Composers, recordings and licenses for the music and sounds.'},
      ],
      controls:[
        {label:'Mouse sensitivity',kind:'slider',min:.25,max:2.5,step:.05,format:v=>v.toFixed(2)+'×',get:()=>orbit.sensitivity,
          set:v=>{orbit.sensitivity=v;store(orbitKey+'sensitivity',v)},reset:()=>{orbit.sensitivity=1;localStorage.removeItem(orbitKey+'sensitivity')},
          desc:'How far the camera turns for a given mouse movement.'},
        {label:'Zoom speed',kind:'slider',min:.25,max:2.5,step:.05,format:v=>v.toFixed(2)+'×',get:()=>orbit.zoomSpeed,
          set:v=>{orbit.zoomSpeed=v;store(orbitKey+'zoomSpeed',v)},reset:()=>{orbit.zoomSpeed=1;localStorage.removeItem(orbitKey+'zoomSpeed')},
          desc:'How quickly the mouse wheel moves the camera in and out.'},
        {label:'Invert vertical look',...onOff(()=>orbit.invertY,v=>{orbit.invertY=v;store(orbitKey+'invertY',v)},false),
          desc:'Moving the mouse up tilts the camera down, like a flight stick.'},
        {label:'Free cursor key',kind:'select',options:()=>Object.entries(cursorKeys).map(([k,v])=>[k,k==='AltLeft'?'Alt':v]),
          get:()=>m.cursor.key,set:v=>{m.cursor.key=v;store('crownvale-cursor-key',v)},reset:()=>{m.cursor.key='AltLeft';localStorage.removeItem('crownvale-cursor-key')},
          desc:'Shows the mouse cursor during play, to point at people and things or click the HUD.'},
        {label:'Free cursor mode',kind:'select',options:()=>[['Hold','Hold'],['Toggle','Toggle']],
          get:()=>m.cursor.mode,set:v=>{m.cursor.mode=v;store('crownvale-cursor-mode',v)},reset:()=>{m.cursor.mode='Hold';localStorage.removeItem('crownvale-cursor-mode')},
          desc:'Hold: the cursor shows while the key is held. Toggle: press once to show, again to hide.'},
        {label:'Key bindings',kind:'action',text:'Rebind',run:()=>{m.controlsBack='settings';m.show('controls')},
          desc:'Every key and button, and rebinding for movement, combat and menus.'},
        ...(device.touch?this.touchDefs():[]),
      ],
      gameplay:[
        {label:'Turn camera to objective',...onOff(()=>guide.turn,v=>{guide.turn=v;store('crownvale-guide-camera',v?'on':'off')},true),
          desc:'When you show the quest path (V), the camera swings toward the objective.'},
        {label:'Quest marker',kind:'select',options:()=>[['always','Always'],['key','On V']],
          get:()=>guide.always?'always':'key',set:v=>{guide.always=v==='always';store('crownvale-guide-marker',v)},reset:()=>{guide.always=false;localStorage.removeItem('crownvale-guide-marker')},
          desc:'Always: the objective marker stays on screen. On V: it appears with the quest path only.'},
        {label:'Quest path duration',kind:'select',wrap:false,options:()=>[5,10,15,20].map(n=>[n,n+' seconds']),
          get:()=>guide.duration,set:v=>{guide.duration=v;store('crownvale-guide-duration',v)},reset:()=>{guide.duration=guideConfig.duration;localStorage.removeItem('crownvale-guide-duration')},
          desc:'How long the glowing trail to the objective stays visible.'},
      ],
      language:[
        {label:'Language',kind:'select',options:()=>[['en','English']],get:()=>'en',set:()=>{},reset:null,restart:true,
          desc:'Text and interface language.',note:'English is the only language for now. More will follow.'},
      ],
    };
  }
}
