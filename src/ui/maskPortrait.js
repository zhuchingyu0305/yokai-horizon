import * as T from 'three';

// Render the fitted character with the existing inventory portrait studio.
const cache=new WeakMap();
export function maskPortrait(menus,npc,image,mood='default'){
  const spec=npc.userData.maskRig?.spec;
  image.alt=spec?npc.name+' wearing '+spec.name:npc.name+' in an artisan mask';
  if(spec?.icon&&!image.getAttribute('src'))image.src=spec.icon;
  npc.userData.ready.then(()=>{
    if(!npc.userData.maskRig)return;
    if(!cache.has(npc))cache.set(npc,new Map());
    const portraits=cache.get(npc);
    if(!portraits.has(mood)){
      const {studio,painter,figure}=menus,{parent,visible}=npc,rotation=npc.rotation.clone(),position=npc.position.clone();
      const lens=new T.PerspectiveCamera(29,220/230,.025,6);
      // MToon keeps per-renderer shadow uniforms on the material itself. Give the
      // unshadowed portrait studio its own copies before rendering in a second context.
      const originalMaterials=new Map(),copies=new Map();
      const clone=m=>{if(!copies.has(m))copies.set(m,m.clone());return copies.get(m)};
      npc.traverse(o=>{if(o.isMesh){originalMaterials.set(o,o.material);o.material=Array.isArray(o.material)?o.material.map(clone):clone(o.material)}});
      try{
        studio.add(npc);npc.visible=true;figure.visible=false;npc.position.set(0,0,0);npc.rotation.set(0,0,0);
        const mask=npc.userData.maskRig.mount,center=mask.getWorldPosition(new T.Vector3()),orientation=mask.getWorldQuaternion(new T.Quaternion());
        center.add(new T.Vector3(0,.052*npc.scale.y,0).applyQuaternion(orientation));
        lens.position.copy(center).add(new T.Vector3(.12,.028,1.10).applyQuaternion(orientation).multiplyScalar(npc.scale.y));
        lens.up.set(0,1,0).applyQuaternion(orientation);lens.lookAt(center);
        painter.render(studio,lens);portraits.set(mood,menus.previewCanvas.toDataURL('image/webp'));
      }finally{
        for(const [mesh,material] of originalMaterials)mesh.material=material;
        for(const material of copies.values())material.dispose();
        parent.add(npc);npc.position.copy(position);npc.rotation.copy(rotation);npc.visible=visible;figure.visible=true;npc.updateMatrixWorld(true)}
    }
    image.src=portraits.get(mood);
  });
}
