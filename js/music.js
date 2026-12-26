// The music page. The music is shown as a wave with markers: where it begins, where it ends, and where it goes on after the end.
// The lower picture puts both sides of the jump next to each other; if the line goes on without a step, nobody hears the jump.
import { W } from './core/index.js';
import { t, esc, button, round, slider, check, choose, download, say, number, parse, cleanName, SOUNDS } from './ui.js';
import { MUSIC_MAX, seconds, snapLoop, loudest, wav } from './channel.js';
import { musicButton, duration } from './pages.js';

const COLOUR = { from: '#2c9a4b', start: '#1d9fd2', end: '#e0851b' };
const MIN = 0.3; // seconds that have to stay between beginning and end

export class Music {
  constructor(app) {
    this.app = app;
    this.span = 0.02; // seconds to each side of the jump
    this.wire();
  }
  get S() {
    return this.app.view.tab === 'sound' ? this.app.ch?.music : null;
  }
  html(c) {
    const S = c.music,
      tools = `<div class="tools">${button('replace-music', S ? t`Replace the music` : t`Choose music`, { pen: 'swap', cls: S ? '' : 'main' })}${S ? round('save-music', 'save', t`Save as a sound file (WAV)`) : ''}</div><p class="soft hint">${t`Any sound file your browser can play, or a WAD to take its music. You can also drop the file here.`}</p>`;
    if (!S) return `<h1>${t`Music`}</h1><p>${t`This channel has no music.`}</p>${tools}`;
    const mark = (k, label) =>
        `<div class="mark ${k}"><b>${label}</b>${round('mark', 'left', t`A little earlier`, { which: k, by: -0.01 })}<input type="text" inputmode="decimal" data-in="mark" data-k="${k}" value="${this.text(S, S[k])}" aria-label="${label}" autocomplete="off"><small>s</small>${round('mark', 'right', t`A little later`, { which: k, by: 0.01 })}</div>`,
      long = S.tune.n / S.tune.rate;
    return `<h1>${t`Music`}</h1><div class="card">${musicButton(this.app)}<span><b>${duration(seconds(S))}${S.loop ? `, ${t`loops`}` : `, ${t`plays once`}`}</b><small>${long > seconds(S) + 0.05 ? t`out of ${duration(long)}` : S.tune.channels.length > 1 ? 'Stereo' : 'Mono'}${S.name ? ` · ${esc(S.name)}` : ''}</small></span></div>${tools}
      <h2>${t`Which part plays`}</h2><section class="loop"><canvas data-wave="all"></canvas><div class="marks">${mark('from', t`Begins at`)}${S.loop ? mark('start', t`Jumps back to`) : ''}${mark('end', S.loop ? t`Jumps at` : t`Ends at`)}</div>
      <p class="soft hint">${S.loop ? t`Drag the markers, or click the wave to listen from there. At the orange marker the music jumps back to the blue one.` : t`Drag the markers, or click the wave to listen from there.`} ${t`A channel plays at most ${MUSIC_MAX} seconds.`}</p>
      ${check('music-loop', t`Repeat until the channel is left`, S.loop)}
      ${S.loop ? `<div class="near"><canvas data-wave="near"></canvas><span>${t`before the jump`}</span><span>${t`after the jump`}</span></div><div class="tools">${button('hear', t`Listen to the jump`, { pen: 'jump', cls: 'hot' })}${button('smooth', t`Find a smooth place nearby`, { pen: 'wand' })}${round('span', 'in', t`Closer`, { by: 0.5 })}${round('span', 'out', t`Further away`, { by: 2 })}</div><p class="soft hint">${t`If the line runs on evenly across the middle, the jump cannot be heard.`}</p>` : ''}</section>
      <h2>${t`Volume`}</h2>${slider('music-volume', t`Volume`, S.volume * 100, 0, 200, 1, '%')}${slider('music-in', t`Fade in`, S.fadeIn, 0, 5, 0.1, 's')}${slider('music-out', t`Fade out`, S.fadeOut, 0, 5, 0.1, 's')}<div class="tools">${button('loudest', t`As loud as possible`, { pen: 'wave' })}</div>`;
  }
  text(S, n) {
    return (n / S.tune.rate).toLocaleString(W.locale(), {
      minimumFractionDigits: 2,
      maximumFractionDigits: 3,
      useGrouping: false,
    });
  }
  // Puts a marker somewhere and keeps everything in order. Gives back the new music
  moved(S, which, to) {
    const { rate, n } = S.tune,
      least = Math.round(MIN * rate),
      most = Math.floor(MUSIC_MAX * rate);
    let { from, start, end } = S;
    to = Math.round(to);
    if (which === 'from') {
      from = Math.max(0, Math.min(n - least, to));
      if (end - from < least) end = Math.min(n, from + least);
      if (end - from > most) end = from + most;
      start = Math.max(from, Math.min(end - least, start));
    } else if (which === 'end') {
      end = Math.max(least, Math.min(n, to));
      if (end - from < least) from = end - least;
      if (end - from > most) from = end - most;
      start = Math.max(from, Math.min(end - least, start));
    } else start = Math.max(from, Math.min(end - least, to));
    start = Math.max(from, snapLoop({ ...S, from }, start));
    return { ...S, raw: null, from, start, end };
  }
  get acts() {
    const { app } = this;
    return {
      'replace-music': async () => {
        const [f] = await choose(SOUNDS);
        if (f) await app.useMusic(app.ch, f);
      },
      'save-music': () => download(cleanName(`${app.ch.label(app.lang)}.wav`), wav(this.S)),
      mark: ({ which, by }) =>
        this.keep(this.moved(this.S, which, this.S[which] + by * this.S.tune.rate), t`Music`, 'mark' + which),
      hear: () => app.player.play(app.ch, this.S, Math.max(this.S.from, Math.round(this.S.end - 2.5 * this.S.tune.rate))),
      smooth: () => {
        const to = this.find(this.S);
        if (to === null) return say(t`The part between the markers is too short for that.`);
        app.ch.commit({ sound: { ...this.S, raw: null, start: to } }, t`Music`);
        this.acts.hear();
      },
      span: ({ by }) => {
        this.span = Math.max(0.002, Math.min(0.32, this.span * by));
        this.paint();
      },
      loudest: () => {
        const top = loudest(this.S);
        if (top) this.keep({ ...this.S, raw: null, volume: Math.min(2, Math.round((0.97 / top) * 100) / 100) }, t`Volume`);
      },
      play: () =>
        app.player.now ? app.player.stop() : this.S ? app.player.play(app.ch, this.S) : say(t`This channel has no music.`),
      restart: () => this.S && app.player.play(app.ch, this.S),
    };
  }
  // A change that keeps playing where it was
  keep(S, label, key) {
    const { player, ch } = this.app,
      at = player.spot;
    ch.commit({ sound: S }, label, key);
    if (at !== null) player.play(ch, S, Math.max(S.from, Math.min(S.end - 1, at)));
  }
  get changes() {
    const live = el => {
        el.style.setProperty('--v', (el.value - el.min) / (el.max - el.min));
        el.closest('.slide').querySelector('[data-typed]').value = number(el.value);
      },
      value = (el, k, scale, max, label) => {
        const v = parse(el.value);
        if (v === null) return this.app.redraw();
        this.keep({ ...this.S, raw: null, [k]: Math.max(0, Math.min(max, v / scale)) }, label);
      };
    return {
      mark: el => {
        const v = parse(el.value);
        if (v === null) return this.app.redraw();
        this.keep(this.moved(this.S, el.dataset.k, v * this.S.tune.rate), t`Music`);
      },
      'music-loop': el =>
        this.keep(
          {
            ...this.S,
            raw: null,
            loop: el.checked,
            start: Math.max(this.S.from, Math.min(this.S.start, this.S.end - Math.round(MIN * this.S.tune.rate))),
          },
          t`Repeat`,
        ),
      'music-volume': (el, done) => (done ? value(el, 'volume', 100, 2, t`Volume`) : live(el)),
      'music-in': (el, done) => (done ? value(el, 'fadeIn', 1, 10, t`Fade in`) : live(el)),
      'music-out': (el, done) => (done ? value(el, 'fadeOut', 1, 10, t`Fade out`) : live(el)),
    };
  }
  // Looks near the blue marker for the place whose lead-in is most like the end of the music
  find(S) {
    const { channels: C, rate } = S.tune,
      w = Math.min(Math.round(rate * 0.06), (S.end - S.from) >> 1),
      far = Math.round(rate * 0.3),
      lo = Math.max(S.from + w, S.start - far),
      hi = Math.min(S.end - w * 2, S.start + far);
    let best = null,
      least = Infinity;
    for (let s = S.from + Math.ceil((lo - S.from) / 14) * 14; s <= hi; s += 14) {
      let e = 0;
      for (const c of C)
        for (let i = 1; i <= w && e < least; i++) {
          const d = c[s - i] - c[S.end - i];
          e += d * d * (1 + 6 * (1 - i / w)); // what is closer to the jump counts more
        }
      if (e < least) {
        least = e;
        best = s;
      }
    }
    return best;
  }

  // ---------- pictures ----------
  canvas(k) {
    const c = document.querySelector(`canvas[data-wave="${k}"]`);
    if (!c?.clientWidth) return null;
    const d = Math.min(3, devicePixelRatio || 1),
      w = Math.round(c.clientWidth * d),
      h = Math.round(c.clientHeight * d);
    if (c.width !== w || c.height !== h) {
      c.width = w;
      c.height = h;
    }
    const g = c.getContext('2d');
    g.setTransform(d, 0, 0, d, 0, 0);
    g.clearRect(0, 0, w, h);
    return { g, w: w / d, h: h / d };
  }
  paint() {
    const S = this.drag ?? this.S;
    if (!S) return;
    const style = getComputedStyle(document.documentElement),
      col = n => style.getPropertyValue(n).trim(),
      all = this.canvas('all'),
      near = this.canvas('near');
    if (all) this.wave(all, S, col);
    if (near) this.jump(near, S, col);
  }
  wave({ g, w, h }, S, col) {
    const T = S.tune,
      x = n => (n / T.n) * w,
      W2 = Math.round(w),
      m = h / 2;
    if (this.peaks?.tune !== T || this.peaks.w !== W2) {
      const P = new Float32Array(W2 * 2);
      let top = 0.05;
      for (let i = 0; i < W2; i++) {
        const to = Math.min(T.n, Math.ceil(((i + 1) / W2) * T.n));
        for (let j = Math.floor((i / W2) * T.n); j < to; j++) {
          const v = T.channels[0][j];
          if (v < P[2 * i]) P[2 * i] = v;
          if (v > P[2 * i + 1]) P[2 * i + 1] = v;
        }
        top = Math.max(top, -P[2 * i], P[2 * i + 1]);
      }
      this.peaks = { tune: T, w: W2, P, top };
    }
    const { P, top } = this.peaks,
      k = (m - 8) / top,
      soft = col('--soft');
    if (S.loop) {
      g.fillStyle = '#4fc4ee2b';
      g.fillRect(x(S.start), 0, x(S.end) - x(S.start), h);
    }
    for (let i = 0; i < W2; i++) {
      const n = (i / W2) * T.n,
        used = n >= S.from && n < S.end;
      g.globalAlpha = used ? 1 : 0.28;
      g.fillStyle = used && (!S.loop || n >= S.start) ? '#2596c2' : used ? '#2c9a4b' : soft;
      g.fillRect(i, m - P[2 * i + 1] * k, 1, Math.max(1, (P[2 * i + 1] - P[2 * i]) * k));
    }
    g.globalAlpha = 1;
    for (const n of ['from', ...(S.loop ? ['start'] : []), 'end']) {
      const X = Math.max(1.5, Math.min(w - 1.5, x(S[n]))),
        s = n === 'end' ? -1 : 1,
        y = n === 'from' && S.loop ? h : 0,
        d = y ? -1 : 1;
      g.fillStyle = COLOUR[n];
      g.fillRect(X - 1.5, 0, 3, h);
      g.beginPath();
      g.moveTo(X, y);
      g.lineTo(X + 17 * s, y);
      g.lineTo(X + 17 * s, y + 12 * d);
      g.lineTo(X, y + 21 * d);
      g.closePath();
      g.fill();
    }
    const at = this.app.player.spot;
    if (at !== null) {
      g.fillStyle = col('--text');
      g.fillRect(x(at) - 1, 0, 2, h);
    }
  }
  jump({ g, w, h }, S, col) {
    const T = S.tune,
      m = h / 2,
      half = w / 2,
      span = Math.round(this.span * T.rate),
      k = span / half;
    let top = 0.02;
    const each = (from, f) => {
      for (let i = 0; i <= span; i++) {
        const v = from + i >= 0 ? T.channels[0][from + i] : undefined;
        if (v !== undefined) f(i, v);
      }
    };
    for (const n of [S.end - span, S.start]) each(n, (i, v) => (top = Math.max(top, Math.abs(v))));
    g.fillStyle = col('--line');
    g.fillRect(0, m, w, 1);
    g.lineWidth = 2;
    g.lineJoin = 'round';
    for (const [from, x0, c, last] of [
      [S.end - span, 0, COLOUR.end, span - 1],
      [S.start, half, COLOUR.start, span],
    ]) {
      g.beginPath();
      g.strokeStyle = c;
      let on = false;
      each(from, (i, v) => {
        if (i > last) return;
        g[on ? 'lineTo' : 'moveTo'](x0 + i / k, m - (v / top) * (m - 10));
        on = true;
      });
      g.stroke();
    }
    g.fillStyle = col('--text');
    g.fillRect(half - 0.5, 0, 1, h);
  }

  // ---------- mouse and finger ----------
  grip(e, c) {
    const r = c.getBoundingClientRect(),
      { S } = this,
      x = (e.clientX - r.left) / r.width,
      low = e.clientY - r.top > r.height * 0.6,
      L = (S.loop ? ['from', 'start', 'end'] : ['from', 'end'])
        .map(k => [
          k,
          Math.abs(S[k] / S.tune.n - x) * r.width - (k === 'from' && low ? 1 : 0) + (k === 'from' && !low && S.loop ? 1 : 0),
        ])
        .sort((a, b) => a[1] - b[1]);
    return { x, r, which: L[0][0], near: L[0][1] < 14 };
  }
  wire() {
    addEventListener('pointerdown', e => {
      const c = e.target.closest?.('canvas[data-wave]');
      if (!c || e.button || !this.S) return;
      e.preventDefault();
      const S = this.S,
        G = this.grip(e, c);
      let go;
      if (c.dataset.wave === 'all') {
        if (!G.near)
          return this.app.player.play(this.app.ch, S, Math.max(S.from, Math.min(S.end - 1, Math.round(G.x * S.tune.n))));
        go = q => this.moved(S, G.which, ((q.clientX - G.r.left) / G.r.width) * S.tune.n);
      } else {
        const which = e.clientX - G.r.left < G.r.width / 2 ? 'end' : 'start',
          x0 = e.clientX,
          k = (this.span * S.tune.rate) / (G.r.width / 2);
        go = q => this.moved(S, which, S[which] - (q.clientX - x0) * k);
      }
      c.setPointerCapture(e.pointerId);
      c.onpointermove = q => {
        this.drag = go(q);
        for (const el of document.querySelectorAll('[data-in=mark]')) el.value = this.text(S, this.drag[el.dataset.k]);
        this.paint();
      };
      c.onpointerup = c.onpointercancel = () => {
        c.onpointermove = c.onpointerup = c.onpointercancel = null;
        const now = this.drag;
        this.drag = null;
        if (now) this.keep(now, t`Music`);
      };
    });
    addEventListener('pointermove', e => {
      if (e.target.dataset?.wave === 'all' && !e.buttons && this.S)
        e.target.style.cursor = this.grip(e, e.target).near ? 'ew-resize' : 'pointer';
    });
  }
}
