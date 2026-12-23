const scopeURL = new URL(self.registration.scope);
const home = new URL('index.html',scopeURL).href;
const resources = ['index.html','app.webmanifest','usareji.png'].map(p=>new URL(p,scopeURL).href);
const storeName = 'usareji-offline-v1';
async function refresh(url) {
  const response = await fetch(url,{cache:'no-store',redirect:'error'});
  if (!response.ok) throw Error('Download failed');
  if (url===home && !(await response.clone().text()).includes('id="offlineState"')) throw Error('Incomplete app');
  const cache = await caches.open(storeName);
  await cache.put(url,response.clone());
  return response;
}
self.addEventListener('install',event=>{
  event.waitUntil(Promise.all(resources.map(refresh)).then(()=>self.skipWaiting()));
});
self.addEventListener('activate',event=>event.waitUntil(self.clients.claim()));
self.addEventListener('fetch',event=>{
  if(event.request.method!=='GET')return;
  const u=new URL(event.request.url);
  if(u.origin!==scopeURL.origin)return;
  u.search='';u.hash='';
  const url=u.href===scopeURL.href ? home : u.href;
  if(!resources.includes(url))return;
  const update=refresh(url);
  event.waitUntil(update.then(()=>{},()=>{}));
  event.respondWith(caches.open(storeName).then(async cache=>{
    const saved=await cache.match(url);
    if(!saved)return update;
    return Promise.race([update.catch(()=>saved),new Promise(resolve=>setTimeout(()=>resolve(saved),1600))]);
  }));
});
self.addEventListener('message',event=>{
  if(event.data!=='check'||!event.ports[0])return;
  event.waitUntil((async()=>{
    const cache=await caches.open(storeName);
    const ready=async()=> (await Promise.all(resources.map(u=>cache.match(u)))).every(Boolean);
    if(!await ready())await Promise.all(resources.map(refresh));
    event.ports[0].postMessage(await ready());
  })().catch(()=>event.ports[0].postMessage(false)));
});
