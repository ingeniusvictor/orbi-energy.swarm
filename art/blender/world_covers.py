"""Covers that show FERRUM, PYRA or ASTERIA, composed only from art the game already ships.

usage (repo root): python3 art/blender/world_covers.py
Run it again whenever a world changes, then expedition_art.py.
"""
import math
import cv2
import numpy as np
from PIL import Image, ImageFilter
from pack_orbis import bloom, KINDS as ORBI_ROWS

ART = "public/assets/forged"
ASTERIA, SPACE, OUT = "public/assets/worlds/asteria", ART, f"{ART}/menu"
W, H = 760, 560
FOE_ORDER = ["CRAWLER", "PARASITE", "DRONE", "SPLITTER", "SIEGE_PRISM", "RAILCUTTER", "SKY_SPECTER", "BEACON_PRISM", "ION_SAIL", "SPAN_WARDEN",
             "SHADE_GEAR", "M9_WELDER", "FOUNDRY_CLAW", "OXIDE_MODULATOR", "FERRITE_FOREMAN", "EMBER_SKATER", "SLAG_SPEAR", "LAVA_DREDGER", "CINDERLING", "CALDERA_SERAPH",
             "RIFT_HUNTER", "SWARM_REAVER", "VOID_ANCHOR", "MINE_WEAVER", "MIRROR_WARDEN"]
BOSS_ORDER = ["BOSS_WORM", "BOSS_TITAN", "BOSS_ARCHON", "BOSS_OMEGA", "BOSS_SOLFERNAX", "SOLFERNAX_RING_OUTER", "SOLFERNAX_RING_INNER", "BOSS_DEVOURER"]


def art_of(name):
    return Image.open(f"{ART}/{name}.webp").convert("RGBA")


def foe(name, _=0):
    order, cols, cell, art = (BOSS_ORDER, 4, 512, "bosses") if name in BOSS_ORDER else (FOE_ORDER, 5, 224, "foes")
    i = order.index(name)
    return art_of(art).crop((i % cols * cell, i // cols * cell, i % cols * cell + cell, i // cols * cell + cell))


def orbi(kind, stage):
    y = ORBI_ROWS.index(kind) * 160
    b = art_of("orbis").crop(((stage - 1) * 160, y, stage * 160, y + 160))
    b.alpha_composite(art_of("orbis").crop((640, y, 800, y + 160)))
    return b


energy = art_of("energy")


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
    """The three layers as the game stacks them; covers are lit more than the fight."""
    out = Image.new("RGBA", (w, h))
    for layer in ("far", "mid", "near"):
        im = art_of(f"{name}-{layer}")
        k = h / im.height * 1.02
        im = im.resize((int(im.width * k), int(im.height * k)), Image.LANCZOS)
        out.alpha_composite(im, (0, 0), (int((im.width - w) * fx), 0))
    rgb = np.asarray(out.convert("RGB")).astype(np.float32) / 255
    return Image.fromarray((np.clip(rgb * 1.35, 0, 1) * 255).astype(np.uint8)).convert("RGBA")


def finish(im, name, q=84):
    y, x = np.mgrid[0:im.height, 0:im.width]
    d = np.hypot((x / im.width - .5) * 1.25, (y / im.height - .5) * 1.25)
    v = 1 - np.clip((d - .38) * 1.25, 0, .72)
    arr = np.asarray(im.convert("RGB")).astype(np.float32) * v[..., None]
    cv2.imwrite(f"{OUT}/{name}.webp", cv2.cvtColor(arr.clip(0, 255).astype(np.uint8), cv2.COLOR_RGB2BGR), [cv2.IMWRITE_WEBP_QUALITY, q])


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
im = cover(f"{SPACE}/space-quantum-nexus.webp", W, H, .4, 1.15)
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

# The hangar.
im = world("ferrum", W, H, .78)
im = glow(im, 380, 290, 330, (255, 190, 90), .6)
put(im, energy, 380, 285, 560)
for k, x, y, size in (("KINETRIX", 95, 300, 130), ("TERMO", 665, 300, 130)):
    put(im, orbi(k, 4), x, y, size)
finish(im, "hub-hangar")
