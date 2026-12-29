// Checks on the files themselves, so a later change can't quietly undo a promise.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile, readdir, access } from 'node:fs/promises';
const root = new URL('../', import.meta.url);
const read = (path) => readFile(new URL(path, root), 'utf8');
const scripts = [...(await readdir(new URL('app/', root))).filter((f) => f.endsWith('.js')).map((f) => 'app/' + f), 'sw.js'];
const languages = (await readdir(new URL('app/lang/', root))).map((f) => 'app/lang/' + f);
const pages = ['index.html', 'setup.html', 'tally.html', 'tests/app.html', 'tests/setup.html', 'tests/tally.html'];

test('no code can turn text into HTML or run text as code', async () => {
  for (const file of [...scripts, ...languages]) {
    const code = await read(file);
    for (const banned of [/innerHTML|outerHTML|insertAdjacentHTML|document\.write|createContextualFragment|DOMParser|srcdoc/, /\beval\b|new Function|setTimeout\(['"`]/, /XMLHttpRequest|WebSocket|sendBeacon|EventSource|document\.cookie|indexedDB/]) assert.doesNotMatch(code, banned, file);
    if (file !== 'sw.js') assert.doesNotMatch(code, /\bfetch\(/, file);
  }
});

test('nothing is loaded from another website', async () => {
  for (const page of pages) for (const [, address] of (await read(page)).matchAll(/(?:src|href)="([^"]+)"/g)) assert.doesNotMatch(address, /^(?:[a-z]+:|\/)/i, page + ' ' + address);
  assert.doesNotMatch(await read('app/style.css'), /url\(|@import/);
  const manifest = JSON.parse(await read('manifest.webmanifest'));
  for (const icon of manifest.icons) await access(new URL(icon.src, root));
});

test('every page has the same strict security policy and its files exist', async () => {
  const policy = (html) => html.match(/Content-Security-Policy" content="([^"]+)"/)[1];
  const expected = policy(await read('index.html'));
  assert.match(expected, /^default-src 'none'; script-src 'self' file:; style-src 'self' file:;/);
  assert.doesNotMatch(expected, /unsafe|\*|https?:|data:|blob:/);
  for (const page of pages) {
    const html = await read(page);
    assert.equal(policy(html), expected, page);
    assert.ok(html.indexOf('Content-Security-Policy') < html.search(/<script|<link/), page);
    assert.doesNotMatch(html, /<script(?! src=)|<style|\sstyle=|\son[a-z]+=/, page);
    for (const [, path] of html.matchAll(/(?:src|href)="([^"#]+)"/g)) await access(new URL(path, new URL(page, root)));
  }
});

test('every language file is listed on every page', async () => {
  for (const page of pages) for (const file of languages) assert.ok((await read(page)).includes(file), page + ' ' + file);
});

test('the test page runs the same scripts as the real one', async () => {
  const list = async (page) => [...(await read(page)).matchAll(/<script src="(?:\.\.\/)?([^"]+)"/g)].map((m) => m[1]).filter((s) => !/settings\.js$/.test(s));
  assert.deepEqual(await list('tests/app.html'), await list('index.html'));
});

test('every language has the same words, with the same blanks', async () => {
  for (const file of languages) await import('../' + file);
  const { en, ...others } = globalThis.RC.languages;
  const blanks = (text) => (text.match(/\{[a-z]+\}/g) || []).sort().join();
  for (const [code, words] of Object.entries(others)) {
    const forms = new Intl.PluralRules(words.tag).resolvedOptions().pluralCategories;
    for (const [key, text] of Object.entries(en.text)) {
      const plural = key.match(/^(.*)_(zero|one|two|few|many)$/);
      if (plural && !forms.includes(plural[2])) continue;
      assert.ok(words.text[key], code + ' is missing ' + key);
      assert.equal(blanks(words.text[key]), blanks(text), code + ' ' + key);
    }
    for (const key of Object.keys(words.text)) assert.ok(en.text[key] || en.text[key.replace(/_(zero|one|two|few|many)$/, '_other')], code + ' has an extra ' + key);
  }
  const code = await read('app/reader.js');
  const used = [...code.matchAll(/\bt\('([a-zA-Z]+)'/g)].map((m) => m[1]);
  for (const key of used) assert.ok(en.text[key], 'no English for ' + key);
  for (const [, key] of code.matchAll(/\bcount\('([a-zA-Z]+)'/g)) assert.ok(en.text[key + '_other'], 'no English for ' + key);
});

test('the software\'s name is set in one place', async () => {
  const name = globalThis.RC.product ? globalThis.RC.product.name : (await import('../app/product.js'), globalThis.RC.product.name);
  for (const file of [...scripts, ...languages, ...pages, 'settings.js', 'manifest.webmanifest']) if (file !== 'app/product.js') assert.ok(!(await read(file)).includes(name), file);
});

test('nothing from the council this began at is left in the product', async () => {
  for (const file of [...scripts, ...languages, ...pages, 'settings.js', 'manifest.webmanifest', 'images/icon.svg', 'images/logo.svg']) {
    const text = (await read(file)).replaceAll('github.com/cwrigh13/Georges-River-Reads', '');
    assert.doesNotMatch(text, /georges|hurstville|kogarah|oatley|penshurst|spydus|乔治/i, file);
  }
});
