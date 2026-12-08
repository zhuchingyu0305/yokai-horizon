export class InteractionSystem{
  constructor(player,items,ui,provisions){
    Object.assign(this,{player,items,ui,provisions});this.options=[];this.manual=null;
  }
  targets(){return [...this.items,...this.provisions.drops.map(d=>d.prompt)]}
  inRange(item){
    const p=this.player.position,q=item.position;
    return Math.hypot(q.x-p.x,(q.y??p.y)-p.y,q.z-p.z)<=item.range;
  }
  update(){
    const p=this.player.position,facing=this.player.rotation.y,candidates=[];
    for(const item of this.targets()){
      if(!item.enabled())continue;
      const q=item.position,dx=q.x-p.x,dz=q.z-p.z,dy=(q.y??p.y)-p.y;
      const distance=Math.hypot(dx,dz,dy);if(!this.inRange(item))continue;
      const facingScore=(dx*Math.sin(facing)+dz*Math.cos(facing))/(Math.hypot(dx,dz)||1);
      candidates.push({item,score:distance-.65*facingScore-(item.priority?.()||0)});
    }
    const old=this.options;
    this.options=candidates.sort((a,b)=>a.score-b.score).map(c=>c.item);
    if(this.lastPosition&&p.distanceToSquared(this.lastPosition)<.0025&&Math.abs(facing-this.lastFacing)<.04&&
       old.length===this.options.length&&old.every(item=>this.options.includes(item)))this.options=old;
    else{this.lastPosition=p.clone();this.lastFacing=facing}
    if(!this.options.includes(this.manual))this.manual=null;
    this.active=this.manual||this.options[0];this.ui.prompts(this.options,this.active);
  }
  scroll(direction){
    if(this.options.length<2)return false;
    const index=this.options.indexOf(this.active);this.manual=this.options[(index+direction+this.options.length)%this.options.length];this.update();return true;
  }
  interact(target){
    this.update();
    const item=target||this.active;
    if(this.options.includes(item)){
      const i=this.options.indexOf(item),next=this.options[i+1]||this.options[i-1];
      if(this.ui.interactions)this.ui.interactions.used=item;
      item.action();
      if(!item.enabled()||!this.targets().includes(item))this.manual=next;
      this.update();if(this.ui.interactions)this.ui.interactions.used=null;return true;
    }
    this.ui.toast(target?'Move closer to interact.':'Nothing nearby to interact with.');
    return false;
  }
  lootAll(){
    const nearby=this.provisions.drops.filter(d=>d.mesh.position.distanceTo(this.player.position)<=2.5);
    for(const d of nearby)this.provisions.collect(d);return nearby.length;
  }
}
