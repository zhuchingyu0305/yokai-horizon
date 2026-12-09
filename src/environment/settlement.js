import {buildings,tower as towerLot,lampPosts} from '../data/westmere.js';
import {cottage} from './cottage.js';
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {height} from '../terrain/region.js';
import {shape,box,pole,spike,ball,paint,boulder,rockMaterial} from '../shaders/palette.js';
import {windowGlass} from './buildingMaterials.js';
import {InnDoor,innCamera} from './InnInterior.js';
import {closedLandmark} from '../physics/BuildingShell.js';
export function settle(scene,blockers,collision){
  const village=new T.Group(),staticProps=new T.Group(),lamps=paint('#ffd688').clone(),glass=windowGlass(),smoke=[];
  scene.add(staticProps);blockers.add(village);
  function group(parent,x,z,scale=1){
    const g=new T.Group();parent.add(g);g.position.set(x,height(x,z),z);g.scale.setScalar(scale);return g;
  }
  const beam=(g,x,y,z,w,h,d)=>shape(g,box,'#725342',x,y,z,w,h,d);
  const stone=(g,x,y,z,w,h,d)=>shape(g,box,'#d5c7ab',x,y,z,w,h,d);
  let innDoor,interior;
  for(const plan of buildings){
    const house=group(scene,plan.x,plan.z);house.rotation.y=plan.yaw;house.name='Westmere '+plan.id;
    const point=house.localToWorld(cottage(house,plan,glass,collision));
    if(plan.enterable){innDoor=new InnDoor(house,collision);house.userData.shell.door=innDoor;innDoor.layer.building=house.userData.shell;innDoor.layer.part='door';interior=innCamera(house)}
    for(let k=0;k<3;k++){const puff=shape(scene,ball,'#d9d6c6',point.x,point.y,point.z,.2,.2,.2);puff.castShadow=false;smoke.push({puff,point,k})}
  }
  const tower=group(village,towerLot.x,towerLot.z);
  const towerDrum=shape(tower,pole,'#cdbd9e',0,7,0,6,14,6);
  beam(tower,0,14.18,0,6.2,.36,6.2);
  for(const x of [-2.72,2.72])for(const z of [-2.72,2.72])beam(tower,x,15.80,z,.27,2.9,.27);
  const towerRoof=shape(tower,spike,'#477878',0,18.55,0,4.45,2.90,4.45);
  collision.buildings.push(closedLandmark(towerLot,[towerDrum,towerRoof]));
  beam(tower,0,1.05,2.99,1.04,2.10,.14);
  for(const [x,z] of lampPosts){
    const post=group(staticProps,x,z);beam(post,0,1.05,0,.14,2.10,.14);
    beam(post,.15,2.16,0,.46,.08,.13);shape(post,ball,lamps,.31,1.98,0,.12,.17,.12);
  }
  const bench=group(staticProps,-5,10.65);
  beam(bench,0,.395,0,1.46,.11,.5);beam(bench,0,.8,.28,1.46,.42,.1);
  for(const x of [-.54,.54])beam(bench,x,.2,0,.14,.4,.36);
  const well=group(staticProps,-2,0);shape(well,pole,'#d3bfa2',0,.40,0,2,.80,2);shape(well,pole,'#58adb1',0,.79,0,1.58,.06,1.58);// water stands 2 cm proud of the rim
  for(const [x,z] of [[-5,5],[5,-3]]){
    const stall=group(village,x,z);
    beam(stall,0,.75,0,2.5,1.1,1.25);for(const side of [-1,1])beam(stall,side*1.1,1.65,0,.12,2,.12);
    for(let i=0;i<5;i++)shape(stall,box,i%2?'#f2c57b':'#cb7962',i*.55-1.1,2.65+(i%2?.025:0),0,.56,.16,i%2?2.04:2).rotation.x=.13;// alternate slats: higher and longer, no shared faces
    shape(stall,ball,lamps,1,2.2,.64,.18,.25,.18);
  }
  const camp=group(staticProps,6,22);
  for(let i=0;i<9;i++)shape(camp,boulder,rockMaterial('#8f877a'),Math.cos(i*.7)*.67,.15,Math.sin(i*.7)*.67,.24,.19,.23);
  const flame=shape(camp,spike,lamps,0,.48,0,.4,1,.4);
  const trailFire=group(staticProps,-27,-7);
  for(let i=0;i<8;i++)shape(trailFire,boulder,rockMaterial('#8f877a'),Math.cos(i*.79)*.57,.13,Math.sin(i*.79)*.57,.22,.16,.21);
  shape(trailFire,spike,lamps,0,.42,0,.37,.84,.37);
  for(const fire of [camp,trailFire]){
    for(const x of [-.63,.63])beam(fire,x,.61,0,.1,1.22,.1);
    beam(fire,0,1.22,0,1.37,.08,.08);
    shape(fire,pole,'#4f4940',0,1.03,0,.06,.33,.06);
    shape(fire,ball,'#4d4946',0,.82,0,.37,.27,.35);
  }
  for(let i=0;i<5;i++){beam(camp,-4,.55,i*1.5,.16,1.1,.16);if(i<4)beam(camp,-4,.88,i*1.5+.75,.1,.15,1.5)}
  const cart=group(staticProps,9,20);beam(cart,0,.7,0,1.6,.25,2.6);
  for(const s of [-1,1]){beam(cart,s*.79,1,0,.15,.6,2.6);shape(cart,pole,'#62483e',s*.93,.5,0,1,.16,1).rotation.z=Math.PI/2;}
  for(const [x,z] of [[4,14],[12,-3],[-8,-25]]){const post=group(staticProps,x,z);beam(post,0,1,0,.2,2,.2);beam(post,.38,1.72,0,1.5,.36,.17).rotation.z=.1}
  const gate=group(village,-21,-35);
  for(let i=0;i<11;i++){
    const a=i*Math.PI/10;
    stone(gate,Math.cos(a)*3.25,1.62+Math.sin(a)*3.25,-2,.96,1.05,1.8).rotation.z=a-Math.PI/2;
  }
  for(const s of [-1,1])stone(gate,s*3.25,.9,-2,1,1.8,1.9);
  const floating=new T.Group();scene.add(floating);floating.position.set(-65,48,-94);
  shape(floating,spike,'#776c83',0,-4,0,9,11,7).rotation.z=Math.PI;
  shape(floating,ball,'#8bb477',0,1,0,9,2,7);
  for(const x of [-4,0,4])shape(floating,pole,'#f1d5aa',x,4,0,1,6,1);
  stone(floating,0,7,0,10,1.1,2);
  const falls=shape(floating,box,'#9de4e0',4,-9.06,3,1.6,20.88,.32);// top tucked under the rock's cap
  const rune=paint('#78f0db').clone();rune.emissive.set('#3fbfb1');
  const shards=[];
  for(let i=0;i<7;i++)shards.push(shape(scene,new T.OctahedronGeometry(.38),rune,-25+i*1.2,height(-21,-35)+4+Math.sin(i*.52)*2,-35));
  const shrine=group(staticProps,-42,-17);
  for(let i=0;i<6;i++)stone(shrine,Math.cos(i)*2.5,1,Math.sin(i)*2.5,.68,2+i*.12,.7);
  shape(shrine,new T.OctahedronGeometry(.75),rune,0,1.8,0);
  collision.addTree(village,'climb');collision.addTree(staticProps,'solid');
  // Batch fixed architecture by material while retaining a raycastable village.
  for(const root of [village,staticProps]){
    root.updateWorldMatrix(true,true);const parts=new Map();
    root.traverse(o=>{if(o.isMesh&&o!==flame){const g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!parts.has(o.material))parts.set(o.material,[]);parts.get(o.material).push(g)}});
    const flamePosition=flame.getWorldPosition(new T.Vector3());if(root===staticProps){scene.attach(flame);flame.position.copy(flamePosition)}
    root.clear();
    for(const [mat,geos] of parts){const m=new T.Mesh(mergeGeometries(geos),mat);m.castShadow=m.receiveShadow=true;root.add(m);geos.forEach(g=>g.dispose())}
  }
  return {rune,innDoor,interior,update(t,night){
    innDoor.update(t);
    lamps.emissive.set('#ffad54');lamps.emissiveIntensity=.12+night*1.7;
    glass.emissiveIntensity=night*1.5;
    for(const material of innDoor.house.userData.windowLights??[]){
      material.emissive.copy(glass.emissive);material.emissiveIntensity=glass.emissiveIntensity;
    }
    flame.scale.y=.82+.17*Math.sin(t*11);floating.position.y=48+Math.sin(t*.27)*.75;falls.scale.x=1.6+.15*Math.sin(t*3);
    for(const {puff,point,k} of smoke){const f=(t*.32+k/3)%1;puff.position.copy(point);puff.position.x+=f*f*1.1;puff.position.y+=f*2;puff.scale.setScalar(.32*Math.sin(Math.PI*f))}
    shards.forEach((s,i)=>{s.rotation.y=t*.6+i;s.position.y=height(-21,-35)+4+Math.sin(i*.52)*2+Math.sin(t+i)*.23});
  }};
}
