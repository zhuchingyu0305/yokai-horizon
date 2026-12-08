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
// The sliders and Invert Y are in Settings → Controls (src/ui/settingsScreen.js).
