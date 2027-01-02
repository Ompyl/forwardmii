// What a forwarder channel starts: which loader, and which game it hands over
(() => {
const W = globalThis.W ??= {}, t = W.t;
// WiiGSC and Crap write the game ID next to one of these marks in the loader's program
const MARKS = { CFGUGX: 'USB Loader GX', CFGCNF: 'Configurable USB Loader', CFGWFL: 'WiiFlow', CFGYAL: 'Yet Another Loader', CFGNND: 'TriiForce', CFGUSB: 'USB Loader' };
const FOLDERS = { usbloader_gx: 'USB Loader GX', usbloadergx: 'USB Loader GX', usbloader_cfg: 'Configurable USB Loader', cfgloader: 'Configurable USB Loader', wiiflow: 'WiiFlow', wiiflow_lite: 'WiiFlow Lite', uloader: 'uLoader', nintendont: 'Nintendont' };
const EMPTY = new Set(['CRAPPY', 'GAMEID', 'LOADER', 'BOOTME']); // what stands there before a game is chosen
const APP = 'FORWARDMII-APP1\0', MARK = /(?:FORWARDMII|WADPREVIEW)-APP1\0/; // the start program from the folder forwarder/; the second mark is from before the page had its own name
const SD = /sdmode=1|^device=sdhc$/i; // tells the loader that the games are on the SD card
const PATH = /(?:(?:sd|usb\d?|fat\d?|ntfs\d?|%s):)?\/?apps\/[\w .\/\-]{2,90}\.(?:dol|elf)|(?:sd|usb\d?|fat):\/[\w .\/\-]{3,90}\.(?:dol|elf)/gi;
// A small x as the fourth letter stands for any region
const gameId = s => [...s.matchAll(/(?<![A-Za-z0-9])([A-Z0-9]{3}[A-Zx][A-Z0-9]{2})(?=\0)/g)].map(m => m[1]).find(x => !EMPTY.has(x) && !MARKS[x]);

W.latin = d => { let s = ''; for (let i = 0; i < d.length; i += 32768) s += String.fromCharCode(...d.subarray(i, i + 32768)); return s; };
W.programPaths = s => [...s.matchAll(PATH)].map(m => m[0].replace(/^%s:/, ''));

// s: the program as a string, code: the channel's own ID. Returns { loader, inside, game, title } or null.
// inside: the loader is part of the WAD; title: ID of an installed channel or WiiWare title instead of a disc game
W.launch = (s, code = '') => {
  const app = s.search(MARK); if (app >= 0) { const [path, args] = [[16, 128], [144, 256]].map(([o, n]) => s.slice(app + o, app + o + n).split('\0')[0]), id = args.split('\n').find(x => /^[A-Z0-9]{4}(?:..)?$/i.test(x)); return { loader: FOLDERS[path.toLowerCase().match(/apps\/([^/]+)\//)?.[1]] ?? path.split('/').at(-2) ?? path, inside: false, game: id?.length === 6 ? id : null, title: id?.length === 4 ? id : null, app: path, args: args.split('\n').filter(Boolean) }; }
  const paths = W.programPaths(s), known = paths.map(p => FOLDERS[p.toLowerCase().match(/apps\/([^/]+)\//)?.[1]]).find(Boolean), m = s.match(/CFG(?:UGX|CNF|WFL|YAL|NND|USB)(?=[0-9])/);
  if (m) {
    const i = m.index, mark = m[0], after = s.slice(i + 6, i + 220), before = s.slice(Math.max(0, i - 32), i), own = /# CFG USB Loader/.test(s);
    let loader = MARKS[mark], inside = !paths.length || own; if (mark === 'CFGUSB') loader = own ? 'Configurable USB Loader' : known ?? loader;
    const title = (mark === 'CFGNND' ? before : after).match(/\0([A-Z0-9]{4})\0/)?.[1];
    const args = inside || !/CFG(UGX|CNF|WFL)/.test(mark) ? [] : s.slice(i + 13, i + 141).split('\0')[0].split(' ').filter(Boolean); if (/^(PLACEHOLDER|PARAMET)/.test(args[0])) args.length = 0;
    return { loader, inside, game: gameId(after) ?? gameId(before) ?? null, title: title && title !== 'TCRP' ? title : null, args, sd: args.some(a => SD.test(a)) };
  }
  if (/# USB Loader GX R%s - Individual game settings file/.test(s)) return { loader: 'USB Loader GX', inside: true, game: null, title: null, args: [], sd: false };
  if (!known) return null;
  // An unknown forwarder: a disc ID that fits the channel's own ID is most likely the game
  const near = /^\w{4}$/.test(code) ? s.match(new RegExp(`(?<![A-Za-z0-9])[A-Z0-9]${code.slice(1)}[A-Z0-9]{2}(?=\\0)`))?.[0] : null; return { loader: known, inside: false, game: near ?? null, title: null, args: [], sd: false };
};

// ---------- making a program ----------
// base: which of the two empty WADs goes around it (named after the IOS); these pairs are the ones WiiGSC used
// sdArg: makes the loader look for the game on the SD card. Without it USB Loader GX always takes the USB drive when a channel starts it, whatever its own
// settings say (StartUpProcess.cpp of wiidev/usbloadergx). WiiFlow has no such argument, it uses the drive chosen in its settings
// path: where that start program looks for the loader (first choice), also: other folders it knows, sd: it never looks on USB
W.LOADERS = {
  wiiflow: { name: 'WiiFlow', file: 'wiiflow.dol', icon: 'loaders/icons/wiiflow.png', base: 35, empty: 'CRAPPY', mark: 'CFGWFL', path: 'apps/wiiflow/boot.dol', also: ['wiiflow/boot.dol'], get about() { return t`Shows your games as a wall of covers.`; } },
  usbloadergx: { name: 'USB Loader GX', file: 'usbloadergx.dol', icon: 'loaders/icons/usbloadergx.png', base: 35, empty: 'CRAPPY', mark: 'CFGUGX', sdArg: '--sdmode=1', path: 'apps/usbloader_gx/boot.dol', also: ['apps/usbloadergx/boot.dol', 'apps/usb_loader/boot.dol', 'apps/usb-loader/boot.dol'], get about() { return t`Game list in the look of the Wii Menu, with settings for every game.`; } },
  cfg: { name: 'Configurable USB Loader', file: 'cfg.dol', icon: 'loaders/icons/cfg.png', base: 35, empty: 'CRAPPY', mark: 'CFGCNF', sdArg: 'device=sdhc', path: 'apps/usbloader/boot.dol', also: ['apps/usbloader_cfg/boot.dol', 'apps/usb_loader/boot.dol', 'apps/usb-loader/boot.dol'], get about() { return t`An older loader that is set up with text files and themes.`; } },
  uloader: { name: 'uLoader', file: 'uloader.dol', icon: 'loaders/icons/uloader.png', base: 35, empty: 'GAMEID', path: 'apps/uloader/boot.dol', also: [], sd: true, get about() { return t`An old loader. Only useful if you already use it.`; } },
  app: { name: 'Homebrew', file: 'app.dol', base: 58 },
};
// Mario Kart Wii: Retro Rewind. Folders and IDs are from the team's own sources: github.com/Retro-Rewind-Team/rr-launcher (Makefile, shared/dir.h) and .../iso-patcher
W.REWIND = { path: 'sd:/apps/RetroRewind/boot.dol', folders: ['apps/RetroRewind', 'RetroRewind6', 'RetroRewindChannel'], ids: { EU: 'RMCPTO', US: 'RMCETO', JP: 'RMCJTO' } };
W.isRewind = id => Object.values(W.REWIND.ids).includes(id);
W.loaderOf = L => !L ? null : L.app ? 'app' : L.inside ? null : Object.keys(W.LOADERS).find(k => W.LOADERS[k].name === L.loader) ?? null;
W.isGameId = s => /^[A-Z0-9]{3}[A-Zx0-9](?:[A-Z0-9]{2})?$/.test(s);
const put = (d, o, s, n) => { d.fill(0, o, o + n); d.set(W.ascii(s).subarray(0, n), o); }, spots = (d, s) => { const text = W.latin(d), out = []; for (let i = text.indexOf(s); i >= 0; i = text.indexOf(s, i + 1)) out.push(i); return out; };
// dol: the untouched file from loaders/. what: { game, args: [], path }
W.fillLoader = (kind, dol, { game = '', args = [], path = '' } = {}) => {
  const L = W.LOADERS[kind], d = dol.slice(); if (kind === 'app') { const [o] = spots(d, APP); put(d, o + 16, path, 128); put(d, o + 144, args.join('\n'), 256); return d; }
  for (const o of spots(d, L.empty + '\0')) put(d, o, game, 6); if (L.mark) { const [o] = spots(d, L.mark + '0'); put(d, o + 13, args.join(' '), Math.max(1, Math.min(128, args.join(' ').length + 1))); } return d;
};
W.diskArgs = (kind, sd, args = []) => { const x = W.LOADERS[kind]?.sdArg; return [...args.filter(a => !SD.test(a)), ...(sd && x ? [x] : [])]; };
// Changes the arguments in a program that already has a place for them
W.changeArgs = (dol, args) => { const d = dol.slice(), t = W.latin(d), m = /CFG(?:UGX|CNF)(?=[0-9])/.exec(t); if (!m) return null; put(d, m.index + 13, args.join(' '), 128); return d; };
// Changes the game in a program that already has one
W.changeGame = (dol, from, to) => { const d = dol.slice(), t = W.latin(d); let n = 0; for (const o of spots(d, from + '\0')) if (!/[A-Za-z0-9]/.test(t[o - 1] ?? '')) { put(d, o, to, from.length); n++; } return n ? d : null; };
// Region of a game from the fourth letter of its ID
W.gameRegion = id => ({ E: 'US', N: 'US', J: 'JP', K: 'KR', Q: 'KR', T: 'KR' })[id[3]] ?? (/[PDFIHSUXYZ]/.test(id[3]) ? 'EU' : null);
})();
