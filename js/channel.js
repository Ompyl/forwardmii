// One open channel: what the file held, what was changed, and the way back. Nothing here touches the page.
// The opened file is never altered. All changes together are one plain object ("now"); going back means taking an older one.
import { W } from './core/index.js';
import { Doc } from './doc.js';

const t = W.t;
export const MUSIC_MAX = 38; // seconds; the longest piece found in a real channel
export const RATE = 32000; // samples per second of own music
const BLOCK = 14; // samples in one block of the console's sound format

export class Channel {
  static async open(name, bytes) {
    const O = await W.openWad(bytes, name, W.keys);
    return new Channel(O, bytes);
  }
  constructor(O, bytes) {
    this.bytes = bytes;
    this.O = O;
    this.file = O.file;
    W.check(O);
    // The first check has read the programs; from here on only the one with the game in it is needed
    this.program = O.contents.find(c => c.index === O.launchAt)?.data?.slice() ?? null;
    for (const c of O.contents) {
      delete c.data;
      delete c.enc;
    }
    this.docs = {};
    this.first = {};
    this.past = [];
    this.future = [];
    this.now = { names: null, icon: null, banner: null, sound: null, id: null, region: null, program: null };
    this.saved = this.now;
    this.listeners = new Set();
    this.check();
  }
  get wad() {
    return this.O.kind === 'wad';
  }
  // A channel with a banner, whole and not part of the system
  get editable() {
    return (
      !!this.O.banner?.parts?.banner?.present &&
      (!this.wad || (this.O.id.startsWith('00010') && this.O.contents.every(c => c.ok)))
    );
  }
  get code() {
    return this.now.id ?? this.O.code;
  }
  get region() {
    return this.now.region ?? this.O.region;
  }
  get names() {
    return this.now.names ?? this.O.banner?.names ?? {};
  }
  title(lang) {
    return W.title({ ...this.O, code: this.code, banner: { names: this.names } }, lang);
  }
  label(lang) {
    return this.title(lang).split(' – ')[0];
  }

  // ---------- icon and banner ----------
  doc(kind) {
    if (kind in this.docs) return this.docs[kind];
    const P = this.O.banner?.parts?.[kind];
    this.docs[kind] = null;
    if (!P?.data || P.error) return null;
    try {
      const A = W.u8(P.data),
        files = new Map(A.names.map(n => [n, A.get(n.toLowerCase())])),
        D = new Doc(kind, files);
      if (!D.lytPath) throw new Error(t`missing`);
      D.setLanguage(this.lang ?? 'ENG');
      this.first[kind] = D.state;
      this.docs[kind] = D;
    } catch (e) {
      P.error = e.message;
    }
    return this.docs[kind];
  }
  setLanguage(lang) {
    this.lang = lang;
    for (const D of Object.values(this.docs)) D?.setLanguage(lang);
  }
  changedFiles(kind, S = this.now) {
    return !!S[kind] && S[kind].files !== this.first[kind].files;
  }

  // ---------- changes ----------
  // key: the same change again within a moment (a held key) counts as one
  commit(change = {}, label = '', key = null) {
    const S = { ...this.now, ...change };
    for (const kind of ['icon', 'banner']) if (this.docs[kind]) S[kind] = this.docs[kind].state;
    const time = performance.now(),
      top = this.past.at(-1);
    if (key && top?.key === key && time - top.time < 1200 && !this.future.length) top.time = time;
    else this.past.push({ S: this.now, label, key, time });
    if (this.past.length > 300) this.past.shift();
    this.future = [];
    this.now = S;
    this.touched();
  }
  // Puts icon and banner back to the last change that counted
  revert() {
    for (const kind of ['icon', 'banner']) if (this.docs[kind]) this.docs[kind].state = this.now[kind] ?? this.first[kind];
  }
  go(from, to) {
    const x = from.pop();
    if (!x) return null;
    to.push({ ...x, S: this.now, key: null });
    this.now = x.S;
    this.revert();
    this.touched();
    return x;
  }
  undo() {
    return this.go(this.past, this.future);
  }
  redo() {
    return this.go(this.future, this.past);
  }
  get changed() {
    const a = this.now,
      b = this.saved;
    return (
      a !== b &&
      (['names', 'sound', 'id', 'region', 'program'].some(k => a[k] !== b[k]) ||
        ['icon', 'banner'].some(k => (a[k] ?? this.first[k])?.files !== (b[k] ?? this.first[k])?.files))
    );
  }
  touched() {
    clearTimeout(this.timer);
    this.timer = setTimeout(() => this.check(), 350);
    for (const f of this.listeners) f(this);
  }

  // ---------- music ----------
  // What plays: { tune: { channels, rate, n }, from, start, end, loop, fadeIn, fadeOut, volume, raw }. Places are samples, fades seconds.
  // It begins at "from", ends at "end" and, if it loops, goes on at "start"
  get music() {
    if (this.now.sound) return this.now.sound;
    if (this._music !== undefined) return this._music;
    const s = this.O.sound;
    return (this._music = s?.channels?.[0]?.length ? musicOf(s) : null);
  }
  setMusic(change, label, key) {
    this.commit({ sound: { ...this.music, raw: null, ...change } }, label, key);
  }

  // ---------- what the channel starts ----------
  get launch() {
    const p = this.now.program;
    if (!p) return this.O.launch ?? null;
    if (this._launch?.p !== p) this._launch = { p, L: W.launch(W.latin(p), this.code) };
    return this._launch.L;
  }
  get dol() {
    return this.now.program ?? this.program;
  }

  // ---------- the result ----------
  // The changed channel the way W.check wants to see it, without building the file. Fast enough for every change
  view() {
    const O = { ...this.O },
      B = O.banner && { ...O.banner, parts: { ...O.banner.parts }, names: this.names };
    if (O.kind === 'wad') {
      O.code = this.code;
      O.id = O.id.slice(0, 8) + (this.now.id ? W.hex(W.ascii(this.now.id)) : O.id.slice(8));
      O.region = this.region;
      O.launch = this.launch;
      if (this.changed || this.past.length) {
        O.tikId = O.id;
        O.usedKey === undefined || (O.tikSig = O.tmdSig = this.changed ? 'fake' : O.tikSig);
      }
    }
    if (B) {
      for (const kind of ['icon', 'banner'])
        if (this.changedFiles(kind)) {
          const D = this.docs[kind],
            data = W.u8pack([...D.files]);
          B.parts[kind] = { present: true, md5: true, data, files: W.u8(data) };
          B.sizes = [...B.sizes];
          B.sizes[kind === 'icon' ? 0 : 1] = data.length;
        }
      if (this.now.sound) {
        B.parts.sound = { ...B.parts.sound, present: true, error: undefined, md5: true, data: null };
        O.sound = this.now.sound;
      }
      if (this.changed) B.imetOk = true;
      O.banner = B;
    }
    return O;
  }
  check(all = Channel.all, set = Channel.set) {
    const O = this.view();
    try {
      W.check(
        O,
        set,
        all.filter(x => x !== this).map(x => ({ id: x.fullId, file: x.label(set.lang) })),
      );
    } catch (e) {
      console.error(e);
      O.checks = [{ level: 'bad', title: t`Check failed`, text: e.message }];
      O.level = 'bad';
    }
    this.checks = O.checks;
    this.level = O.level;
    this.blocks = O.blocks;
    this.heap = O.banner?.iconHeap;
    Channel.checked?.(this);
  }
  get fullId() {
    return this.wad ? this.O.id.slice(0, 8) + (this.now.id ? W.hex(W.ascii(this.now.id)) : this.O.id.slice(8)) : this.O.id;
  }
  // The finished file: put together, opened again and compared with what was wanted. Throws instead of giving out something broken
  async build() {
    const S = this.now,
      parts = {},
      whole = await W.openWad(this.bytes, '', W.keys),
      old = this.wad ? whole.contents.find(c => c.index === 0).data : this.bytes;
    for (const kind of ['icon', 'banner']) if (this.changedFiles(kind)) parts[kind] = W.packPart(W.u8pack([...S[kind].files]));
    if (S.sound) parts.sound = soundRaw(S.sound);
    const banner =
        Object.keys(parts).length || S.names ? W.packBanner(old, parts, S.names, this.wad ? 0x40 : this.O.banner.offset) : null,
      contents = new Map(S.program ? [[this.O.launchAt, S.program]] : []);
    let out = this.bytes;
    if (this.wad) {
      if (banner || contents.size || S.id || S.region !== null)
        out = await W.buildWad(this.bytes, { banner, contents, id: S.id ?? undefined, region: S.region ?? undefined });
    } else if (banner) out = banner;

    // Read it like any other file
    const N = await W.openWad(out, this.file, W.keys),
      set = Channel.set,
      wrong = what => {
        throw new Error(t`The finished file is not what it should be (${what}). It was not saved.`);
      };
    W.check(N, set);
    if (this.wad) {
      if (N.contents.length !== whole.contents.length || N.contents.some(c => !c.ok)) wrong(t`contents`);
      for (const c of whole.contents) {
        const now = N.contents.find(x => x.index === c.index)?.data,
          want = c.index === 0 ? (banner ?? c.data) : (contents.get(c.index) ?? c.data);
        if (!now || !equal(now, want)) wrong(t`contents`);
      }
      if (N.code !== this.code || N.region !== this.region) wrong(t`Channel ID`);
      if (out !== this.bytes && (N.tikSig !== 'fake' || N.tmdSig !== 'fake')) wrong(t`signature`);
    }
    if (banner && !N.banner?.imetOk) wrong(t`Banner`);
    for (const kind of ['icon', 'banner']) {
      if (!this.changedFiles(kind)) continue;
      const P = N.banner.parts[kind];
      if (!P.md5 || P.error) wrong(kind);
      for (const [n, d] of S[kind].files) if (!equal(P.files.get(n.toLowerCase()) ?? [], d)) wrong(n);
    }
    if (S.sound && !N.sound?.samples) wrong(t`Music`);
    if (N.level === 'brick')
      throw new Error(t`Not saved: this channel could brick a Wii. ${N.checks[0].title}. ${N.checks[0].text}`);
    return out;
  }
  fileName(lang) {
    if (!this.wad) return /\.(bnr|app)$/i.test(this.file) ? this.file : 'opening.bnr';
    return (
      this.title(lang)
        .replaceAll(' – ', ' ')
        .replace(/[\\/:*?"<>|]+/g, ' ')
        .replace(/\s+/g, ' ')
        .trim() + ` - ${this.code}.wad`
    );
  }
}
Channel.all = [];
Channel.set = { region: 'EU', lang: 'ENG' };
const equal = (a, b) => {
  if (a.length !== b.length) return false;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
  return true;
};

// ---------- sound ----------
export const musicOf = (s, raw = null) => {
  const n = Math.max(1, Math.min(s.samples, s.channels[0].length));
  return {
    tune: { channels: s.channels, rate: s.rate, n },
    from: 0,
    start: s.loop ? s.loopStart : 0,
    end: n,
    loop: s.loop,
    fadeIn: 0,
    fadeOut: 0,
    volume: 1,
    raw,
  };
};
export const seconds = S => (S.end - S.from) / S.tune.rate;
// The part that is used, with volume and fades worked in
export function cutMusic(S) {
  const { tune, from, end } = S,
    a = S.fadeIn * tune.rate,
    b = S.fadeOut * tune.rate,
    n = end - from,
    plain = S.volume === 1 && !a && !b;
  return tune.channels.map(c => {
    const d = c.slice(from, end);
    if (!plain)
      for (let i = 0; i < n; i++) {
        let g = S.volume;
        if (i < a) g *= i / a;
        if (n - i < b) g *= (n - i) / b;
        d[i] = Math.max(-1, Math.min(1, d[i] * g));
      }
    return d;
  });
}
const packed = new WeakMap();
export function soundRaw(S) {
  if (S.raw) return S.raw;
  if (!packed.has(S)) packed.set(S, W.packPart(W.bns(cutMusic(S), S.tune.rate, S.loop, Math.max(0, S.start - S.from)), false));
  return packed.get(S);
}
export const snapLoop = (S, start) => S.from + Math.round((start - S.from) / BLOCK) * BLOCK;
export function loudest(S) {
  let top = 0;
  for (const c of S.tune.channels) for (let i = S.from; i < S.end; i++) if (Math.abs(c[i]) > top) top = Math.abs(c[i]);
  return top;
}
// Music out of any file. Gives back the same thing as Channel.music
export async function readMusic(file) {
  const raw = new Uint8Array(await file.arrayBuffer());
  if (/\.(wad|bnr|app)$/i.test(file.name)) {
    const P = (await W.openWad(raw, file.name, W.keys)).banner?.parts.sound;
    if (!P?.data) throw new Error(t`There is no music in this file.`);
    return musicOf(W.sound(P.data), P.raw);
  }
  try {
    const b = W.latin(raw.subarray(0, 4)) === 'IMD5' ? raw.subarray(32) : raw;
    if (['BNS ', 'LZ77'].includes(W.latin(b.subarray(0, 4))))
      return musicOf(W.sound(b), W.packPart(b[0] === 0x4c ? W.lz77(b) : b, false));
  } catch {
    /* then maybe the browser knows it */
  }
  const A = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(raw.buffer).catch(() => {
      throw new Error(t`The browser cannot read this sound file.`);
    }),
    long = Math.min(A.duration, 900),
    X = new OfflineAudioContext(Math.min(2, A.numberOfChannels), Math.max(1, Math.round(long * RATE)), RATE),
    node = X.createBufferSource();
  node.buffer = A;
  node.connect(X.destination);
  node.start();
  const Y = await X.startRendering(),
    channels = Array.from({ length: Y.numberOfChannels }, (_, i) => Y.getChannelData(i)),
    n = channels[0].length,
    end = Math.min(n, MUSIC_MAX * RATE),
    cut = end < n;
  return {
    tune: { channels, rate: RATE, n },
    from: 0,
    start: 0,
    end,
    loop: long > 8,
    fadeIn: 0,
    fadeOut: cut ? 1.5 : 0,
    volume: 1,
    raw: null,
    name: file.name,
  };
}
export function wav(S) {
  const C = cutMusic(S),
    ch = C.length,
    n = C[0].length,
    { rate } = S.tune,
    b = new Uint8Array(44 + 2 * n * ch),
    v = new DataView(b.buffer),
    x = (o, z) => v.setUint32(o, z, true);
  b.set(W.ascii('RIFF'));
  x(4, 36 + 2 * n * ch);
  b.set(W.ascii('WAVEfmt '), 8);
  x(16, 16);
  v.setUint16(20, 1, true);
  v.setUint16(22, ch, true);
  x(24, rate);
  x(28, rate * 2 * ch);
  v.setUint16(32, 2 * ch, true);
  v.setUint16(34, 16, true);
  b.set(W.ascii('data'), 36);
  x(40, 2 * n * ch);
  for (let i = 0, o = 44; i < n; i++)
    for (let c = 0; c < ch; c++, o += 2) v.setInt16(o, Math.round(Math.max(-1, Math.min(1, C[c][i])) * 32767), true);
  return b;
}
