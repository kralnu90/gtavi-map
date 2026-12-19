// Service worker: app shell + data precached at install (so it all works offline once
// installed); map tiles come from the separately downloaded pack caches (pack-*).
const VER = "0.1.1-r2";
const SHELL = "shell-" + VER;
const FILES = [
"./",
"index.html",
"manifest.webmanifest",
"css/app.css",
"vendor/maplibre-gl.js",
"vendor/maplibre-gl.css",
"js/cards.js",
"js/complete.js",
"js/data.js",
"js/details.js",
"js/filters.js",
"js/goodies.js",
"js/main.js",
"js/map.js",
"js/mine.js",
"js/offline.js",
"js/settings.js",
"js/store.js",
"js/ui.js",
"icons/icon-192.png",
"icons/icon-512.png",
"icons/icon-maskable-512.png",
"data/buildings-meta.json",
"data/categories.json",
"data/districts.json",
"data/markers.json",
"data/rails.json",
"data/stats.json",
"data/version.json",
"data/cards/cheats.json",
"data/cards/events.json",
"data/cards/tips.json",
"data/cards/wrestling.json",
"fonts/Open Sans Bold/0-255.pbf",
"fonts/Open Sans Bold/256-511.pbf",
"fonts/Open Sans Bold/8192-8447.pbf",
"data/packs/index.json"
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(SHELL).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))));
});
self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k.startsWith("shell-") && k !== SHELL) await caches.delete(k); // never touches pack-*
    await self.clients.claim();
  })());
});
self.addEventListener("message", (e) => { if (e.data === "skipWaiting") self.skipWaiting(); });

const EMPTY_PBF = () => new Response(new Uint8Array(0), { status: 200, headers: { "content-type": "application/x-protobuf" } });

self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return;
  const path = url.pathname;
  // pack downloads carry ?v=hash and must hit the network
  if (url.searchParams.has("v")) return;
  if (path.includes("/tiles/")) {
    e.respondWith((async () => {
      const hit = await caches.match(req, { ignoreSearch: true });
      if (hit) return hit;
      const vec = path.includes("/tiles/bld/"); // building tiles only exist where there are buildings
      try { const r = await fetch(req); return !r.ok && vec ? EMPTY_PBF() : r; }
      catch { return vec ? EMPTY_PBF() : new Response("", { status: 404, statusText: "offline, tile not in pack" }); }
    })());
    return;
  }
  if (path.includes("/fonts/")) {
    e.respondWith(caches.match(req).then((r) => r || fetch(req).then((x) => (x.ok ? x : EMPTY_PBF())).catch(EMPTY_PBF)));
    return;
  }
  if (path.includes("/data/packs/")) { // network-first so update checks see new versions
    e.respondWith(fetch(req).catch(() => caches.match(req, { ignoreSearch: true }).then((r) => r || new Response("{}", { headers: { "content-type": "application/json" } }))));
    return;
  }
  if (req.mode === "navigate") {
    e.respondWith(caches.match("index.html").then((r) => r || fetch(req)).catch(() => fetch(req)));
    return;
  }
  e.respondWith(caches.match(req, { ignoreSearch: true }).then((r) => r || fetch(req)));
});
