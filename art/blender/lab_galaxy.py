"""ES-22C — the galaxy of the laboratory: two arms that follow the same curve as the puzzles.

    python3 art/blender/lab_galaxy.py public/assets/forged/menu/lab-galaxy.webp

The curve is `armPlace` in src/components/LabMap.tsx. Everything is drawn from
numbers with a fixed seed: no picture of anything is used.
"""
import sys

import cv2
import numpy as np

SIZE = 1080
rng = np.random.default_rng(22)


def curve(step, arm):
    turn = arm * np.pi + 0.5 + step * 4.1
    reach = 0.24 + step * 0.76
    return 0.5 + 0.45 * reach * np.cos(turn), 0.5 + 0.43 * reach * np.sin(turn)


def splat(x, y, light, color):
    """Adds every grain to its pixel: one count per channel."""
    px, py = (x * SIZE).astype(np.int32), (y * SIZE).astype(np.int32)
    keep = (px >= 0) & (py >= 0) & (px < SIZE) & (py < SIZE)
    at = py[keep] * SIZE + px[keep]
    return np.stack([np.bincount(at, light[keep] * color[keep, c], SIZE * SIZE) for c in range(3)], 1).reshape(SIZE, SIZE, 3).astype(np.float32)


def soften(layer, sigma, at=4):
    small = cv2.resize(layer, None, fx=1 / at, fy=1 / at, interpolation=cv2.INTER_AREA)
    return cv2.resize(cv2.GaussianBlur(small, (0, 0), sigma / at), (SIZE, SIZE), interpolation=cv2.INTER_CUBIC)


def arm(count, spread, tones, light):
    step = rng.beta(1.25, 1.35, count) * 1.12 - 0.12
    x, y = curve(step, rng.integers(0, 2, count))
    wide = spread * (0.45 + step * 0.9)
    x += rng.normal(0, 1, count) * wide
    y += rng.normal(0, 1, count) * wide
    fade = np.clip(1.3 - step * 0.8, 0.1, 1) * np.clip(step * 5 + 0.75, 0, 1)
    mix = np.clip(step + rng.normal(0, 0.22, count), 0, 1)[:, None]
    return x, y, light * fade * rng.exponential(1, count), tones[0] * (1 - mix) + tones[1] * mix


gold, white = np.array([1.0, 0.78, 0.42]), np.array([1.0, 0.95, 0.88])
blue, violet, pink = np.array([0.36, 0.62, 1.0]), np.array([0.62, 0.38, 1.0]), np.array([1.0, 0.34, 0.68])

gas = splat(*arm(420_000, 0.036, (blue * 0.8 + white * 0.2, violet), 1.0))
stars = splat(*arm(90_000, 0.03, (white, blue * 0.6 + white * 0.4), 1.0))
glow = soften(gas, 26) * 1.5 + soften(gas, 9) * 0.75 + cv2.GaussianBlur(gas, (0, 0), 1.6) * 0.18

# Clouds where stars are being born, strung along the arms.
born = np.zeros_like(gas)
for index in range(46):
    step = rng.uniform(0.02, 1.0)
    x, y = curve(step, index % 2)
    x, y = x + rng.normal(0, 0.014), y + rng.normal(0, 0.014)
    count = int(rng.integers(1200, 4200))
    puff = rng.normal(0, rng.uniform(0.006, 0.017), (count, 2))
    tone = pink if rng.random() < 0.62 else np.array([0.35, 0.95, 1.0])
    born += splat(x + puff[:, 0], y + puff[:, 1], np.full(count, rng.uniform(0.4, 1.0)), np.repeat(tone[None], count, 0))
glow += soften(born, 10) * 1.1 + cv2.GaussianBlur(born, (0, 0), 2.2) * 0.3

# The heart: a warm bulge with a bar of older stars.
count = 260_000
reach, turn = np.abs(rng.normal(0, 0.062, count)), rng.uniform(0, 2 * np.pi, count)
bx, by = reach * np.cos(turn) * 1.35, reach * np.sin(turn) * 0.86
tilt = 0.5
bulge = splat(0.5 + bx * np.cos(tilt) - by * np.sin(tilt), 0.5 + bx * np.sin(tilt) + by * np.cos(tilt),
              rng.exponential(1, count), gold * (1 - np.exp(-reach / 0.05))[:, None] + white * np.exp(-reach / 0.05)[:, None])
glow += soften(bulge, 20) * 0.62 + soften(bulge, 7) * 0.2

# Nothing up there is smooth: torn gas, combed along the turn of the arms.
yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32) / SIZE - 0.5
far, around = np.hypot(xx, yy) + 1e-4, np.arctan2(yy, xx)
combed = around - 3.2 * np.log(far)
torn = np.zeros((SIZE, SIZE), np.float32)
for cells, weight in ((7, 0.5), (17, 0.32), (40, 0.22)):
    grain = cv2.resize(rng.normal(0, 1, (cells + 3, cells + 3)).astype(np.float32), (512, 512), interpolation=cv2.INTER_CUBIC)
    u, v = (0.5 + far * np.cos(combed) * 0.66) * 511, (0.5 + far * np.sin(combed) * 0.66) * 511
    torn += weight / grain.std() * cv2.remap(grain, u.astype(np.float32), v.astype(np.float32), cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)
glow *= np.clip(1 + torn * 0.62, 0.25, 2.4)[..., None]
disc = np.exp(-(far / 0.24) ** 2)[..., None] * (blue * 0.35 + violet * 0.65).astype(np.float32)
glow += disc * np.percentile(glow, 97) * 0.2 * np.clip(1 + torn * 0.9, 0.1, 2.5)[..., None]

# Lanes of dust, just inside each arm, eat some of the light.
dust = np.zeros((SIZE, SIZE), np.float32)
step = rng.uniform(0, 1, 160_000)
x, y = curve(step, rng.integers(0, 2, step.size))
x, y = 0.5 + (x - 0.5) * 0.9 + rng.normal(0, 0.011, step.size), 0.5 + (y - 0.5) * 0.9 + rng.normal(0, 0.011, step.size)
px, py = (x * SIZE).astype(int), (y * SIZE).astype(int)
dust += np.bincount(py * SIZE + px, minlength=SIZE * SIZE).reshape(SIZE, SIZE).astype(np.float32)
dust = cv2.GaussianBlur(dust, (0, 0), 7)
glow *= (1 - 0.5 * np.clip(dust / np.percentile(dust[dust > 0.01], 92), 0, 1))[..., None]

# A handful of bright stars with their own halo.
bright = np.zeros_like(gas)
for _ in range(240):
    step, side = rng.uniform(-0.1, 1.05), rng.integers(0, 2)
    x, y = curve(step, side)
    x, y = int((x + rng.normal(0, 0.03)) * SIZE), int((y + rng.normal(0, 0.03)) * SIZE)
    if 4 < x < SIZE - 4 and 4 < y < SIZE - 4:
        bright[y, x] += (white * 0.6 + (blue if rng.random() < 0.7 else gold) * 0.4) * rng.uniform(8, 46)
bright = cv2.GaussianBlur(bright, (0, 0), 0.9) * 2.4 + cv2.GaussianBlur(bright, (0, 0), 3.4) * 5

light = glow / np.percentile(glow, 99.3) * 1.25 + np.minimum(stars * 0.26, 0.85) + bright * 0.42
light *= np.clip((0.505 - far) / 0.07, 0, 1)[..., None]
light = 1 - np.exp(-light * 1.15)
alpha = light.max(2, keepdims=True)
color = light / np.maximum(alpha, 1e-4)
out = np.concatenate([color[..., ::-1], alpha], 2)
cv2.imwrite(sys.argv[1], (np.clip(out, 0, 1) * 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 74])
