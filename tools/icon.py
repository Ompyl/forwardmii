"""Draws icon.ico: a channel tile with a forward arrow. Needs Pillow."""
import os
from PIL import Image, ImageDraw

SIZES = [16, 24, 32, 48, 64, 128, 256]
BLUE, ARROW, TILE, LINE = (53, 182, 224, 255), (35, 128, 167, 255), (246, 247, 248, 255), (214, 217, 221, 255)

def draw(size):
    k = 2048 // size; n = size * k; u = n / 64  # 64 units wide, reduced at the end
    small = size <= 24; im = Image.new("RGBA", (n, n)); d = ImageDraw.Draw(im); box = lambda *v: [x * u for x in v]
    edge = 6 if small else 4.5
    d.rounded_rectangle(box(1, 9, 63, 55), 11 * u, fill=BLUE); d.rounded_rectangle(box(1 + edge, 9 + edge, 63 - edge, 55 - edge), 7 * u, fill=TILE)
    if not small:
        for y in range(18, 47, 6): d.rectangle(box(10, y, 54, y + 2), fill=LINE)
    # Arrow with a light rim, so that the lines of the tile do not touch it
    arrow = [(16, 26), (32, 26), (32, 18), (47, 32), (32, 46), (32, 38), (16, 38)]; pts = [(x * u, y * u) for x, y in arrow]
    d.line(pts + pts[:2], fill=TILE, width=int(5 * u), joint="curve"); d.polygon(pts, fill=ARROW)
    return im.resize((size, size), Image.LANCZOS)

root = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); pics = [draw(s) for s in SIZES]
pics[-1].save(os.path.join(root, "icon.ico"), sizes=[(s, s) for s in SIZES], append_images=pics[:-1])
