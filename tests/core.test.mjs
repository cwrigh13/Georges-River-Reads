import test from 'node:test';
import assert from 'node:assert/strict';
for (const file of ['product', 'lang/en', 'lang/zh-Hans', 'core', 'qr']) await import('../app/' + file + '.js');
globalThis.window = globalThis;
await import('../settings.js');
const RC = globalThis.RC;
const site = () => RC.checkSettings(structuredClone(globalThis.READING_SETTINGS)).settings;

function memory() {
  const kept = new Map();
  return { kept, getItem: (k) => (kept.has(k) ? kept.get(k) : null), setItem: (k, v) => kept.set(k, String(v)), removeItem: (k) => kept.delete(k) };
}
function family() {
  let r = RC.change.addReader(RC.emptyRecord('sampleton'), { name: 'Mei', avatar: '🦊', ageGroup: 'kids' });
  const id = r.current;
  r = RC.change.join(r, id, 'five-countries', true);
  r = RC.change.join(r, id, 'ten-hours', true);
  r = RC.change.addBook(r, id, { title: 'Frankenstein', author: 'Mary Shelley', challenges: ['five-countries', 'ten-hours'] });
  return { r, id, book: r.books[0].id };
}
const challenge = (id) => site().challenges.find((c) => c.id === id);

test('minutes and finished books both count, and logging many times never loses any', () => {
  let { r, id, book } = family();
  for (let i = 0; i < 10; i++) r = RC.change.logMinutes(r, book, 20);
  assert.equal(RC.progress(r, id, challenge('ten-hours')).done, 200);
  assert.equal(RC.progress(r, id, challenge('five-countries')).done, 0);
  r = RC.change.finishBook(RC.change.finishBook(r, book), book);
  assert.equal(RC.progress(r, id, challenge('five-countries')).done, 1);
});

test('joining can count books already on the list, and only the chosen ones', () => {
  let { r, id, book } = family();
  r = RC.change.addBook(RC.change.logMinutes(r, book, 45), id, { title: 'Holes', author: '', challenges: [] });
  const holes = r.books[1].id;
  r = RC.change.logMinutes(r, holes, 30);
  const none = RC.change.join(r, id, 'two-languages', true);
  assert.equal(RC.progress(none, id, challenge('two-languages')).minutes, 0);
  const some = RC.change.join(r, id, 'two-languages', true, [holes, 'not-a-book']);
  assert.equal(RC.progress(some, id, challenge('two-languages')).minutes, 30);
  assert.deepEqual(some.books[0], r.books[0]);
  // Joining twice doesn't count anything twice, and leaving still clears it.
  const twice = RC.change.join(some, id, 'two-languages', true, [holes]);
  assert.deepEqual(twice, some);
  assert.equal(RC.progress(RC.change.join(some, id, 'two-languages', false, [holes]), id, challenge('two-languages')).minutes, 0);
  // Another reader's book can't be brought in.
  const tom = RC.change.addReader(r, { name: 'Tom', avatar: '🐸', ageGroup: 'adults' });
  assert.deepEqual(RC.change.join(tom, tom.current, 'ten-hours', true, [holes]).books, tom.books);
});

test('challenges that count minutes start ticked, ones that count books are left to the reader', () => {
  const minutes = { unit: 'minutes', starts: '2026-12-10' };
  assert.equal(RC.suggested(minutes), true);
  assert.deepEqual(['2026-12-10', '2026-12-09', ''].map((started) => RC.suggested(minutes, { started })), [true, false, false]);
  assert.equal(RC.suggested({ unit: 'minutes', starts: '' }, { started: '' }), true);
  assert.equal(RC.suggested({ unit: 'books', starts: '' }), false);
});

test('finishing can carry minutes and a date, never one still to come', () => {
  const { r, book } = family();
  const after = (details) => RC.change.finishBook(r, book, details).books[0];
  assert.deepEqual([after().minutes, after().finished], [0, RC.today()]);
  const last = after({ minutes: 300, finished: '2026-01-05' });
  assert.deepEqual([last.minutes, last.finished, last.started], [300, '2026-01-05', '2026-01-05']);
  for (const bad of ['2999-01-01', '2026-02-31', '', null, '<b>']) assert.equal(after({ finished: bad }).finished, RC.today(), String(bad));
  for (const bad of [-5, 1.5, NaN, '30']) assert.equal(after({ minutes: bad }).minutes, 0, String(bad));
});

test('the finish date can be changed, cleared, and survives a clock that ran fast', () => {
  const { r, book } = family();
  const edit = (record, finished) => RC.change.editBook(record, book, { title: 'Frankenstein', author: '', minutes: 5, challenges: [], finished });
  assert.equal(edit(r, '2026-01-05').books[0].finished, '2026-01-05');
  assert.equal(edit(edit(r, '2026-01-05'), '').books[0].finished, '');
  assert.equal(edit(r, '2999-01-01').books[0].finished, RC.today());
  const fast = { ...r, books: [{ ...r.books[0], finished: '2999-01-01' }] };
  assert.equal(edit(fast, '2999-01-01').books[0].finished, '2999-01-01');
});

test('a book finished before a challenge opened doesn\'t count, on screen or on the slip', () => {
  let { r, id, book } = family();
  const dated = { ...challenge('five-countries'), starts: '2026-12-10' };
  const settings = { ...site(), challenges: [dated] };
  r = RC.change.keepSlip(r, id, dated.id);
  const on = (finished) => RC.change.finishBook(r, book, { minutes: 45, finished });
  for (const [finished, books, minutes] of [['2026-12-09', 0, 0], ['2026-12-10', 1, 45]]) {
    const record = on(finished);
    const sums = RC.progress(record, id, dated);
    assert.deepEqual([sums.done, sums.books, sums.minutes, sums.dates.length], [books, books, minutes, books]);
    const slip = RC.readSlip(RC.makeSlip(settings, record, id, dated), settings);
    assert.deepEqual([slip.books, slip.minutes], [books, minutes]);
  }
});

test('one reader\'s books never count for another', () => {
  let { r, id } = family();
  r = RC.change.addReader(r, { name: 'Tom', avatar: '🐸', ageGroup: 'adults' });
  assert.equal(RC.progress(r, r.current, challenge('ten-hours')).books, 0);
  assert.notEqual(r.current, id);
});

test('removing a reader removes their books, leaving a challenge resets it', () => {
  let { r, id, book } = family();
  r = RC.change.finishBook(r, book);
  const left = RC.change.join(RC.change.join(r, id, 'five-countries', false), id, 'five-countries', true);
  assert.equal(RC.progress(left, id, challenge('five-countries')).done, 0);
  const gone = RC.change.removeReader(r, id);
  assert.deepEqual([gone.readers.length, gone.books.length, gone.current], [0, 0, '']);
});

test('silly numbers are refused or capped', () => {
  const { r, book } = family();
  for (const bad of [-5, 1.5, NaN, Infinity, '30', null]) assert.equal(RC.change.logMinutes(r, book, bad).books[0].minutes, 0);
  assert.equal(RC.change.logMinutes(r, book, 1e9).books[0].minutes, RC.LIMITS.minutes);
});

test('a backup comes back exactly as it was', () => {
  let { r, book } = family();
  r = RC.change.addStamp(RC.change.finishBook(RC.change.logMinutes(r, book, 45), book), 'magpie-17');
  r = RC.change.keepSlip(r, r.current, 'ten-hours');
  const { record, skipped } = RC.readBackup(JSON.stringify(r), 'sampleton');
  assert.deepEqual(record, r);
  assert.equal(skipped, 0);
});

test('a hostile backup can only bring in plain, short, known things', () => {
  const evil = '{"format":"reading-challenge-backup","version":1,"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":1}},"extra":"x","language":"\\"><script>",' +
    '"readers":[{"id":"a1","name":"<img src=x onerror=alert(1)>\\u202Egnp.exe\\u0000","avatar":"<svg onload=alert(1)>","ageGroup":"../../etc","challenges":["ok-1","<b>",5,null,"ok-1"],"slips":{"__proto__":"0123456789","ok-1":"<script>x","ok-2":"0123456789"},"admin":true},' +
    '{"id":"a1","name":"Twin"},{"id":"__proto__","name":"P"},{"id":"b1","name":{"toString":"x"}},null,7],' +
    '"books":[{"id":"b1","reader":"a1","title":"' + 'A'.repeat(5000) + '","minutes":1e99,"started":"2026-02-31","finished":"yesterday"},{"id":"b2","reader":"nobody","title":"Orphan"},{"id":"b3","reader":"a1","title":"   "}],' +
    '"stamps":[{"code":"magpie-17","date":"<b>"},{"code":"magpie-17"},{"code":"javascript:alert(1)"}],"current":"zz"}';
  const { record, skipped } = RC.readBackup(evil, 'sampleton');
  assert.equal({}.polluted, undefined);
  assert.deepEqual(Object.keys(record).sort(), Object.keys(RC.emptyRecord('x')).sort());
  assert.equal(record.readers.length, 1);
  const [mallory] = record.readers;
  assert.deepEqual(Object.keys(mallory).sort(), ['ageGroup', 'avatar', 'challenges', 'id', 'name', 'slips']);
  assert.ok(mallory.name.length <= 40 && !/[\u0000-\u001f\u202a-\u202e]/.test(mallory.name));
  assert.deepEqual([mallory.avatar, mallory.ageGroup, mallory.challenges], [RC.AVATARS[0], '', ['ok-1']]);
  assert.deepEqual(mallory.slips, { 'ok-2': '0123456789' });
  assert.equal(record.books.length, 1);
  assert.deepEqual([record.books[0].title.length, record.books[0].minutes, record.books[0].started, record.books[0].finished], [200, RC.LIMITS.totalMinutes, '', '']);
  assert.deepEqual(record.stamps, [{ code: 'magpie-17', date: '' }]);
  assert.deepEqual([record.current, record.language], ['a1', '']);
  assert.equal(skipped, 9);
});

test('a backup made before finish dates could be set still opens the same', () => {
  const old = '{"format":"reading-challenge-backup","version":1,"site":"sampleton","current":"a","language":"","remindedOn":"","savedOn":"2026-12-28","readers":[{"id":"a","name":"Robin","avatar":"🦊","ageGroup":"kids","challenges":["ten-hours"],"slips":{}}],' +
    '"books":[{"id":"b","reader":"a","title":"Holes","author":"","minutes":50,"challenges":["ten-hours"],"started":"2026-12-20","finished":"2026-12-28"},{"id":"c","reader":"a","title":"Hatchet","author":"","minutes":60,"challenges":[]}],"stamps":[]}';
  const { record, skipped } = RC.readBackup(old, 'sampleton');
  assert.equal(skipped, 0);
  assert.deepEqual(record.books.map((b) => [b.started, b.finished, b.minutes]), [['2026-12-20', '2026-12-28', 50], ['', '', 60]]);
  assert.equal(RC.progress(record, 'a', challenge('ten-hours')).done, 50);
  assert.equal(RC.change.finishBook(record, 'c').books[1].finished, RC.today());
});

test('things that are not backups are refused', () => {
  for (const text of ['', 'null', '[]', '{}', '{"format":"other","version":1}', '{"format":"reading-challenge-backup"}', '<html>', '1']) assert.throws(() => RC.readBackup(text, 's'), /notBackup/);
  assert.throws(() => RC.readBackup('{"format":"reading-challenge-backup","version":2}', 's'), /tooNew/);
  assert.throws(() => RC.readBackup(' '.repeat(RC.LIMITS.file + 1), 's'), /tooBig/);
  assert.throws(() => RC.readBackup(null, 's'), /tooBig/);
});

test('a damaged saved record is set aside, not silently wiped, and erase removes it too', () => {
  const area = memory();
  const store = RC.makeStore(area, 'sampleton');
  area.setItem(store.key, '{broken');
  assert.equal(store.load().trouble, 'unreadable');
  assert.equal(area.kept.get(store.key + ':unreadable'), '{broken');
  store.erase();
  assert.equal(area.kept.size, 0);
  area.setItem(store.key, '{"format":"reading-challenge-backup","version":9}');
  assert.deepEqual(store.load(), { record: null, trouble: 'tooNew' });
});

test('links: only ordinary web addresses', () => {
  for (const bad of ['javascript:alert(1)', ' JavaScript:alert(1)', 'java\nscript:alert(1)', 'data:text/html,x', 'vbscript:x', 'file:///etc/passwd', '//evil.example', 'https://user:pass@evil.example', 'nonsense', 5, null]) assert.equal(RC.cleanLink(bad), '', String(bad));
  assert.equal(RC.cleanLink('https://library.example/a?b=1'), 'https://library.example/a?b=1');
});

test('pictures: only files inside the site', () => {
  for (const bad of ['https://evil.example/a.png', '//evil.example/a.png', '../a.png', 'images/../../a.png', '/a.png', 'a.html', 'data:image/svg+xml,x', 'a b.png', '.png']) assert.equal(RC.cleanPicture(bad), '', bad);
  assert.equal(RC.cleanPicture('images/logo.svg'), 'images/logo.svg');
});

test('the sample settings have no mistakes, and saving them gives the same file', async () => {
  const { settings, problems } = RC.checkSettings(globalThis.READING_SETTINGS);
  assert.deepEqual(problems, []);
  const { readFile } = await import('node:fs/promises');
  assert.equal(RC.settingsFile(settings), await readFile(new URL('../settings.js', import.meta.url), 'utf8'));
});

test('bad settings never stop the site, and each mistake is named', () => {
  for (const bad of [undefined, null, 'x', []]) assert.equal(RC.checkSettings(bad).settings, null);
  const { settings, problems } = RC.checkSettings({
    id: 'Bad Id', libraryName: '<b>Lib</b>', languages: ['xx'], logo: 'https://evil.example/x.png', colour: 'red', catalogueSearch: 'https://{query}.evil.example/',
    ageGroups: [{ id: 'kids', name: 'Kids' }, { id: 'kids', name: 'Again' }], challenges: [{ id: 'a', title: 'A', goal: 0, unit: 'books' }, { id: 'b', title: 'B', goal: 2, unit: 'pages' }, 'x', { id: 'c', title: 'C', goal: 2, unit: 'books', ageGroup: 'cats', starts: '2027-02-02', ends: '2027-01-01' }],
    clubs: [{ name: 'Club', link: 'javascript:alert(1)' }], events: 'none',
  });
  assert.equal(settings.logo, '');
  assert.equal(settings.catalogueSearch, '');
  assert.equal(settings.clubs[0].link, '');
  assert.deepEqual(settings.languages, ['en']);
  assert.deepEqual(settings.challenges.map((c) => c.id), ['c']);
  assert.equal(settings.ageGroups.length, 1);
  assert.ok(problems.length >= 12, problems.join('\n'));
});

test('any library colour ends up readable', () => {
  for (const colour of ['#ffffff', '#ffff00', '#00ffcc', '#ff69b4', '#808080', '#000000', '#1b4d3e', '#ff0000']) {
    for (const highlight of ['#ffc83d', '#000080', '#777777', '#ff0000', '#ffffff']) {
      const p = RC.palette(colour, highlight);
      assert.ok(RC.contrast(p.main, '#ffffff') >= 4.5, colour);
      assert.ok(RC.contrast(p.main, p.tint) >= 4.5, colour);
      assert.ok(RC.contrast(p.deep, '#ffffff') >= 4.5, colour);
      assert.ok(RC.contrast(p.highlight, p.onHighlight) >= 4.5, highlight);
      assert.ok(RC.contrast('#4d4d4d', p.tint) >= 4.5, colour);
    }
  }
});

test('a slip carries counts and nothing personal, and mistakes are caught', () => {
  let { r, id, book } = family();
  r = RC.change.keepSlip(RC.change.finishBook(RC.change.logMinutes(r, book, 45), book), id, 'five-countries');
  const slip = RC.makeSlip(site(), r, id, challenge('five-countries'));
  assert.doesNotMatch(slip, /mei|frankenstein|shelley/i);
  assert.ok(!slip.includes(id) && !slip.includes(book));
  assert.deepEqual({ ...RC.readSlip(slip.toUpperCase() + ' ', site()), number: '' }, { challenge: 'five-countries', ageGroup: 'kids', books: 1, minutes: 45, number: '' });
  assert.throws(() => RC.readSlip(slip.replace('.1.45.', '.9.45.'), site()), /mistyped/);
  assert.throws(() => RC.readSlip('hello', site()), /notSlip/);
  assert.throws(() => RC.readSlip(slip, { ...site(), id: 'elsewhere' }), /otherSite/);
  assert.throws(() => RC.readSlip(slip, { ...site(), challenges: [] }), /otherChallenge/);
  const again = RC.change.keepSlip(r, id, 'five-countries');
  assert.equal(RC.makeSlip(site(), again, id, challenge('five-countries')), slip);
});

test('spreadsheet cells can\'t run as formulas', () => {
  assert.equal(RC.csvCell('=HYPERLINK("x")'), '"\'=HYPERLINK(""x"")"');
  for (const start of ['+', '-', '@']) assert.equal(RC.csvCell(start + '1')[1], "'");
});

test('challenge dates', () => {
  const c = { starts: '2027-01-02', ends: '2027-01-04' };
  assert.deepEqual(['2027-01-01', '2027-01-02', '2027-01-04', '2027-01-05'].map((d) => RC.isOpen(c, d)), [false, true, true, false]);
  assert.equal(RC.isOpen({ starts: '', ends: '' }, '2027-01-01'), true);
});

test('QR codes have the right size and corners', () => {
  const grid = RC.qr('https://library.example/reads/#/stamp/magpie-17');
  assert.equal(grid.length, 33);
  for (const [x, y] of [[0, 0], [26, 0], [0, 26]]) assert.equal(grid[y].slice(x, x + 7).every(Boolean), true);
  assert.throws(() => RC.qr('x'.repeat(413)), /Too long/);
});
