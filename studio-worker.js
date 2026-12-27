const version = "mob-studio-shell:2f69e052f4c7ada93661";
const files = [
  "art/mob-covers.webp",
  "assets/BandsPage-CAP-qguU.js",
  "assets/ChallengesPage-Caidz_Ay.js",
  "assets/FeedPage-D1z2E3vQ.js",
  "assets/Midi-g6m_p0bc.js",
  "assets/ProfilePage-CQ3PNYb8.js",
  "assets/SoundsPage-DyoIbhHk.js",
  "assets/StudioPage-Bnmwckh-.js",
  "assets/StudioPage-Dzkdvlt6.css",
  "assets/dreamSynth-C5_CPk19.js",
  "assets/exportRevision-W5QTjAoQ.js",
  "assets/icons-CsA83kGU.js",
  "assets/index-Bkh71zgy.css",
  "assets/index-Bv9AN_IN.js",
  "assets/index-CACgRoXG.js",
  "assets/index-DeuXDsrU.css",
  "assets/mp3.worker-f2dusUnT.js",
  "assets/plus-jakarta-sans-extra-wght-normal-BRlk4pgH.woff2",
  "assets/plus-jakarta-sans-latin-ext-wght-normal-lDTdmkD6.woff2",
  "assets/plus-jakarta-sans-latin-wght-normal-CR8a237g.woff2",
  "assets/plus-jakarta-sans-vietnamese-wght-normal-BHK7hIBp.woff2",
  "assets/react-DfCrP1MJ.js",
  "assets/renderVoice-BNpecBdk.js",
  "assets/rolldown-runtime-3_BB9ymo.js",
  "assets/src-CYnsNQ0S.js",
  "assets/voice.worker-BTANIrCE.js",
  "capture.js",
  "core.wasm",
  "index.html",
  "manifest.webmanifest",
  "moblab.png",
  "pro.html",
  "tune.js"
];
// Build prepends the exact manifest of the public app. Never store recordings or API responses here.
const base = self.registration.scope;
const paths = new Set(files.map(file => new URL(file, base).href));

self.addEventListener('install', event => event.waitUntil((async () => {
  const cache = await caches.open(version);
  // Put the shell in place as a unit. A failed install leaves the previous worker active.
  await cache.addAll(files.map(name => new Request(new URL(name,base),{cache:'reload'})));
})()));

self.addEventListener('activate', event => event.waitUntil((async () => {
  for (const key of await caches.keys()) {
    if (key.startsWith('mob-studio-shell:') && key !== version) await caches.delete(key);
  }
  await self.clients.claim();
})()));

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(base)) return;
  const url = new URL(request.url);
  url.search = '';
  url.hash = '';
  const key = url.href === base ? base+'index.html' : url.href;
  if (!paths.has(key) && !key.startsWith(base+'art/')) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const local = await cache.match(key);
    if (local && request.mode !== 'navigate') return local;
    try {
      const response = await fetch(request);
      if (response.ok && response.type === 'basic' && !local && key.startsWith(base+'art/')) {
        await cache.put(key,response.clone()).catch(()=>{});
      }
      return !response.ok && local ? local : response;
    } catch (error) {
      if (local) return local;
      throw error;
    }
  })());
});
