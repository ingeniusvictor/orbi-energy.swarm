"""ES-25C: joins the seven places of `nexus.py` into two sheets, asleep and awake.

usage: pack_nexus.py RAW OUT
"""
import sys
import numpy as np
from PIL import Image

RAW, OUT = sys.argv[1:3]
CELL, COLS = 440, 4
# The order is a contract with CELLS in src/game/nexusArt.ts.
PLACES = ("reactor", "hangar", "tactics", "codex", "engine", "tower", "observatory")

for state, gain in (("off", 1.18), ("on", 1.0)):
    sheet = Image.new("RGBA", (CELL * COLS, CELL * 2))
    for i, place in enumerate(PLACES):
        im = Image.open(f"{RAW}/nexus_{place}_{state}.png").convert("RGBA")
        px = np.asarray(im).astype(np.float32) / 255
        # Resized with its transparency already applied, so no dark fringe is left around it.
        flat = np.dstack([px[..., :3] * px[..., 3:], px[..., 3]])
        small = np.dstack([np.asarray(Image.fromarray(flat[..., c]).resize((CELL, CELL), Image.LANCZOS)) for c in range(4)])
        alpha = np.clip(small[..., 3:], 0, 1)
        rgb = np.clip(small[..., :3] / np.maximum(alpha, 1e-3) * gain, 0, 1)
        cell = Image.fromarray((np.dstack([rgb, alpha]) * 255 + .5).astype(np.uint8), "RGBA")
        sheet.paste(cell, (i % COLS * CELL, i // COLS * CELL))
    sheet.save(f"{OUT}/nexus-{state}.webp", "WEBP", method=6, quality=82, alpha_quality=85)
