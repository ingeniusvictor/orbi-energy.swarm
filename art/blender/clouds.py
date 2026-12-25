"""ES-19B — four small nebulae, white on transparent, tinted by the game.

    python3 art/blender/clouds.py

Pure noise bent by itself (no third-party picture): two loose clouds, a spiral
and a torn front. Writes public/assets/forged/clouds.webp, 4 cells of 256 px.
"""
from pathlib import Path

import cv2
import numpy as np

CELL = 256
OUT = Path(__file__).resolve().parents[2] / "public/assets/forged/clouds.webp"


def noise(rng, size, octaves=6, first=3, fade=0.55):
    total, weight, amount = np.zeros((size, size), np.float32), 0.0, 1.0
    for octave in range(octaves):
        cells = first * 2 ** octave + 1
        grid = rng.random((cells, cells)).astype(np.float32)
        total += amount * cv2.resize(grid, (size, size), interpolation=cv2.INTER_CUBIC)
        weight += amount
        amount *= fade
    return total / weight


def bend(field, dx, dy, strength):
    size = field.shape[0]
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    return cv2.remap(field, x + dx * strength, y + dy * strength, cv2.INTER_LINEAR, borderMode=cv2.BORDER_REFLECT)


def cloud(seed, kind):
    rng = np.random.default_rng(seed)
    size = CELL * 2
    y, x = np.mgrid[0:size, 0:size].astype(np.float32)
    x, y = (x / size - 0.5) * 2, (y / size - 0.5) * 2
    far, angle = np.hypot(x, y), np.arctan2(y, x)
    swirl = bend(noise(rng, size), noise(rng, size) - 0.5, noise(rng, size) - 0.5, size * 0.42)
    veil = 1 - np.abs(bend(noise(rng, size, 7, 2), noise(rng, size) - 0.5, noise(rng, size) - 0.5, size * 0.5) * 2 - 1)
    if kind == "spiral":
        arms = 0.5 + 0.5 * np.cos(angle * 2 - np.log(far + 0.06) * 4.4 + (swirl - 0.5) * 5)
        body = arms ** 1.5 * (0.45 + swirl) * np.exp(-(far / 0.6) ** 2.4) + np.exp(-(far / 0.15) ** 2)
    elif kind == "front":
        edge = np.exp(-((far - 0.55 - (swirl - 0.5) * 0.35) / 0.12) ** 2)
        body = edge * (0.4 + veil) + 0.22 * np.exp(-(far / 0.55) ** 2) * swirl
    else:
        rim = 0.62 + (noise(rng, size, 4, 2) - 0.5) * 0.85
        body = np.clip((swirl - 0.33) * 2.3, 0, 1) * np.exp(-(far / rim) ** 4) * 0.8
        body += veil ** 9 * np.exp(-(far / rim) ** 3) * 0.75
    body *= np.clip((0.97 - far) / 0.16, 0, 1)
    body = np.clip(body, 0, 1)
    light = np.clip(0.55 + 0.6 * body + 0.25 * veil ** 6, 0, 1)
    stars = np.zeros((size, size), np.float32)
    for _ in range(34):
        turn, reach = rng.random() * 6.283, rng.random() ** 0.6 * 0.72
        px, py = int((0.5 + reach * np.cos(turn) / 2) * size), int((0.5 + reach * np.sin(turn) / 2) * size)
        cv2.circle(stars, (px, py), int(rng.integers(1, 3)), float(rng.uniform(0.45, 1)), -1, cv2.LINE_AA)
    stars = np.maximum(stars, cv2.GaussianBlur(stars, (0, 0), 2.4) * 1.6)
    alpha = np.clip(body * 0.92 + stars, 0, 1)
    rgba = np.dstack([np.maximum(light, stars)] * 3 + [alpha])
    return cv2.resize((np.clip(rgba, 0, 1) * 255).astype(np.uint8), (CELL, CELL), interpolation=cv2.INTER_AREA)


if __name__ == "__main__":
    sheet = np.hstack([cloud(11, "loose"), cloud(29, "loose"), cloud(5, "spiral"), cloud(17, "front")])
    cv2.imwrite(str(OUT), sheet, [cv2.IMWRITE_WEBP_QUALITY, 82])
    print(OUT, OUT.stat().st_size)
