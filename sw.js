const version = "mob-studio-shell:50eceb984a5279317fa0";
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
  "assets/172d4eb167a62839-capture.js",
  "assets/172d4eb167a62839-core.wasm",
  "assets/172d4eb167a62839-tune.js",
  "assets/AdminPage-ggDc4FhX.js",
  "assets/AppContext-5wy4KF1E.js",
  "assets/BandsPage-Bme0J8q8.js",
  "assets/ChallengesPage-BKGaVXti.js",
  "assets/Midi-g6m_p0bc.js",
  "assets/ProfilePage-BUYX1t16.js",
  "assets/SoundsPage-BCrcIUWy.js",
  "assets/StudioPage-BQf6lIrp.css",
  "assets/StudioPage-DvLtpJ4p.js",
  "assets/__vite-browser-external-E4egSzOF.js",
  "assets/artwork-CzexiGq8.js",
  "assets/audioCore-DmV2bt0i.js",
  "assets/audioStore-B97Ven9e.js",
  "assets/controls-BXTSULpn.js",
  "assets/dreamSynth-PMFtWtso.js",
  "assets/exportRevision-BMDbGN4q.js",
  "assets/icons-DN4IUtK2.js",
  "assets/index-CV3gepu7.js",
  "assets/index-DchA6a-X.css",
  "assets/index-DeuXDsrU.css",
  "assets/index-oyFFYbiE.js",
  "assets/mp3.worker-Br3GZ5c9.js",
  "assets/ort.wasm.bundle.min-t8W2KpvR.js",
  "assets/plus-jakarta-sans-extra-wght-normal-BRlk4pgH.woff2",
  "assets/plus-jakarta-sans-latin-ext-wght-normal-lDTdmkD6.woff2",
  "assets/plus-jakarta-sans-latin-wght-normal-CR8a237g.woff2",
  "assets/plus-jakarta-sans-vietnamese-wght-normal-BHK7hIBp.woff2",
  "assets/preload-helper-DVGy2Y_0.js",
  "assets/projectFile-Dp6LiUcg.js",
  "assets/react-DfCrP1MJ.js",
  "assets/renderVoice-DLp2Lplp.js",
  "assets/roformer-BC1z4dyS.js",
  "assets/rolldown-runtime-3_BB9ymo.js",
  "assets/src-eWXTSZgk.js",
  "assets/stems.worker-DhmRKKVQ.js",
  "assets/studio-preview-BJD6WH05.png",
  "assets/studioDefaults-D0hJqN3W.js",
  "assets/voice.worker-B5qigS7b.js",
  "assets/wave-Bc0dhYCa.js",
  "capture.js",
  "core.wasm",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon.svg",
  "index.html",
  "manifest.json",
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
  // The separator runtime is large. Cache it on first use, outside shell installation.
  const optional = key.startsWith(base+'art/') ||
    (key.startsWith(base+'assets/ort-wasm-') && key.endsWith('.wasm'));
  if (!paths.has(key) && !optional) return;
  event.respondWith((async () => {
    const cache = await caches.open(version);
    const local = await cache.match(key);
    const networkFirst = request.mode === 'navigate' || key.endsWith('.html') ||
      key.startsWith(base+'moblab/') || ['core.wasm','tune.js','capture.js'].includes(key.slice(base.length));
    if (local && !networkFirst) return local;
    try {
      const response = await fetch(request, networkFirst ? {cache:'no-cache'} : {});
      if (response.ok && response.type === 'basic' && !local && optional) {
        await cache.put(key,response.clone()).catch(()=>{});
      }
      return !response.ok && local ? local : response;
    } catch (error) {
      if (local) return local;
      throw error;
    }
  })());
});
