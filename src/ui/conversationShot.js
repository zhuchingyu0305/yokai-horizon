import * as T from 'three';

export class ConversationShot{
  constructor(game,npc){
    this.g=game;this.npc=npc;const {camera,player,world}=game;
    this.start=camera.position.clone();this.startRotation=camera.quaternion.clone();
    const facing=player.root.position.clone().sub(npc.position);facing.y=0;
    if(facing.lengthSq()<.001)facing.set(Math.sin(npc.rotation.y),0,Math.cos(npc.rotation.y));facing.normalize();
    this.yaw=Math.atan2(facing.x,facing.z);
    const right=new T.Vector3(facing.z,0,-facing.x),center=npc.position.clone();
    center.y+=1.5*npc.scale.y;
    const distance=T.MathUtils.clamp(player.root.position.distanceTo(npc.position)+1.05,2.3,3.8);
    this.end=center.clone().addScaledVector(facing,distance).addScaledVector(right,-1.35);this.end.y+=.05;
    const ray=this.end.clone().sub(center),length=ray.length(),hit=world.collision.cast(center,ray.normalize(),length);
    if(hit)this.end.copy(center).addScaledVector(ray,Math.max(.18,hit.distance-.13));
    const cameraPose=camera.clone();cameraPose.position.copy(this.end);
    center.addScaledVector(right,-.38);center.y-=.12;cameraPose.lookAt(center);this.endRotation=cameraPose.quaternion;
    this.from=performance.now();
  }
  leave(){this.exiting=true;this.end.copy(this.g.camera.position);this.endRotation.copy(this.g.camera.quaternion);this.from=performance.now()}
  tick(dt){
    const {camera}=this.g;
    const u=T.MathUtils.smoothstep(performance.now()-this.from,0,this.exiting?250:500),a=this.exiting?1-u:u;
    camera.position.lerpVectors(this.start,this.end,a);camera.quaternion.slerpQuaternions(this.startRotation,this.endRotation,a);
    if(!this.exiting){
      const hero=this.g.player.root,angle=this.yaw+Math.PI-hero.rotation.y;
      hero.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(1-Math.exp(-9*dt));
    }
    const turn=this.yaw-this.npc.rotation.y;this.npc.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-9*dt));
    return this.exiting&&u===1;
  }
}
