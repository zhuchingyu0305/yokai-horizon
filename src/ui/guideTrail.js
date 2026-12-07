import * as T from 'three';
import {guideConfig} from '../data/questGuidance.js';

export class GuideTrail{
  constructor(scene){
    const g=new T.BufferGeometry(),cap=guideConfig.particles;
    this.positions=new T.Float32BufferAttribute(new Float32Array(cap*3),3);
    this.positions.setUsage(T.DynamicDrawUsage);g.setAttribute('position',this.positions);
    const m=new T.ShaderMaterial({uniforms:{alpha:{value:1}},transparent:true,depthWrite:false,blending:T.AdditiveBlending,
      vertexShader:`void main(){vec4 v=modelViewMatrix*vec4(position,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(75./max(.5,-v.z),3.,16.);}`,
      fragmentShader:`uniform float alpha;void main(){float r=length(gl_PointCoord-.5)*2.;float halo=exp(-4.*r*r)*(1.-smoothstep(.75,1.,r));gl_FragColor=vec4(mix(vec3(1.,.57,.14),vec3(1.,.94,.66),halo),halo*alpha);}`});
    this.cloud=new T.Points(g,m);this.cloud.frustumCulled=false;this.cloud.visible=false;scene.add(this.cloud);
    this.set([]);
  }
  set(path){
    this.path=path;this.lengths=[0];this.length=0;
    for(let i=1;i<path.length;i++){this.length+=path[i].distanceTo(path[i-1]);this.lengths.push(this.length)}
  }
  draw(time,alpha){
    this.cloud.visible=this.length>.01&&alpha>0;if(!this.cloud.visible)return;
    const count=Math.min(this.positions.count,Math.max(2,Math.ceil(this.length/.47)));
    const spacing=this.length/count,offset=(time*1.8)%spacing;
    let end=1;
    for(let i=0;i<count;i++){
      const d=i*spacing+offset;
      while(end<this.path.length-1&&this.lengths[end]<d)end++;
      const a=this.path[end-1],b=this.path[end],t=(d-this.lengths[end-1])/Math.max(.001,this.lengths[end]-this.lengths[end-1]);
      this.positions.setXYZ(i,T.MathUtils.lerp(a.x,b.x,t),T.MathUtils.lerp(a.y,b.y,t)+.12+.045*Math.sin(time*3+i),T.MathUtils.lerp(a.z,b.z,t));
    }
    this.positions.needsUpdate=true;this.cloud.geometry.setDrawRange(0,count);this.cloud.material.uniforms.alpha.value=alpha;
  }
}

export function drawGuide(ctx,guide,scale,center,radius=Infinity){
  if(!guide?.target)return;
  ctx.save();ctx.lineWidth=2/scale;ctx.strokeStyle='#ffd779';ctx.fillStyle='#ffe7a3';
  if(guide.remaining>0&&guide.path.length){
    ctx.globalAlpha=Math.min(1,guide.remaining);ctx.setLineDash([1/scale,4/scale]);ctx.lineCap='round';ctx.beginPath();
    guide.path.forEach((p,i)=>i?ctx.lineTo(p.x,p.z):ctx.moveTo(p.x,p.z));ctx.stroke();ctx.setLineDash([]);
  }
  if(guide.showMarker){
    const p=guide.target.point,dx=p.x-center.x,dz=p.z-center.z,f=Math.min(1,radius/Math.max(.01,Math.hypot(dx,dz)));
    ctx.translate(center.x+dx*f,center.z+dz*f);ctx.rotate(Math.PI/4);
    const size=(5+1.1*Math.sin(performance.now()*.005))/scale;
    ctx.globalAlpha=guide.markerAlpha;ctx.shadowColor='#ffc255';ctx.shadowBlur=7;ctx.fillRect(-size/2,-size/2,size,size);
  }
  ctx.restore();
}
