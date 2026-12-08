import {MathUtils,Vector3} from 'three';
import {waterSurface,depthAt} from '../terrain/waterBodies.js';
const down=new Vector3(0,-1,0);
export class Swimming{
  constructor(){this.time=0;this.pulse=0;this.active=false;this.wade=0;this.transition=0}
  shore(c){
    const p=c.player.position;
    for(let radius=.75;radius<=250;radius+=1.25){
      for(let i=0;i<48;i++){
        const a=i*Math.PI/24,x=p.x+radius*Math.cos(a),z=p.z+radius*Math.sin(a);
        if(Math.abs(x)>750||Math.abs(z)>750||depthAt(x,z)>.06)continue;
        const foot=new Vector3(x,c.sampleGround(x,z),z);
        const ground=c.collision.floor(foot,.4);if(ground)foot.copy(ground.point);
        if((!ground||ground.face.normal.y>.72)&&c.collision.canStand(c.player,foot))return foot;
      }
    }
    return new Vector3(8,c.sampleGround(8,26),26);
  }
  update(c,keys,input,dt){
    const p=c.player.position,rig=c.player.userData,level=waterSurface(p.x,p.z);
    const bed=level===null?null:c.collision.cast(new Vector3(p.x,level+.04,p.z),down,5,true);
    const depth=level===null?0:bed?level-bed.point.y:depthAt(p.x,p.z);
    this.time+=dt;this.transition=Math.max(0,this.transition-dt);
    this.wade=level!==null&&p.y<level+.025?Math.max(0,depth):0;
    if(c.wall.active||c.wall.pull||c.ledge.phase){this.active=false;this.wade=0;return false}
    if(level===null||p.y>level+.02||depth<(this.active?.95:1.1)){
      if(this.active){this.active=false;this.transition=.28;c.velocityY=0;c.onGround=true;c.state='swimExit'}
      return false;
    }
    if(!this.active){this.active=true;this.transition=.4;this.pulse=.6;rig.blade?.secureOnBack?.();c.onWaterPulse?.(true)}
    const fast=keys.has('shift')&&input.lengthSq()>0,speed=fast?2.7:1.55;
    c.velocity.x=MathUtils.damp(c.velocity.x,input.x*speed,8,dt);
    c.velocity.z=MathUtils.damp(c.velocity.z,input.z*speed,8,dt);
    c.collision.move(c.player,c.velocity.x*dt,c.velocity.z*dt,dt,{grounded:false});
    p.x=MathUtils.clamp(p.x,c.bounds.minX,c.bounds.maxX);p.z=MathUtils.clamp(p.z,c.bounds.minZ,c.bounds.maxZ);
    const floor=c.collision.floor(p,.31);
    p.y=MathUtils.damp(p.y,Math.max(floor?.point.y??-Infinity,level-.98+.025*Math.sin(this.time*3)),9,dt);
    if(input.lengthSq()){
      const angle=Math.atan2(input.x,input.z)-c.player.rotation.y;
      c.player.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*(-Math.expm1(-10*dt));
      const wall=c.wall.face(c,input,.52);
      if(wall&&!keys.has('shift')&&!keys.has('x')&&!c.wall.lock&&c.stamina>.06){c.wall.attach(c,wall);this.active=false;return false}
    }
    c.attacking=c.dash=c.wingOpen=c.velocityY=0;c.onGround=c.canGlide=c.gliding=c.sprinting=c.clickAttack=false;
    c.jumpHeld=keys.has(' ');c.lightHeld=keys.has('h');c.heavyHeld=keys.has('k');c.coyote=0;
    rig.wing.visible=false;rig.blade?.tick(dt,{forced:true});c.horizontalSpeed=Math.hypot(c.velocity.x,c.velocity.z);
    c.state=this.transition?'swimEnter':input.lengthSq()?(fast?'swimFast':'swimForward'):'swimIdle';rig.baseState=c.state;
    this.pulse-=dt;if(this.pulse<=0){this.pulse=fast?.38:input.lengthSq()?.8:1.8;c.onWaterPulse?.(false)}
    c.stamina=Math.max(0,c.stamina-dt*(fast?.055:.012));
    if(c.stamina===0){
      const safe=this.shore(c);p.copy(safe);c.velocity.set(0,0,0);c.stamina=.45;c.resetPresentation();c.followCamera.reset();c.onWaterRescue?.();
    }
    return true;
  }
}
