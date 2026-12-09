import {TitleScreen} from './titleScreen.js';
import {dialogs} from './components/index.js';
import {setUiAudio} from './components/tokens.js';
import {loadingScreen} from './loadingScreen.js';
import {SaveSystem} from '../systems/SaveSystem.js';
import {savedCharacter} from '../characters/config.js';
import {earlyMenuSounds} from '../audio/menuSounds.js';

// The title screen before the game exists: the animated title scene and the menu show at once
// while the game loads behind them. Title-family pages (title, new-journey confirmation, hero
// choice, quit) work here on their own; anything that needs the game (Continue, Settings,
// Credits) waits for it, showing the loading screen if it is not ready yet. When the game is
// ready, its Menus take over this same title screen without redrawing it (handoff).
export class EarlyTitle{
  constructor(){
    this.host=document.querySelector('#world');this.overlay=document.querySelector('#overlay');
    this.page=null;this.back='title';
    const save=SaveSystem.load();
    this.game={audio:earlyMenuSounds(),hero:save?savedCharacter(save):undefined};
    setUiAudio(this.game.audio);
    this.ready=new Promise(resolve=>{this.markReady=resolve});
    this.titleScreen=new TitleScreen(this);
    this.onKey=e=>{
      if(this.real)return;
      if(dialogs.top){e.preventDefault();e.stopImmediatePropagation();dialogs.top.key(e);return}
      if(this.titleScreen.owns(this.page))this.titleScreen.key(e);
    };
    window.addEventListener('keydown',this.onKey,true);
    let last=performance.now();
    const frame=now=>{
      if(this.real)return;requestAnimationFrame(frame);
      const dt=Math.min(.1,Math.max(0,(now-last)/1000));last=now;
      dialogs.top?.tick(dt);this.titleScreen.backdropFor(this.page);this.titleScreen.tick(dt);
    };
    requestAnimationFrame(frame);
    this.show('title');
  }
  show(page){
    if(this.real){this.handBack();return this.real.show(page)}
    if(this.titleScreen.isTitle(page)){
      this.page=page;this.host.dataset.screen=page;this.overlay.replaceChildren();this.titleScreen.open(page);
      this.titleScreen.backdropFor(page);return;
    }
    this.need().then(()=>this.real.show(page));
  }
  // Resolves once the game has taken over; shows the loading screen meanwhile.
  need(){
    if(!this.real)loadingScreen.reveal();
    return this.ready;
  }
  newGame(){
    if(this.real){this.handBack();return this.real.newGame()}
    SaveSystem.save({heroSelectionVersion:2,hero:this.choice});sessionStorage.setItem('crownvale-start','1');location.reload();
  }
  // Menu state set by the title's items, carried over to the game's Menus.
  handBack(){
    for(const key of ['back','creditsBack','controlsBack','subBack','choice'])if(this[key]!==undefined)this.real[key]=this[key];
  }

  // Called by the game's Menus while it is built: they share this title screen.
  adopt(menus){this.menus=menus;return this.titleScreen}
  // Called once the game runs: its Menus take input and drawing from here on.
  handoff(){
    const menus=this.menus;if(!menus||this.real)return;
    this.real=menus;window.removeEventListener('keydown',this.onKey,true);
    this.titleScreen.menus=menus;this.handBack();
    this.game.audio.dispose();setUiAudio(menus.game.audio);
    menus.show(this.page||'title',{reuse:true});
  }
  // After the loading screen (if it was shown) has closed: run what waited on the game.
  finished(){this.markReady()}
}
