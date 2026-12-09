import {OrbitInput} from './OrbitInput.js';
import {cameraConfig} from '../data/cameraConfig.js';
import {FollowCamera} from './FollowCamera.js';
import {animationConfig,liveGait} from '../data/animationConfig.js';
import {fitClimbContacts} from '../characters/climbContacts.js';
import {LedgeTraversal} from './LedgeTraversal.js';
import {SurfaceClimb} from './SurfaceClimb.js';
import {STEP,WALKABLE} from '../physics/CollisionWorld.js';
import {GLIDER_MIN_HEIGHT, GLIDER_CLOSE_HEIGHT,groundMotion} from '../data/traversal.js';
import * as THREE from 'three';

import {Swimming} from './Swimming.js';
import {TraversalSafety} from './TraversalSafety.js';
export class PlayerController {
  constructor(player, camera, canvas, bounds, sampleGround, collision) {
    this.player=player;this.camera=camera;this.canvas=canvas;this.bounds=bounds;this.sampleGround=sampleGround;this.collision=collision;this.followCamera=new FollowCamera(camera,player,collision);
    this.water=new Swimming();this.wall=new SurfaceClimb();this.safety=new TraversalSafety(this);this.ledge=new LedgeTraversal(collision);this.keys=new Set();this.analog={x:0,y:0,active:false};this.velocity=new THREE.Vector3();this.velocityY=0;this.onGround=false;this.yaw=0;this.pitch=cameraConfig.orbit.defaultPitch;
    this.attacking=0;this.heavy=false;this.attackDuration=.4;this.comboStep=0;this.comboWindow=0;this.attackId=0;this.steps=0;this.landings=0;
    const combatKeys={e:'h',r:'k'};
    this.handleDown=e=>{if(this.enabled===false)return;const key=combatKeys[e.key.toLowerCase()]||e.key.toLowerCase();if([' ','arrowup','arrowdown','arrowleft','arrowright'].includes(key))e.preventDefault();if(key==='f10'){e.preventDefault();if(!e.repeat){this.debugView=((this.debugView??-1)+1)%4;this.debugHeading=this.yaw;this.onDebugView?.(['Front','Side','Back','Free'][this.debugView])}return}if(key==='c'&&!e.repeat)this.gripPressed=true;if(!e.repeat&&key==='h')this.tapLight=true;if(!e.repeat&&key==='k')this.tapHeavy=true;this.keys.add(key);};
    this.handleUp=e=>this.keys.delete(combatKeys[e.key.toLowerCase()]||e.key.toLowerCase());window.addEventListener('keydown',this.handleDown);window.addEventListener('keyup',this.handleUp);
    this.zoom=cameraConfig.orbit.defaultDistance;
    this.orbitInput=new OrbitInput(this,canvas);
    this.stamina=1;this.landPose=0;
    window.addEventListener('blur',()=>{this.keys.clear();this.orbitInput.cancel()});
    this.player.position.y=this.sampleGround(this.player.position.x,this.player.position.z);
    this.resetPresentation();
  }

  resetPresentation(){
    this.water.active=false;this.water.transition=0;this.seat=null;this.ledge.reset();
    this.previousPosition=this.player.position.clone();
    this.renderPosition=this.player.position.clone();
    this.visualY=this.player.position.y;
    this.accumulator=0;
    this.coyote=0;
    this.state='idle';
    this.support=null;this.velocityY=0;this.onGround=false;
    if(this.player.userData.visualRoot)this.player.userData.visualRoot.position.set(0,groundMotion.modelFootOffset,0);
  }

  toggleSeat(seat,yaw){
    if(this.seat){this.resetPresentation();return}
    this.seat=seat;this.player.rotation.y=yaw;this.velocity.set(0,0,0);
    this.horizontalSpeed=0;this.velocityY=0;this.attacking=0;this.state='sit';
  }

  update(dt){
    if(this.seat){
      if(['w','a','s','d',' '].some(k=>this.keys.has(k))||this.analog.active)this.resetPresentation();
      else{
        const rig=this.player.userData,seat=this.seat;
        this.renderPosition.set(seat.x,seat.y-.40,seat.z);
        if(rig.visualRoot){rig.visualRoot.position.copy(this.renderPosition);this.player.worldToLocal(rig.visualRoot.position)}
        rig.animate?.('sit',dt,this.camera);return;
      }
    }
    const step=groundMotion.stepTime;
    this.accumulator+=dt;
    while(this.accumulator+1e-10>=step){
      this.previousPosition.copy(this.player.position);
      this.physicsStep(step);
      this.safety.update(this.previousPosition,step);
      this.accumulator=Math.max(0,this.accumulator-step);
    }
    this.renderPosition.lerpVectors(this.previousPosition,this.player.position,this.accumulator/step);
    const y=this.renderPosition.y;
    this.visualY=this.onGround
      ? THREE.MathUtils.clamp(THREE.MathUtils.damp(this.visualY,y,groundMotion.visualSharpness,dt),
                              y-groundMotion.maxVisualLag,y+groundMotion.maxVisualLag)
      : y;
    const rig=this.player.userData;
    if(rig.visualRoot){
      const incline=this.climbing&&this.wall.active?Math.asin(THREE.MathUtils.clamp(this.wall.normal.y,-.8,.5)):0;
      rig.visualRoot.rotation.x=THREE.MathUtils.damp(rig.visualRoot.rotation.x,incline,12,dt);
      rig.visualRoot.position.copy(this.renderPosition);
      rig.visualRoot.position.y=this.visualY+groundMotion.modelFootOffset;
      this.player.worldToLocal(rig.visualRoot.position);
    }
    rig.animate?.(this.state,dt,this.lookTarget||this.camera,this.attacking?this.attackId:undefined);
    if(this.onGround&&this.horizontalSpeed>.24&&rig.gait?.contactCrossed)this.steps++;
    if(this.climbing&&this.wall.active&&rig.vrm){fitClimbContacts(rig.vrm.humanoid,this.collision,this.wall.normal);rig.vrm.humanoid.update()}
    if(this.ledge.phase&&rig.vrm)this.ledge.pose(rig.vrm.humanoid);
    rig.attackTime=rig.blade&&!rig.blade.canHit?0:this.attacking;
  }

  physicsStep(dt) {
    const keys=new Set(this.keys);if(this.queuedSkill)keys.add(this.queuedSkill);this.queuedSkill=null;this.comboWindow=Math.max(0,this.comboWindow-dt);
    const heading=this.debugView<3?this.debugHeading:this.followCamera.initialized?this.followCamera.yaw:this.yaw;
    const forward=new THREE.Vector3(-Math.sin(heading),0,-Math.cos(heading));
    const right=new THREE.Vector3(Math.cos(heading),0,-Math.sin(heading));
    const input=new THREE.Vector3();
    if(keys.has('w')||keys.has('arrowup'))input.add(forward);if(keys.has('s')||keys.has('arrowdown'))input.sub(forward);
    if(keys.has('d')||keys.has('arrowright'))input.add(right);if(keys.has('a')||keys.has('arrowleft'))input.sub(right);
    // Touch joystick (x right, y forward, 0–1): direction from the stick, gait from how far it is
    // pushed. Pushing forward also counts as W for wall climbing and ledge grabs.
    let analogGait=null;
    if(this.analog.active&&!input.lengthSq()){
      const {x,y}=this.analog,amount=Math.min(1,Math.hypot(x,y));
      if(amount>.12){
        input.addScaledVector(forward,y).addScaledVector(right,x);
        if(y>.38*amount)keys.add('w');if(y<-.7*amount)keys.add('s');
        if(x>.7*amount)keys.add('d');if(x<-.7*amount)keys.add('a');
        analogGait=amount<.45?'walk':amount<.8?'jog':null;
      }
    }
    const running=keys.has('shift')&&this.stamina>.025;if(input.lengthSq())input.normalize();
    if(this.ledge.update(this,keys,input,dt)){
      this.jumpHeld=keys.has(' ')||keys.has('space');this.clickAttack=this.gripPressed=this.tapLight=this.tapHeavy=false;
      this.lightHeld=keys.has('h');this.heavyHeld=keys.has('k');this.dashHeld=keys.has('q');
      this.horizontalSpeed=this.sprinting=0;this.wingOpen=0;
      const rig=this.player.userData;rig.wing.visible=false;rig.turnIntent=0;rig.baseState=this.state;
      this.interactTime=Math.max(0,(this.interactTime||0)-dt);
      this.hurtTime=Math.max(0,(this.hurtTime||0)-dt);this.deathTime=Math.max(0,(this.deathTime||0)-dt);
      return;
    }
    if(this.water.update(this,keys,input,dt)){this.tapLight=this.tapHeavy=false;return;}
    if((keys.has('h')||this.clickAttack||this.tapLight)&&!this.lightHeld){this.lightHeld=true;this.faceTarget();this.comboStep=this.comboWindow>0?this.comboStep%3+1:1;this.comboWindow=.9;this.attacking=.4;this.attackDuration=.4;this.heavy=false;this.attackId++;}
    this.clickAttack=this.tapLight=false;
    if(!keys.has('h'))this.lightHeld=false;
    if((keys.has('k')||this.tapHeavy)&&!this.heavyHeld){this.heavyHeld=true;this.faceTarget();this.attacking=.68;this.attackDuration=.68;this.heavy=true;this.comboWindow=0;this.attackId++;}
    this.tapHeavy=false;
    if(!keys.has('k'))this.heavyHeld=false;
    this.attacking=Math.max(0,this.attacking-dt);

    this.dash=Math.max(0,(this.dash||0)-dt);
    if(keys.has('q')&&!this.dashHeld&&this.stamina>.2){this.dash=.22;this.stamina-=.17;}this.dashHeld=keys.has('q');
    const surface=this.onGround?this.support:null;
    const uphill=surface?Math.max(0,-input.dot(surface.face.normal)):0;
    const gait=keys.has('x')?'walk':running?'sprint':keys.has('z')?'jog':analogGait||'run';
    const speed=(this.water.wade>.08?.58:1)*(this.dash>0?18:animationConfig.gaits[gait].speed*liveGait.movement)*(1-.22*uphill),acceleration=10;
    this.player.userData.turnIntent=0;
    this.velocity.x=THREE.MathUtils.damp(this.velocity.x,input.x*speed,acceleration,dt);
    this.velocity.z=THREE.MathUtils.damp(this.velocity.z,input.z*speed,acceleration,dt);
    const oldX=this.player.position.x,oldZ=this.player.position.z;
    const nextX=THREE.MathUtils.clamp(oldX+this.velocity.x*dt,this.bounds.minX,this.bounds.maxX);
    const nextZ=THREE.MathUtils.clamp(oldZ+this.velocity.z*dt,this.bounds.minZ,this.bounds.maxZ);
    this.climbing=this.wall.update(this,keys,input,dt);
    if(this.climbing){this.attacking=0;this.dash=0;this.velocity.set(0,0,0);this.velocityY=0;this.onGround=false}
    else{
      this.collision.move(this.player,nextX-oldX,nextZ-oldZ,dt,{
        grounded:this.onGround,resolveGround:false,slopeSupport:this.support,
      });
      const dx=this.player.position.x-oldX,dz=this.player.position.z-oldZ;
      if(input.lengthSq()&&Math.hypot(dx,dz)>1e-5){
        const angle=Math.atan2(dx,dz)-this.player.rotation.y;
        const delta=Math.atan2(Math.sin(angle),Math.cos(angle));
        this.player.userData.turnIntent=delta;this.player.rotation.y+=delta*(1-Math.exp(-13*dt));
      }
      // Attack assist: snap the swing toward the target picked when it started.
      if(this.attacking>0&&this.attackYaw!=null){
        const turn=this.attackYaw-this.player.rotation.y;
        this.player.rotation.y+=Math.atan2(Math.sin(turn),Math.cos(turn))*(1-Math.exp(-28*dt));
      }else this.attackYaw=null;
      // Camera recentering: drift behind the runner after the mouse has rested, never whipping round when running at the lens.
      if(input.lengthSq()&&!this.attacking&&performance.now()-(this.lastLook||0)>1400){
        const behind=this.player.rotation.y+Math.PI,turn=Math.atan2(Math.sin(behind-this.yaw),Math.cos(behind-this.yaw));
        if(Math.abs(turn)<2.3)this.yaw+=turn*(1-Math.exp(-.55*dt))*Math.min(1,Math.hypot(this.velocity.x,this.velocity.z)/4);
      }
    }

    const support=this.collision.floor(this.player.position,this.onGround?STEP+.015:.025);
    this.support=support;
    const ground=support?.point.y??this.sampleGround(this.player.position.x,this.player.position.z);
    const clearance=this.player.position.y-ground;
    this.canGlide=!!support&&!this.onGround&&!this.climbing&&this.velocityY<0&&clearance>=GLIDER_MIN_HEIGHT&&this.stamina>.01;
    if(clearance<=GLIDER_CLOSE_HEIGHT||this.stamina<=.01)this.gliding=false;
    const wasGrounded=this.onGround;
    const jump=keys.has(' ')||keys.has('space');
    const supported=wasGrounded&&!this.climbing&&clearance<=groundMotion.snapDistance&&
      (clearance>=-.025||!support||support.face.normal.y>=WALKABLE);
    if(supported){this.player.position.y=ground;this.velocityY=0;this.coyote=groundMotion.coyoteTime}
    else{this.onGround=false;this.coyote=this.climbing?0:Math.max(0,this.coyote-dt)}
    if(!this.climbing&&jump&&!this.jumpHeld&&(this.onGround||(this.coyote>0&&!this.canGlide))){this.velocityY=6.3;this.onGround=false;this.coyote=0;}
    else if(!this.climbing&&jump&&!this.jumpHeld){
      if(this.gliding)this.gliding=false;
      else if(this.canGlide){this.gliding=true;this.wingOpen=.03;this.onGlideOpen?.()}
    }
    this.jumpHeld=jump;
    if(!this.onGround&&!this.climbing)this.velocityY-=18*dt;
    if(this.gliding&&this.stamina>.01){
      const lift=Math.hypot(oldX+33,oldZ+48)<10?2.8:-1.1;
      this.velocityY=Math.max(lift,this.velocityY);
    }else this.gliding=false;
    if(this.climbing)this.velocityY=Math.max(0,this.velocityY);
    if(this.velocityY>0){
      const head=this.player.position.clone();head.y+=1.695;
      const ceiling=this.collision.cast(head,new THREE.Vector3(0,1,0),this.velocityY*dt+.01);
      if(ceiling)this.velocityY=0;
    }
    if(!this.onGround)this.player.position.y+=this.velocityY*dt;
    if(!this.climbing&&this.velocityY<=0&&this.player.position.y<=ground){this.player.position.y=ground;if(!wasGrounded&&this.coyote<=0&&this.velocityY< -1){this.landings++;this.landPose=.24;
      if(-this.velocityY>=cameraConfig.shake.minLandingSpeed)this.followCamera.impact(cameraConfig.shake.highLanding);}this.velocityY=0;this.onGround=true;this.coyote=groundMotion.coyoteTime;this.gliding=false;}else this.onGround=false;

    const horizontalSpeed=Math.hypot(this.player.position.x-oldX,this.player.position.z-oldZ)/Math.max(.001,dt);
    const rig=this.player.userData;
    const tiring=this.gliding||this.climbing||(running&&horizontalSpeed>1);
    this.stamina=THREE.MathUtils.clamp(this.stamina+dt*(tiring?-.068:.13*(this.regenMultiplier||1)),0,1);
    if(this.gliding&&this.player.position.y-ground<=GLIDER_CLOSE_HEIGHT)this.gliding=false;
    this.wingOpen=THREE.MathUtils.damp(this.wingOpen||0,this.gliding?1:0,10,dt);rig.wing.scale.x=this.wingOpen;
    rig.wing.visible=!!this.gliding;
    this.landPose=Math.max(0,this.landPose-dt);this.interactTime=Math.max(0,(this.interactTime||0)-dt);
    this.hurtTime=Math.max(0,(this.hurtTime||0)-dt);this.deathTime=Math.max(0,(this.deathTime||0)-dt);
    let state='idle';
    if(horizontalSpeed>.5)state=gait;
    if(this.climbing)state=this.wall.state;
    if(!this.onGround&&!this.climbing&&this.coyote<=0)state=this.gliding?'glide':this.velocityY>0?'jump':'fall';
    if(this.landPose>.02&&!this.climbing)state='land';if(!this.climbing&&this.wall.push>0)state='release';
    if(this.interactTime)state='interact';
    if(this.dash)state='dash';
    rig.baseState=state;
    if(this.attacking)state=this.heavy?'heavy':'combo'+this.comboStep;
    if(this.water.transition&&!this.water.active&&!this.climbing)state='swimExit';
    if(this.hurtTime)state='hurt';if(this.deathTime)state='death';
    rig.blade?.tick(dt,{attack:this.attacking>0,heavy:this.heavy,progress:1-this.attacking/this.attackDuration,near:this.enemyNear,forced:this.climbing||this.gliding||!!this.conversation});
    this.state=state;
    this.horizontalSpeed=horizontalSpeed;
    this.sprinting=running&&horizontalSpeed>1;
    this.player.userData.attackId=this.attackId;this.player.userData.comboStep=this.comboStep;this.player.userData.heavyAttack=this.heavy;

  }

  faceTarget(){
    const p=this.player.position;let best=null,range=3.6;
    for(const enemy of this.targetProvider?.()||[]){
      const d=Math.hypot(enemy.position.x-p.x,enemy.position.z-p.z);
      if(d<range&&Math.abs(enemy.position.y-p.y)<1.8){range=d;best=enemy}
    }
    this.attackYaw=best?Math.atan2(best.position.x-p.x,best.position.z-p.z):null;
  }
  dispose(){window.removeEventListener('keydown',this.handleDown);window.removeEventListener('keyup',this.handleUp);}
}
