import {Vector3} from 'three';
import {WALKABLE} from '../physics/CollisionWorld.js';
import {lotPoint} from '../data/westmere.js';

export class TraversalSafety{
  constructor(controller){
    this.c=controller;this.inside=null;this.lastSafe=null;
    this.checkTime=0;this.saveTime=0;this.blockedTime=0;this.anchor=new Vector3();this.still=0;
  }
  occupied(p){return this.c.collision.buildings.find(b=>b.contains(p))}
  safeGround(point){
    const c=this.c,hit=c.collision.floor(point,.35);
    if(!hit||hit.face.normal.y<WALKABLE||this.occupied(hit.point)||!c.collision.canStand(c.player,hit.point)||c.collision.embedded(c.player,hit.point))return null;
    return hit.point;
  }
  restore(id,last){
    const b=this.occupied(this.c.player.position);
    this.inside=b?.plan.enterable&&b.plan.id===id?b:null;
    if(last&&[last.x,last.y,last.z].every(Number.isFinite))this.lastSafe=new Vector3().copy(last);
  }
  recover(){
    const c=this.c,p=c.player.position,world=c.collision;
    const distance=this.lastSafe?p.distanceToSquared(this.lastSafe):Infinity;
    let spot=distance>.36&&distance<144?this.safeGround(this.lastSafe):null;
    const b=this.occupied(p);
    if(!spot&&b){
      const q=lotPoint(b.plan,0,b.plan.d/2+1.65);
      spot=this.safeGround(new Vector3(q.x,b.base,q.z));
    }
    for(let r=.75;!spot&&r<=16;r+=.75)for(let i=0;i<16&&!spot;i++){
      const x=p.x+r*Math.cos(i*Math.PI/8),z=p.z+r*Math.sin(i*Math.PI/8);
      spot=this.safeGround(new Vector3(x,c.sampleGround(x,z),z));
    }
    if(!spot&&this.lastSafe&&distance>.36)spot=this.safeGround(this.lastSafe);
    if(!spot)spot=this.safeGround(new Vector3(8,c.sampleGround(8,26),26));
    if(!spot)return false;
    p.copy(spot);this.inside=null;c.velocity.set(0,0,0);c.keys.clear();c.gliding=c.climbing=false;
    c.wall.reset();c.resetPresentation();c.followCamera.reset();this.lastSafe=spot.clone();
    this.blockedTime=this.still=0;this.anchor.copy(p);this.checkTime=0;return true;
  }
  update(previous,dt){
    const c=this.c,p=c.player.position,world=c.collision;
    if(!c.climbing&&!c.ledge.phase&&!c.wall.pull){
      for(const b of world.buildings)if(b.door){
        const cross=b.crossing(previous,p);
        if(cross===1)this.inside=b;
        if(cross===-1)this.inside=null;
      }
    }
    const volume=this.occupied(p);
    if(this.inside&&this.inside!==volume)this.inside=null;
    if(volume&&volume!==this.inside){this.recover();return}
    const moving=['w','a','s','d','arrowup','arrowleft','arrowdown','arrowright'].some(k=>c.keys.has(k));
    if(!moving||p.distanceToSquared(this.anchor)>.12**2){this.anchor.copy(p);this.still=0}
    else this.still+=dt;
    if(this.still>=3){this.recover();return}
    this.checkTime+=dt;this.saveTime+=dt;
    if(this.checkTime<.20)return;
    const clear=world.canStand(c.player,p,false,c.onGround?.30:0)&&!world.embedded(c.player,p);
    this.blockedTime=clear?0:this.blockedTime+this.checkTime;this.checkTime=0;
    if(this.blockedTime>.4){this.recover();return}
    if(this.saveTime>=1&&clear&&c.onGround&&!this.inside&&!c.climbing&&!c.water.wade){
      const safe=this.safeGround(p);if(safe){this.lastSafe=safe.clone();this.saveTime=0}
    }
  }
}
