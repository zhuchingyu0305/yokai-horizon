import * as T from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {FXAAShader} from 'three/addons/shaders/FXAAShader.js';

// High quality reuses the scene depth buffer for contact shade and short water reflection rays.
export function finishing(renderer,scene,camera){
  const source=new T.WebGLRenderTarget(1,1,{type:T.HalfFloatType});
  source.depthTexture=new T.DepthTexture(1,1);
  const composer=new EffectComposer(renderer);
  const shader=new ShaderPass({
    uniforms:{image:{value:null},depthMap:{value:null},invProj:{value:camera.projectionMatrixInverse},
      proj:{value:camera.projectionMatrix},cam:{value:camera.matrixWorld},pixel:{value:new T.Vector2()}},
    vertexShader:'varying vec2 uv0;void main(){uv0=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform sampler2D image,depthMap;uniform mat4 invProj,proj,cam;uniform vec2 pixel;varying vec2 uv0;
    vec3 viewAt(vec2 uv){vec4 p=invProj*vec4(uv*2.-1.,texture2D(depthMap,uv).x*2.-1.,1.);return p.xyz/p.w;}
    void main(){
      vec3 col=texture2D(image,uv0).rgb,p=viewAt(uv0);vec3 world=(cam*vec4(p,1.)).xyz;
      float shade=0.;
      if(-p.z<55.){for(int i=0;i<6;i++){float a=float(i)*1.0472;vec3 v=viewAt(uv0+vec2(cos(a),sin(a))*pixel*4.)-p;
        shade+=smoothstep(.03,.28,v.z)*(1.-smoothstep(.3,.9,length(v)));}}
      col*=1.-shade*.026;
      if(abs(world.y+.22)<.032 && col.b>col.r*1.45){
        vec3 up=normalize((vec4(0.,1.,0.,0.)*cam).xyz);
        vec3 dir=reflect(normalize(p),up);
        for(int i=1;i<=16;i++){float t=float(i);vec3 q=p+dir*(.22*t+.075*t*t);
          vec4 screen=proj*vec4(q,1.);vec2 uv=screen.xy/screen.w*.5+.5;
          if(screen.w<=0.||any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))break;
          float delta=viewAt(uv).z-q.z;
          if(delta>0.&&delta<1.2){col=mix(col,texture2D(image,uv).rgb,.20);break;}}}
      col=mix(vec3(dot(col,vec3(.21,.72,.07))),col,1.045);
      gl_FragColor=vec4(col,1.);}`
  });
  shader.uniforms.image.value=source.texture;shader.uniforms.depthMap.value=source.depthTexture;
  shader.uniforms.cam.value=camera.matrixWorld;shader.uniforms.proj.value=camera.projectionMatrix;
  shader.uniforms.invProj.value=camera.projectionMatrixInverse;
  composer.addPass(shader);
  composer.addPass(new UnrealBloomPass(new T.Vector2(1,1),.19,.32,.91));
  composer.addPass(new OutputPass());
  const fxaa=new ShaderPass(FXAAShader);composer.addPass(fxaa);
  let high=false;
  return {
    quality(level){high=level==='High';renderer.setPixelRatio(Math.min(devicePixelRatio,level==='Low'?1:1.5));renderer.shadowMap.enabled=level!=='Low';composer.setPixelRatio(renderer.getPixelRatio())},
    resize(w,h){
      const ratio=renderer.getPixelRatio(),width=Math.max(1,Math.floor(w*ratio)),height=Math.max(1,Math.floor(h*ratio));
      source.setSize(width,height);composer.setSize(w,h);shader.uniforms.pixel.value.set(1/width,1/height);fxaa.uniforms.resolution.value.copy(shader.uniforms.pixel.value);
    },
    render(){
      if(!high){renderer.render(scene,camera);return}
      renderer.setRenderTarget(source);renderer.render(scene,camera);renderer.setRenderTarget(null);composer.render();
    }
  };
}
