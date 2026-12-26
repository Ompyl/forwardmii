// Small things every page needs: buttons, pictograms, messages, menus, questions, and files coming in and going out
import { W } from './core/index.js';
import { tip } from './keys.js';

export const t = W.t;
export const $ = id => document.getElementById(id);
export const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const number = (v, digits = 2) => (+v).toLocaleString(W.locale(), { maximumFractionDigits: digits, useGrouping: false });
export const parse = s => {
  const v = parseFloat(
    String(s)
      .replace(',', '.')
      .replace(/[^\d.+-]/g, ''),
  );
  return Number.isFinite(v) ? v : null;
};

// ---------- pictograms: drawn with a round pen on 24 x 24 ----------
const PEN = {
  back: 'M20 12H5M11 5.5L4.5 12l6.5 6.5',
  next: 'M4 12h15M13 5.5l6.5 6.5-6.5 6.5',
  undo: 'M8.5 4.5L4 9l4.5 4.5M4.5 9H14a5.5 5.5 0 0 1 0 11H9',
  redo: 'M15.5 4.5L20 9l-4.5 4.5M19.5 9H10a5.5 5.5 0 0 0 0 11h5',
  copy: 'M9 9h11v11H9zM15.5 5.5V4H4v11.5h1.5',
  paste: 'M8.5 5H5v16h14V5h-3.5M9 3h6v4H9zM12 10.5v6.5M9 14.2l3 3 3-3',
  swap: 'M4 8h15M15 3.8L19.2 8 15 12.2M20 16.5H5M9 12.3l-4.2 4.2L9 20.7',
  save: 'M12 3.5v11.5M7 10.5l5 5 5-5M4 20.5h16',
  close: 'M6 6l12 12M18 6L6 18',
  plus: 'M12 4.5v15M4.5 12h15',
  open: 'M3 19V5h6.5l2 2.8H21V19z',
  home: 'M4 11.5L12 4.5l8 7M6.5 10v9.5h11V10',
  again: 'M19.5 12a7.5 7.5 0 1 1-2.5-5.6M17.5 2.5v4.3h-4.3',
  in: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5L20.5 20.5M10.5 7.5v6M7.5 10.5h6',
  out: 'M10.5 4a6.5 6.5 0 1 0 0 13 6.5 6.5 0 0 0 0-13M15.5 15.5L20.5 20.5M7.5 10.5h6',
  left: 'M14.5 6L8.5 12l6 6',
  right: 'M9.5 6l6 6-6 6',
  up: 'M12 19.5V5M5.5 11.5L12 5l6.5 6.5',
  down: 'M12 4.5V19M5.5 12.5L12 19l6.5-6.5',
  jump: 'M4 14v-2a5 5 0 0 1 5-5h11M16 3l4 4-4 4M4 20h16',
  wand: 'M4 20L14.5 9.5M17.5 3v4M15.5 5h4M20 11v3M18.5 12.5h3M9.5 3.5v3M8 5h3',
  image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.5-2.5L20 17M15.5 9h.1',
  text: 'M5 7.5V5h14v2.5M12 5v14M9 19h6',
  colour: 'M12 3.5S5.5 10.5 5.5 14.7a6.5 6.5 0 0 0 13 0C18.500 10.5 12 3.500 12 3.500z',
  group: 'M3.5 18.5v-13h6l2 2.5h9v10.5z',
  frame: 'M4.5 4.5h15v15h-15z',
  bin: 'M4.5 7h15M9.5 7V4h5v3M6.5 7l1 13.5h9l1-13.5M10.5 11v5.5M13.5 11v5.5',
  eye: 'M2.5 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400',
  blind: 'M2.5 9.5S6 15.500 12 15.500s9.500-6 9.500-6M6 14l-2 3M12 15.500V19M18 14l2 3',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  clock: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17M12 7.500V12l3.200 2',
  keys: 'M3 6.500h18v11H3zM6.500 10h.1M10 10h.1M13.500 10h.1M17 10h.1M8 14h8',
  gear: 'M4 7h7M17 7h3M4 17h3M13 17h7M14 4.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400M10 14.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400',
  layers: 'M12 3.500L21 8l-9 4.500L3 8zM3.500 12.500L12 17l8.500-4.500M3.500 16.500L12 21l8.500-4.500',
  note: 'M9 17.500V5l11-2v12.500M9 17.500a2.700 2.700 0 1 1-5.400 0 2.700 2.700 0 0 1 5.400 0M20 15.500a2.700 2.700 0 1 1-5.400 0 2.700 2.700 0 0 1 5.400 0',
  pause: 'M8.5 5v14M15.5 5v14',
  play: 'M7 4.500l12 7.500-12 7.500z',
  id: 'M9.500 3.500L7.500 20.500M16.500 3.500l-2 17M4.500 8.500h16M3.500 15.500h16',
  view: 'M3 5h18v12H3zM8.500 20.500h7',
  middle: 'M12 3v18M3 12h18M7 7h10v10H7z',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  mirror: 'M12 3v18M9 7L3.500 17H9zM15 7l5.500 10H15z',
  mirror2: 'M3 12h18M7 9L17 3.500V9zM7 15l10 5.500V15z',
  lock: 'M6 11h12v9H6zM8.500 11V8a3.500 3.500 0 0 1 7 0v3',
  help: 'M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500v.1',
  magnet: 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4',
  // movements
  fade: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 4v16M15 5v14M18 7v10',
  flyright: 'M3 12h11M10 8l4 4-4 4M20 4.500v15',
  flyleft: 'M21 12H10M14 8l-4 4 4 4M4 4.500v15',
  flyup: 'M12 21V10M8 14l4-4 4 4M4.500 4h15',
  flydown: 'M12 3v11M8 10l4 4 4-4M4.500 20h15',
  zoom: 'M9 9L4 4M4 8V4h4M15 9l5-5M16 4h4v4M9 15l-5 5M4 16v4h4M15 15l5 5M16 20h4v-4M10.500 10.500h3v3h-3z',
  bounce: 'M3 5c3 0 4 14 5 14s1.500-8 4-8 3 8 4 8 1-4 2.500-4S20 19 21 19',
  spin: 'M19.500 12a7.500 7.500 0 1 1-2.500-5.600M17.500 2.500v4.300h-4.300',
  float: 'M12 3.500v17M8.500 7L12 3.500 15.500 7M8.500 17l3.500 3.500 3.500-3.500',
  side: 'M3.500 12h17M7 8.500L3.500 12 7 15.500M17 8.500l3.500 3.500-3.500 3.500',
  pulse: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17',
  sway: 'M4 14.500a9 9 0 0 1 16 0M4 9.500v5h5M20 9.500v5h-5',
  blink:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  slide: 'M4 5h16v14H4zM7.500 12h8M12.500 9l3 3-3 3',
  across: 'M2.500 12h19M17.500 8l4 4-4 4M7 7v10M11 9v6',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  wave: 'M2.500 12c2.400-6 4.700-6 7 0s4.700 6 7 0 3.500-5 5-2',
  show: 'M4 18h6V7h10',
};
export const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${PEN[n] ?? PEN.frame}"/></svg>`;
// The outline of a channel in the Wii Menu, and of the picture after clicking it
export const rim =
  '<svg class="rim" viewBox="0 0 175.2 96" preserveAspectRatio="none" aria-hidden="true"><use href="#cell-line"/></svg>';
export const rimTv =
  '<svg class="rim" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><use href="#tube-line"/></svg>';

// ---------- buttons ----------
// act: what a click does (see the acts of each page). Its shortcut is added to the hint by itself
const data = o =>
  Object.entries(o)
    .map(([k, v]) => (v === undefined || v === null || v === false ? '' : ` data-${k}="${esc(v)}"`))
    .join('');
const rest = (cls, off, pressed) =>
  `${cls ? ` class="${cls}"` : ''}${off ? ' disabled' : ''}${pressed === undefined ? '' : ` aria-pressed="${!!pressed}"`}`;
export const button = (act, text, { pen, cls = '', off, pressed, title, ...o } = {}) => {
  const hint = [title, tip(act, o)].filter(Boolean).join(' ');
  return `<button type="button" data-act="${act}"${data(o)}${rest(cls, off, pressed)}${hint ? ` title="${esc(hint)}"` : ''}>${pen ? ic(pen) : ''}${text}</button>`;
};
export const round = (act, pen, label, { cls = '', off, pressed, ...o } = {}) =>
  `<button type="button" data-act="${act}"${data(o)}${rest(`ib${cls ? ' ' + cls : ''}`, off, pressed)} title="${esc([label, tip(act, o)].filter(Boolean).join(' '))}" aria-label="${esc(label)}">${ic(pen)}</button>`;
export const choice = (act, title, text = '', { pic, pen, ...o } = {}) =>
  `<button type="button" class="choice" data-act="${act}"${data(o)}>${pic ? `<i class="${pic}"></i>` : ''}${pen ? `<i class="drawn">${ic(pen)}</i>` : ''}<span><b>${title}</b>${text ? `<small>${text}</small>` : ''}</span></button>`;
// One of a few possibilities next to each other
export const seg = (name, label, list, now) =>
  `<div class="seg" role="radiogroup" aria-label="${esc(label)}">${list
    .map(
      ([v, text, pen]) =>
        `<label class="${String(v) === String(now) ? 'on' : ''}"${pen ? ` title="${esc(text)}"` : ''}><input type="radio" name="${name}" data-in="${name}" value="${esc(v)}"${String(v) === String(now) ? ' checked' : ''}${pen ? ` aria-label="${esc(text)}"` : ''}>${pen ? ic(pen) : text}</label>`,
    )
    .join('')}</div>`;
export const check = (name, text, on, o = {}) =>
  `<label class="tick"><input type="checkbox" data-in="${name}"${data(o)}${on ? ' checked' : ''}><span>${text}</span></label>`;
export const field = (name, label, value, more = '') =>
  `<label class="line"><span>${label}</span><input type="text" data-in="${name}" value="${esc(value)}" spellcheck="false" autocomplete="off" ${more}></label>`;
export const code = s => `<code>${esc(s)}</code>`;
// A slider with its number next to it. Both have the same name
export const slider = (name, label, value, min, max, step, unit = '', o = {}) => {
  const v = Math.max(min, Math.min(max, value));
  return `<div class="slide"><span>${label}</span><input type="range" data-in="${name}"${data(o)} min="${min}" max="${max}" step="${step}" value="${v}" style="--v:${(v - min) / (max - min || 1)}" aria-label="${esc(label)}"><label><input type="text" inputmode="decimal" data-in="${name}"${data(o)} data-typed="1" value="${number(value, step < 0.1 ? 2 : step < 1 ? 1 : 0)}" aria-label="${esc(label)}"><small>${unit}</small></label></div>`;
};

// ---------- messages, menus and questions ----------
let sayTimer = 0;
export function say(text, ms = 4500) {
  $('say').textContent = text;
  clearTimeout(sayTimer);
  if (text && ms) sayTimer = setTimeout(() => ($('say').textContent = ''), ms);
}
let last = [innerWidth / 2, innerHeight / 2];
for (const n of ['pointermove', 'pointerdown'])
  addEventListener(n, e => (last = [e.clientX, e.clientY]), { passive: true, capture: true });
// items: [pictogram, text, action, off, shortcut]
export function menu(items, at = last, title = '') {
  $('menu')?.remove();
  const before = document.activeElement,
    m = document.createElement('div');
  m.id = 'menu';
  m.popover = 'auto';
  m.setAttribute('role', 'menu');
  if (title) {
    const p = document.createElement('p');
    p.textContent = title;
    m.append(p);
  }
  for (const [pen, text, act, off, key] of items.filter(Boolean)) {
    const b = document.createElement('button');
    b.type = 'button';
    b.role = 'menuitem';
    b.innerHTML = `${ic(pen)}<span>${esc(text)}</span>${key ? `<kbd>${esc(key)}</kbd>` : ''}`;
    b.disabled = !!off;
    b.onclick = () => {
      m.hidePopover();
      act();
    };
    m.append(b);
  }
  const L = [...m.querySelectorAll('button:enabled')];
  m.onkeydown = e => {
    const d = { ArrowDown: 1, ArrowUp: -1 }[e.key];
    if (!d) return;
    e.preventDefault();
    L[(L.indexOf(document.activeElement) + d + L.length) % L.length]?.focus();
  };
  m.oncontextmenu = e => e.preventDefault();
  m.ontoggle = e => {
    if (e.newState !== 'closed') return;
    if (m.contains(document.activeElement) || document.activeElement === document.body) before?.focus?.({ preventScroll: true });
    m.remove();
  };
  document.body.append(m);
  m.showPopover();
  const r = m.getBoundingClientRect();
  m.style.left = Math.max(8, Math.min(at[0], innerWidth - r.width - 8)) + 'px';
  m.style.top = Math.max(8, Math.min(at[1], innerHeight - r.height - 8)) + 'px';
  L[0]?.focus({ preventScroll: true });
}
// Asks something. options: [value, title, explanation, pictogram]. Gives back the value, or null if nothing was chosen
export function ask(title, text, options, cancel = t`Cancel`) {
  return new Promise(done => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    d.innerHTML = `<h1 tabindex="-1">${esc(title)}</h1>${text ? `<p class="soft">${esc(text)}</p>` : ''}<div class="choices small">${options
      .map(([, a, b, pen], i) => choice('', esc(a), b ? esc(b) : '', { k: i, pen }))
      .join('')}</div><div class="tools"><button type="button" data-k="-1">${esc(cancel)}</button></div>`;
    d.onclick = e => {
      const b = e.target.closest('button');
      if (!b && e.target !== d) return;
      d.returnValue = b ? b.dataset.k : '-1';
      d.close();
    };
    d.onclose = () => {
      d.remove();
      done(options[d.returnValue]?.[0] ?? null);
    };
    d.returnValue = '-1';
    document.body.append(d);
    d.showModal();
    d.querySelector('.choice')?.focus();
  });
}

// ---------- files ----------
export function download(name, body) {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(body instanceof Blob ? body : new Blob([body]));
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 60000);
}
export const cleanName = s =>
  s
    .replace(/[\\/:*?"<>|]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
// Opens the browser's file window
export function choose(accept, many = false) {
  return new Promise(done => {
    const i = $('file');
    i.accept = accept;
    i.multiple = many;
    i.value = '';
    i.onchange = () => done([...i.files]);
    i.oncancel = () => done([]);
    i.click();
  });
}
export const WADS = '.wad,.bnr,.app';
export const PICTURES = 'image/*';
export const SOUNDS = 'audio/*,.bns,.wad,.bnr,.app';
export const kindOf = f =>
  /\.(wad|bnr|app)$/i.test(f.name)
    ? 'wad'
    : f.type.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|svg)$/i.test(f.name)
      ? 'picture'
      : f.type.startsWith('audio/') || /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|bns|weba)$/i.test(f.name)
        ? 'sound'
        : /\.(ttf|otf|woff2?)$/i.test(f.name)
          ? 'font'
          : null;

// ---------- pictures ----------
export function toCanvas(rgba, w, h) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  c.getContext('2d').putImageData(
    new ImageData(new Uint8ClampedArray(rgba.buffer ?? rgba, rgba.byteOffset ?? 0, w * h * 4), w, h),
    0,
    0,
  );
  return c;
}
export async function readPicture(file) {
  let b;
  try {
    if (/svg/.test(file.type)) {
      b = new Image();
      b.src = URL.createObjectURL(file);
      await b.decode();
      URL.revokeObjectURL(b.src);
    } else b = await createImageBitmap(file);
  } catch {
    throw new Error(t`The browser cannot read this picture.`);
  }
  const w = b.width || 512,
    h = b.height || 512,
    k = Math.min(1, 1024 / Math.max(w, h)),
    c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(w * k));
  c.height = Math.max(1, Math.round(h * k));
  const g = c.getContext('2d');
  g.imageSmoothingQuality = 'high';
  g.drawImage(b, 0, 0, c.width, c.height);
  return { rgba: new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer), w: c.width, h: c.height };
}
export const png = T =>
  new Promise((ok, no) => toCanvas(T.rgba, T.w, T.h).toBlob(b => (b ? ok(b) : no(new Error('PNG'))), 'image/png'));

// ---------- settings that stay ----------
export const store = {
  get(k, d) {
    try {
      return localStorage.getItem('forwardmii.' + k) ?? d;
    } catch {
      return d;
    }
  },
  set(k, v) {
    try {
      localStorage.setItem('forwardmii.' + k, v);
    } catch {
      /* private window */
    }
  },
};
