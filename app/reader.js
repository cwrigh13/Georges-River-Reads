// The app readers use.
(function () {
  'use strict';
  const { h, change } = RC;

  const checked = RC.checkSettings(window.READING_SETTINGS);
  if (!checked.settings) {
    RC.replace(document.getElementById('app'), h('main', { class: 'page' },
      h('h1', {}, 'The settings file can\'t be read'),
      h('p', {}, 'For library staff: settings.js is missing or has a typing mistake in it. Put back the last copy that worked, or open setup.html to make a new one.')));
    return;
  }
  const settings = checked.settings;
  if (checked.problems.length) console.warn('Problems in settings.js:\n' + checked.problems.join('\n'));
  RC.paint(settings);

  // ---------- Words ----------

  let language = settings.languages[0];
  const words = () => RC.languages[language];

  function t(key, values) {
    const text = words().text[key] ?? RC.languages.en.text[key] ?? key;
    return text.replace(/\{([a-z]+)\}/gi, (all, name) => (values && name in values ? String(values[name]) : all));
  }
  // Counted words: "1 book", "2 books", and languages with more forms than two.
  function count(key, n, values) {
    const rule = new Intl.PluralRules(words().tag).select(n);
    const text = words().text;
    return t(text[key + '_' + rule] ? key + '_' + rule : key + '_other', { n: n.toLocaleString(words().tag), ...values });
  }
  const plain = (value) => RC.pick(value, language, settings.languages).text;
  // Words from the settings file, marked with their language if it isn't the page's.
  function own(value) {
    const found = RC.pick(value, language, settings.languages);
    if (typeof value === 'string' || found.lang === language || !found.text) return found.text;
    const known = RC.languages[found.lang];
    return h('span', { lang: known ? known.tag : found.lang, dir: known ? known.dir : 'auto' }, found.text);
  }
  const typed = (text) => h('bdi', {}, text);
  function day(date, style) {
    if (!date) return '';
    return new Intl.DateTimeFormat(words().tag, { ...(style || { day: 'numeric', month: 'long', year: 'numeric' }), timeZone: 'UTC' }).format(new Date(date + 'T00:00:00Z'));
  }

  // ---------- Where the record is kept ----------

  const stores = {};
  let storageWorks = true;
  for (const [name, area] of [['own', 'localStorage'], ['shared', 'sessionStorage']]) {
    try {
      const probe = 'reading-challenge:test';
      window[area].setItem(probe, '1');
      window[area].removeItem(probe);
      stores[name] = RC.makeStore(window[area], settings.id);
    } catch {
      storageWorks = false;
    }
  }

  let mode = ''; // 'own', 'shared', or '' before the reader has chosen
  let record = RC.emptyRecord(settings.id);
  let trouble = storageWorks ? '' : 'noStorage';

  function open(name) {
    mode = name;
    if (!stores[mode]) return;
    const loaded = stores[mode].load();
    trouble = loaded.trouble;
    if (loaded.record) record = loaded.record;
  }
  if (stores.shared && stores.shared.has()) open('shared');
  else if (stores.own && stores.own.has()) open('own');
  if (settings.languages.includes(record.language)) language = record.language;

  // Every change starts from what is stored now, so two open tabs don't undo each other.
  function update(edit) {
    const store = stores[mode];
    if (store && trouble !== 'tooNew') {
      if (store.has()) {
        const latest = store.load();
        if (latest.record && !latest.trouble) record = latest.record;
      }
      record = edit(record);
      try {
        store.save(record);
      } catch {
        trouble = 'full';
      }
    } else {
      record = edit(record);
    }
    draw();
  }

  window.addEventListener('storage', (event) => {
    if (mode !== 'own' || !stores.own || (event.key !== stores.own.key && event.key !== null)) return;
    if (!stores.own.has()) {
      startAgain();
      return;
    }
    const latest = stores.own.load();
    if (latest.record) record = latest.record;
    draw();
  });

  function startAgain() {
    record = RC.emptyRecord(settings.id);
    mode = '';
    trouble = storageWorks ? '' : 'noStorage';
    document.querySelectorAll('dialog').forEach((box) => box.close());
    history.replaceState(null, '', '#/home');
    draw(true);
  }

  function eraseAll() {
    for (const store of Object.values(stores)) store.erase();
    startAgain();
    RC.say(t('erased'));
  }

  // ---------- Small pieces ----------

  const reader = () => record.readers.find((r) => r.id === record.current);
  const joined = () => settings.challenges.filter((c) => reader().challenges.includes(c.id));
  const goalText = (c) => count(c.unit === 'minutes' ? 'minutes' : 'books', c.goal);
  const label = (id, text, input, help) => h('div', { class: 'field' },
    h('label', { for: id }, text), help && h('p', { class: 'help', id: id + '-help' }, help), input);

  function datesText(c) {
    if (c.starts && c.starts > RC.today()) return t('starts', { date: day(c.starts) });
    if (c.ends) return t(c.ends < RC.today() ? 'ended' : 'ends', { date: day(c.ends) });
    return '';
  }

  // Progress drawn as the date-due slip from the back of a library book.
  function meter(c, sums) {
    const text = count(c.unit === 'minutes' ? 'progressMinutes' : 'progressBooks', c.goal, { done: sums.done.toLocaleString(words().tag) });
    if (c.unit === 'minutes' || c.goal > 24) {
      return h('div', { class: 'meter' },
        h('progress', { max: c.goal, value: Math.min(sums.done, c.goal), 'aria-label': text }),
        h('p', { class: 'small' }, text));
    }
    const cells = [];
    for (let i = 0; i < c.goal; i++) {
      const date = sums.dates[i];
      cells.push(h('span', { class: date !== undefined ? 'cell stamped' : 'cell' }, date !== undefined && h('span', { class: 'ink' }, day(date, { day: 'numeric', month: 'short' }) || '✓')));
    }
    return h('div', { class: 'meter' },
      h('div', { class: 'slip', role: 'img', 'aria-label': text }, cells),
      h('p', { class: 'small', 'aria-hidden': 'true' }, text));
  }

  function challengeCard(c, withButton) {
    const me = reader();
    const isIn = me.challenges.includes(c.id);
    const sums = RC.progress(record, me.id, c);
    const open = RC.isOpen(c, RC.today());
    return h('article', { class: 'card challenge' },
      h('span', { class: 'badge', 'aria-hidden': 'true' }, c.badge),
      h('div', { class: 'grow' },
        h('h3', {}, own(c.title)),
        h('p', {}, own(c.description)),
        h('p', { class: 'small' }, t('goal', { goal: goalText(c) }), datesText(c) && ' · ' + datesText(c)),
        isIn && meter(c, sums),
        isIn && sums.complete && h('p', { class: 'won' }, t('complete')),
        isIn && sums.complete && settings.slips && h('p', { class: 'small' }, t('wonSlip')),
        (withButton ? isIn || open : isIn && sums.complete && settings.slips) && h('div', { class: 'actions' },
          !withButton ? null : isIn
            ? h('button', { type: 'button', id: 'leave-' + c.id, 'aria-label': t('leaveNamed', { title: plain(c.title) }), onclick: () => leave(c) }, t('leave'))
            : h('button', { type: 'button', class: 'main', id: 'join-' + c.id, 'aria-label': t('joinNamed', { title: plain(c.title) }), onclick: () => join(c) }, t('join')),
          isIn && settings.slips && h('button', { type: 'button', id: 'slip-' + c.id, 'aria-label': t('slipNamed', { title: plain(c.title) }), onclick: () => showSlip(c) }, t('slip')))));
  }

  // Reading logged before joining is offered, so it is never left out without a word.
  function join(c) {
    const me = reader();
    const books = record.books.filter((b) => b.reader === me.id && !RC.tooEarly(b, c)).reverse();
    const act = (ids) => celebrate(() => update((r) => change.join(r, me.id, c.id, true, ids)), t('joinedNow', { title: plain(c.title) }));
    const place = () => {
      const next = document.getElementById('leave-' + c.id);
      if (next) next.focus({ preventScroll: true });
    };
    if (!books.length) {
      act([]);
      place();
      return;
    }
    RC.dialog({
      title: t('joinNamed', { title: plain(c.title) }),
      body: [
        h('p', {}, own(c.description)),
        h('fieldset', {}, h('legend', {}, t('countExisting')),
          h('p', { class: 'help' }, t('tickFits')),
          books.map((b) => h('label', { class: 'tick' },
            h('input', { type: 'checkbox', name: 'book', value: b.id, checked: RC.suggested(c, b) }),
            h('span', {}, typed(b.title), h('span', { class: 'small' }, ' · ', bookSums(b)))))),
      ],
      submit: t('join'), cancel: t('cancel'),
      onsubmit: (form) => act(ticked(form, 'book')),
      onclose: place,
    });
  }

  function leave(c) {
    const me = reader();
    RC.dialog({
      title: t('leaveTitle', { title: plain(c.title) }), body: h('p', {}, t('leaveBody')), submit: t('leave'), cancel: t('cancel'), danger: true,
      onsubmit: () => update((r) => change.join(r, me.id, c.id, false)),
      onclose: () => {
        const next = document.getElementById('join-' + c.id);
        if (next) next.focus({ preventScroll: true });
      },
    });
  }

  function showSlip(c, me = reader()) {
    update((r) => change.keepSlip(r, me.id, c.id));
    const code = RC.makeSlip(settings, record, me.id, c);
    const sums = RC.progress(record, me.id, c);
    RC.dialog({
      title: t('slipTitle'),
      body: h('div', { class: 'print-this' },
        h('p', {}, h('strong', {}, own(c.title))),
        h('p', {}, count('books', sums.books) + ' · ' + count('minutes', sums.minutes)),
        RC.qrPicture(code, t('slipPicture')),
        h('p', { class: 'code' }, code),
        h('p', { class: 'help' }, t('slipHelp'))),
      cancel: t('close'),
      extra: h('button', { type: 'button', class: 'main', id: 'slip-print', onclick: () => window.print() }, t('print')),
    });
  }

  // Buttons that swap the open dialog for a slip.
  const slipButtons = (list, text) => h('div', { class: 'actions' }, list.map(({ c, person }, i) =>
    h('button', { type: 'button', class: 'main', id: 'show-slip-' + i, onclick: (event) => {
      RC.afterDialog(() => showSlip(c, person));
      event.target.closest('dialog').close();
    } }, text(c, person))));

  const openChallenges = () => joined().filter((c) => RC.isOpen(c, RC.today()));

  // Leave the book out when it is a new one.
  function linkPicker(book) {
    const isOn = (c) => (book ? book.challenges.includes(c.id) : RC.suggested(c));
    const options = joined().filter((c) => (book && isOn(c)) || RC.isOpen(c, RC.today()));
    if (!options.length) return h('p', { class: 'help' }, t('noJoined'));
    return h('fieldset', {}, h('legend', {}, t('countTowards')),
      h('p', { class: 'help' }, t('tickFits')),
      options.map((c) => h('label', { class: 'tick' },
        h('input', { type: 'checkbox', name: 'challenge', value: c.id, checked: isOn(c) }),
        h('span', {}, c.badge + ' ', own(c.title), c.description && h('span', { class: 'small' }, ' · ', own(c.description))))));
  }
  const ticked = (form, name) => [...form.querySelectorAll('input[name=' + name + ']:checked')].map((box) => box.value);

  // The browser's own date picker. Days still to come are refused.
  function finishedField(value) {
    const today = RC.today();
    return label('finished-on', t('finishedOnDate'), h('input', { id: 'finished-on', type: 'date', required: true, min: '1900-01-01', max: value > today ? value : today, value: value || today }));
  }

  function startBook(suggested) {
    const me = reader();
    RC.dialog({
      title: t('startBook'),
      body: [
        label('book-title', t('title'), h('input', { id: 'book-title', maxlength: RC.LIMITS.title, required: true, autocomplete: 'off', value: suggested ? suggested.title : '', autofocus: true })),
        label('book-author', t('author'), h('input', { id: 'book-author', maxlength: RC.LIMITS.title, autocomplete: 'off', value: suggested ? suggested.author : '' })),
        linkPicker(),
      ],
      submit: t('startReading'), cancel: t('cancel'),
      onsubmit: (form) => {
        const title = form.querySelector('#book-title').value;
        if (!RC.cleanText(title, RC.LIMITS.title)) return need(form.querySelector('#book-title'));
        update((r) => change.addBook(r, me.id, { title, author: form.querySelector('#book-author').value, challenges: ticked(form, 'challenge') }));
        location.hash = '#/home';
        RC.say(t('bookAdded', { title: RC.cleanText(title, 60) }));
      },
    });
  }

  // Spaces alone pass the browser's own "required" check, so explain and stay open.
  function need(input) {
    input.setCustomValidity(t('needed'));
    input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
    input.reportValidity();
    return false;
  }

  function logTime(book) {
    RC.dialog({
      title: t('logTime'),
      body: [
        h('p', {}, typed(book.title)),
        label('minutes', t('howLong'), h('input', { id: 'minutes', type: 'number', inputmode: 'numeric', min: 1, max: RC.LIMITS.minutes, step: 1, required: true, autofocus: true })),
      ],
      submit: t('save'), cancel: t('cancel'),
      onsubmit: (form) => {
        const minutes = Number(form.querySelector('#minutes').value);
        if (!Number.isInteger(minutes) || minutes < 1 || minutes > RC.LIMITS.minutes) return false;
        celebrate(() => update((r) => change.logMinutes(r, book.id, minutes)), count('minutesAdded', minutes));
      },
    });
  }

  // A book nobody timed would otherwise finish at 0 minutes without a word.
  function finish(book) {
    const act = (details) => celebrate(() => update((r) => change.finishBook(r, book.id, details)), t('finishedNow', { title: book.title }));
    if (book.minutes) {
      act();
      const heading = document.querySelector('main h1');
      if (heading) heading.focus({ preventScroll: true });
      return;
    }
    RC.dialog({
      title: t('howLongTotal'),
      body: [
        h('p', {}, typed(book.title)),
        label('finish-minutes', t('totalMinutes'), h('input', { id: 'finish-minutes', type: 'number', inputmode: 'numeric', min: 0, max: RC.LIMITS.totalMinutes, step: 1, autofocus: true, 'aria-describedby': 'finish-minutes-help' }), t('guessHelp')),
        finishedField(''),
      ],
      submit: t('finish'), cancel: t('cancel'),
      onsubmit: (form) => {
        const minutes = Number(form.querySelector('#finish-minutes').value);
        if (!Number.isInteger(minutes) || minutes < 0) return false;
        act({ minutes, finished: form.querySelector('#finished-on').value });
      },
    });
  }

  // Say so when a change finishes a challenge, and point to the slip that gets it counted.
  function celebrate(act, otherwise) {
    const me = reader();
    const done = () => joined().filter((c) => RC.progress(record, me.id, c).complete).map((c) => c.id);
    const before = done();
    act();
    const won = settings.challenges.filter((c) => done().includes(c.id) && !before.includes(c.id));
    if (!won.length) {
      RC.say(otherwise);
      return;
    }
    const message = t('wonNow', { title: new Intl.ListFormat(words().tag).format(won.map((c) => plain(c.title))) });
    if (!settings.slips) {
      RC.say(message);
      return;
    }
    RC.afterDialog(() => RC.dialog({
      title: message,
      body: [
        h('p', {}, t('wonSlip')),
        slipButtons(won.map((c) => ({ c, person: me })), (c) => (won.length > 1 ? t('showSlipNamed', { title: plain(c.title) }) : t('showSlip'))),
      ],
      cancel: t('notNow'),
    }));
  }

  function removeBook(book) {
    RC.dialog({
      title: t('removeBookTitle'),
      body: [
        h('p', {}, h('strong', {}, typed(book.title))),
        book.minutes > 0 && h('p', {}, count('removeBookMinutes', book.minutes)),
        h('p', {}, t('removeBookBody')),
      ],
      submit: t('removeBook'), cancel: t('cancel'), danger: true,
      onsubmit: () => {
        update((r) => change.removeBook(r, book.id));
        RC.say(t('bookRemoved'));
      },
    });
  }

  function editBook(book) {
    const date = finishedField(book.finished);
    const showDate = (on) => {
      date.hidden = !on;
      date.querySelector('input').disabled = !on;
    };
    showDate(Boolean(book.finished));
    RC.dialog({
      title: t('editBook'),
      body: [
        label('book-title', t('title'), h('input', { id: 'book-title', maxlength: RC.LIMITS.title, required: true, autocomplete: 'off', value: book.title, autofocus: true })),
        label('book-author', t('author'), h('input', { id: 'book-author', maxlength: RC.LIMITS.title, autocomplete: 'off', value: book.author })),
        label('book-minutes', t('totalMinutes'), h('input', { id: 'book-minutes', type: 'number', inputmode: 'numeric', min: 0, max: RC.LIMITS.totalMinutes, step: 1, required: true, value: book.minutes })),
        h('label', { class: 'tick' }, h('input', { type: 'checkbox', id: 'book-finished', checked: Boolean(book.finished), onchange: (event) => showDate(event.target.checked) }), h('span', {}, t('finished'))),
        date,
        linkPicker(book),
      ],
      submit: t('save'), cancel: t('cancel'),
      extra: h('button', { type: 'button', class: 'danger', id: 'book-delete', onclick: (event) => {
        RC.afterDialog(() => removeBook(book));
        event.target.closest('dialog').close();
      } }, t('removeBook')),
      onsubmit: (form) => {
        const title = form.querySelector('#book-title').value;
        if (!RC.cleanText(title, RC.LIMITS.title)) return need(form.querySelector('#book-title'));
        const shown = joined().map((c) => c.id);
        celebrate(() => update((r) => change.editBook(r, book.id, {
          title,
          author: form.querySelector('#book-author').value,
          minutes: Number(form.querySelector('#book-minutes').value),
          finished: form.querySelector('#book-finished').checked ? form.querySelector('#finished-on').value : '',
          // Keep links to challenges the library has since taken out of its settings.
          challenges: [...ticked(form, 'challenge'), ...book.challenges.filter((id) => !shown.includes(id))],
        })), t('saved'));
      },
    });
  }

  function editReader(existing) {
    const choice = existing || { name: '', avatar: RC.AVATARS[0], ageGroup: settings.ageGroups[0].id };
    RC.dialog({ title: existing ? t('editReader') : t('addReader'), body: readerFields(choice), submit: t('save'), cancel: t('cancel'),
      onsubmit: (form) => saveReader(form, existing) });
  }

  function readerFields(choice) {
    return [
      label('reader-name', t('name'), h('input', { id: 'reader-name', maxlength: RC.LIMITS.name, required: true, autocomplete: 'off', value: choice.name, 'aria-describedby': 'reader-name-help', autofocus: true }), t('nameHelp')),
      label('reader-age', t('ageGroup'), h('select', { id: 'reader-age' },
        settings.ageGroups.map((a) => h('option', { value: a.id, selected: a.id === choice.ageGroup }, plain(a.name))))),
      h('fieldset', { class: 'avatars' }, h('legend', {}, t('picture')),
        RC.AVATARS.map((face, i) => h('label', {},
          h('input', { type: 'radio', name: 'avatar', value: face, checked: face === choice.avatar, 'aria-label': t('pictureNumber', { n: i + 1 }) + ' ' + face }),
          h('span', { 'aria-hidden': 'true' }, face)))),
    ];
  }

  function saveReader(form, existing) {
    const input = form.querySelector('#reader-name');
    if (!RC.cleanText(input.value, RC.LIMITS.name)) return need(input);
    const details = { name: input.value, ageGroup: form.querySelector('#reader-age').value, avatar: form.querySelector('input[name=avatar]:checked').value };
    update((r) => (existing ? change.editReader(r, existing.id, details) : { ...change.addReader(r, details), language }));
    return true;
  }

  function removeReader(person) {
    RC.dialog({
      title: t('removeReaderTitle', { name: person.name }), body: h('p', {}, t('removeReaderBody')), submit: t('remove'), cancel: t('cancel'), danger: true,
      onsubmit: () => update((r) => change.removeReader(r, person.id)),
    });
  }

  function confirmErase() {
    const won = !settings.slips ? [] : record.readers.flatMap((person) => settings.challenges
      .filter((c) => person.challenges.includes(c.id) && RC.progress(record, person.id, c).complete)
      .map((c) => ({ c, person })));
    RC.dialog({
      title: t('eraseTitle'),
      body: [
        h('p', {}, t(mode === 'shared' ? 'eraseSharedBody' : 'eraseBody')),
        won.length > 0 && h('p', {}, h('strong', {}, t('eraseSlips'))),
        won.length > 0 && slipButtons(won, (c, person) => [typed(person.name), ': ', own(c.title)]),
      ],
      submit: t('eraseConfirm'), cancel: t('cancel'), danger: true,
      onsubmit: () => eraseAll(),
    });
  }

  function saveBackup() {
    const copy = { ...record, savedOn: RC.today() };
    RC.saveFile('reading-backup-' + RC.today() + '.json', 'application/json', JSON.stringify(copy, null, 2));
    update((r) => ({ ...r, remindedOn: RC.today() }));
    RC.say(t('backupSaved'));
  }

  function restore() {
    RC.openFile('.json,application/json', RC.LIMITS.file, (text) => {
      let found;
      try {
        found = RC.readBackup(text, settings.id);
      } catch (error) {
        const why = ['tooNew', 'tooBig'].includes(error.message) ? error.message : 'notBackup';
        RC.dialog({ title: t('restoreFailed'), body: h('p', {}, t('restore_' + why)), cancel: t('close') });
        return;
      }
      RC.dialog({
        title: t('restoreTitle'),
        body: [
          h('p', {}, t('restoreFound', { readers: count('readers', found.record.readers.length), books: count('books', found.record.books.length) })),
          found.record.readers.length > 0 && h('ul', {}, found.record.readers.slice(0, 40).map((r) => h('li', {}, r.avatar + ' ', typed(r.name)))),
          found.skipped > 0 && h('p', {}, count('restoreSkipped', found.skipped)),
          record.readers.length > 0 && h('p', {}, h('strong', {}, t('restoreReplaces'))),
        ],
        submit: t('restoreConfirm'), cancel: t('cancel'),
        onsubmit: () => {
          if (trouble !== 'noStorage') trouble = '';
          update(() => found.record);
          if (settings.languages.includes(record.language)) language = record.language;
          draw();
          RC.say(t('restored'));
        },
      });
    });
  }

  // ---------- Stamps ----------

  let waitingStamp = '';
  function takeStamp(code) {
    const branch = settings.branches.find((b) => b.code === String(code).trim().toLowerCase());
    if (!branch) return false;
    if (!mode || !record.readers.length) {
      waitingStamp = branch.code;
      return true;
    }
    const had = record.stamps.some((s) => s.code === branch.code);
    update((r) => change.addStamp(r, branch.code));
    RC.say(t(had ? 'stampHad' : 'stampNew', { branch: plain(branch.name) }));
    return true;
  }

  // ---------- Pages ----------

  const bookSums = (book) => [count('minutes', book.minutes), book.finished && ' · ' + t('finishedOn', { date: day(book.finished) })];

  function bookRow(book) {
    const linked = settings.challenges.filter((c) => book.challenges.includes(c.id));
    const counted = linked.filter((c) => !RC.tooEarly(book, c));
    return h('article', { class: 'card book' },
      h('h3', {}, typed(book.title)),
      book.author && h('p', {}, t('by'), ' ', typed(book.author)),
      h('p', { class: 'small' }, bookSums(book)),
      counted.length > 0 && h('p', { class: 'small' }, t('countsTowards'), ' ', counted.map((c, i) => [i ? ', ' : '', own(c.title)])),
      linked.filter((c) => !counted.includes(c)).map((c) => h('p', { class: 'small' }, t('tooEarly', { title: plain(c.title), date: day(c.starts) }))),
      !linked.length && openChallenges().length > 0 && h('p', { class: 'small' }, t('countsNone')),
      h('div', { class: 'actions' },
        !book.finished && h('button', { type: 'button', class: 'main', id: 'log-' + book.id, 'aria-label': t('logTimeNamed', { title: book.title }), onclick: () => logTime(book) }, t('logTime')),
        !book.finished && h('button', { type: 'button', id: 'finish-' + book.id, 'aria-label': t('finishNamed', { title: book.title }), onclick: () => finish(book) }, t('finish')),
        h('button', { type: 'button', id: 'edit-' + book.id, 'aria-label': t('editNamed', { title: book.title }), onclick: () => editBook(book) }, t('edit'))));
  }

  function backupReminder() {
    // From the first finished book or the first hour: by then there is something to lose.
    const worthKeeping = record.books.some((b) => b.finished) || record.books.length > 2 || record.books.reduce((sum, b) => sum + b.minutes, 0) >= 60;
    if (mode !== 'own' || !worthKeeping) return null;
    const last = record.remindedOn;
    if (last && Date.parse(RC.today()) - Date.parse(last) < 30 * 86400000) return null;
    return h('aside', { class: 'notice' },
      h('p', {}, t('backupReminder')),
      h('div', { class: 'actions' },
        h('button', { type: 'button', class: 'main', id: 'remind-save', onclick: saveBackup }, t('saveBackup')),
        h('button', { type: 'button', id: 'remind-later', onclick: () => update((r) => ({ ...r, remindedOn: RC.today() })) }, t('notNow'))));
  }

  function homePage() {
    const me = reader();
    const books = record.books.filter((b) => b.reader === me.id);
    const now = books.filter((b) => !b.finished);
    const done = books.filter((b) => b.finished).reverse().sort((a, b) => (a.finished < b.finished ? 1 : a.finished > b.finished ? -1 : 0));
    return [
      h('h1', { tabindex: '-1' }, t('homeTitle', { name: me.name })),
      backupReminder(),
      h('p', {}, h('button', { type: 'button', class: 'main big', id: 'start-book', onclick: () => startBook() }, t('startBook'))),
      h('section', {}, h('h2', {}, t('readingNow')),
        now.length ? h('div', { class: 'cards' }, now.map(bookRow)) : h('p', {}, t('nothingYet'))),
      h('section', {}, h('h2', {}, t('myChallenges')),
        joined().length
          ? h('div', { class: 'cards' }, joined().map((c) => challengeCard(c)))
          : h('p', {}, t('noChallenges'), ' ', h('a', { href: '#/challenges' }, t('seeChallenges')))),
      done.length > 0 && h('section', {}, h('h2', {}, t('finishedBooks', { n: done.length })), h('div', { class: 'cards' }, done.map(bookRow))),
    ];
  }

  function challengesPage() {
    const mine = reader().ageGroup;
    const show = (list) => h('div', { class: 'cards' }, list.map((c) => challengeCard(c, true)));
    const forMe = settings.challenges.filter((c) => !c.ageGroup || c.ageGroup === mine || reader().challenges.includes(c.id));
    const others = settings.challenges.filter((c) => !forMe.includes(c));
    return [
      h('h1', { tabindex: '-1' }, t('challenges')),
      forMe.length ? show(forMe) : h('p', {}, t('noneForAge')),
      others.length > 0 && h('section', {}, h('h2', {}, t('otherAges')),
        settings.ageGroups.map((a) => {
          const list = others.filter((c) => c.ageGroup === a.id);
          return list.length > 0 && h('details', { id: 'age-' + a.id }, h('summary', {}, own(a.name)), show(list));
        })),
    ];
  }

  function badgesPage() {
    const me = reader();
    const won = joined().filter((c) => RC.progress(record, me.id, c).complete);
    const has = (b) => record.stamps.find((s) => s.code === b.code);
    return [
      h('h1', { tabindex: '-1' }, t('badges')),
      won.length
        ? h('ul', { class: 'tiles' }, won.map((c) => h('li', { class: 'tile' }, h('span', { class: 'badge', 'aria-hidden': 'true' }, c.badge), own(c.title))))
        : h('p', {}, t('noBadges')),
      settings.branches.length > 0 && h('section', {},
        h('h2', {}, t('passport')),
        h('p', {}, t('passportHelp')),
        h('ul', { class: 'tiles' }, settings.branches.map((b) => h('li', { class: has(b) ? 'tile visited' : 'tile' },
          h('strong', {}, own(b.name)),
          has(b) ? h('span', { class: 'inked' }, t('visited'), ' ', day(has(b).date, { day: 'numeric', month: 'short' })) : h('span', { class: 'small' }, t('notVisited'))))),
        h('form', { class: 'inline', onsubmit: (event) => {
          event.preventDefault();
          const input = event.target.querySelector('input');
          if (takeStamp(input.value)) return;
          input.setCustomValidity(t('stampWrong'));
          input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
          input.reportValidity();
        } },
        label('stamp-code', t('stampCode'), h('input', { id: 'stamp-code', maxlength: 30, required: true, autocomplete: 'off' })),
        h('button', { type: 'submit', class: 'main', id: 'stamp-go' }, t('stampGo')))),
    ];
  }

  function discoverPage() {
    const upcoming = settings.events.filter((e) => e.date >= RC.today()).sort((a, b) => (a.date < b.date ? -1 : 1));
    const mine = reader().ageGroup;
    const books = [...settings.books].sort((a, b) => Number(b.ageGroup === mine) - Number(a.ageGroup === mine));
    const ageName = (id) => (settings.ageGroups.find((a) => a.id === id) || {}).name;
    return [
      h('h1', { tabindex: '-1' }, t('discover')),
      books.length > 0 && h('section', {}, h('h2', {}, t('suggested')),
        h('div', { class: 'cards' }, books.map((b, i) => h('article', { class: 'card book' },
          h('h3', {}, typed(b.title)),
          b.author && h('p', {}, t('by'), ' ', typed(b.author)),
          b.ageGroup && h('p', { class: 'small' }, own(ageName(b.ageGroup))),
          h('p', {}, own(b.description)),
          h('div', { class: 'actions' },
            h('button', { type: 'button', id: 'suggest-' + i, 'aria-label': t('startNamed', { title: b.title }), onclick: () => startBook(b) }, t('startReading')),
            settings.catalogueSearch && RC.outsideLink(settings.catalogueSearch.replace('{query}', () => encodeURIComponent((b.title + ' ' + b.author).trim())), t('findIt'), h('span', { class: 'hidden-text' }, ' ' + b.title + ' ' + t('newTab')))))))),
      settings.clubs.length > 0 && h('section', {}, h('h2', {}, t('clubs')),
        h('div', { class: 'cards' }, settings.clubs.map((c) => h('article', { class: 'card' },
          h('h3', {}, own(c.name)), h('p', {}, own(c.description)),
          c.link && h('p', {}, RC.outsideLink(c.link, t('moreAbout', { name: plain(c.name) }), h('span', { class: 'hidden-text' }, ' ' + t('newTab')))))))),
      settings.events.length > 0 && h('section', {}, h('h2', {}, t('events')),
        upcoming.length ? h('div', { class: 'cards' }, upcoming.map((e) => h('article', { class: 'card' },
          h('h3', {}, own(e.title)),
          h('p', {}, day(e.date, { weekday: 'long', day: 'numeric', month: 'long' }), e.time && ', ' + e.time),
          h('p', {}, own(e.where)),
          e.link && h('p', {}, RC.outsideLink(e.link, t('moreAbout', { name: plain(e.title) }), h('span', { class: 'hidden-text' }, ' ' + t('newTab'))))))) : h('p', {}, t('noEvents'))),
    ];
  }

  function morePage() {
    return [
      h('h1', { tabindex: '-1' }, t('more')),
      h('section', {}, h('h2', {}, t('readersTitle')),
        h('ul', { class: 'rows' }, record.readers.map((r) => h('li', {},
          h('span', { class: 'face', 'aria-hidden': 'true' }, r.avatar),
          h('span', { class: 'grow' }, h('strong', {}, typed(r.name)), h('br'), h('span', { class: 'small' }, own((settings.ageGroups.find((a) => a.id === r.ageGroup) || {}).name || ''))),
          h('button', { type: 'button', id: 'reader-edit-' + r.id, 'aria-label': t('editNamed', { title: r.name }), onclick: () => editReader(r) }, t('edit')),
          h('button', { type: 'button', id: 'reader-remove-' + r.id, 'aria-label': t('removeNamed', { name: r.name }), onclick: () => removeReader(r) }, t('remove'))))),
        h('p', {}, h('button', { type: 'button', class: 'main', id: 'add-reader', onclick: () => editReader() }, t('addReader')))),
      h('section', {}, h('h2', {}, t('yourData')),
        h('p', {}, t(mode === 'shared' ? 'dataShared' : 'dataOwn')),
        h('div', { class: 'actions' },
          h('button', { type: 'button', id: 'save-backup', onclick: saveBackup }, t('saveBackup')),
          h('button', { type: 'button', id: 'restore', onclick: restore }, t('restore')),
          h('button', { type: 'button', class: 'danger', id: 'erase', onclick: confirmErase }, t('erase'))),
        mode === 'shared' && h('p', { class: 'help' }, t('sharedDownload'))),
      h('section', {}, h('h2', {}, t('about')),
        h('p', {}, t('aboutBody', { library: plain(settings.libraryName) })),
        settings.help && h('p', {}, own(settings.help)),
        h('p', { class: 'small', lang: 'en' }, RC.product.name + ' ' + RC.product.version + ', free and open source. ', RC.outsideLink(RC.product.source, 'Source code'), '. Created by ', RC.outsideLink(RC.product.authorLink, RC.product.author), '.'),
        h('p', { class: 'small' }, t('forStaff'), ' ', h('a', { href: 'setup.html' }, t('staffSetup')), ' · ', h('a', { href: 'tally.html' }, t('staffTally')))),
    ];
  }

  function welcomePage() {
    const pickMode = (name) => {
      mode = name;
      if (name === 'own' && navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(() => {});
      draw(true);
    };
    return [
      h('h1', { tabindex: '-1' }, own(settings.challengeName)),
      settings.welcome && h('p', { class: 'lead' }, own(settings.welcome)),
      waitingStamp && h('p', { class: 'notice' }, t('stampWaiting')),
      h('p', {}, t('noAccount')),
      h('h2', {}, t('whichDevice')),
      h('div', { class: 'choices' },
        h('button', { type: 'button', class: 'choice', id: 'mode-own', onclick: () => pickMode('own') }, h('strong', {}, t('deviceOwn')), h('span', {}, t('deviceOwnHelp'))),
        h('button', { type: 'button', class: 'choice', id: 'mode-shared', onclick: () => pickMode('shared') }, h('strong', {}, t('deviceShared')), h('span', {}, t('deviceSharedHelp', { n: settings.sharedMinutes })))),
    ];
  }

  function firstReaderPage() {
    return [
      h('h1', { tabindex: '-1' }, t('whoReads')),
      h('form', { class: 'card', onsubmit: (event) => {
        event.preventDefault();
        if (!saveReader(event.target)) return;
        if (waitingStamp) takeStamp(waitingStamp);
        waitingStamp = '';
        location.hash = '#/home';
        draw(true);
      } },
      readerFields({ name: '', avatar: RC.AVATARS[0], ageGroup: settings.ageGroups[0].id }),
      h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'main', id: 'first-go' }, t('begin')))),
      h('p', {}, t('haveBackup'), ' ', h('button', { type: 'button', id: 'first-restore', onclick: restore }, t('restore'))),
    ];
  }

  const PAGES = { home: homePage, challenges: challengesPage, badges: badgesPage, discover: discoverPage, more: morePage };
  if (!settings.books.length && !settings.clubs.length && !settings.events.length) delete PAGES.discover;
  if (!settings.challenges.length) delete PAGES.challenges;

  function route() {
    const [, page, extra] = location.hash.split('/');
    if (page === 'stamp') {
      const code = extra || '';
      history.replaceState(null, '', '#/badges');
      if (!takeStamp(code)) RC.say(t('stampWrong'));
      return 'badges';
    }
    return Object.prototype.hasOwnProperty.call(PAGES, page) ? page : 'home';
  }

  function notice() {
    return trouble && h('div', { class: 'notice warn', role: 'alert' }, h('p', {}, t('trouble_' + trouble)));
  }

  // ---------- Putting the page together ----------

  function draw(moveFocus) {
    const page = route();
    const root = document.documentElement;
    root.lang = words().tag;
    root.dir = words().dir;
    const ready = mode && record.readers.length > 0;

    RC.replace(document.getElementById('app'),
      h('header', { class: 'top' },
        h('div', { class: 'bar' },
          settings.logo && h('img', { src: settings.logo, alt: '', class: 'logo' }),
          h('p', { class: 'site' }, h('strong', {}, own(settings.challengeName)), h('span', {}, own(settings.libraryName))),
          settings.languages.length > 1 && h('div', { class: 'language' },
            h('label', { for: 'language', class: 'hidden-text' }, t('language')),
            h('select', { id: 'language', onchange: (event) => {
              language = event.target.value;
              if (mode && record.readers.length) update((r) => ({ ...r, language }));
              else draw();
            } }, settings.languages.map((code) => h('option', { value: code, lang: RC.languages[code].tag, selected: code === language }, RC.languages[code].name)))),
          mode === 'shared' && ready && h('button', { type: 'button', class: 'leave', id: 'shared-finish', onclick: confirmErase }, t('finishErase'))),
        ready && h('nav', { 'aria-label': t('pages') }, h('ul', {}, Object.keys(PAGES).map((name) => h('li', {},
          h('a', { href: '#/' + name, id: 'nav-' + name, 'aria-current': name === page ? 'page' : null }, RC.icon(name), t(name))))))),
      h('main', { id: 'main', class: 'page' },
        notice(),
        ready && record.readers.length > 1 && h('div', { class: 'who', role: 'group', 'aria-label': t('readingAs') },
          record.readers.map((r) => h('button', { type: 'button', id: 'who-' + r.id, 'aria-pressed': r.id === record.current ? 'true' : 'false', onclick: () => update((all) => ({ ...all, current: r.id })) }, h('span', { 'aria-hidden': 'true' }, r.avatar + ' '), typed(r.name)))),
        !mode ? welcomePage() : ready ? PAGES[page]() : firstReaderPage(),
        // The More page already says this, with the version and a link.
        !(ready && page === 'more') && h('p', { class: 'small', id: 'runs-on' }, t('runsOn', { name: RC.product.name }))));

    const heading = document.querySelector('main h1');
    document.title = mode ? heading.textContent + ' · ' + plain(settings.challengeName) : plain(settings.challengeName);
    if (moveFocus === true) {
      heading.focus({ preventScroll: true });
      window.scrollTo(0, 0);
    }
    watchIdle();
  }

  window.addEventListener('hashchange', () => draw(true));

  // ---------- Shared computers ----------

  let idleTimer = 0;
  let asking = false;
  function watchIdle() {
    if (asking) return;
    clearTimeout(idleTimer);
    if (mode !== 'shared' || !record.readers.length) return;
    idleTimer = setTimeout(askIfThere, (settings.sharedMinutes - 1) * 60000);
  }
  function askIfThere() {
    document.querySelectorAll('dialog').forEach((box) => box.close());
    asking = true;
    const timer = setTimeout(eraseAll, 60000);
    RC.dialog({
      title: t('stillThere'), body: h('p', {}, t('stillThereBody')), submit: t('keepGoing'),
      onclose: () => {
        clearTimeout(timer);
        asking = false;
        watchIdle();
      },
    });
  }
  for (const name of ['pointerdown', 'keydown', 'scroll']) {
    window.addEventListener(name, watchIdle, { passive: true });
  }

  draw();

  // ---------- Working offline ----------

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || ['localhost', '127.0.0.1'].includes(location.hostname))) {
    const address = window.trustedTypes
      ? window.trustedTypes.createPolicy('offline-worker', { createScriptURL: () => 'sw.js' }).createScriptURL('')
      : 'sw.js';
    navigator.serviceWorker.register(address).catch(() => {});
  }
})();
