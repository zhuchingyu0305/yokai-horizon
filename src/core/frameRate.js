// Frame pacing: display refresh detection, a frame limiter on top of requestAnimationFrame,
// dynamic resolution ("Keep target FPS"), a 30 FPS cap on battery, and the F8 FPS counter.
// Gameplay never depends on this: physics runs at a fixed 60 Hz inside PlayerController and
// everything else uses the real time between rendered frames.

const RATES=[24,30,48,50,60,72,75,90,100,110,120,144,160,165,170,175,180,200,240,280,300,360];
const KEY='crownvale-fps',KEEP='crownvale-fps-keep',BATTERY='crownvale-fps-battery',COUNTER='crownvale-fps-counter';
import {device} from '../touch/device.js';
const MIN_SCALE=device.mobile?.55:.7;// phones may drop further to hold 30 FPS

const median=list=>{const s=[...list].sort((a,b)=>a-b);return s[Math.floor(s.length/2)]};
const snap=hz=>{const near=RATES.reduce((a,b)=>Math.abs(b-hz)<Math.abs(a-hz)?b:a);return Math.abs(near-hz)/near<.06?near:Math.round(hz)};

export class FramePacer{
  constructor({onScale}={}){
    this.onScale=onScale;this.listeners=new Set();
    this.display=60;this.measured=false;
    // Phones and tablets: 30 FPS with dynamic resolution by default (60 can be chosen).
    this.choice=localStorage.getItem(KEY)||(device.mobile?'30':'60');
    this.keep=localStorage.getItem(KEEP)==null?device.mobile:localStorage.getItem(KEEP)==='true';
    try{this.saver=!!JSON.parse(localStorage.getItem('crownvale-graphics'))?.saver}catch{this.saver=false}
    this.batteryCap=localStorage.getItem(BATTERY)==='true';
    this.batterySupported=typeof navigator.getBattery==='function';this.onBattery=false;
    this.acc=0;this.prev=null;this.scale=1;this.lastScaleChange=0;this.blockRaiseUntil=0;
    this.intervals=new Float32Array(120);this.work=new Float32Array(120);this.count=0;this.lastRender=null;
    this.stamps=[];
    this.counter=new FpsCounter(this);if(localStorage.getItem(COUNTER)==='true')this.counter.show(true);
    addEventListener('keydown',e=>{if(e.key==='F8'&&!e.repeat){e.preventDefault();this.counter.show(!this.counter.visible);localStorage.setItem(COUNTER,String(this.counter.visible))}});
    document.addEventListener('visibilitychange',()=>{this.prev=null;this.acc=0;this.lastRender=null;if(!document.hidden&&!this.measured)this.detect()});
    this.detect();this.watchScreen();this.watchBattery();
  }

  // ---- Display refresh rate ----
  // Median requestAnimationFrame interval over about a second, snapped to a common rate.
  detect(){
    if(this.detecting)return this.detecting;
    return this.detecting=new Promise(resolve=>{
      const deltas=[];let last=null;const start=performance.now();
      const sample=now=>{
        if(document.hidden){this.detecting=null;resolve(this.display);return}
        if(last!=null){const d=now-last;if(d>2&&d<100)deltas.push(d)}last=now;
        if(now-start<1000||deltas.length<20){requestAnimationFrame(sample);return}
        const hz=snap(1000/median(deltas));this.detecting=null;this.measured=true;
        if(hz!==this.display){this.display=hz;this.changed()}
        resolve(hz);
      };
      requestAnimationFrame(sample);
    });
  }
  // Moving the window to another monitor: re-measure. Chromium fires `change` on screen; the
  // pixel-ratio query and a cheap check of the screen's size and position cover other browsers.
  watchScreen(){
    const recheck=()=>{this.measured=false;this.detect()};
    screen.addEventListener?.('change',recheck);
    const watchRatio=()=>matchMedia(`(resolution: ${devicePixelRatio}dppx)`).addEventListener('change',()=>{recheck();watchRatio()},{once:true});watchRatio();
    const where=()=>[screen.width,screen.height,screen.availLeft,screen.availTop,devicePixelRatio].join();
    let seen=where();
    setInterval(()=>{const now=where();if(now!==seen){seen=now;recheck()}},2000);
  }
  watchBattery(){
    if(!this.batterySupported)return;
    navigator.getBattery().then(battery=>{
      const update=()=>{this.onBattery=!battery.charging;this.changed()};
      battery.addEventListener('chargingchange',update);update();
    }).catch(()=>{this.batterySupported=false;this.changed()});
  }

  // ---- Setting ----
  get options(){return [...[30,60,120].filter(rate=>rate<=this.display+1).map(String),'unlimited']}
  get shownChoice(){return this.options.includes(this.choice)?this.choice:'unlimited'}
  get target(){
    let fps=this.choice==='unlimited'?this.display:Math.min(Number(this.choice)||60,this.display);
    if((this.batteryCap&&this.onBattery)||this.saver)fps=Math.min(fps,30);
    return fps;
  }
  set(option,value){
    if(option==='choice'){this.choice=value;localStorage.setItem(KEY,value)}
    if(option==='keep'){this.keep=value;localStorage.setItem(KEEP,String(value));if(!value)this.setScale(1)}
    if(option==='battery'){this.batteryCap=value;localStorage.setItem(BATTERY,String(value))}
    if(option==='saver')this.saver=value;
    this.acc=0;this.changed();
  }
  changed(){for(const fn of this.listeners)fn()}

  // ---- Limiter ----
  // Called on every animation frame; true when this one should be rendered. Time accumulates
  // between frames and one frame interval is taken off per render, so 30 on a 60 Hz screen is
  // exactly every other refresh. Half a refresh of tolerance absorbs timestamp jitter.
  shouldRender(now){
    if(this.prev==null){this.prev=now;this.acc=0;return true}
    const delta=now-this.prev;this.prev=now;
    const target=this.target,refresh=1000/this.display;
    if(target>=this.display-.5){this.acc=0;return true}
    const interval=1000/target;
    this.acc+=delta;
    if(this.acc+refresh*.5<interval)return false;
    this.acc-=interval;
    if(this.acc>interval||this.acc<-interval)this.acc=0;// after a hitch, start counting afresh
    return true;
  }
  // After a rendered frame: its interval (ms since the previous render) and the CPU work time.
  record(now,workMs){
    const interval=this.lastRender==null?0:now-this.lastRender;this.lastRender=now;
    if(interval>0&&interval<500){const i=this.count++%120;this.intervals[i]=interval;this.work[i]=workMs}
    this.stamps.push(now);while(this.stamps.length&&now-this.stamps[0]>1000)this.stamps.shift();
    if(this.keep)this.adaptResolution(now);
    this.counter.update(now);
  }
  recent(n){const k=Math.min(n,this.count,120),out=[];for(let j=1;j<=k;j++){const i=(this.count-j)%120;out.push([this.intervals[i],this.work[i]])}return out}
  get fps(){
    if(this.stamps.length>4)return (this.stamps.length-1)*1000/(this.stamps.at(-1)-this.stamps[0]);
    const r=this.recent(10);return r.length?1000*r.length/r.reduce((a,f)=>a+f[0],0):0;// right after a pause
  }

  // ---- Dynamic resolution ----
  // Lower only on a real, sustained drop: the median of the last 30 frame intervals (single hitches
  // such as a shader compile or GC pause do not count) is over budget by 12%; then 5% steps down to
  // 70%. Recover quickly once there is headroom: +5% every 1.5 s (70% → 100% in about 9 s). If a
  // raise is followed by a drop right away, wait 6 s before trying again.
  adaptResolution(now){
    const frames=this.recent(30);if(frames.length<30)return;
    const budget=1000/this.target,avg=frames.reduce((a,f)=>a+f[0],0)/frames.length,work=frames.reduce((a,f)=>a+f[1],0)/frames.length;
    const typical=median(frames.map(f=>f[0])),since=now-this.lastScaleChange;
    if(typical>budget*1.12&&avg>budget*1.1&&since>600&&this.scale>MIN_SCALE){
      if(this.raisedAt&&now-this.raisedAt<2500)this.blockRaiseUntil=now+6000;
      this.setScale(Math.max(MIN_SCALE,this.scale-.05));
    }else if(avg<budget*1.05&&work<budget*.7&&since>1500&&this.scale<1&&now>this.blockRaiseUntil){
      this.setScale(Math.min(1,this.scale+.05));this.raisedAt=now;
    }
  }
  setScale(s){
    s=Math.round(s*100)/100;if(s===this.scale)return;
    this.scale=s;this.lastScaleChange=performance.now();this.count=0;this.onScale?.(s);
  }
}

// F8: current FPS, target, frame time, the render resolution (drawing buffer, pixel ratio and the
// render scale in use) and a small graph of recent frame times.
class FpsCounter{
  constructor(pacer){
    this.pacer=pacer;this.visible=false;this.nextText=0;
    this.el=document.createElement('div');this.el.id='fps-counter';this.el.hidden=true;
    Object.assign(this.el.style,{position:'fixed',left:'10px',bottom:'10px',zIndex:60,padding:'6px 8px 5px',background:'rgba(8,11,15,.72)',
      border:'1px solid rgba(217,183,121,.35)',borderRadius:'4px',font:'11px/1.35 ui-monospace,Menlo,monospace',color:'#e8e1d2',pointerEvents:'none',whiteSpace:'pre'});
    this.text=document.createElement('div');this.graph=document.createElement('canvas');this.graph.width=150;this.graph.height=40;
    Object.assign(this.graph.style,{display:'block',marginTop:'4px',width:'150px',height:'40px'});
    this.el.append(this.text,this.graph);document.body.append(this.el);
  }
  show(on){this.visible=on;this.el.hidden=!on}
  update(now){
    if(!this.visible)return;
    const p=this.pacer,frames=p.recent(150).reverse(),target=p.target,budget=1000/target;
    if(now>=this.nextText){
      this.nextText=now+250;const last=frames.slice(-30),ms=last.length?last.reduce((a,f)=>a+f[0],0)/last.length:0;
      const r=p.renderInfo?.();
      this.text.textContent=`${p.fps.toFixed(0).padStart(3)} FPS  target ${target}${p.onBattery&&p.batteryCap?' (battery)':''}\n${ms.toFixed(1).padStart(5)} ms  display ${p.display} Hz`+
        (r?`\nrender ${r.width}×${r.height} @${r.ratio.toFixed(2)}x  scale ${Math.round(r.scale*100)}%${p.keep?' (dynamic)':''}`:'');
    }
    const g=this.graph.getContext('2d'),w=150,h=40,max=Math.max(budget*2.2,20);
    g.clearRect(0,0,w,h);
    frames.forEach(([ms],i)=>{const bh=Math.min(h,ms/max*h);g.fillStyle=ms>budget*1.15?'#e0806a':'#8fc79a';g.fillRect(i,h-bh,1,bh)});
    const y=h-budget/max*h;g.fillStyle='#d9b779';g.fillRect(0,Math.round(y),w,1);
  }
}

// Settings → Graphics UI lives in src/ui/settingsScreen.js (options, shownChoice, set, listeners).
