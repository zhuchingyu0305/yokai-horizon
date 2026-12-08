import * as T from 'three';
import {assets} from './assets.js';
import {loadingScreen,nightAt} from '../ui/loadingScreen.js';
import items from '../data/items.json';
import masks from '../data/masks.json';
import {titleArt} from '../ui/titleScene.js';

// Loading steps shared by the first start and by Continue (when the background load has not
// finished yet). Every step waits on real work: downloads, parsing, shader compilation.

const base=import.meta.env.BASE_URL||'/';
const imageList=()=>[...new Set([
  ...Object.values(items).map(item=>item.icon&&'assets/'+item.icon),
  ...Object.values(masks).map(mask=>mask.icon),
  ...titleArt.urls,
  ...['archive','outlook','portrait'].map(name=>'assets/journal/'+name+'.webp'),
].filter(Boolean))];
const keep=[];// decoded UI images stay referenced so later menus show them instantly

export function loadTextures(report){
  const urls=imageList();let done=0;
  const manager=new T.LoadingManager();
  manager.onProgress=(url,loaded,total)=>report(loaded/total,assets.name(url),`${loaded} / ${total}`);
  const loader=new T.ImageLoader(manager);
  report(0,'',`0 / ${urls.length}`);
  return Promise.all(urls.map(url=>new Promise(resolve=>loader.load(url,image=>{keep.push(image);done++;resolve()},undefined,()=>{done++;resolve()}))));
}

const ogg=typeof document!=='undefined'&&document.createElement('audio').canPlayType('audio/ogg; codecs="vorbis"')!=='';
const audioFiles=[
  ...['birds','river'].map(name=>base+'audio/ambience/'+name+(ogg?'.ogg':'.mp3')),
  ...['footstep00','footstep03','footstep06','bookFlip1','creak2','drawKnife2','handleCoins2','knifeSlice2'].map(name=>base+'audio/foley/'+name+'.wav'),
];
let audioJob=null;
export function prefetchAudio(){return audioJob??=Promise.allSettled(audioFiles.map(url=>assets.load('audio',url)))}

const countText=p=>p.count?`${p.done} / ${p.count}`:'';
export const steps={
  characters:report=>assets.until(['characters'],'download',p=>report(p.fraction,p.file,countText(p))),
  extract:report=>assets.until(['characters'],'parse',p=>report(p.fraction,p.file,countText(p))),
  audio:report=>{prefetchAudio();return assets.until(['audio'],'download',p=>report(p.fraction,p.file,countText(p)))},
  shaders:async(game,report)=>{
    report(0,'materials · post-processing');
    await game.renderer.compileAsync(game.scene,game.camera);
    game.post.render();// first frame through the post chain compiles its passes and shadow maps
  },
};

// Failed character or audio files: say so, offer Retry (reload) or carry on without them.
export async function reportFailures(){
  const failed=assets.failures();if(!failed.length)return;
  const list=[...new Set(failed.map(job=>assets.name(job.url)))];
  await loadingScreen.fail(new Error(`${list.length} file${list.length>1?'s':''} could not be loaded:\n${list.join('\n')}`),{skipLabel:'Continue anyway'});
}

// Background work after the title appears; Continue waits on it through the loading screen.
export function loadInBackground(game){
  return game.background??=(async()=>{
    prefetchAudio();
    await assets.until(['characters'],'parse');
    await Promise.allSettled([audioJob]);
    await game.renderer.compileAsync(game.scene,game.camera);
    game.backgroundDone=true;
  })();
}

export function backgroundBusy(game){
  return !game.backgroundDone||assets.pending(['characters','audio']);
}

// Continue: the loading screen covers whatever is still loading in the background, then streams
// the world in around the saved position and compiles and draws the first frame from the player's
// camera, so play starts without a hitch. Continues automatically.
export async function finishLoading(game,beforeClose){
  const busy=backgroundBusy(game);
  const plan=[...(busy?['characters','extract','audio']:[]),'place','arrive'];
  loadingScreen.open(plan,{night:nightAt(game.clock.hours)});
  if(busy){
    await loadingScreen.step('characters',steps.characters);
    await loadingScreen.step('extract',steps.extract);
    await loadingScreen.step('audio',steps.audio);
    await reportFailures();
  }
  await loadingScreen.step('place',()=>{game.world.stream.update(game.player.root.position);game.controller.followCamera.update(1/60,game.controller)});
  await loadingScreen.step('arrive',async report=>{
    await loadInBackground(game);
    await game.renderer.compileAsync(game.scene,game.camera);
    game.post.render();report(1);
  });
  await loadingScreen.finish({beforeClose});
  return true;
}
