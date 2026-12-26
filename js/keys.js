// Every keyboard shortcut in one place. The hints on buttons and the overview (?) are made from this list
import { W } from './core/index.js';

const t = W.t;
// where: '' everywhere, 'channel' while a channel is open, 'overview', 'sound', 'editor', 'element' with something selected in the editor
// hide: not in the overview, because another line stands for it. repeat: keeps going while the key is held
const list = () => [
  [
    t`Everywhere`,
    [
      ['Ctrl+O', 'open', t`Open WAD`],
      ['Ctrl+S', 'save', t`Save WAD`, { where: 'channel' }],
      ['Ctrl+Shift+S', 'save-all', t`Save all changed channels`],
      ['Ctrl+Z', 'undo', t`Undo`, { where: 'channel', repeat: true }],
      ['Ctrl+Y', 'redo', t`Redo`, { where: 'channel', repeat: true }],
      ['Ctrl+Shift+Z', 'redo', t`Redo`, { where: 'channel', repeat: true, hide: true }],
      ['Alt+ArrowDown', 'channel', t`Next channel`, { data: { by: 1 } }],
      ['Alt+ArrowUp', 'channel', t`Previous channel`, { data: { by: -1 } }],
      ['Escape', 'back', t`One step back`],
      ['?', 'help', t`Show these shortcuts`],
      ['F1', 'help', t`Show these shortcuts`, { hide: true }],
    ],
  ],
  [
    t`Pages of a channel`,
    [
      ['1', 'tab', t`Overview`, { where: 'channel', data: { tab: 'overview' } }],
      ['2', 'tab', t`Name`, { where: 'channel', data: { tab: 'names' } }],
      ['3', 'tab', t`Icon`, { where: 'channel', data: { tab: 'icon' } }],
      ['4', 'tab', t`Banner`, { where: 'channel', data: { tab: 'banner' } }],
      ['5', 'tab', t`Music`, { where: 'channel', data: { tab: 'sound' } }],
      ['6', 'tab', t`Start`, { where: 'channel', data: { tab: 'start' } }],
      ['7', 'tab', t`Channel ID`, { where: 'channel', data: { tab: 'id' } }],
    ],
  ],
  [
    t`Preview`,
    [
      [' ', 'play', t`Play or pause`, { where: 'channel' }],
      ['Home', 'restart', t`From the beginning`, { where: 'channel' }],
      ['M', 'music', t`Music on or off`, { where: 'channel' }],
      ['.', 'frame', t`One moment forward`, { where: 'editor', data: { by: 1 }, repeat: true }],
      [',', 'frame', t`One moment back`, { where: 'editor', data: { by: -1 }, repeat: true }],
    ],
  ],
  [
    t`Add to the icon or banner`,
    [
      ['P', 'add-picture', t`Picture`, { where: 'editor' }],
      ['T', 'add-text', t`Text`, { where: 'editor' }],
      ['R', 'add-colour', t`Colour area`, { where: 'editor' }],
      ['Ctrl+V', '', t`Paste an element, a picture or text`, { where: 'editor' }],
    ],
  ],
  [
    t`Selected element`,
    [
      ['PageDown', 'step', t`Next element`, { where: 'editor', data: { by: 1 }, repeat: true }],
      ['PageUp', 'step', t`Previous element`, { where: 'editor', data: { by: -1 }, repeat: true }],
      [
        'ArrowLeft',
        'nudge',
        t`Move left`,
        { where: 'element', data: { x: -1, y: 0 }, repeat: true, show: '← → ↑ ↓', name: t`Move, with Shift in big steps` },
      ],
      ['ArrowRight', 'nudge', '', { where: 'element', data: { x: 1, y: 0 }, repeat: true, hide: true }],
      ['ArrowUp', 'nudge', '', { where: 'element', data: { x: 0, y: 1 }, repeat: true, hide: true }],
      ['ArrowDown', 'nudge', '', { where: 'element', data: { x: 0, y: -1 }, repeat: true, hide: true }],
      ['Shift+ArrowLeft', 'nudge', '', { where: 'element', data: { x: -10, y: 0 }, repeat: true, hide: true }],
      ['Shift+ArrowRight', 'nudge', '', { where: 'element', data: { x: 10, y: 0 }, repeat: true, hide: true }],
      ['Shift+ArrowUp', 'nudge', '', { where: 'element', data: { x: 0, y: 10 }, repeat: true, hide: true }],
      ['Shift+ArrowDown', 'nudge', '', { where: 'element', data: { x: 0, y: -10 }, repeat: true, hide: true }],
      ['+', 'grow', t`Larger`, { where: 'element', data: { by: 1.05 }, repeat: true }],
      ['-', 'grow', t`Smaller`, { where: 'element', data: { by: 1 / 1.05 }, repeat: true }],
      ['E', 'turn', t`Turn right, with Shift by 15°`, { where: 'element', data: { by: -1 }, repeat: true }],
      ['Q', 'turn', t`Turn left, with Shift by 15°`, { where: 'element', data: { by: 1 }, repeat: true }],
      ['Shift+E', 'turn', '', { where: 'element', data: { by: -15 }, repeat: true, hide: true }],
      ['Shift+Q', 'turn', '', { where: 'element', data: { by: 15 }, repeat: true, hide: true }],
      ['O', 'opacity', t`More see-through`, { where: 'element', data: { by: -10 }, repeat: true }],
      ['Shift+O', 'opacity', t`Less see-through`, { where: 'element', data: { by: 10 }, repeat: true }],
      ['C', 'centre', t`Into the middle`, { where: 'element' }],
      ['Shift+F', 'fill', t`Fill the whole picture`, { where: 'element' }],
      ['X', 'replace', t`Replace the picture`, { where: 'element' }],
      ['V', 'mirror', t`Mirror`, { where: 'element' }],
      ['Shift+V', 'mirror', t`Mirror upside down`, { where: 'element', data: { up: 1 } }],
    ],
  ],
  [
    t`Order and copies`,
    [
      ['H', 'hide', t`Hide or show`, { where: 'element' }],
      ['Ctrl+ArrowUp', 'order', t`Further to the front`, { where: 'element', data: { up: 1 }, repeat: true }],
      ['Ctrl+ArrowDown', 'order', t`Further to the back`, { where: 'element', data: { up: 0 }, repeat: true }],
      ['Ctrl+D', 'duplicate', t`Duplicate`, { where: 'element' }],
      ['Ctrl+C', '', t`Copy`, { where: 'element' }],
      ['Ctrl+X', '', t`Cut`, { where: 'element' }],
      ['Delete', 'remove', t`Delete`, { where: 'element' }],
      ['Backspace', 'remove', '', { where: 'element', hide: true }],
    ],
  ],
  [
    t`Movement`,
    [
      ['L', 'side', t`Look`, { where: 'element', data: { side: 'look' } }],
      ['B', 'side', t`Movement`, { where: 'element', data: { side: 'move' } }],
      ['A', 'add-move', t`Add a movement`, { where: 'element' }],
      ['Shift+C', 'copy-moves', t`Copy the movements`, { where: 'element' }],
      ['Shift+P', 'paste-moves', t`Paste the movements`, { where: 'element' }],
      ['S', 'snap', t`Snapping on or off`, { where: 'editor' }],
    ],
  ],
];
let now = null,
  spoken = null;
export function shortcuts() {
  if (spoken !== W.ui) {
    now = list();
    spoken = W.ui;
  }
  return now;
}
const NAMES = () => ({
  ' ': t`Space`,
  Escape: 'Esc',
  ArrowUp: '↑',
  ArrowDown: '↓',
  ArrowLeft: '←',
  ArrowRight: '→',
  PageUp: t`Page up`,
  PageDown: t`Page down`,
  Home: t`Home`,
  Delete: t`Del`,
  Backspace: '⌫',
});
const mac = /Mac|iP/.test(globalThis.navigator?.platform ?? '');
export const keyText = k => {
  const N = NAMES();
  return (k === '+' ? ['+'] : k.split(/(?<=.)\+/))
    .map(x => (x === 'Ctrl' ? (mac ? '⌘' : t`Ctrl`) : x === 'Shift' ? t`Shift` : (N[x] ?? x)))
    .join(' + ');
};
const fits = (want = {}, o) => Object.entries(want).every(([k, v]) => String(o[k]) === String(v));
// The hint for a button: its shortcut in brackets
export function keyOf(act, o = {}) {
  for (const [, L] of shortcuts())
    for (const [k, a, , m = {}] of L) if (a && a === act && !(m.hide && k !== 'Ctrl+D') && fits(m.data, o)) return keyText(k);
  return '';
}
export const tip = (act, o) => {
  const k = keyOf(act, o);
  return k && `(${k})`;
};
// What was pressed, written like in the list
export function pressed(e) {
  const ctrl = e.ctrlKey || e.metaKey,
    letter = /^[a-z]$/i.test(e.key),
    named = e.key.length > 1;
  if (ctrl && e.altKey) return ''; // AltGr
  return [ctrl && 'Ctrl', e.altKey && 'Alt', e.shiftKey && (letter || named) && 'Shift', letter ? e.key.toUpperCase() : e.key]
    .filter(Boolean)
    .join('+');
}
// places: the set of places somebody is in right now
export function find(e, places) {
  const k = pressed(e);
  for (const [, L] of shortcuts())
    for (const [key, act, , m = {}] of L)
      if (key === k && act && (!m.where || places.has(m.where))) return { act, data: m.data ?? {}, repeat: !!m.repeat };
  return null;
}
export const helpHtml = esc =>
  shortcuts()
    .map(
      ([title, L]) =>
        `<section><h2>${esc(title)}</h2><dl>${L.filter(x => !x[3]?.hide)
          .map(([k, , text, m = {}]) => `<dt><kbd>${esc(m.show ?? keyText(k))}</kbd></dt><dd>${esc(m.name ?? text)}</dd>`)
          .join('')}</dl></section>`,
    )
    .join('');
