"""ES-20B — the ten ORBI at the size of a page, for the Codex.

The bodies and cores are the ones of orbis.py, seen from the same place, only
larger; each energy becomes one strip with its four evolutions side by side.
usage: orbi_portraits.py WORK_DIR OUT_DIR [KIND,KIND]
"""
import os
import runpy
import sys
import cv2
import numpy as np
from PIL import Image

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
work, target = sys.argv[1:3]
only = sys.argv[3].split(",") if len(sys.argv) > 3 else None
os.makedirs(work, exist_ok=True)
os.makedirs(target, exist_ok=True)
SIDE = 420

sys.argv = ["orbis.py", work, "NOBODY"]
models = runpy.run_path(os.path.join(HERE, "orbis.py"))
from common import *  # noqa
from pack_orbis import bloom

for kind, color in models["COLORS"].items():
    if only and kind not in only:
        continue
    strip = np.zeros((SIDE, SIDE * 4, 4), np.uint8)
    layers = {}
    for layer in (1, 2, 3, 4, "core"):
        path = f"{work}/{kind}_{layer}.png"
        if not os.path.exists(path):
            reset(36, (520, 520))
            models["lights"](layer != "core")
            models["core"](kind, color) if layer == "core" else models["body"](layer, color)
            top_camera(models["FRAME"])
            render(path)
        art = bloom(cv2.imread(path, cv2.IMREAD_UNCHANGED), .5 if layer == "core" else .6 + .16 * int(layer))
        layers[layer] = cv2.resize(art, (SIDE, SIDE), interpolation=cv2.INTER_AREA).astype(np.float32) / 255
    for stage in (1, 2, 3, 4):
        low, top = layers[stage], layers["core"]
        cover = top[..., 3:] + low[..., 3:] * (1 - top[..., 3:])
        colour = (top[..., :3] * top[..., 3:] + low[..., :3] * low[..., 3:] * (1 - top[..., 3:])) / np.maximum(cover, 1e-3)
        strip[:, (stage - 1) * SIDE:stage * SIDE] = (np.dstack([colour[..., ::-1], cover]) * 255 + .5).clip(0, 255).astype(np.uint8)
    Image.fromarray(strip, "RGBA").save(f"{target}/orbi-{kind.lower()}.webp", quality=84, alpha_quality=88, method=6)
    print(kind, os.path.getsize(f"{target}/orbi-{kind.lower()}.webp"), flush=True)
