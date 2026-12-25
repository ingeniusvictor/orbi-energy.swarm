"""ES-23A — the four gases of the living space, as one atlas of seamless cloth.

    python3 art/blender/living_space.py public/assets/forged/living.webp

Four squares, made at 384 px and shipped at 288, that repeat without a seam: mist, frost, fire and charge.
Each has its own figure, so they are told apart without colour: soft wisps,
cracked facets, tongues and thin threads. Made of numbers with a fixed seed.
"""
import sys

import cv2
import numpy as np
from PIL import Image

SIZE = 384
SHIPPED = 288
rng = np.random.default_rng(23)
FY, FX = np.meshgrid(np.fft.fftfreq(SIZE), np.fft.fftfreq(SIZE), indexing="ij")
FAR = np.hypot(FX, FY) * SIZE


def noise(power, low=1.0, high=200.0):
    """Clouds that repeat: white noise shaped in frequency, which is periodic by nature."""
    wave = np.fft.fft2(rng.normal(0, 1, (SIZE, SIZE)))
    keep = np.where(FAR > 0, np.maximum(FAR, 1e-3) ** -power, 0) * (FAR >= low) * np.exp(-(FAR / high) ** 2)
    out = np.real(np.fft.ifft2(wave * keep)).astype(np.float32)
    return out / out.std()


yy, xx = np.mgrid[0:SIZE, 0:SIZE].astype(np.float32)


def warp(field, reach, power=1.9, high=14):
    return cv2.remap(field, xx + noise(power, 1, high) * reach, yy + noise(power, 1, high) * reach,
                     cv2.INTER_LINEAR, borderMode=cv2.BORDER_WRAP)


def blur(field, sigma):
    pad = 48
    big = np.pad(field, ((pad, pad), (pad, pad)) + ((0, 0),) * (field.ndim - 2), mode="wrap")
    return cv2.GaussianBlur(big, (0, 0), sigma)[pad:-pad, pad:-pad]


def step(low, high, value):
    t = np.clip((value - low) / (high - low), 0, 1)
    return t * t * (3 - 2 * t)


def ramp(value, stops):
    at = [s[0] for s in stops]
    return np.stack([np.interp(value, at, [s[1][c] for s in stops]) for c in range(3)], -1)


def pack(color, alpha):
    return np.concatenate([np.clip(color, 0, 1), np.clip(alpha, 0, 1)[..., None]], -1)


def grains(count, sigma, light):
    dots = np.zeros((SIZE, SIZE), np.float32)
    dots[rng.integers(0, SIZE, count), rng.integers(0, SIZE, count)] = rng.uniform(0.4, 1, count) * light
    return blur(dots, sigma)


# Mist: long soft wisps with drops caught in them.
wisp = warp(noise(1.75, 2, 90), 26)
mist = step(-1.0, 2.1, wisp) * 0.75 + step(0.1, 1.9, warp(noise(1.5, 4, 120), 14)) * 0.35
drops = grains(330, 0.9, 7) + grains(60, 1.7, 26)
mist_rgb = ramp(mist, [(0, (0.10, 0.34, 0.72)), (0.5, (0.36, 0.72, 1.0)), (1, (0.90, 0.98, 1.0))]) + drops[..., None]
mist_out = pack(mist_rgb, 0.16 + mist * 0.78 + drops)

# Frost: plates of ice with bright edges.
count = 74
px, py = rng.uniform(0, SIZE, count), rng.uniform(0, SIZE, count)
near = np.full((3, SIZE, SIZE), 1e9, np.float32)
owner = np.zeros((SIZE, SIZE), np.int32)
bend = noise(1.6, 2, 24) * 2.4
for index in range(count):
    dx = np.abs(xx + bend - px[index]); dx = np.minimum(dx, SIZE - dx)
    dy = np.abs(yy - bend - py[index]); dy = np.minimum(dy, SIZE - dy)
    d = np.hypot(dx, dy)
    first = d < near[0]
    second = ~first & (d < near[1])
    near[1] = np.where(first, near[0], np.where(second, d, near[1]))
    near[0] = np.where(first, d, near[0])
    owner = np.where(first, index, owner)
edge = near[1] - near[0]
tone = rng.uniform(0.15, 1, count).astype(np.float32)[owner]
angle = rng.uniform(0, 2 * np.pi, count)
# Every plate catches the light from one side, like a facet.
ox, oy = xx + bend - px[owner], yy - bend - py[owner]
ox, oy = (ox + SIZE / 2) % SIZE - SIZE / 2, (oy + SIZE / 2) % SIZE - SIZE / 2
slope = np.clip(0.5 + (np.cos(angle[owner]) * ox + np.sin(angle[owner]) * oy) / 52, 0, 1)
fern = np.exp(-(warp(noise(1.5, 6, 90), 10) / 0.16) ** 2) * step(0.35, 0.9, slope)
lines = np.exp(-(edge / 0.85) ** 2) * (0.35 + 0.65 * step(-0.6, 1.1, noise(2.0, 2, 12))) + 0.26 * np.exp(-(edge / 7) ** 2)
plates = np.clip(tone * 0.35 + slope ** 1.8 * 0.75, 0, 1)
frost_rgb = ramp(plates, [(0, (0.10, 0.36, 0.62)), (0.5, (0.42, 0.78, 0.96)), (1, (0.93, 1.0, 1.0))]) + (lines * 0.7 + fern * 0.22)[..., None]
sparkle = grains(46, 1.1, 22)
frost_out = pack(frost_rgb + sparkle[..., None], 0.14 + plates * 0.55 + lines * 0.55 + fern * 0.12 + sparkle)

# Fire: torn tongues, white at the heart, with sparks that got loose.
body = warp(noise(1.45, 3, 110), 34, 1.7, 18)
ridge = 1 - np.abs(warp(noise(1.6, 2, 70), 30)) / 1.5
heat = np.clip(step(-0.6, 1.9, body) * 0.72 + np.clip(ridge, 0, 1) ** 2.6 * 0.6, 0, 1.15)
sparks = grains(150, 0.8, 9) + grains(26, 1.4, 26)
fire_rgb = ramp(heat, [(0, (0.42, 0.03, 0.02)), (0.3, (0.86, 0.17, 0.03)), (0.6, (1.0, 0.52, 0.10)), (0.9, (1.0, 0.86, 0.42)), (1.15, (1.0, 0.98, 0.86))])
fire_out = pack(fire_rgb + sparks[..., None] * np.array([1, 0.8, 0.45]), step(0.10, 0.72, heat) * 0.95 + 0.08 + sparks)

# Charge: a net of thin threads over a faint haze.
net = np.zeros((SIZE, SIZE), np.float32)
for low, width, weight in ((1, 0.020, 1.0), (2, 0.026, 0.85), (3, 0.034, 0.6), (5, 0.045, 0.4)):
    field = warp(noise(2.6, low, 16), 7, 1.2, 26)
    net = np.maximum(net, weight * np.exp(-(field / width) ** 2) * (0.25 + 0.75 * step(-0.8, 0.8, noise(2.2, 2, 10))))
haze = step(-0.9, 2.2, warp(noise(1.7, 2, 60), 20))
charge_rgb = haze[..., None] * np.array([0.42, 0.24, 1.0]) + (net + blur(net, 3) * 1.8)[..., None] * np.array([0.72, 0.66, 1.0]) + net[..., None] * 0.5
charge_out = pack(charge_rgb + 0.10, 0.10 + haze * 0.36 + net * 0.95 + blur(net, 3.4) * 1.5)



def tile(square):
    """Down to the size that ships, looking past each edge at the other side so it still repeats."""
    wide = cv2.resize(np.tile(square, (3, 3, 1)).astype(np.float32), (SHIPPED * 3, SHIPPED * 3), interpolation=cv2.INTER_AREA)
    return wide[SHIPPED:SHIPPED * 2, SHIPPED:SHIPPED * 2]


atlas = np.vstack([np.hstack([tile(mist_out), tile(frost_out)]), np.hstack([tile(fire_out), tile(charge_out)])])
out = (np.clip(atlas, 0, 1) * 255).astype(np.uint8)
# Soft gas under a fight: a light file looks the same, and OpenCV cannot lighten the alpha.
Image.fromarray(out, "RGBA").save(sys.argv[1], "WEBP", method=6, quality=52, alpha_quality=70)
