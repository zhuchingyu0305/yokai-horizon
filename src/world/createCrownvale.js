import {surfaces,outlookRocks} from '../data/surfaces.js';
import {CollisionWorld} from '../physics/CollisionWorld.js';
import * as T from 'three';
import {crownvale} from '../data/crownvale.js';
import {terrain,height,floorHeight,waterDistance,roadDistance} from '../terrain/region.js';
import {detours} from '../environment/detours.js';
import {landmarks} from '../environment/landmarks.js';
import {daylight} from '../environment/daylight.js';
import {waterways} from '../environment/water.js';
import {settle} from '../environment/settlement.js';
import {landscape} from '../vegetation/meadow.js';
import {life} from '../npc/life.js';
import {drift} from '../vfx/drift.js';
import {shape,box,pole,spike,paint,ball,boulder,rockMaterial} from '../shaders/palette.js';

import {WorldStream} from '../terrain/WorldStream.js';
// Building the world takes about half a second. Hand the main thread back between the big pieces
// so the title screen keeps animating while it happens.
const breathe=()=>new Promise(resolve=>globalThis.scheduler?.yield?scheduler.yield().then(resolve):setTimeout(resolve));
export async function createCrownvale(scene){
  const ground=terrain(scene),cameraBlockers=new T.Group();await breathe();
  scene.add(cameraBlockers);
  const collision=new CollisionWorld(scene);collision.addMesh(ground,'terrain');
  const sights=detours(scene,collision);
  const features=landmarks(scene,cameraBlockers,collision);await breathe();
  const sunDirection=new T.Vector3();
  const light=daylight(scene,sunDirection),water=waterways(scene,collision,sunDirection),grass=landscape(scene,collision);await breathe();
  cameraBlockers.userData.trees=grass.solids;
  collision.addTree(cameraBlockers,'climb');
  const town=settle(scene,cameraBlockers,collision),people=life(scene,collision,town.innDoor),particles=drift(scene);await breathe();
  const chest=new T.Group();chest.position.set(15,floorHeight(15,6),6);scene.add(chest);
  shape(chest,box,'#955b3c',0,.4,0,1.25,.8,.85);
  for(const x of [-.4,.4])shape(chest,box,'#edbc63',x,.425,0,.12,.83,.9);// straps 2.5 cm proud of the lid and front
  const herb=new T.Group();herb.position.set(7,height(7,-14),-14);scene.add(herb);
  for(let i=0;i<6;i++)shape(herb,spike,'#8de0c2',Math.sin(i)*.16,.35,Math.cos(i)*.16,.12,.7,.11).rotation.z=Math.sin(i)*.4;
  const lever=new T.Group();lever.position.set(-14,height(-14,-29),-29);scene.add(lever);
  shape(lever,pole,'#c3b095',0,.32,0,.65,.64,.65);
  shape(lever,pole,'#b9804e',0,.86,0,.14,1.12,.14).rotation.z=.5;
  const seal=shape(scene,new T.TorusGeometry(1,.075,8,36),town.rune.clone(),-22,height(-22,-33)+.25,-33);
  seal.rotation.x=Math.PI/2;
  const runeStones=[];
  for(let index=0;index<3;index++){
    const x=-25+index*3,z=-35,y=height(x,z);
    const root=shape(scene,box,'#7e938a',x,y+.79,z,.64,1.58,.62);
    const mark=shape(scene,new T.OctahedronGeometry(.24),town.rune.clone(),x,y+1.2,z+.33);
    runeStones.push({root,mark,index,lit:false});
  }
  const orbs=[[-42,-17],[18,25],[-34,-51],[40,70]].map(([x,z],i)=>{
    const mesh=shape(scene,new T.OctahedronGeometry(.43),town.rune,x,height(x,z)+1.2,z);
    return {id:'wisp-'+i,x,z,mesh};
  });
  collision.addTree(chest,'solid');for(const r of runeStones)collision.addMesh(r.root,'climb');
  let lookoutChest;
  for(const {x,z,size} of outlookRocks){
    const rock=shape(scene,boulder,rockMaterial('#8d9284'),x,height(x,z)+size[1]*.5,z,...size);
    collision.addMesh(rock,surfaces.rock);
  }
  await breathe();collision.finish();await breathe();
  const stream=new WorldStream(scene,collision,ground.material);
  const peak=collision.floor(new T.Vector3(19,80,38)).point;
  lookoutChest=shape(scene,box,'#b88954',peak.x,peak.y+.25,peak.z,.72,.5,.52);
  collision.movingBox(lookoutChest);
  collision.movingBox(sights.shrine.gate).kind='noClimb';
  for(const person of [people.npc,...people.villagers])collision.body(person,.29,1.6*person.scale.y);
  return {sky:light.skyScene,sunDir:light.sunDir,stream,animateWater:water,lookoutChest,innDoor:town.innDoor,interior:town.interior,people:[people.npc,...people.villagers],collision,shrine:sights.shrine,ground,cameraBlockers,chest,herb,lever,seal,runeStones,orbs,npc:people.npc,grass,
    sampleHeight:floorHeight,enemyDefs:crownvale.encounters,
    surface(x,z,support){
      if(Math.abs(x-15)<8.2&&Math.abs(z+6)<1.55)return 'wood';
      if(support&&support.kind!=='terrain')return 'stone';
      if(waterDistance(x,z)<0)return 'water';
      return roadDistance(x,z)<1.65?'dirt':'grass';
    },
    update(t,camera,p,shrineOpen,hour=10,day=0){
      sights.update(t,shrineOpen);
      const night=light(t,p,hour,people.villagers);features(t,night);water(t);grass.update(t,p,camera);/* camera: the eye position (Game passes camera.position) */town.update(t,night);town.rune.emissiveIntensity=.55+night*2;seal.material.emissiveIntensity=Math.max(.55+night*2,runeStones.every(r=>r.lit)?3:0);for(const r of runeStones)r.mark.material.emissiveIntensity=r.lit?3:.5+night;people.update(t,hour,day,Math.max(Math.abs(p.x),Math.abs(p.z))>=250);particles(t,night);
      orbs.forEach((o,i)=>{o.mesh.rotation.y=t;o.mesh.position.y=height(o.x,o.z)+1.2+.2*Math.sin(t*2+i)});
    }};
}
