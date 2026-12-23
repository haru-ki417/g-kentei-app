// オフラインで使うためのサービスワーカー
// まず保存してある版を表示し、つながっていれば裏で最新版を取りに行く（次に開いたときに新しい版になる）
const CACHE = "gkentei-v6";
const FILES = [
  "./css/theme.css", "./css/wide.css", "./js/keys.js", "./img/hero.svg", "./img/mark.svg", "./fonts/space-grotesk-latin-500-normal.woff2", "./fonts/space-grotesk-latin-700-normal.woff2",
  "./", "./index.html", "./manifest.webmanifest",
  "./css/style.css", "./js/topics.js",
  "./js/data/f1_ai.js", "./js/data/f3_ml.js", "./js/data/f4_dl.js", "./js/data/f5_elem.js", "./js/data/f6_app.js",
  "./js/data/f7_impl.js", "./js/data/f9_law.js", "./js/data/f10_eth.js",
  "./js/data/m1_ai.js",
  "./js/data/m3_ml.js",
  "./js/data/m4_dl.js",
  "./js/data/m5_elem.js",
  "./js/data/m6a_app.js",
  "./js/data/m6b_app.js",
  "./js/data/m7_impl.js",
  "./js/data/m9_law.js",
  "./js/data/m10_eth.js",
  "./js/data/m11_more.js",
  "./js/data/m12_core.js",
  "./js/build.js", "./js/drills.js", "./js/app.js",
  "./icons/icon-192.png", "./icons/icon-512.png", "./icons/apple-touch-icon.png"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      // 同じ github.io に置いたほかのアプリの保存分は消さない
      .then(keys => Promise.all(keys.filter(k => k.startsWith("gkentei-") && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => {
    const net = fetch(e.request)
      .then(res => { if (res.ok) c.put(e.request, res.clone()); return res; })
      .catch(() => hit);
    return hit || net;
  })));
});
