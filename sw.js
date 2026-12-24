const prefix = 'familienfinanzen-shell-';
const cacheName = prefix + 'v12';
const features = ['dashboard', 'planned', 'reminders', 'transactions', 'analysis', 'lock'];
const files = ['./', './index.html', './style.css', './manifest.json', './js/db.js'];
files.push('./icon.svg', './apple-touch-icon.png', './sw.js');
files.push('./forms.css', './js/settings.js', './js/booking.js', './js/finance.js');
files.push('./dashboard.css', './overview.css', ...features.map(name => './js/' + name + '.js'));
files.push('./accounts.css', './js/accounts-ui.js', './js/plan-dialog.js');
const urls = new Set(files.map(path => new URL(path, self.location.href).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache => cache.addAll(files)));
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith(prefix) && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || !urls.has(request.url)) return;
  event.respondWith(caches.open(cacheName).then(async cache =>
    await cache.match(request) || fetch(request)));
});
