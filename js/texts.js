// Texts as pictures. The Wii would need its own font files, so a text is drawn here and put in as a picture;
// what it was made of is remembered, so that it can still be changed until the page is closed
import { W } from './core/index.js';
import { t } from './ui.js';

const own = []; // fonts the user has added
export const FONTS = () => [
  ...own,
  ['Arial, Helvetica, sans-serif', 'Arial'],
  ['"Arial Black", Arial, sans-serif', 'Arial Black'],
  ['"Arial Rounded MT Bold", "Varela Round", Arial, sans-serif', t`Rounded`],
  ['Verdana, Geneva, sans-serif', 'Verdana'],
  ['"Trebuchet MS", sans-serif', 'Trebuchet'],
  ['Impact, "Arial Narrow", sans-serif', 'Impact'],
  ['Georgia, serif', 'Georgia'],
  ['"Times New Roman", Times, serif', 'Times'],
  ['"Comic Sans MS", "Comic Neue", cursive', 'Comic Sans'],
  ['"Brush Script MT", "Segoe Script", cursive', t`Handwriting`],
  ['"Courier New", monospace', 'Courier'],
];
export async function addFont(file) {
  const name = file.name.replace(/\.\w+$/, '').replace(/[^\w -]/g, '') || 'Font',
    f = new FontFace(name, await file.arrayBuffer());
  await f.load().catch(() => {
    throw new Error(t`The browser cannot read this font.`);
  });
  document.fonts.add(f);
  const css = `"${name}", sans-serif`;
  if (!own.some(x => x[0] === css)) own.unshift([css, name]);
  return css;
}
export const plainText = kind => ({
  text: t`Text`,
  font: FONTS()[0][0],
  size: kind === 'icon' ? 20 : 60,
  bold: true,
  italic: false,
  colour: '#ffffff',
  outline: '#1f6f9c',
  width: kind === 'icon' ? 2 : 5,
  shadow: false,
});
// Gives back the picture and its size in units of the banner
export function drawText(T, kind) {
  const c = document.createElement('canvas'),
    g = c.getContext('2d', { willReadFrequently: true }),
    lines = (T.text || ' ').split('\n'),
    font = k => `${T.italic ? 'italic ' : ''}${T.bold ? '700' : '400'} ${T.size * k}px ${T.font}`;
  g.font = font(1);
  const drop = T.shadow ? Math.max(1.5, T.size * 0.06) : 0,
    pad = T.width + drop * 2 + 2,
    high = T.size * 1.18,
    m = lines.map(s => g.measureText(s)),
    left = Math.max(...m.map(x => (x.actualBoundingBoxLeft + x.actualBoundingBoxRight) / 2), 4),
    w = 2 * left + 2 * pad,
    h = high * lines.length + 2 * pad,
    k = Math.min(kind === 'icon' ? 1.5 : 1.25, 1024 / w, 1024 / h);
  c.width = Math.max(4, Math.ceil((w * k) / 4) * 4);
  c.height = Math.max(4, Math.ceil((h * k) / 4) * 4);
  g.font = font(k);
  g.textAlign = 'left';
  g.textBaseline = 'alphabetic';
  g.lineJoin = 'round';
  lines.forEach((s, i) => {
    const q = g.measureText(s),
      x = c.width / 2 - (q.actualBoundingBoxRight - q.actualBoundingBoxLeft) / 2,
      y = (pad + high * i + T.size * 0.92) * k;
    if (drop) {
      g.shadowColor = '#000a';
      g.shadowBlur = drop * k;
      g.shadowOffsetX = g.shadowOffsetY = drop * k;
    }
    if (T.width) {
      g.strokeStyle = T.outline;
      g.lineWidth = 2 * T.width * k;
      g.strokeText(s, x, y);
      g.shadowColor = 'transparent';
    }
    g.fillStyle = T.colour;
    g.fillText(s, x, y);
    g.shadowColor = 'transparent';
  });
  return {
    img: { rgba: new Uint8Array(g.getImageData(0, 0, c.width, c.height).data.buffer), w: c.width, h: c.height },
    w: c.width / k,
    h: c.height / k,
  };
}
// A name for people instead of N_Logo_01
const WORDS = () => ({
  logo: t`Logo`,
  title: t`Title`,
  bg: t`Background`,
  back: t`Background`,
  background: t`Background`,
  haikei: t`Background`,
  kumo: t`Cloud`,
  cloud: t`Cloud`,
  null: t`Group`,
  pane: t`Group`,
  picture: t`Picture`,
  pic: t`Picture`,
  pict: t`Picture`,
  sil: t`Silhouette`,
  silhouette: t`Silhouette`,
  ring: t`Ring`,
  line: t`Line`,
  shadow: t`Shadow`,
  sdw: t`Shadow`,
  kage: t`Shadow`,
  flash: t`Flash`,
  star: t`Star`,
  hoshi: t`Star`,
  mist: t`Mist`,
  wave: t`Wave`,
  nami: t`Wave`,
  mountain: t`Mountain`,
  mt: t`Mountain`,
  yama: t`Mountain`,
  window: t`Window`,
  wnd: t`Window`,
  mask: t`Mask`,
  white: t`White area`,
  black: t`Black area`,
  chara: t`Character`,
  light: t`Light`,
  hikari: t`Light`,
  text: t`Text`,
  txt: t`Text`,
  colour: t`Colour area`,
  color: t`Colour area`,
  sky: t`Sky`,
  sora: t`Sky`,
  sun: t`Sun`,
  sea: t`Sea`,
  umi: t`Sea`,
  all: t`Everything`,
  root: t`Everything`,
  rootpane: t`Everything`,
  frame: t`Frame`,
  copyright: t`Copyright`,
  copy: t`Copyright`,
  ground: t`Ground`,
  effect: t`Effect`,
  eff: t`Effect`,
  circle: t`Circle`,
  maru: t`Circle`,
  grad: t`Gradient`,
  flower: t`Flower`,
  boat: t`Boat`,
  hana: t`Flower`,
  tree: t`Tree`,
  ki: t`Tree`,
  icon: t`Icon`,
  banner: t`Banner`,
});
export function niceName(name, kind) {
  const words = WORDS(),
    parts = name
      .replace(/([a-z])([A-Z0-9])/g, '$1 $2')
      .replace(/([A-Za-z])(\d)/g, '$1 $2')
      .split(/[\s_.-]+/)
      .filter(Boolean);
  if (parts.length > 1 && /^[a-z]$/i.test(parts[0]) && !/^\d/.test(parts[1])) parts.shift();
  let hit = false;
  const out = parts.map(p => {
    if (/^\d+$/.test(p)) return String(+p);
    const w = words[p.toLowerCase()];
    if (w && !hit) {
      hit = true;
      return w;
    }
    return w ? (W.ui === 'de' ? w : w.toLowerCase()) : p.length > 3 ? p[0].toUpperCase() + p.slice(1).toLowerCase() : p;
  });
  if (out.length > 1 && out.at(-1) === '0') out.pop(); // the first one needs no number
  const s = [...new Set(out)].join(' ');
  if (/^[\d ]*$/.test(s)) return `${{ pic1: t`Picture`, txt1: t`Text`, wnd1: t`Window` }[kind] ?? t`Group`} ${s}`.trim();
  return s;
}
