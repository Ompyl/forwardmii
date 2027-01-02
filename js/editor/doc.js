// The inside of an icon or a banner while it is being edited: elements, pictures and movements.
// The files of the archive stay the only truth. Every change makes a new set of files, so an old set is all it takes to go back.
import { CHANNELS, channelOf, points, original, recognise, clamp } from './motion.js';

const W = globalThis.W;
const lower = s => s.toLowerCase();
const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const round = v => Math.round(v * 1e4) / 1e4;
export const WHITE = 'fm_white.tpl';

export class Doc {
  constructor(kind, files) {
    this.kind = kind;
    this.share = { tex: new Map(), fonts: new WeakMap(), anims: new WeakMap() };
    this.known = new Map(); // which file a decoded picture came from
    this.cards = new WeakMap(); // cards by set of files
    this.state = { files, hints: new Map(), texts: new Map(), sources: new Map() };
  }
  get files() {
    return this.state.files;
  }
  // The state is replaced, never changed, so that anybody may keep an old one
  set(change) {
    this.state = { ...this.state, ...change };
  }
  data() {
    return W.packPart(W.u8pack([...this.files]));
  }

  // ---------- files ----------
  path(end) {
    end = lower(end);
    return [...this.files.keys()].find(k => lower(k).endsWith(end));
  }
  get lytPath() {
    return this.path(`/blyt/${this.kind}.brlyt`);
  }
  texPath(name) {
    return this.path('/timg/' + name);
  }
  texture(name) {
    return this.files.get(this.texPath(name));
  }
  put(path, bytes) {
    const files = new Map(this.files);
    if (bytes) files.set(path, bytes);
    else files.delete(path);
    this.set({ files });
  }
  get scene() {
    const S = this.share,
      { files } = this;
    if (this.built === files) return this._scene;
    for (const n of [...S.tex.keys()])
      if (this.known.get(n) !== this.texture(n)) {
        const old = S.tex.get(n);
        if (old) this.dropped?.(old);
        S.tex.delete(n);
      }
    const low = new Map([...files].map(([k, v]) => [lower(k), v]));
    this._scene = new W.Scene(low, this.kind, W.fonts, S);
    if (this.lang) this._scene.setLanguage(this.lang);
    for (const n of S.tex.keys()) this.known.set(n, this.texture(n));
    this.built = files;
    return this._scene;
  }
  setLanguage(lang) {
    this.lang = lang;
    this.scene.setLanguage(lang);
  }
  layout(f) {
    const p = this.lytPath,
      E = new W.Layout(this.files.get(p)),
      r = f(E);
    this.put(p, E.bytes());
    return r;
  }

  // ---------- time ----------
  // The part that plays once, and the part that repeats
  animPath(ph) {
    const S = this.scene;
    if (ph === 'start') return S.start ? this.path(`/anim/${this.kind}_start.brlan`) : null;
    return S.loop ? (this.path(`/anim/${this.kind}_loop.brlan`) ?? this.path(`/anim/${this.kind}.brlan`)) : null;
  }
  frames(ph) {
    return (ph === 'start' ? this.scene.start : this.scene.loop)?.frames ?? 0;
  }
  get once() {
    return this.frames('start');
  }
  get round() {
    return this.frames('loop');
  }
  get total() {
    return Math.max(1, this.once + this.round);
  }
  get phases() {
    return ['start', 'loop'].filter(ph => this.animPath(ph));
  }
  moves(ph) {
    const p = this.animPath(ph),
      b = p && this.files.get(p);
    if (!b) return null;
    const { anims } = this.share;
    if (!anims.has(b)) anims.set(b, W.brlan(b));
    return anims.get(b);
  }
  movement(ph, f) {
    const p = this.animPath(ph),
      A = structuredClone(this.moves(ph));
    f(A);
    for (const it of A.items) it.tracks = it.tracks.filter(T => T.keys.length);
    A.items = A.items.filter(it => it.tracks.length);
    const b = W.brlanPack(A, this.files.get(p));
    this.share.anims.set(b, A);
    this.put(p, b);
  }
  animFolder() {
    return this.lytPath.replace(/blyt\/[^/]+$/i, 'anim/');
  }
  ensureLoop(frames = 240) {
    if (this.animPath('loop')) return;
    const A = { frames, loop: 1, textures: [], items: [] };
    this.put(`${this.animFolder()}${this.kind}${this.animPath('start') ? '_loop' : ''}.brlan`, W.brlanPack(A));
  }
  // The part that plays once in front of everything. What repeats waits there the way it begins
  ensureIntro(frames = 120) {
    if (this.animPath('start')) return;
    this.ensureLoop();
    const p = this.animPath('loop'),
      loop = this.moves('loop'),
      bytes = this.files.get(p),
      A = {
        frames,
        loop: 0,
        textures: [...loop.textures],
        items: loop.items.map(it => ({
          ...it,
          tracks: it.tracks.map(T => ({ ...T, keys: [T.step ? [0, W.curve(T, 0)] : [0, W.curve(T, 0), 0]] })),
        })),
      };
    if (!/_loop\.brlan$/i.test(p)) {
      this.put(p, null);
      this.put(p.replace(/\.brlan$/i, '_loop.brlan'), bytes);
    }
    this.put(`${this.animFolder()}${this.kind}_start.brlan`, W.brlanPack(A));
  }
  removeIntro() {
    const p = this.animPath('start');
    if (!p) return;
    this.ensureLoop();
    const start = this.moves('start'),
      end = Math.max(0, this.once - 1);
    // What only the first part has set would be lost, so it moves over to the part that repeats
    this.movement('loop', L => {
      for (const it of start.items)
        for (const T of it.tracks) {
          const id = { name: it.name, isMat: it.isMat, tag: T.tag, index: T.index, target: T.target, step: T.step };
          if (W.track(L, id)?.keys.length) continue;
          let v = W.curve(T, end);
          if (T.tag === 'RLTP') {
            const name = start.textures[v];
            v = L.textures.indexOf(name);
            if (v < 0) v = L.textures.push(name) - 1;
          }
          W.track(L, id, true).keys = [T.step ? [0, v] : [0, v, 0]];
        }
    });
    this.put(p, null);
  }
  // stretch: movements get slower or faster with the length; otherwise they keep their speed
  setLength(ph, frames, stretch = true) {
    frames = clamp(Math.round(frames), 2, 7200);
    const old = this.frames(ph);
    if (frames === old) return;
    const cards = stretch ? null : this.allCards(ph),
      fresh = [...this.state.hints].filter(([key, h]) => {
        const [name, channel] = key.split('|');
        return this.pane(name) && (channel === 'kept' || h.sign === this.sign(name, channel));
      });
    this.movement(ph, A => {
      const k = frames / A.frames;
      A.frames = frames;
      if (!stretch) return;
      for (const it of A.items)
        for (const T of it.tracks) {
          for (const q of T.keys) {
            q[0] = T.step ? Math.round(q[0] * k) : q[0] * k;
            if (q.length > 2) q[2] /= k;
          }
          if (!T.step) W.keepJumps(T.keys, k);
        }
    });
    if (stretch) return this.scaleHints(fresh, ph, frames / old);
    for (const [name, channel, card] of cards) {
      const c = { ...card },
        k = frames / old;
      if (c.times) c.times = Math.max(1, Math.round(c.times * k));
      else if (c.type === 'spin') c.turns = Math.sign(c.turns) * Math.max(1, Math.round(Math.abs(c.turns) * k));
      else if (c.type === 'slide') c.repeat = c.repeat.map(r => Math.round(r * k * 1e3) / 1e3);
      else {
        const last = ph === 'start' ? frames - 1 : frames;
        c.start = Math.min(c.start, Math.max(0, last - 1));
        c.dur = Math.min(c.dur, last - c.start);
      }
      this.setCard(name, channel, ph, c);
    }
  }
  // Only what was still true before the change may be carried over
  scaleHints(fresh, ph, k) {
    const hints = new Map();
    for (const [key, h] of fresh) {
      if (key.endsWith('|kept')) {
        const tracks = structuredClone(h.tracks);
        for (const [at, L] of tracks) if (at === ph) for (const { T } of L) for (const q of T.keys) q[0] = Math.round(q[0] * k);
        hints.set(key, { ...h, tracks });
        continue;
      }
      const c = h[ph],
        timed = c?.type === 'step' || (c?.type === 'original' && !c.times);
      hints.set(key, {
        ...h,
        ...(timed ? { [ph]: { ...c, start: c.start * k, dur: c.dur * k } } : {}),
        sign: this.sign(...key.split('|')),
      });
    }
    this.set({ hints });
  }
  allCards(ph) {
    return [...this.scene.panes.keys()].flatMap(name =>
      this.channels(name).flatMap(ch => {
        const c = this.slot(name, ch)[ph];
        return c ? [[name, ch, c]] : [];
      }),
    );
  }

  // ---------- values of one element ----------
  pane(name) {
    return this.scene.panes.get(name);
  }
  get root() {
    return this.scene.layout.root.name;
  }
  matName(name) {
    return this.scene.layout.materials[this.pane(name)?.mat]?.name;
  }
  tracks(name, channel, ph) {
    const A = this.moves(ph),
      mat = this.matName(name);
    return A
      ? A.items
          .filter(it => (it.isMat ? it.name === mat : it.name === name))
          .flatMap(it =>
            it.tracks
              .filter(T => T.keys.length && channelOf(T) === channel)
              .map(T => ({
                T,
                id: { name: it.name, isMat: it.isMat, tag: T.tag, index: T.index, target: T.target, step: T.step },
              })),
          )
      : [];
  }
  channels(name) {
    return Object.keys(CHANNELS).filter(ch => this.phases.some(ph => this.tracks(name, ch, ph).length));
  }
  ids(name, channel) {
    const C = CHANNELS[channel],
      mat = C.material ? this.matName(name) : null;
    return C.targets.map(target => ({ name: mat ?? name, isMat: !!C.material, tag: C.tag, index: 0, target, step: !!C.step }));
  }
  base(name, channel) {
    const C = CHANNELS[channel],
      p = this.pane(name);
    if (channel === 'slide') return (this.scene.layout.materials[p.mat]?.srt[0] ?? [0, 0]).slice(0, 2);
    if (channel === 'fade') return [p.alpha];
    if (channel === 'show') return [p.flag & 1];
    return C.index.map(k => p[C.field][k]);
  }
  setBase(name, channel, v) {
    const C = CHANNELS[channel];
    if (channel === 'slide') return;
    this.layout(E => C.index.forEach((k, i) => E.set(name, C.field, k, v[i])));
  }
  // The value at a moment of the common time line
  at(name, channel, f) {
    const base = this.base(name, channel),
      ids = this.ids(name, channel),
      [a, b] = ['start', 'loop'].map(ph => {
        const A = this.moves(ph);
        return ids.map(id => (A && W.track(A, id)) || null);
      });
    return base.map((v, i) => {
      if (a[i]?.keys.length) v = W.curve(a[i], Math.min(f, Math.max(0, this.once - 1)));
      if (b[i]?.keys.length && f >= this.once) v = W.curve(b[i], (f - this.once) % Math.max(1, this.round));
      return v;
    });
  }
  // Where an element belongs: its place when the repeating part begins. For opacity and size the largest value counts if it is not there then
  ref(name, channel) {
    const C = CHANNELS[channel],
      hint = this.hint(name, channel);
    if (hint) return hint.ref;
    const v = this.at(name, channel, this.round ? this.once : Math.max(0, this.once - 1));
    if (!C.mul) return v;
    const keys = this.ids(name, channel).map((id, i) => {
      let most = v[i];
      for (const ph of this.phases)
        for (const k of W.track(this.moves(ph), id)?.keys ?? []) if (Math.abs(k[1]) > Math.abs(most)) most = k[1];
      return most;
    });
    return v.map(
      (x, i) =>
        (channel === 'fade' ? keys[i] || x : Math.abs(x) < 0.02 * Math.abs(keys[i]) ? keys[i] : x) ||
        (channel === 'fade' ? 0 : 1),
    );
  }

  // ---------- cards ----------
  sign(name, channel) {
    return JSON.stringify([
      this.phases.map(ph => this.tracks(name, channel, ph).map(({ T }) => [T.target, T.index, T.keys.map(k => k.map(round))])),
      CHANNELS[channel].other ? 0 : this.base(name, channel).map(round),
    ]);
  }
  hint(name, channel) {
    const h = this.state.hints.get(name + '|' + channel);
    return h && h.sign === this.sign(name, channel) ? h : null;
  }
  remember(name, channel, h) {
    const hints = new Map(this.state.hints);
    hints.set(name + '|' + channel, { ...h, sign: this.sign(name, channel) });
    this.set({ hints });
  }
  // { ref, start, loop }: the cards of one kind of movement, null where nothing moves
  slot(name, channel) {
    let all = this.cards.get(this.files);
    if (!all) this.cards.set(this.files, (all = new Map()));
    const key = name + '|' + channel;
    if (!all.has(key)) all.set(key, this.hint(name, channel) ?? this.read(name, channel));
    return all.get(key);
  }
  read(name, channel) {
    const C = CHANNELS[channel],
      out = { ref: C.other ? null : this.ref(name, channel), start: null, loop: null };
    for (const ph of this.phases) {
      const L = this.tracks(name, channel, ph),
        n = this.frames(ph);
      if (!L.length || n < 2) continue;
      const cut = T => W.cropKeys(T, n);
      if (C.other) {
        const real = L.map(({ T, id }) => ({ id, keys: cut(T) }));
        out[ph] = recognise(
          channel,
          real.map(x => x.keys),
          real.map(x => x.id),
          n,
          ph === 'start',
        );
        continue;
      }
      const ids = this.ids(name, channel),
        lines = ids.map((id, i) => {
          const T = L.find(x => x.T.target === id.target)?.T,
            keys = T ? cut(T) : [[0, this.at(name, channel, 0)[i], 0]];
          return keys.map(k => this.relative(C, k, out.ref[i]));
        });
      out[ph] = recognise(channel, lines, ids, n, ph === 'start');
    }
    return out;
  }
  relative(C, [f, v, s], ref) {
    if (C.step) return [f, v];
    return C.mul ? [f, v / (ref || 1), (s ?? 0) / (ref || 1)] : [f, v - ref, s ?? 0];
  }
  absolute(C, [f, v, s], ref) {
    if (C.step) return [Math.round(f), Math.round(v)];
    if (!C.mul) return [f, v + ref, s];
    return C.tag === 'RLVC' ? [f, clamp(v * ref, 0, 255), s * ref] : [f, v * ref, s * ref];
  }
  // Puts a card in place of what moves in this part, or nothing
  setCard(name, channel, ph, card) {
    const C = CHANNELS[channel];
    if (ph === 'start' && card) this.ensureIntro();
    if (ph === 'loop' && card) this.ensureLoop();
    if (!this.animPath(ph)) return;
    if (C.material) this.own(name);
    const slot = { ...this.slot(name, channel) },
      n = this.frames(ph);
    slot[ph] = card;
    if (C.other || (card?.type === 'original' && !card.amount && !card.times && !card.dur)) {
      const lines = card ? original(card, n) : [];
      this.movement(ph, A => {
        for (const { id } of this.tracks(name, channel, ph)) W.track(A, id).keys = [];
        card?.source.forEach(
          ({ id }, i) => (W.track(A, id, true).keys = lines[i].map(k => (id.step ? k : [k[0], k[1], k[2] ?? 0]))),
        );
      });
      return this.remember(name, channel, slot);
    }
    const ids = this.ids(name, channel),
      ref = slot.ref,
      write = (ph, card) => {
        const lines = card
          ? card.type === 'original'
            ? original(card, this.frames(ph))
            : points(card, ids.length, this.frames(ph), !!C.step)
          : null;
        this.movement(ph, A =>
          ids.forEach(
            (id, i) =>
              (W.track(A, id, true).keys = lines
                ? lines[i].map(k => this.absolute(C, k, ref[i]))
                : [C.step ? [0, ref[i]] : [0, ref[i], 0]]),
          ),
        );
      };
    write(ph, card);
    // The first part ends where the repeating one begins
    if (ph === 'loop' && this.animPath('start')) {
      const first = ids.map((id, i) => this.relative(C, W.track(this.moves('loop'), id).keys[0], ref[i])[1]);
      if (slot.start?.type === 'step' && slot.start.to.some((v, i) => Math.abs(v - first[i]) > 1e-6)) {
        slot.start = { ...slot.start, to: first };
        write('start', slot.start);
      } else if (!slot.start)
        this.movement('start', A =>
          ids.forEach((id, i) => (W.track(A, id, true).keys = [this.absolute(C, [0, first[i], 0], ref[i])])),
        );
    }
    this.tidy(name, channel, slot);
    this.remember(name, channel, slot);
  }
  // Without any movement left the value goes back into the layout
  tidy(name, channel, slot) {
    if (slot.start || slot.loop || CHANNELS[channel].material) return;
    this.setBase(name, channel, slot.ref);
    const ids = this.ids(name, channel);
    for (const ph of this.phases)
      if (ids.some(id => W.track(this.moves(ph), id)))
        this.movement(ph, A => ids.forEach(id => W.track(A, id) && (W.track(A, id).keys = [])));
  }
  // Moves, turns or resizes an element with all of its movements
  setRef(name, channel, to) {
    const C = CHANNELS[channel],
      slot = this.slot(name, channel),
      from = slot.ref,
      ids = this.ids(name, channel),
      base = this.base(name, channel);
    if (from.every((v, i) => Math.abs(v - to[i]) < 1e-6)) return;
    const change = i =>
        C.step
          ? () => to[i]
          : C.mul
            ? Math.abs(from[i]) < 1e-6
              ? () => to[i]
              : v => (v * to[i]) / from[i]
            : v => v + to[i] - from[i],
      steep = i => (C.mul && Math.abs(from[i]) > 1e-6 ? to[i] / from[i] : 1),
      cut = v => (C.tag === 'RLVC' ? clamp(v, 0, 255) : v);
    this.setBase(
      name,
      channel,
      base.map((v, i) => cut(change(i)(v))),
    );
    for (const ph of this.phases)
      if (ids.some(id => W.track(this.moves(ph), id)?.keys.length))
        this.movement(ph, A =>
          ids.forEach((id, i) => {
            for (const k of W.track(A, id)?.keys ?? []) {
              k[1] = cut(change(i)(k[1]));
              if (k.length > 2) k[2] *= steep(i);
            }
          }),
        );
    this.remember(name, channel, { ...slot, ref: [...to] });
  }
  // Hidden or not, whatever the movements say. What was there before comes back when it is shown again
  isShown(name) {
    const p = this.pane(name),
      keys = this.phases.flatMap(ph => this.tracks(name, 'show', ph).flatMap(x => x.T.keys));
    return keys.length ? keys.some(k => k[1]) : !!(p.flag & 1);
  }
  show(name, on) {
    const key = name + '|kept',
      hints = new Map(this.state.hints);
    if (!on) {
      hints.set(key, {
        flag: this.pane(name).flag & 1,
        tracks: this.phases.map(ph => [ph, structuredClone(this.tracks(name, 'show', ph))]),
      });
      this.set({ hints });
      this.layout(E => E.set(name, 'vis', 0, 0));
      for (const ph of this.phases)
        if (this.tracks(name, 'show', ph).length) this.movement(ph, A => (W.track(A, this.ids(name, 'show')[0]).keys = [[0, 0]]));
      return;
    }
    const kept = hints.get(key);
    hints.delete(key);
    this.set({ hints });
    this.layout(E => E.set(name, 'vis', 0, kept?.tracks.some(([, L]) => L.length) ? kept.flag : 1));
    for (const ph of this.phases)
      if (this.tracks(name, 'show', ph).length) {
        const old = kept?.tracks.find(x => x[0] === ph)?.[1][0]?.T.keys;
        this.movement(ph, A => (W.track(A, this.ids(name, 'show')[0]).keys = old?.some(k => k[1]) ? old : [[0, 1]]));
      }
  }
  // How visible an element is at a moment, together with everything it is inside of
  visible(name, f) {
    let a = 1;
    for (let p = this.pane(name); p; p = p.parent) {
      if (this.scene.hidden.has(p.name) || !this.at(p.name, 'show', f)[0]) return 0;
      if (p.name === name || p.flag & 2) a *= this.at(p.name, 'fade', f)[0] / 255;
    }
    return a;
  }

  // ---------- points of one card, for exact work ----------
  frameList(name, channel, ph) {
    const n = this.frames(ph);
    return [...new Set(this.tracks(name, channel, ph).flatMap(({ T }) => W.cropKeys(T, n).map(k => k[0])))].sort((a, b) => a - b);
  }
  valuesAt(name, channel, ph, f) {
    const A = this.moves(ph);
    return this.ids(name, channel).map((id, i) => {
      const T = W.track(A, id);
      return T?.keys.length
        ? (T.keys.findLast(k => Math.abs(k[0] - f) < 1e-6)?.[1] ?? W.curve(T, f))
        : this.base(name, channel)[i];
    });
  }
  editPoints(name, channel, ph, f) {
    const n = this.frames(ph),
      ids = this.ids(name, channel),
      base = this.base(name, channel),
      C = CHANNELS[channel],
      { ref } = this.slot(name, channel);
    this.movement(ph, A => {
      const L = ids.map((id, i) => {
        const T = W.track(A, id, true);
        T.keys = T.keys.length ? W.cropKeys(T, n) : [C.step ? [0, base[i]] : [0, base[i], 0]];
        return T;
      });
      f(L);
    });
    // The other part keeps its card, this one is read anew
    const slot = this.read(name, channel),
      old = this.state.hints.get(name + '|' + channel),
      other = ph === 'start' ? 'loop' : 'start';
    if (old?.[other]) this.remember(name, channel, { ref, [ph]: this.reread(name, channel, ph, ref), [other]: old[other] });
    else return slot;
  }
  reread(name, channel, ph, ref) {
    const C = CHANNELS[channel],
      ids = this.ids(name, channel),
      n = this.frames(ph);
    return recognise(
      channel,
      ids.map((id, i) => W.cropKeys(W.track(this.moves(ph), id), n).map(k => this.relative(C, k, ref[i]))),
      ids,
      n,
      ph === 'start',
    );
  }
  setPoint(name, channel, ph, f, v) {
    this.editPoints(name, channel, ph, L =>
      L.forEach((T, i) => W.setKey(T, f, v[i], T.keys.length > 1 && !T.step ? W.slope(T, f) : 0)),
    );
  }
  movePoint(name, channel, ph, f, to) {
    this.editPoints(name, channel, ph, L => {
      for (const T of L) {
        const mine = T.keys.filter(k => Math.abs(k[0] - f) < 1e-6);
        if (!mine.length) continue;
        T.keys = T.keys.filter(k => !mine.includes(k) && Math.abs(k[0] - to) > 1e-6);
        T.keys.push(...mine.map(k => [to, ...k.slice(1)]));
        T.keys.sort((a, b) => a[0] - b[0]);
      }
    });
  }
  dropPoint(name, channel, ph, f) {
    this.editPoints(name, channel, ph, L => {
      for (const T of L) {
        const rest = T.keys.filter(k => Math.abs(k[0] - f) > 1e-6);
        if (rest.length) T.keys = rest;
      }
    });
  }
  // How the movement runs through a point: 'stop' rests there, 'flow' goes on, 'corner' turns at once
  bendPoint(name, channel, ph, f, how) {
    this.editPoints(name, channel, ph, L => {
      for (const T of L) {
        if (T.step) continue;
        const K = T.keys,
          me = K.find(k => Math.abs(k[0] - f) < 1e-6);
        if (!me) continue;
        const a = K.findLast(k => k[0] < f - 1e-6),
          b = K.find(k => k[0] > f + 1e-6),
          to = q => (q ? (q[1] - me[1]) / (q[0] - me[0]) : 0),
          rest = K.filter(k => Math.abs(k[0] - f) > 1e-6),
          now =
            how === 'corner'
              ? [...(a ? [[f, me[1], to(a)]] : []), ...(b ? [[f, me[1], to(b)]] : [])]
              : [[f, me[1], how === 'flow' && a && b ? (b[1] - a[1]) / (b[0] - a[0]) : 0]];
        T.keys = [...rest, ...now].sort((x, y) => x[0] - y[0]);
      }
    });
  }
  bendOf(name, channel, ph, f) {
    const K = this.tracks(name, channel, ph)
      .map(({ T }) => T.keys.filter(k => Math.abs(k[0] - f) < 1e-6))
      .filter(k => k.length);
    if (K.some(k => k.length > 1)) return 'corner';
    return K.some(([k]) => Math.abs(k[2] ?? 0) > 1e-3) ? 'flow' : 'stop';
  }

  // ---------- elements ----------
  // A material that several elements share is copied before one of them changes it
  own(name) {
    const more = this.layout(E => E.own(name));
    if (more) this.twinMaterial(more);
  }
  twinMaterial([old, now]) {
    for (const ph of this.phases)
      if (this.moves(ph).items.some(it => it.isMat && it.name === old))
        this.movement(ph, A =>
          A.items.push(...A.items.filter(it => it.isMat && it.name === old).map(it => ({ ...structuredClone(it), name: now }))),
        );
  }
  remove(name) {
    const seen = this.used(),
      gone = this.layout(E => E.remove(name));
    for (const ph of this.phases)
      if (this.moves(ph).items.some(it => !it.isMat && gone.includes(it.name)))
        this.movement(ph, A => (A.items = A.items.filter(it => it.isMat || !gone.includes(it.name))));
    this.prune(seen);
    return gone;
  }
  duplicate(name) {
    const map = this.layout(E => E.copy(name));
    for (const ph of this.phases)
      if (this.moves(ph).items.some(it => !it.isMat && map.some(m => m[0] === it.name)))
        this.movement(ph, A => {
          for (const [a, n] of map)
            A.items.push(...A.items.filter(it => !it.isMat && it.name === a).map(it => ({ ...structuredClone(it), name: n })));
        });
    const hints = new Map(this.state.hints);
    for (const [a, n] of map)
      for (const [key, h] of this.state.hints) if (key.startsWith(a + '|')) hints.set(n + key.slice(a.length), h);
    this.set({ hints });
    return map[0][1];
  }
  order(name, up) {
    return this.layout(E => E.move(name, up));
  }
  toEnd(name, up) {
    while (this.layout(E => E.move(name, up)));
  }
  fresh(base) {
    base =
      base
        .replace(/\.\w+$/, '')
        .normalize('NFKD')
        .replace(/[^\w-]+/g, '_')
        .replace(/^_+|_+$/g, '')
        .slice(0, 11) || 'Picture';
    let tex = base + '.tpl';
    for (let n = 2; this.texPath(tex); n++) tex = `${base}_${n}.tpl`;
    return [base, tex];
  }
  putTexture(tex, bytes) {
    this.put(this.texPath(tex) ?? this.lytPath.replace(/blyt\/[^/]+$/i, 'timg/') + tex, bytes);
  }
  // A new picture element in the middle, on top of everything. img: { rgba, w, h }; w, h: its size in the picture
  addPicture(title, img, w, h, more = {}) {
    const [name, tex] = this.fresh(title);
    this.putTexture(tex, encode(img, this.kind));
    this.keep(tex, more.source ?? { img, fit: 'stretch' }, more.text);
    return this.layout(E => E.add(name, tex, w, h));
  }
  keep(tex, source, text) {
    const sources = new Map(this.state.sources).set(tex, source),
      texts = new Map(this.state.texts);
    if (text) texts.set(tex, text);
    else texts.delete(tex);
    this.set({ sources, texts });
  }
  // An area in one colour, or from one colour to another
  addColour(w, h, colour = [255, 255, 255]) {
    if (!this.texPath(WHITE)) this.putTexture(WHITE, W.tplNew(new Uint8Array(8 * 8 * 4).fill(255), 8, 8, 1));
    return this.layout(E => {
      const n = E.add('Colour', WHITE, w, h);
      for (let k = 0; k < 4; k++) colour.forEach((v, c) => E.set(n, 'vc', 4 * k + c, v));
      return n;
    });
  }
  shows(name) {
    const p = this.pane(name),
      m = this.scene.layout.materials[p?.mat];
    return p?.kind === 'pic1' && m?.maps.length ? this.scene.layout.textures[m.maps[0].tex] : null;
  }
  // Pictures that belong to this element: its own and the ones it changes to
  pictures(name) {
    const out = [this.shows(name)].filter(Boolean),
      mat = this.matName(name);
    for (const ph of this.phases) {
      const A = this.moves(ph);
      for (const it of A.items)
        if (it.isMat && it.name === mat)
          for (const T of it.tracks)
            if (T.tag === 'RLTP')
              for (const k of T.keys) if (A.textures[k[1]] && !out.includes(A.textures[k[1]])) out.push(A.textures[k[1]]);
    }
    return out;
  }
  users(tex) {
    return [...this.scene.panes.values()]
      .filter(
        p => p.mat !== undefined && this.scene.layout.materials[p.mat]?.maps.some(m => this.scene.layout.textures[m.tex] === tex),
      )
      .map(p => p.name);
  }
  // Another picture in the same place. Its size on the screen stays, whatever the size of the file. fit: 'whole', 'fill' or 'stretch'
  replacePicture(tex, img, box, fit) {
    const old = this.texture(tex),
      i = W.tplInfo(old),
      repeats = this.scene.layout.materials.some(m =>
        m.maps.some(q => this.scene.layout.textures[q.tex] === tex && (q.wrapS || q.wrapT)),
      ),
      ratio = box[0] / box[1],
      most = this.kind === 'icon' ? 256 : 1024;
    let { w, h } = i;
    if (!repeats) {
      // As sharp as it can be seen, but never coarser than before
      const need = Math.min(1, Math.max(box[0] / img.w, box[1] / img.h)) * img.w > w;
      if (need) [w, h] = [box[0], box[1]].map(v => Math.max(4, Math.min(most, Math.ceil(v / 4) * 4)));
      if (Math.max(w, h) === most)
        [w, h] =
          ratio > 1
            ? [most, Math.max(4, Math.round(most / ratio / 4) * 4)]
            : [Math.max(4, Math.round((most * ratio) / 4) * 4), most];
    }
    const ready = place(img, w, h, fit, ratio);
    this.putTexture(tex, w === i.w && h === i.h ? W.tplReplace(old, ready, w, h) : encode({ rgba: ready, w, h }, this.kind));
    this.keep(tex, { img, fit, box }, null);
  }
  // A picture of any size for an element that grows and shrinks with it, like a text
  setPicture(name, img, w, h, more = {}) {
    const tex = this.shows(name),
      old = this.ref(name, 'size'),
      was = more.was ?? old;
    this.putTexture(tex, encode(img, this.kind));
    this.keep(tex, { img, fit: 'stretch' }, more.text);
    this.setRef(name, 'size', [(old[0] / was[0]) * w, (old[1] / was[1]) * h]);
  }
  usePicture(name, tex) {
    const seen = this.used(),
      more = this.layout(E => E.use(name, tex));
    if (more) this.twinMaterial(more);
    this.prune(seen);
  }
  // Less room for a picture: smaller, or in a format that takes less
  shrink(tex, k, fmt) {
    const i = W.tpl(this.texture(tex)),
      src = this.state.sources.get(tex),
      w = Math.max(4, Math.round((i.w * k) / 4) * 4),
      h = Math.max(4, Math.round((i.h * k) / 4) * 4),
      rgba = src ? place(src.img, w, h, src.fit, src.box ? src.box[0] / src.box[1] : w / h) : W.resize(i.rgba, i.w, i.h, w, h);
    this.putTexture(tex, W.tplNew(rgba, w, h, fmt ?? (i.fmt === 6 ? 5 : i.fmt in PLAIN ? i.fmt : 5)));
  }
  used() {
    const L = this.scene.layout,
      out = new Set(
        L.materials
          .filter((m, k) => [...this.scene.panes.values()].some(p => p.mat === k || p.frames?.some(f => f.mat === k)))
          .flatMap(m => m.maps.map(q => L.textures[q.tex])),
      );
    for (const ph of this.phases) this.moves(ph).textures.forEach(n => out.add(n));
    return out;
  }
  // Pictures that nobody needs any more only take room. Those that were unused from the beginning stay
  prune(before) {
    const now = this.used();
    for (const tex of before) {
      if (now.has(tex)) continue;
      const L = this.scene.layout;
      this.layout(E => {
        // a material without an element may still name it
        const other = L.textures.findIndex(n => n !== tex);
        if (other < 0) return;
        E.dropTexture(tex);
      });
      const p = this.texPath(tex);
      if (p) this.put(p, null);
    }
  }
  flip(name, upright) {
    this.layout(E => E.flip(name, upright));
  }
  glows(name) {
    const b = this.scene.layout.materials[this.pane(name)?.mat]?.blend;
    return !!b && b[0] === 1 && b[2] === 1;
  }
  glow(name, on) {
    this.own(name);
    this.layout(E => E.setGlow(name, on));
  }
  // A picture can only be repeated if that side is a power of two
  repeatable(name, across = true, down = false) {
    const tex = this.shows(name);
    if (!tex) return;
    this.own(name);
    const i = W.tpl(this.texture(tex)),
      two = n => Math.max(8, Math.min(1024, 2 ** Math.round(Math.log2(n)))),
      w = across ? two(i.w) : i.w,
      h = down ? two(i.h) : i.h,
      map = this.scene.layout.materials[this.pane(name).mat].maps[0];
    if (w !== i.w || h !== i.h)
      this.putTexture(tex, W.tplNew(W.resize(i.rgba, i.w, i.h, w, h), w, h, i.fmt in PLAIN ? i.fmt : 5));
    this.layout(E => E.setWrap(name, across ? 1 : map.wrapS, down ? 1 : map.wrapT));
  }
  // The colour an element is mixed with; white leaves it as it is
  tint(name) {
    return this.pane(name)?.vc?.map(c => c.slice()) ?? null;
  }
  canTint(name) {
    const m = this.scene.layout.materials[this.pane(name)?.mat];
    return (
      !!m &&
      !!this.pane(name).vc &&
      !!m.chan[0] &&
      !this.tracks(name, 'colour', 'start').length &&
      !this.tracks(name, 'colour', 'loop').length
    );
  }
  setTint(name, corners) {
    const n = this.pane(name).vc.length;
    this.layout(E => {
      for (let k = 0; k < n; k++) corners[k].forEach((v, c) => c < 3 && E.set(name, 'vc', 4 * k + c, v));
    });
  }
  setText(name, text) {
    this.layout(E => E.setText(name, text));
  }
  setFontSize(name, w, h) {
    this.layout(E => E.setFontSize(name, w, h));
  }

  // ---------- from one icon or banner to another ----------
  copyElement(name) {
    const E = new W.Layout(this.files.get(this.lytPath)),
      L = this.scene.layout,
      [a, e] = E.range(E.find(name)),
      parts = E.parts.slice(a, e).map(b => b.slice()),
      inside = [];
    const walk = p => {
      inside.push(p);
      p.children.forEach(walk);
    };
    walk(this.pane(name));
    const mats = [
        ...new Set(
          inside.flatMap(p => [p.mat, ...(p.frames?.map(f => f.mat) ?? [])]).filter(k => k !== undefined && L.materials[k]),
        ),
      ],
      all = E.materials(),
      names = new Set(inside.map(p => p.name)),
      matNames = new Set(mats.map(k => L.materials[k].name)),
      tex = new Set(mats.flatMap(k => L.materials[k].maps.map(m => L.textures[m.tex]))),
      anims = Object.fromEntries(
        this.phases.map(ph => {
          const A = this.moves(ph),
            items = structuredClone(A.items.filter(it => (it.isMat ? matNames.has(it.name) : names.has(it.name))));
          for (const it of items)
            for (const T of it.tracks)
              if (T.tag === 'RLTP') for (const k of T.keys) if (A.textures[k[1]]) tex.add((k[1] = A.textures[k[1]]));
          return [ph, { frames: A.frames, items }];
        }),
      );
    const ends = Object.fromEntries(
      ['move', 'turn', 'scale', 'size', 'fade', 'show'].map(ch => [ch, this.at(name, ch, this.once)]),
    );
    return {
      kind: this.kind,
      name,
      parts,
      mats: new Map(mats.map(k => [k, all[k].slice()])),
      textures: L.textures,
      fonts: new Map(
        [...new Set(inside.filter(p => p.kind === 'txt1').map(p => p.font))].map(k => [
          k,
          { name: L.fonts[k], bytes: this.files.get(this.path('/font/' + L.fonts[k])) },
        ]),
      ),
      files: new Map([...tex].map(n => [n, this.texture(n)])),
      texts: new Map([...tex].filter(n => this.state.texts.has(n)).map(n => [n, this.state.texts.get(n)])),
      sources: new Map([...tex].filter(n => this.state.sources.has(n)).map(n => [n, this.state.sources.get(n)])),
      anims,
      ends,
    };
  }
  pasteElement(C) {
    const text = (b, o, n) => new W.Reader(b).str(o, n),
      put = (b, o, s, n) => {
        b.fill(0, o, o + n);
        b.set(W.ascii(s.slice(0, n)), o);
      },
      view = b => new DataView(b.buffer, b.byteOffset, b.byteLength);
    // Pictures: the same one is used again, another one with the same name gets a new name
    const rename = new Map();
    for (const [n, bytes] of C.files) {
      if (!bytes) continue;
      const old = this.texture(n);
      let to = n;
      if (old && !same(old, bytes)) to = this.fresh(n)[1];
      if (!old || to !== n) this.putTexture(to, bytes);
      rename.set(n, to);
      if (C.sources.has(n)) this.keep(to, C.sources.get(n), C.texts.get(n));
    }
    for (const { name, bytes } of C.fonts.values())
      if (bytes && !this.path('/font/' + name)) this.put(this.lytPath.replace(/blyt\/[^/]+$/i, 'font/') + name, bytes);
    const paneNames = new Map(),
      matNames = new Map();
    const top = this.layout(E => {
      const M = E.materials(),
        usedMats = new Set(M.map(m => text(m, 0, 20))),
        used = E.taken(),
        index = new Map();
      for (const [k, bytes] of C.mats) {
        const m = bytes.slice(),
          v = view(m),
          old = text(m, 0, 20),
          now = usedMats.has(old) ? E.free(old, 20, usedMats) : old;
        usedMats.add(now);
        put(m, 0, now, 20);
        matNames.set(old, now);
        for (let q = 0; q < W.Layout.places(m).mapCount; q++)
          v.setUint16(64 + 4 * q, E.texture(rename.get(C.textures[v.getUint16(64 + 4 * q)])));
        index.set(k, M.push(m) - 1);
      }
      E.setMaterials(M);
      const parts = C.parts.map(b => {
        b = b.slice();
        const kind = text(b, 0, 4),
          v = view(b),
          mat = o => v.setUint16(o, index.get(v.getUint16(o)) ?? 0);
        if (['pan1', 'bnd1', 'pic1', 'wnd1', 'txt1'].includes(kind)) {
          const old = text(b, 12, 16),
            now = used.has(old) ? E.free(old, 16, used) : old;
          used.add(now);
          put(b, 12, now, 16);
          paneNames.set(old, now);
        }
        if (kind === 'pic1') mat(0x5c);
        if (kind === 'txt1') {
          mat(0x50);
          v.setUint16(0x52, E.font(C.fonts.get(v.getUint16(0x52)).name));
        }
        if (kind === 'wnd1') {
          mat(v.getUint32(0x60) + 16);
          for (let q = 0; q < b[0x5c]; q++) mat(v.getUint32(v.getUint32(0x64) + 4 * q));
        }
        return b;
      });
      E.insert(parts);
      return paneNames.get(C.name);
    });
    // Movements: parts this one does not have are left out, then the element stays where they led
    const has = ph => C.anims[ph]?.items.length;
    if (has('loop') || (has('start') && !this.animPath('start'))) this.ensureLoop(C.anims.loop?.frames);
    for (const ph of ['start', 'loop']) {
      if (!has(ph) || !this.animPath(ph)) continue;
      const k = this.frames(ph) / C.anims[ph].frames;
      this.movement(ph, A => {
        for (const it of structuredClone(C.anims[ph].items)) {
          for (const T of it.tracks)
            for (const q of T.keys) {
              if (ph === 'loop' && k !== 1) {
                q[0] *= k; // a round stays a round
                if (q.length > 2) q[2] /= k;
              }
              if (T.tag === 'RLTP') {
                const n = rename.get(q[1]) ?? q[1];
                q[1] = A.textures.includes(n) ? A.textures.indexOf(n) : A.textures.push(n) - 1;
              }
            }
          A.items.push({ ...it, name: (it.isMat ? matNames : paneNames).get(it.name) });
        }
      });
    }
    if (has('start') && !this.animPath('start'))
      for (const [ch, v] of Object.entries(C.ends)) if (!this.tracks(top, ch, 'loop').length) this.setBase(top, ch, v);
    if (C.kind !== this.kind) {
      const k = this.kind === 'icon' ? 96 / 456 : 456 / 96,
        [x, y] = this.ref(top, 'move');
      this.scaleMoves(top, k);
      this.setRef(top, 'move', [x * k, y * k]);
      this.setRef(
        top,
        'scale',
        this.ref(top, 'scale').map(v => v * k),
      );
    }
    return top;
  }
  // Movements of the place get shorter or longer, the place itself stays
  scaleMoves(name, k) {
    const ref = this.ref(name, 'move'),
      ids = this.ids(name, 'move');
    for (const ph of this.phases)
      if (this.tracks(name, 'move', ph).length)
        this.movement(ph, A =>
          ids.forEach((id, i) => {
            for (const q of W.track(A, id)?.keys ?? []) {
              q[1] = ref[i] + (q[1] - ref[i]) * k;
              if (q.length > 2) q[2] *= k;
            }
          }),
        );
  }

  // ---------- room ----------
  size() {
    return W.u8pack([...this.files]).length;
  }
  heap() {
    return W.iconHeap(new Map([...this.files].map(([k, v]) => [lower(k), v])));
  }
}

// Puts a whole icon or banner in place of another one
export const takePart = (to, from) => {
  const { files, hints, texts, sources } = from.state;
  to.set({ files: new Map(files), hints: new Map(hints), texts: new Map(texts), sources: new Map(sources) });
};

// ---------- pictures ----------
const PLAIN = { 1: 1, 3: 2, 4: 2, 5: 2, 6: 4, 14: 0.5 }; // formats without a palette, bytes per pixel
export const clear = rgba => {
  for (let i = 3; i < rgba.length; i += 4) if (rgba[i] < 250) return true;
  return false;
};
// The best format that does not waste room: full colours for small pictures in a banner, 16 bit for the rest
export function encode({ rgba, w, h }, kind) {
  const fmt = clear(rgba) ? (kind === 'banner' && w * h <= 90000 ? 6 : 5) : kind === 'banner' && w * h <= 40000 ? 6 : 4;
  return W.tplNew(rgba, w, h, fmt);
}
// Puts a picture into a box of w x h pixels that is shown with the given ratio
export function place(img, w, h, fit, ratio = w / h) {
  if (fit === 'stretch' || !fit) return W.resize(img.rgba, img.w, img.h, w, h);
  const wide = img.w / img.h / ratio, // how much wider than the box
    k = fit === 'whole' ? Math.max(1, wide) : Math.min(1, wide),
    bw = Math.max(1, Math.round((w * wide) / k)),
    bh = Math.max(1, Math.round(h / k)),
    big = W.resize(img.rgba, img.w, img.h, bw, bh),
    out = new Uint8Array(w * h * 4),
    x0 = Math.round((w - bw) / 2),
    y0 = Math.round((h - bh) / 2);
  for (let y = Math.max(0, y0); y < Math.min(h, y0 + bh); y++) {
    const from = Math.max(0, -x0),
      n = Math.min(bw - from, w - Math.max(0, x0)),
      o = 4 * ((y - y0) * bw + from);
    out.set(big.subarray(o, o + 4 * n), 4 * (y * w + Math.max(0, x0)));
  }
  return out;
}
// The files of an icon or banner with nothing in it
export function blank(kind) {
  const four = s => W.ascii(s),
    part = (magic, body) => {
      const b = new Uint8Array(8 + body.length);
      b.set(four(magic));
      new DataView(b.buffer).setUint32(4, b.length);
      b.set(body, 8);
      return b;
    },
    lyt = new Uint8Array(12),
    v = new DataView(lyt.buffer),
    [w, h] = kind === 'icon' ? [128, 96] : [608, 456];
  lyt[0] = 1;
  v.setFloat32(4, w);
  v.setFloat32(8, h);
  const pane = new Uint8Array(68),
    p = new DataView(pane.buffer);
  pane.set([1, 4, 255, 0]);
  pane.set(four('RootPane'), 4);
  p.setFloat32(52, 1);
  p.setFloat32(56, 1);
  p.setFloat32(60, w);
  p.setFloat32(64, h);
  const group = new Uint8Array(20);
  group.set(four('RootGroup'));
  const parts = [part('lyt1', lyt), part('pan1', pane), part('grp1', group)],
    size = 16 + parts.reduce((s, b) => s + b.length, 0),
    out = new Uint8Array(size),
    o = new DataView(out.buffer);
  out.set(four('RLYT'));
  o.setUint32(4, 0xfeff0008);
  o.setUint32(8, size);
  o.setUint16(12, 16);
  o.setUint16(14, parts.length);
  let at = 16;
  for (const b of parts) {
    out.set(b, at);
    at += b.length;
  }
  return new Map([[`/arc/blyt/${kind}.brlyt`, out]]);
}
