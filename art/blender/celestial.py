"""Celestial bodies: what the pilot lights, guards and frees in space, and the relics of every upgrade.

usage: celestial.py OUT PIECE|ALL|MISSIONS|LAWS|RELICS|WORLDS|FOOD|REALMS|LIVING [SAMPLES]
Nothing here stands on a floor: every piece floats and reads from its own silhouette.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa
from mathutils import Vector, Euler

OUT, PIECE = sys.argv[1], sys.argv[2]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 44
TAU = math.tau
bright = glow


def glow(name, color, strength=1.0):
    """Keeps its color: anything brighter than this burns to white in the final image."""
    return bright(name, color, min(1.5, strength))


def scene(width=4.4, tilt=26, sun=(38, -48), power=4.0, fill="#5a78ff", ambient=.16):
    reset(SAMPLES, (512, 512))
    world("#26315e", ambient * 3)
    k = bpy.data.lights.new("sun", "SUN")
    k.energy, k.angle, k.color = power, .06, (1, .95, .88)
    o = bpy.data.objects.new("sun", k)
    bpy.context.collection.objects.link(o)
    o.rotation_euler = (math.radians(sun[0]), math.radians(sun[1]), 0)
    area((5, -4, 1), (0, 0, 0), 4, 170, fill)
    c = bpy.data.cameras.new("cam")
    c.type, c.ortho_scale = "ORTHO", width
    cam = bpy.data.objects.new("cam", c)
    bpy.context.collection.objects.link(cam)
    a = math.radians(tilt)
    cam.location, cam.rotation_euler = (0, -20 * math.sin(a), 20 * math.cos(a)), (a, 0, 0)
    bpy.context.scene.camera = cam


def ramped(name, stops, scale, stretch=(1, 1, 1), distortion=1.0, bump=.3, emit=None, detail=10, rough=.8):
    """A noisy surface. `emit` = (from, to, color or None for its own color, strength)."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Roughness"].default_value = rough
    N, L = nt.nodes.new, nt.links.new
    co, mp, n, r = N("ShaderNodeTexCoord"), N("ShaderNodeMapping"), N("ShaderNodeTexNoise"), N("ShaderNodeValToRGB")
    mp.inputs["Scale"].default_value = stretch
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value, n.inputs["Distortion"].default_value = scale, detail, distortion
    while len(r.color_ramp.elements) < len(stops):
        r.color_ramp.elements.new(.5)
    for e, (p, c) in zip(r.color_ramp.elements, stops):
        e.position, e.color = p, rgb(c)
    L(co.outputs["Object"], mp.inputs[0]); L(mp.outputs[0], n.inputs["Vector"]); L(n.outputs[0], r.inputs[0])
    L(r.outputs[0], b.inputs["Base Color"])
    if bump:
        u = N("ShaderNodeBump"); u.inputs["Strength"].default_value = bump
        L(n.outputs[0], u.inputs["Height"]); L(u.outputs[0], b.inputs["Normal"])
    if emit:
        g = N("ShaderNodeMapRange")
        g.inputs["From Min"].default_value, g.inputs["From Max"].default_value, g.inputs["To Max"].default_value = emit[0], emit[1], emit[3]
        L(n.outputs[0], g.inputs["Value"]); L(g.outputs[0], b.inputs["Emission Strength"])
        if emit[2]:
            b.inputs["Emission Color"].default_value = rgb(emit[2])
        else:
            L(r.outputs[0], b.inputs["Emission Color"])
    return m


def cracked(name, rock, hot, scale=2.6, width=.07, strength=1.5):
    """Dark crust with light in its cracks."""
    m = ramped(name, rock, 2.4, bump=.6)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    N, L = nt.nodes.new, nt.links.new
    co, nz, mx, v, mr = N("ShaderNodeTexCoord"), N("ShaderNodeTexNoise"), N("ShaderNodeVectorMath"), N("ShaderNodeTexVoronoi"), N("ShaderNodeMapRange")
    nz.inputs["Scale"].default_value = 3.2
    mx.operation = "MULTIPLY_ADD"
    mx.inputs[1].default_value = (.5, .5, .5)
    v.feature = "DISTANCE_TO_EDGE"
    v.inputs["Scale"].default_value = scale
    mr.inputs["From Min"].default_value, mr.inputs["From Max"].default_value = 0, width
    mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = strength, 0
    L(co.outputs["Object"], nz.inputs["Vector"]); L(nz.outputs["Color"], mx.inputs[0]); L(co.outputs["Object"], mx.inputs[2])
    L(mx.outputs[0], v.inputs["Vector"]); L(v.outputs["Distance"], mr.inputs["Value"])
    L(mr.outputs[0], b.inputs["Emission Strength"])
    b.inputs["Emission Color"].default_value = rgb(hot)
    return m


def air(color, r, power=3.0, strength=1.0, loc=(0, 0, 0)):
    """A thin lit edge around a body."""
    m = bpy.data.materials.new("air")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    lw, pw, e, t, x, o = N("ShaderNodeLayerWeight"), N("ShaderNodeMath"), N("ShaderNodeEmission"), N("ShaderNodeBsdfTransparent"), N("ShaderNodeMixShader"), N("ShaderNodeOutputMaterial")
    lw.inputs[0].default_value = .5
    pw.operation, pw.inputs[1].default_value = "POWER", power
    e.inputs[0].default_value, e.inputs[1].default_value = rgb(color), strength
    L(lw.outputs["Facing"], pw.inputs[0]); L(pw.outputs[0], x.inputs[0]); L(t.outputs[0], x.inputs[1]); L(e.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0])
    return ball(r, loc, m, seg=96)


def star(r, stops, scale=3.4, edge="#ff7a1f", loc=(0, 0, 0)):
    m = ramped("star", stops, scale, distortion=1.8, bump=0, emit=(0, .01, None, 1.25), detail=8)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0, 0, 0, 1)
    for l in list(m.node_tree.links):
        if l.to_socket == b.inputs["Base Color"]:
            m.node_tree.links.remove(l)
    ball(r, loc, m, seg=96)
    air(edge, r * 1.02, 2.0, 1.2, loc)


GOLD = [(.34, "#ff8a12"), (.46, "#ffb52e"), (.56, "#ffdf70"), (.68, "#fff6cf")]
BLUE = [(.34, "#2f86ff"), (.46, "#58c2ff"), (.58, "#b6ecff"), (.70, "#ffffff")]
RED = [(.34, "#c21a08"), (.46, "#ff4d12"), (.58, "#ff9a2e"), (.70, "#ffe08a")]


def band(r, width, mat, rot=(0, 0, 0), a0=0, a1=TAU, n=96, thick=.03):
    """A flat orbital ring, whole or broken."""
    pts = circle(r, n, a0=a0, a1=a1)
    closed = abs(a1 - a0 - TAU) < 1e-6
    v, f = [], []
    for x, y in pts:
        k = Vector((x, y, 0)).normalized()
        for s, z in ((-1, -thick), (1, -thick), (1, thick), (-1, thick)):
            p = k * (r + s * width / 2)
            v.append((p.x, p.y, z))
    m = len(pts)
    for i in range(m if closed else m - 1):
        j = (i + 1) % m
        for s in range(4):
            f.append((i * 4 + s, j * 4 + s, j * 4 + (s + 1) % 4, i * 4 + (s + 1) % 4))
    if not closed:
        f += [(0, 1, 2, 3), tuple((m - 1) * 4 + s for s in (3, 2, 1, 0))]
    o = mesh("band", v, f, mat)
    o.rotation_euler = rot
    return o


def on_ring(r, a, rot):
    p = Vector((math.cos(a) * r, math.sin(a) * r, 0))
    p.rotate(Euler(rot))
    return p


def rock(r, loc, mat, rng, k=(1, .8, .75), sub=3):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=loc)
    o = bpy.context.object
    seeds = [(Vector((rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1))).normalized(), .72 + rng.random() * .2) for _ in range(11)]
    for v in o.data.vertices:
        n = v.co.normalized()
        for d, cut in seeds:
            h = n.dot(d)
            if h > 0 and v.co.length * h > r * cut:
                v.co *= r * cut / (v.co.length * h)
    o.scale = k
    o.rotation_euler = (rng.random() * 6, rng.random() * 6, rng.random() * 6)
    return put(o, mat)


def shard(p, d, size, length, mat, sides=6):
    """A pointed crystal looking along d."""
    q = Vector(d).to_track_quat("Z", "Y")
    v = [(0, 0, -length * .42), (0, 0, length * .58)] + [(math.cos(TAU * i / sides) * size, math.sin(TAU * i / sides) * size, 0) for i in range(sides)]
    f = []
    for i in range(sides):
        a, b = 2 + i, 2 + (i + 1) % sides
        f += [(0, b, a), (1, a, b)]
    o = mesh("shard", v, f, mat)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = q
    o.location = p
    return o


def gem(name, color, light, strength=.35, rough=.12, metal_=.2):
    m = metal(name, color, rough, metal_)
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value = rgb(light)
    b.inputs["Emission Strength"].default_value = strength
    return m


def hull():
    return dict(white=metal("white", "#dfe8fb", .28, .55, .05, 6), navy=metal("navy", "#24386a", .35, .8, .06, 6),
                gold=metal("gold", "#ffcf6a", .34, .7, .04, 7), dark=metal("dark", "#141a2c", .5, .6, .06, 6))


# ------------------------------------------------------------------ missions
def star_off():
    scene(power=2.6, ambient=.2)
    ball(1.05, mat=cracked("ash", [(.36, "#141a2e"), (.52, "#2a3553"), (.68, "#4a5a80")], "#4da3ff", 2.1, .035, 1.1), seg=96)
    air("#5b7fd6", 1.08, 3.4, .8)
    steel = metal("steel", "#7f8fb4", .35, .9, .06, 6)
    tilt = (math.radians(64), math.radians(16), 0)
    for a0, a1 in ((.2, 1.5), (2.3, 3.5), (4.3, 5.3)):
        band(1.62, .17, steel, tilt, a0, a1, 40, .05)
    rng = random.Random(4)
    for a in (1.8, 2.05, 3.8, 4.0, 5.7):
        rock(.07 + rng.random() * .05, on_ring(1.62 + rng.random() * .1, a, tilt), steel, rng, sub=1)


def star_on():
    scene(power=1.2, ambient=.3)
    star(1.05, GOLD, 3.0)
    tilt = (math.radians(64), math.radians(16), 0)
    band(1.62, .17, metal("goldring", "#f2c869", .22, .95), tilt, thick=.05)
    band(1.62, .05, glow("line", "#fff3b8", 1.3), tilt, thick=.07)


def sun():
    """The newborn sun: panels of its shell are still closing around it."""
    scene(width=4.6, power=1.8, ambient=.3)
    star(.98, BLUE, 3.0, "#3fa0ff")
    h = hull()
    cell, line = metal("cell", "#1f3f86", .25, .7, .05, 8), glow("line", "#7fe6ff", 1.3)
    for rot, r, n, skip in (((math.radians(68), math.radians(14), 0), 1.55, 11, (2, 7)), ((math.radians(58), math.radians(-46), 0), 1.86, 13, (0, 4, 9))):
        band(r, .05, h["gold"], rot, thick=.045)
        for i in range(n):
            if i in skip:
                continue
            a = TAU * i / n
            o = box((.10, TAU * r / n * .74, .46), (0, 0, 0), mat=cell, bevel=.02)
            q = Euler((0, 0, a)).to_matrix()
            m = Euler(rot).to_matrix() @ q
            o.rotation_euler = m.to_euler()
            o.location = on_ring(r, a, rot)
            e = box((.12, TAU * r / n * .60, .05), (0, 0, 0), mat=line)
            e.rotation_euler, e.location = m.to_euler(), o.location


def ark():
    """The ark of light, seen from above and looking right: the game turns it along its way."""
    scene(width=4.0, tilt=0, sun=(24, -34), power=3.6, ambient=.24)
    h = hull()
    prof = lambda pts: [(x, y) for x, y in pts] + [(x, -y) for x, y in reversed(pts) if abs(y) > 1e-6]
    prism(prof([(1.72, 0), (1.30, .22), (.55, .42), (-.75, .46), (-1.05, .30)]), -.16, .16, h["white"], .09)
    prism(prof([(1.30, 0), (.95, .13), (.30, .24), (-.78, .25)]), .12, .25, h["navy"], .05)
    for s in (-1, 1):
        prism([(.42, s * .38), (-.18, s * 1.12), (-.92, s * 1.30), (-1.18, s * 1.16), (-.80, s * .40)][::s], -.08, .07, h["navy"], .04)
        prism([(-.10, s * 1.05), (-.92, s * 1.24), (-1.12, s * 1.13), (-.55, s * 1.00)][::s], .06, .11, h["gold"], .02)
        cyl(.17, .62, (-1.02, s * .62, .0), (0, math.pi / 2, 0), h["white"], 24, .04)
        cyl(.13, .10, (-1.36, s * .62, .0), (0, math.pi / 2, 0), glow("jet", "#8fe9ff", 1.5), 24)
    cyl(.24, .20, (-1.14, 0, .02), (0, math.pi / 2, 0), h["gold"], 24, .04)
    cyl(.18, .10, (-1.26, 0, .02), (0, math.pi / 2, 0), glow("jet2", "#8fe9ff", 1.5), 24)
    torus(.37, .05, (.02, 0, .27), mat=h["gold"])
    ball(.33, (.02, 0, .24), glow("light", "#ffe27a", 1.35))
    ball(.10, (1.02, 0, .20), glow("eye", "#8fe9ff", 1.4), (1.6, .8, .6))


def prison():
    """Dark matter closed around someone: a crown of shards held by its own pull."""
    scene(tilt=10, power=3.0, fill="#ff4db8", ambient=.2)
    ink = gem("ink", "#5a2f9c", "#9a3cff", .20, .3, .2)
    hot = glow("hot", "#ff4fc0", 1.3)
    rng = random.Random(8)
    for i in range(12):
        a = TAU * i / 12
        k = 1.0 if i % 2 else 1.28
        shard((math.cos(a) * 1.34, math.sin(a) * 1.34, rng.uniform(-.1, .2)), (math.cos(a + 1.05), math.sin(a + 1.05), .15), .19 * k, 1.0 * k, ink, 5)
    for i in range(6):
        a = TAU * i / 6 + .3
        shard((math.cos(a) * 1.76, math.sin(a) * 1.76, 0), (math.cos(a), math.sin(a), .1), .10, .5, ink, 5)
    torus(1.34, .028, mat=hot)
    for i in range(6):
        a, b = TAU * i / 6, TAU * i / 6 + 1.35
        pts = []
        for j in range(15):
            t = j / 14
            q = a + (b - a) * t
            r = 1.34 - math.sin(math.pi * t) * .20 + rng.uniform(-.025, .025)
            pts.append((math.cos(q) * r, math.sin(q) * r, .3))
        tube(pts, .016, hot)


def fragment():
    """A piece of a star that broke."""
    scene(width=4.3, tilt=20, power=3.6, ambient=.3)
    ice = gem("ice", "#2f9ce8", "#38c8ff", .42)
    warm = gem("warm", "#ffc545", "#ffb52e", .75)
    for d, s, l, m in (((.1, .9, .3), .36, 1.8, ice), ((-.75, .55, .2), .24, 1.35, ice), ((.8, .45, .3), .25, 1.4, warm),
                       ((-.55, -.75, .2), .22, 1.15, warm), ((.6, -.7, .3), .24, 1.25, ice), ((0, -.95, .2), .17, .95, ice)):
        q = Vector(d).normalized()
        shard(q * l * .30, q, s, l, m)
    ball(.30, (0, 0, .2), glow("core", "#fff6d0", 1.4))
    rng = random.Random(2)
    for i in range(7):
        a = TAU * i / 7 + .4
        shard((math.cos(a) * 1.35, math.sin(a) * 1.35, rng.uniform(-.2, .3)), (rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)), .06, .24, rng.choice([ice, warm]))


def magma():
    """The magma heart: a small world that drinks heat."""
    scene(width=3.6, power=2.2, fill="#ff7a3c", ambient=.14)
    ball(1.18, mat=cracked("crust", [(.36, "#1c0f12"), (.52, "#3a1d1c"), (.68, "#5c2f26")], "#ff7a1c", 1.9, .10, 1.45), seg=128)
    air("#ff6a1e", 1.21, 2.6, 1.0)
    rng = random.Random(6)
    crust = cracked("chunk", [(.36, "#24130f"), (.6, "#4a2620")], "#ff8a2a", 3, .06, 1.2)
    for i in range(9):
        a = TAU * i / 9 + rng.random() * .4
        rock(.07 + rng.random() * .08, (math.cos(a) * 1.5, math.sin(a) * 1.45, rng.uniform(-.2, .3)), crust, rng, sub=2)


# ---------------------------------------------------------------------- laws
def meteor():
    """Iron pulled out of an asteroid by the current. It falls towards the lower left."""
    scene(width=3.9, tilt=8, sun=(-40, 46), power=3.4, fill="#ff8a3c", ambient=.16)
    rng = random.Random(21)
    iron = cracked("iron", [(.34, "#2b3040"), (.50, "#555f78"), (.66, "#9aa6bf")], "#ff8a2a", 1.7, .05, 1.35)
    b = iron.node_tree.nodes["Principled BSDF"]
    b.inputs["Metallic"].default_value, b.inputs["Roughness"].default_value = .75, .42
    rock(1.36, (.08, 0, 0), iron, random.Random(33), (1.10, .96, .9), 5)
    for i in range(8):
        a = rng.uniform(-.5, 2.1)
        rock(.08 + rng.random() * .10, (math.cos(a) * rng.uniform(1.45, 1.75), math.sin(a) * rng.uniform(1.4, 1.7), rng.uniform(-.3, .3)), iron, rng, sub=2)


def gate():
    """Accelerator ring of the current, seen almost from its side: the current runs through it."""
    scene(width=4.4, tilt=0, sun=(20, -30), power=3.6, ambient=.24)
    h = hull()
    line = glow("line", "#63d8ff", 1.4)
    rot = (0, math.radians(72), 0)
    band(1.86, .30, h["navy"], rot, thick=.17)
    band(1.72, .06, line, rot, thick=.12)
    band(2.02, .05, h["gold"], rot, thick=.12)
    for i in range(10):
        a = TAU * i / 10
        m = Euler(rot).to_matrix() @ Euler((0, 0, a)).to_matrix()
        o = box((.42, .40, .50), mat=h["white"], bevel=.05)
        o.rotation_euler, o.location = m.to_euler(), on_ring(1.88, a, rot)
        e = box((.45, .10, .20), mat=line)
        e.rotation_euler, e.location = m.to_euler(), on_ring(1.90, a, rot)


def rift():
    """A wound in space where the fire of PYRA comes through, seen from above."""
    scene(width=4.4, tilt=30, power=2.2, fill="#ff7a3c", ambient=.14)
    rng = random.Random(9)
    crust = cracked("crust", [(.34, "#1a0d10"), (.52, "#3a1c1b"), (.68, "#643228")], "#ff7a1c", 2.6, .06, 1.4)
    for i in range(15):
        a = TAU * i / 15 + rng.uniform(-.08, .08)
        r = 1.45 + rng.uniform(-.06, .12)
        p = Vector((math.cos(a) * r, math.sin(a) * r, rng.uniform(-.05, .15)))
        shard(p, (math.cos(a) * .9 + math.cos(a + 1.57) * .5, math.sin(a) * .9 + math.sin(a + 1.57) * .5, .5), .24 + rng.random() * .12, .95 + rng.random() * .4, crust, 5)
    star(1.12, RED, 2.6, "#ff5a10")
    bpy.context.collection.objects[-1].scale = (1, 1, .22)
    bpy.context.collection.objects[-2].scale = (1, 1, .22)


# -------------------------------------------------------------------- relics
def solar_overcharge():
    scene(power=1.0, ambient=.3)
    star(1.12, GOLD, 2.8)
    fire = glow("fire", "#ff9a24", 1.3)
    rng = random.Random(5)
    for i in range(9):
        a, w, k = TAU * i / 9 + rng.uniform(-.15, .15), rng.uniform(.12, .22), rng.uniform(.28, .62)
        pts = []
        for j in range(17):
            t = j / 16
            q, r = a + (t - .5) * w * 2.4, 1.08 + math.sin(math.pi * t) * k
            pts.append((math.cos(q) * r, math.sin(q) * r, 0))
        tube(pts, .040, fire, taper=lambda t: .35 + .65 * math.sin(math.pi * t))


def hydro_regenesis():
    scene(width=4.5)
    ball(1.05, mat=ramped("sea", [(.36, "#0b3f94"), (.50, "#1b86d8"), (.60, "#59d0f0"), (.70, "#f4fdff")], 1.7, bump=.15, rough=.3), seg=96)
    air("#6fdcff", 1.10, 2.6, 1.1)
    water = gem("water", "#35b6f5", "#2fc4ff", .35, .05, .1)
    tilt = (math.radians(66), math.radians(-18), 0)
    rng = random.Random(3)
    for a0 in (0.1, 2.2, 4.3):
        pts = [tuple(on_ring(1.68 + .05 * math.sin(j * .9), a0 + j * 1.55 / 22, tilt)) for j in range(23)]
        tube(pts, .115, water, taper=lambda t: .25 + .9 * math.sin(math.pi * min(1, t * 1.05)) ** .8)
        for k in range(3):
            ball(.05 + .035 * rng.random(), on_ring(1.68 + rng.uniform(-.1, .1), a0 + 1.68 + k * .13, tilt), water)


def wind_acceleration():
    """A comet: its tail is the wind."""
    scene(width=4.5, tilt=0, sun=(30, 40), ambient=.24)
    ice = cracked("ice", [(.34, "#7fc6cf"), (.52, "#c9f4f2"), (.68, "#ffffff")], "#7fffe0", 2.2, .04, 1.0)
    c = Vector((-.95, -.80, 0))
    rock(.62, c, ice, random.Random(12), (1, .95, .9), 4)
    mats = [glow("t0", "#c9fff0", 1.2), glow("t1", "#5cf2cf", 1.1), glow("t2", "#2fc6b4", .9), glow("t3", "#4fa8ff", .9)]
    rng = random.Random(7)
    d = Vector((.76, .65, 0))
    n = Vector((-.65, .76, 0))
    for i in range(44):
        s = rng.uniform(-1, 1)
        l = (1.5 + rng.random() * 1.9) * (1 - .35 * abs(s))
        pts = [tuple(c + n * s * (.50 + .34 * t) + n * math.sin(t * 5 + i) * .035 + d * (.18 + l * t) + Vector((0, 0, rng.uniform(-.02, .02) - .1))) for t in [j / 17 for j in range(18)]]
        tube(pts, .018 + .035 * rng.random(), mats[min(3, int(abs(s) * 3 + rng.random() * 1.4))], taper=lambda t: max(.02, (1 - t) ** .8))


def thermal_expansion():
    """A world that could not hold its fire any longer."""
    scene(width=4.7, power=1.8, fill="#ff7a3c", ambient=.2)
    star(.72, RED, 3.0, "#ff5a10")
    rng = random.Random(14)
    crust = cracked("crust", [(.34, "#2a1512"), (.52, "#5a2b22"), (.68, "#8a4a34")], "#ff8a1f", 2.4, .09, 1.5)
    golden = math.pi * (3 - math.sqrt(5))
    for i in range(34):
        z = 1 - 2 * (i + .5) / 34
        a = i * golden
        q = Vector((math.cos(a) * math.sqrt(1 - z * z), math.sin(a) * math.sqrt(1 - z * z), z))
        if q.z > .55:
            continue
        r = rng.uniform(1.15, 1.85)
        rock(rng.uniform(.14, .30) * (1.25 - (r - 1.15) * .6), q * r, crust, rng, (1, .8, .6), 2)
    fire = glow("fire", "#ffb52e", 1.3)
    for i in range(13):
        a = TAU * i / 13 + rng.uniform(-.1, .1)
        tube([(math.cos(a) * r, math.sin(a) * r, 0) for r in (.8, 1.1, rng.uniform(1.4, 2.0))], .03, fire, taper=lambda t: 1 - .9 * t)


def nuclear_density():
    """A pulsar: a whole sun squeezed into a city."""
    scene(width=4.7, power=1.0, ambient=.3)
    lean = Euler((math.radians(-20), math.radians(30), 0))
    ball(.50, mat=glow("star", "#f3ecff", 1.4))
    air("#a98bff", .60, 1.4, 1.3)
    axis = Vector((0, 1, 0)); axis.rotate(lean)
    core, sheath = glow("core", "#ffffff", 1.3), glow("sheath", "#9b8cff", 1.0)
    for s in (-1, 1):
        for k, (r, m) in enumerate(((.055, core), )):
            tube([tuple(axis * s * t) for t in (.45, .9, 1.4, 2.05)], r, m, taper=lambda t: 1 - .75 * t)
        for j in range(12):
            a = TAU * j / 12
            u = axis.orthogonal().normalized(); w = axis.cross(u)
            o = (u * math.cos(a) + w * math.sin(a))
            tube([tuple(axis * s * t + o * (.05 + (t - .4) * .20)) for t in (.45, .9, 1.4, 1.95)], .020, sheath, taper=lambda t: 1 - .9 * t)
    field = glow("field", "#5fb6ff", 1.0)
    for j in range(6):
        a = TAU * j / 6
        u = axis.orthogonal().normalized(); w = axis.cross(u)
        o = (u * math.cos(a) + w * math.sin(a)).normalized()
        for size in (1.0, 1.55):
            pts = []
            for i in range(33):
                t = math.pi * (.13 + .74 * i / 32)
                r = size * math.sin(t) ** 2
                pts.append(tuple(axis * r * math.cos(t) + o * r * math.sin(t)))
            tube(pts, .016, field)


def quantum_fracture():
    """A planet split by its own probabilities: every piece is somewhere slightly different."""
    scene(width=4.5, fill="#c44dff", ambient=.24)
    violet = gem("violet", "#8a4be8", "#a45cff", .28, .14, .25)
    inner = glow("inner", "#ff7bf0", 1.25)
    ball(.60, mat=glow("heart", "#ffd9ff", 1.4))
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=1.12)
    src = bpy.context.object
    rng = random.Random(16)
    faces = [([Vector(src.data.vertices[i].co) for i in p.vertices]) for p in src.data.polygons]
    bpy.data.objects.remove(src)
    for q in faces:
        n = sum(q, Vector()) / 3
        out = n.normalized() * rng.choice([.14, .22, .34, .60])
        low = [c * .58 for c in q]
        v = [tuple(c * .97 + n * .03 + out) for c in q] + [tuple(c + out) for c in low]
        o = mesh("piece", v, [(0, 1, 2), (0, 3, 4, 1), (1, 4, 5, 2), (2, 5, 3, 0)], violet)
        add_bevel(o, .02, 2)
        mesh("in", [tuple(c * .995 + out) for c in low], [(2, 1, 0)], inner)
    for i in range(10):
        a = TAU * i / 10 + rng.random() * .4
        shard((math.cos(a) * 1.85, math.sin(a) * 1.75, rng.uniform(-.3, .3)), (rng.gauss(0, 1), rng.gauss(0, 1), rng.gauss(0, 1)), .05, .2, violet)


def foton_integrity():
    """A world inside its shield."""
    scene(width=4.4)
    ball(.92, mat=ramped("land", [(.36, "#1a4d8f"), (.49, "#2f8fd0"), (.52, "#e9c46a"), (.62, "#57a773"), (.74, "#f5fbff")], 1.7, bump=.3), seg=96)
    air("#7fd8ff", .96, 2.6, .9)
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=3, radius=1.62)
    ico = bpy.context.object
    import bmesh
    b = bmesh.new()
    b.from_mesh(ico.data)
    line, node = glow("line", "#6fe0ff", 1.15), glow("node", "#ffffff", 1.3)
    # The dual of an icosphere is a cage of hexagons.
    centers = {f.index: f.calc_center_median().normalized() * 1.62 for f in b.faces}
    b.edges.ensure_lookup_table()
    for e in b.edges:
        if len(e.link_faces) == 2:
            p, q = (centers[f.index] for f in e.link_faces)
            if p.z + q.z < -.2:
                continue
            tube([tuple(p), tuple(q)], .013, line)
    b.free()
    bpy.data.objects.remove(ico)
    air("#4fc3ff", 1.62, 2.2, .75)


def swarm_cohesion():
    """Nine lights that will not let go of each other."""
    scene(width=4.6, power=1.6, ambient=.3)
    colors = ["#ffd23a", "#3fb8ff", "#7ff5d0", "#ff6a3c", "#b06bff", "#7be04f", "#e9f2ff", "#ff5fb8", "#ff9f2e"]
    link = glow("link", "#bcd4ff", .9)
    ball(.40, mat=glow("heart", "#fff4cf", 1.4))
    air("#ffd98a", .50, 1.4, 1.1)
    spots = []
    for i, c in enumerate(colors):
        a = TAU * i / 9
        r = 1.55 if i % 2 else 1.18
        p = Vector((math.cos(a) * r, math.sin(a) * r, .25 * math.sin(i * 2.1)))
        spots.append(p)
        ball(.25, p, metal(f"m{i}", c, .25, .3))
        m = gem(f"g{i}", c, c, .8)
        ball(.255, p, m)
        air("#ffffff", .275, 3.4, .8, p)
        tube([tuple(p * t + Vector((0, 0, .2 * math.sin(math.pi * t)))) for t in [k / 10 for k in range(2, 11)]], .022, link, taper=lambda t: .5 + t * .7)
    for i in range(9):
        p, q = spots[i], spots[(i + 1) % 9]
        tube([tuple(p.lerp(q, k / 8) * (1 + .06 * math.sin(math.pi * k / 8))) for k in range(9)], .020, link)


def formation_synchronizer():
    """An orrery: everything arrives at its place at the same time."""
    scene(width=4.6, power=3.4)
    h = hull()
    star(.44, GOLD, 4, "#ffb52e")
    bodies = ["#3fb8ff", "#7be04f", "#ff6a3c", "#b06bff", "#ffd23a", "#7ff5d0"]
    k = 0
    for r, rot in ((.92, (math.radians(62), math.radians(20), 0)), (1.36, (math.radians(50), math.radians(-28), 0)), (1.84, (math.radians(66), math.radians(6), 0))):
        band(r, .075, h["gold"], rot, thick=.03)
        for i in range(2):
            a = .75 + i * math.pi + r * .8
            p = on_ring(r, a, rot)
            ball(.13 + r * .055, p, gem(f"b{k}", bodies[k], bodies[k], .30, .35))
            air("#ffffff", .135 + r * .057, 3.2, .7, p)
            k += 1


def fusion_resonance():
    """Two suns sharing one breath."""
    scene(width=4.6, power=.8, ambient=.3)
    p, q = Vector((-.92, -.40, 0)), Vector((.98, .46, 0))
    star(.78, RED, 3.6, "#ff5a10", p)
    star(.58, BLUE, 4.4, "#3fa0ff", q)
    mats = [glow("w", "#fff0c0", 1.4), glow("o", "#ffa83c", 1.2), glow("b", "#8fd8ff", 1.2)]
    rng = random.Random(18)
    d, n = (q - p), Vector((-(q - p).y, (q - p).x, 0)).normalized()
    for i in range(16):
        s, z = rng.uniform(-1, 1), rng.uniform(-.2, .3)
        pts = [tuple(p + d * (.26 + .52 * t) + n * (s * (.34 * (1 - t) ** 1.5 + .05) + .16 * math.sin(math.pi * t)) + Vector((0, 0, z))) for t in [k / 14 for k in range(15)]]
        tube(pts, .026, mats[i % 3], taper=lambda t: .5 + .5 * math.sin(math.pi * t))
    for i in range(7):
        r = .74 + i * .075
        a0 = rng.random() * 6
        pts = [tuple(q + Vector((math.cos(a0 + k * .16) * r, math.sin(a0 + k * .16) * r * .42, -.1))) for k in range(15 + rng.randrange(9))]
        tube(pts, .015, mats[2 if i % 2 else 0], taper=lambda t: math.sin(math.pi * max(.04, min(.96, t))))


def command_velocity():
    """The flagship at full thrust."""
    scene(width=4.6, tilt=0, sun=(26, -36), power=3.6, ambient=.26)
    h = hull()
    before = set(bpy.data.objects)
    prof = lambda pts: pts + [(x, -y) for x, y in reversed(pts) if abs(y) > 1e-6]
    prism(prof([(1.95, 0), (1.35, .16), (.30, .33), (-.70, .30), (-.95, .16)]), -.14, .16, h["white"], .08)
    prism(prof([(1.45, 0), (1.05, .09), (.45, .16), (-.55, .16)]), .13, .25, h["navy"], .04)
    ball(.17, (.72, 0, .24), glow("eye", "#7fe6ff", 1.4), (2.0, .8, .6))
    for s in (-1, 1):
        prism([(.55, s * .28), (-.60, s * 1.18), (-1.05, s * 1.22), (-.72, s * .28)][::s], -.06, .06, h["navy"], .03)
        prism([(-.42, s * 1.02), (-.62, s * 1.17), (-1.03, s * 1.21), (-.95, s * 1.02)][::s], .05, .10, h["gold"], .02)
    flames = [glow("f0", "#ffffff", 1.4), glow("f1", "#8fe9ff", 1.3), glow("f2", "#3f9bff", 1.1)]
    for y, r in ((0, .15), (.22, .10), (-.22, .10)):
        for k, m in enumerate(flames[::-1]):
            w = r * (1.25 - k * .38)
            tube([(-.92 - t * (1.15 - k * .28) * (1 if y else 1.25), y, .05 * k) for t in (0, .25, .5, .75, 1)], w, m, taper=lambda t: max(.02, (1 - t) ** .7))
    root = bpy.data.objects.new("root", None)
    bpy.context.collection.objects.link(root)
    for o in [x for x in bpy.data.objects if x not in before and x != root]:
        o.parent = root
    root.rotation_euler = (math.radians(24), math.radians(-14), math.radians(38))
    ring = glow("ring", "#6fd6ff", 1.0)
    for i, t in enumerate((-.55, -1.05, -1.5)):
        c = Vector((math.cos(math.radians(38)) * t, math.sin(math.radians(38)) * t, -.4))
        o = torus(.66 + i * .16, .016, c, mat=ring)
        o.rotation_euler = Vector((math.cos(math.radians(38)), math.sin(math.radians(38)), .55)).to_track_quat("Z", "Y").to_euler()


def mitotic_mitosis():
    """One world becoming two."""
    scene(width=4.5, fill="#4dffb8", ambient=.26)
    mb = bpy.data.metaballs.new("cell")
    mb.resolution = mb.render_resolution = .05
    mb.threshold = .55
    o = bpy.data.objects.new("cell", mb)
    bpy.context.collection.objects.link(o)
    a = math.radians(28)
    for s in (-1, 1):
        e = mb.elements.new()
        e.co = (math.cos(a) * .86 * s, math.sin(a) * .86 * s, 0)
        e.radius = 1.52
    skin = ramped("skin", [(.34, "#0f6a63"), (.50, "#25b58c"), (.62, "#8ff0b4"), (.74, "#f2ffe6")], 1.9, bump=.25, rough=.35)
    mb.materials.append(skin)
    for s in (-1, 1):
        p = Vector((math.cos(a) * .92 * s, math.sin(a) * .92 * s, .0))
        air("#7dffce", 1.03, 2.8, .9, p)
        ball(.20, p + Vector((0, -.32, .88)), glow("seed", "#fff6b8", 1.4))
        air("#fff2a0", .30, 1.3, 1.0, p + Vector((0, -.32, .88)))
    ring = glow("ring", "#c8ffe6", 1.2)
    n = Vector((math.cos(a), math.sin(a), 0))
    for r in (.66, .80):
        t = torus(r, .02, mat=ring)
        t.rotation_euler = n.to_track_quat("Z", "Y").to_euler()


def scatter(count, seed):
    """Directions spread evenly over a sphere, then shaken a little."""
    dice = random.Random(seed)
    for i in range(count):
        z = 1 - 2 * (i + .5) / count
        a = i * 2.399963 + dice.uniform(-.25, .25)
        r = math.sqrt(max(0, 1 - z * z))
        yield Vector((r * math.cos(a), r * math.sin(a), z)).normalized(), dice


def tilted(objects, rot):
    """Turns a group around the center of its world."""
    m = Euler(rot).to_matrix().to_4x4()
    for o in objects:
        bpy.context.view_layer.update()
        o.matrix_world = m @ o.matrix_world


def world_asteria():
    """ES-20D: seas and clouds, islands that never fell and a gate of light around them."""
    scene(width=4.1, sun=(34, -40), power=4.4, fill="#59d5ff", ambient=.2)
    ball(1.2, mat=ramped("sea", [(.36, "#0d3f8f"), (.46, "#1f7fc4"), (.53, "#3fc6c9"), (.57, "#6fae5a"), (.64, "#d9e7c0")], 1.5, distortion=.9, bump=.35, rough=.42), seg=128)
    clouds = ramped("clouds", [(.50, "#ffffff"), (.7, "#ffffff")], 2.1, (1, 1, 2.4), 2.2, .2)
    nt = clouds.node_tree
    b, n = nt.nodes["Principled BSDF"], next(x for x in nt.nodes if x.type == "TEX_NOISE")
    cover = nt.nodes.new("ShaderNodeMapRange")
    cover.inputs["From Min"].default_value, cover.inputs["From Max"].default_value = .54, .70
    cover.inputs["To Max"].default_value = .9
    nt.links.new(n.outputs[0], cover.inputs["Value"]); nt.links.new(cover.outputs[0], b.inputs["Alpha"])
    ball(1.225, mat=clouds, seg=128)
    air("#8fe9ff", 1.27, 2.6, 1.0)
    spin = (math.radians(101), math.radians(-17), 0)
    band(1.72, .05, glow("gate", "#7fe8ff", 1.2), spin)
    band(1.84, .02, glow("gate2", "#d9f8ff", 1.0), spin)
    band(1.94, .07, metal("gold", "#d9a640", .3), spin, .5, 2.4)
    band(1.94, .07, metal("gold2", "#d9a640", .3), spin, 3.6, 5.2)
    rock, grass = metal("rock", "#7d7aa0", .8, 0, .3), metal("grass", "#6fc07a", .8, 0, .3)
    for x, y, z, r in ((-1.36, 1.02, 1.1, .24), (1.30, -.98, 1.5, .27), (1.20, 1.16, 1.2, .15), (-1.02, -1.14, 1.5, .17)):
        cyl(r * .1, r * 1.3, (x, y - r * .45, z), (math.radians(-90), 0, 0), rock, 9, r2=r)
        ball(r, (x, y + r * .22, z), grass, (1, .3, 1), 24)


def world_ferrum():
    """ES-20D: a planet that is one machine, with its gear and its lit streets."""
    scene(width=4.1, sun=(40, -42), power=6.4, fill="#6fa0ff", ambient=.34)
    steel = metal("steel", "#5a6072", .42, .9, .22, 5)
    ball(1.1, mat=steel, seg=128)
    dark, plate = metal("dark", "#2a2f3f", .5, .9, .2, 7), metal("plate", "#8a90a4", .34, .95, .2, 6)
    lamp, hot = glow("lamp", "#ffb648", 1.5), glow("hot", "#ff7a2a", 1.5)
    for d, dice in scatter(300, 7):
        w, h, t = dice.uniform(.09, .22), dice.uniform(.07, .17), dice.uniform(.04, .13)
        o = box((w, h, t), d * (1.09 + t * .3), d.to_track_quat("Z", "Y").to_euler(), dice.choice((dark, plate, steel, steel)), .012)
        if dice.random() < .5:
            box((w * .5, .022, .02), d * (1.10 + t * .82), o.rotation_euler, lamp)
    for z, r in ((.0, 1.13), (.55, .97), (-.55, .97)):
        torus(r, .022, (0, z, 0), (math.radians(90), 0, 0), hot, 128)
    gear = [torus(1.66, .085, mat=metal("brass", "#c98a35", .3, 1, .15), n=128), torus(1.52, .02, mat=hot, n=128)]
    for i in range(22):
        a = i * TAU / 22
        gear.append(box((.17, .13, .15), (1.79 * math.cos(a), 1.79 * math.sin(a), 0), (0, 0, a), metal("tooth", "#a9743a", .34, 1), .02))
    tilted(gear, (math.radians(99), math.radians(17), 0))


def world_pyra():
    """ES-20D: a crust that is coming apart over a heart of fire."""
    scene(width=4.1, sun=(38, -46), power=3.6, fill="#ff6a3a", ambient=.16)
    body = ball(1.22, mat=cracked("crust", [(.34, "#1d1216"), (.52, "#4a2a26"), (.7, "#8a5140")], "#ff5a14", 1.7, .075, 1.5), seg=128)
    body.modifiers.new("fine", "SUBSURF").render_levels = 1
    swell = body.modifiers.new("swell", "DISPLACE")
    tex = bpy.data.textures.new("swell", "CLOUDS"); tex.noise_scale = .55
    swell.texture, swell.strength, swell.mid_level = tex, .12, .5
    air("#ff7a30", 1.30, 4.6, .9)
    stone = cracked("stone", [(.34, "#1d1216"), (.7, "#6a3a30")], "#ff7a24", 3.2, .08, 1.5)
    pieces = []
    for i in range(34):
        dice = random.Random(i + 3)
        a, r = i * TAU / 34 + dice.uniform(-.1, .1), dice.uniform(1.62, 1.96)
        o = ball(dice.uniform(.03, .105), (r * math.cos(a), r * math.sin(a), dice.uniform(-.06, .06)), stone,
                 (1, dice.uniform(.6, 1), dice.uniform(.6, 1)), 10)
        pieces.append(o)
    pieces.append(torus(1.78, .012, mat=glow("trail", "#ffb060", 1.3), n=128))
    tilted(pieces, (math.radians(98), math.radians(-15), 0))


def feast_light():
    """ES-23B, ASTERIA: a flower of light. Its petals are glass and its heart is a star."""
    scene(width=4.3, tilt=30, sun=(40, -40), power=3.4, fill="#6f8cff", ambient=.2)
    star(.40, [(.3, "#ffb84a"), (.5, "#ffe6a0"), (.72, "#ffffff")], 3.6, "#fff0b8")
    outer = ramped("petal", [(.34, "#1a1f7a"), (.48, "#4a55e0"), (.6, "#8fa8ff"), (.74, "#eaf3ff")], 1.5, (1, 1, 1), 2.2, 0, (.52, .8, None, .95), 9, .28)
    inner = ramped("petal2", [(.32, "#6a86ff"), (.5, "#bcd4ff"), (.68, "#ffffff")], 2.2, (1, 1, 1), 1.6, 0, (.5, .8, None, .9), 9, .2)
    for ring_, (count, reach, wide, long, lift, mat) in enumerate(((9, .40, .27, 1.42, .26, outer), (7, .30, .19, .92, .60, inner))):
        for i in range(count):
            a = i * TAU / count + ring_ * TAU / count / 2
            verts, faces, n, m = [], [], 14, 7
            for u in range(n + 1):
                t = u / n
                half = wide * math.sin(math.pi * min(1, t * .98 + .04)) ** .8 * (1 - .25 * t)
                far = reach + long * t
                z = lift * math.sin(t * math.pi * .62) - .10 * t
                for v in range(m + 1):
                    w = v / m * 2 - 1
                    dx, dy = far, half * w
                    verts.append((dx * math.cos(a) - dy * math.sin(a), dx * math.sin(a) + dy * math.cos(a), z + .16 * w * w * (1 - t * .5)))
            for u in range(n):
                for v in range(m):
                    k = u * (m + 1) + v
                    faces.append((k, k + 1, k + m + 2, k + m + 1))
            o = mesh("petal", verts, faces, mat, True)
            solid = o.modifiers.new("solid", "SOLIDIFY")
            solid.thickness = .028
            vein = [(reach + long * t, 0, lift * math.sin(t * math.pi * .62) - .10 * t + .03) for t in (0.02, .2, .4, .6, .8, .95)]
            tube([(x * math.cos(a), x * math.sin(a), z) for x, _, z in vein], .008, glow("vein", "#cfe0ff", 1.1))
    rng = random.Random(5)
    for i in range(16):
        a, r = rng.uniform(0, TAU), rng.uniform(1.5, 1.95)
        ball(rng.uniform(.018, .042), (r * math.cos(a), r * math.sin(a), rng.uniform(.1, .5)), glow("pollen", "#ffe9a8", 1.5), seg=12)


def feast_plasma():
    """ES-23B, FERRUM: a knot of plasma that iron cannot untie."""
    scene(width=4.3, tilt=34, sun=(36, -50), power=3.8, fill="#4d9dff", ambient=.16)
    hot = ramped("plasma", [(.30, "#0b3fbf"), (.44, "#1f8bff"), (.56, "#6fdcff"), (.68, "#ffffff")], 3.4, (1, 1, 1), 2.6, 0, (0, .01, None, 1.3), 10)
    base = hot.node_tree.nodes["Principled BSDF"].inputs["Base Color"]
    for link in list(hot.node_tree.links):
        if link.to_socket == base:
            hot.node_tree.links.remove(link)
    base.default_value = (0, 0, 0, 1)
    for strand in range(3):
        points = []
        for i in range(260):
            t = i / 260 * TAU
            twist = 9 * t + strand * TAU / 3
            r = 1.04 + .46 * math.cos(3 * t) + .10 * math.cos(twist)
            points.append((r * math.cos(2 * t), r * math.sin(2 * t), .46 * math.sin(3 * t) + .10 * math.sin(twist)))
        tube(points, .058, hot, closed=True)
    iron = metal("iron", "#3b4252", .42, 1, .25)
    for i in range(6):
        a = i * TAU / 6 + .2
        at = (1.60 * math.cos(a), 1.60 * math.sin(a), 0)
        box((.17, .40, .30), at, (0, 0, a), iron, .05)
        box((.07, .20, .16), (1.50 * math.cos(a), 1.50 * math.sin(a), 0), (0, 0, a), glow("lamp", "#8be0ff", 1.5), .02)
    star(.34, BLUE, 4.2, "#58c8ff")


def feast_ember():
    """ES-23B, PYRA: the mother ember, a cluster of coals that keep each other alive."""
    scene(width=4.3, tilt=30, sun=(40, -44), power=3.2, fill="#ff6a3a", ambient=.14)
    rng = random.Random(11)
    coal = cracked("coal", [(.3, "#171012"), (.55, "#3d2320"), (.75, "#7a4433")], "#ff6418", 2.5, .10, 1.5)
    ball(.62, (0, 0, .10), cracked("mother", [(.3, "#2a1512"), (.7, "#a04a26")], "#ffb03c", 2.0, .15, 1.5), (1, .96, .9), 96)
    for i in range(9):
        a, r = i * TAU / 9 + rng.uniform(-.14, .14), rng.uniform(.86, 1.02)
        ball(rng.uniform(.27, .40), (r * math.cos(a), r * math.sin(a), rng.uniform(-.12, .16)), coal, (1, rng.uniform(.8, 1), rng.uniform(.8, 1)), 48)
    for i in range(13):
        a, r = i * TAU / 13 + rng.uniform(-.2, .2), rng.uniform(1.38, 1.66)
        ball(rng.uniform(.07, .15), (r * math.cos(a), r * math.sin(a), rng.uniform(-.1, .2)), coal, seg=24)
    for i in range(26):
        a, r = rng.uniform(0, TAU), rng.uniform(.7, 1.95)
        ball(rng.uniform(.014, .034), (r * math.cos(a), r * math.sin(a), rng.uniform(.3, .9)), glow("spark", "#ffd27a", 1.5), seg=10)


# -------------------------------------------------------------------- realms (ES-28)
def curved(pts, n=8):
    """A smooth line through every point."""
    out, m = [], len(pts)
    for i in range(m - 1):
        q = [Vector(pts[max(0, min(m - 1, i + k))]) for k in (-1, 0, 1, 2)]
        for j in range(n):
            t = j / n
            out.append(tuple(.5 * (2 * q[1] + (q[2] - q[0]) * t + (2 * q[0] - 5 * q[1] + 4 * q[2] - q[3]) * t * t + (3 * q[1] - q[0] - 3 * q[2] + q[3]) * t ** 3)))
    return out + [tuple(pts[-1])]


def petal(a, spread, mat, rib, width=.62):
    """A leaf of bone that hides a voice, or lets it out."""
    v, f, N, M = [], [], 14, 8
    for i in range(N + 1):
        t = i / N
        r = .30 + spread * math.sin(t * 1.9) * 1.05
        z = -.62 + 1.62 * t - spread * .55 * t * t
        w = width * math.sin(math.pi * min(1, t * .93 + .06)) ** .72
        for j in range(M + 1):
            u = (j / M - .5) * 2
            b = a + u * w / max(.55, r + .35)
            k = r + .16 * (1 - u * u)
            v.append((math.cos(b) * k, math.sin(b) * k, z))
    for i in range(N):
        for j in range(M):
            q = i * (M + 1) + j
            f.append((q, q + 1, q + M + 2, q + M + 1))
    o = mesh("petal", v, f, mat, True)
    s = o.modifiers.new("thick", "SOLIDIFY")
    s.thickness = .07
    tube([v[i * (M + 1) + M // 2] for i in range(N + 1)], .035, rib, taper=lambda u: 1.2 - u)
    return o


def voice(awake):
    scene(width=4.0, tilt=34, sun=(34, -42), power=3.0 if awake else 2.3, fill="#4fd6d0", ambient=.2)
    bone, rib = metal("bone", "#efe6d0", .36, .12, .1, 6), metal("rib", "#7fb8b0", .3, .8, .05, 6)
    dark = metal("dark", "#12313b", .5, .4, .1, 5)
    for i in range(5):
        petal(TAU * i / 5 + .3, .95 if awake else .34, bone if i % 2 or awake else dark, rib)
    cyl(.40, .34, (0, 0, -.62), mat=dark, n=48, bevel=.08)
    torus(.44, .05, (0, 0, -.46), mat=rib)
    for i in range(5):
        a = TAU * i / 5
        tube(curved([(math.cos(a) * .34, math.sin(a) * .34, -.66), (math.cos(a + .3) * .80, math.sin(a + .3) * .80, -.86), (math.cos(a + .8) * 1.10, math.sin(a + .8) * 1.10, -.70)]), .05, dark, taper=lambda u: 1.2 - u)
    if awake:
        star(.40, GOLD, 3.2, "#ffb52e", (0, 0, .12))
        for k, r in enumerate((.72, 1.06, 1.42)):
            torus(r, .018 - .003 * k, (0, 0, .30 + .10 * k), mat=glow("wave", "#fff0b8", 1.4 - .3 * k), n=96)
    else:
        ball(.20, (0, 0, .30), glow("asleep", "#58d8cf", .9))


def voice_off():
    voice(False)


def voice_on():
    voice(True)


def gong():
    """A bell of crystal as tall as a tower: whatever runs into it hears itself for the first time."""
    scene(width=4.4, tilt=36, sun=(36, -46), power=3.4, fill="#66e6dc", ambient=.2)
    rng = random.Random(3)
    ice, core = gem("ice", "#bff3ee", "#5fe8dc", .22, .08, .25), gem("core", "#e9fffb", "#a8fff4", .6, .06, .1)
    bone = metal("bone", "#efe6d0", .36, .12, .1, 6)
    shard((0, 0, .25), (0, 0, 1), .36, 2.7, core)
    for i in range(6):
        a = TAU * i / 6
        shard((math.cos(a) * .52, math.sin(a) * .52, .02), (math.cos(a) * .30, math.sin(a) * .30, 1), .25 + .05 * (i % 2), 1.7 + .35 * (i % 3), ice)
    for i in range(11):
        a, r = TAU * i / 11 + rng.uniform(-.1, .1), rng.uniform(.95, 1.12)
        shard((math.cos(a) * r, math.sin(a) * r, -.35), (math.cos(a) * .8, math.sin(a) * .8, 1), .12 + rng.random() * .06, .75 + rng.random() * .3, ice)
    band(1.40, .20, bone, thick=.06)
    for k, r in enumerate((1.40, 1.66, 1.90)):
        band(r, .035, glow("line", "#6ff0e4", 1.3 - .3 * k), thick=.075 if k == 0 else .02)
    for i in range(12):
        a = TAU * i / 12
        box((.10, .05, .16), (math.cos(a) * 1.40, math.sin(a) * 1.40, .06), (0, 0, a), metal("tooth", "#7fb8b0", .3, .8), .015)


def umbral():
    """The way out of the silence: ribs of bone around a veil of light."""
    scene(width=4.6, tilt=30, sun=(34, -40), power=3.0, fill="#4fd6d0", ambient=.2)
    bone, rib = metal("bone", "#efe6d0", .36, .12, .1, 6), metal("rib", "#7fb8b0", .3, .8, .05, 6)
    for i in range(18):
        a = TAU * i / 18
        c, n = math.cos(a), math.sin(a)
        tube(curved([(c * 1.18, n * 1.18, .16), (c * 1.52, n * 1.52, .36), (c * 1.92, n * 1.92, .06), (c * 1.78, n * 1.78, -.30)]), .105, bone, taper=lambda u: 1.15 - u * .8)
    torus(1.40, .075, (0, 0, .06), mat=rib, n=96)
    torus(1.18, .035, (0, 0, .16), mat=glow("lip", "#ffe08a", 1.5), n=96)
    veil = ramped("veil", [(.34, "#3a2a08"), (.50, "#c98a1e"), (.62, "#ffd978"), (.74, "#fffbe6")], 2.4, distortion=3.2, bump=0, emit=(0, .01, None, 1.1), detail=9)
    cyl(1.16, .03, (0, 0, .02), mat=veil, n=96)


def central():
    """ES-28, Noche en la central: a small captive sun in the middle of a station with six docks."""
    scene(width=4.8, tilt=32, sun=(36, -46), power=3.4, ambient=.22)
    h = hull()
    line, lamp = glow("line", "#ffd166", 1.5), glow("lamp", "#7fe6ff", 1.5)
    cell = metal("cell", "#1f3f86", .25, .7, .05, 8)
    star(.62, GOLD, 3.2, "#ff9a2e", (0, 0, .22))
    band(1.00, .26, h["white"], thick=.12)
    band(1.00, .06, line, thick=.135)
    band(1.62, .16, h["navy"], thick=.09)
    band(1.62, .035, lamp, thick=.10)
    for i in range(6):
        a = TAU * i / 6
        c, n = math.cos(a), math.sin(a)
        box((.72, .17, .15), (c * 1.30, n * 1.30, 0), (0, 0, a), h["white"], .03)
        cyl(.27, .16, (c * 1.80, n * 1.80, .02), mat=h["navy"], n=40, bevel=.03)
        torus(.25, .035, (c * 1.80, n * 1.80, .11), mat=h["gold"], n=48)
        cyl(.13, .04, (c * 1.80, n * 1.80, .11), mat=lamp, n=32)
        b = a + TAU / 12
        c, n = math.cos(b), math.sin(b)
        o = box((.62, .50, .03), (c * 1.98, n * 1.98, .02), (0, 0, b), cell, .01)
        for k in (-1, 0, 1):
            box((.02, .50, .045), (c * 1.98 + math.cos(b) * .2 * k, n * 1.98 + math.sin(b) * .2 * k, .02), (0, 0, b), h["white"])
        # Three arms bend over the sun and hold it.
        if i % 2 == 0:
            tube(curved([(c * 1.00, n * 1.00, .10), (c * .98, n * .98, .62), (c * .62, n * .62, 1.0), (c * .30, n * .30, .98)]), .06, h["gold"], taper=lambda u: 1.2 - u * .6)

# -------------------------------------------------------------------- living worlds (ES-29)
def coral(at_, h, mat, rng, spread=.5, arms=5, r=.05):
    """A bush of coral that branches once."""
    x, y, z = at_
    for i in range(arms):
        a = TAU * i / arms + rng.uniform(-.3, .3)
        c, n = math.cos(a), math.sin(a)
        k = h * rng.uniform(.7, 1.1)
        top = (x + c * spread * .75, y + n * spread * .75, z + k)
        tube(curved([(x, y, z), (x + c * spread * .4, y + n * spread * .4, z + k * .45), top]), r, mat, taper=lambda u: 1.25 - u * .6)
        for s in (-.5, .5):
            tube(curved([(x + c * spread * .45, y + n * spread * .45, z + k * .5), (x + math.cos(a + s) * spread * .8, y + math.sin(a + s) * spread * .8, z + k * .8)]), r * .7, mat, taper=lambda u: 1.2 - u * .6)
        ball(r * 1.2, top, mat, seg=14)


def island(look):
    """A rock that the sea never covers: dust of stars on top, and something that shines from afar."""
    scene(width=4.4, tilt=20, sun=(36, -44), power=3.1, fill="#4fb4ff", ambient=.24)
    rng = random.Random(40 + look)
    stone = ramped("stone", [(.30, "#1c2a4c"), (.48, "#33507f"), (.66, "#5b7fb0")], 2.6, distortion=1.4, bump=.55)
    wet = ramped("wet", [(.35, "#142446"), (.6, "#234a7c")], 3.2, distortion=1.2, bump=.4, rough=.3)
    sand = ramped("sand", [(.30, "#8f9cc4"), (.50, "#c9d2ee"), (.70, "#f3f0fb")], 3.6, distortion=.8, bump=.22)
    n = 40
    blob = lambda r, k: [(math.cos(TAU * i / n) * r * (1 + k * math.sin(TAU * i / n * 3 + look) + k * .7 * math.sin(TAU * i / n * 5 + look * 2.1)), math.sin(TAU * i / n) * r * (1 + k * math.sin(TAU * i / n * 3 + look) + k * .7 * math.sin(TAU * i / n * 5 + look * 2.1))) for i in range(n)]
    prism(blob(2.00, .035), -.55, -.12, wet, .14)
    prism(blob(1.78, .045), -.20, .10, stone, .12)
    prism(blob(1.56, .055), .04, .22, sand, .08)
    for i in range(15):
        a = TAU * i / 15 + rng.uniform(-.1, .1)
        r = rng.uniform(1.62, 1.92)
        rock(rng.uniform(.10, .24), (math.cos(a) * r, math.sin(a) * r, rng.uniform(-.05, .12)), stone, rng, (1, .9, .8), 2)
    warm, ice = metal("coral", "#ff8468", .42, .15, .1, 6), gem("ice", "#a9e4ff", "#3fb8ff", .4, .08, .25)
    pale = metal("pale", "#dfe9fb", .3, .2, .1, 6)
    if look == 0:
        # The first one keeps an old ring of stones: somebody waited for the tide here before.
        for i in range(8):
            a = TAU * i / 8 + .2
            box((.17, .24, .34 if i % 3 else .20), (math.cos(a) * 1.10, math.sin(a) * 1.10, .34), (0, 0, a), pale, .035)
        band(1.10, .05, glow("line", "#ffe08a", 1.3), thick=.012).location.z = .235
        coral((-1.16, 1.10, .1), .42, warm, rng, .34, 5, .045)
        coral((1.34, -.76, .1), .34, warm, rng, .28, 4, .04)
    elif look == 1:
        for i, (x, y, l) in enumerate(((-.86, .74, 1.2), (-.56, .98, .8), (-1.08, .42, .7), (1.06, -.62, .9), (.84, -.90, .6))):
            shard((x, y, .30), (x * .3, y * .3, 1), .17 + .03 * (i % 2), l, ice)
        coral((.96, .92, .1), .40, warm, rng, .34, 5, .045)
    elif look == 2:
        # What is left of something that swam here before there were islands.
        for k in range(6):
            x, w = -.98 + .33 * k, .34 + .20 * math.sin(math.pi * (k + .6) / 6.2)
            for side in (-1, 1):
                tube(curved([(x, .55 + side * .03, .26), (x + .05, .55 + side * w * .8, .50), (x + .02, .55 + side * w * 1.25, .24)]), .046, pale, taper=lambda u: 1.35 - u * .9)
            ball(.075, (x, .55, .27), pale, (1.3, .9, .8), 18)
        ball(.20, (1.08, .55, .30), pale, (1.35, .95, .7), 28)
        coral((1.04, -.78, .1), .46, warm, rng, .38, 6, .05)
        shard((-1.05, -.80, .28), (-.3, -.2, 1), .15, .8, ice)
    else:
        pool = ramped("pool", [(.3, "#0c4f8a"), (.55, "#2fb4f0"), (.75, "#d6f7ff")], 3.0, distortion=2.4, bump=0, emit=(0, .01, None, .75), rough=.1)
        cyl(.42, .02, (-.66, .58, .235), mat=pool, n=48)
        torus(.44, .05, (-.66, .58, .23), mat=pale, n=48)
        coral((1.02, .82, .1), .44, warm, rng, .36, 5, .05)
        coral((-1.12, -.70, .1), .36, warm, rng, .30, 5, .042)
        for i, (x, y) in enumerate(((.98, -.82), (1.20, -.56))):
            shard((x, y, .28), (x * .3, y * .3, 1), .13, .8 - .2 * i, ice)


def wreck(opened):
    """A capsule that the sea keeps, and lets go when it leaves."""
    scene(width=3.6, tilt=34, sun=(36, -44), power=3.0, fill="#4fb4ff", ambient=.22)
    h = hull()
    rng = random.Random(9)
    rust = metal("rust", "#b8744f", .5, .6, .15, 6)
    warm = metal("coral", "#ff8468", .42, .15, .1, 6)
    cyl(.98, .34, (0, 0, -.20), mat=h["navy"], n=64, bevel=.08)
    torus(1.00, .09, (0, 0, -.04), mat=rust, n=72)
    for i in range(8):
        a = TAU * i / 8
        box((.24, .12, .22), (math.cos(a) * 1.0, math.sin(a) * 1.0, -.06), (0, 0, a), h["white"], .025)
    if opened:
        cyl(.80, .06, (0, 0, -.02), mat=h["dark"], n=64)
        torus(.80, .04, (0, 0, .02), mat=glow("lip", "#ffe08a", 1.4), n=72)
        for i in range(7):
            a, r = TAU * i / 7, .28 + .22 * (i % 2)
            shard((math.cos(a) * r, math.sin(a) * r, .08), (math.cos(a) * .4, math.sin(a) * .4, 1), .09, .42, gem("loot", "#ffe6a0", "#ffc24d", .55, .1, .2))
        dome = ball(.74, (-.22, .72, .22), h["white"], (1, 1, .42), 56)
        dome.rotation_euler = (1.0, 0, .2)
    else:
        ball(.86, (0, 0, -.02), h["white"], (1, 1, .62), 64)
        for i in range(4):
            a = TAU * i / 4 + .4
            tube(curved([(math.cos(a) * .88, math.sin(a) * .88, 0), (math.cos(a) * .62, math.sin(a) * .62, .36), (0, 0, .53)]), .045, rust)
        cyl(.18, .10, (0, 0, .53), mat=h["gold"], n=32, bevel=.02)
        ball(.09, (0, 0, .60), glow("lamp", "#ffe08a", 1.4), seg=20)
    coral((-1.02, -.44, -.2), .42, warm, rng, .32, 5, .045)
    coral((1.04, .50, -.2), .34, warm, rng, .28, 4, .04)


def heart(state, mother=False):
    """One heart of SIMBIA: sick, well, or broken for good. The Mother is all of them at once."""
    scene(width=5.0 if mother else 4.2, tilt=30, sun=(36, -44), power=2.9, fill="#7dffb0" if state == "well" else "#a884ff", ambient=.24)
    rng = random.Random(5)
    bark = ramped("bark", [(.3, "#17322c"), (.55, "#2d5f48"), (.75, "#5c9a68")], 3.2, distortion=1.6, bump=.5) if state == "well" else ramped("bark", [(.3, "#1a1526"), (.55, "#3a2b4c"), (.75, "#5e4a70")], 3.2, distortion=1.6, bump=.6)
    ash = metal("ash", "#4c4660", .8, .05, .1, 5)
    n = 14 if mother else 9
    for i in range(n):
        a = TAU * i / n + rng.uniform(-.08, .08)
        c, m = math.cos(a), math.sin(a)
        long = (2.05 if mother else 1.72) + rng.uniform(-.14, .14)
        tube(curved([(c * .70, m * .70, .02), (c * 1.10, m * 1.10, .20), (math.cos(a + .18) * 1.46, math.sin(a + .18) * 1.46, .02), (math.cos(a + .30) * long, math.sin(a + .30) * long, -.24)]), .13, bark, taper=lambda u: 1.35 - u * 1.1)
    if state == "broken":
        cyl(.86, .20, (0, 0, -.06), mat=ash, n=48, bevel=.06)
        for i in range(11):
            a = TAU * i / 11 + rng.uniform(-.15, .15)
            r = .60 + .12 * (i % 2)
            shard((math.cos(a) * r, math.sin(a) * r, .22), (math.cos(a) * .9, math.sin(a) * .9, 1), .17, .74 + .3 * (i % 3) * .5, ash, 4)
        cyl(.44, .03, (0, 0, .06), mat=metal("hole", "#0b0912", .9, 0), n=40)
        ball(.10, (.06, 0, .10), glow("ember", "#7a5cff", .8), seg=20)
        return
    well = state == "well"
    red = ramped("core", [(.32, "#ff5f8a"), (.48, "#ff94a8"), (.62, "#ffd9b8"), (.74, "#fffbe6")], 2.2, distortion=1.6, bump=.12, emit=(0, .01, None, .62), rough=.3) if well else ramped("core", [(.32, "#2a1238"), (.50, "#64286e"), (.66, "#9a4a8c")], 2.6, distortion=2.0, bump=.4, rough=.35)
    size = .98 if mother else .74
    for side in (-1, 1):
        ball(size * .74, (side * size * .36, size * .16, .30), red, (1, 1.05, .82), 56)
    ball(size * .78, (0, -size * .22, .30), red, (1, 1.12, .80), 56)
    # What carries life around it.
    vein = glow("vein", "#ffe08a", 1.35) if well else glow("vein", "#c7ff52", 1.1)
    for i in range(7 if mother else 5):
        a = TAU * i / (7 if mother else 5) + .3
        c, m = math.cos(a), math.sin(a)
        tube(curved([(c * size * .20, m * size * .20, .30 + size * .74), (c * size * .62, m * size * .62, .30 + size * .52), (c * size * 1.02, m * size * 1.02, .20), (c * size * 1.40, m * size * 1.40, .08)]), .030, vein, taper=lambda u: 1.3 - u * .8)
    if well:
        green, gold = metal("leafy", "#6ddc78", .4, .1, .08, 5), glow("pollen", "#ffd166", 1.4)
        for i in range(12 if mother else 8):
            a = TAU * i / (12 if mother else 8) + .15
            petal(a, .62 if mother else .46, green if i % 2 else metal("bloom", "#ffb3cf", .4, .08, .08, 5), vein, .44)
        for i in range(12):
            a, r = TAU * i / 12, size * 1.5 + .1 * (i % 3)
            ball(.040, (math.cos(a) * r, math.sin(a) * r, .55 + .1 * (i % 2)), gold, seg=14)
    else:
        thorn = metal("thorn", "#8d5bb0", .35, .3, .1, 6)
        for i in range(16 if mother else 11):
            a = TAU * i / (16 if mother else 11) + rng.uniform(-.1, .1)
            shard((math.cos(a) * size * 1.02, math.sin(a) * size * 1.02, .22), (math.cos(a), math.sin(a), .8), .085, .62 + .2 * (i % 2), thorn, 5)
        for i in range(7):
            a, r = TAU * i / 7 + .5, size * rng.uniform(.3, .8)
            ball(rng.uniform(.06, .11), (math.cos(a) * r, math.sin(a) * r, .30 + size * .60), glow("sore", "#c7ff52", 1.2), (1, 1, .5), 18)


def flora(look):
    """What grows where nobody fights. Seen from above, without a stem: it lives on light."""
    scene(width=3.4, tilt=24, sun=(36, -44), power=2.8, fill="#7dffb0", ambient=.3)
    rng = random.Random(70 + look)
    green, teal = metal("green", "#58cf72", .45, .08, .1, 5), metal("teal", "#2fae9a", .45, .08, .1, 5)
    gold, mint = glow("gold", "#ffe08a", 1.4), glow("mint", "#9dffca", 1.2)
    if look == 0:
        for i in range(26):
            a, r = i * 2.4, .16 + .046 * i
            c, m = math.cos(a), math.sin(a)
            petal_ = shard((c * r, m * r, .05), (c, m, .55), .15, .62 + .008 * i, green if i % 3 else teal, 4)
            petal_.scale = (1, .45, 1)
        for i in range(6):
            a = i * 1.05
            ball(.055, (math.cos(a) * .55, math.sin(a) * .55, .42), gold, seg=14)
    elif look == 1:
        for k, (x, y, s) in enumerate(((0, 0, 1.0), (-.86, .52, .58), (.82, .60, .50), (.40, -.90, .54))):
            tone = gem(f"tone{k}", *(("#c79cff", "#a46bff") if k % 2 == 0 else ("#6fd8e8", "#2fb8d8")), .35, .2, .1)
            for i in range(8):
                a = TAU * i / 8 + k
                star_ = shard((x + math.cos(a) * .36 * s, y + math.sin(a) * .36 * s, .14), (math.cos(a), math.sin(a), .22), .15 * s, .86 * s, tone, 4)
                star_.scale = (1, .55, 1)
            ball(.17 * s, (x, y, .24), gold, (1, 1, .7), 24)
    elif look == 2:
        for i in range(9):
            a = TAU * i / 9 + rng.uniform(-.2, .2)
            c, m = math.cos(a), math.sin(a)
            l = rng.uniform(1.0, 1.45)
            tube(curved([(c * .10, m * .10, 0), (c * l * .45, m * l * .45, .50), (math.cos(a + .3) * l * .85, math.sin(a + .3) * l * .85, .42), (math.cos(a + .75) * l, math.sin(a + .75) * l, .16)]), .070, green if i % 2 else teal, taper=lambda u: 1.35 - u * .9)
            ball(.085, (math.cos(a + .75) * l, math.sin(a + .75) * l, .17), mint if i % 2 else gold, seg=18)
    else:
        for i in range(17):
            a, r = i * 2.4, .17 * math.sqrt(i) * 1.75
            s = .26 - .006 * i
            cyl(s, .07, (math.cos(a) * r, math.sin(a) * r, .10 + .02 * (i % 3)), (.2 * math.sin(a), -.2 * math.cos(a), 0), teal if i % 2 else green, 28, .02)
            torus(s * .62, .018, (math.cos(a) * r, math.sin(a) * r, .155 + .02 * (i % 3)), (.2 * math.sin(a), -.2 * math.cos(a), 0), mint, 28)


def named(name, build, *args):
    make = lambda: build(*args)
    make.__name__ = name
    return make


MISSIONS = [star_off, star_on, sun, ark, prison, fragment, magma]
LAWS = [meteor, gate, rift]
RELICS = [solar_overcharge, hydro_regenesis, wind_acceleration, thermal_expansion, nuclear_density, quantum_fracture,
          foton_integrity, swarm_cohesion, formation_synchronizer, fusion_resonance, command_velocity, mitotic_mitosis]
WORLDS = [world_asteria, world_ferrum, world_pyra]
FOOD = [feast_light, feast_plasma, feast_ember]
REALMS = [voice_off, voice_on, gong, umbral, central]
LIVING = [named(f"island_{k}", island, k) for k in range(4)] + [named("wreck", wreck, False), named("wreck_open", wreck, True)] + \
    [named(f"heart_{k}", heart, k) for k in ("sick", "well", "broken")] + [named(f"mother_{k}", heart, k, True) for k in ("sick", "well", "broken")] + [named(f"flora_{k}", flora, k) for k in range(4)]
GROUPS = {"LIVING": LIVING, "REALMS": REALMS, "FOOD": FOOD, "WORLDS": WORLDS, "MISSIONS": MISSIONS, "LAWS": LAWS, "RELICS": RELICS, "ALL": MISSIONS + LAWS + RELICS}
os.makedirs(OUT, exist_ok=True)
for build in GROUPS.get(PIECE) or [f for f in GROUPS["ALL"] + FOOD + REALMS + LIVING if f.__name__ == PIECE]:
    build()
    render(f"{OUT}/{build.__name__}.png")
