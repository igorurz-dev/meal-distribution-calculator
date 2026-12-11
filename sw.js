const scope = self.registration.scope;
const prefix = 'galley-meals:' + scope + ':';
const cacheName = prefix + '5';
const files = ['./', 'style.css', 'app.mjs', 'allocation.mjs', 'qr.js',
  'cabin.webp', 'cart.webp', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
const urls = files.map(file => new URL(file, scope).href);

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName)
    .then(cache => cache.addAll(urls.map(url => new Request(url, { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith(prefix) && key !== cacheName)
    .map(key => caches.delete(key)))).then(() => self.clients.claim()));
});

async function offlineReady() {
  try {
    const cache = await caches.open(cacheName);
    const missing = (await Promise.all(urls.map(async url =>
      await cache.match(url) ? null : new Request(url, { cache: 'reload' })))).filter(Boolean);
    if (missing.length) await cache.addAll(missing);
    return true;
  } catch {
    return false;
  }
}

self.addEventListener('message', event => {
  if (event.data?.type !== 'check-offline' || !event.source) return;
  event.waitUntil(offlineReady().then(ready =>
    event.source.postMessage({ type: 'offline-status', ready })));
});

self.addEventListener('fetch', event => {
  if (event.request.method !== 'GET' || !event.request.url.startsWith(scope)) return;
  const navigation = new URL(event.request.url);
  if (event.request.mode === 'navigate' && [new URL(scope).pathname, new URL('index.html', scope).pathname].includes(navigation.pathname)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(urls[0]) || fetch(event.request)));
  } else if (urls.includes(event.request.url)) {
    event.respondWith(caches.open(cacheName).then(async cache => await cache.match(event.request) || fetch(event.request)));
  }
});
