// node test/layout.mjs <folders with WADs>: writes the layouts and movements of real icons and banners again, changes them and compares
import { readFileSync, readdirSync } from 'node:fs';
for (const f of ['text', 'de', 'crypto', 'format', 'render', 'wad', 'launch', 'check', 'build', 'layout']) await import(`../js/${f}.js`);
const W = globalThis.W,
  same = (a, b) => a.length === b.length && Buffer.compare(a, b) === 0,
  J = JSON.stringify;
let fail = 0;
const ok = (n, c, x = '') => {
  if (!c) fail++;
  if (!c || !process.env.QUIET) console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x);
};
const plain = L => L.panes.map(p => ({ ...p, parent: p.parent?.name, children: p.children.map(c => c.name) })),
  px = Uint8Array.from({ length: 64 * 32 * 4 }, (_, i) => i & 255);
for (const [dir, n] of process.argv.slice(2).flatMap(d =>
  readdirSync(d)
    .filter(n => /\.wad$/i.test(n))
    .map(n => [d, n]),
)) {
  const O = await W.openWad(new Uint8Array(readFileSync(`${dir}/${n}`)), n, W.keys);
  if (!O.banner) continue;
  for (const kind of ['icon', 'banner']) {
    const F = O.banner.parts[kind].files,
      id = `${n} ${kind}: `;
    if (!F) continue;
    const lyt = F.get(`/arc/blyt/${kind}.brlyt`),
      L0 = W.brlyt(lyt);
    ok(id + 'layout written again', same(new W.Layout(lyt).bytes(), lyt));
    for (const [k, b] of F)
      if (k.endsWith('.brlan')) {
        const A = W.brlan(b),
          again = W.brlanPack(A, b);
        ok(
          id + `${k.split('/').at(-1)} written again (${b.length} -> ${again.length})`,
          J(W.brlan(again)) === J(A) && again.length <= b.length + 64,
        );
      }
    for (const [k, b] of F)
      if (k.endsWith('.brlan')) {
        const A = W.brlan(b);
        let far = 0,
          out = 0;
        for (const it of A.items)
          for (const T of it.tracks) {
            if (!T.keys.length) continue;
            const N = { ...T, keys: W.cropKeys(T, A.frames) };
            if (N.keys.some(q => q[0] < 0 || q[0] > A.frames)) out++;
            for (let f = 0; f <= A.frames; f++) far = Math.max(far, Math.abs(W.curve(T, f) - W.curve(N, f)));
          }
        ok(id + `${k.split('/').at(-1)} plays the same without outside points`, far < 0.01 && !out, [far, out]);
      }
    {
      const E = new W.Layout(lyt);
      E.setMaterials(E.materials());
      ok(
        id + 'materials written again',
        J(W.brlyt(E.bytes()).materials.map(m => ({ ...m, end: 0 }))) === J(L0.materials.map(m => ({ ...m, end: 0 }))) ||
          L0.materials.some(m => m.overrun),
      );
    }
    {
      const E = new W.Layout(lyt),
        name = E.add('Picture', 'new.tpl', 64, 32),
        L = W.brlyt(E.bytes()),
        p = L.panes.find(p => p.name === name);
      ok(
        id + 'picture added',
        L.panes.length === L0.panes.length + 1 &&
          p.parent === L.root &&
          L.root.children.at(-1) === p &&
          L.textures[L.materials[p.mat].maps[0].tex] === 'new.tpl' &&
          L.materials[p.mat].gen[0].mtx === 30 &&
          !L.materials[p.mat].overrun &&
          J(p.size) === '[64,32]',
      );
      const files = new Map(F);
      files.set(`/arc/blyt/${kind}.brlyt`, E.bytes());
      files.set('/arc/timg/new.tpl', W.tplNew(px, 64, 32, 5));
      const C = W.parseBanner(W.packBanner(O.contents[0].data, { [kind]: W.packPart(W.u8pack([...files])) })).parts[kind];
      ok(
        id + 'packed with it',
        !C.error && C.files.has('/arc/timg/new.tpl') && W.tplInfo(C.files.get('/arc/timg/new.tpl')).complete,
      );
      ok(id + 'and removed', J(E.remove(name)) === J([name]) && J(plain(W.brlyt(E.bytes()))) === J(plain(L0)));
    }
    for (const p of L0.panes.slice(1)) {
      const E = new W.Layout(lyt),
        inside = q => 1 + q.children.reduce((s, c) => s + inside(c), 0);
      if (L0.panes.filter(q => q.name === p.name).length > 1) continue;
      const map = E.copy(p.name),
        L = W.brlyt(E.bytes()),
        k = p.parent.children.indexOf(p),
        twin = L.panes.find(q => q.name === map[0][1]);
      if (
        L.panes.length !== L0.panes.length + inside(p) ||
        twin.parent.name !== p.parent.name ||
        twin.parent.children[k + 1] !== twin ||
        new Set(L.panes.map(q => q.name)).size !== new Set(L0.panes.map(q => q.name)).size + inside(p)
      )
        ok(id + 'copy of ' + p.name, false);
      if (
        !E.move(map[0][1], false) ||
        W.brlyt(E.bytes()).panes.find(q => q.name === p.name).parent.children[k].name !== map[0][1]
      )
        ok(id + 'one place down: ' + p.name, false);
      if (!E.move(map[0][1], true)) ok(id + 'and up again', false);
      E.remove(map[0][1]);
      if (!same(E.bytes(), lyt)) ok(id + 'as before without the copy of ' + p.name, false);
      E.remove(p.name);
      if (
        W.brlyt(E.bytes()).panes.length !== L0.panes.length - inside(p) ||
        W.brlyt(E.bytes()).groups.some(g => g.panes.includes(p.name))
      )
        ok(id + 'without ' + p.name, false);
      const C = new W.Layout(lyt);
      C.set(p.name, 't', 0, 12.5);
      C.set(p.name, 'alpha', 0, 77);
      C.set(p.name, 'vis', 0, 0);
      if (p.kind === 'txt1') C.setText(p.name, 'Straße 1');
      if (p.kind === 'pic1' && L0.materials[p.mat].maps.length) C.use(p.name, 'other.tpl');
      const M = W.brlyt(C.bytes()),
        q = M.panes.find(q => q.name === p.name);
      if (
        q.t[0] !== 12.5 ||
        q.alpha !== 77 ||
        q.flag !== (p.flag & ~1) ||
        (p.kind === 'txt1' && q.text !== 'Straße 1') ||
        (p.kind === 'pic1' &&
          L0.materials[p.mat].maps.length &&
          (M.textures[M.materials[q.mat].maps[0].tex] !== 'other.tpl' ||
            M.panes.some(
              x =>
                x.kind === 'pic1' &&
                x.name !== p.name &&
                L0.textures[L0.materials[x.mat].maps[0]?.tex] !== M.textures[M.materials[x.mat].maps[0]?.tex],
            )))
      )
        ok(id + 'values of ' + p.name, false);
    }
    ok(id + `${L0.panes.length} elements copied, moved, changed and removed`, true);
  }
}
{
  // the room for one icon: exactly full is fine, the next step is a brick
  const O = await W.openWad(
      new Uint8Array(readFileSync(`${process.argv[2]}/${readdirSync(process.argv[2]).find(n => /mario kart.*wad$/i.test(n))}`)),
      'x.wad',
      W.keys,
    ),
    F = O.banner.parts.icon.files,
    k = [...F.keys()].filter(n => n.endsWith('.tpl')).at(-1);
  for (const more of [0, 32]) {
    const files = new Map(F),
      grow = W.ICON_SIZE + more - W.u8pack([...F]).length,
      b = new Uint8Array(((F.get(k).length + 31) & ~31) + grow);
    b.set(F.get(k));
    files.set(k, b);
    O.banner = W.parseBanner(W.packBanner(O.contents[0].data, { icon: W.packPart(W.u8pack([...files])) }));
    W.check(O);
    ok(
      `icon of ${O.banner.parts.icon.data.length} bytes`,
      O.banner.parts.icon.data.length === W.ICON_SIZE + more && (O.level === 'brick') === !!more,
      O.level,
    );
  }
}
console.log(fail ? `${fail} failed` : 'all passed');
process.exitCode = fail ? 1 : 0;
