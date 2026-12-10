import * as T from 'three';
import {yokai} from '../actors/yokai.js';

// Render each yokai once in the menu's portrait studio and keep the picture for the journal.
const portraits=new Map();
export function yokaiPortrait(menus,kind,image){
  image.alt=kind;
  if(!portraits.has(kind)){
    const {studio,painter,figure,previewCanvas}=menus,model=yokai(kind),height=model.userData.height||1.2;
    const lens=new T.PerspectiveCamera(30,220/230,.1,20);
    // Stay beyond 1.2 m: the world haze shader screen-doors surfaces closer than that to the camera.
    const reach=Math.max(1.6,height*1.9);
    lens.position.set(reach*.42,height*.62,reach);lens.lookAt(0,height*.5,0);
    try{
      studio.add(model);figure.visible=false;model.rotation.y=-.35;
      model.userData.animate?.('idle',0,null);model.updateMatrixWorld(true);
      painter.render(studio,lens);portraits.set(kind,previewCanvas.toDataURL('image/webp'));
    }finally{studio.remove(model);figure.visible=true}
  }
  image.src=portraits.get(kind);
}
