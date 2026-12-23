"""Menu art composed from the game's own renders.

usage: keyart.py RAW_WORLDS RAW_FOES RAW_SPACE RAW_ORBIS ENERGY.png ASTERIA_DIR OUT
"""
import math
import sys
import cv2
import numpy as np
from PIL import Image, ImageFilter
from pack_orbis import bloom

WORLDS, FOES, SPACE, ORBIS, ENERGY, ASTERIA, OUT = sys.argv[1:8]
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


def world(name, w, h, fx):
    out = Image.new("RGBA", (w, h))
    for layer in ("far", "mid", "near"):
        im = Image.open(f"{WORLDS}/{name}_{layer}.png").convert("RGBA")
        k = h / im.height * 1.02
        im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
        out.alpha_composite(im, (0, 0), (int((im.width - w) * fx), 0)) if im.width >= w else None
    return out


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

# Worlds: three slices, each with its ruler.
im = Image.new("RGBA", (W, H))
slices = ((cover(f"{ASTERIA}/asteria-arrival.webp", W, H, .62), "BOSS_ARCHON", 150), (world("ferrum", W, H, .55), "BOSS_OMEGA", 385), (world("pyra", W, H, .16), "BOSS_SOLFERNAX", 625))
for i, (art, _, _) in enumerate(slices):
    m = Image.new("L", (W * 2, H * 2))
    x0, x1 = W * 2 * i / 3, W * 2 * (i + 1) / 3
    poly = np.array([[x0 + 110, 0], [x1 + 110, 0], [x1 - 110, H * 2], [x0 - 110, H * 2]], np.int32)
    if i == 0:
        poly[0][0] = poly[3][0] = 0
    if i == 2:
        poly[1][0] = poly[2][0] = W * 2
    arr = np.zeros((H * 2, W * 2), np.uint8)
    cv2.fillPoly(arr, [poly], 255, cv2.LINE_AA)
    im.paste(art, (0, 0), Image.fromarray(cv2.resize(arr, (W, H), interpolation=cv2.INTER_AREA)))
for _, boss, x in slices:
    im = glow(im, x, 285, 200, {150: (70, 220, 255), 385: (255, 180, 70), 625: (255, 110, 40)}[x], .4)
    if boss == "BOSS_SOLFERNAX":
        put(im, foe("SOLFERNAX_RING_OUTER", .9), x, 285, 330)
    put(im, foe(boss, .9), x, 285, {"BOSS_ARCHON": 390, "BOSS_OMEGA": 350, "BOSS_SOLFERNAX": 330}[boss])
edge = np.zeros((H * 2, W * 2, 4), np.uint8)
for i in (1, 2):
    cv2.line(edge, (W * 2 * i // 3 + 110, 0), (W * 2 * i // 3 - 110, H * 2), (255, 245, 200, 255), 7, cv2.LINE_AA)
im.alpha_composite(Image.fromarray(cv2.cvtColor(bloom(cv2.resize(edge, (W, H), interpolation=cv2.INTER_AREA), .9), cv2.COLOR_BGRA2RGBA)))
finish(im, "mode-worlds")

# The same three rulers stacked, for tall cards.
TW, TH = 620, 800
tall = Image.new("RGBA", (TW, TH))
bands = ((cover(f"{ASTERIA}/asteria-arrival.webp", TW, 400, .5), "BOSS_ARCHON", 128, (70, 220, 255), 330),
         (world("ferrum", TW, 480, .5).crop((0, 60, TW, 460)), "BOSS_OMEGA", 392, (255, 180, 70), 300),
         (world("pyra", TW, 480, .15).crop((0, 60, TW, 460)), "BOSS_SOLFERNAX", 668, (255, 110, 40), 270))
for i, (art, _, cy, _, _) in enumerate(bands):
    arr = np.zeros((TH * 2, TW * 2), np.uint8)
    y0, y1 = TH * 2 * i / 3, TH * 2 * (i + 1) / 3
    poly = np.array([[0, y0 + (60 if i else 0)], [TW * 2, y0 - (60 if i else 0)], [TW * 2, y1 - (60 if i < 2 else 0)], [0, y1 + (60 if i < 2 else 0)]], np.int32)
    cv2.fillPoly(arr, [poly], 255, cv2.LINE_AA)
    sheet = Image.new("RGBA", (TW, TH))
    sheet.paste(art.resize((TW, 400)), (0, cy - 200))
    tall.paste(sheet, (0, 0), Image.fromarray(cv2.resize(arr, (TW, TH), interpolation=cv2.INTER_AREA)))
for _, boss, cy, color, size in bands:
    tall = glow(tall, TW / 2, cy, 210, color, .4)
    if boss == "BOSS_SOLFERNAX":
        put(tall, foe("SOLFERNAX_RING_OUTER", .9), TW / 2, cy, size)
    put(tall, foe(boss, .9), TW / 2, cy, size)
edge = np.zeros((TH * 2, TW * 2, 4), np.uint8)
for i in (1, 2):
    cv2.line(edge, (0, TH * 2 * i // 3 + 60), (TW * 2, TH * 2 * i // 3 - 60), (255, 245, 200, 255), 7, cv2.LINE_AA)
tall.alpha_composite(Image.fromarray(cv2.cvtColor(bloom(cv2.resize(edge, (TW, TH), interpolation=cv2.INTER_AREA), .9), cv2.COLOR_BGRA2RGBA)))
finish(tall, "mode-worlds-tall", 82)

# Infinite: worlds orbiting a rift.
im = cover(f"{SPACE}/space-quantum_nexus.png", W, H, .4, 1.15)
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
dx, dy = (xx - 380) / 1.0, (yy - 275) / 1.0
r, th = np.hypot(dx, dy), np.arctan2(dy, dx)
sw = .5 + .5 * np.sin(th * 5 + r * .045)
disc = np.exp(-((r - 128) / 46) ** 2) * (.45 + .55 * sw) + np.exp(-((r - 128) / 11) ** 2) * .9
arr = np.asarray(im.convert("RGB")).astype(np.float32) / 255
arr *= 1 - np.exp(-(r / 112) ** 6)[..., None] * .92
arr = 1 - (1 - arr) * (1 - np.clip(disc[..., None] * np.array([.78, .42, 1.0], np.float32), 0, 1))
im = Image.fromarray((np.clip(arr, 0, 1) * 255).astype(np.uint8)).convert("RGBA")
portals = ((cover(f"{ASTERIA}/asteria-relay.webp", 420, 420, .4), 118, 205, 176), (world("ferrum", 420, 420, .3), 640, 200, 176), (world("pyra", 420, 420, .1), 380, 470, 186))
for art, x, y, size in portals:
    m = np.zeros((840, 840), np.uint8)
    cv2.circle(m, (420, 420), 396, 255, -1, cv2.LINE_AA)
    c = art.copy(); c.putalpha(Image.fromarray(cv2.resize(m, (420, 420), interpolation=cv2.INTER_AREA)))
    rim = np.zeros((840, 840, 4), np.uint8)
    cv2.circle(rim, (420, 420), 396, (255, 190, 220, 255), 22, cv2.LINE_AA)
    c.alpha_composite(Image.fromarray(cv2.cvtColor(bloom(cv2.resize(rim, (420, 420), interpolation=cv2.INTER_AREA), .8), cv2.COLOR_BGRA2RGBA)))
    put(im, c, x, y, size)
for n, x, y, s, a in (("RIFT_HUNTER", 250, 415, 150, 40), ("VOID_ANCHOR", 560, 385, 150, 0), ("MIRROR_WARDEN", 505, 90, 140, 0), ("MINE_WEAVER", 235, 80, 140, -30)):
    put(im, foe(n), x, y, s, a)
put(im, energy, 380, 265, 300)
finish(im, "mode-infinite")

# World buttons.
for name, art, boss in (("asteria", cover(f"{ASTERIA}/asteria-arrival.webp", 640, 200, .5), "BOSS_ARCHON"), ("ferrum", world("ferrum", 640, 420, .5).crop((0, 170, 640, 370)), "BOSS_OMEGA"),
                        ("pyra", world("pyra", 640, 420, .15).crop((0, 150, 640, 350)), "BOSS_SOLFERNAX")):
    art = art.convert("RGBA")
    if boss == "BOSS_SOLFERNAX":
        put(art, foe("SOLFERNAX_RING_OUTER", .9), 520, 100, 250)
    put(art, foe(boss, .9), 520, 100, 270)
    a = np.asarray(art.convert("RGB")).astype(np.float32)
    a *= np.clip(np.linspace(.30, 1.15, 640), 0, 1)[None, :, None]
    cv2.imwrite(f"{OUT}/world-{name}.webp", cv2.cvtColor(a.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, 82])

# Command center tiles.
im = world("ferrum", W, H, .78)
im = glow(im, 380, 290, 330, (255, 190, 90), .6)
put(im, energy, 380, 285, 560)
for k, x, y, size in (("KINETRIX", 95, 300, 130), ("TERMO", 665, 300, 130)):
    put(im, orbi(k, 4), x, y, size)
finish(im, "hub-hangar")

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
