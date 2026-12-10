import assert from 'node:assert/strict';
import * as T from 'three';
import {terrain,height,waterDistance} from '../src/terrain/region.js';
import {waterways} from '../src/environment/water.js';
import {landmarks} from '../src/environment/landmarks.js';
import {settle} from '../src/environment/settlement.js';
import {landscape} from '../src/vegetation/meadow.js';
import {outlookRocks} from '../src/data/surfaces.js';
import {CollisionWorld} from '../src/physics/CollisionWorld.js';
import {QuestPaths} from '../src/systems/QuestPaths.js';
import {roadApproach} from '../src/systems/QuestGuidance.js';
import {shape,ball} from '../src/shaders/palette.js';

// Fake 2D canvas: every drawing call is a no-op, every property can be set.
const fakeContext=new Proxy({},{get:(t,k)=>k in t?t[k]:k==='getImageData'||k==='createImageData'?(x,y,w=1,h=1)=>({data:new Uint8ClampedArray(w*h*4),width:w,height:h}):k==='measureText'?()=>({width:0}):k.startsWith?.('create')?()=>({addColorStop(){}}):()=>{},set:(t,k,v)=>(t[k]=v,true)});
globalThis.document={createElement:()=>({width:0,height:0,style:{},getContext:()=>fakeContext})};
const scene=new T.Scene(),world=new CollisionWorld(scene),buildings=new T.Group(),ana=new T.Group();
scene.add(buildings,ana);world.body(ana);world.addMesh(terrain(scene),'terrain');
landmarks(scene,buildings);world.addTree(buildings,'climb');waterways(scene,world);settle(scene,buildings,world);landscape(scene,world);
for(const {x,z,size} of outlookRocks)world.addMesh(shape(scene,ball,'#888888',x,height(x,z)+size[1]/2,z,...size),'climb');
world.finish();const nav=new QuestPaths(world,ana);
function path(x,z,goal){
  const start=new T.Vector3(x,height(x,z),z),job=nav.search(start,goal);
  let r;do{r=job.next()}while(!r.done);return r.value;
}
for(const [x,z,gx,gz,tolerance] of [[8,26,-3,-1.6,3],[7,-6,24,-6,2],[8,26,-22,-28,3],[8,26,19,38,6]]){
  const goal=new T.Vector3(gx,height(gx,gz),gz),nodes=path(x,z,goal),end=nodes.at(-1);
  console.log('Route',x,z,'to',gx,gz,'ends at',end?.toArray(),'with',nodes.length,'nodes');
  assert(end&&Math.hypot(end.x-gx,end.z-gz)<tolerance);
  for(const n of nodes)assert(waterDistance(n.x,n.z)>=.36||(Math.abs(n.z+6)<1.12&&Math.abs(n.x-15)<8.25));
  if(x===7)assert(nodes.some(n=>Math.abs(n.x-15)<1&&Math.abs(n.z+6)<1.12),'use the bridge');
  if(gx===19)assert(world.floor(new T.Vector3(gx,80,gz)).point.y-end.y>3,'reach cliff base');
}
const road=roadApproach(new T.Vector3(-22,0,-28));assert(road.x!==-22||road.z!==-28);
