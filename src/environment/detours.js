import * as T from 'three';
import {height} from '../terrain/region.js';
import {shape,box,ball,pole,spike,paint} from '../shaders/palette.js';

export function detours(scene,collision){
  const first=scene.children.length;
  const stone=paint('#a5ac90'),shrine={stones:[],gate:null};
  const x=-42,z=-17,y=height(x,z);
  for(let i=0;i<3;i++){
    const a=i*2.094,px=x+Math.cos(a)*3.4,pz=z+Math.sin(a)*3.4,py=height(px,pz);
    shape(scene,box,stone,px,py+.74,pz,.74,1.48,.64);
    const mat=paint('#7dbcae').clone();mat.emissive.set('#68dcca');mat.emissiveIntensity=.13;
    const crystal=shape(scene,new T.OctahedronGeometry(.28),mat,px,py+1.12,pz+.32);
    shrine.stones.push({x:px,z:pz,crystal});
  }
  shrine.gate=shape(scene,box,'#81948d',x,y+1.25,z+1.8,3.5,2.5,.42);
  // An abandoned shelter and toppled cart mark the western fork.
  const cx=-29,cz=-8,cy=height(cx,cz);
  for(const s of [-1,1])shape(scene,box,'#b5a67c',cx+s*.62,cy+.77,cz,.13,2.1,2.8).rotation.z=s*.58;
  shape(scene,box,'#795a45',cx+3,cy+.42,cz+1,1.4,.32,2.2).rotation.z=.62;
  shape(scene,pole,'#6b5146',cx+3.6,cy+.32,cz+1,1,.15,1).rotation.z=.7;
  // Weathered fragments suggest the original statue and give the meadow a focal point.
  const sx=3,sz=24,sy=height(sx,sz);
  shape(scene,box,stone,sx,sy+.27,sz,1.5,.55,1.4);
  shape(scene,spike,stone,sx,sy+1.2,sz,.68,1.7,.52);
  shape(scene,ball,stone,sx+.86,sy+.26,sz+.46,.32,.35,.28);
  const banner=shape(scene,box,'#bd6157',-14,12,-9.04,.8,2,.06);
  const chimes=[];
  for(let i=0;i<5;i++)chimes.push(shape(scene,pole,'#dbb871',-1.6+i*.13,2.1+i*.06,-1,.05,.43-.04*i,.05));
  for(let i=0;i<8;i++){
    const px=-7+i*2,pz=-22+Math.sin(i)*1.2,py=height(px,pz);
    for(let k=0;k<5;k++){const a=k*1.26;
      const leaf=shape(scene,ball,'#559768',px+Math.sin(a)*.3,py+.28,pz+Math.cos(a)*.3,.11,.12,.47);leaf.rotation.set(-.35,a,0)}
    const cap=paint('#b786cd').clone();cap.emissive.set('#a868da');cap.emissiveIntensity=.45;
    shape(scene,pole,'#e9cdb7',px,py+.15,pz,.09,.3,.09);shape(scene,ball,cap,px,py+.34,pz,.31,.16,.29);
  }
  for(let i=0;i<4;i++){
    const px=-18-i*2,pz=-17-i*1.8,py=height(px,pz);
    shape(scene,pole,'#99846a',px,py+1.35,pz,.33,2.7,.35).rotation.z=.14;
    shape(scene,pole,'#99846a',px+.4,py+2,pz,.17,1.5,.16).rotation.z=-.65;
  }
  for(const mesh of scene.children.slice(first))if(mesh!==shrine.gate&&mesh.isMesh&&Math.max(...mesh.scale.toArray())>=1)collision.addMesh(mesh);
  return {shrine,update(t,open){shrine.gate.position.y=T.MathUtils.lerp(shrine.gate.position.y,y+(open?-1.3:1.25),.12);banner.rotation.z=Math.sin(t)*.09;
    chimes.forEach((c,i)=>c.rotation.z=Math.sin(t*2+i)*.12)}};
}
