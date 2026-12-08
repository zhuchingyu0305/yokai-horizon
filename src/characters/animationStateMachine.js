import {animationConfig} from '../data/animationConfig.js';
import * as T from 'three';

import {ledgeConfig} from '../data/traversal.js';
const traversalClips={stepUp:ledgeConfig.vaultDuration,ledgeMantle:ledgeConfig.mantleDuration,
  ledgeCatch:ledgeConfig.catchDuration,ledgeHang:1.6,ledgePull:ledgeConfig.pullDuration};
const durations={...traversalClips,swimEnter:.4,swimExit:.28,swimIdle:2,swimForward:1.5,swimFast:1,climbCatch:.18,climbTired:1.6,climbDiagonal:1,idle:2.8,...Object.fromEntries(Object.entries(animationConfig.gaits).map(([name,gait])=>[name,gait.cycle])),jump:.42,fall:.7,land:.26,combo1:.4,combo2:.4,combo3:.4,heavy:.68,dash:.24,climb:.8,climbIdle:2,climbUp:.9,climbDown:1.1,climbLeft:1,climbRight:1,climbJump:.3,mantle:.34,release:.35,glide:1.5,interact:.6,hurt:.32,death:.68,talk:1.15,hammer:.8,sweep:1.6,read:2.1,stretch:2.6,sit:2.4};
const speeds={walk:.48,jog:.65,run:.78,sprint:1.06,climb:.65};
function angles(state,bone,t,wolf){
  const wave=Math.sin(t*Math.PI*2),pulse=Math.sin(t*Math.PI),stride=speeds[state]||0;
  if(wolf){
    if(bone==='body')return [state==='death'?-.18*t:stride*.09*wave,0,state==='death'?1.48*t:0];
    if(bone==='head')return [state.startsWith('combo')?-.72*pulse:state==='hurt'?.36*pulse:.07*wave,0,0];
    if(bone==='tail')return [0,.19*wave,0];
    return [stride*wave*(['foreL','hindR'].includes(bone)?1:-1),0,0];
  }
  const left=bone.startsWith('left'),side=left?1:-1;
  if(state.startsWith('swim')){
    const fast=state==='swimFast',travel=fast||state==='swimForward',beat=fast?side*wave:wave;
    const tilt=travel?.92:state==='swimEnter'?.38*t:state==='swimExit'?.38*(1-t):.12;
    if(bone==='hips')return [tilt,0,fast?.13*wave:0];
    if(bone==='head')return [-tilt*.72,fast?.16*wave:0,0];
    if(bone.endsWith('UpperArm'))return [travel?-1.3+.9*beat:-.5+.24*wave,side*(.25+.19*beat),-side*(.70+.55*beat)];
    if(bone.endsWith('LowerArm'))return [-.42-.34*beat,0,0];
    if(bone.endsWith('UpperLeg'))return [-.16+(fast?.3*beat:-.35*pulse),0,side*(fast?.04:.19*pulse)];
    if(bone.endsWith('LowerLeg'))return [.3+(fast?.2*beat:.58*pulse),0,0];
    return [0,0,0];
  }
  if(state in traversalClips){
    const hanging=state==='ledgeHang'||state==='ledgeCatch';
    const vault=state==='stepUp';
    const knee=hanging?.24:(left?1.04:.62)*Math.sin(Math.PI*Math.min(1,t*(left?1.45:1)));
    if(bone.endsWith('UpperLeg'))return [-knee,0,-side*.09];
    if(bone.endsWith('LowerLeg'))return [knee*.95,0,0];
    if(bone.endsWith('UpperArm'))return [hanging?-1.9:vault?-side*.52*pulse:-1.05*pulse,0,-side*(hanging?.53:1.15)];
    if(bone.endsWith('LowerArm'))return [hanging?-.36:-.28-.68*pulse,0,0];
    if(bone==='chest')return [hanging?.05:(vault?.17:.34)*pulse,0,0];
    return [0,0,0];
  }
  if(state.startsWith('climb')||state==='mantle'||state==='release'){
    const reach=state==='climbIdle'?.05:state==='climbDown'?-.32:state==='climbCatch'?.02:state==='climbTired'?.23:.36;
    const lateral=state==='climbLeft'?-.27:state==='climbRight'?.27:0;
    if(bone.endsWith('UpperArm'))return [-1.55+side*reach*wave-(state==='climbJump'?.55:0),lateral,-side*.75];
    if(bone.endsWith('LowerArm'))return [-.48-(state==='mantle'?.8*pulse:0),0,0];
    if(bone.endsWith('UpperLeg'))return [-.55-side*reach*wave-(state==='mantle'?.55*pulse:0),lateral,0];
    if(bone.endsWith('LowerLeg'))return [.68+side*reach*wave,0,0];
    if(bone==='chest')return [state==='mantle'?.57*pulse:state==='release'?-.25:.16,0,0];
  }
  if(state==='sit'&&bone.endsWith('Leg'))return [bone.endsWith('UpperLeg')?-1.38:1.4,0,0];
  if(['hammer','read','stretch','sweep'].includes(state)&&bone.endsWith('Arm')){
    if(state==='hammer'&&!left)return [-1.1-wave*.7,0,.82];
    if(state==='stretch')return [-.28,0,side*(.65+.5*pulse)];
    if(state==='read')return [-.84,side*.19,-side*.86];
    if(state==='sweep')return [-.76, .35*wave,-side];
  }
  if(bone==='hips')return [state==='death'?-1.38*t:state==='glide'?.48:state==='land'?.32*pulse:stride*.09,0,.018*wave];
  if(bone==='chest')return [state==='hurt'?-.3*pulse:.021*wave,0,0];
  if(bone==='head')return [state==='talk'?.08*wave:0,.055*wave,0];
  if(bone.endsWith('UpperLeg'))return [side*stride*wave+(state==='jump'?-.44*pulse:0),0,0];
  if(bone.endsWith('LowerLeg'))return [Math.max(0,side*stride*wave)*.78+(state==='land'?.64*pulse:0),0,0];
  if(bone.endsWith('UpperArm')){
    if(state==='glide')return [0,0,-side*.14];
    return [-side*stride*wave+(state==='climb'?-.95:0),0,-side*(1.36-(state==='interact'||state==='talk'?.32*pulse:0))];
  }
  return [-.17-(state==='run'?.74:0),0,0];
}
export class Motion {
  constructor(root,resolve,wolf=false){
    this.mixer=new T.AnimationMixer(root);this.actions={};
    const bones=wolf?['body','head','tail','foreL','foreR','hindL','hindR']:['hips','chest','head',...['left','right'].flatMap(s=>['UpperLeg','LowerLeg','UpperArm','LowerArm'].map(b=>s+b))];
    for(const [state,duration] of Object.entries(durations)){
      if(wolf&&state in traversalClips)continue;
      if(!wolf&&(state.startsWith('combo')||state==='heavy'))continue;
      const tracks=[];
      for(const bone of bones){
        const target=resolve(bone);if(!target)continue;
        const times=[],values=[];
        for(let i=0;i<=8;i++){times.push(duration*i/8);const a=angles(state,bone,i/8,wolf);values.push(...new T.Quaternion().setFromEuler(new T.Euler(...a)).toArray())}
        tracks.push(new T.QuaternionKeyframeTrack(target.uuid+'.quaternion',times,values));
      }
      const action=this.mixer.clipAction(new T.AnimationClip(state,duration,tracks));
      if(['stepUp','ledgeMantle','ledgeCatch','ledgePull','death','hurt','land','heavy','combo1','combo2','combo3'].includes(state)){action.setLoop(T.LoopOnce,1);action.clampWhenFinished=true}
      this.actions[state]=action;
    }
  }
  update(state,dt,serial){
    if(state!==this.state||serial!==this.serial){
      const next=this.actions[state]||this.actions.idle;next.reset().play();if(this.action&&this.action!==next)next.crossFadeFrom(this.action,.17,false);
      this.action=next;this.state=state;this.serial=serial;
    }
    this.mixer.update(dt);
  }
}
