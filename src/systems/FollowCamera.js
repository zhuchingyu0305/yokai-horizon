import {Object3D, Vector3, MathUtils} from 'three';
import {cameraConfig as config} from '../data/cameraConfig.js';

const {damp, clamp} = MathUtils;
const up = new Vector3(0,1,0);

import {waterSurface} from '../terrain/waterBodies.js';
export class FollowCamera {
  constructor(camera, root, collision) {
    this.camera=camera;
    this.collision=collision;
    this.anchor=new Object3D();
    this.anchor.name='Camera target';
    this.anchor.position.y=config.followHeight;
    root.add(this.anchor);
    this.focus=new Vector3();
    this.target=new Vector3();
    this.direction=new Vector3();
    this.right=new Vector3();
    this.probe=new Vector3();
    this.releaseTimer=0;
    this.shakeLevel=config.shake.defaultLevel;
    this.shakeTime=0;
  }

  reset() {
    this.initialized=false;
    this.distance=undefined;
    this.restriction=undefined;this.obstructed=false;
    this.shakeTime=0;
  }

  impact(strength) {
    if(config.shake.levels[this.shakeLevel]===0)return;
    this.shakeAmplitude=strength;
    this.shakeTime=config.shake.duration;
  }

  update(dt, player) {
    const {camera,focus,target,direction}=this;
    this.anchor.getWorldPosition(target);
    if(player.renderPosition)target.sub(player.player.position).add(player.renderPosition);
    if(player.conversation)target.lerp(player.conversation,.66);

    if(!this.initialized){
      focus.copy(target);
      this.height=target.y;
      this.yaw=player.yaw;
      this.pitch=player.pitch;
      this.zoom=player.zoom;
      this.initialized=true;
    }
    const tolerance=player.onGround ? config.groundHeightTolerance : 0;
    this.height=clamp(this.height,target.y-tolerance,target.y+tolerance);
    focus.x=damp(focus.x,target.x,config.horizontalSharpness,dt);
    focus.z=damp(focus.z,target.z,config.horizontalSharpness,dt);
    focus.y=damp(focus.y,this.height,config.verticalSharpness,dt);

    const orbitYaw=player.debugView<3?player.player.rotation.y+[0,Math.PI/2,Math.PI][player.debugView]:player.yaw;
    const angle=orbitYaw-this.yaw;
    this.yaw+=Math.atan2(Math.sin(angle),Math.cos(angle))*(-Math.expm1(-config.orbitSharpness*dt));
    this.pitch=damp(this.pitch,player.pitch,config.orbitSharpness,dt);
    const horizontal=Math.cos(this.pitch);
    direction.set(Math.sin(this.yaw)*horizontal,Math.sin(this.pitch),Math.cos(this.yaw)*horizontal);
    const scale=(1+.2*(player.wingOpen||0)+(player.climbing ? .22 : 0))*(player.conversation ? .56 : 1);
    const orbit=config.orbit;
    const targetZoom=clamp(player.zoom*scale,orbit.minDistance,orbit.maxDistance);
    this.zoom=damp(this.zoom,targetZoom,orbit.zoomSharpness,dt);
    const indoor=this.interior?.weight(player.player.position,player.safety?.inside)??0;
    this.indoorBlend=damp(this.indoorBlend??indoor,indoor,12,dt);
    const requested=MathUtils.lerp(this.zoom,Math.min(2.2,this.zoom),this.indoorBlend);
    const distance=this.boomDistance(requested,dt);
    camera.position.copy(focus).addScaledVector(direction,distance);
    this.probe.copy(focus).addScaledVector(direction,requested);
    this.interior?.update(dt,player.player.position,this.probe,player.safety?.inside);
    if(player.water?.active)camera.position.y=Math.max(camera.position.y,(waterSurface(player.player.position.x,player.player.position.z)??0)+.16);
    camera.lookAt(focus);
    if(this.shakeTime>0){
      const progress=1-this.shakeTime/config.shake.duration;
      const amplitude=this.shakeAmplitude*config.shake.levels[this.shakeLevel];
      camera.rotateX(Math.sin(progress*Math.PI*4)*(1-progress)**2*amplitude);
      this.shakeTime=Math.max(0,this.shakeTime-dt);
    }
    camera.fov=damp(camera.fov,player.sprinting?62:55,5,dt);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
  }

  boomDistance(requested,dt) {
    const cfg=config.collision;
    const probeLength=Math.max(this.distance??requested,requested)+cfg.clearance;
    const hit=this.collision.cast(this.focus,this.direction,probeLength);
    const limit=hit ? Math.max(.01,hit.distance-cfg.nearClearance) : requested;
    let desired=hit ? Math.min(requested,Math.max(.01,hit.distance-cfg.clearance)) : requested;
    // The wider probes start retracting as the camera approaches a corner.
    this.right.crossVectors(this.direction,up).normalize().multiplyScalar(cfg.probeWidth);
    for(const side of [-1,1]){
      this.probe.copy(this.focus).addScaledVector(this.right,side);
      const edge=this.collision.cast(this.probe,this.direction,requested+cfg.clearance);
      if(edge)desired=Math.min(desired,Math.max(.01,edge.distance-cfg.clearance));
    }
    if(desired===requested&&!this.obstructed){
      this.distance=requested;this.restriction=requested;
      return hit?Math.min(requested,limit):requested;
    }
    this.obstructed=true;
    if(this.distance===undefined)this.distance=desired;
    if(this.restriction===undefined||desired<=this.restriction){
      this.restriction=desired;
      this.releaseTimer=cfg.releaseDelay;
    }else{
      this.releaseTimer=Math.max(0,this.releaseTimer-dt);
      if(this.releaseTimer===0)this.restriction=desired;
    }
    const sharpness=this.distance>this.restriction ? cfg.approachSharpness : cfg.releaseSharpness;
    // Only an actual obstruction may override damping to keep the lens on the player side.
    this.distance=damp(this.distance,this.restriction,sharpness,dt);
    if(hit)this.distance=Math.min(this.distance,limit);
    if(desired===requested&&Math.abs(this.distance-requested)<.005)this.obstructed=false;
    return this.distance;
  }
}
