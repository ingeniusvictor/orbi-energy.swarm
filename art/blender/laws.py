"""Floor pieces of each world's law: gravity wells, conveyor belts, presses, lava vents.

usage: laws.py OUT PIECE [SAMPLES]
Pieces are seen from above with a slight tilt, like the fight itself.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa

OUT, PIECE = sys.argv[1], sys.argv[2]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 64


def tilted(width, tilt=32, target=(0, 0, 0)):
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


def lights(key="#fff1dc", rim="#7dd3fc", k=1.0):
    area((-6, -4, 9), (0, 0, 0), 5, 900 * k, key)
    area((7, 6, 6), (0, 0, 0), 4, 700 * k, rim)


def suns(k=1.0):
    """Even light along the tile, so repeats never show a seam."""
    for rot, energy, color in (((.5, -.25, 0), 2.6, "#ffe6c8"), ((-.7, .3, 0), 1.1, "#8fc4ff")):
        l = bpy.data.lights.new("sun", "SUN")
        l.energy = energy * k
        l.color = rgb(color)[:3]
        l.angle = .2
        o = bpy.data.objects.new("sun", l)
        o.rotation_euler = rot
        bpy.context.collection.objects.link(o)


def belt_surface():
    # One seamless tile: 8 slats, chevron on the middle four.
    reset(SAMPLES, (512, 384))
    world("#10141c", .5)
    suns()
    rubber = metal("rubber", "#1c2028", .6, .2, .05, 3)
    steel = metal("steel", "#4a525e", .4, 1, .04, 5)
    paint = metal("paint", "#c9791a", .6, .1, .2, 14)
    # camera shows 8 x 6 units
    for i in range(-9, 10):
        x = i * 1.0
        box((.86, 5.2, .22), (x, 0, 0), mat=rubber, bevel=.05)
        box((.10, 5.2, .10), (x + .5, 0, -.02), mat=steel)
        for s in (-1, 1):
            cyl(.07, .1, (x, s * 2.3, .12), mat=steel, n=12)
    for tile in (-8, 0, 8):
        for k in (-2, 2):
            cx = tile + k
            pts = [(-.9, 1.15), (-.25, 1.15), (.75, 0), (-.25, -1.15), (-.9, -1.15), (.1, 0)]
            prism([(cx + a, b) for a, b in pts], .10, .135, paint)
    top_camera(8)
    render(OUT)


def belt_rail():
    reset(SAMPLES, (512, 96))
    world("#10141c", .5)
    suns()
    frame = metal("frame", "#59616d", .38, 1, .04, 3)
    dark = metal("dark", "#20242c", .5, .8)
    yellow = metal("yellow", "#b57a12", .55, .1, .05, 5)
    lamp = glow("lamp", "#ff9f43", 3)
    box((40, 1.0, .5), (0, 0, 0), mat=frame, bevel=.08)
    box((40, .34, .2), (0, -.1, .3), mat=dark, bevel=.04)
    for i in range(-24, 25):
        x = i * 1.0
        prism([(x - .3, -.24), (x, -.24), (x + .3, .04), (x, .04)], .4, .43, yellow)
    for i in range(-6, 7):
        cyl(.16, .16, (i * 4 + 2, .32, .3), mat=dark, n=20)
        cyl(.09, .2, (i * 4 + 2, .32, .33), mat=lamp, n=16)
        for s in (-1, 1):
            cyl(.08, .1, (i * 4 + 2 + s * .5, .32, .28), mat=yellow, n=6)
    top_camera(8)
    render(OUT)


def press_head():
    reset(SAMPLES, (512, 448))
    world("#151a24", .7)
    lights(k=1.3)
    steel = metal("steel", "#8a93a1", .3, 1, .16, 5)
    dark = metal("dark", "#2a2f39", .45, 1, .12, 6)
    yellow = metal("yellow", "#f0a818", .42, .15, .12, 9)
    black = metal("black", "#14161b", .5, .2)
    hot = glow("hot", "#ff7a2f", 7)
    oct_ = lambda w, h, c: [(-w + c, -h), (w - c, -h), (w, -h + c), (w, h - c), (w - c, h), (-w + c, h), (-w, h - c), (-w, -h + c)]
    prism(oct_(3.7, 3.0, .7), 0, .9, dark, .12)
    prism(oct_(3.35, 2.65, .6), .9, 1.25, steel, .1)
    # hazard border
    for i in range(-7, 8):
        for s in (-1, 1):
            m = yellow if i % 2 else black
            prism([(i * .44 - .22, s * 2.42 - .16), (i * .44 + .22, s * 2.42 - .16), (i * .44 + .36, s * 2.42 + .16), (i * .44 - .08, s * 2.42 + .16)], 1.25, 1.3, m)
    for i in range(-4, 5):
        for s in (-1, 1):
            m = yellow if i % 2 else black
            prism([(s * 3.1 - .16, i * .44 - .22), (s * 3.1 + .16, i * .44 - .08), (s * 3.1 + .16, i * .44 + .36), (s * 3.1 - .16, i * .44 + .22)], 1.25, 1.3, m)
    cyl(1.55, .5, (0, 0, 1.45), mat=dark, bevel=.08)
    torus(1.25, .1, (0, 0, 1.72), mat=hot)
    cyl(.95, 1.5, (0, 0, 2.0), mat=steel, bevel=.1)
    cyl(.45, .2, (0, 0, 2.8), mat=dark, bevel=.05)
    for a in range(6):
        t = a * math.tau / 6 + .5
        cyl(.13, .3, (1.4 * math.cos(t), 1.4 * math.sin(t), 1.75), mat=steel, n=6)
    for sx in (-1, 1):
        for sy in (-1, 1):
            cyl(.32, .8, (sx * 2.45, sy * 1.7, 1.5), mat=steel, bevel=.05)
            cyl(.16, .2, (sx * 2.45, sy * 1.7, 1.95), mat=hot, n=20)
    tilted(8.6, 24, (0, 0, .6))
    render(OUT)


def well_disc():
    # Drawn additively and spun by the game: pure light on black.
    reset(SAMPLES, (512, 512))
    world("#000000", 0)
    rng = random.Random(7)
    cols = ["#7dd3fc", "#a5f3fc", "#c4b5fd", "#67e8f9", "#e0f2fe"]
    mats = [glow(f"g{i}", c, 1.3 + i * .35) for i, c in enumerate(cols)]
    for arm in range(3):
        base = arm * math.tau / 3
        for k in range(26):
            r0 = 1.0 + 2.9 * rng.random()
            a0 = base + (4.0 - r0) * .95 + rng.gauss(0, .16)
            span = .55 + rng.random() * .8
            pts = [((r0 + .38 * j / 13) * math.cos(a0 - span * j / 13),
                    (r0 + .38 * j / 13) * math.sin(a0 - span * j / 13), rng.random() * .05) for j in range(14)]
            tube(pts, .012 + .03 * rng.random() ** 2, rng.choice(mats), taper=lambda t: max(.05, math.sin(math.pi * t)))
    rock = metal("rock", "#3d4a63", .7, .1, .3, 4)
    area((-4, 5, 6), (0, 0, 0), 4, 420, "#bfe9ff")
    for _ in range(22):
        r = 1.7 + 2.0 * rng.random()
        a = rng.random() * math.tau
        o = ball(.05 + .10 * rng.random(), (r * math.cos(a), r * math.sin(a), .1), rock, (1, .7, .8), 10)
        o.rotation_euler = (rng.random() * 3, rng.random() * 3, 0)
    top_camera(8.4)
    render(OUT)


def well_core():
    reset(SAMPLES, (256, 256))
    world("#05070f", .3)
    void = metal("void", "#03040a", .12, .6)
    ball(1.05, (0, 0, 0), void)
    torus(1.38, .055, (0, 0, 0), (0, 0, 0), glow("a", "#e0f7ff", 9))
    torus(1.56, .022, (0, 0, 0), (0, 0, 0), glow("b", "#7dd3fc", 6))
    torus(1.72, .10, (0, 0, -.25), (0, 0, 0), metal("ring", "#9fb4d4", .28, 1, .08, 8))
    for i in range(12):
        t = i * math.tau / 12
        box((.16, .30, .12), (1.72 * math.cos(t), 1.72 * math.sin(t), -.18), (0, 0, t), metal(f"t{i}", "#4b5b78", .35, 1), .03)
    area((-4, 4, 6), (0, 0, 0), 3, 650, "#dff4ff")
    top_camera(4.2)
    render(OUT)


def vent():
    reset(SAMPLES, (448, 384))
    world("#1a0d08", .5)
    lights("#ffd9b0", "#ff7a3d", .9)
    rng = random.Random(3)
    rock = metal("rock", "#2a1c1b", .85, .05, .5, 3)
    rock2 = metal("rock2", "#46302b", .8, .05, .5, 4)
    lava = glow("lava", "#ff8a1f", 5)
    core = glow("core", "#ffe08a", 9)
    cyl(1.55, .1, (0, 0, .05), mat=lava, n=40)
    cyl(.85, .1, (0, 0, .09), mat=core, n=32)
    for ring, (n, r, s) in enumerate([(13, 1.75, .55), (17, 2.45, .62), (21, 3.1, .45)]):
        for i in range(n):
            t = (i + rng.random() * .5) * math.tau / n
            k = s * (.75 + rng.random() * .6)
            o = ball(k, (r * math.cos(t), r * math.sin(t), .15 - ring * .08 + rng.random() * .15), rng.choice([rock, rock2]), (1, .8 + rng.random() * .4, .7 + rng.random() * .5), 8)
            o.rotation_euler = (rng.random() * 3, rng.random() * 3, rng.random() * 3)
            for p in o.data.polygons:
                p.use_smooth = False
    for i in range(7):
        t = i * math.tau / 7 + .3
        pts = [((1.5 + j * .33) * math.cos(t + .12 * math.sin(j * 1.9 + i)), (1.5 + j * .33) * math.sin(t + .12 * math.sin(j * 1.9 + i)), .62 - j * .08) for j in range(6)]
        tube(pts, .07, lava, taper=lambda u: 1 - .8 * u)
    tilted(8.2, 34)
    render(OUT)


def portal():
    """A gate between sectors: carved ring with nine energy studs."""
    reset(SAMPLES, (384, 384))
    world("#1a2036", .8)
    lights(k=1.1)
    stone = metal("stone", "#39415e", .55, .5, .3, 5)
    trim = metal("trim", "#d9b45a", .3, 1, .1, 9)
    light = glow("light", "#e8f4ff", 3)
    torus(2.55, .42, mat=stone, n=96)
    torus(2.55, .10, (0, 0, .40), mat=trim, n=96)
    torus(2.10, .05, (0, 0, .22), mat=light, n=96)
    for i in range(9):
        t = i * math.tau / 9 + math.pi / 2
        x, y = 2.55 * math.cos(t), 2.55 * math.sin(t)
        cyl(.34, .5, (x, y, .22), mat=stone, n=8, bevel=.06)
        cyl(.2, .2, (x, y, .5), mat=light, n=24)
        torus(.25, .05, (x, y, .5), mat=trim, n=32)
        u = t + math.tau / 18
        prism([(2.95 * math.cos(u - .09), 2.95 * math.sin(u - .09)), (3.35 * math.cos(u), 3.35 * math.sin(u)), (2.95 * math.cos(u + .09), 2.95 * math.sin(u + .09))], -.1, .25, trim, .03)
    top_camera(7.2)
    render(OUT)


{"portal": portal, "belt": belt_surface, "rail": belt_rail, "press": press_head, "disc": well_disc, "core": well_core, "vent": vent}[PIECE]()
