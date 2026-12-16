'use strict';
// Bump this on every release so installed copies pick up new files.
// Does NOT self-skipWaiting on install -- the new worker deliberately sits in
// "waiting" so index.html can detect it and show the "Update available"
// button; it only takes over once that button posts {type:'skipWaiting'}.
const CACHE = 'crappybird-v29';
const SPRITE_NAMES = ['bird', 'bee', 'fly', 'dragonfly', 'moth', 'laundry', 'laundry-alt-comedy', 'car-sedan', 'car-hatch', 'car-van',
  'policecar', 'male', 'female', 'police', 'child', 'tree', 'tree2', 'rock', 'house', 'clouds'];
const SOUND_NAMES = ['flap', 'catch', 'drop', 'drop-whistle', 'bonus-hit', 'child-hit', 'crash', 'policecar-defective-siren', 'best', 'levelup', 'ui-tap', 'update'];
const MUSIC_NAMES = ['title-loop', 'play-loop', 'gameover-sting'];
const ASSETS = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png']
  .concat(SPRITE_NAMES.map(n => `./sprites/${n}.png`))
  .concat(SOUND_NAMES.map(n => `./sounds/fx-${n}.wav`))
  .concat(MUSIC_NAMES.map(n => `./sounds/music-${n}.wav`));
const NETWORK_TIMEOUT_MS = 4000;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(ASSETS)));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
  );
});

self.addEventListener('message', e => {
  if (e.data && e.data.type === 'skipWaiting') self.skipWaiting();
});

// Network-first so a redeploy goes live immediately while online; falls back
// to the cached copy so the game still runs offline. A weak connection
// doesn't hang forever waiting for the network to give up -- it's aborted
// after NETWORK_TIMEOUT_MS and the cache is used instead.
async function networkFirst(req) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), NETWORK_TIMEOUT_MS);
  try {
    const res = await fetch(req, { signal: controller.signal });
    clearTimeout(timer);
    // only cache a real success -- a transient 404/500 must not overwrite a good cached copy
    if (res.ok) caches.open(CACHE).then(c => c.put(req, res.clone()));
    return res;
  } catch (err) {
    clearTimeout(timer);
    const cached = await caches.match(req);
    if (cached) return cached;
    throw err;
  }
}
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET') return;
  e.respondWith(networkFirst(e.request));
});
