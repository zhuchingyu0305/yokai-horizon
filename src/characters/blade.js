import * as T from 'three';
import {shape,box,pole,spike} from '../shaders/palette.js';
import {weaponPose as cfg} from '../data/weaponPose.js';
import {reach} from './limbIK.js';
const v=new T.Vector3(),q=new T.Quaternion(),grip=new T.Vector3(...cfg.grip.position);
const gripQ=new T.Quaternion().setFromEuler(new T.Euler(...cfg.grip.rotation));
function at(node,pos){return node.localToWorld(new T.Vector3(...pos))}
function wristRotation(hand,world,weight){
  hand.parent.getWorldQuaternion(q).invert().multiply(world);hand.quaternion.slerp(q,weight);
}
export class Blade{
  constructor(root){
    this.root=root;this.sword=new T.Group();this.socket=new T.Group();this.socket.position.fromArray(cfg.back.position);this.socket.rotation.set(...cfg.back.rotation);
    const s=this.sword;this.socket.add(s);s.name='Roadside blade';
    shape(s,pole,'#805338',0,-.015,0,.057,.265,.057);
    shape(s,box,'#d7ad6c',0,.13,0,.23,.052,.066);
    shape(s,new T.CylinderGeometry(.019,.054,.65,4),'#d8e7eb',0,.48,0);
    shape(s,spike,'#f6fcff',0,.85,0,.026,.105,.028);
    shape(this.socket,box,'#51433e',0,.54,0,.116,.76,.092);
    for(const y of [.17,.37,.89])shape(this.socket,box,'#a78357',0,y,0,.124,.032,.10);
    this.mode='back';this.elapsed=0;this.quiet=0;this.fingers=[];this.samples=[];
    const geom=new T.BufferGeometry(),buffer=new Float32Array(12*2*3),indices=[];
    for(let i=0;i<11;i++){const j=2*i;indices.push(j,j+1,j+2,j+1,j+3,j+2)}
    geom.setAttribute('position',new T.BufferAttribute(buffer,3));geom.setIndex(indices);geom.setDrawRange(0,0);
    this.trail=new T.Mesh(geom,new T.MeshBasicMaterial({color:'#ffdf9b',transparent:true,opacity:.48,side:T.DoubleSide,depthWrite:false}));
    this.trail.frustumCulled=false;root.add(this.trail);this.trail.visible=false;
  }
  bind(vrm){
    if(!vrm)return;this.h=vrm.humanoid;this.hand=this.h.getNormalizedBoneNode('rightHand');this.restHand=this.hand.quaternion.clone();
    this.h.getNormalizedBoneNode('spine').add(this.socket);
    for(const finger of ['Thumb','Index','Middle','Ring','Little']){
      const segments=finger==='Thumb'?['Metacarpal','Proximal','Distal']:['Proximal','Intermediate','Distal'];
      for(const part of segments){
        const bone=this.h.getNormalizedBoneNode('right'+finger+part);if(!bone)continue;
        const rest=bone.quaternion.clone(),bend=finger==='Thumb'?new T.Euler(-.45,.38,.38):new T.Euler(0,0,part==='Distal'?.74:1.0);
        this.fingers.push({bone,rest,closed:rest.clone().multiply(new T.Quaternion().setFromEuler(bend))});
      }
    }
  }
  transition(mode){this.mode=mode;this.elapsed=0}
  secureOnBack(){
    this.socket.add(this.sword);this.sword.position.set(0,0,0);this.sword.quaternion.identity();
    this.transition('back');this.strike=this.canHit=false;this.updateTrail(false);
  }
  stow(){if(this.mode==='ready'||this.mode==='drawing'){this.transition(this.sword.parent===this.hand?'sheathing':'back')}}
  tick(dt,{attack,heavy,near,forced,progress=0}){
    this.strike=attack;this.heavy=heavy;this.progress=progress;this.quiet=attack||near?0:this.quiet+dt;
    if(forced){this.strike=false;this.stow()}
    else if(attack&&(this.mode==='back'||this.mode==='sheathing'))this.transition(this.sword.parent===this.hand?'ready':'drawing');
    else if(this.mode==='ready'&&this.quiet>=cfg.sheatheDelay)this.stow();
    this.elapsed+=dt;
  }
  pose(dt){
    if(!this.hand)return;
    if(this.mode==='back')this.hand.quaternion.slerp(this.restHand,1-Math.exp(-20*dt));else this.hand.quaternion.copy(this.restHand);
    const drawing=this.mode==='drawing',stowing=this.mode==='sheathing',t=this.elapsed;
    let transfer=false;
    if(this.mode==='ready'&&!this.strike){
      for(const [name,angles] of [['rightUpperArm',[-.65,-.18,1.07]],['rightLowerArm',[-.65,-.24,0]],['chest',[.04,-.12,0]]]){
        this.h.getNormalizedBoneNode(name)?.quaternion.slerp(q.setFromEuler(new T.Euler(...angles)),.64);
      }
    }
    if(drawing||stowing){
      const phase=drawing?t/cfg.drawDuration:t/cfg.sheatheDuration;
      const contact=drawing?cfg.drawContact:cfg.sheatheContact;
      const pull=drawing?T.MathUtils.clamp((t-contact)/.17,0,1):T.MathUtils.clamp((contact-t)/.23,0,1);
      const weight=drawing?Math.min(1,.3+t/contact)*Math.min(1,(1-phase)*3):Math.min(1,phase*3)*Math.min(1,(1-phase)*4.3);
      const wrist=this.socket.getWorldQuaternion(new T.Quaternion()).multiply(gripQ.clone().invert());
      const goal=at(this.socket,[0,-pull*.33,0]).sub(grip.clone().applyQuaternion(wrist));
      if(stowing)goal.y+=Math.sin(Math.PI*Math.min(1,t/.35))*.20;
      reach(this.h,'right',true,goal,Math.max(0,weight));wristRotation(this.hand,wrist,T.MathUtils.clamp(weight,0,1));
      q.copy(this.hand.quaternion);this.hand.quaternion.copy(this.restHand).rotateTowards(q,.75);
      if(drawing&&t>=contact&&this.sword.parent!==this.hand){this.hand.attach(this.sword);transfer=true;this.onDraw?.()}
      if(stowing&&t>=contact&&this.sword.parent!==this.socket){this.socket.attach(this.sword);transfer=true}
      if(t>=(drawing?cfg.drawDuration:cfg.sheatheDuration))this.transition(drawing?'ready':'back');
    }
    const held=this.sword.parent===this.hand;
    if(held){
      const blend=transfer?0:1-Math.exp(-dt*32);this.sword.position.lerp(grip,blend);this.sword.quaternion.slerp(gripQ,blend);
      if(!stowing&&(!drawing||t>cfg.drawContact+.11)){
        const twoHands=this.heavy&&this.strike,arc=this.progress*Math.PI;
        if(twoHands)reach(this.h,'right',true,at(this.root,[-.19+.22*Math.sin(arc),1.13+.32*Math.cos(arc),.24+.18*Math.sin(arc)]),1);
        const elbow=this.h.getNormalizedBoneNode('rightLowerArm'),forearm=this.hand.getWorldPosition(new T.Vector3()).sub(elbow.getWorldPosition(v)).normalize();
        const handWorld=this.hand.getWorldQuaternion(new T.Quaternion());
        const bladeAxis=new T.Vector3(0,1,0).applyQuaternion(gripQ).applyQuaternion(handWorld);
        const wanted=twoHands?new T.Vector3(.20*Math.sin(arc),Math.cos(arc)*.86,.78).applyQuaternion(this.root.getWorldQuaternion(q)).normalize():forearm;
        const aligned=new T.Quaternion().setFromUnitVectors(bladeAxis,wanted).multiply(handWorld);
        // Keep the wrist inside a comfortable range. Finish aiming at the
        // weapon grip so a large blade arc cannot twist the character's hand.
        this.hand.parent.getWorldQuaternion(q).invert().multiply(aligned);
        this.hand.quaternion.copy(this.restHand).rotateTowards(q,.52);
        const gripWorld=aligned.multiply(gripQ);
        const gripLocal=this.hand.getWorldQuaternion(q).invert().multiply(gripWorld);
        this.sword.quaternion.slerp(gripLocal,1-Math.exp(-35*dt));
        if(twoHands)reach(this.h,'left',true,at(this.sword,cfg.secondHand),1);
      }
    }else if(!transfer){
      this.sword.position.lerp(v.set(0,0,0),1-Math.exp(-36*dt));this.sword.quaternion.slerp(q.identity(),1-Math.exp(-36*dt));
    }
    for(const f of this.fingers)f.bone.quaternion.slerp(held?f.closed:f.rest,1-Math.exp(-24*dt));
    this.canHit=held&&this.strike&&!stowing;
    this.updateTrail(this.canHit);
  }
  updateTrail(active){
    if(!active){this.samples.length=0;this.trail.visible=false;return}
    this.samples.unshift([at(this.sword,[0,.22,0]),at(this.sword,[0,.90,0])]);this.samples.length=Math.min(12,this.samples.length);
    const g=this.trail.geometry,pos=g.attributes.position;
    this.samples.forEach((pair,i)=>pair.forEach((point,j)=>{this.root.worldToLocal(v.copy(point));pos.setXYZ(i*2+j,v.x,v.y,v.z)}));
    pos.needsUpdate=true;g.setDrawRange(0,6*(this.samples.length-1));this.trail.visible=true;
  }
}
