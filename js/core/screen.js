// The screen after a click on a channel: its banner with the two buttons below. Drawn from scratch, no original files.
(() => {
  const W = (globalThis.W ??= {});
  W.fonts = {};
  const TEXT = {
    GER: ['Wii-Menü', 'Starten', 'de-AT'],
    ENG: ['Wii Menu', 'Start', 'en-GB'],
    FRA: ['Menu Wii', 'Commencer', 'fr'],
    SPA: ['Menú de Wii', 'Comenzar', 'es'],
    ITA: ['Menu Wii', 'Inizia', 'it'],
    NED: ['Wii-menu', 'Start', 'nl'],
    JPN: ['Wiiメニュー', 'はじめる', 'ja'],
    KOR: ['Wii Menu', 'Start', 'ko'],
  };
  W.menuText = l => TEXT[l] ?? TEXT.ENG;
  const ease = t => t * t * (3 - 2 * t);

  class Screen {
    // on: { start(channel), leave(channel) } for the two buttons
    constructor(canvas, on = {}) {
      this.R = new W.Renderer(canvas, { preserveDrawingBuffer: true });
      this.canvas = canvas;
      this.on = on;
      this.lang = 'ENG';
      this.current = null;
      this.bt = this.btn = 0;
      this.bf = { a: 0, b: 0 };
      this.setup();
    }
    set wide(v) {
      this._w = v;
      this.R.wide = v;
    }
    get wide() {
      return this._w;
    }
    setLang(l) {
      this.lang = l;
      this.cb?.setLanguage(l);
    }
    // The picture always comes from the channel as it is now, so a change is seen at once
    load(c) {
      this.current = c;
      this.bt = 0;
    }
    get cb() {
      const c = this.current;
      return c && !c.bannerError ? (c.doc('banner')?.scene ?? null) : null;
    }
    drawBanner() {
      const S = this.cb;
      if (!S) return;
      try {
        S.seek(this.bt);
        this.R.draw(S, {});
      } catch (e) {
        this.current.bannerError = e.message;
      }
    }
    draw() {
      this.R.begin();
      this.drawBanner();
      this.drawFrame();
    }
    tick(n = 1) {
      this.bt += n;
      for (const k of ['a', 'b']) this.bf[k] = Math.max(0, Math.min(1, this.bf[k] + n * (this.btn === k ? 0.2 : -0.15)));
    } // one step per 1/60 s
    get txt() {
      return W.menuText(this.lang);
    }
    get buttons() {
      return this.wide ? [100, 87] : [126, 119];
    } // centre and half width
    move(x, y) {
      this.btn = 0;
      if (x !== null) {
        const lx = x * 608 - 304,
          ly = 228 - y * 456;
        for (const [n, s] of [
          ['a', -1],
          ['b', 1],
        ])
          if (Math.abs(lx - s * this.buttons[0]) < this.buttons[1] && Math.abs(ly + 160) < 36) this.btn = n;
      }
      return this.btn;
    }
    click(x, y) {
      const b = this.move(x, y);
      if (b) this.on[b === 'a' ? 'leave' : 'start']?.(this.current);
    }
  }
  W.Screen = Screen;
})();
(() => {
  const W = globalThis.W,
    FONT = 'Arial, Helvetica, "Liberation Sans", sans-serif';
  const NONE = { x: 0, y: 0, sx: 1, sy: 1 },
    ease = t => t * t * (3 - 2 * t);
  // Rounded box with bulging sides, like a tube television. bx, by: how far the sides and the top lean outwards
  const tube = (g, x, y, w, h, r, bx, by) => {
    const X = x + w,
      Y = y + h;
    g.moveTo(x + r, y);
    g.quadraticCurveTo(x + w / 2, y - by, X - r, y);
    g.quadraticCurveTo(X, y, X, y + r);
    g.quadraticCurveTo(X + bx, y + h / 2, X, Y - r);
    g.quadraticCurveTo(X, Y, X - r, Y);
    g.quadraticCurveTo(x + w / 2, Y + by, x + r, Y);
    g.quadraticCurveTo(x, Y, x, Y - r);
    g.quadraticCurveTo(x - bx, y + h / 2, x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  };
  // The two outlines as SVG paths: a channel in 175.2 x 96, measured on the console's menu, and the banner screen in w x 456
  const QUARTER = [
    [83.3, 0],
    [83.3, 8],
    [83.2, 16],
    [82.7, 22],
    [82.1, 28],
    [81.3, 33],
    [80.2, 37],
    [78.2, 40.2],
    [75, 41.9],
    [70, 42.6],
    [62, 43.05],
    [50, 43.45],
    [34, 43.7],
    [16, 43.8],
    [0, 43.8],
  ];
  W.cellPath = () => {
    const q = QUARTER,
      r = [...q].reverse(),
      P = [
        ...q,
        ...r.slice(1).map(([a, b]) => [-a, b]),
        ...q.slice(1).map(([a, b]) => [-a, -b]),
        ...r.slice(1, -1).map(([a, b]) => [a, -b]),
      ].map(([a, b]) => [a + 87.6, b + 48]),
      n = P.length,
      f = v => v.toFixed(2),
      mid = i => [0, 1].map(k => f((P[i % n][k] + P[(i + 1) % n][k]) / 2)).join(' ');
    let d = 'M' + mid(0);
    for (let i = 1; i <= n; i++) d += `Q${P[i % n].map(f).join(' ')} ${mid(i)}`;
    return d + 'Z';
  };
  W.screenPath = w => {
    const l = [];
    tube(
      {
        moveTo: (...a) => l.push('M' + a.join(' ')),
        quadraticCurveTo: (...a) => l.push('Q' + a.join(' ')),
        closePath: () => l.push('Z'),
      },
      18.5,
      13.5,
      w - 37,
      430,
      50,
      12,
      8,
    );
    return l.join('');
  };
  // Dark theme: greys become dark and bluish, white gloss becomes faint, colours stay
  const dim = c => {
      if (!W.night) return c;
      const h = c.slice(1),
        s = h.length < 5 ? [...h].map(x => x + x).join('') : h,
        [r, g, b] = [0, 2, 4].map(i => parseInt(s.slice(i, i + 2), 16)),
        a = s.length > 6 ? parseInt(s.slice(6), 16) : 255;
      if (Math.max(r, g, b) - Math.min(r, g, b) > 24) return c;
      if (a < 255) return r > 200 ? `rgb(255 255 255 / ${(a / 255) * 0.16})` : c;
      return `rgb(${(r * 0.23) | 0} ${(g * 0.24) | 0} ${(b * 0.285) | 0})`;
    },
    ink = (day, night) => (W.night ? night : day);
  const fade = (g, x0, y0, x1, y1, ...stops) => {
    const f = g.createLinearGradient(x0, y0, x1, y1);
    stops.forEach((c, i) =>
      Array.isArray(c) ? f.addColorStop(c[0], dim(c[1])) : f.addColorStop(i / (stops.length - 1), dim(c)),
    );
    return f;
  };
  const text = (g, s, x, y, px, color, { bold = 400, gap = 0, max, thick = 0 } = {}) => {
    g.font = `${bold} ${px}px ${FONT}`;
    g.letterSpacing = gap * g.getTransform().a + 'px';
    g.textAlign = 'center';
    g.fillStyle = color;
    g.fillText(s, x, y, max);
    if (thick) {
      g.strokeStyle = color;
      g.lineWidth = thick;
      g.lineJoin = 'round';
      g.strokeText(s, x, y, max);
    }
  };

  // An unused place in the Wii Menu: television snow, fine noise in horizontal lines, lighter towards the bottom. Eight pictures take turns
  const TONE = [222, 217, 211, 212, 217, 224, 227, 227],
    snows = new Map(); // brightness from top to bottom
  W.snow = step => {
    const k = step % 8,
      key = k + (W.night ? 'n' : '');
    let c = snows.get(key);
    if (c) return c;
    const cols = 175,
      rows = 96,
      t = document.createElement('canvas'),
      q = t.getContext('2d'),
      I = q.createImageData((t.width = cols), (t.height = rows));
    let band = 0;
    for (let y = 0; y < rows; y++) {
      band = band * 0.8 + (Math.random() - 0.5) * 5;
      const f = (y / rows) * 7,
        j = Math.min(6, f | 0),
        base = TONE[j] + (TONE[j + 1] - TONE[j]) * (f - j) + band * 0.5 + 4.6 * Math.sin((y / 4.8 + k * 0.37) * 2 * Math.PI);
      for (let x = 0; x < cols; x++) {
        const p = 4 * (y * cols + x),
          v = base + (Math.random() - 0.5) * 18,
          n = W.night ? v * 0.3 - 14 : v;
        I.data[p] = I.data[p + 1] = n;
        I.data[p + 2] = W.night ? n + 7 : n;
        I.data[p + 3] = 255;
      }
    }
    q.putImageData(I, 0, 0);
    c = document.createElement('canvas');
    c.width = 2 * cols;
    c.height = 2 * rows;
    const g = c.getContext('2d');
    g.drawImage(t, 0, 0, 2 * cols, 2 * rows);
    g.scale(2, 2);
    g.translate(cols / 2, rows / 2 + 8.5);
    g.scale(1.22, 1);
    text(g, 'Wii', 0, 0, 23.5, ink('#0000000a', '#ffffff0a'), { bold: 700 });
    snows.set(key, c);
    return c;
  };

  class DrawnScreen extends W.Screen {
    setup() {
      this.art = new Map();
      this.wide = true;
    }
    set wide(v) {
      this._w = v;
      this.R.wide = v;
      this.wipe();
    }
    get wide() {
      return this._w;
    }
    setLang(l) {
      super.setLang(l);
      this.wipe();
    }
    get vw() {
      return this._w ? 832 : 608;
    } // picture size in square units: vw x 456
    wipe() {
      for (const c of this.art.values()) this.R.drop(c);
      this.art.clear();
    }
    // Paints a picture once per size and keeps it
    pic(key, w, h, paint) {
      const s = this.canvas.height / 456;
      if (this.scale !== s) {
        this.scale = s;
        this.wipe();
      }
      let c = this.art.get(key);
      if (c) return c;
      if (this.art.size > 60) this.wipe();
      c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(w * s));
      c.height = Math.max(1, Math.round(h * s));
      c.unit = [w, h];
      const g = c.getContext('2d');
      g.scale(c.width / w, c.height / h);
      paint(g, w, h);
      this.art.set(key, c);
      return c;
    }
    // x, y: centre in layout units; the picture itself is in square units
    put(c, x, y, o = NONE, alpha = 1, zoom = 1) {
      const w = ((c.unit[0] * 608) / this.vw) * o.sx * zoom,
        h = c.unit[1] * o.sy * zoom,
        X = o.x + x * o.sx,
        Y = o.y + y * o.sy;
      if (alpha > 0 && Math.abs(X) - w / 2 < 304 && Y - h / 2 < 228) this.R.picture(c, X - w / 2, Y + h / 2, w, h, alpha);
    }
    shadow(g, color, blur, x = 0, y = 0) {
      g.shadowColor = color;
      g.shadowBlur = blur * this.scale;
      g.shadowOffsetX = x * this.scale;
      g.shadowOffsetY = y * this.scale;
    }
    drawFrame() {
      this.put(
        this.pic('frame', this.vw, 456, (g, w, h) => {
          const split = y => {
            g.moveTo(0, y + 1.6);
            g.quadraticCurveTo(w / 2, y - 1.6, w, y + 1.6);
          };
          g.save();
          g.beginPath();
          split(340);
          g.lineTo(w, h);
          g.lineTo(0, h);
          g.closePath();
          g.clip();
          g.fillStyle = fade(g, 0, 0, w, 0, '#cdcdc3', [0.12, '#d5d5cd'], [0.5, '#e6e6e3'], [0.88, '#d5d5cd'], '#cdcdc3');
          g.fillRect(0, 338, w, h);
          g.fillStyle = ink('#ffffff8c', '#ffffff0a');
          for (let y = 342.6; y < h; y += 4) g.fillRect(0, y, w, 1.2);
          g.fillStyle = fade(g, 0, 345, 0, 448, '#3a382000', '#3a38201c');
          g.fillRect(0, 338, w, h);
          g.restore();
          g.beginPath();
          split(340);
          g.strokeStyle = '#111';
          g.lineWidth = 1;
          g.stroke(); // the page cuts it to its shape (#tube)
        }),
        0,
        0,
      );
      const [bx, bw] = this.buttons,
        k = 608 / this.vw;
      ['a', 'b'].forEach((n, i) =>
        this.put(
          this.pic('btn' + n, (2 * bw) / k + 8, 74, (g, w, h) => {
            const pill = d => {
              g.beginPath();
              g.roundRect(5 + d, 5 + d, w - 10 - 2 * d, h - 10 - 2 * d, 32 - d);
            };
            pill(0);
            g.fillStyle = ink('#e2e7ef', '#343946');
            g.fill();
            g.save();
            g.clip();
            g.beginPath();
            g.rect(-40, -40, w + 80, h + 80);
            g.roundRect(5, 5, w - 10, h - 10, 32);
            this.shadow(g, ink('#8fa2be', '#0d1017'), 19, -3, -4);
            g.fillStyle = ink('#8fa2be', '#0d1017');
            g.fill('evenodd');
            this.shadow(g, '#0000', 0); // darker towards the lower edge
            g.beginPath();
            g.moveTo(14, 45);
            g.bezierCurveTo(5, 28, 15, 8.5, 38, 8.5);
            g.lineTo(w - 34, 8.5);
            g.bezierCurveTo(w - 15, 8.5, w - 14, 29, w - 32, 29);
            g.lineTo(40, 29);
            g.bezierCurveTo(24, 29, 20, 36, 14, 45);
            g.closePath();
            g.fillStyle = ink('#fffffff8', '#ffffff1c');
            g.fill();
            g.restore();
            pill(0);
            g.strokeStyle = '#4fbce6';
            g.lineWidth = 2;
            g.stroke();
            text(g, W.menuText(this.lang)[i], w / 2, 45.8, 26.6, ink(i ? '#333' : '#484848', '#eef0f5'), {
              max: w - 40,
              gap: 0.25,
              thick: 0.5,
            });
          }),
          (i ? 1 : -1) * bx,
          -160,
          NONE,
          1,
          1 + 0.1 * ease(this.bf[n]),
        ),
      );
    }
  }
  W.DrawnScreen = DrawnScreen;
})();
