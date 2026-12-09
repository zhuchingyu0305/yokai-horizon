// Device and input-mode detection for phones and tablets.
//
// device.mobile: a phone or tablet (primary pointer is a finger). Decides the defaults: the Mobile
//   graphics preset, 30 FPS, the rotate-your-phone screen, fullscreen on the first tap.
// input.mode: 'touch' or 'mouse', switched by what the player last used. A finger on the screen
//   shows the touch controls; a mouse move or a key press brings the computer layout back.
//   <html data-input="touch|mouse"> and <html data-device="mobile|desktop"> drive the CSS, and
//   every touch-only style is scoped under html[data-input=touch], so the computer version is
//   untouched unless someone actually touches the screen.
const root=document.documentElement;
const ua=navigator.userAgent||'';
const iPadOS=/Macintosh/.test(ua)&&navigator.maxTouchPoints>1;
const coarse=matchMedia('(pointer: coarse)').matches;
const fine=matchMedia('(any-pointer: fine)').matches;
export const device={
  touch:navigator.maxTouchPoints>0||'ontouchstart' in window,
  mobile:(coarse&&!fine&&navigator.maxTouchPoints>0)||/Android|iPhone|iPad|iPod|Mobile/i.test(ua)||iPadOS,
  iOS:/iPhone|iPad|iPod/.test(ua)||iPadOS,
  standalone:matchMedia('(display-mode: standalone)').matches||navigator.standalone===true,
};
root.dataset.device=device.mobile?'mobile':'desktop';

const listeners=new Set();
export const input={
  mode:device.mobile?'touch':'mouse',
  get touch(){return input.mode==='touch'},
  set(mode){
    if(mode===input.mode)return;
    input.mode=mode;root.dataset.input=mode;
    for(const fn of listeners)fn(mode);
  },
  onChange(fn){listeners.add(fn);return()=>listeners.delete(fn)},
};
root.dataset.input=input.mode;

// A finger switches to touch; a real mouse move (not the compatibility events phones send after
// a tap, which are not pointer events with pointerType mouse) or a key press switches back.
let mouseFrom=null;
window.addEventListener('pointerdown',e=>{if(e.pointerType==='touch'||e.pointerType==='pen')input.set('touch');else if(e.pointerType==='mouse')input.set('mouse')},{capture:true,passive:true});
window.addEventListener('pointermove',e=>{
  if(e.pointerType!=='mouse'){mouseFrom=null;return}
  if(!mouseFrom){mouseFrom={x:e.clientX,y:e.clientY};return}
  if(Math.hypot(e.clientX-mouseFrom.x,e.clientY-mouseFrom.y)>12){mouseFrom=null;input.set('mouse')}
},{capture:true,passive:true});
window.addEventListener('keydown',e=>{if(e.isTrusted&&!['Shift','Control','Alt','Meta'].includes(e.key))input.set('mouse')},{capture:true,passive:true});

export const vibrate=ms=>{try{if(input.touch&&touchPrefs.vibrate)navigator.vibrate?.(ms)}catch{}};

// Touch settings (Settings → Controls → Touch), stored together.
const KEY='crownvale-touch';
const defaults={size:1,opacity:.6,sensitivity:1,invertY:false,leftHanded:false,vibrate:true,layout:{}};
export const touchPrefs={...defaults};
try{Object.assign(touchPrefs,JSON.parse(localStorage.getItem(KEY))||{})}catch{}
const prefListeners=new Set();
export function setTouchPref(key,value){touchPrefs[key]=value;localStorage.setItem(KEY,JSON.stringify(touchPrefs));for(const fn of prefListeners)fn(key)}
export function resetTouchPrefs(){Object.assign(touchPrefs,structuredClone(defaults));localStorage.removeItem(KEY);for(const fn of prefListeners)fn('all')}
export const onTouchPref=fn=>{prefListeners.add(fn);return()=>prefListeners.delete(fn)};
