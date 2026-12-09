import * as T from 'three';
import {random} from '../shaders/palette.js';
export function drift(scene){
  const rand=random(209),vertices=new Float32Array(720*3);
  for(let i=0;i<720;i++)vertices.set([(rand()-.5)*115,rand()*7,(rand()-.5)*113],i*3);
  const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(vertices,3));
  const mat=new T.ShaderMaterial({transparent:true,depthWrite:false,uniforms:{time:{value:0},night:{value:0}},vertexShader:`
    uniform float time,night;varying float tint;void main(){vec3 p=position;tint=step(-13.,p.z);
    p.x+=sin(time*.48+p.z)*1.2;p.y+=sin(p.x+time)*.44;p.z+=sin(time*.24+p.x);
    vec4 v=modelViewMatrix*vec4(p,1.);gl_PointSize=clamp((48.+night*12.)/max(1.,-v.z),1.,5.);gl_Position=projectionMatrix*v;}`,
    fragmentShader:`uniform float night;varying float tint;void main(){float d=length(gl_PointCoord-.5);if(d>.5)discard;
    gl_FragColor=vec4(mix(mix(vec3(.9,.65,.43),vec3(1.,.95,.76),tint),vec3(.8,1.,.44),night),1.-smoothstep(.12,.5,d));}`});
  const motes=new T.Points(geo,mat);motes.name='drift-motes';scene.add(motes);
  return (t,n)=>{mat.uniforms.time.value=t;mat.uniforms.night.value=n};
}
