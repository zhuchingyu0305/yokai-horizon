import * as T from 'three';
import {haze} from '../shaders/palette.js';

// Village surfaces. Patterns are laid out in each house's own space (merged cottage geometry is
// house-local), so courses and grain stay square on rotated lots; y=0 is the house's ground.
const cache=new Map();

function surface(kind,color,roughness,detail){
  const key=kind+color;
  if(cache.has(key))return cache.get(key);
  const material=new T.MeshStandardMaterial({color,roughness,metalness:0});
  material.onBeforeCompile=shader=>{
    haze(shader);
    shader.vertexShader='varying vec3 vHouse;varying vec3 vHouseNormal;\n'+shader.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nvHouse=position;vHouseNormal=normal;');
    shader.fragmentShader='varying vec3 vHouse;varying vec3 vHouseNormal;\n'+shader.fragmentShader.replace('#include <alphamap_fragment>',
      '#include <alphamap_fragment>\n'+detail);
  };
  material.customProgramCacheKey=()=>'house-'+kind;
  cache.set(key,material);return material;
}

export const plaster=color=>surface('plaster',color,.93,`
  float blotch=grainNoise(vHouse*1.7)*.5+grainNoise(vHouse*4.8)*.3+grainNoise(vHouse*13.)*.2;
  diffuseColor.rgb*=.88+.2*blotch;
  float tide=1.25+.55*grainNoise(vHouse*vec3(1.6,.3,1.6));
  float damp=1.-smoothstep(.15,tide,vHouse.y);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(.66,.62,.54),damp*.75);
  float streak=smoothstep(.6,.92,grainNoise(vec3(vHouse.x*7.,vHouse.y*.35,vHouse.z*7.)));
  diffuseColor.rgb*=1.-.09*streak;`);

export const timberWood=color=>surface('timber',color,.88,`
  float grain=grainNoise(vec3(vHouse.x*10.,vHouse.y*.7,vHouse.z*10.));
  float figure=grainNoise(vec3(vHouse.x*.9,vHouse.y*7.,vHouse.z*.9));
  float fibre=.5+.5*sin((vHouse.x+vHouse.z)*70.+grain*7.);
  diffuseColor.rgb*=.74+.2*grain+.08*fibre+.1*figure;`);

export const masonry=color=>surface('masonry',color,.95,`
  vec3 an=abs(normalize(vHouseNormal));
  vec2 uv=an.x>.6?vHouse.zy:an.z>.6?vHouse.xy:vHouse.xz;
  vec2 size=vec2(.5,.23);float course=floor(uv.y/size.y);
  uv.x+=mod(course,2.)*size.x*.5+grainHash(vec3(course,3.,1.))*.2;
  vec2 cell=fract(uv/size),id=floor(uv/size);
  float edge=min(min(cell.x,1.-cell.x)*size.x,min(cell.y,1.-cell.y)*size.y);
  float mortar=1.-smoothstep(.01,.028,edge);
  float tone=.8+.3*grainHash(vec3(id,7.));
  vec3 rock=diffuseColor.rgb*tone*(.88+.2*grainNoise(vHouse*9.));
  rock*=1.-.22*(1.-smoothstep(.02,.06,edge));
  diffuseColor.rgb=mix(rock,diffuseColor.rgb*.58,mortar);`);

export const roofTile=color=>surface('roof',color,.82,`
  float wear=grainNoise(vHouse*3.5)*.6+grainNoise(vHouse*11.)*.4;
  diffuseColor.rgb*=.86+.22*wear;
  float moss=smoothstep(.6,.82,grainNoise(vHouse*.9+4.)*.7+grainNoise(vHouse*4.)*.3);
  diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.34,.18),moss*.5);`);

// Day: dark reflective panes. Night: warm interior light that is brightest low in the frame.
export function windowGlass(){
  const material=new T.MeshStandardMaterial({color:'#24323a',roughness:.06,metalness:0,envMapIntensity:1.6,emissive:'#ffad5a',emissiveIntensity:0});
  material.onBeforeCompile=shader=>{
    haze(shader);
    shader.fragmentShader=shader.fragmentShader.replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
      float hearth=.75+.25*sin(vWorldPoint.x*3.1+vWorldPoint.z*2.3)+.12*grainNoise(vWorldPoint*2.);
      totalEmissiveRadiance*=hearth;`);
  };
  return material;
}
