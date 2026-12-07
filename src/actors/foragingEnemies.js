import * as T from 'three';
import {shape,ball,spike,pole} from '../shaders/palette.js';
export function woodlandEnemy(kind){
  const g=new T.Group(),body=new T.Group(),legs=[];g.add(body);
  if(kind==='slime'){
    shape(body,ball,'#78bd9b',0,.47,0,.55,.51,.5);
    for(const s of [-1,1])shape(body,ball,'#324a4d',s*.15,.55,.43,.05,.065,.035);
    shape(body,spike,'#bdde7d',.08,.99,0,.16,.29,.08).rotation.z=-.38;
  }else{
    shape(body,ball,'#956f56',0,.64,0,.43,.46,.73);shape(body,ball,'#825e4a',0,.63,.55,.33,.33,.36);
    shape(body,ball,'#b78273',0,.51,.83,.21,.14,.14);
    for(const s of [-1,1]){
      shape(body,spike,'#725844',s*.21,.96,.51,.13,.26,.12);
      shape(body,spike,'#dfcbaa',s*.21,.56,.76,.065,.22,.065).rotation.z=-s*.34;
      shape(body,ball,'#433e36',s*.16,.71,.79,.04,.043,.024);
      for(const z of [-.38,.35]){const leg=new T.Group();leg.position.set(s*.25,.46,z);body.add(leg);shape(leg,pole,'#6f5545',0,-.23,0,.18,.46,.17);legs.push(leg)}
    }
  }
  let age=0,phase=0;const last=g.position.clone();g.userData.animate=(state,dt)=>{age+=dt;const step=Math.min(.25,g.position.distanceTo(last));last.copy(g.position);phase+=step*7;
    const stride=state==='run'?Math.sin(phase):0;legs.forEach((leg,i)=>leg.rotation.x=(i===0||i===3?1:-1)*stride*.63);
    body.position.y=Math.abs(stride)*(kind==='slime'?.21:.045);if(kind==='slime')body.scale.set(1-.08*Math.abs(stride),1+.16*Math.abs(stride),1-.08*Math.abs(stride));body.rotation.x=state==='combo1'?Math.sin(age*12)*.19:0;if(state==='death')body.rotation.z=T.MathUtils.damp(body.rotation.z,1.35,7,dt)};
  return g;
}
