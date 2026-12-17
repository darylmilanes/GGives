const key='ggives-v1.2.1'
const files=['./','index.html','styles.css?v=1.2.1','calculations.js?v=1.2.1','app.js?v=1.2.1','manifest.json','favicon.ico','apple-touch-icon.png','icon-192.png','icon-512.png']
self.oninstall=e=>e.waitUntil(caches.open(key).then(c=>c.addAll(files.map(f=>new Request(f,{cache:'reload'})))))
self.onmessage=e=>{if(e.data==='activate')self.skipWaiting()}
self.onactivate=e=>e.waitUntil((async()=>{
 for(const k of await caches.keys())if(k.startsWith('ggives-v')&&k!==key)await caches.delete(k)
 await clients.claim()
})())
self.onfetch=e=>{
 if(e.request.method==='GET')e.respondWith(caches.open(key).then(async c=>await c.match(e.request)||fetch(e.request)))
}
