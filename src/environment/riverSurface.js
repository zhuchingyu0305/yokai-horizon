import * as T from 'three';

// Keep Three's lighting, shadows, fog and color pipeline on every quality setting.
export function riverSurface(sunDirection){
  const time={value:0};
  const material=new T.MeshPhongMaterial({color:0xffffff,specular:0xffe7bc,shininess:82,side:T.DoubleSide});
  material.onBeforeCompile=shader=>{
    shader.uniforms.waterTime=time;shader.uniforms.skySun={value:sunDirection};
    shader.vertexShader='attribute float bedDepth;varying float waterDepth;varying vec3 riverPoint;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
      waterDepth=bedDepth;riverPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader=`varying float waterDepth;varying vec3 riverPoint;uniform float waterTime;uniform vec3 skySun;
      vec2 ripple(vec2 p,vec2 k,float rate,float amplitude){
        return k*(amplitude*cos(dot(p,k)-waterTime*rate));
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=riverPoint.xz;
      float shallow=1.-smoothstep(.0,1.15,waterDepth);
      float detail=1.-smoothstep(.055,.35,length(fwidth(p)));
      vec2 slope=ripple(p,vec2(1.5,2.3),1.28,.028)+ripple(p,vec2(-3.3,1.1),1.8,.016);
      slope+=detail*(ripple(p,vec2(6.3,4.8),2.6,.009)+ripple(p,vec2(-4.4,9.1),3.2,.004));
      vec3 waterNormal=normalize(vec3(-slope.x,1.,-slope.y));
      vec3 viewDir=normalize(cameraPosition-riverPoint);
      float fresnel=.045+.82*pow(1.-max(0.,dot(waterNormal,viewDir)),4.);
      vec3 reflection=reflect(-viewDir,waterNormal);
      float day=smoothstep(-.16,.3,skySun.y);
      float sunset=1.-smoothstep(.03,.48,abs(skySun.y));
      vec3 horizon=mix(vec3(.075,.106,.19),vec3(.63,.81,.87),day);
      horizon=mix(horizon,vec3(.94,.52,.30),sunset*.73);
      vec3 sky=mix(horizon,mix(vec3(.018,.03,.09),vec3(.16,.43,.66),day),smoothstep(0.,.8,reflection.y));
      float caustic=pow(.5+.5*sin(p.x*4.2+sin(p.y*3.2-waterTime*.7)+waterTime*.63),9.);
      vec3 bed=mix(vec3(.012,.13,.16),vec3(.28,.43,.29),shallow)+caustic*shallow*detail*.046;
      float foam=1.-smoothstep(.02,.15,abs(waterDepth-.12+.05*sin(p.y*3.+waterTime)+slope.y*.3));
      diffuseColor.rgb=mix(bed,vec3(.62,.79,.70),foam*.58);
    `).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(mat3(viewMatrix)*waterNormal);`).replace('#include <opaque_fragment>',`
      outgoingLight=mix(outgoingLight,sky,fresnel);
      #include <opaque_fragment>`);
  };
  return {material,time};
}
