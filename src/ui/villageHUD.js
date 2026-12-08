import * as T from 'three';
export class VillageHUD{
  constructor(){this.root=document.querySelector('#speech');this.clock=document.querySelector('#clock');this.wheel=document.querySelector("#climb-stamina");this.labels=new Map();this.point=new T.Vector3()}
  update(game,t){
    const p=game.player.root.position,clock=game.clock;this.clock.textContent=clock.label;
    this.wheel.hidden=!game.controller.climbing;
    if(!this.wheel.hidden){const q=this.point.copy(p);q.y+=1.3;q.project(game.camera);this.wheel.style.left='calc('+((q.x+1)*50)+'% + 28px)';this.wheel.style.top=(1-q.y)*50+'%';this.wheel.style.setProperty('--left',game.controller.stamina*360+'deg')}
    for(const v of game.world.people){
      const d=v.userData;
      if(d.def.shop&&v.visible&&v.position.distanceTo(p)<14)this.label(v.name+' coin',v.position,2.02,'🪙',game.camera);
      else this.label(v.name+' coin',v.position,2,'',game.camera);
      this.label(v.name,v.position,2.35,v.visible&&d.lineUntil>t&&v.position.distanceTo(p)<16?d.line:'',game.camera);
      if(d.def.shop){const [x,z]=d.def.spot;
        const closed=!clock.open||(d.def.shop==='traveler'&&clock.day%3!==0);
        this.label(v.name+' sign',this.point.set(x,game.world.sampleHeight(x,z),z),1.8,closed&&Math.hypot(p.x-x,p.z-z)<12?'Closed':'',game.camera)}
    }
  }
  label(key,position,h,text,camera){
    let node=this.labels.get(key);
    if(!text){if(node)node.hidden=true;return}
    if(!node){node=document.createElement('span');this.labels.set(key,node);this.root.append(node)}
    const point=this.point.copy(position);point.y+=h;point.project(camera);
    node.hidden=Math.abs(point.x)>1||Math.abs(point.y)>1||Math.abs(point.z)>1;
    if(node.textContent!==text)node.textContent=text;
    // Keep the whole bubble on screen instead of letting long lines run off the edge.
    const W=this.root.clientWidth,H=this.root.clientHeight,half=node.offsetWidth/2+10;
    node.style.left=Math.min(Math.max((point.x+1)*W/2,half),W-half)+'px';node.style.top=Math.max((1-point.y)*H/2,node.offsetHeight+10)+'px';
  }
}
