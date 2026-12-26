"""ES-20B — crops each portrait to its creature, lets its light bloom and writes
public/assets/forged/portraits/<KIND>.webp (transparent, 560 px).

usage: pack_portraits.py RENDERS OUT_DIR [side] [glow]   (glow under 1 for a body that is pale all over)
"""
import glob
import os
import sys
import cv2
import numpy as np
from PIL import Image

source, target = sys.argv[1:3]
SIDE, MARGIN = int(sys.argv[3]) if len(sys.argv) > 3 else 560, 0.1
GLOW = float(sys.argv[4]) if len(sys.argv) > 4 else 1.0
os.makedirs(target, exist_ok=True)
for path in sorted(glob.glob(f"{source}/*.png")):
    art = cv2.imread(path, cv2.IMREAD_UNCHANGED)
    ys, xs = np.nonzero(art[..., 3] > 12)
    x0, x1, y0, y1 = xs.min(), xs.max(), ys.min(), ys.max()
    span = max(x1 - x0, y1 - y0) * (1 + 2 * MARGIN)
    move = np.float32([[SIDE / span, 0, SIDE / 2 - (x0 + x1) / 2 * SIDE / span],
                       [0, SIDE / span, SIDE / 2 - (y0 + y1) / 2 * SIDE / span]])
    alpha = art[..., 3:].astype(np.uint16)
    flat = np.dstack([(art[..., :3] * alpha // 255).astype(np.uint8), art[..., 3]])
    flat = cv2.warpAffine(flat, move, (SIDE, SIDE), flags=cv2.INTER_CUBIC if span < SIDE else cv2.INTER_AREA)
    # Only the neon blooms: what is both bright and saturated.
    quarter = cv2.resize(flat[..., :3], None, fx=.25, fy=.25, interpolation=cv2.INTER_AREA).astype(np.float32)
    top, low = quarter.max(2), quarter.min(2)
    lit = quarter * (np.clip((top - 150) / 90, 0, 1) * np.clip((top - low) / 90, 0, 1))[..., None]
    bloom = cv2.GaussianBlur(lit, (0, 0), 5) * .8 + cv2.GaussianBlur(lit, (0, 0), 15) * .7
    bloom = cv2.resize(bloom, (SIDE, SIDE), interpolation=cv2.INTER_LINEAR) * GLOW
    colour = np.clip(flat[..., :3] + bloom, 0, 255)
    cover = np.clip(np.maximum(flat[..., 3], bloom.max(2)), 0, 255)
    straight = np.clip(colour / np.maximum(cover, 1)[..., None] * 255, 0, 255)
    image = np.dstack([straight[..., ::-1], cover]).astype(np.uint8)
    name = os.path.splitext(os.path.basename(path))[0]
    Image.fromarray(image, "RGBA").save(f"{target}/{name}.webp", quality=84, alpha_quality=90, method=6)
    print(name, os.path.getsize(f"{target}/{name}.webp"))
