// Shared game-style controls. Everything is text, thin lines and soft light: no boxes, no browser
// form widgets. The only rounded shapes are the keycaps in key hints.
//
//   MenuItem      big text item (title / pause look): brighter, diamond, underline, slide, sound
//   OptionRow     label left, control right; the selected row gets a light band and the marker
//   Selector      ‹ Medium ›  with position dots
//   Slider        thin line, round knob, gold fill, value on the right
//   Toggle        Off / On text with a sliding underline
//   Tabs          text tabs, sliding underline, Q / E hints
//   KeyHints      bottom-right keycap bar (each hint is also clickable)
//   confirmDialog dimmed screen, centered question, Yes / No items
//   Navigator     keyboard, mouse and gamepad selection over any list of the above
//   screenFrame   full-screen layout: title, tabs, rows, description pane, hints
import './components.css';
import {tokens,uiSound,setUiAudio} from './tokens.js';
export {tokens,uiSound,setUiAudio};

export const el=(tag,cls,text)=>{const n=document.createElement(tag);if(cls)n.className=cls;if(text!=null)n.textContent=text;return n};
const quietButton=(cls,text)=>{const b=el('button',cls,text);b.type='button';b.dataset.quiet='';return b};

// ---- Key names and keycaps ----
const NAMES={' ':'Space',space:'Space',arrowup:'↑',arrowdown:'↓',arrowleft:'←',arrowright:'→',escape:'Esc',enter:'Enter',shift:'Shift',control:'Ctrl',alt:'Alt',meta:'⌘',tab:'Tab',backspace:'Backspace'};
export function keyName(key){const k=String(key).toLowerCase();return NAMES[k]??(k.length===1?k.toUpperCase():key[0].toUpperCase()+key.slice(1))}
export function keycap(label,cls=''){const k=el('kbd','ui-key '+cls,label);if(label.length>2)k.classList.add('wide');return k}

// ---- Pointer movement: hover only selects once the pointer has really moved. Browsers send
// synthetic moves at the same spot when content appears under a resting cursor. ----
let lastPointer=null,movedAt=0;
window.addEventListener('pointermove',e=>{
  if(lastPointer&&Math.hypot(e.clientX-lastPointer.x,e.clientY-lastPointer.y)>=3)movedAt=performance.now();
  lastPointer={x:e.clientX,y:e.clientY};
},{capture:true,passive:true});

// ---- MenuItem: the title-menu item. ----
export function MenuItem({label,sub,minor=false,onActivate,disabled=false}){
  const b=quietButton('title-item ui-menu-item'+(minor?' minor':''));
  const text=el('span','label',label);b.append(text);
  if(sub!==undefined){const s=el('small','',sub||'');if(!sub)s.setAttribute('aria-hidden','true');b.append(s)}
  const item={el:b,label,disabled,
    select(on){b.classList.toggle('selected',on);b.setAttribute('aria-current',on?'true':'false')},
    activate(){if(item.disabled)return;b.classList.add('chosen');setTimeout(()=>b.classList.remove('chosen'),260);onActivate?.()},
    setDisabled(v){item.disabled=v;b.classList.toggle('disabled',v);b.setAttribute('aria-disabled',String(v))},
  };
  item.setDisabled(disabled);return item;
}

// ---- Selector ----
export function Selector({options,value,onChange,wrap=true,label}){
  const root=el('span','ui-selector');
  const prev=quietButton('ui-arrow prev','‹'),next=quietButton('ui-arrow next','›');
  prev.setAttribute('aria-label','Previous');next.setAttribute('aria-label','Next');
  const mid=el('span','ui-sel-value'),text=el('span','ui-sel-text'),dots=el('span','ui-dots');mid.append(text,dots);
  root.append(prev,mid,next);if(label)root.setAttribute('aria-label',label);root.setAttribute('role','spinbutton');
  const api={el:root,options:[],value,
    setOptions(list){api.options=list.map(o=>Array.isArray(o)?{value:o[0],label:o[1]}:typeof o==='object'?o:{value:o,label:String(o)});dots.replaceChildren(...api.options.filter(o=>!o.hidden).map(()=>el('i')));api.set(api.value,true)},
    index(){return api.options.findIndex(o=>o.value===api.value)},
    set(v,silent=false,dir=0){
      api.value=v;const i=api.index(),o=api.options[i];
      text.textContent=o?o.label:String(v??'');root.setAttribute('aria-valuetext',text.textContent);
      const visible=api.options.filter(o=>!o.hidden);
      [...dots.children].forEach((d,k)=>d.classList.toggle('on',visible[k]===o));
      dots.hidden=visible.length<2||visible.length>9;
      const choices=api.options.filter(o=>!o.hidden&&!o.disabled),at=choices.indexOf(o);
      prev.classList.toggle('off',!wrap&&at<=0);next.classList.toggle('off',!wrap&&at>=choices.length-1);
      if(dir){text.classList.remove('from-l','from-r');void text.offsetWidth;text.classList.add(dir<0?'from-l':'from-r')}
      if(!silent)onChange?.(v);
    },
    adjust(dir){
      const choices=api.options.filter(o=>!o.hidden&&!o.disabled);if(!choices.length)return false;
      let at=choices.findIndex(o=>o.value===api.value);if(at<0)at=dir>0?-1:choices.length;
      let to=at+dir;if(wrap)to=(to+choices.length)%choices.length;else if(to<0||to>=choices.length){uiSound('error');return false}
      if(choices[to].value===api.value)return false;
      uiSound('change');api.set(choices[to].value,false,dir);return true;
    },
    activate(){return api.adjust(1)},
  };
  prev.onclick=e=>{e.stopPropagation();api.adjust(-1)};next.onclick=e=>{e.stopPropagation();api.adjust(1)};
  api.setOptions(options);return api;
}

// ---- Slider ----
export function Slider({min=0,max=1,step=.05,value,format=v=>Math.round(v*100)+'%',onChange,label}){
  const root=el('span','ui-slider'),track=el('span','ui-track'),fill=el('i','ui-fill'),knob=el('i','ui-knob'),out=el('output','ui-value');
  track.append(fill,knob);root.append(track,out);root.setAttribute('role','slider');if(label)root.setAttribute('aria-label',label);
  root.setAttribute('aria-valuemin',min);root.setAttribute('aria-valuemax',max);
  const clamp=v=>Math.min(max,Math.max(min,Math.round((v-min)/step)*step+min));
  const api={el:root,value:clamp(value),
    set(v,silent=false){
      v=clamp(Number(v));const changed=v!==api.value;api.value=v;
      const f=(v-min)/(max-min||1);root.style.setProperty('--f',f);
      out.textContent=format(v);root.setAttribute('aria-valuenow',v);root.setAttribute('aria-valuetext',out.textContent);
      if(!silent&&changed)onChange?.(v);return changed;
    },
    adjust(dir,coarse=false){const before=api.value;api.set(api.value+dir*step*(coarse?5:1));if(api.value!==before)uiSound('change');else uiSound('error');return api.value!==before},
    activate(){return false},
  };
  const fromX=x=>{const r=track.getBoundingClientRect();return min+(max-min)*Math.min(1,Math.max(0,(x-r.left)/r.width))};
  root.onpointerdown=e=>{
    if(e.button!==0)return;e.preventDefault();e.stopPropagation();root.setPointerCapture(e.pointerId);root.classList.add('drag');
    if(api.set(fromX(e.clientX)))uiSound('change');
    root.onpointermove=m=>{if(api.set(fromX(m.clientX)))uiSound('change')};
    root.onpointerup=root.onpointercancel=()=>{root.onpointermove=null;root.classList.remove('drag')};
  };
  root.onclick=e=>e.stopPropagation();
  api.set(api.value,true);return api;
}

// ---- Toggle: "Off  On" text, the active word bright with a sliding underline. ----
export function Toggle({value,onChange,labels=['Off','On'],label}){
  const root=el('span','ui-toggle'),off=quietButton('ui-tog off',labels[0]),on=quietButton('ui-tog on',labels[1]),line=el('i','ui-tog-line');
  root.append(off,on,line);root.setAttribute('role','switch');if(label)root.setAttribute('aria-label',label);
  const api={el:root,value:!!value,disabled:false,
    set(v,silent=false){
      v=!!v;const changed=v!==api.value;api.value=v;root.classList.toggle('is-on',v);root.setAttribute('aria-checked',String(v));
      requestAnimationFrame(()=>{const t=v?on:off;if(!t.offsetWidth)return;line.style.width=t.offsetWidth+'px';line.style.transform=`translateX(${t.offsetLeft}px)`});
      if(!silent&&changed)onChange?.(v);
    },
    adjust(dir){if(api.disabled){uiSound('error');return false}const v=dir>0;if(v===api.value)return false;uiSound('change');api.set(v);return true},
    activate(){if(api.disabled){uiSound('error');return false}uiSound('change');api.set(!api.value);return true},
    setDisabled(d){api.disabled=d;root.classList.toggle('disabled',d)},
  };
  off.onclick=e=>{e.stopPropagation();api.adjust(-1)};on.onclick=e=>{e.stopPropagation();api.adjust(1)};
  new ResizeObserver(()=>api.set(api.value,true)).observe(root);
  api.set(api.value,true);return api;
}

// ---- Action: a row control that opens something ("›"). ----
export function Action({text='',onActivate}){
  const root=el('span','ui-action');root.append(el('span','',text),el('i','ui-action-arrow','›'));
  return {el:root,adjust(dir){if(dir>0){onActivate?.();return true}return false},activate(){onActivate?.();return true}};
}

// ---- OptionRow ----
// info: {title, desc, perf, restart, preview, note()} feeds the description pane.
export function OptionRow({label,control,info={},onActivate,className=''}){
  const row=el('div','ui-row '+className);row.tabIndex=-1;
  const name=el('span','ui-row-label');name.append(el('span','',label));
  if(info.restart){const tag=el('em','ui-row-tag','Restart');tag.title='Takes effect after a restart';name.append(tag)}
  row.append(name);
  if(control){const box=el('span','ui-row-control');box.append(control.el);row.append(box)}
  const item={el:row,label,control,info:{title:label,...info},
    select(on){row.classList.toggle('selected',on)},
    adjust(dir,coarse){return control?.adjust?.(dir,coarse)},
    activate(){if(onActivate){uiSound('confirm');onActivate();return}control?.activate?.()},
  };
  return item;
}

// ---- Tabs ----
export function Tabs({tabs,value,onChange,hints=['Q','E']}){
  const root=el('nav','ui-tabs'),row=el('div','ui-tab-row'),line=el('i','ui-tab-line');
  const left=keycap(hints[0],'ui-tab-hint'),right=keycap(hints[1],'ui-tab-hint');
  left.onclick=()=>api.step(-1);right.onclick=()=>api.step(1);
  root.append(left,row,right);row.append(line);
  const buttons=new Map();
  for(const t of tabs){const b=quietButton('ui-tab',t.label);b.onclick=()=>{if(api.value!==t.id){uiSound('move');api.set(t.id)}};buttons.set(t.id,b);row.insertBefore(b,line)}
  const place=()=>{const b=buttons.get(api.value);if(!b||!b.offsetWidth)return;line.style.width=b.offsetWidth+'px';line.style.transform=`translateX(${b.offsetLeft}px)`};
  const api={el:root,value,
    set(id,silent=false){api.value=id;for(const [k,b] of buttons){b.classList.toggle('active',k===id);b.setAttribute('aria-selected',String(k===id))}requestAnimationFrame(place);if(!silent)onChange?.(id)},
    step(dir){const ids=tabs.map(t=>t.id),i=ids.indexOf(api.value);uiSound('move');api.set(ids[(i+dir+ids.length)%ids.length])},
  };
  new ResizeObserver(place).observe(row);
  api.set(value,true);return api;
}

// ---- KeyHints: [{keys:['Esc'],label:'Back',action}] ----
export function KeyHints(list=[]){
  const root=el('footer','ui-hints');
  const api={el:root,set(items){
    root.replaceChildren();
    for(const h of items){if(!h)continue;
      const b=quietButton('ui-hint');for(const k of [].concat(h.keys))b.append(keycap(k));b.append(el('span','',h.label));
      if(h.action)b.onclick=e=>{e.stopPropagation();h.action()};else b.tabIndex=-1,b.classList.add('static');
      root.append(b);
    }
  }};
  api.set(list);return api;
}

// ---- Navigator: selection and input over a list of items. ----
// Items: {el, select(on), activate(), adjust?(dir,coarse), disabled?, skip?}
// opts: {wrap, onBack, onSelect(item,i), keys:{q:fn,...}, horizontal, scroll}
export class Navigator{
  constructor(items=[],opts={}){
    this.opts=opts;this.items=[];this.index=-1;this.born=performance.now();this.pad={};this.padDir=0;this.padRepeat=0;
    this.set(items,opts.index??0);
  }
  set(items,index=0){
    this.items=items;
    items.forEach((item,i)=>{
      const e=item.el;
      e.addEventListener('pointermove',()=>{if(movedAt>this.born&&this.index!==i&&!item.skip)this.select(i,true)});
      e.addEventListener('click',ev=>{
        if(item.skip)return;if(this.index!==i)this.select(i,false);
        if(item.control&&ev.target.closest('.ui-selector,.ui-slider,.ui-toggle'))return;// the control handled it
        this.activate();
      });
      e.addEventListener('focus',()=>{if(this.index!==i)this.select(i,false)});
    });
    this.index=-1;if(items.length)this.select(this.firstFrom(Math.min(index,items.length-1),1),false);
  }
  firstFrom(i,dir){for(let n=0;n<this.items.length;n++){const k=((i+n*dir)%this.items.length+this.items.length)%this.items.length;if(!this.items[k].skip)return k}return 0}
  get current(){return this.items[this.index]}
  select(i,sound=true){
    if(!this.items.length)return;
    i=Math.max(0,Math.min(this.items.length-1,i));
    if(i!==this.index&&sound)uiSound('move');
    this.items.forEach((item,k)=>item.select(k===i));this.index=i;
    const e=this.items[i].el;
    if(this.opts.scroll!==false)e.scrollIntoView?.({block:'nearest',behavior:'smooth'});
    this.opts.onSelect?.(this.items[i],i);
  }
  move(step){
    if(!this.items.length)return;
    let i=this.index;
    for(let n=0;n<this.items.length;n++){
      i+=step;
      if(i<0||i>=this.items.length){if(this.opts.wrap===false){uiSound('error');return}i=(i+this.items.length)%this.items.length}
      if(!this.items[i].skip)break;
    }
    this.select(i,true);
  }
  activate(){const item=this.current;if(!item)return;if(!item.control)uiSound(item.disabled?'error':'confirm');item.activate?.()}
  adjust(dir,coarse){const item=this.current;if(!item?.adjust)return false;return item.adjust(dir,coarse)!==undefined}
  // Returns true when the key was used.
  key(e){
    const k=e.key.toLowerCase(),o=this.opts;
    if(o.keys?.[k]&&!e.ctrlKey&&!e.metaKey){if(!e.repeat||o.repeatKeys?.includes(k))o.keys[k](e);return true}
    const up=o.horizontal?['a','arrowleft']:['w','arrowup'],down=o.horizontal?['d','arrowright']:['s','arrowdown'];
    if(up.includes(k)){this.move(-1);return true}
    if(down.includes(k)){this.move(1);return true}
    if(k==='tab'){this.move(e.shiftKey?-1:1);return true}
    if(!o.horizontal&&['a','d','arrowleft','arrowright'].includes(k)){this.adjust(['a','arrowleft'].includes(k)?-1:1,e.shiftKey);return true}
    if(['enter',' ','f'].includes(k)){if(!e.repeat)this.activate();return true}
    if(k==='escape'){if(!e.repeat&&o.onBack){uiSound('back');o.onBack()}return true}
    return false;
  }
  // Gamepad: d-pad / left stick move and adjust, A confirms, B goes back, LB / RB switch tabs.
  tick(dt){
    const pad=[...(navigator.getGamepads?.()||[])].find(Boolean);if(!pad)return;
    const press=(i,name)=>{const down=!!pad.buttons[i]?.pressed;const edge=down&&!this.pad[name];this.pad[name]=down;return edge};
    const x=pad.axes[0]||0,y=pad.axes[1]||0;
    const v=pad.buttons[12]?.pressed||y<-.55?-1:pad.buttons[13]?.pressed||y>.55?1:0;
    const h=pad.buttons[14]?.pressed||x<-.55?-1:pad.buttons[15]?.pressed||x>.55?1:0;
    const dir=v?'v'+v:h?'h'+h:'';
    this.padRepeat=Math.max(0,this.padRepeat-dt);
    if(dir!==this.padDir||(dir&&this.padRepeat===0)){
      if(v)this.opts.horizontal?this.adjust(v):this.move(v);
      else if(h)this.opts.horizontal?this.move(h):this.adjust(h);
      this.padRepeat=dir===this.padDir?.12:.38;this.padDir=dir;
    }
    if(press(0,'a'))this.activate();
    if(press(1,'b'))this.opts.onBack&&(uiSound('back'),this.opts.onBack());
    if(press(4,'lb'))this.opts.keys?.q?.();
    if(press(5,'rb'))this.opts.keys?.e?.();
    if(press(3,'y'))this.opts.keys?.r?.();
  }
}

// ---- Confirm dialog ----
// Only one at a time; Menus routes keys and gamepad ticks to dialogs.top first.
export const dialogs={top:null};
export function confirmDialog({title,message,yes='Yes',no='No',defaultYes=false,disabled=false,host=document.querySelector('#world')}){
  return new Promise(resolve=>{
    dialogs.top?.close(false);
    const root=el('div','ui-confirm');root.setAttribute('role','alertdialog');root.setAttribute('aria-modal','true');
    const body=el('div','ui-confirm-body');root.append(body);
    if(title){const h=el('h2','ui-confirm-title',title);body.append(h,el('i','ui-ornament'))}
    if(message)body.append(el('p','ui-confirm-text',message));
    const list=el('div','ui-confirm-items');body.append(list);
    let done=false;
    const finish=v=>{if(done)return;done=true;root.classList.add('leaving');if(dialogs.top===api)dialogs.top=null;setTimeout(()=>root.remove(),180);resolve(v)};
    const items=[MenuItem({label:yes,onActivate:()=>finish(true)}),MenuItem({label:no,onActivate:()=>finish(false)})];
    if(disabled)items[0].setDisabled(true);
    for(const it of items)list.append(it.el);
    const nav=new Navigator(items,{index:defaultYes?0:1,onBack:()=>finish(false),horizontal:true,scroll:false});
    const hints=KeyHints([{keys:['←','→'],label:'Select'},{keys:['Enter'],label:'Confirm',action:()=>nav.activate()},{keys:['Esc'],label:'Cancel',action:()=>{uiSound('back');finish(false)}}]);
    root.append(hints.el);
    root.addEventListener('click',e=>{if(e.target===root){uiSound('back');finish(false)}});
    const api={el:root,key(e){const k=e.key.toLowerCase();if(['w','arrowup','s','arrowdown'].includes(k)){nav.move(['w','arrowup'].includes(k)?-1:1);return true}if(k==='y'){nav.select(0);nav.activate();return true}if(k==='n'){nav.select(1);nav.activate();return true}nav.key(e);return true},tick:dt=>nav.tick(dt),close:finish};
    dialogs.top=api;host.append(root);uiSound('open');
    items[nav.index].el.focus({preventScroll:true});
  });
}

// ---- Full-screen layout ----
// Returns {root, head, tabs, main, list, pane, hints}. pane is the right-side description column.
export function screenFrame({title,kicker,tabs,pane=true,className=''}){
  const root=el('section','ui-screen '+className);root.setAttribute('role','dialog');root.setAttribute('aria-label',title);root.tabIndex=-1;
  const head=el('header','ui-screen-head');
  if(kicker)head.append(el('small','ui-kicker',kicker));
  const h=el('h1','ui-screen-title',title);head.append(h,el('i','ui-ornament'));root.append(head);
  if(tabs)head.append(tabs.el);
  const main=el('div','ui-screen-main'+(pane?'':' no-pane')),list=el('div','ui-rows');main.append(list);root.append(main);
  let side=null;if(pane){side=el('aside','ui-pane');main.append(side)}
  const hints=KeyHints();root.append(hints.el);
  return {root,head,title:h,main,list,pane:side,hints};
}

// Description pane: name, explanation, performance note, restart note, optional preview.
export function describe(pane,info={}){
  if(!pane)return;pane.replaceChildren();
  if(info.preview){const fig=el('figure','ui-pane-preview');const img=new Image();img.alt='';img.src=info.preview;fig.append(img);pane.append(fig)}
  pane.append(el('h2','ui-pane-title',info.title||''),el('i','ui-divider'));
  const desc=typeof info.desc==='function'?info.desc():info.desc;
  if(desc)pane.append(el('p','ui-pane-text',desc));
  const perf=typeof info.perf==='function'?info.perf():info.perf;
  if(perf){const p=el('p','ui-pane-note perf');p.append(el('b','','Performance'),el('span','',perf));pane.append(p)}
  const note=typeof info.note==='function'?info.note():info.note;
  if(note){const p=el('p','ui-pane-note');p.append(el('span','',note));pane.append(p)}
  if(info.restart){const p=el('p','ui-pane-note restart');p.append(el('b','','Restart required'),el('span','','Saved now; takes effect the next time the game starts.'));pane.append(p)}
  pane.classList.remove('swap');void pane.offsetWidth;pane.classList.add('swap');
}

// A divider/heading row inside a list (skipped by the navigator).
export function SectionRow(text){const e=el('div','ui-section',text);return {el:e,skip:true,select(){},activate(){}}}
