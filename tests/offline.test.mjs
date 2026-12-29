// Runs sw.js against a pretend network that can be switched off.
import test from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import { readFile } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const BASE = 'https://library.example/reads/';

async function worker() {
  const net = { up: true, status: 200, changed: {}, asked: [] };
  const store = new Map();
  const key = (r) => (typeof r === 'string' ? r : r.url);
  const cache = { put: async (r, response) => void store.set(key(r), response), match: async (r) => store.get(key(r))?.clone() };
  const listeners = {};
  const context = vm.createContext({
    URL, Response, Promise, Set, Error, setTimeout: (f, ms) => setTimeout(f, ms).unref(),
    caches: { open: async () => cache },
    fetch: async (r) => {
      const url = new URL(key(r));
      net.asked.push(url.href);
      if (!net.up) throw new TypeError('Failed to fetch');
      const path = url.pathname.replace('/reads/', '') || 'index.html';
      return new Response(net.changed[path] ?? (await readFile(new URL(path, root))), { status: net.status });
    },
    self: { registration: { scope: BASE }, skipWaiting: async () => {}, clients: { claim: async () => {} }, addEventListener: (name, f) => (listeners[name] = f) },
  });
  vm.runInContext(await readFile(new URL('sw.js', root), 'utf8'), context);
  let done;
  listeners.install({ waitUntil: (p) => (done = p) });
  await done;
  const get = async (path, method = 'GET') => {
    let answer;
    listeners.fetch({ request: { url: new URL(path, BASE).href, method }, respondWith: (p) => (answer = p) });
    return answer && (await answer).text();
  };
  return { net, store, get };
}

test('every file each page needs is saved on the first visit', async () => {
  const { store } = await worker();
  for (const page of ['index.html', 'setup.html', 'tally.html']) {
    assert.ok(store.has(BASE + page));
    for (const [, path] of (await readFile(new URL(page, root), 'utf8')).matchAll(/(?:src|href)="([^"#]+)"/g)) assert.ok(store.has(BASE + path), path);
  }
});

test('with the network off, or the server broken, saved pages still open', async () => {
  const { net, get } = await worker();
  const page = await readFile(new URL('index.html', root), 'utf8');
  net.up = false;
  assert.equal(await get(''), page);
  assert.equal(await get('index.html?from=poster'), page);
  await assert.rejects(get('not-saved.js'));
  net.up = true;
  net.status = 503;
  assert.equal(await get('index.html'), page);
});

test('new settings reach readers on the next visit, and are kept for offline', async () => {
  const { net, get } = await worker();
  net.changed['settings.js'] = 'new settings';
  assert.equal(await get('settings.js'), 'new settings');
  net.up = false;
  assert.equal(await get('settings.js'), 'new settings');
});

test('requests to other places are left alone', async () => {
  const { get } = await worker();
  assert.equal(await get('https://elsewhere.example/a.js'), undefined);
  assert.equal(await get('https://library.example/other-app/'), undefined);
  assert.equal(await get('index.html', 'POST'), undefined);
});
