import {isSwordAttack,SwordLayer} from './swordLayer.js';
import {animationConfig} from '../data/animationConfig.js';
import {Locomotion} from './locomotion.js';
import * as T from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {VRMLoaderPlugin,VRMUtils} from '@pixiv/three-vrm';
import {Motion} from './animationStateMachine.js';
import {characterFiles,mainCharacter} from './config.js';
import {assets} from '../core/assets.js';

// Spring bones (hair, cloth) run within this distance of the camera target; set lower by the Mobile preset.
export const springRange={value:45};
const loader=new GLTFLoader().register(parser=>new VRMLoaderPlugin(parser));
// Playable heroes: VRoid skirts collide only with the thighs and sleeves with nothing, so hands
// sank into wide skirts and sleeves into the body. Skirt and coat-skirt joints also collide with
// the forearms and hands; sleeves with the torso and thighs.
function heroSpringColliders(vrm){
  const manager=vrm?.springBoneManager;if(!manager)return;
  const groups=[...manager.colliderGroups],pick=re=>groups.filter(g=>re.test(g.name??''));
  const legs=pick(/UpperLeg/),arms=pick(/LowerArm|_Hand/),torso=pick(/Spine|UpperChest/);
  for(const joint of manager.joints){
    const extra=/Skirt/.test(joint.bone.name)?[...legs,...arms]:/Sleeve/.test(joint.bone.name)?[...legs,...torso]:null;
    if(extra)joint.colliderGroups=[...new Set([...joint.colliderGroups,...extra])];
  }
}
// Bounds of a mesh in its rest pose. The model is still in its bind pose here, so the geometry's own
// box gives the same answer as skinning every vertex (Box3 precise mode) at a fraction of the cost.
function restBox(mesh){
  mesh.geometry.boundingBox??mesh.geometry.computeBoundingBox();
  return mesh.geometry.boundingBox.clone().applyMatrix4(mesh.matrixWorld);
}
export function actor(name){
  const root=new T.Group();root.name=name;
  const wolf=name==='BriarWolf';
  const builtin='assets/characters/'+name+(wolf?'.glb':'.vrm');
  const load=url=>assets.load('characters',url,buffer=>loader.parseAsync(buffer,''));
  root.userData.ready=load(characterFiles[name]||builtin).catch(error=>{
    if(characterFiles[name]===builtin)throw error;
    return load(builtin);
  }).then(gltf=>{
    const vrm=gltf.userData.vrm,model=gltf.scene;
    if(vrm?.meta.metaVersion==='0')VRMUtils.rotateVRM0(vrm);
    model.traverse(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true;o.frustumCulled=false}});
    const mount=root.userData.visualRoot||root;
    const hero=name===mainCharacter;
    if(hero||root.userData.visualRoot)heroSpringColliders(vrm);
    if(hero||root.userData.visualRoot){
      model.updateMatrixWorld(true);
      const bounds=new T.Box3();model.traverse(o=>{if(o.isMesh)bounds.union(restBox(o))});
      // The hero's height is soles to the top of the head: leave out the hair mesh
      // (fringe, ahoge, accessories), which stands above the scalp.
      const body=new T.Box3();
      if(hero)model.traverse(o=>{if(o.isMesh&&!/hair/i.test(o.name+' '+(o.parent?.name??'')))body.union(restBox(o))});
      const height=(body.isEmpty()?bounds:body).max.y-bounds.min.y;
      if(Number.isFinite(height)&&height>0){
        const visual=new T.Group();
        visual.scale.setScalar(hero?animationConfig.heroHeight/height:1);
        visual.position.y=-bounds.min.y*visual.scale.y;
        visual.add(model);mount.add(visual);
        root.userData.restHeight=height*visual.scale.y;
      }else mount.add(model);
    }else mount.add(model);
    root.updateMatrixWorld(true);
    const bone=n=>vrm?.humanoid.getNormalizedBoneNode(n)||model.getObjectByName(n);
    const motion=new Motion(model,bone,wolf);const gait=vrm?new Locomotion(root,vrm,name):null;let age=root.id%11*.36;const previous=root.position.clone();
    const swordLayer=vrm?new SwordLayer(vrm.humanoid):null;
    root.userData.gait=gait;
    const springs=root.userData.visualRoot?Array.from(vrm?.springBoneManager?.joints??[],j=>({j,gravity:j.settings.gravityPower,drag:j.settings.dragForce})):[];let buoyancy=0;
    const materials=new Set();model.traverse(o=>{if(o.isMesh)for(const m of [].concat(o.material))if(m.emissive)materials.add(m)});
    root.userData.animate=(state,dt,target,serial)=>{
      age+=dt;
      root.userData.maskRig?.restore();
      swordLayer?.restore();
      const pacing=wolf&&['walk','run','sprint'].includes(state)?T.MathUtils.clamp(root.position.distanceTo(previous)/(Math.max(dt,.001)*1.9),animationConfig.playback.min,animationConfig.playback.max):1;
      const masked=vrm&&isSwordAttack(state);
      const base=masked?(root.userData.baseState||(root.position.distanceToSquared(previous)>.000001?'run':'idle')):state;
      previous.copy(root.position);motion.update(base,dt*pacing,masked?undefined:serial);
      if(vrm){
        gait.update(base,dt,target);swordLayer.update(state,dt,serial);root.userData.poseWeapon?.(dt);gait.steadyHead(base);
        root.userData.maskRig?.update(dt);
        const distant=target&&root.position.distanceToSquared(target.position)>springRange.value**2&&!root.userData.visualRoot;
        if(vrm.lookAt)vrm.lookAt.target=gait.gaze;
        const exp=vrm.expressionManager;
        exp?.setValue('blink',Math.max(0,1-Math.abs((age%3.9)-3.65)/.1));
        exp?.setValue('happy',state==='talk'?.55:0);exp?.setValue('aa',state==='talk'?Math.abs(Math.sin(age*9))*.78:0);
        exp?.setValue('angry',state==='heavy'||state.startsWith('combo')?.55:0);exp?.setValue('surprised',state==='hurt'?.9:0);
        if(state.startsWith('swim')||buoyancy>.001){
          buoyancy=T.MathUtils.damp(buoyancy,state.startsWith('swim')&&state!=='swimExit'?1:0,7,dt);
          if(buoyancy<.001)buoyancy=0;
          for(const {j,gravity,drag} of springs){j.settings.gravityPower=gravity*(1-buoyancy*1.22);j.settings.dragForce=T.MathUtils.lerp(drag,.7,buoyancy)}
        }
        if(distant){vrm.humanoid.update();exp?.update()}else vrm.update(dt);
      }
      for(const m of materials)m.emissive.setHex(state==='hurt'?0x89392e:0);
    };
    root.userData.animate('idle',.016);
    root.userData.vrm=vrm;
    return model;
  }).catch(error=>{console.error('Character could not load',name,error);return null});
  return root;
}
