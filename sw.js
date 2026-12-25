/* Chef Pega-Frutas: abre sem internet.
   Com internet, busca sempre a versão mais nova do jogo; sem internet (ou com sinal muito lento), usa a cópia guardada. */
const CACHE='pega-frutas-v1';
const FILES=['./','manifest.json','icon-192.png','icon-512.png','apple-touch-icon.png'];
const FONT_CSS='https://fonts.googleapis.com/css2?family=Fredoka:wght@500;600;700&family=Lilita+One&display=swap';

async function saveFonts(c){
  const r=await fetch(FONT_CSS);if(!r.ok)return;
  const css=await r.clone().text();await c.put(FONT_CSS,r);
  const urls=[...new Set([...css.matchAll(/url\((https:[^)]+)\)/g)].map(m=>m[1]))];
  await Promise.allSettled(urls.map(u=>c.add(u)));
}
self.addEventListener('install',e=>{
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(async c=>{
    await c.addAll(FILES.map(f=>new Request(f,{cache:'reload'})));
    await saveFonts(c).catch(()=>{});
  }));
});
self.addEventListener('activate',e=>e.waitUntil((async()=>{
  for(const k of await caches.keys())if(k.startsWith('pega-frutas-')&&k!==CACHE)await caches.delete(k);
  await self.clients.claim();
})()));

async function page(e){
  const c=await caches.open(CACHE);
  const net=fetch(e.request,{cache:'no-cache'}).then(async r=>{if(r.ok&&!r.redirected&&new URL(r.url).origin===location.origin)await c.put('./',r.clone());return r;});
  e.waitUntil(net.catch(()=>{}));
  const saved=await c.match('./');
  if(!saved)return net;
  const slow=new Promise(ok=>setTimeout(()=>ok(saved),4000));
  return Promise.race([net.catch(()=>saved),slow]);
}
async function asset(e){
  const c=await caches.open(CACHE),saved=await c.match(e.request);
  const net=fetch(e.request).then(async r=>{if(r.ok)await c.put(e.request,r.clone());return r;});
  if(saved){e.waitUntil(net.catch(()=>{}));return saved;}
  return net;
}
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  if(e.request.mode==='navigate'&&u.origin===location.origin)e.respondWith(page(e));
  else if(u.origin===location.origin||u.host==='fonts.googleapis.com'||u.host==='fonts.gstatic.com')e.respondWith(asset(e));
});
