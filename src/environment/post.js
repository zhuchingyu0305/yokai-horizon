import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {GTAOPass} from 'three/addons/postprocessing/GTAOPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';

// Display-referred finish: soft S-curve, split toning, a light vignette and a faint grain (both
// were stronger and read as softness: grain .014 → .005, vignette .42 → .26).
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
      vec2 q=vUv-.5;c*=1.-dot(q,q)*.26;
      c+=(hash(vUv*resolution+fract(time)*91.7)-.5)*.005;
      gl_FragColor=vec4(clamp(c,0.,1.),1.);
    }`
};

// Contrast-adaptive sharpening (after AMD FidelityFX CAS): a 3x3 cross whose negative lobe weight
// follows local contrast, so edges and texture detail firm up without halos on flat areas or
// ringing on already-hard edges. amount 0..1 (Settings → Graphics → Sharpening, default 30%).
const SharpenShader={
  uniforms:{tDiffuse:{value:null},texel:{value:new T.Vector2(1,1)},amount:{value:.3}},
  vertexShader:'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`uniform sampler2D tDiffuse;uniform vec2 texel;uniform float amount;varying vec2 vUv;
    vec3 at(float x,float y){return texture2D(tDiffuse,vUv+vec2(x,y)*texel).rgb;}
    void main(){
      vec3 a=at(-1.,1.),b=at(0.,1.),c=at(1.,1.),d=at(-1.,0.),e=at(0.,0.),f=at(1.,0.),g=at(-1.,-1.),h=at(0.,-1.),i=at(1.,-1.);
      vec3 mn=min(min(min(d,e),min(f,b)),h);mn+=min(mn,min(min(a,c),min(g,i)));
      vec3 mx=max(max(max(d,e),max(f,b)),h);mx+=max(mx,max(max(a,c),max(g,i)));
      vec3 amp=sqrt(clamp(min(mn,2.-mx)/max(mx,1e-4),0.,1.));
      vec3 w=amp*(-1./mix(8.,5.,clamp(amount,0.,1.)));
      vec3 o=(b*w+d*w+f*w+h*w+e)/(1.+4.*w);
      gl_FragColor=vec4(clamp(mix(e,o,step(.001,amount)),0.,1.),1.);
    }`
};

// Medium and High run the full chain; Low renders straight to the screen.
// Anti-aliasing is 4x MSAA on the scene target (resolved before the post chain): geometry and
// alpha-to-coverage foliage edges are smoothed without FXAA's whole-image blur or TAA smear.
export function finishing(renderer,scene,camera){
  renderer.shadowMap.type=T.PCFShadowMap;// PCFSoft is deprecated in r184 (it fell back to PCF with a warning); radius softens PCF
  const source=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType,samples:4});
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
  // Tighter, weaker glow: a wide bloom veiled the whole frame (.22/.45/.86 → .18/.32/.9).
  const bloom=new UnrealBloomPass(new T.Vector2(1,1),.18,.32,.9);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const grade=new ShaderPass(GradeShader);composer.addPass(grade);
  const sharpen=new ShaderPass(SharpenShader);composer.addPass(sharpen);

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
  // Desktop Medium/High render at the display's pixel ratio up to 2 (Retina is native); dynamic
  // resolution and the manual render scale multiply on top.
  const ratio=()=>(level==='Mobile'?Math.min(devicePixelRatio,1.5)*.7:Math.min(devicePixelRatio,level==='Low'?1:2))*renderScale*baseScale;
  // Mobile: one smaller, cheaper shadow map and a lighter bloom.
  const shadowSize=size=>scene.traverse(o=>{if(o.isDirectionalLight&&o.castShadow&&o.shadow.mapSize.x!==size){o.shadow.mapSize.set(size,size);o.shadow.map?.dispose();o.shadow.map=null;o.shadow.blurSamples=size<2048?6:12}});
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
  // Every material the post passes own (full-screen quads, blur, AO and bloom materials), each on a
  // tiny quad in a scene of its own, for compileAsync.
  let passes=null;const passCamera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  const passScene=()=>{
    const group=new T.Scene(),quad=new T.PlaneGeometry(1,1),seen=new Set();quad.deleteAttribute('normal');// match the passes' own full-screen triangle, which has no normals (part of the shader key)
    const add=m=>{if(m?.isMaterial&&!seen.has(m)){seen.add(m);group.add(new T.Mesh(quad,m))}};
    for(const pass of composer.passes){add(pass.fsQuad?.material);for(const v of Object.values(pass))[].concat(v).forEach(add)}
    return group;
  };
  // Upload the scene's textures a few at a time between frames, so the first frame does not
  // upload them all at once. Textures already on the GPU are skipped.
  async function uploadTextures(){
    const pending=new Set();
    scene.traverse(o=>{if(!o.material)return;for(const m of [].concat(o.material))for(const v of [...Object.values(m),...Object.values(m.uniforms??{}).map(u=>u?.value)])if(v?.isTexture&&!renderer.properties.get(v).__webglTexture)pending.add(v)});
    let start=performance.now();
    for(const texture of pending){
      renderer.initTexture(texture);
      if(performance.now()-start>24){await new Promise(r=>{requestAnimationFrame(r);setTimeout(r,50)});start=performance.now()}
    }
  }
  const api={
    // Dynamic resolution: a factor on the quality preset's pixel ratio (the caller then resizes).
    renderScale(s){renderScale=s;renderer.setPixelRatio(ratio());composer.setPixelRatio(renderer.getPixelRatio())},
    // Manual render scale (Settings → Graphics), multiplied with the dynamic one.
    baseScale(s){baseScale=s;renderer.setPixelRatio(ratio());composer.setPixelRatio(renderer.getPixelRatio())},
    features(next){Object.assign(features,next);applyFeatures()},
    get level(){return level},
    sharpen(amount){sharpen.uniforms.amount.value=amount;sharpen.enabled=amount>.001},
    // F8 readout: drawing-buffer size and the share of the preset's resolution actually used.
    info(){return {width:source.width,height:source.height,ratio:renderer.getPixelRatio(),scale:renderScale*baseScale}},
    quality(next){
      level=next;
      renderer.setPixelRatio(ratio());
      applyFeatures();
      bloom.strength=level==='Mobile'?.14:.18;shadowSize(level==='Mobile'?1024:2048);
      composer.setPixelRatio(renderer.getPixelRatio());
    },
    resize(w,h){
      const ratio=renderer.getPixelRatio(),width=Math.max(1,Math.floor(w*ratio)),height=Math.max(1,Math.floor(h*ratio));
      source.setSize(width,height);composer.setSize(w,h);shader.uniforms.pixel.value.set(1/width,1/height);
      sharpen.uniforms.texel.value.copy(shader.uniforms.pixel.value);grade.uniforms.resolution.value.set(width,height);
    },
    environment,
    // Shader warm-up for the variants the frame really draws. The scene renders into `source`, which
    // makes three.js pick no tone mapping and linear output, so it must compile with that target
    // bound: compiled against the screen, every program was a different variant and the first
    // frame compiled them all again in one blocking stall (7 s on an M3 Pro). The passes' own
    // materials compile too, for both an intermediate target and the screen (the last pass).
    compileAsync(){
      // Bake the sky reflection first: materials compile with or without an environment map,
      // so compiling before it exists would leave every program to be built again on the first frame.
      environment(api.sky,api.sunDir,performance.now());
      const target=renderer.getRenderTarget(),jobs=[];
      if(direct())jobs.push(renderer.compileAsync(scene,camera));
      else{
        passes??=passScene();
        renderer.setRenderTarget(source);jobs.push(renderer.compileAsync(scene,camera),renderer.compileAsync(passes,passCamera));
        renderer.setRenderTarget(null);jobs.push(renderer.compileAsync(passes,passCamera));
        renderer.setRenderTarget(target);
      }
      return Promise.all(jobs).then(uploadTextures);
    },
    render(){
      const now=performance.now();environment(api.sky,api.sunDir,now);
      grade.uniforms.time.value=now/1000;
      if(direct()){renderer.render(scene,camera);return}
      renderer.setRenderTarget(source);renderer.render(scene,camera);renderer.setRenderTarget(null);composer.render();
    }
  };
  return api;
}
