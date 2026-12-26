// Writers: puts banners, programs and WADs together. The counterpart of format.js and wad.js.
(() => {
  const W = (globalThis.W ??= {}),
    view = b => new DataView(b.buffer, b.byteOffset, b.byteLength),
    up = (n, a) => Math.ceil(n / a) * a;
  const join = parts => {
    const out = new Uint8Array(parts.reduce((s, p) => s + p.length, 0));
    let o = 0;
    for (const p of parts) {
      out.set(p, o);
      o += p.length;
    }
    return out;
  };
  const fill = (b, a) => (b.length % a ? join([b, new Uint8Array(up(b.length, a) - b.length)]) : b);
  const unhex = s => Uint8Array.from(s.match(/../g) ?? [], x => parseInt(x, 16)),
    ascii = s => Uint8Array.from(s, c => c.charCodeAt(0));
  W.join = join;
  W.ascii = ascii;

  // ---------- compression and archives ----------
  // Wii LZ77 (type 0x10) with the "LZ77" mark that the menu expects
  W.lz77pack = b => {
    const n = b.length,
      out = new Uint8Array(n + (n >> 3) + 16),
      head = new Int32Array(1 << 15).fill(-1),
      prev = new Int32Array(n),
      key = i => ((b[i] << 10) ^ (b[i + 1] << 5) ^ b[i + 2]) & 0x7fff;
    out.set([0x4c, 0x5a, 0x37, 0x37, 0x10, n & 255, (n >> 8) & 255, (n >> 16) & 255]);
    let o = 8,
      i = 0;
    const note = k => {
      if (k + 2 < n) {
        const h = key(k);
        prev[k] = head[h];
        head[h] = k;
      }
    };
    while (i < n) {
      const flag = o++;
      let f = 0;
      for (let k = 7; k >= 0 && i < n; k--) {
        let len = 0,
          off = 0;
        if (i + 2 < n)
          for (let c = head[key(i)], tries = 48; c >= 0 && i - c <= 4096 && tries--; c = prev[c]) {
            if (i - c < 2 || b[c + len] !== b[i + len]) continue; // one byte back does not suit every unpacker
            let m = 0;
            while (m < 18 && i + m < n && b[c + m] === b[i + m]) m++;
            if (m > len) {
              len = m;
              off = i - c;
              if (m === 18) break;
            }
          }
        if (len > 2) {
          f |= 1 << k;
          out[o++] = ((len - 3) << 4) | ((off - 1) >> 8);
          out[o++] = off - 1;
          while (len--) note(i++);
        } else {
          out[o++] = b[i];
          note(i++);
        }
      }
      out[flag] = f;
    }
    return fill(out.slice(0, o), 4);
  };
  // files: [[path, bytes], ...] in the wanted order, e.g. '/arc/blyt/icon.brlyt'
  W.u8pack = files => {
    const root = { dirs: new Map(), files: [] };
    for (const [p, d] of files) {
      const parts = p.split('/').filter(Boolean),
        name = parts.pop();
      let at = root;
      for (const k of parts) {
        if (!at.dirs.has(k)) {
          const x = { dirs: new Map(), files: [] };
          at.dirs.set(k, x);
          at.files.push([k, x]);
        }
        at = at.dirs.get(k);
      }
      at.files.push([name, d]);
    }
    const nodes = [{ dir: true, name: '', parent: 0 }],
      walk = (dir, me) => {
        for (const [name, d] of dir.files) {
          const n = { name, dir: !(d instanceof Uint8Array), parent: me, data: d },
            k = nodes.push(n) - 1;
          if (n.dir) {
            walk(d, k);
            n.end = nodes.length;
          }
        }
      };
    walk(root, 0);
    nodes[0].end = nodes.length;
    const names = [];
    let at = 0;
    for (const n of nodes) {
      n.str = at;
      const s = ascii(n.name + '\0');
      names.push(s);
      at += s.length;
    }
    const table = 12 * nodes.length + at,
      start = up(32 + table, 64),
      body = [];
    let pos = start;
    for (const n of nodes)
      if (!n.dir) {
        n.at = pos;
        const d = fill(n.data, 32);
        body.push(d);
        pos += d.length;
      }
    const out = new Uint8Array(pos),
      v = view(out);
    v.setUint32(0, 0x55aa382d);
    v.setUint32(4, 32);
    v.setUint32(8, table);
    v.setUint32(12, start);
    nodes.forEach((n, i) => {
      const e = 32 + 12 * i;
      v.setUint32(e, (n.dir ? 0x1000000 : 0) + n.str);
      v.setUint32(e + 4, n.dir ? n.parent : n.at);
      v.setUint32(e + 8, n.dir ? n.end : n.data.length);
    });
    out.set(join(names), 32 + 12 * nodes.length);
    out.set(join(body), start);
    return out;
  };

  // ---------- textures ----------
  // Average of the covered area when shrinking, otherwise between the four neighbours
  W.resize = (src, w, h, W2, H2) => {
    if (w === W2 && h === H2) return src;
    const out = new Uint8Array(W2 * H2 * 4),
      kx = w / W2,
      ky = h / H2;
    for (let y = 0; y < H2; y++)
      for (let x = 0; x < W2; x++) {
        let r = 0,
          g = 0,
          b = 0,
          a = 0,
          sum = 0;
        const span = (i, k, n) => {
            if (k > 1) return [i * k, (i + 1) * k];
            const c = Math.min(n - 1, Math.max(0, (i + 0.5) * k - 0.5));
            return [c, c + 1];
          },
          [x0, x1] = span(x, kx, w),
          [y0, y1] = span(y, ky, h);
        for (let q = Math.floor(y0); q < y1; q++) {
          const wy = Math.min(q + 1, y1) - Math.max(q, y0),
            sy = Math.min(q, h - 1);
          for (let p = Math.floor(x0); p < x1; p++) {
            const f = wy * (Math.min(p + 1, x1) - Math.max(p, x0)),
              i = 4 * (sy * w + Math.min(p, w - 1)),
              al = src[i + 3] * f;
            r += src[i] * al;
            g += src[i + 1] * al;
            b += src[i + 2] * al;
            a += al;
            sum += f;
          }
        }
        const o = 4 * (y * W2 + x);
        if (a) {
          out[o] = r / a + 0.5;
          out[o + 1] = g / a + 0.5;
          out[o + 2] = b / a + 0.5;
        }
        out[o + 3] = a / sum + 0.5;
      }
    return out;
  };
  // To the nearest step, always rounding down would make pictures darker
  const to = (v, max) => Math.round((v * max) / 255),
    c565 = (r, g, b) => (to(r, 31) << 11) | (to(g, 63) << 5) | to(b, 31),
    c5a3 = (r, g, b, a) =>
      a > 238
        ? 0x8000 | (to(r, 31) << 10) | (to(g, 31) << 5) | to(b, 31)
        : (to(a, 7) << 12) | (to(r, 15) << 8) | (to(g, 15) << 4) | to(b, 15),
    SIZE = {
      0: [8, 8, 32],
      1: [8, 4, 32],
      2: [8, 4, 32],
      3: [4, 4, 32],
      4: [4, 4, 32],
      5: [4, 4, 32],
      6: [4, 4, 64],
      14: [8, 8, 32],
    };
  function cmpr(px, out, o) {
    // 4 x 4 pixels: the two ends of the longest axis through the colours
    const solid = [];
    let clear = false;
    for (let i = 0; i < 16; i++)
      if (px[4 * i + 3] < 128) clear = true;
      else solid.push(i);
    const v = view(out);
    if (!solid.length) {
      v.setUint32(o, 0x0000ffff);
      v.setUint32(o + 4, 0xffffffff);
      return;
    }
    let A = solid[0],
      B = A,
      far = -1;
    for (const i of solid)
      for (const j of solid) {
        const d = (px[4 * i] - px[4 * j]) ** 2 + (px[4 * i + 1] - px[4 * j + 1]) ** 2 + (px[4 * i + 2] - px[4 * j + 2]) ** 2;
        if (d > far) {
          far = d;
          A = i;
          B = j;
        }
      }
    let a = c565(px[4 * A], px[4 * A + 1], px[4 * A + 2]),
      b = c565(px[4 * B], px[4 * B + 1], px[4 * B + 2]);
    if (clear ? a > b : a < b) [a, b] = [b, a];
    if (!clear && a === b) {
      if (b) b--;
      else a++;
    }
    v.setUint16(o, a);
    v.setUint16(o + 2, b);
    const pal = new Uint8Array(16),
      rgb = (c, k) => {
        pal[k] = ((c >> 11) * 255) / 31;
        pal[k + 1] = (((c >> 5) & 63) * 255) / 63;
        pal[k + 2] = ((c & 31) * 255) / 31;
      };
    rgb(a, 0);
    rgb(b, 4);
    for (let k = 0; k < 3; k++)
      if (clear) pal[8 + k] = (pal[k] + pal[4 + k]) >> 1;
      else {
        pal[8 + k] = (pal[k] * 5 + pal[4 + k] * 3) >> 3;
        pal[12 + k] = (pal[k] * 3 + pal[4 + k] * 5) >> 3;
      }
    for (let y = 0; y < 4; y++) {
      let bits = 0;
      for (let x = 0; x < 4; x++) {
        const i = 4 * (4 * y + x);
        let best = 3,
          d0 = 1e9;
        if (px[i + 3] >= 128)
          for (let c = 0; c < (clear ? 3 : 4); c++) {
            const d = (px[i] - pal[4 * c]) ** 2 + (px[i + 1] - pal[4 * c + 1]) ** 2 + (px[i + 2] - pal[4 * c + 2]) ** 2;
            if (d < d0) {
              d0 = d;
              best = c;
            }
          }
        bits = (bits << 2) | best;
      }
      out[o + 4 + y] = bits;
    }
  }
  // Browsers turn see-through pixels black. The console mixes them into the edge of the picture when it is drawn larger, which gives a dark, jagged rim.
  // So they take the colour of the visible pixels beside them; they stay as see-through as they are
  W.bleed = (rgba, w, h) => {
    const lost = i => rgba[i + 3] < 19 && (rgba[i + 3] || !(rgba[i] | rgba[i + 1] | rgba[i + 2])),
      open = new Set();
    for (let k = 0; k < w * h; k++) if (lost(4 * k)) open.add(k);
    if (!open.size || open.size === w * h) return rgba;
    const out = rgba.slice();
    for (let ring = 0; ring < 4 && open.size; ring++) {
      const found = [];
      for (const k of open) {
        const x = k % w,
          y = (k - x) / w;
        let r = 0,
          g = 0,
          b = 0,
          n = 0;
        for (let q = Math.max(0, y - 1); q <= Math.min(h - 1, y + 1); q++)
          for (let p = Math.max(0, x - 1); p <= Math.min(w - 1, x + 1); p++) {
            const j = q * w + p;
            if (!open.has(j)) {
              r += out[4 * j];
              g += out[4 * j + 1];
              b += out[4 * j + 2];
              n++;
            }
          }
        if (n) found.push([k, r / n, g / n, b / n]);
      }
      for (const [k, ...c] of found) {
        out.set(c, 4 * k);
        open.delete(k);
      }
    }
    return out;
  };
  W.encodeTexture = (rgba, w, h, f) => {
    if ([2, 3, 5, 6].includes(f)) rgba = W.bleed(rgba, w, h);
    const [bw, bh, bs] = SIZE[f],
      out = new Uint8Array(W.texSize(f, w, h)),
      v = view(out),
      at = (x, y) => 4 * (Math.min(y, h - 1) * w + Math.min(x, w - 1));
    let p = 0;
    for (let by = 0; by < h; by += bh)
      for (let bx = 0; bx < w; bx += bw, p += bs) {
        if (f === 14) {
          const px = new Uint8Array(64);
          for (let s = 0; s < 4; s++) {
            for (let k = 0; k < 16; k++)
              px.set(
                rgba.subarray(
                  at(bx + (s & 1) * 4 + (k % 4), by + (s >> 1) * 4 + (k >> 2)),
                  at(bx + (s & 1) * 4 + (k % 4), by + (s >> 1) * 4 + (k >> 2)) + 4,
                ),
                4 * k,
              );
            cmpr(px, out, p + 8 * s);
          }
          continue;
        }
        for (let y = 0; y < bh; y++)
          for (let x = 0; x < bw; x++) {
            const i = at(bx + x, by + y),
              k = y * bw + x,
              r = rgba[i],
              g = rgba[i + 1],
              b = rgba[i + 2],
              a = rgba[i + 3],
              l = (r * 77 + g * 150 + b * 29) >> 8;
            if (f === 0) out[p + (k >> 1)] |= (((l * a) / 255) >> 4) << (k & 1 ? 0 : 4);
            else if (f === 1) out[p + k] = (l * a) / 255;
            else if (f === 2) out[p + k] = (to(a, 15) << 4) | to(l, 15);
            else if (f === 3) v.setUint16(p + 2 * k, (a << 8) | l);
            else if (f === 4) v.setUint16(p + 2 * k, c565(r, g, b));
            else if (f === 5) v.setUint16(p + 2 * k, c5a3(r, g, b, a));
            else {
              out[p + 2 * k] = a;
              out[p + 2 * k + 1] = r;
              out[p + 32 + 2 * k] = g;
              out[p + 33 + 2 * k] = b;
            }
          }
      }
    return out;
  };
  // Puts a picture into an existing texture: size and settings stay, palettes turn into plain colours
  W.tplReplace = (old, rgba, w, h) => {
    const i = W.tplInfo(old),
      r = new W.Reader(old),
      soft = rgba.some((x, k) => (k & 3) === 3 && x > 40 && x < 215),
      f = i.fmt in SIZE && !(i.fmt === 14 && soft) ? i.fmt : 5,
      data = W.encodeTexture(W.resize(rgba, w, h, i.w, i.h), i.w, i.h, f),
      out = new Uint8Array(64 + data.length),
      v = view(out),
      from = r.u32(r.u32(8));
    v.setUint32(0, 0x0020af30);
    v.setUint32(4, 1);
    v.setUint32(8, 12);
    v.setUint32(12, 20);
    out.set(old.subarray(from, from + 36), 20);
    v.setUint32(24, f);
    v.setUint32(28, 64);
    out.set(data, 64);
    return out;
  };

  // ---------- sound ----------
  // BNS with the console's ADPCM: a quarter of the size of a WAV, and it can loop
  // When the console jumps back to the loop's start it keeps the decoder's memory from the end of the sound. So the filters have to
  // forget (all poles inside the circle), and the first frame of the loop uses filter 0, which needs no memory at all.
  const COEF = [
    [0, 0],
    [1920, 0],
    [1024, 900],
    [2900, -950],
    [3400, -1400],
    [3860, -1900],
    [4000, -1980],
    [2600, -900],
  ];
  function adpcm(pcm, loop) {
    // pcm: Int16 values, returns bytes; each frame takes the filter with the least error
    const n = pcm.length,
      out = new Uint8Array(Math.ceil(n / 14) * 8),
      nib = new Int8Array(14),
      best = new Int8Array(14);
    let h1 = 0,
      h2 = 0;
    for (let f = 0, o = 0; f < n; f += 14, o += 8) {
      let least = Infinity,
        bs = 0,
        bi = 0,
        b1 = 0,
        b2 = 0;
      for (let c = 0; c < (f === loop ? 1 : 8); c++) {
        const [a, b] = COEF[c];
        let peak = 0;
        for (let i = 0, p1 = h1, p2 = h2; i < 14; i++) {
          const s = pcm[f + i] ?? 0;
          peak = Math.max(peak, Math.abs(s - ((a * p1 + b * p2) >> 11)));
          p2 = p1;
          p1 = s;
        }
        let e = 0;
        while (e < 12 && peak > 7 << e) e++;
        for (let sc = Math.max(0, e - 1); sc <= Math.min(12, e + 1); sc++) {
          let p1 = h1,
            p2 = h2,
            err = 0;
          for (let i = 0; i < 14; i++) {
            const s = pcm[f + i] ?? 0,
              g = a * p1 + b * p2,
              q = Math.max(-8, Math.min(7, Math.round((s * 2048 - g) / (2048 << sc)))),
              y = Math.max(-32768, Math.min(32767, (q * (1 << sc) * 2048 + 1024 + g) >> 11));
            nib[i] = q;
            err += (s - y) ** 2;
            if (err >= least) break;
            p2 = p1;
            p1 = y;
          }
          if (err < least) {
            least = err;
            bs = sc;
            bi = c;
            b1 = p1;
            b2 = p2;
            best.set(nib);
          }
        }
      }
      h1 = b1;
      h2 = b2;
      out[o] = (bi << 4) | bs;
      for (let i = 0; i < 14; i++) out[o + 1 + (i >> 1)] |= (best[i] & 15) << (i & 1 ? 0 : 4);
    }
    return out;
  }
  // channels: Float32Array[], loop: true repeats from loopStart
  W.bns = (channels, rate, loop = false, loopStart = 0) => {
    loopStart -= loopStart % 14;
    const ch = channels.length,
      n = channels[0].length,
      data = channels.map(c =>
        fill(
          adpcm(
            Int16Array.from(c, x => Math.max(-32768, Math.min(32767, Math.round(x * 32767)))),
            loop ? loopStart : -1,
          ),
          32,
        ),
      ),
      info = up(8 + 24 + 4 * ch + ch * 12 + ch * 48, 32),
      start = 32 + info,
      out = new Uint8Array(start + up(8, 32) + data.reduce((s, d) => s + d.length, 0)),
      v = view(out),
      i = 40;
    out.set(ascii('BNS '));
    v.setUint32(4, 0xfeff0100);
    v.setUint32(8, out.length);
    v.setUint16(12, 32);
    v.setUint16(14, 2);
    v.setUint32(16, 32);
    v.setUint32(20, info);
    v.setUint32(24, start);
    v.setUint32(28, out.length - start);
    out.set(ascii('INFO'), 32);
    v.setUint32(36, info);
    out[i] = 0;
    out[i + 1] = loop ? 1 : 0;
    out[i + 2] = ch;
    v.setUint16(i + 4, rate);
    v.setUint32(i + 8, loopStart);
    v.setUint32(i + 12, n);
    v.setUint32(i + 16, 24);
    let at = 24;
    for (let c = 0; c < ch; c++) v.setUint32(i + 24 + 4 * c, 24 + 4 * ch + 12 * c);
    at += 4 * ch + 12 * ch;
    let pos = 24; // the samples begin at a multiple of 32
    for (let c = 0; c < ch; c++) {
      const e = i + 24 + 4 * ch + 12 * c,
        a = i + at + 48 * c;
      v.setUint32(e, pos);
      v.setUint32(e + 4, at + 48 * c);
      COEF.flat().forEach((x, k) => v.setInt16(a + 2 * k, x));
      v.setUint16(a + 34, data[c][0]);
      if (loop) {
        const f = (loopStart / 14) * 8,
          back = loopStart ? W.dspDecode(data[c], 0, loopStart, COEF.flat(), 0, 0) : [];
        v.setUint16(a + 40, data[c][f]);
        v.setInt16(a + 42, Math.round((back[loopStart - 1] ?? 0) * 32768));
        v.setInt16(a + 44, Math.round((back[loopStart - 2] ?? 0) * 32768));
      }
      out.set(data[c], start + 8 + pos);
      pos += data[c].length;
    }
    out.set(ascii('DATA'), start);
    v.setUint32(start + 4, out.length - start);
    return out;
  };

  // ---------- banner ----------
  W.imd5 = data => {
    const out = new Uint8Array(32 + data.length),
      v = view(out);
    out.set(ascii('IMD5'));
    v.setUint32(4, data.length);
    out.set(unhex(W.md5(data)), 16);
    out.set(data, 32);
    return out;
  };
  const plain = raw => {
    const b = raw[0] === 0x49 && raw[1] === 0x4d && raw[2] === 0x44 ? raw.subarray(32) : raw;
    return b[0] === 0x4c && b[1] === 0x5a && b[2] === 0x37 && b[3] === 0x37 ? W.lz77(b) : b;
  };
  // Part from an unpacked archive or sound file, ready for the banner
  W.packPart = (data, compress = true) => W.imd5(compress ? W.lz77pack(data) : fill(data, 4));
  // old: a banner file (or null); parts: { icon, banner, sound } as stored, i.e. with their checksum header; names: { ENG: [line, line], ... } or one name for all
  W.packBanner = (old, parts = {}, names = null, prefix = 0x40) => {
    const B = old && W.parseBanner(old),
      files = {};
    for (const k of ['banner', 'icon', 'sound']) {
      files[k] = parts[k] ?? B?.parts[k]?.raw;
      if (!files[k]) throw new Error(W.t`${k}.bin is missing`);
    }
    const body = W.u8pack(['banner', 'icon', 'sound'].map(k => [`/meta/${k}.bin`, files[k]])),
      out = new Uint8Array(prefix + 0x600 + body.length),
      h = out.subarray(prefix, prefix + 0x600),
      v = view(h);
    if (B) {
      h.set(old.subarray(B.offset, B.offset + 0x600));
      if (prefix && B.offset) out.set(old.subarray(0, Math.min(prefix, B.offset)));
    }
    h.set(ascii('IMET'), 0x40);
    v.setUint32(0x44, 0x600);
    v.setUint32(0x48, 3);
    ['icon', 'banner', 'sound'].forEach((k, i) => v.setUint32(0x4c + 4 * i, plain(files[k]).length));
    if (names) {
      const all =
        typeof names === 'string'
          ? Object.fromEntries(W.LANG.filter(l => !['CHN', 'CHT'].includes(l)).map(l => [l, W.lines(names)]))
          : names;
      h.fill(0, 0x5c, 0x5c + 840);
      W.LANG.forEach((l, i) =>
        all[l]?.forEach((s, k) =>
          [...s.slice(0, all[l].length > 1 ? 21 : 41)].forEach((c, q) =>
            v.setUint16(0x5c + 84 * i + 42 * k + 2 * q, c.charCodeAt(0)),
          ),
        ),
      );
    }
    h.fill(0, 0x5f0);
    h.set(unhex(W.md5(h)), 0x5f0);
    out.set(body, prefix + 0x600);
    return out;
  };
  // The menu has two lines of 20 characters
  W.lines = s => {
    s = s.trim().replace(/\s+/g, ' ');
    if (s.length <= 20) return [s];
    const c = s.lastIndexOf(' ', 20);
    return c > 0 ? [s.slice(0, c), s.slice(c + 1, c + 21)] : [s.slice(0, 41)];
  };
  W.repack = (raw, change) => {
    // changes files inside icon.bin or banner.bin; change(map) edits a Map of path -> bytes
    const A = W.u8(plain(raw)),
      m = new Map(A.names.map(n => [n, A.get(n.toLowerCase())]));
    change(m);
    return W.packPart(W.u8pack([...m]));
  };

  // ---------- WAD ----------
  const aes = async (key, iv, data) =>
    new Uint8Array(
      await crypto.subtle.encrypt(
        { name: 'AES-CBC', iv },
        await crypto.subtle.importKey('raw', key, 'AES-CBC', false, ['encrypt']),
        fill(data, 16),
      ),
      0,
      up(data.length, 16),
    );
  // Empty signature, and a counter in unused bytes until the checksum starts with zero, as every WAD tool does it
  const fakesign = async (b, at) => {
    b.fill(0, 4, 0x104);
    const v = view(b);
    for (let n = 0; n < 65536; n++) {
      v.setUint16(at, n);
      if ((await W.sha1(b.subarray(0x140))).startsWith('00')) return b;
    }
    throw new Error('fakesign');
  };
  // source: bytes of a complete WAD. change: { banner, contents, id, region }
  //   banner: new content 0. contents: Map of index -> bytes for other ones
  W.buildWad = async (source, change = {}) => {
    const P = await W.openWad(source, '', W.keys);
    if (P.usedKey === undefined) throw new Error(W.t`The matching key is missing.`);
    if (P.contents.some(c => !c.data || c.ok === false)) throw new Error(W.t`The WAD is damaged and cannot be changed.`);
    const cert = source.slice(64, 64 + new W.Reader(source).u32(8)),
      tik = P.tik.slice(),
      tmd = P.tmd.slice(),
      t = view(tik),
      m = view(tmd),
      id = change.id ? P.id.slice(0, 8) + W.hex(ascii(change.id)) : P.id;
    // The title key is encrypted with the title ID, so it has to follow it
    const iv = x => {
        const b = new Uint8Array(16);
        b.set(unhex(x));
        return b;
      },
      common = W.keys[P.usedKey],
      key = W.aesCbcDecrypt(common, iv(P.tikId), P.tik.subarray(0x1bf, 0x1cf));
    tik.set(await aes(common, iv(id), key), 0x1bf);
    tik.set(unhex(id), 0x1dc);
    tmd.set(unhex(id), 0x18c);
    if (change.region !== undefined) m.setUint16(0x19c, change.region);
    const body = [];
    let total = 0;
    for (const [i, c] of P.contents.entries()) {
      const data = c.index === 0 && change.banner ? change.banner : (change.contents?.get(c.index) ?? c.data),
        v = new Uint8Array(16),
        e = 0x1e4 + 36 * i;
      v[0] = c.index >> 8;
      v[1] = c.index;
      m.setUint32(e + 8, 0);
      m.setUint32(e + 12, data.length);
      tmd.set(unhex(await W.sha1(data)), e + 16);
      const enc = fill(await aes(key, v, data), 64);
      body.push(enc);
      total += enc.length;
    }
    await fakesign(tik, 0x1f2);
    await fakesign(tmd, 0x1e2);
    const head = new Uint8Array(64),
      h = view(head);
    h.setUint32(0, 32);
    h.setUint32(4, 0x49730000);
    [cert.length, 0, tik.length, tmd.length, total, 0].forEach((x, i) => h.setUint32(8 + 4 * i, x));
    return join([head, fill(cert, 64), fill(tik, 64), fill(tmd, 64), ...body]);
  };

  // ---------- ZIP without compression, for several files at once ----------
  const CRC = Uint32Array.from({ length: 256 }, (_, n) => {
    for (let k = 0; k < 8; k++) n = n & 1 ? (n >>> 1) ^ 0xedb88320 : n >>> 1;
    return n;
  });
  W.zip = files => {
    const parts = [],
      list = [];
    let at = 0;
    for (const [name, d] of files) {
      let c = -1;
      for (let i = 0; i < d.length; i++) c = CRC[(c ^ d[i]) & 255] ^ (c >>> 8);
      c = ~c >>> 0;
      const n = new TextEncoder().encode(name),
        h = new Uint8Array(30 + n.length),
        v = view(h),
        e = new Uint8Array(46 + n.length),
        w = view(e);
      v.setUint32(0, 0x504b0304);
      v.setUint16(4, 20, true);
      v.setUint16(6, 0x800, true);
      v.setUint16(12, 0x21, true);
      v.setUint32(14, c, true);
      v.setUint32(18, d.length, true);
      v.setUint32(22, d.length, true);
      v.setUint16(26, n.length, true);
      h.set(n, 30);
      w.setUint32(0, 0x504b0102);
      w.setUint16(4, 20, true);
      e.set(h.subarray(4, 30), 6);
      w.setUint32(42, at, true);
      e.set(n, 46);
      parts.push(h, d);
      list.push(e);
      at += h.length + d.length;
    }
    const dir = join(list),
      end = new Uint8Array(22),
      v = view(end);
    v.setUint32(0, 0x504b0506);
    v.setUint16(8, list.length, true);
    v.setUint16(10, list.length, true);
    v.setUint32(12, dir.length, true);
    v.setUint32(16, at, true);
    return new Blob([...parts, dir, end], { type: 'application/zip' });
  };
})();
