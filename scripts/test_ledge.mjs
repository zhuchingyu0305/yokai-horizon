import assert from 'node:assert/strict';
import * as T from 'three';
import {CollisionWorld} from '../src/physics/CollisionWorld.js';
import {PlayerController} from '../src/systems/PlayerController.js';
import {ledgeConfig as cfg} from '../src/data/traversal.js';

globalThis.window={addEventListener(){}};
const dt=1/60;
function setup(height,{kind='solid',width=4,depth=2,extra,glide=false}={}){
  const scene=new T.Scene(),world=new CollisionWorld(scene);
  function box(w,h,d,x,y,z,type){
    const mesh=new T.Mesh(new T.BoxGeometry(w,h,d));mesh.position.set(x,y,z);
    world.addMesh(mesh,type);
  }
  box(20,1,20,0,-.5,0,'terrain');
  box(width,height,depth,0,height/2,-depth/2,kind);extra?.(world,box);world.finish();
  const player=new T.Group();player.userData.wing=new T.Group();scene.add(player);world.body(player);
  const c=new PlayerController(player,new T.PerspectiveCamera(),window,{minX:-10,maxX:10,minZ:-10,maxZ:10},()=>0,world);
  player.position.set(0,.1,.42);player.rotation.y=Math.PI;c.resetPresentation();
  c.velocity.set(0,0,-3);c.velocityY=-.3;c.state='fall';c.gliding=glide;
  c.keys.add('w');return c;
}
function tick(c,n=1){for(let i=0;i<n;i++)c.update(dt)}
for(const [height,phase,cost] of [[.9,'stepUp',cfg.vaultCost],[1.55,'ledgeMantle',cfg.mantleCost],[2.15,'ledgeCatch',cfg.pullCost]]){
  const c=setup(height);c.collision.toggle();c.attacking=.4;
  let sheathed=false;c.player.userData.blade={secureOnBack(){sheathed=true},tick(){}};
  tick(c);assert.equal(c.state,phase);assert(sheathed);assert.equal(c.attacking,0);
  assert(c.ledge.rays.geometry.drawRange.count>=4);c.collision.toggle();
  assert.equal(c.collision.probes.visible,false);assert.equal(c.stamina,1-cost);
  const phases=new Set();
  for(let i=0;c.ledge.phase&&i<120;i++){phases.add(c.state);tick(c)}
  if(phase==='ledgeCatch')assert(phases.has('ledgeHang')&&phases.has('ledgePull'));
  assert(c.onGround);assert(Math.abs(c.player.position.y-height)<1e-5);
  assert(c.player.position.z<-.35);if(phase==='stepUp')assert(-c.velocity.z>=2.8);
}
{
  const c=setup(2.15,{glide:true});tick(c);assert.equal(c.state,'ledgeCatch');assert(!c.gliding);
  c.keys.clear();c.keys.add('d');tick(c,150);
  assert.equal(c.state,'ledgeHang');assert(c.player.position.x>1.4&&c.player.position.x<1.85);
  c.keys.clear();c.keys.add('a');tick(c,30);assert(c.player.position.x<1.4);
  c.keys.clear();c.keys.add('s');tick(c);assert.equal(c.state,'fall');assert(c.velocityY<0);
  c.keys.clear();c.keys.add('w');tick(c,16);assert(!c.ledge.phase&&!c.wall.active);
}
{
  const c=setup(2.1);tick(c);c.keys.clear();c.keys.add('a');tick(c,30);
  c.keys.clear();tick(c,45);assert.equal(c.state,'ledgeHang');
  c.keys.add(' ');tick(c);assert.equal(c.state,'ledgePull');tick(c,50);assert(c.onGround);
}
{
  const c=setup(1.5);c.velocity.z=3;tick(c);assert(!c.ledge.phase);
  c.velocity.z=-3;c.stamina=0;tick(c);assert(!c.ledge.phase);
}
{
  const c=setup(1.4,{extra:(_,box)=>box(.3,.25,1,.29,2.9,-.55,'solid')});
  tick(c);assert(!c.ledge.phase,'off-centre ceiling blocks the standing capsule');
}
{
  const c=setup(1.5,{depth:.25});tick(c);assert(!c.ledge.phase,'rail is too narrow');
}
{
  const c=setup(4,{kind:'climb'});tick(c);assert(c.wall.active&&c.climbing);
}
{
  const c=setup(2.4);c.player.position.set(0,0,1.42);c.velocity.set(0,0,0);c.onGround=true;
  c.keys.add(' ');const states=new Set();
  for(let i=0;i<100;i++){tick(c);c.followCamera.update(dt,c);states.add(c.state);if(c.onGround&&c.player.position.y>2)break}
  assert([...states].some(s=>s.startsWith('ledge')));assert(c.onGround&&c.player.position.y>2.39);
  assert(c.followCamera.focus.y<c.player.position.y+1.4);
}
for(const [degrees,accepted] of [[20,true],[48,false]]){
  const c=setup(1.45,{extra:(world)=>{
    // A closed ramp replacing the horizontal lip above the crate.
    const shape=new T.Shape();shape.moveTo(0,0);shape.lineTo(2,0);
    shape.lineTo(2,1.5+2*Math.tan(T.MathUtils.degToRad(degrees)));shape.lineTo(0,1.5);shape.closePath();
    const ramp=new T.Mesh(new T.ExtrudeGeometry(shape,{depth:4,bevelEnabled:false}));
    ramp.rotation.y=Math.PI/2;ramp.position.x=-2;world.addMesh(ramp,'solid');
  }});
  tick(c);assert.equal(!!c.ledge.phase,accepted,'top slope '+degrees);
}
{
  const c=setup(.4,{kind:'climb'});tick(c);assert(!c.ledge.phase&&!c.wall.active);
}
{
  const c=setup(2.1);tick(c);c.keys.clear();tick(c,110);
  assert(c.onGround&&c.player.position.y>2,'automatic pull after neutral hang');
}
console.log('Passed approach, vault, mantle, catch, hang, pull, shimmy, drop cooldown, stamina, glide, clearance, climb fallback, F3 and jump-to-landing checks.');
