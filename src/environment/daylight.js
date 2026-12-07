import {lampPosts} from '../data/westmere.js';
import {height} from '../terrain/region.js';
import * as T from 'three';

export function daylight(scene,sunDirection=new T.Vector3()) {
  const sky = new T.ShaderMaterial({
    side:T.BackSide, depthWrite:false, uniforms:{time:{value:0},sunDir:{value:sunDirection}},
    vertexShader:'varying vec3 ray;void main(){ray=position;vec4 p=projectionMatrix*vec4(mat3(viewMatrix)*position,1.);gl_Position=p.xyww;}',
    fragmentShader:`varying vec3 ray;uniform float time;uniform vec3 sunDir;
    float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.545);}
    float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+1.),f.x),f.y);}
    void main(){vec3 d=normalize(ray);float day=smoothstep(-.14,.24,sunDir.y),dusk=1.-smoothstep(.02,.45,abs(sunDir.y));
    vec3 low=mix(vec3(.13,.16,.31),vec3(.82,.90,.87),day);low=mix(low,vec3(.97,.63,.58),dusk*.8);
    vec3 col=mix(low,mix(vec3(.045,.07,.19),vec3(.23,.63,.87),day),smoothstep(0.,.78,d.y));
    vec2 uv=d.xz/max(.08,d.y+.13)*2.+vec2(time*.014,0.);
    float clouds=smoothstep(.49,.66,noise(uv)*.6+noise(uv*2.2)*.3+noise(uv*5.)*.1)*smoothstep(.015,.22,d.y);
    col=mix(col,mix(vec3(.23,.25,.41),vec3(1.,.96,.87),day),clouds*.86);
    float s=max(0.,dot(d,sunDir)),m=max(0.,dot(d,-sunDir));col+=vec3(1.,.78,.48)*(pow(s,45.)*.32+smoothstep(.998,.999,s));
    col+=vec3(.8,.92,1.)*(smoothstep(.992,.994,m)+step(.996,hash(floor(d.xy*560.)))*smoothstep(.05,.38,d.y))*(1.-day);
    col+=vec3(.08,.42,.30)*pow(.5+.5*sin(d.x*22.+d.z*10.+time*.06),9.)*exp(-18.*abs(d.y-.38))*(1.-day);
    gl_FragColor=vec4(col,1.);}`
  });
  const dome = new T.Mesh(new T.SphereGeometry(1,32,16),sky);
  dome.frustumCulled=false; dome.renderOrder=-100; scene.add(dome);
  const ambient=new T.HemisphereLight('#ecffff','#827eab',1.5);
  const sun=new T.DirectionalLight('#ffdea0',2);
  sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-36,right:36,top:36,bottom:-36,near:1,far:160});
  sun.shadow.camera.updateProjectionMatrix();sun.shadow.normalBias=.035;
  scene.add(ambient,sun,sun.target);
  scene.fog=new T.FogExp2('#c5dfde',.0055);
  const night=new T.Color('#364365'),dayColor=new T.Color('#c5dfde'),duskColor=new T.Color('#eab6ae');
  const skyDay=new T.Color('#e3f1fc'),skyNight=new T.Color('#839bc7'),earthDay=new T.Color('#b49b7f'),earthNight=new T.Color('#514e69');
  const lamps=[...lampPosts,[6,22],[-27,-7]].map(([x,z])=>new T.Vector3(x,height(x,z)+(z===22||x===-27?.9:1.98),z));
  const pool=Array.from({length:4},()=>{const light=new T.PointLight('#ffad62',0,10);scene.add(light);return light});
  const dawn=new T.Color('#ffc7a6'),noon=new T.Color('#ffedca'),moon=new T.Color('#b7c9ff');
  return (time,player,hour=9,villagers=[])=>{
    const phase=(hour-6)*Math.PI/12, dir=sky.uniforms.sunDir.value.set(Math.cos(phase),Math.sin(phase),.38).normalize();
    const light=T.MathUtils.smoothstep(dir.y,-.16,.3);
    sky.uniforms.time.value=time;
    sun.target.position.copy(player);sun.position.copy(player).addScaledVector(dir,dir.y<0?-75:75);
    sun.color.copy(dawn).lerp(noon,T.MathUtils.smoothstep(dir.y,.05,.52)).lerp(moon,1-light);
    ambient.color.copy(skyNight).lerp(skyDay,light);ambient.groundColor.copy(earthNight).lerp(earthDay,light);
    sun.intensity=.40+light*1.79;ambient.intensity=.79+light*.63;scene.fog.density=.007-light*.0015;
    const sources=[...lamps];for(const v of villagers)if(v.userData.lantern?.visible)sources.push(v.position.clone().add(new T.Vector3(0,1,0)));
    sources.sort((a,b)=>a.distanceToSquared(player)-b.distanceToSquared(player));
    pool.forEach((lamp,i)=>{lamp.position.copy(sources[i]);lamp.intensity=(1-light)*12});
    scene.fog.color.copy(night).lerp(dayColor,light).lerp(duskColor,.65*(1-T.MathUtils.smoothstep(Math.abs(dir.y),.02,.38)));
    return 1-light;
  };
}
