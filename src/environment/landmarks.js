import {mill as millLot} from '../data/westmere.js';
import {waterfall} from './waterfall.js';
import * as T from 'three';
import {height} from '../terrain/region.js';
import {shape,box,ball,pole,spike,paint,boulder,rockMaterial} from '../shaders/palette.js';

import {closedLandmark} from '../physics/BuildingShell.js';
export function landmarks(scene,blockers,collision){
  const hill=new T.Group();hill.position.set(-22,height(-22,-38),-38);blockers.add(hill);
  const archStone=paint('#827e76'),vine=paint('#719b60');
  // A barrel vault open at both ends lets the road continue under the ruins.
  for(let k=0;k<5;k++){
    for(let j=0;j<9;j++){
      const a=j*Math.PI/8;
      const m=shape(hill,box,archStone,3.2*Math.cos(a),1.7+3.2*Math.sin(a),-k*1.2,1.4,1.15,1.24);m.rotation.z=a-Math.PI/2;
    }
    for(const s of [-1,1])shape(hill,box,archStone,3.2*s,.85,-k*1.2,1.2,1.7,1.24);
    shape(hill,ball,vine,-2.85,3.6,-k*1.15,.72,.75,.8);
  }
  const mill=new T.Group();mill.position.set(millLot.x,height(millLot.x,millLot.z),millLot.z);blockers.add(mill);
  const drum=shape(mill,pole,'#f0d9ae',0,3,0,5,6,5),cap=shape(mill,spike,'#679294',0,7,0,3.4,2.4,3.4);
  collision?.buildings.push(closedLandmark(millLot,[drum,cap]));
  shape(mill,box,'#91664e',0,1.05,2.51,1.04,2.10,.14);
  const rotor=new T.Group();mill.add(rotor);rotor.position.set(0,4.7,2.57);rotor.scale.setScalar(1.55);
  for(let k=0;k<4;k++){
    const arm=new T.Group();rotor.add(arm);arm.rotation.z=k*Math.PI/2;
    shape(arm,box,'#83634d',0,1.15,0,.09,2.3,.1);shape(arm,box,'#f1d9a2',.24,1.55,0,.42,1.5,.05);
  }
  const cliffX=53,cliffZ=52,y=height(cliffX,cliffZ);
  const cliff=shape(blockers,boulder,rockMaterial('#9a9786'),cliffX,y+3,cliffZ,5,6,5);
  const falls=waterfall(scene,cliffX,cliffZ,cliff.position.y+6.03);
  const rainbow=[];
  for(const color of ['#ffc8a8','#ffe4aa','#b9e8ca','#aacfea']){
    const mat=new T.MeshBasicMaterial({color,transparent:true,opacity:.22,depthWrite:false});
    rainbow.push(shape(scene,new T.TorusGeometry(2.4+rainbow.length*.08,.055,5,40,Math.PI),mat,cliffX-5,1,cliffZ));
  }
  const rays=[];
  const shaft=new T.MeshBasicMaterial({color:'#fff2ab',transparent:true,opacity:.055,depthWrite:false,blending:T.AdditiveBlending,side:T.DoubleSide});
  for(let i=0;i<6;i++){
    const g=shape(scene,new T.CylinderGeometry(.22,.92,8,8,1,true),shaft,-8+i*2,4,-20+Math.sin(i)*4);
    g.castShadow=false;g.rotation.z=-.32;rays.push(g);
  }
  for(let i=0;i<5;i++){
    const x=-10+i*2,z=-24+Math.cos(i)*2;
    shape(blockers,pole,'#7e6955',x,height(x,z)+.28,z,.52,2.4,.52).rotation.z=1.45;
    for(let j=0;j<4;j++)shape(scene,new T.OctahedronGeometry(.35),'#a0d8d9',x+Math.sin(j)*.6,height(x,z)+.32,z+Math.cos(j),.7,1.6,.7);
  }
  const lookout=new T.Group();lookout.position.set(-34,height(-34,-51),-51);scene.add(lookout);
  shape(lookout,pole,'#856046',0,1.9,0,.15,3.8,.15);shape(lookout,box,'#d77862',.62,3.34,0,1.16,.65,.05);
  return (t,n)=>{rotor.rotation.z=t*.37;falls(t,n);for(const arc of rainbow)arc.material.opacity=(1-n)*.13;shaft.opacity=(1-n)*.052};
}
