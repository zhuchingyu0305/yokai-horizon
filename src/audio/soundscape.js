import {inn,inLot} from '../data/westmere.js';
import {AudioListener} from 'three';
import {MusicPlayer} from './MusicPlayer.js';
import {EnvironmentAudio,musicArea} from './EnvironmentAudio.js';
import {Voices} from './Voices.js';
import {uiTones} from './menuSounds.js';

const defaults={master:1,music:.5,ambient:.7,effects:.7,voice:.7,muteBlur:true};
const storageKey='crownvale-audio-v1';
export class Soundscape{
  constructor(game){
    this.game=game;this.settings={...defaults};
    try{
      const saved=JSON.parse(localStorage.getItem(storageKey));
      for(const key of Object.keys(defaults)){
        if(typeof defaults[key]==='boolean'){if(typeof saved?.[key]==='boolean')this.settings[key]=saved[key]}
        else if(Number.isFinite(saved?.[key]))this.settings[key]=Math.min(1,Math.max(0,saved[key]));
      }
    }catch{}
    this.focused=document.hasFocus();
    const unlock=()=>{
      if(!this.ctx)this.start();
      if(this.ctx.state!=='running')this.ctx.resume().catch(()=>{});
    };
    for(const name of ['click','keydown','pointerdown','touchend'])window.addEventListener(name,unlock,true);// touchend: iOS unlocks audio on it
    window.addEventListener('blur',()=>{this.focused=false;this.apply()});
    window.addEventListener('focus',()=>{this.focused=true;this.apply()});
    document.addEventListener('visibilitychange',()=>this.apply());
    document.addEventListener('click',e=>{if(e.target.closest?.('button')&&!e.target.closest('[data-quiet]'))this.click()},true);
  }
  start(){
    const listener=new AudioListener();this.ctx=listener.context;this.game.camera.add(listener);
    this.master=listener.gain;this.buses={};
    for(const key of ['music','ambient','effects','voice']){
      const bus=this.ctx.createGain();bus.connect(this.master);this.buses[key]=bus;
    }
    const musicLevel=this.ctx.createGain();musicLevel.connect(this.buses.music);
    this.music=new MusicPlayer(this.ctx,musicLevel);this.v=new Voices(this.ctx);
    this.ambience=new EnvironmentAudio(listener,this.buses,this.v,this.game);
    this.apply(true);this.update();
  }
  async fadeBeforeRestart(){
    if(!this.ctx||this.ctx.state!=='running')return;
    const now=this.ctx.currentTime;
    this.master.gain.cancelScheduledValues(now);
    this.master.gain.setTargetAtTime(.00001,now,.045);
    await new Promise(resolve=>setTimeout(resolve,240));
  }
  set(key,value){this.settings[key]=value;localStorage.setItem(storageKey,JSON.stringify(this.settings));this.apply()}
  apply(initial=false){
    if(!this.ctx)return;
    const muted=this.settings.muteBlur&&(!this.focused||document.hidden);
    const change=(param,n)=>initial?param.setValueAtTime(n,this.ctx.currentTime):param.setTargetAtTime(n,this.ctx.currentTime,.04);
    change(this.master.gain,muted?0:this.settings.master);
    for(const key of Object.keys(this.buses))change(this.buses[key].gain,this.settings[key]);
  }
  update(){
    if(!this.ctx)return;
    const g=this.game,m=g.menus,page=m?.page??'title',p=g.player.root.position;
    for(const npc of g.world.people){
      if(!npc.userData.maskChimed)continue;
      npc.userData.maskChimed=false;
      const gain=Math.max(0,1-npc.position.distanceTo(p)/9)*.032;
      if(npc.visible&&gain&&page==='play'){this.note(1047,.26,gain);this.note(1568,.18,gain*.35)}
    }
    const title=['title','choose','confirm'].includes(page)||(['settings','controls','audio','credits'].includes(page)&&m.back==='title');
    const state={area:musicArea(p),night:!g.clock.open,title,interior:['inn','shop'].includes(page)||
      inLot(inn,p.x,p.z),dialogue:page==='talk',
      combat:g.combat.enemies.some(e=>e.visible&&!e.userData.dead&&e.userData.alert&&e.position.distanceToSquared(p)<24**2),
      rain:g.world.weather?.raining===true};
    this.music.update(state);
    if(this.ctx.currentTime>=(this.nextAmbient||0)){this.ambience.update(state,p);this.nextAmbient=this.ctx.currentTime+.14}
  }
  note(hz,duration,level,type='sine',slide=1){
    this.v?.tone(this.buses.effects,hz,duration,level,{type,end:hz*slide});
  }
  splash(large=false){
    if(!this.v)return;const bus=this.buses.effects;
    this.v.air(bus,large?1450:2400,large?.32:.17,large?.13:.065,.015);
    this.v.tone(bus,large?104:157,.14,.055,{end:70});
  }
  step(surface){
    if(surface==='water'){this.splash(false);return}
    if(!this.v)return;
    const [body,texture,gain]={grass:[88,1700,.095],dirt:[105,1000,.14],stone:[175,1150,.12],wood:[123,580,.12],water:[115,2050,.15]}[surface]??[95,1400,.10];
    const f=.9+Math.random()*.2,bus=this.buses.effects;
    this.v.sample(['footstep00','footstep03','footstep06'][Math.floor(Math.random()*3)],bus,.22,f);
    this.v.air(bus,texture*f,surface==='grass'?.21:.13,gain,.012);
    this.v.tone(bus,body*f,.13,.085,{end:body*.62});
    if(surface==='wood'||surface==='stone')this.v.tone(bus,body*2.1*f,.095,.035);
  }
  pageTurn(){this.v?.sample('bookFlip1',this.buses.effects,.3,.92)}
  fanfare(){
    if(!this.v)return;
    for(const [i,hz] of [392,494,587,784].entries())this.v.tone(this.buses.effects,hz,.85,.055,{delay:i*.13,attack:.035});
  }
  uiTick(){if(this.v)uiTones.uiTick(this.v,this.buses.effects)}
  uiChime(soft=false){if(this.v)uiTones.uiChime(this.v,this.buses.effects,soft)}
  uiBack(){if(this.v)uiTones.uiBack(this.v,this.buses.effects)}
  uiStep(){if(this.v)uiTones.uiStep(this.v,this.buses.effects)}
  uiDeny(){if(this.v)uiTones.uiDeny(this.v,this.buses.effects)}
  click(){this.v?.tone(this.buses.effects,392,.1,.055,{end:465})}
  pickup(){this.note(587,.36,.065);this.v?.tone(this.buses.effects,880,.55,.043,{delay:.10})}
  draw(){this.v?.sample('drawKnife2',this.buses.effects,.23,.94)}
  coin(){this.v?.sample('handleCoins2',this.buses.effects,.19,.94);this.note(990,.18,.055);this.v?.tone(this.buses.effects,1320,.38,.037,{delay:.065})}
  whoosh(){this.v?.air(this.buses.effects,740,.52,.24,.13)}
  swing(heavy){this.v?.sample('knifeSlice2',this.buses.effects,.19,heavy?.83:1);this.v?.air(this.buses.effects,heavy?680:1050,heavy?.38:.25,.28,.06)}
  // Yokai voices, synthesised: kodama clack like hollow wood, lantern ghosts flutter like paper,
  // kappa splash, tanuki go off in a puff of smoke. Quieter the further away they are.
  yokai(kind,event,distance=0){
    const v=this.v;if(!v)return;const bus=this.buses.effects,near=Math.max(0,1-distance/14),r=(a,b)=>a+(b-a)*Math.random();
    if(near<=0)return;
    const clack=(hz,delay,level)=>{v.tone(bus,hz,.07,level*near,{type:'triangle',end:hz*.82,delay,attack:.002});v.tone(bus,hz*2.7,.035,level*.35*near,{delay,attack:.002})};
    const flutter=(count,level,hz=3200)=>{for(let i=0;i<count;i++)setTimeout(()=>v.air(bus,hz*r(.8,1.25),r(.04,.08),level*near,.006),i*r(35,70))};
    const puff=(level)=>{v.air(bus,520,.55,level*near,.02);v.air(bus,1500,.3,level*.5*near,.01);v.tone(bus,120,.3,level*.4*near,{end:70,attack:.02})};
    const splash=(level,large)=>{v.air(bus,large?1300:2300,large?.42:.2,level*near,.012);v.tone(bus,large?110:180,.18,level*.5*near,{end:60});if(large)for(let i=0;i<4;i++)v.tone(bus,r(500,900),.09,level*.25*near,{end:r(1100,1500),delay:.12+i*r(.05,.12),attack:.004})};
    if(kind==='kodama'){
      if(event==='idle')for(let i=0;i<2+Math.floor(Math.random()*3);i++)clack(r(780,1150),i*r(.07,.12),.05);
      else if(event==='greet')for(let i=0;i<7;i++)clack(r(850,1300),i*.075,.08);
      else if(event==='hide'){v.tone(bus,180,.6,.06*near,{end:90,type:'triangle',attack:.05});v.air(bus,380,.7,.09*near,.08);clack(620,0,.07)}
    }else if(kind==='lantern'){
      if(event==='idle'){flutter(5,.05);v.tone(bus,r(420,520),.9,.012*near,{end:r(380,460),attack:.3})}
      else if(event==='windup'){flutter(9,.08);v.air(bus,600,.45,.1*near,.1)}
      else if(event==='struck'){v.air(bus,4200,.12,.14*near,.004);flutter(4,.07)}
      else if(event==='defeat'){v.air(bus,900,.8,.12*near,.05);v.tone(bus,660,.9,.03*near,{end:220,attack:.05})}
    }else if(kind==='kappa'){
      if(event==='idle')v.tone(bus,r(900,1400),.08,.035*near,{end:r(1700,2200),attack:.003});
      else if(event==='windup')splash(.06,false);
      else if(event==='spill')splash(.16,true);
      else if(event==='struck'||event==='defeat')splash(.07,event==='defeat');
    }else if(kind==='tanuki'){
      if(event==='reveal'){puff(.2);v.tone(bus,2600,.35,.03,{attack:.002});v.tone(bus,3950,.25,.015,{attack:.002})}
      else if(event==='windup')v.tone(bus,r(260,320),.18,.04*near,{type:'triangle',end:200,attack:.02});
      else if(event==='defeat')puff(.16);
    }
  }
  hit(heavy){this.v?.air(this.buses.effects,790,.17,.24,.01);this.note(heavy?135:184,.23,.13,'triangle',.62)}
}
