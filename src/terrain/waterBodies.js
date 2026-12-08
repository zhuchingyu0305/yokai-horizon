import {height,riverX} from './region.js';
import {pondRadius,reedPond} from './frontiers.js';
export function waterSurface(x,z){
  if(pondRadius(x,z)<=1.3)return reedPond.level;
  if(z>=590&&Math.abs(x)<=850)return 0;
  if(Math.hypot((x-38)/23,(z-46)/31)<=1)return -.215;
  if(Math.abs(z)<=223&&Math.abs(x-riverX(z))<=7.2)return -.22;
  return null;
}
export function depthAt(x,z){
  const level=waterSurface(x,z);return level===null?0:Math.max(0,level-height(x,z));
}
