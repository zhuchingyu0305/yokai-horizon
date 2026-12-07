// Resonant tones supply the body of a sound; filtered noise supplies contact and air.
export class Voices{
  constructor(ctx){
    this.ctx=ctx;this.samples=new Map();
    this.noise=ctx.createBuffer(1,Math.ceil(ctx.sampleRate*5),ctx.sampleRate);
    const data=this.noise.getChannelData(0);
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
  }
  fieldLoop(name,bus){
    const gain=this.ctx.createGain();gain.gain.value=0;gain.connect(bus);
    const load=async()=>{
      for(const codec of ['ogg','mp3']){
        try{
          const r=await fetch(import.meta.env.BASE_URL+'audio/ambience/'+name+'.'+codec);
          if(!r.ok)continue;
          const buffer=await this.ctx.decodeAudioData(await r.arrayBuffer());
          const source=this.ctx.createBufferSource();source.buffer=buffer;source.loop=true;
          source.connect(gain);source.start(0,Math.random()*buffer.duration);return;
        }catch{/* Try the other encoding. The underlying wind and water beds stay active. */}
      }
    };
    load();return gain.gain;
  }
  sample(name,bus,volume,rate=1){
    if(!this.samples.has(name)){
      this.samples.set(name,fetch(import.meta.env.BASE_URL+'audio/foley/'+name+'.wav')
        .then(r=>{if(!r.ok)throw Error('Missing foley');return r.arrayBuffer()})
        .then(data=>this.ctx.decodeAudioData(data))
        .catch(()=>{this.samples.delete(name);return null}));
    }
    const time=this.ctx.currentTime;
    this.samples.get(name).then(buffer=>{
      if(!buffer||this.ctx.currentTime-time>.18)return;
      const source=this.ctx.createBufferSource(),level=this.ctx.createGain();
      source.buffer=buffer;source.playbackRate.value=rate;level.gain.value=volume;
      source.connect(level).connect(bus);source.start();
      source.onended=()=>{source.disconnect();level.disconnect()};
    });
  }
  tone(bus,hz,seconds,volume,{end=hz,delay=0,type='sine',attack=.012}={}){
    const ctx=this.ctx,t=ctx.currentTime+delay,osc=ctx.createOscillator(),env=ctx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(hz,t);osc.frequency.exponentialRampToValueAtTime(end,t+seconds);
    env.gain.setValueAtTime(.00001,t);env.gain.exponentialRampToValueAtTime(volume,t+Math.min(seconds*.4,attack));
    env.gain.exponentialRampToValueAtTime(.00001,t+seconds);
    osc.connect(env).connect(bus);osc.start(t);osc.stop(t+seconds+.01);
    osc.onended=()=>{osc.disconnect();env.disconnect()};
  }
  air(bus,hz,seconds,volume,attack=.025){
    const ctx=this.ctx,t=ctx.currentTime,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain();
    source.buffer=this.noise;filter.type='bandpass';filter.frequency.value=hz;filter.Q.value=.7;
    env.gain.setValueAtTime(.00001,t);env.gain.exponentialRampToValueAtTime(volume,t+attack);
    env.gain.exponentialRampToValueAtTime(.00001,t+seconds);
    source.connect(filter).connect(env).connect(bus);source.start(t,Math.random()*3);source.stop(t+seconds+.01);
    source.onended=()=>{source.disconnect();filter.disconnect();env.disconnect()};
  }
  bed(bus,hz,type='lowpass'){
    const ctx=this.ctx,source=ctx.createBufferSource(),filter=ctx.createBiquadFilter(),env=ctx.createGain();
    source.buffer=this.noise;source.loop=true;filter.type=type;filter.frequency.value=hz;filter.Q.value=.55;
    env.gain.value=0;source.connect(filter).connect(env).connect(bus);source.start(0,Math.random()*4);
    return env.gain;
  }
}
