import * as T from 'three';
import {ledgeConfig as cfg} from '../data/traversal.js';
import {plantHand} from '../characters/limbIK.js';

import {validLanding} from '../physics/BuildingShell.js';
const up=new T.Vector3(0,1,0), down=new T.Vector3(0,-1,0);
const walkable=Math.cos(T.MathUtils.degToRad(cfg.maxSlopeDegrees));
const ease=t=>T.MathUtils.smoothstep(t,0,1);
const held=(keys,a,b)=>keys.has(a)||keys.has(b);

export class LedgeTraversal {
  constructor(world){
    this.world=world;
    const geometry=new T.BufferGeometry();
    geometry.setAttribute('position',new T.Float32BufferAttribute(new Float32Array(32*6),3));
    geometry.setAttribute('color',new T.Float32BufferAttribute(new Float32Array(32*6),3));
    geometry.setDrawRange(0,0);
    this.rays=new T.LineSegments(geometry,new T.LineBasicMaterial({vertexColors:true,depthTest:false}));
    this.rays.frustumCulled=false;this.rays.renderOrder=10;world.probes.add(this.rays);
    this.reset();
  }
  reset(){this.phase=null;this.edge=null;this.cooldown=0;this.clearRays()}
  clearRays(){this.vertices=0;this.rays.geometry.setDrawRange(0,0)}
  cast(from,dir,length){
    const hit=this.world.climbCast(from,dir,length);
    if(this.world.probes.visible&&this.vertices+2<=this.rays.geometry.attributes.position.count){
      const end=from.clone().addScaledVector(dir,hit?.distance??length);
      const {position,color}=this.rays.geometry.attributes;
      for(const p of [from,end]){
        position.setXYZ(this.vertices,p.x,p.y,p.z);color.setXYZ(this.vertices++,hit ? .1 : 1,hit?1:.28,.18);
      }
      position.needsUpdate=color.needsUpdate=true;this.rays.geometry.setDrawRange(0,this.vertices);
    }
    return hit;
  }
  probe(c,feet,dir){
    const {h,r}=this.world.actors.get(c.player);
    let face;
    // The ankle-height sweep catches vaults that the chest ray passes over.
    for(const height of [cfg.chestHeight,cfg.lowProbeHeight]){
      const hit=this.cast(feet.clone().addScaledVector(up,height),dir,cfg.REACH_DISTANCE);
      if(hit&&(!hit.layer.building||hit.layer.building.outward(hit))&&hit.kind!=='noClimb'&&Math.abs(hit.face.normal.y)<cfg.wallMaxNormalY&&hit.face.normal.dot(dir)<-cfg.minApproachDot){face=hit;break}
    }
    if(!face)return {};
    if(face.layer.building)return {face,tooTall:true}; // Shell climbs use the clearance-tested roof path.
    const inward=face.face.normal.clone().setY(0).normalize().negate();
    const right=inward.clone().cross(up);
    const sample=(point)=>{
      const origin=point.clone();origin.y=feet.y+h+cfg.headAllowance;
      return this.cast(origin,down,h+cfg.headAllowance);
    };
    let foundTop=false;
    for(const inset of cfg.lipInsets){
      const lip=sample(face.point.clone().addScaledVector(inward,inset));
      if(!lip||lip.face.normal.y<=0||lip.layer!==face.layer||lip.point.y-feet.y>cfg.LEDGE_MAX_HEIGHT)continue;
      foundTop=true;
      if(lip.point.y-feet.y<cfg.LEDGE_MIN_HEIGHT||lip.face.normal.y<=walkable)continue;
      const edge=lip.point;
      const top=sample(edge.clone().addScaledVector(inward,r+cfg.standMargin));
      const continuous=(hit,distance)=>hit&&hit.layer===lip.layer&&hit.face.normal.y>walkable&&
        Math.abs(hit.point.y-edge.y)<=distance*Math.tan(T.MathUtils.degToRad(cfg.maxSlopeDegrees))+.025;
      if(!continuous(top,r+cfg.standMargin)||!validLanding(c,top))continue;
      const hands=[-1,1].map(sign=>sample(edge.clone().addScaledVector(right,sign*cfg.handSpacing/2)));
      if(!hands.every(hit=>continuous(hit,cfg.handSpacing/2)&&Math.abs(hit.point.y-edge.y)<=cfg.handTolerance))continue;
      // Check the far side of the sole as well, to reject narrow rails.
      if(!continuous(sample(top.point.clone().addScaledVector(inward,r*.8)),r*1.8+cfg.standMargin))continue;
      const hang=edge.clone().addScaledVector(inward,-r-cfg.wallGap-cfg.lipInsets[0]);
      hang.y=edge.y-cfg.hangDepth;
      return {edge:{inward,right,hang,top:top.point,hands:hands.map(hit=>hit.point),height:edge.y-feet.y,
        offset:lip.layer.offset,previousOffset:lip.layer.offset.clone()},face};
    }
    return {face,tooTall:!foundTop};
  }
  carryVault(c,edge){
    // Use the approach momentum on deep platforms, stopping short of a far edge.
    const {r}=this.world.actors.get(c.player);
    const speed=Math.max(0,c.velocity.dot(edge.inward));
    const extra=speed*cfg.vaultDuration-edge.top.clone().sub(c.player.position).dot(edge.inward);
    const base=edge.top.clone();
    for(let distance=r/2;distance<=extra;distance+=r/2){
      const foot=base.clone().addScaledVector(edge.inward,distance);
      const support=this.world.floor(foot,cfg.vaultSurfaceTolerance);
      if(!support||support.layer.offset!==edge.offset||support.face.normal.y<=walkable||
         Math.abs(support.point.y-base.y)>cfg.vaultSurfaceTolerance||
         !this.world.canStand(c.player,support.point))break;
      edge.top.copy(support.point);
    }
  }
  start(c,edge,phase){
    this.lossTime=0;this.edge=edge;this.phase=phase;this.time=0;this.from=c.player.position.clone();
    if(phase==='stepUp')this.carryVault(c,edge);
    this.entryVelocity=c.velocity.clone();this.controlledHang=false;
    c.stamina-=this.cost(phase);
    c.player.userData.blade?.secureOnBack();
    c.wall.active=false;c.wall.forwardTime=0;
    c.attacking=c.comboWindow=c.dash=c.landPose=0;c.gliding=c.canGlide=c.climbing=false;
    c.velocity.set(0,0,0);c.velocityY=0;c.coyote=0;c.onGround=false;c.support=null;
    c.player.rotation.y=Math.atan2(edge.inward.x,edge.inward.z);
  }
  cost(phase){return phase==='stepUp'?cfg.vaultCost:phase==='ledgeMantle'?cfg.mantleCost:cfg.pullCost}
  update(c,keys,input,dt){
    this.cooldown=Math.max(0,this.cooldown-dt);
    if(keys.has('shift')||keys.has('x')||c.safety?.inside){
      if(this.phase)this.drop(c);
      return false;
    }
    if(!this.phase){
      this.clearRays();
      if(c.onGround||c.wall.active||c.wall.pull||c.wall.lock>0||this.cooldown||c.stamina<=0||
         (!c.gliding&&c.velocityY===0&&c.state==='idle'))return false;
      const dir=new T.Vector3(Math.sin(c.player.rotation.y),0,Math.cos(c.player.rotation.y));
      const result=this.probe(c,c.player.position,dir);
      if(!result.face)return false;
      const into=result.face.face.normal.clone().setY(0).normalize().negate();
      const approach=c.velocity.dot(into);
      if(approach<-.05||input.dot(into)<-.05||
         (approach<.05&&!(held(keys,'w','arrowup')&&input.dot(into)>.05)))return false;
      if(!result.edge){
        if(result.tooTall&&result.face.face.normal.y<.5&&result.face.distance<=.53&&c.stamina>=.1)
          c.wall.attach(c,result.face);
        return false;
      }
      const height=result.edge.height;
      const phase=height<=cfg.VAULT_MAX_HEIGHT?'stepUp':height<=cfg.MANTLE_MAX_HEIGHT?'ledgeMantle':'ledgeCatch';
      if(c.stamina<this.cost(phase)||(phase==='ledgeCatch'&&c.velocityY>cfg.peakSpeed&&!c.gliding))return false;
      this.start(c,result.edge,phase);
    }
    if(this.phase==='ledgeHang'||this.phase==='ledgeCatch'){
      const e=this.edge,origin=e.hang.clone();origin.y=e.hands[0].y-.18;
      const contact=this.world.climbCast(origin,e.inward,1.05);
      this.lossTime=contact&&contact.layer.offset===e.offset&&contact.face.normal.dot(e.inward)<-.1?0:this.lossTime+dt;
      if(this.lossTime>=.2){this.drop(c);return false}
    }
    this.advance(c,keys,dt);
    return true;
  }
  drop(c){
    this.phase=null;this.edge=null;this.cooldown=c.wall.lock=cfg.releaseCooldown;
    c.velocityY=-1;c.state='fall';c.onGround=false;
  }
  advance(c,keys,dt){
    const e=this.edge,p=c.player.position;
    const shift=e.offset.clone().sub(e.previousOffset);
    if(shift.lengthSq()){
      for(const v of [p,this.from,e.top,e.hang,...e.hands])v.add(shift);
      e.previousOffset.copy(e.offset);
    }
    this.time+=dt;
    if(held(keys,'s','arrowdown')&&['ledgeCatch','ledgeHang'].includes(this.phase)){this.drop(c);return}
    if(this.phase==='ledgeCatch'){
      p.lerpVectors(this.from,e.hang,ease(this.time/cfg.catchDuration));
      if(this.time>=cfg.catchDuration){this.phase='ledgeHang';this.time=0}
    }else if(this.phase==='ledgeHang'){
      const side=Number(held(keys,'d','arrowright'))-Number(held(keys,'a','arrowleft'));
      if(side){
        this.controlledHang=true;this.clearRays();
        const feet=p.clone().addScaledVector(e.right,side*cfg.shimmySpeed*dt);
        const next=this.probe(c,feet,e.inward).edge;
        if(next&&next.inward.dot(e.inward)>.9&&Math.abs(next.hang.y-p.y)<cfg.shimmyHeightTolerance){
          this.edge=next;p.copy(next.hang);
        }
      }
      const pull=held(keys,'w','arrowup')||held(keys,' ','space');
      if(!side&&this.time>=cfg.hangDelay&&(pull||(!this.controlledHang&&this.time>=cfg.autoPullDelay))){
        if(!this.world.canStand(c.player,e.top)){this.controlledHang=true;return}
        this.phase='ledgePull';this.time=0;this.from=p.clone();
      }
    }else{
      const vault=this.phase==='stepUp';
      const duration=vault?cfg.vaultDuration:this.phase==='ledgePull'?cfg.pullDuration:cfg.mantleDuration;
      const t=Math.min(1,this.time/duration);
      if(!this.world.canStand(c.player,e.top)){this.drop(c);return}
      // Lift outside the face, then carry the planted knee and hips over the lip.
      const cross=vault ? t : ease((t-.46)/.54);
      p.lerpVectors(this.from,e.top,cross);
      p.y=T.MathUtils.lerp(this.from.y,e.top.y,ease(t/(vault ? .48 : .76)))+cfg.toeClearance*Math.sin(Math.PI*t);
      if(t>=1){
        p.copy(e.top);c.onGround=true;c.velocityY=0;c.support=this.world.floor(p);
        if(vault)c.velocity.copy(this.entryVelocity).multiplyScalar(.95);
        this.phase=null;this.edge=null;c.state='idle';this.cooldown=cfg.releaseCooldown;
      }
    }
    if(this.phase)c.state=this.phase;
  }
  pose(humanoid){
    if(!this.phase||this.phase==='stepUp')return;
    let weight=1;
    if(this.phase==='ledgeCatch')weight=ease(this.time/cfg.catchDuration);
    if(this.phase==='ledgePull'||this.phase==='ledgeMantle'){
      const t=this.time/(this.phase==='ledgePull'?cfg.pullDuration:cfg.mantleDuration);
      weight=(1-ease((t-.48)/.34))*(this.phase==='ledgeMantle'?ease(t/.15):1);
    }
    plantHand(humanoid,'left',this.edge.hands[0],weight);
    plantHand(humanoid,'right',this.edge.hands[1],weight);
    humanoid.update();
  }
}
