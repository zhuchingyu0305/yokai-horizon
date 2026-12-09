import {defaultQuality} from '../core/graphicsSettings.js';
import {drawWestmere} from './villageMap.js';
import {drawGuide} from './guideTrail.js';
import {crownvale} from '../data/crownvale.js';
import {route} from '../terrain/region.js';
export class RegionHUD {
  constructor(canvas,quality){
    this.map=document.querySelector('#minimap');this.map.width=this.map.height=124;
    const select=document.createElement('select');select.className='quality-choice';select.setAttribute('aria-label','Graphics quality');
    for(const value of ['Low','Medium','High','Mobile'])select.add(new Option(value+' graphics',value));
    select.value=localStorage.getItem('crownvale-quality')||defaultQuality();select.onchange=()=>{localStorage.setItem('crownvale-quality',select.value);quality(select.value)};this.select=select;quality(select.value);
    this.setQuality=value=>{select.value=value;select.onchange()};
  }
  update(p,yaw,stamina,guide,people=[]){
    const ctx=this.map.getContext('2d');ctx.clearRect(0,0,124,124);ctx.save();ctx.translate(62,62);
    ctx.scale(1.5,1.5);ctx.translate(-p.x,-p.z);
    drawWestmere(ctx);ctx.strokeStyle='#ddbf85';ctx.lineWidth=1.5;ctx.beginPath();route.forEach(([x,z],i)=>i?ctx.lineTo(x,z):ctx.moveTo(x,z));ctx.stroke();
    ctx.fillStyle='#e0eac9';for(const poi of crownvale.landmarks){ctx.fillRect(poi.x-1,poi.z-1,2,2)}
    for(const v of people)if(v.visible&&v.userData.def.shop){ctx.beginPath();ctx.fillStyle='#ffd262';ctx.arc(v.position.x,v.position.z,2.1,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#886420';ctx.lineWidth=.5;ctx.stroke()}
    drawGuide(ctx,guide,1.5,p,36);
    ctx.translate(p.x,p.z);ctx.rotate(-yaw);ctx.fillStyle='#d4fff4';ctx.beginPath();ctx.moveTo(0,-4);ctx.lineTo(-3,3);ctx.lineTo(3,3);ctx.fill();ctx.restore();
    document.querySelector('#energy').style.width=stamina*100+'%';
  }
}
