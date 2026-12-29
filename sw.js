// Lets the site open with no internet. It always tries the network first, so a change to
// settings.js reaches readers on their next visit, and falls back to the saved copy.
'use strict';
const SCOPE = new URL(self.registration.scope);
const CACHE = 'reading-challenge:' + SCOPE.pathname;
const START = ['index.html', 'setup.html', 'tally.html', 'manifest.webmanifest'];

async function keep(cache, address) {
  const response = await fetch(address, { cache: 'reload' });
  if (response.ok && !response.redirected) await cache.put(address, response.clone());
  return response;
}

// The pages themselves list the files they need, so there is no second list to keep.
async function install() {
  const cache = await caches.open(CACHE);
  const files = new Set();
  for (const page of START) {
    const html = await (await keep(cache, new URL(page, SCOPE).href)).text();
    if (!page.endsWith('.html')) continue;
    for (const [, path] of html.matchAll(/(?:src|href)="([\w./-]+\.\w+)"/g)) files.add(new URL(path, SCOPE).href);
  }
  await Promise.all([...files].map((address) => keep(cache, address).catch(() => {})));
  await self.skipWaiting();
}

async function answer(request) {
  const url = new URL(request.url);
  const cache = await caches.open(CACHE);
  const address = url.origin + (url.href.split(/[?#]/)[0] === SCOPE.href ? SCOPE.pathname + 'index.html' : url.pathname);
  const network = fetch(request, { cache: 'no-cache' }).then(async (response) => {
    if (response.ok && !response.redirected && !url.search) await cache.put(address, response.clone());
    return response;
  });
  const saved = await cache.match(address);
  if (!saved) return network;
  const working = network.then((response) => (response.status >= 500 ? saved : response), () => saved);
  const slow = new Promise((resolve) => setTimeout(() => resolve(saved), 4000));
  return Promise.race([working, slow]);
}

self.addEventListener('install', (event) => event.waitUntil(install()));
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== SCOPE.origin || !url.pathname.startsWith(SCOPE.pathname)) return;
  event.respondWith(answer(event.request));
});
