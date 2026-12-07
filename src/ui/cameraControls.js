const ranges=[
  {key:'sensitivity',label:'Mouse sensitivity',min:.25,max:2.5},
  {key:'zoomSpeed',label:'Zoom speed',min:.25,max:2.5},
];
const prefix='crownvale-orbit-';
export function loadCameraControls(orbit){
  for(const {key,min,max} of ranges){
    const value=Number(localStorage.getItem(prefix+key));
    if(value>=min&&value<=max)orbit[key]=value;
  }
  orbit.invertY=localStorage.getItem(prefix+'invertY')==='true';
}
export function showCameraControls(card,orbit){
  for(const {key,label,min,max} of ranges){
    const row=document.createElement('label'),slider=document.createElement('input'),value=document.createElement('output');
    row.className='orbit-setting';
    slider.type='range';slider.min=min;slider.max=max;slider.step=.05;slider.value=orbit[key];
    slider.setAttribute('aria-label',label);
    value.value=orbit[key].toFixed(2)+'×';
    slider.oninput=()=>{
      orbit[key]=Number(slider.value);value.value=orbit[key].toFixed(2)+'×';
      localStorage.setItem(prefix+key,slider.value);
    };
    row.append(label,slider,value);card.append(row);
  }
  const row=document.createElement('label'),invert=document.createElement('input');
  row.className='orbit-setting';invert.type='checkbox';invert.checked=orbit.invertY;
  invert.onchange=()=>{orbit.invertY=invert.checked;localStorage.setItem(prefix+'invertY',String(invert.checked))};
  row.append('Invert Y',invert);card.append(row);
}
