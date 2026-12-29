'use strict';
const V = 'paper-reader-9dd9e9727455', FILES = ["./", "app.js", "core.js", "fonts/instrument-sans-latin-ext-wght-normal.woff2", "fonts/instrument-sans-latin-wght-normal.woff2", "fonts/literata-latin-ext-opsz-normal.woff2", "fonts/literata-latin-opsz-normal.woff2", "icons/icon-180.png", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable.png", "manifest.webmanifest", "ornek.js", "pdfjs/pdf.min.js", "pdfjs/pdf.worker.min.js", "sozluk.js", "standalone.js", "style.css", "word.js"];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('paper-reader-') && x !== V).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('message', e => { if (e.data === 'go') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  e.respondWith(caches.open(V).then(c => c.match(e.request.mode === 'navigate' ? './' : e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
