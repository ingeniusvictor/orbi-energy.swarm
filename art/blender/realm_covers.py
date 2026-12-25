"""ES-28: the strips behind the names of the realms, painted with the game's own pieces.

usage: realm_covers.py FORGED_DIR   (from pack_realms.py and realm_sky.py)
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

F = sys.argv[1]
W, H = 620, 260
things, foes = (Image.open(f"{F}/realm-{n}.webp").convert("RGBA") for n in ("things", "foes"))
CELLS = {"central": (things, 0, 0, 448), "voice_on": (things, 736, 0, 288), "gong": (things, 448, 288, 288), "umbral": (things, 736, 288, 288),
         "listener": (foes, 0, 0, 512), "murmur": (foes, 512, 0, 320), "stalker": (foes, 512, 320, 320)}


def ground(name, cx, cy, zoom):
    sky = Image.open(f"{F}/realm-{name}.webp").convert("RGB")
    k = W / sky.width * zoom
    sky = sky.resize((int(sky.width * k), int(sky.height * k)), Image.LANCZOS)
    x, y = int(sky.width * cx - W / 2), int(sky.height * cy - H / 2)
    x, y = max(0, min(sky.width - W, x)), max(0, min(sky.height - H, y))
    return sky.crop((x, y, x + W, y + H)).convert("RGBA")


def light(base, cx, cy, r, color, a):
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.clip(1 - np.hypot(xx - cx, yy - cy) / r, 0, 1) ** 2 * a
    arr = np.asarray(base.convert("RGB")).astype(np.float32) / 255
    arr = 1 - (1 - arr) * (1 - d[..., None] * np.array(color, np.float32) / 255)
    return Image.fromarray((arr * 255).astype(np.uint8)).convert("RGBA")


def put(base, piece, cx, cy, side, turn=0, dim=1.0):
    atlas, x, y, cell = CELLS[piece]
    im = atlas.crop((x, y, x + cell, y + cell)).resize((side, side), Image.LANCZOS)
    if turn:
        im = im.rotate(turn, Image.BICUBIC)
    if dim < 1:
        arr = np.asarray(im).astype(np.float32)
        arr[..., :3] *= dim
        im = Image.fromarray(arr.astype(np.uint8), "RGBA")
    shade = Image.new("L", base.size)
    shade.paste(im.getchannel("A").point(lambda v: int(v * .55)), (int(cx - side / 2) + 4, int(cy - side / 2) + 9))
    dark = Image.new("RGBA", base.size)
    dark.putalpha(shade.filter(ImageFilter.GaussianBlur(8)))
    base.alpha_composite(dark)
    layer = Image.new("RGBA", base.size)
    layer.paste(im, (int(cx - side / 2), int(cy - side / 2)))
    base.alpha_composite(layer)


nula = ground("nula", .62, .42, 1.35)
nula = light(nula, 468, 118, 210, (90, 220, 208), .34)
put(nula, "listener", 474, 122, 262)
nula = light(nula, 250, 168, 90, (255, 200, 90), .5)
put(nula, "voice_on", 250, 166, 104)
put(nula, "murmur", 338, 60, 86, 196, .85)
put(nula, "stalker", 594, 214, 104, 150, .8)
nula.convert("RGB").save(f"{F}/menu/world-nula.webp", "WEBP", quality=80, method=6)

night = ground("central", .74, .42, 1.3)
night = light(night, 566, 46, 190, (255, 190, 100), .95)
night = light(night, 420, 142, 200, (255, 180, 80), .5)
planet = Image.open(f"{F}/planets.webp").convert("RGBA").crop((480, 480, 960, 960)).resize((150, 150), Image.LANCZOS)
arr = np.asarray(planet).astype(np.float32)
arr[..., :3] *= .42
night.alpha_composite(Image.fromarray(arr.astype(np.uint8), "RGBA"), (506, 0))
put(night, "central", 414, 146, 226)
night.convert("RGB").save(f"{F}/menu/world-night.webp", "WEBP", quality=80, method=6)
