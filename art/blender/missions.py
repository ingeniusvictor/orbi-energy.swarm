"""Mission props: relay tower (dark and lit), reactor, light capsule, cage, energy crystal and landing pad.

usage: missions.py OUT PIECE|ALL [SAMPLES]
Same slightly tilted view as the world laws, so they stand on the same floor.
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa

OUT, PIECE = sys.argv[1], sys.argv[2]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 56
TAU = math.tau
bright = glow


def glow(name, color, strength):
    """Keeps its color: anything brighter than this burns to white in the final image."""
    return bright(name, color, min(1.45, .9 + strength * .12))


def view(width, tilt=38, target=(0, 0, 0)):
    from mathutils import Vector
    c = bpy.data.cameras.new("cam")
    c.type = "ORTHO"
    c.ortho_scale = width
    o = bpy.data.objects.new("cam", c)
    bpy.context.collection.objects.link(o)
    a = math.radians(tilt)
    o.location = Vector(target) + Vector((0, -20 * math.sin(a), 20 * math.cos(a)))
    o.rotation_euler = (a, 0, 0)
    bpy.context.scene.camera = o


def ngon(n, r, phase=0.0):
    return [(math.cos(TAU * i / n + phase) * r, math.sin(TAU * i / n + phase) * r) for i in range(n)]


def stage(k=1.0):
    reset(SAMPLES, (512, 512))
    world("#3a4a70", .9)
    area((-4, -5, 8), (0, 0, 0), 4, 950 * k, "#fff1dc")
    area((6, 3, 5), (0, 0, 0), 3, 420 * k, "#9fc0ff")
    area((-5, 4, 3), (0, 0, 0), 3, 260 * k, "#ffb27a")
    return dict(
        navy=metal("navy", "#2b4674", .4, .75, .1, 5), steel=metal("steel", "#aebbd2", .32, .9, .08, 6),
        gold=metal("gold", "#e2b04a", .28, .95, .05, 7), dark=metal("dark", "#161c2b", .5, .6, .08, 6))


def base(m, r=1.15):
    prism(ngon(8, r, TAU / 16), -.10, .12, m["dark"], .05)
    prism(ngon(8, r * .84, TAU / 16), .12, .26, m["navy"], .05)
    torus(r * .72, .05, (0, 0, .28), mat=m["gold"])


def tower(lit):
    m = stage()
    lamp = glow("lamp", "#ffe27a", 4.5) if lit else metal("lamp", "#22304a", .12, .3)
    line = glow("line", "#7ff0ff", 2.6) if lit else metal("line", "#2d3c58", .4, .5)
    base(m)
    for i in range(4):
        a = TAU * i / 4 + TAU / 8
        x, y = math.cos(a), math.sin(a)
        box((.40, .16, .20), (x * .92, y * .92, .30), (0, 0, a), m["steel"], .04)
        box((.22, .06, .06), (x * .92, y * .92, .43), (0, 0, a), line)
    cyl(.44, 1.0, (0, 0, .72), mat=m["navy"], bevel=.05, r2=.30)
    for z in (.48, .78, 1.08):
        torus(.44 - (z - .3) * .13, .035, (0, 0, z), mat=line)
    cyl(.40, .14, (0, 0, 1.26), mat=m["gold"], bevel=.04)
    ball(.36, (0, 0, 1.58), lamp)
    for i in range(3):
        a = TAU * i / 3 + .4
        tube([(math.cos(a) * .38, math.sin(a) * .38, 1.28), (math.cos(a) * .50, math.sin(a) * .50, 1.62),
              (math.cos(a) * .22, math.sin(a) * .22, 1.98)], .045, m["gold"])
    view(3.4, target=(0, 0, .55))


def reactor():
    m = stage()
    prism(ngon(12, 1.62, TAU / 24), -.12, .10, m["dark"], .05)
    prism(ngon(12, 1.40, TAU / 24), .10, .24, m["navy"], .05)
    torus(1.18, .05, (0, 0, .27), mat=glow("ring", "#7ff0ff", 2.4))
    for i in range(6):
        a = TAU * i / 6
        x, y = math.cos(a), math.sin(a)
        box((.52, .26, .42), (x * 1.24, y * 1.24, .38), (0, 0, a), m["steel"], .06)
        box((.30, .08, .05), (x * 1.24, y * 1.24, .62), (0, 0, a), glow("v", "#ffd35a", 2.6))
        tube([(x * 1.04, y * 1.04, .55), (x * .84, y * .84, .86), (x * .56, y * .56, .92)], .06, m["gold"])
    cyl(.66, .34, (0, 0, .42), mat=m["dark"], bevel=.05)
    torus(.62, .09, (0, 0, .62), mat=m["gold"])
    ball(.52, (0, 0, .86), glow("core", "#8df5ff", 3.4))
    for tilt in (0, TAU / 6, TAU / 3):
        torus(.62, .035, (0, 0, .88), (math.pi / 2.4, 0, tilt), m["steel"])
    view(4.2, target=(0, 0, .3))


def capsule():
    m = stage()
    prism(ngon(6, .86), .02, .22, m["navy"], .08)
    torus(.70, .07, (0, 0, .26), mat=m["gold"])
    for i in range(6):
        a = TAU * i / 6 + TAU / 12
        ball(.13, (math.cos(a) * .82, math.sin(a) * .82, .10), glow("jet", "#7ff0ff", 3))
    cyl(.50, .12, (0, 0, .32), mat=m["dark"])
    ball(.34, (0, 0, .62), glow("light", "#ffe27a", 4.5))
    for i in range(4):
        a = TAU * i / 4
        tube([(math.cos(a) * .52 * math.cos(t), math.sin(a) * .52 * math.cos(t), .34 + .62 * math.sin(t))
              for t in [k * math.pi / 2 / 9 for k in range(10)]], .04, m["steel"])
    ball(.09, (0, 0, .98), m["gold"])
    view(2.5, target=(0, 0, .35))


def cage():
    m = stage(.8)
    iron = metal("iron", "#3a2f4d", .4, .85, .15, 5)
    hot = glow("hot", "#ff3d9a", 2.6)
    prism(ngon(8, 1.0, TAU / 16), -.08, .12, iron, .05)
    torus(.80, .05, (0, 0, .15), mat=hot)
    for i in range(8):
        a = TAU * i / 8
        x, y = math.cos(a), math.sin(a)
        tube([(x * .86, y * .86, .1), (x * 1.0, y * 1.0, .7), (x * .74, y * .74, 1.25), (x * .16, y * .16, 1.52)],
             .055, iron, taper=lambda t: 1.15 - t * .5)
        prism([(math.cos(a) * 1.02 - math.sin(a) * .12, math.sin(a) * 1.02 + math.cos(a) * .12),
               (math.cos(a) * 1.42, math.sin(a) * 1.42),
               (math.cos(a) * 1.02 + math.sin(a) * .12, math.sin(a) * 1.02 - math.cos(a) * .12)], 0, .14, iron, .02)
    torus(.92, .045, (0, 0, .78), mat=iron)
    ball(.15, (0, 0, 1.55), hot)
    view(3.2, target=(0, 0, .5))


def crystal():
    m = stage()
    ice = metal("ice", "#2aa9e8", .18, .25)
    b = ice.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value = rgb("#2bd4ff")
    b.inputs["Emission Strength"].default_value = .22
    for x, y, h, r, lean in ((0, 0, 1.7, .34, 0), (.42, -.12, 1.05, .24, .35), (-.40, -.05, 1.2, .25, -.32), (.12, -.42, .8, .2, .15), (-.18, .38, .95, .2, -.1)):
        cyl(r, h * .72, (x, y, h * .36), (0, lean, 0), ice, 6, .015)
        cyl(r, h * .34, (x + math.sin(lean) * h * .53, y, h * .36 + math.cos(lean) * h * .53), (0, lean, 0), ice, 6, 0, 0)
    for i in range(7):
        a = TAU * i / 7
        ball(.17, (math.cos(a) * .52, math.sin(a) * .52, 0), m["dark"], (1, 1, .7), 10)
    view(2.5, target=(0, 0, .6))


def pad():
    m = stage()
    prism(ngon(16, 1.55), -.08, .06, m["dark"], .04)
    prism(ngon(16, 1.34), .06, .13, m["navy"], .03)
    torus(1.42, .045, (0, 0, .10), mat=glow("rim", "#86efac", 3))
    torus(.62, .03, (0, 0, .15), mat=glow("rim2", "#86efac", 2))
    arrow = glow("arrow", "#d9ffe6", 1.8)
    for i in range(4):
        a = TAU * i / 4 + TAU / 8
        for k, r in enumerate((.86, 1.10)):
            q = [(r - .05, -.17), (r - .17, 0), (r - .05, .17), (r - .12, .17), (r - .26, 0), (r - .12, -.17)]
            prism([(math.cos(a) * x - math.sin(a) * y, math.sin(a) * x + math.cos(a) * y) for x, y in q], .13, .16, arrow)
        box((.34, .34, .30), (math.cos(a + TAU / 8) * 1.38, math.sin(a + TAU / 8) * 1.38, .12), (0, 0, a + TAU / 8), m["steel"], .05)
        ball(.10, (math.cos(a + TAU / 8) * 1.38, math.sin(a + TAU / 8) * 1.38, .32), glow("lamp", "#86efac", 4))
    view(3.6, 38, (0, 0, 0))


PIECES = {"tower_off": lambda: tower(False), "tower_on": lambda: tower(True), "reactor": reactor,
          "capsule": capsule, "cage": cage, "crystal": crystal, "pad": pad}
os.makedirs(OUT, exist_ok=True)
for name, build in PIECES.items():
    if PIECE not in ("ALL", name):
        continue
    build()
    bpy.context.scene.render.filepath = f"{OUT}/{name}.png"
    bpy.ops.render.render(write_still=True)
