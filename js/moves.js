// Movements in words: the ready-made ones to choose from, what a card is called, and what can be set on it.
// A card itself is explained in motion.js. Everything here only turns one card into another one
import { W } from './core/index.js';
import { EASES, clamp } from './motion.js';
import { t, seg, slider, check, ic, esc } from './ui.js';

const deg = (x, y) => ((Math.atan2(y, x) * 180) / Math.PI + 360) % 360;
const side = (x, y) =>
  ['right', 'upright', 'up', 'upleft', 'left', 'downleft', 'down', 'downright'][Math.round(deg(x, y) / 45) % 8];
const VECTOR = { right: [1, 0], left: [-1, 0], up: [0, 1], down: [0, -1] };

// ---------- ready-made movements ----------
// E: what the maker needs to know: n (frames of this part), out(direction) the way out of the picture, to(channel) where the repeating part begins,
// wide/high: size of the element, low/high ends for drifting across
export const PRESETS = () => ({
  start: [
    ['fade', 'fade', t`Fade in`],
    ['left', 'flyright', t`From the left`],
    ['right', 'flyleft', t`From the right`],
    ['up', 'flydown', t`From above`],
    ['down', 'flyup', t`From below`],
    ['zoom', 'zoom', t`Grow`],
    ['pop', 'pulse', t`Pop up`],
    ['drop', 'bounce', t`Drop and bounce`],
    ['turn', 'spin', t`Spin in`],
  ],
  loop: [
    ['float', 'float', t`Float`],
    ['side', 'side', t`Side to side`],
    ['pulse', 'pulse', t`Pulse`],
    ['sway', 'sway', t`Sway`],
    ['spin', 'spin', t`Spin`],
    ['blink', 'blink', t`Blink`],
    ['across', 'across', t`Drift across`],
    ['slide', 'slide', t`Picture runs through`],
  ],
});
export function preset(id, E) {
  const step = (channel, from, dur, ease, start = 0) => {
    const last = Math.max(1, E.n - 1),
      long = Math.min(dur, last);
    return { [channel]: { type: 'step', from, to: E.to(channel), start: Math.min(start, last - long), dur: long, ease } };
  };
  const often = s => Math.max(1, Math.round(E.n / 60 / s)); // rounds so that one takes about s seconds
  switch (id) {
    case 'fade':
      return step('fade', [0], 40, 'even');
    case 'left':
    case 'right':
    case 'up':
    case 'down':
      return step('move', E.out(id), 50, 'soft');
    case 'zoom':
      return step('scale', [0, 0], 45, 'soft');
    case 'pop':
      return step('scale', [0, 0], 55, 'spring');
    case 'drop':
      return step('move', E.out('up'), 70, 'bounce');
    case 'turn':
      return { ...step('turn', [360], 55, 'soft'), ...step('scale', [0, 0], 55, 'soft') };
    case 'float':
      return { move: { type: 'cycle', amp: [0, E.unit * 10], times: often(3), both: true, ease: 'soft' } };
    case 'side':
      return { move: { type: 'cycle', amp: [E.unit * 20, 0], times: often(3), both: true, ease: 'soft' } };
    case 'pulse':
      return { scale: { type: 'cycle', amp: [0.1, 0.1], times: often(1.5), both: false, ease: 'soft', rest: 1 } };
    case 'sway':
      return { turn: { type: 'cycle', amp: [8], times: often(2.5), both: true, ease: 'soft' } };
    case 'spin':
      return { turn: { type: 'spin', turns: -often(4) } };
    case 'blink':
      return { fade: { type: 'cycle', amp: [-0.7], times: often(1.2), both: false, ease: 'soft', rest: 1 } };
    case 'across':
      return { move: { type: 'across', axis: 0, dir: 1, low: E.out('left')[0], high: E.out('right')[0], times: often(10) } };
    case 'slide':
      return { slide: { type: 'slide', repeat: [-often(5), 0] } };
  }
  throw new Error('preset ' + id);
}

// ---------- names ----------
export function describe(channel, ph, c) {
  const to = {
      right: t`to the right`,
      left: t`to the left`,
      up: t`up`,
      down: t`down`,
      upright: t`up to the right`,
      upleft: t`up to the left`,
      downright: t`down to the right`,
      downleft: t`down to the left`,
    },
    from = {
      right: t`Flies in from the right`,
      left: t`Flies in from the left`,
      up: t`Flies in from above`,
      down: t`Flies in from below`,
      upright: t`Flies in from the top right`,
      upleft: t`Flies in from the top left`,
      downright: t`Flies in from the bottom right`,
      downleft: t`Flies in from the bottom left`,
    };
  const arrow = d => ({ right: 'flyright', left: 'flyleft', up: 'flyup', down: 'flydown' })[d] ?? 'move';
  if (c.type === 'step') {
    const a = c.from[0],
      b = c.to[0];
    if (channel === 'move') {
      const back = c.to.every((v, i) => Math.abs(v) <= Math.abs(c.from[i]) * 0.2 + 1);
      if (back) {
        const d = side(c.from[0] - c.to[0], c.from[1] - c.to[1]),
          other = { right: 'left', left: 'right', up: 'down', down: 'up' }[d];
        return ph === 'start'
          ? [
              c.ease === 'bounce' && d === 'up' ? 'bounce' : arrow(other),
              c.ease === 'bounce' && d === 'up' ? t`Drops in and bounces` : from[d],
            ]
          : [arrow(other), t`Comes back`];
      }
      const d = side(c.to[0] - c.from[0], c.to[1] - c.from[1]);
      return [arrow(d), t`Moves ${to[d]}`];
    }
    if (channel === 'fade')
      return ['fade', a < 0.02 ? t`Fades in` : b < 0.02 ? t`Fades out` : a < b ? t`Becomes clearer` : t`Becomes fainter`];
    if (channel === 'show') return ['show', b ? t`Appears at once` : t`Disappears at once`];
    if (channel === 'turn') return ['spin', Math.abs(a - b) >= 300 ? t`Spins in` : t`Turns`];
    if (channel === 'slide') return ['slide', t`Picture moves inside`];
    const x = c.from.reduce((s, v, i) => s + v - c.to[i], 0);
    return ['zoom', x < 0 ? (c.ease === 'spring' ? t`Pops up` : t`Grows`) : t`Shrinks`];
  }
  if (c.type === 'cycle') {
    if (channel === 'move') {
      const [x, y] = c.amp.map(Math.abs);
      return y > 4 * x
        ? ['float', t`Floats up and down`]
        : x > 4 * y
          ? ['side', t`Moves from side to side`]
          : ['move', t`Moves back and forth`];
    }
    return (
      { fade: ['blink', t`Blinks`], turn: ['sway', t`Sways`], slide: ['slide', t`Picture moves back and forth`] }[channel] ?? [
        'pulse',
        t`Pulses`,
      ]
    );
  }
  if (c.type === 'spin') return ['spin', t`Spins`];
  if (c.type === 'slide') return ['slide', t`Picture runs through`];
  if (c.type === 'across') return ['across', t`Drifts across`];
  return [
    {
      move: 'move',
      turn: 'spin',
      tilt: 'spin',
      scale: 'zoom',
      size: 'zoom',
      fade: 'fade',
      show: 'show',
      slide: 'slide',
      inside: 'slide',
      colour: 'colour',
      picture: 'image',
      warp: 'wave',
    }[channel],
    {
      move: t`Original movement`,
      turn: t`Original turning`,
      tilt: t`Original tilting`,
      scale: t`Original growing and shrinking`,
      size: t`Original growing and shrinking`,
      fade: t`Original fading`,
      show: t`Original appearing and disappearing`,
      slide: t`Original movement of the picture inside`,
      inside: t`Original effect inside the picture`,
      colour: t`Original change of colour`,
      picture: t`Original change of pictures`,
      warp: t`Original distortion`,
    }[channel],
  ];
}

// ---------- what can be set ----------
const EASE = () => ({
  soft: t`Soft`,
  smooth: t`Smooth`,
  even: t`Even`,
  fast: t`Faster and faster`,
  spring: t`Springy`,
  bounce: t`Bouncing`,
  own: t`As before`,
});
// A small drawing of how the movement goes
function drawing(keys) {
  let d = '';
  for (let i = 0; i <= 30; i++)
    d += `${i ? 'L' : 'M'}${(2 + (i / 30) * 28).toFixed(1)} ${(19 - W.curve({ keys }, i / 30) * 14).toFixed(1)}`;
  return `<svg viewBox="0 0 32 22" aria-hidden="true"><path d="${d}"/></svg>`;
}
const CYCLE = () => ({
  soft: [t`Soft`, 'M2 11C5 0 9 0 12 11s7 11 10 0 5-9 8-8'],
  even: [t`Even`, 'M2 11L7 3 17 19 27 3l3 5'],
  jump: [t`Jumping`, 'M2 17V4h7v13h7V4h7v13h7'],
});
const shapes = (name, list, now) =>
  `<div class="shapes" role="radiogroup" aria-label="${t`How it moves`}">${list
    .map(
      ([v, text, svg]) =>
        `<label class="${v === now ? 'on' : ''}"><input type="radio" name="${name}" data-in="card" data-f="ease" value="${v}"${v === now ? ' checked' : ''}>${svg}<span>${text}</span></label>`,
    )
    .join('')}</div>`;
const S = 60;
// Fields of a card. id: goes into the names of the inputs, so that several cards can be open. n: frames of its part
export function controls(channel, ph, c, n, id) {
  const o = f => ({ f, id }),
    long = Math.max(0.1, (ph === 'start' ? n - 1 : n) / S),
    out = [],
    row = (label, html) => out.push(`<div class="slide wide"><span>${label}</span>${html}</div>`),
    s = (f, label, v, min, max, step, unit) => out.push(slider('card', label, v, min, max, step, unit, o(f)));
  const times = () => s('times', t`How often`, c.times, 1, Math.max(4, c.times, Math.round(n / 20)), 1, '×');
  const arrows = now =>
    row(
      t`Direction`,
      seg(
        `dir-${id}`,
        t`Direction`,
        [
          ['left', t`to the left`, 'flyleft'],
          ['right', t`to the right`, 'flyright'],
          ['up', t`up`, 'flyup'],
          ['down', t`down`, 'flydown'],
        ],
        now,
      ).replaceAll(`data-in="dir-${id}"`, 'data-in="card" data-f="dir"'),
    );
  if (c.type === 'step') {
    if (channel === 'move') {
      const v = c.from.map((x, i) => c.to[i] - x);
      arrows(side(...v));
      s('distance', t`Distance`, Math.hypot(...v), 0, Math.max(900, Math.hypot(...v)), 1, '');
    } else if (channel === 'turn') s('from', t`Angle`, c.from[0] - c.to[0], -1080, 1080, 5, '°');
    else if (channel === 'scale' || channel === 'size') s('from', t`Size at first`, c.from[0] * 100, 0, 400, 1, '%');
    else if (channel === 'fade') s('from', t`Visible at first`, c.from[0] * 100, 0, 100, 1, '%');
    s('start', t`Begins after`, c.start / S, 0, long, 0.05, 's');
    if (channel !== 'show') {
      s('dur', t`Takes`, c.dur / S, 0, long, 0.05, 's');
      const E = EASE();
      out.push(
        shapes(
          `ease-${id}`,
          [...Object.entries(EASES), ...(c.ease === 'own' ? [['own', c.shape]] : [])].map(([k, keys]) => [
            k,
            E[k],
            drawing(keys),
          ]),
          c.ease,
        ),
      );
    }
  }
  if (c.type === 'cycle') {
    if (channel === 'move') {
      const [x, y] = c.amp.map(Math.abs),
        now = y > 4 * x ? 'up' : x > 4 * y ? 'side' : 'both';
      row(
        t`Direction`,
        seg(
          `way-${id}`,
          t`Direction`,
          [
            ['up', t`up and down`, 'float'],
            ['side', t`from side to side`, 'side'],
            ['both', t`diagonally`, 'move'],
          ],
          now,
        ).replaceAll(`data-in="way-${id}"`, 'data-in="card" data-f="way"'),
      );
      s('amp', t`How far`, Math.hypot(...c.amp), 0, Math.max(200, Math.hypot(...c.amp)), 0.5, '');
    } else if (channel === 'turn') s('amp', t`How far`, Math.abs(c.amp[0]), 0, 180, 1, '°');
    else if (channel === 'fade') s('amp', t`Visible at least`, 100 * (1 + c.amp[0]), 0, 100, 1, '%');
    else s('amp', t`How strong`, c.amp[0] * 100, -100, 200, 1, '%');
    times();
    s('delay', t`Begins later by`, ((c.delay ?? 0) % 1) * 100, 0, 95, 5, '%');
    const E = CYCLE();
    out.push(
      shapes(
        `ease-${id}`,
        Object.entries(E).map(([k, [text, d]]) => [
          k,
          text,
          `<svg viewBox="0 0 32 22" aria-hidden="true"><path d="${d}"/></svg>`,
        ]),
        c.ease,
      ),
    );
    if (channel !== 'fade') out.push(check('card', t`In both directions`, c.both, { f: 'both', id }));
  }
  if (c.type === 'spin') {
    row(
      t`Direction`,
      seg(
        `spin-${id}`,
        t`Direction`,
        [
          ['-1', t`to the right`, 'spin'],
          ['1', t`to the left`, 'undo'],
        ],
        Math.sign(c.turns),
      ).replaceAll(`data-in="spin-${id}"`, 'data-in="card" data-f="spin"'),
    );
    s('turns', t`How often`, Math.abs(c.turns), 1, Math.max(6, Math.abs(c.turns), Math.round(n / 30)), 1, '×');
  }
  if (c.type === 'slide') {
    arrows(side(-c.repeat[0], c.repeat[1]));
    s('repeat', t`How often`, Math.hypot(...c.repeat), 0.5, Math.max(12, Math.round(n / 30)), 0.5, '×');
  }
  if (c.type === 'across') {
    arrows(c.axis ? (c.dir > 0 ? 'up' : 'down') : c.dir > 0 ? 'right' : 'left');
    times();
  }
  if (c.type === 'original') {
    if (!c.source.every(x => x.step || x.fixed)) s('amount', t`How strong`, (c.amount ?? 1) * 100, 0, 300, 5, '%');
    if (c.times) times();
    else {
      s('start', t`Begins after`, c.start / S, 0, long, 0.05, 's');
      s('dur', t`Takes`, c.dur / S, 0.05, long, 0.05, 's');
    }
  }
  return out.join('');
}
// The card after one field was changed. E: as for the ready-made ones
export function change(channel, ph, c, f, v, E) {
  const num = typeof v === 'number' ? v : parseFloat(v),
    last = ph === 'start' ? E.n - 1 : E.n,
    scale = (a, k) => a.map(x => x * k);
  switch (f) {
    case 'start': {
      const start = clamp(num * S, 0, last - (c.type === 'original' ? 1 : 0));
      return { ...c, start, dur: Math.min(c.dur, last - start) };
    }
    case 'dur': {
      const dur = clamp(num * S, c.type === 'original' ? 1 : 0, last);
      return { ...c, dur, start: Math.min(c.start, last - dur) };
    }
    case 'ease':
      return { ...c, ease: v };
    case 'distance': {
      const d = c.from.map((x, i) => x - c.to[i]),
        now = Math.hypot(...d);
      return { ...c, from: (now < 0.01 ? [-1, 0] : scale(d, 1 / now)).map((x, i) => c.to[i] + x * num) };
    }
    case 'dir': {
      const u = VECTOR[v];
      if (c.type === 'across') {
        const axis = u[0] ? 0 : 1,
          a = E.out(axis ? 'down' : 'left')[axis],
          b = E.out(axis ? 'up' : 'right')[axis];
        return { ...c, axis, dir: u[axis], low: Math.min(a, b), high: Math.max(a, b) };
      }
      if (c.type === 'slide') return { ...c, repeat: [-u[0] * Math.hypot(...c.repeat), u[1] * Math.hypot(...c.repeat)] };
      const d = Math.hypot(...c.from.map((x, i) => x - c.to[i]));
      return { ...c, from: c.to.map((x, i) => x - u[i] * d) };
    }
    case 'from':
      return {
        ...c,
        from:
          channel === 'turn'
            ? [c.to[0] + num]
            : c.from.map((x, i) => (c.from[0] > 0.001 && i ? (x / c.from[0]) * num : num) / 100),
      };
    case 'way': {
      const a = Math.hypot(...c.amp);
      return { ...c, amp: { up: [0, a], side: [a, 0], both: [a * Math.SQRT1_2, a * Math.SQRT1_2] }[v] };
    }
    case 'amp': {
      if (channel === 'fade') return { ...c, amp: [num / 100 - 1] };
      if (channel === 'scale' || channel === 'size')
        return { ...c, amp: c.amp.map((x, i) => (Math.abs(c.amp[0]) > 0.001 && i ? (x / c.amp[0]) * num : num) / 100) };
      const now = Math.hypot(...c.amp);
      return { ...c, amp: now < 0.001 ? c.amp.map((_, i) => (i === c.amp.length - 1 ? num : 0)) : scale(c.amp, num / now) };
    }
    case 'times':
      return { ...c, times: Math.max(1, Math.round(num)) };
    case 'delay':
      return { ...c, delay: clamp(num, 0, 99) / 100 };
    case 'both':
      return { ...c, both: !!v };
    case 'spin':
      return { ...c, turns: Math.abs(c.turns) * +v };
    case 'turns':
      return { ...c, turns: (Math.sign(c.turns) || -1) * Math.max(1, Math.round(num)) };
    case 'repeat': {
      const now = Math.hypot(...c.repeat) || 1;
      return { ...c, repeat: scale(c.repeat, Math.max(0.5, num) / now) };
    }
    case 'amount':
      return { ...c, amount: clamp(num, 0, 1000) / 100 };
  }
  return c;
}
export const presetGrid = (ph, off) =>
  `<div class="presets">${PRESETS()
    [ph].map(
      ([id, pen, name]) =>
        `<button type="button" data-act="preset" data-ph="${ph}" data-k="${id}"${off(id) ? ' disabled' : ''}>${ic(pen)}<span>${esc(name)}</span></button>`,
    )
    .join('')}</div>`;
