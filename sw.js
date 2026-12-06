const VERSION = "mq-v1";
const CORE = ["./", "index.html", "styles.css", "app.js", "data/roteiros.json", "manifest.webmanifest",
  "vendor/leaflet/leaflet.js", "vendor/leaflet/leaflet.css", "icons/icon.svg", "icons/apple-touch-icon.png",
  "fonts/cormorant-garamond-latin-500-normal.woff2", "fonts/cormorant-garamond-latin-600-normal.woff2",
  "fonts/cormorant-garamond-latin-500-italic.woff2", "fonts/inter-latin-400-normal.woff2",
  "fonts/inter-latin-500-normal.woff2", "fonts/inter-latin-600-normal.woff2"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(VERSION).then((c) => c.addAll(CORE)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== VERSION && k !== "mq-img" && k !== "mq-tiles").map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  // Fotos e tiles: cache primeiro, rede depois (ficam disponíveis offline depois de vistos)
  if (url.hostname.endsWith("upload.wikimedia.org") || url.hostname.endsWith("basemaps.cartocdn.com") || url.hostname === "commons.wikimedia.org") {
    const bucket = url.hostname.includes("carto") ? "mq-tiles" : "mq-img";
    e.respondWith(caches.open(bucket).then(async (c) => {
      const hit = await c.match(e.request);
      if (hit) return hit;
      try { const r = await fetch(e.request); if (r.ok || r.type === "opaque") c.put(e.request, r.clone()); return r; } catch { return hit || Response.error(); }
    }));
    return;
  }
  if (url.origin === location.origin) {
    // Dados: rede primeiro para pegar atualizações; app: cache primeiro
    const networkFirst = url.pathname.endsWith(".json");
    e.respondWith(caches.open(VERSION).then(async (c) => {
      const hit = await c.match(e.request, { ignoreSearch: true });
      if (hit && !networkFirst) return hit;
      try { const r = await fetch(e.request); if (r.ok) c.put(e.request, r.clone()); return r; } catch { return hit || c.match("index.html"); }
    }));
  }
});
