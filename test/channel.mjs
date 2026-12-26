// node test/channel.mjs <list.txt or files>: opens channels, changes them in many random ways like somebody at the page would, builds them and checks the result.
// PART=1/6 takes only every sixth file, SEED=n other random numbers
import { readFileSync } from 'node:fs';
import { basename } from 'node:path';
globalThis.addEventListener ??= () => {}; // ui.js listens for the mouse
globalThis.innerWidth ??= 0;
globalThis.innerHeight ??= 0;
const { W } = await import('../js/core/index.js'),
  { Channel } = await import('../js/channel.js'),
  { CHANNELS } = await import('../js/motion.js'),
  { preset, PRESETS, change, describe, controls } = await import('../js/moves.js'),
  { niceName } = await import('../js/texts.js');
const args = process.argv.slice(2),
  files = args.flatMap(a => (a.endsWith('.txt') ? readFileSync(a, 'utf8').split(/\r?\n/).filter(Boolean) : [a])),
  [part, of] = (process.env.PART ?? '1/1').split('/').map(Number);
let s = +(process.env.SEED ?? 1);
const rnd = n => ((s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff) >>> 8) % n,
  any = L => L[rnd(L.length)],
  between = (a, b) => a + ((b - a) * rnd(1000)) / 999;
let passed = 0,
  failed = 0,
  built = 0,
  refused = 0;
const ok = (what, c, x = '') => {
  if (c) passed++;
  else {
    failed++;
    console.log('FAIL', what, x);
  }
};
const picture = (w, h) => {
  const rgba = new Uint8Array(w * h * 4);
  for (let i = 0; i < w * h; i++) rgba.set([(i * 7) & 255, (i / w) & 255, 128, i % 3 ? 255 : 90], 4 * i);
  return { rgba, w, h };
};
const about = (D, n, ph) => ({
  n: ph === 'start' ? D.once || 120 : D.round || 240,
  unit: D.kind === 'icon' ? 0.3 : 1,
  out: d => ({ left: [-500, 0], right: [500, 0], up: [0, 400], down: [0, -400] })[d],
  to: ch => {
    const r = D.ref(n, ch),
      v = D.at(n, ch, D.once);
    return CHANNELS[ch].mul ? v.map((x, i) => x / (r[i] || 1)) : v.map((x, i) => x - r[i]);
  },
});
const near = (a, b) => a.every((v, i) => Math.abs(v - b[i]) < 0.02 + Math.abs(b[i]) * 0.001);
let clip = null;
const OPS = {
  move(D, n) {
    const to = [between(-300, 300), between(-200, 200)];
    D.setRef(n, 'move', to);
    ok('place', near(D.ref(n, 'move'), to), `${D.ref(n, 'move')} ${to}`);
  },
  turn: (D, n) => D.setRef(n, 'turn', [between(-180, 180)]),
  scale: (D, n) =>
    D.setRef(
      n,
      'scale',
      D.ref(n, 'scale').map(v => v * between(0.3, 2)),
    ),
  fade: (D, n) => D.setRef(n, 'fade', [rnd(256)]),
  size: (D, n) => D.setRef(n, 'size', [between(5, 800), between(5, 400)]),
  preset(D, n) {
    const ph = any(['start', 'loop']);
    if (ph === 'start') D.ensureIntro();
    D.ensureLoop();
    const [id] = any(PRESETS()[ph]);
    if (id === 'slide') {
      if (!D.shows(n)) return;
      D.repeatable(n);
    }
    for (const [ch, c] of Object.entries(preset(id, about(D, n, ph)))) {
      D.setCard(n, ch, ph, c);
      const now = D.slot(n, ch)[ph];
      ok('card ' + id, now?.type === c.type, JSON.stringify(now)?.slice(0, 200));
    }
  },
  card(D, n) {
    const L = D.channels(n);
    if (!L.length) return;
    const ch = any(L),
      ph = any(['start', 'loop']),
      c = D.slot(n, ch)[ph];
    if (!c) return;
    describe(ch, ph, c);
    const F = [
      ...controls(ch, ph, c, D.frames(ph), 'x').matchAll(
        /data-f="(\w+)"[^>]*?(?:min="([-\d.]+)" max="([-\d.]+)"|value="([^"]*)")/g,
      ),
    ];
    ok('fields', F.length || (c.type === 'original' && ch), c.type);
    if (!F.length) return;
    const [, f, lo, hi, v] = any(F),
      now = change(ch, ph, c, f, lo === undefined ? (f === 'both' ? !!rnd(2) : v) : between(+lo, +hi), about(D, n, ph));
    D.setCard(n, ch, ph, now);
  },
  drop(D, n) {
    const ch = any(D.channels(n).length ? D.channels(n) : ['move']),
      ph = any(['start', 'loop']);
    if (!D.slot(n, ch)[ph]) return;
    D.setCard(n, ch, ph, null);
    ok('no card left', !D.slot(n, ch)[ph], ch + ph);
  },
  point(D, n) {
    const ch = D.channels(n).find(c => !CHANNELS[c].other),
      ph = ch && ['start', 'loop'].find(p => D.slot(n, ch)[p]);
    if (!ph) return;
    const f = rnd(D.frames(ph));
    D.setPoint(n, ch, ph, f, D.valuesAt(n, ch, ph, f));
    if (!CHANNELS[ch].step) D.bendPoint(n, ch, ph, f, any(['stop', 'flow', 'corner']));
    D.movePoint(n, ch, ph, f, rnd(D.frames(ph)));
    if (D.frameList(n, ch, ph).length > 1) D.dropPoint(n, ch, ph, any(D.frameList(n, ch, ph)));
  },
  hide: (D, n) => D.show(n, !D.isShown(n)),
  order: (D, n) => D.order(n, !!rnd(2)),
  end: (D, n) => D.toEnd(n, !!rnd(2)),
  copy: (D, n) => ok('twin', D.pane(D.duplicate(n))),
  remove: (D, n) => (D.remove(n), ok('gone', !D.pane(n))),
  picture: D => ok('new picture', D.shows(D.addPicture(any(['Foto 1', 'ä ö', 'x']), picture(24, 16), 90, 60))),
  colour(D) {
    const n = D.addColour(100, 50, [1, 2, 3]);
    ok('colour', D.tint(n)[0].slice(0, 3).join() === '1,2,3');
    D.setTint(n, [
      [9, 8, 7],
      [9, 8, 7],
      [4, 5, 6],
      [4, 5, 6],
    ]);
  },
  tint(D, n) {
    if (D.canTint(n))
      D.setTint(
        n,
        D.tint(n).map(() => [200, 100, 50]),
      );
  },
  glow(D, n) {
    if (D.pane(n).mat === undefined) return;
    const on = !D.glows(n);
    D.glow(n, on);
    ok('glow', D.glows(n) === on);
  },
  flip: (D, n) => D.pane(n).kind === 'pic1' && D.flip(n, !!rnd(2)),
  replace(D, n) {
    const tex = D.shows(n);
    if (tex && D.texture(tex))
      D.replacePicture(
        tex,
        picture(40, 30),
        D.ref(n, 'size').map(v => Math.max(1, Math.abs(v))),
        any(['whole', 'fill', 'stretch']),
      );
  },
  length: D => D.round && D.setLength('loop', 60 + rnd(900), !!rnd(2)),
  intro: D => (D.once ? D.removeIntro() : D.ensureIntro()),
  clip: (D, n) => (clip = D.copyElement(n)),
  paste: D => clip && ok('pasted', D.pane(D.pasteElement(clip))),
};
// Every place of the time line can be drawn and nothing has turned into nonsense
const sound = D => {
  const S = D.scene;
  for (const k of [0, 0.2, 0.5, 0.9]) {
    S.seek(D.total * k);
    for (const p of S.layout.panes)
      if (![...p.cur.t, ...p.cur.r, ...p.cur.s, ...p.cur.size, p.cur.alpha].every(Number.isFinite)) return p.name;
  }
  return '';
};
for (const f of files.filter((_, i) => i % of === part - 1)) {
  const name = basename(f),
    bytes = new Uint8Array(readFileSync(f)),
    c = await Channel.open(name, bytes).catch(e => (console.log('not opened', name, e.message), null));
  if (!c?.editable) continue;
  c.timer = 1;
  c.touched = () => {}; // checks are asked for below
  const same = await c.build().catch(e => e);
  ok('unchanged ' + name, same === bytes || (same instanceof Error && c.level === 'brick'), same.message ?? '');
  for (const kind of ['icon', 'banner']) {
    const D = c.doc(kind);
    if (!D) continue;
    const start = D.state;
    for (let i = 0; i < 14; i++) {
      const L = [...D.scene.panes.values()].filter(p => p.parent).map(p => p.name),
        op = any(L.length ? Object.keys(OPS) : ['picture', 'colour']),
        n = L.length ? any(L) : null;
      const old = D.state;
      try {
        OPS[op](D, n);
        niceName(n ?? 'x', 'pic1');
        const bad = sound(D);
        ok(`${op} ${name} ${kind}`, !bad, bad);
      } catch (e) {
        ok(`${op} on ${n} in ${name} ${kind}`, false, e.stack.split('\n').slice(0, 4).join(' | '));
        D.state = old;
      }
      if (D.state !== old) c.commit({}, op);
    }
    const end = D.state;
    let steps = 0;
    while (c.undo()) steps++;
    ok('all undone', D.files === start.files, name);
    while (steps--) c.redo();
    ok('all done again', D.files === end.files, name);
  }
  c.commit({ names: { ENG: ['Näme 1', 'two'], JPN: ['マリオ'] } });
  if (c.wad) c.commit({ id: 'QZ' + rnd(10) + 'X', region: any([3, c.O.region]) });
  c.check();
  const tooMuch = c.level === 'brick';
  try {
    const out = await c.build(),
      N = await Channel.open(name, out);
    built++;
    ok('name ' + name, N.title('ENG') === 'Näme 1 – two' && N.title('JPN') === 'マリオ', N.title('ENG'));
    ok('allowed ' + name, !tooMuch, c.checks[0]?.title);
    ok('check says the same ' + name, N.level !== 'brick', N.checks[0]?.title);
  } catch (e) {
    refused++;
    ok('refused with a reason ' + name, tooMuch, e.message);
  }
}
console.log(`${passed} passed, ${failed} failed, ${built} built, ${refused} refused because of the brick risk`);
process.exit(failed ? 1 : 0);
