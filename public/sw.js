const CACHE_NAME = 'bee-mindgames-shell-v2'

self.addEventListener('install', event => {
  const shell = new URL('./', self.registration.scope).pathname
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => cache.addAll([shell, `${shell}favicon.ico`, `${shell}bee-mindgames-icon-192.png`, `${shell}bee-mindgames-icon-512.png`]))
      .then(() => self.skipWaiting()),
  )
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(names => Promise.all(names.filter(name => (name.startsWith('mindplay-shell-') || name.startsWith('bee-mindgames-shell-')) && name !== CACHE_NAME).map(name => caches.delete(name))))
      .then(() => self.clients.claim()),
  )
})

self.addEventListener('fetch', event => {
  const request = event.request
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return

  const shell = new URL('./', self.registration.scope).pathname
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then(cache => cache.put(shell, copy))
          return response
        })
        .catch(async () => (await caches.match(shell)) || Response.error()),
    )
    return
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached
      return fetch(request).then(response => {
        if (response.ok) {
          const copy = response.clone()
          void caches.open(CACHE_NAME).then(cache => cache.put(request, copy))
        }
        return response
      })
    }),
  )
})
