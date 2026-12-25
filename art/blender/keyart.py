"""Menu art composed from the game's own renders. Covers that show a world are in world_covers.py.

usage: keyart.py RAW_FOES RAW_SPACE RAW_ORBIS ENERGY.png ASTERIA_DIR OUT
"""
import math
import sys
import cv2
import numpy as np
from PIL import Image, ImageFilter
from pack_orbis import bloom

FOES, SPACE, ORBIS, ENERGY, ASTERIA, OUT = sys.argv[1:7]
W, H = 760, 560


def rgba(path, strength=0.0):
    im = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    if strength:
        im = bloom(im, strength)
    return Image.fromarray(cv2.cvtColor(im, cv2.COLOR_BGRA2RGBA))


def put(base, im, cx, cy, size, angle=0, alpha=1.0, shadow=.55):
    im = im.resize((int(size), int(size * im.height / im.width)), Image.LANCZOS)
    if angle:
        im = im.rotate(angle, Image.BICUBIC, expand=True)
    if alpha < 1:
        im.putalpha(im.getchannel("A").point(lambda v: int(v * alpha)))
    x, y = int(cx - im.width / 2), int(cy - im.height / 2)
    if shadow:
        sh = Image.new("RGBA", base.size)
        m = Image.new("L", base.size)
        m.paste(im.getchannel("A").point(lambda v: int(v * shadow)), (x + 6, y + 12))
        sh.putalpha(m.filter(ImageFilter.GaussianBlur(size * .05)))
        base.alpha_composite(sh)
    layer = Image.new("RGBA", base.size)
    layer.paste(im, (x, y))
    base.alpha_composite(layer)


def glow(base, cx, cy, r, color, a):
    y, x = np.mgrid[0:base.height, 0:base.width]
    d = np.clip(1 - np.hypot(x - cx, y - cy) / r, 0, 1) ** 2 * a
    arr = np.asarray(base.convert("RGB")).astype(np.float32) / 255
    arr = 1 - (1 - arr) * (1 - d[..., None] * np.array(color, np.float32) / 255)
    return Image.fromarray((arr * 255).astype(np.uint8)).convert("RGBA")


def cover(path, w, h, fx=.5, zoom=1.0):
    im = Image.open(path).convert("RGB")
    k = max(w / im.width, h / im.height) * zoom
    im = im.resize((int(im.width * k + 1), int(im.height * k + 1)), Image.LANCZOS)
    x, y = int((im.width - w) * fx), (im.height - h) // 2
    return im.crop((x, y, x + w, y + h)).convert("RGBA")


def finish(im, name, q=84):
    y, x = np.mgrid[0:im.height, 0:im.width]
    d = np.hypot((x / im.width - .5) * 1.25, (y / im.height - .5) * 1.25)
    v = 1 - np.clip((d - .38) * 1.25, 0, .72)
    arr = np.asarray(im.convert("RGB")).astype(np.float32) * v[..., None]
    cv2.imwrite(f"{OUT}/{name}.webp", cv2.cvtColor(arr.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, q])


def orbi(kind, stage):
    b = rgba(f"{ORBIS}/{kind}_{stage}.png", .9)
    b.alpha_composite(rgba(f"{ORBIS}/{kind}_core.png", .55))
    return b


foe = lambda n, k=.75: rgba(f"{FOES}/{n}.png", k)
energy = rgba(ENERGY, .7)
KINDS = ["TERMO", "HYDRO", "KINETRIX", "ATON", "QUANTUM", "FOTON", "H2NOVA", "AERO", "MAGNE"]

# Campaign: the family around ENERGY.
im = cover(f"{SPACE}/space-magma_chamber.png", W, H, .9, 1.25)
put(im, rgba(f"{SPACE}/violet.png"), 150, 130, 470, alpha=.9, shadow=0)
im = glow(im, 390, 300, 330, (255, 190, 90), .55)
ring = [(390 + math.cos(a) * 285, 305 + math.sin(a) * 168, math.sin(a), k) for k, a in
        ((k, math.tau * i / 9 - math.pi / 2 + .18) for i, k in enumerate(KINDS))]
for x, y, d, k in sorted(ring, key=lambda r: r[2]):
    if d < 0:
        put(im, orbi(k, 3), x, y, 175 + d * 22)
put(im, energy, 390, 285, 520)
for x, y, d, k in sorted(ring, key=lambda r: r[2]):
    if d >= 0:
        put(im, orbi(k, 4), x, y, 185 + d * 48)
finish(im, "mode-campaign")

# Score Attack: the clock closes in.
im = cover(f"{SPACE}/space-deep_water.png", W, H, .1, 1.3)
im = glow(im, 380, 280, 330, (60, 230, 255), .5)
dial = np.zeros((H * 2, W * 2, 4), np.uint8)
for i in range(60):
    a0 = -90 + i * 6 + 1.2
    on = i < 46
    cv2.ellipse(dial, (760, 560), (440, 440), 0, a0, a0 + 3.8, (255, 244, 120, 235) if on else (120, 90, 50, 120), 34 if i % 5 == 0 else 20, cv2.LINE_AA)
cv2.circle(dial, (760, 560), 480, (255, 240, 150, 120), 4, cv2.LINE_AA)
dial = cv2.resize(dial, (W, H), interpolation=cv2.INTER_AREA)
im.alpha_composite(Image.fromarray(cv2.cvtColor(bloom(dial, .9), cv2.COLOR_BGRA2RGBA)))
for i, (n, s) in enumerate((("CRAWLER", 170), ("DRONE", 190), ("SPLITTER", 170), ("PARASITE", 170), ("SHADE_GEAR", 165), ("SWARM_REAVER", 180), ("SKY_SPECTER", 190), ("EMBER_SKATER", 165))):
    a = math.tau * i / 8 + .35
    x, y = 380 + math.cos(a) * 310, 285 + math.sin(a) * 215
    put(im, foe(n), x, y, s, math.degrees(math.atan2(y - 285, 380 - x)))
put(im, energy, 380, 270, 330)
finish(im, "mode-score")

# Command center tiles. The hangar lives in world_covers.py.
im = cover(f"{SPACE}/space-deep_water.png", W, H, .7, 1.2)
im = glow(im, 380, 300, 320, (90, 170, 255), .45)
spots = [(380, 70)] + [(380 + s * d * 86, 70 + d * 105) for d in (1, 2, 3, 4) for s in ((-1, 1) if d < 4 else (-1, -.5, .5, 1))]
lines = np.zeros((H * 2, W * 2, 4), np.uint8)
tri = np.array([[760, 140], [760 - 688, 980], [760 + 688, 980]], np.int32)
cv2.polylines(lines, [tri], True, (255, 220, 120, 210), 5, cv2.LINE_AA)
im.alpha_composite(Image.fromarray(cv2.cvtColor(bloom(cv2.resize(lines, (W, H), interpolation=cv2.INTER_AREA), .9), cv2.COLOR_BGRA2RGBA)))
for i, (x, y) in enumerate(spots):
    put(im, orbi(KINDS[i % 9], 4 if i == 0 else 3), x, y, 132)
put(im, energy, 380, 330, 270)
finish(im, "hub-tactics")

im = cover(f"{SPACE}/space-cyber_void.png", W, H, .3, 1.2)
for i, k in enumerate(KINDS):
    x, y = 170 + (i % 3) * 210, 105 + (i // 3) * 172
    im = glow(im, x, y, 120, (120, 255, 190), .16)
    put(im, orbi(k, 4), x, y, 215)
finish(im, "hub-codex")

im = cover(f"{SPACE}/space-magma_chamber.png", W, H, .2, 1.3)
for n, x, y, size in (("gas", 250, 190, 520), ("ocean", 560, 330, 270), ("ember", 150, 430, 170), ("ice", 660, 110, 120), ("moon", 400, 470, 90)):
    put(im, rgba(f"{SPACE}/{n}.png"), x, y, size, shadow=0)
finish(im, "hub-about")
