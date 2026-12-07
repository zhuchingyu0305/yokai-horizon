import assert from 'node:assert/strict';
import * as T from 'three';
import {terrain,height} from '../src/terrain/region.js';
import {settle} from '../src/environment/settlement.js';
import {landmarks} from '../src/environment/landmarks.js';
import {detours} from '../src/environment/detours.js';
import {landscape} from '../src/vegetation/meadow.js';
import {CollisionWorld} from '../src/physics/CollisionWorld.js';
import {VillagePaths} from '../src/npc/VillagePaths.js';
import {migrateVillage} from '../src/systems/westmereSave.js';
import {inn,bed,kitchen,lotPoint} from '../src/data/westmere.js';
import {scaleFigure} from '../src/ui/ScaleFigure.js';
import definitions from '../src/data/npcs.json' with {type:'json'};

globalThis.document={createElement:()=>({getContext:()=>({beginPath(){},ellipse(){},fill(){}})})};
const scene=new T.Scene(),blockers=new T.Group(),collision=new CollisionWorld(scene);
scene.add(blockers);collision.addMesh(terrain(scene),'terrain');detours(scene,collision);
landmarks(scene,blockers);collision.addTree(blockers,'climb');landscape(scene,collision);
const town=settle(scene,blockers,collision);collision.finish();
const actor=new T.Group();scene.add(actor);collision.body(actor);
const feet=(x,z)=>new T.Vector3(x,height(x,z),z);
const graph=new VillagePaths(collision);
for(const def of definitions.filter(n=>n.spot)){
  for(const goal of [def.spot,def.home]){
    const path=graph.route(feet(-8,2),goal);
    assert(path.length&&Math.hypot(path.at(-1)[0]-goal[0],path.at(-1)[1]-goal[1])<1.2,def.name+' route to '+goal);
    assert(graph.open(...goal),def.name+' clear destination '+goal);
  }
}
for(const open of [true,false,true]){
  town.innDoor.open=open;
  for(let i=0;i<100;i++)town.update(i/60,0);
  const p=lotPoint(inn,0,inn.d/2+2);
  actor.position.copy(feet(p.x,p.z));
  for(let i=0;i<80;i++)collision.move(actor,-.06,0,1/60);
  assert.equal(actor.position.x<town.innDoor.frame.x-.6,open,'door collision must follow visible door');
}
const legacy={questStage:3,crowns:42,position:{x:-9,y:.5,z:21},provisions:{drops:[{item:'Iron',n:2,x:1,y:.5,z:-9}]}};
const migrated=migrateVillage(legacy);assert.equal(migrated.questStage,3);assert.equal(migrated.crowns,42);assert.equal(migrated.provisions.drops[0].n,2);
assert(!Object.is(migrated.position,legacy.position));assert.deepEqual(migrated,migrateVillage(migrated));
assert(Math.hypot(bed.x-kitchen.x,bed.z-kitchen.z)>4.2);
assert(Math.abs(new T.Box3().setFromObject(scaleFigure()).getSize(new T.Vector3()).y-1.60)<.001);
console.log('Verified 16 work/home routes, open/closed inn capsule passage, separated services, legacy migration and 1.60 m reference.');

// Exercise the regular schedule through the doorway in both directions.
const {routines}=await import('../src/npc/routines.js');
const population=routines(scene,collision,()=>new T.Group(),town.innDoor);
for(const v of population.villagers)collision.body(v,.29,1.6*v.scale.y);
actor.position.set(32,0,32);
const mira=population.villagers.find(v=>v.userData.def.id==='mira');
let time=10;
for(const [hour,goal] of [[18,mira.userData.def.eveningSpot],[22,mira.userData.def.home]]){
  let crossed=false;
  for(let i=0;i<2700;i++){
    time+=1/30;town.innDoor.update(time);const before=mira.position.x;
    population.update(1/30,time,hour,1,null);
    if((before-town.innDoor.frame.x)*(mira.position.x-town.innDoor.frame.x)<=0&&Math.abs(mira.position.z-town.innDoor.frame.z)<.53)crossed=true;
    if((hour===18&&mira.userData.arrived)||(hour===22&&!mira.visible))break;
  }
  assert(crossed&&Math.hypot(goal[0]-mira.position.x,goal[1]-mira.position.z)<1,'Mira scheduled '+hour+' route: '+JSON.stringify({p:mira.position,path:mira.userData.path,goal}));
}
console.log('Mira crossed the inn threshold on her evening and nighttime schedules.');

// Replay the threshold and stair flight with the same capsule used by Ana.
const door=town.innDoor,base=height(inn.x,inn.z)+.18;
const localFeet=(x,z,y=base)=>{const p=lotPoint(inn,x,z);return new T.Vector3(p.x,y,p.z)};
const advance=(dx,dz,n)=>{
  const delta=lotPoint(inn,dx,dz);
  for(let i=0;i<n;i++)collision.move(actor,delta.x-inn.x,delta.z-inn.z,1/60);
};
let clock=200;
actor.position.copy(localFeet(0,8.55,base-.18));
door.requestOpen();
for(let i=0;i<100;i++){advance(0,-.032,1);door.update(clock+=1/60)}
assert(Math.abs(actor.position.y-base)<.002,'threshold meets interior floor');
assert(door.closeAt>clock&&door.closeAt<clock+3,'crossing starts three-second timer');
const deadline=door.closeAt;
while(clock<deadline-.04)door.update(clock+=1/60);
assert(door.open);
while(clock<deadline+.6)door.update(clock+=1/60);
assert(!door.open&&door.layer.enabled,'door shut after passage');
door.requestOpen();
for(const [x,z] of [[-3,2],[-3,3.13],[3,-2],[0,-7],[6,0],[-6,0],[1,7]]){
  assert(!collision.canStand(actor,localFeet(x,z),false),'solid furniture or wall '+[x,z]);
}
actor.position.copy(localFeet(4.5,-4.65));
advance(0,.04,195);
assert(Math.abs(actor.position.y-base-2.95)<.002,'reached loft via treads');
advance(0,-.04,195);
assert(Math.abs(actor.position.y-base)<.002,'descended to common room');
console.log('Inn threshold, timed closure, furniture, split walls and staircase passed.');
