const cacheName="e98-mobile-0552e14e855810",files=["barlow-condensed-latin-800-italic.woff2","game.js","icon180.png","icon192.png","icon512.png","index.css","index.html","licencas.txt","manifest.webmanifest","manrope-latin-500-normal.woff2","manrope-latin-700-normal.woff2","manrope-latin-800-normal.woff2"];
const url=f=>new URL(f+'?v='+cacheName,self.registration.scope).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const storage=await caches.open(cacheName)
 await storage.addAll(files.map(f=>new Request(url(f),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 for(const key of await caches.keys())if(key.startsWith('e98-mobile-')&&key!==cacheName)await caches.delete(key)
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 if(req.method!=='GET'||!req.url.startsWith(self.registration.scope))return
 const file=req.url.slice(self.registration.scope.length).split('?')[0]||'index.html'
 if(!files.includes(file))return
 event.respondWith(caches.open(cacheName).then(async store=>await store.match(url(file))||fetch(req)))
})
