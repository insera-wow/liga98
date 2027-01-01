const version="234494480ba520", files=["index.html","app.css","app.js","touch.js","manifest.webmanifest","emulators.js","wdosbox.js","wdosbox.wasm","fflate.js","GPL-2.0.txt","fflate.txt","icon180.png","icon192.png","icon512.png"];
const name='bolso98-'+version,base=self.registration.scope
const url=n=>new URL(n,base).href
self.addEventListener('install',e=>e.waitUntil((async()=>{
 const cache=await caches.open(name)
 await cache.addAll(files.map(f=>new Request(url(f),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',e=>e.waitUntil((async()=>{
 const stale=(await caches.keys()).filter(k=>k.startsWith('bolso98-')&&k!==name)
 await Promise.all(stale.map(k=>caches.delete(k)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',e=>{
 const u=new URL(e.request.url)
 if(e.request.method!=='GET'||!u.href.startsWith(base))return
 const file=u.href.slice(base.length).split('?')[0]||'index.html'
 if(!files.includes(file))return
 e.respondWith(caches.open(name).then(async cache=>(await cache.match(url(file)))||fetch(e.request)))
})
