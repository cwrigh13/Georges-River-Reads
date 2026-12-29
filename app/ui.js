// Shared page-building helpers. Text always goes in as text, never as HTML, so nothing a
// reader types and nothing in an imported file can become part of the page's code.
(function (root) {
  'use strict';
  const RC = (root.RC = root.RC || {});
  const SVG = 'http://www.w3.org/2000/svg';
  const ALLOWED = /^(?:id|class|type|name|for|role|lang|dir|tabindex|value|max|min|step|maxlength|rows|cols|placeholder|autocomplete|inputmode|accept|src|alt|width|height|scope|open|list|label|selected|target|rel|download|title|aria-[a-z]+|data-[a-z-]+)$/;

  function add(parent, children) {
    for (const child of children.flat(Infinity)) {
      if (child === null || child === undefined || child === false || child === '') continue;
      parent.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return parent;
  }

  // h('button', { class: 'main', onclick: save }, 'Save')
  function h(tag, props, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (/^on[a-z]+$/.test(key) && typeof value === 'function') {
        element.addEventListener(key.slice(2), value);
      } else if (key === 'href') {
        // Within this site, or an ordinary web link. Anything else is dropped.
        const link = /^(?:#|[a-z]+\.html$|docs\/)/.test(value) ? value : RC.cleanLink(value);
        if (link) element.setAttribute('href', link);
      } else if (key === 'checked' || key === 'disabled' || key === 'required' || key === 'multiple' || key === 'autofocus') {
        element[key] = true;
      } else if (ALLOWED.test(key)) {
        element.setAttribute(key, value === true ? '' : value);
      } else {
        throw new Error('Not an allowed attribute: ' + key);
      }
    }
    return add(element, children);
  }

  function outsideLink(address, ...children) {
    return h('a', { href: address, target: '_blank', rel: 'noopener noreferrer' }, ...children);
  }

  // Swap what's on the page without losing the keyboard's place.
  function replace(target, ...children) {
    const active = document.activeElement;
    const focused = active && target.contains(active) ? active.id : '';
    target.replaceChildren();
    add(target, children);
    if (focused) {
      const again = document.getElementById(focused);
      if (again) again.focus({ preventScroll: true });
    }
  }

  function say(message) {
    const region = document.getElementById('status');
    region.textContent = '';
    setTimeout(() => {
      region.textContent = message;
      clearTimeout(say.timer);
      say.timer = setTimeout(() => (region.textContent = ''), 6000);
    }, 50);
  }

  // Which button was last used, so the keyboard can go back to it. Safari doesn't focus a
  // button when it is clicked, so document.activeElement isn't enough.
  let pressed = '';
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element && event.target.closest('button');
    if (button && !button.closest('dialog')) pressed = button.id;
  }, true);

  // The browser's own dialog keeps the keyboard inside it and closes on Escape.
  // onsubmit returns false to stay open.
  function dialog({ title, body, submit, cancel, danger, onsubmit, onclose, extra }) {
    const opener = pressed;
    const form = h('form', {
      onsubmit: (event) => {
        event.preventDefault();
        if (!onsubmit || onsubmit(form) !== false) box.close('done');
      },
    },
    h('h2', { id: 'dialog-title', tabindex: '-1' }, title),
    body,
    h('div', { class: 'actions' },
      submit && h('button', { type: 'submit', class: danger ? 'danger' : 'main', id: 'dialog-submit' }, submit),
      cancel && h('button', { type: 'button', id: 'dialog-cancel', onclick: () => box.close('cancel') }, cancel),
      extra));
    const box = h('dialog', {
      'aria-labelledby': 'dialog-title',
      onclose: () => {
        box.remove();
        const back = opener && document.getElementById(opener);
        if (back) back.focus();
        else {
          const main = document.querySelector('main h1');
          if (main) main.focus();
        }
        if (onclose) onclose(box.returnValue);
      },
    }, form);
    document.body.append(box);
    box.showModal();
    const first = form.querySelector('[autofocus]') || form.querySelector('#dialog-title');
    first.focus();
    return box;
  }

  // Dialogs follow one another, never sit on top of each other.
  function afterDialog(act) {
    const box = document.querySelector('dialog');
    if (box) box.addEventListener('close', act, { once: true });
    else act();
  }

  function saveFile(name, type, text) {
    const address = URL.createObjectURL(new Blob([text], { type }));
    const link = document.createElement('a');
    link.setAttribute('href', address);
    link.setAttribute('download', name);
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(address), 10000);
  }

  function openFile(accept, max, onText) {
    const input = h('input', { type: 'file', accept, class: 'hidden', 'aria-hidden': 'true', tabindex: '-1' });
    const finish = () => input.remove();
    input.addEventListener('cancel', finish);
    input.addEventListener('change', async () => {
      const file = input.files[0];
      finish();
      if (!file) return;
      onText(file.size > max ? null : await file.text());
    });
    document.body.append(input);
    input.click();
  }

  function qrPicture(text, label) {
    const grid = RC.qr(text);
    const size = grid.length + 8;
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 ' + size + ' ' + size);
    svg.setAttribute('class', 'qr');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', label);
    const path = document.createElementNS(SVG, 'path');
    let d = '';
    grid.forEach((row, y) => row.forEach((dark, x) => dark && (d += 'M' + (x + 4) + ' ' + (y + 4) + 'h1v1h-1z')));
    path.setAttribute('d', d);
    svg.append(path);
    return svg;
  }

  const ICONS = {
    home: 'M3 5.5C5.5 4 9 4 12 6c3-2 6.5-2 9-.5V19c-2.5-1.5-6-1.5-9 .5-3-2-6.5-2-9-.5zM12 6v13.5',
    challenges: 'M5 21V4m0 1h13l-3 4 3 4H5',
    badges: 'M12 3a6 6 0 1 0 0 12 6 6 0 0 0 0-12zm-3.5 11L7 21l5-2.5L17 21l-1.5-7',
    discover: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13zm5 11.5L21 21',
    more: 'M4 7h16M4 12h16M4 17h16',
  };
  function icon(name) {
    const svg = document.createElementNS(SVG, 'svg');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('class', 'icon');
    svg.setAttribute('aria-hidden', 'true');
    const path = document.createElementNS(SVG, 'path');
    path.setAttribute('d', ICONS[name]);
    svg.append(path);
    return svg;
  }

  function paint(settings) {
    const colours = RC.palette(settings.colour, settings.highlight);
    const style = document.documentElement.style;
    style.setProperty('--main', colours.main);
    style.setProperty('--deep', colours.deep);
    style.setProperty('--tint', colours.tint);
    style.setProperty('--line', colours.line);
    style.setProperty('--highlight', colours.highlight);
    style.setProperty('--on-highlight', colours.onHighlight);
  }

  Object.assign(RC, { h, outsideLink, replace, say, dialog, afterDialog, saveFile, openFile, qrPicture, icon, paint });
})(globalThis);

// "Skip to content" moves the keyboard without changing the address, which picks the page.
document.getElementById('skip').addEventListener('click', (event) => {
  event.preventDefault();
  const heading = document.querySelector('main h1');
  if (heading) heading.focus();
});
