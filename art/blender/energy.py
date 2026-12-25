"""Key-art render of ENERGY from the game's own GLB (unchanged model)."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa
from mathutils import Vector

OUT, GLB = sys.argv[1], sys.argv[2]
s = reset(64, (900, 900))
bpy.ops.import_scene.gltf(filepath=GLB)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)])
hi = Vector([max(p[i] for p in pts) for i in range(3)])
mid, span = (lo + hi) / 2, max(hi - lo)
print("BOUNDS", lo, hi)
world("#33456e", .9)
for loc, size, power, color in (((-1.2, -1.8, 1.6), 1.2, 60, "#fff1d8"), ((1.7, -.8, .4), 1.0, 26, "#7fb4ff"),
                                ((1.3, 1.5, 1.3), 1.0, 70, "#ffb45a"), ((-1.6, 1.2, .2), 1.0, 45, "#b48aff")):
    l = area([mid[i] + loc[i] * span for i in range(3)], mid, size * span, power * span * span, color)
    l.data.shape = "DISK"
    l.visible_glossy = loc[1] > 0
c = bpy.data.cameras.new("cam")
c.lens = 70
o = bpy.data.objects.new("cam", c)
bpy.context.collection.objects.link(o)
yaw = math.radians(float(sys.argv[3]) if len(sys.argv) > 3 else 0)
o.location = mid + Vector((math.sin(yaw) * 2.7, -math.cos(yaw) * 2.7, .32)) * span
o.rotation_euler = (mid - o.location).to_track_quat("-Z", "Y").to_euler()
s.camera = o
render(OUT)
