// Versão do app: mude a cada publicação para forçar a atualização
const VERSION = "mq-v11";
const SHELL = ["./", "index.html", "styles.css", "app.js", "data/roteiros.json", "manifest.webmanifest"];
const STATIC = ["vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css", "icons/icon.svg", "icons/apple-touch-icon.png",
  "fonts/cormorant-garamond-latin-500-normal.woff2", "fonts/cormorant-garamond-latin-600-normal.woff2",
  "fonts/cormorant-garamond-latin-500-italic.woff2", "fonts/inter-latin-400-normal.woff2",
  "fonts/inter-latin-500-normal.woff2", "fonts/inter-latin-600-normal.woff2"];
self.addEventListener("install", (e) => {
  // cache: "reload" ignora o cache HTTP do navegador, para não guardar arquivos antigos
  e.waitUntil(caches.open(VERSION).then((c) => Promise.all([...SHELL, ...STATIC].map((u) => fetch(new Request(u, { cache: "reload" })).then((r) => r.ok && c.put(u, r)).catch(() => {})))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== "mq-tiles").map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  // Fotos e tiles do mapa: cache primeiro (ficam offline depois de vistos)
  if (url.hostname.endsWith("upload.wikimedia.org") || url.hostname.endsWith("thumb.wikimedia.org") || url.hostname.endsWith("tile.openstreetmap.org")) {
    const bucket = url.hostname.includes("openstreetmap") ? "mq-tiles" : "mq-img";
    e.respondWith(caches.open(bucket).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      try { const r = await fetch(req); if (r.ok || r.type === "opaque") c.put(req, r.clone()); return r; } catch { return Response.error(); }
    }));
    return;
  }
  if (url.origin !== location.origin) return;
  const estatico = /\/(vendor|fonts|icons)\//.test(url.pathname);
  e.respondWith(caches.open(VERSION).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: true });
    if (estatico && hit) return hit;
    // App e dados: rede primeiro (sempre a versão mais nova), cache se estiver offline
    try {
      const r = await fetch(req, { cache: "no-cache" });
      if (r.ok) c.put(req, r.clone());
      return r;
    } catch {
      return hit || (req.mode === "navigate" ? c.match("index.html") : Response.error());
    }
  }));
});
