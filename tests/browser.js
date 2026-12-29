// Real-browser checks. Open tests/browser.html through a web server (npm start).
(function () {
  'use strict';
  const frame = document.getElementById('frame');
  const KEY = 'reading-challenge:self-test';
  const HOSTILE = '<img src=x onerror="top.hacked=1"><script>top.hacked=1</' + 'script>';
  const LONG = 'W'.repeat(200);
  const failures = [];
  let passed = 0;
  let step = 0;

  const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
  const doc = () => frame.contentDocument;
  const win = () => frame.contentWindow;
  const $ = (selector) => doc().querySelector(selector);
  const all = (selector) => [...doc().querySelectorAll(selector)];

  function report(name, problem) {
    const line = document.createElement('li');
    line.textContent = (problem ? 'FAIL ' : 'ok ') + name + (problem ? ': ' + problem : '');
    if (problem) {
      line.className = 'bad';
      failures.push(name);
    } else passed++;
    document.getElementById('results').append(line);
  }
  async function check(name, act) {
    document.getElementById('summary').textContent = 'Running ' + ++step + ': ' + name;
    try {
      await act();
      report(name);
    } catch (error) {
      report(name, error.message);
    }
  }
  function is(actual, expected, what) {
    const [a, b] = [JSON.stringify(actual), JSON.stringify(expected)];
    if (a !== b) throw new Error((what || 'value') + ' was ' + String(a).slice(0, 200) + ', expected ' + String(b).slice(0, 200));
  }
  function open(page, width, height) {
    frame.style.width = (width || 360) + 'px';
    frame.style.height = (height || 740) + 'px';
    return new Promise((resolve) => {
      frame.addEventListener('load', () => setTimeout(resolve, 60), { once: true });
      if (frame.src && frame.src.split('#')[0] === new URL(page, location.href).href.split('#')[0]) {
        win().location.hash = page.split('#')[1] || '';
        win().location.reload();
      } else frame.src = page;
    });
  }
  async function press(selector) {
    const target = $(selector);
    if (!target) throw new Error('nothing matches ' + selector);
    target.click();
    await wait(40);
  }
  function fill(selector, value) {
    const input = $(selector);
    if (!input) throw new Error('nothing matches ' + selector);
    input.value = value;
    input.dispatchEvent(new (win().Event)('input', { bubbles: true }));
  }
  const saved = () => JSON.parse(localStorage.getItem(KEY));
  function clear() {
    localStorage.removeItem(KEY);
    localStorage.removeItem(KEY + ':unreadable');
    localStorage.removeItem(KEY + ':tally');
    if (win() && win().sessionStorage) win().sessionStorage.removeItem(KEY);
  }
  async function start(name, mode) {
    await press(mode === 'shared' ? '#mode-shared' : '#mode-own');
    fill('#reader-name', name);
    await press('#first-go');
  }
  async function go(page) {
    win().location.hash = '#/' + page;
    await wait(80);
  }

  // ---------- Measuring what is on screen ----------

  const rgb = (text) => (text.match(/[\d.]+/g) || []).map(Number);
  function light([r, g, b]) {
    const [x, y, z] = [r, g, b].map((n) => (n / 255 <= 0.04045 ? n / 255 / 12.92 : ((n / 255 + 0.055) / 1.055) ** 2.4));
    return 0.2126 * x + 0.7152 * y + 0.0722 * z;
  }
  function audit(where) {
    const found = [];
    const root = doc().documentElement;
    if (root.scrollWidth > root.clientWidth + 1) {
      const wide = all('body *').filter((e) => e.getBoundingClientRect().right > root.clientWidth + 1).slice(0, 3).map((e) => e.tagName + '.' + e.className);
      found.push('scrolls sideways (' + wide + ')');
    }
    const ids = all('[id]').map((e) => e.id);
    const twice = ids.filter((id, i) => ids.indexOf(id) !== i);
    if (twice.length) found.push('id used twice: ' + twice);
    if (all('h1').length !== 1) found.push(all('h1').length + ' main headings');
    for (const control of all('button, a[href], input, select, textarea, summary')) {
      const box = control.getBoundingClientRect();
      if (!box.width || !control.checkVisibility()) continue;
      const labelled = control.labels && [...control.labels].map((l) => l.textContent).join('');
      const name = (control.getAttribute('aria-label') || labelled || control.textContent || '').trim();
      if (!name) found.push('no name on ' + control.outerHTML.slice(0, 80));
      const inText = control.tagName === 'A' && getComputedStyle(control).display === 'inline';
      if (!inText && control.id !== 'skip' && (box.width < 24 || box.height < 24) && !control.closest('.tick')) found.push('small target ' + (control.id || name));
    }
    for (const element of all('body *')) {
      if (!element.checkVisibility() || element.closest('.hidden-text, svg, .skip, option')) continue;
      if (![...element.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) continue;
      const style = getComputedStyle(element);
      let behind = element;
      while (behind && rgb(getComputedStyle(behind).backgroundColor)[3] === 0) behind = behind.parentElement;
      const [low, high] = [light(rgb(style.color)), light(behind ? rgb(getComputedStyle(behind).backgroundColor) : [255, 255, 255])].sort((a, b) => a - b);
      const ratio = (high + 0.05) / (low + 0.05);
      if (ratio < 4.5) found.push('faint text ' + ratio.toFixed(2) + ' "' + element.textContent.slice(0, 30) + '"');
    }
    if (found.length) throw new Error(where + ': ' + [...new Set(found)].slice(0, 6).join('; '));
  }

  async function run() {
    window.hacked = 0;
    await open('app.html');
    clear();
    await open('app.html');

    await check('Nothing is saved before the reader chooses', () => is([localStorage.getItem(KEY), win().sessionStorage.getItem(KEY)], [null, null]));
    await check('First page is sound at phone size', () => {
      audit('welcome');
      is($('#runs-on').textContent.includes(win().RC.product.name), true, 'name of the software');
    });

    await check('A name full of code shows as plain text', async () => {
      await press('#mode-own');
      is($('#reader-name').maxLength, 40, 'name limit');
      fill('#reader-name', '   ');
      await press('#first-go');
      is(localStorage.getItem(KEY), null, 'blank name saved');
      $('#reader-name').removeAttribute('maxlength');
      fill('#reader-name', HOSTILE);
      await press('#first-go');
      is(saved().readers[0].name, HOSTILE.slice(0, 40).trim());
      is(all('#app img, #app script').length, 0, 'elements made from text');
    });
    await check('Join a challenge, start a book, add time, finish it', async () => {
      await go('challenges');
      await press('#join-five-countries');
      is(doc().activeElement.id, 'leave-five-countries', 'keyboard place');
      await press('#join-ten-hours');
      await go('home');
      await press('#start-book');
      is(doc().activeElement.id, 'book-title', 'keyboard place');
      $('#book-title').removeAttribute('maxlength');
      fill('#book-title', HOSTILE + LONG);
      fill('#book-author', LONG);
      for (const box of all('dialog input[name=challenge]')) box.checked = true;
      await press('#dialog-submit');
      is(all('dialog').length, 0, 'dialogs open');
      const book = saved().books[0];
      is([book.title.length, book.challenges.length], [200, 2]);
      for (const minutes of [30, 25, 5]) {
        await press('#log-' + book.id);
        fill('#minutes', minutes);
        await press('#dialog-submit');
      }
      is(saved().books[0].minutes, 60);
      is($('progress').value, 60, 'progress bar');
      await press('#finish-' + book.id);
      is(all('.stamped').length, 1, 'stamps on the slip');
      is(all('#app img, #app script').length, 0, 'elements made from text');
    });
    await check('Bad minutes are refused', async () => {
      await press('#start-book');
      fill('#book-title', 'Second book');
      await press('#dialog-submit');
      const id = saved().books[1].id;
      await press('#log-' + id);
      for (const bad of ['-5', '0', '1.5', '99999', '', 'e']) {
        fill('#minutes', bad);
        await press('#dialog-submit');
        is(all('dialog[open]').length, 1, 'dialog after ' + bad);
      }
      await press('#dialog-cancel');
      is(saved().books[1].minutes, 0);
      is(doc().activeElement.id, 'log-' + id, 'keyboard place');
    });
    await check('Everything is still there after a reload', async () => {
      await open('app.html');
      is(saved().books.length, 2);
      is(all('.stamped').length, 1);
    });
    await check('A stamp code works once, a wrong one is refused', async () => {
      await go('badges');
      fill('#stamp-code', 'nonsense');
      await press('#stamp-go');
      is(saved().stamps.length, 0);
      fill('#stamp-code', ' Magpie-17 ');
      await press('#stamp-go');
      await open('app.html#/stamp/magpie-17');
      is(saved().stamps.map((s) => s.code), ['magpie-17']);
      is(win().location.hash, '#/badges', 'address after a stamp');
      win().location.hash = '#/stamp/%3Cimg%20src=x%3E';
      await wait(80);
      is(saved().stamps.length, 1);
    });

    let backup = '';
    await check('Back up, erase, restore', async () => {
      await go('more');
      win().RC.saveFile = (name, type, text) => (backup = text);
      await press('#save-backup');
      const before = saved();
      await press('#erase');
      await press('#dialog-submit');
      is(Object.keys(localStorage).filter((k) => k.startsWith(KEY)), [], 'left behind');
      is(Boolean($('#mode-own')), true, 'back at the start');
      await press('#mode-own');
      win().RC.openFile = (accept, max, onText) => onText(backup);
      await press('#first-restore');
      await press('#dialog-submit');
      is(saved().books, before.books);
      is(saved().stamps, before.stamps);
    });
    await check('A hostile backup file does no harm', async () => {
      await go('more');
      const evil = '{"format":"reading-challenge-backup","version":1,"__proto__":{"polluted":1},"language":"<b>","readers":[{"id":"a","name":"<svg onload=top.hacked=1>","avatar":"<img src=x onerror=top.hacked=1>","challenges":["ten-hours"]}],' +
        '"books":[{"id":"b","reader":"a","title":"<iframe src=javascript:top.hacked=1>","author":"\\u202Eevil","minutes":5,"challenges":["ten-hours"]}],"stamps":[{"code":"\\"><script>"}]}';
      win().RC.openFile = (accept, max, onText) => onText(evil);
      await press('#restore');
      await press('#dialog-submit');
      for (const page of ['home', 'challenges', 'badges', 'discover', 'more']) {
        await go(page);
        is(all('#app img, #app script, #app iframe, #app svg:not(.icon)').length, 0, 'elements made from text');
      }
      is(win().eval ? ({}).polluted : 0, undefined, 'pollution');
      is(Object.keys(saved()).includes('polluted'), false);
    });
    await check('Files that are not backups are refused and change nothing', async () => {
      const before = saved();
      await go('more');
      for (const text of ['', '<html>', '[]', '{"format":"reading-challenge-backup","version":99}', null]) {
        win().RC.openFile = (accept, max, onText) => onText(text);
        await press('#restore');
        is(Boolean($('#dialog-submit')), false, 'offered to restore');
        await press('#dialog-cancel');
      }
      is(saved(), before);
    });
    await check('Another tab\'s changes are kept', async () => {
      await go('more');
      const other = saved();
      other.readers.push({ id: 'zed', name: 'Zed', avatar: '🐸', ageGroup: 'adults', challenges: [], slips: {} });
      localStorage.setItem(KEY, JSON.stringify(other));
      await press('#add-reader');
      fill('#reader-name', 'Third');
      await press('#dialog-submit');
      is(saved().readers.map((r) => r.name).slice(1), ['Zed', 'Third']);
    });
    await check('A damaged record is reported, not hidden', async () => {
      const good = localStorage.getItem(KEY);
      localStorage.setItem(KEY, '{broken');
      await open('app.html');
      is(Boolean($('.warn[role=alert]')), true, 'warning');
      is(localStorage.getItem(KEY + ':unreadable'), '{broken');
      localStorage.setItem(KEY, good);
      await open('app.html');
    });
    await check('The slip for staff has no name or title in it', async () => {
      await go('challenges');
      const button = all('button').find((b) => b.id.startsWith('slip-')) || (await press('#join-ten-hours'), $('#slip-ten-hours'));
      button.click();
      await wait(60);
      const code = $('.code').textContent;
      is(/^rs1\.self-test\.[a-z0-9-]+\.[a-z]+\.\d+\.\d+\.[0-9a-z]{10}\.[0-9a-z]{5}$/.test(code), true, code);
      is(all('dialog svg.qr path').length, 1);
      await press('#dialog-cancel');
      window.slipCode = code;
    });

    // The seven faults a parent ran into, in the order he met them.
    const today = win().RC.today();
    const row = (id) => $('#edit-' + id).closest('article').textContent;
    const shown = (selector) => Boolean($(selector)) && $(selector).checkVisibility();
    async function addBook(title) {
      await go('home');
      await press('#start-book');
      fill('#book-title', title);
      const boxes = Object.fromEntries(all('dialog input[name=challenge]').map((b) => [b.value, b.checked]));
      await press('#dialog-submit');
      return { id: saved().books.at(-1).id, boxes };
    }
    async function addTime(id, minutes) {
      await press('#log-' + id);
      fill('#minutes', minutes);
      await press('#dialog-submit');
      await wait(40);
    }
    let holes = '';
    await check('Joining offers the books already logged', async () => {
      clear();
      await open('app.html');
      await start('Robin');
      holes = (await addBook('Holes')).id;
      await addTime(holes, 30);
      await go('challenges');
      await press('#join-ten-hours');
      is(all('dialog input[name=book]').map((b) => b.checked), [true], 'ticked for a challenge that counts minutes');
      audit('joining');
      await press('#dialog-cancel');
      is(saved().readers[0].challenges, [], 'joined after Cancel');
      await press('#join-ten-hours');
      await press('#dialog-submit');
      is(saved().books[0].challenges, ['ten-hours']);
      is($('progress').value, 30, 'progress bar');
      is(doc().activeElement.id, 'leave-ten-hours', 'keyboard place');
      await press('#join-five-countries');
      is(all('dialog input[name=book]').map((b) => b.checked), [false], 'left to the reader for a challenge about books');
      await press('#dialog-submit');
      is(saved().books[0].challenges, ['ten-hours']);
    });
    await check('A new book counts by itself with several challenges joined', async () => {
      const hatchet = await addBook('Hatchet');
      is(hatchet.boxes, { 'ten-hours': true, 'five-countries': false });
      await addTime(hatchet.id, 25);
      is($('progress').value, 55, 'progress bar');
      await press('#edit-' + hatchet.id);
      all('dialog input[name=challenge]').forEach((b) => (b.checked = false));
      await press('#dialog-submit');
      is(row(hatchet.id).includes('Not counted towards a challenge'), true, 'says it isn\'t counted');
    });
    await check('Removing a book asks first', async () => {
      const id = saved().books[1].id;
      for (const button of ['#dialog-cancel', '#dialog-submit']) {
        await press('#edit-' + id);
        await press('#book-delete');
        is(all('dialog').length, 1, 'dialogs open');
        is($('dialog').textContent.includes('Hatchet') && $('dialog').textContent.includes('25 minutes'), true, 'says what goes');
        is(saved().books.length, 2, 'books before the answer');
        await press(button);
        is(saved().books.length, button === '#dialog-cancel' ? 2 : 1, 'books after ' + button);
      }
    });
    await check('Finishing a book nobody timed asks how long, with a date', async () => {
      const { id } = await addBook('Old Yeller');
      await press('#finish-' + id);
      is(saved().books[1].finished, '', 'finished before the answer');
      audit('finishing');
      is([$('#finished-on').value, $('#finished-on').max], [today, today]);
      fill('#finished-on', '2999-01-01');
      await press('#dialog-submit');
      is(all('dialog[open]').length, 1, 'a day to come was accepted');
      fill('#finished-on', '2026-12-05');
      fill('#finish-minutes', '90');
      await press('#dialog-submit');
      is([saved().books[1].minutes, saved().books[1].finished], [90, '2026-12-05']);
      is($('progress').value, 120, 'progress bar');
      const blank = (await addBook('Skipped')).id;
      await press('#finish-' + blank);
      await press('#dialog-submit');
      is([saved().books[2].minutes, saved().books[2].finished], [0, today], 'left empty');
    });
    await check('A finish date can be changed, and one before the challenge opened is explained', async () => {
      const id = saved().books[1].id;
      await go('challenges');
      await press('#join-two-languages');
      is(all('dialog input[name=book]').map((b) => b.value).includes(id), false, 'offered a book finished too early');
      await press('#dialog-submit');
      await go('home');
      await press('#edit-' + holes);
      is(shown('#finished-on'), false, 'date on a book still being read');
      await press('#book-finished');
      is(shown('#finished-on'), true, 'date once finished');
      fill('#finished-on', '2026-12-04');
      all('dialog input[name=challenge]').forEach((b) => (b.checked = true));
      await press('#dialog-submit');
      is(saved().books[0].finished, '2026-12-04');
      is(row(holes).includes('Finished before Two Languages opened'), true, 'says why');
      await press('#edit-' + holes);
      fill('#finished-on', '2026-12-11');
      await press('#dialog-submit');
      is(row(holes).includes('Finished before'), false, 'still says so');
    });
    await check('Winning a challenge, and erasing, both lead to the slip', async () => {
      await press('#edit-' + holes);
      fill('#book-minutes', '600');
      await press('#dialog-submit');
      await wait(40);
      is($('#dialog-title').textContent, 'You completed Ten Hour Quest!');
      audit('winning');
      await press('#show-slip-0');
      await wait(60);
      is(/^rs1\.self-test\.ten-hours\.kids\.3\.690\./.test($('.code').textContent), true, $('.code').textContent);
      await press('#dialog-cancel');
      is(Boolean($('#slip-ten-hours')), true, 'slip button on the first page');
      await go('more');
      await press('#erase');
      is($('dialog').textContent.includes('Robin: Ten Hour Quest'), true, 'erase names the slip');
      audit('erasing');
      await press('#show-slip-0');
      await wait(60);
      is(Boolean($('.code')), true, 'slip from the erase question');
      await press('#dialog-cancel');
      is(saved().readers.length, 1, 'nothing erased');
    });
    await check('The backup notice comes with the first book or the first hour', async () => {
      const seen = async (books) => {
        const record = win().RC.emptyRecord('self-test');
        record.readers = [{ id: 'a', name: 'Robin', avatar: '🦊', ageGroup: 'kids', challenges: [], slips: {} }];
        record.books = books.map((b, i) => ({ id: 'k' + i, reader: 'a', title: 'Book', author: '', minutes: 0, challenges: [], started: '2026-12-01', finished: '', ...b }));
        localStorage.setItem(KEY, JSON.stringify(record));
        await open('app.html#/home');
        return Boolean($('#remind-save'));
      };
      is([await seen([{ minutes: 59 }]), await seen([{ minutes: 60 }]), await seen([{ finished: '2026-12-02' }])], [false, true, true]);
    });

    await check('Every page is sound in both languages, from small phone to laptop', async () => {
      const record = win().RC.emptyRecord('self-test');
      record.readers = [{ id: 'a', name: 'W'.repeat(40), avatar: '🦊', ageGroup: 'kids', challenges: ['ten-hours', 'five-countries', 'picture-book-dozen', 'first-legend'], slips: {} }, { id: 'b', name: 'Sam', avatar: '🐸', ageGroup: 'adults', challenges: [], slips: {} }];
      record.books = Array.from({ length: 6 }, (_, i) => ({ id: 'k' + i, reader: 'a', title: i ? 'Book ' + i : LONG, author: i ? 'Someone' : LONG, minutes: i * 40, challenges: i === 5 ? ['first-legend'] : ['ten-hours', 'five-countries', 'picture-book-dozen'], started: '2026-12-01', finished: i > 1 ? '2026-12-0' + i : '' }));
      record.stamps = [{ code: 'magpie-17', date: '2026-12-09' }];
      const problems = [];
      for (const language of ['en', 'zh-Hans']) {
        localStorage.setItem(KEY, JSON.stringify({ ...record, language }));
        for (const [width, height] of [[320, 640], [390, 800], [768, 1000], [1280, 800]]) {
          await open('app.html#/home', width, height);
          for (const page of ['home', 'challenges', 'badges', 'discover', 'more']) {
            await go(page);
            all('details').forEach((d) => (d.open = true));
            try {
              audit(language + ' ' + width + ' ' + page);
              if (!$('#main').textContent.includes(win().RC.product.name)) throw new Error(language + ' ' + width + ' ' + page + ': software not named');
              const line = $('#runs-on');
              if (line && width < 768) {
                win().scrollTo(0, doc().documentElement.scrollHeight);
                if (line.getBoundingClientRect().bottom > $('nav').getBoundingClientRect().top) throw new Error(language + ' ' + width + ' ' + page + ': last line is under the menu');
              }
            } catch (error) {
              problems.push(error.message);
            }
          }
        }
      }
      if (problems.length) throw new Error(problems.slice(0, 5).join(' | '));
    });
    await check('Dialogs fit a small phone', async () => {
      await open('app.html#/home', 320, 480);
      for (const button of ['#start-book', '#edit-k0', '#log-k0', '#finish-k0']) {
        await press(button);
        const box = $('dialog').getBoundingClientRect();
        is(box.left >= 0 && box.right <= 320 && box.bottom <= 480, true, button + ' fits');
        is($('dialog').scrollWidth <= $('dialog').clientWidth + 1, true, button + ' no sideways scroll');
        await press('#dialog-cancel');
      }
    });
    await check('Changing language updates the page language', async () => {
      const select = $('#language');
      select.value = 'zh-Hans';
      select.dispatchEvent(new (win().Event)('change', { bubbles: true }));
      await wait(40);
      is(doc().documentElement.lang, 'zh-Hans');
      is(saved().language, 'zh-Hans');
    });

    await check('Shared mode keeps nothing after "Finish and erase"', async () => {
      clear();
      await open('app.html');
      await start('Visitor', 'shared');
      is(localStorage.getItem(KEY), null, 'in long-term storage');
      is(JSON.parse(win().sessionStorage.getItem(KEY)).readers.length, 1);
      await press('#shared-finish');
      await press('#dialog-submit');
      is([localStorage.getItem(KEY), win().sessionStorage.getItem(KEY)], [null, null]);
      is(doc().body.textContent.includes('Visitor'), false, 'name still on the page');
    });

    await check('The security policy blocks injected code', async () => {
      const script = doc().createElement('script');
      try {
        script.textContent = 'top.hacked = 1';
        doc().body.append(script);
      } catch { /* newer browsers refuse even to set it */ }
      const holder = doc().createElement('div');
      try {
        holder.innerHTML = '<img src=x onerror="top.hacked=1">';
        doc().body.append(holder);
      } catch { /* the same */ }
      const outside = doc().createElement('img');
      let blocked = false;
      doc().addEventListener('securitypolicyviolation', () => (blocked = true));
      outside.src = 'https://example.com/pixel.png';
      doc().body.append(outside);
      await wait(300);
      is(blocked, true, 'outside picture blocked');
      is(window.hacked, 0, 'injected code ran');
    });
    await check('No request leaves this website', async () => {
      clear();
      await open('app.html');
      await start('Net');
      for (const page of ['challenges', 'badges', 'discover', 'more', 'home']) await go(page);
      const away = win().performance.getEntriesByType('resource').map((e) => e.name).filter((n) => new URL(n).origin !== location.origin && !/^(?:blob|data):/.test(n));
      is(away, []);
    });

    await check('Opens with the network gone', async () => {
      if (!navigator.serviceWorker) throw new Error('this browser has no offline support here');
      await open('../index.html');
      await win().navigator.serviceWorker.ready;
      for (let i = 0; i < 50 && !win().navigator.serviceWorker.controller; i++) await wait(100);
      const cache = await win().caches.open('reading-challenge:' + new URL('..', location.href).pathname);
      const needed = [...all('script[src], link[rel=stylesheet]')].map((e) => e.src || e.href);
      for (const file of [...needed, new URL('../setup.html', location.href).href, new URL('../tally.html', location.href).href]) is(Boolean(await cache.match(file)), true, 'saved copy of ' + file.split('/').pop());
      // A megabyte of header can't be delivered, so the request fails as it would offline.
      const broken = { headers: { 'X-Drop': 'x'.repeat(1000000) } };
      let failed = false;
      await win().fetch('app/never-saved.js', broken).catch(() => (failed = true));
      is(failed, true, 'network really broken');
      for (const page of ['index.html', 'settings.js', 'app/reader.js']) {
        const answer = await win().fetch(page, broken);
        is([answer.status, (await answer.text()).length > 200], [200, true], page);
      }
    });

    await check('Counting page: counts a slip once, updates it, refuses rubbish', async () => {
      await open('tally.html', 1100, 800);
      fill('#codes', window.slipCode + '\n' + window.slipCode + '\nrubbish\n<img src=x onerror=top.hacked=1>');
      await press('#count');
      is(JSON.parse(localStorage.getItem(KEY + ':tally')).slips.length, 1);
      is(all('.problems li').length >= 2, true, 'rubbish listed');
      is(all('#app img').length, 0);
      audit('tally');
    });
    await check('Setup page: sound, and saves a file that reads back clean', async () => {
      await open('setup.html', 1100, 800);
      let file = '';
      win().RC.saveFile = (name, type, text) => (file = text);
      fill('#f2en', 'Testville "Library" </' + 'script>');
      await press('#challenges-add');
      await press('#save-settings');
      is(file, '', 'saved with a half-filled challenge');
      is($('#problems-title').textContent, 'Fix these first');
      await press('#challenges-remove-7');
      await press('#save-settings');
      const json = JSON.parse(file.slice(file.indexOf('{'), file.lastIndexOf('}') + 1));
      is(json.libraryName.en, 'Testville "Library" </' + 'script>');
      is(win().RC.checkSettings(json).problems, []);
      await press('#show-posters');
      is(all('.poster svg.qr').length, 4);
      audit('setup');
    });
    await check('Setup page fits a phone', async () => {
      await open('setup.html', 360, 740);
      all('details').forEach((d) => (d.open = true));
      audit('setup phone');
    });
    await check('None of the hostile text ever ran', () => is(window.hacked, 0));

    clear();
    frame.remove();
    const summary = document.getElementById('summary');
    summary.textContent = failures.length ? failures.length + ' failed, ' + passed + ' passed' : 'All ' + passed + ' passed';
    summary.className = failures.length ? 'bad' : '';
  }
  run();
})();
