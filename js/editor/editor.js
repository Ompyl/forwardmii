// The inside of an icon or banner: the picture with everything in it, the list of its elements, the time line, and what can be set.
// Every change goes through edit(), so that it can be undone and is shown at once.
import {
  W,
  t,
  esc,
  ic,
  button,
  round,
  seg,
  slider,
  check,
  menu,
  ask,
  choose,
  say,
  download,
  readPicture,
  toCanvas,
  png,
  number,
  parse,
  cleanName,
  store,
  rim,
  rimTv,
  PICTURES,
} from './kit.js';
import { keyOf, keyText } from './keys.js';
import { blank, takePart, WHITE } from './doc.js';
import { CHANNELS, clamp } from './motion.js';
import { describe, controls, change, preset, presetGrid } from './moves.js';
import { drawText, plainText, FONTS, addFont, niceName } from './texts.js';
import { focusOf, focusBack } from './focus.js';

const MARGIN = 34; // room around the picture for handles that lie outside
const FPS = 60;
const MARK = 'ForwardMii element';
const sec = f => `${number(f / FPS, 2)} s`;
const inverse = ([a, b, c, d]) => {
  const q = a * d - b * c || 1e-9;
  return [d / q, -b / q, -c / q, a / q];
};
const times = (m, x, y) => [m[0] * x + m[2] * y, m[1] * x + m[3] * y];
const hex = c =>
  '#' +
  c
    .slice(0, 3)
    .map(v =>
      Math.max(0, Math.min(255, Math.round(v)))
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const rgb = s => [1, 3, 5].map(i => parseInt(s.slice(i, i + 2), 16));

export class Editor {
  constructor(app) {
    this.app = app;
    this.sel = null;
    this.f = 0;
    this.playing = false;
    this.side = 'look';
    this.snap = store.get('snap', '1') === '1';
    this.open = new Set(); // groups that are unfolded
    this.geo = new Map();
    this.acts = this.actions();
    this.changes = this.fields();
    this.thumbs = new WeakMap();
  }
  get doc() {
    return this.ch?.docs[this.kind];
  }
  get k() {
    return this.kind === 'icon' ? 4.75 : 1; // the icon is shown as large as a banner
  }

  // ---------- coming and going ----------
  mount(box, ch, kind) {
    if (this.box?.isConnected && this.ch === ch && this.kind === kind) return this.refresh();
    const other = this.ch !== ch || this.kind !== kind;
    this.ch = ch;
    this.kind = kind;
    this.box = box;
    if (other) {
      this.sel = null;
      this.open.clear();
      this.adding = this.fine = null;
      this.playing = false;
      this.f = this.bestMoment();
    }
    box.innerHTML = `<div class="editor ${kind}">
      <div class="e-bar">${button('add-picture', t`Picture`, { pen: 'image', title: t`Add a picture` })}${button('add-text', t`Text`, { pen: 'text', title: t`Add a text` })}${button('add-colour', t`Colour area`, { pen: 'colour', title: t`Add an area in one colour` })}<span class="gap"></span><span id="e-undo"></span>${round('snap', 'magnet', t`Snap to the middle and the edges`, { pressed: this.snap })}${round('more', 'more', t`More`)}</div>
      <div class="e-list"><h2>${t`Elements`}</h2><ul id="e-list"></ul><p class="soft hint">${t`On top is what lies in front.`}</p><div id="e-room"></div></div>
      <div class="e-mid"><div class="e-room"><div class="e-stage ${kind}"><canvas id="e-pic"></canvas>${kind === 'icon' ? rim : rimTv}<canvas id="e-over" tabindex="-1" aria-label="${t`Picture. Click an element to select it.`}"></canvas></div></div><p id="e-hint" class="soft"></p><div id="e-time"></div></div>
      <div class="e-side" id="e-side"></div></div>`;
    const q = s => box.querySelector(s);
    this.pic = q('#e-pic');
    this.over = q('#e-over');
    // One picture for all visits, because browsers only allow a few with 3D
    if (this.R) {
      this.pic.replaceWith(this.R.canvas);
      this.pic = this.R.canvas;
    } else this.R = new W.Renderer(this.pic, { preserveDrawingBuffer: true });
    this.R.wide = this.app.wide;
    this.doc.dropped = x => this.R.drop(x);
    this.wire();
    this.refresh();
  }
  unmount() {
    this.box = null;
    this.playing = false;
  }
  // Escape: first ends what is open, then lets go of the element
  escape() {
    if (this.drag) return ((this.drag = null), this.cancel(), true);
    if (this.adding) return ((this.adding = null), this.showSide(), true);
    if (this.sel) return (this.select(null), true);
    return false;
  }
  refresh() {
    if (!this.box) return;
    if (this.sel && !this.doc.pane(this.sel)) this.sel = null;
    this.f = Math.min(this.f, this.doc.total);
    this.showList();
    this.showSide();
    this.showTime();
    this.showRoom();
    this.showHint();
    this.showUndo();
    this.dirty = true;
  }
  showUndo() {
    const { past, future } = this.ch;
    this.box.querySelector('#e-undo').innerHTML =
      round('undo', 'undo', past.length ? t`Undo: ${past.at(-1).label}` : t`Undo`, { off: !past.length }) +
      round('redo', 'redo', future.length ? t`Redo: ${future.at(-1).label}` : t`Redo`, { off: !future.length });
  }

  // ---------- changing something ----------
  // Tries something out while a mouse button is held; done() or the next try starts again from before
  attempt(f) {
    this.base ??= this.doc.state;
    this.doc.state = this.base;
    f();
    this.dirty = true;
  }
  cancel() {
    if (this.base) this.doc.state = this.base;
    this.base = null;
    this.dirty = true;
  }
  finish(label = t`Change`, key) {
    if (!this.base) return;
    const same = this.base === this.doc.state;
    this.base = null;
    if (!same) this.ch.commit({}, label, key);
  }
  edit(label, f, key) {
    this.cancel();
    const before = this.doc.state;
    try {
      f();
    } catch (e) {
      this.doc.state = before;
      throw e;
    }
    this.dirty = true;
    if (this.doc.state !== before) this.ch.commit({}, label, key);
    else this.refresh();
  }

  // ---------- names and values of elements ----------
  name(n) {
    const D = this.doc,
      tex = D.shows(n),
      own = tex && D.state.texts.get(tex),
      p = D.pane(n);
    if (own) return t`“${own.text.split('\n')[0].slice(0, 24)}”`;
    if (p?.kind === 'txt1' && p.text) return t`“${p.text.split('\n')[0].slice(0, 24)}”`;
    if (tex === WHITE) return `${t`Colour area`}${n.match(/_(\d+)$/)?.[1] ? ' ' + n.match(/_(\d+)$/)[1] : ''}`;
    return niceName(n, p?.kind);
  }
  sizeBy(n) {
    const p = this.doc.pane(n);
    return ['pic1', 'wnd1'].includes(p.kind) && !p.children.length ? 'size' : 'scale';
  }
  extent(n) {
    const D = this.doc,
      a = D.ref(n, 'size'),
      b = D.ref(n, 'scale');
    return a.map((v, i) => v * b[i]);
  }
  resize(n, w, h) {
    const D = this.doc,
      [a, b] = this.extent(n),
      by = this.sizeBy(n),
      r = D.ref(n, by);
    D.setRef(n, by, [a ? (r[0] * w) / a : w, b ? (r[1] * h) / b : h]);
  }
  get sum() {
    return this.app.wide ? 832 : 608;
  }
  // Size of the whole picture in units
  get canvasSize() {
    return this.kind === 'icon' ? [this.app.wide ? 176 : 128, 96] : [this.sum, 456];
  }

  // ---------- time ----------
  // The moment to open with: where the repeating part begins, unless most elements are not there yet
  bestMoment() {
    const D = this.doc,
      L = [...D.scene.panes.values()].filter(p => p.kind === 'pic1' && !D.scene.hidden.has(p.name)).slice(0, 80),
      seen = f => L.reduce((s, p) => s + D.visible(p.name, f), 0);
    let at = D.once,
      most = seen(at) * 1.3 + 0.5;
    for (let i = 1; i < 16 && D.round; i++) {
      const f = D.once + Math.round((i / 16) * D.round),
        v = seen(f);
      if (v > most) [at, most] = [f, v];
    }
    return at;
  }
  tick(n) {
    if (!this.box?.isConnected || !this.doc) return;
    if (this.playing) {
      this.f += n;
      const D = this.doc;
      if (this.until !== null && this.until !== undefined && this.f >= this.until) {
        this.f = this.until;
        this.pause();
      } else if (this.f >= D.total) {
        if (D.round) this.f = D.once + ((this.f - D.once) % D.round);
        else {
          this.f = Math.max(0, D.once - 1);
          this.pause();
        }
      }
      this.dirty = true;
    }
    if (this.fit()) this.dirty = true;
    if (!this.dirty) return;
    this.dirty = false;
    this.draw();
  }
  pause() {
    this.playing = false;
    this.until = null;
    this.playButton();
  }
  play(from = null, until = null) {
    if (from !== null) this.f = clamp(from, 0, this.doc.total);
    this.until = until;
    this.playing = true;
    this.dirty = true;
    this.playButton();
  }
  playButton() {
    const b = this.box?.querySelector('.e-play');
    if (!b) return;
    b.querySelector('i').classList.toggle('stop', this.playing);
    b.setAttribute('aria-label', this.playing ? t`Pause` : t`Play`);
  }
  // Shows what a card does, right after it was changed
  demo(ph, card) {
    const D = this.doc;
    if (!card) return;
    if (ph === 'loop')
      return this.play(
        D.once + (card.type === 'step' ? Math.max(0, card.start - 20) : 0),
        card.type === 'step' ? D.once + Math.min(D.round, card.start + card.dur + 45) : null,
      );
    const end = Math.min(Math.max(0, D.once - 1), card.start + card.dur + 30);
    this.play(Math.max(0, card.start - 20), D.round && end >= D.once - 2 ? D.once : end);
  }

  // ---------- the picture ----------
  fit() {
    const d = Math.min(2, devicePixelRatio || 1),
      { pic, over } = this,
      w = Math.round(pic.clientWidth * d),
      h = Math.round(pic.clientHeight * d);
    if (!w || (pic.width === w && pic.height === h && over.width === w + 2 * MARGIN * d)) return false;
    pic.width = w;
    pic.height = h;
    over.width = w + 2 * MARGIN * d;
    over.height = h + 2 * MARGIN * d;
    return true;
  }
  draw() {
    const D = this.doc,
      S = D.scene,
      { R, geo } = this;
    geo.clear();
    S.hook = (p, m, a) => {
      const [w, h] = p.cur.size,
        x = (-w * (p.origin % 3)) / 2,
        y = (h * Math.floor(p.origin / 3)) / 2;
      geo.set(p.name, { m, a, x, y, w, h, up: geo.get(p.parent?.name)?.m ?? [this.k, 0, 0, this.k, 0, 0], n: geo.size });
    };
    try {
      S.seek(this.f);
      R.begin(this.kind === 'icon' ? [255, 255, 255] : [0, 0, 0]);
      R.draw(S, { sx: this.k, sy: this.k });
    } finally {
      S.hook = null;
    }
    this.marks();
    this.head();
  }
  // Places: layout units (middle 0, up is plus) to points of the page, and back
  toPage(x, y) {
    const { clientWidth: w, clientHeight: h } = this.pic;
    return [((x + 304) / 608) * w + MARGIN, ((228 - y) / 456) * h + MARGIN];
  }
  fromPage(e) {
    const r = this.pic.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * 608 - 304, 228 - ((e.clientY - r.top) / r.height) * 456];
  }
  corners(g, dx = 0, dy = 0) {
    return [
      [g.x, g.y],
      [g.x + g.w, g.y],
      [g.x + g.w, g.y - g.h],
      [g.x, g.y - g.h],
    ].map(([x, y]) => {
      const [a, b] = times(g.m, x, y);
      return this.toPage(a + g.m[4] + dx, b + g.m[5] + dy);
    });
  }
  // Box around an element; a group without a size of its own gets the box around what is in it
  boxOf(name) {
    const g = this.geo.get(name),
      p = this.doc.pane(name);
    if (!g) return null;
    if (p.kind !== 'pan1' && p.kind !== 'bnd1') return g;
    const inside = [],
      walk = q => {
        for (const c of q.children) {
          const k = this.geo.get(c.name);
          if (k && k.a > 0.01 && c.kind !== 'pan1' && c.kind !== 'bnd1') inside.push(k);
          walk(c);
        }
      };
    walk(p);
    if (!inside.length) return g;
    const inv = inverse(g.m),
      P = inside.flatMap(k =>
        [
          [k.x, k.y],
          [k.x + k.w, k.y],
          [k.x, k.y - k.h],
          [k.x + k.w, k.y - k.h],
        ].map(([x, y]) => {
          const [a, b] = times(k.m, x, y);
          return times(inv, a + k.m[4] - g.m[4], b + k.m[5] - g.m[5]);
        }),
      ),
      xs = P.map(q => q[0]),
      ys = P.map(q => q[1]),
      x = Math.min(...xs),
      y = Math.max(...ys);
    return { ...g, x, y, w: Math.max(...xs) - x, h: y - Math.min(...ys), group: true };
  }
  handles(name) {
    const g = this.boxOf(name);
    if (!g) return null;
    const c = this.corners(g),
      mid = (a, b) => [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2],
      top = mid(c[0], c[1]),
      low = mid(c[3], c[2]),
      long = Math.hypot(top[0] - low[0], top[1] - low[1]) || 1,
      out = [top[0] + ((top[0] - low[0]) / long) * 24, top[1] + ((top[1] - low[1]) / long) * 24];
    return {
      g,
      c,
      top,
      out,
      L: [
        [c[0], -1, 1],
        [c[1], 1, 1],
        [c[2], 1, -1],
        [c[3], -1, -1],
        [top, 0, 1],
        [mid(c[1], c[2]), 1, 0],
        [low, 0, -1],
        [mid(c[0], c[3]), -1, 0],
      ],
    };
  }
  // The start of a flight and how far a swing goes, both can be dragged
  path(name) {
    const D = this.doc,
      slot = D.slot(name, 'move'),
      g = this.geo.get(name);
    if (!g || this.side !== 'move') return null;
    const now = D.at(name, 'move', this.f),
      put = v => {
        const [x, y] = times(g.up, slot.ref[0] + v[0] - now[0], slot.ref[1] + v[1] - now[1]);
        return [x, y];
      },
      box = this.boxOf(name),
      mid = times(g.m, box.x + box.w / 2, box.y - box.h / 2),
      at = v => {
        const [x, y] = put(v);
        return this.toPage(g.m[4] + mid[0] + x, g.m[5] + mid[1] + y);
      };
    const out = [];
    if (slot.start?.type === 'step')
      out.push({ ph: 'start', from: at(slot.start.from), to: at(slot.start.to), shift: put(slot.start.from), box });
    if (slot.loop?.type === 'cycle')
      out.push({
        ph: 'loop',
        from: at(slot.loop.amp),
        to: at(slot.loop.both ? slot.loop.amp.map(v => -v) : [0, 0]),
        shift: null,
        box,
      });
    return out;
  }
  marks() {
    const c = this.over,
      d = c.width / (this.pic.clientWidth + 2 * MARGIN),
      g = c.getContext('2d'),
      { clientWidth: w, clientHeight: h } = this.pic;
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, c.width, c.height);
    if (this.playing && !this.drag) return;
    if (this.kind === 'banner') this.menuButtons(g, w, h);
    const line = (P, colour, width, dash = []) => {
      for (const [col, wide] of [
        ['#000a', width + 2],
        [colour, width],
      ]) {
        g.beginPath();
        P.forEach(([x, y]) => g.lineTo(x, y));
        g.closePath();
        g.setLineDash(dash);
        g.lineWidth = wide;
        g.strokeStyle = col;
        g.stroke();
      }
      g.setLineDash([]);
    };
    if (this.hover && this.hover !== this.sel && !this.drag) {
      const b = this.boxOf(this.hover);
      if (b) line(this.corners(b), '#fff', 1.5, [5, 4]);
    }
    for (const [x, y] of this.guides ?? []) {
      g.strokeStyle = '#ff4fa3';
      g.lineWidth = 1.5;
      g.beginPath();
      if (x !== null) {
        const [X] = this.toPage(x, 0);
        g.moveTo(X, MARGIN);
        g.lineTo(X, MARGIN + h);
      } else {
        const [, Y] = this.toPage(0, y);
        g.moveTo(MARGIN, Y);
        g.lineTo(MARGIN + w, Y);
      }
      g.stroke();
    }
    if (!this.sel) return;
    for (const q of this.path(this.sel) ?? []) {
      const col = q.ph === 'start' ? '#ffa93d' : '#4fc4ee',
        [ax, ay] = q.from,
        [bx, by] = q.to;
      if (q.shift) line(this.corners(q.box, ...q.shift), col, 1.2, [4, 4]);
      g.lineWidth = 2.5;
      g.strokeStyle = col;
      g.setLineDash([7, 5]);
      g.beginPath();
      g.moveTo(ax, ay);
      g.lineTo(bx, by);
      g.stroke();
      g.setLineDash([]);
      this.dot(g, this.edge(ax, ay, bx, by), col);
    }
    const H = this.handles(this.sel);
    if (!H) return;
    line(H.c, '#4fc4ee', 2);
    g.strokeStyle = '#4fc4ee';
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(...H.top);
    g.lineTo(...H.out);
    g.stroke();
    this.dot(g, H.out, '#fff');
    for (const [[x, y]] of H.L) {
      g.fillStyle = '#fff';
      g.strokeStyle = '#1d7fae';
      g.lineWidth = 2;
      g.beginPath();
      g.rect(x - 4.5, y - 4.5, 9, 9);
      g.fill();
      g.stroke();
    }
  }
  dot(g, [x, y], colour) {
    g.beginPath();
    g.arc(x, y, 7, 0, 7);
    g.fillStyle = colour;
    g.fill();
    g.lineWidth = 2;
    g.strokeStyle = '#1b3a4a';
    g.stroke();
  }
  // A start far outside of the picture gets its handle at the edge, on the way there
  edge(ax, ay, bx, by) {
    const { clientWidth: w, clientHeight: h } = this.pic,
      lo = 10,
      X = w + 2 * MARGIN - 10,
      Y = h + 2 * MARGIN - 10;
    let k = 1;
    if (ax < lo) k = Math.min(k, (bx - lo) / (bx - ax));
    if (ax > X) k = Math.min(k, (X - bx) / (ax - bx));
    if (ay < lo) k = Math.min(k, (by - lo) / (by - ay));
    if (ay > Y) k = Math.min(k, (Y - by) / (ay - by));
    k = Math.max(0, k);
    return [bx + (ax - bx) * k, by + (ay - by) * k];
  }
  menuButtons(g, w, h) {
    const wide = this.app.wide,
      [bx, bw] = wide ? [100, 87] : [126, 119],
      [, y] = this.toPage(0, -160),
      high = (64 / 456) * h;
    // Everything below this line is hidden behind the bar with the two buttons
    const [, line] = this.toPage(0, -113);
    g.save();
    const full = wide ? 832 : 608,
      m = g.getTransform();
    g.translate(MARGIN, MARGIN);
    g.scale(w / full, h / 456);
    g.clip(new Path2D(W.screenPath(full)));
    g.setTransform(m);
    g.fillStyle = '#e4e6ea8c';
    g.fillRect(MARGIN, line, w, h);
    g.fillStyle = '#fffc';
    g.fillRect(MARGIN, line, w, 1.5);
    g.globalAlpha = 0.75;
    W.menuText(this.app.lang)
      .slice(0, 2)
      .forEach((s, i) => {
        const [x0] = this.toPage((i ? bx : -bx) - bw, 0),
          [x1] = this.toPage((i ? bx : -bx) + bw, 0);
        g.beginPath();
        g.roundRect(x0, y - high / 2, x1 - x0, high, high / 2);
        g.fillStyle = '#fff6';
        g.strokeStyle = '#fff';
        g.lineWidth = 1.5;
        g.setLineDash([5, 4]);
        g.fill();
        g.stroke();
        g.setLineDash([]);
        g.font = `${Math.round(high * 0.36)}px Arial, sans-serif`;
        g.textAlign = 'center';
        g.textBaseline = 'middle';
        g.fillStyle = '#223';
        g.fillText(s, (x0 + x1) / 2, y);
      });
    g.restore();
  }

  // ---------- mouse and finger on the picture ----------
  // Everything under the pointer, the one in front first
  under(e) {
    const [X, Y] = this.fromPage(e),
      out = [];
    for (const [name, g] of this.geo) {
      const p = this.doc.pane(name);
      if (g.a < 0.04 || !['pic1', 'wnd1', 'txt1'].includes(p.kind)) continue;
      const [x, y] = times(inverse(g.m), X - g.m[4], Y - g.m[5]),
        u = (x - g.x) / g.w,
        v = (g.y - y) / g.h;
      if (!(u >= 0 && u <= 1 && v >= 0 && v <= 1)) continue;
      const tex = p.kind === 'pic1' && this.doc.scene.tex.get(this.doc.scene.layout.materials[p.mat]?.cur?.maps[0]);
      if (tex?.rgba && p.uv?.[0] && !this.doc.tracks(name, 'slide', 'loop').length) {
        const q = p.uv[0],
          s = q[0] + (q[2] - q[0]) * u + (q[4] - q[0]) * v,
          r = q[1] + (q[3] - q[1]) * u + (q[5] - q[1]) * v,
          at =
            (Math.min(tex.h - 1, Math.max(0, Math.floor(r * tex.h))) * tex.w +
              Math.min(tex.w - 1, Math.max(0, Math.floor(s * tex.w)))) *
              4 +
            3;
        if (tex.rgba[at] < 20) continue;
      }
      out.push([name, g.n]);
    }
    return out.sort((a, b) => b[1] - a[1]).map(x => x[0]);
  }
  grab(e) {
    if (!this.sel) return null;
    const r = this.over.getBoundingClientRect(),
      x = e.clientX - r.left,
      y = e.clientY - r.top,
      reach = e.pointerType === 'touch' ? 20 : 11,
      near = p => Math.hypot(p[0] - x, p[1] - y) < reach,
      H = this.handles(this.sel);
    for (const q of this.path(this.sel) ?? []) if (near(this.edge(...q.from, ...q.to))) return { how: 'path', q };
    if (!H) return null;
    if (near(H.out)) return { how: 'turn' };
    for (const [p, sx, sy] of H.L) if (near(p)) return { how: 'size', sx, sy };
    return null;
  }
  cursor(G) {
    if (!G) return '';
    if (G.how === 'turn') return 'grab';
    if (G.how === 'path') return 'move';
    const g = this.geo.get(this.sel),
      [x, y] = times(g.m, G.sx, G.sy),
      a = ((Math.atan2(y, x) * 180) / Math.PI + 360) % 180;
    return a < 22 || a > 158 ? 'ew-resize' : a < 68 ? 'nesw-resize' : a < 112 ? 'ns-resize' : 'nwse-resize';
  }
  wire() {
    const o = this.over;
    o.onpointermove = e => {
      if (this.drag) return this.pull(e);
      if (e.pointerType === 'touch') return;
      const G = this.playing ? null : this.grab(e),
        hit = G ? null : this.under(e)[0];
      o.style.cursor = this.cursor(G) || (hit ? 'move' : 'default');
      if (hit !== this.hover) {
        this.hover = hit;
        this.dirty = true;
      }
    };
    o.onpointerleave = () => {
      this.hover = null;
      this.dirty = true;
    };
    o.onpointerdown = e => {
      if (e.button) return;
      e.preventDefault();
      document.activeElement?.blur?.();
      if (this.playing) this.pause();
      this.draw();
      const G = this.grab(e),
        L = G ? [] : this.under(e);
      if (!G && !L.length) {
        this.select(null);
        return;
      }
      const again = !G && L.includes(this.sel);
      if (!G && !again) this.select(L[0]);
      this.draw();
      this.drag = {
        ...(G ?? { how: 'move' }),
        at: this.fromPage(e),
        x: e.clientX,
        y: e.clientY,
        moved: false,
        geo: this.geo.get(this.sel),
        box: this.boxOf(this.sel),
        list: again ? L : null,
        base: this.doc.state,
      };
      o.setPointerCapture(e.pointerId);
    };
    o.onpointerup = o.onpointercancel = () => {
      const d = this.drag;
      if (!d) return;
      this.drag = this.guides = null;
      this.dirty = true;
      if (d.moved) {
        this.finish({ move: t`Move`, size: t`Resize`, turn: t`Turn`, path: t`Movement` }[d.how]);
        if (d.how === 'path') this.demo(d.q.ph, this.doc.slot(this.sel, 'move')[d.q.ph]);
      } else if (d.list?.length > 1) this.select(d.list[(d.list.indexOf(this.sel) + 1) % d.list.length]); // another click goes to what lies behind
    };
    o.ondblclick = () => {
      const tex = this.sel && this.doc.shows(this.sel);
      if (!this.sel) return;
      this.side = 'look';
      this.showSide();
      this.box
        .querySelector(
          this.doc.state.texts.has(tex) || this.doc.pane(this.sel).kind === 'txt1' ? '.e-side textarea' : '.e-side input',
        )
        ?.focus();
    };
    o.oncontextmenu = e => {
      e.preventDefault();
      const [top] = this.under(e);
      if (top && !this.under(e).includes(this.sel)) this.select(top);
      if (this.sel) this.menuFor(this.sel);
      else this.acts.more();
    };
    const list = this.box.querySelector('#e-list');
    list.oncontextmenu = e => {
      const n = e.target.closest('[data-k]')?.dataset.k;
      if (!n) return;
      e.preventDefault();
      this.select(n);
      this.menuFor(n);
    };
  }
  pull(e) {
    const d = this.drag,
      D = this.doc,
      n = this.sel;
    if (!d.moved && Math.hypot(e.clientX - d.x, e.clientY - d.y) < 4) return;
    d.moved = true;
    const [X, Y] = this.fromPage(e),
      g = d.geo,
      inv = inverse(g.up);
    let dx = X - d.at[0],
      dy = Y - d.at[1];
    if (d.how === 'move') {
      if (e.shiftKey) Math.abs(dx) * (this.sum / 608) > Math.abs(dy) ? (dy = 0) : (dx = 0);
      [dx, dy] = this.magnet(d.box, dx, dy, e.ctrlKey || e.metaKey);
      const by = times(inv, dx, dy);
      this.attempt(() =>
        D.setRef(
          n,
          'move',
          D.ref(n, 'move').map((v, i) => v + by[i]),
        ),
      );
    }
    if (d.how === 'size') {
      const b = d.box,
        [x, y] = times(inverse(g.m), X - g.m[4], Y - g.m[5]);
      let w = d.sx ? Math.max(2, d.sx > 0 ? x - b.x : b.x + b.w - x) : b.w,
        h = d.sy ? Math.max(2, d.sy > 0 ? y - (b.y - b.h) : b.y - y) : b.h;
      if (d.sx && d.sy && !e.shiftKey) {
        const k = Math.max(w / (b.w || 1), h / (b.h || 1));
        [w, h] = [b.w * k, b.h * k];
      }
      const kx = w / (b.w || 1),
        ky = h / (b.h || 1),
        // the opposite edge stays where it is
        fx = d.sx > 0 ? b.x : d.sx < 0 ? b.x + b.w : 0,
        fy = d.sy > 0 ? b.y - b.h : d.sy < 0 ? b.y : 0,
        world = times(g.m, fx - fx * kx, fy - fy * ky),
        by = times(inv, ...world),
        ch = this.sizeBy(n);
      this.attempt(() => {
        const r = D.ref(n, ch),
          p = D.ref(n, 'move');
        D.setRef(n, ch, [r[0] * kx, r[1] * ky]);
        D.setRef(n, 'move', [p[0] + by[0], p[1] + by[1]]);
      });
    }
    if (d.how === 'turn') {
      const wide = this.pic.clientWidth / 608,
        high = this.pic.clientHeight / 456,
        angle = (x, y) => (Math.atan2((y - g.m[5]) * high, (x - g.m[4]) * wide) * 180) / Math.PI;
      let a = angle(X, Y) - angle(...d.at);
      this.attempt(() => {
        const [r] = D.ref(n, 'turn');
        a += r;
        if (e.shiftKey) a = Math.round(a / 15) * 15;
        else if (this.snap && Math.abs(a - Math.round(a / 90) * 90) < 3) a = Math.round(a / 90) * 90;
        D.setRef(n, 'turn', [((((a + 180) % 360) + 360) % 360) - 180]);
      });
    }
    if (d.how === 'path') {
      const by = times(inv, dx, dy),
        { ph } = d.q;
      this.attempt(() => {
        const card = D.slot(n, 'move')[ph],
          k = ph === 'start' ? 'from' : 'amp',
          // a handle that waits at the edge moves as fast as the pointer
          v = card[k].map((x, i) => x + by[i]);
        D.setCard(n, 'move', ph, { ...card, [k]: v });
      });
    }
    this.liveSide();
  }
  // Pulls to the middle and the edges of the picture
  magnet(b, dx, dy, off) {
    this.guides = [];
    if (!this.snap || off) return [dx, dy];
    const P = [
        [b.x, b.y],
        [b.x + b.w, b.y],
        [b.x, b.y - b.h],
        [b.x + b.w, b.y - b.h],
      ].map(([x, y]) => {
        const [a, c] = times(b.m, x, y);
        return [a + b.m[4], c + b.m[5]];
      }),
      xs = P.map(p => p[0]),
      ys = P.map(p => p[1]),
      lo = [Math.min(...xs), Math.min(...ys)],
      hi = [Math.max(...xs), Math.max(...ys)],
      near = (i, by, half, px) => {
        const reach = (7 / px) * 2 * half;
        let best = null;
        for (const [at, to] of [
          [(lo[i] + hi[i]) / 2, 0],
          [lo[i], -half],
          [hi[i], half],
        ]) {
          const far = to - (at + by);
          if (Math.abs(far) < reach && (!best || Math.abs(far) < Math.abs(best[0]))) best = [far, to];
        }
        if (best) this.guides.push(i ? [null, best[1]] : [best[1], null]);
        return by + (best?.[0] ?? 0);
      };
    return [near(0, dx, 304, this.pic.clientWidth), near(1, dy, 228, this.pic.clientHeight)];
  }

  // ---------- the list ----------
  select(n) {
    if (n === this.sel) return;
    this.finish();
    this.sel = n;
    this.adding = this.fine = null;
    for (let p = n && this.doc.pane(n)?.parent; p; p = p.parent) this.open.add(p.name);
    this.showList();
    this.showSide();
    this.showTime();
    this.showHint();
    this.dirty = true;
    this.box.querySelector('#e-list [aria-pressed=true]')?.scrollIntoView({ block: 'nearest' });
  }
  // Everything that can be selected, from front to back
  rows() {
    const D = this.doc,
      S = D.scene,
      out = [];
    const walk = (p, deep) => {
      for (const c of [...p.children].reverse()) {
        if (S.hidden.has(c.name)) {
          this.others++;
          if (!this.foreign) continue;
        }
        out.push([c, deep]);
        if (c.children.length && this.open.has(c.name)) walk(c, deep + 1);
      }
    };
    this.others = 0;
    walk(S.layout.root, 0);
    return out;
  }
  thumb(n) {
    const D = this.doc,
      p = D.pane(n),
      tex = D.shows(n);
    if (tex === WHITE) {
      const c = p.vc ?? [[255, 255, 255]];
      return `<i class="flat" style="background:linear-gradient(${hex(c[0])}, ${hex(c[2] ?? c[0])})"></i>`;
    }
    const b = tex && D.texture(tex);
    if (!b) return `<i>${ic(p.kind === 'txt1' ? 'text' : p.kind === 'wnd1' ? 'frame' : 'group')}</i>`;
    return `<img src="${this.small(b)}" alt="">`;
  }
  small(b, big = 76) {
    const key = big > 76 ? 'big' : 'small',
      all = this.thumbs.get(b) ?? {};
    if (!all[key]) {
      this.thumbs.set(b, all);
      try {
        const x = W.tpl(b),
          k = Math.min(1, big / Math.max(x.w, x.h)),
          c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(x.w * k));
        c.height = Math.max(1, Math.round(x.h * k));
        const g = c.getContext('2d');
        g.imageSmoothingQuality = 'high';
        g.drawImage(toCanvas(x.rgba, x.w, x.h), 0, 0, c.width, c.height);
        all[key] = c.toDataURL();
      } catch {
        all[key] = 'data:,';
      }
    }
    return all[key];
  }
  showList() {
    const D = this.doc,
      L = this.rows(),
      folds = L.some(x => x[0].children.length);
    const html = L.map(([p, deep]) => {
      const n = p.name,
        on = D.isShown(n),
        moves = D.channels(n).length > 0 && D.channels(n).some(c => D.slot(n, c).start || D.slot(n, c).loop),
        name = this.name(n);
      return `<li style="--d:${Math.min(deep, 6)}" class="${on ? '' : 'off'}">${p.children.length ? `<button type="button" class="fold${this.open.has(n) ? ' on' : ''}" data-act="fold" data-k="${esc(n)}" aria-label="${t`Unfold`}" aria-expanded="${this.open.has(n)}"></button>` : folds ? '<span class="fold"></span>' : ''}<button type="button" data-act="select" data-k="${esc(n)}" aria-pressed="${n === this.sel}" title="${esc(n)}">${this.thumb(n)}<span>${esc(name)}</span>${moves ? `<s title="${t`Moves`}">${ic('wave')}</s>` : ''}</button>${round('hide', on ? 'eye' : 'blind', on ? t`Hide` : t`Show`, { k: n })}</li>`;
    }).join('');
    const ul = this.box.querySelector('#e-list');
    ul.innerHTML =
      html +
        (this.others
          ? `<li class="others">${button('foreign', this.foreign ? t`Hide elements for other languages` : t`${this.others} more for other languages`)}</li>`
          : '') || `<li class="others"><p class="soft">${t`Nothing here yet. Add a picture, a text or a colour area.`}</p></li>`;
  }
  showRoom() {
    const e = this.box.querySelector('#e-room'),
      D = this.doc;
    if (this.kind !== 'icon') {
      e.innerHTML = '';
      return;
    }
    const size = D.size() / W.ICON_SIZE,
      heap = D.heap() / W.ICON_HEAP,
      v = Math.max(size, heap),
      full = v > 1;
    e.innerHTML = `<div class="room${full ? ' brick' : v > 0.95 ? ' bad' : ''}"><span>${t`Room used in the Wii Menu: ${Math.round(v * 100)} %`}</span><i style="--v:${Math.min(1, v)}"></i>${full ? `<b>${size > 1 ? t`Too large. A Wii would no longer start with this icon, so it cannot be saved like this.` : t`Too many elements or movements. A Wii would no longer start with this icon, so it cannot be saved like this.`}</b>${size > 1 ? button('make-fit', t`Make the pictures smaller`, { pen: 'wand', cls: 'hot' }) : ''}` : ''}</div>`;
  }
  showHint() {
    const e = this.box.querySelector('#e-hint'),
      k = (a, o) => `<kbd>${esc(keyOf(a, o))}</kbd>`,
      D = this.doc;
    let html;
    if (!this.sel) html = t`Click an element in the picture to change it. Right click shows everything you can do.`;
    else if (!D.visible(this.sel, this.f))
      html = `${t`This element cannot be seen at this moment.`} ${button('find', t`Go to where it is visible`, { cls: 'link' })}`;
    else
      html = `${t`Drag to move`} · <kbd>← ↑ → ↓</kbd> · ${k('grow', { by: 1.05 })} ${k('grow', { by: 1 / 1.05 })} ${t`size`} · ${k('turn', { by: 1 })} ${k('turn', { by: -1 })} ${t`turn`} · ${k('hide')} ${t`hide`} · ${k('add-move')} ${t`movement`} · ${k('help')} ${t`all keys`}`;
    if (e.innerHTML !== html) e.innerHTML = html;
  }

  // ---------- the time line ----------
  showTime() {
    const D = this.doc,
      { once, round: loop, total } = D,
      e = this.box.querySelector('#e-time'),
      p = f => (f / total) * 100,
      rows = [];
    if (this.sel)
      for (const ch of D.channels(this.sel)) {
        const slot = D.slot(this.sel, ch),
          bars = [];
        for (const ph of ['start', 'loop']) {
          const c = slot[ph];
          if (!c) continue;
          const [pen, text] = describe(ch, ph, c),
            from = ph === 'start' ? 0 : once,
            long = ph === 'start' ? once : loop,
            own = c.type === 'step' || (c.type === 'original' && !c.times),
            a = own ? from + c.start : from,
            b = own ? a + c.dur : from + long;
          bars.push(
            `<button type="button" class="bar ${ph}${own ? ' own' : ''}${this.card === ch + ph ? ' on' : ''}" data-act="card" data-ch="${ch}" data-ph="${ph}" style="left:${p(a)}%;width:max(${p(b - a)}%, 9px)" title="${esc(text)}">${own ? '<u></u>' : ''}${ic(pen)}<span>${esc(text)}</span>${own ? '<u></u>' : ''}</button>`,
          );
        }
        if (bars.length) rows.push(`<div class="e-row">${bars.join('')}</div>`);
      }
    e.innerHTML = `<div class="e-head"><button type="button" class="play e-play" data-act="play" title="${t`Play or pause`} (${keyOf('play')})" aria-label="${t`Play`}"><i class="${this.playing ? 'stop' : ''}"></i></button>${round('restart', 'again', t`From the beginning`)}<output></output><span class="gap"></span>${button('length', t`Length`, { pen: 'clock', title: t`How long the intro and the repeating part are` })}</div>
      <div class="e-track" data-track><div class="zones">${once ? `<div class="zone start" style="width:${p(once)}%" title="${t`Plays once`} · ${sec(once)}"><span>${once / (once + loop) < 0.2 ? '' : `${t`Plays once`} · ${sec(once)}`}</span></div>` : ''}${loop ? `<div class="zone loop" style="width:${p(loop)}%"><span>${t`Repeats`} · ${sec(loop)}</span></div>` : ''}${!once && !loop ? `<div class="zone" style="width:100%"><span>${t`Nothing moves yet`}</span></div>` : ''}</div>${rows.join('')}<i class="e-now"></i></div>`;
    this.wireTime(e.querySelector('[data-track]'));
    this.head();
  }
  head() {
    const e = this.box?.querySelector('#e-time');
    if (!e) return;
    e.querySelector('.e-now').style.left = `${(this.f / this.doc.total) * 100}%`;
    e.querySelector('output').textContent = sec(Math.round(this.f / 3) * 3);
  }
  wireTime(track) {
    const D = this.doc,
      at = e => {
        const r = track.getBoundingClientRect();
        return clamp((e.clientX - r.left) / r.width, 0, 1) * D.total;
      };
    track.onpointerdown = e => {
      if (e.button) return;
      const bar = e.target.closest('.bar');
      this.pause();
      if (!bar) {
        this.f = Math.min(at(e), D.total - 1);
        track.setPointerCapture(e.pointerId);
        track.onpointermove = q => {
          this.f = Math.min(at(q), D.total - 1);
          this.dirty = true;
        };
        track.onpointerup = track.onpointercancel = () => {
          track.onpointermove = null;
          this.showHint();
        };
        this.dirty = true;
        return;
      }
      if (!bar.classList.contains('own')) return;
      const { ch, ph } = bar.dataset,
        n = this.sel,
        card = D.slot(n, ch)[ph],
        r = bar.getBoundingClientRect(),
        x = e.clientX - r.left,
        // at the ends of a bar its length changes, in the middle it moves
        how = r.width > 26 && x < 9 ? 'left' : r.width > 26 && x > r.width - 9 ? 'right' : 'all',
        from = at(e),
        last = ph === 'start' ? D.once - 1 : D.round;
      let now = null;
      bar.setPointerCapture(e.pointerId);
      bar.onpointermove = q => {
        let by = Math.round(at(q) - from);
        if (!now && Math.abs(q.clientX - e.clientX) < 4) return;
        if (how === 'all') by = clamp(by, -card.start, last - card.start - card.dur);
        if (how === 'left') by = clamp(by, -card.start, card.dur - 1);
        if (how === 'right') by = clamp(by, 1 - card.dur, last - card.start - card.dur);
        now = {
          ...card,
          start: card.start + (how === 'right' ? 0 : by),
          dur: card.dur + (how === 'right' ? by : how === 'left' ? -by : 0),
        };
        this.attempt(() => D.setCard(n, ch, ph, now));
        const a = (ph === 'start' ? 0 : D.once) + now.start;
        bar.style.left = `${(a / D.total) * 100}%`;
        bar.style.width = `max(${(now.dur / D.total) * 100}%, 9px)`;
      };
      bar.onpointerup = bar.onpointercancel = () => {
        bar.onpointermove = null;
        if (!now) return;
        this.card = ch + ph;
        this.side = 'move';
        this.finish(t`Movement`);
        this.demo(ph, now);
        bar.dataset.act = '';
      };
    };
  }

  // ---------- what can be set ----------
  showSide() {
    const box = this.box.querySelector('#e-side'),
      keep = focusOf(box),
      top = box.scrollTop,
      n = this.sel;
    box.innerHTML = n ? this.sideOf(n) : this.sideOfAll();
    box.scrollTop = top;
    focusBack(box, keep);
    if (this.adding) box.querySelector('.presets')?.scrollIntoView({ block: 'nearest' });
  }
  sideOfAll() {
    const n = this.rows().length;
    return `<h2>${this.kind === 'icon' ? t`Icon` : t`Banner`}</h2><p class="soft">${n ? t`Nothing is selected. Click an element in the picture or in the list.` : t`It is still empty. Add a picture, a text or a colour area.`}</p>
      ${this.lengths()}
      <h2>${t`Whole ${this.kind === 'icon' ? t`icon` : t`banner`}`}</h2><div class="stack">${button('whole-from', t`Take it from another WAD`, { pen: 'swap' })}${button('whole-save', t`Save it as a file`, { pen: 'save' })}${button('whole-empty', t`Start with an empty one`, { pen: 'bin' })}</div>`;
  }
  lengths() {
    const { once, round: loop } = this.doc,
      max = v => Math.max(20, Math.ceil(v / FPS));
    return `<h2>${t`Length`}</h2>${check('intro', t`Has an intro that plays once`, !!once)}${once ? slider('len-start', t`Intro`, once / FPS, 0.5, max(once), 0.1, 's') : ''}${loop ? slider('len-loop', t`Repeating part`, loop / FPS, 0.5, max(loop), 0.1, 's') : ''}${check('stretch', t`Movements become slower or faster with it`, this.stretch ?? true)}`;
  }
  sideOf(n) {
    const D = this.doc,
      on = D.isShown(n),
      up = D.pane(n).parent,
      tab = (k, name) =>
        `<button type="button" role="tab" data-act="side" data-side="${k}" aria-selected="${this.side === k}" title="${esc(name)} (${keyOf('side', { side: k })})">${name}</button>`;
    return `<div class="e-name">${this.thumb(n)}<h2 title="${esc(n)}">${esc(this.name(n))}</h2></div>
      <div class="e-tools">${round('hide', on ? 'eye' : 'blind', on ? t`Hide` : t`Show`)}${round('duplicate', 'copy', t`Duplicate`)}${round('order', 'up', t`Further to the front`, { up: 1 })}${round('order', 'down', t`Further to the back`, { up: 0 })}${round('element-menu', 'more', t`More`)}${round('remove', 'bin', t`Delete`)}</div>
      ${up?.parent ? `<p class="inside-of">${t`Inside:`} ${button('select', esc(this.name(up.name)), { k: up.name, cls: 'link' })}</p>` : ''}
      <div class="e-tabs" role="tablist">${tab('look', t`Look`)}${tab('move', t`Movement`)}</div>${this.side === 'look' ? this.look(n) : this.moves(n)}`;
  }
  // Pictures that belong to an element, also those of a frame
  picturesOf(n) {
    const D = this.doc,
      p = D.pane(n),
      L = D.scene.layout;
    if (p.kind === 'pic1') return D.pictures(n).filter(x => D.texture(x));
    if (p.kind !== 'wnd1') return [];
    return [
      ...new Set(
        [p.mat, ...(p.frames ?? []).map(f => f.mat)].flatMap(m => L.materials[m]?.maps.map(q => L.textures[q.tex]) ?? []),
      ),
    ].filter(x => D.texture(x));
  }
  look(n) {
    const D = this.doc,
      p = D.pane(n),
      tex = D.shows(n),
      T = tex && D.state.texts.get(tex),
      out = [],
      leaf = this.sizeBy(n) === 'size',
      [w, h] = this.extent(n),
      [x, y] = D.ref(n, 'move'),
      num = (k, label, v, title) =>
        `<label title="${esc(title)}"><span>${label}</span><input type="text" inputmode="decimal" data-in="${k}" value="${number(v, 1)}" aria-label="${esc(title)}"></label>`;
    if (T) {
      const F = FONTS();
      out.push(`<textarea data-in="text" rows="2" spellcheck="false" aria-label="${t`Text`}">${esc(T.text)}</textarea>
        <div class="slide wide"><span>${t`Font`}</span><select data-in="font" aria-label="${t`Font`}">${F.map(([css, name]) => `<option value="${esc(css)}"${css === T.font ? ' selected' : ''} style="font-family:${esc(css)}">${esc(name)}</option>`).join('')}</select></div>
        ${slider('text-size', t`Size`, T.size, 6, this.kind === 'icon' ? 60 : 200, 1, '')}
        <div class="colours"><label><input type="color" data-in="text-colour" value="${T.colour}"><span>${t`Colour`}</span></label><label><input type="color" data-in="outline" value="${T.outline}"><span>${t`Outline`}</span></label></div>
        ${slider('outline-width', t`Outline`, T.width, 0, this.kind === 'icon' ? 8 : 24, 0.5, '')}
        <div class="ticks">${check('bold', t`Bold`, T.bold)}${check('italic', t`Italic`, T.italic)}${check('shadow', t`Shadow`, T.shadow)}</div>
        <div class="tools">${button('own-font', t`Use your own font`, { pen: 'open', title: t`A font file (.ttf, .otf, .woff)` })}</div>`);
    } else if (p.kind === 'txt1')
      out.push(
        `<textarea data-in="native-text" rows="2" spellcheck="false" aria-label="${t`Text`}">${esc(p.text ?? '')}</textarea><p class="soft hint">${t`This text uses a font of the Wii. Here it is shown with another one.`}</p>`,
      );
    else if (tex !== WHITE) {
      const L = this.picturesOf(n);
      if (L.length) {
        const src = D.state.sources.get(L[0]);
        out.push(
          `<div class="pics">${L.map(x => {
            const i = W.tplInfo(D.texture(x)),
              many = D.users(x).length;
            return `<div class="pic-row"><span class="chess"><img src="${this.small(D.texture(x), 220)}" alt=""></span><div>${button('replace', t`Replace`, { pen: 'swap', tex: x, cls: L.length === 1 ? 'hot' : '' })}<small>${i.w} × ${i.h}${many > 1 ? `<br>${t`used ${many} times`}` : ''}</small></div></div>`;
          }).join('')}</div>${
            src?.box
              ? `<div class="slide wide"><span>${t`Fits in`}</span>${seg(
                  'fit',
                  t`Fits in`,
                  [
                    ['whole', t`whole`],
                    ['fill', t`cropped`],
                    ['stretch', t`stretched`],
                  ],
                  src.fit,
                )}</div>`
              : ''
          }`,
        );
        if (L.length > 1)
          out.push(
            `<p class="soft hint">${p.kind === 'wnd1' ? t`This frame is put together from several pictures.` : t`This element changes between several pictures.`}</p>`,
          );
      }
    }
    if (D.canTint(n) && !T) {
      const c = D.tint(n),
        flat = tex === WHITE,
        two = this.gradient?.has(n) || (c.length === 4 && hex(c[0]) !== hex(c[2]));
      out.push(
        `<div class="colours"><label><input type="color" data-in="tint" data-k="0" value="${hex(c[0])}"><span>${two ? t`Above` : flat ? t`Colour` : t`Tint`}</span></label>${two ? `<label><input type="color" data-in="tint" data-k="1" value="${hex(c[2])}"><span>${t`Below`}</span></label>` : ''}${c.length === 4 ? check('gradient', t`Two colours`, two) : ''}</div>`,
      );
      if (!flat) out.push(`<p class="soft hint">${t`White leaves the picture as it is.`}</p>`);
    }
    out.push(`<h3>${t`Place and size`}</h3><div class="nums">${num('x', '↔', x, t`Distance from the middle to the right`)}${num('y', '↕', y, t`Distance from the middle upwards`)}${leaf ? num('w', t`W`, w, t`Width`) + num('h', t`H`, h, t`Height`) : ''}</div>
      ${leaf ? check('ratio', t`Keep the proportions`, this.ratio ?? true) : slider('scale', t`Size`, D.ref(n, 'scale')[0] * 100, 1, 400, 1, '%')}
      <div class="tools">${round('centre', 'middle', t`Into the middle`)}${leaf ? round('fill', 'full', t`Fill the whole picture`) : ''}${p.kind === 'pic1' ? round('mirror', 'mirror', t`Mirror`) + round('mirror', 'mirror2', t`Mirror upside down`, { up: 1 }) : ''}</div>
      ${slider('angle', t`Turned by`, D.ref(n, 'turn')[0], -180, 180, 1, '°')}${slider('alpha', t`Visible`, (D.ref(n, 'fade')[0] / 255) * 100, 0, 100, 1, '%')}
      ${p.mat !== undefined ? check('glow', t`Glows (brightens what is behind it)`, D.glows(n)) : ''}`);
    return out.join('');
  }
  moves(n) {
    const D = this.doc,
      part = (ph, title, text) => {
        const L = D.channels(n)
          .map(ch => [ch, D.slot(n, ch)[ph]])
          .filter(x => x[1]);
        return `<section class="phase ${ph}"><h3>${title}</h3><p class="soft hint">${text}</p>${L.map(([ch, c]) => this.cardHtml(n, ch, ph, c)).join('')}${
          this.adding === ph
            ? presetGrid(ph, id => id === 'slide' && !D.shows(n)) + `<div class="tools">${button('cancel-add', t`Cancel`)}</div>`
            : `<div class="tools">${button('add', t`Add`, { pen: 'plus', ph, title: ph === 'start' ? t`Add a movement for the beginning` : t`Add a movement that repeats` })}</div>`
        }</section>`;
      },
      above = [];
    for (let p = D.pane(n).parent; p; p = p.parent)
      if (D.channels(p.name).some(c => D.slot(p.name, c).start || D.slot(p.name, c).loop)) above.push(p.name);
    return `${above.length ? `<p class="inside-of">${t`Also moves along with:`} ${above.map(x => button('select', esc(this.name(x)), { k: x, cls: 'link' })).join(', ')}</p>` : ''}
      ${part('start', t`When it appears`, t`Plays once, right after the click on the channel.`)}${part('loop', t`All the time`, t`Repeats for as long as the banner is open.`)}
      <div class="tools">${button('copy-moves', t`Copy the movements`, { pen: 'copy', off: !D.channels(n).length })}${this.kept ? button('paste-moves', t`Paste`, { pen: 'paste', cls: 'hot', title: t`Paste the movements` }) : ''}</div>`;
  }
  cardHtml(n, ch, ph, c) {
    const [pen, title] = describe(ch, ph, c),
      id = ch + ph,
      open = this.card === id,
      points = CHANNELS[ch].other
        ? null
        : this.fine === id
          ? this.points(n, ch, ph)
          : button('fine', t`Exact points`, { pen: 'gear', id, title: t`Every single point of this movement` });
    return `<div class="move${open ? ' on' : ''}"><div class="top"><button type="button" data-act="card" data-ch="${ch}" data-ph="${ph}" aria-expanded="${open}">${ic(pen)}<b>${esc(title)}</b></button>${round('drop-card', 'close', t`Remove this movement`, { ch, ph })}</div>${open ? `<div class="set" data-card="${id}" data-ch="${ch}" data-ph="${ph}">${controls(ch, ph, c, this.doc.frames(ph), id)}${points ? (this.fine === id ? points : `<div class="tools">${points}</div>`) : ''}</div>` : ''}</div>`;
  }
  // A table with every point: when, what, and how the movement goes through it
  points(n, ch, ph) {
    const D = this.doc,
      C = CHANNELS[ch],
      L = D.frameList(n, ch, ph),
      show = v => (ch === 'fade' ? (v / 255) * 100 : C.mul && ch === 'scale' ? v * 100 : ch === 'slide' ? v * 100 : v),
      unit = { turn: '°', fade: '%', scale: '%', slide: '%' }[ch] ?? '',
      names = { move: ['↔', '↕'], scale: [t`W`, t`H`], size: [t`W`, t`H`], slide: ['↔', '↕'] }[ch] ?? [''];
    return `<div class="points"><table><thead><tr><th>s</th>${names.map(x => `<th>${x || t`Value`} ${unit}</th>`).join('')}${C.step ? '' : '<th class="bend"></th>'}<th class="x"></th></tr></thead><tbody>${L.slice(
      0,
      60,
    )
      .map(f => {
        const v = D.valuesAt(n, ch, ph, f),
          b = C.step ? null : D.bendOf(n, ch, ph, f);
        return `<tr><td><input type="text" inputmode="decimal" data-in="point-time" data-k="${f}" value="${number(f / FPS, 2)}" aria-label="${t`Time`}"></td>${v.map((x, i) => `<td><input type="text" inputmode="decimal" data-in="point" data-k="${f}" data-part="${i}" value="${number(show(x), 1)}" aria-label="${names[i] || t`Value`}"></td>`).join('')}${b ? `<td><select data-in="bend" data-k="${f}" aria-label="${t`How it goes on`}"><option value="stop"${b === 'stop' ? ' selected' : ''}>${t`gently`}</option><option value="flow"${b === 'flow' ? ' selected' : ''}>${t`flowing`}</option><option value="corner"${b === 'corner' ? ' selected' : ''}>${t`straight`}</option></select></td>` : ''}<td>${round('drop-point', 'close', t`Delete this point`, { k: f, ch, ph, off: L.length < 2 })}</td></tr>`;
      })
      .join(
        '',
      )}</tbody></table>${L.length > 60 ? `<p class="soft hint">${t`and ${L.length - 60} more`}</p>` : ''}<div class="tools">${button('add-point', t`Point at the red line`, { pen: 'plus', ch, ph, title: t`Adds a point at the moment that is shown now` })}</div></div>`;
  }
  // While something is dragged only the numbers follow
  liveSide() {
    if (this.side !== 'look' || !this.sel) return;
    const D = this.doc,
      n = this.sel,
      [w, h] = this.extent(n),
      [x, y] = D.ref(n, 'move'),
      set = (k, v) => {
        for (const e of this.box.querySelectorAll(`#e-side [data-in="${k}"]`)) {
          e.value = e.type === 'range' ? v : number(v, 1);
          if (e.type === 'range') e.style.setProperty('--v', (e.value - e.min) / (e.max - e.min));
        }
      };
    set('x', x);
    set('y', y);
    set('w', w);
    set('h', h);
    set('angle', D.ref(n, 'turn')[0]);
    set('scale', D.ref(n, 'scale')[0] * 100);
  }
  // What a movement needs to know about its element: see moves.js
  about(n, ph) {
    const D = this.doc,
      f = this.f;
    this.f = D.once; // where everything stands when the repeating part begins
    this.draw();
    const g = this.geo.get(n) ?? {
        up: [this.k, 0, 0, this.k, 0, 0],
        m: [this.k, 0, 0, this.k, 0, 0],
        x: -50,
        y: 50,
        w: 100,
        h: 100,
      },
      b = this.geo.has(n) ? this.boxOf(n) : g,
      P = [
        [b.x, b.y],
        [b.x + b.w, b.y],
        [b.x, b.y - b.h],
        [b.x + b.w, b.y - b.h],
      ].map(([x, y]) => {
        const [a, c] = times(b.m, x, y);
        return [a + b.m[4], c + b.m[5]];
      }),
      xs = P.map(p => p[0]),
      ys = P.map(p => p[1]),
      out = {
        left: [-306 - Math.max(...xs), 0],
        right: [306 - Math.min(...xs), 0],
        up: [0, 230 - Math.min(...ys)],
        down: [0, -230 - Math.max(...ys)],
      };
    this.f = f;
    this.dirty = true;
    return {
      n: ph === 'start' ? D.once || 120 : D.round || 240,
      unit: this.kind === 'icon' ? 0.3 : 1,
      out: d => times(inverse(g.up), ...out[d]).map(v => Math.round(v * 10) / 10),
      to: ch => {
        const r = D.ref(n, ch),
          v = D.at(n, ch, D.once);
        return CHANNELS[ch].mul ? v.map((x, i) => x / (r[i] || 1)) : v.map((x, i) => x - r[i]);
      },
    };
  }

  // ---------- buttons and keys ----------
  need() {
    if (!this.sel) say(t`Select an element first: click it in the picture.`);
    return this.sel;
  }
  actions() {
    const A = {
      play: () => (this.playing ? this.pause() : this.play(this.f >= this.doc.total - 1 && !this.doc.round ? 0 : null)),
      restart: () => this.play(0),
      frame: ({ by }) => {
        this.pause();
        this.f = clamp(Math.round(this.f + +by * 2), 0, this.doc.total - 1);
        this.dirty = true;
        this.showHint();
      },
      select: ({ k }) => {
        this.select(k);
        if (matchMedia('(max-width: 900px)').matches) document.getElementById('e-side').scrollIntoView({ block: 'start' }); // the list is far below it
      },
      fold: ({ k }) => {
        this.open.has(k) ? this.open.delete(k) : this.open.add(k);
        this.showList();
      },
      foreign: () => {
        this.foreign = !this.foreign;
        this.showList();
      },
      step: ({ by }) => {
        const L = this.rows().map(x => x[0].name);
        if (L.length) this.select(L[(L.indexOf(this.sel) + (this.sel ? +by : by > 0 ? 1 : 0) + L.length) % L.length]);
      },
      side: ({ side }) => {
        this.side = side;
        this.adding = null;
        this.showSide();
        this.dirty = true;
      },
      snap: () => {
        this.snap = !this.snap;
        store.set('snap', this.snap ? '1' : '0');
        this.box.querySelector('[data-act=snap]').setAttribute('aria-pressed', this.snap);
        say(this.snap ? t`Snapping is on` : t`Snapping is off`, 1800);
      },
      find: () => {
        const D = this.doc,
          n = this.sel;
        let best = [0, 0];
        for (let f = D.once; f < D.total + D.once; f += 3) {
          const at = f < D.total ? f : f - D.total,
            v = D.visible(n, at);
          if (v > best[0] + 0.02) best = [v, at];
        }
        if (!best[0]) return say(t`This element is never visible. Show it with the eye, or make it more visible.`, 6000);
        this.pause();
        this.f = best[1];
        this.dirty = true;
        this.showHint();
      },
      length: () => {
        this.select(null);
        this.box.querySelector('[data-in^=len-]')?.focus();
      },

      // ----- elements -----
      'add-picture': async () => {
        const f = await choose(PICTURES, true);
        if (f.length) await this.addPictures(f);
      },
      'add-text': () => this.addText(),
      'add-colour': () => {
        const [w, h] = this.canvasSize;
        let n;
        this.edit(t`Colour area`, () => (n = this.doc.addColour(Math.round(w / 2), Math.round(h / 4), [53, 182, 224])));
        this.added(n);
      },
      replace: async ({ tex }) => {
        const n = this.need(),
          to = tex ?? (n && this.picturesOf(n)[0]);
        if (!n) return;
        if (!to || to === WHITE || this.doc.state.texts.has(to)) return say(t`This element has no picture to replace.`);
        const [f] = await choose(PICTURES);
        if (f) await this.replace(n, to, f);
      },
      hide: ({ k }) => {
        const n = k ?? this.need(),
          D = this.doc;
        if (n) this.edit(D.isShown(n) ? t`Hide` : t`Show`, () => D.show(n, !D.isShown(n)));
      },
      duplicate: () => {
        const D = this.doc;
        if (!this.need()) return;
        let n;
        this.edit(t`Duplicate`, () => {
          n = D.duplicate(this.sel);
          const r = D.ref(n, 'move'),
            by = this.kind === 'icon' ? 4 : 16;
          D.setRef(n, 'move', [r[0] + by, r[1] - by]);
        });
        this.select(n);
      },
      remove: () => {
        if (!this.need()) return;
        const L = this.rows().map(x => x[0].name),
          next = L[L.indexOf(this.sel) + 1] ?? L[L.indexOf(this.sel) - 1] ?? null,
          n = this.sel,
          inside = this.doc.pane(n).children.length;
        this.sel = null;
        this.edit(t`Delete`, () => this.doc.remove(n));
        if (next && this.doc.pane(next)) this.select(next);
        if (inside) say(t`Deleted together with everything inside. Undo brings it back.`);
      },
      order: ({ up }) => {
        if (this.need()) this.edit(t`Order`, () => this.doc.order(this.sel, !!+up), 'order' + this.sel);
      },
      nudge: ({ x, y }) => {
        const n = this.sel,
          D = this.doc,
          k = this.kind === 'icon' ? 0.5 : 1;
        this.edit(
          t`Move`,
          () =>
            D.setRef(
              n,
              'move',
              D.ref(n, 'move').map((v, i) => v + [x, y][i] * k),
            ),
          'nudge' + n,
        );
      },
      grow: ({ by }) => {
        const n = this.sel,
          D = this.doc,
          ch = this.sizeBy(n);
        this.edit(
          t`Resize`,
          () =>
            D.setRef(
              n,
              ch,
              D.ref(n, ch).map(v => v * by),
            ),
          'grow' + n,
        );
      },
      turn: ({ by }) => {
        const n = this.sel,
          D = this.doc;
        this.edit(
          t`Turn`,
          () => D.setRef(n, 'turn', [((((D.ref(n, 'turn')[0] + +by + 180) % 360) + 360) % 360) - 180]),
          'turn' + n,
        );
      },
      opacity: ({ by }) => {
        const n = this.sel,
          D = this.doc,
          v = clamp(Math.round((D.ref(n, 'fade')[0] / 255) * 10) * 10 + +by, 0, 100);
        this.edit(t`Visible`, () => D.setRef(n, 'fade', [(v / 100) * 255]), 'fade' + n);
        say(t`Visible: ${v} %`, 1500);
      },
      centre: () => {
        const n = this.need();
        if (n) this.edit(t`Into the middle`, () => this.centre(n));
      },
      fill: () => {
        const n = this.need(),
          D = this.doc;
        if (!n) return;
        if (this.sizeBy(n) !== 'size') return say(t`Only a single picture or colour area can fill everything.`);
        this.edit(t`Fill the whole picture`, () => {
          const [w, h] = this.canvasSize,
            tex = D.shows(n),
            src = tex && D.state.sources.get(tex);
          D.setRef(n, 'turn', [0]);
          this.resize(n, w, h);
          this.centre(n);
          if (src && tex !== WHITE && D.users(tex).length === 1) D.replacePicture(tex, src.img, [w, h], 'fill');
        });
      },
      mirror: ({ up }) => {
        const n = this.need();
        if (!n) return;
        if (this.doc.pane(n).kind !== 'pic1') return say(t`Only a single picture can be mirrored.`);
        this.edit(t`Mirror`, () => this.doc.flip(n, !!up));
      },
      'element-menu': () => this.menuFor(this.sel),
      'own-font': async () => {
        const [f] = await choose('.ttf,.otf,.woff,.woff2');
        if (f) await this.useFont(f);
      },

      // ----- movements -----
      'add-move': () => {
        if (!this.need()) return;
        this.side = 'move';
        this.adding ??= 'start';
        this.showSide();
        this.dirty = true;
        this.box.querySelector('.presets button')?.focus();
      },
      add: ({ ph }) => {
        this.adding = ph;
        this.showSide();
        this.box.querySelector('.presets button')?.focus();
      },
      'cancel-add': () => {
        this.adding = null;
        this.showSide();
      },
      preset: ({ ph, k }) => this.addMove(ph, k),
      card: ({ ch, ph }, e) => {
        if (!ch) return;
        const id = ch + ph;
        this.card = this.card === id && !e?.target.closest?.('.bar') ? null : id;
        this.side = 'move';
        this.fine = null;
        this.showSide();
        this.showTime();
        this.dirty = true;
        this.box.querySelector('.move.on')?.scrollIntoView({ block: 'nearest' });
      },
      'drop-card': ({ ch, ph }) => this.edit(t`Remove a movement`, () => this.doc.setCard(this.sel, ch, ph, null)),
      fine: ({ id }) => {
        this.fine = this.fine === id ? null : id;
        this.showSide();
      },
      'add-point': ({ ch, ph }) => {
        const D = this.doc,
          f = Math.round(ph === 'start' ? this.f : this.f - D.once);
        if (f < 0 || f > D.frames(ph))
          return say(
            ph === 'start'
              ? t`Move the red line into the part that plays once.`
              : t`Move the red line into the part that repeats.`,
            6000,
          );
        this.edit(t`Point`, () => D.setPoint(this.sel, ch, ph, f, D.valuesAt(this.sel, ch, ph, f)));
      },
      'drop-point': ({ ch, ph, k }) => this.edit(t`Point`, () => this.doc.dropPoint(this.sel, ch, ph, +k)),
      'copy-moves': () => {
        const D = this.doc,
          n = this.need();
        if (!n) return;
        const L = D.channels(n)
          .filter(ch => !CHANNELS[ch].other && ch !== 'slide')
          .map(ch => [ch, D.slot(n, ch)]);
        if (!L.length) return say(t`This element does not move.`);
        this.kept = { kind: this.kind, L };
        this.showSide();
        say(t`Movements copied. Select another element and paste them.`);
      },
      'paste-moves': () => {
        const n = this.need(),
          K = this.kept,
          D = this.doc;
        if (!n) return;
        if (!K) return say(t`Copy the movements of an element first.`);
        const k = K.kind === this.kind ? 1 : this.kind === 'icon' ? 96 / 456 : 456 / 96;
        this.edit(t`Paste the movements`, () => {
          for (const [ch, slot] of K.L)
            for (const ph of ['loop', 'start']) {
              let c = slot[ph];
              if (!c) continue;
              const ids = D.ids(n, ch);
              c = structuredClone(c);
              if (c.source) c.source = c.source.map((s, i) => ({ ...s, id: ids[i] }));
              if (ch === 'move' && k !== 1) {
                for (const f of ['from', 'to', 'amp']) c[f] = c[f]?.map(v => v * k);
                for (const s of c.source ?? []) s.keys = s.keys.map(q => [q[0], q[1] * k, (q[2] ?? 0) * k]);
                for (const f of ['low', 'high']) if (c[f]) c[f] *= k;
              }
              D.setCard(n, ch, ph, c);
            }
        });
        this.side = 'move';
        this.showSide();
        this.play(0);
      },

      // ----- everything -----
      'make-fit': () => this.makeFit(),
      more: () =>
        menu(
          [
            ['swap', t`Take the whole one from another WAD`, () => this.app.run_(() => A['whole-from']())],
            ['save', t`Save the whole one as a file`, () => A['whole-save']()],
            ['image', t`Save this moment as a picture`, () => this.app.run_(() => A.snapshot())],
            ['bin', t`Start with an empty one`, () => A['whole-empty']()],
            ['clock', t`Change the length`, () => A.length()],
            ['keys', t`Keyboard shortcuts`, () => this.app.help(), false, '?'],
          ],
          undefined,
          this.kind === 'icon' ? t`Whole icon` : t`Whole banner`,
        ),
      'whole-from': async () => {
        const from = await this.app.other(
          this.kind,
          this.kind === 'icon' ? t`Take the icon of another channel` : t`Take the banner of another channel`,
          t`It replaces everything in this one. Undo brings the old one back.`,
        );
        if (!from || !this.box) return;
        this.sel = null;
        this.edit(t`Whole picture`, () => takePart(this.doc, from));
        this.f = this.doc.once;
        this.dirty = true;
      },
      'whole-save': () => download(cleanName(`${this.ch.title} ${this.kind}.bin`), this.doc.data()),
      'whole-empty': () => {
        this.sel = null;
        this.edit(t`Start with an empty one`, () =>
          this.doc.set({ files: blank(this.kind), hints: new Map(), texts: new Map(), sources: new Map() }),
        );
        this.f = 0;
      },
      snapshot: async () => {
        this.draw();
        const [w, h] = this.canvasSize.map(v => Math.round(v * (this.kind === 'icon' ? 4 : 2))),
          c = document.createElement('canvas');
        c.width = w;
        c.height = h;
        c.getContext('2d').drawImage(this.pic, 0, 0, w, h);
        download(cleanName(`${this.ch.title} ${this.kind}.png`), await new Promise(r => c.toBlob(r)));
      },
    };
    return A;
  }
  menuFor(n) {
    const D = this.doc,
      A = this.acts,
      run = f => () => this.app.run_(f),
      pics = this.picturesOf(n).filter(x => x !== WHITE),
      text = D.state.texts.has(D.shows(n)),
      on = D.isShown(n);
    menu(
      [
        pics.length && !text && ['swap', t`Replace the picture`, run(() => A.replace({})), false, keyOf('replace')],
        ['wave', t`Add a movement`, run(A['add-move']), false, keyOf('add-move')],
        [on ? 'blind' : 'eye', on ? t`Hide` : t`Show`, run(() => A.hide({})), false, keyOf('hide')],
        ['copy', t`Duplicate`, run(A.duplicate), false, keyOf('duplicate')],
        ['copy', t`Copy`, run(() => this.copy(false, null)), false, keyText('Ctrl+C')],
        this.clip && ['paste', t`Paste “${this.clip.title}”`, run(() => this.pasteElement()), false, keyText('Ctrl+V')],
        ['up', t`All the way to the front`, run(() => this.edit(t`Order`, () => D.toEnd(n, true)))],
        ['down', t`All the way to the back`, run(() => this.edit(t`Order`, () => D.toEnd(n, false)))],
        this.sizeBy(n) === 'size' && ['full', t`Fill the whole picture`, run(A.fill), false, keyOf('fill')],
        pics.length === 1 &&
          D.users(pics[0]).length > 1 && ['image', t`Give it a picture of its own`, run(() => this.ownPicture(n, pics[0]))],
        pics.length && ['save', t`Save its picture as PNG`, run(() => this.savePicture(pics[0]))],
        ['bin', t`Delete`, run(A.remove), false, keyOf('remove')],
      ],
      undefined,
      this.name(n),
    );
  }
  async savePicture(tex) {
    download(cleanName(tex.replace(/\.tpl$/i, '') + '.png'), await png(W.tpl(this.doc.texture(tex))));
  }
  ownPicture(n, tex) {
    const D = this.doc;
    this.edit(t`Give it a picture of its own`, () => {
      const [, now] = D.fresh(tex);
      D.putTexture(now, D.texture(tex));
      if (D.state.sources.has(tex)) D.keep(now, D.state.sources.get(tex), D.state.texts.get(tex));
      D.usePicture(n, now);
    });
    say(t`Now it can be replaced without changing the others.`);
  }
  centre(n) {
    const D = this.doc;
    this.draw();
    const b = this.boxOf(n),
      ref = D.ref(n, 'move');
    // The new size may not be drawn yet, so it is worked out from the element itself
    if (!b || !b.group) {
      const p = D.pane(n),
        g = this.geo.get(p.parent?.name)?.m ?? [this.k, 0, 0, this.k, 0, 0],
        [x, y] = times(inverse(g), -g[4], -g[5]),
        [w, h] = this.extent(n),
        ox = p.origin % 3,
        oy = Math.floor(p.origin / 3);
      return D.setRef(n, 'move', [x + (w * (ox - 1)) / 2, y - (h * (oy - 1)) / 2]);
    }
    const [mx, my] = times(b.m, b.x + b.w / 2, b.y - b.h / 2),
      by = times(inverse(this.geo.get(n).up), -mx - b.m[4], -my - b.m[5]);
    D.setRef(n, 'move', [ref[0] + by[0], ref[1] + by[1]]);
  }
  added(n) {
    this.side = 'look';
    this.select(n);
    const D = this.doc;
    if (this.f < D.once) {
      this.f = D.once;
      this.dirty = true;
    }
  }
  async addPictures(files, at = null) {
    for (const f of files) {
      const { doc } = this,
        img = await readPicture(f);
      if (!this.box || this.doc !== doc) return; // left in the meantime
      const [W0, H0] = this.canvasSize,
        k = Math.min((W0 * 0.6) / img.w, (H0 * 0.6) / img.h),
        w = Math.max(4, Math.round(img.w * k)),
        h = Math.max(4, Math.round(img.h * k));
      let n;
      this.edit(t`Add a picture`, () => {
        n = this.doc.addPicture(f.name || t`Picture`, this.sized(img, w, h), w, h, {
          source: { img, fit: 'stretch', box: [w, h] },
        });
        if (at) this.doc.setRef(n, 'move', this.inRoot(at));
      });
      this.added(n);
    }
  }
  // A picture never needs more points than can be seen
  sized(img, w, h) {
    const most = 1.5,
      k = Math.min(1, (w * most) / img.w),
      a = Math.max(4, Math.min(1024, Math.round((img.w * k) / 4) * 4)),
      b = Math.max(4, Math.min(1024, Math.round((img.h * k) / 4) * 4));
    return { rgba: W.resize(img.rgba, img.w, img.h, a, b), w: a, h: b };
  }
  inRoot([x, y]) {
    const g = this.geo.get(this.doc.root)?.m ?? [this.k, 0, 0, this.k, 0, 0],
      [X, Y] = this.fromPage({ clientX: x, clientY: y });
    return times(inverse(g), clamp(X, -300, 300) - g[4], clamp(Y, -220, 220) - g[5]);
  }
  async replace(n, tex, file, fit) {
    const D = this.doc,
      img = await readPicture(file);
    if (!this.box || this.doc !== D) return;
    const isText = D.state.texts.has(tex);
    if (tex === WHITE || isText) return this.addPictures([file]);
    const old = D.state.sources.get(tex),
      box =
        D.shows(n) === tex
          ? this.extent(n).map(v => Math.max(1, Math.abs(v)))
          : [W.tplInfo(D.texture(tex)).w, W.tplInfo(D.texture(tex)).h];
    this.edit(t`Replace the picture`, () => D.replacePicture(tex, img, box, fit ?? old?.fit ?? 'whole'));
    const many = D.users(tex).length;
    if (many > 1)
      say(
        t`This picture is used ${many} times and changed everywhere. With a right click an element can get one of its own.`,
        8000,
      );
  }
  async dropped(files, at) {
    if (!files.length) return;
    const el = at && document.elementFromPoint(...at),
      inside = el === this.over;
    let n = null;
    if (inside) n = this.under({ clientX: at[0], clientY: at[1] })[0];
    n ??= this.sel;
    const tex = n && files.length === 1 && this.picturesOf(n).find(x => x !== WHITE && !this.doc.state.texts.has(x));
    if (tex) {
      const how = await ask(t`What should happen with this picture?`, files[0].name, [
        ['add', t`Add it as a new element`, '', 'plus'],
        ['replace', t`Replace the picture of “${this.name(n)}”`, t`Place, size and movement stay.`, 'swap'],
      ]);
      if (!how) return;
      if (how === 'replace') {
        this.select(n);
        return this.replace(n, tex, files[0]);
      }
    }
    return this.addPictures(files, inside ? at : null);
  }
  addText(text) {
    const T = { ...plainText(this.kind), ...(this.lastText ?? {}), text: text ?? t`Text` },
      P = drawText(T, this.kind);
    let n;
    this.edit(t`Add a text`, () => (n = this.doc.addPicture('Text', P.img, P.w, P.h, { text: T })));
    this.added(n);
    const e = this.box.querySelector('.e-side textarea');
    e?.focus();
    e?.select();
  }
  setText(more, live) {
    const f = () => this.setTextNow(more);
    if (live) return this.attempt(f);
    this.edit(t`Text`, f);
  }
  async useFont(file) {
    const css = await addFont(file),
      tex = this.sel && this.doc.shows(this.sel);
    if (tex && this.doc.state.texts.has(tex)) return this.setText({ font: css });
    this.lastText = { ...(this.lastText ?? {}), font: css };
    this.addText();
  }
  addMove(ph, id) {
    const n = this.sel,
      D = this.doc;
    let made,
      old = null;
    this.adding = null;
    this.edit(t`Add a movement`, () => {
      if (ph === 'start') D.ensureIntro();
      D.ensureLoop();
      if (id === 'slide') D.repeatable(n);
      made = preset(id, this.about(n, ph));
      old = D.pane(n) && D.channels(n).includes(Object.keys(made)[0]) ? D.slot(n, Object.keys(made)[0])[ph] : null;
      for (const [ch, c] of Object.entries(made)) D.setCard(n, ch, ph, c);
    });
    const [ch, c] = Object.entries(made)[0];
    this.card = ch + ph;
    this.fine = null;
    this.showSide();
    this.showTime();
    this.box.querySelector('.move.on')?.scrollIntoView({ block: 'nearest' });
    if (old) say(t`It takes the place of “${describe(ch, ph, old)[1]}”.`);
    this.demo(ph, c);
  }
  // Makes the largest pictures of an icon smaller until it fits
  makeFit() {
    const D = this.doc;
    let k = 0;
    this.edit(t`Make the pictures smaller`, () => {
      while (D.size() > W.ICON_SIZE * 0.98 && k++ < 40) {
        const L = [...D.files]
          .filter(([p]) => /\.tpl$/i.test(p))
          .map(([p, b]) => [p.split('/').at(-1), b.length])
          .sort((a, b) => b[1] - a[1]);
        if (!L.length || L[0][1] < 600) break;
        const i = W.tplInfo(D.texture(L[0][0]));
        D.shrink(L[0][0], i.fmt === 6 ? 1 : 0.8);
      }
    });
    say(D.size() <= W.ICON_SIZE ? t`Now it fits.` : t`That was not enough. Delete an element or a picture.`, 5000);
  }

  // ---------- clipboard ----------
  copy(cut, clip) {
    const n = this.sel;
    this.clip = { ...this.doc.copyElement(n), title: this.name(n) };
    this.pasted = 0;
    clip?.setData('text/plain', MARK);
    if (cut) this.acts.remove();
    say(
      cut
        ? t`Cut out. Ctrl+V puts it in again, also into another channel.`
        : t`Copied. Ctrl+V pastes it, also into another channel.`,
    );
  }
  pasteElement() {
    const C = this.clip,
      D = this.doc;
    let n;
    this.edit(t`Paste`, () => {
      n = D.pasteElement(C);
      const by = (this.kind === 'icon' ? 4 : 16) * (C.from === D && this.pasted ? this.pasted : 1),
        r = D.ref(n, 'move');
      if (n !== C.name && C.kind === this.kind) D.setRef(n, 'move', [r[0] + by, r[1] - by]);
    });
    this.added(n);
  }
  paste(files, text) {
    const f = files.filter(x => x.type.startsWith('image/'));
    if (f.length) return this.dropped(f);
    if (text === MARK || (!text && this.clip)) {
      if (this.clip) return this.pasteElement();
      return say(t`The copied element is gone, copy it again.`);
    }
    if (text?.trim()) return this.addText(text.trim().slice(0, 200));
    say(t`There is nothing on the clipboard that fits here.`);
  }

  // ---------- fields ----------
  fields() {
    // Changes that can be tried out while a slider is held
    const live = (label, f) => (el, done) => {
      const v = el.type === 'color' ? el.value : parse(el.value);
      if (v === null || !this.sel) return this.refresh();
      if (el.type === 'range') {
        el.style.setProperty('--v', (v - el.min) / (el.max - el.min));
        const n = el.closest('.slide')?.querySelector('[data-typed]');
        if (n) n.value = number(v, el.step < 0.1 ? 2 : el.step < 1 ? 1 : 0);
      }
      const D = this.doc,
        run = () => f(v, this.sel, D, el);
      if (done) this.edit(label, run);
      else {
        if (this.playing) this.pause();
        this.attempt(run);
      }
    };
    const len = ph => (el, done) => {
      const v = parse(el.value);
      if (v === null) return this.refresh();
      if (!done) {
        el.style.setProperty('--v', (v - el.min) / (el.max - el.min));
        el.closest('.slide').querySelector('[data-typed]').value = number(v, 1);
        return;
      }
      this.edit(t`Length`, () => this.doc.setLength(ph, Math.max(0.1, v) * FPS, this.stretch ?? true));
      this.play(ph === 'start' ? 0 : this.doc.once);
    };
    const point = f => el => {
      const set = el.closest('[data-card]').dataset,
        v = el.matches('select') ? el.value : parse(el.value);
      if (v === null) return this.refresh();
      this.edit(t`Point`, () => f(this.doc, this.sel, set.ch, set.ph, +el.dataset.k, v, +el.dataset.part));
    };
    return {
      x: live(t`Move`, (v, n, D) => D.setRef(n, 'move', [v, D.ref(n, 'move')[1]])),
      y: live(t`Move`, (v, n, D) => D.setRef(n, 'move', [D.ref(n, 'move')[0], v])),
      w: live(t`Resize`, (v, n) => {
        const [w, h] = this.extent(n);
        this.resize(n, Math.max(0.1, v), (this.ratio ?? true) && w ? (h * v) / w : h);
      }),
      h: live(t`Resize`, (v, n) => {
        const [w, h] = this.extent(n);
        this.resize(n, (this.ratio ?? true) && h ? (w * v) / h : w, Math.max(0.1, v));
      }),
      ratio: el => (this.ratio = el.checked),
      scale: live(t`Resize`, (v, n, D) => {
        const [a, b] = D.ref(n, 'scale'),
          k = Math.max(0.01, v / 100);
        D.setRef(n, 'scale', [k, a ? (b / a) * k : k]);
      }),
      angle: live(t`Turn`, (v, n, D) => D.setRef(n, 'turn', [v])),
      alpha: live(t`Visible`, (v, n, D) => D.setRef(n, 'fade', [(clamp(v, 0, 100) / 100) * 255])),
      glow: el => this.edit(t`Glow`, () => this.doc.glow(this.sel, el.checked)),
      tint: live(t`Colour`, (v, n, D, el) => {
        const c = D.tint(n),
          two = this.gradient?.has(n) || (c.length === 4 && hex(c[0]) !== hex(c[2]));
        D.setTint(
          n,
          c.map((old, i) => (two && (c.length === 4 ? i >> 1 : i) !== +el.dataset.k ? old : rgb(v))),
        );
      }),
      gradient: el => {
        const D = this.doc,
          n = this.sel;
        this.gradient ??= new Set();
        if (el.checked) {
          this.gradient.add(n);
          return this.showSide();
        }
        this.gradient.delete(n);
        this.edit(t`Colour`, () =>
          D.setTint(
            n,
            D.tint(n).map((_, i, L) => L[0]),
          ),
        );
      },
      fit: el => {
        const D = this.doc,
          [tex] = this.picturesOf(this.sel),
          { img } = D.state.sources.get(tex);
        this.edit(t`Fits in`, () =>
          D.replacePicture(
            tex,
            img,
            this.extent(this.sel).map(v => Math.max(1, Math.abs(v))),
            el.value,
          ),
        );
      },
      text: (el, done) => this.setText({ text: el.value }, !done),
      font: el => this.setText({ font: el.value }),
      'text-size': live(t`Text`, v => this.setTextNow({ size: Math.max(4, v) })),
      'text-colour': live(t`Text`, v => this.setTextNow({ colour: v })),
      outline: live(t`Text`, v => this.setTextNow({ outline: v })),
      'outline-width': live(t`Text`, v => this.setTextNow({ width: Math.max(0, v) })),
      bold: el => this.setText({ bold: el.checked }),
      italic: el => this.setText({ italic: el.checked }),
      shadow: el => this.setText({ shadow: el.checked }),
      'native-text': (el, done) => done && this.edit(t`Text`, () => this.doc.setText(this.sel, el.value)),
      // movements
      card: (el, done) => {
        const { ch, ph } = el.closest('[data-card]').dataset,
          D = this.doc,
          n = this.sel,
          { f } = el.dataset,
          v = el.type === 'checkbox' ? el.checked : el.type === 'radio' ? el.value : parse(el.value);
        if (v === null) return this.refresh();
        if (!done) {
          el.style.setProperty('--v', (v - el.min) / (el.max - el.min));
          el.closest('.slide').querySelector('[data-typed]').value = number(v, el.step < 0.1 ? 2 : el.step < 1 ? 1 : 0);
          return;
        }
        const now = change(ch, ph, D.slot(n, ch)[ph], f, v, this.about(n, ph));
        this.edit(t`Movement`, () => D.setCard(n, ch, ph, now));
        this.demo(ph, now);
      },
      point: point((D, n, ch, ph, f, v, i) => {
        const all = D.valuesAt(n, ch, ph, f);
        all[i] =
          ch === 'fade'
            ? clamp(v / 100, 0, 1) * 255
            : ch === 'scale' || ch === 'slide'
              ? v / 100
              : ch === 'show'
                ? v
                  ? 1
                  : 0
                : v;
        D.setPoint(n, ch, ph, f, all);
      }),
      'point-time': point((D, n, ch, ph, f, v) => D.movePoint(n, ch, ph, f, clamp(Math.round(v * FPS), 0, D.frames(ph)))),
      bend: point((D, n, ch, ph, f, v) => D.bendPoint(n, ch, ph, f, v)),
      // the whole picture
      intro: el => {
        this.edit(t`Intro`, () => (el.checked ? this.doc.ensureIntro() : this.doc.removeIntro()));
        this.f = this.doc.once;
      },
      stretch: el => (this.stretch = el.checked),
      'len-start': len('start'),
      'len-loop': len('loop'),
    };
  }
  setTextNow(more) {
    const D = this.doc,
      n = this.sel,
      tex = D.shows(n),
      old = D.state.texts.get(tex),
      T = { ...old, ...more },
      a = drawText(old, this.kind),
      b = drawText(T, this.kind);
    D.setPicture(n, b.img, b.w, b.h, { text: T, was: [a.w, a.h] });
    this.lastText = {
      font: T.font,
      bold: T.bold,
      italic: T.italic,
      colour: T.colour,
      outline: T.outline,
      width: T.width,
      shadow: T.shadow,
    };
  }
}
