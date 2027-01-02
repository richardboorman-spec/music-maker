// Makes the app work without internet. Fresh files when there's a connection, saved ones when there isn't.
const CACHE = 'musicmaker-v8';
const FILES = ['./', 'style.css', 'manifest.webmanifest', 'fonts/gabarito.woff2', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png',
  ...['app', 'ui', 'art', 'clips', 'engine', 'extras', 'guide', 'guitar', 'ideas', 'learn', 'mic', 'mic-worklet', 'render', 'song', 'synth', 'synth-worker', 'theory', 'voice'].map(f => `js/${f}.js`),
  ...`cheer clap laugh evil sip sneeze snore burp dog cat rooster cow pig crow cork can pour smash knock creak bell alarm
    horn siren till flush splash thunder bang badum roll airhorn scratch rewind tada womp boing whistle laser sparkle
    whoosh row gently merrily life row2 row3 merrily2 merrily3 dona run
    dkick dsnare dtom1 dtom2 dtom3 dcrash dchina dstick dbell
    string40 string45 string50 string55 string59 string64 string67 string72 string77 string82`.split(/\s+/).map(f => `sounds/${f}.mp3`)];

self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => {
  // Only ever clears this app's own old caches: other pages share this address.
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('musicmaker-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin || !url.href.startsWith(self.registration.scope)) return;
  e.respondWith((async () => {
    const cache = await caches.open(CACHE), key = e.request.mode === 'navigate' ? './' : e.request;
    const saved = await cache.match(key, { ignoreSearch: true });
    const fresh = fetch(e.request).then(r => { if (r.ok) cache.put(key, r.clone()); return r; });
    if (!saved) return fresh;
    fresh.catch(() => {});
    const slow = new Promise(r => setTimeout(() => r(saved), 2500));
    return Promise.race([fresh.catch(() => saved), slow]);
  })());
});
