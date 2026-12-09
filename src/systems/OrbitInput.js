import {MathUtils} from 'three';
import {cameraConfig} from '../data/cameraConfig.js';

const cfg=cameraConfig.orbit;
export class OrbitInput {
  constructor(player,canvas){
    this.player=player;
    this.canvas=canvas;
    const host=canvas.parentElement||canvas;
    this.sensitivity=1;
    this.zoomSpeed=1;
    this.invertY=false;
    const on=(name,fn)=>host.addEventListener(name,fn,true);
    on('pointerdown',e=>this.down(e));
    on('pointermove',e=>this.move(e));
    on('pointerup',e=>this.up(e));
    on('pointercancel',()=>this.cancel());
    on('lostpointercapture',e=>{if(this.press?.id===e.pointerId)this.cancel()});
    on('click',e=>{
      if(this.swallowClick){this.swallowClick=false;e.preventDefault();e.stopImmediatePropagation()}
    });
    on('contextmenu',e=>{if(this.surface(e.target)&&player.freeOrbit)e.preventDefault()});
    on('auxclick',e=>{if(e.button===1&&this.surface(e.target))e.preventDefault()});
    host.addEventListener('wheel',e=>{
      if(!this.surface(e.target))return;
      e.preventDefault();
      if(e.deltaY&&this.selectInteraction?.(Math.sign(e.deltaY)))return;
      const units=e.deltaMode===1?16:e.deltaMode===2?canvas.clientHeight:1;
      player.zoom=MathUtils.clamp(player.zoom+e.deltaY*units*cfg.wheelScale*this.zoomSpeed,cfg.minDistance,cfg.maxDistance);
    },{passive:false});
  }
  surface(target){
    return this.player.enabled!==false&&(target===this.canvas||Boolean(target?.closest?.('#hud')));
  }
  down(e){
    this.swallowClick=false;
    const p=this.player;
    if(e.pointerType==='touch'||!this.surface(e.target)||(p.mouseSuspended&&!p.freeOrbit)||this.press)return;// touch: src/touch/TouchControls.js
    if(e.button===1){e.preventDefault();this.resetBehind();return}
    if(e.button!==0&&e.button!==2)return;
    if(e.target!==this.canvas&&!p.freeOrbit)return;
    this.press={id:e.pointerId,button:e.button,x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,drag:false,free:p.freeOrbit};
    if(document.pointerLockElement!==this.canvas)e.target.setPointerCapture?.(e.pointerId);
  }
  move(e){
    const p=this.player;
    if(p.enabled===false||(p.mouseSuspended&&!p.freeOrbit))return;
    if(document.pointerLockElement===this.canvas&&!p.freeOrbit){
      if(p.ignoreNextLook){p.ignoreNextLook=false;return}
      this.rotate(e.movementX,e.movementY);
      return;
    }
    const g=this.press;
    if(!g||g.id!==e.pointerId)return;
    if(!g.drag&&Math.hypot(e.clientX-g.startX,e.clientY-g.startY)<cfg.dragThreshold)return;
    g.drag=true;
    this.rotate(e.clientX-g.x,e.clientY-g.y);
    g.x=e.clientX;g.y=e.clientY;
  }
  up(e){
    const g=this.press;
    if(!g||g.id!==e.pointerId||g.button!==e.button)return;
    if(document.pointerLockElement!==this.canvas)this.move(e);
    this.swallowClick=g.drag;
    if(!g.free&&!g.drag&&g.button===0&&!this.player.mouseSuspended)this.player.clickAttack=true;
    this.press=null;
  }
  cancel(){
    if(this.press)this.swallowClick=true;
    this.press=null;
  }
  rotate(dx,dy){
    const gain=cfg.radiansPerPixel*this.sensitivity;
    this.player.yaw-=dx*gain;this.player.lastLook=performance.now();
    this.player.pitch=MathUtils.clamp(this.player.pitch+dy*gain*(this.invertY?-1:1),cfg.minPitch,cfg.maxPitch);
  }
  resetBehind(){
    this.player.yaw=this.player.player.rotation.y+Math.PI;
    this.player.pitch=cfg.defaultPitch;
  }
}
