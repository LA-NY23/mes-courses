// Service worker de « MindPace » : notifications, et page gardée en mémoire pour s'ouvrir tout de suite, même sans réseau.
// La page vient du réseau (3 s max) pour toujours avoir la dernière version ; sans réseau, la copie en mémoire prend le relais.
const CACHE = "mp-v2";
const FILES = ["./", "manifest.webmanifest", "icon-192.png", "favicon-32.png", "apple-touch-icon.png"];
self.addEventListener("install", e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).catch(() => {})); });
self.addEventListener("activate", e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", e => {
  const r = e.request, u = new URL(r.url);
  if (r.method !== "GET" || u.origin !== location.origin) return; // synchro GitHub, ntfy… : toujours par le réseau
  const nav = r.mode === "navigate", key = nav ? "./" : r;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key, { ignoreSearch: nav });
    const net = fetch(r, { cache: "no-cache" }).then(res => { if (res.ok) c.put(key, res.clone()); return res; });
    if (nav) { // page : réseau d'abord, mémoire si pas de réponse en 3 s ou hors ligne
      const late = new Promise(ok => setTimeout(() => ok(hit), 3000));
      return Promise.race([net.catch(() => hit), late]).then(res => res || net);
    }
    if (hit) { e.waitUntil(net.catch(() => {})); return hit; }
    return net;
  }));
});
self.addEventListener("push", e => {
  let d = {}; try { d = e.data ? e.data.json() : {}; } catch (x) { d = { body: e.data && e.data.text() }; }
  e.waitUntil(self.registration.showNotification(d.title || "MindPace", { body: d.body || "", icon: "icon-192.png", badge: "favicon-32.png", data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  const url = (e.notification.data && e.notification.data.url) || "./";
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(l => { for (const c of l) if ("focus" in c) { c.navigate(url).catch(() => {}); return c.focus(); } return self.clients.openWindow(url); }));
});
