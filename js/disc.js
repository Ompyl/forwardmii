// Reads the banner out of a Wii game: ISO, WBFS (also split) and CISO. Only the few parts that are needed are read.
(() => {
const W = globalThis.W ??= {}, S = 0x8000, D = 0x7c00;
W.isGame = n => /\.(iso|wbfs|ciso|rvz|wia|wdf|gcm|gcz)$/i.test(n); W.isGamePart = n => /\.wbf[1-9]$/i.test(n);
const bytes = async (f, o, n) => new Uint8Array(await f.slice(o, o + n).arrayBuffer());
// Returns read(offset, length) for the plain disc
async function open(f) {
  const h = await bytes(f, 0, 0x8000), r = new W.Reader(h), kind = r.str(0, 4); if (h.length < 0x100) throw new Error(W.t`This is not a Wii game`);
  if (/^(RVZ|WIA)\x01?/.test(kind) || kind.startsWith('WDF')) throw new Error(W.t`This format is compressed. Convert the game to ISO or WBFS first, for example with Dolphin.`);
  let where = o => o, block = 0;
  if (kind === 'WBFS') { const hd = 1 << h[8]; block = 2 ** h[9]; const n = Math.ceil(143432 * 2 * S / block), t = new W.Reader(await bytes(f, hd + 0x100, 2 * n)); where = o => { const k = Math.floor(o / block), b = k < n && 2 * k + 2 <= t.length ? t.u16(2 * k) : 0; return b ? b * block + o % block : -1; }; }
  else if (kind === 'CISO') { block = new DataView(h.buffer).getUint32(4, true); const at = []; let n = 0; for (let i = 8; i < S; i++) at.push(h[i] === 1 ? n++ : -1); where = o => { const k = Math.floor(o / block); return (at[k] ?? -1) < 0 ? -1 : S + at[k] * block + o % block; }; }
  return async (o, n) => { const out = new Uint8Array(n); for (let k = 0; k < n;) { const m = block ? Math.min(n - k, block - (o + k) % block) : n - k, p = where(o + k); if (p >= 0) out.set(await bytes(f, p, m), k); k += m; } return out; };
}
// file: a File or Blob. Returns { id, title, banner }
W.openGame = async file => {
  const read = await open(file), head = new W.Reader(await read(0, 0x100)); if (head.u32(0x1c) === 0xc2339f3d) throw new Error(W.t`This is a GameCube game. It has no Wii banner.`);
  if (head.u32(0x18) !== 0x5d1c9ea3) throw new Error(W.t`This is not a Wii game`); const G = { id: head.str(0, 6), title: head.str(0x20, 64).trim() }, clear = head.u8(0x61) === 1;
  const T = new W.Reader(await read(0x40000, 32)), list = []; for (let g = 0; g < 4; g++) { const n = T.u32(8 * g), at = T.u32(8 * g + 4) * 4; if (!n || n > 32) continue; const p = new W.Reader(await read(at, 8 * n)); for (let i = 0; i < n; i++) list.push([p.u32(8 * i) * 4, p.u32(8 * i + 4)]); }
  const at = list.find(p => p[1] === 0)?.[0]; if (!at) throw new Error(W.t`The game has no data partition`);
  const P = new W.Reader(await read(at, 0x2c0)), iv = new Uint8Array(16); iv.set(P.b.subarray(0x1dc, 0x1e4)); const key = W.aesCbcDecrypt(W.keys[P.u8(0x1f1)] ?? W.keys[0], iv, P.b.subarray(0x1bf, 0x1cf)), start = at + P.u32(0x2b8) * 4;
  const data = async (o, n) => { const a = Math.floor(o / D), b = Math.ceil((o + n) / D), raw = await read(start + a * S, (b - a) * S), out = new Uint8Array((b - a) * D); for (let i = 0; i < b - a; i++) { const c = raw.subarray(i * S, (i + 1) * S); out.set(clear ? c.subarray(0x400) : W.aesCbcDecrypt(key, c.subarray(0x3d0, 0x3e0), c.subarray(0x400)), i * D); } return out.subarray(o - a * D, o - a * D + n); };
  const boot = new W.Reader(await data(0, 0x440)); if (boot.u32(0x18) !== 0x5d1c9ea3) throw new Error(W.t`The game cannot be decrypted`);
  const size = boot.u32(0x428) * 4; if (size > 32 << 20) throw new Error(W.t`The game cannot be decrypted`); const fst = new W.Reader(await data(boot.u32(0x424) * 4, size)), n = fst.u32(8);
  for (let i = 1; i < n;) { const e = 12 * i; if (fst.u8(e)) { i = Math.max(i + 1, fst.u32(e + 8)); continue; } if (fst.str(12 * n + (fst.u32(e) & 0xffffff)).toLowerCase() === 'opening.bnr') { const len = fst.u32(e + 8); if (len > 16 << 20) break; G.banner = await data(fst.u32(e + 4) * 4, len); return G; } i++; }
  throw new Error(W.t`The game has no banner (opening.bnr)`);
};
})();
