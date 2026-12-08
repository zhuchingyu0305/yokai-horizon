// Design tokens for every menu and HUD control: colors, fonts, sizes, spacing, timings and the
// interface sounds. The values are written once here and exposed to CSS as custom properties
// (--ui-*), so components.css, title.css and the screen styles all read the same numbers.

export const tokens={
  color:{
    text:'#f3ebdd',          // body text, unselected items (with alpha below)
    bright:'#fffaf0',        // selected item
    dim:'#f3ebddb3',         // unselected menu item
    soft:'#f3ebdd80',        // minor item, inactive toggle side
    muted:'#b4ada1',         // notes, descriptions
    faint:'#8f8d88',         // footers, disabled
    heading:'#f6ecd8',
    gold:'#d9b779',          // markers, underlines, fills
    goldBright:'#f2cf8c',    // marker glow
    goldSoft:'#d9b77938',    // dividers
    kicker:'#cdb688',        // small caps labels
    warn:'#e8b27a',          // restart / performance notes
    bad:'#e29a85',
    good:'#a8d8af',
    shade:'#050c10',         // dimming over art or the game
    panel:'#0a171b',         // panel gradient start
    panel2:'#0d1f24',        // panel gradient end
    keycap:'#f3ebdd',
    keycapInk:'#1c2326',
  },
  font:{
    serif:"'Cormorant Garamond','Cormorant',Garamond,'Palatino Linotype',Palatino,'Book Antiqua',Georgia,serif",
    sans:"system-ui,-apple-system,'Segoe UI',sans-serif",
    mono:"ui-monospace,SFMono-Regular,Menlo,monospace",
  },
  size:{
    title:'clamp(38px,4vw,60px)',     // screen titles
    item:'clamp(21px,1.35vw + 9px,28px)', // main menu items
    row:'clamp(16px,.55vw + 11px,20px)',  // option rows
    tab:'clamp(13px,.4vw + 9px,16px)',
    body:'15px',
    note:'13px',
    kicker:'11px',
    keycap:'11px',
    marker:'7px',
  },
  space:{
    edge:'clamp(24px,8vw,150px)',   // screen side margin
    top:'clamp(24px,7vh,80px)',
    row:'clamp(9px,1.35vh,14px)',   // vertical padding of an option row
    gap:'clamp(18px,2.4vw,40px)',
  },
  time:{fast:'.15s',base:'.19s',slow:'.3s',ease:'cubic-bezier(.2,.7,.2,1)'},
  // Interface sounds: names of Soundscape methods (src/audio/soundscape.js).
  sound:{move:'uiTick',confirm:'uiChime',back:'uiBack',change:'uiStep',open:'pageTurn',error:'uiDeny'},
};

const kebab=s=>s.replace(/[A-Z]/g,c=>'-'+c.toLowerCase());
{
  const vars=[];
  for(const [group,values] of Object.entries(tokens))if(group!=='sound')for(const [k,v] of Object.entries(values))vars.push(`--ui-${group}-${kebab(k)}:${v}`);
  const style=document.createElement('style');style.dataset.tokens='';style.textContent=`:root{${vars.join(';')}}`;
  document.head.prepend(style);
}

// Sounds go through the game's Soundscape once Menus hands it over.
let audio=null,lastMove=0;
export function setUiAudio(a){audio=a}
export function uiSound(name){
  const method=tokens.sound[name]||name;
  if(name==='move'||name==='change'){const now=performance.now();if(now-lastMove<35)return;lastMove=now}
  audio?.[method]?.(name==='confirm'?false:undefined);
}
