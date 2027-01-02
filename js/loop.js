// Music editor: shows the music as a wave with markers: where it begins, where it ends, and where it goes on after the end.
// The lower picture puts both sides of the jump next to each other; if the line goes on without a step, nobody hears the jump.
(() => {
const W = globalThis.W, t = W.t, BLOCK = W.LOOP_BLOCK, COLOUR = { from: '#2c9a4b', start: '#1d9fd2', end: '#e0851b' };

class Loop {
  // app: { stage, set(), live() -> { O, S } or null }
  constructor(app) { this.app = app; this.peaks = null; }
  // S: the music (see music.js), and with it: span (samples to the left and right of the jump), dirty (not in the channel yet)
  state(S, O, M) { if (S?.tune !== M.tune) S = { span: Math.round(M.tune.rate * .02) }; if (!S.dirty) Object.assign(S, W.takeMusic(M)); S.O = O; return S; }
  marks(S) { return S.loop ? ['from', 'start', 'end'] : ['from', 'end']; }
  move(S, which, to, dragging = false) { const M = W.moveMark(S, which, to); if (['from', 'start', 'end'].every(k => M[k] === S[k])) return; this.change(S, M, dragging); }
  // While a marker is dragged, only what works without a gap follows in the music that plays; the rest when it is let go
  change(S, M, dragging = false) { Object.assign(S, M); S.dirty = true; this.app.stage.retune(S, !dragging); this.fields(S); this.paint(); this.app.set(); }
  text(S, n) { return (n / S.tune.rate).toLocaleString(W.locale(), { minimumFractionDigits: 4, maximumFractionDigits: 4, useGrouping: false }); }
  read(S, v) { const x = parseFloat(v.replace(',', '.')); return Number.isFinite(x) ? x * S.tune.rate : null; }
  fields(S) { for (const w of ['from', 'start', 'end']) { const e = document.querySelector(`[data-in="loop-${w}"]`); if (e) e.value = this.text(S, S[w]); } }
  // Looks near the blue marker for the place whose lead-in is most like the end of the music
  find(S) {
    const { channels: C, rate } = S.tune, w = Math.min(Math.round(rate * .06), S.end - S.from >> 1), far = Math.round(rate * .3); let best = null, least = Infinity; const lo = Math.max(S.from + w, S.start - far), hi = Math.min(S.end - w * 2, S.start + far);
    for (let s = S.from + Math.ceil((lo - S.from) / BLOCK) * BLOCK; s <= hi; s += BLOCK) { let e = 0; for (const c of C) for (let i = 1; i <= w && e < least; i++) { const d = c[s - i] - c[S.end - i]; e += d * d * (1 + 6 * (1 - i / w)); } if (e < least) { least = e; best = s; } } // what is closer to the jump counts more
    return best;
  }

  // ---------- pictures ----------
  canvas(k) { const c = document.querySelector(`canvas[data-wave="${k}"]`); if (!c?.clientWidth) return null; const d = Math.min(3, devicePixelRatio || 1), w = Math.round(c.clientWidth * d), h = Math.round(c.clientHeight * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } const g = c.getContext('2d'); g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, w, h); return { g, w: w / d, h: h / d }; }
  paint() {
    const S = this.app.live()?.S; if (!S) return; const style = getComputedStyle(document.documentElement), col = n => style.getPropertyValue(n).trim(), all = this.canvas('all'), near = this.canvas('near'), at = this.app.stage.spot();
    if (all) {
      const { g, w, h } = all, T = S.tune, x = n => n / T.n * w, W2 = Math.round(w), m = h / 2; if (this.peaks?.tune !== T || this.peaks.w !== W2) { const P = new Float32Array(W2 * 2); for (let i = 0; i < W2; i++) { let a = 0, b = 0; const to = Math.min(T.n, Math.ceil((i + 1) / W2 * T.n)); for (let j = Math.floor(i / W2 * T.n); j < to; j++) { const v = T.channels[0][j]; if (v < a) a = v; if (v > b) b = v; } P[2 * i] = a; P[2 * i + 1] = b; } let top = .05; for (const v of P) top = Math.max(top, Math.abs(v)); this.peaks = { tune: T, w: W2, P, top }; }
      const { P, top } = this.peaks, k = (m - 8) / top; if (S.loop) { g.fillStyle = '#4fc4ee2b'; g.fillRect(x(S.start), 0, x(S.end) - x(S.start), h); }
      for (let i = 0; i < W2; i++) { const n = i / W2 * T.n; const used = n >= S.from && n < S.end; g.globalAlpha = used ? 1 : .3; g.fillStyle = !used ? col('--soft') : S.loop && n < S.start ? COLOUR.from : '#2596c2'; g.fillRect(i, m - P[2 * i + 1] * k, 1, Math.max(1, (P[2 * i + 1] - P[2 * i]) * k)); } g.globalAlpha = 1;
      for (const k of this.marks(S)) { const X = Math.max(1.5, Math.min(w - 1.5, x(S[k]))), s = k === 'end' ? -1 : 1, low = k === 'from' && S.loop, y = low ? h : 0, d = low ? -1 : 1; g.fillStyle = COLOUR[k]; g.fillRect(X - 1.5, 0, 3, h); g.beginPath(); g.moveTo(X, y); g.lineTo(X + 17 * s, y); g.lineTo(X + 17 * s, y + 12 * d); g.lineTo(X, y + 21 * d); g.closePath(); g.fill(); } // the green flag hangs at the bottom, so that it never covers the blue one
      if (at !== null) { g.fillStyle = col('--text'); g.fillRect(x(at) - 1, 0, 2, h); }
    }
    if (near) {
      const { g, w, h } = near, T = S.tune, m = h / 2, half = w / 2, k = S.span / half; let top = .02; const each = (from, f) => { for (let i = 0; i <= S.span; i++) { const v = T.channels[0][from + i]; if (v !== undefined && from + i >= 0) f(i, v); } };
      each(S.end - S.span, (i, v) => { top = Math.max(top, Math.abs(v)); }); each(S.start, (i, v) => { top = Math.max(top, Math.abs(v)); }); const y = v => m - v / top * (m - 10);
      g.fillStyle = col('--line'); g.fillRect(0, m, w, 1); g.lineWidth = 2; g.lineJoin = 'round'; for (const [from, x0, c, last] of [[S.end - S.span, 0, COLOUR.end, S.span - 1], [S.start, half, COLOUR.start, S.span]]) { g.beginPath(); g.strokeStyle = c; let on = false; each(from, (i, v) => { if (i > last || from + i >= (x0 ? T.n : S.end)) return; g[on ? 'lineTo' : 'moveTo'](x0 + i / k, y(v)); on = true; }); g.stroke(); }
      g.fillStyle = col('--text'); g.fillRect(half - .5, 0, 1, h);
    }
  }

  // ---------- input ----------
  grip(e) { // the marker next to the mouse; where green and blue lie together, the lower part takes the green one
    const r = e.target.getBoundingClientRect(), S = this.app.live().S, x = (e.clientX - r.left) / r.width, low = e.clientY - r.top > r.height * .6, far = k => Math.abs(S[k] / S.tune.n - x) * r.width + (S.loop && (k === 'from' ? !low : k === 'start' && low) ? 2 : 0), w = this.marks(S).sort((a, b) => far(a) - far(b))[0]; return { x, w, near: far(w) < 16 };
  }
  down(e) {
    const c = e.target, L = this.app.live(), k = c.dataset.wave; if (!L || e.button) return; const S = L.S, r = c.getBoundingClientRect(); e.preventDefault(); let go;
    if (k === 'all') { const G = this.grip(e); if (!G.near) return this.app.stage.play(L.O, { music: S, from: Math.round(G.x * S.tune.n) }); go = q => this.move(S, G.w, (q.clientX - r.left) / r.width * S.tune.n, true); }
    else { const w = e.clientX - r.left < r.width / 2 ? 'end' : 'start', from = S[w], x0 = e.clientX, k = S.span / (r.width / 2); go = q => this.move(S, w, from - (q.clientX - x0) * k, true); }
    c.setPointerCapture(e.pointerId); c.onpointermove = go; c.onpointerup = c.onpointercancel = () => { c.onpointermove = c.onpointerup = c.onpointercancel = null; this.app.stage.retune(S, true); };
  }
  hover(e) { if (e.target.dataset.wave === 'all' && !e.buttons) e.target.style.cursor = this.grip(e).near ? 'ew-resize' : 'pointer'; }
}
Object.assign(W, { Loop });
})();
