// node test/motion.mjs <folders or files>: cards to points and back, and every movement of real icons and banners through the cards
import { readFileSync, readdirSync, statSync } from 'node:fs';
for (const f of ['text', 'de', 'crypto', 'format', 'render', 'wad', 'launch', 'check', 'build', 'layout']) await import(`../js/${f}.js`);
const W = globalThis.W,
  { Doc } = await import('../js/editor/doc.js'),
  { CHANNELS, EASES, points, recognise } = await import('../js/editor/motion.js');

let fail = 0,
  done = 0;
const ok = (n, c, x = '') => {
  done++;
  if (c) return;
  fail++;
  if (fail < 40) console.log('FAIL', n, x);
};
const part = process.env.PART?.split('/').map(Number); // PART=0/4: only a quarter of the files

// ---------- every card is recognised again ----------
const again = (channel, card, n, once) => {
  const L = points(
      card,
      card.from?.length ?? card.amp?.length ?? card.repeat?.length ?? CHANNELS[channel].targets.length,
      n,
      CHANNELS[channel].step,
    ),
    c = recognise(
      channel,
      L,
      L.map(() => ({})),
      n,
      once,
    );
  return [c, L];
};
if (!part || part[0] === 0) {
  for (const ease of Object.keys(EASES))
    for (const [start, dur] of [
      [0, 40],
      [30, 25],
      [10, 109],
    ]) {
      const [c] = again('move', { type: 'step', from: [-400, 30], to: [0, 0], start, dur, ease }, 120, true);
      ok(
        `step ${ease} ${start}+${dur}`,
        c?.type === 'step' &&
          c.ease === ease &&
          Math.abs(c.start - start) < 1.5 &&
          Math.abs(c.dur - dur) < 1.5 &&
          Math.abs(c.from[0] + 400) < 1,
        JSON.stringify(c),
      );
      const [f] = again('fade', { type: 'step', from: [0], to: [1], start, dur, ease: 'soft' }, 120, true);
      ok(`fade in ${start}+${dur}`, f?.type === 'step' && f.from[0] === 0 && f.to[0] === 1, JSON.stringify(f));
    }
  for (const ease of ['soft', 'even', 'jump'])
    for (const both of [false, true])
      for (const times of [1, 2, 5, 12]) {
        if (ease === 'jump' && both) continue;
        const [c, L] = again('move', { type: 'cycle', amp: [0, 16], times, both, ease }, 480, false);
        ok(
          `cycle ${ease} ${both} ${times}`,
          c?.type === 'cycle' && c.times === times && c.both === both && c.ease === ease && Math.abs(c.amp[1] - 16) < 0.5,
          JSON.stringify(c),
        );
        for (const delay of [0.2, 0.5, 0.75]) {
          const D = points({ type: 'cycle', amp: [0, 16], times, both, ease, delay }, 2, 480);
          let far = 0;
          for (let f = 0; f < 480; f += 3)
            far = Math.max(
              far,
              Math.abs(W.curve({ keys: D[1] }, f) - W.curve({ keys: L[1] }, (f - (delay * 480) / times + 480) % 480)),
            );
          ok(`cycle ${ease} ${both} ${times} later by ${delay}`, ease === 'jump' || far < 0.01, far);
        }
      }
  for (const turns of [1, -2, 3]) ok('spin ' + turns, again('turn', { type: 'spin', turns }, 300, false)[0]?.turns === turns);
  ok('slide', again('slide', { type: 'slide', repeat: [1, 0] }, 300, false)[0]?.repeat[0] === 1);
  const X = points({ type: 'across', axis: 0, dir: 1, low: -500, high: 300, times: 2 }, 2, 400);
  ok(
    'across',
    Math.abs(W.curve({ keys: X[0] }, 0)) < 1e-6 &&
      Math.abs(W.curve({ keys: X[0] }, 74) - 296) < 1 &&
      Math.abs(W.curve({ keys: X[0] }, 76) + 496) < 5 &&
      Math.abs(W.curve({ keys: X[0] }, 200)) < 1e-6,
    JSON.stringify(X[0]),
  );
  ok(
    'nothing moves',
    recognise(
      'move',
      [
        [[0, 3, 0]],
        [
          [0, 0, 0],
          [50, 0, 0],
        ],
      ],
      [{}, {}],
      100,
      true,
    ) === null,
  );
}

// ---------- real files ----------
const files = process.argv.slice(2).flatMap(f =>
  statSync(f).isDirectory()
    ? readdirSync(f)
        .filter(n => /\.(wad|bnr)$/i.test(n))
        .map(n => f + '/' + n)
    : /\.txt$/.test(f)
      ? readFileSync(f, 'utf8').split(/\r?\n/).filter(Boolean)
      : [f],
);
const types = {},
  seen = new Set();
for (const f of files.filter((_, i) => !part || i % part[1] === part[0])) {
  const O = await W.openWad(new Uint8Array(readFileSync(f)), f, W.keys);
  for (const kind of ['icon', 'banner']) {
    const P = O.banner?.parts[kind];
    if (!P?.files || seen.has(W.md5(P.data))) continue;
    seen.add(W.md5(P.data));
    const A = W.u8(P.data),
      files = new Map(A.names.map(n => [n, A.get(n.toLowerCase())])),
      D = new Doc(kind, files),
      id = `${f.split('/').at(-1)} ${kind}`,
      names = [...D.scene.panes.keys()];
    if (new Set(D.scene.layout.panes.map(p => p.name)).size !== D.scene.layout.panes.length) continue;
    const first = D.state;
    let tried = 0;
    for (const name of names)
      for (const ch of D.channels(name)) {
        const slot = D.slot(name, ch),
          C = CHANNELS[ch];
        for (const ph of D.phases) {
          const card = slot[ph];
          if (!card) continue;
          types[`${ph} ${ch} ${card.type}`] = (types[`${ph} ${ch} ${card.type}`] ?? 0) + 1;
          if (tried++ > 60) continue;
          // Written again without a change, it has to look the same
          const n = D.frames(ph),
            look = () => D.tracks(name, ch, ph).map(({ T, id }) => [JSON.stringify([id.isMat, id.tag, id.index, id.target]), T]),
            before = look(),
            reach = Math.max(...before.map(([, T]) => Math.max(...T.keys.map(k => k[1])) - Math.min(...T.keys.map(k => k[1]))));
          D.setCard(name, ch, ph, { ...card });
          const after = new Map(look()),
            eps = Math.max(C.eps * (C.mul ? Math.max(1, ...slot.ref.map(Math.abs)) : 1) * 1.5, 0.035 * reach);
          let bad = 0,
            count = 0;
          for (const [k, T] of before)
            for (let q = 0; q < n; q += Math.max(1, n / 200)) {
              count++;
              const now = after.get(k);
              if (!now || Math.abs(W.curve(now, q) - W.curve(T, q)) > eps) bad++;
            }
          ok(
            `${id}: ${name} ${ch} ${ph} ${card.type} looks the same`,
            bad / count < 0.02,
            `${bad}/${count} ${JSON.stringify({ ...card, source: undefined }).slice(0, 200)}`,
          );
          D.state = first;
          // Moving the element keeps the card
          if (!C.other && !C.step && ch !== 'slide') {
            D.setRef(name, ch, C.mul ? slot.ref.map(v => v * 0.5) : slot.ref.map(v => v + 10));
            const now = D.slot(name, ch)[ph];
            ok(`${id}: ${name} ${ch} ${ph} ${card.type} moved`, now?.type === card.type, JSON.stringify(now)?.slice(0, 200));
            D.state = first;
          }
          D.setCard(name, ch, ph, null);
          ok(`${id}: ${name} ${ch} ${ph} ${card.type} removed`, !D.slot(name, ch)[ph]);
          D.state = first;
        }
      }
    // Longer, shorter, with and without a first part; everything has to stay readable
    const whole = what => {
      try {
        D.scene.seek(0);
        W.brlyt(D.files.get(D.lytPath));
        W.u8(W.u8pack([...D.files]));
        ok(`${id}: ${what}`, true);
      } catch (e) {
        ok(`${id}: ${what}`, false, e.message);
      }
      D.state = first;
    };
    for (const ph of D.phases) {
      const n = D.frames(ph);
      D.setLength(ph, n * 2);
      ok(`${id}: ${ph} longer`, D.frames(ph) === Math.min(7200, n * 2));
      whole('longer ' + ph);
    }
    if (D.animPath('start')) {
      const pose = f => names.map(n => D.at(n, 'move', f).map(Math.round).join() + D.at(n, 'fade', f).map(Math.round));
      const was = pose(D.once);
      D.removeIntro();
      ok(`${id}: without the first part`, !D.once && pose(0).join() === was.join());
      whole('no first part');
    } else {
      const pose = f => names.map(n => D.at(n, 'move', f).map(Math.round).join());
      const was = pose(0);
      D.ensureIntro(90);
      ok(`${id}: with a first part`, D.once === 90 && pose(0).join() === was.join() && pose(90).join() === was.join());
      whole('first part');
    }
    // One element: copied inside, taken along to the other part, removed
    for (const p of D.scene.layout.root.children.slice(0, 6)) {
      const copy = D.copyElement(p.name),
        n = D.scene.panes.size,
        inside = q => 1 + q.children.reduce((s, c) => s + inside(c), 0),
        now = D.pasteElement(copy);
      ok(
        `${id}: ${p.name} pasted`,
        D.scene.panes.size === n + inside(p) &&
          now !== p.name &&
          !D.scene.problems.some(x => /missing/.test(x)) &&
          D.at(now, 'move', D.once).every((v, i) => Math.abs(v - D.at(p.name, 'move', D.once)[i]) < 0.1),
        now + ' ' + D.scene.problems,
      );
      D.remove(now);
      ok(`${id}: ${p.name} removed again`, D.scene.panes.size === n);
      D.remove(p.name);
      ok(
        `${id}: ${p.name} removed`,
        D.scene.panes.size === n - inside(p) &&
          D.scene.layout.materials.every(m => m.maps.every(q => D.scene.layout.textures[q.tex])),
      );
      whole('without ' + p.name);
    }
  }
}
if (Object.keys(types).length)
  console.log(
    Object.entries(types)
      .sort((a, b) => b[1] - a[1])
      .map(x => x.join(' '))
      .join(', '),
  );
console.log(fail ? `${fail} of ${done} failed` : `all ${done} passed`);
process.exitCode = fail ? 1 : 0;
