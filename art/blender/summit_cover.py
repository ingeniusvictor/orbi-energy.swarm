"""The strip behind "Cumbre de jefes": the four bosses on their way up, from the game's own portraits.

usage: summit_cover.py FORGED_DIR OUT.webp
"""
import sys
import numpy as np
from PIL import Image, ImageFilter

FORGED, OUT = sys.argv[1:3]
W, H = 620, 260

sky = Image.open(f"{FORGED}/space-quantum-nexus.webp").convert("RGB")
k = W / sky.width * 1.25
sky = sky.resize((int(sky.width * k), int(sky.height * k)), Image.LANCZOS)
x, y = (sky.width - W) // 2, (sky.height - H) // 2
base = sky.crop((x, y, x + W, y + H)).convert("RGBA")
base = Image.blend(base, Image.new("RGBA", base.size, (6, 5, 30, 255)), .34)


def light(cx, cy, r, color, a):
    global base
    yy, xx = np.mgrid[0:H, 0:W]
    d = np.clip(1 - np.hypot(xx - cx, yy - cy) / r, 0, 1) ** 2 * a
    arr = np.asarray(base.convert("RGB")).astype(np.float32) / 255
    arr = 1 - (1 - arr) * (1 - d[..., None] * np.array(color, np.float32) / 255)
    base = Image.fromarray((arr * 255).astype(np.uint8)).convert("RGBA")


STEPS = [("BOSS_ARCHON", 236, 206, 118, (250, 204, 21)), ("BOSS_OMEGA", 330, 168, 132, (251, 146, 60)),
         ("BOSS_SOLFERNAX", 428, 124, 146, (249, 115, 22)), ("BOSS_DEVOURER", 536, 82, 190, (232, 121, 249))]
for name, cx, cy, size, color in STEPS:
    light(cx, cy, size * .95, color, .55)
    im = Image.open(f"{FORGED}/portraits/{name}.webp").convert("RGBA").resize((size, size), Image.LANCZOS)
    shade = Image.new("RGBA", base.size)
    mask = Image.new("L", base.size)
    mask.paste(im.getchannel("A").point(lambda v: int(v * .6)), (int(cx - size / 2) + 4, int(cy - size / 2) + 9))
    shade.putalpha(mask.filter(ImageFilter.GaussianBlur(9)))
    base.alpha_composite(shade)
    layer = Image.new("RGBA", base.size)
    layer.paste(im, (int(cx - size / 2), int(cy - size / 2)))
    base.alpha_composite(layer)
base.convert("RGB").save(OUT, "WEBP", quality=84, method=6)
