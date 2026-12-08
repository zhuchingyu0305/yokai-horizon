import {lanes,lots,plaza,inLot,streetWidth} from '../data/westmere.js';
import {coreHalf,outerHeight} from './frontiers.js';
import * as T from 'three';
import {paint,haze} from '../shaders/palette.js';

export const route=[[8,26],[4,15],[1,2],[8,2],[9.4,-6],[20.6,-6],[20,-13],[8,-16],[5,-22],[-7,-25],[-14,-29],[-22,-35]];
export const riverX=z=>15+Math.sin((z+6)*.047)*8+Math.sin((z+6)*.018)*18;
const roadSegments=[route,...lanes].flatMap(path=>path.slice(1).map((end,i)=>[...path[i],...end]));
export function roadDistance(x,z){
  if(inLot(plaza,x,z))return 0;
  let best=Infinity;
  for(const [a,b,c,d] of roadSegments){
    const dx=c-a,dz=d-b;
    const t=T.MathUtils.clamp(((x-a)*dx+(z-b)*dz)/(dx*dx+dz*dz),0,1);
    best=Math.min(best,Math.hypot(x-a-t*dx,z-b-t*dz));
  }
  return best;
}
export const lakeDistance=(x,z)=>Math.hypot((x-38)/19,(z-46)/26);
export function waterDistance(x,z){
  return Math.min(Math.abs(x-riverX(z))-2.6,(lakeDistance(x,z)-1)*19);
}
const smooth=T.MathUtils.smoothstep;
function noise(x,z){
  const hash=(a,b)=>{const n=Math.sin(a*127.1+b*311.7)*43758.545;return n-Math.floor(n)};
  const a=Math.floor(x),b=Math.floor(z),u=smooth(x-a,0,1),v=smooth(z-b,0,1);
  return T.MathUtils.lerp(T.MathUtils.lerp(hash(a,b),hash(a+1,b),u),T.MathUtils.lerp(hash(a,b+1),hash(a+1,b+1),u),v);
}
function naturalHeight(x,z){
  const dist=Math.max(Math.abs(x),Math.abs(z));
  const hills=(noise(x*.022,z*.022)*14+noise(x*.081,z*.081)*2.2)*smooth(dist,20,80);
  const central=28*Math.exp(-((x+34)**2/300+(z+51)**2/170));
  const rim=smooth(dist,144,217)*(24+noise(x*.036,z*.036)*55+8*Math.floor(noise(x*.018,z*.018)*3));
  const land=.45+.18*Math.sin(x*.11)*Math.cos(z*.14)+hills+central+rim;
  return T.MathUtils.lerp(-1.35,land,smooth(waterDistance(x,z),-1.3,3.6));
}
// Level each existing parcel under its foundation and feather its verge into the terrain.
const pads=lots.map(b=>({...b,level:naturalHeight(b.x,b.z)}));
export function height(x,z){
  if(Math.max(Math.abs(x),Math.abs(z))>coreHalf)return outerHeight(x,z,naturalHeight);
  const land=naturalHeight(x,z);
  if(x< -35||x>21||z< -25||z>40)return land;
  for(const b of pads){
    if(!inLot(b,x,z,2.4))continue;
    const dx=x-b.x,dz=z-b.z,c=Math.cos(b.yaw),s=Math.sin(b.yaw);
    const distance=Math.max(Math.abs(dx*c-dz*s)-b.w/2,Math.abs(dx*s+dz*c)-b.d/2);
    return T.MathUtils.lerp(b.level,land,smooth(distance,.65,2.4));
  }
  return land;
}
export function floorHeight(x,z){
  if(Math.abs(x-15)<5.7 && Math.abs(z+6)<1.6)return Math.max(height(x,z),1.05+.6*Math.cos((x-15)*.273));
  return height(x,z);
}
export function terrain(scene){
  const g=new T.PlaneGeometry(500,500,320,320);g.rotateX(-Math.PI/2);
  const p=g.attributes.position,colors=[],c=new T.Color();
  const palette=['#5d8a3a','#93a052','#a08767','#8c8473','#cdbf92','#e8f0f2'].map(v=>new T.Color(v));
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),z=p.getZ(i),y=height(x,z),w=waterDistance(x,z);
    p.setY(i,y);
    c.copy(palette[0]).lerp(palette[1],noise(x*.075,z*.075)*.9)
      .lerp(palette[3],smooth(Math.abs(height(x+1,z)-y)+Math.abs(height(x,z+1)-y),.65,2))
      .lerp(palette[4],1-smooth(w,0,2)).lerp(palette[2],1-smooth(roadDistance(x,z),streetWidth/2-.18,streetWidth/2+.18))
      .lerp(palette[5],smooth(y+noise(x*.17,z*.17)*5,53,65));
    colors.push(c.r,c.g,c.b);
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3));g.computeVertexNormals();
  const mat=paint('#ffffff').clone();mat.vertexColors=true;
  mat.onBeforeCompile=shader=>{
    haze(shader);
    shader.vertexShader='varying vec3 terrainPoint;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nterrainPoint=position;');
    // Meadow breakup: lush and sun-dried patches, scattered bare soil and fine grass-blade speckle.
    shader.fragmentShader='varying vec3 terrainPoint;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>',`#include <alphamap_fragment>
      float greenness=clamp((diffuseColor.g-max(diffuseColor.r,diffuseColor.b))*6.,0.,1.);
      float patches=grainNoise(terrainPoint*.045)*.6+grainNoise(terrainPoint*.16)*.4;
      vec3 lush=vec3(.26,.38,.15),dry=vec3(.55,.53,.29),soil=vec3(.36,.29,.2);
      vec3 meadow=mix(lush,dry,smoothstep(.42,.75,patches));
      meadow=mix(meadow,soil,smoothstep(.78,.92,grainNoise(terrainPoint*.6+7.))*.55);
      float blades=grainNoise(terrainPoint*vec3(9.,1.,9.))*.6+grainNoise(terrainPoint*vec3(23.,1.,23.))*.4;
      float bladeFade=1.-smoothstep(.2,1.,length(fwidth(terrainPoint.xz))*10.);
      meadow*=mix(1.,.78+.42*blades,bladeFade);
      diffuseColor.rgb=mix(diffuseColor.rgb,meadow*1.15,greenness*.7);
      float trail=1.-greenness;diffuseColor.rgb*=mix(1.,.85+.3*surfaceGrain,trail*.6);`);
  };
  const ground=new T.Mesh(g,mat);ground.receiveShadow=true;scene.add(ground);return ground;
}
