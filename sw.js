// HSLC Learning Hub — Offline Service Worker (sw.js)
const CACHE_NAME = 'hslc-hub-v3';
const SHELL_ASSETS = [
  './',
  './index.html',
  './videos.html',
  './ebooks.html',
  './mock.html',
  './chat.html',
  './contact.html',
  './styles.css',
  './common.js',
  './home.js',
  './videos.js',
  './ebooks.js',
  './mock.js',
  './chat.js',
  './contact.js',
  './manifest.json',
  './group-dp.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(SHELL_ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = req.url;

  // Never cache live Firebase API calls or video streams
  if (url.includes('firebaseio.com') || url.includes('cloudinary.com') || url.includes('youtube.com')) {
    return;
  }

  // Network-first for HTML so updates appear immediately; cache fallback for offline Assam networks
  if (req.headers.get('accept') && req.headers.get('accept').includes('text/html')) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('./index.html')))
    );
    return;
  }

  // Cache-first for static app shell assets
  event.respondWith(
    caches.match(req).then((cached) =>
      cached ||
      fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, clone));
        }
        return res;
      })
    )
  );
});
