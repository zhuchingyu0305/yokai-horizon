// Akari is the main heroine. character/Ana.vrm stays in the repo as a backup and is not loaded.
// The game loads character/web/akari.vrm: the same model with WebP textures (half the size), made
// from character/akari.vrm by `python3 scripts/compress_vrm.py character/akari.vrm character/web/akari.vrm`.
import akariModel from '../../character/web/akari.vrm?url';

export const mainCharacter='Akari';
export const playableCharacters=[mainCharacter,'Liora','Rowan'];
// Hero ids from older saves, mapped to the current ones.
const legacyHeroes={Ana:'Akari'};
export function heroId(name){return legacyHeroes[name]??name}
export function savedCharacter(save){
  const hero=heroId(save.hero);
  return save.heroSelectionVersion===2&&playableCharacters.includes(hero)?hero:mainCharacter;
}

// Paths are served by Vite from public/assets/characters/.
export const characterFiles=Object.fromEntries(['Liora','Rowan','Elowen','Marta','Pip','Bran','Aya','Nell','Bandit','Guardian'].map(name=>[name,'assets/characters/'+name+'.vrm']));
characterFiles.Akari=akariModel;
characterFiles.BriarWolf='assets/characters/BriarWolf.glb';

// Face portraits rendered from the hero's VRM (HUD, character screen, save slot). Others render live.
export const heroPortraits={Akari:'assets/portraits/akari.png'};
