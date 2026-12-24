"""Light that needs no 3D model: galaxy, wormhole, accretion swirl, plasma current, star streak.

usage: cosmos2d.py OUT        (writes PNG with straight alpha)
The two black holes come from blackhole.c, already traced into OUT/hole_*.f
"""
import sys
import cv2
import numpy as np
from PIL import Image

OUT = sys.argv[1]
rng = np.random.default_rng(11)


def ramp(t, stops):
    t = np.clip(t, 0, 1)
    xs = [p for p, _ in stops]
    cs = np.array([[int(c[i:i + 2], 16) / 255 for i in (1, 3, 5)] for _, c in stops])
    return np.stack([np.interp(t, xs, cs[:, k]) for k in range(3)], -1)


def save(name, light, alpha=None):
    """`light` is what is added to the scene; its brightest channel becomes the alpha."""
    light = np.clip(light, 0, 1)
    a = light.max(-1) if alpha is None else np.clip(alpha, 0, 1)
    rgb = np.where(a[..., None] > 1e-3, light / np.maximum(a, 1e-3)[..., None], 0)
    out = np.dstack([np.clip(rgb, 0, 1), a])
    Image.fromarray((out * 255 + .5).astype(np.uint8), "RGBA").save(f"{OUT}/{name}.png")


def blur(a, r):
    return cv2.GaussianBlur(a.astype(np.float32), (0, 0), r)


def tile_noise(h, w, cy, cx, seed):
    """Value noise that repeats on both sides."""
    g = np.random.default_rng(seed).random((cy, cx))
    y = np.linspace(0, cy, h, endpoint=False)
    x = np.linspace(0, cx, w, endpoint=False)
    iy, ix = y.astype(int), x.astype(int)
    fy, fx = y - iy, x - ix
    fy, fx = (fy * fy * (3 - 2 * fy))[:, None], (fx * fx * (3 - 2 * fx))[None]
    a, b = g[iy][:, ix], g[iy][:, (ix + 1) % cx]
    c, d = g[(iy + 1) % cy][:, ix], g[(iy + 1) % cy][:, (ix + 1) % cx]
    return (a * (1 - fx) + b * fx) * (1 - fy) + (c * (1 - fx) + d * fx) * fy


def holes():
    for name in ("cold", "hot"):
        a = np.fromfile(f"{OUT}/hole_{name}.f", np.float32)
        n = int(round((a.size / 4) ** .5))
        a = a.reshape(n, n, 4)
        light = np.power(1 - np.exp(-a[..., :3] * 1.35), 1 / 1.35)
        glow = blur(light, n * .035) * .55 + blur(light, n * .09) * .35
        al = np.clip(a[..., 3], 0, 1)
        dark = (al > .98) & (light.max(-1) < .02)
        light = np.where(dark[..., None], 0, light + glow * (1 - al[..., None] * .4))
        r = np.hypot(*np.mgrid[-1:1:n * 1j, -1:1:n * 1j])
        fade = np.clip((1 - r) / .12, 0, 1)
        save(f"hole_{name}", np.clip(light, 0, 1), np.clip(np.maximum(al, light.max(-1)), 0, 1) * fade)


def splat(size, x, y, col, w):
    """Adds many tiny stars at once."""
    out = np.zeros((size * size, 3))
    ix, iy = np.round(x).astype(int), np.round(y).astype(int)
    ok = (ix >= 0) & (ix < size) & (iy >= 0) & (iy < size)
    for k in range(3):
        np.add.at(out[:, k], iy[ok] * size + ix[ok], (col[:, k] * w)[ok])
    return out.reshape(size, size, 3)


def galaxy():
    n, size = 420_000, 640
    r = rng.gamma(2.3, .165, n)
    arm = rng.integers(0, 4, n) * np.pi / 2
    spread = np.where(rng.random(n) < .34, 1.5, .23)
    a = arm + np.log(r + .10) * 1.95 + rng.normal(0, 1, n) * spread * (1.05 - np.clip(r, 0, .8) * .6)
    bulge = rng.random(n) < .13
    r = np.where(bulge, np.abs(rng.normal(0, .085, n)), r)
    a = np.where(bulge, rng.random(n) * np.pi * 2, a)
    x, y = r * np.cos(a), r * np.sin(a) * .58
    t = np.deg2rad(-24)
    X, Y = x * np.cos(t) - y * np.sin(t), x * np.sin(t) + y * np.cos(t)
    col = ramp(r / .92, [(0, "#fff3cf"), (.16, "#ffc987"), (.34, "#ff86c8"), (.60, "#8b86ff"), (1, "#46cfff")])
    w = (.08 + .55 * rng.random(n) ** 8) * np.clip((1.0 - r) / .25, 0, 1)
    img = splat(size, size / 2 + X * size * .5, size / 2 + Y * size * .5, col, w)
    big = rng.choice(n, 220, replace=False)
    stars = splat(size, size / 2 + X[big] * size * .5, size / 2 + Y[big] * size * .5, col[big] * .5 + .5,
                  rng.random(220) ** 2 * 22 * np.clip(1 - r[big], 0, 1))
    light = blur(img, .8) * 1.15 + blur(img, 6) * .75 + blur(img, 24) * .45 + blur(stars, 1.2)
    save("galaxy", 1 - np.exp(-light * 1.25))


def polar(size):
    y, x = np.mgrid[-1:1:size * 1j, -1:1:size * 1j]
    return np.hypot(x, y), np.arctan2(y, x)


def swirl_noise(r, a, turns, cells, rings, seed, size):
    g = np.random.default_rng(seed).random((rings + 2, cells))
    u = ((a / (2 * np.pi) + turns * np.log(r + .05)) % 1) * cells
    v = np.clip(r, 0, .9999) * rings
    iu, iv = u.astype(int) % cells, v.astype(int)
    fu, fv = u - np.floor(u), v - np.floor(v)
    fu, fv = fu * fu * (3 - 2 * fu), fv * fv * (3 - 2 * fv)
    return ((g[iv, iu] * (1 - fu) + g[iv, (iu + 1) % cells] * fu) * (1 - fv)
            + (g[iv + 1, iu] * (1 - fu) + g[iv + 1, (iu + 1) % cells] * fu) * fv)


def disc():
    """Matter falling into a well, seen from above. The game spins it and adds it as light."""
    size = 512
    r, a = polar(size)
    f = .5 * swirl_noise(r, a, .55, 11, 7, 1, size) + .32 * swirl_noise(r, a, .62, 34, 14, 2, size) + .24 * swirl_noise(r, a, .66, 90, 26, 3, size)
    f = np.clip((f - .40) / .42, 0, 1) ** 1.7
    arms = .45 + .55 * np.cos(2 * (a + 3.4 * np.log(r + .05))) ** 2
    body = f * arms * np.clip((r - .14) / .14, 0, 1) * np.clip((1 - r) / .55, 0, 1) ** 1.15
    col = ramp(r, [(0, "#ffffff"), (.26, "#bff3ff"), (.45, "#6db4ff"), (.7, "#6f6bff"), (1, "#a45cff")])
    n = 420
    rs, an = .2 + .78 * rng.random(n) ** .8, rng.random(n) * np.pi * 2
    dots = splat(size, size / 2 + rs * np.cos(an) * size / 2, size / 2 + rs * np.sin(an) * size / 2,
                 np.ones((n, 3)) * [.8, .9, 1], (1 - rs) * 9 * rng.random(n) ** 3)
    save("disc", col * (body[..., None] * 1.5) + blur(dots, .9))


def wormhole():
    """A mouth to somewhere else: stars on the far side, light curling on its rim."""
    size = 512
    r, a = polar(size)
    mouth = np.clip((.56 - r) / .03, 0, 1)
    far = ramp(np.clip(r / .56, 0, 1), [(0, "#eafff6"), (.10, "#8ff5d2"), (.30, "#1c8f86"), (.65, "#0b2c55"), (1, "#071026")])
    twist = swirl_noise(r, a, -.8, 18, 10, 5, size) * .6 + swirl_noise(r, a, -.9, 52, 20, 6, size) * .4
    far = far * (.55 + .95 * twist[..., None])
    n = 260
    rs, an = .54 * rng.random(n) ** .5, rng.random(n) * np.pi * 2
    far = far + blur(splat(size, size / 2 + rs * np.cos(an) * size / 2, size / 2 + rs * np.sin(an) * size / 2,
                           np.ones((n, 3)), 5 * rng.random(n) ** 3), .8)
    rim = np.exp(-((r - .60) / .030) ** 2) * 1.3
    curls = swirl_noise(r, a, -.35, 22, 9, 8, size) * .6 + swirl_noise(r, a, -.4, 70, 24, 9, size) * .4
    curls = np.clip((curls - .42) / .4, 0, 1) ** 1.6 * np.clip((r - .58) / .05, 0, 1) * np.clip((1 - r) / .36, 0, 1) ** 1.4
    light = (ramp(np.clip((r - .56) / .4, 0, 1), [(0, "#eafff6"), (.25, "#8ff5d2"), (.6, "#34d3a6"), (1, "#1f7fd0")])
             * (rim + curls * 1.5)[..., None])
    alpha = np.clip(np.maximum(mouth, light.max(-1)), 0, 1)
    rgb = far * mouth[..., None] + light
    a4 = np.clip(rgb, 0, 1)
    save("wormhole", a4 * 1.0, alpha)


def plasma():
    """The current of FERRUM, one tile. It repeats along x and dies softly on both banks."""
    h, w = 256, 1024
    y = np.linspace(-1, 1, h)[:, None]
    warp = (tile_noise(h, w, 3, 6, 1) - .5) * 26
    n = .42 * tile_noise(h, w, 14, 8, 2) + .33 * tile_noise(h, w, 34, 13, 3) + .25 * tile_noise(h, w, 80, 20, 4)
    xs, ys = np.meshgrid(np.arange(w, dtype=np.float32), np.arange(h, dtype=np.float32))
    n = cv2.remap(n.astype(np.float32), xs, ys + warp.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)
    f = np.clip((n - .38) / .40, 0, 1) ** 2.0
    bank = np.clip((1 - np.abs(y)) / .30, 0, 1) ** 1.3
    edge = np.exp(-((np.abs(y) - .80) / .055) ** 2) * (.35 + .65 * tile_noise(h, w, 2, 24, 7))
    glow = .16 * np.clip(1 - np.abs(y) ** 2.2, 0, 1)
    power = f * bank * .86 + edge * .50 + glow
    save("plasma", ramp(power * 1.05, [(0, "#1a1466"), (.22, "#2d3fd8"), (.5, "#2fa8ff"), (.78, "#8fe9ff"), (1, "#ffffff")]) * np.clip(power * 1.25, 0, 1)[..., None])


def streak():
    """One particle riding the current, head to the right."""
    h, w = 64, 256
    y, x = np.mgrid[-1:1:h * 1j, 0:1:w * 1j]
    width = .05 + .30 * x ** 2.2
    tail = np.exp(-(y / width) ** 2) * np.clip(x, 0, 1) ** 1.7 * np.clip((.90 - x) / .05, 0, 1)
    head = np.exp(-(((x - .87) * 4.2) ** 2 + (y * 1.15) ** 2) * 16)
    p = np.clip(tail * .8 + head * 1.3, 0, 1)
    save("streak", ramp(p, [(0, "#2d6bff"), (.4, "#5fd0ff"), (.8, "#e8fbff"), (1, "#ffffff")]) * p[..., None])


for piece in (holes, galaxy, disc, wormhole, plasma, streak):
    piece()
