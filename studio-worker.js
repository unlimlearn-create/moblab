const version = "mob-studio-shell:ef4471c4681cd2ba0cdd";
const files = [
  "art/A01.webp",
  "art/A02.webp",
  "art/A03.webp",
  "art/A04.webp",
  "art/A05.webp",
  "art/A06.webp",
  "art/A07.webp",
  "art/A08.webp",
  "art/A09.webp",
  "art/A10.webp",
  "art/A11.webp",
  "art/A12.webp",
  "art/A13.webp",
  "art/A14.webp",
  "art/A15.webp",
  "art/A16.webp",
  "art/A17.webp",
  "art/A18.webp",
  "art/A19.webp",
  "art/A20.webp",
  "art/A21.webp",
  "art/A22.webp",
  "art/A23.webp",
  "art/A24.webp",
  "art/mob-covers.webp",
  "assets/AppContext-Cqt4pGpw.js",
  "assets/BandsPage-Bb2aCTeD.js",
  "assets/ChallengesPage-DcE1lmle.js",
  "assets/FeedPage-zCcAiiDy.js",
  "assets/Midi-g6m_p0bc.js",
  "assets/ProfilePage-Dgoz0tR7.js",
  "assets/SoundsPage-CSF1I_bm.js",
  "assets/StudioPage-DGGZ7kcp.css",
  "assets/StudioPage-aL921DOq.js",
  "assets/dreamSynth-C5_CPk19.js",
  "assets/exportRevision-3UE6f5M_.js",
  "assets/format-CI4--tgn.js",
  "assets/icons-BpZJeaBa.js",
  "assets/index-Bjc1UgEg.js",
  "assets/index-DNWopOk6.css",
  "assets/index-DeuXDsrU.css",
  "assets/index-DxssSqJC.js",
  "assets/mp3.worker-f2dusUnT.js",
  "assets/plus-jakarta-sans-extra-wght-normal-BRlk4pgH.woff2",
  "assets/plus-jakarta-sans-latin-ext-wght-normal-lDTdmkD6.woff2",
  "assets/plus-jakarta-sans-latin-wght-normal-CR8a237g.woff2",
  "assets/plus-jakarta-sans-vietnamese-wght-normal-BHK7hIBp.woff2",
  "assets/react-DfCrP1MJ.js",
  "assets/renderVoice-BcvQWmTF.js",
  "assets/rolldown-runtime-3_BB9ymo.js",
  "assets/src-CYnsNQ0S.js",
  "assets/voice.worker-DIF0vQW7.js",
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
