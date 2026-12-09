import * as T from 'three';

const cache = new Map();

// Shared lighting state written by daylight() and read by every hazed material.
export const atmosphere = {
  sunDir: { value: new T.Vector3(0, 1, 0) },
  sunTint: { value: new T.Color('#ffe2b8') },
};

const grain = `
float grainHash(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float grainNoise(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);
  return mix(mix(mix(grainHash(i),grainHash(i+vec3(1,0,0)),f.x),mix(grainHash(i+vec3(0,1,0)),grainHash(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(grainHash(i+vec3(0,0,1)),grainHash(i+vec3(1,0,1)),f.x),mix(grainHash(i+vec3(0,1,1)),grainHash(i+1.),f.x),f.y),f.z);}
`;

// Ordered 4x4 dither threshold in (0,1) for screen-door fades: opaque, depth-writing and sort-free,
// unlike alpha blending. Two passes using `t<keep` and `t>=keep` cover every pixel exactly once.
export const bayer4=`
float bayer4(vec2 p){ivec2 q=ivec2(mod(p,4.));int i=q.x+q.y*4;
  float m[16]=float[16](0.,8.,2.,10.,12.,4.,14.,6.,3.,11.,1.,9.,15.,7.,13.,5.);
  for(int k=0;k<16;k++)if(k==i)return (m[k]+.5)/16.;return .5;}
`;

// World-space surface breakup, height fog and sun-side aerial scattering shared by every world material.
export function haze(shader){
  shader.uniforms.sunDir=atmosphere.sunDir;shader.uniforms.sunTint=atmosphere.sunTint;
  shader.vertexShader='varying vec3 vWorldPoint;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 mistPosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    mistPosition=instanceMatrix*mistPosition;
    #endif
    vWorldPoint=(modelMatrix*mistPosition).xyz;`);
  shader.fragmentShader='varying vec3 vWorldPoint;\nuniform vec3 sunDir,sunTint;\n'+grain+shader.fragmentShader
    .replace('#include <color_fragment>',`#include <color_fragment>
    float lensGap=distance(vWorldPoint,cameraPosition);
    if(lensGap<1.2&&fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))))>smoothstep(.3,1.2,lensGap))discard;
    float surfaceGrain=grainNoise(vWorldPoint*1.3)*.5+grainNoise(vWorldPoint*3.7)*.3+grainNoise(vWorldPoint*9.)*.2;
    float grainFade=1.-smoothstep(.35,1.6,length(fwidth(vWorldPoint))*6.);
    float macro=grainNoise(vWorldPoint*.11);
    diffuseColor.rgb*=mix(1.,.88+.24*surfaceGrain,grainFade)*(.94+.12*macro);`)
    .replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
    roughnessFactor=clamp(roughnessFactor+(surfaceGrain-.5)*.18*grainFade,.04,1.);`)
    .replace('#include <fog_fragment>',`
    #ifdef USE_FOG
    vec3 viewRay=normalize(vWorldPoint-cameraPosition);
    float sunSide=pow(max(dot(viewRay,normalize(sunDir)),0.),6.)*smoothstep(-.1,.2,sunDir.y);
    float fogAmount=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*exp(-clamp(vWorldPoint.y,-4.,80.)*.016));
    vec3 scattered=mix(fogColor,sunTint*1.05,sunSide*.6);
    gl_FragColor.rgb=mix(gl_FragColor.rgb,scattered,fogAmount);
    #endif`);
}

// Authored colours were picked for toon shading; ground them a little so they read as real pigments under PBR light.
function grounded(color){
  const c=new T.Color(color),hsl={};c.getHSL(hsl);
  return c.setHSL(hsl.h,hsl.s*.86,Math.min(.9,hsl.l*.93));
}
export function paint(color) {
  if (!cache.has(color)) {
    const mat=new T.MeshStandardMaterial({color:grounded(color),roughness:.86,metalness:0});
    mat.onBeforeCompile=haze;
    cache.set(color,mat);
  }
  return cache.get(color);
}

export function shape(parent, geometry, color, x, y, z, sx=1, sy=1, sz=1) {
  const mesh = new T.Mesh(geometry, color?.isMaterial ? color : paint(color));
  mesh.position.set(x,y,z);
  mesh.scale.set(sx,sy,sz);
  mesh.castShadow = mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}
export const box = new T.BoxGeometry();
export const ball = new T.IcosahedronGeometry(1,1);
export const pole = new T.CylinderGeometry(.45,.5,1,9);
export const spike = new T.ConeGeometry(1,1,7);
export function random(seed) {
  return () => ((seed = (1664525 * seed + 1013904223) >>> 0) / 4294967296);
}

// Weathered stone: subdivided, noise-displaced, flat-bottomed and faceted so it catches light like real rock.
export const boulder=(()=>{
  const g=new T.IcosahedronGeometry(1,3),p=g.attributes.position,v=new T.Vector3();
  const n=(x,y,z)=>Math.sin(x*1.9+y*2.7)*Math.cos(z*2.3-x)*.5+Math.sin(x*5.1-z*4.3+y*3.7)*.22+Math.sin(y*9.7+z*8.9)*.08;
  for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    const d=1+n(v.x,v.y,v.z)*.32;v.multiplyScalar(d);
    if(v.y<-.35)v.y=-.35+(v.y+.35)*.25;
    p.setXYZ(i,v.x,v.y,v.z);
  }
  const flat=g.toNonIndexed();flat.computeVertexNormals();return flat;
})();
const stoneCache=new Map();
export function rockMaterial(color){
  if(!stoneCache.has(color)){const m=paint(color).clone();m.roughness=.95;m.onBeforeCompile=haze;stoneCache.set(color,m)}
  return stoneCache.get(color);
}
