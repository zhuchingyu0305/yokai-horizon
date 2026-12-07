import itemData from '../data/items.json' with {type:'json'};
import catalog from '../data/shops.json' with {type:'json'};
export const shops=catalog.shops;
export const items=Object.fromEntries(Object.entries(catalog.items).map(([name,offer])=>[name,{...itemData[name],...offer}]));
export class Trading{
  constructor(game,saved={}){this.game=game;this.state={stock:{},morning:-1,honing:0,...saved}}
  restock(morning){if(this.state.morning!==morning){this.state.morning=morning;this.state.stock={}}}
  count(name){const p=this.game.provisions;return items[name]?.food?p.food[name]||0:p.count(name)}
  available(shop,name){return this.state.stock[shop+'|'+name]??items[name].stock??99}
  price(shop,name,sell){return Math.max(1,Math.floor(items[name].price*(sell?.4:shop==='traveler'?1.35:1)))}
  equipped(){
    const g=this.game;let name=g.quest.completed?'Westmere Ironblade':'Roadside Sword',power=g.quest.completed?1.35:1;
    for(const [n,item] of Object.entries(items))if(item.attack>power&&this.count(n)){name=n;power=item.attack}
    g.combat.damageMultiplier=power+this.state.honing;g.hud.weapon(name);
  }
  trade(shop,name,n,sell){
    const g=this.game,item=items[name];if(!item||!shops[shop]||!Number.isSafeInteger(n)||n<1||!g.clock.open)return 'Shop closed';
    const price=this.price(shop,name,sell)*n;
    if(sell){if(item.upgrade||item.quest||this.count(name)<n)return 'Unavailable'}
    else{if(!shops[shop].includes(name)||n>this.available(shop,name))return 'Out of stock';if(g.inventory.crowns<price)return 'Not enough Crowns'}
    if(!sell)this.state.stock[shop+'|'+name]=this.available(shop,name)-n;
    g.inventory.crowns+=sell?price:-price;const delta=sell?-n:n;
    if(item.food)g.provisions.food[name]=this.count(name)+delta;
    else if(item.upgrade)this.state.honing+=n*item.upgrade;
    else g.provisions.change(name,delta);
    this.equipped();g.syncInventory();g.audio.coin();g.menus.refreshSlots();g.save();return (sell?'Sold ':'Bought ')+n+' '+name;
  }
  drink(name){
    const g=this.game,item=items[name];if(this.count(name)<1)return;
    if(item.heal&&g.health<g.healthMax)g.provisions.heal(item.heal);
    else if(item.stamina&&g.controller.stamina<1)g.controller.stamina=Math.min(1,g.controller.stamina+item.stamina);
    else return;g.provisions.change(name,-1);g.save();
  }
}
