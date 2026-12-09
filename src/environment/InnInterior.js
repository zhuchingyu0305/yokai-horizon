import * as T from 'three';
import {box,shape} from '../shaders/palette.js';
import {inn,localPoint} from '../data/westmere.js';

export class InnDoor {
  constructor(house,collision){
    this.house=house;this.collision=collision;
    const front=inn.d/2+.04;
    this.frame=house.localToWorld(new T.Vector3(0,1.23,front));
    this.hinge=new T.Group();house.add(this.hinge);this.hinge.position.set(-.51,1.23,front);
    const leaf=shape(this.hinge,box,'#996545',.51,0,0,1.02,2.1,.1);
    shape(this.hinge,box,'#c39e67',.88,-.08,.075,.07,.09,.06);
    // Closed pose in world coordinates. Remove the blocker throughout the swing.
    const proxy=new T.Mesh(leaf.geometry);proxy.position.copy(this.frame);
    proxy.scale.copy(leaf.scale);proxy.rotation.y=inn.yaw;
    this.layer=collision.movingBox(proxy);
    this.open=false;this.swing=0;this.sides=new WeakMap();this.closeAt=Infinity;
  }
  requestOpen(){this.open=true;this.layer.enabled=false}
  near(p,distance){
    return Math.abs(p.y-this.frame.y)<1.85&&Math.hypot(p.x-this.frame.x,p.z-this.frame.z)<distance;
  }
  occupied(){
    for(const actor of this.collision.actors.keys())if(actor.visible&&this.near(actor.position,1.18))return true;
    return false;
  }
  toggle(){
    if(!this.open){this.requestOpen();return true}
    if(this.occupied())return false;
    this.open=false;this.closeAt=Infinity;return true;
  }
  update(time){
    const dt=Math.max(0,Math.min(.1,time-(this.time??time)));this.time=time;
    for(const actor of this.collision.actors.keys()){
      if(!actor.visible||!this.near(actor.position,2)){this.sides.delete(actor);continue}
      const p=localPoint(inn,actor.position),side=Math.sign(p.z-inn.d/2-.04);
      if(!side)continue;
      if(this.open&&Math.abs(p.x)<.53&&this.sides.has(actor)&&side!==this.sides.get(actor))this.closeAt=time+3;
      this.sides.set(actor,side);
    }
    if(time>=this.closeAt&&!this.occupied()){this.open=false;this.closeAt=Infinity}
    if(!this.open&&this.swing>.001&&this.occupied())this.requestOpen();
    this.swing=T.MathUtils.damp(this.swing,this.open?1:0,13,dt);
    this.hinge.rotation.y=this.swing*Math.PI*.53;
    this.layer.enabled=!this.open&&this.swing<.01;
  }
}

export function innCamera(house){
  const groups=house.children.filter(g=>['roof','front','left','right','back','loft'].includes(g.name));
  const floor=house.position.y+.18;
  return {
    weight(p,inside){
      if(inside!==house.userData.shell)return 0;
      const q=localPoint(inn,p);
      if(p.y>floor+5.8||p.y<floor-1)return 0;
      const depth=Math.min(6-Math.abs(q.x),7-q.z,7+q.z);
      if(depth<0&&(Math.abs(q.x)>1.3||q.z<7))return 0;
      return T.MathUtils.smoothstep(depth,-1.65,.35);
    },
    update(dt,p,eye,inside){
      const weight=this.weight(p,inside),q=localPoint(inn,eye);
      const fade={roof:weight,loft:weight*(1-T.MathUtils.smoothstep(p.y-floor,.3,2.8))*T.MathUtils.smoothstep(eye.y-floor,2.45,2.9),
        front:weight*T.MathUtils.smoothstep(q.z,6.1,7),back:weight*T.MathUtils.smoothstep(-q.z,6.1,7),
        left:weight*T.MathUtils.smoothstep(-q.x,5.1,6),right:weight*T.MathUtils.smoothstep(q.x,5.1,6)};
      // Only the parts between the camera and the player fade (eye beyond that wall, or above the
      // roof/loft while the player is inside). A change of target must hold for a moment before the
      // fade starts, so a camera grazing a wall plane does not pulse; then it eases over ~0.4 s.
      for(const g of groups){
        const u=g.userData,target=1-fade[g.name]*(g.name==='roof'||g.name==='loft'?1:.87);
        if(u.target===undefined){u.target=target;u.opacity=target}
        if(Math.abs(target-u.target)>.02){u.pending=(u.pending??0)+dt;if(u.pending>(target<u.target?.12:.3)){u.target=target;u.pending=0}}
        else{u.target=target;u.pending=0}
        const opacity=u.opacity=T.MathUtils.damp(u.opacity,u.target,7,dt);
        g.visible=opacity>.02;
        if(!g.visible)continue;
        const shadow=u.shadow=opacity>(u.shadow?.72:.88);// hysteresis: no shadow popping on/off at one value
        for(const mesh of g.children){const f=mesh.material?.userData.fade;if(f)f.value=opacity;mesh.castShadow=shadow}
      }
    }
  };
}
