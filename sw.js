// Pages : réseau d'abord. Fichiers (noms uniques) : cache d'abord.
const VERSION='dev';
const FILES=[];
// Tout est téléchargé dès la première visite
self.addEventListener('install',e=>e.waitUntil(caches.open(VERSION).then(c=>c.addAll(FILES)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(n=>n!==VERSION).map(n=>caches.delete(n)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);
  if(e.request.method!=='GET'||u.origin!==location.origin||u.pathname.endsWith('/config.js'))return;
  const page=e.request.mode==='navigate';
  e.respondWith(caches.open(VERSION).then(async c=>{const hit=await c.match(e.request);if(hit&&!page)return hit;
    try{const r=await fetch(e.request);if(r.ok)c.put(e.request,r.clone());return r}
    catch{return hit||(page&&await c.match('./'))||Response.error()}}))});
