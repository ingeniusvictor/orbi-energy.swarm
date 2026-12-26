"""ES-28 and ES-29: what lives in the worlds with rules of their own, and what stands in them.

usage: pack_realms.py RAW FORGED_DIR [foes,things,tide,symbia]
"""
import sys
import numpy as np
from PIL import Image

RAW, OUT = sys.argv[1:3]
ONLY = sys.argv[3].split(",") if len(sys.argv) > 3 else None
# x, y, side. The places are a contract with REALM_CELLS in src/game/realmArt.ts, and TIDE_CELLS and SYMBIA_CELLS in livingArt.ts.
FOES = ((832, 640), {"NULA_LISTENER": (0, 0, 512), "NULA_MURMUR": (512, 0, 320), "NULA_STALKER": (512, 320, 320)}, 1.06)
THINGS = ((1024, 576), {"central": (0, 0, 448), "voice_off": (448, 0, 288), "voice_on": (736, 0, 288), "gong": (448, 288, 288), "umbral": (736, 288, 288)}, 1.10)
TIDE = ((1600, 800), {"island_0": (0, 0, 400), "island_1": (400, 0, 400), "island_2": (0, 400, 400), "island_3": (400, 400, 400), "TIDE_UNDERTOW": (800, 0, 512),
                      "TIDE_PINCER": (1312, 0, 288), "TIDE_REMORA": (1312, 288, 288), "TIDE_NEST": (800, 512, 288), "wreck": (1088, 576, 224), "wreck_open": (1312, 576, 224)}, 1.10)
SYMBIA = ((1728, 944), {"mother_sick": (0, 0, 416), "mother_well": (416, 0, 416), "mother_broken": (832, 0, 416), "SYMBIA_TIZON": (1248, 0, 480),
                        "heart_sick": (0, 416, 320), "heart_well": (320, 416, 320), "heart_broken": (640, 416, 320), "SYMBIA_SPROUT_CALM": (960, 480, 240),
                        "SYMBIA_SPROUT": (1200, 480, 240), "SYMBIA_BLIGHT": (1440, 480, 240), "flora_0": (0, 736, 208), "flora_1": (208, 736, 208), "flora_2": (416, 736, 208), "flora_3": (624, 736, 208)}, 1.12)
QUIET = {"island": (.60, .66, .80), "flora": (.52, .60, .64)}

for name, (size, cells, gain) in (("foes", FOES), ("things", THINGS), ("tide", TIDE), ("symbia", SYMBIA)):
    if ONLY and name not in ONLY:
        continue
    sheet = Image.new("RGBA", size)
    for piece, (x, y, side) in cells.items():
        px = np.asarray(Image.open(f"{RAW}/{piece}.png").convert("RGBA")).astype(np.float32) / 255
        flat = np.dstack([px[..., :3] * px[..., 3:], px[..., 3]])
        small = np.dstack([np.asarray(Image.fromarray(flat[..., c]).resize((side, side), Image.LANCZOS)) for c in range(4)])
        alpha = np.clip(small[..., 3:], 0, 1)
        # What lies under everybody is quieter than everybody.
        tone = np.array(QUIET.get(piece.split("_")[0], (1, 1, 1)), np.float32)
        rgb = np.clip(small[..., :3] / np.maximum(alpha, 1e-3) * gain * tone, 0, 1)
        sheet.paste(Image.fromarray((np.dstack([rgb, alpha]) * 255 + .5).astype(np.uint8), "RGBA"), (x, y))
    sheet.save(f"{OUT}/realm-{name}.webp", "WEBP", method=6, quality=84 if name in ("foes", "things") else 72, alpha_quality=86 if name in ("foes", "things") else 70)
