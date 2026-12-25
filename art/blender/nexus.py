"""ES-25C: the Nexus, a power station that went dark, in the pieces that float around its reactor.

usage: nexus.py OUT reactor|hangar|tactics|codex|engine|tower|observatory on|off [SIZE] [SAMPLES]
Every place is taken twice from the same camera, asleep and awake, so the menu only fades one over the other.
`pack_nexus.py` joins them.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
OUT, WHAT, ON = sys.argv[1], sys.argv[2], sys.argv[3] == "on"
SIZE = int(sys.argv[4]) if len(sys.argv) > 4 else 512
SAMPLES = int(sys.argv[5]) if len(sys.argv) > 5 else 40
from orbital import *  # noqa
from celestial import shard, gem  # noqa
from common import add_bevel
rng = random.Random(7)
D = math.radians


def look(width, tilt=24, up=0.0):
    """Awake it has a sun of its own; asleep only the cold of space draws its edge."""
    setup(SAMPLES, (SIZE, SIZE), width, 0, (.55, .60, -.62), (1, .93, .82) if ON else (.62, .74, 1), "#4a62b4" if ON else "#28386e")
    bpy.context.scene.world.node_tree.nodes["Background"].inputs[1].default_value = .85 if ON else .55
    bpy.data.lights["sun"].energy = 3.4 if ON else 1.5
    cam = bpy.context.scene.camera
    a = D(tilt)
    cam.location, cam.rotation_euler = (0, -60 * math.cos(a), up + 60 * math.sin(a)), (math.pi / 2 - a, 0, 0)
    area((-5, 5, 5), (0, 0, 0), 5, 700 if ON else 420, "#7fa8ff")
    if ON:
        area((3, -6, 1), (0, 0, 0), 4, 220, "#ffd9a0")


def lamp(name, color, strength=5.0, dead="#1a2138"):
    """Glass that shines when the place is awake and is only glass when it is not."""
    return glow(name, color, strength) if ON else metal(name, dead, .12, .3)


def spill(loc, color, energy, size=.3):
    """The light a lamp throws on what it has around."""
    if not ON:
        return
    l = bpy.data.lights.new("spill", "POINT")
    l.energy, l.color, l.shadow_soft_size = energy, rgb(color)[:3], size
    o = bpy.data.objects.new("spill", l)
    bpy.context.collection.objects.link(o)
    o.location = loc


shell = lambda: metal("shell", "#c3cce0", .34, .75, .10, 5)
steel = lambda: metal("steel", "#48577f", .42, .9, .10, 6)
dark = lambda: metal("dark", "#1b2340", .5, .85, .08, 6)
gold = lambda: metal("gold", "#d9a243", .30, 1, .08, 5)


def cog(r0, r1, teeth, z0, z1, mat, hole=0):
    pts = []
    for i in range(teeth):
        a = TAU * i / teeth
        for q, r in ((-.27, r0), (-.17, r1), (.17, r1), (.27, r0)):
            pts.append((math.cos(a + q * TAU / teeth) * r, math.sin(a + q * TAU / teeth) * r))
    return prism(pts, z0, z1, mat, .02)


def deck(R, lights="#ffd166", teeth=22, seed=1):
    """What every place stands on: a gear of the old station, still holding a handful of its cables."""
    s, d, g, h = steel(), dark(), gold(), shell()
    cog(R, R * 1.09, teeth, -.24, .0, s)
    cyl(R * .97, .10, (0, 0, .03), mat=h, n=96, bevel=.02)
    torus(R * .97, .045, (0, 0, .08), mat=g, n=120)
    cyl(R * .86, .06, (0, 0, .09), mat=d, n=96)
    for i in range(teeth):
        a = TAU * (i + .5) / teeth
        ball(.045, (math.cos(a) * R * .915, math.sin(a) * R * .915, .10), lamp("rim", lights, 5), seg=12)
    # below, the machine narrows until it is only cables
    z, r = -.24, R * .82
    for k in range(5):
        h_ = (.30, .22, .34, .20, .30)[k]
        cyl(r, h_, (0, 0, z - h_ / 2), mat=(d, s, d, g, s)[k], n=48, bevel=.03, r2=None)
        if k in (0, 2):
            for i in range(14):
                a = TAU * i / 14
                box((.10, .05, h_ * .5), (math.cos(a) * r, math.sin(a) * r, z - h_ / 2), (0, 0, a + math.pi / 2), lamp("port", "#7fe3ff", 3.2))
        z -= h_
        r *= (.80, .84, .70, .78, .5)[k]
    q = random.Random(seed)
    for i in range(9):
        a, k = q.uniform(0, TAU), q.uniform(.5, 1.25)
        x, y = math.cos(a) * r * 1.4, math.sin(a) * r * 1.4
        tube([(x, y, z + .3), (x * 1.3, y * 1.3, z - k * .4), (x * (1.5 + q.random()), y * 1.5, z - k)], .026, d if i % 3 else g)
    ball(r * .8, (0, 0, z), lamp("root", lights, 4), seg=24)
    spill((0, -.5, z - .3), lights, 14)


def rail(R, z=.14, n=40, gap=()):
    g = gold()
    for i in range(n):
        a = TAU * i / n
        if any(abs((a - b + math.pi) % TAU - math.pi) < w for b, w in gap):
            continue
        cyl(.012, .16, (math.cos(a) * R, math.sin(a) * R, z + .08), mat=g, n=6)


def windows(r, z, n, h, w, mat, a0=0, a1=TAU):
    for i in range(n):
        a = a0 + (a1 - a0) * (i + .5) / n
        box((w, .03, h), (math.cos(a) * r, math.sin(a) * r, z), (0, 0, a + math.pi / 2), mat, .008)


def reactor():
    """The heart. Everything else hangs from it."""
    look(7.6, 22, .55)
    s, d, g, h = steel(), dark(), gold(), shell()
    deck(2.35, "#ffd166", 30, 3)
    for k, (r, z) in enumerate(((1.55, .22), (1.25, .40), (.98, .60))):
        cyl(r, .20, (0, 0, z), mat=(h, s, h)[k], n=72, bevel=.03)
        torus(r, .03, (0, 0, z + .10), mat=g, n=96)
        windows(r + .005, z, 30 - k * 6, .07, .10, lamp("win", "#ffe2a0", 5))
    core = (0, 0, 2.05)
    if ON:
        star(.84, [(.30, "#ff8a1f"), (.46, "#ffc23d"), (.60, "#ffe89a"), (.74, "#fffbe6")], 2.6, "#ff9d2f", core)
    else:
        ball(.84, core, metal("asleep", "#1c2038", .35, .4, .2, 4), seg=64)
        ball(.10, (core[0] + .22, core[1] - .84, core[2] - .10), glow("ember", "#ff8a3c", 5))
        ball(.05, (core[0] - .10, core[1] - .85, core[2] + .14), glow("spark", "#ffb45c", 5))
    for i in range(6):
        a = TAU * i / 6 + .3
        pts = [(math.cos(a) * 1.06 * math.sin(D(q)), math.sin(a) * 1.06 * math.sin(D(q)), core[2] - 1.06 * math.cos(D(q))) for q in range(14, 167, 6)]
        tube(pts, .055, s if i % 2 else g)
    for i in range(3):
        a = TAU * i / 3 + .8
        tube([(math.cos(a) * .9, math.sin(a) * .9, .68), (math.cos(a) * .72, math.sin(a) * .72, 1.0), (math.cos(a) * .30, math.sin(a) * .30, 1.16)], .09, s)
    # the two great rings that once fed the whole sky
    for R, tilt, mat, teeth in ((1.62, (D(74), D(12), 0), g, 0), (2.02, (D(66), D(-24), 0), h, 34)):
        torus(R, .07 if not teeth else .055, core, tilt, mat, 140)
        torus(R, .022, core, tilt, lamp("ring", "#7fe3ff" if teeth else "#ffe08a", 6), 140)
        e = Euler(tilt)
        for i in range(teeth):
            p = Vector((math.cos(TAU * i / teeth), math.sin(TAU * i / teeth), 0)) * (R + .06)
            p.rotate(e)
            q = Euler((0, 0, TAU * i / teeth)).to_quaternion()
            o = box((.13, .09, .10), (0, 0, 0), (0, 0, 0), s, .015)
            o.location = Vector(core) + p
            o.rotation_mode = "QUATERNION"
            o.rotation_quaternion = e.to_quaternion() @ q
    cyl(.10, .8, (0, 0, 3.25), mat=s, n=16)
    ball(.12, (0, 0, 3.70), lamp("tip", "#ffffff", 8), seg=20)
    rail(2.12)
    spill((0, -1.6, 2.2), "#ffc94d", 260, .8)
    spill((0, 0, .95), "#ffb84d", 60)


def hangar():
    """A half dome with its mouth open, and what came back parked inside."""
    look(6.2, 24, .25)
    s, d, g, h = steel(), dark(), gold(), shell()
    deck(2.35, "#ffb84d", 26, 5)
    v, f, R, nu, nv = [], [], 1.72, 48, 16
    for r in (R, R - .14):
        for j in range(nv + 1):
            for i in range(nu + 1):
                a, b = D(-52) + D(284) * i / nu, math.pi / 2 * j / nv
                v.append((math.cos(a) * r * math.cos(b), math.sin(a) * r * math.cos(b), .1 + r * .92 * math.sin(b)))
    m = (nu + 1) * (nv + 1)
    for j in range(nv):
        for i in range(nu):
            k = j * (nu + 1) + i
            f += [(k, k + 1, k + nu + 2, k + nu + 1), (m + k, m + k + nu + 1, m + k + nu + 2, m + k + 1)]
    for j in range(nv):
        for i in (0, nu):
            k = j * (nu + 1) + i
            f.append((k, k + nu + 1, m + k + nu + 1, m + k))
    mesh("dome", v, f, h, True)
    for b in (.16, .50, .84):
        r = R * math.cos(math.pi / 2 * b) + .02
        tube([(math.cos(a) * r, math.sin(a) * r, .1 + R * .92 * math.sin(math.pi / 2 * b)) for a in [D(-52 + 284 * i / 60) for i in range(61)]], .032, g if b == .5 else s)
    for i in range(9):
        a = D(-52 + 284 * i / 8)
        tube([(math.cos(a) * (R + .03) * math.cos(D(q)), math.sin(a) * (R + .03) * math.cos(D(q)), .1 + (R + .03) * .92 * math.sin(D(q))) for q in range(0, 91, 9)], .04, s)
    arch = [(math.cos(a) * R * 1.0 * 1, -.0, 0) for a in (0,)]
    for a in (D(-52), D(232)):
        x, y = math.cos(a) * R, math.sin(a) * R
        box((.26, .26, .62), (x, y, .42), (0, 0, a), s, .04)
        ball(.075, (x, y, .80), lamp("post", "#ff9d3c", 9), seg=16)
    windows(1.40, 1.06, 14, .11, .17, lamp("win", "#ffd98f", 5), D(-36), D(216))
    # the pod that made it back
    ball(.42, (0, .10, .62), h, (1, 1, .92), 48)
    ball(.30, (0, -.17, .64), metal("visor", "#0a1124", .08, .2), (1, .7, .82), 40)
    for x in (-.11, .11):
        ball(.052, (x, -.385, .66), lamp("eye", "#ffd23c", 7, "#3a3018"), (1, .4, 1.5), 16)
    cyl(.04, .16, (0, .10, 1.06), mat=s, n=10)
    ball(.085, (0, .10, 1.18), lamp("bulb", "#ffd23c", 7, "#4a3b18"), seg=16)
    cyl(.62, .08, (0, .10, .16), mat=g, n=40, bevel=.02)
    for i in range(6):
        for x in (-.42, .42):
            box((.06, .16, .02), (x, -.62 - i * .26, .125), (0, 0, 0), lamp("strip", "#ffd166", 8), .004)
    spill((0, .3, 1.35), "#ffc270", 150, .5)
    spill((0, -.9, .9), "#ffb050", 26)
    rail(2.12, gap=((-math.pi / 2, .42),))


def tactics():
    """A round of steps, and over it the shape the swarm will take."""
    look(6.2, 26, .15)
    s, d, g, h = steel(), dark(), gold(), shell()
    deck(2.35, "#7fe3ff", 24, 8)
    for k in range(4):
        r = 1.95 - k * .27
        v, f, n = [], [], 60
        z = .12 + (3 - k) * .17
        for i in range(n + 1):
            a = D(-20) + D(220) * i / n
            c, q = math.cos(a), math.sin(a)
            v += [(c * r, q * r, .1), (c * r, q * r, z), (c * (r - .25), q * (r - .25), z), (c * (r - .25), q * (r - .25), .1)]
        for i in range(n):
            for j in range(4):
                a, b = i * 4 + j, i * 4 + (j + 1) % 4
                f.append((a, a + 4, b + 4, b))
        f += [(0, 1, 2, 3), (n * 4 + 3, n * 4 + 2, n * 4 + 1, n * 4)]
        mesh("step", v, f, h if k % 2 else s)
        tube([(math.cos(a) * (r - .25), math.sin(a) * (r - .25), z + .012) for a in [D(-20 + 220 * i / 60) for i in range(61)]], .017, lamp("edge", "#66d9ff", 4))
    cyl(.66, .34, (0, -.15, .26), mat=d, n=6, bevel=.03)
    cyl(.56, .05, (0, -.15, .45), mat=lamp("table", "#3fb8ff", 2.6), n=6)
    torus(.68, .03, (0, -.15, .43), mat=g, n=6)
    nodes = [(0, 2.25), (-.42, 1.75), (.42, 1.75), (-.84, 1.25), (0, 1.25), (.84, 1.25)]
    tones = ("#ff7a45", "#46c8ff", "#ffd23c", "#d06bff", "#ffffff", "#7dff8a")
    line = glow("line", "#8fe6ff", 3.0) if ON else metal("line", "#2b3a63", .3, .5)
    for a, b in ((0, 1), (0, 2), (1, 3), (1, 4), (2, 4), (2, 5), (1, 2), (3, 4), (4, 5)):
        tube([(nodes[a][0], -.15, nodes[a][1]), (nodes[b][0], -.15, nodes[b][1])], .014, line)
    for (x, z), tone in zip(nodes, tones):
        ball(.14, (x, -.15, z), lamp(f"node{tone}", tone, 3.6), seg=28)
        torus(.20, .022, (x, -.15, z), (D(90), 0, 0), g, 32)
        spill((x, -.5, z), tone, 7)
    for a in (-22, 202):
        x, y = math.cos(D(a)) * 1.85, math.sin(D(a)) * 1.85
        tube([(x, y, .1), (x * 1.04, y, 1.5), (x * .82, y, 2.3)], .06, s)
        ball(.10, (x * .82, y, 2.32), lamp("beam", "#7fe3ff", 9), seg=16)
    spill((0, -.6, .9), "#5fd0ff", 70)


def codex():
    """What is known, standing in crystal."""
    look(6.2, 24, .55)
    s, d, g, h = steel(), dark(), gold(), shell()
    deck(2.35, "#c89bff", 24, 11)
    cyl(1.0, .30, (0, 0, .25), mat=h, n=9, bevel=.03)
    cyl(.72, .26, (0, 0, .50), mat=s, n=9, bevel=.03)
    torus(1.0, .035, (0, 0, .40), mat=g, n=9)
    violet = gem("mind", "#7a3df0", "#d3a6ff", .55 if ON else .02, .10, .15)
    shard(Vector((0, 0, .55)), Vector((0, 0, 1)), .42, 2.55, violet, 6)
    for a, l, t, r in ((.6, 1.3, .30, .20), (2.3, 1.6, .22, .22), (4.1, 1.15, .36, .18), (5.3, 1.45, .28, .20)):
        shard(Vector((math.cos(a) * .34, math.sin(a) * .34, .52)), Vector((math.cos(a) * t, math.sin(a) * t, 1)).normalized(), r, l, violet, 6)
    tones = ("#ff7a45", "#46c8ff", "#9fb7ff", "#ffd23c", "#d06bff", "#7dff8a", "#ff5a5a", "#5ff0d8", "#ff8ad8")
    for i, tone in enumerate(tones):
        a = TAU * i / 9 + .17
        x, y, H_ = math.cos(a) * 1.58, math.sin(a) * 1.58, 1.0 + .28 * (math.sin(a) + 1)
        box((.42, .11, H_), (x, y, .1 + H_ / 2), (0, 0, a + math.pi / 2), h, .03)
        box((.46, .15, .08), (x, y, .13 + H_), (0, 0, a + math.pi / 2), g, .02)
        for side in (1, -1):
            box((.24, .012, H_ * .62), (x + math.cos(a) * .058 * side, y + math.sin(a) * .058 * side, .1 + H_ * .52), (0, 0, a + math.pi / 2), lamp(f"page{i}", tone, 3.0), .004)
        spill((x * .84, y * .84, .8), tone, 5)
    torus(.92, .03, (0, 0, 2.15), (D(16), D(8), 0), g, 90)
    torus(1.12, .022, (0, 0, 2.15), (D(-14), D(20), 0), lamp("halo", "#d9b8ff", 5), 90)
    spill((0, -1.2, 1.7), "#b98aff", 120, .5)


def engine():
    """Wheels that move wheels. Someone has to keep all this running."""
    look(6.2, 24, .35)
    s, d, g, h = steel(), dark(), gold(), shell()
    deck(2.35, "#7dffb0", 24, 14)

    def wheel(R, teeth, at, mat, spokes, phase=0.0, tone="#7dffb0"):
        before = set(bpy.data.objects)
        ring = []
        for i in range(teeth):
            a = TAU * (i + phase) / teeth
            for q, r in ((-.27, R), (-.16, R * 1.13), (.16, R * 1.13), (.27, R)):
                ring.append((math.cos(a + q * TAU / teeth) * r, math.sin(a + q * TAU / teeth) * r))
        n = len(ring)
        inner = [(x * .74 * R / math.hypot(x, y), y * .74 * R / math.hypot(x, y)) for x, y in ring]
        v = [(x, y, z) for z in (-.13, .13) for x, y in ring] + [(x, y, z) for z in (-.13, .13) for x, y in inner]
        f = []
        for i in range(n):
            j = (i + 1) % n
            f += [(i, j, n + j, n + i), (2 * n + j, 2 * n + i, 3 * n + i, 3 * n + j), (n + i, n + j, 3 * n + j, 3 * n + i), (j, i, 2 * n + i, 2 * n + j)]
        add_bevel(mesh("wheel", v, f, mat), .015)
        for i in range(spokes):
            a = TAU * i / spokes
            box((R * .74, .13 * R, .14), (math.cos(a) * R * .40, math.sin(a) * R * .40, 0), (0, 0, a), mat, .02)
        cyl(R * .24, .40, mat=d, n=32, bevel=.02)
        cyl(R * .15, .43, mat=lamp("hub", tone, 5), n=28)
        torus(R * .80, .02, (0, 0, .135), mat=lamp("track", tone, 4), n=80)
        root = bpy.data.objects.new("wheel", None)
        bpy.context.collection.objects.link(root)
        for o in [o for o in bpy.data.objects if o not in before and o != root]:
            o.parent = root
        root.location, root.rotation_euler = at, (D(90), 0, 0)
    wheel(1.12, 20, (-.52, .25, 1.50), g, 5)
    wheel(.62, 11, (1.16, .25, 1.10), h, 4, .5, "#ffd166")
    wheel(.46, 8, (.72, .25, 2.32), s, 4, .15, "#7fe3ff")
    for x, z in ((-.52, 1.50), (1.16, 1.10), (.72, 2.32)):
        for k in (-.2, .2):
            tube([(x + k * 1.6, .62, .1), (x, .62, z)], .07, s)
    for i, x in enumerate((-1.6, -1.18, 1.78)):
        y = -.55 if i < 2 else -.25
        cyl(.17, .72, (x, y, .46), mat=h, n=28, bevel=.02)
        cyl(.075, .52, (x, y, 1.02 + .14 * i), mat=g, n=20)
        torus(.17, .024, (x, y, .60), mat=lamp("seal", "#7dffb0", 5), n=32)
    cyl(.36, 1.25, (.42, -.95, .40), (0, D(90), 0), s, 40, .03)
    for x in (-.02, .30, .62, .94):
        torus(.37, .035, (x, -.95, .40), (0, D(90), 0), g, 40)
    cyl(.27, .04, (1.07, -.95, .40), (0, D(90), 0), lamp("mouth", "#7dffb0", 6), 32)
    spill((.1, -1.4, 1.5), "#8dffc0", 80, .5)
    spill((-.5, -.5, 1.5), "#ffd98f", 24)


def tower():
    """The one that sees everyone arrive."""
    look(6.6, 22, .85)
    s, d, g, h = steel(), dark(), gold(), shell()
    deck(2.35, "#ff8a9a", 24, 17)
    cyl(.72, .5, (0, 0, .34), mat=s, n=8, bevel=.03, r2=.50)
    cyl(.40, 1.9, (0, 0, 1.45), mat=h, n=8, bevel=.02, r2=.27)
    for z in (.95, 1.45, 1.95):
        torus(.40 - (z - .5) * .066, .028, (0, 0, z), mat=g, n=8)
    for i in range(4):
        a = TAU * i / 4 + D(45)
        tube([(math.cos(a) * 1.05, math.sin(a) * 1.05, .1), (math.cos(a) * .34, math.sin(a) * .34, 1.75)], .045, s)
    cyl(.42, .28, (0, 0, 2.50), mat=s, n=24, bevel=.02, r2=.80)
    cyl(.78, .36, (0, 0, 2.82), mat=lamp("cabin", "#ffb3bd", 2.6, "#16203c"), n=24, r2=.88)
    for i in range(12):
        a = TAU * i / 12
        tube([(math.cos(a) * .79, math.sin(a) * .79, 2.64), (math.cos(a) * .89, math.sin(a) * .89, 3.0)], .022, h)
    cyl(.94, .12, (0, 0, 3.06), mat=h, n=32, bevel=.03)
    torus(.94, .028, (0, 0, 3.06), mat=g, n=60)
    cyl(.55, .14, (0, 0, 3.18), mat=s, n=24, r2=.30)
    cyl(.03, .7, (-.16, 0, 3.55), mat=s, n=10)
    ball(.075, (-.16, 0, 3.92), lamp("beacon", "#ff4d5e", 12), seg=16)
    # the ear
    v, f, n, k = [], [], 40, 8
    for j in range(k + 1):
        for i in range(n):
            r = .92 * j / k
            v.append((math.cos(TAU * i / n) * r, math.sin(TAU * i / n) * r, .42 * (j / k) ** 2))
    for j in range(k):
        for i in range(n):
            f.append((j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i))
    dish = mesh("dish", v, f, h, True)
    q = dish.modifiers.new("thick", "SOLIDIFY")
    q.thickness = .035
    dish.location, dish.rotation_euler = (1.45, -.55, 1.18), (D(52), 0, D(-34))
    tip = Vector((0, 0, .78))
    tip.rotate(Euler((D(52), 0, D(-34))))
    tip += Vector((1.45, -.55, 1.18))
    for a in (0, 2.1, 4.2):
        p = Vector((math.cos(a) * .8, math.sin(a) * .8, .32))
        p.rotate(Euler((D(52), 0, D(-34))))
        tube([tuple(p + Vector((1.45, -.55, 1.18))), tuple(tip)], .016, g)
    ball(.07, tuple(tip), lamp("ear", "#ff8a9a", 10), seg=14)
    tube([(1.45, -.45, .1), (1.45, -.45, 1.15)], .085, s)
    for i, (x, y) in enumerate(((-1.45, -.8), (-1.0, -1.3), (-1.7, -.1))):
        box((.42, .34, .3 + i * .12), (x, y, .25 + i * .06), (0, 0, .5), h, .03)
        box((.30, .012, .10), (x + .16 * math.sin(.5), y - .172, .27 + i * .06), (0, 0, .5), lamp("desk", "#ffd98f", 5))
    spill((0, -1.3, 2.9), "#ffb3bd", 90, .4)
    spill((1.2, -1.2, 1.4), "#ff9aa8", 16)


def observatory():
    """A dome open to the rest of the universe."""
    look(6.2, 24, .35)
    s, d, g, h = steel(), dark(), gold(), shell()
    deck(2.35, "#8fb4ff", 24, 21)
    cyl(1.42, .62, (0, .1, .40), mat=h, n=16, bevel=.03)
    windows(1.40, .42, 16, .26, .22, lamp("win", "#ffe2a0", 4.5))
    torus(1.42, .05, (0, .1, .72), mat=g, n=96)
    v, f, R, nu, nv, slit = [], [], 1.36, 64, 18, D(17)
    turn = D(-62)
    for r in (R, R - .08):
        for j in range(nv + 1):
            for i in range(nu + 1):
                b = math.pi / 2 * j / nv
                a = turn + slit + (TAU - 2 * slit) * i / nu
                v.append((math.cos(a) * r * math.cos(b), .1 + math.sin(a) * r * math.cos(b), .74 + r * math.sin(b)))
    m = (nu + 1) * (nv + 1)
    for j in range(nv):
        for i in range(nu):
            k = j * (nu + 1) + i
            f += [(k, k + 1, k + nu + 2, k + nu + 1), (m + k, m + k + nu + 1, m + k + nu + 2, m + k + 1)]
        for i in (0, nu):
            k = j * (nu + 1) + i
            f.append((k, k + nu + 1, m + k + nu + 1, m + k))
    mesh("dome", v, f, metal("blue", "#6d86c4", .3, .85, .08, 5), True)
    for i in range(7):
        a = turn + slit + (TAU - 2 * slit) * i / 6
        tube([(math.cos(a) * (R + .015) * math.cos(D(q)), .1 + math.sin(a) * (R + .015) * math.cos(D(q)), .74 + (R + .015) * math.sin(D(q))) for q in range(0, 88, 8)], .03 if 0 < i < 6 else .05, h if 0 < i < 6 else g)
    # the telescope looks out through the opening
    way = Vector((math.cos(turn) * math.cos(D(40)), math.sin(turn) * math.cos(D(40)), math.sin(D(40))))
    q = way.to_track_quat("Z", "Y").to_euler()
    base = Vector((0, .1, 1.12))
    for a, b, r, mat in ((-.3, .95, .25, h), (.95, 1.62, .32, s), (1.62, 1.72, .36, g)):
        cyl(r, b - a, tuple(base + way * (a + b) / 2), tuple(q), mat, 36, .015)
    cyl(.28, .03, tuple(base + way * 1.74), tuple(q), lamp("lens", "#9fd0ff", 7), 36)
    for i, (r, a, size, tone) in enumerate(((1.88, D(196), .17, "#ffb86b"), (1.92, D(232), .11, "#7fe3ff"), (1.86, D(-20), .14, "#c89bff"))):
        x, y = math.cos(a) * r, math.sin(a) * r
        tube([(x, y, .1), (x, y, .52 + i * .12)], .022, g)
        ball(size, (x, y, .60 + i * .12 + size), lamp(f"globe{i}", tone, 2.2), seg=28)
        torus(size * 1.6, .012, (x, y, .60 + i * .12 + size), (D(20), D(15), 0), g, 40)
    spill((0, .1, 1.5), "#ffe0a8", 60, .4)
    spill(tuple(base + way * 2.3), "#9fd0ff", 22)


globals()[{"reactor": "reactor", "hangar": "hangar", "tactics": "tactics", "codex": "codex", "engine": "engine", "tower": "tower", "observatory": "observatory"}[WHAT]]()
render(f"{OUT}/nexus_{WHAT}_{'on' if ON else 'off'}.png")
