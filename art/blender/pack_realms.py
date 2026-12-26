"""ES-28: what lives in the worlds with rules of their own, and what stands in them.

usage: pack_realms.py RAW FORGED_DIR
"""
import sys
import numpy as np
from PIL import Image

RAW, OUT = sys.argv[1:3]
# x, y, side. The places are a contract with REALM_CELLS in src/game/realmArt.ts.
FOES = ((832, 640), {"NULA_LISTENER": (0, 0, 512), "NULA_MURMUR": (512, 0, 320), "NULA_STALKER": (512, 320, 320)}, 1.06)
THINGS = ((1024, 576), {"central": (0, 0, 448), "voice_off": (448, 0, 288), "voice_on": (736, 0, 288), "gong": (448, 288, 288), "umbral": (736, 288, 288)}, 1.10)

for name, (size, cells, gain) in (("foes", FOES), ("things", THINGS)):
    sheet = Image.new("RGBA", size)
    for piece, (x, y, side) in cells.items():
        px = np.asarray(Image.open(f"{RAW}/{piece}.png").convert("RGBA")).astype(np.float32) / 255
        flat = np.dstack([px[..., :3] * px[..., 3:], px[..., 3]])
        small = np.dstack([np.asarray(Image.fromarray(flat[..., c]).resize((side, side), Image.LANCZOS)) for c in range(4)])
        alpha = np.clip(small[..., 3:], 0, 1)
        rgb = np.clip(small[..., :3] / np.maximum(alpha, 1e-3) * gain, 0, 1)
        sheet.paste(Image.fromarray((np.dstack([rgb, alpha]) * 255 + .5).astype(np.uint8), "RGBA"), (x, y))
    sheet.save(f"{OUT}/realm-{name}.webp", "WEBP", method=6, quality=84, alpha_quality=86)
