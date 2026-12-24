const prefix = 'familienfinanzen-shell-';
const cacheName = prefix + 'v34';

const features = ['dashboard', 'planned', 'reminders', 'transactions', 'analysis', 'lock'];
const files = ['./index.html', './style.css', './js/db.js', './sw.js'];
files.push('./js/legacy-save.js');
files.push('./js/swipe-delete.js', './js/undo-booking.js');
files.push('./js/legacy-import.js', './js/legacy-import-ui.js', './js/legacy-native.js');
files.push('./js/receipts.js', './js/reconcile.js');
files.push('./js/plan-fields.js', './category-tree.css');
const optional = ['./manifest.json', './icon.svg', './apple-touch-icon.png'];
files.push('./forms.css', './js/settings.js', './js/booking.js', './js/finance.js');
files.push('./dashboard.css', './overview.css', ...features.map(name => './js/' + name + '.js'));
files.push('./accounts.css', './js/accounts-ui.js', './js/plan-dialog.js');
files.push('./planning.css', './js/planned-ui.js', './js/planned-form.js');
files.push('./analysis.css', './js/analysis-charts.js', './notices.css', './events.css');
const root = new URL('./', self.location.href).href;
const urls = new Set([...files, ...optional, './'].map(path => new URL(path, self.location.href).href));

self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(async cache => {
    await cache.addAll(files);
    await Promise.allSettled(optional.map(path => cache.add(path)));
  }));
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
    await cache.match(request.url === root ? './index.html' : request) || fetch(request)));
});
