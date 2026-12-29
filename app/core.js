// Everything here is plain logic with no page access, so it can be tested on its own.
// Anything typed by a reader, or read from a file, passes through this file before it
// is kept or shown.
(function (root) {
  'use strict';
  const RC = (root.RC = root.RC || {});

  // ---------- Cleaning single values ----------

  // Control characters, and the invisible characters that reverse text direction.
  const UNSAFE = /[\u0000-\u001f\u007f-\u009f\u200b\u2028\u2029\u202a-\u202e\u2060-\u2069\ufeff\ufff9-\ufffb]/g;
  const LONE_SURROGATE = /[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g;
  const ID = /^[a-z0-9](?:[a-z0-9-]{0,29})$/;

  function cleanText(value, max) {
    if (typeof value !== 'string') return '';
    const text = value
      .slice(0, max * 20)
      .replace(LONE_SURROGATE, '')
      .replace(UNSAFE, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    return Array.from(text).slice(0, max).join('').trim();
  }

  function cleanId(value) {
    return typeof value === 'string' && ID.test(value) ? value : '';
  }

  function cleanCount(value, max) {
    return Number.isInteger(value) && value >= 0 ? Math.min(value, max) : 0;
  }

  function cleanDate(value) {
    if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return '';
    const date = new Date(value + 'T00:00:00Z');
    return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : '';
  }

  // Web links only. This is what stops "javascript:" and "data:" addresses.
  function cleanLink(value) {
    if (typeof value !== 'string' || value.length > 500) return '';
    let url;
    try {
      url = new URL(value.trim());
    } catch {
      return '';
    }
    if (url.protocol !== 'https:' && url.protocol !== 'http:') return '';
    if (url.username || url.password) return '';
    return url.href;
  }

  // A picture that sits in this folder, such as images/logo.svg. Never another website.
  function cleanPicture(value) {
    if (typeof value !== 'string' || value.length > 200) return '';
    if (!/^[A-Za-z0-9_-][A-Za-z0-9._-]*(?:\/[A-Za-z0-9_-][A-Za-z0-9._-]*)*$/.test(value)) return '';
    return /\.(?:svg|png|jpe?g|webp|gif)$/i.test(value) ? value : '';
  }

  function randomId(length) {
    const letters = '0123456789abcdefghjkmnpqrstvwxyz'; // 32 letters, no i, l, o or u
    const bytes = root.crypto.getRandomValues(new Uint8Array(length || 10));
    return Array.from(bytes, (byte) => letters[byte % 32]).join('');
  }

  function today() {
    const now = new Date();
    const two = (n) => String(n).padStart(2, '0');
    return now.getFullYear() + '-' + two(now.getMonth() + 1) + '-' + two(now.getDate());
  }

  // ---------- Settings ----------

  // One description drives both the checking and the form on setup.html.
  const SCHEMA = [
    { group: 'Your library' },
    { key: 'id', type: 'id', label: 'Short code for this site', required: true, help: 'Lower-case letters, numbers and hyphens. Set it once. Changing it later hides every reader\'s saved progress.' },
    { key: 'libraryName', type: 'words', max: 80, label: 'Library or school name', required: true },
    { key: 'challengeName', type: 'words', max: 80, label: 'Name of your reading challenge', required: true },
    { key: 'welcome', type: 'words', max: 400, long: true, label: 'Welcome message' },
    { key: 'help', type: 'words', max: 300, long: true, label: 'Where readers can get help', help: 'For example: Ask at any library desk.' },
    { key: 'logo', type: 'picture', label: 'Logo file', help: 'Put the file in the images folder, then type its path, such as images/logo.svg. Leave empty for no logo.' },
    { key: 'colour', type: 'colour', label: 'Main colour', fallback: '#1b4d3e', help: 'Darkened automatically if white text on it would be hard to read.' },
    { key: 'highlight', type: 'colour', label: 'Highlight colour', fallback: '#ffc83d' },
    { key: 'languages', type: 'languages', label: 'Languages', required: true, help: 'The first one ticked is used until a reader picks another.' },
    { key: 'catalogueSearch', type: 'search', label: 'Catalogue search address', help: 'Search your catalogue for the word test, copy the address and replace test with {query}. Leave empty to hide the catalogue links.' },
    { key: 'slips', type: 'yesno', label: 'Let readers make anonymous reading slips for staff to count', fallback: true },
    { key: 'sharedMinutes', type: 'number', min: 2, max: 60, fallback: 10, label: 'Minutes before an unused shared computer is erased' },
    { group: 'Age groups' },
    { key: 'ageGroups', type: 'list', max: 8, label: 'Age groups', one: 'age group', required: true, help: 'The groups readers choose from.', fields: [
      { key: 'id', type: 'id', label: 'Short code', required: true },
      { key: 'name', type: 'words', max: 60, label: 'Name', required: true },
    ] },
    { group: 'Reading challenges' },
    { key: 'challenges', type: 'list', max: 60, label: 'Challenges', one: 'challenge', fields: [
      { key: 'id', type: 'id', label: 'Short code', required: true },
      { key: 'title', type: 'words', max: 80, label: 'Title', required: true },
      { key: 'description', type: 'words', max: 300, long: true, label: 'What to do' },
      { key: 'unit', type: 'choice', options: [['books', 'Books finished'], ['minutes', 'Minutes read']], label: 'Count', required: true },
      { key: 'goal', type: 'number', min: 1, max: 100000, label: 'Goal', required: true },
      { key: 'badge', type: 'plain', max: 8, label: 'Badge (one emoji)', fallback: '⭐' },
      { key: 'ageGroup', type: 'age', label: 'Age group' },
      { key: 'starts', type: 'date', label: 'First day' },
      { key: 'ends', type: 'date', label: 'Last day' },
    ] },
    { group: 'Branch passport' },
    { key: 'branches', type: 'list', max: 100, label: 'Branches', one: 'branch', help: 'Readers collect a stamp at each one. Leave the list empty to hide the passport.', fields: [
      { key: 'code', type: 'id', label: 'Stamp code', required: true, help: 'Printed on the poster. Pick something that can\'t be guessed from the branch name.' },
      { key: 'name', type: 'words', max: 80, label: 'Name', required: true },
    ] },
    { group: 'Suggested books' },
    { key: 'books', type: 'list', max: 200, label: 'Books', one: 'book', fields: [
      { key: 'title', type: 'plain', max: 200, label: 'Title', required: true },
      { key: 'author', type: 'plain', max: 200, label: 'Author' },
      { key: 'description', type: 'words', max: 400, long: true, label: 'Why read it' },
      { key: 'ageGroup', type: 'age', label: 'Age group' },
    ] },
    { group: 'Book clubs' },
    { key: 'clubs', type: 'list', max: 50, label: 'Book clubs', one: 'book club', fields: [
      { key: 'name', type: 'words', max: 80, label: 'Name', required: true },
      { key: 'description', type: 'words', max: 400, long: true, label: 'About the club' },
      { key: 'link', type: 'link', label: 'Web address' },
    ] },
    { group: 'Events' },
    { key: 'events', type: 'list', max: 100, label: 'Events', one: 'event', help: 'An event disappears the day after it happens.', fields: [
      { key: 'title', type: 'words', max: 100, label: 'Title', required: true },
      { key: 'date', type: 'date', label: 'Date', required: true },
      { key: 'time', type: 'plain', max: 40, label: 'Time' },
      { key: 'where', type: 'words', max: 100, label: 'Place' },
      { key: 'link', type: 'link', label: 'Web address' },
    ] },
  ];

  const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value);
  const own = (object, key) => (Object.prototype.hasOwnProperty.call(object, key) ? object[key] : undefined);

  function checkSearch(value) {
    if (typeof value !== 'string' || value.split('{query}').length !== 2) return '';
    const link = cleanLink(value.replace('{query}', 'QUERYGOESHERE'));
    // The placeholder must come after the website's name, not be part of it.
    if (!link || new URL(link).host.includes('querygoeshere')) return '';
    return link.replace('QUERYGOESHERE', '{query}');
  }

  function checkSettings(raw, knownLanguages) {
    const known = knownLanguages || Object.keys(RC.languages || { en: 1 });
    const problems = [];
    if (!isObject(raw)) {
      return { settings: null, problems: ['The settings file is missing or has a typing mistake in it, so none of it could be read.'] };
    }
    let ageIds = [];

    function check(field, value, where) {
      const empty = value === undefined || value === null || value === '';
      const bad = (why) => problems.push(where + ': ' + why);
      switch (field.type) {
        case 'id': {
          const id = cleanId(value);
          if (!empty && !id) bad('use lower-case letters, numbers and hyphens only, 30 at most.');
          return id;
        }
        case 'plain': {
          if (!empty && typeof value !== 'string') bad('this should be words in quotation marks.');
          return cleanText(value, field.max) || field.fallback || '';
        }
        case 'words': {
          if (typeof value === 'string' || empty) return cleanText(value, field.max);
          if (!isObject(value)) {
            bad('this should be words in quotation marks.');
            return '';
          }
          const out = {};
          for (const code of known) {
            const text = cleanText(own(value, code), field.max);
            if (text) out[code] = text;
          }
          return Object.keys(out).length ? out : '';
        }
        case 'colour': {
          if (typeof value === 'string' && /^#[0-9a-f]{6}$/i.test(value)) return value.toLowerCase();
          if (!empty) bad('use a colour like #1b4d3e.');
          return field.fallback;
        }
        case 'picture': {
          const path = cleanPicture(value);
          if (!empty && !path) bad('use a picture inside this folder, such as images/logo.svg. Pictures on other websites are not allowed.');
          return path;
        }
        case 'link': {
          const link = cleanLink(value);
          if (!empty && !link) bad('use a full web address starting with https://');
          return link;
        }
        case 'search': {
          const link = checkSearch(value);
          if (!empty && !link) bad('use a full web address with {query} where the search words go.');
          return link;
        }
        case 'date': {
          const date = cleanDate(value);
          if (!empty && !date) bad('use a real date written like 2027-01-31.');
          return date;
        }
        case 'number': {
          if (Number.isInteger(value) && value >= field.min && value <= field.max) return value;
          if (!empty) bad('use a whole number from ' + field.min + ' to ' + field.max + '.');
          return field.fallback || 0;
        }
        case 'yesno':
          if (typeof value === 'boolean') return value;
          if (!empty) bad('use true or false.');
          return field.fallback;
        case 'choice':
          if (field.options.some((option) => option[0] === value)) return value;
          if (!empty) bad('use one of: ' + field.options.map((option) => option[0]).join(', ') + '.');
          return '';
        case 'age':
          if (empty) return '';
          if (ageIds.includes(value)) return value;
          bad('there is no age group with that short code.');
          return '';
        case 'languages': {
          const list = Array.isArray(value) ? value.filter((code, i) => known.includes(code) && value.indexOf(code) === i) : [];
          if (Array.isArray(value) && list.length !== value.length) bad('one of these languages has no language file, or is listed twice.');
          return list;
        }
        case 'list': {
          if (empty) return [];
          if (!Array.isArray(value)) {
            bad('this should be a list.');
            return [];
          }
          if (value.length > field.max) bad('only the first ' + field.max + ' are used.');
          const seen = new Set();
          const out = [];
          value.slice(0, field.max).forEach((entry, i) => {
            const place = field.label + ' ' + (i + 1);
            if (!isObject(entry)) {
              problems.push(place + ': could not be read.');
              return;
            }
            const item = {};
            let complete = true;
            for (const part of field.fields) {
              item[part.key] = check(part, own(entry, part.key), place + ', ' + part.label);
              if (part.required && !item[part.key]) {
                problems.push(place + ', ' + part.label + ': this is needed, so the whole entry is left out.');
                complete = false;
              }
            }
            const id = item.id || item.code;
            if (complete && id) {
              if (seen.has(id)) {
                problems.push(place + ': the short code ' + id + ' is used twice, so this one is left out.');
                complete = false;
              }
              seen.add(id);
            }
            if (complete && item.starts && item.ends && item.ends < item.starts) {
              problems.push(place + ': the last day is before the first day, so the dates are ignored.');
              item.starts = item.ends = '';
            }
            if (complete) out.push(item);
          });
          if (field.key === 'ageGroups') ageIds = out.map((item) => item.id);
          return out;
        }
        default:
          throw new Error('Unknown field type ' + field.type);
      }
    }

    const settings = {};
    for (const field of SCHEMA) {
      if (field.group) continue;
      const value = check(field, own(raw, field.key), field.label);
      settings[field.key] = value;
      if (field.required && (value === '' || (Array.isArray(value) && !value.length))) {
        problems.push(field.label + ': this is needed.');
      }
    }
    settings.id = settings.id || 'library';
    settings.libraryName = settings.libraryName || 'Library';
    settings.challengeName = settings.challengeName || 'Reading challenge';
    if (!settings.languages.length) settings.languages = [known.includes('en') ? 'en' : known[0]];
    if (!settings.ageGroups.length) settings.ageGroups = [{ id: 'everyone', name: 'Everyone' }];
    return { settings, problems };
  }

  // The words to show for a setting, and which language they turned out to be in.
  function pick(value, wanted, languages) {
    if (typeof value === 'string') return { text: value, lang: languages[0] };
    for (const code of [wanted, ...languages, ...Object.keys(value || {})]) {
      if (value && own(value, code)) return { text: value[code], lang: code };
    }
    return { text: '', lang: languages[0] };
  }

  function settingsFile(settings) {
    return (
      '// Settings for your reading challenge.\n' +
      '// The easy way to change this file is to open setup.html, fill in the form and\n' +
      '// replace this file with the one it gives you. docs/SETTINGS.md explains each line.\n' +
      'window.READING_SETTINGS = ' + JSON.stringify(settings, null, 2) + ';\n'
    );
  }

  // ---------- Colours ----------

  const parts = (hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
  const toHex = (rgb) => '#' + rgb.map((n) => Math.round(n).toString(16).padStart(2, '0')).join('');
  const mix = (hex, other, amount) => {
    const b = parts(other);
    return toHex(parts(hex).map((n, i) => n + (b[i] - n) * amount));
  };
  function luminance(hex) {
    const [r, g, b] = parts(hex).map((n) => {
      const c = n / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  }
  function contrast(a, b) {
    const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
    return (high + 0.05) / (low + 0.05);
  }
  // Any colour a library picks ends up readable (WCAG 2.2 AA is 4.5 to 1).
  function palette(colour, highlight) {
    const tint = mix(colour, '#ffffff', 0.92);
    let main = colour;
    for (let i = 0; i < 40 && contrast(main, tint) < 5; i++) main = mix(main, '#000000', 0.08);
    return {
      main,
      deep: mix(main, '#000000', 0.3),
      tint,
      line: mix(main, '#ffffff', 0.72),
      highlight,
      onHighlight: contrast(highlight, '#000000') >= 4.5 ? '#000000' : '#ffffff',
    };
  }

  // ---------- A family's reading record ----------

  const AVATARS = ['😀', '😎', '🤓', '🐶', '🐱', '🦊', '🐨', '🐸', '🦉', '🐙', '🦄', '🐝', '🌻', '🚀', '⚽', '🎨'];
  const LIMITS = { readers: 40, books: 5000, stamps: 200, name: 40, title: 200, minutes: 1440, totalMinutes: 1000000, file: 5000000 };
  const FORMAT = 'reading-challenge-backup';
  const VERSION = 1;

  function emptyRecord(settingsId) {
    return { format: FORMAT, version: VERSION, site: settingsId, current: '', language: '', remindedOn: '', readers: [], books: [], stamps: [] };
  }

  function uniqueIds(list) {
    if (!Array.isArray(list)) return [];
    return [...new Set(list.map(cleanId).filter(Boolean))].slice(0, 100);
  }

  // Build a fresh record out of whatever was in a file or in the browser. Nothing is
  // copied across unless it is named here, so unexpected contents are simply left behind.
  function readRecord(raw, settingsId) {
    if (!isObject(raw) || own(raw, 'format') !== FORMAT) throw new Error('notBackup');
    if (!Number.isInteger(own(raw, 'version')) || raw.version < 1) throw new Error('notBackup');
    if (raw.version > VERSION) throw new Error('tooNew');
    const record = emptyRecord(settingsId);
    let skipped = 0;
    const list = (key) => (Array.isArray(own(raw, key)) ? raw[key] : []);

    const readerIds = new Set();
    for (const entry of list('readers')) {
      const id = isObject(entry) ? cleanId(own(entry, 'id')) : '';
      const name = id ? cleanText(own(entry, 'name'), LIMITS.name) : '';
      if (!name || readerIds.has(id) || record.readers.length >= LIMITS.readers) {
        skipped++;
        continue;
      }
      readerIds.add(id);
      const slips = {};
      const rawSlips = own(entry, 'slips');
      if (isObject(rawSlips)) {
        for (const key of Object.keys(rawSlips).slice(0, 100)) {
          if (cleanId(key) && /^[0-9a-z]{10}$/.test(rawSlips[key])) slips[key] = rawSlips[key];
        }
      }
      record.readers.push({
        id,
        name,
        avatar: AVATARS.includes(own(entry, 'avatar')) ? entry.avatar : AVATARS[0],
        ageGroup: cleanId(own(entry, 'ageGroup')),
        challenges: uniqueIds(own(entry, 'challenges')),
        slips,
      });
    }

    const bookIds = new Set();
    for (const entry of list('books')) {
      const id = isObject(entry) ? cleanId(own(entry, 'id')) : '';
      const title = id ? cleanText(own(entry, 'title'), LIMITS.title) : '';
      if (!title || bookIds.has(id) || !readerIds.has(own(entry, 'reader')) || record.books.length >= LIMITS.books) {
        skipped++;
        continue;
      }
      bookIds.add(id);
      record.books.push({
        id,
        reader: entry.reader,
        title,
        author: cleanText(own(entry, 'author'), LIMITS.title),
        minutes: cleanCount(own(entry, 'minutes'), LIMITS.totalMinutes),
        challenges: uniqueIds(own(entry, 'challenges')),
        started: cleanDate(own(entry, 'started')),
        finished: cleanDate(own(entry, 'finished')),
      });
    }

    const codes = new Set();
    for (const entry of list('stamps')) {
      const code = isObject(entry) ? cleanId(own(entry, 'code')) : '';
      if (!code || codes.has(code) || codes.size >= LIMITS.stamps) {
        skipped++;
        continue;
      }
      codes.add(code);
      record.stamps.push({ code, date: cleanDate(own(entry, 'date')) });
    }

    const current = own(raw, 'current');
    record.current = readerIds.has(current) ? current : record.readers.length ? record.readers[0].id : '';
    record.language = /^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(own(raw, 'language') || '') ? raw.language : '';
    record.remindedOn = cleanDate(own(raw, 'remindedOn'));
    return { record, skipped };
  }

  function readBackup(text, settingsId) {
    if (typeof text !== 'string' || text.length > LIMITS.file) throw new Error('tooBig');
    let raw;
    try {
      raw = JSON.parse(text);
    } catch {
      throw new Error('notBackup');
    }
    return readRecord(raw, settingsId);
  }

  // Each change takes a record and returns a new one.
  const changeOne = (list, id, change) => list.map((item) => (item.id === id ? { ...item, ...change(item) } : item));

  // The day a book was finished: never in the future, unless this record already said so
  // (a device with a wrong clock, or a family back from another time zone).
  function finishDay(wanted, book) {
    const date = cleanDate(wanted) || book.finished || today();
    return date > today() && date !== book.finished ? today() : date;
  }
  function finishOn(wanted, book) {
    const finished = finishDay(wanted, book);
    return { finished, started: book.started > finished ? finished : book.started };
  }

  const change = {
    addReader(record, { name, avatar, ageGroup }) {
      name = cleanText(name, LIMITS.name);
      if (!name || record.readers.length >= LIMITS.readers) return record;
      const reader = { id: randomId(), name, avatar: AVATARS.includes(avatar) ? avatar : AVATARS[0], ageGroup: cleanId(ageGroup), challenges: [], slips: {} };
      return { ...record, readers: [...record.readers, reader], current: reader.id };
    },
    editReader(record, id, { name, avatar, ageGroup }) {
      name = cleanText(name, LIMITS.name);
      if (!name) return record;
      return { ...record, readers: changeOne(record.readers, id, (r) => ({ name, avatar: AVATARS.includes(avatar) ? avatar : r.avatar, ageGroup: cleanId(ageGroup) })) };
    },
    removeReader(record, id) {
      const readers = record.readers.filter((r) => r.id !== id);
      return { ...record, readers, books: record.books.filter((b) => b.reader !== id), current: record.current === id ? (readers[0] ? readers[0].id : '') : record.current };
    },
    // bookIds: books already on the list that the reader wants counted from the start.
    join(record, readerId, challengeId, joined, bookIds) {
      const id = cleanId(challengeId);
      const chosen = joined ? bookIds || [] : [];
      return {
        ...record,
        readers: changeOne(record.readers, readerId, (r) => ({ challenges: joined ? uniqueIds([...r.challenges, id]) : r.challenges.filter((c) => c !== id) })),
        // Leaving a challenge also takes the reader's books out of it, so rejoining asks again.
        books: record.books.map((b) => {
          if (b.reader !== readerId || (joined && !chosen.includes(b.id))) return b;
          return { ...b, challenges: joined ? uniqueIds([...b.challenges, id]) : b.challenges.filter((c) => c !== id) };
        }),
      };
    },
    addBook(record, readerId, { title, author, challenges }) {
      title = cleanText(title, LIMITS.title);
      if (!title || record.books.length >= LIMITS.books || !record.readers.some((r) => r.id === readerId)) return record;
      const book = { id: randomId(), reader: readerId, title, author: cleanText(author, LIMITS.title), minutes: 0, challenges: uniqueIds(challenges), started: today(), finished: '' };
      return { ...record, books: [...record.books, book] };
    },
    // finished is a date, or empty for a book still being read.
    editBook(record, id, { title, author, minutes, challenges, finished }) {
      title = cleanText(title, LIMITS.title);
      if (!title) return record;
      return { ...record, books: changeOne(record.books, id, (b) => ({ title, author: cleanText(author, LIMITS.title), minutes: cleanCount(minutes, LIMITS.totalMinutes), challenges: uniqueIds(challenges), ...(finished ? finishOn(finished, b) : { finished: '' }) })) };
    },
    removeBook(record, id) {
      return { ...record, books: record.books.filter((b) => b.id !== id) };
    },
    logMinutes(record, id, minutes) {
      return { ...record, books: changeOne(record.books, id, (b) => ({ minutes: cleanCount(b.minutes + cleanCount(minutes, LIMITS.minutes), LIMITS.totalMinutes) })) };
    },
    finishBook(record, id, { minutes, finished } = {}) {
      return { ...record, books: changeOne(record.books, id, (b) => ({ minutes: cleanCount(b.minutes + cleanCount(minutes, LIMITS.totalMinutes), LIMITS.totalMinutes), ...finishOn(finished, b) })) };
    },
    addStamp(record, code) {
      code = cleanId(code);
      if (!code || record.stamps.some((s) => s.code === code) || record.stamps.length >= LIMITS.stamps) return record;
      return { ...record, stamps: [...record.stamps, { code, date: today() }] };
    },
    keepSlip(record, readerId, challengeId) {
      return { ...record, readers: changeOne(record.readers, readerId, (r) => ({ slips: r.slips[challengeId] ? r.slips : { ...r.slips, [challengeId]: randomId() } })) };
    },
  };

  // A book finished before a challenge's first day was all read too early to count.
  function tooEarly(book, challenge) {
    return Boolean(challenge.starts && book.finished && book.finished < challenge.starts);
  }

  // Which boxes start ticked. Time spent reading counts whatever the book is. A challenge
  // that counts books is often about one kind of book, so only the reader can say.
  // Leave the book out when it is new.
  function suggested(challenge, book) {
    return challenge.unit === 'minutes' && (!book || !challenge.starts || book.started >= challenge.starts);
  }

  // Progress is always worked out from the books, so it can't drift away from them.
  function progress(record, readerId, challenge) {
    const books = record.books.filter((b) => b.reader === readerId && b.challenges.includes(challenge.id) && !tooEarly(b, challenge));
    const finished = books.filter((b) => b.finished).sort((a, b) => (a.finished < b.finished ? -1 : 1));
    const minutes = books.reduce((sum, b) => sum + b.minutes, 0);
    const done = challenge.unit === 'minutes' ? minutes : finished.length;
    return { done, goal: challenge.goal, complete: done >= challenge.goal, books: finished.length, minutes, dates: finished.map((b) => b.finished) };
  }

  function isOpen(challenge, day) {
    return (!challenge.starts || challenge.starts <= day) && (!challenge.ends || challenge.ends >= day);
  }

  // ---------- Keeping the record in the browser ----------

  // "area" is the browser's localStorage (your own device) or sessionStorage (a shared
  // one, forgotten when the tab closes).
  function makeStore(area, settingsId) {
    const key = 'reading-challenge:' + settingsId;
    const spare = key + ':unreadable';
    return {
      key,
      has: () => area.getItem(key) !== null,
      load() {
        const text = area.getItem(key);
        if (text === null) return { record: emptyRecord(settingsId), trouble: '' };
        try {
          return { record: readBackup(text, settingsId).record, trouble: '' };
        } catch (error) {
          if (error.message === 'tooNew') return { record: null, trouble: 'tooNew' };
          area.setItem(spare, text);
          return { record: emptyRecord(settingsId), trouble: 'unreadable' };
        }
      },
      save(record) {
        area.setItem(key, JSON.stringify(record));
      },
      erase() {
        area.removeItem(key);
        area.removeItem(spare);
      },
    };
  }

  // ---------- Anonymous slips for staff ----------
  // A slip says: this site, this challenge, this age group, so many books, so many
  // minutes. No name, no titles, no dates. The random number at the end only lets staff
  // avoid counting the same slip twice.

  function checkLetters(text) {
    let hash = 0x811c9dc5;
    for (const byte of new TextEncoder().encode(text)) hash = Math.imul(hash ^ byte, 0x01000193) >>> 0;
    return hash.toString(36).padStart(7, '0').slice(-5);
  }

  function makeSlip(settings, record, readerId, challenge) {
    const reader = record.readers.find((r) => r.id === readerId);
    const sums = progress(record, readerId, challenge);
    const body = ['rs1', settings.id, challenge.id, reader.ageGroup || 'none', sums.books, sums.minutes, reader.slips[challenge.id]].join('.');
    return body + '.' + checkLetters(body);
  }

  function readSlip(text, settings) {
    const bits = String(text).trim().toLowerCase().split('.');
    if (bits.length !== 8 || bits[0] !== 'rs1') throw new Error('notSlip');
    if (checkLetters(bits.slice(0, 7).join('.')) !== bits[7]) throw new Error('mistyped');
    const [, site, challenge, ageGroup, books, minutes, number] = bits;
    if (site !== settings.id) throw new Error('otherSite');
    if (!settings.challenges.some((c) => c.id === challenge)) throw new Error('otherChallenge');
    if (!/^\d{1,7}$/.test(books) || !/^\d{1,9}$/.test(minutes) || !/^[0-9a-z]{10}$/.test(number)) throw new Error('notSlip');
    return { challenge, ageGroup: settings.ageGroups.some((a) => a.id === ageGroup) ? ageGroup : 'none', books: Number(books), minutes: Number(minutes), number };
  }

  // Spreadsheets run cells that start with these characters as formulas.
  function csvCell(value) {
    let text = String(value);
    if (/^[=+\-@\t\r]/.test(text)) text = "'" + text;
    return '"' + text.replace(/"/g, '""') + '"';
  }

  Object.assign(RC, {
    cleanText, cleanId, cleanDate, cleanLink, cleanPicture, randomId, today,
    SCHEMA, checkSettings, pick, settingsFile, contrast, palette,
    AVATARS, LIMITS, FORMAT, emptyRecord, readRecord, readBackup, change, progress, isOpen, tooEarly, suggested, makeStore,
    makeSlip, readSlip, csvCell,
  });
})(globalThis);
