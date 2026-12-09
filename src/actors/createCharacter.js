import definitions from '../data/npcs.json' with {type:'json'};
import {fitMask} from '../characters/npcMask.js';
import {woodlandEnemy} from './foragingEnemies.js';
import {yokai,yokaiKinds} from './yokai.js';
import {actor} from '../characters/vrmLoader.js';
export {createPlayer} from '../characters/wayfarer.js';
export function createEnemy(kind){
  if(kind==='boar'||kind==='slime')return woodlandEnemy(kind);
  if(yokaiKinds.includes(kind))return yokai(kind);
  const def=definitions.find(n=>n.encounterKind===kind);
  if(!def)return actor('BriarWolf');
  const root=actor(def.model);root.name=def.name;root.userData.def=def;
  root.userData.ready.then(()=>fitMask(root));return root;
}
