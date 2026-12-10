import {maskPortrait} from './maskPortrait.js';
import {crownvale} from '../data/crownvale.js';
import {lookoutQuest} from '../data/questGuidance.js';
import {glyph} from './journalIcons.js';
import {itemIcon,clearItemTip} from './itemIcons.js';
import {keycap,KeyHints,uiSound} from './components/index.js';
import {bestiary} from '../data/bestiary.js';
import {yokaiPortrait} from './yokaiPortrait.js';
import tables from '../data/lootTables.json' with {type:'json'};

const quests=[crownvale.quest,lookoutQuest];
const tabs=[['story','Main Story','star'],['side','Side Quests','gem'],['daily','Commissions/Daily','daily'],['completed','Completed','check'],['yokai','Yokai','yokai']];
const el=(tag,cls,text)=>{const node=document.createElement(tag);node.className=cls;if(text!==undefined)node.textContent=text;return node};
function button(cls,label,fn){const b=el('button',cls);b.type='button';b.dataset.quiet='';b.setAttribute('aria-label',label);b.onclick=fn;return b}
export function rewardTiles(quest){
  const group=el('div','journal-rewards');
  const {crowns,materials,weapon}=quest.reward;
  for(const [name,n] of [['Crowns',crowns],['Iron',materials],[weapon,weapon?1:0]]){
    if(!n)continue;const tile=itemIcon(name,43);tile.append(el('b','reward-count',String(n)));group.append(tile);
  }
  return group;
}
export class QuestJournal{
  constructor(menus){
    this.m=menus;this.g=menus.game;
    this.state=this.g.saved.journal??{seen:{}};this.state.seen??={};this.state.yokai??={};this.folded=new Set();
  }
  stage(q){return q===crownvale.quest?this.g.quest.stage:this.g.outlookClaimed?2:Number(this.g.guidance.located)}
  done(q){return q===crownvale.quest?this.g.quest.completed:this.g.outlookClaimed}
  category(q){return this.done(q)?'completed':q.category}
  revision(q){
    const stage=this.stage(q);
    return q===crownvale.quest&&stage===2?[stage,Number(this.g.leverPulled),this.g.puzzleIndex].join('.'):String(stage);
  }
  badge(q){const seen=this.state.seen[q.id];return seen===undefined?'NEW':seen!==this.revision(q)?'UPDATED':''}
  open(host){
    const last=quests.find(q=>q.id===this.state.last)||quests.find(q=>q.id===this.g.guidance.tracked)||quests[0];
    this.categoryKey=this.category(last);this.selected=last;
    this.host=el('section','quest-journal');this.host.setAttribute('role','dialog');this.host.setAttribute('aria-modal','true');this.host.setAttribute('aria-label','Quest Log');this.host.tabIndex=-1;host.append(this.host);
    this.folded.delete(this.categoryKey+'|'+last.region);this.g.audio.pageTurn();this.render();this.host.focus({preventScroll:true});
  }
  close(next=this.m.subBack==='pause'?'pause':'play',after){
    if(this.closing)return;this.closing=true;this.g.audio.pageTurn();clearItemTip();
    const anim=this.host.animate([{opacity:1,scale:'1'},{opacity:0,scale:'.986'}],{duration:185,fill:'forwards'});
    anim.onfinish=()=>{this.closing=false;this.m.show(next);after?.()};
  }
  choose(q){if(q!==this.selected)uiSound('move');this.selected=q;this.render()}
  // Yokai page: combat reports meetings, defeats and kodama gifts; the first meeting adds the entry.
  yokaiEvent(kind,event){
    if(!bestiary.some(e=>e.kind===kind)||!['meet','reveal','greet','defeat','spill'].includes(event))return;
    const entry=this.state.yokai[kind]??={};
    if(event==='defeat')entry.defeated=(entry.defeated||0)+1;
    if(event==='greet')entry.befriended=(entry.befriended||0)+1;
    if(!entry.met){entry.met=true;entry.fresh=true;this.g.hud.toast(`New yokai in your journal · ${bestiary.find(e=>e.kind===kind).name}`);this.g.save()}
  }
  metYokai(){return bestiary.filter(e=>this.state.yokai[e.kind]?.met)}
  chooseYokai(entry){if(entry!==this.yokaiSelected)uiSound('move');this.yokaiSelected=entry;this.render()}
  switchTab(id){
    if(id!==this.categoryKey)uiSound('move');this.categoryKey=id;
    if(id==='yokai'){this.yokaiSelected??=this.metYokai()[0];this.render();return}
    const entries=quests.filter(q=>this.category(q)===id);
    this.selected=entries.find(q=>q.id===this.state.last)??entries[0];this.render();
  }
  track(){
    const q=this.selected;if(!q||this.done(q))return;
    this.g.guidance.track(this.g.guidance.tracked===q.id?null:q.id);this.render();
  }
  key(k){
    if(this.closing)return true;
    if(['escape','l','j'].includes(k)){this.close();return true}
    if(['q','e','a','d','arrowleft','arrowright'].includes(k)){
      const index=tabs.findIndex(([id])=>id===this.categoryKey);
      this.switchTab(tabs[(index+(['q','a','arrowleft'].includes(k)?tabs.length-1:1))%tabs.length][0]);return true;
    }
    if(this.categoryKey==='yokai'&&['w','s','arrowup','arrowdown'].includes(k)){
      const met=this.metYokai();if(met.length)this.chooseYokai(met[(met.indexOf(this.yokaiSelected)+(['w','arrowup'].includes(k)?met.length-1:1))%met.length]);return true;
    }
    if(['w','s','arrowup','arrowdown'].includes(k)){
      const entries=quests.filter(q=>this.category(q)===this.categoryKey&&!this.folded.has(this.categoryKey+'|'+q.region));
      if(entries.length)this.choose(entries[(entries.indexOf(this.selected)+(['w','arrowup'].includes(k)?entries.length-1:1))%entries.length]);return true;
    }
    if(k==='t'){this.track();return true}return false;
  }
  render(){
    clearItemTip();const host=this.host;host.replaceChildren();
    const header=el('header','journal-header'),title=el('h1','journal-title','Quest Log');title.prepend(glyph('book'));
    const nav=el('nav','journal-tabs');nav.setAttribute('aria-label','Quest categories');
    for(const [id,name,icon] of tabs){
      const b=button('journal-tab '+id,name,()=>this.switchTab(id));b.setAttribute('aria-pressed',String(id===this.categoryKey));
      b.append(glyph(icon),el('span','',name),el('small','',id==='yokai'?this.metYokai().length+'/'+bestiary.length:String(quests.filter(q=>this.category(q)===id).length)));nav.append(b);
    }
    const prev=keycap('Q','ui-tab-hint'),next=keycap('E','ui-tab-hint');prev.onclick=()=>this.key('q');next.onclick=()=>this.key('e');
    const tabsRow=el('div','journal-tabbar');tabsRow.append(prev,nav,next);
    header.append(title,tabsRow);host.append(header);
    if(this.categoryKey==='yokai'){this.renderYokai(host);return}
    const q0=this.selected,canTrack=q0&&!this.done(q0);
    const hints=KeyHints([{keys:['Esc'],label:this.m.subBack==='pause'?'Back':'Close',action:()=>{uiSound('back');this.close()}},{keys:['↑','↓'],label:'Quests'},canTrack&&{keys:['T'],label:this.g.guidance.tracked===q0.id?'Untrack':'Track',action:()=>this.track()}]);
    hints.el.classList.add('journal-hints');
    const body=el('div','journal-body'),list=el('aside','journal-list'),entries=quests.filter(q=>this.category(q)===this.categoryKey);
    body.append(list);host.append(body);
    for(const region of new Set(entries.map(q=>q.region))){
      const key=this.categoryKey+'|'+region,folded=this.folded.has(key);
      const fold=button('journal-region',region,()=>{if(folded)this.folded.delete(key);else this.folded.add(key);this.render()});
      fold.setAttribute('aria-expanded',String(!folded));fold.append(glyph('fold'),region);list.append(fold);
      if(folded)continue;
      for(const q of entries.filter(q=>q.region===region)){
        const row=button('journal-card '+q.category,q.title,()=>this.choose(q));row.classList.toggle('finished',this.done(q));
        row.setAttribute('aria-pressed',String(q===this.selected));row.append(glyph(q.category==='story'?'star':'gem'));
        const info=el('span','card-info');info.append(el('strong','',q.title),el('span','card-region',region));row.append(info);
        const status=el('span','card-status');
        if(q.id===this.g.guidance.tracked&&!this.done(q)){const pin=glyph('track');pin.title='Tracking';status.append(pin)}
        status.append(el('span','',this.stage(q)+'/'+q.steps.length));row.append(status);
        const badge=this.badge(q);
        if(badge){
          const flag=el('small','journal-badge',badge);info.append(flag);
          if(q===this.selected)flag.animate([{opacity:1},{opacity:0}],{delay:650,duration:180,fill:'forwards'}).onfinish=()=>flag.remove();
        }
        list.append(row);
      }
    }
    if(!this.selected){
      list.append(el('p','journal-empty-list','No entries'));
      const empty=el('section','journal-empty');empty.append(glyph(tabs.find(t=>t[0]===this.categoryKey)[2]),el('h2','',this.categoryKey==='completed'?'No completed quests':'No active commissions'));body.append(empty);host.append(hints.el);return;
    }
    host.append(hints.el);
    const q=this.selected;body.append(this.details(q));
    if(this.state.last!==q.id||this.badge(q)){
      this.state.last=q.id;this.state.seen[q.id]=this.revision(q);this.g.save();
    }
  }
  renderYokai(host){
    const hints=KeyHints([{keys:['Esc'],label:this.m.subBack==='pause'?'Back':'Close',action:()=>{uiSound('back');this.close()}},{keys:['↑','↓'],label:'Yokai'}]);
    hints.el.classList.add('journal-hints');
    const body=el('div','journal-body'),list=el('aside','journal-list');body.append(list);host.append(body);
    const met=this.metYokai();if(!met.includes(this.yokaiSelected))this.yokaiSelected=met[0];
    for(const entry of bestiary){
      const known=met.includes(entry),data=this.state.yokai[entry.kind]??{};
      const row=button('journal-card yokai-card',known?entry.name:'Unknown yokai',()=>{if(known)this.chooseYokai(entry)});
      row.disabled=!known;row.setAttribute('aria-pressed',String(entry===this.yokaiSelected));
      const img=new Image();img.className='yokai-thumb';if(known)yokaiPortrait(this.m,entry.kind,img);else img.alt='';row.append(img);
      const info=el('span','card-info');info.append(el('strong','',known?entry.name:'???'),el('span','card-region',known?entry.japanese:'Not yet met'));row.append(info);
      if(known&&data.fresh){const flag=el('small','journal-badge','NEW');info.append(flag);if(entry===this.yokaiSelected){data.fresh=false;this.g.save()}}
      list.append(row);
    }
    if(!this.yokaiSelected){
      const empty=el('section','journal-empty');empty.append(glyph('yokai'),el('h2','','No yokai met yet'),el('p','journal-empty-list','Spirits wander Hollowroot Wood, the rivers and the night roads.'));
      body.append(empty);host.append(hints.el);return;
    }
    const entry=this.yokaiSelected,data=this.state.yokai[entry.kind];
    const sheet=el('section','journal-sheet'),hero=el('header','journal-hero yokai-hero');
    const portrait=new Image();portrait.className='yokai-portrait';yokaiPortrait(this.m,entry.kind,portrait);
    const meta=el('div','journal-meta');meta.append(glyph('location'),entry.where,el('span','',entry.temper));
    hero.append(portrait,el('small','journal-kicker','Yokai · '+entry.japanese),el('h2','',entry.name),meta);sheet.append(hero);
    const scroll=el('div','journal-scroll');
    scroll.append(el('p','journal-story',entry.lore),el('h3','journal-rule','How to meet it'),el('p','objective-hint yokai-tip',entry.tip));
    const tally=[entry.kind==='kodama'?['Gifts received',data.befriended||0]:['Defeated',data.defeated||0]];
    const counts=el('p','yokai-tally');for(const [label,n] of tally)counts.append(el('span','',label+' '),el('b','',String(n)));
    scroll.append(el('h3','journal-rule','Encounters'),counts,el('h3','journal-rule','Drops'));
    const drops=el('div','journal-rewards');for(const [name] of tables[entry.kind]??[])drops.append(itemIcon(name,43));scroll.append(drops);
    sheet.append(scroll);body.append(sheet);host.append(hints.el);
  }
  details(q){
    const stage=this.stage(q),done=this.done(q),target=this.g.guidance.resolve(q.id);
    const sheet=el('section','journal-sheet'),hero=el('header','journal-hero');
    hero.style.setProperty('--vista','url("'+new URL('assets/journal/'+q.illustration+'.webp',document.baseURI).href+'")');
    const label=tabs.find(t=>t[0]===q.category)[1];
    hero.append(el('small','journal-kicker',[label,q.chapter].filter(Boolean).join(' · ')),el('h2','',q.title));
    const meta=el('div','journal-meta');meta.append(glyph('location'),q.region,el('span','','Recommended Lv. '+q.level));hero.append(meta);sheet.append(hero);
    const scroll=el('div','journal-scroll');
    if(q.giver){const giver=el('div','journal-giver'),img=new Image();const npc=this.g.world.people.find(v=>v.name===q.giver);if(npc)maskPortrait(this.m,npc,img);img.alt=q.giver;
      const by=el('span','');by.append(el('small','','Quest giver'),el('strong','',q.giver));giver.append(img,by);scroll.append(giver)}
    scroll.append(el('p','journal-story',q.description[Math.min(stage,q.description.length-1)]),el('h3','journal-rule','Objectives'));
    const timeline=el('ol','journal-timeline');
    q.steps.forEach((step,i)=>{
      const past=done||i<stage,current=!done&&stage===i;
      const li=el('li',past?'past':current?'current':'future');
      li.setAttribute('aria-label',(past?'Completed':current?'Current':'Upcoming')+' objective');li.append(glyph(past?'check':'gem'));
      const text=el('div','');text.append(el('strong','',!past&&!current&&q.hideFuture?'???':step));
      if(current){
        if(q===crownvale.quest&&stage===2&&this.g.leverPulled)text.append(el('span','journal-count',this.g.puzzleIndex+'/3 runes'));
        const hint=el('p','objective-hint',q.hints[i]);if(target)hint.append(el('span','objective-distance',Math.round(this.g.player.root.position.distanceTo(target.point))+' m'));text.append(hint);
      }
      li.append(text);timeline.append(li);
    });
    scroll.append(timeline,el('h3','journal-rule','Rewards'),rewardTiles(q));sheet.append(scroll);
    if(!done){
      const actions=el('footer','journal-actions');
      const add=(name,icon,fn,cls='')=>{const b=button(cls,name,()=>{uiSound('confirm');fn()});b.append(glyph(icon),name);actions.append(b)};
      const tracked=this.g.guidance.tracked===q.id;
      add(tracked?'Tracking':'Track',tracked?'check':'track',()=>this.track(),'journal-primary');
      add('Navigate','nav',()=>{if(!tracked)this.g.guidance.track(q.id);this.close('play',()=>this.g.guidance.trigger())});
      add('Show on Map','map',()=>{this.m.mapObjective=target;this.close('map')});sheet.append(actions);
    }
    return sheet;
  }
}
