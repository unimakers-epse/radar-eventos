/* Radar de eventos · uso sin conexión
   Con conexión se pide siempre la última versión; sin ella se usa la copia guardada.
   Las calles de Esri y el resto de webs no pasan por aquí. */
const CACHE = "radar-eventos-1";
const CORE = [
  "./", "css/style.css", "css/fuentes/archivo-latin-standard-normal.woff2", "css/fuentes/archivo-latin-ext-standard-normal.woff2",
  "js/vendor/leaflet.css", "js/vendor/leaflet.js", "data/world.js", "data/events.js",
  "js/nucleo.js", "js/mapa.js", "js/vistas.js", "js/ficha.js", "js/app.js",
  "img/icono.svg", "img/icono-192.png", "img/unimakers-claro.png", "img/unimakers-oscuro.png", "manifest.webmanifest"
];
const FIXED = /\/(css\/fuentes|js\/vendor|img)\//; // casi nunca cambian: primero la copia

self.addEventListener("install", (ev) => {
  ev.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE.map((u) => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (ev) => {
  ev.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k.startsWith("radar-eventos-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (ev) => {
  const req = ev.request, url = new URL(req.url);
  if (req.method !== "GET" || !url.href.startsWith(self.registration.scope)) return;
  const page = req.mode === "navigate", key = page ? "./" : req; // la página es la misma con cualquier filtro en la dirección
  const fromNet = async () => {
    const res = await fetch(page ? url.href : req, { cache: "no-cache" });
    if (res.ok && res.type === "basic") { const c = await caches.open(CACHE); await c.put(key, res.clone()); }
    return res;
  };
  const fromCache = async () => (await caches.open(CACHE)).match(key);
  ev.respondWith((async () => {
    if (FIXED.test(url.pathname)) return (await fromCache()) || fromNet();
    try { return await fromNet(); } catch (err) { const saved = await fromCache(); if (saved) return saved; throw err; }
  })());
});
