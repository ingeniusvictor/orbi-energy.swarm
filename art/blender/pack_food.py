"""Packs the food of the three worlds (celestial.py FOOD) into one strip.

usage: pack_food.py RAW public/assets/forged/food.webp
"""
import sys

import cv2
import numpy as np

CELL = 320
strip = []
for name in ("feast_light", "feast_plasma", "feast_ember"):
    im = cv2.imread(f"{sys.argv[1]}/{name}.png", cv2.IMREAD_UNCHANGED).astype(np.float32) / 255
    alpha = im[..., 3:]
    color = im[..., :3] * alpha
    grey = color.mean(2, keepdims=True)
    color = np.clip(grey + (color - grey) * 1.12, 0, 1)
    # Whatever shines spills its light around it.
    hot = np.clip(color.max(2, keepdims=True) - .5, 0, 1) / .5 * color
    light = cv2.GaussianBlur(hot, (0, 0), 9) * .6 + cv2.GaussianBlur(hot, (0, 0), 30) * .8
    rgb = np.clip(color + light * (1 - alpha * .85), 0, 1)
    yy, xx = np.mgrid[-1:1:im.shape[0] * 1j, -1:1:im.shape[1] * 1j]
    spill = np.clip(light.max(2, keepdims=True) * 1.5, 0, 1) * np.clip((1 - np.hypot(xx, yy)) / .22, 0, 1)[..., None]
    whole = np.maximum(alpha, spill)
    out = cv2.resize(np.dstack([rgb * whole, whole]).astype(np.float32), (CELL, CELL), interpolation=cv2.INTER_AREA)
    strip.append(np.dstack([np.where(out[..., 3:] > 1e-3, out[..., :3] / np.maximum(out[..., 3:], 1e-3), 0), out[..., 3]]))
cv2.imwrite(sys.argv[2], (np.clip(np.hstack(strip), 0, 1) * 255 + .5).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
