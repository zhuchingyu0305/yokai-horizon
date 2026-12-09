// Animated title artwork, drawn with WebGL (one textured quad per layer) plus a 2D canvas for
// particles. Two modes:
//  - Layered: transparent PNGs in /assets/art/title/ (sky.png … logo.png, all the same full-frame
//    size and composition), with optional grayscale masks (white = moves). Every layer gets
//    parallax; masked parts sway, ripple, wag or flicker.
//  - Flat: only public/assets/art/title_background.jpg. Effects that work with fixed regions of
//    the painting (water, sky, light, logo shine, particles); no character or tree animation.
// Motion levels: 'full', 'light' (fewer particles, no shader effects) and 'off' (still image).
// Positions below are in image space (0..1, y down) and match the current artwork.

const ORDER=['sky','sun','clouds','castle_mountains','village_river','torii','tree_left','blossoms_right','ana','dog','cat','logo'];
const DEPTH={sky:0,sun:.04,clouds:.1,castle_mountains:.2,village_river:.35,torii:.5,tree_left:.85,blossoms_right:.8,ana:.9,dog:1,cat:1,logo:.45,flat:.45};
const KIND={sky:1,sun:2,clouds:3,castle_mountains:0,village_river:4,torii:0,tree_left:5,blossoms_right:6,ana:7,dog:8,cat:9,logo:10,flat:11};
const MASKS={village_river:['water_mask','lanterns_mask'],tree_left:['tree_branches_mask'],ana:['ana_hair_mask','ana_skirt_mask'],dog:['dog_tail_mask'],cat:['cat_tail_mask']};
const BLINK={ana:'ana_blink',dog:'dog_blink',cat:'cat_blink'};
const FLAT='assets/art/title_background.jpg';

const files=import.meta.glob('/assets/art/title/*.{png,webp}',{eager:true,query:'?url',import:'default'});
const url={};for(const [path,href] of Object.entries(files))url[path.split('/').pop().replace(/\.\w+$/,'')]=href;
const layers=ORDER.filter(name=>url[name]);
const layered=layers.length>=2;
const extras=layered?layers.flatMap(name=>[...(MASKS[name]||[]),BLINK[name]]).filter(name=>name&&url[name]):[];
// Everything the title shows, for the loading screen to fetch before the title appears.
export const titleArt={layered,urls:layered?[...layers,...extras].map(name=>url[name]):[FLAT]};

// Anchors in the painting (fractions of the frame): sun behind the torii, fox mask over the lettering.
const SUN=[.414,.333],FOX=[.506,.493],BELL=[.912,.928],LOGO=[.5,.56];
const SMOKE=[];// the painting has no visible chimneys
const PARALLAX_PX=12;
// Slow, irregular gusts shared by the shader, the petals and the wind sound.
export const gustAt=t=>Math.max(.2,.62+.3*Math.sin(t*.37)+.13*Math.sin(t*1.13)+.22*Math.sin(t*.071)*Math.sin(t*.53));

const VERTEX=`attribute vec2 pos;varying vec2 screen;void main(){screen=vec2(pos.x*.5+.5,.5-pos.y*.5);gl_Position=vec4(pos,0.,1.);}`;
const FRAGMENT=`precision mediump float;
uniform sampler2D img,mask,alt;
uniform float kind,t,gust,fx,aspect,hasMask,useAlt,fade,shine,act,scale;
uniform vec2 offset;
varying vec2 screen;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y);}
float region(vec2 p,vec2 c,vec2 r){return 1.-smoothstep(.55,1.,length((p-c)/r));}
bool is(float k){return abs(kind-k)<.5;}
void main(){
  vec2 p=(screen-.5)/scale+.5-offset;
  vec4 m=hasMask>.5?texture2D(mask,clamp(p,0.,1.)):vec4(0.);
  bool isFlat=is(11.);
  float logo=region(p,vec2(${LOGO[0]},${LOGO[1]}),vec2(.21,.17));
  float water=0.,lamps=0.,sky=0.;
  if(isFlat){
    // No river or lit lamps in this painting: only the open sky moves (not the castle or the girl's hair).
    float castle=region(p,vec2(.836,.33),vec2(.06,.1)),girl=region(p,vec2(.23,.32),vec2(.09,.2));
    sky=smoothstep(.34,.25,p.y)*(1.-castle)*(1.-girl);
  }else if(is(1.))sky=1.;
  else if(is(4.)){water=m.r;lamps=m.g;}
  vec2 off=vec2(0.);
  if(fx>.5){
    if(isFlat){// clouds drift inside the open sky
      off.x+=sky*.005*(noise(vec2(p.x*2.5-t*.035,p.y*7.))-.5);
      off.y+=sky*.002*(noise(vec2(p.x*3.-t*.03,p.y*5.+3.))-.5);
    }
    if(is(3.))off.x+=.012*sin(t*.013)+.003*(noise(vec2(p.y*6.,t*.04))-.5);
    off+=water*vec2(.0022*sin(p.y*240.+t*1.8)*noise(p*38.+vec2(t*.25,0.)),.0007*sin(p.x*95.+t*1.4));
    if(is(5.)){off.x+=m.r*gust*(.0042*sin(t*.85+p.y*9.)+.0015*sin(t*2.1+p.x*23.));off.y+=m.r*gust*.0016*sin(t*1.05+p.x*13.);}
    if(is(6.))off.x+=smoothstep(1.,.8,p.x)*gust*.0024*sin(t*1.25+p.y*16.);
    if(is(7.)){off.x+=m.r*gust*.0024*sin(t*1.15+p.y*22.);off.x+=m.g*gust*.0016*sin(t*1.45+p.y*30.+1.);}
    if(is(8.))off.x+=m.r*act*.006*sin(t*15.);
    if(is(9.))off+=m.r*vec2(.0045*sin(t*.85),.003*sin(t*.85+1.4));
  }
  vec2 q=clamp(p+off,0.,1.);
  vec4 c=useAlt>.5?texture2D(alt,q):texture2D(img,q);
  vec3 col=c.rgb;float a=c.a;
  if(fx>.5){
    col*=1.+sky*vec3(.025*sin(t*.05),.012*sin(t*.05+2.),-.02*sin(t*.05));
    vec2 d=(p-vec2(${SUN[0]},${SUN[1]}))*vec2(aspect,1.);float r=length(d),ang=atan(d.y,d.x);
    if(isFlat||is(1.)){
      float glow=exp(-r*10.)*(.16+.07*sin(t*.7));
      float rays=pow(.5+.5*sin(ang*13.+t*.12),7.)*exp(-r*3.2)*(.075+.03*sin(t*.45))*(isFlat?1.-logo:1.);
      col+=vec3(1.,.84,.58)*(glow+rays)*a;
    }
    if(is(2.))col*=1.+.1*sin(t*.7);
    float sunline=exp(-abs(p.x-${SUN[0]}-(p.y-${SUN[1]})*.35)*9.);
    float glint=pow(noise(p*vec2(210.,70.)+vec2(t*.55,-t*.18)),16.)*water;
    col+=vec3(1.,.86,.64)*glint*(1.1+1.4*sunline)*a;
    col*=1.+lamps*(.06+.08*noise(vec2(t*5.,p.x*40.)));
    // Shine sweeping across the logo lettering.
    float band=exp(-pow((p.x+(p.y-${LOGO[1]})*.45-shine)*13.,2.));
    float lum=dot(c.rgb,vec3(.3,.59,.11));
    float ink=isFlat?logo*smoothstep(.0,.07,c.b-c.r)*smoothstep(.55,.3,lum):(is(10.)?1.:0.);
    col+=vec3(1.,.95,.86)*band*.6*ink*a;
  }
  if(is(10.)){col*=fade;a*=fade;}
  gl_FragColor=vec4(col,a);
}`;

const load=src=>new Promise(resolve=>{if(!src)return resolve(null);const image=new Image();image.decoding='async';image.onload=()=>resolve(image);image.onerror=()=>resolve(null);image.src=src});
const rand=(a,b)=>a+(b-a)*Math.random();

export function createTitleScene(frame,flatImage){
  const scene={webgl:false,level:'full',degraded:false,cam:{x:0,y:0},scale:1.025,started:performance.now()/1000,shownAt:null};
  const fxCanvas=document.createElement('canvas');fxCanvas.className='title-fx';fxCanvas.setAttribute('aria-hidden','true');
  const particles=new Particles(fxCanvas);
  scene.ready=(async()=>{
    let parts;
    if(layered){
      const [images,maskImages,alts]=await Promise.all([
        Promise.all(layers.map(name=>load(url[name]))),
        Promise.all(layers.map(name=>Promise.all((MASKS[name]||[]).map(m=>load(url[m]))))),
        Promise.all(layers.map(name=>load(url[BLINK[name]]))),
      ]);
      parts=layers.map((name,i)=>({name,image:images[i],masks:maskImages[i],alt:alts[i]})).filter(p=>p.image);
      if(!parts.length)return false;
    }else{
      if(!flatImage)return false;
      // decode() resolves once the image is downloaded and decoded, even inside a hidden container;
      // waiting on 'load' alone can miss an event that already fired and leave the title empty.
      if(!(flatImage.complete&&flatImage.naturalWidth))await flatImage.decode().catch(()=>flatImage.naturalWidth?null:new Promise(r=>{
        flatImage.addEventListener('load',r,{once:true});flatImage.addEventListener('error',r,{once:true});setTimeout(r,8000)}));
      if(!flatImage.naturalWidth)return false;
      parts=[{name:'flat',image:flatImage,masks:[],alt:null}];
    }
    scene.parts=parts;scene.aspect=parts[0].image.naturalWidth/parts[0].image.naturalHeight;
    scene.gl=setupGL(frame,parts,scene.aspect);scene.webgl=!!scene.gl;
    if(!scene.gl&&layered)frame.prepend(composeStill(parts));// no WebGL: a still composite of the layers
    frame.append(fxCanvas);
    return true;
  })();

  scene.setLevel=level=>{scene.level=level;particles.setLevel(scene.effectiveLevel());scene.drawn=false};
  scene.effectiveLevel=()=>scene.level==='full'&&scene.degraded?'light':scene.level;
  // Called when the title first becomes visible: the logo fades in and a shine sweeps across it.
  scene.begin=()=>{scene.shownAt=performance.now()/1000;particles.begin()};
  scene.tick=(dt,pointer)=>{
    if(!scene.parts)return;
    const level=scene.effectiveLevel(),moving=level!=='off',t=performance.now()/1000-scene.started;
    if(level==='full'&&dt>0){// drop to light effects for this session if the machine can't keep up
      scene.slow=(scene.slow||0)+(dt>1/32?dt:-dt*.5);scene.slow=Math.max(0,scene.slow);
      if(scene.slow>4){scene.degraded=true;particles.setLevel('light')}
    }
    const target=moving&&pointer?{x:pointer.x/innerWidth*2-1,y:pointer.y/innerHeight*2-1}:{x:0,y:0};
    const k=1-Math.exp(-dt*2.2);scene.cam.x+=(target.x-scene.cam.x)*k;scene.cam.y+=(target.y-scene.cam.y)*k;
    scene.scale=moving?1.025+.01*(1-Math.cos(t*Math.PI/20)):1.025;// 2% breathing zoom, 20 s each way
    const w=frame.clientWidth||1,h=frame.clientHeight||1;
    const cam={x:-scene.cam.x*PARALLAX_PX/w,y:-scene.cam.y*PARALLAX_PX/h,scale:scene.scale};
    const since=scene.shownAt==null?-1:performance.now()/1000-scene.shownAt;
    const state={t:moving?t:0,gust:moving?gustAt(t):.6,cam,fx:level==='full'&&!!scene.gl,since,level};
    if(scene.gl&&(moving||!scene.drawn||scene.gl.resized())){scene.gl.render(state);scene.drawn=true}
    if(!scene.gl)frame.style.transform=moving?`translate(${cam.x*w*DEPTH.flat}px,${cam.y*h*DEPTH.flat}px) scale(${scene.scale})`:'';
    particles.tick(moving?dt:0,state);
  };
  return scene;
}

function setupGL(frame,parts,aspect){
  const canvas=document.createElement('canvas');canvas.className='title-living';canvas.setAttribute('aria-hidden','true');
  const gl=canvas.getContext('webgl',{alpha:false,antialias:false,premultipliedAlpha:true,powerPreference:'low-power'});
  if(!gl)return null;
  const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(s));return s};
  const program=gl.createProgram();
  try{gl.attachShader(program,shader(gl.VERTEX_SHADER,VERTEX));gl.attachShader(program,shader(gl.FRAGMENT_SHADER,FRAGMENT));gl.linkProgram(program);
    if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program))}
  catch(error){console.warn('Title animation unavailable:',error);return null}
  gl.useProgram(program);
  const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
  const pos=gl.getAttribLocation(program,'pos');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true);
  const texture=source=>{
    const tex=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,tex);
    for(const [k,v] of [[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,k,v);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);return tex;
  };
  // Up to three grayscale masks of one layer packed into the R, G and B channels.
  const packMasks=(masks,size)=>{
    if(!masks.some(Boolean))return null;
    const c=document.createElement('canvas');c.width=size.naturalWidth;c.height=size.naturalHeight;const g=c.getContext('2d');
    const out=g.createImageData(c.width,c.height);
    masks.forEach((mask,channel)=>{if(!mask)return;g.clearRect(0,0,c.width,c.height);g.drawImage(mask,0,0,c.width,c.height);
      const data=g.getImageData(0,0,c.width,c.height).data;for(let i=0;i<data.length;i+=4)out.data[i+channel]=data[i]*data[i+3]/255});
    for(let i=3;i<out.data.length;i+=4)out.data[i]=255;
    g.putImageData(out,0,0);return c;
  };
  const blank=texture(new ImageData(1,1));
  const layers=parts.map(p=>{const mask=packMasks(p.masks,p.image);return {name:p.name,kind:KIND[p.name],depth:DEPTH[p.name]??.5,
    img:texture(p.image),mask:mask?texture(mask):blank,hasMask:!!mask,alt:p.alt?texture(p.alt):blank}});
  const u={};for(const name of ['img','mask','alt','kind','t','gust','fx','aspect','hasMask','useAlt','fade','shine','act','scale','offset'])u[name]=gl.getUniformLocation(program,name);
  gl.uniform1i(u.img,0);gl.uniform1i(u.mask,1);gl.uniform1i(u.alt,2);gl.uniform1f(u.aspect,aspect);
  gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
  frame.append(canvas);
  const blinks={ana:{next:3},dog:{next:5},cat:{next:7}},wag={on:0,next:6};
  let lastT=0,sized='';
  const size=()=>{const ratio=Math.min(devicePixelRatio||1,1.25);return [Math.round(canvas.clientWidth*ratio),Math.round(canvas.clientHeight*ratio)]};
  return {
    canvas,
    resized(){const [w,h]=size();return w+'x'+h!==sized},
    render({t,gust,cam,fx,since}){
      const [w,h]=size();if(!w||!h)return;
      if(w+'x'+h!==sized){canvas.width=w;canvas.height=h;gl.viewport(0,0,w,h);sized=w+'x'+h}
      const dt=Math.max(0,t-lastT);lastT=t;
      for(const [name,b] of Object.entries(blinks)){b.next-=dt;if(b.next<-.13)b.next=name==='ana'?rand(3,7):rand(4,10)}
      wag.next-=dt;if(wag.next<0){wag.on=1.6;wag.next=rand(6,12)}wag.on=Math.max(0,wag.on-dt);
      const shine=since<0?-1:since<.8?-1:-.4+(since-.8)*.9;// sweeps once, left to right, after the fade-in
      gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);
      gl.uniform1f(u.t,t);gl.uniform1f(u.gust,gust);gl.uniform1f(u.fx,fx?1:0);gl.uniform1f(u.scale,cam.scale);
      gl.uniform1f(u.shine,shine);gl.uniform1f(u.fade,since<0?0:Math.min(1,since/1.4));
      for(const layer of layers){
        const breathe=layer.name==='ana'&&fx?Math.sin(t*Math.PI/2)/(2*720):0;// ~1 px up and down every 4 s
        gl.uniform2f(u.offset,cam.x*layer.depth,cam.y*layer.depth+breathe);
        gl.uniform1f(u.kind,layer.kind);gl.uniform1f(u.hasMask,layer.hasMask?1:0);
        gl.uniform1f(u.useAlt,fx&&blinks[layer.name]&&blinks[layer.name].next<0&&layer.alt!==blank?1:0);
        gl.uniform1f(u.act,layer.name==='dog'?Math.sin(Math.min(1,wag.on/1.6)*Math.PI):0);
        if(layer.kind===KIND.logo&&!layered)gl.uniform1f(u.fade,1);
        gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,layer.img);
        gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,layer.mask);
        gl.activeTexture(gl.TEXTURE2);gl.bindTexture(gl.TEXTURE_2D,layer.alt);
        gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
      }
    },
  };
}

function composeStill(parts){
  const c=document.createElement('canvas');c.className='title-living';c.width=parts[0].image.naturalWidth;c.height=parts[0].image.naturalHeight;
  const g=c.getContext('2d');for(const p of parts)g.drawImage(p.image,0,0,c.width,c.height);return c;
}

// Petals from the trees (some close to the camera, big and soft), fireflies near the ground,
// chimney smoke, birds crossing the sky, the sun's lens glow, the fox mask's glow and the
// sparkle on the cat's bell. Drawn in image space with the same camera as the layers.
class Particles{
  constructor(canvas){
    this.canvas=canvas;this.g=canvas.getContext('2d');this.level='full';
    this.petals=[];this.near=[];this.motes=[];this.smoke=[];this.birds=[];
    this.nextBirds=rand(6,10);this.nextFox=rand(4,7);this.fox=0;this.nextBell=rand(2,5);this.bell=0;this.smokeClock=0;
  }
  begin(){this.nextFox=rand(2.5,4)}
  setLevel(level){
    this.level=level;const full=level==='full';
    this.petalCount=level==='off'?0:full?42:14;this.nearCount=full?3:0;this.moteCount=level==='off'?0:full?22:7;
    this.petals.length=Math.min(this.petals.length,this.petalCount);this.motes.length=Math.min(this.motes.length,this.moteCount);
    if(!full){this.near.length=0;this.smoke.length=0}
    while(this.petals.length<this.petalCount)this.petals.push(this.petal(true));
    while(this.motes.length<this.moteCount)this.motes.push(this.mote());
    this.canvas.classList.toggle('on',level!=='off');
  }
  petal(anywhere){
    const fromRight=Math.random()<.22;
    const [x,y]=anywhere?[rand(-.05,1),rand(0,1)]:fromRight?[rand(.84,.98),rand(.45,.7)]:Math.random()<.6?[rand(0,.1),rand(.52,.72)]:[rand(-.08,0),rand(.1,.6)];
    return {x,y,depth:rand(.6,1),r:rand(2.6,5.2),vx:rand(.6,1.4),vy:rand(.012,.03),spin:rand(0,6),spinRate:rand(-2,2),phase:rand(0,6),alpha:rand(.55,.9)};
  }
  nearPetal(){return {x:rand(-.25,-.1),y:rand(-.1,.55),depth:1.6,r:rand(15,26),vx:rand(1.6,2.4),vy:rand(.03,.06),spin:rand(0,6),spinRate:rand(-1.2,1.2),phase:rand(0,6),alpha:rand(.22,.35)}}
  mote(){return {x:rand(0,1),y:rand(.62,.97),depth:rand(.7,1),r:rand(1,2.2),phase:rand(0,6),speed:rand(.3,.7),glow:rand(.4,1)}}
  tick(dt,{t,gust,cam,since,level}){
    const c=this.canvas,ratio=Math.min(devicePixelRatio||1,1.5),w=Math.round(c.clientWidth*ratio),h=Math.round(c.clientHeight*ratio);
    if(!w||!h)return;
    if(c.width!==w||c.height!==h){c.width=w;c.height=h}
    const g=this.g;g.clearRect(0,0,w,h);if(level==='off')return;
    const X=(u,d)=>((u-.5+cam.x*d)*cam.scale+.5)*w,Y=(v,d)=>((v-.5+cam.y*d)*cam.scale+.5)*h,px=w/1280;
    const full=level==='full',wind=gust;

    // Chimney smoke: thin, slow, bending with the wind.
    if(full){
      this.smokeClock-=dt;if(this.smokeClock<0){this.smokeClock=.32;for(const [x,y] of SMOKE)this.smoke.push({x:x+rand(-.002,.002),y,age:0,life:rand(5,7.5)})}
      g.save();
      for(let i=this.smoke.length-1;i>=0;i--){const s=this.smoke[i];s.age+=dt;if(s.age>s.life){this.smoke.splice(i,1);continue}
        s.y-=.011*dt;s.x+=(.003+.006*wind)*dt*(s.age/s.life+.2);
        const k=s.age/s.life,r=(2+9*k)*px,a=.11*Math.sin(Math.PI*Math.min(1,k*1.3))*(1-k);
        const x=X(s.x,.35),y=Y(s.y,.35),grad=g.createRadialGradient(x,y,0,x,y,r);
        grad.addColorStop(0,`rgba(238,228,226,${a})`);grad.addColorStop(1,'rgba(238,228,226,0)');g.fillStyle=grad;g.fillRect(x-r,y-r,r*2,r*2)}
      g.restore();
    }

    // Birds: a small flock every 20–40 s, high and far away.
    this.nextBirds-=dt;
    if(this.nextBirds<0){this.nextBirds=rand(20,40);const dir=Math.random()<.5?1:-1,y=rand(.03,.1),n=2+Math.floor(Math.random()*4),speed=rand(.032,.045);
      for(let i=0;i<n;i++)this.birds.push({x:dir>0?-.04-i*rand(.015,.03):1.04+i*rand(.015,.03),y:y+rand(-.018,.018),dir,speed:speed*rand(.95,1.05),flap:rand(4,6),phase:rand(0,6),s:rand(3.5,6)})}
    g.save();g.lineWidth=Math.max(1,1.2*px);g.lineCap='round';g.strokeStyle='rgba(70,48,58,.55)';
    for(let i=this.birds.length-1;i>=0;i--){const b=this.birds[i];b.x+=b.dir*b.speed*dt;b.y+=Math.sin(t*.8+b.phase)*.002*dt;
      if(b.x<-.1||b.x>1.1){this.birds.splice(i,1);continue}
      const x=X(b.x,.12),y=Y(b.y,.12),s=b.s*px,f=s*.55*Math.sin(t*b.flap+b.phase);
      g.beginPath();g.moveTo(x-s,y-f);g.quadraticCurveTo(x-s*.4,y-s*.15,x,y);g.quadraticCurveTo(x+s*.4,y-s*.15,x+s,y-f);g.stroke()}
    g.restore();

    // Fireflies and light motes near the ground.
    g.save();g.globalCompositeOperation='lighter';
    for(const m of this.motes){
      const x=X(m.x+.012*Math.sin(t*m.speed+m.phase),m.depth),y=Y(m.y+.01*Math.sin(t*m.speed*1.3+m.phase*2),m.depth);
      const r=m.r*px*1.4,tw=.5+.5*Math.sin(t*1.6+m.phase*3),grad=g.createRadialGradient(x,y,0,x,y,r*4);
      grad.addColorStop(0,`rgba(255,236,180,${.7*m.glow*tw})`);grad.addColorStop(.35,`rgba(255,210,140,${.2*m.glow*tw})`);grad.addColorStop(1,'rgba(255,210,140,0)');
      g.fillStyle=grad;g.fillRect(x-r*4,y-r*4,r*8,r*8);
    }
    g.restore();

    // Petals.
    const drift=(p,i,list,spawn)=>{
      p.x+=(.012+.03*wind)*p.vx*dt;p.y+=p.vy*dt+Math.sin(t*.9+p.phase)*.004*dt;p.spin+=p.spinRate*dt*(.6+wind*.6);
      if(p.x>1.12||p.y>1.1){list[i]=spawn()}
    };
    for(let i=0;i<this.petals.length;i++){const p=this.petals[i];drift(p,i,this.petals,()=>this.petal(false));
      const x=X(p.x,p.depth),y=Y(p.y,p.depth),r=p.r*px*1.25;
      g.save();g.translate(x,y);g.rotate(p.spin);g.scale(1,.5+.38*Math.sin(p.spin*1.3));
      g.fillStyle=`rgba(248,192,204,${p.alpha})`;g.beginPath();g.ellipse(0,0,r,r*.62,0,0,Math.PI*2);g.fill();
      g.fillStyle=`rgba(255,226,232,${p.alpha*.6})`;g.beginPath();g.ellipse(-r*.25,-r*.12,r*.45,r*.25,0,0,Math.PI*2);g.fill();g.restore()}
    if(full){
      if(this.near.length<this.nearCount&&Math.random()<dt*.12)this.near.push(this.nearPetal());
      for(let i=this.near.length-1;i>=0;i--){const p=this.near[i];drift(p,i,this.near,()=>null);if(!this.near[i]){this.near.splice(i,1);continue}
        const x=X(p.x,p.depth),y=Y(p.y,p.depth),r=p.r*px;
        g.save();g.translate(x,y);g.rotate(p.spin);g.scale(1,.55+.35*Math.sin(p.spin*1.3));
        const grad=g.createRadialGradient(0,0,0,0,0,r);grad.addColorStop(0,`rgba(250,200,212,${p.alpha})`);grad.addColorStop(.55,`rgba(248,190,204,${p.alpha*.7})`);grad.addColorStop(1,'rgba(248,190,204,0)');
        g.fillStyle=grad;g.beginPath();g.ellipse(0,0,r,r*.7,0,0,Math.PI*2);g.fill();g.restore()}
    }

    // Light: lens glow from the sun, the fox mask's glow, the bell's sparkle.
    g.save();g.globalCompositeOperation='lighter';
    const sx=X(SUN[0],.04),sy=Y(SUN[1],.04),pulse=.85+.15*Math.sin(t*.7);
    const halo=g.createRadialGradient(sx,sy,0,sx,sy,170*px);halo.addColorStop(0,`rgba(255,236,200,${.22*pulse})`);halo.addColorStop(.4,`rgba(255,200,140,${.07*pulse})`);halo.addColorStop(1,'rgba(255,190,130,0)');
    g.fillStyle=halo;g.fillRect(sx-170*px,sy-170*px,340*px,340*px);
    if(full)for(const [f,r,a,col] of [[.55,22,.05,'255,220,170'],[1.2,38,.035,'210,190,255'],[1.55,14,.05,'255,200,160']]){
      const gx=sx+(w/2-sx)*f*2,gy=sy+(h/2-sy)*f*2,grad=g.createRadialGradient(gx,gy,0,gx,gy,r*px);
      grad.addColorStop(0,`rgba(${col},${a*pulse})`);grad.addColorStop(.7,`rgba(${col},${a*.5*pulse})`);grad.addColorStop(1,`rgba(${col},0)`);
      g.fillStyle=grad;g.beginPath();g.arc(gx,gy,r*px,0,Math.PI*2);g.fill()}
    if(since>=0){
      this.nextFox-=dt;if(this.nextFox<0){this.fox=2.6;this.nextFox=rand(9,15)}
      if(this.fox>0){this.fox-=dt;const e=Math.max(0,Math.sin(Math.PI*Math.min(1,1-this.fox/2.6))),fx=X(FOX[0],.45),fy=Y(FOX[1],.45),r=62*px;
        const grad=g.createRadialGradient(fx,fy,0,fx,fy,r);grad.addColorStop(0,`rgba(255,240,215,${.32*e})`);grad.addColorStop(.5,`rgba(255,214,160,${.12*e})`);grad.addColorStop(1,'rgba(255,214,160,0)');
        g.fillStyle=grad;g.fillRect(fx-r,fy-r,r*2,r*2)}
    }
    // The bell sparkle belongs to the cat in the layered art; the flat painting has no bell.
    if(layered){this.nextBell-=dt;if(this.nextBell<0){this.bell=.7;this.nextBell=rand(3,6)}}
    if(this.bell>0){this.bell-=dt;const e=Math.max(0,Math.sin(Math.PI*Math.min(1,1-this.bell/.7))),bx=X(BELL[0]-.004,1),by=Y(BELL[1]-.008,1),s=11*px*e;
      g.strokeStyle=`rgba(255,248,220,${.9*e})`;g.lineWidth=Math.max(1,1.1*px);g.beginPath();g.moveTo(bx-s,by);g.lineTo(bx+s,by);g.moveTo(bx,by-s);g.lineTo(bx,by+s);g.stroke();
      const grad=g.createRadialGradient(bx,by,0,bx,by,s*.8);grad.addColorStop(0,`rgba(255,250,230,${.8*e})`);grad.addColorStop(1,'rgba(255,250,230,0)');g.fillStyle=grad;g.fillRect(bx-s,by-s,s*2,s*2)}
    g.restore();
  }
}
