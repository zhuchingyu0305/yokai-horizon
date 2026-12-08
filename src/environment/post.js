import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {SMAAPass} from 'three/addons/postprocessing/SMAAPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';

// Display-referred finish: soft S-curve, split toning, vignette and a whisper of film grain.
const GradeShader={
  uniforms:{tDiffuse:{value:null},time:{value:0},resolution:{value:new T.Vector2(1,1)}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform float time;uniform vec2 resolution;varying vec2 vUv;
    float hash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
    void main(){
      vec3 c=texture2D(tDiffuse,vUv).rgb;
      c=mix(c,c*c*(3.-2.*c),.16);
      float l=dot(c,vec3(.2126,.7152,.0722));
      c+=vec3(-.006,.004,.022)*(1.-l)+vec3(.022,.01,-.012)*l;
      vec2 q=vUv-.5;c*=1.-dot(q,q)*.42;
      c+=(hash(vUv*resolution+fract(time)*91.7)-.5)*.014;
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`
};

// Medium and High run the full chain; Low renders straight to the screen.
export function finishing(renderer,scene,camera){
  renderer.shadowMap.type=T.PCFSoftShadowMap;
  const source=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
  source.depthTexture=new T.DepthTexture(1,1);
  const composer=new EffectComposer(renderer,new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType}));
  const shader=new ShaderPass({
    uniforms:{image:{value:null},depthMap:{value:null},invProj:{value:camera.projectionMatrixInverse},
      proj:{value:camera.projectionMatrix},cam:{value:camera.matrixWorld},pixel:{value:new T.Vector2()}},
    vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D image,depthMap;uniform mat4 invProj,proj,cam;uniform vec2 pixel;varying vec2 uv0;
    vec3 viewAt(vec2 uv){vec4 p=invProj*vec4(uv*2.-1.,texture2D(depthMap,uv).x*2.-1.,1.);return p.xyz/p.w;}
    void main(){
      vec3 col=texture2D(image,uv0).rgb,p=viewAt(uv0);vec3 world=(cam*vec4(p,1.)).xyz;
      if(abs(world.y+.22)<.032 && col.b>col.r*1.45){
        vec3 up=normalize((vec4(0.,1.,0.,0.)*cam).xyz);
        vec3 dir=reflect(normalize(p),up);
        for(int i=1;i<=16;i++){float t=float(i);vec3 q=p+dir*(.22*t+.075*t*t);
          vec4 screen=proj*vec4(q,1.);vec2 uv=screen.xy/screen.w*.5+.5;
          if(screen.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
          float delta=viewAt(uv).z-q.z;
          if(delta>0.&&delta<1.2){col=mix(col,texture2D(image,uv).rgb,.28);break;}}}
      gl_FragColor=vec4(col,1.);}`
  });
  shader.uniforms.image.value=source.texture;shader.uniforms.depthMap.value=source.depthTexture;
  composer.addPass(shader);
  const gtao=new GTAOPass(scene,camera,1,1);
  gtao.blendIntensity=.85;
  gtao.updateGtaoMaterial({radius:.55,distanceExponent:1.6,thickness:1.4,scale:1,samples:12,distanceFallOff:1});
  composer.addPass(gtao);
  const bloom=new UnrealBloomPass(new T.Vector2(1,1),.22,.45,.86);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade=new ShaderPass(GradeShader);composer.addPass(grade);
  const smaa=new SMAAPass();composer.addPass(smaa);
  const fxaa=new ShaderPass(FXAAShader);composer.addPass(fxaa);

  // Image-based lighting baked from the live sky dome, refreshed when the sun moves noticeably.
  const pmrem=new T.PMREMGenerator(renderer);
  let envTarget=null;const bakedSun=new T.Vector3(0,-2,0);let bakedAt=-1;
  function environment(skyScene,sunDir,now){
    if(!skyScene||!sunDir)return;
    if(envTarget&&bakedSun.distanceTo(sunDir)<.035&&now-bakedAt<20000)return;
    const next=pmrem.fromScene(skyScene,0,.1,10);
    envTarget?.dispose();envTarget=next;bakedSun.copy(sunDir);bakedAt=now;
    scene.environment=envTarget.texture;scene.environmentIntensity=.55;
  }

  let level='Medium',renderScale=1,baseScale=1;
  // Per-feature overrides from Settings → Graphics (null = follow the quality preset).
  const features={shadows:null,ao:null,bloom:null};
  const ratio=()=>Math.min(devicePixelRatio,level==='Low'?1:level==='Medium'?1.25:1.5)*renderScale*baseScale;
  const applyFeatures=()=>{
    const shadows=features.shadows??level!=='Low';
    if(shadows!==renderer.shadowMap.enabled){
      renderer.shadowMap.enabled=shadows;// compiled shaders depend on it
      scene.traverse(o=>{for(const m of [].concat(o.material||[]))m.needsUpdate=true});
    }
    gtao.enabled=features.ao??level==='High';
    bloom.enabled=features.bloom??true;
  };
  // Low skips the composer, unless AO or bloom were switched on by hand.
  const direct=()=>level==='Low'&&!(features.ao===true)&&!(features.bloom===true);
  const api={
    // Dynamic resolution: a factor on the quality preset's pixel ratio (the caller then resizes).
    renderScale(s){renderScale=s;renderer.setPixelRatio(ratio());composer.setPixelRatio(renderer.getPixelRatio())},
    // Manual render scale (Settings → Graphics), multiplied with the dynamic one.
    baseScale(s){baseScale=s;renderer.setPixelRatio(ratio());composer.setPixelRatio(renderer.getPixelRatio())},
    features(next){Object.assign(features,next);applyFeatures()},
    get level(){return level},
    quality(next){
      level=next;
      renderer.setPixelRatio(ratio());
      smaa.enabled=level==='High';fxaa.enabled=level==='Medium';applyFeatures();
      composer.setPixelRatio(renderer.getPixelRatio());
    },
    resize(w,h){
      const ratio=renderer.getPixelRatio(),width=Math.max(1,Math.floor(w*ratio)),height=Math.max(1,Math.floor(h*ratio));
      source.setSize(width,height);composer.setSize(w,h);shader.uniforms.pixel.value.set(1/width,1/height);
      fxaa.uniforms.resolution.value.copy(shader.uniforms.pixel.value);grade.uniforms.resolution.value.set(width,height);
    },
    environment,
    render(){
      const now=performance.now();environment(api.sky,api.sunDir,now);
      grade.uniforms.time.value=now/1000;
      if(direct()){renderer.render(scene,camera);return}
      renderer.setRenderTarget(source);renderer.render(scene,camera);renderer.setRenderTarget(null);composer.render();
    }
  };
  return api;
}
