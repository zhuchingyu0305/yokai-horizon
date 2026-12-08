import * as T from 'three';

// Physically based water: sky reflections come from the baked environment, the sun glint from the
// directional light. The shader adds flowing multi-octave ripples, depth absorption and shoreline foam.
// Each vertex carries `bedDepth` (water above the bed) and `flow` (downstream velocity in m/s).
export function riverSurface(sunDirection){
  const time={value:0};
  const material=new T.MeshStandardMaterial({transparent:true,depthWrite:false,color:0xffffff,roughness:.05,metalness:0,side:T.DoubleSide,envMapIntensity:1.15});
  material.onBeforeCompile=shader=>{
    shader.uniforms.waterTime=time;shader.uniforms.skySun={value:sunDirection};
    shader.vertexShader='attribute float bedDepth;attribute vec2 flow;varying float waterDepth;varying vec3 riverPoint;varying vec2 waterFlow;\n'+shader.vertexShader.replace('#include <worldpos_vertex>',`#include <worldpos_vertex>
      waterDepth=bedDepth;waterFlow=flow;riverPoint=(modelMatrix*vec4(transformed,1.)).xyz;`);
    shader.fragmentShader=`varying float waterDepth;varying vec3 riverPoint;varying vec2 waterFlow;uniform float waterTime;uniform vec3 skySun;
      float wHash(vec2 p){p=fract(p*vec2(.1031,.1030));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
      float wNoise(vec2 p){vec2 i=floor(p),f=fract(p),u=f*f*(3.-2.*f);
        return mix(mix(wHash(i),wHash(i+vec2(1,0)),u.x),mix(wHash(i+vec2(0,1)),wHash(i+vec2(1,1)),u.x),u.y);}
      const mat2 turn=mat2(.8,.6,-.6,.8);
      float waves(vec2 p){
        vec2 drift=waterFlow*waterTime;float t=waterTime;
        float h=wNoise(p*.5-drift*.45+vec2(t*.04,0.))*.5;p=turn*p;drift=turn*drift;
        h+=wNoise(p*1.3-drift*1.05+vec2(0.,t*.09))*.27;p=turn*p;drift=turn*drift;
        h+=wNoise(p*3.4-drift*1.6-vec2(t*.15))*.14;p=turn*p;drift=turn*drift;
        h+=wNoise(p*8.1-drift*2.3+vec2(t*.21,-t*.17))*.09;
        return h;
      }
    `+shader.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
      vec2 p=riverPoint.xz;float speed=clamp(length(waterFlow),0.,1.5);
      float detail=1.-smoothstep(.08,.6,length(fwidth(p)));
      float h0=waves(p),e=.05;
      vec2 grad=vec2(waves(p+vec2(e,0.))-h0,waves(p+vec2(0.,e))-h0)/e;
      float strength=mix(.06,.2,clamp(speed,0.,1.))*mix(.35,1.,detail);
      vec3 waterNormal=normalize(vec3(-grad.x*strength,1.,-grad.y*strength));
      float depth=max(waterDepth,0.);
      // Beer-Lambert style absorption from a sunlit shallow bed to a cold deep channel.
      vec3 body=mix(vec3(.17,.26,.19),vec3(.012,.075,.095),1.-exp(-depth*1.7));
      float shore=1.-smoothstep(.0,.13,depth);
      float churn=wNoise(p*5.5-waterFlow*waterTime*1.8)*.6+wNoise(p*12.+vec2(waterTime*.4,-waterTime*.3))*.4;
      float foam=smoothstep(.5,.78,churn*shore*1.6)*.8;
      vec2 along=speed>.01?normalize(waterFlow):vec2(0.,1.);
      float streak=smoothstep(.7,.95,wNoise(vec2(dot(p,vec2(along.y,-along.x))*2.6,dot(p,along)*.35-waterTime*speed*1.2)))*clamp(speed,0.,1.)*.22*detail;
      float white=clamp(foam+streak,0.,1.);
      diffuseColor.rgb=mix(body,vec3(.74,.79,.77),white);
      diffuseColor.a=clamp(mix(.42,.93,smoothstep(0.,1.1,depth))+white*.5,0.,1.);
    `).replace('#include <roughnessmap_fragment>',`#include <roughnessmap_fragment>
      roughnessFactor=mix(roughnessFactor,.75,white);`
    ).replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
      normal=normalize(mat3(viewMatrix)*waterNormal);`);
  };
  return {material,time};
}
