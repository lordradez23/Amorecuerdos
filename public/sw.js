// Album pages and photos are private, so they are never stored here. The only
// things kept are the offline page and photos being shared to the app, until
// the album picks them up.
// Raise the number whenever offline.html changes, or phones keep the old one
const CACHE = 'offline-v2'
const SHARED = 'shared-files' // also in components/pwa/sharedFiles.ts
const OFFLINE = '/offline.html'

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE).then(cache => cache.add(OFFLINE)).then(() => self.skipWaiting()))
})

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE && key !== SHARED).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method === 'POST' && new URL(request.url).pathname === '/share') {
    event.respondWith(keepShared(request).catch(() => {}).then(() => Response.redirect('/', 303)))
    return
  }
  if (request.mode !== 'navigate') return
  event.respondWith(fetch(request).catch(() => caches.match(OFFLINE)))
})

/** Holds on to photos shared from the gallery until the album opens */
async function keepShared(request) {
  const files = (await request.formData()).getAll('files').filter(file => file instanceof File)
  if (files.length === 0) return
  await caches.delete(SHARED) // an earlier share that was never picked up
  const cache = await caches.open(SHARED)
  await Promise.all(files.map((file, i) => cache.put(
    `/shared/${String(i).padStart(4, '0')}`,
    new Response(file, { headers: { 'Content-Type': file.type, 'X-File-Name': encodeURIComponent(file.name) } })
  )))
}

self.addEventListener('push', event => {
  const { title, body, url } = event.data.json()
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: '/album-192.png',
    badge: '/badge.png',
    data: { url },
  }))
})

self.addEventListener('notificationclick', event => {
  event.notification.close()
  event.waitUntil(open(event.notification.data.url))
})

async function open(url) {
  const [app] = await self.clients.matchAll({ type: 'window' })
  if (!app) return self.clients.openWindow(url)
  await app.focus()
  // An open album updates itself; it only needs telling to show something
  app.postMessage({ open: url })
}
