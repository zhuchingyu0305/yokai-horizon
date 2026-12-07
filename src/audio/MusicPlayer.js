const fade=4;
export class MusicPlayer{
  constructor(ctx,output){
    this.ctx=ctx;this.output=output;this.channels=[];this.bookmarks=new Map();
    this.candidate=null;this.active=null;this.restUntil=0;this.combatUntil=0;
  }
  update({title,interior,night,area,combat,dialogue}){
    const now=this.ctx.currentTime;
    if(combat)this.combatUntil=now+4;
    const key=title?'title':interior?'interior':now<this.combatUntil?'combat':night?'night':area;
    const wantedLevel=dialogue?.36:1;
    if(this.level!==wantedLevel){this.output.gain.setTargetAtTime(wantedLevel,now,.45);this.level=wantedLevel}
    if(key!==this.candidate){this.candidate=key;this.since=now}
    for(const channel of [...this.channels]){
      if(channel.removeAt<=now)this.dispose(channel);
    }
    if(this.pending&&this.pending.key!==key)this.dispose(this.pending);
    const track=this.active;
    if(track&&Number.isFinite(track.media.duration)&&!track.ending&&track.media.duration-track.media.currentTime<fade){
      track.ending=true;this.ramp(track,0,Math.max(.05,track.media.duration-track.media.currentTime));
    }
    const priority=['title','interior','combat'].includes(key);
    const delay=priority||this.previous==='combat'||!this.previous?0:3;
    if(track?.key===key||this.pending||this.channels.length>=2||now-this.since<delay||now<(this.retryAt||0))return;
    if(now<this.restUntil&&(!priority||key===this.previous))return;
    this.load(key);
  }
  ramp(channel,value,seconds){
    const t=this.ctx.currentTime,param=channel.gain.gain;
    if(param.cancelAndHoldAtTime)param.cancelAndHoldAtTime(t);
    else{const v=param.value;param.cancelScheduledValues(t);param.setValueAtTime(v,t)}
    param.linearRampToValueAtTime(value,t+seconds);
  }
  load(key){
    const media=new Audio();media.preload='none';
    const gain=this.ctx.createGain();gain.gain.value=0;gain.connect(this.output);
    const source=this.ctx.createMediaElementSource(media);source.connect(gain);
    const channel={key,media,gain,source,removeAt:Infinity,attempt:0};
    this.channels.push(channel);this.pending=channel;
    const formats=media.canPlayType('audio/ogg; codecs="vorbis"')?['ogg','mp3']:['mp3'];
    const attempt=()=>{
      if(this.pending!==channel)return;
      if(channel.attempt===formats.length){this.dispose(channel);this.retryAt=this.ctx.currentTime+5;return}
      const version=++channel.attempt;
      const failed=()=>{if(this.pending===channel&&version===channel.attempt)attempt()};
      media.onerror=failed;
      media.onloadedmetadata=()=>{
        const saved=this.bookmarks.get(key);
        if(saved>0&&saved<media.duration-fade)media.currentTime=saved;
      };
      media.src=(import.meta.env?.BASE_URL??'/')+'audio/music/'+key+'.'+formats[version-1];
      media.play().then(()=>{
        if(this.pending!==channel||version!==channel.attempt)return;
        const old=this.active,now=this.ctx.currentTime;
        if(old){this.ramp(old,0,fade);old.removeAt=now+fade}
        this.pending=null;this.active=channel;this.previous=key;this.restUntil=0;
        this.ramp(channel,key==='night'?.32:key==='interior'?.58:.86,fade);
        media.onended=()=>{
          if(this.active!==channel)return;
          this.bookmarks.delete(key);this.dispose(channel,false);
          this.restUntil=this.ctx.currentTime+(key==='night'?45+Math.random()*15:20+Math.random()*40);
        };
        media.onerror=()=>{if(this.active===channel){this.dispose(channel);this.retryAt=this.ctx.currentTime+2}};
      }).catch(failed);
    };
    attempt();
  }
  dispose(channel,remember=true){
    if(remember&&this.active!==channel&&this.pending!==channel&&channel.media.currentTime>0)this.bookmarks.set(channel.key,channel.media.currentTime);
    if(this.pending===channel)this.pending=null;if(this.active===channel)this.active=null;
    this.channels=this.channels.filter(c=>c!==channel);
    const media=channel.media;media.onerror=media.onended=media.onloadedmetadata=null;
    media.pause();media.removeAttribute('src');media.load();channel.source.disconnect();channel.gain.disconnect();
  }
}
