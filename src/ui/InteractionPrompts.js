import {Vector3} from 'three';
import {iconUrl} from './itemIcons.js';
import {glyph} from './journalIcons.js';

function presentation(option){
  const label=option.label;
  const item=option.item||(label==='Gather moonmint'?'Herbs':null);
  const url=item&&iconUrl(item);
  if(url)return {label,name:option.item||'Moonmint',url};
  const actions=[
    [/^Cook/,'cook','Cooking pot','Cook'],[/^Talk to /,'talk',label.slice(8)],
    [/chest/i,'chest',label.replace(/^Open /i,'')],[/door/i,'door','Inn door'],
    [/bed/i,'bed','Inn bed'],[/lever|gate/i,'lever','Archive lever'],
    [/shrine/i,'shrine','Shrine pillar'],[/sign/i,'sign','Road sign']
  ];
  const [,icon,name,short]=actions.find(([re])=>re.test(label))||[null,'gem',label];
  return {label:short||label,name,icon};
}
function tile(data){
  const el=document.createElement('span');el.className='prompt-tile';
  if(data.url){const img=new Image();img.src=data.url;img.alt='';el.append(img)}else el.append(glyph(data.icon));
  return el;
}
export class InteractionPrompts{
  constructor(){
    this.panel=document.querySelector('#interaction-prompt');this.panel.setAttribute('aria-label','Nearby interactions');
    this.list=document.createElement('section');this.list.className='prompt-rows';
    this.highlight=document.createElement('span');this.highlight.className='prompt-highlight';
    this.badge=document.createElement('kbd');this.badge.textContent='F';this.highlight.append(this.badge);
    this.up=glyph('fold');this.up.classList.add('prompt-up');
    this.down=glyph('fold');this.down.classList.add('prompt-down');
    this.wheel=glyph('mouse');this.wheel.classList.add('prompt-wheel');this.wheel.title='Scroll to select';
    this.panel.append(this.list,this.highlight,this.up,this.down,this.wheel);this.panel.hidden=true;
    this.marker=document.createElement('aside');this.marker.className='interaction-marker';this.marker.hidden=true;
    this.panel.after(this.marker);this.rows=new Map();this.point=new Vector3();this.previous=[];this.first=0;
  }
  render(options,active){
    if(this.active===active&&options.length===this.previous.length&&options.every((o,i)=>o===this.previous[i]&&o.label===this.labels[i]))return;
    this.active=active;this.previous=options.slice();this.labels=options.map(o=>o.label);
    const selected=options.indexOf(active);
    this.first=Math.max(0,Math.min(this.first,options.length-4,selected));
    if(selected>this.first+3)this.first=selected-3;
    const visible=options.slice(this.first,this.first+4);
    for(const [option,row] of this.rows)if(!visible.includes(option)){
      this.rows.delete(option);
      if(options.includes(option)){row.remove();continue}
      row.classList.add('departing');row.style.zIndex=0;
      row.animate([{opacity:.7,scale:'1'},{opacity:0,scale:option===this.used?'.72 .38':'.96'}],{duration:140,fill:'forwards'}).onfinish=()=>{
        row.remove();if(!this.rows.size&&!this.list.children.length)this.panel.hidden=true;
      };
    }
    this.used=null;this.panel.style.setProperty('--count',Math.max(1,visible.length));
    if(visible.length)this.panel.hidden=false;
    visible.forEach((option,i)=>{
      let row=this.rows.get(option);const data=presentation(option);
      if(!row){
        row=document.createElement('article');row.className='prompt-row';this.rows.set(option,row);this.list.append(row);
        row.animate([{opacity:0,transform:'translateX(15px)'},{opacity:1,transform:'translateX(0)'}],{duration:155,delay:i*30,fill:'backwards'});
      }
      if(row.dataset.label!==data.label){row.dataset.label=data.label;row.replaceChildren(tile(data),document.createTextNode(data.label))}
      row.style.top=i*50+'px';row.classList.toggle('chosen',option===active);
    });
    this.highlight.hidden=!active;this.highlight.style.transform='translateY('+Math.max(0,selected-this.first)*50+'px)';
    this.wheel.hidden=options.length<2;this.up.hidden=this.first===0;this.down.hidden=this.first+4>=options.length;
    this.marker.hidden=true;if(active){const data=presentation(active);this.marker.replaceChildren(tile(data),document.createTextNode(data.name))}
  }
  press(){if(this.active)this.badge.animate([{scale:'1'},{scale:'.78'},{scale:'1'}],{duration:165})}
  project(game){
    if(!this.active){this.marker.hidden=true;return}
    const p=this.point,q=this.active.position;
    if(this.active.object)this.active.object.getWorldPosition(p);
    else p.set(q.x,q.y??game.world.sampleHeight(q.x,q.z),q.z);
    p.y+=this.active.label.startsWith('Talk')?2.12:this.active.item ? .85 : 1.25;
    p.project(game.camera);
    this.marker.hidden=Math.abs(p.x)>.96||Math.abs(p.y)>.94||Math.abs(p.z)>1;
    if(!this.marker.hidden){this.marker.style.left=(50+50*p.x)+'%';this.marker.style.top=(50-50*p.y)+'%'}
    // Reserve the projected width of Akari's upper body, including close camera zoom.
    const canvas=game.canvas,w=canvas.clientWidth,h=canvas.clientHeight;
    p.copy(game.controller.renderPosition);p.y+=1.1;p.applyMatrix4(game.camera.matrixWorldInverse);p.x+=.43;p.applyMatrix4(game.camera.projectionMatrix);
    const right=(p.x+1)*w/2+33,left=Math.max(.60*w,right);
    const narrow=left>w-130;
    this.panel.style.left=(narrow?.60*w:left)+'px';
    this.panel.style.width=Math.max(72,Math.min(260,w-(narrow?.60*w:left)-12))+'px';
    this.panel.style.top=narrow?Math.min(42,h*.06)+'px':'54%';this.panel.classList.toggle('top-stack',narrow);
  }
}
