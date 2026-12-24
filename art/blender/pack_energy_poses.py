"""ES-20A — packs the sheet made by energy_poses.mjs.

    python3 art/blender/pack_energy_poses.py energy-poses.png
"""
import sys
from pathlib import Path

from PIL import Image

OUT = Path(__file__).resolve().parents[2] / "public/assets/forged/energy-poses.webp"
sheet = Image.open(sys.argv[1]).convert("RGBA")
sheet.save(OUT, "WEBP", quality=86, alpha_quality=90, method=6)
print(OUT, sheet.size, OUT.stat().st_size)
