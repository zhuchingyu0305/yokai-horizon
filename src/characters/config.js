import anaModel from '../../character/Ana.vrm?url';

export const mainCharacter='Ana';
export const playableCharacters=[mainCharacter,'Liora','Rowan'];
export function savedCharacter(save){
  return save.heroSelectionVersion===2&&playableCharacters.includes(save.hero)?save.hero:mainCharacter;
}

// Paths are served by Vite from public/assets/characters/.
export const characterFiles=Object.fromEntries(['Liora','Rowan','Elowen','Marta','Pip','Bran','Aya','Nell','Bandit','Guardian'].map(name=>[name,'assets/characters/'+name+'.vrm']));
characterFiles.Ana=anaModel;
characterFiles.BriarWolf='assets/characters/BriarWolf.glb';
