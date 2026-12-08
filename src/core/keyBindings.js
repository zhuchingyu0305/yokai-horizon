// Rebindable keys. The game reads keys by their default names (e.key, lower case), so a binding
// is a translation in front of everything else: while playing, pressing the bound key is
// re-dispatched as the action's default key, and a default key that was moved to another action
// is translated (or swallowed). Menus keep their own fixed keys.
// This module must load before any other keyboard listener (main.js imports it first).
const KEY='crownvale-keys';
export const actions=[
  {id:'forward',label:'Move forward',key:'w',group:'Movement'},
  {id:'back',label:'Move back',key:'s',group:'Movement'},
  {id:'left',label:'Move left',key:'a',group:'Movement'},
  {id:'right',label:'Move right',key:'d',group:'Movement'},
  {id:'jump',label:'Jump · glide',key:' ',group:'Movement'},
  {id:'sprint',label:'Sprint',key:'shift',group:'Movement'},
  {id:'dash',label:'Dash',key:'q',group:'Movement'},
  {id:'walk',label:'Walk (hold)',key:'x',group:'Movement'},
  {id:'jog',label:'Jog (hold)',key:'z',group:'Movement'},
  {id:'climb',label:'Grip a wall · character (tap)',key:'c',group:'Movement'},
  {id:'attack',label:'Sword attack',key:'e',group:'Combat'},
  {id:'heavy',label:'Heavy attack',key:'r',group:'Combat'},
  {id:'interact',label:'Interact · hold to collect',key:'f',group:'World'},
  {id:'path',label:'Show quest path',key:'v',group:'World'},
  {id:'quests',label:'Quest log',key:'l',group:'Menus'},
  {id:'bag',label:'Field pack',key:'i',group:'Menus'},
  {id:'map',label:'Map',key:'m',group:'Menus'},
];
// Keys a binding may not take (menus, function keys and food slots stay fixed).
export const reserved=new Set(['escape','tab','enter','f1','f2','f3','f4','f5','f6','f7','f8','f9','f10','f11','f12','1','2','3','4','meta','control','alt','capslock']);

let bound={};
try{bound=JSON.parse(localStorage.getItem(KEY))||{}}catch{}
let toDefault=new Map(),unbound=new Set();
function rebuild(){
  toDefault=new Map();unbound=new Set();
  for(const a of actions){const k=bound[a.id]??a.key;if(k!==a.key){toDefault.set(k,a.key);unbound.add(a.key)}}
  for(const k of toDefault.keys())unbound.delete(k);
}
rebuild();

export const keyFor=id=>bound[id]??actions.find(a=>a.id===id)?.key;
export const isDefault=()=>actions.every(a=>keyFor(a.id)===a.key);
// Assign key to action; the action that had it takes this one's old key (swap).
export function bind(id,key){
  const old=keyFor(id),other=actions.find(a=>a.id!==id&&keyFor(a.id)===key);
  if(other)bound[other.id]=old;bound[id]=key;
  for(const a of actions)if(bound[a.id]===a.key)delete bound[a.id];
  localStorage.setItem(KEY,JSON.stringify(bound));rebuild();return other;
}
export function resetBindings(){bound={};localStorage.removeItem(KEY);rebuild()}

// Only while playing; set by Menus.
export const keyContext={playing:()=>false};
const synthetic=new WeakSet();
function translate(e){
  if(synthetic.has(e)||!keyContext.playing()||e.ctrlKey||e.metaKey)return;
  const k=e.key.toLowerCase();
  const to=toDefault.get(k);
  if(to===undefined&&!unbound.has(k))return;
  e.preventDefault();e.stopImmediatePropagation();
  if(to===undefined)return;// moved away and nothing else uses it
  const copy=new KeyboardEvent(e.type,{key:to==='shift'?'Shift':to,code:e.code,repeat:e.repeat,shiftKey:to==='shift'?e.type==='keydown':e.shiftKey,altKey:e.altKey,bubbles:true,cancelable:true});
  synthetic.add(copy);(e.target||window).dispatchEvent(copy);
}
window.addEventListener('keydown',translate,true);
window.addEventListener('keyup',translate,true);
