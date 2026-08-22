// StudyBuddy Production Service Worker
const CACHE_NAME = 'studybuddy-v2'
const STATIC_ASSETS = [
  '/',
  '/manifest.json',
  '/icon.svg',
  '/android-chrome-192x192.png',
  '/android-chrome-512x512.png',
  '/favicon-32x32.png',
  '/favicon-16x16.png',
  '/apple-touch-icon.png',
]

// 1. Install event: Cache core assets and immediately activate
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(STATIC_ASSETS).catch(err => {
        console.warn('[SW] Core precache skipped for some assets:', err)
      })
    })
  )
  self.skipWaiting()
})

// 2. Activate event: Clean up previous caches
self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => {
      return Promise.all(
        keys.filter(key => key !== CACHE_NAME).map(key => caches.delete(key))
      )
    }).then(() => self.clients.claim())
  )
})

// 3. Fetch event: Stale-while-revalidate for static assets, network-first for pages
self.addEventListener('fetch', event => {
  const { request } = event
  if (request.method !== 'GET') return

  const url = new URL(request.url)

  // Never intercept API routes, Supabase calls, or Auth redirects
  if (
    url.pathname.startsWith('/api/') ||
    url.pathname.includes('/auth/callback') ||
    url.hostname.includes('supabase.co') ||
    url.hostname.includes('googleapis.com') ||
    url.hostname.includes('google.com')
  ) {
    return
  }

  // Static assets (images, styles, scripts, fonts) -> Stale-while-revalidate
  if (
    url.pathname.match(/\.(png|jpg|jpeg|svg|webp|ico|woff|woff2|ttf|eot)$/) ||
    url.pathname.startsWith('/_next/static/')
  ) {
    event.respondWith(
      caches.match(request).then(cached => {
        const fetchPromise = fetch(request)
          .then(networkResponse => {
            if (networkResponse && networkResponse.status === 200) {
              const responseClone = networkResponse.clone()
              caches.open(CACHE_NAME).then(cache => cache.put(request, responseClone))
            }
            return networkResponse
          })
          .catch(() => cached)

        return cached || fetchPromise
      })
    )
    return
  }

  // Navigation / Pages -> Network-first with cache fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response && response.status === 200) {
            const responseClone = response.clone()
            caches.open(CACHE_NAME).then(cache => cache.put(request, responseClone))
          }
          return response
        })
        .catch(async () => {
          const cached = await caches.match(request)
          if (cached) return cached
          const rootCached = await caches.match('/')
          if (rootCached) return rootCached
          return new Response(
            '<!DOCTYPE html><html><body><h2>You are offline</h2><p>Please check your connection.</p></body></html>',
            { headers: { 'Content-Type': 'text/html' } }
          )
        })
    )
  }
})
