// Settings → Graphics beyond the frame pacer: the quality preset (Low / Medium / High, stored as
// crownvale-quality by RegionHUD and applied through post.quality) plus per-feature overrides.
// Changing a feature away from the preset's value makes the preset read "Custom"; picking a
// preset again clears the overrides. Render scale is independent of the preset.
import {device} from '../touch/device.js';
import {springRange} from '../characters/vrmLoader.js';
const KEY='crownvale-graphics';
export const PRESETS={
  Low:{shadows:false,ao:false,bloom:false,grass:.35},
  Medium:{shadows:true,ao:false,bloom:true,grass:.7},
  High:{shadows:true,ao:true,bloom:true,grass:1},
  // Phones and tablets (the default there): ~70% render scale, pixel ratio capped at 1.5, one
  // 1024 px shadow map, no AO, light bloom, sparse grass, fewer motes, short view distance,
  // spring bones only on Akari and very close characters.
  Mobile:{shadows:true,ao:false,bloom:true,grass:.3},
};
const FEATURES=['shadows','ao','bloom','grass'];
export const defaultQuality=()=>device.mobile?'Mobile':'Medium';

export class GraphicsSettings{
  constructor(game){
    this.game=game;this.level='Medium';
    try{this.o=JSON.parse(localStorage.getItem(KEY))||{}}catch{this.o={}}
  }
  get quality(){return this.level}
  get custom(){return FEATURES.some(k=>k in this.o)}
  // Battery saver: 30 FPS and 80% of the chosen render scale.
  get saver(){return !!this.o.saver}
  setSaver(on){if(on)this.o.saver=true;else delete this.o.saver;this.save();this.game.pacer.set('saver',on);this.apply();this.game.resize()}
  value(key){if(key==='scale')return this.o.scale??1;if(key==='sharpen')return this.o.sharpen??.3;return this.o[key]??PRESETS[this.level][key]}
  save(){localStorage.setItem(KEY,JSON.stringify(this.o))}
  set(key,v){
    if(key!=='scale'&&PRESETS[this.level][key]===v)delete this.o[key];
    else if(key==='scale'&&v===1)delete this.o.scale;
    else if(key==='saver'){this.setSaver(v);return}
    else this.o[key]=v;
    this.save();this.apply();this.game.resize();
  }
  setQuality(level){
    for(const k of FEATURES)delete this.o[k];this.save();
    this.game.region.setQuality(level);// → Game's quality callback → apply()
  }
  reset(){const saver=this.saver;this.o={};this.save();if(saver)this.game.pacer.set('saver',false);this.game.region.setQuality(defaultQuality())}
  // Called by the quality callback in Game.js (before resize).
  apply(level=this.level){
    this.level=PRESETS[level]?level:'Medium';const g=this.game;
    g.post.features({shadows:this.o.shadows??null,ao:this.o.ao??null,bloom:this.o.bloom??null});
    g.world.grass.density(this.value('grass'));
    g.world.grass.lod?.({Low:.75,Medium:1,High:1.4,Mobile:.7}[this.level]);// grass, tree-detail and billboard distances
    g.post.baseScale(this.value('scale')*(this.saver?.8:1));
    g.post.sharpen(this.value('sharpen'));// contrast-adaptive sharpening, independent of the preset (default 30%)
    const mobile=this.level==='Mobile';
    springRange.value=mobile?8:45;
    g.scene.getObjectByName('drift-motes')?.geometry.setDrawRange(0,mobile?240:Infinity);
  }
}
