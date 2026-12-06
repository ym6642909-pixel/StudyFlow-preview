/* StudyFlow service worker — studyflow-v45
   v32: pre-caches the app shell on install so the app really opens offline,
   keeps network-first for pages/scripts (fresh deploys win), and caches the
   CDN libraries (jsDelivr) and web fonts after first use so PDF tools, the
   tour and the STT engine keep working without a connection once downloaded. */
const CACHE = 'sfpv-vec366047'
const CDN_CACHE = 'sfpv-cdn-v32'

/* Everything the app needs to open and work offline. Bump the list when a file is renamed. */
const SHELL = [
  '/StudyFlow-preview/',
  '/StudyFlow-preview/index.html',
  '/StudyFlow-preview/manifest.webmanifest',
  '/StudyFlow-preview/index-B7ciIj_4.css',
  '/StudyFlow-preview/sf-dense.css?v=f090681e',
  '/StudyFlow-preview/sf-theme.css?v=656750d2',
  '/StudyFlow-preview/1-index-libs7.js?v=dd406716',
  '/StudyFlow-preview/2-sf-mindmap.js?v=d41ab9a8',
  '/StudyFlow-preview/3-sf-me.js?v=37005cef',
  '/StudyFlow-preview/4-sf-driver.js?v=2f4ff4a8',
  '/StudyFlow-preview/sf-cards.js?v=539b6932',
  '/StudyFlow-preview/sf-data.js?v=c8bd0f8c',
  '/StudyFlow-preview/sf-export.js?v=12ac4b85',
  '/StudyFlow-preview/sf-export2.js?v=92446319',
  '/StudyFlow-preview/sf-extras.js?v=2181ef6e',
  '/StudyFlow-preview/sf-feedback.js?v=38febd95',
  '/StudyFlow-preview/sf-install.js?v=31892ebd',
  '/StudyFlow-preview/sf-libs2.js?v=6fa31872',
  '/StudyFlow-preview/sf-math.js?v=0824735f',
  '/StudyFlow-preview/sf-md2.js?v=01702374',
  '/StudyFlow-preview/sf-review.js?v=e1bc7a26',
  '/StudyFlow-preview/sf-search2.js?v=e0f7bb3b',
  '/StudyFlow-preview/sf-stt.js?v=36e2c3ab',
  '/StudyFlow-preview/sf-study2.js?v=43d81b38',
  '/StudyFlow-preview/sf-summary.js?v=cb072b95',
  '/StudyFlow-preview/sf-supabase-config.js?v=ea3e67fc',
  '/StudyFlow-preview/sf-supabase.js?v=4a05913f',
  '/StudyFlow-preview/sf-theme.js?v=755362d8',
  '/StudyFlow-preview/sf-update.js?v=11e25a05',
  '/StudyFlow-preview/vendor/markdown-it.min.js?v=38c70a1e',
  '/StudyFlow-preview/pdf.worker.min-yatZIOMy.mjs',
  '/StudyFlow-preview/assets/icon-180.png?v=f6dcb661',
  '/StudyFlow-preview/assets/icon-192.png?v=7a47e4a7',
  '/StudyFlow-preview/assets/icon-512.png?v=d0111025',
  '/StudyFlow-preview/assets/icon-maskable-192.png?v=d5d388b6',
  '/StudyFlow-preview/assets/icon-maskable-512.png?v=ad96f175',
  '/StudyFlow-preview/assets/icon.svg?v=2cf95ab9'
]

const CDN_HOSTS = ['cdn.jsdelivr.net', 'fonts.googleapis.com', 'fonts.gstatic.com']

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE)
    // One by one: a single missing file must not stop the whole install.
    await Promise.all(SHELL.map((url) => cache.add(new Request(url, { cache: 'reload' })).catch(() => {})))
    self.skipWaiting()
  })())
})

// The page asks the waiting worker to take over when the user taps
// "حدّث الآن" in the in-app update banner.
self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting()
})

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE && k !== CDN_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  )
})

self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)

  // Libraries and fonts from the CDNs: cache-first, so they survive offline
  // after the first successful load. Version-pinned URLs never go stale.
  if (CDN_HOSTS.indexOf(url.hostname) >= 0) {
    event.respondWith(
      caches.open(CDN_CACHE).then((cache) =>
        cache.match(req).then((hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res && (res.ok || res.type === 'opaque')) cache.put(req, res.clone())
            return res
          }).catch(() => hit)
        )
      )
    )
    return
  }

  if (url.origin !== self.location.origin) return

  // Hashed build assets are immutable: serve from cache, fall back to network.
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            const copy = res.clone()
            caches.open(CACHE).then((c) => c.put(req, copy))
            return res
          }).catch(() => hit)
      )
    )
    return
  }

  // Everything else (navigations, scripts, manifest, sw.js): network first, cache as fallback.
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.ok) {
          const copy = res.clone()
          caches.open(CACHE).then((c) => c.put(req, copy))
        }
        return res
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => {
          if (hit) return hit
          // A navigation to any in-app URL while offline: hand back the app shell.
          if (req.mode === 'navigate') {
            return caches.match('/StudyFlow-preview/index.html').then((shell) => shell || caches.match('/StudyFlow-preview/'))
          }
          return undefined
        })
      )
  )
})

/* Web Push: the server sends an empty ping when an alarm is due; the alarm
   text lives in the same IndexedDB the app writes, so no payload needed. */
function sfAlarmDb() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open('sf-alarms', 1)
    req.onupgradeneeded = () => { req.result.createObjectStore('alarms', { keyPath: 'id' }) }
    req.onsuccess = () => resolve(req.result)
    req.onerror = () => reject(req.error)
  })
}
async function sfAlarmReadAll() {
  const db = await sfAlarmDb()
  return new Promise((resolve, reject) => {
    const q = db.transaction('alarms', 'readonly').objectStore('alarms').getAll()
    q.onsuccess = () => resolve(q.result || [])
    q.onerror = () => reject(q.error)
  })
}
async function sfAlarmWriteAll(list) {
  const db = await sfAlarmDb()
  return new Promise((resolve, reject) => {
    const tx = db.transaction('alarms', 'readwrite')
    const store = tx.objectStore('alarms')
    store.clear()
    list.forEach((a) => store.put(a))
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
  })
}

self.addEventListener('push', (event) => {
  event.waitUntil((async () => {
    let due = []
    try {
      const all = await sfAlarmReadAll()
      const now = Date.now()
      due = all.filter((a) => !a.fired && a.time <= now && now - a.time <= 3600000)
      if (due.length) {
        due.forEach((a) => { a.fired = true })
        await sfAlarmWriteAll(all)
      }
    } catch (e) { /* still must show something */ }
    const title = due.length ? '⏰ حان الآن: ' + due[0].title : '⏰ تذكير بموعد مذاكرة'
    const body = due.length > 1
      ? 'و ' + (due.length - 1) + ' مهمة أخرى في جدولك — StudyFlow'
      : 'لديك مهمة مجدولة في StudyFlow'
    await self.registration.showNotification(title, {
      body,
      dir: 'rtl',
      lang: 'ar',
      tag: due.length ? 'sf-alarm-' + due[0].id : 'sf-alarm',
    })
  })())
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) { if ('focus' in c) return c.focus() }
      return clients.openWindow('/StudyFlow-preview/')
    })
  )
})
