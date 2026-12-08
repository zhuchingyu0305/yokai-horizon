import {actor} from '../characters/vrmLoader.js';
import {routines} from './routines.js';
import * as T from 'three';
import {shape,ball,pole,spike,paint} from '../shaders/palette.js';
import {height} from '../terrain/region.js';

export function life(scene,collision,door){
  const people=routines(scene,collision,actor,door),[npc,...villagers]=people.villagers;
  const birds=[],foxes=[];
  for(let i=0;i<9;i++){
    const g=new T.Group();scene.add(g);
    for(const s of [-1,1])shape(g,ball,'#e4d8bb',s*.28,0,0,.33,.045,.13);
    birds.push(g);
  }
  for(let i=0;i<3;i++){
    const g=new T.Group();scene.add(g);
    shape(g,ball,'#c1774c',0,.32,0,.21,.22,.45);
    shape(g,spike,'#c1774c',0,.55,.38,.18,.36,.21);
    shape(g,ball,'#e4ab79',0,.33,-.47,.13,.13,.37).rotation.x=.4;foxes.push(g);
  }
  const butterflies=[],rabbits=[],deer=[];
  for(let i=0;i<9;i++){
    const g=new T.Group();scene.add(g);butterflies.push(g);
    for(const s of [-1,1])shape(g,ball,i%2?'#ffc976':'#90c6d3',s*.073,0,0,.088,.018,.102);
  }
  for(let i=0;i<3;i++){
    const g=new T.Group();scene.add(g);rabbits.push(g);
    shape(g,ball,'#c5b39a',0,.18,0,.15,.16,.23);shape(g,ball,'#d3bfa1',0,.32,.16,.115,.12,.11);
    for(const s of [-1,1])shape(g,ball,'#bd9d88',s*.055,.45,.15,.034,.14,.046).rotation.z=-s*.18;
  }
  for(let i=0;i<2;i++){
    const g=new T.Group();scene.add(g);deer.push(g);
    shape(g,ball,'#aa8159',0,.87,0,.27,.33,.56);
    shape(g,ball,'#b4906b',0,1.26,.43,.15,.41,.18).rotation.x=.34;
    shape(g,ball,'#ba9671',0,1.52,.58,.15,.13,.21);
    for(const s of [-1,1]){
      for(const dz of [-.32,.31])shape(g,pole,'#876a53',s*.17,.44,dz,.10,.85,.12);
      shape(g,pole,'#806955',s*.11,1.77,.5,.06,.43,.08).rotation.z=-s*.38;
    }
  }
  let previous=0,distantPeriod;
  return {npc,villagers,update(t,hour,day,distant=false){
    const dt=Math.max(0,Math.min(.045,t-previous));previous=t;
    if(distant){
      const phase=hour<6||hour>=21?'night':hour>=17?'evening':'day',period=day+'-'+phase;
      if(distantPeriod!==period){
        distantPeriod=period;
        for(const v of people.villagers){
          const d=v.userData,def=d.def,[x,z]=(phase==='evening'&&def.eveningSpot)||(phase==='night'&&def.home)||def.spot;
          v.position.set(x,height(x,z),z);const support=collision.floor(v.position,.3);if(support)v.position.y=support.point.y;
          v.visible=(phase!=='night'||def.behavior==='patrol')&&(def.shop!=='traveler'||day%3===0);
          Object.assign(d,{phase,path:[],wait:0,arrived:false,vx:0,vz:0});
        }
      }
      return;
    }
    distantPeriod=null;
    people.update(dt,t,hour,day,npc.userData.target);
    birds.forEach((b,i)=>{const a=t*.16+i*.72;b.position.set(Math.cos(a)*14,8+i*.2+Math.sin(a*3),Math.sin(a)*11);b.rotation.y=-a;b.children.forEach((w,j)=>w.rotation.z=(j?1:-1)*Math.sin(t*7+i)*.55)});
    butterflies.forEach((b,i)=>{const a=t*.7+i,x=6+Math.sin(a)*3+i*.28,z=22+Math.cos(a)*2;b.position.set(x,height(x,z)+1+Math.sin(t*2+i)*.27,z);b.children.forEach((w,j)=>w.rotation.z=(j?1:-1)*Math.sin(t*12+i))});
    rabbits.forEach((b,i)=>{const a=t*.17+i*2,x=11+Math.cos(a)*2,z=28+Math.sin(a)*3;b.position.set(x,height(x,z)+Math.max(0,Math.sin(t*3+i))*.22,z);b.rotation.y=-a});
    deer.forEach((b,i)=>{const a=t*.07+i,x=-19+Math.cos(a)*5,z=-13+Math.sin(a)*3;b.position.set(x,height(x,z),z);b.rotation.y=-a});
    foxes.forEach((f,i)=>{const a=t*.24+i*2,x=-10+Math.cos(a)*4,z=-18+Math.sin(a)*3;f.position.set(x,height(x,z),z);f.rotation.y=-a});
  }};
}
