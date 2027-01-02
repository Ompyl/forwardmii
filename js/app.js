// Window: moving icons and banners, sound, settings, files coming in. What stands in the list and the panel comes from ui.js
(async () => {
const W = globalThis.W, t = W.t, $ = id => document.getElementById(id), tv = document.createElement('canvas'), home = ['127.0.0.1', 'localhost', ''].includes(location.hostname);
let screen = null, sayT = 0; tv.id = 'tv';
const store = { get: (k, d) => { try { return localStorage.getItem('forwardmii.' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('forwardmii.' + k, v); } catch { /* private window */ } } };
for (const [k, d] of [['region', 'EU'], ['lang', 'ENG'], ['aspect', 'wide'], ['vol', '60']]) $(k).value = store.get(k, d); $('music').checked = store.get('music', '0') === '1';
// The page speaks German when the console does, otherwise English
const speak = () => { W.ui = $('lang').value === 'GER' ? 'de' : 'en'; document.documentElement.lang = W.ui; document.title = t`ForwardMii: make and edit Wii channels in your browser`; for (const e of document.querySelectorAll('[data-t]')) { e.dataset.t ||= e.textContent.trim(); e.textContent = W.say(e.dataset.t); if (e.parentElement.matches('.ib')) e.parentElement.title = e.textContent; } }; speak();
const night = v => { document.documentElement.classList.toggle('night', W.night = v); $('night').setAttribute('aria-pressed', v); screen?.wipe?.(); document.querySelector('meta[name=theme-color]').content = v ? '#1d1f26' : '#ced0d8'; };
const say = (text, ms = 4000) => { $('say').textContent = text; clearTimeout(sayT); if (text && ms) sayT = setTimeout(() => $('say').textContent = '', ms); };

// On the own computer the banner screen can use the console's files if they were set up; ?menu=drawn skips them
if (home && new URLSearchParams(location.search).get('menu') !== 'drawn') await new Promise(r => { const s = document.createElement('script'); s.src = 'local/wii.js'; s.onload = s.onerror = r; document.head.append(s); });
if (W.local) new FontFace('Wii Menu', 'url(local/wii.ttf)', { sizeAdjust: '110%' }).load().then(f => { document.fonts.add(f); document.documentElement.classList.add('wii'); }, () => {}); // the menu's own font, if tools/font.py made it

// ---------- what moves: icons and one banner ----------
const FULL = document.createElement('canvas'); let icons = null, frame = 0;
const stage = {
  store, say, set: () => ({ region: $('region').value, lang: $('lang').value }), lang: () => $('lang').value, play, stop, retune, spot, playing: () => !!src,
  load(O) { if (screen.current !== O) screen.load(O); }, // before anything about it is written, because now it turns out if it works
  // Puts the banner screen into the given box; the banner goes on where it was
  mount(box, O) { if (!box) return; box.append(tv); size(); if (tv.width) screen.draw(); },
  restart() { screen.bt = 0; if (screen.current) screen.current.t0 = frame; },
  swap(old, now) { // a changed channel takes the old one's place; its banner and its music go on if they are still the same
    if (old.scene) { icons.free(old.scene); old.scene = null; } const sum = (O, k) => W.hex(O.banner.parts[k].raw?.subarray(0, 32) ?? new Uint8Array()), same = k => sum(old, k) === sum(now, k);
    if (screen.current === old) { const at = screen.bt; screen.load(now); if (same('banner')) screen.bt = at; } if (src?.of === old) { if (src.music && src.music.tune === now.music?.tune) { src.of = now; retune(now.music, true); } else if (same('sound')) src.of = now; else play(now); }
  },
  drop(O) { if (O.scene) { icons.free(O.scene); O.scene = null; } if (screen.current === O) screen.load(null); if (src?.of === O) stop(); },
  icons: paint, wide: () => screen.wide,
};
const ui = new W.UI(stage);
try { if (W.local) W.loadLocal(); screen = new (W.local ? W.Screen : W.DrawnScreen)(tv, { start: c => say(ui.startText(c), 6000), leave: () => ui.back() }); icons = new W.Renderer(FULL, { preserveDrawingBuffer: true }); } catch (e) { $('side').innerHTML = `<h1>${t`Display does not start`}</h1><p></p>`; $('side').lastChild.textContent = e.message; throw e; }
night(store.get('night', '0') === '1');
const shape = () => { const wide = $('aspect').value !== 'std'; screen.wide = icons.wide = wide; $('aspect').textContent = wide ? '16:9' : '4:3'; document.documentElement.style.setProperty('--tv', wide ? '832 / 456' : '608 / 456'); document.documentElement.style.setProperty('--cell', wide ? '175 / 96' : '128 / 96'); const w = wide ? 832 : 608, d = W.screenPath(w), M = [document.querySelector('#tube path'), $('tube-line')]; for (const m of M) { m.setAttribute('d', d); m.setAttribute('transform', `scale(${1 / w} ${1 / 456})`); } }; { const d = W.cellPath(); $('cell-line').setAttribute('d', d); document.querySelector('#cell path').setAttribute('d', d); } shape(); screen.setLang($('lang').value);
function size() { const d = Math.min(3, devicePixelRatio || 1), w = Math.round(tv.clientWidth * d), h = Math.round(tv.clientHeight * d); if (w && h && (tv.width !== w || tv.height !== h)) { tv.width = w; tv.height = h; } }
// Every icon is drawn on one hidden picture and copied from there to its place on the page
function paint(list = document.querySelectorAll('canvas[data-icon]')) {
  for (const c of list) {
    const r = c.getBoundingClientRect(); if (!r.width || r.bottom < 0 || r.top > innerHeight) continue; const O = ui.iconOf(c); if (!O || O.sceneError) continue;
    try { if (!O.scene) { O.scene = new W.Scene(O.banner.parts.icon.files, 'icon', W.fonts); O.scene.setLanguage(stage.lang()); O.t0 = frame; } } catch (e) { O.iconError = e.message; O.sceneError = true; continue; }
    const d = Math.min(2, devicePixelRatio || 1), w = Math.round(r.width * d), h = Math.round(r.height * d); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; }
    if (FULL.width < w || FULL.height < h) { FULL.width = Math.max(FULL.width, w); FULL.height = Math.max(FULL.height, h); } try { O.scene.seek(frame - O.t0); icons.begin([255, 255, 255]); icons.draw(O.scene, { x: 0, y: 0, sx: 4.75, sy: 4.75 }); } catch (e) { O.iconError = e.message; O.sceneError = true; continue; } // 608 / 128
    const g = c.getContext('2d'); g.imageSmoothingQuality = 'high'; g.drawImage(FULL, 0, 0, w, h);
  }
}

const still = matchMedia('(prefers-reduced-motion: reduce)');
function snow() { for (const c of document.querySelectorAll('canvas[data-snow]')) { if (c.width !== 350) { c.width = 350; c.height = 192; } c.getContext('2d').drawImage(W.snow((still.matches ? 0 : frame >> 2) + c.dataset.snow * 5), 0, 0); } }

// ---------- sound ----------
let ctx = null, gain = null, src = null;
// how: { music } plays the music as it is being changed (see music.js) instead of the channel's own, from: where to begin (samples of the whole piece)
function play(c, how = {}) {
  stop(); const M = how.music ? W.takeMusic(how.music) : c.sound?.channels?.[0]?.length ? W.musicOf(c.sound) : null; if (!M) return; audio(); const { tune, start, end, loop } = M, rate = tune.rate, fades = M.fadeIn || M.fadeOut;
  const whole = !fades && tune.n <= rate * 60, lo = whole ? 0 : M.from, hi = whole ? tune.n : end, from = Math.max(M.from, Math.min(end - 1, how.from ?? M.from)); // with the whole piece at hand, the markers can be moved while it plays
  const b = buffer({ channels: W.cutMusic({ ...M, from: lo, end: hi }), rate }, hi - lo), fade = ctx.createGain(), node = ctx.createBufferSource(); node.buffer = b; node.loop = loop; if (loop) { node.loopStart = (start - lo) / rate; node.loopEnd = (end - lo) / rate; } node.connect(fade).connect(gain); if (loop) node.start(0, (from - lo) / rate); else node.start(0, (from - lo) / rate, (end - from) / rate);
  src = { node, fade, of: c, music: how.music ? M : null, rate, loop, start, end, lo, hi, from, t0: ctx.currentTime }; node.onended = () => { if (src?.node === node) { src = null; ui.redraw(); } }; ui.redraw();
}
// Where the music is now, in samples of the whole piece
function spot() { if (!src) return null; const at = src.from + (ctx.currentTime - src.t0) * src.rate; return src.loop && at >= src.end ? src.start + (at - src.end) % (src.end - src.start) : at; }
// The music was changed while it plays. Markers move without a gap if possible; everything else begins anew at the same place, if “restart” allows it
function retune(M, restart) {
  if (!src?.music || W.sameMusic(src.music, M)) return; const at = spot(), old = src.music, ends = W.sameMusic(old, M, ['from', 'end']);
  if (M.loop && W.sameMusic(old, M, ['tune', 'loop', 'volume', 'fadeIn', 'fadeOut']) && (ends || !M.fadeIn && !M.fadeOut) && M.from >= src.lo && M.end <= src.hi) { src.music = W.takeMusic(M); Object.assign(src, { start: M.start, end: M.end, from: Math.min(at, M.end - 1), t0: ctx.currentTime }); src.node.loopStart = (M.start - src.lo) / src.rate; src.node.loopEnd = (M.end - src.lo) / src.rate; }
  else if (restart) play(src.of, { music: M, from: at });
}
function stop() { if (!src) return; const { node, fade } = src; src = null; fade.gain.setTargetAtTime(0, ctx.currentTime, .02); node.stop(ctx.currentTime + .15); }
function volume() { $('vol').style.setProperty('--v', $('vol').value / 100); if (gain) gain.gain.value = ($('vol').value / 100) ** 2; }

function audio() { ctx ??= new AudioContext(); ctx.resume(); if (!gain) { gain = ctx.createGain(); gain.connect(ctx.destination); } volume(); }
function buffer(s, n = s.samples) { const b = new AudioBuffer({ numberOfChannels: s.channels.length, length: n, sampleRate: Math.max(3000, Math.min(768000, s.rate)) }); s.channels.forEach((d, i) => b.copyToChannel(d.subarray(0, n), i)); return b; }

volume();

// ---------- menu music ----------
// Plays on its own, makes room for a channel's music and goes on afterwards. Everything is loaded in advance, because
// browsers often allow sound only after the first click. "start" plays once, "loop" follows without a gap.
let song = null, tune = null, heard = 0; const box = $('music').parentElement, DECODE = .3; // seconds per MB, a careful guess
const decode = data => new OfflineAudioContext(2, 1, 48000).decodeAudioData(data);
async function pull(r) { // reads the loop and keeps estimating when it will be ready
  const reader = r.body.getReader(), total = +r.headers.get('content-length'), t0 = performance.now(), parts = []; let got = 0;
  for (;;) { const { done, value } = await reader.read(); if (done) break; parts.push(value); got += value.length; const s = (performance.now() - t0) / 1000; if (s > .15 && total >= got) song.eta = (total - got) * s / got + DECODE * total / 1e6; }
  song.eta = DECODE * got / 1e6; return new Blob(parts).arrayBuffer();
}
async function load() {
  song = { start: null, loop: null, from: 0, level: .4, eta: Infinity };
  if (W.menuMusic) { box.hidden = false; const s = await W.renderSeq(W.menuMusic, 32000, () => new Promise(r => setTimeout(r))); song.from = s.loopStart / s.rate; song.loop = buffer(s); return music(); }
  let [a, b] = await Promise.all([W.music.start, W.music.loop].map(u => u ? fetch(u).then(r => r.ok ? r : null, () => null) : null)); if (!b) [a, b] = [null, a]; if (!b) return;
  box.hidden = false; song.level = .12; await Promise.all([a && a.arrayBuffer().then(decode).then(x => { song.start = x; music(); }), pull(b).then(decode).then(x => { song.loop = x; music(); })]);
}
function music() {
  if (!song || ctx?.state !== 'running') return; const want = $('music').checked && !document.hidden && !src, now = ctx.currentTime, S = song.start?.duration ?? 0;
  const play = (b, at, from) => { const n = ctx.createBufferSource(); n.buffer = b; if (b === song.loop) { n.loop = true; n.loopStart = song.from; n.loopEnd = b.duration; } n.connect(tune.fade).connect(gain); n.start(at, from); tune.nodes.push(n); };
  if (want && !tune && (song.loop || song.start && song.eta < S - heard)) { // do not begin if the loop would come too late
    const fade = ctx.createGain(), t = now + .02; fade.gain.value = heard ? 0 : song.level; if (heard) fade.gain.setTargetAtTime(song.level, now, .25);
    tune = { fade, nodes: [], at: t - heard, looping: false }; if (heard < S) play(song.start, t, heard);
  }
  if (tune && !tune.looping && song.loop) { const begin = Math.max(now + .02, tune.at + S), from = Math.max(0, heard - S); play(song.loop, begin, from); tune.at = begin - from - S; tune.looping = true; }
  if (!want && tune) {
    const L = song.loop?.duration ?? 0, end = S + L; heard = Math.max(0, now - tune.at); if (!tune.looping) heard = Math.min(heard, S); else if (heard >= end) heard = S + song.from + (heard - end) % (L - song.from);
    tune.fade.gain.cancelScheduledValues(now); tune.fade.gain.setTargetAtTime(0, now, .12); for (const n of tune.nodes) n.stop(now + .8); tune = null;
  }
}
const begin = () => { audio(); ctx.onstatechange = music; load().catch(e => console.error('menu music', e)); };
if ($('music').checked) begin(); else if (W.menuMusic) box.hidden = false; else for (const u of [W.music.start, W.music.loop]) if (u) fetch(u, { method: 'HEAD' }).then(r => { if (r.ok) box.hidden = false; }, () => {});
for (const e of ['pointerdown', 'pointerup', 'keydown']) addEventListener(e, () => { if (ctx?.state !== 'running') audio(); });
document.addEventListener('visibilitychange', music); $('music').onchange = () => { store.set('music', $('music').checked ? '1' : '0'); if ($('music').checked && !song) begin(); music(); };

// ---------- files coming in ----------
async function walk(e) { if (e.isFile) return [await new Promise((r, x) => e.file(r, x))]; const rd = e.createReader(), out = []; for (;;) { const l = await new Promise((r, x) => rd.readEntries(r, x)); if (!l.length) break; for (const c of l) out.push(...await walk(c)); } return out; }
addEventListener('dragover', e => { e.preventDefault(); document.body.classList.add('drop'); }); addEventListener('dragleave', e => { if (!e.relatedTarget) document.body.classList.remove('drop'); });
addEventListener('drop', async e => {
  e.preventDefault(); document.body.classList.remove('drop'); const plain = [...e.dataTransfer.files], en = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean);
  try { const f = en.length ? (await Promise.all(en.map(walk))).flat() : plain; if (f.length) ui.received(f, [e.clientX, e.clientY]); } catch (x) { say(t`Reading failed: ${x.message}`); }
});
addEventListener('beforeunload', e => { if (ui.unsaved()) e.preventDefault(); });

// ---------- input ----------
const pos = e => { const r = tv.getBoundingClientRect(); return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height]; };
let last = null; tv.addEventListener('pointermove', e => { last = pos(e); }); tv.addEventListener('pointerleave', () => { last = null; screen.move(null); });
tv.addEventListener('click', e => { last = pos(e); screen.click(...last); });
addEventListener('keydown', e => { // Ctrl+Z and Ctrl+Y for the channel; the icon and banner editor has its own
  const redo = /^y$/i.test(e.key) || e.shiftKey; if (!(e.ctrlKey || e.metaKey) || e.altKey || !/^[zy]$/i.test(e.key) || e.defaultPrevented || ui.studio.live || document.querySelector('dialog[open], :popover-open') || e.target.matches('textarea, input:not([type=checkbox], [type=radio], [type=range])')) return; e.preventDefault(); ui.step(redo ? 'redo' : 'undo');
});
addEventListener('keydown', e => { // Escape goes back, like the back button of the mouse and of the browser
  if (e.key !== 'Escape' || e.defaultPrevented || document.querySelector('dialog[open], :popover-open')) return; if (e.target.matches('select')) return; if (e.target.matches('input:not([type=checkbox], [type=radio], [type=range])')) { e.target.value = e.target.defaultValue; e.target.blur(); return; } e.preventDefault(); ui.back();
});
$('brand').onclick = () => ui.go({ n: 'home' });
$('night').onclick = () => { night(!W.night); store.set('night', W.night ? '1' : '0'); };
$('settings').onsubmit = e => e.preventDefault();
for (const id of ['region', 'lang']) $(id).onchange = () => { store.set(id, $(id).value); speak(); screen.setLang($('lang').value); for (const O of ui.shown()) O.scene?.setLanguage($('lang').value); ui.recheck(); };
$('aspect').onclick = () => { store.set('aspect', $('aspect').value = screen.wide ? 'std' : 'wide'); shape(); screen.setLang($('lang').value); size(); ui.redraw(); };
$('vol').oninput = () => { store.set('vol', $('vol').value); volume(); };

// ---------- main loop ----------
let t0 = 0, acc = 0;
function loop(t) {
  requestAnimationFrame(loop); acc = Math.min(6, acc + (t - t0) * .06); t0 = t; const n = Math.floor(acc + .02); if (!n) return; acc -= n; frame += n; music();
  ui.studio.tick(n); if (tv.isConnected) { size(); screen.tick(n); if (last) screen.move(...last); screen.draw(); } if (frame % 2 < n) paint(); if (frame % 4 < n) snow(); if (src?.music) ui.loop.paint();
}
requestAnimationFrame(loop);
if (!W.local) tv.style.cursor = 'url(pointer.png) 47 43, pointer'; else try { // the console's own pointer
  const t = W.tpl([...W.menuFiles.cursor].find(([k]) => k.endsWith('/defcursor_final64_a.tpl'))[1]), a = document.createElement('canvas'); a.width = t.w; a.height = t.h; a.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(t.rgba), t.w, t.h), 0, 0);
  tv.style.cursor = `url(${a.toDataURL()}) 23 6, pointer`;
} catch { /* keep the normal pointer */ }
W.app = { screen, stage, ui }; ui.go({ n: 'home' });

// Files given on the command line, and a sign of life so that the little server knows when to stop
if (home && location.protocol === 'http:') {
  const pick = async u => { const r = await fetch(u); if (!r.ok) throw new Error(t`The file is gone`); return r.arrayBuffer(); };
  fetch('/api/files').then(r => r.json()).then(L => L.length && ui.received(L.map((name, i) => ({ name, arrayBuffer: () => pick('/api/file/' + i), slice: (a, b) => ({ arrayBuffer: () => pick(`/api/file/${i}?from=${a}&to=${b}`) }) })))).catch(() => {});
  setInterval(() => fetch('/api/ping').catch(() => {}), 20000); addEventListener('pagehide', () => navigator.sendBeacon('/api/bye'));
}
})();
