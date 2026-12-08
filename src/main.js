import './core/keyBindings.js';// first: key translation runs before every other key listener
import './style.css';
import './ui/journal.css';
import {loadingScreen,nightAt} from './ui/loadingScreen.js';
import {SaveSystem} from './systems/SaveSystem.js';
import {steps,loadTextures,reportFailures,loadInBackground} from './core/bootSteps.js';

// First start: no loading screen, just the title artwork while code, renderer, world, UI textures
// and shaders load; then the title menu. Characters and audio keep loading in the background, and
// the loading screen appears once the player picks Continue (or New Game).
// After "New Game" the page reloads straight into play, so that start waits for everything.
async function boot(){
  const intoPlay=sessionStorage.getItem('crownvale-start')==='1';
  const save=SaveSystem.load(),hasSave=!!save;
  const plan=['code','renderer','world',...(hasSave?['save']:[]),'textures',...(intoPlay?['characters','extract','audio']:[]),'shaders'];
  loadingScreen.open(plan,{boot:!intoPlay,night:intoPlay&&nightAt(save?.time??8)});

  const {Game}=await loadingScreen.step('code',()=>import('./core/Game.js'));
  const game=new Game();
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
  game.start();
  loadInBackground(game);

  await loadingScreen.finish();
  window.dispatchEvent(new Event('loader-done'));// the title then shows its own "Press any key"
}

boot().catch(error=>loadingScreen.fail(error));
