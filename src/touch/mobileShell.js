// Page-level setup for phones and tablets, loaded before the game (main.js):
//   - real viewport height (iPhone 100vh) and no page zoom, scroll, pull-to-refresh or selection
//   - "Rotate your phone" screen in portrait
//   - first tap asks for fullscreen and a landscape lock (Android; iPhone Safari has neither)
//   - web app manifest and, in production builds, an offline service worker
// Nothing here changes the computer version: everything is gated on device.mobile or touch input.
import {device,input} from './device.js';
import './touch.css';

const root=document.documentElement;

// ---- Viewport ----
const meta=document.querySelector('meta[name=viewport]');
if(meta&&device.touch)meta.content='width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover';
const setHeight=()=>root.style.setProperty('--app-h',(visualViewport?.height||innerHeight)+'px');
setHeight();addEventListener('resize',setHeight);visualViewport?.addEventListener('resize',setHeight);

// ---- Web app manifest and home-screen tags (added here so index.html stays as it is) ----
const head=(tag,attrs)=>{const n=document.createElement(tag);for(const [k,v] of Object.entries(attrs))n.setAttribute(k,v);document.head.append(n)};
head('link',{rel:'manifest',href:'manifest.webmanifest'});
head('link',{rel:'apple-touch-icon',href:'icons/icon-192.png'});
head('meta',{name:'apple-mobile-web-app-capable',content:'yes'});
head('meta',{name:'mobile-web-app-capable',content:'yes'});
head('meta',{name:'apple-mobile-web-app-status-bar-style',content:'black-translucent'});
head('meta',{name:'apple-mobile-web-app-title',content:'Yokai Horizon'});
if(import.meta.env.PROD&&'serviceWorker' in navigator)addEventListener('load',()=>navigator.serviceWorker.register('sw.js').catch(()=>{}));

// ---- Rotate your phone ----
if(device.mobile){
  const rotate=document.createElement('div');rotate.id='rotate-device';rotate.setAttribute('role','alert');
  rotate.innerHTML=`<svg viewBox="0 0 120 120" aria-hidden="true"><g class="phone"><rect x="40" y="18" width="40" height="72" rx="7"/><path d="M55 25h10"/><circle cx="60" cy="81" r="3"/></g><path class="arrow" d="M30 96a42 42 0 0 0 52 6m0 0-2-11m2 11-11 2"/></svg><strong>Rotate your phone</strong><span>Yokai Horizon plays in landscape.</span>`;
  document.body.append(rotate);
}

// ---- Fullscreen on the first tap (Android Chrome; iOS ignores it) ----
if(device.mobile&&!device.standalone){
  const goFull=e=>{
    if(e.pointerType==='mouse'||document.fullscreenElement)return;
    const el=document.documentElement,request=el.requestFullscreen||el.webkitRequestFullscreen;
    if(!request)return;
    try{
      Promise.resolve(request.call(el,{navigationUI:'hide'})).then(()=>screen.orientation?.lock?.('landscape').catch(()=>{})).catch(()=>{});
    }catch{}
    removeEventListener('pointerup',goFull,true);
  };
  addEventListener('pointerup',goFull,true);
  // Back from the app switcher without fullscreen: ask again on the next tap.
  document.addEventListener('fullscreenchange',()=>{if(!document.fullscreenElement)addEventListener('pointerup',goFull,true)});
}

// ---- No long-press menus, text selection or double-tap zoom while using touch ----
addEventListener('contextmenu',e=>{if(input.touch&&!e.target.closest?.('input,textarea'))e.preventDefault()},true);
// Double-tap zoom is off through touch-action: manipulation (touch.css), which keeps fast taps.
document.addEventListener('touchmove',e=>{if(e.touches.length>1)e.preventDefault()},{passive:false});
