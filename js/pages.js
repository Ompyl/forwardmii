// The pages next to the banner editor: start page, overview of a channel, name, music, what it starts, channel ID, and "saved".
// Each page is a function that gives back its HTML. What its buttons do stands in acts, what its fields do in changes.
import { W } from './core/index.js';
import {
  t,
  esc,
  ic,
  button,
  round,
  choice,
  check,
  field,
  code,
  rim,
  rimTv,
  ask,
  choose,
  download,
  say,
  number,
  cleanName,
  WADS,
} from './ui.js';
import { Channel, seconds } from './channel.js';
import { demo } from './demo.js';

const LANGS = () => ({
  ENG: t`English`,
  GER: t`German`,
  FRA: t`French`,
  SPA: t`Spanish`,
  ITA: t`Italian`,
  NED: t`Dutch`,
  JPN: t`Japanese`,
  KOR: t`Korean`,
  CHN: t`Chinese (simplified)`,
  CHT: t`Chinese (traditional)`,
});
const PART = () => ({ names: t`Name`, icon: t`Icon`, banner: t`Banner`, sound: t`Music`, start: t`Start`, id: t`Channel ID` });
const word = l =>
  ({
    brick: t`Brick risk: do not install`,
    bad: t`Problems found`,
    same: t`Another open channel has the same ID`,
    ok: t`No problems found`,
  })[l] ?? '';

export const duration = s => `${number(s, 1)} s`;
const startLine = c => {
  const L = c.launch,
    id = L?.game ?? L?.title;
  if (!L) return t`own program, stays as it is`;
  return L.app ? `${L.loader} (${L.app})` : id ? `${L.loader} → ${id}` : L.loader;
};
const about = (a, c, k) => {
  if (k === 'names') return esc(c.title(a.lang));
  if (k === 'start') return esc(startLine(c));
  if (k === 'id') return esc(c.code);
  if (k === 'sound') {
    const S = c.music;
    return S ? `${duration(seconds(S))}, ${S.loop ? t`loops` : t`plays once`}` : t`No music`;
  }
  const D = c.doc(k);
  if (!D) return esc(c.O.banner.parts[k]?.error ?? t`missing`);
  const n = [...D.files.keys()].filter(x => /\.tpl$/i.test(x)).length;
  return `${n === 1 ? t`1 picture` : t`${n} pictures`}${D.phases.length ? `, ${t`with movement`}` : ''}`;
};
const HINT = () => ({
  names: t`What the Wii Menu shows when you point at the channel`,
  icon: t`The small moving picture in the Wii Menu`,
  banner: t`The large moving picture after clicking the channel`,
  sound: t`Plays while the banner is open`,
  start: t`Which game or app the channel opens`,
  id: t`Tells channels apart, no two may have the same`,
});
const stage = (a, c) => `<aside><div class="tv" data-tv>${rimTv}</div>
  <div class="under"><button type="button" class="flip" data-act="tab" data-tab="icon" title="${t`Icon`} (3)"><span class="pic"><canvas data-icon="now"></canvas>${rim}</span></button>
  <div><small>${t`This is how it moves on the Wii. The icon is in the Wii Menu, the banner opens after a click.`}</small><div>${round('restart', 'again', t`From the beginning`)}${round('play', a.paused ? 'play' : 'pause', a.paused ? t`Play` : t`Pause`, { pressed: undefined })}${c.music ? musicButton(a) : ''}</div></div></div></aside>`;
export const musicButton = a => {
  const on = !!a.player.now;
  return `<button type="button" class="play" data-act="music" aria-pressed="${on}" title="${t`Music on or off`} (M)" aria-label="${t`Music on or off`}"><i${on ? ' class="stop"' : ''}></i></button>`;
};
const two = (a, c, html) => `<div class="two"><div>${html}</div>${stage(a, c)}</div>`;

// What the check found
const verdict = c => {
  const note = c.checks.filter(x => x.level === 'note'),
    hard = c.checks.filter(x => x.level !== 'note'),
    show = x => `<div class="check ${x.level}"><b>${esc(x.title)}</b><p>${esc(x.text)}</p></div>`;
  return `<div class="verdict ${c.level}">${word(c.level)}</div>${hard.map(show).join('')}${note.length ? `<details><summary>${note.length === 1 ? t`1 note` : t`${note.length} notes`}</summary>${note.map(show).join('')}<p class="soft hint">${t`Only the file is checked, not your console.`}</p></details>` : ''}`;
};

export const pages = {
  home: a => `<div class="col"><h1>${t`Change a Wii channel`}</h1><p class="soft">${t`Open a WAD and change its name, icon, banner, movements, music and what it starts. Everything stays in your browser, nothing is uploaded.`}</p>
    <button type="button" class="dropzone" data-act="open"><i class="drawn">${ic('open')}</i><b>${t`Drop a WAD here`}</b><span>${t`or click to choose one. Banner files (opening.bnr) work too.`}</span></button>
    <div class="choices small">${choice('demo', t`Try it with an example`, t`A small banner made for this page, to play around with`, { pen: 'wand' })}${choice('help', t`Keyboard shortcuts`, t`Almost everything works without the mouse. Press ? at any time.`, { pen: 'keys' })}</div>
    <h2>${t`How it works`}</h2><ol class="guide"><li>${t`Open a WAD. The file on your computer is never changed.`}</li><li>${t`Click what you want to change. You see every change at once, and undo always works.`}</li><li>${t`Save. You get a new WAD, which you install with a WAD manager.`}</li></ol>
    <p class="beta"><b>${t`Before installing`}</b> ${t`Changed channels were tested in the Dolphin emulator, not on a real Wii yet. Make a BootMii backup of the NAND first; with it a Wii can always be rescued.`}</p></div>`,

  overview(a, c) {
    if (!c.editable)
      return `<div class="col"><h1>${esc(c.O.banner ? c.title(a.lang) : c.file)}</h1><p class="soft">${t`This file can be looked at, but not changed.`}</p>${verdict(c)}${facts(a, c)}</div>`;
    const kinds = ['names', 'icon', 'banner', 'sound', ...(c.wad ? ['start', 'id'] : [])],
      name = PART(),
      hint = HINT();
    return two(
      a,
      c,
      `<h1>${esc(c.title(a.lang))}</h1><p class="soft">${t`What would you like to change?`}</p>
      <ul class="bricks">${kinds.map(k => `<li><button type="button" class="piece" data-act="tab" data-tab="${k}" title="${hint[k]}">${k === 'icon' ? `<span class="pic"><canvas data-icon="now"></canvas>${rim}</span>` : `<i class="${k}"></i>`}<span><b>${name[k]}</b><small>${about(a, c, k)}</small><small class="soft">${hint[k]}</small></span></button></li>`).join('')}</ul>
      <div class="tools">${button('look', t`Take the look of another channel`, { pen: 'swap', title: t`Icon, banner and music from another WAD` })}</div>
      ${verdict(c)}${facts(a, c)}`,
    );
  },

  names(a, c) {
    const N = c.names,
      own = N[a.lang] ?? N.ENG ?? Object.values(N)[0] ?? [''],
      several = c.manyNames ?? new Set(Object.values(N).map(x => x.join('\n'))).size > 1,
      L = LANGS(),
      line = (l, i, v, label) =>
        `<input type="text" data-in="name" data-k="${l}" data-part="${i}" value="${esc(v ?? '')}" maxlength="20" spellcheck="false" autocomplete="off" aria-label="${label}">`;
    return two(
      a,
      c,
      `<h1>${t`Name`}</h1><p class="soft">${t`The Wii Menu shows it in a bubble when you point at the channel. Up to 20 characters per line.`}</p>
      ${
        several
          ? `<div class="names"><b></b><b>${t`Name`}</b><b>${t`Second line`}</b>${Object.entries(L)
              .filter(([l]) => !['CHN', 'CHT'].includes(l) || N[l])
              .map(([l, n]) => `<span>${n}</span>${line(l, 0, N[l]?.[0], n)}${line(l, 1, N[l]?.[1], `${n}, ${t`Second line`}`)}`)
              .join('')}</div>`
          : `${field('name', t`Name`, own[0], 'data-k="all" data-part="0" maxlength="20"')}${field('name', t`Second line`, own[1] ?? '', 'data-k="all" data-part="1" maxlength="20"')}<p class="soft hint">${t`Most channels leave the second line empty.`}</p>`
      }
      ${check('several', t`A different name for each language`, several)}`,
    );
  },

  sound: (a, c) => two(a, c, a.music.html(c)),

  start(a, c) {
    const L = c.launch,
      id = L?.game ?? L?.title ?? '';
    if (!L)
      return two(
        a,
        c,
        `<h1>${t`Start`}</h1><div class="card"><i class="start"></i><span><b>${t`Own program`}</b><small>${t`This channel contains its own program, for example a WiiWare game or homebrew. It is taken over unchanged.`}</small></span></div>${paths(c)}<div class="tools">${c.dol ? button('save-dol', t`Save the program as a file`, { pen: 'save' }) : ''}</div>`,
      );
    const canGame = !!id && !!c.dol && !!W.changeGame(c.dol, id, id),
      canDisk = W.canUseSd(L) && !!c.dol && !!W.changeArgs(c.dol, L.args),
      canApp = !!L.app && !!c.dol && !!W.changeApp(c.dol, L.app, L.args);
    return two(
      a,
      c,
      `<h1>${t`Start`}</h1><div class="card"><i class="start"></i><span><b>${esc(L.loader)}</b><small>${L.app ? t`The channel opens this app from the SD card or USB drive.` : L.inside ? t`This program is included in the WAD and starts the game.` : t`The channel opens this loader, and the loader starts the game.`}</small></span></div>
      ${canGame ? `${field('game', t`Game ID`, id, `maxlength="${id.length}" autocapitalize="characters"`)}<p class="soft hint">${id.length === 6 ? t`Six characters, like RMCP01. It is usually in the name of the game file. Custom games have their own, for example SMNE03.` : t`Four characters, the ID of an installed channel or WiiWare game.`}</p>` : id ? `<p>${t`Starts the game ${code(id)}. This program does not let its game be changed.`}</p>` : `<p class="soft">${t`No game is entered in this program, so there is nothing to change.`}</p>`}
      ${canDisk ? `<div class="line"><span>${t`The game is on`}</span>${diskSeg(L.sd)}</div><p class="soft hint">${t`Without this hint the loader looks for games on the USB drive.`}</p>` : L.loader === 'WiiFlow' ? `<p class="soft hint">${t`WiiFlow looks for the games on the drive chosen in its own settings.`}</p>` : ''}
      ${canApp ? `${field('path', t`Path`, L.app, 'maxlength="126"')}${field('args', t`Arguments`, L.args.join(' '), 'maxlength="240"')}<p class="soft hint">${t`Path of a .dol or .elf file, for example apps/nintendont/boot.dol. Most apps need no arguments.`}</p>` : ''}
      ${paths(c)}${c.dol ? `<div class="tools">${button('save-dol', t`Save the program as a file`, { pen: 'save' })}</div>` : ''}`,
    );
  },

  id(a, c) {
    const free = W.REG[c.region] === 'free',
      twin = a.items.find(x => x !== c && x.fullId === c.fullId);
    return two(
      a,
      c,
      `<h1>${t`Channel ID`}</h1><p class="soft">${t`The Wii tells channels apart by it. If you install a channel with an ID that is already there, it replaces the old one.`}</p>
      ${field('id', t`Channel ID`, c.code, 'maxlength="4" autocapitalize="characters"')}<p class="soft hint">${t`Four capital letters or digits. Keep it to replace the installed channel, change it to have both.`}</p>
      ${twin ? `<p class="note same">${t`“${esc(twin.label(a.lang))}” has the same ID.`}</p>` : ''}<div class="tools">${button('new-id', t`Suggest a free ID`, { pen: 'wand' })}</div>
      <h2>${t`Region`}</h2>${check('region', t`Runs on Wiis of every region`, free)}<p class="soft hint">${free ? t`The channel is region free.` : t`Now it is made for: ${W.REGNAME[W.REG[c.region]] ?? c.region}`}</p>`,
    );
  },

  saved(a, c) {
    const L = a.view.list ?? [c],
      apps = new Set(
        L.map(x => x.launch)
          .filter(l => l && !l.inside)
          .map(l => l.app ?? l.loader),
      );
    return `<div class="col"><h1>${t`Saved`}</h1><p class="soft">${L.length === 1 ? esc(cleanName(L[0].fileName(a.lang))) : t`${L.length} channels in wii-channels.zip`}. ${t`The file is in your download folder.`}</p>
      ${L.every(x => x.wad) ? `<h2>${t`How to install it`}</h2><ol class="guide"><li>${t`Make a BootMii backup of the NAND if you do not have one yet. With it a Wii can be rescued even if something goes wrong.`}</li><li>${L.length > 1 ? t`Unpack the ZIP and copy the WADs into the folder ${code('wad')} on the SD card.` : t`Copy the WAD into the folder ${code('wad')} on the SD card.`}</li>${apps.size ? `<li>${t`These have to be on the SD card or USB drive:`} ${[...apps].map(code).join(', ')}</li>` : ''}<li>${t`Start a WAD manager in the Homebrew Channel, for example YAWM ModMii Edition, and install the WAD.`}</li><li>${t`Go back to the Wii Menu, the channel is there. Keep the WAD: the WAD manager can remove the channel with it again.`}</li></ol>` : `<p>${t`This is a banner file without a channel around it.`}</p>`}
      <div class="tools">${button('back', t`Back to the channel`, { pen: 'back' })}${button('home', t`Start page`, { pen: 'home' })}</div></div>`;
  },
};
const diskSeg = sd =>
  `<div class="seg" role="radiogroup">${[
    ['usb', t`USB drive`, !sd],
    ['sd', t`SD card`, sd],
  ]
    .map(
      ([v, n, on]) =>
        `<label class="${on ? 'on' : ''}"><input type="radio" name="disk" data-in="disk" value="${v}"${on ? ' checked' : ''}>${n}</label>`,
    )
    .join('')}</div>`;
const paths = c =>
  c.O.paths?.length && !c.launch?.app
    ? `<details><summary>${t`Paths in the program`}</summary><p class="soft">${c.O.paths.map(esc).join('<br>')}</p></details>`
    : '';
const facts = (a, c) => {
  const O = c.O,
    S = c.music,
    sig = { ok: t`Nintendo original`, fake: t`self-signed`, bad: t`invalid`, unknown: t`cannot be checked` },
    s = [O.tikSig, O.tmdSig],
    f = [[t`File`, c.file]];
  if (c.wad)
    f.push(
      [t`Region`, W.REGNAME[W.REG[c.region]] ?? c.region],
      ['IOS', O.ios || '–'],
      [t`Version`, O.version],
      [t`Space`, c.blocks === 1 ? t`1 block (${W.kb(O.size)})` : t`${W.num(c.blocks ?? 0)} blocks (${W.kb(O.size)})`],
      [t`Signature`, sig[['bad', 'unknown', 'fake'].find(x => s.includes(x)) ?? 'ok']],
    );
  if (S)
    f.push([t`Music`, `${duration(seconds(S))}, ${S.tune.channels.length > 1 ? 'Stereo' : 'Mono'}, ${W.num(S.tune.rate)} Hz`]);
  return `<details class="facts"><summary>${t`Details about the file`}</summary><dl>${f.map(([k, v]) => `<dt>${k}</dt><dd>${esc(v)}</dd>`).join('')}</dl></details>`;
};

const cleanGame = v => {
  v = v.trim();
  return v.length === 6
    ? v.slice(0, 3).toUpperCase() + (v[3] === 'x' ? 'x' : v[3].toUpperCase()) + v.slice(4).toUpperCase()
    : v.toUpperCase();
};
// An ID nobody here uses yet: the middle letters stay, so that it is still clear what it belongs to
const freeId = (a, c) => {
  const used = new Set(a.items.map(x => x.code)),
    end = c.code.slice(1, 4).replace(/A$/, 'X');
  for (const l of 'UXYZQVTKLMNBCDEFGHIJPRSW0123456789') if (!used.has(l + end) && l !== c.O.code[0]) return l + end;
  return 'U' + end;
};

export const acts = {
  demo: async a => {
    const old = a.items.find(c => c.example);
    if (old) return a.go({ n: 'channel', ch: old, tab: 'overview' });
    const b = demo(),
      [c] = await a.open([{ name: 'example.bnr', quick: true, arrayBuffer: async () => b.buffer }]);
    if (c) c.example = true;
  },
  look: async a => {
    const c = a.ch,
      from = await otherChannel(
        a,
        t`Take the look of another channel`,
        t`Icon, banner and music come from there. Name, ID and start stay.`,
      );
    if (!from) return;
    for (const kind of ['icon', 'banner']) if (from.doc(kind) && c.doc(kind)) takePart(c.docs[kind], from.docs[kind]);
    c.commit(
      { sound: from.now.sound ?? (from.music ? { ...from.music, raw: from.O.banner.parts.sound.raw } : c.now.sound) },
      t`Look of another channel`,
    );
    say(t`Taken over from “${from.label(a.lang)}”.`);
  },
  'save-dol': a => download(cleanName(`${a.ch.label(a.lang)} start.dol`), a.ch.dol),
  'new-id': a => a.ch.commit({ id: freeId(a, a.ch) }, t`Channel ID`),
};
// Puts a whole icon or banner in place of another one
export const takePart = (to, from) =>
  to.set({
    files: new Map(from.files),
    hints: new Map(from.state.hints),
    texts: new Map(from.state.texts),
    sources: new Map(from.state.sources),
  });
// Another channel: one that is open, or a file
export async function otherChannel(a, title, text) {
  const list = a.items.filter(c => c !== a.ch && c.editable),
    k = list.length
      ? await ask(title, text, [
          ['file', t`Choose a file`, t`WAD or banner file`, 'open'],
          ...list.slice(0, 12).map(c => [c, c.label(a.lang), c.wad ? c.code : t`Banner file`, 'view']),
        ])
      : 'file';
  if (k !== 'file') return k;
  const [f] = await choose(WADS);
  if (!f) return null;
  const c = await Channel.open(f.name, new Uint8Array(await f.arrayBuffer()));
  if (!c.editable) throw new Error(t`This file has no usable banner in it.`);
  c.setLanguage(a.lang);
  return c;
}

export const changes = {
  name: (el, done, a) => {
    const c = a.ch,
      { k, part } = el.dataset,
      v = el.value.trim();
    if (!done) return;
    const old = c.names,
      N = {};
    if (k === 'all') {
      const now = [...(old[a.lang] ?? old.ENG ?? Object.values(old)[0] ?? [''])];
      now[part] = v;
      if (!now[0]) return (say(t`A channel needs a name.`), a.redraw());
      for (const l of W.LANG) if (!['CHN', 'CHT'].includes(l) || old[l]) N[l] = now.filter(Boolean);
    } else {
      Object.assign(N, old);
      const now = [...(old[k] ?? [])];
      now[part] = v;
      now[0] ||= now[1] ?? '';
      if (now[0]) N[k] = [...new Set(now.filter(Boolean))];
      else delete N[k];
      if (!Object.keys(N).length) return (say(t`A channel needs a name.`), a.redraw());
    }
    c.commit({ names: N }, t`Name`);
  },
  several: (el, done, a) => {
    const c = a.ch,
      N = c.names;
    c.manyNames = el.checked;
    if (el.checked) return a.redraw();
    c.manyNames = undefined;
    const now = N[a.lang] ?? N.ENG ?? Object.values(N)[0];
    if (new Set(Object.values(N).map(x => x.join('\n'))).size > 1)
      c.commit({ names: Object.fromEntries(Object.keys(N).map(l => [l, now])) }, t`Name`);
    else a.redraw();
  },
  game: (el, done, a) => {
    const c = a.ch,
      L = c.launch,
      from = L.game ?? L.title,
      id = cleanGame(el.value);
    if (id === from) return a.redraw();
    if (!W.isGameId(id) || id.length !== from.length)
      return (
        say(from.length === 6 ? t`A game ID has six letters or digits.` : t`This ID has four letters or digits.`, 6000),
        a.redraw()
      );
    c.commit({ program: W.changeGame(c.dol, from, id) }, t`Game ID`);
  },
  disk: (el, done, a) => {
    const c = a.ch,
      L = c.launch;
    c.commit({ program: W.changeArgs(c.dol, W.diskArgs(L.loader, el.value === 'sd', L.args)) }, t`Drive`);
  },
  path: (el, done, a) => {
    const c = a.ch,
      L = c.launch,
      p = el.value.trim().replaceAll('\\', '/').replace(/^\/+/, '');
    if (!/^((sd|usb):\/)?[\x21-\x7e][\x20-\x7e]*\.(dol|elf)$/i.test(p))
      return (say(t`The path has to end in .dol or .elf, for example apps/nintendont/boot.dol`, 6000), a.redraw());
    if (p !== L.app) c.commit({ program: W.changeApp(c.dol, p, L.args) }, t`Path`);
  },
  args: (el, done, a) => {
    const c = a.ch,
      L = c.launch;
    c.commit({ program: W.changeApp(c.dol, L.app, el.value.trim().split(/\s+/).filter(Boolean)) }, t`Arguments`);
  },
  id: (el, done, a) => {
    const c = a.ch,
      id = el.value.trim().toUpperCase();
    if (id === c.code) return a.redraw();
    if (!/^[A-Z0-9]{4}$/.test(id)) return (say(t`A channel ID has four letters or digits.`, 6000), a.redraw());
    c.commit({ id }, t`Channel ID`);
  },
  region: (el, done, a) => {
    const c = a.ch,
      back = c.O.region === 3 ? { JP: 0, US: 1, EU: 2, KR: 4 }[Channel.set.region] : c.O.region;
    c.commit({ region: el.checked ? 3 : back }, t`Region`);
  },
};
