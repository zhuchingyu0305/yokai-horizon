import {kitchen} from '../data/westmere.js';
import {lootIcon} from '../vfx/lootIcon.js';
import * as T from 'three';
import recipes from '../data/recipes.json' with {type:'json'};
import tables from '../data/lootTables.json' with {type:'json'};
import {shape,ball,pole,spike} from '../shaders/palette.js';
import {height,riverX} from '../terrain/region.js';

export {recipes};
const legacy={Crowns:'crowns',Iron:'iron',Herbs:'herbs'};
const rarity={common:'#fff3de',uncommon:'#93e49a',rare:'#82c5ff',epic:'#c796ff'};
const jewel=new T.OctahedronGeometry(.15),ringGeometry=new T.TorusGeometry(.21,.014,6,28);
const sites=[['Herbs',5,22,2],['Mushroom',4,21,2],['Sweet Berry',9,24,3],['Apple',17,24,1],['Fish',riverX(-8)+2,-8,1],['Mushroom',-4,-21,2],['Herbs',-8,-22,2],['Apple',19,25,1]];
export class Provisions{
  constructor(game,state={}){
    this.game=game;this.store={...state.items};this.food={...state.food};this.seen=new Set(state.seen);this.harvest={...state.harvest};
    if(game.inventory.herbs>0||game.gatheredHerb)this.seen.add('Herbs');
    this.slots=state.slots||[null,null,null,null];this.cooldown=state.cooldown||0;this.buff=state.buff||0;this.soup=state.soup||0;this.healClock=state.healClock||0;this.drops=[];
    this.nodes=sites.map(([item,x,z,qty],i)=>{
      const root=new T.Group();root.position.set(x,height(x,z),z);game.scene.add(root);
      if(item==='Mushroom'){shape(root,pole,'#ebd8b3',0,.18,0,.13,.36,.14);shape(root,ball,'#ce825d',0,.39,0,.37,.17,.31)}
      if(item==='Herbs')for(let k=0;k<5;k++)shape(root,spike,'#78ce91',Math.sin(k)*.15,.28,Math.cos(k)*.15,.14,.55,.12).rotation.z=Math.sin(k)*.45;
      if(item==='Sweet Berry'){shape(root,ball,'#5b955a',0,.36,0,.52,.42,.49);for(let j=0;j<8;j++)shape(root,ball,'#cb6288',Math.cos(j)*.42,.45+Math.sin(j*2)*.13,Math.sin(j)*.4,.105,.12,.105)}
      if(item==='Apple'){shape(root,ball,'#cd6052',0,1.3,0,.17,.18,.17);shape(root,pole,'#805439',0,1.52,0,.045,.18,.045)}
      if(item==='Fish')root.position.y=-.52;
      if(item==='Fish')shape(root,ball,'#94d0d4',0,.3,0,.14,.14,.45);
      root.visible=(this.harvest[i]||0)<=Date.now();return {item,root,x,z,qty,i};
    });
    for(const drop of state.drops||[])this.spawn(drop,false);
    this.glow=new T.PointLight('#77ff9d',0,3.5);this.glow.position.y=1;game.player.root.add(this.glow);
  }
  count(item){return legacy[item]?this.game.inventory[legacy[item]]:this.store[item]||0}
  change(item,n){if(legacy[item])this.game.inventory[legacy[item]]+=n;else this.store[item]=this.count(item)+n;if(n>0)this.seen.add(item)}
  known(r){return Object.keys(r.ingredients).every(i=>this.seen.has(i))}
  canCook(r){return Object.entries(r.ingredients).every(([i,n])=>this.count(i)>=n)}
  cook(r){
    if(!this.canCook(r))return false;
    for(const [i,n] of Object.entries(r.ingredients))this.change(i,-n);
    this.food[r.name]=(this.food[r.name]||0)+1;this.game.audio.pickup();this.game.save();return true;
  }
  heal(n){
    const g=this.game,before=g.health;g.health=Math.min(g.healthMax,g.health+n);
    if(g.health>before){g.hud.health(g.health,g.healthMax);g.hud.damage(g.player.root.position,g.camera,'+'+(g.health-before));this.glow.intensity=3}
  }
  eat(name){
    const r=recipes.find(r=>r.name===name);if(!r||!(this.food[name]>0))return 'No food available';
    if(this.cooldown>0)return 'Wait a moment before eating again';
    if(this.game.health>=this.game.healthMax&&!r.regenSeconds)return 'Vitality is full';
    this.food[name]--;this.cooldown=3;
    if(r.overSeconds){this.soup+=r.overSeconds;this.healClock=0}else this.heal(r.fullHeal?this.game.healthMax:r.heal);
    if(r.regenSeconds)this.buff=r.regenSeconds;
    this.game.save();return 'Ate '+name;
  }
  roll(enemy){
    for(const [item,chance,min,max,tier] of tables[enemy.userData.definition.kind]||[]){
      if(Math.random()>=chance)continue;
      const a=Math.random()*Math.PI*2,d=.38+Math.random()*.55,pos=enemy.position;
      this.spawn({item,tier,n:min+Math.floor(Math.random()*(max-min+1)),x:pos.x+Math.cos(a)*d,z:pos.z+Math.sin(a)*d,y:pos.y},true);
    }
  }
  spawn(data,fresh){
    const mesh=new T.Group(),mat=new T.MeshBasicMaterial({color:rarity[data.tier]});
    if(data.item==='Crowns'){mat.color.set('#ffcf55');shape(mesh,pole,mat,0,.24,0,.46,.09,.46).rotation.x=1.3}else shape(mesh,jewel,mat,0,.21,0);const halo=shape(mesh,ringGeometry,mat,0,.13,0);halo.rotation.x=-Math.PI/2;
    for(let k=0;k<3;k++)shape(mesh,jewel,mat,Math.sin(k*2.1)*.24,.38+.12*k,Math.cos(k*2.1)*.24,.22,.38,.22);
    const ground=this.game.world.collision.floor(new T.Vector3(data.x,data.y+.45,data.z))?.point.y??data.y;
    mesh.position.set(data.x,ground,data.z);this.game.scene.add(mesh);
    const icon=lootIcon(data.item);if(icon)mesh.add(icon);
    const drop={data,mesh,ground,age:fresh?0:2};
    drop.prompt={object:mesh,item:data.item,position:mesh.position,range:2.5,label:'Pick up '+data.item,icon:'✦',enabled:()=>true,action:()=>this.collect(drop)};
    this.drops.push(drop);
  }
  collect(d){
    const index=this.drops.indexOf(d);if(index<0)return;
    this.drops.splice(index,1);this.game.scene.remove(d.mesh);d.mesh.children[0].material.dispose();
    this.change(d.data.item,d.data.n);if(d.data.item==='Crowns')this.game.audio.coin();else this.game.audio.pickup();this.game.syncInventory();this.game.hud.pickup(d.data.item,d.data.n);this.game.save();
  }
  interactions(){

    return [...this.nodes.map(n=>({object:n.root,item:n.item,position:n,range:2.2,label:'Gather '+n.item,enabled:()=>n.root.visible,action:()=>{
      this.change(n.item,n.qty);this.harvest[n.i]=Date.now()+90000;n.root.visible=false;this.game.audio.pickup();this.game.hud.pickup(n.item,n.qty);this.game.save();
    }})),...[{x:6,z:22},{x:-27,z:-7},{...kitchen,y:this.game.world.sampleHeight(kitchen.x,kitchen.z)+.18}].map(position=>({position,range:2.15,label:'Cook a meal',enabled:()=>true,action:()=>this.game.menus.show('cooking')}))];

  }
  update(dt,p){
    this.glow.intensity=Math.max(0,this.glow.intensity-4*dt);this.cooldown=Math.max(0,this.cooldown-dt);this.buff=Math.max(0,this.buff-dt);
    this.game.controller.regenMultiplier=this.buff>0?1.1:1;
    if(this.soup>0){const elapsed=Math.min(dt,this.soup);this.soup=Math.max(0,this.soup-dt);this.healClock+=elapsed;
      if(this.healClock>=.9999){this.healClock=Math.max(0,this.healClock-1);this.heal(2)}}
    for(const n of this.nodes)if(!n.root.visible&&Date.now()>=this.harvest[n.i])n.root.visible=true;
    for(const d of [...this.drops]){d.age+=dt;d.mesh.position.y=d.ground+.12+Math.abs(Math.sin(d.age*6))*Math.exp(-2*d.age)*1.35;d.mesh.rotation.y+=dt*1.7;
      if(d.data.item==='Crowns'&&d.age>.45&&p.distanceTo(d.mesh.position)<4){d.mesh.position.x+=(p.x-d.mesh.position.x)*Math.min(1,dt*6);d.mesh.position.z+=(p.z-d.mesh.position.z)*Math.min(1,dt*6);d.mesh.position.y+=(p.y+.7-d.mesh.position.y)*Math.min(1,d.age-.45)}
      if(d.age>.5&&p.distanceTo(d.mesh.position)<1.5)this.collect(d)}
  }
  snapshot(){return {items:this.store,food:this.food,seen:[...this.seen],slots:this.slots,harvest:this.harvest,drops:this.drops.map(d=>d.data),buff:this.buff,soup:this.soup,healClock:this.healClock,cooldown:this.cooldown}}
}
