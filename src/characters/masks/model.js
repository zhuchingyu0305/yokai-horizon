import * as T from 'three';
import {MToonMaterial} from '@pixiv/three-vrm';
import {palette} from './design.js';
import {faceTile} from '../maskPaint.js';
import {ornaments} from './ornaments.js';

const shellCache=new Map(),faceMaterials=[new Map(),new Map()];
const trim=new T.MeshStandardMaterial({color:palette.gold,metalness:.42,roughness:.24});
const ink=new T.MeshToonMaterial({color:palette.wood}),stone=new T.OctahedronGeometry(1);
const strap=new T.TorusGeometry(1,.046,6,48);
function shell(category){
  if(shellCache.has(category))return shellCache.get(category);
  const long=category==='veil',width=long?.158:.178,height=long?.175:.15,verts=[],uv=[],idx=[];
  const rings=12,segments=56,edge=[];
  for(let i=0;i<=rings;i++)for(let j=0;j<=segments;j++){
    const r=i/rings,a=j*2*Math.PI/segments,x=r*Math.cos(a),y=r*Math.sin(a);
    // The dome wraps around the skull. The rolled lip bridges the 34 mm front/back gap.
    const p=new T.Vector3(x*width*(1+(long?.17:.065)*y),y*height,.062*Math.sqrt(Math.max(0,1-r*r))-.079*x*x);
    verts.push(p.x,p.y,p.z);uv.push((1+x)/2,(1+y)/2);
    if(i===rings&&j<segments)edge.push(p);
    if(i&&j){const d=i*(segments+1)+j,b=d-segments-1;idx.push(b-1,d-1,d,b-1,d,b)}
  }
  function surface(v,indices){const geo=new T.BufferGeometry();geo.setAttribute('position',new T.Float32BufferAttribute(v,3));geo.setIndex(indices);geo.computeVertexNormals();return geo}
  const dome=surface(verts,idx);dome.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  const wall=[],faces=[];
  for(let i=0;i<=segments;i++){
    const p=edge[i%segments];wall.push(p.x,p.y,p.z,p.x*.977,p.y*.977,p.z-.034);
    if(i){const n=2*i;faces.push(n-2,n-1,n,n,n-1,n+1)}
  }
  const rim=new T.TubeGeometry(new T.CatmullRomCurve3(edge,true),segments,.0027,7,true);
  const result={dome,wall:surface(wall,faces),rim};shellCache.set(category,result);return result;
}
const tilesGeometry=new Map();
function painted(surface,spec,mood,studio){
  const materials=faceMaterials[Number(studio)];
  const tile=faceTile(spec,mood);
  if(!tilesGeometry.has(tile.key)){
    const geom=surface.clone(),uv=geom.attributes.uv;
    for(let i=0;i<uv.count;i++)uv.setXY(i,tile.u+uv.getX(i)*tile.span,tile.v+uv.getY(i)*tile.span);
    tilesGeometry.set(tile.key,geom);
  }
  const materialKey=tile.glow??tile.texture;
  if(!materials.has(materialKey)){
    const mat=new MToonMaterial({color:new T.Color('white'),shadeColorFactor:new T.Color('#d9cfd3'),shadingToonyFactor:.73,map:tile.texture,shadeMultiplyTexture:tile.texture});
    if(tile.glow){mat.emissiveMap=tile.glow;mat.emissive.set(palette.mint);mat.emissiveIntensity=.45}
    materials.set(materialKey,mat);
  }
  return [tilesGeometry.get(tile.key),materials.get(materialKey)];
}
export function makeMask(spec,studio=false){
  const root=new T.Group(),shape=shell(spec.category);root.name=spec.name;
  const front=new T.Mesh(...painted(shape.dome,spec,null,studio));front.castShadow=true;root.add(front);
  const lining=new T.Mesh(shape.dome,ink);lining.position.z=-.034;lining.scale.set(.977,.977,1);lining.material.side=T.DoubleSide;root.add(lining);
  root.add(new T.Mesh(shape.wall,ink),new T.Mesh(shape.rim,trim));
  const cord=new T.Mesh(strap,ink);cord.position.set(0,.005,-.118);cord.scale.set(.155,.146,.145);cord.rotation.x=Math.PI/2;root.add(cord);
  let jewel;
  if(spec.base==='deer'){
    const socket=new T.Mesh(stone,trim);socket.position.set(0,.083,.058);socket.scale.set(.022,.033,.014);root.add(socket);
    jewel=new T.MeshStandardMaterial({color:palette.blue,emissive:palette.blue,emissiveIntensity:.24,roughness:.22,metalness:.16});
    const crystal=new T.Mesh(stone,jewel);crystal.position.copy(socket.position);crystal.position.z+=.009;crystal.scale.copy(socket.scale).multiplyScalar(.79);root.add(crystal);
  }
  const springs=ornaments(root,spec);
  let lastMood,phase=0,jingleClock=0;
  function expression(mood){
    if(lastMood===mood)return;lastMood=mood;[front.geometry,front.material]=painted(shape.dome,spec,mood,studio);
  }
  function tick(dt,yawRate=0,speed=0,speaking=false){
    dt=Math.min(dt,.05);phase+=dt*(4+Math.min(speed,2)*2.3);jingleClock-=dt;
    if(jewel)jewel.emissiveIntensity=speaking?.6+.23*Math.sin(phase*2):.24;
    let ringing=false;
    for(const s of springs){
      const target=T.MathUtils.clamp(-yawRate*.062,-.19,.19)+Math.min(speed,2)*.052*Math.sin(phase);
      s.velocity+=((target-s.angle)*77/s.mass-9*s.velocity)*dt;s.angle+=s.velocity*dt;
      s.bone.rotation.z=s.angle;s.bone.rotation.x=.32*s.angle;
      if(Math.abs(s.velocity)>.19&&jingleClock<=0&&spec.slots.chin==='bell')ringing=true;
    }
    if(ringing)jingleClock=1.45;
    return ringing;
  }
  return {root,spec,expression,tick,dispose(){root.traverse(o=>{if(o.isInstancedMesh)o.dispose()});jewel?.dispose()}};
}
