// Small things the editor needs: fields, questions, files coming in and going out. Pictograms, menus and messages are those of the page
import { tip } from './keys.js';

export const W = globalThis.W;
export const t = W.t;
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
Object.assign(W.pens, {
  colour: 'M12 3.5S5.5 10.5 5.5 14.7a6.5 6.5 0 0 0 13 0C18.500 10.5 12 3.500 12 3.500z',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  clock: 'M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17M12 7.500V12l3.200 2',
  keys: 'M3 6.500h18v11H3zM6.500 10h.1M10 10h.1M13.500 10h.1M17 10h.1M8 14h8',
  gear: 'M4 7h7M17 7h3M4 17h3M13 17h7M14 4.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400M10 14.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400',
  play: 'M7 4.500l12 7.500-12 7.500z',
  middle: 'M12 3v18M3 12h18M7 7h10v10H7z',
  full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5',
  mirror: 'M12 3v18M9 7L3.500 17H9zM15 7l5.500 10H15z',
  mirror2: 'M3 12h18M7 9L17 3.500V9zM7 15l10 5.500V15z',
  help: 'M9 9a3 3 0 1 1 4.500 2.600c-1 .6-1.500 1.200-1.500 2.400M12 17.500v.1',
  magnet: 'M6 4v8a6 6 0 0 0 12 0V4h-4v8a2 2 0 0 1-4 0V4zM6 8h4M14 8h4',
  fade: 'M12 4a8 8 0 1 0 0 16 8 8 0 0 0 0-16M12 4v16M15 5v14M18 7v10',
  flyright: 'M3 12h11M10 8l4 4-4 4M20 4.500v15',
  flyleft: 'M21 12H10M14 8l-4 4 4 4M4 4.500v15',
  flyup: 'M12 21V10M8 14l4-4 4 4M4.500 4h15',
  flydown: 'M12 3v11M8 10l4 4 4-4M4.500 20h15',
  zoom: 'M9 9L4 4M4 8V4h4M15 9l5-5M16 4h4v4M9 15l-5 5M4 16v4h4M15 15l5 5M16 20h4v-4M10.500 10.500h3v3h-3z',
  bounce: 'M3 5c3 0 4 14 5 14s1.500-8 4-8 3 8 4 8 1-4 2.500-4S20 19 21 19',
  spin: 'M19.500 12a7.500 7.500 0 1 1-2.500-5.600M17.500 2.500v4.300h-4.300',
  side: 'M3.500 12h17M7 8.500L3.500 12 7 15.500M17 8.500l3.500 3.500-3.500 3.500',
  blink:
    'M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8M12 2.500v2M12 19.500v2M2.500 12h2M19.500 12h2M5.300 5.300l1.400 1.400M17.300 17.300l1.400 1.400M5.300 18.700l1.400-1.400M17.300 6.700l1.400-1.400',
  slide: 'M4 5h16v14H4zM7.500 12h8M12.500 9l3 3-3 3',
  across: 'M2.500 12h19M17.500 8l4 4-4 4M7 7v10M11 9v6',
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  wave: 'M2.500 12c2.400-6 4.700-6 7 0s4.700 6 7 0 3.500-5 5-2',
  show: 'M4 18h6V7h10',
});
export const ic = n => W.ic(n);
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
// A slider with its number next to it. Both have the same name
export const slider = (name, label, value, min, max, step, unit = '', o = {}) => {
  const v = Math.max(min, Math.min(max, value));
  return `<div class="slide"><span>${label}</span><input type="range" data-in="${name}"${data(o)} min="${min}" max="${max}" step="${step}" value="${v}" style="--v:${(v - min) / (max - min || 1)}" aria-label="${esc(label)}"><label><input type="text" inputmode="decimal" data-in="${name}"${data(o)} data-typed="1" value="${number(value, step < 0.1 ? 2 : step < 1 ? 1 : 0)}" aria-label="${esc(label)}"><small>${unit}</small></label></div>`;
};

// ---------- messages, menus and questions ----------
export const say = (text, ms) => W.app.stage.say(text, ms);
export const menu = (...a) => W.menu(...a);
// Asks something. options: [value, title, explanation, pictogram]. Gives back the value, or null if nothing was chosen
export function ask(title, text, options, cancel = t`Cancel`) {
  return new Promise(done => {
    const d = document.createElement('dialog');
    d.className = 'ask';
    d.innerHTML = `<h1 tabindex="-1">${esc(title)}</h1>${text ? `<p class="soft">${esc(text)}</p>` : ''}<div class="choices small">${options
      .map(
        ([, a, b, pen], i) =>
          `<button type="button" class="choice" data-k="${i}">${ic(pen)}<span><b>${esc(a)}</b>${b ? `<small>${esc(b)}</small>` : ''}</span></button>`,
      )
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
    const i = document.getElementById('one');
    i.accept = accept;
    i.multiple = many;
    i.value = '';
    i.onchange = () => done([...i.files]);
    i.oncancel = () => done([]);
    i.click();
  });
}
export const PICTURES = 'image/*';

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
