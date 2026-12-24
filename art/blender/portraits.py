"""ES-20B — every hostile in person, for the screen that introduces it.

Same models as enemies.py, seen from the front and a little above, with a cold
light behind and a warm one in front. One small file per creature, so a pilot
only downloads the one that is being met.

usage: portraits.py OUT_DIR [KIND,KIND|ALL] [samples] [side]
"""
import os
import runpy
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
out, only = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else "ALL"
samples = int(sys.argv[3]) if len(sys.argv) > 3 else 64
side = int(sys.argv[4]) if len(sys.argv) > 4 else 640
os.makedirs(out, exist_ok=True)

# The models live in enemies.py; asked for nobody, it only defines them.
sys.argv = ["enemies.py", out, "NOBODY"]
models = runpy.run_path(os.path.join(HERE, "enemies.py"))
from common import *  # noqa
from mathutils import Vector


def camera(turn, height, width):
    import math
    data = bpy.data.cameras.new("portrait")
    data.lens = 70
    eye = Vector((math.cos(turn) * 9, math.sin(turn) * 9, height))
    obj = bpy.data.objects.new("portrait", data)
    obj.location = eye
    obj.rotation_euler = (-eye).to_track_quat("-Z", "Y").to_euler()
    data.type = "PERSP"
    data.angle = 2 * math.atan(width / 2 / eye.length)
    bpy.context.collection.objects.link(obj)
    bpy.context.scene.camera = obj


for kind, build in models["ART"].items():
    if kind.startswith("SOLFERNAX_RING") or (only != "ALL" and kind not in only.split(",")):
        continue
    reset(samples, (side, side))
    world("#3a4a72", .7)
    area((4, -5, 6), (0, 0, 0), 4, 900, "#ffe2c0")
    area((-5, 5, 3), (0, 0, 0), 3, 1100, "#6fa8ff")
    area((-3, -6, 1), (0, 0, 0), 3, 420, "#b48cff")
    build()
    if kind == "BOSS_SOLFERNAX":
        models["ART"]["SOLFERNAX_RING_OUTER"]()
        models["ART"]["SOLFERNAX_RING_INNER"]()
    camera(-.62, 8.2, 4.6)
    render(f"{out}/{kind}.png")
    print("portrait", kind, flush=True)
