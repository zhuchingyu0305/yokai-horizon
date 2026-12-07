import {Blade} from './blade.js';
import {mainCharacter} from './config.js';
import * as T from 'three';
import {shape,box,pole,spike,paint} from '../shaders/palette.js';
import {actor} from './vrmLoader.js';

export function createPlayer(name=mainCharacter){
  const root=actor(name),visual=new T.Group();
  visual.name='Player visuals';
  root.add(visual);root.userData.visualRoot=visual;
  const blade=new Blade(visual);
  root.userData.ready.then(()=>blade.bind(root.userData.vrm));
  root.userData.poseWeapon=dt=>blade.pose(dt);
  const wing=new T.Group(),wg=new T.BufferGeometry();
  wg.setAttribute('position',new T.Float32BufferAttribute([-2,.12,-.25,0,.4,.56,-.7,-.05,-.74,-.7,-.05,-.74,0,.4,.56,0,.06,-.48,0,.06,-.48,0,.4,.56,.7,-.05,-.74,.7,-.05,-.74,0,.4,.56,2,.12,-.25],3));wg.computeVertexNormals();
  visual.add(wing);wing.position.set(0,1.59,-.05);const sail=paint('#efb976').clone();sail.side=T.DoubleSide;shape(wing,wg,sail,0,0,0);wing.visible=false;
  Object.assign(root.userData,{wing,blade,trail:blade.trail});
  return {root,sword:blade.sword};
}
