// Movements as cards. The Wii stores a movement as points on a time line, one line per value. People think in "flies in from the left"
// or "floats up and down". This file turns points into such cards and cards back into points. It knows nothing about files or the page.
//
// All values of a card are relative to the place where the element belongs (ref): a distance for places and angles, a factor for sizes
// and opacity. So a card stays the same when the element is moved or resized. Times are frames, 60 per second.
import { W } from './core/index.js';

// What can move. mul: relative values are factors; eps: smallest difference anybody could see
export const CHANNELS = {
  move: { tag: 'RLPA', targets: [0, 1], field: 't', index: [0, 1], eps: 0.4 },
  turn: { tag: 'RLPA', targets: [5], field: 'r', index: [2], eps: 0.25 },
  scale: { tag: 'RLPA', targets: [6, 7], field: 's', index: [0, 1], mul: true, eps: 0.004 },
  size: { tag: 'RLPA', targets: [8, 9], field: 'size', index: [0, 1], mul: true, eps: 0.004 },
  fade: { tag: 'RLVC', targets: [16], field: 'alpha', index: [0], mul: true, eps: 0.006 },
  show: { tag: 'RLVI', targets: [0], field: 'vis', index: [0], step: true, eps: 0.5 },
  slide: { tag: 'RLTS', targets: [0, 1], material: true, eps: 0.002 },
  // Kept as they are; they can be repeated, made stronger or removed
  tilt: { other: true, eps: 0.25, test: T => T.tag === 'RLPA' && (T.target === 3 || T.target === 4) },
  colour: { other: true, eps: 1, test: T => (T.tag === 'RLVC' && T.target < 16) || T.tag === 'RLMC' },
  picture: { other: true, eps: 0.5, test: T => T.tag === 'RLTP' },
  inside: { other: true, eps: 0.002, test: T => T.tag === 'RLTS' && (T.target > 1 || T.index > 0) },
  warp: { other: true, eps: 0.002, test: T => T.tag === 'RLIM' },
};
export const channelOf = T => {
  if (T.tag === 'RLTS' && T.index === 0 && T.target < 2) return 'slide';
  for (const [name, C] of Object.entries(CHANNELS))
    if (C.other ? C.test(T) : !C.material && C.tag === T.tag && C.targets.includes(T.target)) return name;
  return null; // only the depth, which a flat picture does not show
};

// ---------- how a step gets from its beginning to its end ----------
// Points [time, way, slope], both from 0 to 1. Two points at the same time change the slope at once
const bounce = [
  [0.36, 0.73, 0.25],
  [0.73, 0.91, 0.0625],
  [0.91, 1, 0.0156],
];
export const EASES = {
  soft: [
    [0, 0, 2],
    [1, 1, 0],
  ],
  smooth: [
    [0, 0, 0],
    [1, 1, 0],
  ],
  even: [
    [0, 0, 1],
    [1, 1, 1],
  ],
  fast: [
    [0, 0, 0],
    [1, 1, 2],
  ],
  spring: [
    [0, 0, 5],
    [0.45, 1.16, 0],
    [0.7, 0.94, 0],
    [0.87, 1.02, 0],
    [1, 1, 0],
  ],
  bounce: [
    [0, 0, 0],
    [0.36, 1, 2 / 0.36],
    ...bounce.flatMap(([a, b, h]) => [
      [a, 1, (-4 * h) / (b - a)],
      [b, 1, (4 * h) / (b - a)],
    ]),
    [1, 1, 0],
  ],
};
const curve = (keys, f) => W.curve({ keys }, f);
const near = (a, b, e) => Math.abs(a - b) <= e;
export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

// ---------- cards to points ----------
// Returns one list of points per value, relative. n: frames of the part (the one that plays once, or the one that repeats)
export function points(card, size, n, step = false) {
  const each = f => Array.from({ length: size }, (_, i) => f(i));
  switch (card.type) {
    case 'step': {
      const start = clamp(card.start, 0, n),
        end = clamp(card.start + card.dur, start, n),
        long = end - start,
        shape = card.ease === 'own' ? card.shape : (EASES[card.ease] ?? EASES.soft);
      return each(i => {
        const a = card.from[i],
          d = card.to[i] - a;
        if (step)
          return start > 0
            ? [
                [0, a],
                [start, card.to[i]],
              ]
            : [[0, card.to[i]]];
        const K = start > 0 ? [[0, a, 0]] : [];
        if (long < 1) return [...K, [start, a, 0], [start, card.to[i], 0]].filter((k, j) => start > 0 || j);
        if (start > 0 && shape[0][2]) K.push([start, a, 0]);
        for (const [u, p, s] of shape) K.push([start + u * long, a + d * p, (d * s) / long]);
        if (shape.at(-1)[2] && end < n) K.push([end, card.to[i], 0]);
        return K;
      });
    }
    case 'cycle': {
      const { times, both, ease } = card,
        rest = card.rest ?? 0;
      // Beginning, way out and way back of one round, as [part of the round, how far out, slope in rounds]
      const soft = ease !== 'even' && ease !== 'jump',
        round = both
          ? [
              [0, 0, soft ? 2 * Math.PI : 4],
              [0.25, 1, 0],
              [0.75, -1, 0],
              [1, 0, soft ? 2 * Math.PI : 4],
            ]
          : [
              [0, 0, 0],
              [0.5, 1, 0],
              [1, 0, 0],
            ];
      const off = (((card.delay ?? 0) % 1) + 1) % 1,
        long = n / times;
      return each(i => {
        const A = card.amp[i];
        if (ease === 'jump' || step) {
          const K = [];
          for (let r = 0; r < times; r++)
            for (const [a, v] of [
              [0, both ? A : 0],
              [0.5, both ? -A : A],
            ])
              K.push([(r + a) * long, rest + v]);
          const all = turnRound(K, off * long, n, true);
          return step
            ? all.map(([f, v]) => [f, Math.round(v)])
            : [...all, [n, all[0][1]]].flatMap(([f, v], j, L) =>
                j
                  ? [
                      [f, L[j - 1][1], 0],
                      [f, v, 0],
                    ]
                  : [[f, v, 0]],
              );
        }
        const K = [];
        for (let r = 0; r < times; r++)
          round.forEach(([a, v, s], j) => {
            if (j === round.length - 1 && r < times - 1) return;
            if (ease !== 'even') return K.push([(r + a) * long, rest + A * v, (A * s) / long]);
            // straight lines: the slope changes at every point
            const slope = k =>
              k < 0 || k >= round.length - 1
                ? null
                : ((round[k + 1][1] - round[k][1]) / (round[k + 1][0] - round[k][0]) / long) * A;
            const before = slope(j - 1) ?? (r ? slope(round.length - 2) : null),
              after = slope(j);
            if (before !== null) K.push([(r + a) * long, rest + A * v, before]);
            if (after !== null) K.push([(r + a) * long, rest + A * v, after]);
          });
        return off ? turnRound(K, off * long, n) : K;
      });
    }
    case 'spin':
      return each(() => line(0, 360 * card.turns, n));
    case 'slide':
      return each(i => line(0, card.repeat[i], n));
    case 'across': {
      // Leaves the picture on one side and comes back from the other
      const { axis, dir, low, high, times } = card,
        out = dir > 0 ? high : low,
        back = dir > 0 ? low : high,
        way = high - low,
        long = n / times,
        s = (dir * way) / long;
      return each(i => {
        if (i !== axis) return [[0, 0, 0]];
        const K = [];
        for (let r = 0; r < times; r++) {
          const f = (r + Math.abs(out) / way) * long;
          K.push([r * long, 0, s], [f, out, s], [f, back, s]);
        }
        K.push([n, 0, s]);
        return K;
      });
    }
  }
  throw new Error('card ' + card.type);
}
const line = (a, b, n) => [
  [0, a, (b - a) / n],
  [n, b, (b - a) / n],
];
// Lets a movement that repeats begin somewhere else; the beginning gets a new point
function turnRound(K, by, n, jump = false) {
  if (!by) return K;
  const T = { keys: K, step: jump },
    cut = n - by,
    v = W.curve(T, cut),
    s = jump ? 0 : slope(K, cut),
    late = K.filter(k => k[0] > cut).map(k => [k[0] - cut, ...k.slice(1)]),
    early = K.filter(k => k[0] < cut).map(k => [k[0] + by, ...k.slice(1)]);
  if (jump) return [[0, v], ...late.filter(k => k[0] > 0), ...early];
  while (
    late.length &&
    early.length &&
    near(late.at(-1)[0], early[0][0], 1e-6) &&
    near(late.at(-1)[1], early[0][1], 1e-6) &&
    near(late.at(-1)[2], early[0][2], 1e-6)
  )
    late.pop();
  // At a corner the way in and the way out differ
  return [[0, v, s], ...late, ...early, [n, v, slope(K, cut, true)]];
}
export function slope(K, f, before = false) {
  const j = K.findIndex(k => (before ? k[0] >= f : k[0] > f));
  if (j < 1) return 0;
  const [a, v, s] = K[j - 1],
    [b, w, r] = K[j],
    d = b - a,
    x = (f - a) / d;
  return ((6 * x * x - 6 * x) * (v - w)) / d + (3 * x * x - 4 * x + 1) * s + (3 * x * x - 2 * x) * r;
}

// A movement taken from a file, only changed as a whole: repeated, stronger, weaker, earlier, slower
// source: [{ id, step, keys (relative) }], frames: length it was made for, from/till: first and last change
export function original(card, n) {
  return card.source.map(({ step, keys, fixed }) => {
    const k = card.amount ?? 1,
      value = v => (fixed || step ? v : card.base * (1 - k) + v * k);
    let K = [];
    if (card.times) {
      const long = n / card.times,
        scale = long / card.frames;
      for (let r = 0; r < card.times; r++)
        for (const q of keys)
          K.push(
            step
              ? [r * long + q[0] * scale, value(q[1])]
              : [r * long + q[0] * scale, value(q[1]), (q[2] * (fixed ? 1 : k)) / scale],
          );
      if (step) K = K.map(q => [Math.round(q[0]), q[1]]).filter((q, i, A) => i === A.length - 1 || A[i + 1][0] !== q[0]);
    } else {
      const long = Math.max(1, card.till - card.from),
        scale = card.dur / long,
        put = f =>
          f <= card.from ? (card.from ? (f / card.from) * card.start : 0) : Math.min(n, card.start + (f - card.from) * scale);
      for (const q of keys)
        K.push(step ? [Math.round(put(q[0])), value(q[1])] : [put(q[0]), value(q[1]), (q[2] * (fixed ? 1 : k)) / scale]);
    }
    return K.filter((q, i, A) => !i || q[0] >= A[i - 1][0]);
  });
}

// ---------- points to cards ----------
// lines: relative points per value (cut to 0..n); ids: only kept for originals. once: the part that plays only once
// base: relative value of "nothing happens" (0 or 1)
export function recognise(channel, lines, ids, n, once) {
  const C = CHANNELS[channel],
    eps = C.eps,
    end = once ? Math.max(0, n - 1) : n;
  if (lines.every(L => still(L, eps))) return null;
  const base = C.mul || C.step ? 1 : 0,
    keep = () => {
      const frames = [...new Set(lines.flatMap(L => L.map(k => k[0])))].sort((a, b) => a - b),
        same = (f, g) => lines.every((L, i) => near(value(L, f, ids[i].step), value(L, g, ids[i].step), eps));
      let from = 0,
        till = end;
      for (const f of frames)
        if (quiet(lines, ids, 0, f, eps)) from = f;
        else break;
      for (const f of [...frames].reverse())
        if (quiet(lines, ids, f, end, eps) && same(f, end)) till = f;
        else break;
      const card = {
        type: 'original',
        base,
        amount: 1,
        source: ids.map((id, i) => ({ id, step: !!id.step, fixed: C.other, keys: lines[i] })),
        frames: n,
      };
      return once
        ? { ...card, from, till: Math.max(from + 1, till), start: from, dur: Math.max(1, till - from) }
        : { ...card, times: 1 };
    };
  if (C.other) return keep();
  const fits = card => {
    const made = points(card, lines.length, n, C.step);
    let amount = eps;
    for (const L of lines) amount = Math.max(amount, 0.03 * reach(L));
    return lines.every((L, i) => {
      const jumps = [...L, ...made[i]]
        .filter((k, j, A) => j && Math.abs(k[0] - A[j - 1][0]) < 1.01 && Math.abs(k[1] - A[j - 1][1]) > amount * 3)
        .map(k => k[0]);
      for (let f = 0; f <= end; f += Math.max(1, end / 300))
        if (!jumps.some(j => Math.abs(j - f) < 2) && !near(value(L, f, C.step), value(made[i], f, C.step), amount)) return false;
      return true;
    });
  };
  const linear = lines.every(L => straight(L, n, eps));
  if (!once && channel === 'turn' && linear) {
    const turns = (value(lines[0], n) - value(lines[0], 0)) / 360;
    if (near(turns, Math.round(turns), 0.01) && Math.round(turns) && near(value(lines[0], 0), 0, 0.3))
      return { type: 'spin', turns: Math.round(turns) };
  }
  if (channel === 'slide' && linear && !once) return { type: 'slide', repeat: lines.map(L => value(L, n) - value(L, 0)) };
  return (!once && !C.step && cycle(lines, n, base, fits, eps)) || step(lines, n, end, C, eps, fits) || keep();
}
const value = (L, f, step = false) => W.curve({ keys: L, step }, f);
const reach = L => Math.max(...L.map(k => k[1])) - Math.min(...L.map(k => k[1]));
const still = (L, eps) =>
  L.length < 2 ||
  L.every(
    (k, i) => near(k[1], L[0][1], eps) && (!i || k[0] === L[i - 1][0] || !k.length || near(curveMiddle(L, i), L[0][1], eps)),
  );
const curveMiddle = (L, i) => (L[i].length < 3 ? L[i - 1][1] : curve(L, (L[i][0] + L[i - 1][0]) / 2));
const straight = (L, n, eps) => {
  const a = value(L, 0),
    b = value(L, n);
  for (let f = 0; f <= n; f += Math.max(1, n / 60))
    if (!near(value(L, f), a + ((b - a) * f) / n, Math.max(eps, Math.abs(b - a) * 0.005))) return false;
  return true;
};
function quiet(lines, ids, a, b, eps) {
  for (let i = 0; i < lines.length; i++) {
    const v = value(lines[i], a, ids[i].step);
    for (let f = a; f <= b; f += Math.max(1, (b - a) / 60 || 1)) if (!near(value(lines[i], f, ids[i].step), v, eps)) return false;
  }
  return true;
}
// Goes out and comes back, again and again
function cycle(lines, n, base, fits, eps) {
  const main = lines.reduce((a, L) => (reach(L) > reach(a) ? L : a)),
    v = Array.from({ length: 481 }, (_, i) => value(main, (i / 480) * n)),
    rest = v[0];
  if (!near(v[480], rest, Math.max(eps, reach(main) * 0.02))) return null;
  let turns = 0,
    way = 0;
  for (let i = 1; i < v.length; i++) {
    const d = Math.abs(v[i] - v[i - 1]) < reach(main) * 1e-4 ? 0 : Math.sign(v[i] - v[i - 1]);
    if (d && way && d !== way) turns++;
    if (d) way = d;
  }
  if (!turns || turns > 120) return null;
  const high = Math.max(...v),
    low = Math.min(...v),
    both = high - rest > (high - low) * 0.2 && rest - low > (high - low) * 0.2,
    times = Math.max(1, Math.round(both ? turns / 2 : (turns + 1) / 2));
  const at = L => value(L, (n / times) * (both ? 0.25 : 0.5)) - value(L, 0);
  if (!lines.every(L => near(value(L, 0), rest, Math.max(eps, 0.02))) && base) return null;
  if (!lines.every(L => near(value(L, 0), base, eps))) return null;
  for (const ease of ['soft', 'even', 'jump']) {
    const card = { type: 'cycle', amp: lines.map(at), times, both, ease, rest: base };
    if (fits(card)) return card;
  }
  return null;
}
// Stays, changes once, stays
function step(lines, n, end, C, eps, fits) {
  const main = lines.reduce((a, L) => (reach(L) > reach(a) ? L : a)),
    from = lines.map(L => value(L, 0, C.step)),
    to = lines.map(L => value(L, end, C.step)),
    k = lines.indexOf(main);
  if (Math.abs(to[k] - from[k]) < Math.max(eps, reach(main) * 0.4)) return null;
  const frames = [...new Set(lines.flatMap(L => L.map(q => q[0])))].filter(f => f >= 0 && f <= end).sort((a, b) => a - b);
  let start = 0,
    stop = end;
  const ids = lines.map(() => ({ step: C.step }));
  for (const f of frames)
    if (quiet(lines, ids, 0, f, eps)) start = f;
    else break;
  for (const f of [...frames].reverse())
    if (f >= start && lines.every((L, i) => near(value(L, f, C.step), to[i], eps)) && quiet(lines, ids, f, end, eps)) stop = f;
    else break;
  if (C.step) {
    const card = { type: 'step', from, to, start: stop, dur: 0, ease: 'jump' };
    return fits(card) ? card : null;
  }
  const card = { type: 'step', from, to, start, dur: stop - start };
  if (stop - start < 1.01 && start > 0) {
    card.start = stop;
    card.dur = 0;
    card.ease = 'soft';
    return fits(card) ? card : null;
  }
  for (const ease of ['soft', 'smooth', 'even', 'fast', 'spring', 'bounce'])
    if (fits({ ...card, ease })) return { ...card, ease };
  // Some other way to get there: its form is kept
  const d = to[k] - from[k],
    long = stop - start,
    inside = main
      .filter(q => q[0] > start && q[0] < stop)
      .map(q => [(q[0] - start) / long, (q[1] - from[k]) / d, (q[2] * long) / d]),
    shape = [[0, 0, (slope(main, start) * long) / d], ...inside, [1, 1, (lastSlope(main, stop) * long) / d]];
  if (shape.length > 40 || shape.some(q => q[1] < -0.4 || q[1] > 1.6)) return null;
  const own = { ...card, ease: 'own', shape };
  return fits(own) ? own : null;
}
const lastSlope = (L, f) => {
  const k = L.find(q => near(q[0], f, 1e-6));
  return k ? k[2] : slope(L, f);
};
