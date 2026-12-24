/* internetsiz de açılır: önce ağ, 2,5 saniyede gelmezse saklanan kopya */
const C='pspo-a8ed8ca895-ea343bcf',F=['./','esitle.js?a8ed8ca895','sorular.json','gabarito-latin.woff2','gabarito-latin-ext.woff2','ikon-180.png','ikon-192.png','uygulama.webmanifest'];
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F.map(u=>new Request(u,{cache:'reload'})))).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('pspo-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
  const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin||!u.href.startsWith(self.registration.scope))return;
  const nav=e.request.mode==='navigate',k=nav?'./':e.request;
  e.respondWith((async()=>{
    const c=await caches.open(C),old=await c.match(k,{ignoreSearch:nav});if(old&&!nav)return old;
    const net=fetch(e.request).then(r=>{if(r.ok&&nav)c.put('./',r.clone());return r});if(!old)return net;
    return Promise.race([net.catch(()=>old),new Promise(r=>setTimeout(()=>r(old),2500))])})())});
