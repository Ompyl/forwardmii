// Changes inside an icon or banner: the elements of a layout (BRLYT) and their movements (BRLAN).
// Whatever is not changed stays byte for byte as it was.
(() => {
  const W = (globalThis.W ??= {}),
    view = b => new DataView(b.buffer, b.byteOffset, b.byteLength),
    PANES = ['pan1', 'bnd1', 'pic1', 'wnd1', 'txt1'];
  const put = (b, o, s, n) => {
      b.fill(0, o, o + n);
      b.set(W.ascii(s.slice(0, n)), o);
    },
    text = (b, o, n) => new W.Reader(b).str(o, n),
    four = b => (b.length % 4 ? W.join([b, new Uint8Array(4 - (b.length % 4))]) : b);
  const section = (magic, body) => {
    const b = four(W.join([W.ascii(magic), new Uint8Array(4), body]));
    view(b).setUint32(4, b.length);
    return b;
  };
  const pack = (head, parts) => {
    const h = head.slice(),
      v = view(h),
      out = W.join([h, ...parts]);
    v.setUint32(8, out.length);
    v.setUint16(14, parts.length);
    out.set(h);
    return out;
  };
  const names = list => {
    // count, then a table of places, then the names themselves
    const table = new Uint8Array(4 + 8 * list.length),
      v = view(table),
      s = [];
    v.setUint16(0, list.length);
    let at = 8 * list.length;
    list.forEach((n, i) => {
      v.setUint32(4 + 8 * i, at);
      s.push(W.ascii(n + '\0'));
      at += n.length + 1;
    });
    return W.join([table, ...s]);
  };

  // ---------- layout ----------
  class Layout {
    constructor(bytes) {
      this.head = bytes.slice(0, view(bytes).getUint16(12));
      this.parts = [...W.sections(new W.Reader(bytes), 'RLYT')].map(x => x[1].b.slice());
    }
    bytes() {
      return pack(this.head, this.parts);
    }
    magic(i) {
      return text(this.parts[i], 0, 4);
    }
    name(i) {
      return text(this.parts[i], 12, 16);
    }
    find(name) {
      return this.parts.findIndex((b, i) => PANES.includes(this.magic(i)) && this.name(i) === name);
    }
    index(magic) {
      return this.parts.findIndex((b, i) => this.magic(i) === magic);
    }
    // An element and everything inside it: first section, and the one after the last
    range(i) {
      let e = i + 1;
      if (this.parts[e] && this.magic(e) === 'pas1')
        for (let deep = 0; e < this.parts.length;) {
          const m = this.magic(e++);
          if (m === 'pas1') deep++;
          if (m === 'pae1' && !--deep) break;
        }
      return [i, e];
    }
    // field: t, r, s, size (number k of it), alpha, vis, vc (corner * 4 + colour)
    set(name, field, k, v) {
      const b = this.parts[this.find(name)],
        d = view(b),
        at = { t: 36, r: 48, s: 60, size: 68 }[field];
      if (at) return d.setFloat32(at + 4 * k, v);
      v = Math.max(0, Math.min(255, Math.round(v)));
      if (field === 'alpha') b[10] = v;
      if (field === 'vis') b[8] = (b[8] & ~1) | (v ? 1 : 0);
      if (field === 'vc') {
        const m = text(b, 0, 4),
          o = m === 'pic1' ? 0x4c : m === 'txt1' ? 0x5c : m === 'wnd1' ? d.getUint32(0x60) : 0;
        if (o) b[o + k] = v;
      }
    }
    setText(name, s) {
      const i = this.find(name),
        b = this.parts[i],
        at = view(b).getUint32(0x58),
        out = new Uint8Array(at + 2 * s.length + 2),
        v = view(out);
      out.set(b.subarray(0, at));
      [...s]
        .join('')
        .split('')
        .forEach((c, k) => v.setUint16(at + 2 * k, c.charCodeAt(0)));
      v.setUint16(0x4c, Math.max(v.getUint16(0x4c), 2 * s.length + 2));
      v.setUint16(0x4e, 2 * s.length + 2);
      this.parts[i] = section('txt1', out.subarray(8));
    }
    taken() {
      return new Set(this.parts.filter((b, i) => PANES.includes(this.magic(i))).map(b => text(b, 12, 16)));
    }
    free(name, max = 16, used = this.taken()) {
      const base = name.replace(/_\d+$/, '');
      for (let k = 2; ; k++) {
        const n = base.slice(0, max - 1 - String(k).length) + '_' + k;
        if (!used.has(n)) return n;
      }
    }
    groups(f) {
      this.parts = this.parts.map((b, i) => {
        if (this.magic(i) !== 'grp1') return b;
        const n = view(b).getUint16(24),
          old = Array.from({ length: n }, (_, k) => text(b, 28 + 16 * k, 16)),
          now = f(old);
        if (now.join('\n') === old.join('\n')) return b;
        const out = new Uint8Array(20 + 16 * now.length),
          v = view(out);
        out.set(b.subarray(8, 24));
        v.setUint16(16, now.length);
        now.forEach((x, k) => put(out, 20 + 16 * k, x, 16));
        return section('grp1', out);
      });
    }
    remove(name) {
      // returns the names of everything that went with it
      const [a, e] = this.range(this.find(name)),
        gone = [];
      for (let i = a; i < e; i++) if (PANES.includes(this.magic(i))) gone.push(this.name(i));
      this.parts.splice(a, e - a);
      if (this.magic(a - 1) === 'pas1' && this.magic(a) === 'pae1') this.parts.splice(a - 1, 2);
      this.groups(l => l.filter(n => !gone.includes(n)));
      return gone;
    }
    copy(name) {
      // the copy lies right on top of the original; returns [[old name, new name], ...]
      const [a, e] = this.range(this.find(name)),
        used = this.taken(),
        map = [],
        twin = this.parts.slice(a, e).map(b => {
          b = b.slice();
          if (PANES.includes(text(b, 0, 4))) {
            const n = text(b, 12, 16),
              m = this.free(n, 16, used);
            used.add(m);
            put(b, 12, m, 16);
            map.push([n, m]);
          }
          return b;
        });
      this.parts.splice(e, 0, ...twin);
      const to = new Map(map);
      this.groups(l => l.flatMap(n => (to.has(n) ? [n, to.get(n)] : [n])));
      return map;
    }
    // The neighbours an element can change places with: the one drawn before and the one drawn after it
    beside(name) {
      const i = this.find(name),
        [, e] = this.range(i),
        next = this.parts[e] && PANES.includes(this.magic(e)) ? e : -1;
      let prev = -1,
        deep = 0;
      for (let k = i - 1; k >= 0 && prev < 0; k--) {
        const m = this.magic(k);
        if (m === 'pae1') deep++;
        else if (m === 'pas1') {
          if (!deep--) break;
        } else if (!deep) {
          if (PANES.includes(m)) prev = k;
          else break;
        }
      }
      return { prev, next };
    }
    move(name, up) {
      const i = this.find(name),
        { prev, next } = this.beside(name),
        k = up ? next : prev;
      if (k < 0) return false;
      const a = Math.min(i, k),
        [, m] = this.range(a),
        [, e] = this.range(m);
      this.parts.splice(a, e - a, ...this.parts.slice(m, e), ...this.parts.slice(a, m));
      return true;
    }

    // ----- pictures and materials -----
    textures() {
      const i = this.index('txl1');
      if (i < 0) return [];
      const r = new W.Reader(this.parts[i]);
      return Array.from({ length: r.u16(8) }, (_, k) => r.str(12 + r.u32(12 + 8 * k)));
    }
    texture(name) {
      const l = this.textures(),
        k = l.indexOf(name);
      if (k >= 0) return k;
      const i = this.index('txl1'),
        b = section('txl1', names([...l, name]));
      if (i < 0) this.parts.splice(1, 0, b);
      else this.parts[i] = b;
      return l.length;
    }
    // Takes a picture off the list; the numbers behind it move up. Materials that still name it get the first one
    dropTexture(name) {
      const l = this.textures(),
        k = l.indexOf(name);
      if (k < 0) return;
      const M = this.materials();
      for (const m of M)
        for (let q = 0; q < Layout.places(m).mapCount; q++) {
          const v = view(m),
            n = v.getUint16(64 + 4 * q);
          v.setUint16(64 + 4 * q, n === k ? 0 : n > k ? n - 1 : n);
        }
      this.setMaterials(M);
      this.parts[this.index('txl1')] = section('txl1', names(l.filter((_, i) => i !== k)));
    }
    // Puts elements on top of everything
    insert(parts) {
      const root = this.parts.findIndex((b, i) => PANES.includes(this.magic(i))),
        [, e] = this.range(root);
      if (e === root + 1)
        this.parts.splice(e, 0, section('pas1', new Uint8Array(0)), ...parts, section('pae1', new Uint8Array(0)));
      else this.parts.splice(e - 1, 0, ...parts);
    }
    materials() {
      const i = this.index('mat1');
      if (i < 0) return [];
      const b = this.parts[i],
        r = new W.Reader(b),
        at = Array.from({ length: r.u16(8) }, (_, k) => r.u32(12 + 4 * k));
      return at.map(o => b.slice(o, Math.min(b.length, ...at.filter(x => x > o))));
    }
    setMaterials(list) {
      const table = new Uint8Array(4 + 4 * list.length),
        v = view(table);
      v.setUint16(0, list.length);
      let at = 8 + table.length;
      list.forEach((m, k) => {
        v.setUint32(4 + 4 * k, at);
        at += m.length;
      });
      const b = section('mat1', W.join([table, ...list])),
        i = this.index('mat1');
      if (i < 0) this.parts.splice(this.index('txl1') + 1, 0, b);
      else this.parts[i] = b;
    }
    usedBy(mat) {
      return this.parts.filter((b, i) => {
        const m = this.magic(i),
          v = view(b);
        return m === 'pic1'
          ? v.getUint16(0x5c) === mat
          : m === 'txt1'
            ? v.getUint16(0x50) === mat
            : m === 'wnd1'
              ? v.getUint16(v.getUint32(0x60) + 16) === mat ||
                Array.from({ length: b[0x5c] }, (_, k) => v.getUint16(v.getUint32(v.getUint32(0x64) + 4 * k))).includes(mat)
              : false;
      }).length;
    }
    // Where the optional parts of a material begin
    static places(m) {
      const f = view(m).getUint32(60),
        at = { maps: 64 };
      at.srt = at.maps + 4 * (f & 15);
      at.gen = at.srt + 20 * ((f >> 4) & 15);
      at.chan = at.gen + 4 * ((f >> 8) & 15);
      at.colour = at.chan + 4 * ((f >> 25) & 1);
      at.swap = at.colour + 4 * ((f >> 27) & 1);
      at.ind = at.swap + 4 * ((f >> 12) & 1);
      at.stages = at.ind + 20 * ((f >> 13) & 3);
      at.tev = at.stages + 4 * ((f >> 15) & 7);
      at.alpha = at.tev + 16 * ((f >> 18) & 31);
      at.blend = at.alpha + 4 * ((f >> 23) & 1);
      return {
        ...at,
        flags: f,
        maps: at.maps,
        mapCount: f & 15,
        srtCount: (f >> 4) & 15,
        genCount: (f >> 8) & 15,
        hasBlend: (f >> 24) & 1,
      };
    }
    matOf(name) {
      const b = this.parts[this.find(name)],
        m = text(b, 0, 4),
        v = view(b);
      return m === 'pic1'
        ? v.getUint16(0x5c)
        : m === 'txt1'
          ? v.getUint16(0x50)
          : m === 'wnd1'
            ? v.getUint16(v.getUint32(0x60) + 16)
            : -1;
    }
    // Gives an element a material of its own if others use the same one. Returns [old, new] name if that happened
    own(name) {
      const i = this.find(name),
        k = this.matOf(name);
      if (k < 0 || this.usedBy(k) < 2) return null;
      const M = this.materials(),
        m = M[k].slice(),
        old = text(m, 0, 20),
        now = this.free(old, 20, new Set(M.map(x => text(x, 0, 20)))),
        b = this.parts[i],
        v = view(b),
        kind = this.magic(i);
      put(m, 0, now, 20);
      M.push(m);
      v.setUint16(kind === 'pic1' ? 0x5c : kind === 'txt1' ? 0x50 : v.getUint32(0x60) + 16, M.length - 1);
      this.setMaterials(M);
      return [old, now];
    }
    // f gets the material's bytes and may return longer ones
    material(name, f) {
      const M = this.materials(),
        k = this.matOf(name);
      if (k < 0) return;
      M[k] = f(M[k], Layout.places(M[k]), view(M[k])) ?? M[k];
      this.setMaterials(M);
    }
    // What happens beyond the edge of the first picture: 0 the edge goes on, 1 it repeats
    setWrap(name, s, t) {
      this.material(name, (m, at) => {
        if (at.mapCount) m.set([(m[at.maps + 2] & ~3) | s, (m[at.maps + 3] & ~3) | t], at.maps + 2);
      });
    }
    // glow: the element adds its light to what is behind it
    setGlow(name, on) {
      this.material(name, (m, at) => {
        const blend = on ? [1, 4, 1, 0] : [1, 4, 5, 0];
        if (at.hasBlend) return void m.set(blend, at.blend);
        const out = new Uint8Array(at.blend + 4);
        out.set(m.subarray(0, at.blend));
        out.set(blend, at.blend);
        view(out).setUint32(60, at.flags | (1 << 24));
        return out;
      });
    }
    // Mirrors the picture inside a picture element
    flip(name, upright) {
      const b = this.parts[this.find(name)],
        v = view(b);
      if (text(b, 0, 4) !== 'pic1') return;
      for (let n = 0; n < b[0x5e]; n++) {
        const q = Array.from({ length: 8 }, (_, k) => v.getFloat32(0x60 + 32 * n + 4 * k)),
          order = upright ? [2, 3, 0, 1] : [1, 0, 3, 2];
        order.forEach((from, to) => {
          v.setFloat32(0x60 + 32 * n + 8 * to, q[2 * from]);
          v.setFloat32(0x64 + 32 * n + 8 * to, q[2 * from + 1]);
        });
      }
    }
    setFontSize(name, w, h) {
      const v = view(this.parts[this.find(name)]);
      v.setFloat32(0x64, w);
      v.setFloat32(0x68, h);
    }
    fonts() {
      const i = this.index('fnl1');
      if (i < 0) return [];
      const r = new W.Reader(this.parts[i]);
      return Array.from({ length: r.u16(8) }, (_, k) => r.str(12 + r.u32(12 + 8 * k)));
    }
    font(name) {
      const l = this.fonts(),
        k = l.indexOf(name);
      if (k >= 0) return k;
      const i = this.index('fnl1'),
        b = section('fnl1', names([...l, name]));
      if (i < 0) this.parts.splice(this.index('txl1') + 1 || 1, 0, b);
      else this.parts[i] = b;
      return l.length;
    }
    // Another picture for one element; a material that others use as well is copied first. Returns [old, new] name of the material if that happened
    use(name, tex) {
      const b = this.parts[this.find(name)],
        v = view(b),
        M = this.materials();
      let k = v.getUint16(0x5c),
        more = null;
      const old = text(M[k], 0, 20);
      if (this.usedBy(k) > 1) {
        const m = M[k].slice(),
          n = this.free(old, 20, new Set(M.map(x => text(x, 0, 20))));
        put(m, 0, n, 20);
        k = M.push(m) - 1;
        v.setUint16(0x5c, k);
        more = [old, n];
      }
      view(M[k]).setUint16(64, this.texture(tex));
      this.setMaterials(M);
      return more;
    }
    // A new picture on top of everything, in the middle
    add(name, tex, w, h) {
      const M = this.materials(),
        m = new Uint8Array(92),
        v = view(m),
        used = this.taken();
      if (used.has(name)) name = this.free(name, 16, used);
      const mat = M.some(x => text(x, 0, 20) === name) ? this.free(name, 20, new Set(M.map(x => text(x, 0, 20)))) : name;
      put(m, 0, mat, 20);
      for (let k = 4; k < 12; k++) v.setInt16(20 + 2 * k, 255);
      m.fill(255, 44, 60);
      v.setUint32(60, 0x111);
      v.setUint16(64, this.texture(tex));
      v.setFloat32(80, 1);
      v.setFloat32(84, 1);
      m.set([1, 4, 30, 0], 88);
      this.setMaterials([...M, m]); // one picture, its placement, its coordinates
      const p = new Uint8Array(128),
        d = view(p),
        root = this.parts.findIndex((b, i) => PANES.includes(this.magic(i)));
      p.set(W.ascii('pic1'));
      d.setUint32(4, 128);
      p[8] = this.parts[root][8] & 4 ? 1 : 5;
      p[9] = 4;
      p[10] = 255;
      put(p, 12, name, 16);
      [0, 0, 0, 0, 0, 0, 1, 1, w, h].forEach((x, k) => d.setFloat32(36 + 4 * k, x));
      p.fill(255, 0x4c, 0x5c);
      d.setUint16(0x5c, M.length);
      p[0x5e] = 1;
      [0, 0, 1, 0, 0, 1, 1, 1].forEach((x, k) => d.setFloat32(0x60 + 4 * k, x));
      const [, e] = this.range(root);
      if (e === root + 1) this.parts.splice(e, 0, section('pas1', new Uint8Array(0)), p, section('pae1', new Uint8Array(0)));
      else this.parts.splice(e - 1, 0, p);
      return name;
    }
  }

  // ---------- movement ----------
  const HEAD = Uint8Array.from([0x52, 0x4c, 0x41, 0x4e, 0xfe, 0xff, 0, 8, 0, 0, 0, 0, 0, 16, 0, 1]);
  const TAGS = ['RLPA', 'RLTS', 'RLVI', 'RLVC', 'RLMC', 'RLTP', 'RLIM'];
  // A: what W.brlan returns; old: the file it came from, for everything else in it
  W.brlanPack = (A, old = null) => {
    const table = list => {
        const b = new Uint8Array(4 * list.length),
          v = view(b);
        let at = 0;
        list.forEach((x, i) => {
          v.setUint32(4 * i, at);
          at += x.length;
        });
        return [b, v];
      },
      shift = (v, n, by) => {
        for (let i = 0; i < n; i++) v.setUint32(4 * i, v.getUint32(4 * i) + by);
      };
    const curve = T => {
      const n = T.keys.length,
        w = T.step ? 8 : 12,
        b = new Uint8Array(12 + w * n),
        v = view(b);
      b.set([T.index, T.target, T.step ? 1 : 2]);
      v.setUint16(4, n);
      v.setUint32(8, 12);
      T.keys.forEach((k, i) => {
        v.setFloat32(12 + w * i, k[0]);
        if (T.step) v.setUint16(16 + w * i, k[1]);
        else {
          v.setFloat32(16 + w * i, k[1]);
          v.setFloat32(20 + w * i, k[2]);
        }
      });
      return b;
    };
    const items = A.items.map(it => {
      const tags = [...new Set(it.tracks.map(T => T.tag))].map(tag => {
          const c = it.tracks.filter(T => T.tag === tag).map(curve),
            h = new Uint8Array(8),
            [b, v] = table(c);
          h.set(W.ascii(tag));
          h[4] = c.length;
          shift(v, c.length, 8 + b.length);
          return W.join([h, b, ...c]);
        }),
        h = new Uint8Array(24),
        [b, v] = table(tags);
      put(h, 0, it.name, 20);
      h[20] = tags.length;
      h[21] = it.kind ?? (it.isMat ? 1 : 0);
      shift(v, tags.length, 24 + b.length);
      return W.join([h, b, ...tags]);
    });
    const tex = A.textures.map(n => W.ascii(n + '\0')),
      [tb, tv] = table(tex);
    shift(tv, tex.length, tb.length);
    const front = four(W.join([tb, ...tex])),
      [ib, iv] = table(items),
      h = new Uint8Array(12),
      hv = view(h);
    hv.setUint16(0, A.frames);
    h[2] = A.loop;
    hv.setUint16(4, tex.length);
    hv.setUint16(6, items.length);
    hv.setUint32(8, 20 + front.length);
    shift(iv, items.length, 20 + front.length + ib.length);
    const mine = section('pai1', W.join([h, front, ib, ...items])),
      parts = old ? [...W.sections(new W.Reader(old), 'RLAN')].map(([m, r]) => (m === 'pai1' ? mine : r.b)) : [mine];
    return pack(old ? old.slice(0, view(old).getUint16(12)) : HEAD, parts);
  };
  const track = (A, id, make) => {
    // id: { name, isMat, tag, index, target, step }
    let it = A.items.find(
      x =>
        x.name === id.name &&
        x.isMat === !!id.isMat &&
        x.tracks.some(T => T.tag === id.tag && T.index === (id.index ?? 0) && T.target === id.target),
    );
    if (it) return it.tracks.find(T => T.tag === id.tag && T.index === (id.index ?? 0) && T.target === id.target);
    if (!make) return null;
    it = A.items.find(x => x.name === id.name && x.isMat === !!id.isMat);
    if (!it) A.items.push((it = { name: id.name, isMat: !!id.isMat, kind: id.isMat ? 1 : 0, tracks: [] }));
    const T = { tag: id.tag, index: id.index ?? 0, target: id.target, step: !!id.step, keys: [] },
      k = it.tracks.findLastIndex(x => x.tag === id.tag);
    it.tracks.splice(k < 0 ? it.tracks.length : k + 1, 0, T);
    return T;
  };
  // How steep a curve is at a frame, in units per frame
  const slope = (T, f) => (W.curve(T, f + 0.05) - W.curve(T, f - 0.05)) / 0.1;
  // Sets the point at a frame, or a new one; s: how steep the curve runs through it
  W.setKey = (T, f, v, s = 0) => {
    const old = T.keys.filter(k => k[0] === f);
    if (old.length) {
      for (const k of old) k[1] = v;
      return;
    }
    T.keys.push(T.step ? [f, v] : [f, v, s]);
    T.keys.sort((a, b) => a[0] - b[0]);
  };

  // Many banners have points before the start and behind the end. This leaves the part from 0 to n, with new points at both ends; the curve in between stays exactly the same
  W.cropKeys = (T, n) => {
    const K = T.keys;
    if (!K.length || (K[0][0] >= 0 && K.at(-1)[0] <= n)) return K;
    if (K.length < 2) return [[0, ...K[0].slice(1)]];
    if (T.step) return [[0, W.curve(T, 0)], ...K.filter(q => q[0] > 0 && q[0] <= n)];
    const edge = f => {
      const j = K.findIndex(q => q[0] > f);
      if (j < 1) return [f, j ? K.at(-1)[1] : K[0][1], 0];
      const [a, v, s] = K[j - 1],
        [b, w, r] = K[j],
        d = b - a,
        x = (f - a) / d;
      return [f, W.curve(T, f), ((6 * x * x - 6 * x) * (v - w)) / d + (3 * x * x - 4 * x + 1) * s + (3 * x * x - 2 * x) * r];
    };
    return [
      ...(K[0][0] < 0 && K.at(-1)[0] > 0 && !K.some(q => q[0] === 0) ? [edge(0)] : []),
      ...K.filter(q => q[0] >= 0 && q[0] <= n),
      ...(K.at(-1)[0] > n && K[0][0] < n && !K.some(q => q[0] === n) ? [edge(n)] : []),
    ]
      .concat(K.at(-1)[0] <= 0 ? [[0, K.at(-1)[1], 0]] : K[0][0] >= n ? [[0, K[0][1], 0]] : [])
      .filter((q, i, A) => !i || q !== A[i - 1]);
  };
  // A jump takes one frame in many banners. At another length it would show a place in between, so it keeps its one frame. Not the same: movements with a point on every frame
  W.isJump = (K, i, k = 1) => {
    const rate = i =>
      i > 0 && i < K.length && K[i][0] > K[i - 1][0] ? Math.abs(K[i][1] - K[i - 1][1]) / (K[i][0] - K[i - 1][0]) : 0;
    return (
      i > 0 &&
      K[i][0] > K[i - 1][0] &&
      (K[i][0] - K[i - 1][0]) / k < 1.01 &&
      rate(i) > 1e-3 + 8 * Math.max(rate(i - 1), rate(i + 1))
    );
  };
  W.keepJumps = (K, k) => {
    for (const i of K.map((_, i) => i).filter(i => W.isJump(K, i, k))) {
      let a = i - 1,
        b = i;
      while (a && K[a - 1][0] === K[i - 1][0]) a--;
      while (K[b + 1]?.[0] === K[i][0]) b++;
      const to = Math.max(1, Math.round(K[i][0]));
      for (let j = a; j <= b; j++) K[j][0] = j < i ? to - 1 : to;
    }
    return K;
  };

  // A texture file from a picture
  W.tplNew = (rgba, w, h, fmt) => {
    const data = W.encodeTexture(rgba, w, h, fmt),
      out = new Uint8Array(64 + data.length),
      v = view(out);
    v.setUint32(0, 0x0020af30);
    v.setUint32(4, 1);
    v.setUint32(8, 12);
    v.setUint32(12, 20);
    v.setUint16(20, h);
    v.setUint16(22, w);
    v.setUint32(24, fmt);
    v.setUint32(28, 64);
    v.setUint32(40, 1);
    v.setUint32(44, 1);
    out.set(data, 64);
    return out;
  };
  Object.assign(W, { Layout, track, slope, ANIM_TAGS: TAGS });
})();
