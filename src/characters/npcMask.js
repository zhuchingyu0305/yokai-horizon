import * as T from 'three';
import {npcDesign} from './masks/design.js';
import {makeMask} from './masks/model.js';

function concealFace(root,hood){
  root.traverse(mesh=>{
    if(!mesh.isSkinnedMesh)return;
    for(const material of [].concat(mesh.material)){
      if(material.isMToonMaterial&&material.map&&!material.shadeMultiplyTexture){
        material.shadeMultiplyTexture=material.map;material.needsUpdate=true;
      }
    }
    const ranges=mesh.userData.maskFaceRanges??mesh.parent?.userData.maskFaceRanges;
    if(!ranges)return;
    const g=mesh.geometry.clone(),old=g.index.array,keep=[];
    for(let i=0;i<old.length;i+=3)if(!ranges.some(([start,end])=>i>=3*start&&i<3*end)&&
      !(hood&&mesh.userData.hatRange&&i>=3*mesh.userData.hatRange[0]&&i<3*mesh.userData.hatRange[1]))keep.push(old[i],old[i+1],old[i+2]);
    g.setIndex(keep);for(const group of g.groups){group.start=0;group.count=keep.length}mesh.geometry=g;
  });
}
export function fitMask(root){
  const {vrm,def}=root.userData,head=vrm?.humanoid.getRawBoneNode('head');if(!head||!def)return;
  const spec=npcDesign(def),model=makeMask(spec),mount=model.root;
  concealFace(root,true);
  head.add(mount);mount.position.fromArray(spec.offset);mount.rotation.set(...spec.rotation);
  const joints=['head','chest','leftShoulder','rightShoulder','rightUpperArm'].map(n=>vrm.humanoid.getNormalizedBoneNode(n));
  const corrections=joints.map(()=>new T.Quaternion()),offset=new T.Euler();
  let t=0,lastYaw=root.rotation.y;const lastPosition=root.position.clone();
  root.userData.maskRig={mount,spec,expression:model.expression,restore(){joints.forEach((bone,i)=>{if(bone)bone.quaternion.multiply(corrections[i].invert());corrections[i].identity()})},
    update(dt){
      t+=dt;const gesture=root.userData.dialogueGesture,beat=Math.sin(t*3.5),tilt=spec.category==='cute'?Math.max(0,Math.sin(t*1.3))**5*.14:0;
      const rotations=[[gesture==='nod'?.085*beat:0,0,tilt],[gesture==='bow'?.15*(.5+.5*beat):0,0,0],[0,0,gesture==='shrug'?.14*beat:0],[0,0,gesture==='shrug'?-.14*beat:0],[gesture==='wave'?.2*beat:0,0,gesture==='wave'?-.20:0]];
      joints.forEach((bone,i)=>{if(bone){corrections[i].setFromEuler(offset.set(...rotations[i]));bone.quaternion.multiply(corrections[i])}});
      const delta=root.rotation.y-lastYaw;lastYaw=root.rotation.y;
      const speed=Math.hypot(root.position.x-lastPosition.x,root.position.z-lastPosition.z)/Math.max(dt,.001);
      lastPosition.copy(root.position);
      if(model.tick(dt,Math.atan2(Math.sin(delta),Math.cos(delta))/Math.max(dt,.001),speed,root.userData.speaking))root.userData.maskChimed=true;
    }};
}
