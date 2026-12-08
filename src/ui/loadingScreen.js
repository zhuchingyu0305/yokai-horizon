import tipsData from '../data/loadingTips.json';

// Drives the #loader element in index.html: a washi-paper screen with the fox mask, a brush
// stroke that paints itself as the real loading steps finish, a little fox spirit running on its
// tip, and petals (fireflies at night). Each step is real work; its share of the stroke comes
// from how long that step took on this machine last time (stored locally), so the line moves at
// an honest pace. The visible line only ever eases forward toward the true value.
//
// Replaceable art (public/assets/art): fox_mask.png, fox_mask_blink.png, logo_lettering.png,
// blossom_corner.png (top-left corner, optional), spirit_run.png (optional sprite sheet: square
// frames in one row), regions/<region>.png (optional, fast-travel illustration).
// Everything else (paper, brush line, petals, spirit, lanterns) is drawn in code.

// Friendly words for the real steps; file names and counts are not shown.
const LABELS={
  code:'Gathering petals…',renderer:'Gathering petals…',world:'Waking the village…',save:'Waking the village…',
  textures:'Lighting the lanterns…',characters:'Calling the spirits…',extract:'Calling the spirits…',audio:'Calling the spirits…',
  shaders:'Almost there…',place:'Waking the village…',arrive:'Almost there…',travel:'Following the road…',ready:'Almost there…',
};
const DEFAULT_MS={code:700,renderer:120,world:1500,save:120,textures:250,shaders:900,characters:2500,extract:900,audio:350,travel:600,place:150,arrive:500};
const TIMINGS='yokai-load-timings';
const ART='assets/art/';
const TIP_EVERY=6000;

const el=document.querySelector('#loader');
const $=selector=>el?.querySelector(selector);
// Background tabs get no animation frames, so never wait on one for long.
const nextFrame=()=>new Promise(r=>{requestAnimationFrame(()=>r());setTimeout(r,60)});
const paint=async()=>{await nextFrame();await nextFrame()};
const wait=ms=>new Promise(r=>setTimeout(r,ms));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;

let timings={};try{timings=JSON.parse(localStorage.getItem(TIMINGS))||{}}catch{}
const tipPool=[...tipsData.tips,...tipsData.lore];

// Night in the world clock (WorldClock: open from 6:00 to 21:00).
export const nightAt=hours=>{const h=((hours%24)+24)%24;return h<6||h>=21};

// Keys pressed while the loader waits belong to it alone (registered before any game listener).
let keyWaiter=null;
const take=e=>{if(!keyWaiter)return;if(e.type==='keydown'&&['Meta','Control','Alt','Shift','Tab'].includes(e.key))return;e.preventDefault();e.stopImmediatePropagation();const done=keyWaiter;keyWaiter=null;done()};
addEventListener('keydown',take,true);addEventListener('pointerdown',take,true);

// Small seeded random so drawings stay the same between frames and resizes.
const seeded=seed=>()=>{seed=(seed*16807)%2147483647;return (seed-1)/2147483646};
const optional=src=>new Promise(resolve=>{const i=new Image();i.onload=()=>resolve(i);i.onerror=()=>resolve(null);i.src=src});
const blossomArt=optional(ART+'blossom_corner.png');
const spiritArt=optional(ART+'spirit_run.png');

class LoadingScreen{
  constructor(){
    this.target=0;this.value=0;this.plan=[];this.tipIndex=Math.floor(Math.random()*tipPool.length);
    this.night=false;this.travel=false;this.petals=[];this.dust=[];this.sparkleAt=null;this.size='';
    if(el){this.canvas=$('.fx');this.g=this.canvas.getContext('2d');this.applyVariant();this.loop()}
    blossomArt.then(img=>{this.blossomImage=img;this.size=''});spiritArt.then(img=>{this.spiritImage=img});
  }
  get visible(){return !!el&&!el.classList.contains('hidden')}

  // steps: ids of the real loading steps. Options: night (loading into night time), and for
  // fast travel or region changes: place (destination name) and region (illustration id).
  // boot: first launch, where only the title artwork shows (no loading screen).
  open(steps,{night=false,place=null,region=null,boot=false}={}){
    if(!el)return;
    this.plan=steps.map(id=>({id,weight:timings[id]??DEFAULT_MS[id]??300}));this.total=this.plan.reduce((a,s)=>a+s.weight,0)||1;
    this.target=this.value=0;this.openedAt=performance.now();this.sparkleAt=null;this.dust.length=0;
    el.classList.toggle('boot',boot);
    this.night=night;this.travel=!!place;this.applyVariant(region);
    $('.place').textContent=place||'';
    el.classList.remove('hidden','complete','awaiting','white','blinking');$('.error').hidden=true;$('.foot').hidden=false;
    this.status(LABELS[steps[0]]||'');this.setPct(0);
    if(this.travel){clearInterval(this.tipTimer);$('.tip').textContent=''}else this.startTips();
    this.loop();
  }
  applyVariant(region){
    el.classList.toggle('night',this.night);el.classList.toggle('travel',this.travel);
    el.style.setProperty('--paper-tile',`url(${paperTile(this.night)})`);
    const mask=$('.emblem .mask'),blink=$('.emblem .blink');
    mask.src=ART+'fox_mask.png';blink.src=ART+'fox_mask_blink.png';
    if(region)optional(`${ART}regions/${region}.png`).then(img=>{if(img&&this.travel){mask.src=img.src;blink.src=img.src}});
    this.petals=Array.from({length:reduced?0:this.night?18:16},()=>this.petal(true));
    this.size='';
  }
  status(text){if(el)$('.status').textContent=text}
  setPct(v){$('.pct').textContent=Math.floor(v*100)+'%'}

  // ---- Steps (the real loading work) ----
  advance(fraction){
    const step=this.plan[this.current];if(!step)return;
    const before=this.plan.slice(0,this.current).reduce((a,s)=>a+s.weight,0);
    this.target=Math.max(this.target,Math.min(1,(before+step.weight*Math.max(0,Math.min(1,fraction)))/this.total));
  }
  // Starts a step (ending the previous one). Returns report(fraction).
  async begin(id){
    this.end();
    this.current=this.plan.findIndex(s=>s.id===id);this.stepId=id;this.started=performance.now();
    this.status(LABELS[id]||'');this.advance(0);await paint();
    return fraction=>this.advance(fraction);
  }
  end(){
    if(this.started==null)return;
    const ms=performance.now()-this.started,id=this.stepId;this.started=null;
    timings[id]=Math.round(timings[id]?timings[id]*.5+ms*.5:ms);try{localStorage.setItem(TIMINGS,JSON.stringify(timings))}catch{}
    this.advance(1);
  }
  // Runs one step. `work(report)` may call report(fraction) as it goes.
  async step(id,work){const report=await this.begin(id);const result=await work(report);this.end();return result}

  // The stroke completes with a sparkle, the fox mask blinks, then (first launch) "Press any
  // key", then a fade through white into the title or the game.
  async finish({pressKey=false,beforeClose=null}={}){
    this.end();this.target=1;this.status(LABELS.ready);el?.classList.add('complete');
    if(!el){beforeClose?.();return}
    if(el.classList.contains('boot')){beforeClose?.();this.close();setTimeout(()=>el.classList.remove('boot'),800);return}
    const minimum=this.travel?1300:800,shownFor=performance.now()-this.openedAt;
    if(shownFor<minimum)await wait(minimum-shownFor);// never shorter than a flash
    const until=performance.now()+1200;while(this.value<.999&&performance.now()<until)await wait(30);
    this.value=1;this.sparkleAt=performance.now();
    await wait(260);el.classList.add('blinking');await wait(170);el.classList.remove('blinking');await wait(380);
    if(pressKey){el.classList.add('awaiting');await this.waitForKey();el.classList.remove('awaiting')}
    beforeClose?.();
    el.classList.add('white');await wait(450);
    this.close();
    setTimeout(()=>el.classList.remove('white'),800);
  }
  waitForKey(){
    return new Promise(resolve=>{
      keyWaiter=resolve;
      const pad=()=>{if(!keyWaiter)return;const g=[...(navigator.getGamepads?.()||[])].find(Boolean);if(g?.buttons.some(b=>b.pressed)){keyWaiter=null;resolve();return}requestAnimationFrame(pad)};pad();
    });
  }
  close(){if(!el)return;el.classList.add('hidden');clearInterval(this.tipTimer)}
  // A short loading screen for fast travel and region changes. Continues automatically.
  async goTo(place,{region=null,night=false,work=async()=>{}}={}){
    this.open(['travel'],{place,region,night});
    await this.step('travel',work);
    await this.finish();
  }
  startTips(){
    clearInterval(this.tipTimer);const tip=$('.tip');
    const show=()=>{tip.classList.add('out');setTimeout(()=>{tip.textContent=tipPool[this.tipIndex++%tipPool.length];tip.classList.remove('out')},600)};
    tip.textContent=tipPool[this.tipIndex++%tipPool.length];this.tipTimer=setInterval(show,TIP_EVERY);
  }
  // A failed step: explain, offer Retry (and optionally a way past it). Resolves with the choice.
  fail(error,{retry=()=>location.reload(),skipLabel=null}={}){
    console.error(error);
    if(!el){return Promise.resolve('retry')}
    el.classList.remove('hidden','awaiting','white');clearInterval(this.tipTimer);
    const box=$('.error');box.hidden=false;box.replaceChildren();
    const title=document.createElement('strong');title.textContent='Something went astray';
    const text=document.createElement('p');text.style.margin='0';text.textContent='A file could not be loaded. Check your connection, then try again.';
    const code=document.createElement('code');code.textContent=String(error?.message||error);
    box.append(title,text,code);
    return new Promise(resolve=>{
      const again=document.createElement('button');again.textContent='Retry';again.onclick=()=>{resolve('retry');retry()};box.append(again);
      if(skipLabel){const skip=document.createElement('button');skip.className='quiet';skip.textContent=skipLabel;skip.onclick=()=>{box.hidden=true;resolve('skip')};box.append(skip)}
      // Text items like every menu: hover and arrow keys move the same highlight (focus).
      const items=[...box.querySelectorAll('button')];
      for(const b of items)b.onpointermove=()=>{if(document.activeElement!==b)b.focus()};
      box.onkeydown=e=>{const k=e.key.toLowerCase(),d=['arrowleft','a','arrowup','w'].includes(k)?-1:['arrowright','d','arrowdown','s'].includes(k)?1:0;
        if(d){e.preventDefault();items[(items.indexOf(document.activeElement)+d+items.length)%items.length]?.focus()}};
      again.focus();
    });
  }
  // Earlier versions painted a frame of the title behind the loader; the loader has its own art now.
  rememberArt(){}

  // ---- Drawing ----
  petal(anywhere){
    const W=innerWidth,H=innerHeight;
    return this.night
      ? {x:Math.random()*W,y:H*(.25+Math.random()*.75),phase:Math.random()*6,speed:.3+Math.random()*.5,r:1.2+Math.random()*1.6}
      : {x:anywhere?Math.random()*W:-20-Math.random()*60,y:anywhere?Math.random()*H:Math.random()*H*.7-40,vx:10+Math.random()*16,vy:6+Math.random()*9,
         spin:Math.random()*6,spinRate:(Math.random()-.5)*1.6,phase:Math.random()*6,r:3+Math.random()*3,a:.35+Math.random()*.35};
  }
  loop(){
    if(this.looping||!el)return;this.looping=true;let last=performance.now();
    const tick=now=>{
      if(!this.visible){this.looping=false;return}
      const dt=Math.min(.1,(now-last)/1000);last=now;
      const before=this.value;
      this.value=Math.min(this.target,this.value+Math.max(.0015,(this.target-this.value)*(1-Math.exp(-dt*5))));// eases forward only
      this.speed=(this.speed||0)*.85+((this.value-before)/Math.max(dt,.001))*.15;
      this.setPct(this.value);if(!el.classList.contains('boot'))this.draw(now/1000,dt);requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }
  layout(){
    const c=this.canvas,ratio=Math.min(devicePixelRatio||1,2),W=c.clientWidth,H=c.clientHeight;
    const key=[W,H,ratio,this.night,!!this.blossomImage].join();
    if(key===this.size)return this.dims;
    this.size=key;c.width=Math.round(W*ratio);c.height=Math.round(H*ratio);
    const narrow=W<650,x0=W*(narrow?.12:.25),x1=W*(narrow?.88:.75),y=H*.76;
    this.dims={W,H,ratio,x0,x1,y,L:x1-x0};
    this.stroke=brushStroke(x1-x0,ratio,this.night?'#e9dfc9':'#3d4f7c');
    const s=Math.min(W,H)*(narrow?.36:.44);
    this.corner=this.night?lanternCorner(s,ratio):blossomCorner(s,ratio,this.blossomImage);this.cornerSize=s;
    return this.dims;
  }
  draw(t,dt){
    const {W,H,ratio,x0,x1,y,L}=this.layout(),g=this.g;
    g.setTransform(ratio,0,0,ratio,0,0);g.clearRect(0,0,W,H);
    // Corners: blossom branches by day, hanging lanterns by night.
    const s=this.cornerSize;
    g.drawImage(this.corner.canvas,0,0,s,s);
    g.save();g.translate(W,H);g.rotate(Math.PI);g.drawImage(this.corner.canvas,0,0,s,s);g.restore();
    if(this.night)for(const [lx,ly] of this.corner.lights){
      for(const [px,py] of [[lx,ly],[W-lx,H-ly]]){
        const f=.8+.2*Math.sin(t*7+px)*Math.sin(t*3.1+py),r=s*.16*f,grad=g.createRadialGradient(px,py,0,px,py,r);
        grad.addColorStop(0,'rgba(255,196,110,.38)');grad.addColorStop(1,'rgba(255,170,80,0)');g.fillStyle=grad;g.fillRect(px-r,py-r,r*2,r*2);
      }
    }
    // Drifting petals (fireflies at night).
    for(let i=0;i<this.petals.length;i++){
      const p=this.petals[i];
      if(this.night){
        const x=p.x+Math.sin(t*p.speed+p.phase)*26,yy=p.y+Math.sin(t*p.speed*1.4+p.phase*2)*18,tw=.45+.55*Math.max(0,Math.sin(t*1.5+p.phase*3));
        const grad=g.createRadialGradient(x,yy,0,x,yy,p.r*5);grad.addColorStop(0,`rgba(255,240,170,${.85*tw})`);grad.addColorStop(.3,`rgba(230,255,150,${.25*tw})`);grad.addColorStop(1,'rgba(230,255,150,0)');
        g.fillStyle=grad;g.fillRect(x-p.r*5,yy-p.r*5,p.r*10,p.r*10);continue;
      }
      p.x+=p.vx*dt;p.y+=p.vy*dt+Math.sin(t*.8+p.phase)*8*dt;p.spin+=p.spinRate*dt;
      if(p.x>W+30||p.y>H+30){this.petals[i]=this.petal(false);continue}
      drawPetal(g,p.x,p.y,p.r,p.spin,p.a);
    }
    // The brush stroke, painted up to the current progress.
    const reveal=Math.max(0,Math.min(1,this.value))*L,st=this.stroke;
    if(reveal>.5){
      g.drawImage(st.canvas,0,0,Math.min(st.canvas.width,(reveal+2)*ratio),st.canvas.height,x0-2,y-st.mid,reveal+2,st.canvas.height/ratio);
      const tip=st.at(reveal);g.fillStyle=st.color;g.globalAlpha=.9;g.beginPath();g.ellipse(x0+reveal,y-st.mid+tip.y,2.2,tip.w*.95,0,0,Math.PI*2);g.fill();g.globalAlpha=1;
    }
    const tipX=x0+reveal,tipY=y-st.mid+st.at(reveal).y;
    // Petals (sparks at night) falling off the tip while it moves.
    const running=!reduced&&this.speed>.004&&this.value<.999;
    if(running&&Math.random()<dt*9)this.dust.push({x:tipX-2,y:tipY,vx:-14+Math.random()*18,vy:-8+Math.random()*10,spin:Math.random()*6,life:0,max:1.6+Math.random()*1.2,r:2+Math.random()*1.6});
    for(let i=this.dust.length-1;i>=0;i--){const d=this.dust[i];d.life+=dt;if(d.life>d.max){this.dust.splice(i,1);continue}
      d.vy+=26*dt;d.vx*=1-.6*dt;d.x+=d.vx*dt;d.y+=d.vy*dt;d.spin+=3*dt;const a=1-d.life/d.max;
      if(this.night){g.fillStyle=`rgba(255,214,140,${.8*a})`;g.beginPath();g.arc(d.x,d.y,d.r*.55,0,Math.PI*2);g.fill()}else drawPetal(g,d.x,d.y,d.r,d.spin,.75*a)}
    // The fox spirit on the tip.
    this.drawSpirit(g,tipX,tipY-16,t,running);
    // Sparkle when the stroke completes.
    if(this.sparkleAt!=null){
      const k=(performance.now()-this.sparkleAt)/900;
      if(k<1){const e=Math.sin(Math.PI*k),r=18*e,sx=x1+4,sy=y;
        g.save();g.globalCompositeOperation=this.night?'lighter':'source-over';
        g.strokeStyle=this.night?`rgba(255,236,190,${e})`:`rgba(217,170,90,${e})`;g.lineWidth=1.4;g.beginPath();
        g.moveTo(sx-r,sy);g.lineTo(sx+r,sy);g.moveTo(sx,sy-r);g.lineTo(sx,sy+r);g.moveTo(sx-r*.45,sy-r*.45);g.lineTo(sx+r*.45,sy+r*.45);g.moveTo(sx-r*.45,sy+r*.45);g.lineTo(sx+r*.45,sy-r*.45);g.stroke();
        const glow=g.createRadialGradient(sx,sy,0,sx,sy,r*1.4);glow.addColorStop(0,`rgba(255,240,200,${.8*e})`);glow.addColorStop(1,'rgba(255,240,200,0)');g.fillStyle=glow;g.fillRect(sx-r*1.4,sy-r*1.4,r*2.8,r*2.8);
        g.restore()}
    }
  }
  // An original little kitsune wisp: round white body, pointed ears, a flickering flame tail.
  drawSpirit(g,x,y,t,running){
    const bounce=running?Math.abs(Math.sin(t*11))*5:(1+Math.sin(t*2.6))*1.4,squash=running?1+.07*Math.cos(t*22):1+.03*Math.sin(t*2.6),cy=y-bounce;
    if(this.spiritImage){
      const img=this.spiritImage,frames=Math.max(1,Math.round(img.width/img.height)),f=running?Math.floor(t*12)%frames:0,sz=34;
      g.drawImage(img,f*img.height,0,img.height,img.height,x-sz/2,cy-sz/2,sz,sz);return;
    }
    g.save();g.translate(x,y);g.scale(1.35,1.35);g.translate(-x,-y);
    // Flame tail streaming behind (left).
    for(let i=2;i>=0;i--){
      const tx=x-9-i*6.5,ty=cy+1-i*2.6+Math.sin(t*9+i*1.7)*1.6,r=6.2-i*1.5+Math.sin(t*13+i)*.6;
      const grad=g.createRadialGradient(tx,ty,0,tx,ty,r*1.8);
      grad.addColorStop(0,this.night?'rgba(255,240,205,.95)':'rgba(255,255,255,.95)');grad.addColorStop(.45,this.night?'rgba(255,190,110,.55)':'rgba(170,210,255,.55)');grad.addColorStop(1,'rgba(170,210,255,0)');
      g.fillStyle=grad;g.beginPath();g.ellipse(tx,ty,r*1.8,r*1.2,-.25,0,Math.PI*2);g.fill();
    }
    // Soft glow and body.
    const glow=g.createRadialGradient(x,cy,0,x,cy,20);glow.addColorStop(0,'rgba(255,255,255,.55)');glow.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=glow;g.fillRect(x-20,cy-20,40,40);
    g.fillStyle='#fffdf8';g.strokeStyle='rgba(61,79,124,.35)';g.lineWidth=1;
    g.beginPath();g.moveTo(x-6,cy-4);g.lineTo(x-4,cy-14);g.lineTo(x+.5,cy-7);g.moveTo(x+1.5,cy-7);g.lineTo(x+7,cy-14);g.lineTo(x+8,cy-3.5);g.fill();g.stroke();
    g.beginPath();g.ellipse(x,cy,9*squash,8/squash,0,0,Math.PI*2);g.fill();g.stroke();
    g.fillStyle='#f2a8b2';g.beginPath();g.moveTo(x-5,cy-6);g.lineTo(x-4,cy-11);g.lineTo(x-1.5,cy-7);g.fill();g.beginPath();g.moveTo(x+3,cy-7);g.lineTo(x+6.4,cy-11.5);g.lineTo(x+6.6,cy-5.5);g.fill();
    // Face (looking ahead, to the right): happy closed eyes, a blush and a red forehead mark.
    g.strokeStyle='#3d4f7c';g.lineWidth=1.2;g.lineCap='round';
    for(const ex of [x+1.5,x+6]){g.beginPath();g.arc(ex,cy-.5,1.5,Math.PI*1.1,Math.PI*1.9);g.stroke()}
    g.fillStyle='rgba(240,140,155,.6)';g.beginPath();g.arc(x+7.4,cy+2.4,1.5,0,Math.PI*2);g.fill();
    g.fillStyle='#cc2e3a';g.beginPath();g.arc(x+3.6,cy-4.6,.9,0,Math.PI*2);g.fill();
    // Little feet.
    if(running){g.fillStyle='#fffdf8';const k=Math.sin(t*22);g.beginPath();g.ellipse(x-3+k*2,cy+8,2,1.4,0,0,Math.PI*2);g.ellipse(x+3-k*2,cy+8,2,1.4,0,0,Math.PI*2);g.fill()}
    g.restore();
  }
}

function drawPetal(g,x,y,r,spin,a){
  g.save();g.translate(x,y);g.rotate(spin);g.scale(1,.55+.35*Math.sin(spin*1.3));
  g.fillStyle=`rgba(242,176,192,${a})`;g.beginPath();g.moveTo(-r,0);g.quadraticCurveTo(-r*.2,-r*.9,r,-r*.15);g.lineTo(r*.75,.1*r);g.lineTo(r,r*.2);g.quadraticCurveTo(-r*.2,r*.9,-r,0);g.fill();
  g.restore();
}

// Washi paper: fibers and specks on a tile (the paper colour comes from CSS underneath).
const tiles={};
function paperTile(night){
  if(tiles[night])return tiles[night];
  const c=document.createElement('canvas');c.width=c.height=512;const g=c.getContext('2d'),rand=seeded(night?7:3);
  for(let i=0;i<2600;i++){const v=rand();g.fillStyle=night?`rgba(190,200,240,${.02+v*.04})`:`rgba(120,92,64,${.015+v*.035})`;g.fillRect(rand()*512,rand()*512,1+rand()*1.4,1+rand()*1.4)}
  for(let i=0;i<260;i++){
    const x=rand()*512,y=rand()*512,len=8+rand()*42,ang=rand()*Math.PI*2,bend=(rand()-.5)*.8,light=rand()<.55;
    g.strokeStyle=night?(light?`rgba(205,215,255,${.05+rand()*.06})`:`rgba(0,0,20,${.08+rand()*.08})`):(light?`rgba(255,255,255,${.35+rand()*.35})`:`rgba(140,110,80,${.06+rand()*.08})`);
    g.lineWidth=.5+rand()*.7;g.beginPath();g.moveTo(x,y);
    g.quadraticCurveTo(x+Math.cos(ang+bend)*len*.5,y+Math.sin(ang+bend)*len*.5,x+Math.cos(ang)*len,y+Math.sin(ang)*len);g.stroke();
  }
  return tiles[night]=c.toDataURL('image/png');
}

// The brush stroke for the progress line, drawn once per size: bristle lines across a body that
// presses in thick, thins toward the end and breaks up at the edges like a dry brush.
function brushStroke(L,ratio,color){
  const mid=20,c=document.createElement('canvas');c.width=Math.ceil((L+8)*ratio);c.height=Math.ceil(mid*2*ratio);
  const g=c.getContext('2d');g.scale(ratio,ratio);const rand=seeded(11);
  const width=x=>{const u=x/L;return 1.2+2.6*Math.min(1,u*16)*(1-.4*u)+.35*Math.sin(u*11+1)};
  const wob=x=>Math.sin(x*.011+.7)*1.5+Math.sin(x*.043)*.45-(x/L)*1.4;
  g.fillStyle=color;g.globalAlpha=.82;g.beginPath();
  for(let x=0;x<=L;x+=2)g.lineTo(x+2,mid+wob(x)-width(x)*.62);
  for(let x=L;x>=0;x-=2)g.lineTo(x+2,mid+wob(x)+width(x)*.62);
  g.fill();
  g.strokeStyle=color;g.lineWidth=.8;
  const bristles=24;
  for(let b=0;b<=bristles;b++){
    const t=-1+2*b/bristles,edge=Math.abs(t)>.62,seed=rand()*100;
    g.globalAlpha=.35+.5*(1-Math.abs(t))*rand();g.beginPath();let pen=false;
    for(let x=0;x<=L;x+=2.5){
      const gap=edge&&Math.sin(x*.07+seed)*Math.sin(x*.023+seed*2)>.25-.5*(x/L);
      const py=mid+wob(x)+t*width(x);
      if(gap){pen=false;continue}
      if(!pen){g.moveTo(x+2,py);pen=true}else g.lineTo(x+2,py);
    }
    g.stroke();
  }
  g.globalAlpha=1;
  return {canvas:c,mid,color,at:x=>({y:mid+wob(x),w:width(x)})};
}

// Faded cherry branch for the top-left corner (rotated for bottom-right).
function blossomCorner(s,ratio,image){
  const c=document.createElement('canvas');c.width=c.height=Math.ceil(s*ratio);const g=c.getContext('2d');g.scale(ratio,ratio);
  if(image){g.globalAlpha=.85;g.drawImage(image,0,0,s,s);return {canvas:c}}
  const rand=seeded(5),flowers=[];
  const branch=(x,y,ang,len,w,depth)=>{
    let px=x,py=y;const steps=16;
    g.strokeStyle='rgba(107,84,68,.42)';g.lineCap='round';
    for(let i=1;i<=steps;i++){
      const k=i/steps,nx=x+Math.cos(ang+Math.sin(k*3+depth)*.18)*len*k,ny=y+Math.sin(ang+Math.sin(k*3+depth)*.18)*len*k;
      g.lineWidth=Math.max(.6,w*(1-k*.7));g.beginPath();g.moveTo(px,py);g.lineTo(nx,ny);g.stroke();
      if(depth>0&&rand()<.22&&k>.2&&k<.85)branch(nx,ny,ang+(rand()<.5?-1:1)*(.45+rand()*.5),len*(.32+rand()*.25),w*.55,depth-1);
      if(k>.25)for(let f=0;f<(rand()<.6?2:1);f++)if(rand()<.75)flowers.push([nx+(rand()-.5)*20,ny+(rand()-.5)*18,4.5+rand()*5,rand()]);
      px=nx;py=ny;
    }
    flowers.push([px,py,5+rand()*4,rand()],[px+6,py+4,4+rand()*3,rand()]);
  };
  branch(-s*.05,s*.08,.32,s*.95,5,2);branch(s*.02,-s*.04,.95,s*.55,3.5,1);
  for(const [x,y,r,v] of flowers){
    if(v<.25){g.fillStyle='rgba(232,140,165,.55)';g.beginPath();g.ellipse(x,y,r*.45,r*.6,v*6,0,Math.PI*2);g.fill();continue}
    g.fillStyle=`rgba(244,${178+v*20|0},${192+v*12|0},${.45+v*.25})`;
    for(let p=0;p<5;p++){const a=p/5*Math.PI*2+v*6;g.beginPath();g.ellipse(x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.55,r*.55,r*.38,a,0,Math.PI*2);g.fill()}
    g.fillStyle='rgba(214,110,130,.6)';g.beginPath();g.arc(x,y,r*.18,0,Math.PI*2);g.fill();
  }
  fadeEdges(g,s);
  return {canvas:c};
}

// Soft fade toward the inner edges, so a branch never ends at the edge of its square.
function fadeEdges(g,s){
  g.globalCompositeOperation='destination-in';
  const fade=g.createRadialGradient(0,0,s*.55,0,0,s);fade.addColorStop(0,'#000');fade.addColorStop(1,'rgba(0,0,0,0)');
  g.fillStyle=fade;g.fillRect(0,0,s,s);g.globalCompositeOperation='source-over';
}

// Night corners: a dark branch with paper lanterns; their glow is drawn live (it flickers).
function lanternCorner(s,ratio){
  const c=document.createElement('canvas');c.width=c.height=Math.ceil(s*ratio);const g=c.getContext('2d');g.scale(ratio,ratio);
  g.strokeStyle='rgba(8,10,24,.6)';g.lineCap='round';
  g.lineWidth=5;g.beginPath();g.moveTo(-10,s*.12);g.quadraticCurveTo(s*.45,s*.02,s*.92,s*.2);g.stroke();
  g.lineWidth=2.5;g.beginPath();g.moveTo(s*.5,s*.07);g.quadraticCurveTo(s*.62,s*.18,s*.7,s*.3);g.stroke();
  const lights=[];
  for(const [x,len,r] of [[s*.24,s*.26,s*.055],[s*.56,s*.4,s*.045]]){
    const top=s*.06+x*.12;g.strokeStyle='rgba(200,190,170,.35)';g.lineWidth=1;g.beginPath();g.moveTo(x,top);g.lineTo(x,top+len-r);g.stroke();
    const cy=top+len;
    const body=g.createRadialGradient(x,cy,0,x,cy,r*1.3);body.addColorStop(0,'#ffd99a');body.addColorStop(.6,'#e8803f');body.addColorStop(1,'#a8402a');
    g.fillStyle=body;g.beginPath();g.ellipse(x,cy,r,r*1.25,0,0,Math.PI*2);g.fill();
    g.strokeStyle='rgba(120,40,20,.45)';g.lineWidth=.8;for(const k of [-.5,0,.5]){g.beginPath();g.ellipse(x,cy,r*Math.abs(k)+.5,r*1.22,0,0,Math.PI*2);g.stroke()}
    g.fillStyle='#2a1a1a';g.fillRect(x-r*.45,cy-r*1.35,r*.9,r*.2);g.fillRect(x-r*.45,cy+r*1.15,r*.9,r*.2);
    lights.push([x,cy]);
  }
  return {canvas:c,lights};
}

export const loadingScreen=new LoadingScreen();
