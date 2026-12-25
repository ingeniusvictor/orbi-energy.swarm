"""ES-24B: one endless sky per place, for the phone held upright. It repeats up and down.

usage: ascent_sky.py OUT [NAME...]
Stars are drawn by the game, so they stay sharp; here there is only light and dust.
"""
import sys
import cv2
import numpy as np
from PIL import Image

OUT, ONLY = sys.argv[1], sys.argv[2:]
W, H = 864, 1728
SHIPPED = (648, 1296)


def octave(cx, cy, seed):
    g = np.random.default_rng(seed).random((cy, cx)).astype(np.float32)
    big = np.block([[g, g, g], [g, g, g], [g, g, g]])
    up = cv2.resize(big, (W * 3, H * 3), interpolation=cv2.INTER_CUBIC)
    return up[H:2 * H, W:2 * W]


def fbm(seed, base=(3, 6), n=7, gain=.55):
    out, amp, tot = np.zeros((H, W), np.float32), 1.0, 0.0
    for i in range(n):
        out += amp * octave(base[0] * 2 ** i, base[1] * 2 ** i, seed + i)
        tot += amp
        amp *= gain
    return out / tot


GRID = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))


def warp(field, dx, dy, k):
    wide = cv2.copyMakeBorder(field, 0, 1, 0, 1, cv2.BORDER_WRAP)
    return cv2.remap(wide, (GRID[0] + (dx - .5) * k) % W, (GRID[1] + (dy - .5) * k) % H, cv2.INTER_LINEAR)


def soft(img, s):
    pad = int(s * 3)
    return cv2.GaussianBlur(cv2.copyMakeBorder(img, pad, pad, pad, pad, cv2.BORDER_WRAP), (0, 0), s)[pad:-pad, pad:-pad]


def hexc(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (1, 3, 5)], np.float32)


# deep, body, glow, spark, second glow, seed, how much light
PLACES = {
    "solar-plains": ("#140b06", "#7a3a14", "#ffa03c", "#fff0b0", "#c2401c", 211, 1.0),
    "deep-water": ("#040a16", "#0f3f74", "#2fa8d8", "#a8f0ff", "#2d4fd0", 223, 1.0),
    "cyber-void": ("#04100e", "#0f5446", "#36c98a", "#d8ffb0", "#1f8fb0", 237, 1.0),
    "acid-swamp": ("#120610", "#741636", "#ff5a48", "#ffc07a", "#a02a9a", 253, 1.0),
    "magma-chamber": ("#080a20", "#3a2a96", "#a05af0", "#8fd6ff", "#3b6cf0", 267, 1.05),
    "quantum-nexus": ("#0c0818", "#5a1f78", "#f050b0", "#9fd0ff", "#5b48e8", 283, 1.0),
    "asteria": ("#070f2a", "#1f4a9c", "#6fc4ff", "#f3f0ff", "#8a5cf0", 307, 1.16),
    "ferrum": ("#0b0a14", "#4a2a2c", "#e07a3a", "#ffd9a0", "#27457e", 331, .95),
    "pyra": ("#140408", "#7c1414", "#ff5a24", "#ffd27a", "#8c1a5a", 353, 1.08),
}
for name, (deep, body, glow, spark, other, seed, light) in PLACES.items():
    if ONLY and name not in ONLY:
        continue
    a, b, c = fbm(seed), fbm(seed + 30), fbm(seed + 60, (2, 4))
    clouds = warp(a, b, c, 380)
    fil = 1 - np.abs(warp(fbm(seed + 90, (4, 8), 7, .6), c, a, 270) * 2 - 1)
    dust = warp(fbm(seed + 120, (4, 9), 7, .62), a, b, 240)
    clouds = (clouds - clouds.mean()) / clouds.std() * .085 + .5
    where = warp(fbm(seed + 150, (2, 3), 4), b, a, 300)
    where = np.clip((where - where.mean()) / where.std() * .5 + .5, 0, 1)[..., None]
    deep, body, glow, spark, other = map(hexc, (deep, body, glow, spark, other))
    m = np.clip((clouds - .43) * 4.0, 0, 1)[..., None] ** 1.25
    g = (np.clip((clouds - .52) * 5.2, 0, 1) * np.clip((fil - .60) * 2.6, 0, 1))[..., None]
    s = np.clip((fil - .90) * 9, 0, 1)[..., None] * m
    hue = glow * (1 - where) + other * where
    img = deep + (body * (1 - .55 * where) + other * .32 * where) * m * .58 * light + hue * g * .46 * light + spark * s * .15
    img *= 1 - np.clip((dust - .50) * 3.4, 0, .82)[..., None]
    img += deep * .5
    # Light that leaks out of the brightest clouds gives the void its depth.
    img = np.clip(img, 0, 1)
    img = 1 - (1 - img) * (1 - np.clip(soft(np.clip(img - .34, 0, 1), 34) * .9, 0, 1))
    out = cv2.resize((np.clip(img, 0, 1) * 255).astype(np.uint8), SHIPPED, interpolation=cv2.INTER_AREA)
    Image.fromarray(out).save(f"{OUT}/ascent-{name}.webp", "WEBP", method=6, quality=80)
