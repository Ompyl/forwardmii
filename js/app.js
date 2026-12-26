// The window itself: which page is open, the list of channels, moving pictures, settings, keyboard, and files coming in
import { W } from './core/index.js';
import './core/screen.js';
import './de.js';
import { $, t, esc, round, button, say, ask, choose, download, store, kindOf, rim, WADS, cleanName } from './ui.js';
import { find, helpHtml } from './keys.js';
import { Channel, readMusic, MUSIC_MAX } from './channel.js';
import { focusOf, focusBack } from './focus.js';
import { Player } from './sound.js';
import { pages, acts, changes } from './pages.js';
import { Editor } from './editor.js';
import { Music } from './music.js';

const TABS = () => [
  ['overview', 'view', t`Overview`],
  ['names', 'text', t`Name`],
  ['icon', 'frame', t`Icon`],
  ['banner', 'image', t`Banner`],
  ['sound', 'note', t`Music`],
  ['start', 'play', t`Start`],
  ['id', 'id', t`Channel ID`],
];
const PICTURES = ['icon', 'banner'];

class App {
  constructor() {
    this.items = Channel.all;
    this.view = { n: 'home' };
    this.trail = [this.view];
    this.pos = 0;
    this.run = Math.random();
    this.frame = 0;
    this.player = new Player(() => this.playing());
    this.editor = new Editor(this);
    this.music = new Music(this);
    Channel.checked = c => this.checked(c);
  }
  get ch() {
    return this.view.ch ?? null;
  }
  get lang() {
    return Channel.set.lang;
  }
  get night() {
    return !!W.night;
  }

  // ---------- going from page to page ----------
  go(view, over = false) {
    const same = ['n', 'ch', 'tab'].every(k => view[k] === this.view[k]);
    if (same) over = true;
    this.editor.leave(view);
    if (!over) this.trail.length = ++this.pos;
    this.trail[this.pos] = view;
    history[over ? 'replaceState' : 'pushState']({ run: this.run, pos: this.pos }, '');
    this.show(view, !same);
  }
  walked(state) {
    const pos = state?.run === this.run ? state.pos : 0;
    let V = this.trail[pos] ?? { n: 'home' };
    this.editor.leave(V);
    this.pos = pos;
    if (V.ch && !this.items.includes(V.ch)) V = this.trail[pos] = { n: 'home' };
    this.show(V, true);
  }
  show(view, fresh) {
    if (view.ch !== this.view.ch) this.player.stop(true);
    this.view = view;
    this.redraw();
    if (!fresh) return;
    $('side').scrollTop = 0;
    if (matchMedia('(max-width: 900px)').matches) scrollTo(0, 0);
    $('list').querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    const h = $('side').querySelector('h1');
    if (h) {
      h.tabIndex = -1;
      h.focus({ preventScroll: true });
    }
  }
  tab(tab, ch = this.ch) {
    if (!ch) return;
    if (!ch.editable && tab !== 'overview') return;
    if (!ch.wad && ['start', 'id'].includes(tab)) return;
    if (PICTURES.includes(tab) && !ch.doc(tab)) return say(t`This part is damaged and cannot be opened.`);
    this.go({ n: 'channel', ch, tab });
  }
  back() {
    const V = this.view;
    if (V.n === 'channel' && PICTURES.includes(V.tab) && this.editor.escape()) return;
    if (V.n === 'channel' && V.tab !== 'overview') return this.go({ n: 'channel', ch: V.ch, tab: 'overview' });
    if (V.n === 'saved') return this.go({ n: 'channel', ch: V.ch, tab: 'overview' });
    if (V.n !== 'home') this.go({ n: 'home' });
  }
  get places() {
    const P = new Set(),
      V = this.view;
    if (V.n !== 'channel') return P;
    P.add('channel').add(V.tab);
    if (PICTURES.includes(V.tab)) {
      P.add('editor');
      if (this.editor.sel) P.add('element');
    }
    return P;
  }

  // ---------- drawing ----------
  redraw() {
    if (this.held) return void (this.late = true);
    this.late = false;
    const V = this.view,
      side = $('side'),
      editing = V.n === 'channel' && PICTURES.includes(V.tab),
      top = side.scrollTop;
    this.tabs();
    this.listed();
    document.body.classList.toggle('editing', editing);
    if (editing) return this.editor.mount(side, V.ch, V.tab);
    this.editor.unmount();
    const keep = focusOf(side);
    side.innerHTML = this.busy
      ? `<div class="empty"><h1>${t`One moment`}</h1><p>${esc(this.busy)}</p></div>`
      : pages[V.n === 'channel' ? V.tab : V.n](this, V.ch);
    const box = side.querySelector('[data-tv]');
    if (box) {
      box.prepend(this.tv);
      if (this.screen.current !== V.ch) this.screen.load(V.ch);
    }
    side.scrollTop = top;
    focusBack(side, keep);
    this.size();
    this.paint();
    if (V.tab === 'sound') this.music.paint();
  }
  tabs() {
    const V = this.view,
      c = V.ch,
      bar = $('tabs');
    bar.hidden = !c || V.n === 'saved';
    if (bar.hidden) return;
    const can = k => c.editable && (c.wad || !['start', 'id'].includes(k)),
      html = `<div role="tablist">${TABS()
        .filter(([k]) => k === 'overview' || can(k))
        .map(([k, pen, name]) =>
          button('tab', `<span>${name}</span>`, { pen, tab: k, cls: V.tab === k ? 'on' : '', pressed: V.tab === k, title: name }),
        )
        .join(
          '',
        )}</div><div class="does">${round('undo', 'undo', c.past.length ? t`Undo: ${c.past.at(-1).label}` : t`Undo`, { off: !c.past.length })}${round('redo', 'redo', c.future.length ? t`Redo: ${c.future.at(-1).label}` : t`Redo`, { off: !c.future.length })}${button('save', `<span>${c.wad ? t`Save WAD` : t`Save banner`}</span>`, { pen: 'save', cls: 'main', off: !c.changed, title: c.wad ? t`Save WAD` : t`Save banner` })}</div>`;
    if (this.tabsNow !== html) bar.innerHTML = this.tabsNow = html;
  }
  listed() {
    const nav = $('list'),
      html = `<div class="bar"><b>${t`Channels`}</b>${round('open', 'open', t`Open WAD`)}</div><ul>${this.items
        .map((c, i) => {
          const on = c === this.ch;
          return `<li><button type="button" class="cell" data-act="item" data-k="${i}"${on ? ' aria-current="true"' : ''}><span class="pic"><canvas data-icon="${i}"></canvas>${rim}${c.level && c.level !== 'ok' ? `<s class="${c.level}" title="${esc(c.checks[0].title)}"></s>` : ''}</span><b>${esc(c.label(this.lang))}</b><small>${c.changed ? t`not saved yet` : esc(c.wad ? c.code : t`Banner file`)}</small></button><button type="button" class="x" data-act="close" data-k="${i}" title="${t`Close`}" aria-label="${t`Close`}"></button></li>`;
        })
        .join('')}</ul>`;
    nav.classList.toggle('none', !this.items.length);
    if (this.listNow !== html) nav.innerHTML = this.listNow = html;
    this.fill();
  }
  // Unused places, as many as fit into the window
  fill() {
    const ul = $('list').querySelector('ul');
    if (!ul?.clientWidth) return;
    const n = ul.querySelectorAll('.cell').length,
      cols = getComputedStyle(ul).gridTemplateColumns.split(' ').length,
      strip = matchMedia('(max-width: 900px)').matches,
      line = 12,
      w = (ul.clientWidth - 28 - 10 * (cols - 1)) / cols,
      low = ((w - 12) * 96) / (this.wide ? 175 : 128) + 12 + line,
      used = Math.ceil(n / cols),
      high = (ul.querySelector('.cell')?.offsetHeight ?? 0) + line,
      want = strip ? 0 : used * cols - n + cols * Math.max(0, Math.floor((ul.clientHeight - 24 - used * high) / low)),
      old = ul.querySelectorAll('.free');
    for (let i = old.length; i > want; i--) old[i - 1].remove();
    for (let i = old.length; i < want; i++)
      ul.insertAdjacentHTML(
        'beforeend',
        `<li class="free" aria-hidden="true"><span class="pic"><canvas data-snow="${i}"></canvas>${rim}</span></li>`,
      );
  }
  checked(c) {
    this.tabs();
    this.listed();
    if (c === this.ch && this.view.tab === 'overview') this.redraw();
    else if (c === this.ch) this.editor.checked();
  }
  // After a change of the open channel
  changed(c) {
    if (c !== this.ch) return this.listed();
    this.redraw();
  }
  playing() {
    if (this.view.n !== 'channel') return;
    const on = !!this.player.now;
    for (const b of document.querySelectorAll('[data-act=music]')) {
      b.setAttribute('aria-pressed', on);
      b.querySelector('i')?.classList.toggle('stop', on);
    }
    this.music.paint();
  }

  // ---------- pictures that move ----------
  start() {
    this.tv = document.createElement('canvas');
    this.tv.id = 'tv';
    this.screen = new W.DrawnScreen(this.tv, { start: c => say(this.startText(c), 6000), leave: () => this.back() });
    this.full = document.createElement('canvas');
    this.icons = new W.Renderer(this.full, { preserveDrawingBuffer: true });
    const d = W.cellPath();
    $('cell-line').setAttribute('d', d);
    document.querySelector('#cell path').setAttribute('d', d);
    this.shape(store.get('aspect', 'wide') !== 'std');
    this.screen.setLang(this.lang);
    const pos = e => {
      const r = this.tv.getBoundingClientRect();
      return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
    };
    this.tv.onpointermove = e => (this.at = pos(e));
    this.tv.onpointerleave = () => {
      this.at = null;
      this.screen.move(null);
    };
    this.tv.onclick = e => this.screen.click(...pos(e));
    let t0 = performance.now(),
      rest = 0;
    const loop = now => {
      requestAnimationFrame(loop);
      rest = Math.min(6, rest + (now - t0) * 0.06);
      t0 = now;
      const n = Math.floor(rest + 0.02);
      if (!n) return;
      rest -= n;
      this.tick(n);
    };
    requestAnimationFrame(loop);
  }
  tick(n) {
    this.frame += n;
    this.editor.tick(n);
    if (this.tv.isConnected) {
      this.size();
      if (!this.paused) this.screen.tick(n);
      if (this.at) this.screen.move(...this.at);
      this.screen.draw();
    }
    if (this.frame % 2 < n) this.paint();
    if (this.frame % 4 < n)
      for (const c of document.querySelectorAll('canvas[data-snow]')) {
        if (c.width !== 350) {
          c.width = 350;
          c.height = 192;
        }
        c.getContext('2d').drawImage(W.snow((still.matches ? 0 : this.frame >> 2) + c.dataset.snow * 5), 0, 0);
      }
    if (this.player.now && this.view.tab === 'sound') this.music.paint();
  }
  shape(wide) {
    this.wide = this.screen.wide = this.icons.wide = wide;
    store.set('aspect', wide ? 'wide' : 'std');
    $('aspect').textContent = wide ? '16:9' : '4:3';
    const root = document.documentElement.style,
      w = wide ? 832 : 608,
      d = W.screenPath(w);
    root.setProperty('--tv', `${w} / 456`);
    root.setProperty('--cell', wide ? '175 / 96' : '128 / 96');
    for (const m of [document.querySelector('#tube path'), $('tube-line')]) {
      m.setAttribute('d', d);
      m.setAttribute('transform', `scale(${1 / w} ${1 / 456})`);
    }
  }
  size() {
    const { tv } = this,
      d = Math.min(3, devicePixelRatio || 1),
      w = Math.round(tv.clientWidth * d),
      h = Math.round(tv.clientHeight * d);
    if (w && h && (tv.width !== w || tv.height !== h)) {
      tv.width = w;
      tv.height = h;
    }
  }
  // Every icon is drawn on one hidden picture and copied from there to its place on the page
  paint() {
    const { full } = this;
    for (const c of document.querySelectorAll('canvas[data-icon]')) {
      const r = c.getBoundingClientRect(),
        ch = c.dataset.icon === 'now' ? this.ch : this.items[c.dataset.icon],
        D = r.width && r.bottom > 0 && r.top < innerHeight && ch?.doc('icon');
      if (!D) continue;
      const d = Math.min(2, devicePixelRatio || 1),
        w = Math.round(r.width * d),
        h = Math.round(r.height * d);
      if (c.width !== w || c.height !== h) {
        c.width = w;
        c.height = h;
      }
      if (full.width < w || full.height < h) {
        full.width = Math.max(full.width, w);
        full.height = Math.max(full.height, h);
      }
      try {
        D.scene.seek(this.paused ? D.once : this.frame);
        this.icons.begin([255, 255, 255]);
        this.icons.draw(D.scene, { sx: 4.75, sy: 4.75 });
      } catch (e) {
        console.error(e);
        continue;
      }
      const g = c.getContext('2d');
      g.imageSmoothingQuality = 'high';
      g.drawImage(full, 0, 0, w, h);
    }
  }
  startText(c) {
    const L = c.launch,
      id = L?.game ?? L?.title;
    if (!L) return t`Preview only. On the Wii the channel starts here.`;
    return id
      ? t`Preview only. On the Wii, ${L.loader} would now start ${id}.`
      : t`Preview only. On the Wii, ${L.loader} would now open.`;
  }

  // ---------- doing something ----------
  async act(name, d = {}, e = null) {
    if (this.view.n === 'channel' && PICTURES.includes(this.view.tab) && this.editor.acts[name])
      return this.editor.acts[name](d, e);
    if (this.view.tab === 'sound' && this.music.acts[name]) return this.music.acts[name](d, e);
    const f = own[name] ?? acts[name];
    if (f) return f(this, d, e);
    console.warn('no such act', name);
  }
  async run_(f) {
    try {
      await f();
    } catch (x) {
      this.fail(x);
    }
  }
  fail(x) {
    console.error(x);
    this.busy = '';
    document.body.classList.remove('working');
    say(t`That did not work: ${x.message}`, 8000);
    this.redraw();
  }
  async wait(text) {
    this.busy = text;
    this.redraw();
    if (text) await new Promise(r => setTimeout(r, 20));
  }

  // ---------- files ----------
  async open(files, stay = false) {
    const made = [],
      bad = [];
    let i = 0;
    for (const f of files) {
      if (!f.quick) await this.wait(t`Reading ${++i} of ${files.length}: ${f.name}`);
      try {
        const bytes = new Uint8Array(await f.arrayBuffer()),
          c = await Channel.open(f.name, bytes),
          old = this.items.find(x => x.fullId === c.fullId && x.file === c.file);
        if (old && equalBytes(old.bytes, bytes)) {
          made.push(old);
          continue;
        }
        c.setLanguage(this.lang);
        c.listeners.add(c => this.changed(c));
        this.items.push(c);
        made.push(c);
      } catch (e) {
        console.error(e);
        bad.push([f.name, e.message]);
      }
    }
    this.busy = '';
    for (const c of this.items) c.check();
    if (made.length && !stay) this.go({ n: 'channel', ch: made[0], tab: 'overview' });
    else this.redraw();
    if (bad.length) say(bad.map(([n, why]) => `${n}: ${why}`).join('\n'), 9000);
    return made;
  }
  async received(files, at = null) {
    files = files.filter(f => !/^(desktop\.ini|thumbs\.db|\.ds_store)$/i.test(f.name));
    const of = k => files.filter(f => kindOf(f) === k),
      wads = of('wad'),
      other = files.filter(f => kindOf(f) !== 'wad'),
      c = this.ch?.editable ? this.ch : null;
    if (wads.length) return this.open(wads);
    if (!other.length) return say(t`There are no files for this page in it.`);
    const f = other[0],
      k = kindOf(f);
    if (!k) return say(t`${f.name}: this page opens WAD files, pictures and music.`, 7000);
    if (!c) return say(t`Open a WAD first, then you can put this file into it.`, 6000);
    if (k === 'font')
      return this.view.tab in this.editor.docsOf
        ? this.editor.useFont(f)
        : say(t`Fonts can be used for texts in the icon or banner.`);
    if (k === 'sound') {
      const yes = await ask(t`Use this music?`, f.name, [
        ['yes', t`Replace the music of “${c.label(this.lang)}”`, t`Undo brings the old one back.`, 'note'],
      ]);
      if (yes) await this.useMusic(c, f);
      return;
    }
    if (PICTURES.includes(this.view.tab)) return this.editor.dropped(of('picture'), at);
    const to = await ask(t`Where should this picture go?`, f.name, [
      ['icon', t`Into the icon`, t`The small picture in the Wii Menu`, 'frame'],
      ['banner', t`Into the banner`, t`The large picture after clicking the channel`, 'image'],
    ]);
    if (!to) return;
    this.tab(to, c);
    return this.editor.dropped(of('picture'));
  }
  async useMusic(c, file) {
    await this.wait(t`Reading ${file.name}`);
    const S = await readMusic(file);
    this.busy = '';
    this.player.stop(true);
    c.commit({ sound: S }, t`Music`);
    this.tab('sound', c);
    if (S.tune.n / S.tune.rate > MUSIC_MAX && !S.raw)
      say(t`A channel plays at most ${MUSIC_MAX} seconds. Choose the part you like with the two markers.`, 9000);
    this.player.play(c, S);
  }
  iconFull(c) {
    try {
      const D = c.doc('icon');
      return D.size() > W.ICON_SIZE || D.heap() > W.ICON_HEAP;
    } catch {
      return false; // damaged or missing, the message says so
    }
  }
  async save(list) {
    document.body.classList.add('working');
    say(t`Putting the file together …`, 0);
    await new Promise(r => setTimeout(r, 30));
    const out = [],
      bad = [];
    for (const c of list)
      try {
        const S = c.now,
          bytes = await c.build();
        out.push([c, bytes, S]);
      } catch (e) {
        console.error(e);
        bad.push(e.message);
      }
    document.body.classList.remove('working');
    say('');
    if (list.length === 1 && bad.length && this.iconFull(list[0])) {
      this.tab('icon');
      return say(
        t`Not saved: this icon takes up too much room, a Wii would no longer start. On the left you see how much has to go.`,
        9000,
      );
    }
    if (bad.length) say(bad.join('\n'), 12000);
    if (!out.length) return this.redraw();
    if (out.length === 1) download(cleanName(out[0][0].fileName(this.lang)), out[0][1]);
    else {
      const names = new Set();
      download(
        'wii-channels.zip',
        W.zip(
          out.map(([c, b]) => {
            let n = cleanName(c.fileName(this.lang)),
              k = 2;
            while (names.has(n.toLowerCase())) n = cleanName(c.fileName(this.lang)).replace(/(\.\w+)$/, ` (${k++})$1`);
            names.add(n.toLowerCase());
            return [n, b];
          }),
        ),
      );
    }
    for (const [c, , S] of out) c.saved = S;
    if (!bad.length) this.go({ n: 'saved', ch: out[0][0], list: out.map(x => x[0]) });
    else this.redraw();
  }
  help() {
    const d = $('help');
    d.innerHTML = `<div class="top"><h1>${t`Shortcuts`}</h1>${round('help', 'close', t`Close`)}</div><div class="keys">${helpHtml(esc)}</div>`;
    if (d.open) d.close();
    else d.showModal();
  }
}

// What the buttons outside of a single page do
const own = {
  home: a => a.go({ n: 'home' }),
  back: a => a.back(),
  help: a => a.help(),
  open: async (a, d) => {
    const f = await choose(WADS, true);
    if (f.length) await a.open(f, !!d.stay);
  },
  item: (a, { k }) => {
    const c = a.items[k],
      tab = a.view.n === 'channel' && c.editable && (c.wad || !['start', 'id'].includes(a.view.tab)) ? a.view.tab : 'overview';
    if (c === a.ch && a.view.n === 'channel') return a.tab('overview');
    if (PICTURES.includes(tab) && !c.doc(tab)) return a.tab('overview', c);
    a.go({ n: 'channel', ch: c, tab });
  },
  channel: (a, { by }) => {
    const n = a.items.length;
    if (!n) return;
    const k = a.ch ? (a.items.indexOf(a.ch) + +by + n) % n : 0;
    if (a.items[k] !== a.ch) own.item(a, { k });
  },
  close: async (a, { k }) => {
    const c = a.items[k];
    if (
      c.changed &&
      !(await ask(t`Close “${c.label(a.lang)}”?`, t`Your changes to it are not saved yet.`, [
        ['yes', t`Close without saving`, '', 'close'],
      ]))
    )
      return;
    if (a.player.now?.of === c) a.player.stop(true);
    if (a.screen.current === c) a.screen.load(null);
    a.items.splice(a.items.indexOf(c), 1);
    for (const x of a.items) x.check();
    if (a.ch === c)
      a.go(a.items.length ? { n: 'channel', ch: a.items[Math.min(k, a.items.length - 1)], tab: 'overview' } : { n: 'home' });
    else a.redraw();
  },
  tab: (a, { tab }) => a.tab(tab),
  save: a => a.ch && (a.ch.changed ? a.save([a.ch]) : say(t`Nothing has been changed yet.`)),
  'save-all': a => {
    const L = a.items.filter(c => c.changed);
    return L.length ? a.save(L) : say(t`Nothing has been changed yet.`);
  },
  undo: a => {
    const x = a.ch.undo();
    say(x ? t`Undone: ${x.label}` : t`There is nothing to undo.`, 2500);
  },
  redo: a => {
    const x = a.ch.redo();
    say(x ? t`Done again: ${x.label}` : t`There is nothing to do again.`, 2500);
  },
  play: a => {
    a.paused = !a.paused;
    a.redraw();
  },
  restart: a => {
    a.screen.bt = 0;
    a.paused = false;
    a.redraw();
  },
  music: a => {
    const S = a.ch?.music;
    if (a.player.now) return a.player.stop();
    if (S) a.player.play(a.ch, S);
    else say(t`This channel has no music.`);
  },
  night: a => {
    dark(!W.night);
    store.set('night', W.night ? '1' : '0');
    a.redraw();
  },
};
const equalBytes = (a, b) => a.length === b.length && a.every((x, i) => x === b[i]);
const still = matchMedia('(prefers-reduced-motion: reduce)');

// ---------- settings ----------
const app = new App();
const dark = v => {
  document.documentElement.classList.toggle('night', (W.night = v));
  $('night').setAttribute('aria-pressed', v);
  app.screen?.wipe();
  document.querySelector('meta[name=theme-color]').content = v ? '#1d1f26' : '#ced0d8';
};
const speak = () => {
  W.ui = $('ui').value;
  document.documentElement.lang = W.ui;
  document.title = t`ForwardMii: change Wii channels in your browser`;
  for (const e of document.querySelectorAll('[data-t]')) {
    e.dataset.t ||= e.textContent.trim();
    e.textContent = W.say(e.dataset.t);
    if (e.parentElement.matches('.ib')) e.parentElement.title = e.textContent;
  }
};
const volume = () => {
  const v = $('vol').value / 100;
  $('vol').style.setProperty('--v', v);
  app.player.volume(v);
};
function settings() {
  const german = (navigator.language ?? '').startsWith('de');
  for (const [k, d] of [
    ['ui', german ? 'de' : 'en'],
    ['region', 'EU'],
    ['lang', german ? 'GER' : 'ENG'],
    ['vol', '60'],
  ])
    $(k).value = store.get(k, d);
  Object.assign(Channel.set, { region: $('region').value, lang: $('lang').value });
  speak();
  $('ui').onchange = () => {
    store.set('ui', (W.ui = $('ui').value));
    speak();
    app.listNow = app.tabsNow = null;
    app.editor.unmount();
    for (const c of app.items) c.check();
    app.redraw();
  };
  for (const k of ['region', 'lang'])
    $(k).onchange = () => {
      store.set(k, $(k).value);
      Channel.set[k] = $(k).value;
      app.screen.setLang(app.lang);
      for (const c of app.items) {
        c.setLanguage(app.lang);
        c.check();
      }
      app.listNow = null;
      app.redraw();
    };
  $('aspect').onclick = () => {
    app.shape(!app.wide);
    app.screen.setLang(app.lang);
    app.editor.unmount();
    app.redraw();
  };
  $('vol').oninput = () => {
    store.set('vol', $('vol').value);
    volume();
  };
  $('settings').onsubmit = e => e.preventDefault();
}

// ---------- mouse, keyboard, files ----------
function wire() {
  for (const box of [document.querySelector('main'), $('help')])
    box.addEventListener('click', e => {
      const b = e.target.closest('[data-act]');
      if (!b || b.disabled || !b.dataset.act) return;
      const { act, ...d } = b.dataset;
      if (e.detail) b.blur(); // after a click the keys belong to the page again, not to the button
      app.run_(() => app.act(act, d, e));
    });
  const side = $('side');
  const change = (e, done) => {
    const k = e.target.dataset?.in;
    if (!k) return;
    const V = app.view,
      f =
        V.n === 'channel' && PICTURES.includes(V.tab)
          ? app.editor.changes[k]
          : (V.tab === 'sound' && app.music.changes[k]) || changes[k];
    if (f) app.run_(() => f(e.target, done, app));
  };
  side.addEventListener(
    'input',
    e => (e.target.type === 'range' || e.target.type === 'color' || e.target.matches('textarea')) && change(e, false),
  );
  side.addEventListener('change', e => change(e, true));
  side.addEventListener('keydown', e => {
    if (e.key === 'Enter' && e.target.matches('input[type=text]')) e.target.blur();
  });
  side.addEventListener('submit', e => e.preventDefault());
  // Leaving a text field draws the page anew. A button that is being pressed must not vanish because of that
  addEventListener('pointerdown', e => (app.held = !!e.target.closest?.('button,input,select,label')), true);
  for (const n of ['pointerup', 'pointercancel'])
    addEventListener(n, e =>
      setTimeout(() => {
        app.held = false;
        if (e.target.type === 'range') e.target.blur();
        if (app.late) app.redraw();
      }),
    );
  addEventListener('keydown', e => {
    if (e.defaultPrevented || document.querySelector('dialog[open]:not(#help), #menu')) return;
    const el = e.target,
      typing = el.matches?.('textarea, input:not([type=checkbox], [type=radio], [type=range], [type=color]), select');
    if ($('help').open) {
      if (['?', 'F1'].includes(e.key)) {
        e.preventDefault();
        app.help();
      }
      return;
    }
    if (typing) {
      if (e.key === 'Escape') {
        e.preventDefault();
        if (el.matches('input')) el.value = el.defaultValue;
        el.blur();
        return;
      }
      if (!(e.ctrlKey || e.metaKey) || !['s', 'o'].includes(e.key.toLowerCase())) return;
      el.blur(); // takes over what was typed before saving
    }
    if (document.querySelector('#settings:popover-open') && e.key === 'Escape') return;
    if (el.matches?.('button, summary, input[type=checkbox], input[type=radio]') && [' ', 'Enter'].includes(e.key)) return;
    if (el.matches?.('input[type=range], input[type=radio]') && /^(Arrow|Home|End|Page)/.test(e.key) && !e.ctrlKey && !e.altKey)
      return;
    const s = find(e, app.places);
    if (!s) return;
    e.preventDefault();
    if (e.repeat && !s.repeat) return;
    app.run_(() => app.act(s.act, { ...s.data, key: 1 }, e));
  });
  addEventListener('popstate', e => app.walked(e.state));
  addEventListener('resize', () => {
    app.fill();
    app.music.paint();
  });
  addEventListener('beforeunload', e => {
    if (app.items.some(c => c.changed)) e.preventDefault();
  });
  document.addEventListener('visibilitychange', () => document.hidden && app.player.now && app.player.stop());
  addEventListener('dragover', e => {
    e.preventDefault();
    document.body.classList.add('drop');
  });
  addEventListener('dragleave', e => {
    if (!e.relatedTarget) document.body.classList.remove('drop');
  });
  const walk = async e => {
    if (e.isFile) return [await new Promise((r, x) => e.file(r, x))];
    const rd = e.createReader(),
      out = [];
    for (;;) {
      const l = await new Promise((r, x) => rd.readEntries(r, x));
      if (!l.length) return out;
      for (const c of l) out.push(...(await walk(c)));
    }
  };
  addEventListener('drop', e => {
    e.preventDefault();
    document.body.classList.remove('drop');
    const plain = [...e.dataTransfer.files],
      entries = [...e.dataTransfer.items].map(i => i.webkitGetAsEntry?.()).filter(Boolean),
      at = [e.clientX, e.clientY];
    app.run_(async () => {
      const f = entries.length ? (await Promise.all(entries.map(walk))).flat() : plain;
      if (f.length) await app.received(f, at);
    });
  });
  // The clipboard: elements of the editor first, then pictures and text from other programs
  const typing = e => e.target.matches?.('textarea, input:not([type=checkbox], [type=radio], [type=range], [type=color])');
  for (const n of ['copy', 'cut'])
    document.addEventListener(n, e => {
      if (typing(e) || String(getSelection()) || !app.places.has('element')) return;
      e.preventDefault();
      app.run_(() => app.editor.copy(n === 'cut', e.clipboardData));
    });
  document.addEventListener('paste', e => {
    if (typing(e) || !e.clipboardData) return;
    const f = [...e.clipboardData.files],
      text = e.clipboardData.getData('text/plain');
    if (app.places.has('editor')) {
      e.preventDefault();
      app.run_(() => app.editor.paste(f, text));
    } else if (f.length) {
      e.preventDefault();
      app.run_(() => app.received(f));
    }
  });
}

history.replaceState({ run: app.run, pos: 0 }, '');
settings();
try {
  app.start();
  dark(store.get('night', matchMedia('(prefers-color-scheme: dark)').matches ? '1' : '0') === '1');
  volume();
  wire();
  app.redraw();
} catch (e) {
  console.error(e);
  $('side').innerHTML =
    `<h1>${t`The preview does not start`}</h1><p>${esc(e.message)}</p><p class="soft">${t`This page needs a current browser with WebGL2.`}</p>`;
}
globalThis.forwardmii = app; // for the tests
