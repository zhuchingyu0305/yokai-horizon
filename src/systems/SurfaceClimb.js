import * as T from 'three';
import {ledgeConfig} from '../data/traversal.js';
import {roofMantle,sampleMantle} from './roofMantle.js';
import {validLanding} from '../physics/BuildingShell.js';
export const climbable=hit=>hit&&hit.kind!=='noClimb'&&hit.kind!=='interior'&&(!hit.layer.building||hit.layer.building.outward(hit))&&hit.face.normal.y<.5;
const up=new T.Vector3(0,1,0);
const key=(keys,a,b)=>keys.has(a)||keys.has(b);
export class SurfaceClimb{
  constructor(){this.normal=new T.Vector3();this.forwardTime=0;this.lock=0;this.jumpTime=0;this.pull=0;this.active=false}
  reset(){this.active=false;this.route=null;this.pull=this.push=this.jumpTime=this.forwardTime=this.missing=0;this.lock=.32}
  face(c,dir,max=.87){
    if(c.safety?.inside)return null;
    for(const h of [.91,.48,1.38]){
      const origin=c.player.position.clone();origin.y+=h;
      const hit=c.collision.climbCast(origin,dir,max);
      if(this.active&&this.layer.building&&hit?.layer.building!==this.layer.building)continue;
      if(climbable(hit)&&Math.max(Math.abs(hit.point.x),Math.abs(hit.point.z))<749&&hit.face.normal.dot(dir)<-.12)return hit;
    }
    return null;
  }
  attach(c,hit){
    this.contact=hit.point.clone();this.missing=0;this.route=null;c.player.userData.blade?.secureOnBack?.();this.catchTime=c.onGround?0:.16;this.active=true;c.gliding=false;this.normal.copy(hit.face.normal);this.layer=hit.layer;this.forwardTime=0;
  }
  release(c,jump){
    this.route=null;this.pull=0;this.active=false;this.lock=.32;this.normal.y=0;this.normal.normalize();
    this.push=.26;this.pushSpeed=jump?5.4:1.7;c.velocityY=jump?5.8:-1;
    c.onGround=false;this.state='release';this.forwardTime=0;
  }
  update(c,keys,input,dt){
    const p=c.player.position,pressed=c.gripPressed||(keys.has('c')&&!this.heldC);c.gripPressed=false;this.heldC=keys.has('c');
    this.lock=Math.max(0,this.lock-dt);
    const jumpOff=keys.has(' ')&&!c.jumpHeld;
    if(this.push>0){this.push-=dt;c.collision.move(c.player,this.normal.x*this.pushSpeed*dt,this.normal.z*this.pushSpeed*dt,dt,{grounded:false})}
    if(keys.has('shift')||keys.has('x')||c.safety?.inside){
      if(this.active||this.pull)this.release(c,jumpOff&&keys.has('shift'));
      return false;
    }

    if(this.route){
      this.pull=Math.max(0,this.pull-dt);
      const next=sampleMantle(this.route,1-this.pull/.68,new T.Vector3());
      if(!c.collision.canStand(c.player,next)||!validLanding(c,this.route.hit)){this.release(c,false);return false}
      p.copy(next);this.state='mantle';
      if(!this.pull){this.route=null;c.onGround=true;this.lock=.32;return false}
      return true;
    }
    if(this.pull>0){
      this.pull=Math.max(0,this.pull-dt);const t=1-this.pull/.34;
      p.y=T.MathUtils.lerp(this.from.y,this.to.y,Math.min(1,t*1.65));const cross=Math.max(0,(t-.35)/.65);
      p.x=T.MathUtils.lerp(this.from.x,this.to.x,cross);p.z=T.MathUtils.lerp(this.from.z,this.to.z,cross);this.state='mantle';return true;
    }
    const forward=key(keys,'w','arrowup'),jump=key(keys,' ','space')&&!c.jumpHeld;
    if(!this.active){
      if((!forward&&!pressed&&(c.onGround||!input.lengthSq()))||this.lock||c.stamina<.1){this.forwardTime=0;return false}
      const dir=input.lengthSq()?input.clone():new T.Vector3(Math.sin(c.player.rotation.y),0,Math.cos(c.player.rotation.y));
      const hit=this.face(c,dir,c.onGround?.87:.52);this.forwardTime=hit&&forward?this.forwardTime+dt:0;
      if(!hit||(c.onGround&&!pressed&&this.forwardTime<.3))return false;
      this.attach(c,hit);
      if(pressed)c.usedClimbKey=true;
    }else if(pressed||c.stamina<=.002){if(pressed)c.usedClimbKey=true;this.release(c,jump);return false}
    const inward=this.normal.clone().setY(0).normalize().negate(),side=new T.Vector3().crossVectors(up,this.normal).normalize();
    const vertical=Number(forward)-Number(key(keys,'s','arrowdown')),across=Number(key(keys,'d','arrowright'))-Number(key(keys,'a','arrowleft'));
    if(vertical<0){
      const support=c.collision.floor(p,.04);
      if(support&&support.face.normal.y>=.707&&p.y-support.point.y<.10){
        this.reset();p.y=support.point.y;c.velocityY=0;c.onGround=true;c.landPose=0;return false;
      }
    }
    if(this.layer.building&&vertical>0&&c.stamina>=ledgeConfig.mantleCost){
      const route=roofMantle(c,this);
      if(route){this.route=route;this.pull=.68;this.active=false;this.state='mantle';c.stamina-=ledgeConfig.mantleCost;return true}
    }
    if(jump&&c.stamina>.09){this.jumpTime=.24;c.stamina-=.085}
    const boost=this.jumpTime>0;this.jumpTime=Math.max(0,this.jumpTime-dt);
    const tangent=up.clone().projectOnPlane(this.normal).normalize().multiplyScalar(boost?4.5:vertical*2.35).addScaledVector(side,across*1.85);
    if(c.stamina<.22)tangent.multiplyScalar(.48);
    if(this.catchTime>0)tangent.multiplyScalar(.1);
    const old=p.clone();p.y+=tangent.y*dt;
    c.collision.move(c.player,tangent.x*dt,tangent.z*dt,dt,{grounded:false});
    const hit=this.face(c,inward,1.05);
    const ahead=p.clone().addScaledVector(inward,.86);
    const floor=!this.layer.building&&(forward||boost)?c.collision.floor(ahead,1.12):null;
    if(floor&&floor.layer===this.layer&&floor.face.normal.y>Math.cos(T.MathUtils.degToRad(ledgeConfig.maxSlopeDegrees))&&floor.point.y>=p.y-.18&&floor.point.y<=p.y+1.06&&c.stamina>=ledgeConfig.mantleCost&&validLanding(c,floor)){
      c.stamina-=ledgeConfig.mantleCost;this.from=p.clone();this.to=floor.point.clone();this.pull=.34;this.active=false;this.lock=.5;this.state='mantle';return true;
    }
    if(!hit||hit.face.normal.dot(this.normal)<.08||hit.face.normal.dot(p.clone().setY(hit.point.y).sub(hit.point))<-.01){
      p.copy(old);this.missing+=dt;
      if(this.missing>=.2){this.release(c,false);return false}
      this.state='climbIdle';return true;
    }
    this.missing=0;
    this.normal.lerp(hit.face.normal,1-Math.exp(-18*dt)).normalize();this.layer=hit.layer;
    c.collision.move(c.player,inward.x*(hit.distance-.36),inward.z*(hit.distance-.36),dt,{grounded:false});
    const signed=p.clone().sub(this.contact).dot(inward.clone().negate());
    if(signed<.17||(this.layer.building&&(signed<.28||this.layer.building.contains(p)||!c.collision.canStand(c.player,p,false)))){
      p.copy(old);
    }else this.contact.copy(hit.point);
    c.player.rotation.y=Math.atan2(-this.normal.x,-this.normal.z);
    this.catchTime=Math.max(0,this.catchTime-dt);
    this.state=this.catchTime?'climbCatch':boost?'climbJump':c.stamina<.22?'climbTired':vertical&&across?'climbDiagonal':vertical>0?'climbUp':vertical<0?'climbDown':across>0?'climbRight':across<0?'climbLeft':'climbIdle';
    return true;
  }
}
