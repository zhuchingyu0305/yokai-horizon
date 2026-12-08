import {version} from '../../package.json';

// One place every downloaded file goes through, so the loading screen can show real progress:
// bytes received per file, which file is in flight, and which jobs are still being unpacked.
// Production builds also keep the bytes in Cache Storage, so a second start skips the network.
// (During development Vite's own HTTP caching applies instead, so edited files are never stale.)
const CACHE='yokai-assets-'+version;
const persistent=import.meta.env.PROD&&typeof caches!=='undefined';
if(persistent)caches.keys().then(keys=>keys.filter(k=>k.startsWith('yokai-assets-')&&k!==CACHE).forEach(k=>caches.delete(k))).catch(()=>{});

const downloads=new Map();// url -> {url,kind,loaded,total,done,failed,promise}
const jobs=new Set();// {kind,url,phase:'download'|'parse'|'done',failed}
const listeners=new Set();
const emit=()=>{for(const fn of listeners)fn()};

async function transfer(entry){
  const cache=persistent?await caches.open(CACHE).catch(()=>null):null;
  const hit=cache?await cache.match(entry.url).catch(()=>null):null;
  const response=hit||await fetch(entry.url);
  if(!response.ok)throw new Error(`${response.status} ${response.statusText||'error'} · ${entry.url}`);
  entry.total=Number(response.headers.get('content-length'))||0;
  let bytes;
  if(response.body){
    const reader=response.body.getReader(),chunks=[];let loaded=0;
    for(;;){const {done,value}=await reader.read();if(done)break;chunks.push(value);loaded+=value.length;entry.loaded=loaded;emit()}
    bytes=new Uint8Array(loaded);let offset=0;for(const c of chunks){bytes.set(c,offset);offset+=c.length}
  }else bytes=new Uint8Array(await response.arrayBuffer());
  entry.loaded=bytes.byteLength;entry.total=Math.max(entry.total,entry.loaded);
  if(cache&&!hit)cache.put(entry.url,new Response(bytes.slice(),{headers:{'content-type':response.headers.get('content-type')||'application/octet-stream'}})).catch(()=>{});
  return bytes.buffer;
}

function download(url,kind){
  if(!downloads.has(url)){
    const entry={url,kind,loaded:0,total:0,done:false,failed:null};
    entry.promise=transfer(entry).then(buffer=>{entry.done=true;emit();return buffer},error=>{entry.done=true;entry.failed=error;downloads.delete(url);emit();throw error});
    downloads.set(url,entry);emit();
  }
  return downloads.get(url).promise;
}

const name=url=>{try{return decodeURIComponent(new URL(url,location.href).pathname.replace(/^\//,''))}catch{return String(url)}};

export const assets={
  // Download (once per URL) and hand a private copy of the bytes to `parse`.
  load(kind,url,parse=buffer=>buffer){
    const job={kind,url,phase:'download',failed:null};jobs.add(job);emit();
    return download(url,kind).then(async buffer=>{
      job.phase='parse';emit();await new Promise(r=>setTimeout(r));
      const result=await parse(buffer.slice(0));job.phase='done';emit();return result;
    }).catch(error=>{job.phase='done';job.failed=error;emit();throw error});
  },
  // Bytes for code that wants raw data (audio decoding detaches the buffer, hence the copy).
  bytes(url,kind='audio'){return download(url,kind).then(buffer=>buffer.slice(0))},
  onChange(fn){listeners.add(fn);return()=>listeners.delete(fn)},
  failures(){return [...jobs].filter(j=>j.failed)},
  pending(kinds){return [...jobs].some(j=>kinds.includes(j.kind)&&j.phase!=='done')},
  // Download progress of `kinds`: fraction of bytes, file count and the file currently arriving.
  progress(kinds){
    const list=[...downloads.values()].filter(d=>kinds.includes(d.kind));
    let loaded=0,total=0;for(const d of list){loaded+=d.loaded;total+=Math.max(d.total,d.loaded,1)}
    const active=list.find(d=>!d.done);
    return {fraction:list.length?loaded/total:1,done:list.filter(d=>d.done).length,count:list.length,file:active?name(active.url):''};
  },
  unpackProgress(kinds){
    const list=[...jobs].filter(j=>kinds.includes(j.kind));const done=list.filter(j=>j.phase==='done').length;
    const active=list.find(j=>j.phase==='parse');
    return {fraction:list.length?done/list.length:1,done,count:list.length,file:active?name(active.url):''};
  },
  // Resolves once every job of `kinds` has passed `phase` ('download' or 'parse'), reporting as it goes.
  until(kinds,phase,report=()=>{}){
    const busy=()=>[...jobs].some(j=>kinds.includes(j.kind)&&(phase==='download'?j.phase==='download':j.phase!=='done'));
    const tell=()=>report(phase==='download'?assets.progress(kinds):assets.unpackProgress(kinds));
    return new Promise(resolve=>{
      const check=()=>{tell();if(!busy()){off();resolve()}};
      const off=assets.onChange(check);check();
    });
  },
  name,
};
