import assert from 'node:assert/strict';
import {MusicPlayer} from '../src/audio/MusicPlayer.js';
import {musicArea} from '../src/audio/EnvironmentAudio.js';
import {musicTracks} from '../src/audio/catalog.js';
import {readFile} from 'node:fs/promises';

for(const [key,[,name,id]] of Object.entries(musicTracks)){
  const credits=await readFile('CREDITS.md','utf8');assert(credits.includes(name)&&credits.includes(id));
  for(const codec of ['ogg','mp3']){
    const bytes=await readFile('public/audio/music/'+key+'.'+codec);
    assert(bytes.length>100000);if(codec==='ogg')assert.equal(bytes.toString('ascii',0,4),'OggS');
  }
}
assert.deepEqual([[0,0],[8,26],[4,-23],[-22,-32]].map(([x,z])=>musicArea({x,z})),['westmere','greenwake','hollowroot','archive']);
const node=()=>({connect(){},disconnect(){},gain:{value:0,setTargetAtTime(n){this.value=n},cancelAndHoldAtTime(){},linearRampToValueAtTime(n){this.value=n}}});
const ctx={currentTime:1,createGain:node,createMediaElementSource:node};
const music=new MusicPlayer(ctx,node());
let failOgg=false;
globalThis.Audio=class{
  currentTime=0;duration=150;
  canPlayType(){return 'probably'}
  play(){return failOgg&&this.src.endsWith('.ogg')?Promise.reject(new Error('codec')):Promise.resolve()}
  pause(){}removeAttribute(){}load(){}
};
const base={area:'westmere',combat:false,dialogue:false,night:false};
async function update(t,overrides={}){ctx.currentTime=t;music.update({...base,...overrides});await new Promise(resolve=>setImmediate(resolve))}
await update(1,{title:true});assert.equal(music.active.key,'title');
await update(2);await update(4,{area:'greenwake'});await update(5);assert.equal(music.active.key,'title');
await update(8);assert.equal(music.active.key,'westmere');assert.equal(music.channels.length,2);
await update(12,{combat:true});assert.equal(music.active.key,'combat');assert.equal(music.channels.length,2);
await update(15.9);assert.equal(music.active.key,'combat');
await update(16);assert.equal(music.active.key,'westmere');await update(20,{dialogue:true});assert(music.level<.5);
await update(21,{night:true});await update(24,{night:true});assert.equal(music.active.key,'night');
await update(28,{night:true});music.active.media.onended();assert(music.restUntil>=73&&music.restUntil<=88);
await update(60,{night:true});assert.equal(music.active,null);
failOgg=true;await update(90,{night:true});assert(music.active.media.src.endsWith('night.mp3'));
console.log('Passed track credits and formats, area selection, border debounce, overlap limit, combat release, ducking, night silence and MP3 fallback.');
