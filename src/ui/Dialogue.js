import './dialogue.css';
import items from '../data/items.json' with {type:'json'};
import {glyph} from './journalIcons.js';
import {maskPortrait} from './maskPortrait.js';
import {ConversationShot} from './conversationShot.js';
import {crownvale} from '../data/crownvale.js';
import {uiSound} from './components/index.js';
import {mainCharacter} from '../characters/config.js';

const files=import.meta.glob('../data/dialogue/*.json',{eager:true,import:'default'});
const el=(tag,cls,text)=>{const n=document.createElement(tag);n.className=cls;if(text!==undefined)n.textContent=text;return n};
function button(label,fn){const b=el('button','',label);b.type='button';b.dataset.quiet='';b.onclick=e=>{e.stopPropagation();fn()};return b}
function chunks(text){
  const parts=[];let last=0;
  for(const tag of text.matchAll(/\{(place|quest|item|character):([^}]+)\}/g)){
    parts.push(['',text.slice(last,tag.index)],[tag[1],tag[2]]);last=tag.index+tag[0].length;
  }
  return [...parts,['',text.slice(last)]];
}
export class Dialogue{
  constructor(m){
    this.m=m;this.g=m.game;this.held=new Set();this.visited=new Set();
    window.addEventListener('keyup',e=>this.held.delete(e.code||e.key));
    window.addEventListener('blur',()=>this.held.clear());
  }
  allowed({when}){
    if(!when)return true;
    const {stage}=this.g.quest;
    return (when.stage===undefined||stage===when.stage)&&(!when.stages||when.stages.includes(stage))&&
      (when.shopOpen===undefined||when.shopOpen===this.g.clock.open)&&(!when.hours||when.hours.includes(Math.floor(this.g.clock.hour)));
  }
  open(npc,host){
    this.npc=npc;this.def=npc.userData.def;this.host=host;this.data=files['../data/dialogue/'+this.def.dialogue+'.json'];
    this.shot=new ConversationShot(this.g,npc);this.history=[];this.auto=false;this.logOpen=false;this.closing=false;
    this.cooldown=performance.now()+150;this.g.fHeld=false;clearTimeout(this.g.holdTimer);
    npc.userData.vx=npc.userData.vz=npc.userData.turnIntent=0;
    this.root=el('section','conversation');this.root.setAttribute('aria-label','Conversation with '+npc.name);this.root.tabIndex=-1;
    this.root.onclick=e=>{if(!e.target.closest('button,.dialog-history'))this.step()};
    this.root.onwheel=e=>{if(this.choicesActive&&!this.logOpen){e.preventDefault();if(performance.now()>=(this.wheelAt||0)){this.select(this.selected+Math.sign(e.deltaY),true);this.wheelAt=performance.now()+130}}};
    this.box=el('article','dialog-box');this.root.append(this.box);
    for(let n=0;n<4;n++)this.box.append(el('i','dialog-corner corner-'+n));
    const plate=el('header','dialog-name'),portrait=el('span','dialog-portrait'),img=new Image();this.portrait=img;
    this.emotion=el('span','dialog-emotion');portrait.append(img,this.emotion);plate.append(portrait,el('b','',npc.name),el('small','',this.def.role));
    plate.dataset.accent=npc.userData.maskRig?.spec.category==='noble'?'gold':npc.userData.maskRig?.spec.category==='veil'?'purple':'teal';this.box.append(plate);
    const actions=el('nav','dialog-actions');this.autoButton=button('▷ Auto',()=>{this.auto=!this.auto;this.autoButton.setAttribute('aria-pressed',String(this.auto));this.autoAt=performance.now()+1600});
    this.logButton=button('Log',()=>this.toggleLog());actions.append(this.autoButton,this.logButton);this.box.append(actions);
    this.text=el('p','dialog-text');this.hint=el('span','dialog-next');this.hint.append(el('kbd','','F'),document.createTextNode('Next'),glyph('gem'));this.box.append(this.text,this.hint);
    this.choiceList=el('div','dialog-choices');this.box.append(this.choiceList);host.append(this.root);
    this.root.focus({preventScroll:true});this.g.audio.pickup();this.enter(this.data.start);
  }
  enter(id){
    this.node=this.data.nodes[id];this.lines=this.node.lines.filter(l=>this.allowed(l));this.choicesActive=false;this.choiceList.replaceChildren();this.index=0;this.line();
  }
  line(){
    const l=this.lines[this.index];this.npc.userData.dialogueGesture=l.gesture;this.npc.userData.speaking=true;
    const mood=l.emotion||'happy';this.npc.userData.maskRig?.expression(mood);maskPortrait(this.m,this.npc,this.portrait,mood);this.emotion.replaceChildren(glyph(mood));this.emotion.title=mood;this.emotion.setAttribute('aria-label',mood);
    const parts=chunks(l.text.replaceAll('{hero}',this.g.hero||mainCharacter));/* NPCs address the hero by name */this.history.push({name:this.npc.name,text:parts.map(p=>p[1]).join('')});if(this.history.length>30)this.history.shift();
    this.text.replaceChildren();this.letters=[];this.cursor=0;this.nextAt=performance.now()+25;this.hint.hidden=true;
    for(const [type,value] of parts){
      const span=el('span','word-'+type);if(type==='item')span.dataset.rarity=items[value]?.rarity??'common';this.text.append(span);
      // Inline spans preserve ordinary wrapping and keep line breaks stable during typing.
      for(const ch of value){const letter=el('span','unread',ch);span.append(letter);this.letters.push(letter)}
    }
    this.text.setAttribute('aria-label',this.history.at(-1).text);
  }
  finish(){
    for(;this.cursor<this.letters.length;this.cursor++)this.letters[this.cursor].className='';
    this.hint.hidden=false;this.npc.userData.speaking=false;this.autoAt=performance.now()+1800;
  }
  showChoices(){
    this.options=this.node.choices.filter(c=>this.allowed(c));this.choicesActive=true;this.selected=0;this.hint.hidden=true;
    this.readyAt=performance.now()+Math.max(650,320+40*this.options.length);
    this.options.forEach((o,i)=>{
      const b=button('',()=>{this.select(i);this.step()});b.className='dialog-choice';b.style.setProperty('--order',i);
      b.dataset.used=String(this.visited.has(this.def.dialogue+'/'+o.label));b.append(el('kbd','','F'),glyph(o.icon),el('span','',o.label));
      b.onpointerenter=()=>this.select(i,true);b.onfocus=()=>this.select(i);this.choiceList.append(b);
    });const fresh=this.options.findIndex(o=>!this.visited.has(this.def.dialogue+'/'+o.label));this.select(Math.max(0,fresh));
  }
  select(i,sound=false){const next=(i+this.options.length)%this.options.length;if(sound&&next!==this.selected)uiSound('move');this.selected=next;Array.from(this.choiceList.children).forEach((b,j)=>b.setAttribute('aria-current',String(j===this.selected)))}
  choose(){
    const option=this.options[this.selected],g=this.g;
    this.visited.add(this.def.dialogue+'/'+option.label);uiSound('confirm');
    if(option.action==='shop'){this.m.sell=false;this.close('shop');return}
    if(option.action==='leave'){this.close();return}
    if(option.action==='accept'&&g.quest.stage===0){g.quest.start();g.save()}
    if(option.action==='claim'&&g.quest.stage===3&&!g.quest.completed){
      g.inventory.crowns+=30;g.inventory.iron+=2;g.quest.claim();g.trading.equipped();g.hud.questComplete(crownvale.quest);g.audio.fanfare();g.save();
    }
    this.enter(option.next);
  }
  step(){
    const now=performance.now();
    if(this.closing||this.logOpen||now<this.cooldown||(this.choicesActive&&now<this.readyAt))return;
    this.cooldown=now+150;
    if(this.choicesActive)this.choose();
    else if(this.cursor<this.letters.length)this.finish();
    else if(this.index+1<this.lines.length){this.index++;this.line()}
    else if(this.node.choices?.length)this.showChoices();
    else this.close();
  }
  key(e){
    const k=e.key.toLowerCase();
    if(k==='tab')return;
    if(k==='enter'&&document.activeElement?.tagName==='BUTTON'&&!e.repeat)return;
    e.preventDefault();e.stopImmediatePropagation();
    if(e.repeat||this.held.has(e.code||e.key))return;this.held.add(e.code||e.key);
    if(k==='escape')this.close();
    else if(k==='f'||k===' '){this.step()}
    else if(this.choicesActive&&!this.logOpen&&['w','s','arrowup','arrowdown'].includes(k))this.select(this.selected+(['w','arrowup'].includes(k)?-1:1),true);
  }
  toggleLog(){
    if(this.closing)return;this.logOpen=!this.logOpen;this.logButton.setAttribute('aria-expanded',String(this.logOpen));
    if(!this.logOpen){this.historyPanel.remove();this.autoAt=performance.now()+1600;return}
    this.historyPanel=el('aside','dialog-history');this.historyPanel.append(el('strong','','Conversation log'),button('Close',()=>this.toggleLog()));
    for(const entry of this.history)this.historyPanel.append(el('small','',entry.name),el('p','',entry.text));
    this.box.append(this.historyPanel);this.historyPanel.scrollTop=this.historyPanel.scrollHeight;
  }
  close(destination='play'){
    if(this.closing)return;this.closing=true;this.destination=destination;this.root.classList.add('closing');this.shot.leave();
    this.npc.userData.speaking=false;this.npc.userData.dialogueGesture=null;this.npc.userData.maskRig?.expression(null);
  }
  tick(dt){
    const now=performance.now();
    this.g.player.root.userData.animate?.('idle',dt);this.npc.userData.animate?.('talk',dt,this.g.player.root);
    if(this.shot.tick(dt)){this.m.show(this.destination);return}
    if(this.logOpen||this.closing||this.choicesActive)return;
    if(this.cursor<this.letters.length){
      let spoke=false;
      while(this.cursor<this.letters.length&&now>=this.nextAt){
        const l=this.letters[this.cursor++];l.className='spoken';this.nextAt+=/[.!?]/.test(l.textContent)?200:/[,;]/.test(l.textContent)?110:25;
        spoke||=/\S/.test(l.textContent);
      }
      if(spoke&&now>(this.blipAt||0)){this.g.audio.note(480,.045,.013,'sine',.9);this.blipAt=now+105}
      if(this.cursor===this.letters.length)this.finish();
    }else if(this.auto&&now>=this.autoAt)this.step();
  }
}
