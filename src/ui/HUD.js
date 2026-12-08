import {InteractionPrompts} from './InteractionPrompts.js';
import {rewardTiles} from './QuestJournal.js';
import {glyph} from './journalIcons.js';
import {itemIcon} from './itemIcons.js';
export class HUD{
  constructor(){this.interactions=new InteractionPrompts();this.panel=document.querySelector('#feed');this.zone=document.querySelector('#zone')}
  toast(text,ms=3400){const n=document.createElement('button');n.className='notice';n.textContent=text;n.title='Dismiss notification';n.onclick=()=>n.remove();this.panel.append(n);while(this.panel.children.length>3)this.panel.firstChild.remove();setTimeout(()=>n.remove(),ms)}
  zoneTitle(name,subtitle){clearTimeout(this.zoneTimer);this.zone.replaceChildren();const tag=document.createElement('small');tag.textContent=subtitle;this.zone.append(tag,name);this.zone.hidden=false;this.zone.getAnimations().forEach(a=>{a.currentTime=0});this.zoneTimer=setTimeout(()=>this.zone.hidden=true,3650)}
  prompts(options,active){this.interactions.render(options,active)}
  questComplete(q){
    this.banner?.remove();const banner=document.createElement('section');this.banner=banner;
    banner.className='quest-completion';banner.setAttribute('role','status');
    const title=document.createElement('h2');title.textContent='Quest Complete';
    const name=document.createElement('p');name.textContent=q.title;banner.append(glyph('star'),title,name,rewardTiles(q));
    document.querySelector('#hud').append(banner);setTimeout(()=>banner.remove(),4600);
  }
  quest(title,line){this.questTitle=title;this.questLine=line;document.querySelector('#quest-title').textContent=title;document.querySelector('#quest-line').textContent=line}
  health(h,max){document.querySelector('#health-text').textContent=h+' / '+max;document.querySelector('#health-fill').style.width=100*h/max+'%'}
  enemyHealth(h,max,name='Enemy'){const bar=document.querySelector('#enemy-health');bar.classList.add('visible');document.querySelector('#enemy-health-label').textContent=name+' · '+Math.max(0,Math.ceil(h))+' / '+max;document.querySelector('#enemy-health-fill').style.width=Math.max(0,h/max*100)+'%';clearTimeout(this.timer);this.timer=setTimeout(()=>bar.classList.remove('visible'),1700)}
  damage(point,camera,value){const p=point.clone();p.y+=1.6;p.project(camera);if(Math.abs(p.x)>1||Math.abs(p.y)>1||Math.abs(p.z)>1)return;const n=document.createElement('b');n.className=String(value).startsWith('+')?'damage-number heal':'damage-number';n.textContent=value;n.style.left=(p.x+1)*50+'%';n.style.top=(1-p.y)*50+'%';document.querySelector('#damage').append(n);setTimeout(()=>n.remove(),720)}
  weapon(name){this.equipped=name}
  pickup(name,count){
    this.loot??=new Map();let entry=this.loot.get(name);
    if(!entry){const card=document.createElement('button');card.className='notice pickup';card.title='Dismiss pickup';card.onclick=()=>{clearTimeout(entry.timer);card.remove();this.loot.delete(name)};const label=document.createElement('span');card.append(itemIcon(name,36),label);document.querySelector('#pickup-feed').append(card);entry={card,label,count:0};this.loot.set(name,entry)}
    entry.count+=count;entry.label.textContent=name+'  +'+entry.count;
    clearTimeout(entry.timer);entry.card.getAnimations().forEach(a=>a.cancel());
    entry.card.animate([{opacity:0,transform:'translateX(-14px)'},{opacity:1,transform:'none',offset:.08},{opacity:1,offset:.84},{opacity:0}],{duration:3400});
    entry.timer=setTimeout(()=>{entry.card.remove();this.loot.delete(name)},3400);
  }
  reward(items){for(const [key,value] of Object.entries(items)){const name=typeof value==='string'?value:({crowns:'Crowns',iron:'Iron',herbs:'Herbs'})[key]||key;this.pickup(name,typeof value==='number'?value:1)}}
  syncInventory(items){this.items=items;const balance=document.querySelector('#crowns');if(this.lastCrowns!==items.crowns){balance.replaceChildren(itemIcon('Crowns',20),' '+items.crowns+' Crowns');this.lastCrowns=items.crowns}}
  discover(id){this.lastDiscovery=id}
}
