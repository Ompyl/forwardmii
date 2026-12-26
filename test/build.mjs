// node test/build.mjs <folder with WADs>: takes WADs apart, puts them together again and compares
import { readFileSync, readdirSync } from 'node:fs';
await import('../js/core/index.js');
await import('../js/de.js');
const W = globalThis.W,
  same = (a, b) => a.length === b.length && Buffer.compare(a, b) === 0;
let fail = 0;
const ok = (n, c, x = '') => {
    if (!c) fail++;
    console.log(c ? 'ok  ' : 'FAIL', n, c ? '' : x);
  },
  load = f => new Uint8Array(readFileSync(f)),
  here = n => load(new URL('../loaders/' + n, import.meta.url));
{
  let s = 7;
  const rnd = n => ((s = (s * 1103515245 + 12345) & 0x7fffffff) >> 8) & n,
    d = Uint8Array.from({ length: 70001 }, (_, i) => (i % 5000 < 2500 ? rnd(3) : i & 31));
  ok('LZ77 there and back', same(W.lz77(W.lz77pack(d)), d));
  ok('LZ77 of nothing much', same(W.lz77(W.lz77pack(new Uint8Array(3))), new Uint8Array(3)));
  const px = new Uint8Array(24 * 16 * 4);
  for (let i = 0; i < px.length; i += 4) {
    px[i] = ((i / 4) % 24) * 10;
    px[i + 1] = (i / 96) * 15;
    px[i + 2] = 90;
    px[i + 3] = 255;
  }
  for (const f of [4, 5, 6, 14]) {
    const b = W.decodeTexture(W.encodeTexture(px, 24, 16, f), f, 24, 16);
    let e = 0;
    b.forEach((x, i) => (e = Math.max(e, Math.abs(x - px[i]))));
    ok(`texture ${W.TEXFMT[f]}, largest error ${e}`, e <= { 4: 8, 5: 8, 6: 0, 14: 32 }[f]);
  }
  const n = 32000 * 2,
    tone = Float32Array.from({ length: n }, (_, i) => 0.5 * Math.sin(i * 0.09) + 0.2 * Math.sin(i * 0.31)),
    S = W.sound(W.bns([tone, tone.map(x => -x)], 32000, true, 2800));
  let e = 0,
    p = 0;
  tone.forEach((x, i) => {
    e += (x - S.channels[0][i]) ** 2;
    p += x * x;
  });
  ok(
    `sound: ${(10 * Math.log10(p / e)).toFixed(0)} dB, loop ${S.loopStart}`,
    S.loop && S.loopStart === 2800 && S.channels.length === 2 && S.samples === n && p / e > 1000,
  );
  // The jump back as the console does it: position and scale from the header, memory from the end of the sound
  const b = W.bns([tone], 32000, true, 2800),
    r = new W.Reader(b),
    i = 40,
    E = i + r.u32(i + r.u32(i + 16)),
    q = i + r.u32(E + 4),
    o = r.u32(24) + 8 + r.u32(E),
    all = W.sound(b).channels[0],
    coef = Array.from({ length: 16 }, (_, k) => r.s16(q + 2 * k)),
    end = all.map(x => Math.round(x * 32768)),
    back = W.dspDecode(b, o + (2800 / 14) * 8, 20000, coef, end.at(-1) + 3000, end.at(-2) - 3000);
  let far = 0;
  back.forEach((x, k) => (far = Math.max(far, Math.abs(x - all[2800 + k]))));
  ok('loop does not depend on the end of the sound', far === 0, far);
}
for (const [dir, n] of process.argv.slice(2).flatMap(d =>
  readdirSync(d)
    .filter(n => /\.wad$/i.test(n))
    .map(n => [d, n]),
)) {
  const raw = load(`${dir}/${n}`),
    O = await W.openWad(raw, n, W.keys);
  if (!O.banner) continue;
  W.check(O);
  const c0 = O.contents[0].data,
    again = W.packBanner(c0),
    B = W.parseBanner(again);
  ok(
    `${n}: same parts, names and sizes`,
    ['icon', 'banner', 'sound'].every(k => same(B.parts[k].raw, O.banner.parts[k].raw)) &&
      JSON.stringify(B.names) === JSON.stringify(O.banner.names) &&
      B.imetOk &&
      String(B.sizes) === String(O.banner.sizes),
    `${B.sizes} ${O.banner.sizes}`,
  );
  const Q = await W.openWad(
      await W.buildWad(raw, { banner: W.packBanner(c0, {}, 'New name for a channel'), id: 'QQZZ' }),
      n,
      W.keys,
    ),
    L = W.check(Q);
  ok(
    `${n}: renamed, new ID`,
    Q.code === 'QQZZ' &&
      Q.tikId === Q.id &&
      Q.tikSig === 'fake' &&
      Q.tmdSig === 'fake' &&
      Q.contents.every((c, i) => c.ok && (!i || same(c.data, O.contents[i].data))) &&
      W.title(Q) === 'New name for a – channel' &&
      !L.some(c => c.level !== 'note' && !O.checks.some(o => o.title === c.title)),
    JSON.stringify([W.title(Q), L]),
  );
  const icon = W.repack(O.banner.parts.icon.raw, () => {}),
    R = W.parseBanner(W.packBanner(c0, { icon })).parts.icon;
  ok(`${n}: icon repacked`, R.md5 && [...O.banner.parts.icon.files].every(([k, d]) => same(R.files.get(k), d)));
}
console.log(fail ? `${fail} failed` : 'all passed');
process.exitCode = fail ? 1 : 0;
