"""ES-24B: joins the bodies of `ascent.py` into the files the game loads.

usage: pack_ascent.py RAW OUT
"""
import sys
import numpy as np
from PIL import Image

RAW, OUT = sys.argv[1:3]


def sheet(name, bodies, cell, cols, gain, haze, thick):
    """They stay behind the fight: a little darker, and with the air of their sky over them."""
    rows = -(-len(bodies) // cols)
    out = Image.new("RGBA", (cell * cols, cell * rows))
    for i, body in enumerate(bodies):
        im = np.asarray(Image.open(f"{RAW}/ascent_{body}.png").convert("RGBA").resize((cell, cell), Image.LANCZOS)).astype(np.float32) / 255
        rgb = im[..., :3] * gain * (1 - thick) + np.array(haze, np.float32) / 255 * thick
        im = np.dstack([np.clip(rgb, 0, 1), im[..., 3]])
        out.paste(Image.fromarray((im * 255).astype(np.uint8), "RGBA"), (i % cols * cell, i // cols * cell))
    out.save(f"{OUT}/ascent-{name}.webp", "WEBP", method=6, quality=78, alpha_quality=80)


sheet("islands", ("gate", "citadel", "garden", "crystal"), 576, 2, .86, (60, 110, 220), .20)
sheet("foundry", ("wheel", "furnace", "city", "captured"), 576, 2, .80, (110, 60, 60), .14)
sheet("rocks", ("rocks",), 720, 1, .72, (40, 40, 70), .10)
