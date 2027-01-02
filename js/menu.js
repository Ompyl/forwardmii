// The screen after a click on a channel: its banner with the two buttons below. Uses the layouts of the console's own menu.
(() => {
const W = globalThis.W ??= {}, bytes = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
W.fonts = {};
W.loadLocal = () => { // fonts and menu archives from local/wii.js
  W.menuFiles = {};
  for (const [k, v] of Object.entries(W.local.files)) if (k.endsWith('.brfna')) { let f; Object.defineProperty(W.fonts, k, { get: () => f ??= W.font(bytes(v)), enumerable: true }); } else W.menuFiles[k] = W.u8(bytes(v));
  const m = W.local.music; if (m) W.menuMusic = { start: m.start, seq: bytes(m.seq), bank: bytes(m.bank), waves: bytes(m.waves) };
  // The menu's layouts ask for this name but get the system font (same 32 x 38 cell)
  Object.defineProperty(W.fonts, 'revoipl_rodinntlgpro_db_32_i4.brfnt', { get: () => W.fonts['wbf1.brfna'] });
};
const TEXT = { GER: ['Wii-Menü', 'Starten', 'de-AT'], ENG: ['Wii Menu', 'Start', 'en-GB'], FRA: ['Menu Wii', 'Commencer', 'fr'], SPA: ['Menú de Wii', 'Comenzar', 'es'], ITA: ['Menu Wii', 'Inizia', 'it'], NED: ['Wii-menu', 'Start', 'nl'], JPN: ['Wiiメニュー', 'はじめる', 'ja'], KOR: ['Wii Menu', 'Start', 'ko'] };
W.menuText = l => TEXT[l] ?? TEXT.ENG;
const ease = t => t * t * (3 - 2 * t);

class Screen {
  // on: { start(channel), leave(channel) } for the two buttons
  constructor(canvas, on = {}) { this.R = new W.Renderer(canvas, { preserveDrawingBuffer: true }); this.canvas = canvas; this.on = on; this.lang = 'ENG'; this.current = this.cb = null; this.bt = this.btn = 0; this.bf = { a: 0, b: 0 }; this.setup(); }
  setup() { this.title = new W.Scene(W.menuFiles.chanttl, 'my_ChTop_a', W.fonts); this.wide = true; }
  set wide(v) { this._w = v; this.R.wide = v; }
  get wide() { return this._w; }
  setLang(l) { this.lang = l; this.cb?.setLanguage(l); }
  load(c) { if (this.cb) this.R.free(this.cb); this.current = c; this.cb = null; this.bt = 0; if (!c) return; try { this.cb = new W.Scene(c.banner.parts.banner.files, 'banner', W.fonts); this.cb.setLanguage(this.lang); } catch (e) { c.bannerError = e.message; } }
  drawBanner() { if (this.cb) try { this.cb.seek(this.bt); this.R.draw(this.cb, {}); } catch (e) { this.current.bannerError = e.message; this.cb = null; } }
  drawFrame() {
    const T = this.title; T.reset(); T.texts.set('T_BtnB', this.txt[1]); T.texts.set('T_BtnA', this.txt[0]); T.panes.get('Change').cur.vis = 0;
    for (const [n, k] of [['N_BtnA', 'a'], ['N_BtnB', 'b']]) { const s = 1 + .1 * ease(this.bf[k]); T.panes.get(n).cur.s = [s, s]; }
    this.R.draw(T, { skip: n => n.endsWith('_Ac') || /^(Fre|Picture)_/.test(n) }); // without the black masks around it, the page cuts the picture to its shape (#tube)
  }
  draw() { this.R.begin(); this.drawBanner(); this.drawFrame(); }
  tick(n = 1) { this.bt += n; for (const k of ['a', 'b']) this.bf[k] = Math.max(0, Math.min(1, this.bf[k] + n * (this.btn === k ? .2 : -.15))); } // one step per 1/60 s
  get txt() { return W.menuText(this.lang); }
  get buttons() { return this.wide ? [100, 87] : [126, 119]; } // centre and half width
  move(x, y) { this.btn = 0; if (x !== null) { const lx = x * 608 - 304, ly = 228 - y * 456; for (const [n, s] of [['a', -1], ['b', 1]]) if (Math.abs(lx - s * this.buttons[0]) < this.buttons[1] && Math.abs(ly + 160) < 36) this.btn = n; } return this.btn; }
  click(x, y) { const b = this.move(x, y); if (b) this.on[b === 'a' ? 'leave' : 'start']?.(this.current); }
}
W.Screen = Screen;
})();
