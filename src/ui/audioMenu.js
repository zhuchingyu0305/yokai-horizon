import {musicTracks,sourcePage,attribution,foley} from '../audio/catalog.js';

export function audioSettings(card,audio){
  for(const [key,label] of Object.entries({master:'Master',music:'Music',ambient:'Ambient',effects:'Sound Effects',voice:'Voice'})){
    const row=document.createElement('label'),input=document.createElement('input'),out=document.createElement('output');
    row.className='orbit-setting';input.type='range';input.min=0;input.max=100;input.value=Math.round(audio.settings[key]*100);
    input.setAttribute('aria-label',label);out.value=input.value+'%';
    input.oninput=()=>{audio.set(key,Number(input.value)/100);out.value=input.value+'%'};
    row.append(label,input,out);card.append(row);
  }
  const label=document.createElement('label'),mute=document.createElement('input');mute.type='checkbox';
  mute.checked=audio.settings.muteBlur;mute.onchange=()=>audio.set('muteBlur',mute.checked);
  label.append(mute," Mute when the game window isn't focused");card.append(label);
}
function link(text,url){const a=document.createElement('a');a.href=url;a.textContent=text;a.target='_blank';a.rel='noopener noreferrer';return a}
export function audioCredits(card){
  const credit=document.createElement('p');credit.append('Music by Kevin MacLeod (incompetech.com), licensed under ',link(attribution.license,attribution.url),'.');
  const list=document.createElement('dl');
  for(const [place,title,id] of Object.values(musicTracks)){
    const name=document.createElement('dt'),track=document.createElement('dd');
    name.textContent=place;track.append(link(title,sourcePage(id)));list.append(name,track);
  }
  const edits=document.createElement('p');edits.textContent='Recordings were level-matched and encoded for streaming. Thatched Villagers plays slightly slower in Westmere. Additional ambience and interface tones are synthesized in game.';
  const sounds=document.createElement('p');sounds.append('Foley by '+foley.artist+' · ',link(foley.title,foley.source),' · ',link('CC0 1.0',foley.license));
  const nature=document.createElement('p');nature.append('Bird and river field recordings by Thimras · ',link('Park ambiences','https://opengameart.org/content/park-ambiences'),' · ',link('CC0 1.0',foley.license));
  card.classList.add('audio-credits');card.append(credit,list,nature,sounds,edits);
}
