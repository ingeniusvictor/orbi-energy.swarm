"""ES-28: the skies of the worlds that have rules of their own.

usage: realm_sky.py FORGED_DIR [NULA,CENTRAL,MAREA,SIMBIA,SEA]
"""
import math
import sys
import cv2
import numpy as np
from nebula import H, W, fbm, hexc, sky, warp

OUT = sys.argv[1]
ONLY = sys.argv[2].split(",") if len(sys.argv) > 2 else None
X, Y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))


def spiral(cx, cy, turns, reach):
    """Clouds that turn into the inside of an ear."""
    dx, dy = X - cx, Y - cy
    r, a = np.hypot(dx, dy), np.arctan2(dy, dx)
    twist = a + turns * math.tau * np.exp(-r / reach)
    k = 1 - .55 * np.exp(-r / (reach * .9))
    mx, my = cx + np.cos(twist) * r * k, cy + np.sin(twist) * r * k
    return lambda field: cv2.remap(field, mx % (W - 1), my % (H - 1), cv2.INTER_LINEAR)


def screen(img, light):
    return 255 - ((255 - img.astype(np.float32)) * (1 - np.clip(light, 0, 1))).astype(np.float32)


def nula():
    cx, cy = W * .66, H * .40
    img = sky(("#03090d", "#0d3a44", "#4fb7b0", "#f2ead0"), 131, spiral(cx, cy, .95, 330)).astype(np.float32)
    # Sound that stopped halfway: rings that never arrive.
    r, a = np.hypot(X - cx, (Y - cy) * 1.25), np.arctan2(Y - cy, X - cx)
    light = np.zeros((H, W), np.float32)
    for k, at in enumerate((150, 236, 344, 474, 626)):
        gap = np.clip(np.sin(a * (2 + k % 3) + k * 1.7) * 1.4 + .55, 0, 1)
        light += np.exp(-((r - at) / (2.2 + k * .5)) ** 2) * gap * (.34 - .05 * k)
        light += np.exp(-((r - at) / 22) ** 2) * gap * .05
    img = screen(img, light[..., None] * np.array([.80, .92, .72], np.float32))
    heart = np.exp(-(r / 92) ** 2) * .5 + np.exp(-(r / 210) ** 2) * .22
    img = screen(img, heart[..., None] * np.array([.74, .86, .66], np.float32))
    edge = np.clip(np.hypot((X - W / 2) / (W * .62), (Y - H / 2) / (H * .66)) - .55, 0, 1)[..., None]
    return img * (1 - edge * .85)


def central():
    img = sky(("#070a1e", "#2a2468", "#ff9d4a", "#ffe9b8"), 173).astype(np.float32)
    glow = np.exp(-(np.hypot(X - W * .80, (Y - H * .20) * 1.1) / 420) ** 2) * .34
    return screen(img, glow[..., None] * np.array([.34, .66, 1.0], np.float32))


def globe(img, cx, cy, r, lit, stops, seed, spin=.6):
    """A round world, painted with the same noise as the clouds and lit from one side."""
    dx, dy = (X - cx) / r, (Y - cy) / r
    d2 = dx * dx + dy * dy
    z = np.sqrt(np.clip(1 - d2, 0, 1))
    lon, lat = np.arctan2(dx, z) + spin, np.arcsin(np.clip(dy, -1, 1))
    u, v = ((lon / math.tau) * W * 1.6) % (W - 1), ((lat / math.pi + .5) * H * 1.1) % (H - 1)
    skin = cv2.remap(fbm(seed, (6, 4), 7, .6), u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR)
    pits = cv2.remap(1 - np.abs(fbm(seed + 9, (9, 6), 6, .55) * 2 - 1), u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR)
    t = np.clip((skin - .34) * 3, 0, 1)[..., None]
    a, b, c = map(hexc, stops)
    body = (a * (1 - t) + b * t) * (1 - .38 * np.clip((pits - .80) * 5, 0, 1)[..., None]) + c * np.clip((skin - .60) * 4, 0, 1)[..., None] * .5
    light = np.clip(dx * lit[0] + dy * lit[1] + z * lit[2], 0, 1) ** .85
    body = body * (light[..., None] * 1.12 + .035)
    rim = np.clip(1 - np.abs(np.sqrt(d2) - 1) * r / 26, 0, 1) ** 2 * np.clip(dx * lit[0] + dy * lit[1] + .25, 0, 1)
    edge = np.clip((1 - np.sqrt(d2)) * r / 1.6, 0, 1)[..., None]
    out = img / 255 * (1 - edge) + body * edge
    out = 1 - (1 - np.clip(out, 0, 1)) * (1 - np.clip(rim[..., None] * c * .8, 0, 1))
    return out * 255


def marea():
    img = sky(("#04091c", "#12407f", "#3fb2ee", "#d6f3ff"), 211).astype(np.float32)
    cx, cy, r = W * .74, H * .30, 250
    # The pull of the moon: the whole sky bends towards it.
    dist, a = np.hypot(X - cx, Y - cy), np.arctan2(Y - cy, X - cx)
    pull = sum(np.exp(-((dist - r * k - 12 * np.sin(a * 3 + k)) / (5 + 7 * k)) ** 2) * (.30 - .05 * k) * np.clip(.55 + np.sin(a * 2 + k * 1.3), 0, 1) for k in (1.35, 1.75, 2.25, 2.85))
    img = screen(img, pull[..., None] * np.array([1.0, .80, .42], np.float32))
    img = screen(img, (np.exp(-(dist / 470) ** 2) * .46)[..., None] * np.array([1.0, .72, .42], np.float32))
    # Quiet enough to fight in front of it.
    img = globe(img, cx, cy, r, (-.62, .34, .70), ("#2b3a66", "#5a70a6", "#8fa6d8"), 230)
    return img


def simbia():
    """The inside of something alive: walls of flesh of light, and the vessels that run through them."""
    img = sky(("#04120f", "#125244", "#3fcf8d", "#ffd9a8"), 251).astype(np.float32)
    vein = 1 - np.abs(warp(fbm(271, (4, 3), 5, .5), fbm(281), fbm(291), 520) * 2 - 1)
    thin = 1 - np.abs(warp(fbm(301, (8, 5), 5, .5), fbm(281), fbm(311), 380) * 2 - 1)
    big = np.clip((vein - .90) * 10, 0, 1) ** 1.6
    img = screen(img, (cv2.GaussianBlur(big, (0, 0), 16) * .40)[..., None] * np.array([.52, .30, .95], np.float32))
    img = screen(img, (big * .34)[..., None] * np.array([.66, .52, 1.0], np.float32))
    img = screen(img, (np.clip((thin - .93) * 14, 0, 1) * .22)[..., None] * np.array([.62, .95, .70], np.float32))
    for x, y, r, k in ((.24, .30, 230, .30), (.80, .66, 290, .32), (.58, .16, 150, .20)):
        d = np.hypot(X - W * x, Y - H * y)
        img = screen(img, (np.exp(-(d / r) ** 2) * k)[..., None] * np.array([.50, .46, 1.0], np.float32))
    edge = np.clip(np.hypot((X - W / 2) / (W * .62), (Y - H / 2) / (H * .66)) - .6, 0, 1)[..., None]
    return img * (1 - edge * .7)


def sea():
    """The sea of MAREA: a tile without a seam, its light already folded by the waves."""
    n = 512
    def tiled(seed, base, octaves=5):
        out, amp, tot = np.zeros((n, n), np.float32), 1.0, 0.0
        for i in range(octaves):
            c = base * 2 ** i
            g = np.random.default_rng(seed + i).random((c, c)).astype(np.float32)
            out += amp * cv2.resize(np.block([[g] * 3] * 3), (n * 3, n * 3), interpolation=cv2.INTER_CUBIC)[n:2 * n, n:2 * n]
            tot += amp; amp *= .5
        return out / tot
    gx, gy = np.meshgrid(np.arange(n, dtype=np.float32), np.arange(n, dtype=np.float32))
    bx, by = tiled(1, 3), tiled(7, 3)
    def web(count, seed, bend, soft):
        """The light that the waves fold on the bed: a net of soft cells that closes on itself."""
        pts = np.random.default_rng(seed).random((count, 2)).astype(np.float32) * n
        px, py = gx + (bx - .5) * bend, gy + (by - .5) * bend
        near = np.full((2, n, n), 1e9, np.float32)
        for x, y in pts:
            dx, dy = np.abs(px - x) % n, np.abs(py - y) % n
            d = np.hypot(np.minimum(dx, n - dx), np.minimum(dy, n - dy))
            near[1] = np.minimum(near[1], np.maximum(near[0], d))
            near[0] = np.minimum(near[0], d)
        return np.exp(-(near[1] - near[0]) / soft)
    blur = lambda f, k: cv2.GaussianBlur(np.block([[f] * 3] * 3), (0, 0), k)[n:2 * n, n:2 * n]
    large, small = web(22, 5, 170, 7), web(60, 8, 120, 4)
    body = np.clip((tiled(61, 3) - .3) * 1.8, 0, 1)
    lines = np.clip(blur(large, 1.2) * .30 + blur(small, .9) * .13 + blur(large, 9) * .22, 0, 1) * (.45 + .75 * body)
    rgb = hexc("#0a3a7e") * (1 - body[..., None]) + hexc("#1561ac") * body[..., None]
    rgb = 1 - (1 - rgb) * (1 - lines[..., None] * hexc("#a6e8ff"))
    alpha = np.clip(.60 + .12 * body + lines * .30, 0, 1)
    return (np.dstack([rgb, alpha]) * 255).astype(np.uint8)


for name, paint in (("NULA", nula), ("CENTRAL", central), ("MAREA", marea), ("SIMBIA", simbia)):
    if ONLY and name not in ONLY:
        continue
    picture = cv2.resize(np.clip(paint(), 0, 255).astype(np.uint8), (1440, 864), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f"{OUT}/realm-{name.lower()}.webp", picture, [cv2.IMWRITE_WEBP_QUALITY, 74])
    print(name, flush=True)
if not ONLY or "SEA" in ONLY:
    from PIL import Image
    Image.fromarray(cv2.cvtColor(sea(), cv2.COLOR_BGRA2RGBA), "RGBA").save(f"{OUT}/realm-sea.webp", "WEBP", method=6, quality=70, alpha_quality=70)
