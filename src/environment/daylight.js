import {lampPosts} from '../data/westmere.js';
import {height} from '../terrain/region.js';
import * as T from 'three';
import {atmosphere} from '../shaders/palette.js';

export function daylight(scene,sunDirection=new T.Vector3()) {
  const sky = new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, uniforms:{time:{value:0},sunDir:{value:sunDirection},horizon:{value:new T.Color('#c5dfde')}},
    vertexShader:'varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:`varying vec3 ray;uniform float time;uniform vec3 sunDir,horizon;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    float fbm(vec2 p){float v=0.,a=.5;for(int i=0;i<5;i++){v+=a*noise(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return v;}
    void main(){vec3 d=normalize(ray);vec3 sd=normalize(sunDir);
    float day=smoothstep(-.14,.24,sd.y),dusk=1.-smoothstep(.02,.45,abs(sd.y));
    float h=max(d.y,0.);
    // Rayleigh-like falloff: deep zenith, pale optical-depth band at the horizon that matches the fog colour.
    vec3 zenith=mix(vec3(.02,.035,.09),vec3(.16,.38,.78),day);
    vec3 band=mix(horizon,vec3(1.,.66,.46),dusk*.55);
    vec3 col=mix(band,zenith,pow(smoothstep(0.,.62,h),.55));
    col=mix(col,horizon*.82,smoothstep(.0,-.25,d.y));
    float mu=max(dot(d,sd),0.);
    vec3 sunLight=mix(vec3(1.,.55,.32),vec3(1.,.93,.8),smoothstep(.05,.5,sd.y));
    col+=sunLight*(pow(mu,8.)*.22+pow(mu,64.)*.45)*day;
    col+=sunLight*3.*smoothstep(.9994,.9998,mu);
    // Two-layer clouds lit from the sun side with soft self-shadowing.
    vec2 uv=d.xz/max(.06,d.y+.1)*1.4+vec2(time*.006,time*.002);
    float cover=fbm(uv*.9),detail=fbm(uv*3.1+cover);
    float c=smoothstep(.5,.78,cover*.75+detail*.3)*smoothstep(.0,.2,d.y);
    float lit=clamp(.55+.45*(fbm(uv*.9+sd.xz*.08)-cover)*4.,0.,1.);
    vec3 cloud=mix(mix(vec3(.18,.2,.3),vec3(.62,.66,.74),day),mix(vec3(.3,.3,.42),vec3(1.,.97,.92),day),lit);
    cloud=mix(cloud,vec3(1.,.72,.55),dusk*.45*lit);cloud+=sunLight*pow(mu,12.)*.35*day;
    col=mix(col,cloud,c*.92);
    float m=max(0.,dot(d,-sd));
    col+=vec3(.8,.92,1.)*(smoothstep(.992,.994,m)+step(.996,hash(floor(d.xy*560.)))*smoothstep(.05,.38,d.y)*(1.-c))*(1.-day);
    col+=vec3(.08,.42,.30)*pow(.5+.5*sin(d.x*22.+d.z*10.+time*.06),9.)*exp(-18.*abs(d.y-.38))*(1.-day);
    gl_FragColor=vec4(col,1.);}`
  });
  const dome = new T.Mesh(new T.SphereGeometry(1,32,16),sky);
  dome.frustumCulled=false; dome.renderOrder=-100; scene.add(dome);
  const skyScene=new T.Scene();skyScene.add(new T.Mesh(dome.geometry,sky));
  const ambient=new T.HemisphereLight('#ecffff','#827eab',.6);
  const sun=new T.DirectionalLight('#ffdea0',3);
  sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:160});
  // Tight 72 m box around the player; bias against acne on the low-poly roofs and terrain.
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.03;sun.shadow.bias=-.0005;sun.shadow.radius=3;sun.shadow.blurSamples=12;
  const lightX=new T.Vector3(),lightY=new T.Vector3(),snapped=new T.Vector3(),worldUp=new T.Vector3(0,1,0);
  scene.add(ambient,sun,sun.target);
  scene.fog=new T.FogExp2('#c5dfde',.0048);
  const night=new T.Color('#364365'),dayColor=new T.Color('#c5dfde'),duskColor=new T.Color('#eab6ae');
  const skyDay=new T.Color('#e3f1fc'),skyNight=new T.Color('#839bc7'),earthDay=new T.Color('#b49b7f'),earthNight=new T.Color('#514e69');
  const lamps=[...lampPosts,[6,22],[-27,-7]].map(([x,z])=>new T.Vector3(x,height(x,z)+(z===22||x===-27?.9:1.98),z));
  const pool=Array.from({length:4},()=>{const light=new T.PointLight('#ffad62',0,10);scene.add(light);return light});
  const dawn=new T.Color('#ffc7a6'),noon=new T.Color('#ffedca'),moon=new T.Color('#b7c9ff');
  const update=(time,player,hour=9,villagers=[])=>{
    const phase=(hour-6)*Math.PI/12, dir=sky.uniforms.sunDir.value.set(Math.cos(phase),Math.sin(phase),.38).normalize();
    const light=T.MathUtils.smoothstep(dir.y,-.16,.3);
    sky.uniforms.time.value=time;
    // Follow the player in whole shadow-map texels (in the light's own frame): a box sliding by
    // fractions of a texel made every shadow edge crawl and shimmer as the player walked.
    const toLight=snapped.copy(dir).multiplyScalar(dir.y<0?-1:1);
    lightX.crossVectors(worldUp,toLight).normalize();lightY.crossVectors(toLight,lightX);
    const texel=(sun.shadow.camera.right-sun.shadow.camera.left)/sun.shadow.mapSize.x;
    const px=player.dot(lightX),py=player.dot(lightY);
    sun.target.position.copy(player).addScaledVector(lightX,Math.round(px/texel)*texel-px).addScaledVector(lightY,Math.round(py/texel)*texel-py);
    sun.position.copy(sun.target.position).addScaledVector(toLight,75);
    sun.color.copy(dawn).lerp(noon,T.MathUtils.smoothstep(dir.y,.05,.52)).lerp(moon,1-light);
    ambient.color.copy(skyNight).lerp(skyDay,light);ambient.groundColor.copy(earthNight).lerp(earthDay,light);
    sun.intensity=.25+light*2.9;ambient.intensity=.35+light*.35;scene.fog.density=.0065-light*.0017;// day .0048 (was .0055): mid-distance stays crisper
    const sources=[...lamps];for(const v of villagers)if(v.userData.lantern?.visible)sources.push(v.position.clone().add(new T.Vector3(0,1,0)));
    sources.sort((a,b)=>a.distanceToSquared(player)-b.distanceToSquared(player));
    pool.forEach((lamp,i)=>{lamp.position.copy(sources[i]);lamp.intensity=(1-light)*12});
    scene.fog.color.copy(night).lerp(dayColor,light).lerp(duskColor,.65*(1-T.MathUtils.smoothstep(Math.abs(dir.y),.02,.38)));
    sky.uniforms.horizon.value.copy(scene.fog.color);atmosphere.sunDir.value.copy(dir);atmosphere.sunTint.value.copy(sun.color);
    return 1-light;
  };
  update.skyScene=skyScene;update.sunDir=sky.uniforms.sunDir.value;
  return update;
}
