import * as T from 'three';
import captures from '../data/motion/locomotion.json' with {type:'json'};
import {animationConfig} from '../data/animationConfig.js';
import {gaitClips,sampleGait} from './gaitTiming.js';
import {placeFoot} from './limbIK.js';
const clamp=T.MathUtils.clamp, damp=T.MathUtils.damp;
const q=new T.Quaternion(),r=new T.Quaternion(),a=new T.Quaternion(),b=new T.Quaternion();
function sample(clip,bone,phase,out,mirror){
  const source=mirror?bone.replace(/^(left|right)/,s=>s==='left'?'right':'left'):bone;
  const data=clip.joints[source],t=clamp(phase,0,1)*(data.length/4-1),i=Math.floor(t);
  out.fromArray(data,4*i).slerp(r.fromArray(data,4*Math.min(i+1,data.length/4-1)),t-i);
  if(mirror){out.y*=-1;out.z*=-1}return out;
}
const headAngles=new T.Euler(0,0,0,'YXZ');
const up=new T.Vector3(0,1,0);
const rollAxis=new T.Vector3(0,0,1);
const groundStates=new Set(['idle','walk','jog','run','sprint']);
export class Locomotion{
  constructor(root,vrm,name){
    this.root=root;this.h=vrm.humanoid;const seed=root.id%17;this.variation=.96+.005*seed;this.phase=seed/17;this.time=seed*.39;
    const feminine=['Akari','Liora','Marta','Nell','Elowen','Aya'].includes(name);
    this.villager=Number.isInteger(root.userData.index);this.idle=captures[feminine?'idleF':seed%2?'idleA':'idleB'];
    this.clips=gaitClips(this.idle,this.villager);
    this.bones=Object.keys(this.clips[1].clip.joints).map(n=>[n,this.h.getNormalizedBoneNode(n)]).filter(x=>x[1]);
    this.hips=this.h.getNormalizedBoneNode('hips');this.baseY=this.hips.position.y;this.pos=root.position.clone();this.yaw=root.rotation.y;this.weight=0;this.speed=0;
    this.legs={};this.lower=0;this.hipOffset=0;this.visualPosition=new T.Vector3();
    const solePlane=(root.userData.visualRoot||root).getWorldPosition(this.visualPosition).y;
    this.hipHeight=this.hips.getWorldPosition(new T.Vector3()).y-solePlane;
    for(const side of ['left','right']){
      const [hip,knee,foot]=['UpperLeg','LowerLeg','Foot'].map(part=>this.h.getNormalizedBoneNode(side+part));
      if(!hip||!knee||!foot)continue;
      const joint=node=>node.getWorldPosition(new T.Vector3());
      const ankle=joint(foot),reach=joint(hip).distanceTo(joint(knee))+joint(knee).distanceTo(ankle);
      this.legs[side]={hip,foot,reach,sole:clamp(ankle.y-solePlane,.045,.14)};
    }
    this.gaze=new T.Object3D();this.aim=new T.Vector3();this.age=0;
  }
  update(state,dt,target){
    const root=this.root,p=root.userData.visualRoot?.getWorldPosition(this.visualPosition)||root.position,old=this.speed;this.time+=dt;this.age+=dt;
    const distance=Math.hypot(p.x-this.pos.x,p.z-this.pos.z);this.pos.copy(p);
    this.speed=damp(old,Math.min(12,distance/Math.max(.001,dt)),14,dt);
    const speed=this.speed,dyaw=Math.atan2(Math.sin(root.rotation.y-this.yaw),Math.cos(root.rotation.y-this.yaw));this.yaw=root.rotation.y;
    const turn=root.userData.turnIntent||0,walking=groundStates.has(state)||(state==='talk'&&(Math.abs(turn)>1.55||this.event?.name==='turn'));
    if(walking&&this.age>.2&&!this.event){
      if(Math.abs(turn)>Math.PI/2&&speed<.5)this.begin('turn',turn<0);
      else if(old<.14&&speed>=.14)this.begin('start');
      else if(old>.55&&speed<=.55)this.begin('stop');
    }
    this.weight=damp(this.weight,walking?1:0,walking?14:20,dt);
    const timing=sampleGait(this.clips,speed,this.villager);
    const {from,to,blend,rate,cycle,stance}=timing;
    const moving=walking&&speed>.08&&distance<1;
    const advance=moving?dt*rate/cycle:0;
    this.contactCrossed=Math.floor((this.phase+advance)*2)>Math.floor(this.phase*2);
    this.phase=(this.phase+advance)%1;
    this.stance=stance;
    this.timing=timing;
    const phaseFor=c=>c===this.idle?1-Math.abs((this.time*this.variation/c.duration)%2-1):this.phase;
    const event=this.event;
    if(event){event.time+=dt;if(!walking||event.time>=event.duration)this.event=null}
    const eventWeight=this.event?Math.sin(Math.PI*clamp(event.time/event.duration,0,1))*.85:0;
    for(const [name,bone] of this.bones){
      sample(from.clip,name,phaseFor(from.clip),a);sample(to.clip,name,phaseFor(to.clip),b);
      a.slerp(b,blend);
      if(eventWeight)a.slerp(sample(captures[event.name],name,event.time/event.duration,q,event.mirror),eventWeight);
      if(name==='chest'&&speed>=animationConfig.gaits.run.speed-.2){
        const limit=Math.PI/36;
        a.multiply(q.setFromAxisAngle(rollAxis,clamp(-dyaw/Math.max(dt,.001)*speed*.009,-limit,limit)));
      }
      bone.quaternion.slerp(a,this.weight);
    }
    // Source root translation is relative to its rest height. Keep Akari's bind
    // height as the baseline and only transfer the scaled cyclic displacement.
    const lift=gait=>{
      if(gait.name==='idle')return 0;
      const {clip}=gait,t=phaseFor(clip)*(clip.lift.length-1),i=Math.floor(t);
      const metres=T.MathUtils.lerp(clip.lift[i],clip.lift[Math.min(i+1,clip.lift.length-1)],t-i)*this.hipHeight/clip.sourceHipHeight;
      return clamp(metres,-animationConfig.hipBob[gait.name]/2,animationConfig.hipBob[gait.name]/2)-clip.stanceDrop;
    };
    this.bob=T.MathUtils.lerp(lift(from),lift(to),blend)*this.weight;
    this.hipScale=this.hips.parent.getWorldScale(new T.Vector3()).y;
    this.hips.position.y=this.baseY+this.bob/this.hipScale;
    if(walking&&this.weight>.4)this.feet(dt,p);
    else this.applyPelvis(0,dt);
    const facing=root.rotation.y;
    this.aim.set(p.x+Math.sin(facing)*4,p.y+1.52,p.z+Math.cos(facing)*4);
    if(target&&!target.isCamera&&p.distanceTo(target.position)<5){this.aim.copy(target.position);this.aim.y+=1.48}
    this.gaze.position.lerp(this.aim,1-Math.exp(-dt*8));
  }
  steadyHead(state){
    if(!groundStates.has(state))return;
    const head=this.h.getNormalizedBoneNode('head');if(!head)return;
    // Preserve gaze direction while the arms and chest move underneath the head.
    const actor=this.root.getWorldQuaternion(a);
    headAngles.setFromQuaternion(b.copy(actor).invert().multiply(head.getWorldQuaternion(q)),'YXZ');
    if(state==='walk')headAngles.y=clamp(headAngles.y,-.15,.15);
    headAngles.z=clamp(headAngles.z,-.05,.05);
    headAngles.x=clamp(headAngles.x,-.14,.14);
    head.quaternion.copy(head.parent.getWorldQuaternion(b).invert())
      .multiply(actor).multiply(q.setFromEuler(headAngles));
  }
  begin(name,mirror=false){this.event={name,mirror,time:0,duration:name==='turn'?.62:.32}}
  applyPelvis(goal,dt){
    const cfg=animationConfig.terrainIK;
    this.lower=damp(this.lower,clamp(goal,-cfg.maxLower,0),cfg.sharpness,dt);
    this.hipOffset=this.lower+this.bob;
    this.hips.position.y=this.baseY+this.hipOffset/this.hipScale;
  }
  feet(dt,origin){
    const world=this.root.userData.collision;if(!world){this.applyPelvis(0,dt);return}
    const cfg=animationConfig.terrainIK;
    const targetWeight=1-T.MathUtils.smoothstep(this.speed,.25,cfg.fadeSpeed);
    const terrainWeight=this.ikWeight=damp(this.ikWeight??0,targetWeight,9,dt);
    const goals=[];let lower=0;
    const forward=new T.Vector3(Math.sin(this.root.rotation.y),0,Math.cos(this.root.rotation.y));
    if(terrainWeight>.001)for(const [side,leg] of Object.entries(this.legs)){
      const ankle=leg.foot.getWorldPosition(new T.Vector3());
      const floor=world.floor(ankle,.31);
      if(!floor)continue;
      const relief=floor.point.y-origin.y;
      const normal=floor.face?.normal;
      const level=!normal||normal.y>.999;
      if(Math.abs(relief)>.30||(level&&Math.abs(relief)<.005))continue;
      const phase=(this.phase+(side==='left'?0:.5))%1;
      const contact=this.speed<.24?1:1-T.MathUtils.smoothstep(phase,this.stance-.12,this.stance);
      const weight=this.weight*terrainWeight*contact;
      if(weight<.001)continue;
      const goal=ankle.clone();goal.y=floor.point.y+leg.sole;
      const hip=leg.hip.getWorldPosition(new T.Vector3());
      const horizontal=(hip.x-goal.x)**2+(hip.z-goal.z)**2;
      lower=Math.min(lower,(goal.y+Math.sqrt(Math.max(0,leg.reach**2-horizontal))-hip.y)*weight);
      goals.push([side,goal,weight,normal]);
    }
    this.applyPelvis(lower,dt);
    for(const [side,goal,w,normal] of goals){
      placeFoot(this.h,side,goal,w,forward);
      if(normal){
        const foot=this.legs[side].foot,parent=foot.parent.getWorldQuaternion(new T.Quaternion());
        const aligned=q.setFromUnitVectors(up,normal).multiply(foot.getWorldQuaternion(a));
        foot.quaternion.slerp(aligned.premultiply(parent.invert()),w);
      }
    }
  }
}
