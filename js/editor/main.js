// The editor on the page: opens the icon or banner of a channel, keeps what was changed until it goes into the channel,
// and hands clicks, keys and files on. The page (js/ui.js) only sees the class Studio.
import { W, t, esc, round, ask, choose, say } from './kit.js';
import { Doc } from './doc.js';
import { Editor } from './editor.js';
import { find, helpHtml } from './keys.js';

const same = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);

// Opens the icon or banner of a channel. The files do not say what a text was written with or how a movement was meant,
// so the last state from this page is used as far as it still belongs to them
function open(O, kind) {
  const A = W.u8(O.banner.parts[kind].data),
    files = new Map(A.names.map(n => [n, A.get(n.toLowerCase())])),
    D = new Doc(kind, files),
    old = O.inner?.[kind];
  if (!D.lytPath) throw new Error(t`missing`);
  if (!old) return D;
  const kept = [...files].filter(([n, b]) => old.files.has(n) && same(old.files.get(n), b)).map(x => x[0]),
    still = n => kept.some(p => p.toLowerCase().endsWith('/timg/' + n.toLowerCase())),
    moves = [...new Set([...files.keys(), ...old.files.keys()])].filter(n => /\.(brlyt|brlan)$/i.test(n));
  if (moves.every(n => kept.includes(n))) D.set({ hints: old.hints });
  D.set({ texts: new Map([...old.texts].filter(x => still(x[0]))), sources: new Map([...old.sources].filter(x => still(x[0]))) });
  return D;
}

// One visit to an icon or banner, with the way back
class Session {
  constructor(O, kind, lang, changed) {
    this.O = O;
    this.kind = kind;
    this.docs = { [kind]: open(O, kind) };
    this.docs[kind].setLanguage(lang);
    this.now = this.docs[kind].state;
    this.saved = this.now.files; // what is in the channel already
    this.past = [];
    this.future = [];
    this.changed = changed;
  }
  get doc() {
    return this.docs[this.kind];
  }
  get title() {
    return W.title(this.O, W.app.stage.lang()).replaceAll(' – ', ' ');
  }
  get dirty() {
    return this.now.files !== this.saved;
  }
  // key: the same change again within a moment (a held key) counts as one
  commit(_, label = '', key = null) {
    const time = performance.now(),
      top = this.past.at(-1);
    if (key && top?.key === key && time - top.time < 1200 && !this.future.length) top.time = time;
    else this.past.push({ state: this.now, label, key, time });
    if (this.past.length > 300) this.past.shift();
    this.future = [];
    this.now = this.doc.state;
    this.changed();
  }
  go(from, to) {
    const x = from.pop();
    if (!x) return null;
    to.push({ ...x, state: this.now, key: null });
    this.doc.state = this.now = x.state;
    this.changed();
    return x;
  }
}

class Studio {
  // ui: the page
  constructor(ui) {
    this.ui = ui;
    this.stage = ui.stage;
    this.editor = new Editor(this);
    this.S = null;
    this.wire();
  }
  // ---------- what the page asks for ----------
  get live() {
    return !!this.S && !!this.editor.box?.querySelector(':scope > .editor');
  }
  get dirty() {
    return !!this.S?.dirty;
  }
  // Shows the icon or banner of a channel in the given box, or draws it anew if it is there already
  mount(box, O, kind) {
    if (this.held && this.live && this.S.O === O && this.S.kind === kind) return void (this.late = true);
    const { lang, wide } = this;
    if (!box.querySelector(':scope > .editor') || this.shown !== lang + wide + W.ui) this.unmount();
    this.shown = lang + wide + W.ui;
    try {
      if (this.S?.O !== O || this.S.kind !== kind) this.S = new Session(O, kind, lang, () => this.refresh());
      this.S.doc.setLanguage(lang);
      this.editor.mount(box, this.S, kind);
    } catch (e) {
      console.error(e);
      this.S = null;
      this.unmount();
      box.innerHTML = `<div class="empty"><h1>${t`This part is damaged and cannot be opened.`}</h1><p class="soft">${esc(e.message)}</p></div>`;
    }
  }
  unmount() {
    this.editor.unmount();
    this.held = this.late = false;
  }
  tick(n) {
    this.editor.tick(n);
  }
  // Puts everything that was done into the channel, in one step. edit gets the new part and gives back the changed channel
  async keep(edit) {
    const { S } = this;
    this.editor.finish();
    if (!S?.dirty) return;
    const { now } = S,
      before = S.saved;
    S.saved = now.files;
    S.keeping = true;
    try {
      if (!(await edit(S.O, S.kind, W.packPart(W.u8pack([...now.files])), now))) S.saved = before;
    } finally {
      S.keeping = false;
    }
  }
  // A changed channel took the place of an older one
  swapped(old, now) {
    const { S } = this;
    if (S?.O === old && (S.keeping || same(old.banner.parts[S.kind].raw ?? [], now.banner.parts[S.kind].raw ?? []))) S.O = now;
  }
  takes(f) {
    return f.type?.startsWith('image/') || /\.(png|jpe?g|webp|gif|bmp|avif|svg|ttf|otf|woff2?)$/i.test(f.name);
  }
  // Pictures and fonts that were let go over the page; at: where
  dropped(files, at) {
    const font = files.find(f => /\.(ttf|otf|woff2?)$/i.test(f.name));
    return this.run_(() => (font ? this.editor.useFont(font) : this.editor.dropped(files, at)));
  }

  // ---------- what the editor asks for ----------
  get wide() {
    return this.stage.wide();
  }
  get lang() {
    return this.stage.lang();
  }
  refresh() {
    if (this.held) this.late = true;
    else this.editor.refresh();
  }
  async run_(f) {
    try {
      await f();
    } catch (x) {
      console.error(x);
      say(t`That did not work: ${x.message}`, 8000);
      if (this.live) this.editor.refresh();
    }
  }
  help() {
    let d = document.getElementById('help');
    if (d) return d.close();
    d = document.createElement('dialog');
    d.id = 'help';
    d.innerHTML = `<div class="top"><h1>${t`Shortcuts`}</h1>${round('', 'close', t`Close`)}</div><div class="keys">${helpHtml(esc)}</div>`;
    d.onclick = e => (e.target === d || e.target.closest('button')) && d.close();
    d.onkeydown = e => {
      if (!['?', 'F1'].includes(e.key)) return;
      e.preventDefault();
      d.close();
    };
    d.onclose = () => d.remove();
    document.body.append(d);
    d.showModal();
  }
  // The icon or banner of another channel: one that is open, or a file
  async other(kind, title, text) {
    const { ui } = this,
      list = ui.shown().filter(O => O !== this.S.O && ui.parts.can(O) && O.banner.parts[kind].files),
      k = list.length
        ? await ask(title, text, [
            ['file', t`Choose a file`, t`A game, a WAD or a banner file`, 'open'],
            ...list
              .slice(0, 12)
              .map(O => [
                O,
                W.label(O, this.lang),
                O.kind === 'wad' ? O.code : t`Banner file`,
                kind === 'icon' ? 'frame' : 'image',
              ]),
          ])
        : 'file';
    if (k !== 'file') return k && open(k, kind);
    const files = await choose('.wad,.bnr,.app,.iso,.wbfs,.ciso,.wbf1,.wbf2', true),
      f = files.find(f => W.isGame(f.name)) ?? files[0];
    if (!f) return null;
    const O = W.isGame(f.name) ? await ui.gameLook(await ui.openGame(f, files)) : await ui.read(f.name, f);
    if (!O.banner?.parts?.[kind]?.files) throw new Error(t`This file has no ${W.partName(kind)} in it.`);
    return open(O, kind);
  }

  // ---------- mouse, keyboard, clipboard ----------
  wire() {
    const { editor: E, ui } = this,
      side = document.getElementById('side'),
      mine = e => this.live && !!e.target.closest?.('.editor'),
      act = (name, d, e) => {
        if (name === 'undo' || name === 'redo') {
          E.cancel();
          const { S } = this,
            x = name === 'undo' ? S.go(S.past, S.future) : S.go(S.future, S.past);
          return say(
            x
              ? name === 'undo'
                ? t`Undone: ${x.label}`
                : t`Done again: ${x.label}`
              : name === 'undo'
                ? t`There is nothing to undo.`
                : t`There is nothing to do again.`,
            2500,
          );
        }
        if (name === 'help') return this.help();
        return E.acts[name]?.(d, e);
      };
    // What happens inside the editor stays there, the page does not get to see it
    side.addEventListener('click', e => {
      if (!mine(e)) return;
      e.stopPropagation();
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled || !b.dataset.act) return;
      const { act: name, ...d } = b.dataset;
      if (e.detail) b.blur(); // after a click the keys belong to the page again, not to the button
      this.run_(() => act(name, d, e));
    });
    for (const n of ['input', 'change'])
      side.addEventListener(n, e => {
        if (!mine(e)) return;
        e.stopPropagation();
        const f = E.changes[e.target.dataset?.in];
        if (f && (n === 'change' || ['range', 'color'].includes(e.target.type) || e.target.matches('textarea')))
          this.run_(() => f(e.target, n === 'change'));
      });
    // Leaving a text field draws the side anew. A button that is being pressed must not vanish because of that
    addEventListener('pointerdown', e => (this.held = mine(e) && !!e.target.closest('button,input,select,label')), true);
    for (const n of ['pointerup', 'pointercancel'])
      addEventListener(n, e =>
        setTimeout(() => {
          this.held = false;
          if (mine(e) && e.target.type === 'range') e.target.blur();
          if (this.late && this.live) E.refresh();
          this.late = false;
        }),
      );
    addEventListener('keydown', e => {
      if (!this.live || e.defaultPrevented || document.querySelector('dialog[open], #menu, #settings:popover-open')) return;
      const el = e.target;
      if (el.matches?.('textarea, input:not([type=checkbox], [type=radio], [type=range], [type=color]), select')) {
        if (e.key !== 'Escape' || !el.matches('textarea')) return; // the page does it for the other fields
        e.preventDefault();
        return el.blur();
      }
      if (e.key === 'Escape') {
        if (E.escape()) e.preventDefault();
        return;
      }
      if (el.matches?.('button, summary, input[type=checkbox], input[type=radio]') && [' ', 'Enter'].includes(e.key)) return;
      if (el.matches?.('input[type=range], input[type=radio]') && /^(Arrow|Home|End|Page)/.test(e.key) && !e.ctrlKey && !e.altKey)
        return;
      const s = find(e, !!E.sel);
      if (!s) return;
      e.preventDefault();
      if (e.repeat && !s.repeat) return;
      this.run_(() => act(s.act, { ...s.data, key: 1 }, e));
    });
    // The clipboard: elements of the editor first, then pictures and text from other programs
    const typing = e => e.target.matches?.('textarea, input:not([type=checkbox], [type=radio], [type=range], [type=color])'),
      busy = e => !this.live || typing(e) || !!document.querySelector('dialog[open]');
    for (const n of ['copy', 'cut'])
      document.addEventListener(n, e => {
        if (busy(e) || String(getSelection()) || !E.sel) return;
        e.preventDefault();
        e.stopImmediatePropagation();
        this.run_(() => E.copy(n === 'cut', e.clipboardData));
      });
    document.addEventListener('paste', e => {
      if (busy(e) || !e.clipboardData) return;
      e.preventDefault();
      e.stopImmediatePropagation();
      this.run_(() => E.paste([...e.clipboardData.files], e.clipboardData.getData('text/plain')));
    });
  }
}
W.Studio = Studio;
