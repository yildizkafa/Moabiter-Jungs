// Netz zuerst, damit Updates sofort ankommen; ohne Netz die letzte Fassung der App. Karten und Rangliste werden nicht gespeichert.
const CACHE = "wo-war-das", FILES = ["./", "style.css", "app.js", "config.js", "puzzles.js", "wiki.js", "bonus.js", "areas.js", "vendor/leaflet.js", "vendor/leaflet.css", "manifest.webmanifest", "icon-180.png", "icon-192.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES))); });
self.addEventListener("activate", e => e.waitUntil(self.clients.claim()));
self.addEventListener("fetch", e => {
  const url = new URL(e.request.url); if (e.request.method !== "GET" || url.origin !== location.origin) return;
  const key = e.request.mode === "navigate" ? "./" : e.request;
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(key, copy))); } return r; }).catch(() => caches.match(key, { ignoreSearch: true })));
});
