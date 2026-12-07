import * as T from 'three';
import catalog from '../data/items.json' with {type:'json'};
const materials=new Map();
export function lootIcon(name){
  if(typeof document==='undefined'||!catalog[name])return null;
  if(!materials.has(name)){
    const c=document.createElement('canvas');c.width=c.height=128;const ctx=c.getContext('2d');
    const color={common:'#a3abae',uncommon:'#75bb87',rare:'#70a8de',epic:'#bd8cdd',legendary:'#e7bc64'}[catalog[name].rarity];
    ctx.fillStyle='#29383f';ctx.strokeStyle=color;ctx.lineWidth=5;ctx.beginPath();ctx.roundRect(4,4,120,120,19);ctx.fill();ctx.stroke();
    const map=new T.CanvasTexture(c);map.colorSpace=T.SRGBColorSpace;const image=new Image();image.onload=()=>{ctx.drawImage(image,0,0,128,128);map.needsUpdate=true};image.src='assets/'+catalog[name].icon;
    materials.set(name,new T.SpriteMaterial({map,transparent:true,depthWrite:false}));
  }
  const sprite=new T.Sprite(materials.get(name));sprite.position.y=.98;sprite.scale.setScalar(.42);return sprite;
}
