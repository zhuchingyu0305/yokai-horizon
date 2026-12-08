// Fit the CMU feminine walk to Ana's bind leg lengths, preserving torso and arm capture.
import fs from 'node:fs';
import * as T from 'three';
const file='src/data/motion/locomotion.json',clips=JSON.parse(fs.readFileSync(file));
const bytes=fs.readFileSync('character/Ana.vrm');
const gltf=JSON.parse(bytes.subarray(20,20+bytes.readUInt32LE(12)));
const bones=gltf.extensions.VRMC_vrm.humanoid.humanBones;
const nodes=gltf.nodes.map(n=>{
  const o=new T.Object3D();o.position.fromArray(n.translation??[0,0,0]);o.quaternion.fromArray(n.rotation??[0,0,0,1]);o.scale.fromArray(n.scale??[1,1,1]);return o;
});
gltf.nodes.forEach((n,i)=>n.children?.forEach(j=>nodes[i].add(nodes[j])));
const pos=n=>nodes[bones[n].node].getWorldPosition(new T.Vector3());
for(const [source,name,stride,stance,lift] of [
  ['walkF','walkRelaxed',1.498,.48,.13],['run','runLow',2.6947*1.17,.27,.25],['sprint','sprintLow',clips.sprint.stride*1.49,.23,.29]
]){
const walk=source==='walkF',clip=structuredClone(clips[source]);
clip.stanceDrop=walk?.008:clips[source].stanceDrop;
if(walk)clip.stride=stride;
for(const [side,shift] of [['left',0],['right',.5]]){
  const upper=side+'UpperLeg',lower=side+'LowerLeg',foot=side+'Foot';
  const hip=pos(upper),ankle=pos(foot),thigh=pos(lower).sub(hip),shin=ankle.clone().sub(pos(lower)),a=thigh.length(),b=shin.length();
  const out=[[],[],[]];
  for(let i=0;i<clip.lift.length;i++){
    const phase=(i/(clip.lift.length-1)+shift)%1,u=T.MathUtils.clamp((phase-stance)/(1-stance),0,1);
    const swing=Math.sin(Math.PI*u),pelvis=new T.Quaternion().fromArray(clip.joints.hips,4*i);
    const pivot=hip.clone().sub(pos('hips')).applyQuaternion(pelvis).add(pos('hips'));
    pivot.y+=T.MathUtils.clamp(clip.lift[i]*pos('hips').y/clip.sourceHipHeight,-.0125,.0125)-clip.stanceDrop;
    const goal=ankle.clone();goal.z+=stride*stance*(phase<stance?.5-phase/stance:T.MathUtils.smoothstep(u,0,1)-.5);
    goal.x*=walk?.76:.90;
    const liftPhase=walk?Math.sin(Math.PI*Math.min(1,u/.48)):swing;
    goal.y+=lift*liftPhase**2;

    const axis=goal.sub(pivot),dist=T.MathUtils.clamp(axis.length(),walk?Math.sqrt(a*a+b*b+2*a*b*Math.cos(34*Math.PI/180)):.001,a+b-.00005);axis.normalize();
    const bend=new T.Vector3(0,0,1).addScaledVector(axis,-axis.z).normalize();
    const along=(a*a-b*b+dist*dist)/(2*dist);
    const knee=axis.clone().multiplyScalar(along).addScaledVector(bend,Math.sqrt(Math.max(0,a*a-along*along)));
    const upperQ=new T.Quaternion().setFromUnitVectors(thigh.clone().normalize(),knee.clone().normalize());
    const lowerQ=new T.Quaternion().setFromUnitVectors(shin.clone().normalize(),axis.multiplyScalar(dist).sub(knee).normalize());
    const roll=.35*Math.sin(Math.PI*T.MathUtils.clamp((phase-.3)/.36,0,1))**2;
    const footQ=new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),roll);
    [pelvis.invert().multiply(upperQ),upperQ.clone().invert().multiply(lowerQ),lowerQ.clone().invert().multiply(footQ)].forEach((q,k)=>out[k].push(...q.toArray().map(v=>+v.toFixed(5))));
  }
  [clip.joints[upper],clip.joints[lower],clip.joints[foot]]=out;
}
clips[name]=clip;
}
fs.writeFileSync(file,JSON.stringify(clips)+'\n');
