// The form staff use to write settings.js. It never sends anything anywhere: the button
// saves a file, and a person puts that file on the website.
(function () {
  'use strict';
  const { h } = RC;
  const start = RC.checkSettings(window.READING_SETTINGS);
  const draft = start.settings || RC.checkSettings({}).settings;
  RC.paint(draft);
  let changed = false;
  let serial = 0;
  const touch = () => (changed = true);

  function field(spec, holder) {
    const id = 'f' + ++serial;
    const value = holder[spec.key];
    const set = (next) => {
      holder[spec.key] = next;
      touch();
    };
    const describe = spec.help ? id + '-help' : null;
    const help = spec.help && h('p', { class: 'help', id: describe }, spec.help);
    const wrap = (input) => h('div', { class: 'field' }, h('label', { for: id }, spec.label + (spec.required ? ' (needed)' : '')), help, input);
    const simple = (props) => wrap(h('input', { id, value, 'aria-describedby': describe, autocomplete: 'off', oninput: (e) => set(e.target.value.trim()), ...props }));

    switch (spec.type) {
      case 'words': {
        const get = (code) => (typeof value === 'object' && value ? value[code] || '' : code === draft.languages[0] ? value || '' : '');
        const codes = Object.keys(RC.languages).filter((code) => draft.languages.includes(code));
        const texts = Object.fromEntries(codes.map((code) => [code, get(code)]));
        // Words saved for a language that is switched off now are kept, not thrown away.
        const others = typeof value === 'object' && value ? Object.fromEntries(Object.entries(value).filter(([code]) => !codes.includes(code))) : {};
        return h('fieldset', { class: 'field' }, h('legend', {}, spec.label + (spec.required ? ' (needed)' : '')), help,
          h('div', { class: 'languages-pair' }, codes.map((code) => {
            const props = { id: id + code, lang: RC.languages[code].tag, dir: RC.languages[code].dir, maxlength: spec.max, 'aria-describedby': describe, oninput: (e) => {
              texts[code] = e.target.value;
              const all = { ...others, ...texts };
              for (const key of Object.keys(all)) if (!all[key].trim()) delete all[key];
              set(all);
            } };
            const input = spec.long ? h('textarea', { ...props, rows: 2 }, texts[code]) : h('input', { ...props, value: texts[code] });
            return h('div', {}, h('label', { for: id + code }, RC.languages[code].name), input);
          })));
      }
      case 'colour': return simple({ type: 'color', oninput: (e) => {
        set(e.target.value);
        RC.paint(draft);
      } });
      case 'number': return simple({ type: 'number', min: spec.min, max: spec.max, value: value || '', oninput: (e) => set(e.target.value === '' ? '' : Number(e.target.value)) });
      case 'date': return simple({ type: 'date' });
      case 'yesno': return h('label', { class: 'tick field' }, h('input', { type: 'checkbox', checked: value, onchange: (e) => set(e.target.checked) }), h('span', {}, spec.label));
      case 'choice': return wrap(h('select', { id, onchange: (e) => set(e.target.value) }, spec.options.map(([key, name]) => h('option', { value: key, selected: key === value }, name))));
      case 'age': return wrap(h('select', { id, onchange: (e) => set(e.target.value) }, h('option', { value: '' }, 'Everyone'),
        draft.ageGroups.map((a) => h('option', { value: a.id, selected: a.id === value }, RC.pick(a.name, draft.languages[0], draft.languages).text || a.id))));
      case 'languages': return h('fieldset', { class: 'field' }, h('legend', {}, spec.label + ' (needed)'), help,
        Object.keys(RC.languages).map((code) => h('label', { class: 'tick' }, h('input', { type: 'checkbox', checked: value.includes(code), onchange: (e) => {
          set(e.target.checked ? [...draft.languages, code] : draft.languages.filter((c) => c !== code));
          draw();
        } }), h('span', { lang: RC.languages[code].tag }, RC.languages[code].name))));
      default: return simple({ maxlength: spec.max || (spec.type === 'id' ? 30 : 500) });
    }
  }

  function blank(spec) {
    const item = {};
    for (const part of spec.fields) item[part.key] = part.type === 'choice' ? part.options[0][0] : part.fallback || '';
    return item;
  }

  const openEntries = new WeakSet();
  function list(spec) {
    const items = draft[spec.key];
    const name = (item) => RC.pick(item.title || item.name || '', draft.languages[0], draft.languages).text || 'New ' + spec.one;
    const move = (from, to) => {
      items.splice(to, 0, items.splice(from, 1)[0]);
      touch();
      draw();
    };
    return h('div', {},
      spec.help && h('p', { class: 'help' }, spec.help),
      items.map((item, i) => h('details', { class: 'entry', open: openEntries.has(item), ontoggle: (e) => (e.target.open ? openEntries.add(item) : openEntries.delete(item)) },
        h('summary', {}, name(item)),
        spec.fields.map((part) => field(part, item)),
        h('div', { class: 'actions' },
          i > 0 && h('button', { type: 'button', id: spec.key + '-up-' + i, 'aria-label': 'Move ' + name(item) + ' up', onclick: () => move(i, i - 1) }, 'Move up'),
          i < items.length - 1 && h('button', { type: 'button', id: spec.key + '-down-' + i, 'aria-label': 'Move ' + name(item) + ' down', onclick: () => move(i, i + 1) }, 'Move down'),
          h('button', { type: 'button', class: 'danger', id: spec.key + '-remove-' + i, 'aria-label': 'Remove ' + name(item), onclick: () => {
            items.splice(i, 1);
            touch();
            draw();
            document.getElementById(spec.key + '-add').focus();
          } }, 'Remove')))),
      items.length < spec.max && h('p', { class: 'actions' }, h('button', { type: 'button', id: spec.key + '-add', onclick: () => {
        const item = blank(spec);
        items.push(item);
        openEntries.add(item);
        touch();
        draw();
        const added = [...document.querySelectorAll('#section-' + spec.key + ' details')].pop();
        added.querySelector('input, textarea').focus();
      } }, 'Add ' + (/^[aeiou]/.test(spec.one) ? 'an ' : 'a ') + spec.one)));
  }

  function save() {
    const result = RC.checkSettings(JSON.parse(JSON.stringify(draft)));
    const box = document.getElementById('problems');
    if (result.problems.length) {
      RC.replace(box, h('div', { class: 'notice warn' }, h('h2', { tabindex: '-1', id: 'problems-title' }, 'Fix these first'),
        h('ul', { class: 'problems' }, result.problems.map((p) => h('li', {}, p)))));
      document.getElementById('problems-title').focus();
      return;
    }
    RC.saveFile('settings.js', 'text/javascript', RC.settingsFile(result.settings));
    changed = false;
    RC.replace(box, h('div', { class: 'notice' }, h('h2', { tabindex: '-1', id: 'problems-title' }, 'settings.js is in your downloads'),
      h('p', {}, 'Now replace the settings.js file on your website with it. The file must be called exactly settings.js. If the browser named it something like settings (1).js, rename it first. Then open the reading challenge and reload the page.')));
    document.getElementById('problems-title').focus();
  }

  function posters() {
    const input = document.getElementById('site-address');
    const site = RC.cleanLink(input.value);
    if (!site) {
      input.setCustomValidity('Use the full web address, starting with https://');
      input.addEventListener('input', () => input.setCustomValidity(''), { once: true });
      input.reportValidity();
      return;
    }
    const base = site.split(/[?#]/)[0];
    const result = RC.checkSettings(JSON.parse(JSON.stringify(draft))).settings;
    const say = (value) => RC.pick(value, result.languages[0], result.languages).text;
    RC.replace(document.getElementById('posters'), result.branches.length ? result.branches.map((branch) => h('article', { class: 'poster' },
      h('h2', {}, say(branch.name)),
      h('p', { class: 'lead' }, say(result.challengeName)),
      RC.qrPicture(base + '#/stamp/' + branch.code, 'QR code for ' + say(branch.name)),
      h('p', {}, 'Scan to collect your stamp, or type this code:'),
      h('p', { class: 'code' }, h('strong', {}, branch.code)))) : h('p', {}, 'Add a branch first.'));
    RC.say(result.branches.length + ' posters ready below.');
  }

  function printPosters() {
    posters();
    if (!document.querySelector('#posters .poster')) return;
    document.body.classList.add('posters-only');
    window.print();
    document.body.classList.remove('posters-only');
  }

  function draw() {
    const groups = [];
    for (const spec of RC.SCHEMA) {
      if (spec.group) groups.push({ name: spec.group, specs: [] });
      else groups[groups.length - 1].specs.push(spec);
    }
    serial = 0;
    const address = document.getElementById('site-address');
    const site = address ? address.value : location.protocol === 'file:' ? '' : location.href.replace(/setup\.html.*$/, '');
    RC.replace(document.getElementById('app'),
      h('header', { class: 'top' }, h('div', { class: 'bar' }, h('p', { class: 'site' }, h('strong', {}, 'Set up your reading challenge'), h('span', {}, RC.product.name)))),
      h('main', { id: 'main', class: 'page' },
        h('h1', { tabindex: '-1' }, 'Set up'),
        h('p', { class: 'lead' }, 'Fill this in, save the settings file, and put that file on your website. Nothing changes for readers until you do.'),
        h('p', {}, 'Nothing you type here is sent anywhere. Closing the page loses changes you haven\'t saved.'),
        !start.settings && h('p', { class: 'notice warn' }, 'The settings.js file on this site can\'t be read, so this form starts empty.'),
        start.problems.length > 0 && start.settings && h('div', { class: 'notice warn' }, h('p', {}, 'The settings.js on this site has mistakes. Readers see the site without these parts:'), h('ul', { class: 'problems' }, start.problems.map((p) => h('li', {}, p)))),
        groups.map((group) => h('section', { class: 'card', id: 'section-' + group.specs[0].key }, h('h2', {}, group.name),
          group.specs.map((spec) => (spec.type === 'list' ? list(spec) : field(spec, draft))))),
        h('div', { id: 'problems' }),
        h('p', {}, h('button', { type: 'button', class: 'main big', id: 'save-settings', onclick: save }, 'Save settings file')),
        h('section', { class: 'card' }, h('h2', {}, 'Branch posters'),
          h('p', {}, 'Each poster has a QR code that opens your reading challenge and collects that branch\'s stamp. The phone\'s own camera reads it. The code is made on this computer.'),
          h('div', { class: 'field' }, h('label', { for: 'site-address' }, 'Web address of your reading challenge'), h('input', { id: 'site-address', type: 'url', inputmode: 'url', maxlength: 300, value: site, autocomplete: 'off' })),
          h('div', { class: 'actions' }, h('button', { type: 'button', id: 'show-posters', onclick: posters }, 'Show posters'), h('button', { type: 'button', id: 'print-posters', onclick: printPosters }, 'Print posters'))),
        h('div', { id: 'posters', class: 'posters' })));
  }

  window.addEventListener('beforeunload', (event) => {
    if (changed) event.preventDefault();
  });
  draw();
})();
