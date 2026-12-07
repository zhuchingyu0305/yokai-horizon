import {buildings,tower,mill,inn,inLot,lotPoint} from '../data/westmere.js';
import {height} from '../terrain/region.js';

// Version only the village coordinates. Quest flags, inventories and harvest IDs are independent.
export function migrateVillage(save){
  if(save.westmereLayout===1)return save;
  function relocate(p){
    if(!p)return p;
    if(Math.abs(p.x-1)<1.8&&Math.abs(p.z+9)<1.6){
      const q=lotPoint(inn,0,2);return {...p,...q,y:height(inn.x,inn.z)+.18};
    }
    const b=[...buildings,tower,mill].find(b=>inLot(b,p.x,p.z,.60));
    if(!b)return p;
    const q=lotPoint(b,0,b.d/2+2.15);
    return {...p,...q,y:height(q.x,q.z)};
  }
  return {...save,westmereLayout:1,position:relocate(save.position),
    provisions:save.provisions?{...save.provisions,drops:save.provisions.drops?.map(relocate)}:save.provisions};
}
