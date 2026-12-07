import * as T from 'three';
const pivot=new T.Vector3(),from=new T.Vector3(),to=new T.Vector3(),parent=new T.Quaternion(),q=new T.Quaternion();
// CCD on the normalized rig lets different limb lengths share world-space targets.
export function reach(h,side,arm,target,weight=1){
  const end=h.getNormalizedBoneNode(side+(arm?'Hand':'Foot'));if(!end||weight<.01)return;
  const joints=[side+(arm?'LowerArm':'LowerLeg'),side+(arm?'UpperArm':'UpperLeg')].map(n=>h.getNormalizedBoneNode(n));
  for(let pass=0;pass<4;pass++)for(const joint of joints){
    if(!joint)continue;joint.getWorldPosition(pivot);end.getWorldPosition(from).sub(pivot);to.copy(target).sub(pivot);
    if(from.lengthSq()*to.lengthSq()<1e-10)continue;
    q.setFromUnitVectors(from.normalize(),to.normalize());joint.parent.getWorldQuaternion(parent);
    q.premultiply(parent.clone().invert()).multiply(parent).multiply(joint.quaternion);
    joint.quaternion.rotateTowards(q,weight*.38);
  }
}

const upperPos=new T.Vector3(),jointPos=new T.Vector3(),endPos=new T.Vector3();
const axis=new T.Vector3(),bend=new T.Vector3(),jointTarget=new T.Vector3();
function aimJoint(joint,child,target,weight){
  joint.getWorldPosition(pivot);
  child.getWorldPosition(from).sub(pivot).normalize();
  to.copy(target).sub(pivot).normalize();
  q.setFromUnitVectors(from,to);
  joint.parent.getWorldQuaternion(parent);
  q.premultiply(parent.clone().invert()).multiply(parent).multiply(joint.quaternion);
  joint.quaternion.slerp(q,weight);
}

// Preserve the animated bend plane when solving a two-joint limb in world metres.
export function placeFoot(h,side,target,weight,forward){
  solveLimb(h.getNormalizedBoneNode(side+'UpperLeg'),h.getNormalizedBoneNode(side+'LowerLeg'),
    h.getNormalizedBoneNode(side+'Foot'),target,weight,forward);
}
export function plantHand(h,side,target,weight){
  solveLimb(h.getNormalizedBoneNode(side+'UpperArm'),h.getNormalizedBoneNode(side+'LowerArm'),
    h.getNormalizedBoneNode(side+'Hand'),target,weight,elbowDown);
}
const elbowDown=new T.Vector3(0,-1,0);
function solveLimb(upper,lower,end,target,weight,fallback){
  if(!upper||!lower||!end||weight<=0)return;
  upper.getWorldPosition(upperPos);lower.getWorldPosition(jointPos);end.getWorldPosition(endPos);
  const upperLength=upperPos.distanceTo(jointPos),lowerLength=jointPos.distanceTo(endPos);
  axis.copy(target).sub(upperPos);
  const distance=axis.length();
  if(distance<1e-5||Math.min(upperLength,lowerLength)<1e-5)return;
  axis.divideScalar(distance);
  from.copy(endPos).sub(upperPos).normalize();
  bend.copy(jointPos).sub(upperPos);
  bend.addScaledVector(from,-bend.dot(from)).addScaledVector(axis,-bend.dot(axis));
  if(bend.lengthSq()<1e-6)bend.copy(fallback).addScaledVector(axis,-fallback.dot(axis));
  bend.normalize();
  const reach=T.MathUtils.clamp(distance,Math.abs(upperLength-lowerLength)+1e-6,upperLength+lowerLength-1e-6);
  const along=(upperLength*upperLength-lowerLength*lowerLength+reach*reach)/(2*reach);
  jointTarget.copy(upperPos).addScaledVector(axis,along).addScaledVector(bend,Math.sqrt(Math.max(0,upperLength*upperLength-along*along)));
  aimJoint(upper,lower,jointTarget,weight);
  aimJoint(lower,end,target,weight);
}
