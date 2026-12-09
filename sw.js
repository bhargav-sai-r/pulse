// Pulse service worker: makes the app installable and opens it fast, even on a slow network or offline.
// - The page: try the network for up to 3 seconds (so updates arrive), else open the saved copy at once.
// - feed.json: network first, and every good copy is saved; the page itself reads the saved copy first.
// - Icons: saved copy first. Third-party feeds and images are never cached here.
const PREFIX = "pulse-";
const VERSION = PREFIX + "v3-2";   // only our own caches are ever deleted: other apps on this github.io origin keep theirs
const SHELL = ["./", "index.html", "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/icon-180.png", "icons/icon.svg"];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const save = (key, res) => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(key, copy)); } return res; };

self.addEventListener("fetch", e => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;   // leave feeds/images alone

  if (url.pathname.includes("/icons/")) {
    e.respondWith(caches.match(e.request).then(r => r || fetch(e.request)));
    return;
  }
  if (url.pathname.endsWith("feed.json")) {
    e.respondWith(fetch(e.request).then(res => save("feed.json", res))
      .catch(async () => (await caches.match("feed.json")) || Response.error()));
    return;
  }
  // the page: network with a 3-second limit, then the saved copy (the network copy still gets saved for next time)
  const net = fetch(e.request).then(res => save(e.request.mode === "navigate" ? "./" : e.request, res));
  const saved = caches.match(e.request.mode === "navigate" ? "./" : e.request, { ignoreSearch: true });
  e.respondWith(new Promise(resolve => {
    let done = false;
    const use = r => { if (!done && r) { done = true; resolve(r); } };
    const t = setTimeout(async () => use(await saved), 3000);
    net.then(r => { clearTimeout(t); use(r); }).catch(async () => { clearTimeout(t); use((await saved) || (await caches.match("index.html")) || Response.error()); });
  }));
});
