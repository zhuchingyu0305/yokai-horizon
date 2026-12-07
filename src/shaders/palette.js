import * as T from 'three';

const ramp = new T.DataTexture(new Uint8Array([74, 78, 116, 184, 193, 232, 246, 255]), 8, 1, T.RedFormat);
ramp.needsUpdate = true;
ramp.minFilter = ramp.magFilter = T.NearestFilter;
const cache = new Map();

// Compute height-dependent haze on the same view-space depth used by Three's fog.
export function haze(shader){
  shader.vertexShader='varying float mistHeight;\n'+shader.vertexShader.replace('#include <project_vertex>',`#include <project_vertex>
    vec4 mistPosition=vec4(transformed,1.);
    #ifdef USE_INSTANCING
    mistPosition=instanceMatrix*mistPosition;
    #endif
    mistHeight=(modelMatrix*mistPosition).y;`);
  shader.fragmentShader='varying float mistHeight;\n'+shader.fragmentShader.replace('#include <fog_fragment>',`
    #ifdef USE_FOG
    float fogAmount=1.-exp(-fogDensity*fogDensity*vFogDepth*vFogDepth*exp(-clamp(mistHeight,-4.,80.)*.016));
    gl_FragColor.rgb=mix(gl_FragColor.rgb,fogColor,fogAmount);
    #endif`);
}
export function paint(color) {
  if (!cache.has(color)) {
    const mat=new T.MeshToonMaterial({color,gradientMap:ramp});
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
