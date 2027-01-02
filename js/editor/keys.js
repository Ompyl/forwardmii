// Every keyboard shortcut of the editor in one place. The hints on buttons and the overview (?) are made from this list
const W = globalThis.W,
  t = W.t;
// where: 'element' while something is selected, otherwise always
// hide: not in the overview, because another line stands for it. repeat: keeps going while the key is held
const list = () => [
  [
    t`Always`,
    [
      ['Ctrl+Z', 'undo', t`Undo`, { repeat: true }],
      ['Ctrl+Y', 'redo', t`Redo`, { repeat: true }],
      ['Ctrl+Shift+Z', 'redo', t`Redo`, { repeat: true, hide: true }],
      ['Escape', '', t`Let go of the element, then one step back`],
      ['?', 'help', t`Show these shortcuts`],
      ['F1', 'help', t`Show these shortcuts`, { hide: true }],
    ],
  ],
  [
    t`Preview`,
    [
      [' ', 'play', t`Play or pause`],
      ['Home', 'restart', t`From the beginning`],
      ['.', 'frame', t`One moment forward`, { data: { by: 1 }, repeat: true }],
      [',', 'frame', t`One moment back`, { data: { by: -1 }, repeat: true }],
    ],
  ],
  [
    t`Add to the icon or banner`,
    [
      ['P', 'add-picture', t`Picture`],
      ['T', 'add-text', t`Text`],
      ['R', 'add-colour', t`Colour area`],
      ['Ctrl+V', '', t`Paste an element, a picture or text`],
    ],
  ],
  [
    t`Selected element`,
    [
      ['PageDown', 'step', t`Next element`, { data: { by: 1 }, repeat: true }],
      ['PageUp', 'step', t`Previous element`, { data: { by: -1 }, repeat: true }],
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
      ['S', 'snap', t`Snapping on or off`],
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
// element: is one selected
export function find(e, element) {
  const k = pressed(e);
  for (const [, L] of shortcuts())
    for (const [key, act, , m = {}] of L)
      if (key === k && act && (!m.where || element)) return { act, data: m.data ?? {}, repeat: !!m.repeat };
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
