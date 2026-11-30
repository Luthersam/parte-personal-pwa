// Al compilar, vite.config.ts reemplaza estas dos líneas para guardar TODOS los archivos de la app:
// así abre y funciona sin señal desde la primera visita completa.
const CACHE = 'parte-personal-dev';
const ARCHIVOS = [];
const SHELL = ['/', '/index.html', '/manifest.json', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png', ...ARCHIVOS];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;

  // Navegación: red primero; con señal débil o sin ella, la copia guardada (máximo 3 s de espera)
  if (req.mode === 'navigate' && !new URL(req.url).pathname.endsWith('.html')) {
    e.respondWith(
      fetch(req, { signal: AbortSignal.timeout?.(3000) }).catch(() => caches.match('/index.html'))
    );
    return;
  }

  // Estáticos: caché primero, y se guarda lo nuevo (assets llevan hash)
  e.respondWith(
    caches.match(req).then((hit) => hit || fetch(req).then((res) => {
      if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
      return res;
    }))
  );
});
