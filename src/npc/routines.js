import {fitMask} from '../characters/npcMask.js';
import {liveGait,villagerSpeed} from '../data/animationConfig.js';
import {VillagePaths} from './VillagePaths.js';
import * as T from 'three';
import definitions from '../data/npcs.json' with {type:'json'};
import {height} from '../terrain/region.js';
import {shape,ball} from '../shaders/palette.js';

const places=[[-2,2],[1,3],[3,5],[-3,7],[-5,10],[1,12],[4,16],[6,20],[-10,14],[-12,7],[-12,1],[-12,-6],[-5,-8],[-1,-5],[4,-5],[7,-6],[8,0],[8,6],[8,14]];
const patrol=[8,9,10,11,12,13,14,15,16,17,18,6,5,4];
export function routines(scene,collision,makeActor,door){
  const graph=new VillagePaths(collision,door);
  const villagers=definitions.filter(def=>!def.encounterKind).map((def,i)=>{
    const v=makeActor(def.model);v.scale.setScalar(def.scale??1);scene.add(v);v.name=def.name;v.position.set(def.spot[0],height(...def.spot),def.spot[1]);
    Object.assign(v.userData,{def,path:[],wait:0,index:i,walkSpeed:villagerSpeed(i),patrol:0,bubbleTime:5+i*2,phase:'day',pose:def.work||'idle'});
    v.userData.ready?.then(()=>fitMask(v));
    if(def.behavior==='patrol'){v.userData.lantern=shape(v,ball,'#ffd079',-.35,.91,.15,.11,.17,.11)}
    return v;
  });
  let initialized=false;
  function update(dt,t,hour,day,player){
    const phase=hour<6||hour>=21?'night':hour>=17?'evening':'day';
    for(const v of villagers){
      const d=v.userData,{def}=d,guard=def.behavior==='patrol',p=v.position;
      if(!initialized&&phase==='night'&&!guard){p.set(def.home[0],height(...def.home),def.home[1]);v.visible=false;d.phase='night'}
      if(def.shop==='traveler'&&day%3!==0){v.visible=false;d.phase='away';continue}
      if(d.phase!==phase){d.phase=phase;d.path=[];d.arrived=false;d.wait=0;v.visible=true}
      if(!v.visible)continue;
      if(d.lantern)d.lantern.visible=phase!=='day';
      const near=player&&p.distanceTo(player.position)<3;
      let pose='idle',dx=0,dz=0,wishX=0,wishZ=0;
      if(near){dx=player.position.x-p.x;dz=player.position.z-p.z;pose='talk'}
      else if(d.wait>0){d.wait-=dt;pose=d.pose}
      else{
        if(!d.path.length&&!d.arrived){
          let goal;
          if(phase==='night'&&!guard)goal=def.home;
          else if(phase==='evening'&&def.eveningSpot)goal=def.eveningSpot;
          else if(phase==='evening'&&!guard)goal=[-12.4+Math.floor(d.index/4)*1.7,-1.5+(d.index%4)*1.8];
          else if(guard)goal=places[patrol[d.patrol++%patrol.length]];
          else if(def.behavior==='wanderer'){const choices=[0,2,4,5,6].filter(i=>i!==d.last);d.last=choices[Math.floor(Math.random()*choices.length)];goal=places[d.last]}
          else goal=def.spot;
          d.path=Math.hypot(goal[0]-p.x,goal[1]-p.z)<.55?[goal]:graph.route(p,goal);
        }
        if(d.path.length){
          const next=d.path[0];
          const atPortal=door&&door.near(p,2.1)&&Math.hypot(next[0]-door.frame.x,next[1]-door.frame.z)<2.1;
          if(atPortal)door.requestOpen();
          if(!atPortal&&d.path.length>1&&Math.hypot(p.x-d.path[0][0],p.z-d.path[0][1])<1.15&&villagers.some(o=>o!==v&&o.visible&&Math.hypot(o.position.x-d.path[0][0],o.position.z-d.path[0][1])<.66))d.path.shift();
          const [x,z]=d.path[0];dx=x-p.x;dz=z-p.z;const length=Math.hypot(dx,dz);
          if(length<(d.path.length>1?(atPortal?.09:.47):phase==='night'&&!guard?.85:.5)){
            d.path.shift();if(!d.path.length){
              if(phase==='night'&&!guard){v.visible=false;continue}
              d.arrived=!guard&&(phase==='evening'||def.behavior==='stationary');
              d.pose=phase==='evening'?'talk':def.work||(d.last===4?'sit':villagers.some(o=>o!==v&&o.visible&&o.position.distanceTo(p)<3)?'talk':'stretch');d.wait=3+Math.random()*7;
            }
          }else{
            let a=Math.atan2(dx,dz);
            for(const other of villagers){if(atPortal||other===v||!other.visible)continue;
              const ox=other.position.x-p.x,oz=other.position.z-p.z;
              if(Math.hypot(ox,oz)<1.12&&(ox*dx+oz*dz)/length>.2){a+=ox*dz-oz*dx>0?-1.05:1.05;break}}
            a+=!atPortal&&d.detour>0?d.steer:0;d.detour=Math.max(0,(d.detour||0)-dt);
            const pace=d.walkSpeed*liveGait.movement;
            wishX=Math.sin(a)*pace;wishZ=Math.cos(a)*pace;
            if(dt>0&&d.travel<dt*.55&&!d.detour){d.steer=(d.index%2?1:-1)*1.22;d.detour=1.35}
            const floor=collision.floor(p,.3);if(floor)p.y=floor.point.y;pose='walk';
          }
        }else pose=Math.sin(t*.6+d.index)>.15?'idle':d.pose;
      }
      const before=p.clone(),slope=collision.floor(p,.3)?.face.normal;
      const grade=slope?1-.16*Math.max(0,-wishX*slope.x-wishZ*slope.z):1;
      d.vx=T.MathUtils.damp(d.vx||0,wishX*grade,11,dt);d.vz=T.MathUtils.damp(d.vz||0,wishZ*grade,11,dt);
      if(Math.hypot(d.vx,d.vz)>.02){collision.move(v,d.vx*dt,d.vz*dt,dt);if(pose==='idle')pose='walk'}
      d.travel=p.distanceTo(before);d.turnIntent=0;
      if(dx||dz){const delta=Math.atan2(dx,dz)-v.rotation.y;d.turnIntent=Math.atan2(Math.sin(delta),Math.cos(delta));v.rotation.y+=d.turnIntent*Math.min(1,dt*5)}
      v.userData.animate?.(pose,dt,near?player:null);
      d.bubbleTime-=dt;if(d.bubbleTime<0){d.bubbleTime=15+Math.random()*18;d.line=def.lines[Math.floor(Math.random()*def.lines.length)];d.lineUntil=t+3.4}
    }
    initialized=true;
  }
  return {villagers,update};
}
