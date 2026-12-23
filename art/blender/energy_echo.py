"""Your own defeated ENERGY: same GLB, blackened, with a red gaze and cracks.

usage: energy_echo.py OUT GLB
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa
from mathutils import Vector

OUT, GLB = sys.argv[1], sys.argv[2]
s = reset(96, (720, 720))
bpy.ops.import_scene.gltf(filepath=GLB)
meshes = [o for o in bpy.data.objects if o.type == "MESH"]
print("MATERIALS", sorted({m.name for o in meshes for m in o.data.materials if m}))
for mat in {m for o in meshes for m in o.data.materials if m}:
    nt = mat.node_tree
    b = next((n for n in nt.nodes if n.type == "BSDF_PRINCIPLED"), None)
    if not b:
        continue
    out = next(n for n in nt.nodes if n.type == "OUTPUT_MATERIAL")
    base = b.inputs["Base Color"]
    # Bright parts of the original (eyes, lamps) burn red; the rest goes black.
    src = base.links[0].from_socket if base.is_linked else None
    lum = nt.nodes.new("ShaderNodeRGBToBW")
    if src:
        nt.links.new(src, lum.inputs[0])
    else:
        lum.inputs[0].default_value = base.default_value
    ramp = nt.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position, ramp.color_ramp.elements[0].color = .05, rgb("#07050d")
    ramp.color_ramp.elements[1].position, ramp.color_ramp.elements[1].color = .8, rgb("#4a2f63")
    nt.links.new(lum.outputs[0], ramp.inputs[0])
    nt.links.new(ramp.outputs[0], base)
    b.inputs["Roughness"].default_value = .28
    b.inputs["Metallic"].default_value = .7
    noise = nt.nodes.new("ShaderNodeTexVoronoi")
    noise.feature = "DISTANCE_TO_EDGE"
    noise.inputs["Scale"].default_value = 3.4
    crack = nt.nodes.new("ShaderNodeMapRange")
    crack.inputs["From Min"].default_value, crack.inputs["From Max"].default_value = 0, .035
    crack.inputs["To Min"].default_value, crack.inputs["To Max"].default_value = 1, 0
    coord = nt.nodes.new("ShaderNodeTexCoord")
    nt.links.new(coord.outputs["Object"], noise.inputs["Vector"])
    nt.links.new(noise.outputs[0], crack.inputs["Value"])
    glowing = nt.nodes.new("ShaderNodeEmission")
    glowing.inputs[0].default_value = rgb("#ff1f5c")
    glowing.inputs[1].default_value = 3.2
    mix = nt.nodes.new("ShaderNodeMixShader")
    em = b.inputs["Emission Color"]
    if em.is_linked:
        emlum = nt.nodes.new("ShaderNodeRGBToBW")
        nt.links.new(em.links[0].from_socket, emlum.inputs[0])
        add = nt.nodes.new("ShaderNodeMath")
        add.operation = "MAXIMUM"
        nt.links.new(emlum.outputs[0], add.inputs[0])
        nt.links.new(crack.outputs[0], add.inputs[1])
        nt.links.new(add.outputs[0], mix.inputs[0])
        nt.links.remove(em.links[0])
    else:
        nt.links.new(crack.outputs[0], mix.inputs[0])
    b.inputs["Emission Strength"].default_value = 0
    nt.links.new(b.outputs[0], mix.inputs[1])
    nt.links.new(glowing.outputs[0], mix.inputs[2])
    nt.links.new(mix.outputs[0], out.inputs[0])
pts = [o.matrix_world @ Vector(c) for o in meshes for c in o.bound_box]
lo = Vector([min(p[i] for p in pts) for i in range(3)])
hi = Vector([max(p[i] for p in pts) for i in range(3)])
mid, span = (lo + hi) / 2, max(hi - lo)
world("#2a1f45", .7)
for loc, size, power, color in (((-1.2, -1.8, 1.6), 1.2, 85, "#cdb6ff"), ((1.3, 1.5, 1.3), 1.0, 150, "#ff3d74"), ((-1.6, 1.2, .2), 1.0, 120, "#7a5cff")):
    area([mid[i] + loc[i] * span for i in range(3)], mid, size * span, power * span * span, color)
c = bpy.data.cameras.new("cam")
c.type = "ORTHO"
c.ortho_scale = span * 4.4 / 2.5
o = bpy.data.objects.new("cam", c)
bpy.context.collection.objects.link(o)
o.location = mid + Vector((0, -2.7, .32)) * span
o.rotation_euler = (mid - o.location).to_track_quat("-Z", "Y").to_euler()
s.camera = o
render(OUT)
