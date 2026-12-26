// The example channel: a paper boat, drawn and played by this file, so that anybody can try the page without having a WAD at hand
import { W } from './core/index.js';
import { Doc, blank } from './doc.js';

const draw = (w, h, paint) => {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const g = c.getContext('2d');
  paint(g, w, h);
  return { rgba: new Uint8Array(g.getImageData(0, 0, w, h).data.buffer), w, h };
};
const sky = draw_ =>
  draw_(8, 128, (g, w, h) => {
    const f = g.createLinearGradient(0, 0, 0, h);
    f.addColorStop(0, '#5db7e8');
    f.addColorStop(0.7, '#c9ecf7');
    f.addColorStop(1, '#fdf3d8');
    g.fillStyle = f;
    g.fillRect(0, 0, w, h);
  });
const cloud = () =>
  draw(160, 72, g => {
    g.fillStyle = '#fff';
    for (const [x, y, r] of [
      [40, 46, 22],
      [70, 32, 28],
      [104, 40, 25],
      [128, 50, 18],
    ]) {
      g.beginPath();
      g.arc(x, y, r, 0, 7);
      g.fill();
    }
    g.fillRect(36, 48, 96, 20);
  });
const sun = () =>
  draw(128, 128, g => {
    const f = g.createRadialGradient(64, 64, 26, 64, 64, 62);
    f.addColorStop(0, '#ffd257');
    f.addColorStop(0.2, '#ffe08a99');
    f.addColorStop(1, '#ffe08a00');
    g.fillStyle = f;
    g.fillRect(0, 0, 128, 128);
    g.fillStyle = '#ffd257';
    g.beginPath();
    g.arc(64, 64, 30, 0, 7);
    g.fill();
  });
// One wave as wide as the picture, so that it goes on without a seam
const water = (colour, foam) =>
  draw(128, 64, (g, w, h) => {
    g.beginPath();
    g.moveTo(0, h);
    for (let x = 0; x <= w; x++) g.lineTo(x, 13 + 7 * Math.sin((x / w) * 4 * Math.PI));
    g.lineTo(w, h);
    g.fillStyle = colour;
    g.fill();
    g.beginPath();
    for (let x = -2; x <= w + 2; x++) g.lineTo(x, 13 + 7 * Math.sin((x / w) * 4 * Math.PI));
    g.strokeStyle = foam;
    g.lineWidth = 3;
    g.stroke();
  });
const boat = k =>
  draw(200 * k, 160 * k, g => {
    g.scale(k, k);
    const poly = (colour, ...p) => {
      g.beginPath();
      p.forEach(([x, y]) => g.lineTo(x, y));
      g.closePath();
      g.fillStyle = g.strokeStyle = colour;
      g.lineJoin = 'round';
      g.lineWidth = 3;
      g.fill();
      g.stroke();
    };
    poly('#ffffff', [100, 12], [58, 96], [100, 96]);
    poly('#dfe7f0', [100, 12], [142, 96], [100, 96]);
    poly('#f0573f', [10, 78], [60, 96], [140, 96], [190, 78], [152, 144], [48, 144]);
    poly('#d23f2b', [100, 96], [140, 96], [190, 78], [152, 144], [100, 144]);
  });
const title = () =>
  draw(400, 88, (g, w) => {
    g.font = '700 62px Georgia, "Times New Roman", serif';
    g.textAlign = 'center';
    g.lineJoin = 'round';
    g.lineWidth = 11;
    g.strokeStyle = '#1f6f9c';
    g.strokeText('Paper Boat', w / 2, 62, w - 16);
    g.fillStyle = '#fff';
    g.fillText('Paper Boat', w / 2, 62, w - 16);
  });
const flat = (D, name, value, channel = 'move') => D.setRef(name, channel, value);

function banner() {
  const D = new Doc('banner', blank('banner'));
  D.addPicture('Sky', sky(draw), 832, 456);
  const u = D.addPicture('Sun', sun(), 190, 190);
  flat(D, u, [205, 130]);
  const c1 = D.addPicture('Cloud_1', cloud(), 170, 76);
  flat(D, c1, [-150, 150]);
  const c2 = D.addPicture('Cloud_2', cloud(), 100, 45);
  flat(D, c2, [70, 175]);
  const w1 = D.addPicture('Wave_2', water('#3f9fcb', '#8fd0e8'), 832, 190);
  flat(D, w1, [0, -120]);
  const b = D.addPicture('Boat', boat(1), 220, 176);
  flat(D, b, [0, -8]);
  const w2 = D.addPicture('Wave_1', water('#2b86b5', '#7cc4e2'), 832, 180);
  flat(D, w2, [0, -150]);
  const n = D.addPicture('Title', title(), 400, 88);
  flat(D, n, [0, 122]);
  D.ensureLoop(600);
  D.ensureIntro(150);
  for (const [w, r] of [
    [w1, 1],
    [w2, -1],
  ]) {
    D.repeatable(w, true, false);
    D.setCard(w, 'slide', 'loop', { type: 'slide', repeat: [r, 0] });
  }
  D.setCard(b, 'move', 'start', { type: 'step', from: [-520, 0], to: [0, 0], start: 10, dur: 110, ease: 'soft' });
  D.setCard(b, 'turn', 'loop', { type: 'cycle', amp: [5], times: 4, both: true, ease: 'soft' });
  D.setCard(b, 'move', 'loop', { type: 'cycle', amp: [0, 9], times: 3, both: true, ease: 'soft' });
  D.setCard(n, 'scale', 'start', { type: 'step', from: [0, 0], to: [1, 1], start: 70, dur: 55, ease: 'spring' });
  D.setCard(c1, 'move', 'loop', { type: 'across', axis: 0, dir: 1, low: -370, high: 670, times: 1 });
  D.setCard(c2, 'move', 'loop', { type: 'cycle', amp: [26, 0], times: 1, both: true, ease: 'soft' });
  D.setCard(u, 'scale', 'loop', { type: 'cycle', amp: [0.08, 0.08], times: 4, both: false, ease: 'soft', rest: 1 });
  return D;
}
function icon() {
  const D = new Doc('icon', blank('icon'));
  D.addPicture('Sky', sky(draw), 176, 96);
  const b = D.addPicture('Boat', boat(0.45), 80, 64);
  D.setRef(b, 'move', [0, 4]);
  const w = D.addPicture('Wave', water('#2b86b5', '#7cc4e2'), 176, 44);
  D.setRef(w, 'move', [0, -30]);
  D.ensureLoop(240);
  D.repeatable(w, true, false);
  D.setCard(w, 'slide', 'loop', { type: 'slide', repeat: [1, 0] });
  D.setCard(b, 'turn', 'loop', { type: 'cycle', amp: [6], times: 2, both: true, ease: 'soft' });
  return D;
}
// Eight bars of a small waltz, made of soft tones
function tune() {
  const rate = 32000,
    beat = 0.42,
    bars = [
      [0, 4, 7],
      [5, 9, 12],
      [7, 11, 14],
      [0, 4, 7],
      [9, 12, 16],
      [5, 9, 12],
      [7, 11, 17],
      [0, 7, 12],
    ],
    song = [
      [12, 16, 19],
      [21, 0, 19],
      [19, 17, 14],
      [16, 0, 12],
      [16, 19, 24],
      [21, 0, 17],
      [14, 17, 19],
      [12, 0, 0],
    ],
    n = Math.round((24 * beat * rate) / 14) * 14,
    L = new Float32Array(n),
    R = new Float32Array(n);
  const tone = (at, note, long, loud, side) => {
    const f = 261.63 * 2 ** (note / 12),
      a = Math.round(at * rate);
    for (let i = 0; i < long * rate; i++) {
      const s = i / rate,
        env = Math.min(1, s * 90) * Math.exp((-3.2 * s) / long) * Math.min(1, (long - s) * 25),
        v =
          loud *
          env *
          (Math.sin(2 * Math.PI * f * s) + 0.35 * Math.sin(4 * Math.PI * f * s) + 0.1 * Math.sin(6 * Math.PI * f * s)),
        k = (a + i) % n;
      L[k] += v * (1 - side);
      R[k] += v * side;
    }
  };
  bars.forEach((c, b) => {
    tone(b * 3 * beat, c[0] - 24, beat * 2.6, 0.2, 0.5);
    for (const q of [1, 2]) for (const x of c.slice(1)) tone((b * 3 + q) * beat, x - 12, beat * 0.9, 0.07, 0.35);
    song[b].forEach((x, q) => x && tone((b * 3 + q) * beat, x, beat * (song[b][q + 1] === 0 ? 2.2 : 1.3), 0.17, 0.62));
  });
  return W.bns([L, R], rate, true, 0);
}
export function demo() {
  const raw = D => D.data();
  return W.packBanner(null, { icon: raw(icon()), banner: raw(banner()), sound: W.packPart(tune(), false) }, 'Paper Boat', 0x40);
}
