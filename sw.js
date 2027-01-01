const version='8dce0b3adcfe8aca'
const assets=["index.html","manifest.webmanifest","icon-180.png","icon-192.png","icon-512.png"]
const scope=new URL(self.registration.scope)
const prefix='minha-liga98:'+scope.pathname+':'
const key=prefix+version
const url=file=>new URL(file,scope).href
self.addEventListener('install',event=>event.waitUntil((async()=>{
 const cache=await caches.open(key)
 await cache.addAll(assets.map(file=>new Request(url(file),{cache:'reload'})))
 await self.skipWaiting()
})()))
self.addEventListener('activate',event=>event.waitUntil((async()=>{
 const names=await caches.keys()
 await Promise.all(names.filter(n=>n.startsWith(prefix)&&n!==key).map(n=>caches.delete(n)))
 await self.clients.claim()
})()))
self.addEventListener('fetch',event=>{
 const req=event.request
 const u=new URL(req.url)
 if(req.method!=='GET'||u.origin!==scope.origin||!u.pathname.startsWith(scope.pathname))return
 const file=u.pathname.slice(scope.pathname.length)||'index.html'
 if(!assets.includes(file))return
 event.respondWith((async()=>{
  const cache=await caches.open(key)
  const saved=await cache.match(url(file))
  if(saved)return saved
  const response=await fetch(req)
  if(response.ok)await cache.put(url(file),response.clone())
  return response
 })())
})
