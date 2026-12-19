/* Lojume Compacta service worker: versioned precache, cache-first, navigation fallback.
   BUMP VERSION whenever any file listed below changes. */
var VERSION = 'lojume-compacta-v2';
var FILES = [
  './', 'index.html', 'manifest.webmanifest',
  'icons/icon.svg', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-maskable-512.png',
  'css/tokens.css', 'css/base.css', 'css/sell.css', 'css/stock.css', 'css/manage1.css', 'css/manage2.css',
  'js/i18n/pt-BR.base.js', 'js/i18n/extend.js', 'js/i18n/pt-BR.shell.js', 'js/i18n/pt-BR.sell.js',
  'js/i18n/pt-BR.stock.js', 'js/i18n/pt-BR.manage1.js', 'js/i18n/pt-BR.manage2.js',
  'js/data.js', 'js/router.js', 'js/product-art.js', 'js/ui.js',
  'js/screens/sell.js', 'js/screens/stock.js', 'js/screens/home.js', 'js/screens/sales.js',
  'js/screens/cash.js', 'js/screens/customers.js', 'js/screens/profile.js',
  'js/app.js'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(VERSION).then(function (c) {
    return Promise.all(FILES.map(function (f) { return c.add(f).catch(function () {}); }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k !== VERSION; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET') return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  e.respondWith(caches.match(req, { ignoreSearch: true }).then(function (hit) {
    if (hit) return hit;
    return fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(VERSION).then(function (c) { c.put(req, copy); }); }
      return res;
    }).catch(function () {
      if (req.mode === 'navigate') return caches.match('index.html');
      return Response.error();
    });
  }));
});
