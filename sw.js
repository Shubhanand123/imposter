// Offline support. The page itself is fetched fresh first (so updates show straight away) and
// falls back to the saved copy offline; libraries and images come from the saved copy first.
const CACHE = "imposter-v11";
const SHELL = ["/", "/index.html", "/crowd@2x.png", "/manifest.webmanifest", "/icons/icon-192.png", "/icons/icon-512.png"];
self.addEventListener("install", (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", (e) => {
  const req = e.request; if (req.method !== "GET") return;
  const url = new URL(req.url);
  const ok = url.origin === location.origin || /cdn\.jsdelivr\.net|fonts\.(googleapis|gstatic)\.com/.test(url.host);
  if (!ok || url.pathname.startsWith("/api/")) return;
  const isPage = req.mode === "navigate" || (url.origin === location.origin && (url.pathname === "/" || url.pathname.endsWith(".html")));
  if (isPage) {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      try {
        const r = await Promise.race([fetch(req, { cache: "no-store" }), new Promise((_, no) => setTimeout(() => no(new Error("slow")), 5000))]);
        if (r && r.ok) c.put("/index.html", r.clone());
        return r;
      } catch { return (await c.match("/index.html")) || (await c.match(req, { ignoreSearch: true })) || Response.error(); }
    }));
    return;
  }
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const hit = await c.match(req, { ignoreSearch: url.origin === location.origin });
    const net = fetch(req).then((r) => { if (r && (r.ok || r.type === "opaque")) c.put(req, r.clone()); return r; }).catch(() => hit);
    return hit || net;
  }));
});
