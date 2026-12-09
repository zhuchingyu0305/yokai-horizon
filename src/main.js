import './core/keyBindings.js';// first: key translation runs before every other key listener
import './style.css';
import './ui/journal.css';
import './touch/mobileShell.js';// phones and tablets: viewport, rotate screen, fullscreen, PWA
import {loadingScreen,nightAt} from './ui/loadingScreen.js';
import {SaveSystem} from './systems/SaveSystem.js';

// First start: the title scene and its menu show at once (EarlyTitle, which loads only the title
// code, its artwork and the menu sounds). The game (code, renderer, world, textures, shaders) loads
// behind it; characters and audio keep loading in the background after that, and the loading
// screen appears only if the player picks Continue (or Settings) before the game is ready.
// After "New Game" the page reloads straight into play, so that start waits for everything.
async function boot(){
  const intoPlay=sessionStorage.getItem('crownvale-start')==='1';
  const save=SaveSystem.load(),hasSave=!!save;
  const plan=['code','renderer','world',...(hasSave?['save']:[]),'textures',...(intoPlay?['characters','extract','audio']:[]),'shaders'];
  loadingScreen.open(plan,{boot:!intoPlay,night:intoPlay&&nightAt(save?.time??8)});
  let early=null;
  if(!intoPlay){// the title first; the game loads once its fade-in has finished
    const {EarlyTitle}=await import('./ui/earlyTitle.js');early=new EarlyTitle();await early.titleScreen.shown;
  }

  const [{Game},{steps,loadTextures,reportFailures,loadInBackground}]=await loadingScreen.step('code',()=>Promise.all([import('./core/Game.js'),import('./core/bootSteps.js')]));
  const game=new Game();game.earlyTitle=early;
  if(import.meta.env.DEV)window.__game=game;// dev server only: lets tests and the console reach the game
  await game.init(document.querySelector('#game'),phase=>phase==='save'&&!hasSave?Promise.resolve():loadingScreen.begin(phase));
  loadingScreen.end();

  await loadingScreen.step('textures',loadTextures);
  if(intoPlay){
    await loadingScreen.step('characters',steps.characters);
    await loadingScreen.step('extract',steps.extract);
    await loadingScreen.step('audio',steps.audio);
    await reportFailures();
  }
  await loadingScreen.step('shaders',report=>steps.shaders(game,report));
  early?.handoff();
  game.start();
  loadInBackground(game);

  await loadingScreen.finish();
  early?.finished();
}

boot().catch(error=>loadingScreen.fail(error));
