import * as T from 'three';

// Keep the authored gait, then bend its two nearest joints toward a contact on
// the actual wall. Cap each correction so an unreachable hold cannot flip a limb.
export function fitClimbContacts(humanoid,collision,normal){
  const world=new T.Vector3(),origin=new T.Vector3(),target=new T.Vector3(),pivot=new T.Vector3();
  const current=new T.Vector3(),desired=new T.Vector3(),inward=normal.clone().negate();
  const delta=new T.Quaternion(),parent=new T.Quaternion(),rotation=new T.Quaternion();
  for(const side of ['left','right'])for(const [endName,lower,upper] of [['Hand','LowerArm','UpperArm'],['Foot','LowerLeg','UpperLeg']]){
    const end=humanoid.getNormalizedBoneNode(side+endName);
    if(!end)continue;
    end.getWorldPosition(world);origin.copy(world).addScaledVector(normal,.48);
    const hit=collision.cast(origin,inward,1.2);
    if(!hit||!['climb','terrain'].includes(hit.kind))continue;
    target.copy(hit.point).addScaledVector(hit.face.normal,.045);
    for(let pass=0;pass<2;pass++)for(const name of [lower,upper]){
      const joint=humanoid.getNormalizedBoneNode(side+name);if(!joint)continue;
      joint.getWorldPosition(pivot);current.copy(end.getWorldPosition(world)).sub(pivot);desired.copy(target).sub(pivot);
      if(current.lengthSq()<.0001||desired.lengthSq()<.0001)continue;
      delta.setFromUnitVectors(current.normalize(),desired.normalize());
      joint.parent.getWorldQuaternion(parent);rotation.copy(parent).invert().multiply(delta).multiply(parent).multiply(joint.quaternion);
      joint.quaternion.rotateTowards(rotation,.32);
    }
  }
}
