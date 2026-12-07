// Keyed in normalized VRM space. The clip mask starts at the spine.
import {Euler,Quaternion,MathUtils} from 'three';
const radians=MathUtils.degToRad;
const mask=['spine','chest','rightUpperArm','rightLowerArm','leftUpperArm','leftLowerArm'];
// Spine and chest use pitch/yaw. Arms use XYZ rotation angles in degrees.
const guard=[[2,0],[1,0],[-21,15,64],[0,54,0],[-8,-9,-70],[0,-26,0]];
const wind=[[2,-7],[2,-11],[-34,-21,29],[0,76,0],[-10,-12,-61],[0,-32,0]];
const cut=[[4,9],[1,13],[-48,55,72],[0,27,0],[-12,-14,-62],[0,-35,0]];
const back=[[2,7],[2,11],[-24,49,50],[0,65,0],[-10,-12,-61],[0,-32,0]];
const overhead=[[2,-4],[-2,-6],[-90,-24,12],[0,72,0],[-56,-23,-39],[0,-67,0]];
const low=[[5,6],[2,7],[-20,32,72],[0,25,0],[-25,-12,-66],[0,-42,0]];
const toPose=pose=>pose.map(([x,y,z=0])=>new Quaternion().setFromEuler(new Euler(radians(x),radians(y),radians(z))));
const sequences=Object.fromEntries(Object.entries({
  combo1:[guard,wind,cut,guard],combo2:[guard,back,wind,guard],
  combo3:[guard,overhead,cut,guard],heavy:[guard,overhead,low,guard],
}).map(([name,poses])=>[name,poses.map(toPose)]));
export const isSwordAttack=state=>Object.hasOwn(sequences,state);
export class SwordLayer{
  constructor(humanoid){
    this.nodes=mask.map(name=>humanoid.getNormalizedBoneNode(name));
    this.base=this.nodes.map(()=>new Quaternion());
    this.weight=0;this.age=0;this.pose=new Quaternion();this.delta=new Quaternion();
  }
  restore(){
    if(!this.applied)return;
    this.nodes.forEach((node,i)=>node?.quaternion.copy(this.base[i]));
    this.applied=false;
  }
  update(state,dt,serial){
    const attacking=isSwordAttack(state);
    if(attacking&&(state!==this.last||serial!==this.serial)){this.clip=state;this.age=0}
    this.last=state;this.serial=serial;
    this.weight=MathUtils.damp(this.weight,attacking?1:0,attacking?28:18,dt);
    if(!this.clip||this.weight<.001)return;
    this.applied=true;
    this.age+=dt;
    const t=Math.min(1,this.age/(this.clip==='heavy'?.68:.4));
    const times=[0,.31,.66,1],i=t<times[1]?0:t<times[2]?1:2;
    const mix=MathUtils.smoothstep(t,times[i],times[i+1]);
    const frames=sequences[this.clip];
    this.nodes.forEach((node,j)=>{
      if(!node)return;
      this.base[j].copy(node.quaternion);
      this.pose.slerpQuaternions(frames[i][j],frames[i+1][j],mix);
      if(j<2)node.quaternion.multiply(this.delta.identity().slerp(this.pose,this.weight));
      else node.quaternion.slerp(this.pose,this.weight);
    });
  }
}
