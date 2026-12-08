// Settings → Graphics beyond the frame pacer: the quality preset (Low / Medium / High, stored as
// crownvale-quality by RegionHUD and applied through post.quality) plus per-feature overrides.
// Changing a feature away from the preset's value makes the preset read "Custom"; picking a
// preset again clears the overrides. Render scale is independent of the preset.
const KEY='crownvale-graphics';
export const PRESETS={
  Low:{shadows:false,ao:false,bloom:false,grass:.35},
  Medium:{shadows:true,ao:false,bloom:true,grass:.7},
  High:{shadows:true,ao:true,bloom:true,grass:1},
};
const FEATURES=['shadows','ao','bloom','grass'];

export class GraphicsSettings{
  constructor(game){
    this.game=game;this.level='Medium';
    try{this.o=JSON.parse(localStorage.getItem(KEY))||{}}catch{this.o={}}
  }
  get quality(){return this.level}
  get custom(){return FEATURES.some(k=>k in this.o)}
  value(key){if(key==='scale')return this.o.scale??1;return this.o[key]??PRESETS[this.level][key]}
  save(){localStorage.setItem(KEY,JSON.stringify(this.o))}
  set(key,v){
    if(key!=='scale'&&PRESETS[this.level][key]===v)delete this.o[key];
    else if(key==='scale'&&v===1)delete this.o.scale;
    else this.o[key]=v;
    this.save();this.apply();this.game.resize();
  }
  setQuality(level){
    for(const k of FEATURES)delete this.o[k];this.save();
    this.game.region.setQuality(level);// → Game's quality callback → apply()
  }
  reset(){this.o={};this.save();this.game.region.setQuality('Medium')}
  // Called by the quality callback in Game.js (before resize).
  apply(level=this.level){
    this.level=PRESETS[level]?level:'Medium';const g=this.game;
    g.post.features({shadows:this.o.shadows??null,ao:this.o.ao??null,bloom:this.o.bloom??null});
    g.world.grass.density(this.value('grass'));
    g.post.baseScale(this.value('scale'));
  }
}
