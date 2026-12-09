import {Voices} from './Voices.js';

// Menu sounds, shared by the game's Soundscape and by the title screen before the game has loaded.
export const uiTones={
  uiTick:(v,bus)=>v.tone(bus,1318,.06,.018,{end:1250}),
  uiChime:(v,bus,soft=false)=>{
    const level=soft?.028:.042;
    for(const [i,hz] of [659,988,1319].entries())v.tone(bus,hz,.9-i*.15,level*(1-i*.25),{delay:i*.055,attack:.012});
  },
  // Menu back (a falling tick), value change (a quieter, lower tick) and refusal.
  uiBack:(v,bus)=>v.tone(bus,1046,.07,.016,{end:880}),
  uiStep:(v,bus)=>v.tone(bus,988,.04,.012,{end:940}),
  uiDeny:(v,bus)=>v.tone(bus,247,.12,.03,{end:208,type:'triangle'}),
};

// The title's own small audio context, used until the game's Soundscape takes over. It starts on
// the first key or click (browsers keep audio locked until then) at the saved effects volume.
export function earlyMenuSounds(){
  let ctx=null,v=null,bus=null;
  const level=()=>{try{const s=JSON.parse(localStorage.getItem('crownvale-audio-v1'))||{};return (s.master??1)*(s.effects??.7)}catch{return .7}};
  const unlock=()=>{
    if(!ctx){try{ctx=new AudioContext();v=new Voices(ctx);bus=ctx.createGain();bus.gain.value=level();bus.connect(ctx.destination)}catch{return}}
    if(ctx.state!=='running')ctx.resume().catch(()=>{});
  };
  for(const name of ['keydown','pointerdown','touchend'])window.addEventListener(name,unlock,true);
  const sounds={dispose(){for(const name of ['keydown','pointerdown','touchend'])window.removeEventListener(name,unlock,true);ctx?.close().catch(()=>{})}};
  for(const [name,play] of Object.entries(uiTones))sounds[name]=(...args)=>{if(v)play(v,bus,...args)};
  sounds.pageTurn=sounds.click=()=>{};
  return sounds;
}
