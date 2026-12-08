import assert from 'node:assert/strict';
import * as T from 'three';
import {buildings,lotPoint,localPoint} from '../src/data/westmere.js';
import {terrain,height} from '../src/terrain/region.js';
import {settle} from '../src/environment/settlement.js';
import {CollisionWorld} from '../src/physics/CollisionWorld.js';
import {PlayerController} from '../src/systems/PlayerController.js';

globalThis.window={addEventListener(){}};
const scene=new T.Scene(),world=new CollisionWorld(scene),group=new T.Group();scene.add(group);
world.addMesh(terrain(scene),'terrain');const town=settle(scene,group,world);world.finish();
const player=new T.Group();player.userData.wing=new T.Group();scene.add(player);world.body(player);
const p=player.position,c=new PlayerController(player,new T.PerspectiveCamera(),window,{minX:-750,maxX:750,minZ:-750,maxZ:750},height,world);
let time=0,recoveries=0;
const recover=c.safety.recover.bind(c.safety);c.safety.recover=()=>{recoveries++;return recover()};
function tick(n=1){for(let i=0;i<n;i++){c.update(1/60);town.innDoor.update(time+=1/60)}}
function spawn(b,x,z,dx,dz,y){
  const q=lotPoint(b,x,z),dir=lotPoint(b,dx,dz);
  p.set(q.x,y??height(q.x,q.z),q.z);c.keys.clear();c.resetPresentation();c.wall.reset();c.wall.lock=0;
  c.velocity.set(0,0,0);c.safety.restore(null);c.safety.lastSafe=null;c.safety.still=c.safety.blockedTime=0;c.safety.anchor.copy(p);
  c.stamina=1;c.gliding=c.climbing=false;c.followCamera.reset();c.yaw=Math.atan2(b.x-dir.x,b.z-dir.z);player.rotation.y=c.yaw+Math.PI;
  tick(3);
}
const failures=[];
for(const b of [buildings[0],buildings[1],buildings[2],buildings[3]]){
 const shell=world.buildings.find(s=>s.plan===b);
 for(const [name,dx,dz] of [['east',-1,0],['west',1,0],['back',0,1],['front',0,-1]]){
  // Approach the rendered facade at a window, the corner, and the middle of the wall.
  for(const offset of [.68,.94,0]){
   const x=dx?-dx*(b.w/2+.43):offset*b.w/2,z=dz?-dz*(b.d/2+.43):offset*b.d/2;
   spawn(b,x,z,dx,dz);
   const initial=recoveries;c.keys.add('w');let climbed=false,roof=false;
   for(let i=0;i<410;i++){
     tick();climbed||=c.wall.active;assert(!shell.contains(p)&&!c.safety.inside,b.id+' indoor leak');
     if(!c.climbing&&c.onGround&&c.support?.layer.part==='roof'){roof=true;break}
     if(recoveries!==initial)break;
   }
   if(!climbed||!roof||recoveries!==initial)failures.push([b.id,name,offset,climbed,roof,recoveries-initial,p.toArray().map(n=>n.toFixed(2))]);
   if(roof&&offset===.68){
     const start=p.clone();tick(14);assert(p.distanceTo(start)>.15&&c.onGround,'walk on roof');
     c.yaw+=Math.PI;c.keys.add(' ');tick();assert(c.velocityY>0,'jump off');c.keys.delete(' ');
     for(let i=0;i<90;i++){tick();const q=localPoint(b,p);if(-dx*q.x-dz*q.z>(dx?b.w:b.d)/2+1.65)break}
     c.keys.clear();tick(130);if(c.support?.layer.building===shell||!c.onGround||shell.contains(p)||c.safety.inside)failures.push([b.id,name,'jump landing',c.state,p.toArray()]);
   }
  }
  // Descend before reaching the eaves.
  spawn(b,dx?-dx*(b.w/2+.43):-.70*b.w/2,dz?-dz*(b.d/2+.43):-.70*b.d/2,dx,dz);
  c.keys.add('w');tick(50);c.keys=new Set(['s']);tick(105);assert(!c.wall.active&&c.onGround,b.id+' ground release '+name);
 }
}
assert.deepEqual(failures,[]);console.log('48 exterior ascents, 16 roof walks/jumps and 16 ground releases passed.');
const inn=buildings[0],shell=world.buildings[0];
spawn(inn,0,9.4,0,-1);town.innDoor.requestOpen();c.keys.add('w');tick(55);c.keys.clear();tick(20);
assert.equal(c.safety.inside,shell);assert(town.interior.weight(p,c.safety.inside)>.95);
const wallProbe=lotPoint(inn,inn.w/2,0),dir=new T.Vector3(wallProbe.x-inn.x,0,wallProbe.z-inn.z).normalize();
const wall=world.climbCast(new T.Vector3(inn.x,shell.base+1.5,inn.z),dir,10);
assert(wall&&!wall.layer.building.outward(wall),'inward wall surface');
assert.equal(c.wall.face(c,dir,10),null,'indoor climbing disabled');
town.interior.update(2,p,p,c.safety.inside);assert(!town.innDoor.house.getObjectByName('roof').visible);
assert(world.cast(new T.Vector3(inn.x,shell.base+11,inn.z),new T.Vector3(0,-1,0),10)?.layer.part==='roof');
c.yaw+=Math.PI;town.innDoor.requestOpen();c.keys.add('w');tick(80);c.keys.clear();tick(65);
assert(!c.safety.inside&&!shell.contains(p));assert(c.safety.lastSafe,'record outdoor checkpoint');
for(const key of ['shift','x']){
 spawn(inn,6.43,0,-1,0);c.keys.add('w');tick(64);assert(c.wall.active);
 c.keys=new Set([key]);tick();assert(!c.wall.active&&!c.ledge.phase&&!c.wall.pull);
 tick(100);assert(c.onGround);
}
spawn(inn,6.43,0,-1,0);c.keys.add('w');tick(64);assert(c.wall.active);
const layer=c.wall.layer;layer.enabled=false;c.keys.clear();tick(14);
assert(!c.wall.active,'lost wall releases after 0.2 s');layer.enabled=true;
for(const b of buildings){
 const n=recoveries;spawn(b,0,0,0,1,height(b.x,b.z)+.25);tick();
 assert(recoveries>n&&!c.safety.occupied(p)&&world.canStand(player,p),'unauthorized inside recovery '+b.id);
}
spawn(inn,0,9.4,0,-1);tick(66);const saved=p.clone();p.set(inn.x,shell.eave-1,inn.z);assert(c.safety.recover());
assert(p.distanceTo(saved)<.02&&!c.climbing&&!c.wall.active&&!c.ledge.phase);
console.log('Door-authorized camera, hidden roof collision, indoor grip exclusion, Shift/X release, contact loss, six volumes and manual recovery passed.');
// A held movement key against an explicitly unclimbable obstacle must relocate
// the actor, even when the last recorded safe checkpoint is the blocked spot.
const stop=new T.Mesh(new T.BoxGeometry(3,4,1));stop.position.set(65,height(65,80)+2,80);
world.movingBox(stop).kind='noClimb';
p.set(65,height(65,81),81);c.resetPresentation();c.velocity.set(0,0,0);c.yaw=0;
c.keys.clear();tick(70);const before=recoveries;c.keys.add('w');tick(230);
assert(recoveries>before&&c.keys.size===0&&world.canStand(player,p),'three-second watchdog');
console.log('Blocked movement recovered a clear outdoor capsule.');
