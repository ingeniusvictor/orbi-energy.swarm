"""Seamless nebulae as plain noise fields. One luminance/hue map per biome."""
import sys
import cv2
import numpy as np

OUT = sys.argv[1] if len(sys.argv) > 1 else "."
W, H = 1600, 960
rng = np.random.default_rng(5)


def octave(cx, cy, seed):
    g = np.random.default_rng(seed).random((cy, cx)).astype(np.float32)
    big = np.block([[g, g, g], [g, g, g], [g, g, g]])
    up = cv2.resize(big, (W * 3, H * 3), interpolation=cv2.INTER_CUBIC)
    return up[H:2 * H, W:2 * W]


def fbm(seed, base=(5, 3), n=7, gain=.55):
    out, amp, tot = np.zeros((H, W), np.float32), 1.0, 0.0
    for i in range(n):
        out += amp * octave(base[0] * 2 ** i, base[1] * 2 ** i, seed + i)
        tot += amp
        amp *= gain
    return out / tot


def warp(field, dx, dy, k):
    x, y = np.meshgrid(np.arange(W, dtype=np.float32), np.arange(H, dtype=np.float32))
    return cv2.remap(field, (x + (dx - .5) * k) % (W - 1), (y + (dy - .5) * k) % (H - 1), cv2.INTER_LINEAR)


def hexc(h):
    return np.array([int(h[i:i + 2], 16) / 255 for i in (5, 3, 1)], np.float32)


BIOMES = {  # deep, body, glow, spark, seed. Names follow src/game/biomes.ts
    "solar_plains": ("#140b06", "#7a3a14", "#ffa03c", "#fff0b0", 11),
    "deep_water": ("#040a16", "#0f3f74", "#2fa8d8", "#a8f0ff", 23),
    "cyber_void": ("#04100e", "#0f5446", "#36c98a", "#d8ffb0", 37),
    "acid_swamp": ("#120610", "#741636", "#ff5a48", "#ffc07a", 53),
    "magma_chamber": ("#080a20", "#3a2a96", "#a05af0", "#8fd6ff", 67),
    "quantum_nexus": ("#0c0818", "#5a1f78", "#f050b0", "#9fd0ff", 83),
}

def sky(cols, seed, bend=None):
    """One picture. `bend` takes a field and gives it another shape before the light is laid on it."""
    bend = bend or (lambda field: field)
    a, b, c = fbm(seed), fbm(seed + 30), fbm(seed + 60, (4, 2))
    clouds = bend(warp(a, b, c, 420))
    fil = 1 - np.abs(bend(warp(fbm(seed + 90, (6, 4), 7, .6), c, a, 300)) * 2 - 1)
    dust = bend(warp(fbm(seed + 120, (7, 4), 7, .62), a, b, 260))
    clouds = (clouds - clouds.mean()) / clouds.std() * .085 + .5
    deep, body, glow, spark = map(hexc, cols)
    m = np.clip((clouds - .44) * 4.2, 0, 1)[..., None] ** 1.3
    g = (np.clip((clouds - .53) * 5.5, 0, 1) * np.clip((fil - .62) * 2.8, 0, 1))[..., None]
    s = np.clip((fil - .90) * 9, 0, 1)[..., None] * m
    img = deep + body * m * .52 + glow * g * .40 + spark * s * .16
    img *= 1 - np.clip((dust - .50) * 3.4, 0, .82)[..., None]
    img += deep * .5
    for count, lo, hi, rad in ((2600, .10, .42, 0), (420, .35, .9, 1), (46, .8, 1.0, 2)):
        xs, ys = rng.integers(3, W - 3, count), rng.integers(3, H - 3, count)
        layer = np.zeros((H, W, 3), np.float32)
        tint = np.stack([rng.uniform(.8, 1, count), rng.uniform(.85, 1, count), rng.uniform(.75, 1, count)], 1)
        layer[ys, xs] = tint * rng.uniform(lo, hi, count)[:, None]
        if rad:
            layer = np.maximum(layer, cv2.GaussianBlur(layer, (0, 0), rad * .9) * 4.5)
        if rad == 2:
            layer += cv2.GaussianBlur(layer, (0, 0), 7) * 5
        img = 1 - (1 - np.clip(img, 0, 1)) * (1 - np.clip(layer, 0, 1))
    return (np.clip(img, 0, 1) * 255).astype(np.uint8)


if __name__ == "__main__":
    for name, cols in BIOMES.items():
        cv2.imwrite(f"{OUT}/space-{name}.png", sky(cols[:4], cols[4]))
