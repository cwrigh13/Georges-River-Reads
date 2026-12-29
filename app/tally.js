// Staff page: adds up the anonymous slips readers hand in. Kept in this browser only.
(function () {
  'use strict';
  const { h } = RC;
  const settings = RC.checkSettings(window.READING_SETTINGS).settings;
  if (!settings) {
    RC.replace(document.getElementById('app'), h('main', { class: 'page' }, h('h1', {}, 'The settings file can\'t be read'), h('p', {}, 'Open setup.html to make a new one.')));
    return;
  }
  RC.paint(settings);
  const KEY = 'reading-challenge:' + settings.id + ':tally';
  const FORMAT = 'reading-challenge-tally';
  const MAX = 50000;
  let warning = '';

  const WHY = {
    notSlip: 'not a reading slip',
    mistyped: 'mistyped or cut short',
    otherSite: 'from a different library\'s reading challenge',
    otherChallenge: 'for a challenge that is no longer in your settings',
  };

  function read(raw) {
    if (!raw || raw.format !== FORMAT || raw.version !== 1 || !Array.isArray(raw.slips)) throw new Error('notTally');
    const slips = new Map();
    for (const s of raw.slips.slice(0, MAX)) {
      if (!s || !RC.cleanId(s.challenge) || !RC.cleanId(s.ageGroup) || !/^[0-9a-z]{10}$/.test(s.number)) continue;
      if (!Number.isInteger(s.books) || !Number.isInteger(s.minutes) || s.books < 0 || s.minutes < 0 || s.books > 1e7 || s.minutes > 1e9) continue;
      slips.set(s.challenge + '.' + s.number, { challenge: s.challenge, ageGroup: s.ageGroup, books: s.books, minutes: s.minutes, number: s.number });
    }
    return slips;
  }
  function load() {
    try {
      const text = localStorage.getItem(KEY);
      return text ? read(JSON.parse(text)) : new Map();
    } catch {
      warning = 'The saved count could not be read. Restore it from a file if you have one.';
      return new Map();
    }
  }
  const pack = () => JSON.stringify({ format: FORMAT, version: 1, slips: [...slips.values()] });
  function keep() {
    try {
      localStorage.setItem(KEY, pack());
    } catch {
      warning = 'This browser won\'t save the count. Save it to a file before you close the page.';
    }
  }
  let slips = load();

  function count(text) {
    const results = { added: 0, updated: 0, same: 0, wrong: [] };
    slips = load();
    for (const line of text.split(/\s+/).filter(Boolean)) {
      try {
        const slip = RC.readSlip(line, settings);
        const key = slip.challenge + '.' + slip.number;
        const before = slips.get(key);
        if (!before) results.added++;
        else if (before.books !== slip.books || before.minutes !== slip.minutes || before.ageGroup !== slip.ageGroup) results.updated++;
        else results.same++;
        slips.set(key, slip);
      } catch (error) {
        results.wrong.push(RC.cleanText(line, 60) + ' is ' + (WHY[error.message] || WHY.notSlip));
      }
    }
    keep();
    return results;
  }

  const say = (value) => RC.pick(value, settings.languages[0], settings.languages).text;
  function rows() {
    const out = [];
    for (const c of settings.challenges) {
      const all = [...slips.values()].filter((s) => s.challenge === c.id);
      if (!all.length) continue;
      const sum = (list, name) => ({ name, slips: list.length, complete: list.filter((s) => (c.unit === 'minutes' ? s.minutes : s.books) >= c.goal).length, books: list.reduce((n, s) => n + s.books, 0), minutes: list.reduce((n, s) => n + s.minutes, 0) });
      out.push({ title: say(c.title), total: sum(all, 'All ages'), ages: [...settings.ageGroups, { id: 'none', name: 'Not given' }].map((a) => sum(all.filter((s) => s.ageGroup === a.id), say(a.name))).filter((r) => r.slips) });
    }
    return out;
  }

  function spreadsheet() {
    const lines = [['Challenge', 'Age group', 'Slips', 'Completed', 'Books', 'Minutes']];
    for (const c of rows()) for (const r of [...c.ages, c.total]) lines.push([c.title, r.name, r.slips, r.complete, r.books, r.minutes]);
    RC.saveFile('reading-totals-' + RC.today() + '.csv', 'text/csv', '\ufeff' + lines.map((line) => line.map(RC.csvCell).join(',')).join('\r\n') + '\r\n');
  }

  function draw(results) {
    const table = rows();
    RC.replace(document.getElementById('app'),
      h('header', { class: 'top' }, h('div', { class: 'bar' }, h('p', { class: 'site' }, h('strong', {}, 'Count reading slips'), h('span', {}, say(settings.libraryName))))),
      h('main', { id: 'main', class: 'page' },
        h('h1', { tabindex: '-1' }, 'Count slips'),
        warning && h('p', { class: 'notice warn', role: 'alert' }, warning),
        h('p', {}, 'Scan slips with a barcode scanner that reads QR codes, or paste the codes, one to a line. A slip that comes back with new numbers replaces the old one, so nobody is counted twice.'),
        h('form', { class: 'card', id: 'slip-form', onsubmit: (event) => {
          event.preventDefault();
          const box = document.getElementById('codes');
          if (!box.value.trim()) return;
          const result = count(box.value);
          draw(result);
          const again = document.getElementById('codes');
          again.value = '';
          again.focus();
          RC.say(result.added + ' new, ' + result.updated + ' updated, ' + result.same + ' already counted, ' + result.wrong.length + ' not accepted.');
        } },
        h('div', { class: 'field' }, h('label', { for: 'codes' }, 'Slip codes'), h('textarea', { id: 'codes', rows: 3, autocomplete: 'off', maxlength: 200000, onkeydown: (event) => {
          // Scanners press Enter after each code, so count straight away.
          if (event.key === 'Enter' && !event.shiftKey) {
            event.preventDefault();
            document.getElementById('slip-form').requestSubmit();
          }
        } })),
        h('div', { class: 'actions' }, h('button', { type: 'submit', class: 'main', id: 'count' }, 'Count')),
        results && results.wrong.length > 0 && h('div', { class: 'notice warn' }, h('p', {}, 'Not accepted:'), h('ul', { class: 'problems' }, results.wrong.slice(0, 20).map((w) => h('li', {}, w))))),
        h('section', {}, h('h2', {}, 'Totals'),
          table.length ? table.map((c) => h('div', { class: 'scroll', tabindex: '0', role: 'region', 'aria-label': c.title }, h('table', {},
            h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, c.title), ['Slips', 'Completed', 'Books', 'Minutes'].map((name) => h('th', { scope: 'col', class: 'number' }, name)))),
            h('tbody', {}, [...c.ages, c.total].map((r) => h('tr', {}, h('th', { scope: 'row' }, r.name), [r.slips, r.complete, r.books, r.minutes].map((n) => h('td', { class: 'number' }, n.toLocaleString('en-AU'))))))))) : h('p', {}, 'No slips counted yet.')),
        h('section', {}, h('h2', {}, 'Keep the count safe'),
          h('p', {}, 'The count is kept in this browser on this computer. Slips hold no names, but a small group can still give someone away: one teenager at one branch is one person.'),
          h('div', { class: 'actions' },
            h('button', { type: 'button', id: 'tally-csv', disabled: !table.length, onclick: spreadsheet }, 'Save totals as a spreadsheet'),
            h('button', { type: 'button', id: 'tally-save', disabled: !slips.size, onclick: () => RC.saveFile('reading-slips-' + RC.today() + '.json', 'application/json', pack()) }, 'Save the count to a file'),
            h('button', { type: 'button', id: 'tally-open', onclick: () => RC.openFile('.json,application/json', 20000000, (text) => {
              let found;
              try {
                found = read(JSON.parse(text));
              } catch {
                RC.dialog({ title: 'That file can\'t be used', body: h('p', {}, 'It isn\'t a count saved from this page, or it is damaged.'), cancel: 'Close' });
                return;
              }
              slips = new Map([...load(), ...found]);
              keep();
              draw();
              RC.say(found.size + ' slips added from the file.');
            }) }, 'Add a count from a file'),
            h('button', { type: 'button', class: 'danger', id: 'tally-erase', disabled: !slips.size, onclick: () => RC.dialog({
              title: 'Erase the whole count?', body: h('p', {}, 'All ' + slips.size + ' slips are removed from this computer.'), submit: 'Erase', cancel: 'Cancel', danger: true,
              onsubmit: () => {
                slips = new Map();
                localStorage.removeItem(KEY);
                draw();
              },
            }) }, 'Erase the count')))));
  }
  draw();
})();
