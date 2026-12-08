import assert from 'node:assert/strict';
import * as T from 'three';
import {terrain,height} from '../src/terrain/region.js';
import {landmarks} from '../src/environment/landmarks.js';
import {settle} from '../src/environment/settlement.js';
import {lakeOutcrop} from '../src/environment/water.js';
import {landscape} from '../src/vegetation/meadow.js';
import {depthAt} from '../src/terrain/waterBodies.js';
import {CollisionWorld} from '../src/physics/CollisionWorld.js';
import {PlayerController} from '../src/systems/PlayerController.js';
globalThis.window={addEventListener(){}};
globalThis.document={createElement:()=>({getContext:()=>({beginPath(){},ellipse(){},fill(){}})})};
const scene=new T.Scene(),world=new CollisionWorld(scene),blockers=new T.Group();scene.add(blockers);
world.addMesh(terrain(scene),'terrain');landmarks(scene,blockers);world.addTree(blockers,'climb');landscape(scene,world);settle(scene,blockers,world);
lakeOutcrop(scene,world);
// A short gap exercises the controller's takeoff and midair grab in one continuous jump.
for(const [z,h] of [[118,2],[114.7,6]]){
  const rock=new T.Mesh(new T.BoxGeometry(2,h,2));rock.position.set(92,height(92,118)+h/2,z);world.addMesh(rock);
}
world.finish();
const player=new T.Group();scene.add(player);world.body(player);player.userData.wing=new T.Group();
const c=new PlayerController(player,new T.PerspectiveCamera(),window,{minX:-750,maxX:750,minZ:-750,maxZ:750},height,world);
function reset(x,y,z,yaw){player.position.set(x,y,z);player.rotation.y=yaw+Math.PI;c.yaw=yaw;c.keys.clear();c.velocity.set(0,0,0);c.wall.active=false;c.wall.lock=c.wall.pull=c.wall.push=0;c.stamina=1;c.resetPresentation();c.followCamera.reset();c.gliding=false;c.state='fall'}
function tick(n=1){for(let i=0;i<n;i++)c.update(1/60)}
for(const [label,x,y,z,axis] of [
 ['inn wall',-22,height(-22,2)+2.4,-4,new T.Vector3(0,0,1)],
 ['oak trunk',18,height(18,24)+2.8,24,new T.Vector3(0,0,-1)],
 ['waterfall cliff',53,height(53,52)+3,52,new T.Vector3(1,0,0)],
 ['lake rock',38,1,56,new T.Vector3(0,0,1)]]){
 const from=new T.Vector3(x,y,z).addScaledVector(axis,-8);
 const hit=world.cast(from,axis,12);assert(hit,label);
 const p=hit.point.clone().addScaledVector(axis,-.4);reset(p.x,p.y-.91,p.z,Math.atan2(-axis.x,-axis.z));
 c.velocity.copy(axis).multiplyScalar(2);c.velocityY=-.5;c.keys.add('w');tick();
 assert(c.wall.active,label+' mid-height grab');console.log(label,'grabbed');
 if(label==='inn wall'){
  for(const k of ['d','a','s','w']){const p=player.position.clone();c.keys=new Set([k]);tick(18);assert(player.position.distanceTo(p)>.04&&c.wall.active,'move '+k)}
  c.keys=new Set(['w','d']);tick(8);assert.equal(c.state,'climbDiagonal');
 }
}
reset(38,7,40,0);let splashes=0,rescue=false;c.onWaterPulse=large=>{if(large)splashes++};c.onWaterRescue=()=>rescue=true;
tick(90);assert(c.water.active&&splashes===1&&!c.landings,'deep-water entry');
c.keys=new Set(['w','shift','k',' ']);tick(30);assert(c.state==='swimFast'&&!c.attacking&&!c.gliding);
c.keys=new Set(['w']);let waded=false;
for(let i=0;i<1800;i++){tick();if(!c.water.active&&c.water.wade>.05)waded=true;if(waded&&c.onGround&&c.water.wade===0)break}
assert(waded&&c.onGround&&!c.water.active,'shore exit');
reset(38,-.8,51,Math.PI);c.keys.add('w');let swam=false,grabbed=false;
for(let i=0;i<240;i++){tick();swam||=c.water.active;if(c.wall.active||c.ledge.phase){grabbed=true;break}}
assert(swam&&grabbed,'swim to rock');
reset(38,-.8,40,0);c.stamina=.0001;tick();assert(rescue&&!c.water.active&&depthAt(player.position.x,player.position.z)<.07,'shore rescue');
console.log('Lake entry, fast swim, combat lockout, wading, shore exit, rock grab and exhaustion rescue passed.');

reset(92,height(92,118)+2,117.8,0);tick(3);assert(c.onGround);
c.keys=new Set(['w',' ']);let leftRock=false;
for(let i=0;i<130;i++){tick();leftRock||=c.velocityY>1;if(i===1)c.keys.delete(' ');if(c.wall.active)break}
assert(leftRock&&c.wall.active&&player.position.z<116.5,'jump from lower rock and catch second face');
c.keys=new Set(['w']);let pulled=false;
for(let i=0;i<300;i++){tick();pulled||=c.state==='mantle'||c.state==='ledgePull';if(pulled&&!c.climbing)break}
assert(pulled&&player.position.y>=height(92,118)+5.9,'finish pull-up on second rock');
console.log('Continuous rock-to-rock jump, mid-height catch and top-out passed.');
