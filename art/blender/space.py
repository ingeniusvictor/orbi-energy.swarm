"""Planets for the campaign sky, lit from the upper left."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa

OUT, SAMPLES = sys.argv[1], int(sys.argv[2]) if len(sys.argv) > 2 else 48


def surface(name, stops, scale, stretch=(1, 1, 1), distortion=1.0, bump=.25, glow_from=None, detail=12):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = .85
    N, L = nt.nodes.new, nt.links.new
    co, mp, n, r = N("ShaderNodeTexCoord"), N("ShaderNodeMapping"), N("ShaderNodeTexNoise"), N("ShaderNodeValToRGB")
    mp.inputs["Scale"].default_value = stretch
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Distortion"].default_value = scale, detail, distortion
    while len(r.color_ramp.elements) < len(stops):
        r.color_ramp.elements.new(.5)
    for e, (p, c) in zip(r.color_ramp.elements, stops):
        e.position, e.color = p, rgb(c)
    L(co.outputs["Object"], mp.inputs[0]); L(mp.outputs[0], n.inputs["Vector"]); L(n.outputs[0], r.inputs[0]); L(r.outputs[0], b.inputs["Base Color"])
    if bump:
        u = N("ShaderNodeBump"); u.inputs["Strength"].default_value = bump
        L(n.outputs[0], u.inputs["Height"]); L(u.outputs[0], b.inputs["Normal"])
    if glow_from is not None:
        g = N("ShaderNodeMapRange"); g.inputs["From Min"].default_value, g.inputs["From Max"].default_value = glow_from
        g.inputs["To Max"].default_value = 2.2
        L(n.outputs[0], g.inputs["Value"]); L(g.outputs[0], b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = rgb("#ff6a1e")
    return m


def atmosphere(color, r=1.035, strength=1.5):
    m = bpy.data.materials.new("atm")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    lw, pw = N("ShaderNodeLayerWeight"), N("ShaderNodeMath"); pw.operation = "POWER"; pw.inputs[1].default_value = 3.2
    lw.inputs[0].default_value = .5
    d, t, a, o = N("ShaderNodeBsdfDiffuse"), N("ShaderNodeBsdfTransparent"), N("ShaderNodeMixShader"), N("ShaderNodeOutputMaterial")
    c = rgb(color); d.inputs[0].default_value = tuple(min(1, x * strength) for x in c[:3]) + (1,)
    L(lw.outputs["Facing"], pw.inputs[0]); L(pw.outputs[0], a.inputs[0]); L(t.outputs[0], a.inputs[1]); L(d.outputs[0], a.inputs[2]); L(a.outputs[0], o.inputs[0])
    ball(r, mat=m, seg=96)


def ringed(inner, outer, stops, tilt):
    n, v, f = 180, [], []
    for i in range(n):
        x, y = math.cos(math.tau * i / n), math.sin(math.tau * i / n)
        v += [(x * inner, y * inner, 0), (x * outer, y * outer, 0)]
        j = (i + 1) % n
        f.append((2 * i, 2 * i + 1, 2 * j + 1, 2 * j))
    m = bpy.data.materials.new("ring")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    co, ln, mr, r = N("ShaderNodeTexCoord"), N("ShaderNodeVectorMath"), N("ShaderNodeMapRange"), N("ShaderNodeValToRGB")
    ln.operation = "LENGTH"
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = inner, outer
    while len(r.color_ramp.elements) < len(stops):
        r.color_ramp.elements.new(.5)
    for e, (p, c, a) in zip(r.color_ramp.elements, stops):
        e.position, e.color = p, rgb(c)[:3] + (a,)
    d, tr, mx, o = N("ShaderNodeBsdfTranslucent"), N("ShaderNodeBsdfTransparent"), N("ShaderNodeMixShader"), N("ShaderNodeOutputMaterial")
    df, ad = N("ShaderNodeBsdfDiffuse"), N("ShaderNodeAddShader")
    L(co.outputs["Object"], ln.inputs[0]); L(ln.outputs["Value"], mr.inputs["Value"]); L(mr.outputs[0], r.inputs[0])
    L(r.outputs[0], d.inputs[0]); L(r.outputs[0], df.inputs[0]); L(d.outputs[0], ad.inputs[0]); L(df.outputs[0], ad.inputs[1])
    L(r.outputs[1], mx.inputs[0]); L(tr.outputs[0], mx.inputs[1]); L(ad.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
    q = mesh("ring", v, f, m)
    q.rotation_euler = tilt


PLANETS = {
    "ocean": (lambda: surface("s", [(.38, "#0a2350"), (.52, "#1a6fb0"), (.545, "#4f8f6a"), (.62, "#7aa07a"), (.72, "#eef6fa")], 1.7, bump=.35), "#5cc4ff", None),
    "gas": (lambda: surface("s", [(.30, "#7a3f2a"), (.42, "#d9935a"), (.50, "#f4d7a4"), (.58, "#b8643c"), (.70, "#f0c48c")], 1.6, (.35, .35, 3.4), 1.6, 0), "#ffc48a",
            (1.35, 2.25, [(0, "#8a6a4a", 0), (.06, "#e2c08e", .8), (.42, "#b88f62", .55), (.50, "#3a2a20", .06), (.56, "#f0d8ae", .85), (.9, "#a88258", .5), (1, "#8a6a4a", 0)])),
    "moon": (lambda: surface("s", [(.35, "#4b5160"), (.5, "#8f96a6"), (.65, "#cfd5e0")], 2.6, bump=.7), "#8fa4c8", None),
    "ember": (lambda: surface("s", [(.38, "#241318"), (.52, "#54262a"), (.66, "#8a3a26")], 1.9, bump=.6, glow_from=(.56, .74)), "#ff7a3c", None),
    "violet": (lambda: surface("s", [(.32, "#2c1a63"), (.46, "#7a3fc0"), (.56, "#c98af0"), (.68, "#4b2a94")], 1.4, (.5, .5, 2.6), 2.2, 0), "#c48aff",
               (1.4, 1.95, [(0, "#8a6ad0", 0), (.2, "#c8a8ff", .7), (.5, "#8a6ad0", .15), (.7, "#e4d0ff", .75), (1, "#8a6ad0", 0)])),
    "ice": (lambda: surface("s", [(.36, "#3c7f9e"), (.5, "#a6dfee"), (.62, "#f2fcff")], 2.1, bump=.45), "#9fe8ff", None),
}
for name, (mat, air, rings) in PLANETS.items():
    s = reset(SAMPLES, (560, 560))
    world("#1a2140", .10)
    k = bpy.data.lights.new("sun", "SUN"); k.energy = 4.2; k.angle = .02; k.color = (1, .96, .9)
    o = bpy.data.objects.new("sun", k); bpy.context.collection.objects.link(o); o.rotation_euler = (math.radians(38), math.radians(-52), 0)
    area((5, -4, -2), (0, 0, 0), 4, 60, "#5a78ff")
    p = ball(1, mat=mat(), seg=128); p.rotation_euler = (.5, .35, .2)
    atmosphere(air)
    if rings:
        ringed(rings[0], rings[1], rings[2], (math.radians(74), math.radians(18), 0))
    top_camera(4.8 if rings else 2.5)
    render(f"{OUT}/{name}.png")
