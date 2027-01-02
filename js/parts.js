// Channel editor without any display: takes channels apart, exchanges single parts, keeps parts on a clipboard, saves files.
// Every change builds a new file and opens it again, so the preview and the checks always show what will be saved.
(() => {
const W = globalThis.W, t = W.t;
const NAME = k => ({ icon: t`Icon`, banner: t`Banner`, sound: t`Music`, names: t`Name`, start: t`Start`, look: t`Whole look`, texture: t`Picture`, id: t`Channel ID` })[k];
const canvas = (rgba, w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; c.getContext('2d').putImageData(new ImageData(new Uint8ClampedArray(rgba), w, h), 0, 0); return c; };
const files = {}, asset = n => files[n] ??= fetch('loaders/' + n).then(async r => { if (!r.ok) throw new Error(t`${n} could not be loaded`); return new Uint8Array(await r.arrayBuffer()); }).catch(e => { delete files[n]; throw e; });
const cleanName = s => s.replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim(), MAX = W.MUSIC_MAX, RATE = 32000; // samples per second of own music
const shortName = n => n.split('/').at(-1).replace(/\.tpl$/i, '');

// ---------- still pictures of icon and banner ----------
let R = null;
function thumb(P, kind, lang) {
  if (!P?.files) return null; if (P.thumb !== undefined) return P.thumb; P.thumb = null; let s = null;
  try {
    if (!R) { const c = document.createElement('canvas'); c.width = 256; c.height = 192; R = new W.Renderer(c, { preserveDrawingBuffer: true }); R.extra = 0; R.wide = false; }
    s = new W.Scene(P.files, kind, W.fonts); s.setLanguage(lang); const k = kind === 'icon' ? 608 / 128 : 1, probe = document.createElement('canvas'); probe.width = 32; probe.height = 24; const g = probe.getContext('2d', { willReadFrequently: true }); let best = -1;
    for (const f of kind === 'icon' ? [20, 60, 120, 200, 320] : [120, 240, 400]) { // the moment with the most to see
      s.seek(f); R.begin([255, 255, 255]); R.draw(s, { x: 0, y: 0, sx: k, sy: k }); g.drawImage(R.canvas, 0, 0, 32, 24); const d = g.getImageData(0, 0, 32, 24).data; let sum = 0; for (let i = 0; i < d.length - 128; i += 4) for (const o of [4, 128]) sum += Math.abs(d[i] - d[i + o]) + Math.abs(d[i + 1] - d[i + 1 + o]) + Math.abs(d[i + 2] - d[i + 2 + o]);
      if (sum > best) { best = sum; P.thumb = R.canvas.toDataURL('image/png'); }
    }
  } catch { /* the check explains what is broken */ } if (s) R.free(s); return P.thumb;
}

class Parts {
  // app: { open(name, blob) -> item, swap(old, new), say(text, ms), lang(), items() -> open channels, redraw() }
  constructor(app) { this.app = app; this.clip = []; this.busy = false; }
  can(O) { return O?.kind === 'bnr' && !!O.banner || O?.kind === 'wad' && O.id?.startsWith('00010') && O.contents.every(c => c.ok) && !!O.banner; }
  async bytes(O) { return new Uint8Array(await O.src.arrayBuffer()); }
  async bannerOf(O) { const b = await this.bytes(O); return O.kind === 'wad' ? (await W.openWad(b, '', W.keys)).contents.find(c => c.index === 0).data : b; }

  // ----- building -----
  // change: { parts, music, inner, names, id, region, loader: { kind, game, args, path }, program: { data, base }, contents }
  async make(O, change) {
    const src = await this.bytes(O), wad = O.kind === 'wad', own = wad ? await W.openWad(src, '', W.keys) : null, old = wad ? own.contents.find(c => c.index === 0).data : src, C = { id: change.id, region: change.region, contents: change.contents };
    if (change.loader) { const L = W.LOADERS[change.loader.kind]; change.program = { data: W.fillLoader(change.loader.kind, await asset(L.file), change.loader), base: L.base }; }
    if (change.program) { C.program = change.program.data; C.base = await asset(`base${change.program.base}.bin`); }
    if (change.parts || change.names || C.program) C.banner = W.packBanner(old, change.parts, change.names);
    if (!wad && !C.program) return { name: O.file, blob: new Blob([W.packBanner(old, change.parts, change.names, 0)]) };
    if (!wad) C.id ??= this.freeId(change.game ?? change.loader?.game ?? '', O); else if (C.program) C.id ??= O.code;
    if (change.whole) C.banner = W.packBanner(change.whole);
    // What has to be in the file, for the comparison when it is saved: the checksum of every content
    const want = { code: C.id ?? own.code, at: new Map(), program: C.program ? await W.sha1(C.program) : null }; if (C.program) want.at.set(0, await W.sha1(C.banner)); else for (const c of own.contents) { const now = c.index === 0 ? C.banner : C.contents?.get(c.index); want.at.set(c.index, now ? await W.sha1(now) : c.sha); }
    return { name: O.file, blob: new Blob([await W.buildWad(src, C)]), want };
  }
  async open(O, change) { // the changed channel, without putting it anywhere
    const { name, blob, want } = await this.make(O, change), N = await this.app.open(name, blob); N.want = want; N.changed = true; N.from = O.from; N.discTitle = O.discTitle; N.gameFile = O.gameFile; N.loader = change.loader?.kind ?? O.loader; N.inner = { ...O.inner, ...change.inner }; // what the editor still knows about texts and movements
    if (change.music || !change.parts?.sound && !change.whole) N.music = change.music ?? O.music; // the whole piece and what was set in it
    N.autoName = O.autoName || O.kind === 'bnr' || !!(change.id || change.names || change.loader || change.program || change.contents);
    if (N.kind === 'wad' && N.autoName) N.file = cleanName(`${W.title(N, this.app.lang()).replaceAll(' – ', ' ')} - ${N.code}${N.launch?.game ? ' - ' + N.launch.game : ''}`) + '.wad'; return N;
  }
  async work(job) { // one at a time; the page shows that it is busy
    if (this.busy) return null; this.busy = true; document.body.classList.add('working');
    try { return await job(); } catch (e) { console.error(e); this.app.say(t`That did not work: ${e.message}`, 7000); this.app.redraw(); return null; } finally { this.busy = false; document.body.classList.remove('working'); }
  }
  edit(O, change, text, was = O) { return this.work(async () => { const N = await this.open(O, change); N.prev = was; this.app.swap(was, N); if (text) this.app.say(text); return N; }); } // was: the item in the list, if O is only a stand-in
  // The usual ID is U and the middle of the game's ID; custom versions of the same game need another first letter.
  // Other apps have no game ID, there the letters come from the folder, so that two apps do not replace each other
  freeId(game, O = null, path = '') {
    const used = new Set(this.app.items().filter(x => x !== O).map(x => x.code)), app = (path.split('/').at(-2) ?? '').replace(/[^a-z0-9]/gi, '').toUpperCase(), short = app[0] + app.slice(1).replace(/[AEIOU]/g, ''), tail = /^\w{4}/.test(game) ? game.slice(1, 4).toUpperCase() : app ? (short + app.slice(1) + 'XX').slice(0, 3) : 'CHX', end = tail.endsWith('A') ? tail.slice(0, 2) + 'X' : tail;
    for (const c of 'UXYZQPVTKLMNBCDEFGHIJRSW0123456789') if (!used.has(c + end)) return c + end; return 'U' + end;
  }
  // The look of a game, WAD or banner file as a channel that starts nothing yet
  async look(name, banner, more = {}) { const O = await this.app.open(name, new Blob([W.packBanner(banner, {}, null, 0)])); return Object.assign(O, more); }
  async lookOf(O) { return this.look(W.title(O, this.app.lang()), await this.bannerOf(O), { discTitle: O.discTitle }); }
  // Finished channel from a look: start is { kind, game, args, path }
  finish(look, start, id) { return this.open(look, { loader: { args: [], game: '', path: '', ...start }, id: id ?? this.freeId(start.game ?? '', look, start.path) }); }
  start(kind, game, args = []) { return { kind, game, args: kind === 'app' && game ? [game, ...args] : args, path: kind === 'app' ? 'apps/wiiflow/boot.dol' : '' }; }

  // ----- clipboard -----
  put(E) { this.clip = [E, ...this.clip.filter(x => x.kind !== E.kind || x.from !== E.from)].slice(0, 8); return E; }
  find(kind) { return this.clip.find(x => x.kind === kind); }
  async copy(O, kind, extra) {
    const E = { kind, from: W.title(O, this.app.lang()) }, B = O.banner, L = O.launch;
    if (kind === 'icon' || kind === 'banner') { E.data = B.parts[kind].raw.slice(); E.thumb = thumb(B.parts[kind], kind, this.app.lang()); } else if (kind === 'sound') { E.data = B.parts.sound.raw.slice(); E.music = O.music; } else if (kind === 'names') E.data = B.names;
    else if (kind === 'look') { E.data = { icon: B.parts.icon.raw.slice(), banner: B.parts.banner.raw.slice(), sound: B.parts.sound.raw.slice(), names: B.names }; E.thumb = thumb(B.parts.icon, 'icon', this.app.lang()); } else if (kind === 'texture') { const T = W.tpl(extra.data); E.data = { rgba: T.rgba, w: T.w, h: T.h }; E.from = extra.name; E.thumb = canvas(T.rgba, T.w, T.h).toDataURL(); }
    else {
      const own = O.kind === 'wad' ? await W.openWad(await this.bytes(O), '', W.keys) : null, c = own?.contents.find(c => c.index === O.launchAt); if (!L || !c) return this.app.say(t`This channel starts its own program, that cannot be copied.`);
      E.from = `${L.game ?? L.title ?? ''} ${L.loader}`.trim(); E.game = L.game ?? L.title ?? ''; const boot = own.contents.find(x => x.index === O.bootIndex); E.data = c === boot && own.contents.length === 2 ? { source: await this.bytes(O) } : { program: c.data.slice(), base: O.ios === 58 ? 58 : 35 };
    }
    this.put(E); this.app.say(t`${NAME(kind)} copied to the clipboard.`); this.app.redraw(); return E;
  }
  // at: { kind, name } of the picture to replace, for a picture
  async paste(O, E, at) {
    if (!this.can(O)) return this.app.say(t`This file cannot be changed.`); const done = E.cut ? this.tooLong() : t`${NAME(E.kind)} pasted into ${W.title(O, this.app.lang())}.`;
    if (['icon', 'banner', 'sound'].includes(E.kind)) return this.edit(O, { parts: { [E.kind]: E.data }, music: E.music }, done); if (E.kind === 'names') return this.edit(O, { names: E.data }, done);
    if (E.kind === 'look') { const { names, ...parts } = E.data; return this.edit(O, { parts, names }, done); } if (E.kind === 'texture') return this.texture(O, at.kind, at.name, E.data, done);
    if (E.data.source) { // the program is also the start program: take that WAD and put this banner into it
      const mine = await this.bannerOf(O), id = O.kind === 'wad' ? O.code : this.freeId(E.game, O); return this.edit({ ...O, kind: 'wad', src: new Blob([E.data.source]) }, { whole: mine, id }, done, O);
    }
    return this.edit(O, { program: { data: E.data.program, base: E.data.base }, game: E.game }, done);
  }
  texture(O, kind, name, img, text) { return this.edit(O, { parts: { [kind]: W.repack(O.banner.parts[kind].raw, m => { const k = [...m.keys()].find(k => k.toLowerCase() === name); m.set(k, W.tplReplace(m.get(k), img.rgba, img.w, img.h)); }) } }, text); }

  // ----- files -----
  async picture(f) { const b = await createImageBitmap(f), k = Math.min(1, 1024 / Math.max(b.width, b.height)), c = document.createElement('canvas'); c.width = Math.max(1, Math.round(b.width * k)); c.height = Math.max(1, Math.round(b.height * k)); const g = c.getContext('2d'); g.drawImage(b, 0, 0, c.width, c.height); return { rgba: new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer), w: c.width, h: c.height }; }
  async clipPicture(f) { const data = await this.picture(f); return { kind: 'texture', from: f.name, data, thumb: canvas(data.rgba, data.w, data.h).toDataURL() }; }
  // Music from any file: { data (for the console), music (the whole piece), cut (only a part of it plays) }
  async sound(f) {
    const raw = new Uint8Array(await f.arrayBuffer());
    if (/\.(wad|bnr|app)$/i.test(f.name)) { const s = (await W.openWad(raw, f.name, W.keys)).banner?.parts.sound; if (!s?.raw) throw new Error(t`There is no music in this file.`); return { data: s.raw }; }
    const part = this.partFile(raw); if (part?.kind === 'sound') return { data: part.data };
    const A = await new OfflineAudioContext(2, 1, 48000).decodeAudioData(raw.buffer).catch(() => { throw new Error(t`The browser cannot read this sound file.`); }), long = Math.min(A.duration, 900), X = new OfflineAudioContext(Math.min(2, A.numberOfChannels), Math.max(1, Math.round(long * RATE)), RATE), node = X.createBufferSource();
    node.buffer = A; node.connect(X.destination); node.start(); const Y = await X.startRendering(); await new Promise(r => setTimeout(r)); const channels = Array.from({ length: Y.numberOfChannels }, (_, i) => Y.getChannelData(i)), n = channels[0].length, end = Math.min(n, MAX * RATE), cut = end < n;
    const music = { tune: { channels, rate: RATE, n }, from: 0, start: 0, end, loop: long > 8, fadeIn: 0, fadeOut: cut ? 1.5 : 0, volume: 1 }; return { data: W.packMusic(music), music, cut };
  }
  tooLong() { return t`Music replaced. A channel plays at most ${MAX} seconds; under “Music” you can choose which part.`; }
  // icon.bin, banner.bin, sound.bin or a BNS sound; null if it is something else
  partFile(raw) {
    const four = (b, s) => W.latin(b.subarray(0, s.length)) === s, packed = four(raw, 'IMD5'); try {
      const b = packed ? raw.subarray(32) : raw, z = four(b, 'LZ77') ? W.lz77(b) : b; if (four(z, 'BNS ')) { W.sound(z); return { kind: 'sound', data: packed ? raw : W.packPart(z, false) }; }
      const A = W.u8(z), kind = ['icon', 'banner'].find(k => A.has(`/arc/blyt/${k}.brlyt`)); return kind ? { kind, data: packed ? raw : W.imd5(raw) } : null;
    } catch { return null; }
  }
  async replace(O, part, f, at) {
    try {
      if (part === 'texture') return await this.texture(O, at.kind, at.name, await this.picture(f), t`Picture replaced.`);
      if (part === 'sound') { const S = await this.sound(f); return await this.edit(O, { parts: { sound: S.data }, music: S.music }, S.cut ? this.tooLong() : t`Music replaced.`); }
      const raw = new Uint8Array(await f.arrayBuffer()), X = /\.(wad|bnr|app)$/i.test(f.name) ? (await W.openWad(raw, f.name, W.keys)).banner?.parts[part]?.raw : W.isGame(f.name) ? W.parseBanner((await W.openGame(f)).banner)?.parts[part]?.raw : (p => p?.kind === part ? p.data : null)(this.partFile(raw));
      if (!X) throw new Error(t`This file has no ${part} in it.`); return await this.edit(O, { parts: { [part]: X } }, t`${NAME(part)} replaced.`);
    } catch (e) { this.app.say(t`That did not work: ${e.message}`, 7000); }
  }
  save(name, data) { const a = document.createElement('a'); a.href = URL.createObjectURL(data instanceof Blob ? data : new Blob([data])); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); }
  async savePart(O, part, at) {
    const n = cleanName(W.title(O, this.app.lang()).replaceAll(' – ', ' ')), P = O.banner.parts; if (part === 'texture') { const x = W.tpl(P[at.kind].files.get(at.name)); canvas(x.rgba, x.w, x.h).toBlob(p => this.save(shortName(at.name) + '.png', p)); } else if (part === 'sound') this.save(n + '.wav', this.wav(O.sound));
    else if (part === 'start') { const c = (await W.openWad(await this.bytes(O), '', W.keys)).contents.find(c => c.index === O.launchAt); this.save(`${n} start.dol`, c.data); } else this.save(`${n} ${part}.bin`, P[part].raw);
  }
  wav(s) { const ch = s.channels.length, n = s.channels[0].length, b = new Uint8Array(44 + 2 * n * ch), v = new DataView(b.buffer), x = (o, z) => v.setUint32(o, z, true); b.set(W.ascii('RIFF')); x(4, 36 + 2 * n * ch); b.set(W.ascii('WAVEfmt '), 8); x(16, 16); v.setUint16(20, 1, true); v.setUint16(22, ch, true); x(24, s.rate); x(28, s.rate * 2 * ch); v.setUint16(32, 2 * ch, true); v.setUint16(34, 16, true); b.set(W.ascii('data'), 36); x(40, 2 * n * ch); for (let i = 0, o = 44; i < n; i++) for (let c = 0; c < ch; c++, o += 2) v.setInt16(o, Math.max(-32768, Math.min(32767, Math.round(s.channels[c][i] * 32768))), true); return b; }
  // The finished file is opened again like any other and compared with what was wanted. Throws instead of giving out something broken
  async verify(O) {
    const b = await this.bytes(O), N = await W.openWad(b, O.file, W.keys), B = N.banner, w = O.want, same = (a, b) => a?.length === b?.length && (a ?? []).every((x, i) => x === b[i]), wrong = what => { throw new Error(t`${O.file} is not what it should be (${what}). It was not saved.`); };
    if (N.kind !== O.kind || N.kind === 'wad' && N.contents.some(c => !c.ok)) wrong(t`Contents`);
    if (w && N.kind === 'wad') { for (const [k, sha] of w.at) if (N.contents.find(c => c.index === k)?.sha !== sha) wrong(t`Contents`); if (!w.program && N.contents.length !== w.at.size || w.program && !N.contents.some(c => c.sha === w.program)) wrong(NAME('start')); if (N.code !== w.code) wrong(NAME('id')); if (N.tikSig !== 'fake' || N.tmdSig !== 'fake') wrong(t`Signature`); }
    if (N.code !== O.code || N.region !== O.region) wrong(NAME('id')); if (JSON.stringify(B?.names) !== JSON.stringify(O.banner.names)) wrong(NAME('names')); for (const k of ['icon', 'banner', 'sound']) if (!same(B.parts[k].raw, O.banner.parts[k].raw)) wrong(NAME(k));
    W.check(N); if (N.level === 'brick') wrong(N.checks[0].title); return b;
  }
  saveBanner(O) { return this.work(async () => { this.save(/\.bnr$/i.test(O.file) ? O.file : 'opening.bnr', await this.verify(O)); O.saved = true; return O; }); }
  // Nothing that would brick a console leaves this page. Returns the saved channels
  async saveWads(list) {
    const good = list.filter(O => O.kind === 'wad' && O.level !== 'brick'); if (!good.length) { this.app.say(t`Not saved: this channel could brick a Wii. Solve the red problem first.`, 7000); return []; }
    return await this.work(async () => {
      const names = new Set(), out = []; for (const O of good) { let n = O.file, k = 2; while (names.has(n.toLowerCase())) n = O.file.replace(/(\.wad)?$/i, ` (${k++}).wad`); names.add(n.toLowerCase()); out.push([n, await this.verify(O)]); await new Promise(r => setTimeout(r)); }
      if (out.length === 1) this.save(...out[0]); else this.save('wii-channels.zip', W.zip(out)); for (const O of good) O.saved = true; if (good.length < list.length) this.app.say(t`${good.length} saved, ${list.length - good.length} left out because of a brick risk.`, 7000); return good;
    }) ?? [];
  }

  // ----- changes typed or chosen by hand; each returns an error text or null -----
  async rename(O, v) { v = v.trim(); if (!v) return t`A channel needs a name.`; await this.edit(O, { names: v }); return null; }
  // The whole piece and what is set in it. Every change starts from it, so nothing gets worse and a part that was cut off can come back
  music(O) { return O.music ??= W.musicOf(O.sound); }
  setMusic(O, M) { const music = W.takeMusic(M); return this.edit(O, { parts: { sound: W.packMusic(music) }, music }); }
  async setId(O, v) { const id = v.trim().toUpperCase(); if (!/^[A-Z0-9]{4}$/.test(id)) return t`A channel ID has 4 letters or digits.`; await this.edit(O, { id }); return null; }
  async setLoader(O, kind) { const L = O.launch, own = O.kind === 'wad' && !L, game = L?.game ?? L?.title ?? (own && /^[A-Z0-9]{4}$/.test(O.code) ? O.code : ''); await this.edit(O, { loader: this.start(kind, game, W.diskArgs(kind, L?.sd)), id: own ? this.freeId(O.code) : undefined }); return null; }
  cleanGame(v) { v = v.trim(); const id = v.length === 6 ? v.slice(0, 3).toUpperCase() + (v[3] === 'x' ? 'x' : v[3].toUpperCase()) + v.slice(4).toUpperCase() : v.toUpperCase(); return !id || W.isGameId(id) ? id : null; } // a small x stands for any region
  async setGame(O, v) {
    const L = O.launch, kind = W.loaderOf(L), id = this.cleanGame(v), from = L.game ?? L.title; if (id === null) return t`A game ID has 6 letters or digits, WiiWare has 4.`;
    if (from && id.length === from.length) { const own = await W.openWad(await this.bytes(O), '', W.keys), c = own.contents.find(c => c.index === O.launchAt), data = c && W.changeGame(c.data, from, id); if (data) { await this.edit(O, { contents: new Map([[c.index, data]]) }); return null; } } // everything else in the program stays
    if (!kind) return t`The game in this program cannot be changed. Choose a loader instead.`; await this.edit(O, { loader: this.start(kind, id, L.args), id: O.autoName && !from && id ? this.freeId(id, O) : undefined }); return null;
  }
  async setDisk(O, sd) { // are the games on the SD card or on a USB drive
    const kind = W.loaderOf(O.launch), args = W.diskArgs(kind, sd, O.launch.args), own = await W.openWad(await this.bytes(O), '', W.keys), c = own.contents.find(c => c.index === O.launchAt), data = c && W.changeArgs(c.data, args);
    await this.edit(O, data ? { contents: new Map([[c.index, data]]) } : { loader: this.start(kind, O.launch.game ?? O.launch.title ?? '', args) });
  }
  cleanPath(v) { const p = v.trim().replaceAll('\\', '/').replace(/^\/+/, ''); return /^((sd|usb):\/)?[\x21-\x7e][\x20-\x7e]*\.(dol|elf)$/i.test(p) ? p : null; }
  async setApp(O, path, args) { const p = this.cleanPath(path); if (!p) return t`The path has to end in .dol or .elf, for example apps/riivolution/boot.elf`; await this.edit(O, { loader: { kind: 'app', path: p, args: args.trim().split(/\s+/).filter(Boolean) } }); return null; }
}
Object.assign(W, { Parts, thumb, partName: NAME, shortName, toCanvas: canvas });
})();
