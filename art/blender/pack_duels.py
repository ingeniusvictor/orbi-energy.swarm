"""ES-27: the two bosses that are only asked for when their duel comes.

usage: pack_duels.py RAW OUT
"""
import sys
import numpy as np
from PIL import Image

RAW, OUT = sys.argv[1:3]
CELL = 512
# The order is a contract with DUEL_ORDER in src/game/forgedEnemies.ts.
BOSSES = ("BOSS_REVERSE", "BOSS_CACOPHONY")

sheet = Image.new("RGBA", (CELL * len(BOSSES), CELL))
for i, boss in enumerate(BOSSES):
    px = np.asarray(Image.open(f"{RAW}/{boss}.png").convert("RGBA")).astype(np.float32) / 255
    flat = np.dstack([px[..., :3] * px[..., 3:], px[..., 3]])
    small = np.dstack([np.asarray(Image.fromarray(flat[..., c]).resize((CELL, CELL), Image.LANCZOS)) for c in range(4)])
    alpha = np.clip(small[..., 3:], 0, 1)
    rgb = np.clip(small[..., :3] / np.maximum(alpha, 1e-3) * 1.12, 0, 1)
    sheet.paste(Image.fromarray((np.dstack([rgb, alpha]) * 255 + .5).astype(np.uint8), "RGBA"), (i * CELL, 0))
sheet.save(f"{OUT}/duels.webp", "WEBP", method=6, quality=86, alpha_quality=88)
