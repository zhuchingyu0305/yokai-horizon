// Full-screen game menus built from the shared components: controls (rebinding), credits, field
// pack, character, map, shop, cooking pot and the inn. Each screen has open(host), key(e) → bool,
// tick(dt) and optionally dispose(); Menus routes input to the open one.
import './screens.css';
import {el,keycap,keyName,Tabs,OptionRow,Selector,Action,Navigator,screenFrame,describe,confirmDialog,SectionRow,uiSound,MenuItem} from './components/index.js';
import {actions,keyFor,bind,resetBindings,reserved,isDefault} from '../core/keyBindings.js';
import {musicTracks,sourcePage,attribution,foley} from '../audio/catalog.js';
import {itemIcon,clearItemTip} from './itemIcons.js';
import itemData from '../data/items.json' with {type:'json'};
import {items as tradeItems,shops} from '../systems/Trading.js';
import {recipes} from '../systems/Provisions.js';
import {maskPortrait} from './maskPortrait.js';
import {crownvale} from '../data/crownvale.js';
import {heroPortraits} from '../characters/config.js';

// A row control that only shows something (keycaps, a value, a count).
const Show=(...children)=>{const e=el('span','ui-show');e.append(...children);return {el:e}};
const caps=keys=>{const e=el('span','ui-caps');for(const k of keys){if(k==='/'||k==='·'||k==='+'){e.append(el('span','ui-caps-sep',k));continue}e.append(keycap(k))}return e};
const iconLabel=(name,size=30)=>{const s=el('span','ui-item-label');s.append(itemIcon(name,size),el('span','',name));return s};
function itemInfo(name,extra){
  const d=itemData[name]||{};
  return {title:name,desc:d.description,note:[d.effects,extra].filter(Boolean).join(' · ')||undefined};
}
// Base for screens with a frame, a navigator and Esc to leave.
class Screen{
  constructor(menus){this.m=menus;this.g=menus.game}
  leave(target){if(this.leaving)return;this.leaving=true;clearItemTip();this.frame?.root.classList.add('leaving');setTimeout(()=>this.m.show(target),170)}
  key(e){return this.nav?.key(e)??false}
  tick(dt){this.nav?.tick(dt)}
  rows(list,opts){this.frame.list.replaceChildren(...list.map(r=>r.el));this.nav=new Navigator(list,{onSelect:r=>describe(this.frame.pane,r.info),...opts});return list}
}

// ---- Controls: key bindings ----
const fixed=[
  ['Look around',['Mouse']],['Orbit with the cursor shown',['Left / right drag']],['Zoom · choose nearby interaction',['Wheel']],['Reset camera behind you',['Middle click']],
  ['Alternate sword / heavy attack',['H','/','K']],['Alternate quest log · pack · path',['J','·','B','·','T']],['Jump away from a wall',['Shift','+','Space']],
  ['Eat assigned food',['1','/','2','/','3','/','4']],['Pause',['Esc']],['Fullscreen',['F11']],['Advance three hours',['F4']],['Frame rate counter',['F8']],
  ['Debug views',['F3','·','F5','·','F6','·','F7']],['Mask gallery · inspect wayfarer',['F9','·','F10']],
];
export class ControlsScreen extends Screen{
  open(host){
    this.frame=screenFrame({title:'Controls',kicker:'Key bindings',className:'controls-screen'});host.append(this.frame.root);
    this.frame.hints.set([{keys:['Esc'],label:'Back',action:()=>{uiSound('back');this.close()}},{keys:['F'],label:'Rebind',action:()=>this.nav.activate()},{keys:['R'],label:'Reset to default',action:()=>this.reset()}]);
    this.build(0);this.frame.root.focus({preventScroll:true});
  }
  close(){this.leave(this.m.controlsBack||'pause')}
  build(index){
    const list=[];let group='';
    for(const a of actions){
      if(a.group!==group){group=a.group;list.push(SectionRow(group))}
      const control=Show(caps([keyName(keyFor(a.id))]));
      const row=OptionRow({label:a.label,control,info:{title:a.label,desc:'Press F or Enter, then the new key. Esc cancels. A key that belongs to another action is swapped with it.',note:a.key===keyFor(a.id)?'Default key':'Default: '+keyName(a.key)}});
      row.action=a;row.activate=()=>this.listen(row);list.push(row);
    }
    list.push(SectionRow('Fixed'));
    const cursor=this.m.cursor.controlRow;
    for(const [label,keys] of [['Show cursor ('+this.m.cursor.mode.toLowerCase()+')',[cursor[0]]],...fixed]){
      const row=OptionRow({label,control:Show(caps(keys)),info:{title:label,desc:'This control is fixed.',note:label.startsWith('Show cursor')?'Change it under Settings › Controls.':undefined},className:'fixed'});
      row.activate=()=>uiSound('error');list.push(row);
    }
    this.rows(list,{index,onBack:()=>this.close(),keys:{r:()=>this.reset()}});
  }
  listen(row){
    this.listening=row;row.el.classList.add('listening');
    row.control.el.replaceChildren(el('span','ui-listen','Press a key…'));
    describe(this.frame.pane,{title:row.action.label,desc:'Press the new key now. Esc cancels.'});
  }
  key(e){
    if(this.listening){
      e.preventDefault();if(e.repeat)return true;
      const row=this.listening,k=e.key.toLowerCase();this.listening=null;row.el.classList.remove('listening');
      if(k==='escape'){uiSound('back');this.build(this.nav.index);return true}
      if(reserved.has(k)||/^f\d+$/.test(k)){uiSound('error');this.build(this.nav.index);describe(this.frame.pane,{title:row.action.label,desc:keyName(e.key)+' is reserved for menus or debug views. Choose another key.'});return true}
      const swapped=bind(row.action.id,k);uiSound('confirm');this.build(this.nav.index);
      if(swapped)this.g.hud.toast(swapped.label+' moved to '+keyName(keyFor(swapped.id))+'.');
      return true;
    }
    return super.key(e);
  }
  async reset(){
    if(isDefault()){uiSound('error');return}
    if(await confirmDialog({title:'Reset key bindings?',message:'Every rebound key returns to its default.',yes:'Reset',no:'Cancel'})){resetBindings();this.build(this.nav.index);this.g.hud.toast('Key bindings reset.')}
  }
}

// ---- Credits ----
export class CreditsScreen extends Screen{
  open(host){
    this.frame=screenFrame({title:'Credits',kicker:'Yokai Horizon',className:'credits-screen'});host.append(this.frame.root);
    this.frame.hints.set([{keys:['Esc'],label:'Back',action:()=>{uiSound('back');this.close()}},{keys:['F'],label:'Open source page',action:()=>this.nav.activate()}]);
    const link=url=>()=>window.open(url,'_blank','noopener,noreferrer');
    const list=[SectionRow('Music · '+attribution.artist)];
    for(const [place,title,id] of Object.values(musicTracks))list.push(OptionRow({label:place,control:Action({text:title,onActivate:link(sourcePage(id))}),info:{title,desc:`${place} theme by ${attribution.artist} (${attribution.publisher}), licensed under ${attribution.license}.`,note:'Recordings were level-matched and encoded for streaming.'}}));
    list.push(SectionRow('Sound'));
    list.push(OptionRow({label:'Foley',control:Action({text:foley.artist,onActivate:link(foley.source)}),info:{title:foley.title,desc:'Foley by '+foley.artist+', released under CC0 1.0.'}}));
    list.push(OptionRow({label:'Birds and river',control:Action({text:'Thimras',onActivate:link('https://opengameart.org/content/park-ambiences')}),info:{title:'Park ambiences',desc:'Bird and river field recordings by Thimras, released under CC0 1.0.'}}));
    list.push(OptionRow({label:'Interface and ambience tones',control:Show(el('span','ui-muted','Synthesized in game')),info:{title:'Synthesized sound',desc:'Additional ambience and interface tones are generated live by the game. Thatched Villagers plays slightly slower in Westmere.'}}));
    list.push(OptionRow({label:'Music license',control:Action({text:attribution.license,onActivate:link(attribution.url)}),info:{title:attribution.license,desc:'Creative Commons Attribution 4.0 International.'}}));
    list.push(SectionRow('Characters'));
    list.push(OptionRow({label:'Akari',control:Show(el('span','ui-muted','Simpigon')),info:{title:'Akari',desc:'Akari VRM model © 2026 Simpigon, used under the VRM Public License 1.0. Not for redistribution or modification.'}}));
    this.rows(list,{onBack:()=>this.close()});this.frame.root.focus({preventScroll:true});
  }
  close(){this.leave(this.m.creditsBack||this.m.back||'title')}
}

// ---- Field pack ----
export class BagScreen extends Screen{
  open(host){
    const m=this.m;
    this.tabs=Tabs({tabs:[{id:'materials',label:'Materials'},{id:'food',label:'Food'}],value:m.foodTab?'food':'materials',onChange:id=>{m.foodTab=id==='food';this.build(0)}});
    this.frame=screenFrame({title:'Field Pack',kicker:'Inventory',tabs:this.tabs,className:'bag-screen'});host.append(this.frame.root);
    this.build(0);this.frame.root.focus({preventScroll:true});
  }
  build(index){
    const g=this.g,p=g.provisions,m=this.m,list=[];
    const hints=[{keys:['Esc'],label:'Close',action:()=>{uiSound('back');this.leave('play')}}];
    if(!m.foodTab){
      const amounts=new Map([['Crowns',g.inventory.crowns],['Iron',g.inventory.iron],['Herbs',g.inventory.herbs],...Object.entries(p.store)]);
      amounts.set(g.hud.equipped,Math.max(1,amounts.get(g.hud.equipped)||0));
      if(g.wisps.size)amounts.set('Waylight',g.wisps.size);
      for(const [name,n] of amounts){
        const drink=n&&['Healing Potion','Stamina Potion'].includes(name),equipped=name===g.hud.equipped;
        const control=drink?Action({text:'Drink',onActivate:()=>{g.trading.drink(name);this.leave('play')}}):Show(el('span','ui-count','×'+n),equipped?el('em','ui-badge','Equipped'):'');
        const row=OptionRow({label:'',control,info:{...itemInfo(name,equipped?'Equipped':''),title:name+'  ×'+n}});
        row.el.querySelector('.ui-row-label').replaceChildren(iconLabel(name));
        if(drink){row.el.querySelector('.ui-row-control').prepend(el('span','ui-count','×'+n))}
        list.push(row);
      }
      hints.push({keys:['F'],label:'Use'});
    }else{
      const meals=Object.entries(p.food);
      if(!meals.length)list.push(SectionRow('Cook a meal at a fire or the inn'));
      for(const [name,n] of meals){
        const slot=p.slots.indexOf(name);
        const control=Selector({options:[['','No slot'],...[0,1,2,3].map(i=>[i,'Slot '+(i+1)])],value:slot<0?'':slot,label:'Quick slot',onChange:v=>{
          p.slots.forEach((s,i)=>{if(s===name)p.slots[i]=null});if(v!=='')p.slots[v]=name;g.save();m.refreshSlots();
        }});
        const row=OptionRow({label:'',control,info:itemInfo(name,'Quick slots: press 1–4 during play')});
        row.el.querySelector('.ui-row-label').replaceChildren(iconLabel(name),el('span','ui-count','×'+n));
        row.activate=()=>{if(!n){uiSound('error');return}const message=p.eat(name);m.refreshSlots();if(message.startsWith('Ate ')){uiSound('confirm');this.leave('play');g.hud.toast(message)}else{uiSound('error');describe(this.frame.pane,{title:name,desc:message})}};
        list.push(row);
      }
      hints.push({keys:['←','→'],label:'Quick slot'},{keys:['F'],label:'Eat'});
    }
    hints.splice(1,0,{keys:['Q','E'],label:'Tabs'});
    this.frame.hints.set(hints);
    this.rows(list,{index,onBack:()=>this.leave('play'),keys:{q:()=>this.tabs.step(-1),e:()=>this.tabs.step(1)}});
    if(!list.length||list.every(r=>r.skip))describe(this.frame.pane,{title:'Nothing here yet',desc:'Meals you cook appear here.'});
  }
}

// ---- Character ----
export class CharacterScreen extends Screen{
  open(host){
    const g=this.g;
    this.frame=screenFrame({title:'Character',kicker:'Wayfarer',className:'character-screen'});host.append(this.frame.root);
    this.frame.hints.set([{keys:['Esc'],label:'Close',action:()=>{uiSound('back');this.leave('play')}}]);
    const stat=(label,value,desc)=>OptionRow({label,control:Show(el('span','ui-value-text',value)),info:{title:label,desc}});
    this.rows([
      stat('Name',g.hero,'The wayfarer you chose at the start of the journey.'),stat('Level','1','Levels arrive with later chapters.'),
      stat('Vitality',g.health+' / 100','Health. Eat meals or drink potions to restore it; a night at the inn restores it fully.'),
      stat('Stamina',Math.round(g.controller.stamina*100)+' / 100','Spent by sprinting, dashing, climbing and swimming. Recovers when you rest your legs.'),
      stat('Weapon',g.hud.equipped,itemData[g.hud.equipped]?.description||'Your blade.'),
    ],{onBack:()=>this.leave('play'),onSelect:()=>{}});
    const fig=el('figure','character-figure');
    if(heroPortraits[g.hero]){const face=el('img','character-portrait');face.src=heroPortraits[g.hero];face.alt=g.hero;fig.append(face)}
    fig.append(this.m.previewCanvas);this.frame.pane.replaceChildren(fig);
    this.frame.root.focus({preventScroll:true});
  }
}

// ---- Map ----
export class MapScreen extends Screen{
  open(host){
    const m=this.m,g=this.g;
    this.tabs=Tabs({tabs:[{id:'local',label:'Local'},{id:'world',label:'World'}],value:m.mapOverview?'world':'local',onChange:id=>{m.mapOverview=id==='world';m.drawMap?.()}});
    this.frame=screenFrame({title:'Map of Crownvale',kicker:'Atlas',tabs:this.tabs,className:'map-screen'});host.append(this.frame.root);
    const back=m.subBack==='pause'?'pause':'play';
    this.frame.hints.set([{keys:['Esc'],label:m.subBack==='pause'?'Back':'Close',action:()=>{uiSound('back');this.leave(back)}},{keys:['Q','E'],label:'Local / World'},{keys:['↑','↓'],label:'Landmarks'}]);
    const sheet=el('div','map-frame');this.frame.list.replaceWith(sheet);this.frame.list=el('div','ui-rows');
    m.map(sheet);
    this.frame.pane.replaceChildren(el('h2','ui-pane-title','Landmarks'),el('i','ui-divider'),this.frame.list);
    const known=crownvale.landmarks.filter(l=>g.discovered.has(l.id));
    let first=!!m.mapObjective;
    const rows=known.map(l=>{const row=OptionRow({label:l.name,control:Show(el('span',l.id==='westmere'?'ui-good':'ui-warn',l.id==='westmere'?'Safe':'Danger'))});row.landmark=l;return row});
    if(!rows.length)this.frame.list.append(el('p','ui-muted','No landmarks discovered yet.'));
    this.frame.list.replaceChildren(...rows.map(r=>r.el));
    this.nav=new Navigator(rows,{onBack:()=>this.leave(back),keys:{q:()=>this.tabs.step(-1),e:()=>this.tabs.step(1)},onSelect:r=>{
      if(first){first=false;return}
      const l=r.landmark;m.mapObjective={name:l.name,point:{x:l.x,z:l.z}};if(m.mapOverview){m.mapOverview=false;this.tabs.set('local',true)}m.drawMap?.();
    }});
    this.frame.root.focus({preventScroll:true});
  }
  key(e){if(e.key.toLowerCase()==='m'){uiSound('back');this.leave('play');return true}return super.key(e)}
}

// ---- Shop ----
export class ShopScreen extends Screen{
  open(host){
    const m=this.m,shop=m.speaker.userData.def.shop;this.shop=shop;
    this.tabs=Tabs({tabs:[{id:'buy',label:'Buy'},{id:'sell',label:'Sell'}],value:m.sell?'sell':'buy',onChange:id=>{m.sell=id==='sell';this.build(0)}});
    const name={general:'General Store',forge:'Westmere Forge',herbs:'Herbalist',traveler:'Traveling Merchant'}[shop]||'Trade';
    this.frame=screenFrame({title:name,kicker:m.speaker.name,tabs:this.tabs,className:'shop-screen'});host.append(this.frame.root);
    const mask=new Image();mask.className='shop-mask';maskPortrait(m,m.speaker,mask);this.frame.head.prepend(mask);
    this.balance=el('div','shop-balance');this.frame.head.append(this.balance);
    this.build(0);this.frame.root.focus({preventScroll:true});
  }
  build(index){
    const m=this.m,g=this.g,trade=g.trading,sell=!!m.sell,shop=this.shop;
    this.balance.replaceChildren(itemIcon('Crowns',22),el('span','',g.inventory.crowns+' Crowns'));
    const names=sell?Object.keys(tradeItems).filter(n=>trade.count(n)>0&&!tradeItems[n].quest&&!tradeItems[n].upgrade):shops[shop];
    const list=[];
    if(!names.length)list.push(SectionRow('Your pack has nothing to sell'));
    for(const name of names){
      const item=tradeItems[name],max=sell?trade.count(name):trade.available(shop,name),price=trade.price(shop,name,sell);
      const qty=Selector({options:Array.from({length:Math.max(1,max)},(_,i)=>[i+1,'× '+(i+1)]),value:1,wrap:false,label:'Quantity',onChange:()=>{describe(this.frame.pane,info());total.textContent=price*qty.value}});
      const total=el('span','shop-total',String(price));
      const info=()=>{
        const n=qty.value,cost=price*n,short=!sell&&cost>g.inventory.crowns;
        return {title:name,desc:item.description+(item.attack?' · '+Math.round(item.attack*100)+'% base attack':''),
          note:`${price} Crowns each · Own ${trade.count(name)}${sell?'':' · Stock '+max} · ${sell?'You receive':'Total'} ${cost}`+(short?' · Not enough Crowns':'')};
      };
      const row=OptionRow({label:'',control:qty,info:info()});
      const label=row.el.querySelector('.ui-row-label');label.replaceChildren(iconLabel(name,34));
      const priceTag=el('span','shop-price');priceTag.append(itemIcon('Crowns',16),total);row.el.querySelector('.ui-row-control').append(priceTag);
      if(!max){row.el.classList.add('disabled');qty.el.hidden=true;total.textContent='Sold out'}
      Object.defineProperty(row,'info',{get:info});
      row.activate=()=>this.trade(name,qty.value,max,price);
      list.push(row);
    }
    this.frame.hints.set([{keys:['Esc'],label:'Leave',action:()=>{uiSound('back');this.leave('play')}},{keys:['Q','E'],label:'Buy / Sell'},{keys:['←','→'],label:'Quantity'},{keys:['F'],label:sell?'Sell':'Buy',action:()=>this.nav.activate()}]);
    this.rows(list,{index,onBack:()=>this.leave('play'),keys:{q:()=>this.tabs.step(-1),e:()=>this.tabs.step(1)}});
  }
  async trade(name,n,max,price){
    const g=this.g,sell=!!this.m.sell,cost=price*n;
    if(!max||(!sell&&cost>g.inventory.crowns)){uiSound('error');describe(this.frame.pane,{title:name,desc:max?'Not enough Crowns.':'Sold out until tomorrow.'});return}
    const yes=await confirmDialog({title:(sell?'Sell ':'Buy ')+(n>1?n+' × ':'')+name+'?',message:(sell?'You receive ':'Costs ')+cost+' Crowns. You have '+g.inventory.crowns+'.',yes:sell?'Sell':'Buy',no:'Cancel',defaultYes:true});
    if(!yes||!this.frame.root.isConnected)return;
    const message=g.trading.trade(this.shop,name,n,sell);g.hud.toast(message);this.build(this.nav.index);
  }
}

// ---- Cooking pot ----
export class CookingScreen extends Screen{
  open(host){
    this.frame=screenFrame({title:'Cooking Pot',kicker:'Provisions',className:'cooking-screen'});host.append(this.frame.root);
    this.frame.hints.set([{keys:['Esc'],label:'Leave',action:()=>{uiSound('back');this.leave('play')}},{keys:['F'],label:'Cook',action:()=>this.nav.activate()}]);
    this.build(0);this.frame.root.focus({preventScroll:true});
  }
  build(index){
    const p=this.g.provisions,list=[];
    for(const r of recipes){
      const known=p.known(r),can=p.canCook(r),name=known?r.name:'Unknown recipe';
      const row=OptionRow({label:'',control:Show(el('span',can?'ui-good':'ui-muted',can?'Ready':'Missing ingredients')),info:{title:name,
        desc:known?`Restores ${r.heal} vitality`+(r.regenSeconds?`, then more over ${r.regenSeconds} seconds.`:'.'):'Find all of its ingredients to learn this recipe.',
        note:Object.entries(r.ingredients).map(([i,n])=>`${known?i:'???'} ${p.count(i)}/${n}`).join(' · ')}});
      const label=row.el.querySelector('.ui-row-label');label.replaceChildren(known?iconLabel(r.name):el('span','',name));
      const parts=el('span','ui-ingredients');for(const [i,n] of Object.entries(r.ingredients)){const s=el('span','ui-ingredient'+(p.count(i)>=n?'':' short'));s.append(itemIcon(i,20),el('span','',p.count(i)+'/'+n));parts.append(s)}
      label.append(parts);
      const bar=el('i','ui-progress');row.el.append(bar);row.bar=bar;
      if(!can)row.el.classList.add('disabled');
      row.activate=()=>{
        if(this.job||!p.canCook(r)){uiSound('error');return}
        uiSound('confirm');this.job={r,row,elapsed:0};row.el.classList.add('cooking');
      };
      list.push(row);
    }
    this.rows(list,{index,onBack:()=>this.leave('play')});
  }
  key(e){if(this.job&&e.key.toLowerCase()!=='escape')return true;return super.key(e)}
  tick(dt){
    super.tick(dt);const job=this.job;if(!job)return;
    job.elapsed+=dt;job.row.bar.style.transform=`scaleX(${Math.min(1,job.elapsed)})`;
    if(job.elapsed>=1){
      const g=this.g;this.job=null;
      if(g.provisions.cook(job.r)){g.hud.toast('Prepared '+job.r.name+'.');g.audio.pickup?.()}
      this.m.refreshSlots();this.build(this.nav.index);
    }
  }
}

// ---- Inn ----
export async function innScreen(m,host){
  const g=m.game,afford=g.inventory.crowns>=10;
  const yes=await confirmDialog({title:'Westmere Inn',message:'A bed until 07:00 tomorrow and full vitality, for 10 Crowns.'+(afford?'':' You have only '+g.inventory.crowns+'.'),yes:'Rent a bed',no:'Leave',defaultYes:afford,disabled:!afford,host});
  if(m.page!=='inn')return;
  if(!yes||!afford||m.resting){m.show('play');return}
  m.resting=true;m.host.classList.add('sleeping');
  setTimeout(()=>{g.inventory.crowns-=10;g.clock.sleep();g.trading.restock(g.clock.morning);g.health=g.healthMax;g.hud.health(g.health,g.healthMax);g.save();m.show('play');m.resting=false;m.host.classList.remove('sleeping')},520);
}
export {MenuItem};
