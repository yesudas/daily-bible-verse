/* Offline use. The app files are cached on install, Bible files when first read (or all at once from
   the menu). Cached files are served at once and refreshed in the background.
   Raise VERSION when the app files change. The cache "dbv-user" (uploaded logo) is never removed. */
var VERSION = 2;
var SHELL_CACHE = 'dbv-shell-' + VERSION;
var DATA_CACHE = 'dbv-data';
var SHELL = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css',
  'js/app.js', 'js/ui.js', 'js/store.js', 'js/data.js', 'js/picture.js', 'js/settings.js', 'js/listen.js', 'js/help.js',
  'data/bibles.json', 'data/verse-of-day.json', 'images/favicon.png', 'images/icon-192.png', 'images/Logo_Only_White.png', 'images/Logo_Only_Green.png'];

self.addEventListener('install', function (event) {
  event.waitUntil(caches.open(SHELL_CACHE).then(function (cache) { return cache.addAll(SHELL); })
    .then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (event) {
  event.waitUntil(caches.keys().then(function (names) {
    return Promise.all(names.filter(function (n) { return n.indexOf('dbv-shell-') === 0 && n !== SHELL_CACHE; })
      .map(function (n) { return caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});

self.addEventListener('fetch', function (event) {
  var request = event.request;
  var url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || url.href.indexOf(self.registration.scope) !== 0) { return; }
  var isData = url.pathname.indexOf('/data/') !== -1;
  event.respondWith(caches.open(isData ? DATA_CACHE : SHELL_CACHE).then(function (cache) {
    return cache.match(request).then(function (found) {
      var fresh = fetch(request).then(function (response) {
        if (response.status === 200) { cache.put(request, response.clone()); }
        return response;
      });
      if (!found) { return fresh.catch(function () { return caches.match(request).then(function (other) { return other || Response.error(); }); }); }
      event.waitUntil(fresh.catch(function () {}));
      return found;
    });
  }));
});
