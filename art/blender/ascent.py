"""ES-24B: what is left behind on the way up. Bodies seen whole, one per picture.

usage: ascent.py OUT gate|citadel|garden|crystal|rocks|wheel|furnace|city|captured [SIZE] [SAMPLES]
ASTERIA: islands that never fell. FERRUM: the pieces of its foundry. rocks: loose stone for any sky.
`pack_ascent.py` turns them into the files the game loads.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
OUT, WHAT = sys.argv[1], sys.argv[2]
SIZE = int(sys.argv[3]) if len(sys.argv) > 3 else 640
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 40
from orbital import *  # noqa
from celestial import shard  # noqa
from mathutils import noise
rng = random.Random({"gate": 5, "citadel": 11, "garden": 23, "crystal": 31}.get(WHAT, 29))


def look(width, tilt=16, sun=(.62, .62, -.55), color=(1, .95, .86), sky="#5a78c8", strength=.75, energy=3.6):
    """From slightly above: whoever climbs sees the top of what stays below."""
    setup(SAMPLES, (SIZE, SIZE), width, 0, sun, color, sky)
    bpy.context.scene.world.node_tree.nodes["Background"].inputs[1].default_value = strength
    bpy.data.lights["sun"].energy = energy
    cam = bpy.context.scene.camera
    a = math.radians(tilt)
    cam.location, cam.rotation_euler = (0, -60 * math.cos(a), 60 * math.sin(a)), (math.pi / 2 - a, 0, 0)


def island(R, depth, at=(0, 0, 0), seed=0.0, green=True):
    """Stone torn from a world, with its meadow still on top."""
    stone = ramped(f"stone{seed}", [(.30, "#2c3050"), (.48, "#5a5f86"), (.62, "#9590ac"), (.75, "#cdbfb4")], .9, (1, 1, 2.6), 1.6, .7, detail=12)
    grass = ramped(f"grass{seed}", [(.34, "#1b5a56"), (.52, "#3a9a78"), (.68, "#9ccf86")], 2.6, bump=.4)
    n, rings, v, f = 110, 46, [], []

    def reach(a, t):
        p = Vector((math.cos(a) * 1.4, math.sin(a) * 1.4, t * 2.2 + seed * 7))
        rough = noise.fractal(p * 1.5, .9, 2.1, 5) * .30 + noise.noise(p * .8) * .28
        ledge = .06 * math.sin(t * 19 + noise.noise(p) * 5)
        return R * max(.02, (1 - t) ** .72 * (1 + rough * (.35 + t) + ledge * (1 - t)))
    for k in range(rings):
        t = k / (rings - 1)
        for i in range(n):
            a = TAU * i / n
            r = reach(a, t)
            v.append((math.cos(a) * r, math.sin(a) * r, -depth * t ** .92 + noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, seed))) * .16 * R * (1 - t)))
    for k in range(rings - 1):
        for i in range(n):
            j = (i + 1) % n
            f.append((k * n + i, (k + 1) * n + i, (k + 1) * n + j, k * n + j))
    mesh("stone", v, f, stone, True)
    v, f = [], []
    for k in range(18):
        q = k / 17
        for i in range(n):
            a = TAU * i / n
            r = reach(a, 0) * (1.045 - q)
            edge = noise.noise(Vector((math.cos(a) * 2, math.sin(a) * 2, seed))) * .16 * R
            bump = noise.fractal(Vector((math.cos(a) * r * .8, math.sin(a) * r * .8, seed)), 1, 2, 4) * .12 * R
            v.append((math.cos(a) * r, math.sin(a) * r, edge * (1 - q) + math.sin(min(1, q * 1.7) * math.pi / 2) * .17 * R + bump * min(1, q * 3) - (.10 * R if k == 0 else 0)))
    for k in range(17):
        for i in range(n):
            j = (i + 1) % n
            f.append((k * n + i, k * n + j, (k + 1) * n + j, (k + 1) * n + i))
    mesh("meadow", v, f, grass if green else stone, True)
    for o in [o for o in bpy.context.collection.objects if o.name.startswith(("stone", "meadow")) and o.parent is None and tuple(o.location) == (0, 0, 0)]:
        o.location = at


def torrent(seed):
    """Threads of water: bright where they run, nothing between them, and they thin out going down."""
    m = bpy.data.materials.new("water")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    fade, uv, mp, n, r, k, e, t, x, o = (N(q) for q in ("ShaderNodeVertexColor", "ShaderNodeTexCoord", "ShaderNodeMapping", "ShaderNodeTexNoise", "ShaderNodeMapRange",
                                                      "ShaderNodeMath", "ShaderNodeEmission", "ShaderNodeBsdfTransparent", "ShaderNodeMixShader", "ShaderNodeOutputMaterial"))
    fade.layer_name = "fade"
    mp.inputs["Scale"].default_value, mp.inputs["Location"].default_value = (11, 1, .55), (seed, 0, seed)
    n.inputs["Scale"].default_value, n.inputs["Detail"].default_value = 1.6, 6
    r.inputs["From Min"].default_value, r.inputs["From Max"].default_value = .40, .62
    k.operation = "MULTIPLY"
    e.inputs[0].default_value, e.inputs[1].default_value = rgb("#cfefff"), 1.0
    L(uv.outputs["Object"], mp.inputs[0]); L(mp.outputs[0], n.inputs["Vector"]); L(n.outputs[0], r.inputs["Value"])
    L(r.outputs[0], k.inputs[0]); L(fade.outputs["Color"], k.inputs[1]); L(k.outputs[0], x.inputs[0])
    L(t.outputs[0], x.inputs[1]); L(e.outputs[0], x.inputs[2]); L(x.outputs[0], o.inputs[0])
    return m


def fall(x, y, z, width, length, seed=0):
    """Water that leaves the island and becomes light before it ends."""
    n, across, v, f, shade = 44, 7, [], [], []
    for i in range(n):
        t = i / (n - 1)
        w = width * (.8 + .5 * t)
        out = -.40 * math.sin(min(1, t * 3) * math.pi / 2)
        for j in range(across):
            q = j / (across - 1)
            v.append((x + (q - .5) * w + .05 * math.sin(t * 7 + seed), y + out, z + .10 * (1 - min(1, t * 8)) - t * length))
            shade.append((1 - t) ** .8 * math.sin(math.pi * (.08 + .84 * q)) ** .7)
    for i in range(n - 1):
        for j in range(across - 1):
            f.append((i * across + j, i * across + j + 1, (i + 1) * across + j + 1, (i + 1) * across + j))
    o = mesh("fall", v, f, torrent(seed), True)
    layer = o.data.color_attributes.new("fade", "FLOAT_COLOR", "POINT")
    for i, q in enumerate(shade):
        layer.data[i].color = (q, q, q, 1)


def trees(places, k=1.0):
    leaf = [ramped(f"leaf{i}", [(.36, a), (.6, b)], 5, bump=.8) for i, (a, b) in enumerate((("#17513f", "#4fb06a"), ("#24606a", "#66c7a2"), ("#6a3f8f", "#d08ae0")))]
    bark = metal("bark", "#4a3a3a", .9, 0)
    for x, y, z in places:
        h = rng.uniform(.28, .5) * k
        cyl(.035 * k, h, (x, y, z + h / 2), mat=bark, n=8)
        for _ in range(6):
            r = rng.uniform(.13, .26) * k
            put(rock(r, (x + rng.gauss(0, .12) * k, y + rng.gauss(0, .12) * k, z + h + rng.uniform(0, .22) * k), None, rng, (1, 1, .8), 3), rng.choice(leaf[:2] * 3 + leaf[2:]), True)


def marble():
    return metal("marble", "#e9ecf6", .32, .1, .06, 3), metal("gold", "#dca544", .28, 1, .05, 4), glow("line", "#66e6ff", 2.0)


def spire(x, y, z, r, h, white, gold, line):
    """A tower of ASTERIA: pale, tall and lit along its edges."""
    cyl(r, h, (x, y, z + h / 2), (0, 0, rng.random()), white, 8, .02, r * .42)
    cyl(r * .43, h * .34, (x, y, z + h * 1.17), (0, 0, 0), white, 8, 0, .012)
    for q in (.16, .52, .86):
        w = r * (1 - .58 * q)
        torus(w * 1.06, .028, (x, y, z + h * q), mat=gold, n=36)
    for a in (-2.2, -1.57, -.94):
        lo, hi = r * .97, r * .5
        tube([(x + math.cos(a) * lo, y + math.sin(a) * lo, z + .08), (x + math.cos(a) * hi, y + math.sin(a) * hi, z + h * .86)], .018, line)


if WHAT == "gate":
    look(8.2)
    white, gold, line = marble()
    island(2.7, 3.2, (0, 0, -.55), 1.3)
    ring = (math.pi / 2, 0, 0)
    torus(2.02, .25, (0, 0, 1.55), ring, white, 96)
    torus(2.02, .10, (0, -.21, 1.55), ring, gold, 96)
    torus(1.74, .055, (0, -.05, 1.55), ring, line, 96)
    for i in range(12):
        a = TAU * i / 12
        box((.36, .62, .30), (math.cos(a) * 2.04, 0, 1.55 + math.sin(a) * 2.04), (0, -a, 0), gold if i % 3 else white, .05)
    for s in (-1, 1):
        spire(s * 2.15, .3, -.3, .30, 1.8, white, gold, line)
    fall(-.9, -2.35, -.42, .42, 2.9, 1)
    fall(1.25, -2.2, -.46, .26, 2.3, 4)
    trees([(-1.9, -.9, -.2), (-1.35, -1.5, -.25), (1.7, -1.15, -.22), (2.1, -.5, -.25), (.35, -1.85, -.3)])
elif WHAT == "citadel":
    look(8.2)
    white, gold, line = marble()
    island(2.45, 3.0, (0, 0, -.9), 4.1)
    for x, y, r, h in ((0, .1, .55, 3.5), (-.85, -.2, .40, 2.3), (.9, -.1, .42, 2.6), (-1.55, .2, .30, 1.5), (1.6, .25, .30, 1.7), (.35, -.95, .28, 1.35), (-.55, -1.05, .24, 1.0)):
        spire(x, y, -.6, r, h, white, gold, line)
    torus(1.9, .07, (0, 0, 1.35), (.12, .08, 0), white, 96)
    torus(1.9, .028, (0, 0, 1.44), (.12, .08, 0), line, 96)
    torus(1.25, .05, (0, 0, 2.25), (-.1, .1, 0), gold, 96)
    fall(.2, -2.25, -.85, .5, 2.7, 2)
    trees([(-1.8, -.9, -.6), (1.75, -.95, -.62), (1.2, -1.5, -.66), (-1.2, -1.5, -.66)], .85)
elif WHAT == "garden":
    look(8.2)
    white, gold, line = marble()
    island(2.9, 2.5, (0, 0, .15), 7.7)
    for s in (-1, 1):
        tube([(s * .95, .2, .55), (s * .95, .2, 1.5), (s * .62, .2, 2.05), (0, .2, 2.28)], .13, white)
        tube([(s * .95, .05, .55), (s * .95, .05, 1.5), (s * .62, .05, 2.05), (0, .05, 2.28)], .025, line)
    ball(.17, (0, .15, 2.42), gold)
    fall(-1.5, -2.35, .2, .5, 3.4, 3)
    fall(.55, -2.75, .22, .7, 3.7, 6)
    trees([(rng.uniform(-2.3, 2.3), rng.uniform(-1.7, .9), .55) for _ in range(17)], 1.15)
elif WHAT == "crystal":
    look(8.2)
    island(1.9, 3.0, (0, 0, -.5), 11.3, False)
    ice = metal("ice", "#58c9ff", .1, .1)
    b = ice.node_tree.nodes["Principled BSDF"]
    b.inputs["Emission Color"].default_value, b.inputs["Emission Strength"].default_value = rgb("#2f9dff"), .85
    for i in range(17):
        a, q = rng.random() * TAU, rng.random() ** .7
        d = Vector((math.cos(a) * q * .8, math.sin(a) * q * .8, 1)).normalized()
        shard((math.cos(a) * q * 1.3, math.sin(a) * q * 1.2, .35 + (1 - q) * .8), d, .16 + (1 - q) * .28, 1.1 + (1 - q) * 2.5, ice)
    for i in range(9):
        a = TAU * i / 9
        rock(.13 + rng.random() * .16, (math.cos(a) * 2.9, math.sin(a) * 1.2, .5 + math.sin(a * 2) * .5), ramped(f"loose{i}", [(.35, "#3a4068"), (.65, "#9a94b4")], 1.4, bump=.6), rng)
elif WHAT == "rocks":
    look(9.0, 0, (.55, .5, -.62), (1, .96, .9), "#41507f", .8, 3.8)
    plain = [ramped(f"plain{i}", [(.32, a), (.52, b), (.70, c)], 1.0 + i * .3, bump=.9, detail=13) for i, (a, b, c) in enumerate((("#23273a", "#5b6078", "#a7a8b6"), ("#2a2433", "#6a5c6c", "#b8a7a4"), ("#1e2836", "#4c6072", "#9fb4bd")))]
    hot = cracked("hot", [(.34, "#1f1a22"), (.52, "#43343a"), (.68, "#7c6466")], "#ff6a1c", .85, .05, 1.5)
    for i in range(9):
        x, z = (i % 3 - 1) * 3, (1 - i // 3) * 3
        rock(1.22, (x, 0, z), hot if i >= 6 else plain[i % 3], rng, (1.12, .9, .72 + .08 * (i % 4)), 6)
else:
    sys.argv = [sys.argv[0], OUT, "PARTS", str(SIZE), str(SAMPLES)]
    look(8.2, 0, (.62, .62, -.55), (1, .93, .84), "#3a4a86", .7)
    from ferrum_orbital import cogwheel, furnace, city, captured  # noqa
    {"wheel": lambda: assembly(lambda: cogwheel(3.3, 26), (0, 0, 0), (66, -20, 0)),
     "furnace": lambda: assembly(furnace, (-.2, 0, 0), (0, -64, 0), 1.12),
     "city": lambda: assembly(lambda: city(10), (0, 0, 0), (0, 78, 0), 1.02),
     "captured": lambda: assembly(captured, (0, 0, 0), (0, 12, 0), 1.12)}[WHAT]()
    area((-9, -18, 9), (0, 0, 0), 9, 2600, "#a9c4ff")
    area((8, 6, -9), (0, 0, 0), 10, 2600, "#ff7a30")
render(f"{OUT}/ascent_{WHAT}.png")
