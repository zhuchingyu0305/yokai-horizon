import {animationConfig as config, liveGait} from '../data/animationConfig.js';
import captures from '../data/motion/locomotion.json' with {type:'json'};

const mix = (a,b,t) => a + (b-a)*t;
const clamp = (value,min,max) => Math.min(max,Math.max(min,value));

export function gaitClips(idle, villager) {
  const entries = Object.entries(config.gaits).map(([name, gait]) => {
    const clip = captures[villager&&name==='walk'?'walkA':gait.clip];
    // The baker measures horizontal root displacement over one complete contact cycle.
    const relaxed = villager && name === 'walk';
    const stride = clip.stride * (relaxed ? config.npc.strideScale : gait.strideScale);
    const cycle = relaxed ? clip.duration : gait.cycle;
    return {...gait, name, clip, stride, cycle, speed: relaxed ? config.npc.maxSpeed : gait.speed};
  });
  return [{...entries[0], clip: idle, speed: 0, name:'idle'}, ...entries];
}

export function sampleGait(entries, speed, villager) {
  let i=0;
  while(i<entries.length-2 && speed>entries[i+1].speed) i++;
  const from=entries[i], to=entries[i+1];
  const blend=clamp((speed-from.speed)/(to.speed-from.speed),0,1);
  const stride=mix(from.stride,to.stride,blend);
  const cycle=mix(from.cycle,to.cycle,blend);
  const original=mix(i ? from.clip.duration : to.clip.duration,to.clip.duration,blend);
  const bounds=villager ? config.npc : config.playback;
  const min=villager ? bounds.minRate : bounds.min, max=villager ? bounds.maxRate : bounds.max;
  const naturalSpeed=stride/cycle;
  const rate=clamp(speed/naturalSpeed*liveGait.playback,min,Math.min(max,max*cycle/original));
  return {from,to,blend,rate,cycle,stride,naturalSpeed,stance:mix(from.stance,to.stance,blend)};
}
