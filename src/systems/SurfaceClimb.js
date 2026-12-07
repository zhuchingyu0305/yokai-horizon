import * as T from 'three';
import {ledgeConfig} from '../data/traversal.js';
import {WALKABLE} from '../physics/CollisionWorld.js';
const up=new T.Vector3(0,1,0);
const key=(keys,a,b)=>keys.has(a)||keys.has(b);
export class SurfaceClimb{
  constructor(){this.normal=new T.Vector3();this.forwardTime=0;this.lock=0;this.jumpTime=0;this.pull=0;this.active=false}
  face(c,dir,max=.87){
    for(const h of [.91,.48,1.38]){
      const origin=c.player.position.clone();origin.y+=h;
      const hit=c.collision.cast(origin,dir,max);
      if(hit&&(hit.kind==='climb'||hit.kind==='terrain')&&hit.face.normal.y<WALKABLE&&hit.face.normal.dot(dir)<-.12)return hit;
    }
    return null;
  }
  attach(c,hit){
    this.active=true;c.gliding=false;this.normal.copy(hit.face.normal);this.layer=hit.layer;this.forwardTime=0;
  }
  release(c,jump){
    this.active=false;this.lock=.55;this.normal.y=0;this.normal.normalize();
    this.push=.26;this.pushSpeed=jump?5.4:1.7;c.velocityY=jump?5.8:-1;
    c.onGround=false;this.state='release';this.forwardTime=0;
  }
  update(c,keys,input,dt){
    const p=c.player.position,pressed=c.gripPressed||(keys.has('c')&&!this.heldC);c.gripPressed=false;this.heldC=keys.has('c');
    this.lock=Math.max(0,this.lock-dt);
    if(this.push>0){this.push-=dt;c.collision.move(c.player,this.normal.x*this.pushSpeed*dt,this.normal.z*this.pushSpeed*dt,dt,{grounded:false})}
    if(this.pull>0){
      this.pull=Math.max(0,this.pull-dt);const t=1-this.pull/.34;
      p.y=T.MathUtils.lerp(this.from.y,this.to.y,Math.min(1,t*1.65));const cross=Math.max(0,(t-.35)/.65);
      p.x=T.MathUtils.lerp(this.from.x,this.to.x,cross);p.z=T.MathUtils.lerp(this.from.z,this.to.z,cross);this.state='mantle';return true;
    }
    const forward=key(keys,'w','arrowup'),jump=key(keys,' ','space')&&!c.jumpHeld;
    if(!this.active){
      if((!forward&&!pressed)||(!c.onGround&&!pressed&&c.velocityY!==0)||this.lock||c.stamina<.1){this.forwardTime=0;return false}
      const dir=input.lengthSq()?input.clone():new T.Vector3(Math.sin(c.player.rotation.y),0,Math.cos(c.player.rotation.y));
      const hit=this.face(c,dir);this.forwardTime=hit&&forward?this.forwardTime+dt:0;
      if(!hit||(!pressed&&this.forwardTime<.3))return false;
      this.attach(c,hit);
      if(pressed)c.usedClimbKey=true;
    }else if(pressed||c.stamina<=.002||(jump&&keys.has('shift'))){if(pressed)c.usedClimbKey=true;this.release(c,jump);return false}
    const inward=this.normal.clone().setY(0).normalize().negate(),side=new T.Vector3().crossVectors(up,this.normal).normalize();
    const vertical=Number(forward)-Number(key(keys,'s','arrowdown')),across=Number(key(keys,'d','arrowright'))-Number(key(keys,'a','arrowleft'));
    if(jump&&c.stamina>.09){this.jumpTime=.24;c.stamina-=.085}
    const boost=this.jumpTime>0;this.jumpTime=Math.max(0,this.jumpTime-dt);
    const tangent=up.clone().projectOnPlane(this.normal).normalize().multiplyScalar(boost?4.5:vertical*2.35).addScaledVector(side,across*1.85);
    const old=p.clone();p.y+=tangent.y*dt;
    c.collision.move(c.player,tangent.x*dt,tangent.z*dt,dt,{grounded:false});
    const hit=this.face(c,inward,1.05);
    const ahead=p.clone().addScaledVector(inward,.86);
    const floor=forward||boost?c.collision.floor(ahead,1.12):null;
    if(floor&&floor.layer===this.layer&&floor.face.normal.y>Math.cos(T.MathUtils.degToRad(ledgeConfig.maxSlopeDegrees))&&floor.point.y>=p.y-.18&&floor.point.y<=p.y+1.06&&c.stamina>=ledgeConfig.mantleCost&&c.collision.canStand(c.player,floor.point)){
      c.stamina-=ledgeConfig.mantleCost;this.from=p.clone();this.to=floor.point.clone();this.pull=.34;this.active=false;this.lock=.5;this.state='mantle';return true;
    }
    if(!hit){p.copy(old);this.release(c,false);return false}
    this.normal.copy(hit.face.normal);this.layer=hit.layer;
    c.collision.move(c.player,inward.x*(hit.distance-.36),inward.z*(hit.distance-.36),dt,{grounded:false});
    c.player.rotation.y=Math.atan2(-this.normal.x,-this.normal.z);
    this.state=boost?'climbJump':vertical>0?'climbUp':vertical<0?'climbDown':across>0?'climbRight':across<0?'climbLeft':'climbIdle';
    return true;
  }
}
