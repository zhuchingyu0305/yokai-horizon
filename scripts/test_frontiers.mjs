import assert from 'node:assert/strict';
import * as T from 'three';
import {WorldStream} from '../src/terrain/WorldStream.js';
import {CollisionWorld} from '../src/physics/CollisionWorld.js';
import {height} from '../src/terrain/region.js';
import {regions,regionAt} from '../src/terrain/frontiers.js';
const scene=new T.Scene(),world=new CollisionWorld(scene),stream=new WorldStream(scene,world,new T.MeshBasicMaterial());
const at=(x,z)=>new T.Vector3(x,300,z);
for(const region of regions.slice(1)){
  const p=at(region.x,region.z);stream.update(p);
  const support=world.floor(p,0);assert(support&&Math.abs(support.point.y-height(p.x,p.z))<1.2,region.name);
  assert.equal(regionAt(p.x,p.z),region);
}
const p=at(350,52);for(let i=0;i<32;i++)stream.update(p);
const original=world.floor(p).point.y;assert(world.floor(at(350.0001,52)).point.distanceTo(world.floor(at(349.9999,52)).point)<.01);
const layers=[...world.layers];stream.update(at(-700,-700));assert(layers.every(l=>!world.layers.includes(l)));
stream.update(p);assert.equal(world.floor(p).point.y,original);
assert.equal(stream.tiles.filter(t=>t.playable).length,200);
console.log('All outer regions, mixed terrain boundaries, streaming unload/reload and floor queries passed.');
