/* Service worker: lupina in podatki najprej iz omrežja, predpomnilnik za delovanje brez povezave. */
const SHELL = "gc-shell-v52";
const FILES = ["./", "index.html", "styles.css", "app.js", "me.js", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/badge-96.png", "icons/logo.svg"];

self.addEventListener("install", e => e.waitUntil(caches.open(SHELL).then(c => c.addAll(FILES.map(f => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting())));
self.addEventListener("activate", e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== SHELL && k !== "gc-data" && k !== "gc-state").map(k => caches.delete(k)))).then(() => self.clients.claim())));

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;
  if (url.pathname.includes("/data/")) {                       // network-first
    e.respondWith(fetch(e.request).then(r => {
      const copy = r.clone(); caches.open("gc-data").then(c => c.put(url.pathname, copy)); return r;
    }).catch(() => caches.match(url.pathname)));
    return;
  }
  // lupina: najprej omrežje (vedno zadnja verzija), predpomnilnik le brez povezave
  e.respondWith(fetch(e.request, { cache: "no-cache" }).then(r => {
    if (r.ok) { const copy = r.clone(); caches.open(SHELL).then(c => c.put(e.request, copy)); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true })));
});

/* ---------- obvestila: nov jutranji izbor / večerni obračun ---------- */
const ST = "gc-state";
const getState = async () => { try { const r = await (await caches.open(ST)).match("state"); return r ? await r.json() : {}; } catch { return {}; } };
const setState = async o => { const c = await caches.open(ST); await c.put("state", new Response(JSON.stringify(o), { headers: { "content-type": "application/json" } })); };
async function checkNew() {
  if (self.Notification && Notification.permission !== "granted") return;
  let meta; try { meta = await (await fetch("data/meta.json?ts=" + Date.now(), { cache: "no-store" })).json(); } catch { return; }
  const st = await getState(), run = meta.last_run || "";
  if (!run || run === st.lastRun) return;
  const first = !st.lastRun; st.lastRun = run; await setState(st);
  if (first) return;                                   // prvi zagon samo zapomni
  const tx = st.texts || {}, evening = new Date(run).getUTCHours() >= 19 || meta.mode === "settle";
  await self.registration.showNotification(evening ? (tx.setT || "Rezultati so obračunani") : (tx.picksT || "Novi predlogi za danes"),
    { body: evening ? (tx.setB || "") : (tx.picksB || ""), icon: "icons/icon-192.png", badge: "icons/badge-96.png", tag: "gc-run", data: { url: "./" } });
}
self.addEventListener("message", e => {
  const m = e.data || {};
  if (m.type === "gc-texts") e.waitUntil(getState().then(s => setState(Object.assign(s, { texts: m.texts }))));
  if (m.type === "gc-seen") e.waitUntil(getState().then(s => setState(Object.assign(s, { lastRun: m.lastRun }))));
  if (m.type === "gc-check") e.waitUntil(checkNew());
});
self.addEventListener("periodicsync", e => { if (e.tag === "gc-check") e.waitUntil(checkNew()); });
self.addEventListener("push", e => {             // pripravljeno za pravi push (Supabase / VAPID) kasneje
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || "GoalCompound", { body: d.body || "", icon: "icons/icon-192.png", badge: "icons/badge-96.png", data: { url: d.url || "./" } }));
});
self.addEventListener("notificationclick", e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(cs => { const c = cs[0]; return c ? c.focus() : self.clients.openWindow((e.notification.data && e.notification.data.url) || "./"); }));
});
