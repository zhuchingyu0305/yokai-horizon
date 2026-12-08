import {inLot,plaza,buildings} from '../data/westmere.js';
import {PositionalAudio} from 'three';
import {height,riverX} from '../terrain/region.js';

const range=(a,b)=>a+(b-a)*Math.random();
export function musicArea(p){
  if(inLot(plaza,p.x,p.z,3)||buildings.some(b=>inLot(b,p.x,p.z,2)))return 'westmere';
  if(Math.hypot(p.x+22,p.z+32)<17)return 'archive';
  if(Math.hypot(p.x-4,p.z+23)<20)return 'hollowroot';
  if(Math.hypot(p.x,p.z)<16)return 'westmere';
  return 'greenwake';
}
export class EnvironmentAudio{
  constructor(listener,buses,voices,game){
    this.listener=listener;this.ctx=listener.context;this.v=voices;this.next={};
    this.room=this.ctx.createGain();this.room.connect(buses.ambient);
    this.speech=this.ctx.createGain();this.speech.connect(buses.voice);
    this.wind=voices.bed(this.room,620);
    this.leaves=voices.bed(this.room,1700,'bandpass');
    this.rain=voices.bed(this.room,2700);
    // Title screen: gentle wind, quiet birds and distant wind chimes under the title music.
    this.titleRoom=this.ctx.createGain();this.titleRoom.gain.value=0;this.titleRoom.connect(buses.ambient);
    this.titleWind=voices.bed(this.titleRoom,520);
    const emitter=(parent,x,y,z,bus,radius)=>{
      const a=new PositionalAudio(listener);
      // Three normally connects every emitter straight to the listener. Route it through its category fader.
      a.gain.disconnect();a.gain.connect(bus);a.setRefDistance(radius);a.setRolloffFactor(1.8);
      const input=this.ctx.createGain();a.setNodeSource(input);parent.add(a);a.position.set(x,y,z);return {a,input};
    };
    const spot=(x,y,z,r=2)=>emitter(game.scene,x,y,z,this.room,r);
    this.river=spot(0,-.2,0,3);this.flow=voices.bed(this.river.input,1350);
    for(const [x,y,z] of [[48.6,1.4,52],[-61,38,-91]]){
      const falls=spot(x,y,z,4);voices.bed(falls.input,2600).value=.16;
      voices.bed(falls.input,480,'bandpass').value=.18;
    }
    this.fires=[[6,22],[-27,-7]].map(([x,z])=>{
      const fire=spot(x,height(x,z)+.4,z,1.6);voices.bed(fire.input,680).value=.06;return fire;
    });
    this.forge=spot(-15.75,1,19);this.chimes=spot(-1.4,2.3,-1,1.7);
    this.villagers=game.world.people.map(npc=>({npc,...emitter(npc,0,1.35,0,this.speech,1.5)}));
  }
  due(name,t,min,max){
    if(this.next[name]===undefined){this.next[name]=t+range(.3,min);return false}
    if(t<this.next[name])return false;this.next[name]=t+range(min,max);return true;
  }
  titleAmbience(t){
    const set=(gain,n)=>gain.setTargetAtTime(n,t,.6);
    set(this.titleWind,.05*(1+.35*Math.sin(t*.23)+.2*Math.sin(t*.61)));
    this.titleBirds??=this.v.fieldLoop('birds',this.titleRoom);set(this.titleBirds,.2);
    if(this.due('titleChime',t,6,14)){
      const notes=[1568,1760,2093,2349,2637],count=3+Math.floor(Math.random()*3);
      for(let i=0;i<count;i++){const hz=notes[Math.floor(Math.random()*notes.length)],delay=i*range(.12,.4),level=range(.004,.008);
        this.v.tone(this.titleRoom,hz,2.5,level,{delay,attack:.006});this.v.tone(this.titleRoom,hz*2.76,1.1,level*.25,{delay,attack:.004})}
    }
  }
  update(state,p){
    const {night,area,title,interior,dialogue,rain}=state,t=this.ctx.currentTime,v=this.v;
    const set=(gain,n)=>gain.setTargetAtTime(n,t,.45);
    set(this.room.gain,title?0:interior?.22:1);set(this.speech.gain,title?0:dialogue?.18:interior?.4:1);
    set(this.titleRoom.gain,title?1:0);
    if(title){this.titleAmbience(t);return}
    if(this.titleBirds)set(this.titleBirds,0);
    if(!night&&!this.birds)this.birds=v.fieldLoop('birds',this.room);
    if(this.birds)set(this.birds,night?0:area==='archive'?.14:area==='westmere'?.25:.56);
    if(!this.riverRecording&&Math.abs(riverX(p.z)-p.x)<26)this.riverRecording=v.fieldLoop('river',this.river.input);
    if(this.riverRecording)set(this.riverRecording,night?.38:.78);
    set(this.wind,(night?.028:.055)*(1+.22*Math.sin(t*.19)));
    set(this.leaves,area==='hollowroot'?.038*(1+.55*Math.sin(t*.43)):.003);
    set(this.rain,rain?.09:0);
    this.river.a.position.set(riverX(p.z),-.25,p.z);set(this.flow,.115+.015*Math.sin(t*.58));
    if(this.due('fire',t,.4,1.8))for(const fire of this.fires)v.air(fire.input,range(760,1900),range(.07,.14),range(.035,.09),.006);
    if(night){
      if(this.due('crickets',t,1.6,3.9))for(let i=0;i<4;i++)v.tone(this.room,2850,.06,.009,{end:2980,delay:i*.09});
      if(Math.abs(p.x-riverX(p.z))<12&&this.due('frog',t,3,9))v.tone(this.river.input,240,.28,.08,{type:'triangle',end:114,attack:.04});
      if(area==='hollowroot'&&this.due('owl',t,7,16))for(let i=0;i<2;i++)v.tone(this.room,340,.46,.027,{end:280,delay:i*.54,attack:.1});
    }else{
      if(this.due('bird',t,4,10)){
        const pitch=range(1300,1900);v.tone(this.room,pitch,.14,.019,{end:pitch*1.48});
        v.tone(this.room,pitch*1.42,.21,.014,{end:pitch*.96,delay:.21});
      }
      if(area==='greenwake'&&this.due('insect',t,4,9))v.tone(this.room,2200,.48,.008,{end:2300,attack:.14});
      if(area==='westmere'){
        if(this.due('hammer',t,4,10)){v.tone(this.forge.input,465,.3,.075,{end:442});v.air(this.forge.input,1400,.09,.12)}
        if(this.due('bells',t,8,17))for(const [i,hz] of [740,986,1110].entries())v.tone(this.chimes.input,hz,1.5,.034,{delay:i*.27});
        if(this.due('chicken',t,9,22))for(let i=0;i<3;i++)v.tone(this.room,520,.075,.012,{type:'triangle',end:360,delay:i*.14});
      }
      if(this.due('chatter',t,2.2,5)){
        const nearby=this.villagers.filter(({npc})=>npc.visible&&npc.position.distanceToSquared(p)<200);
        if(nearby.length){
          const {input}=nearby[Math.floor(Math.random()*nearby.length)],hz=range(160,235);
          for(let i=0;i<4;i++)v.tone(input,hz*range(.88,1.15),range(.12,.21),.034,{end:hz*range(.85,1.1),delay:i*.19,type:'triangle',attack:.04});
        }
      }
    }
    if(area==='hollowroot'&&this.due('wood',t,8,17)){v.sample('creak2',this.room,.09,.73);v.air(this.room,480,.65,.05,.1);v.tone(this.room,210,.48,.013,{end:155,type:'triangle',attack:.12})}
  }
}
