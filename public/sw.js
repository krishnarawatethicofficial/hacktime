const CACHE_NAME='smart-schedule-cache-v1'
self.addEventListener('install',e=>{
  e.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll([
    '/',
    '/index.html',
    '/holiday.html',
    '/attendance.html',
    '/schedule.json'
  ])))
})
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET'){return}
  e.respondWith(
    caches.match(e.request).then(res=>{
      return res||fetch(e.request).catch(()=>{
        if(e.request.destination==='document'){return caches.match('/index.html')}
      })
    })
  )
})