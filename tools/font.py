"""Turns the system font of the Wii Menu into a web font: local/wii.ttf (never publish that file).

python tools/font.py            needs local/wii.js from tools/setup.mjs, and: pip install fonttools scikit-image scipy
The font is a set of small pictures, one per character. Their outlines are traced, the spacing comes from the font itself.
"""
import base64, json, os, struct, sys
import numpy as np
from fontTools.fontBuilder import FontBuilder
from fontTools.pens.ttGlyphPen import TTGlyphPen
from scipy.ndimage import gaussian_filter1d, zoom
from skimage.measure import approximate_polygon, find_contours

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
WANTED = [(0x20, 0x7e), (0xa0, 0x17f), (0x2010, 0x2022), (0x20ac, 0x20ac), (0x2122, 0x2122)]
UNITS, ZOOM = 1000, 6

def u8(b, o): return b[o]
def u16(b, o): return struct.unpack_from(">H", b, o)[0]
def u32(b, o): return struct.unpack_from(">I", b, o)[0]

def huffman(b):
    """Nintendo's Huffman, types 0x24 and 0x28"""
    bits, size, tree = b[0] & 15, int.from_bytes(b[1:4], "little"), 4
    s, out, node, half = tree + (b[tree] + 1) * 2, bytearray(), tree + 1, None
    while len(out) < size:
        word = int.from_bytes(b[s:s + 4], "little"); s += 4
        for k in range(31, -1, -1):
            bit, v = word >> k & 1, b[node]; at = ((node - tree) & ~1) + ((v & 63) + 1) * 2 + bit + tree
            if not v & (0x40 if bit else 0x80): node = at; continue
            node = tree + 1; d = b[at]
            if bits == 8: out.append(d)
            elif half is None: half = d
            else: out.append(half | d << 4); half = None
            if len(out) == size: break
    return bytes(out)

class Font:
    def __init__(self, b):
        self.widths, self.map, self.sheets, p = {}, {}, {}, u16(b, 12)
        for _ in range(u16(b, 14)):
            k, s = b[p:p + 4], u32(b, p + 4)
            if k == b"FINF": self.height, self.ascent = b[p + 28], b[p + 30]
            if k == b"TGLP": self.cw, self.ch, self.base = b[p + 8], b[p + 9], b[p + 10]; count, self.fmt, self.cols, self.rows, self.w, self.h, data = *struct.unpack_from(">6H", b, p + 16), u32(b, p + 28)
            if k == b"CWDH":
                a, z = u16(b, p + 8), u16(b, p + 10)
                for c in range(a, z + 1): self.widths[c] = struct.unpack_from(">bBB", b, p + 16 + 3 * (c - a))
            if k == b"CMAP":
                a, z, m, d = u16(b, p + 8), u16(b, p + 10), u16(b, p + 12), p + 20
                if m == 0: self.map.update({c: u16(b, d) + c - a for c in range(a, z + 1)})
                if m == 1: self.map.update({c: g for c in range(a, z + 1) if (g := u16(b, d + 2 * (c - a))) != 0xffff})
                if m == 2: self.map.update({u16(b, d + 2 + 4 * j): u16(b, d + 4 + 4 * j) for j in range(u16(b, d))})
            p += s
        self.packed = []
        for _ in range(count): n = u32(b, data); self.packed.append(b[data + 4:data + 4 + n]); data += 4 + n
    def sheet(self, i):
        if i not in self.sheets: # I4: blocks of 8 x 8 pixels, 4 bits each
            d = np.frombuffer(huffman(self.packed[i]), np.uint8); d = np.stack([d >> 4, d & 15], 1).reshape(self.h // 8, self.w // 8, 8, 8)
            self.sheets[i] = d.transpose(0, 2, 1, 3).reshape(self.h, self.w) / 15
        return self.sheets[i]
    def picture(self, g):
        i, c = divmod(g, self.cols * self.rows); y, x = divmod(c, self.cols); x, y = x * (self.cw + 1) + 1, y * (self.ch + 1) + 1
        return self.sheet(i)[y:y + self.ch, x:x + self.widths[g][1]]

def outlines(img):
    """Closed lines around the filled parts, in pixels; smoothed a little, because the pictures have only 16 shades"""
    pad = 3; big = zoom(np.pad(img, pad), ZOOM, order=3, mode="grid-constant", grid_mode=True)
    for c in find_contours(big, .5):
        c = c[:-1]
        if len(c) < 12: continue
        c = gaussian_filter1d(c, 1.6, axis=0, mode="wrap"); c = approximate_polygon(np.vstack([c, c[:1]]), .12)[:-1]
        if len(c) > 2: yield (c + .5) / ZOOM - pad

def main():
    js = open(os.path.join(ROOT, "local", "wii.js"), encoding="utf8").read(); files = json.loads(js[js.index("W.local = ") + 10:js.rindex(";")])["files"]
    F = Font(base64.b64decode(files["wbf1.brfna"])); k = UNITS / F.height; glyphs, widths, cmap = {".notdef": TTGlyphPen(None).glyph()}, {".notdef": (500, 0)}, {}
    for c in [c for a, z in WANTED for c in range(a, z + 1) if c in F.map]:
        g, name, pen = F.map[c], f"uni{c:04X}", TTGlyphPen(None); left, wide, step = F.widths[g]
        if c in (0x20, 0xa0): step = 11 # the menu has very wide spaces
        for line in (outlines(F.picture(g)) if wide else ()):
            pts = [(round((left + x) * k), round((F.base - y) * k)) for y, x in line]; pen.moveTo(pts[0]); [pen.lineTo(p) for p in pts[1:]]; pen.closePath()
        glyphs[name], widths[name], cmap[c] = pen.glyph(), (round(step * k), 0), name
    up = round(F.ascent * k); fb = FontBuilder(UNITS, isTTF=True); fb.setupGlyphOrder(list(glyphs)); fb.setupCharacterMap(cmap); fb.setupGlyf(glyphs)
    fb.setupHorizontalMetrics({n: (w, getattr(fb.font["glyf"][n], "xMin", 0) or 0) for n, (w, _) in widths.items()}); fb.setupHorizontalHeader(ascent=up, descent=up - UNITS); fb.setupNameTable({"familyName": "Wii Menu", "styleName": "Regular"})
    fb.setupOS2(sTypoAscender=up, sTypoDescender=up - UNITS, sTypoLineGap=0, usWinAscent=up, usWinDescent=UNITS - up); fb.setupPost(); out = os.path.join(ROOT, "local", "wii.ttf"); fb.save(out); print(out, len(cmap), "characters,", os.path.getsize(out), "bytes")

if __name__ == "__main__": main()
