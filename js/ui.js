// The list of channels on the left and the panel next to it: start page, recognised files, the five steps to a new channel, the editor, several games at once.
// Each view is a function that returns its HTML; buttons name what they do in data-act. Nothing happens to a file before a button says so.
(() => {
const W = globalThis.W, t = W.t, $ = id => document.getElementById(id), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const lower = s => s.toLowerCase(), stem = n => lower(n).replace(/\.\w+$/, ''), WADS = /\.(wad|bnr|app)$/i, SOUNDS = /\.(mp3|wav|ogg|oga|opus|m4a|aac|flac|bns|weba)$/i, PICTURES = /\.(png|jpe?g|webp|gif|bmp|avif)$/i;
const data = o => Object.entries(o).map(([k, v]) => v === undefined || v === null ? '' : ` data-${k}="${esc(v)}"`).join('');
const button = (act, text, o = {}, cls = '', off = false) => `<button type="button" data-act="${act}"${data(o)}${cls ? ` class="${cls}"` : ''}${off ? ' disabled' : ''}>${text}</button>`;
// Pictograms, drawn with a round pen on 24 x 24
const PEN = W.pens = { back: 'M20 12H5M11 5.500L4.500 12l6.500 6.500', next: 'M4 12h15M13 5.500l6.500 6.500-6.500 6.500', undo: 'M8.500 4.500L4 9l4.500 4.500M4.500 9H14a5.500 5.500 0 0 1 0 11H9', copy: 'M9 9h11v11H9zM15.500 5.500V4H4v11.500h1.500', paste: 'M8.500 5H5v16h14V5h-3.500M9 3h6v4H9zM12 10.500v6.500M9 14.200l3 3 3-3', swap: 'M4 8h15M15 3.800L19.200 8 15 12.200M20 16.500H5M9 12.300l-4.200 4.200L9 20.700', save: 'M12 3.500v11.500M7 10.500l5 5 5-5M4 20.500h16', load: 'M12 16V4.500M7 9l5-5 5 5M4 20.500h16', close: 'M6 6l12 12M18 6L6 18', plus: 'M12 4.500v15M4.500 12h15', open: 'M3 19V5h6.500l2 2.800H21V19z', home: 'M4 11.500L12 4.500l8 7M6.500 10v9.500h11V10', again: 'M19.500 12a7.500 7.500 0 1 1-2.500-5.600M17.500 2.500v4.300h-4.300', in: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M15.500 15.500L20.500 20.500M10.500 7.500v6M7.500 10.500h6', out: 'M10.500 4a6.500 6.500 0 1 0 0 13 6.500 6.500 0 0 0 0-13M15.500 15.500L20.500 20.500M7.500 10.500h6', left: 'M14.500 6L8.500 12l6 6', left2: 'M12 6L6 12l6 6M18.500 6l-6 6 6 6', right: 'M9.500 6l6 6-6 6', right2: 'M12 6l6 6-6 6M5.500 6l6 6-6 6', list: 'M9 6.500h11M9 12h11M9 17.500h11M4.500 6.500h.1M4.500 12h.1M4.500 17.500h.1', jump: 'M4 14v-2a5 5 0 0 1 5-5h11M16 3l4 4-4 4M4 20h16', wand: 'M4 20L14.500 9.500M17.500 3v4M15.500 5h4M20 11v3M18.500 12.500h3M9.500 3.500v3M8 5h3', redo: 'M15.500 4.500L20 9l-4.500 4.500M19.500 9H10a5.500 5.500 0 0 0 0 11h5', image: 'M4 5h16v14H4zM4 16l5-5 4 4 2.500-2.500L20 17M15.500 9h.1', float: 'M12 3.500v17M8.500 7L12 3.500 15.500 7M8.500 17l3.500 3.500 3.500-3.500', pulse: 'M12 8.500a3.500 3.500 0 1 0 0 7 3.500 3.500 0 0 0 0-7M12 3.500a8.500 8.500 0 1 0 0 17 8.500 8.500 0 0 0 0-17', sway: 'M4 14.500a9 9 0 0 1 16 0M4 9.500v5h5M20 9.500v5h-5', up: 'M12 19.500V5M5.500 11.500L12 5l6.500 6.500', down: 'M12 4.500V19M5.500 12.500L12 19l6.500-6.500', bin: 'M4.500 7h15M9.500 7V4h5v3M6.500 7l1 13.500h9l1-13.500M10.500 11v5.500M13.500 11v5.500', eye: 'M2.500 12S6 5.500 12 5.500 21.500 12 21.500 12 18 18.500 12 18.500 2.500 12 2.500 12zM12 9.300a2.700 2.700 0 1 0 0 5.400 2.700 2.700 0 0 0 0-5.400', blind: 'M2.500 9.500S6 15.500 12 15.500s9.500-6 9.500-6M6 14l-2 3M12 15.500V19M18 14l2 3', pin: 'M12 4.500l7.500 7.500-7.500 7.500L4.500 12z', text: 'M5 7.500V5h14v2.500M12 5v14M9 19h6', group: 'M3.500 18.500v-13h6l2 2.500h9v10.500z', frame: 'M4.500 4.500h15v15h-15z', parts: 'M12 3.500L21 8l-9 4.500L3 8zM3.500 12.500L12 17l8.500-4.500M3.500 16.500L12 21l8.500-4.500' };
const ic = n => `<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="${PEN[n]}"/></svg>`;
const ib = (act, pen, label, o = {}, cls = '', off = false) => `<button type="button" data-act="${act}"${data(o)} class="ib${cls ? ' ' + cls : ''}" title="${label}" aria-label="${label}"${off ? ' disabled' : ''}>${ic(pen)}</button>`; // only the pictogram; the label shows up when pointing at it
const bi = (act, pen, text, o = {}, cls = '', off = false) => button(act, ic(pen) + text, o, cls, off);
const rim = '<svg class="rim" viewBox="0 0 175.2 96" preserveAspectRatio="none" aria-hidden="true"><use href="#cell-line"/></svg>'; // a channel's outline
const same = (a, b) => ['n', 'O', 'kind', 'step', 'F', 'E'].every(k => a[k] === b[k]) && !a.draft === !b.draft;
const choice = (act, title, text, o = {}, pic = '') => `<button type="button" class="choice" data-act="${act}"${data(o)}>${pic ? `<i class="${pic}"></i>` : ''}<span><b>${title}</b>${text ? `<small>${text}</small>` : ''}</span></button>`;
const radio = (name, value, on, title, text, inside = '', icon = '') => `<div class="pick${on ? ' on' : ''}"><label><input type="radio" name="${name}" data-in="${name}" value="${value}"${on ? ' checked' : ''}>${icon}<span><b>${title}</b>${text ? `<small>${text}</small>` : ''}</span></label>${on && inside ? `<div class="inside">${inside}</div>` : ''}</div>`;
const field = (name, label, value, o = '') => `<label class="line"><span>${label}</span><input type="text" data-in="${name}" value="${esc(value)}" spellcheck="false" autocomplete="off" ${o}></label>`;
const code = s => `<code>${esc(s)}</code>`, PARTS = ['names', 'icon', 'banner', 'sound', 'start', 'id'];
const SIG = () => ({ ok: t`Nintendo original`, fake: t`self-signed`, bad: t`invalid`, unknown: t`cannot be checked` });

class UI {
  constructor(stage) {
    this.stage = stage; this.items = []; this.draft = null; this.many = null; this.view = { n: 'home' }; this.held = this.late = false; this.pick = null; this.loopS = null;
    this.trail = [this.view]; this.pos = 0; this.run = Math.random(); // where somebody has been; the browser's back and forward buttons and those of the mouse walk along it
    history.replaceState({ run: this.run, pos: 0 }, ''); addEventListener('popstate', e => this.walk(e.state));
    this.studio = new W.Studio(this); W.clipKeys({ copy: () => !!this.chosenPicture() && (this.copyPicture(this.chosenPicture()), true), paste: f => this.pastePicture(f) }); this.large = 'banner'; // which of the two is shown large next to the text
    this.loop = new W.Loop({ stage, live: () => this.view.n === 'part' && this.view.kind === 'sound' && this.loopS?.O === this.of ? { O: this.of, S: this.loopS } : null, set: () => { clearTimeout(this.loopT); this.loopT = setTimeout(() => this.keepLoop(), 600); } });
    this.parts = new W.Parts({ open: async (n, f) => this.strip(await this.read(n, f)), swap: (a, b) => this.swap(a, b), say: stage.say, lang: stage.lang, items: () => this.items, redraw: () => this.redraw() });
    const panel = $('panel'); for (const e of [panel, $('list')]) e.addEventListener('click', e => this.click(e)); panel.addEventListener('change', e => this.change(e)); panel.addEventListener('input', e => this.typed(e)); panel.addEventListener('submit', e => e.preventDefault()); panel.addEventListener('contextmenu', e => this.pictureMenu(e));
    panel.addEventListener('keydown', e => { if (e.key === 'Enter' && e.target.matches('input[type=text], input[type=number]')) e.target.blur(); });
    // Leaving a text field redraws the page. A button that is being pressed must not vanish because of that
    panel.addEventListener('pointerdown', e => { this.held = true; if (e.target.dataset?.wave) this.loop.down(e); }); panel.addEventListener('pointermove', e => { if (e.target.dataset?.wave) this.loop.hover(e); }); addEventListener('resize', () => { this.loop.paint(); this.fill(); }); for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => setTimeout(() => { this.held = false; if (this.late) this.redraw(); }));
    W.sortable($('list'), { busy: on => { this.held = on; }, done: (from, to) => this.move(from, to) });
    $('wads').onchange = e => this.chosen(e, f => this.received(f)); $('dir').onchange = e => this.chosen(e, f => this.received(f)); $('game').onchange = e => this.chosen(e, f => this.chooseGame(f)); $('looks').onchange = e => this.chosen(e, f => this.chooseLook(f)); $('games').onchange = e => this.chosen(e, f => this.addGames(f));
  }
  chosen(e, then) { const f = [...e.target.files]; e.target.value = ''; if (f.length) Promise.resolve(then(f)).catch(x => this.fail(x)); }
  fail(x) { console.error(x); this.wait(''); this.stage.say(t`That did not work: ${x.message}`, 7000); this.redraw(); }

  // ---------- files ----------
  async read(name, file) { const O = await W.openWad(new Uint8Array(await file.arrayBuffer()), name, W.keys); W.check(O, this.stage.set()); O.src = file; O.from = name + O.id; return O; }
  strip(O) { for (const c of O.contents ?? []) { delete c.data; delete c.enc; } if (O.tikId) O.sigs = [O.tikSig, O.tmdSig]; delete O.tik; delete O.tmd; return O; } // only what the display needs; src leads back to the complete file
  async wait(text) { this.busy = text; this.redraw(); if (text) await new Promise(r => setTimeout(r)); }
  async openGame(f, all) { const more = all.filter(x => W.isGamePart(x.name) && stem(x.name) === stem(f.name)).sort((a, b) => lower(a.name) < lower(b.name) ? -1 : 1), G = await W.openGame(more.length ? new Blob([f, ...more]) : f); return { ...G, file: f.name, form: f.name.split('.').at(-1).toUpperCase() }; }
  gameLook(G) { return this.parts.look(G.file, G.banner, { discTitle: G.title, gameFile: true }); }
  gameFacts(G) { return [G.id, W.REGNAME[W.gameRegion(G.id)], G.form].filter(Boolean).map(esc).join(' · '); }

  // Files that were dropped or chosen: channels are opened at once, for everything else the page says what it is and asks what to do with it
  async received(files, at) { if (this.studio.live && files.length && files.every(f => this.studio.takes(f))) return this.studio.dropped(files, at);
    let back = this.view; while (back.back && (['found', 'pieces'].includes(back.n) || back.back.n === 'found')) back = back.back; // where somebody was before any files came
    const F = { games: [], wads: [], sounds: [], pictures: [], pieces: [], bad: [] }; let i = 0; const list = files.filter(f => !W.isGamePart(f.name) && !/^(desktop\.ini|thumbs\.db|\.ds_store)$/i.test(f.name));
    try {
      for (const f of list) {
        await this.wait(t`Reading ${++i} of ${list.length}: ${f.name}`);
        try {
          if (W.isGame(f.name)) F.games.push(await this.openGame(f, files)); else if (WADS.test(f.name)) F.wads.push(this.strip(await this.read(f.name, f))); else if (PICTURES.test(f.name)) F.pictures.push(f); else if (SOUNDS.test(f.name)) F.sounds.push(f);
          else { const P = /\.bin$/i.test(f.name) && this.parts.partFile(new Uint8Array(await f.arrayBuffer())); if (!P) throw new Error(t`This page has no use for this kind of file.`); F.pieces.push({ ...P, from: f.name }); }
        } catch (e) { F.bad.push([f.name, e.message]); }
      }
    } finally { this.busy = ''; }
    const good = F.wads.filter(O => this.parts.can(O)); F.wads = F.wads.filter(O => !good.includes(O)); const rest = Object.values(F).some(L => L.length) || !good.length, stay = rest || !['home', 'list', 'edit'].includes(back.n);
    if (!good.length) return this.go({ n: 'found', F, back }); if (stay) this.view = back; const now = this.addItems(good, !stay); if (rest) this.go({ n: 'found', F, back: this.view }); else if (stay && back !== this.trail[this.pos]) this.go(back); if (stay) this.stage.say(good.length === 1 ? t`“${W.title(now[0], this.stage.lang())}” is open now.` : t`${good.length} channels are open now.`);
  }
  addItems(list, go = true) { // a channel that is open already takes the new file, unless there is unsaved work in it
    const now = list.map(O => { const old = this.items.find(x => x.from === O.from); if (!old) this.items.push(O); else if (old !== O && (old.changed && !old.saved || this.studio.dirty && this.studio.S.O === old)) { this.stage.drop(O); return old; } else if (old !== O) this.swap(old, O); return O; }); this.recheck(!go);
    if (go) this.go(now.length === 1 ? { n: 'channel', O: now[0] } : { n: 'list' }); return now;
  }
  move(from, to) { // another place for an open channel; “Paste” remembers its targets by number
    const old = [...this.items]; this.items.splice(to, 0, ...this.items.splice(from, 1)); for (const V of new Set([this.view, ...this.trail])) if (V?.on) V.on = new Set([...V.on].map(k => k === 'draft' ? k : 'i' + this.items.indexOf(old[k.slice(1)]))); this.listNow = null; this.redraw();
  }
  recheck(draw = true) { for (const O of [...this.items, this.draft?.look, this.draft?.final]) if (O) W.check(O, this.stage.set(), this.items); if (draw) this.redraw(); }

  // ---------- going from view to view ----------
  get of() { const V = this.view, D = this.draft; return V.draft || V.n === 'new' ? D && (D.step > 3 ? D.final : D.look) : V.O; } // the channel this view is about
  shown() { return [...this.items, this.draft?.look, this.draft?.final].filter(Boolean); }
  iconOf(c) { const k = c.dataset.icon, D = this.draft; return k === 'now' ? this.of : k === 'draft' ? D?.final ?? D?.look : this.items[k]; }
  go(view, over = false) {
    if (view.n === 'new') { if (!this.draft) this.fresh(); view.step = this.draft.step; } this.flush(); over ||= same(view, this.view); if (!over) this.trail.length = ++this.pos; this.trail[this.pos] = view; history[over ? 'replaceState' : 'pushState']({ run: this.run, pos: this.pos }, ''); this.show(view);
  }
  walk(state) { // the browser went back or forward
    this.flush(); this.pos = state?.run === this.run ? state.pos : 0; let V = this.trail[this.pos] ?? { n: 'home' }; const D = this.draft, gone = V.n === 'new' || V.draft ? !D || V.draft && !D.look : V.n === 'list' ? !this.items.length : ['channel', 'part', 'layers'].includes(V.n) && !this.items.includes(V.O);
    if (gone) V = this.trail[this.pos] = { n: this.items.length ? 'list' : 'home' }; if (V.n === 'new') V.step = D.step = this.reach(V.step) ? V.step : 1; this.show(V);
  }
  show(view) {
    this.stage.stop(); this.view = view; this.pick = null; if (view.n === 'part' && ['icon', 'banner'].includes(view.kind)) view.large ??= view.kind; this.busy = ''; const D = this.draft, step = view.n === 'new' ? D.step : 0;
    if (step >= 4 && !D.final && !D.error) this.build().catch(e => { D.error = e.message; this.redraw(); });
    this.redraw(); $('side').scrollTop = 0; if (matchMedia('(max-width: 900px)').matches) scrollTo(0, 0); $('list').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' }); const h = $('side').querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
  }
  // One level up from a view, or null on the start page
  up(V) {
    const D = this.draft; return V.back ?? (V.n === 'home' ? null : V.n === 'layers' ? { n: 'part', kind: V.kind, O: V.O, draft: V.draft } : V.draft ? { n: 'new', step: D?.step ?? 1 } : V.n === 'new' && V.step > 1 ? { n: 'new', step: V.step - 1 } : ['part', 'check', 'saved'].includes(V.n) ? { n: 'channel', O: V.O } : V.n === 'channel' && this.items.length > 1 ? { n: 'list' } : { n: 'home' });
  }
  back() { const V = this.up(this.view); if (V) this.goUp(V); }
  goUp(up) { // if that is where somebody came from, it is the same as the browser's back button
    const N = globalThis.navigation, before = N?.entries?.()[N.currentEntry?.index - 1], leaves = N?.entries && !before?.sameDocument; // browsers keep 50 entries and may have dropped ours; never leave the page here
    if (this.pos && !leaves && same(this.trail[this.pos - 1], up)) return history.back(); if (up.n === 'new' && this.draft) this.draft.step = up.step; this.go(up);
  }
  // The way from the start page to here. New files do not belong to the channel that was open when they came, only “Back” leads there.
  // The steps of a new channel count as one place, they have their own bar
  path() { const L = []; for (let V = this.view; V && L.length < 12; V = V.n === 'found' ? { n: 'home' } : this.up(V)) if (V.n !== 'new' || L[0]?.n !== 'new') L.unshift(V); return L; }
  crumb(V) {
    return { home: () => t`Start page`, found: () => t`Files`, pieces: () => t`Copy parts`, new: () => t`New channel`, edit: () => t`Edit`, list: () => t`Channels`, channel: () => esc(W.title(V.O, this.stage.lang())), part: () => W.partName(V.kind), check: () => t`Details`, layers: () => t`Elements and movement`, saved: () => t`Saved`, paste: () => t`Paste`, several: () => t`Several channels at once` }[V.n]();
  }
  swap(old, now) {
    this.studio.swapped(old, now); const D = this.draft; if (D?.look === old) { D.look = now; this.touch(); } const k = this.items.indexOf(old); if (k >= 0) this.items[k] = now; for (const V of this.trail) for (let x = V; x; x = x.back) if (x.O === old) x.O = now; W.check(now, this.stage.set(), this.items);
    this.stage.swap(old, now); this.redraw();
  }
  // Back and forward through the changes of a channel. Every changed channel knows the one before it (prev); going back leaves the way forward (next)
  history(O) { return O.prev || O.next ? ib('undo', 'undo', t`Undo`, {}, '', !O.prev) + ib('redo', 'redo', t`Redo`, {}, '', !O.next) : ''; }
  async step(act) { try { await this.keepLoop(true); $('acts').querySelector(`[data-act=${act}]`)?.click(); } catch (x) { this.fail(x); } } // from the keyboard
  turn(O, to) { if (!to) return; const back = to === O.prev, what = this.differs(O, to); if (back) to.next = O; this.swap(O, to); this.stage.say(back ? t`Undone: ${what}` : t`Done again: ${what}`); }
  differs(a, b) { // the names of the parts that are not the same in two versions of a channel
    const f = { names: O => JSON.stringify(O.banner.names), icon: O => W.hex(O.banner.parts.icon.raw.subarray(0, 32)), banner: O => W.hex(O.banner.parts.banner.raw.subarray(0, 32)), sound: O => W.hex(O.banner.parts.sound.raw?.subarray(0, 32) ?? new Uint8Array()), start: O => (O.contents ?? []).filter(c => c.index).map(c => c.sha).join(), id: O => O.kind + O.code };
    return Object.keys(f).filter(k => { try { return f[k](a) !== f[k](b); } catch { return false; } }).map(k => W.partName(k)).concat(a.region !== b.region ? t`Region` : []).join(', ') || t`Signature`;
  }
  // Changed music is worked into the channel shortly after the last movement
  flush() { for (const [on, keep] of [[this.loopS?.dirty, 'keepLoop'], [this.studio.dirty, 'keepStudio']]) if (on) this[keep](true).catch(x => this.fail(x)); }
  async keepStudio() { // everything done inside an icon or banner goes into the channel in one step
    while (this.parts.busy) await new Promise(r => setTimeout(r, 40)); await this.studio.keep((O, kind, data, state) => this.parts.edit(O, { parts: { [kind]: data }, inner: { [kind]: state } }));
  }
  async keepLoop(now) {
    clearTimeout(this.loopT); const S = this.loopS; if (!S?.dirty) return; if (!now && (this.held || this.parts.busy)) { this.loopT = setTimeout(() => this.keepLoop(), 300); return; }
    while (this.parts.busy) await new Promise(r => setTimeout(r, 40)); S.dirty = false; try { await this.parts.setMusic(S.O, S); } catch (x) { this.fail(x); }
  }
  unsaved() { return this.studio.dirty || this.items.some(O => O.changed && !O.saved) || !!this.draft?.look && !this.draft.saved; }

  // ---------- drawing ----------
  redraw() { // drawn anew after every change; the focus and half-typed text stay
    if (this.held) { this.late = true; return; } this.late = false; const key = e => ['in', 'act', 'part', 'name', 'k', 'clip'].map(k => e.dataset?.[k] ?? '').join('|') + (['radio', 'checkbox'].includes(e.type) ? e.value : ''), a = document.activeElement, k = $('panel').contains(a) && !a.closest('.editor') && key(a), typed = a?.type === 'text' && a.value !== a.defaultValue ? a.value : null, side = $('side'), top = side.scrollTop, V = this.view;
    const P = this.busy ? null : this.screenOf(V); if (P) this.stage.load(P); const [html, left = '', right = ''] = this.busy ? [`<div class="empty"><h1>${t`One moment`}</h1><p>${esc(this.busy)}</p></div>`] : this[V.n](V), inside = V.n === 'layers' && !this.busy; if (inside) this.studio.mount(side, this.of, V.kind); else { this.studio.unmount(); side.innerHTML = P ? `<div class="two${V.n === 'new' && this.draft.step === 4 ? ' big' : ''}"><div>${html}</div><aside>${this.screen(P)}</aside></div>` : `<div class="col">${html}</div>`; } this.acts(left, right); const way = this.busy ? [] : this.path(); $('path').hidden = way.length < 2; $('path').innerHTML = way.map((x, i) => `<li>${i === way.length - 1 ? `<span aria-current="page">${this.crumb(x)}</span>` : i ? `<button type="button" data-act="crumb" data-k="${i}">${this.crumb(x)}</button>` : ib('crumb', 'home', this.crumb(x), { k: 0 })}</li>`).join(''); this.listed(); this.stage.mount(side.querySelector('[data-tv]'), P); this.stage.icons(side.querySelectorAll('canvas[data-icon]')); this.loop.paint(); side.scrollTop = top;
    const step = V.n === 'new' && !this.busy ? this.draft.step : 0, names = [t`Game`, t`Loader`, t`Look`, t`Preview`, t`Save`]; $('steps').hidden = !step;
    if (step) $('steps').innerHTML = names.map((n, i) => `<li class="${i + 1 < step ? 'done' : i + 1 === step ? 'on' : ''}"><button type="button" data-act="step" data-k="${i + 1}"${i + 1 === step ? ' aria-current="step"' : ''}${this.reach(i + 1) ? '' : ' disabled'}><i>${i + 1}</i>${n}</button></li>`).join('');
    const shelf = this.parts.clip.length && !this.busy && (['channel', 'part', 'list'].includes(V.n) || step === 3); $('shelf').hidden = !shelf; if (shelf) $('shelf').innerHTML = `<b>${t`Clipboard`}</b><ul>${this.parts.clip.map((E, i) => `<li><button type="button" data-act="clip" data-clip="${i}" title="${esc(E.from)}">${E.thumb ? `<img src="${E.thumb}" alt="">` : `<i class="${E.kind}"></i>`}<span><em>${W.partName(E.kind)}</em>${esc(E.from)}</span></button><button type="button" class="x" data-act="unclip" data-clip="${i}" aria-label="${t`Remove`}" title="${t`Remove`}"></button></li>`).join('')}</ul>`;
    if (k && k !== '|||||') { const n = [...$('panel').querySelectorAll('button,input,select')].find(e => key(e) === k); if (n && n !== document.activeElement) { n.focus({ preventScroll: true }); if (typed !== null) n.value = typed; } }
  }
  acts(left, right) { const h = left + right ? `<div>${left}</div><div>${right}</div>` : ''; if (this.actsNow !== h) $('acts').innerHTML = this.actsNow = h; }

  screenOf(V) { const O = ['channel', 'part', 'check'].includes(V.n) || V.n === 'new' && this.draft.step > 2 ? V.n === 'new' && this.draft.step > 3 ? this.draft.final : this.of : null; return O?.banner?.parts?.banner ? O : null; } // the channel whose banner is shown next to the text
  // Banner and icon, one large and one small; a click on the small one swaps them
  big() { return this.view.large ?? this.large; }
  screen(O) {
    const on = this.stage.playing(), icon = `<span class="pic"><canvas data-icon="now"></canvas>${rim}</span>`, tv = `<span class="tv" data-tv><svg class="rim" viewBox="0 0 1 1" preserveAspectRatio="none" aria-hidden="true"><use href="#tube-line"/></svg></span>`, small = this.big() === 'icon', flip = small ? t`Show the banner large` : t`Show the icon large`;
    return `<div class="show">${small ? icon : tv}</div><div class="under"><button type="button" class="flip" data-act="flip" title="${flip}" aria-label="${flip}">${small ? tv : icon}<b>${W.partName(small ? 'banner' : 'icon')}</b></button><div><b>${esc(W.title(O, this.stage.lang()))}</b><small>${small ? t`This is the icon in the Wii Menu.` : t`This is the banner after clicking the channel.`}</small><div>${ib('restart', 'again', t`Play the animation from the start`)}${O.sound && this.view.kind !== 'sound' ? `<button type="button" class="play" data-act="play" title="${on ? t`Stop` : t`Play music`}" aria-label="${on ? t`Stop` : t`Play music`}"><i${on ? ' class="stop"' : ''}></i></button>` : ''}</div></div></div>`;
  }
  // Every open channel, one or two in a row; the one somebody is working on has a blue frame
  listed() {
    const D = this.draft, V = this.view, now = this.of ?? (V.back && this.context(V.back)), lang = this.stage.lang(), draft = V.n === 'new' || !!V.draft, nav = $('list'), cell = (act, k, icon, O, on, small) => `<li><button type="button" class="cell" data-act="${act}"${k === null ? '' : ` data-k="${k}"`}${on ? ' aria-current="true"' : ''}><span class="pic">${O?.banner?.parts?.icon ? `<canvas data-icon="${icon}"></canvas>` : ic('plus')}${rim}${O && O.level && O.level !== 'ok' ? `<s class="${O.level}" title="${esc(O.checks[0].title)}"></s>` : ''}</span><b>${esc(O ? W.label(O, lang) : t`New channel`)}</b><small>${small}</small></button></li>`;
    const begun = D && (D.look || draft), html = `<div class="bar"><b>${t`Channels`}</b>${ib('new', 'plus', t`Create a new channel`)}${ib('open-wads', 'open', t`Open WAD`)}${this.items.length ? ib('list', 'list', t`All channels`) : ''}</div><ul>${begun ? cell(draft ? 'step' : 'resume', draft ? D.step : null, 'draft', D.look, draft, D.saved ? t`saved` : t`step ${D.step} of 5`) : ''}${this.items.map((O, i) => cell('item', i, i, O, O === now, O.changed && !O.saved ? t`not saved yet` : esc(O.kind === 'wad' ? O.code : t`Banner file`))).join('')}</ul>`;
    nav.classList.toggle('none', !begun && !this.items.length); if (this.listNow !== html) nav.innerHTML = this.listNow = html; this.fill(); this.stage.icons(nav.querySelectorAll('canvas'));
  }

  // Unused places, as many as fit into the window
  fill() {
    const ul = $('list').querySelector('ul'); if (!ul) return; const n = ul.querySelectorAll('.cell').length, cols = getComputedStyle(ul).gridTemplateColumns.split(' ').length, strip = matchMedia('(max-width: 900px)').matches, first = ul.querySelector('.cell'), line = 12, w = (ul.clientWidth - 28 - 10 * (cols - 1)) / cols, low = (w - 12) * 96 / (this.stage.wide() ? 175 : 128) + 12 + line, used = Math.ceil(n / cols), high = first ? first.offsetHeight + line : 0;
    const want = strip ? Math.max(0, 3 - n) : used * cols - n + cols * Math.max(0, Math.floor((ul.clientHeight - 24 - used * high) / low)), old = ul.querySelectorAll('.free'); for (let i = old.length; i > want; i--) old[i - 1].remove(); for (let i = old.length; i < want; i++) ul.insertAdjacentHTML('beforeend', `<li class="free" aria-hidden="true"><span class="pic"><canvas data-snow="${i}"></canvas>${rim}</span></li>`);
  }

  // ----- start page -----
  home() {
    const D = this.draft, n = this.items.length; return [`<h1>${t`What would you like to do?`}</h1><p class="soft">${t`You can drop files anywhere into this window. Everything stays in your browser, nothing is uploaded.`}</p><div class="choices">${choice('new', t`Create a new channel`, t`From a Wii game, a game ID, Retro Rewind or another app`, {}, 'add')}${choice('edit', t`Edit an existing channel`, t`Open a WAD and change its name, pictures, music or start program. WiiWare works too.`, {}, 'pen')}</div>
      ${D?.look || n ? `<h2>${t`Go on with`}</h2><div class="choices small">${D?.look ? choice('resume', esc(W.label(D.look, this.stage.lang())), D.saved ? t`new channel, saved` : t`new channel, step ${D.step} of 5`) : ''}${n ? choice('list', t`Channels`, esc(this.items.slice(0, 3).map(O => W.label(O, this.stage.lang())).join(', ')) + (n > 3 ? ' …' : '')) : ''}</div>` : ''}
      <h2>${t`Several games`}</h2><div class="choices small">${choice('several', t`Several channels at once`, t`One loader for all of them, saved as one ZIP`)}</div>
      <p class="beta"><b>Beta</b> ${t`The channels were tested in the Dolphin emulator, not on a real Wii yet. Install them only with a BootMii backup.`}</p>`];
  }

  // ----- recognised files -----
  found({ F, back }) {
    const all = [...F.games, ...F.wads, ...F.sounds, ...F.pictures, ...F.pieces], one = all.length === 1 && !F.bad.length, X = this.context(back), out = [], lookFor = back?.n === 'new' && this.draft?.step === 1 && this.draft.from && this.draft.from !== 'game';
    const group = (list, name, names, body) => { if (list.length) out.push(`<section class="group">${one ? '' : `<h2>${list.length > 1 ? `${list.length} ${names}` : name}</h2>`}${body}</section>`); }, rows = (list, act, title, small) => `<ul class="rows">${list.map((x, i) => `<li><button type="button" data-act="${act}" data-k="${i}"><span>${esc(title(x))}</span><small>${small(x)}</small></button></li>`).join('')}</ul>`;
    const lang = this.stage.lang(), G = F.games[0], O = F.wads[0], lost = this.draft?.look && !this.draft.saved ? `<p class="soft note">${t`This replaces the new channel you have begun (${esc(W.label(this.draft.look, lang))}).`}</p>` : '';
    group(F.games, t`Wii game`, t`Wii games`, F.games.length === 1 ? `<p class="fact"><b>${esc(G.title)}</b><small>${this.gameFacts(G)}</small></p><div class="choices small">${lookFor ? choice('found-look', t`Use its look for the new channel`, t`Icon, banner and music come from this game`, { k: 0, of: 'games' }) : ''}${choice('found-game', t`Create a channel from it`, t`Step by step, nothing is saved yet`, { k: 0 })}${lookFor ? '' : choice('pieces', t`Use only icon, banner or music`, t`Copy single parts for another channel`, { k: 0, of: 'games' })}</div>${lookFor ? '' : lost}`
      : `<div class="choices small">${choice('found-many', t`Create channels from all ${F.games.length}`, t`You choose one loader for all of them`)}</div><p class="soft note">${t`Or choose only one of them:`}</p>${rows(F.games, 'found-game', x => x.title, x => this.gameFacts(x))}`);
    group(F.wads, t`Channel`, t`channels`, F.wads.length === 1 ? `<p class="fact"><b>${esc(O.banner ? W.title(O, lang) : O.file)}</b><small>${esc([O.kind === 'wad' ? 'WAD' : t`Banner file`, O.kind === 'wad' && O.code, O.banner && this.startLine(O)].filter(Boolean).join(' · '))}</small></p>${O.level !== 'ok' ? `<p class="${O.level} note"><b>${esc(O.checks[0].title)}</b></p>` : ''}<div class="choices small">${choice('found-check', t`Show what was found`, t`This file cannot be changed.`, { k: 0 })}</div>`
      : `<p class="soft note">${t`These files cannot be changed.`}</p>${rows(F.wads, 'found-check', x => x.banner ? W.title(x, lang) : x.file, x => esc(x.level === 'ok' ? x.file : x.checks[0].title))}`);
    const into = (list, k) => `<div class="choices small">${X && list.length === 1 ? choice('found-into', k === 'pictures' ? t`Use it in “${esc(W.label(X, lang))}”` : t`Replace ${W.partName(k === 'sounds' ? 'sound' : F.pieces[0].kind)} of “${esc(W.label(X, lang))}”`, k === 'pictures' ? t`Next you choose which picture it replaces` : '', { of: k }) : ''}${choice('found-clip', t`Put it on the clipboard`, t`To paste it into one or several channels`, { of: k })}</div>`, names = list => `<p class="fact">${list.map(x => `<b>${esc(x.name ?? x.from)}</b>`).join('')}</p>`;
    group(F.sounds, t`Music`, t`pieces of music`, names(F.sounds) + `<p class="soft note">${t`A channel plays at most ${W.MUSIC_MAX} seconds. Which part of a longer piece that is, can be chosen afterwards.`}</p>` + into(F.sounds, 'sounds')); group(F.pictures, t`Picture`, t`pictures`, names(F.pictures) + into(F.pictures, 'pictures')); group(F.pieces, t`Part of a channel`, t`parts of channels`, names(F.pieces) + into(F.pieces, 'pieces'));
    if (F.bad.length) out.push(`<section class="group"><h2>${t`Not usable`}</h2>${F.bad.slice(0, 20).map(([n, why]) => `<p class="fact"><b>${esc(n)}</b><small>${esc(why)}</small></p>`).join('')}${F.bad.length > 20 ? `<p class="soft">${t`and ${F.bad.length - 20} more`}</p>` : ''}</section>`);
    const what = F.games.length ? t`Wii game` : F.wads.length ? O.kind !== 'wad' ? t`Banner file` : !O.banner ? t`WAD without a channel` : O.launch ? t`Channel that starts a loader or app` : t`Channel with its own program` : F.sounds.length ? t`Music` : F.pictures.length ? t`Picture` : t`Part of a channel`;
    return [all.length + F.bad.length === 0 ? `<h1>${t`Nothing found`}</h1><p class="soft">${t`There are no files for this page in it.`}</p>` : `<h1>${one ? t`Recognised: ${what}` : all.length ? t`What should happen with these files?` : t`This cannot be used`}</h1>${all.length ? `<p class="soft">${t`Nothing has been changed yet.`}</p>` : ''}${out.join('')}`, ib('back', 'back', t`Back`)];
  }
  context(V) { return V?.n === 'new' ? this.draft?.step === 3 ? this.draft.look : null : V?.draft ? this.draft?.look : ['channel', 'part', 'check', 'layers'].includes(V?.n) ? V.O : null; } // the channel somebody was working on
  pieces({ O }) {
    const B = O.banner, row = (k, text) => `<li class="piece">${this.pic(O, k)}<span><b>${W.partName(k)}</b><small>${text}</small></span>${ib('copy', 'copy', t`Copy`, { part: k })}</li>`;
    return [`<h1>${t`Copy parts`}</h1><p class="soft">${t`From “${esc(W.title(O, this.stage.lang()))}”. What you copy waits on the clipboard until you paste it into another channel.`}</p><ul class="bricks">${row('names', esc(W.title(O, this.stage.lang())))}${B.parts.icon.files ? row('icon', this.about(O, 'icon')) : ''}${B.parts.banner.files ? row('banner', this.about(O, 'banner')) : ''}${O.sound ? row('sound', this.about(O, 'sound')) : ''}${O.launch && O.kind === 'wad' ? row('start', esc(this.startLine(O))) : ''}${row('look', t`Name, icon, banner and music together`)}</ul>${this.parts.clip.length ? `<p class="soft note">${t`On the clipboard: ${esc(this.parts.clip.map(E => W.partName(E.kind)).join(', '))}`}</p>` : ''}`, ib('back', 'back', t`Back`), button('pieces-done', t`Done`, {}, 'main')];
  }

  // ----- a new channel, step by step -----
  fresh() { for (const O of [this.draft?.look, this.draft?.final]) if (O && !this.items.includes(O)) this.stage.drop(O); this.draft = { step: 1, from: null, rewind: 'launcher', region: 'EU', id: '', path: '', args: '', sd: false, kind: this.stage.store.get('loader', '') || null, game: null, look: null, chan: null, final: null, saved: false }; }
  touch() { const D = this.draft; if (D) { if (D.final) this.stage.drop(D.final); D.final = D.error = null; D.saved = false; } }
  begin(D = this.draft) { // what the channel starts, or null while something is missing
    const kind = W.LOADERS[D.kind] && D.kind !== 'app' ? D.kind : null, game = D.from === 'game' ? D.game?.id : D.from === 'id' ? this.parts.cleanGame(D.id) : D.from === 'rewind' && D.rewind === 'patched' ? W.REWIND.ids[D.region] : null;
    if (D.from === 'rewind' && D.rewind === 'launcher') return { kind: 'app', path: W.REWIND.path, args: [] }; if (D.from === 'app') { const path = this.parts.cleanPath(D.path); return path && { kind: 'app', path, args: D.args.trim().split(/\s+/).filter(Boolean) }; } return game ? { kind, game, args: W.diskArgs(kind, D.sd) } : null;
  }
  reach(n) { const D = this.draft, S = this.begin(); return n === 1 || !!S && !!D.look && (n === 2 || !!S.kind); }
  async build() { // the finished WAD for the preview and the last step
    const D = this.draft, S = this.begin(), look = D.look; this.building = D; const N = await this.parts.finish(look, S, D.chan ?? undefined); if (this.draft !== D || D.look !== look) return; W.check(N, this.stage.set(), this.items); D.final = N; D.chan ??= N.code;
    if (this.view.n !== 'new' || D.step < 4) return; this.redraw();
  }
  new() {
    const D = this.draft, S = this.begin(), lang = this.stage.lang(), next = off => button('step', t`Next` + ic('next'), { k: D.step + 1 }, 'main', off), back = ib('back', 'back', t`Back`);
    if (D.step === 1) return [`<h1>${t`What should the channel start?`}</h1>${this.sources(D)}`, back, next(!this.reach(2))];
    if (D.step === 2) return [this.loaderStep(D, S), back, next(!this.reach(3))];
    if (D.step === 3) return [`<h1>${t`How should it look?`}</h1><p class="soft">${t`Everything is filled in already. Change what you like, or just go on.`}</p>${this.nameField(D.look, true)}<ul class="bricks">${['icon', 'banner', 'sound'].map(k => this.brick(D.look, k)).join('')}</ul>`, back + this.history(D.look), next(false)];
    if (D.error) return [`<h1>${t`This did not work`}</h1><p>${esc(D.error)}</p>`, back]; const O = D.final; if (!O) return [`<div class="empty"><h1>${t`One moment`}</h1><p>${t`The channel is being put together.`}</p></div>`, back];
    if (D.step === 4) return [`<h1>${t`This is how it looks on the Wii`}</h1><p class="soft">${t`Icon and banner move as they do on the console. The arrow plays the music.`}</p>${this.verdict(O)}`, back, next(false)];
    const L = O.launch, bad = O.level === 'brick'; return [`<h1>${D.saved ? t`Saved` : t`Save the channel`}</h1>${D.saved ? `<p class="soft">${t`The file is in your download folder.`}</p>` : ''}<dl class="sum"><dt>${t`File`}</dt><dd>${esc(O.file)}</dd><dt>${t`Starts`}</dt><dd>${esc(this.startLine(O))}</dd></dl>${field('chan', t`Channel ID`, O.code, 'maxlength="4" autocapitalize="characters"')}<p class="soft hint">${t`Two channels with the same ID replace each other on the Wii.`}</p>
      ${bad ? `<div class="verdict brick">${t`Cannot be saved: brick risk`}</div><p>${esc(O.checks[0].title)}. ${esc(O.checks[0].text)}</p>` : ''}${this.guide([O])}${D.saved ? `<h2>${t`And now?`}</h2><div class="choices small">${choice('again', t`Create another channel`, '')}${choice('further', t`Edit this channel further`, '')}</div>` : ''}`, back, bi('save-new', 'save', D.saved ? t`Save again` : t`Save WAD`, {}, 'main', bad)];
  }
  sources(D) {
    const pickGame = D.game ? `<div class="card">${this.pic(D.look, 'icon')}<span><b>${esc(D.game.title)}</b><small>${this.gameFacts(D.game)}</small></span></div><div class="tools">${button('choose-game', t`Choose another game`)}</div>` : `<div class="tools">${button('choose-game', t`Choose game file`, {}, 'main')}</div><p class="soft">${t`ISO, WBFS or CISO. Only the banner is read, the game itself stays where it is.`}</p>`, bad = D.id && this.parts.cleanGame(D.id) === null, wrong = D.path && !this.parts.cleanPath(D.path), regions = Object.entries(W.REWIND.ids).map(([r, id]) => `<option value="${r}"${r === D.region ? ' selected' : ''}>${W.REGNAME[r]} (${id})</option>`).join('');
    return `<div class="picks">${radio('from', 'game', D.from === 'game', t`A Wii game`, t`You have the game as a file on this computer`, pickGame)}
      ${radio('from', 'id', D.from === 'id', t`A game by its ID`, t`For custom games, or if the file is not here`, field('id', t`Game ID`, D.id, 'maxlength="6" autocapitalize="characters"') + `<p class="error" data-error="id">${bad ? t`A game ID has 6 letters or digits, WiiWare has 4.` : ''}</p><p class="soft">${t`Custom games have their own ID, for example SMNE03. It is usually in the name of the game file. WiiWare in an emulated NAND has 4 characters.`}</p>` + this.lookFrom(D))}
      ${radio('from', 'rewind', D.from === 'rewind', 'Mario Kart Wii: Retro Rewind', t`There are two ways to play it`, `<div class="picks">${radio('rewind', 'launcher', D.rewind === 'launcher', t`With the official launcher`, t`Needs the Mario Kart Wii disc`, `<p class="soft">${t`The channel starts ${code('apps/RetroRewind/boot.dol')} on the SD card, the program from the Retro Rewind download.`}</p>`)}${radio('rewind', 'patched', D.rewind === 'patched', t`As a patched game`, t`Made with the team's ISO patcher, started through a loader`, `<label class="line"><span>${t`Version`}</span><select data-in="region">${regions}</select></label>`)}</div>` + this.lookFrom(D))}
      ${radio('from', 'app', D.from === 'app', t`Another app`, t`Any homebrew program on the SD card or a USB drive`, field('path', t`Path`, D.path, 'maxlength="126" placeholder="apps/nintendont/boot.dol"') + `<p class="error" data-error="path">${wrong ? t`The path has to end in .dol or .elf, for example apps/riivolution/boot.elf` : ''}</p>` + field('args', t`Arguments`, D.args, 'maxlength="240"') + `<p class="soft">${t`Most apps need no arguments. The Wii looks on the SD card first, then on USB; ${code('sd:/')} or ${code('usb:/')} in front of the path allows only one of them.`}</p>` + this.lookFrom(D))}</div>`;
  }
  lookFrom(D) { // without a game file the pictures have to come from somewhere else
    const list = this.items.filter(O => this.parts.can(O)).slice(0, 6), name = D.look && esc(W.label(D.look, this.stage.lang()));
    return `<h2>${t`Icon, banner and music`}</h2>${D.look ? `<div class="card">${this.pic(D.look, 'icon')}<span><b>${name}</b><small>${t`You can change every part in step 3.`}</small></span></div>` : `<p class="soft">${t`Take them from a game, a WAD or a banner file. You can change every part in step 3.`}</p>`}<div class="tools">${button('choose-look', D.look ? t`Choose another file` : t`Choose file`, {}, D.look ? '' : 'main')}${list.map(O => button('open-look', esc(W.label(O, this.stage.lang())), { k: this.items.indexOf(O) })).join('')}</div>`;
  }
  // USB Loader GX and Configurable USB Loader have to be told when the games are on the SD card
  disk(kind, sd) { const at = (v, text, on) => `<label${on ? ' class="on"' : ''}><input type="radio" name="disk" data-in="disk" value="${v}"${on ? ' checked' : ''}>${text}</label>`; return W.LOADERS[kind]?.sdArg ? `<div class="seg" role="radiogroup" aria-label="${t`The games are on`}"><span>${t`The games are on`}</span>${at('usb', t`USB drive`, !sd)}${at('sd', t`SD card`, sd)}</div>` : kind === 'wiiflow' ? `<p class="soft">${t`WiiFlow looks for the games on the drive chosen in its own settings.`}</p>` : ''; }
  loaderIcon(k) { return W.LOADERS[k]?.icon ? `<img class="hbc" src="${W.LOADERS[k].icon}" alt="" width="128" height="48">` : `<i class="hbc ${k}"></i>`; }
  loaderNeeds(k) { const L = W.LOADERS[k]; return `<p class="soft">${L.sd ? t`Has to be on the SD card:` : t`Has to be on the SD card or a USB drive:`} ${code(L.path)}</p>${L.also.length ? `<p class="soft">${t`It is also found in: ${L.also.map(code).join(', ')}`}</p>` : ''}`; }
  loaderCard(k, on, sd) { const L = W.LOADERS[k]; return radio('loader', k, on, L.name, L.about, this.disk(k, sd) + this.loaderNeeds(k), this.loaderIcon(k)); }
  loaders(kind, sd) { return `<div class="picks">${Object.keys(W.LOADERS).filter(k => k !== 'app').map(k => this.loaderCard(k, k === kind, sd)).join('')}</div>`; }
  loaderStep(D, S) {
    if (S.kind === 'app') { const rr = D.from === 'rewind'; return `<h1>${t`No loader needed`}</h1><p>${rr ? t`The Retro Rewind launcher starts the game by itself, from the disc.` : t`The channel starts the app directly.`}</p><h2>${rr || /^sd:/i.test(S.path) ? t`This has to be on the SD card` : t`This has to be on the drive`}</h2>${rr ? `<ul class="needs">${W.REWIND.folders.map(f => `<li>${code(f)}</li>`).join('')}</ul><p class="soft">${t`All of them are in the Retro Rewind download. The launcher only works from an SD card, and the Mario Kart Wii disc has to be in the drive.`}</p>` : `<ul class="needs"><li>${code(S.path)}</li></ul><p class="soft">${/^sd:/i.test(S.path) ? t`The channel only looks on the SD card.` : /^usb:/i.test(S.path) ? t`The channel only looks on the USB drive, not on the SD card.` : t`A USB drive works as well. The channel looks on the SD card first.`}</p>`}`; }
    return `<h1>${t`Which loader starts the game?`}</h1><p class="soft">${t`A loader is a homebrew program that plays games from a USB drive or SD card. The channel opens it and hands over ${esc(S.game)}. Choose the one you already use.`}</p>${this.loaders(S.kind, D.sd)}${this.cheats(S.game)}`;
  }
  cheats(id) { return W.isRewind(id) ? `<p class="beta"><b>${t`Good to know`}</b> ${t`Some loaders make the patched Retro Rewind stop with “Disable all cheat codes”, even if cheats are off. If that happens, use the official launcher instead.`}</p>` : ''; }
  // How to get the file onto the Wii
  guide(list) {
    const needs = new Set(list.map(O => O.launch).filter(Boolean).filter(L => !L.inside).map(L => L.app ?? W.LOADERS[W.loaderOf(L)]?.path).filter(Boolean)), rr = list.some(O => O.launch?.app === W.REWIND.path);
    return `<h2>${t`How to install it`}</h2><ol class="guide"><li>${t`Make a BootMii backup of the NAND if you do not have one yet. With it a Wii can be rescued even if something goes wrong.`}</li><li>${list.length > 1 ? t`Unpack the ZIP and copy the WADs into the folder ${code('wad')} on the SD card.` : t`Copy the WAD into the folder ${code('wad')} on the SD card.`}</li>${needs.size ? `<li>${t`Check that this is on the SD card or USB drive:`} ${[...needs].map(code).join(', ')}${rr ? `, ${W.REWIND.folders.slice(1).map(code).join(', ')}` : ''}</li>` : ''}<li>${t`Start a WAD manager in the Homebrew Channel, for example YAWM ModMii Edition, and install the WAD.`}</li><li>${t`Go back to the Wii Menu, the channel is there. Keep the WAD: the WAD manager can remove the channel with it again.`}</li></ol>`;
  }

  // ----- editing -----
  edit() { return [`<h1>${t`Edit an existing channel`}</h1><p class="soft">${t`Open a WAD or a banner file. Your file stays as it is, changes go into a new one.`}</p><div class="choices">${choice('open-wads', t`Open WAD`, t`One or several files (.wad, .bnr)`, {}, 'file')}${choice('open-dir', t`Open folder`, t`Everything in it is looked at first`, {}, 'folder')}</div>`, ib('back', 'back', t`Back`)]; }
  list() {
    const L = this.items, n = l => L.filter(O => O.level === l).length, sums = [n('brick') && t`${n('brick')} with brick risk`, n('bad') && t`${n('bad')} with problems`, n('same') && t`${n('same')} with the same ID as another`].filter(Boolean), rank = { brick: 0, bad: 1, same: 2, ok: 3 }, open = L.filter(O => O.changed && O.kind === 'wad' && !O.saved).length, made = L.filter(O => O.changed && O.kind === 'wad').length;
    return [`<h1>${t`Channels`}</h1><p class="soft">${sums.length ? sums.join(', ') : t`No problems found`}${open ? ` · ${t`${open} not saved yet`}` : ''}</p><ul class="rows">${L.map((O, i) => [O, i]).sort((a, b) => rank[a[0].level] - rank[b[0].level]).map(([O, i]) => `<li><button type="button" data-act="item" data-k="${i}"><s class="${O.level}"></s><span>${esc(W.title(O, this.stage.lang()))}</span><small>${esc([O.kind === 'wad' && O.code, this.startLine(O)].filter(Boolean).join(' · '))}</small>${O.level !== 'ok' ? `<small class="${O.level}">${esc(O.checks[0].title)}</small>` : O.changed && !O.saved ? `<small>${t`changed, not saved yet`}</small>` : ''}</button></li>`).join('')}</ul>`,
      ib('home', 'home', t`Start page`) + bi('open-wads', 'open', t`Open more`), made ? bi('save-all', 'save', made === 1 ? t`Save 1 WAD` : t`Save ${made} as ZIP`, {}, 'main') : ''];
  }
  channel({ O }) {
    const wad = O.kind === 'wad'; return [`<h1>${esc(W.title(O, this.stage.lang()))}</h1><button type="button" class="verdict ${O.level}" data-act="check">${this.word(O)}<em>${t`Details`}</em></button><ul class="bricks">${PARTS.filter(k => k !== 'id' || wad).map(k => this.brick(O, k)).join('')}</ul><div class="tools">${bi('copy', 'copy', t`Copy the whole look`, { part: 'look' })}${this.parts.find('look') ? bi('paste-part', 'paste', t`Paste the whole look`, { part: 'look' }, 'hot') : ''}${O.sigs?.includes('bad') && this.parts.can(O) ? button('sign', t`Sign again`) : ''}${bi('remove', 'close', t`Remove from list`)}</div>`,
      ib('back', 'back', t`Back`) + this.history(O), bi('save', 'save', wad ? t`Save WAD` : t`Save banner`, {}, 'main', !O.changed || O.level === 'brick')];
  }
  word(O) { return { brick: t`Brick risk: do not install`, bad: t`Problems found`, same: t`Another open channel has the same ID`, ok: t`No problems found` }[O.level]; }
  pic(O, k) { const kind = k === 'look' ? 'icon' : k, src = ['icon', 'banner'].includes(kind) && W.thumb(O.banner.parts[kind], kind, this.stage.lang()); return src ? `<img src="${src}" alt="">` : `<i class="${k}"></i>`; }
  about(O, k) { // one line about a part
    const P = O.banner.parts[k], s = O.sound; if (k === 'names') return esc(W.title(O, this.stage.lang())); if (k === 'start') return esc(this.startLine(O)); if (k === 'id') return esc(O.code) + (O.ios ? ` · IOS${O.ios}` : ''); if (k === 'sound') return s ? `${(s.samples / s.rate).toLocaleString(W.locale(), { maximumFractionDigits: 1 })} s, ${s.loop ? t`loops` : t`plays once`}` : t`No sound in the banner`;
    if (!P?.files) return esc(P?.error ?? t`missing`); const n = [...P.files.keys()].filter(x => x.endsWith('.tpl')).length; return (n === 1 ? t`1 picture` : t`${n} pictures`) + ([...P.files.keys()].some(x => x.endsWith('.brlan')) ? `, ${t`with animation`}` : '');
  }
  brick(O, k) { return `<li><button type="button" class="piece" data-act="part" data-part="${k}">${this.pic(O, k)}<span><b>${W.partName(k)}</b><small>${this.about(O, k)}</small></span></button></li>`; }
  startLine(O) { const L = O.launch, id = L?.game ?? L?.title; return !L ? O.kind === 'wad' ? t`own program, stays as it is` : t`starts nothing yet` : L.app ? `${L.loader} (${L.app})` : id ? `${L.loader} → ${id}` : L.loader; }
  startText(O) { const L = O.launch, id = L?.game ?? L?.title, near = id && O.code?.slice(1) === id.slice(1, 4).toUpperCase(); return !L ? t`Preview only. On the Wii the channel starts here.` : id ? t`Preview only. On the Wii, ${L.loader} would now start ${near ? W.title(O, this.stage.lang()) : id}.` : t`Preview only. On the Wii, ${L.loader} would now open.`; }

  nameField(O, short) { const names = Object.values(O.banner.names ?? {}).map(x => x.join(' ')), name = W.label(O, this.stage.lang()), other = this.view.n === 'new' || this.view.draft ? this.draft.from === 'rewind' ? 'Retro Rewind' : O.discTitle : O.discTitle, use = other && W.lines(other)[0]; return `${field('name', W.partName('names'), name, 'maxlength="20"')}<p class="error" data-error="name"></p>${!short && new Set(names).size > 1 ? `<p class="soft">${t`Has different names per language. A new name counts for all of them.`}</p>` : ''}${use && use !== name ? `<div class="tools">${button('disc', t`Use “${esc(use)}”`, { name: use })}</div>` : ''}`; }
  // One part on its own: look at it, replace, copy, paste, save
  part(V) {
    const O = this.of, k = V.kind, B = O.banner, E = this.parts.find(k), tools = (...more) => `<div class="tools">${more.join('')}${k === 'id' ? '' : ib('copy', 'copy', t`Copy`, { part: k })}${E ? ib('paste-part', 'paste', t`Paste “${esc(E.from)}”`, { part: k }, 'hot') : ''}</div>`, replace = () => bi('replace', 'swap', t`Replace`, { part: k }), save = () => ib('save-part', 'save', t`Save as file`, { part: k }); let body = '';
    if (k === 'names') body = `<p class="soft">${t`The Wii Menu shows it when you point at the channel, up to 20 characters.`}</p>${this.nameField(O)}${tools()}`;
    if (k === 'icon' || k === 'banner') {
      const P = B.parts[k], T = P?.files ? [...P.files.keys()].filter(n => n.endsWith('.tpl')) : [];
      body = `<p class="soft">${k === 'icon' ? t`The small picture in the Wii Menu.` : t`The large picture after clicking the channel.`} ${P?.files ? `${this.about(O, k)}, ${W.kb(P.data.length)}.` : esc(P?.error ?? t`missing`)}</p>${P?.files ? `<div class="choices small">${choice('layers', t`Elements and movement`, t`Place, size, colour and animation of every single element`, {}, 'parts')}</div>` : ''}${tools(replace(), P?.files ? save() : '')}<p class="soft">${t`Replace takes it from a game, a WAD or a banner file, with its animation.`}</p>${T.length ? `<h2>${t`Single pictures`}</h2>${this.picked(P)}<ul class="tiles">${T.map(n => this.tile(P, n)).join('')}</ul>` : ''}`;
    }
    if (k === 'sound') {
      const s = O.sound, on = this.stage.playing(); if (s) this.loopS = this.loop.state(this.loopS, O, this.parts.music(O));
      body = `<p class="soft">${t`Plays while the channel is open.`}</p>${s ? `<div class="card"><button type="button" class="play" data-act="play" aria-label="${on ? t`Stop` : t`Play music`}"><i${on ? ' class="stop"' : ''}></i></button><span><b>${this.about(O, k)}</b><small>${s.channels.length > 1 ? 'Stereo' : 'Mono'}, ${W.kb(B.parts.sound.raw.length)}${this.loopS.tune.n > s.samples + this.loopS.tune.rate ? ` · ${t`taken from ${W.num(Math.round(this.loopS.tune.n / this.loopS.tune.rate))} s of music`}` : ''}</small></span><label><input type="checkbox" data-in="loop"${this.loopS.loop ? ' checked' : ''}> ${t`Loop`}</label></div>` : `<p>${t`No sound in the banner`}</p>`}${tools(replace(), s ? save() : '')}<p class="soft">${t`Replace takes any sound file the browser can play, or the music of a WAD.`}</p>${s ? this.loopEditor(this.loopS) : ''}`;
    }
    if (k === 'start') body = this.startPart(O, tools, save);
    if (k === 'id') body = `<p class="soft">${t`The Wii tells channels apart by it. Two channels with the same ID replace each other on the Wii.`}</p>${field('chan', t`Channel ID`, O.code, 'maxlength="4" autocapitalize="characters"')}<p class="error" data-error="chan"></p>${W.REG[O.region] !== 'free' ? `<div class="tools">${button('free', t`Make region free`)}</div>` : ''}${O.ios ? `<h2>IOS${O.ios}</h2><p class="soft">${t`The system part of the Wii this channel runs under. It is only important if the console does not have it; the check warns about that. You never have to change it.`}</p>` : ''}`;
    return [`<h1>${W.partName(k)}</h1><div class="one">${body}</div>`, ib('back', 'back', t`Back`) + this.history(O)];
  }
  // ---------- pictures and the clipboard of the computer ----------
  chosenPicture() { const V = this.view, P = V.n === 'part' && ['icon', 'banner'].includes(V.kind) && this.pick && this.of.banner.parts[V.kind]; if (!P) return null; const { rgba, w, h } = W.tpl(P.files.get(this.pick)); return { rgba, w, h, name: W.shortName(this.pick) }; }
  async copyPicture(T) { // for this page in any case, and for other programs if the browser allows it
    this.parts.put({ kind: 'texture', from: T.name, data: { rgba: T.rgba, w: T.w, h: T.h }, thumb: W.toCanvas(T.rgba, T.w, T.h).toDataURL() }); this.redraw();
    try { await W.copyPicture(T); this.stage.say(t`Picture copied. Ctrl+V pastes it, here or in another program.`); } catch (x) { console.warn(x); this.stage.say(t`Copied for this page only: ${x.message}`, 7000); }
  }
  async pastePicture(f) {
    const V = this.view; if (V.n !== 'part' || !['icon', 'banner'].includes(V.kind)) return this.received([f]); if (!this.pick) return this.stage.say(t`Click the picture it should replace, then press Ctrl+V again.`, 6000); return this.parts.replace(this.of, 'texture', f, { kind: V.kind, name: this.pick });
  }
  pictureMenu(e) { // the right mouse button on a picture of an icon or banner
    const b = e.target.closest('[data-act=tile], .picked .chess'), V = this.view; if (!b || V.n !== 'part' || b.dataset.act !== 'tile' && !this.pick) return; e.preventDefault(); if (b.dataset.act === 'tile' && this.pick !== b.dataset.name) { this.pick = b.dataset.name; this.redraw(); }
    W.menu([['copy', t`Copy to the clipboard`, () => this.copyPicture(this.chosenPicture())], ['save', t`Download`, () => { const T = this.chosenPicture(); W.savePicture(T, T.name, (n, b) => this.parts.save(n, b)); }], ['paste', t`Replace with the clipboard`, () => W.readPicture().then(f => this.pastePicture(f), x => this.fail(x))], ['swap', t`Replace with a file`, () => this.act('replace', { part: 'texture' })]], e.clientX || e.clientY ? [e.clientX, e.clientY] : undefined, W.shortName(this.pick));
  }
  layers() { return ['', ib('back', 'back', t`Back`), button('back', t`Done`, {}, 'main')]; }
  loopEditor(S) {
    const step = Math.round(S.tune.rate / 100 / W.LOOP_BLOCK) * W.LOOP_BLOCK, by = (w, pen, n, label) => ib('nudge', pen, label, { which: w, by: n }), ms = n => (n / S.tune.rate * 1000).toLocaleString(W.locale(), { maximumFractionDigits: 1 });
    const mark = (w, label) => `<div class="mark ${w}"><b>${label}</b>${by(w, 'left2', -step, t`${ms(step)} ms earlier`)}${by(w, 'left', -W.LOOP_BLOCK, t`${ms(W.LOOP_BLOCK)} ms earlier`)}<input type="text" inputmode="decimal" data-in="loop-${w}" value="${this.loop.text(S, S[w])}" aria-label="${label}" autocomplete="off"><small>s</small>${by(w, 'right', W.LOOP_BLOCK, t`${ms(W.LOOP_BLOCK)} ms later`)}${by(w, 'right2', step, t`${ms(step)} ms later`)}</div>`;
    const level = (k, label, value, max, step, unit) => `<div class="level"><span>${label}</span><input type="range" data-in="${k}" min="0" max="${max}" step="${step}" value="${value}" style="--v:${value / max}" aria-label="${label}"><label><input type="text" inputmode="decimal" data-in="${k}" data-k="n" value="${this.levelText(value)}" aria-label="${label}" autocomplete="off"><small>${unit}</small></label></div>`;
    return `<section class="loop"><h2>${t`Which part plays`}</h2><p class="soft">${S.loop ? t`It begins at the green marker, plays up to the orange one and then jumps back to the blue one. Drag them, or click the wave to listen from there.` : t`It begins at the green marker and ends at the orange one. Drag them, or click the wave to listen from there.`} ${t`A channel plays at most ${W.MUSIC_MAX} seconds.`}</p><canvas data-wave="all"></canvas><div class="marks">${mark('from', t`Begins at`)}${S.loop ? mark('start', t`Jumps back to`) + mark('end', t`Jumps at`) : mark('end', t`Ends at`)}</div>
      ${S.loop ? `<div class="near"><canvas data-wave="near"></canvas><span>${t`before the jump`}</span><span>${t`after the jump`}</span></div><div class="tools">${bi('loop-hear', 'jump', t`Listen to the jump`, {}, 'hot')}${bi('loop-find', 'wand', t`Find a smooth place nearby`)}${ib('zoom', 'in', t`Closer`, { by: .5 })}${ib('zoom', 'out', t`Further away`, { by: 2 })}</div><p class="soft hint">${t`If the line runs on evenly across the middle, the jump cannot be heard. You can drag both halves.`}</p>` : ''}
      <h2>${t`Volume`}</h2>${level('volume', t`Volume`, Math.round(S.volume * 100), Math.max(200, Math.round(S.volume * 100)), 1, '%')}${level('fadeIn', t`Fade in`, S.fadeIn, 5, .1, 's')}${level('fadeOut', t`Fade out`, S.fadeOut, 5, .1, 's')}<div class="tools">${button('loudest', t`As loud as possible`)}</div></section>`;
  }
  levelText(v) { return (+v).toLocaleString(W.locale(), { maximumFractionDigits: 1, useGrouping: false }); }
  // The tools for one picture stand above all of them, so that nothing moves when another one is clicked
  picked(P) {
    const n = this.pick, T = n && this.picture(P, n), E = this.parts.find('texture'), off = !T; return `<div class="picked"><span class="chess">${T?.src ? `<img src="${T.src}" alt="">` : ''}</span><p>${T ? `<b>${esc(W.shortName(n))}</b><small>${T.w} × ${T.h}</small>` : `<small>${t`Click a picture to put your own in its place. Size and animation stay.`}</small>`}</p><div class="tools">${bi('replace', 'swap', t`Replace`, { part: 'texture' }, '', off)}${ib('copy', 'copy', t`Copy`, { part: 'texture' }, '', off)}${ib('paste-part', 'paste', E ? t`Paste “${esc(E.from)}”` : t`Paste`, { part: 'texture' }, E && T ? 'hot' : '', off || !E)}${ib('save-part', 'save', t`Save as file`, { part: 'texture' }, '', off)}</div></div>`;
  }
  startPart(O, tools, save) {
    const wad = O.kind === 'wad', L = O.launch, kind = W.loaderOf(L), id = L?.game ?? L?.title ?? '', own = wad && !L, K = W.LOADERS[kind];
    const ids = `${field('game', t`Game ID`, id, 'maxlength="6" autocapitalize="characters"')}<p class="error" data-error="game"></p><p class="soft">${t`Custom games have their own ID, for example SMNE03. It is usually in the name of the game file. WiiWare in an emulated NAND has 4 characters.`}</p>`;
    const app = `${field('path', t`Path`, L?.app ?? '', 'maxlength="126"')}${field('args', t`Arguments`, (L?.args ?? []).join(' '), 'maxlength="240"')}<p class="error" data-error="path"></p><p class="soft">${t`Any homebrew program on the SD card or USB drive (.dol or .elf). The Wii looks on the SD card first.`}</p>`;
    // Every possibility has its line, the one in use is chosen. The first line is only there for programs this page cannot make itself
    const first = own ? radio('loader', '', true, t`Own program`, t`For example WiiWare or homebrew. It stays exactly as it is.`, '', this.loaderIcon('own')) : L && !K ? radio('loader', '', true, esc(L.loader), L.inside ? t`${L.loader} is included in this WAD.` : '', ids, this.loaderIcon('own')) : '';
    const rows = Object.entries(W.LOADERS).map(([k, x]) => k === 'app' ? radio('loader', k, k === kind, t`Another app`, t`Any homebrew program on the SD card or a USB drive`, app, this.loaderIcon(k)) : radio('loader', k, k === kind, x.name, x.about, k === kind ? ids + (wad ? this.disk(k, L.sd) : '') + this.loaderNeeds(k) + this.cheats(id) : '', this.loaderIcon(k))).join('');
    return `<p class="soft">${own ? t`If you choose something else, the program is no longer in the new WAD. That only makes sense for example for WiiWare from a USB drive.` : L ? t`This is what the channel starts. Choose another line to change it.` : t`This banner does not start anything yet. Choose a loader to turn it into a channel.`}</p><div class="picks">${first}${rows}</div>${L && wad ? tools(save()) : this.parts.find('start') ? `<div class="tools">${bi('paste-part', 'paste', t`Paste “${esc(this.parts.find('start').from)}”`, { part: 'start' }, 'hot')}</div>` : ''}`;
  }
  picture(P, n) { P.tiles ??= new Map(); let T = P.tiles.get(n); if (!T) { try { const x = W.tpl(P.files.get(n)); T = { src: W.toCanvas(x.rgba, x.w, x.h).toDataURL(), w: x.w, h: x.h }; } catch { T = { src: '', w: 0, h: 0 }; } P.tiles.set(n, T); } return T; }
  tile(P, n) { const T = this.picture(P, n), on = this.pick === n; return `<li><button type="button" data-act="tile" data-name="${esc(n)}" aria-pressed="${on}"><span class="chess"><img src="${T.src}" alt="" loading="lazy"></span><small>${esc(W.shortName(n))}<br>${T.w} × ${T.h}</small></button></li>`; }
  // What the check found
  verdict(O) {
    const note = O.checks.filter(c => c.level === 'note'), hard = O.checks.filter(c => c.level !== 'note'), show = c => `<div class="check ${c.level}"><b>${esc(c.title)}</b><p>${esc(c.text)}</p></div>`, view = [O.iconError && 'Icon: ' + O.iconError, O.bannerError && 'Banner: ' + O.bannerError].filter(Boolean);
    return `<div class="verdict ${O.level}">${this.word(O)}</div>${hard.map(show).join('')}${view.length ? `<div class="check"><b>${t`Preview incomplete`}</b><p>${esc(view.join(' · '))}</p></div>` : ''}${note.length ? `<details><summary>${note.length === 1 ? t`1 note` : t`${note.length} notes`}</summary>${note.map(show).join('')}</details>` : ''}<p class="soft hint">${t`Only the file is checked, not your console.`}</p>`;
  }
  check({ O }) {
    const s = O.sound, b = O.banner, f = O.kind !== 'wad' ? [[t`File`, O.file]] : [[t`File`, O.file], [t`Channel ID`, O.code], [t`Region`, W.REGNAME[W.REG[O.region]] ?? O.region], ['IOS', O.ios || '–'], [t`Version`, O.version], [t`Space`, O.blocks === 1 ? t`1 block (${W.kb(O.size)})` : t`${W.num(O.blocks)} blocks (${W.kb(O.size)})`], [t`Signature`, SIG()[O.sigs.includes('bad') ? 'bad' : O.sigs.includes('unknown') ? 'unknown' : O.sigs.includes('fake') ? 'fake' : 'ok']]];
    if (b?.iconHeap) f.push([t`Icon memory`, t`${W.num(b.iconHeap)} of ${W.num(W.ICON_HEAP)} bytes`]); if (s) f.push([t`Music`, `${(s.samples / s.rate).toLocaleString(W.locale(), { maximumFractionDigits: 1 })} s, ${s.channels.length > 1 ? 'Stereo' : 'Mono'}, ${s.loop ? t`loops` : t`plays once`}`]); const n = b?.names ? Object.keys(b.names).length : 0; if (n) f.push([t`Names`, n === 1 ? t`in 1 language` : t`in ${n} languages`]);
    return [`<h1>${esc(b ? W.title(O, this.stage.lang()) : O.file)}</h1>${this.verdict(O)}<h2>${t`Details`}</h2><dl>${f.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl>${O.paths?.length && !O.launch ? `<h2>${t`Paths in the program`}</h2><p class="soft">${O.paths.map(esc).join('<br>')}</p>` : ''}`, ib('back', 'back', t`Back`)];
  }
  saved({ L, back }) { return [`<h1>${t`Saved`}</h1><p class="soft">${L.length === 1 ? esc(L[0].file) : t`${L.length} channels in wii-channels.zip`}. ${t`The file is in your download folder.`}</p>${this.guide(L)}`, ib('back', 'back', t`Back`), bi('home', 'home', t`Start page`)]; }
  // Where should something from the clipboard go
  paste(V) {
    const E = V.E, L = this.targets(E); return [`<h1>${t`Paste ${W.partName(E.kind)}`}</h1><p class="soft">${t`From “${esc(E.from)}”. Choose where it should go:`}</p>${L.length ? `<ul class="rows checks">${L.map(([O, key, note]) => `<li><label><input type="checkbox" data-in="target" value="${key}"${V.on.has(key) ? ' checked' : ''}><span>${esc(W.title(O, this.stage.lang()))}</span><small>${esc(note)}</small></label></li>`).join('')}</ul>${L.length > 1 ? `<div class="tools">${button('all-targets', V.on.size === L.length ? t`Choose none` : t`Choose all`)}</div>` : ''}` : `<p>${t`No channel is open yet. Open one first, the clipboard stays.`}</p>`}`,
      ib('back', 'back', t`Back`), L.length ? bi('paste-now', 'paste', V.on.size > 1 ? t`Paste into ${V.on.size}` : t`Paste`, {}, 'main', !V.on.size) : button('edit', t`Open WAD`, {}, 'main')];
  }
  targets(E) { const D = this.draft, L = this.items.filter(O => this.parts.can(O)).map(O => [O, 'i' + this.items.indexOf(O), [O.kind === 'wad' && O.code, this.startLine(O)].filter(Boolean).join(' · ')]); if (D?.look && E.kind !== 'start') L.unshift([D.look, 'draft', t`new channel, step ${D.step} of 5`]); return L; }

  // ----- several games at once -----
  several() {
    const M = this.many ??= { games: [], kind: this.stage.store.get('loader', '') || null }, n = M.games.filter(g => g.on).length; if (!M.games.length) return [`<h1>${t`Several channels at once`}</h1><p class="soft">${t`Choose the games, then one loader for all of them. Before saving you can still change every channel.`}</p><div class="choices">${choice('choose-games', t`Choose games`, t`ISO, WBFS or CISO. Only the banners are read.`, {}, 'file')}</div>`, ib('back', 'back', t`Back`)];
    return [`<h1>${t`Several channels at once`}</h1><h2>${t`1. Games`}</h2><ul class="rows checks">${M.games.map((g, i) => `<li><label><input type="checkbox" data-in="game-on" value="${i}"${g.on ? ' checked' : ''}><span>${esc(g.title)}</span><small>${this.gameFacts(g)}</small></label></li>`).join('')}</ul><div class="tools">${button('choose-games', t`Add games`)}${button('no-games', t`Clear list`)}</div>${M.bad?.length ? `<p class="bad note">${M.bad.map(([n, why]) => `${esc(n)}: ${esc(why)}`).join('<br>')}</p>` : ''}<h2>${t`2. Loader for all`}</h2>${this.loaders(M.kind, M.sd)}`, ib('back', 'back', t`Back`), button('make-many', n === 1 ? t`Create 1 channel` : t`Create ${n} channels`, {}, 'main', !n || !M.kind)];
  }
  async addGames(files) {
    const M = this.many ??= { games: [], kind: this.stage.store.get('loader', '') || null }, list = files.filter(f => W.isGame(f.name)); let i = 0; M.bad = [];
    try { for (const f of list) { await this.wait(t`Reading ${++i} of ${list.length}: ${f.name}`); try { this.addGame(await this.openGame(f, files)); } catch (e) { M.bad.push([f.name, e.message]); } } } finally { this.go({ n: 'several' }); }
  }
  addGame(G) { const M = this.many, k = M.games.findIndex(g => g.id === G.id); if (k >= 0) M.games[k] = { ...G, on: true }; else M.games.push({ ...G, on: true }); }
  async makeMany() {
    const M = this.many, list = M.games.filter(g => g.on), made = [], bad = []; let i = 0;
    for (const g of list) { await this.wait(t`Creating ${++i} of ${list.length}: ${g.title}`); try { const O = await this.parts.finish(await this.gameLook(g), { kind: M.kind, game: g.id, args: W.diskArgs(M.kind, M.sd) }); this.addItems([O], false); made.push(O); } catch (e) { console.error(e); bad.push([g.file, e.message]); } }
    this.busy = ''; if (bad.length) { M.games = M.games.filter(g => bad.some(b => b[0] === g.file)); M.bad = bad; return this.go({ n: 'several' }); } this.many = null; this.go({ n: 'list' }); this.stage.say(made.length === 1 ? t`1 channel created. It is not saved yet.` : t`${made.length} channels created. They are not saved yet.`, 6000);
  }

  // ---------- input ----------
  async chooseGame(files) {
    const f = files.find(f => W.isGame(f.name)); if (!f) return; await this.wait(t`Reading ${1} of ${1}: ${f.name}`); const G = await this.openGame(f, files); await this.takeGame(G, 1);
  }
  async takeGame(G, step) { const look = await this.gameLook(G), kind = this.draft?.kind; if (!this.draft || step === 2) this.fresh(); const D = this.draft; D.kind ??= kind ?? null; Object.assign(D, { from: 'game', game: G, look, step, chan: null }); this.touch(); this.go({ n: 'new' }); }
  async chooseLook(files) {
    const f = files.find(f => W.isGame(f.name)) ?? files[0]; await this.wait(t`Reading ${1} of ${1}: ${f.name}`);
    if (W.isGame(f.name)) return this.useLook(await this.gameLook(await this.openGame(f, files))); const O = await this.read(f.name, f); if (!this.parts.can(O)) throw new Error(O.checks[0]?.title ?? t`This file cannot be changed.`); return this.useLook(await this.parts.lookOf(O));
  }
  useLook(look) { this.draft.look = look; this.touch(); this.go({ n: 'new' }); }
  error(name, text) { const p = $('side').querySelector(`[data-error="${name}"]`); if (p) p.textContent = text ?? ''; else if (text) this.stage.say(text, 6000); }
  typed(e) { // only the button below reacts while somebody is typing
    const k = e.target.dataset.in, D = this.draft, box = e.target.type === 'range' && e.target.closest('.level'); if (box) { e.target.style.setProperty('--v', e.target.value / e.target.max); box.querySelector('[type=text]').value = this.levelText(e.target.value); return; } if (this.view.n !== 'new' || !['id', 'path', 'args'].includes(k)) return; D[k] = e.target.value; this.touch(); if (k !== 'args') D.chan = null; this.error(k, ''); const b = $('acts').querySelector('.main'), off = !this.reach(2); if (b) { b.disabled = off; this.actsNow = null; }
    for (const s of $('steps').querySelectorAll('button')) s.disabled = !this.reach(+s.dataset.k);
  }
  async change(e) {
    const el = e.target, k = el.dataset.in, v = el.value, D = this.draft, V = this.view, O = this.of; if (!k) return; const bad = (name, text) => { if (text) this.error(name, text); };
    try {
      if (k === 'from' || k === 'rewind' || k === 'region') { if (k === 'from' && D.from === 'game' && D.look?.gameFile && v !== 'game' && !D.game) D.look = null; D[k] = v; D.chan = null; if (k === 'from' && v === 'game' && !D.game) D.look = D.look?.gameFile ? D.look : null; this.touch(); this.redraw(); }
      else if (k === 'id' && V.n === 'new') this.error('id', this.parts.cleanGame(v) === null ? t`A game ID has 6 letters or digits, WiiWare has 4.` : ''); else if (k === 'path' && V.n === 'new') this.error('path', v && !this.parts.cleanPath(v) ? t`The path has to end in .dol or .elf, for example apps/riivolution/boot.elf` : ''); else if (k === 'args' && V.n === 'new') return;
      else if (k === 'loader' && V.n === 'part') { if (v) await this.parts.setLoader(O, v); }
      else if (k === 'loader') { this.stage.store.set('loader', v); if (V.n === 'several') this.many.kind = v; else { D.kind = v; this.touch(); } this.redraw(); }
      else if (k === 'disk') { const sd = v === 'sd'; if (V.n === 'several') this.many.sd = sd; else if (V.n === 'new') { D.sd = sd; this.touch(); } else return await this.parts.setDisk(O, sd); this.redraw(); }
      else if (['loop-from', 'loop-start', 'loop-end'].includes(k)) { const S = this.loopS, to = this.loop.read(S, v); if (to !== null) this.loop.move(S, k.slice(5), to); this.loop.fields(S); }
      else if (['volume', 'fadeIn', 'fadeOut'].includes(k)) { const x = parseFloat(v.replace(',', '.')), part = k === 'volume' ? 100 : 1; if (Number.isFinite(x)) { this.loop.change(this.loopS, { [k]: Math.max(0, Math.min(k === 'volume' ? 8 : 5, x / part)) }); await this.keepLoop(true); } this.redraw(); }
      else if (k === 'game-on') { this.many.games[v].on = el.checked; this.redraw(); } else if (k === 'target') { el.checked ? V.on.add(v) : V.on.delete(v); this.redraw(); }
      else if (k === 'chan' && V.n === 'new') { const id = v.trim().toUpperCase(); if (!/^[A-Z0-9]{4}$/.test(id)) { this.stage.say(t`A channel ID has 4 letters or digits.`, 6000); el.value = O.code; } else if (id !== D.chan) { D.chan = id; this.touch(); this.redraw(); await this.build(); } }
      else if (k === 'name') bad('name', await this.parts.rename(O, v)); else if (k === 'loop') { this.loop.change(this.loopS, { loop: el.checked }); await this.keepLoop(true); } else if (k === 'chan') bad('chan', await this.parts.setId(O, v)); else if (k === 'game') bad('game', await this.parts.setGame(O, v));
      else if (k === 'path' || k === 'args') { const box = n => $('side').querySelector(`[data-in=${n}]`).value; bad('path', await this.parts.setApp(O, box('path'), box('args'))); }
    } catch (x) { this.fail(x); }
  }
  async click(e) {
    const b = e.target.closest('[data-act]'); if (!b || b.disabled) return; const { act, ...d } = b.dataset;
    for (let i = 0; this.parts.busy && i < 200; i++) await new Promise(r => setTimeout(r, 50)); // a typed change is still being worked in
    try { if (!['nudge', 'zoom', 'play', 'loop-hear', 'loop-find'].includes(act)) await this.keepLoop(true); if (act !== 'play') await this.keepStudio(); await this.act(act, d); } catch (x) { this.fail(x); }
  }
  async act(a, d) {
    const V = this.view, D = this.draft, O = this.of ?? V.O, P = this.parts, F = V.F, at = () => ({ kind: V.kind, name: this.pick });
    switch (a) {
      case 'crumb': return this.goUp(this.path()[d.k]);
      case 'home': case 'edit': return this.go({ n: a === 'edit' && this.items.length ? 'list' : a }); case 'back': return this.back(); case 'list': return this.go({ n: this.items.length ? 'list' : 'edit' }); case 'several': return this.go({ n: 'several' });
      case 'new': if (D?.look && !D.saved && !confirm(t`You have already begun a new channel (${W.label(D.look, this.stage.lang())}). Discard it and start again?`)) return; this.fresh(); return this.go({ n: 'new' }); case 'resume': return this.go({ n: 'new' });
      case 'again': this.fresh(); return this.go({ n: 'new' }); case 'further': { const N = D.final; N.saved = true; this.draft = null; return this.addItems([N]); }
      case 'step': if (!D || !this.reach(+d.k)) return; D.step = +d.k; return this.go({ n: 'new' });
      case 'choose-game': return $('game').click(); case 'choose-games': return $('games').click(); case 'choose-look': return $('looks').click(); case 'open-wads': return $('wads').click(); case 'open-dir': return $('dir').click();
      case 'open-look': return this.useLook(await P.lookOf(this.items[d.k])); case 'item': { const X = this.items[d.k], stay = (V.n === 'part' && (V.kind !== 'id' || X.kind === 'wad') || V.n === 'layers' && X.banner.parts[V.kind].files) && !V.draft && X !== V.O; return this.go(stay ? { n: V.n, kind: V.kind, O: X } : { n: 'channel', O: X }); } case 'check': return this.go({ n: 'check', O }); case 'part': return this.go({ n: 'part', kind: d.part, O: V.n === 'new' ? undefined : O, draft: V.n === 'new' });
      case 'restart': return this.stage.restart(); case 'layers': return this.go({ n: 'layers', kind: V.kind, O: V.O, draft: V.draft }); case 'flip': { const to = this.big() === 'icon' ? 'banner' : 'icon'; if (V.large) V.large = to; else this.large = to; return this.redraw(); } case 'nudge': return this.loop.move(this.loopS, d.which, this.loopS[d.which] + +d.by); case 'zoom': { const S = this.loopS; S.span = Math.round(Math.max(S.tune.rate * .002, Math.min(S.tune.rate * .32, S.span * d.by))); return this.loop.paint(); }
      case 'loop-hear': case 'loop-find': { const S = this.loopS; if (a === 'loop-find') { const at = this.loop.find(S); if (at === null) return this.stage.say(t`The part between the markers is too short for that.`); this.loop.move(S, 'start', at); } return this.stage.play(O, { music: S, from: Math.round(S.end - S.tune.rate * 2.5) }); }
      case 'loudest': { const S = this.loopS, top = W.loudest(S); if (!top) return; this.loop.change(S, { volume: Math.min(8, Math.round(97 / top) / 100) }); await this.keepLoop(true); return this.redraw(); }
      // recognised files
      case 'found-game': return this.takeGame(F.games[d.k], 2); case 'found-look': return this.useLook(await this.gameLook(F.games[0]));
      case 'found-many': this.many ??= { games: [], kind: this.stage.store.get('loader', '') || null }; this.many.bad = []; for (const g of F.games) this.addGame(g); return this.go({ n: 'several' });
      case 'found-check': return this.go({ n: 'check', O: F.wads[d.k], back: V });
      case 'pieces': return this.go({ n: 'pieces', O: await this.gameLook(F.games[d.k]), back: V }); case 'pieces-done': return this.go(V.back?.back ?? { n: 'home' });
      case 'found-clip': case 'found-into': {
        const L = []; await this.wait(t`One moment`); for (const f of F[d.of]) L.push(P.put(d.of === 'sounds' ? { kind: 'sound', from: f.name, ...await P.sound(f) } : d.of === 'pictures' ? await P.clipPicture(f) : f)); this.busy = ''; const X = this.context(V.back);
        if (a === 'found-into' && X) { if (d.of === 'pictures') { this.go({ n: 'part', kind: 'icon', O: V.back.n === 'new' || V.back.draft ? undefined : X, draft: V.back.n === 'new' || !!V.back.draft }); return this.stage.say(t`Click the picture you want to replace, then “Paste”. The banner has its own pictures.`, 9000); } this.go(V.back); return P.paste(X, L[0]); }
        this.go(V.back ?? { n: 'home' }); return this.stage.say(t`It is on the clipboard now. Open a channel to paste it.`, 6000);
      }
      // parts
      case 'copy': return d.part === 'texture' ? this.copyPicture(this.chosenPicture()) : P.copy(O, d.part); case 'paste-part': return P.paste(O, P.find(d.part), at());
      case 'replace': { const i = $('one'); i.accept = d.part === 'texture' ? 'image/*' : d.part === 'sound' ? 'audio/*,.bns,.wad,.bnr,.bin' : '.wad,.bnr,.app,.bin,.iso,.wbfs,.ciso'; const where = at(); i.onchange = () => { const f = i.files[0]; i.value = ''; if (f) P.replace(O, d.part, f, where); }; return i.click(); }
      case 'save-part': return P.savePart(O, d.part, at()); case 'tile': this.pick = this.pick === d.name ? null : d.name; return this.redraw(); case 'play': if (this.stage.playing()) this.stage.stop(); else { const L = this.loop.app.live(); this.stage.play(O, L ? { music: L.S } : {}); } return this.redraw();
      case 'disc': return P.rename(O, d.name); case 'free': return P.edit(O, { region: 3 }); case 'sign': return P.edit(O, {}, t`Signed again.`); case 'undo': return this.turn(O, O.prev); case 'redo': return this.turn(O, O.next);
      case 'remove': if (O.changed && !O.saved && !confirm(t`“${W.title(O, this.stage.lang())}” is not saved yet. Remove it from the list anyway?`)) return; this.stage.drop(O); this.items.splice(this.items.indexOf(O), 1); this.recheck(false); return this.go({ n: this.items.length ? 'list' : 'home' });
      // clipboard
      case 'clip': { const E = P.clip[d.clip]; if (E.kind === 'texture') { if (V.n === 'part' && this.pick) return P.paste(O, E, at()); return this.stage.say(t`Open Icon or Banner, click the picture to replace and then “Paste”.`, 7000); } const X = this.context(V), k = X && (X === D?.look ? 'draft' : 'i' + this.items.indexOf(X)); return this.go({ n: 'paste', E, back: V, on: new Set(k && this.targets(E).some(T => T[1] === k) ? [k] : []) }); }
      case 'unclip': P.clip.splice(d.clip, 1); return this.redraw(); case 'all-targets': { const L = this.targets(V.E); V.on = new Set(V.on.size === L.length ? [] : L.map(T => T[1])); return this.redraw(); }
      case 'paste-now': { const L = this.targets(V.E).filter(T => V.on.has(T[1])); let n = 0; for (const [X] of L) if (await P.paste(X, V.E)) n++; this.back(); if (L.length > 1) this.stage.say(t`Pasted into ${n} channels.`); return; }
      // saving
      case 'save-new': if ((await P.saveWads([D.final])).length) { D.saved = true; this.redraw(); $('side').scrollTop = 0; } return;
      case 'save': if (O.kind !== 'wad') { await P.saveBanner(O); return this.redraw(); } { const L = await P.saveWads([O]); if (L.length) this.go({ n: 'saved', L, O }); } return;
      case 'save-all': { const L = await P.saveWads(this.items.filter(O => O.changed && O.kind === 'wad')); if (L.length) this.go({ n: 'saved', L, back: { n: 'list' } }); return; }
      case 'no-games': this.many = null; return this.redraw(); case 'make-many': return this.makeMany();
    }
  }
}
Object.assign(W, { UI, ic });
})();
