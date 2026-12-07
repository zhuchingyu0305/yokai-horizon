import {animationConfig, liveGait} from '../data/animationConfig.js';

export class GaitPanel {
  constructor(host){
    this.panel=document.createElement('section');
    this.panel.className='gait-panel';
    this.panel.hidden=true;
    this.panel.setAttribute('aria-label','Gait tuning');
    const title=document.createElement('strong');
    title.textContent='Gait tuning';
    this.panel.append(title);
    this.sliders=[];
    this.addSlider('Playback','playback',animationConfig.playback);
    this.addSlider('Movement speed','movement',animationConfig.speedSlider);
    this.status=document.createElement('p');
    const reset=document.createElement('button');
    reset.textContent='Reset to 1×';
    reset.onclick=()=>{for(const slider of this.sliders){slider.value=1;slider.oninput()}};
    this.panel.append(this.status,reset);
    host.append(this.panel);
  }
  addSlider(title,key,{min,max}){
    const label=document.createElement('label'),value=document.createElement('output');
    const input=document.createElement('input');
    input.type='range';input.min=min;input.max=max;input.step=.01;input.value=liveGait[key];
    input.setAttribute('aria-label',title);
    input.oninput=()=>{liveGait[key]=Number(input.value);value.value=liveGait[key].toFixed(2)+'×'};
    input.oninput();
    label.append(title,value,input);this.panel.append(label);this.sliders.push(input);
  }
  toggle(){
    this.panel.hidden=!this.panel.hidden;
    if(!this.panel.hidden&&document.pointerLockElement)document.exitPointerLock();
  }
  update(rig){
    if(this.panel.hidden||!rig.gait?.timing)return;
    const gait=rig.gait,{from,to,blend,rate,cycle}=gait.timing;
    const label=blend<.02?from.name:blend>.98?to.name:from.name+' → '+to.name;
    this.status.textContent=label+' · '+gait.speed.toFixed(2)+' m/s'+
      (label==='idle'?'':' · '+(cycle/rate).toFixed(2)+' s/cycle · '+rate.toFixed(2)+'×')+
      (rig.restHeight?' · '+rig.restHeight.toFixed(2)+' m tall':'');
  }
}
