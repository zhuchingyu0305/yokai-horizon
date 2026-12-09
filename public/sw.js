// Offline cache for Yokai Horizon (registered only by production builds, see src/touch/mobileShell.js).
// Pages: network first, falling back to the cached copy offline. Everything else from this site
// (hashed code bundles, art, characters, music): served from the cache, refreshed in the background.
const CACHE='yokai-shell-v1';
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./','manifest.webmanifest','icons/icon-192.png','icons/icon-512.png'])).catch(()=>{}));
  self.skipWaiting();
});
self.addEventListener('activate',e=>{
  e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('yokai-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));
});
self.addEventListener('fetch',e=>{
  const req=e.request,url=new URL(req.url);
  if(req.method!=='GET'||url.origin!==location.origin||req.headers.has('range'))return;
  if(req.mode==='navigate'){
    e.respondWith(fetch(req).then(res=>{const copy=res.clone();caches.open(CACHE).then(c=>c.put('./',copy));return res}).catch(()=>caches.match('./')));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async cache=>{
    const hit=await cache.match(req);
    const fresh=fetch(req).then(res=>{if(res.ok&&res.status===200)cache.put(req,res.clone());return res}).catch(()=>hit);
    return hit||fresh;
  }));
});
