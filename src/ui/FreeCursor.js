import {Raycaster,Vector2,Vector3} from 'three';
import {clearItemTip} from './itemIcons.js';

export const cursorKeys={AltLeft:'Left Alt',Tab:'Tab',Backquote:'Backquote',KeyG:'G'};
const bindings=cursorKeys;
export class FreeCursor {
  constructor(menus){
    this.menus=menus;
    this.game=menus.game;
    this.canvas=this.game.canvas;
    this.hint=document.querySelector('#cursor-hint');
    this.tip=document.querySelector('#world-tip');
    this.key=localStorage.getItem('crownvale-cursor-key');
    if(!Object.hasOwn(bindings,this.key))this.key='AltLeft';
    this.mode=localStorage.getItem('crownvale-cursor-mode')==='Toggle'?'Toggle':'Hold';
    this.ray=new Raycaster();this.ndc=new Vector2();this.point=new Vector3();
    this.setState('normal');
    this.requestId=0;
    window.addEventListener('keydown',e=>this.keyEvent(e,true),true);
    window.addEventListener('keyup',e=>this.keyEvent(e,false),true);
    document.addEventListener('pointerlockchange',()=>this.lockChanged());
    document.addEventListener('pointerlockerror',()=>this.failed());
    window.addEventListener('blur',()=>{
      this.held=false;
      this.restoreToggle=false;
      if(this.state!=='normal'){this.requestId++;this.setState('retry')}
    });
    this.canvas.addEventListener('pointerdown',e=>{
      this.touched=e.pointerType==='touch';// no pointer lock or free cursor on touch screens
      if(e.button===0)this.gesture=this.state;
    },true);
    this.canvas.addEventListener('click',e=>this.click(e),true);
    this.canvas.addEventListener('pointermove',e=>{
      if(this.state==='free'){this.x=e.clientX;this.y=e.clientY}
    });
    this.canvas.addEventListener('pointerleave',()=>{this.x=null;this.tip.hidden=true});
  }
  get available(){
    return this.menus.page==='play'&&this.menus.gaitPanel.panel.hidden;
  }
  setState(state){
    this.state=state;
    const c=this.game.controller;
    c.mouseSuspended=state!=='normal';
    c.freeOrbit=state==='free';c.orbitInput?.cancel();c.clickAttack=false;
    this.menus.host.dataset.cursor=state;
    this.hint.hidden=!(state==='free'||state==='retry');
    this.hint.textContent=state==='retry'?'Click to resume camera':'➤';
    this.hint.title=state==='free'?'Free cursor':'';
    this.x=null;this.hoverTime=0;this.tip.hidden=true;clearItemTip();
  }
  keyEvent(e,down){
    if(e.code!==this.key||(!this.available&&!this.held))return;
    e.preventDefault();e.stopImmediatePropagation();
    if(down){
      if(e.repeat||this.held)return;
      this.held=true;
      if(this.mode==='Toggle'&&this.state==='free')this.lock();
      else{
        this.requestId++;this.setState('free');
        if(document.pointerLockElement===this.canvas){
          this.exiting=true;
          document.exitPointerLock();
        }
      }
    }else{
      this.held=false;
      if(this.mode==='Hold'&&this.state==='free'){
        if(this.available)this.lock();
        else this.setState('retry');
      }
    }
  }
  lock(){
    if(!this.available)return;
    if(this.exiting){this.setState('pending');return}
    if(document.pointerLockElement===this.canvas){this.setState('normal');return}
    const id=++this.requestId;
    this.setState('pending');
    try{
      const result=this.canvas.requestPointerLock();
      result?.catch(()=>{if(id===this.requestId)this.failed()});
    }catch{this.failed()}
  }
  failed(){
    if(this.state==='pending'&&!document.pointerLockElement)this.setState('retry');
  }
  lockChanged(){
    const locked=document.pointerLockElement===this.canvas;
    const hadLock=this.locked;
    this.locked=locked;
    if(locked){
      if(!this.available||this.state==='free'||this.state==='retry'){
        this.exiting=true;document.exitPointerLock();return;
      }
      this.setState('normal');this.game.controller.ignoreNextLook=true;
    }else if(this.exiting){
      this.exiting=false;
      if(this.state==='pending')this.lock();
    }else if(hadLock&&this.available&&this.state==='normal')this.menus.show('pause');
  }
  pageChanged(oldPage,newPage){
    if(newPage!=='play'){
      if(oldPage==='play'){
        this.restoreToggle=this.mode==='Toggle'&&this.state==='free';
        this.resumeAfterMenu=this.state!=='normal'||document.pointerLockElement===this.canvas;
        if(document.pointerLockElement===this.canvas)this.exiting=true;
      }
      this.requestId++;this.setState('normal');this.gesture=null;
    }else if(this.resumeAfterMenu){
      this.resumeAfterMenu=false;
      if((this.mode==='Hold'&&this.held)||(this.mode==='Toggle'&&this.restoreToggle))this.setState('free');
      else this.lock();
    }
  }
  click(e){
    const gesture=this.gesture;this.gesture=null;
    if(!this.available||e.button!==0||this.touched)return;
    if(this.state==='free'&&gesture==='free'){
      this.x=e.clientX;this.y=e.clientY;
      const item=this.pick();
      if(item&&this.game.interactionSystem.interact(item))this.game.controller.interactTime=.5;
      this.hoverTime=0;
    }else if(gesture!=='free'&&this.state!=='free'&&this.state!=='pending'&&!document.pointerLockElement)this.lock();
  }
  pick(){
    const {game}=this,rect=this.canvas.getBoundingClientRect();
    this.ndc.set((this.x-rect.left)/rect.width*2-1,1-(this.y-rect.top)/rect.height*2);
    this.ray.setFromCamera(this.ndc,game.camera);
    const ray=this.ray.ray;
    let nearest=35,chosen=null;
    for(const item of game.interactionSystem.targets()){
      const obj=item.object;
      if(!obj||!obj.visible||!item.enabled())continue;
      obj.getWorldPosition(this.point);
      if(ray.distanceSqToPoint(this.point)>6.25||ray.origin.distanceTo(this.point)>38)continue;
      this.ray.far=nearest;
      const hit=this.ray.intersectObject(obj,true).find(h=>{
        let node=h.object;
        while(node&&node!==obj){if(!node.visible)return false;node=node.parent}
        return true;
      });
      if(hit&&hit.distance<nearest){nearest=hit.distance;chosen=item}
    }
    if(chosen&&game.world.collision.cast(ray.origin,ray.direction,Math.max(0,nearest-.09)))return null;
    return chosen;
  }
  update(now){
    if(this.state!=='free'||!this.available||this.x==null||this.game.controller.orbitInput?.press?.drag){this.tip.hidden=true;return}
    if(now<this.hoverTime)return;
    this.hoverTime=now+90;
    const item=this.pick();this.tip.hidden=!item;
    if(!item)return;
    this.tip.textContent=(item.item||item.label)+(this.game.interactionSystem.inRange(item)?' · Click to interact':' · Out of range');
    this.tip.style.left=Math.max(0,Math.min(innerWidth-this.tip.offsetWidth-5,this.x+14))+'px';
    this.tip.style.top=Math.max(0,Math.min(innerHeight-this.tip.offsetHeight-5,this.y+18))+'px';
  }
  settings(card){
    const add=(text,choices,value,change)=>{
      const label=document.createElement('label'),select=document.createElement('select');
      for(const [key,name] of Object.entries(choices))select.add(new Option(name,key));
      select.value=value;select.onchange=()=>change(select.value);label.append(text+' ',select);card.append(label);
    };
    add('Free cursor key',bindings,this.key,key=>{this.key=key;localStorage.setItem('crownvale-cursor-key',key);this.menus.show('controls')});
    add('Free cursor mode',{Hold:'Hold',Toggle:'Toggle'},this.mode,mode=>{this.mode=mode;localStorage.setItem('crownvale-cursor-mode',mode);this.menus.show('controls')});
  }
  get controlRow(){return [this.key==='AltLeft'?'Alt':bindings[this.key],'Show cursor ('+this.mode.toLowerCase()+')']}
}
