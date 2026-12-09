import * as T from 'three';
import {waterSurface} from '../terrain/waterBodies.js';
export function waterWake(scene){
  const g=new T.RingGeometry(.87,1,32);g.rotateX(-Math.PI/2);
  const rings=Array.from({length:10},()=>{
    const mat=new T.MeshBasicMaterial({color:0xd5ffff,transparent:true,depthWrite:false});
    const ring=new T.Mesh(g,mat);ring.visible=false;ring.renderOrder=2;scene.add(ring);return ring;// over the river (renderOrder 1)
  });
  let next=0;
  return {emit(p,splash){const y=waterSurface(p.x,p.z);if(y===null)return;
    const ring=rings[next++%rings.length];ring.position.set(p.x,y+.025,p.z);ring.visible=true;ring.userData.age=0;ring.userData.size=splash?1.5:.8;
  },update(dt){for(const r of rings)if(r.visible){
    const t=r.userData.age+=dt;r.scale.setScalar(.12+t*r.userData.size);r.material.opacity=.54*Math.max(0,1-t);r.visible=t<1;
  }}};
}
