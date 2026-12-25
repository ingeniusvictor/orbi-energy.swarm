"""ES-28: the skies of the worlds that have rules of their own.

usage: realm_sky.py FORGED_DIR [NULA,CENTRAL]
"""
import math
import sys
import cv2
import numpy as np
from nebula import H, W, sky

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


for name, paint in (("NULA", nula), ("CENTRAL", central)):
    if ONLY and name not in ONLY:
        continue
    picture = cv2.resize(np.clip(paint(), 0, 255).astype(np.uint8), (1440, 864), interpolation=cv2.INTER_AREA)
    cv2.imwrite(f"{OUT}/realm-{name.lower()}.webp", picture, [cv2.IMWRITE_WEBP_QUALITY, 74])
    print(name, flush=True)
