"""PYRA, seen where it is: a burning planet that broke, under a red giant.

usage: pyra_orbital.py OUT far|mid|near|landmark:NAME [SCALE] [SAMPLES]
The six monuments keep their names and their order; they float now, like everything else.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orbital import *  # noqa

OUT, LAYER = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else .75
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 36
MARK = LAYER.split(":")[1] if ":" in LAYER else None
rng = random.Random(61)
if MARK:
    setup(SAMPLES, (756, 504), 15.0, 0, color=(1, .86, .74), sky="#3a2040")
else:
    setup(SAMPLES, (int(2880 * SCALE), int(960 * SCALE)), color=(1, .84, .72), sky="#3a2040")
CRUST = [(.34, "#1c1220"), (.52, "#37233a"), (.68, "#5c3f58")]
hot, white, gold = glow("hot", "#ff7a1c", 1.4), glow("white", "#ffe2a0", 1.3), metal("gold", "#e0a24a", .32, .9, .06, 5)


def crust(scale=.8, width=.05):
    return cracked("crust", CRUST, "#ff6a1a", scale, width, 1.4)


ob, plain = crust(), ramped("plain", CRUST, .9, bump=.7)


def monolith(n, r, h):
    """Obsidian grown in zero gravity: long shards leaving one heart."""
    for i in range(n):
        a = TAU * i / n + rng.uniform(-.2, .2)
        k = rng.uniform(.55, 1)
        d = Vector((math.cos(a) * r, rng.uniform(-.3, .3), math.sin(a) * h)).normalized()
        shard(tuple(d * .5 * k), tuple(d), .30 * k + .16, 2.6 * k * max(r, h) / 2, ob if rng.random() < .7 else plain, 6)


def flow(points, r, mat=None, k=lambda t: 1):
    tube(points, r, mat or hot, taper=k)


def arc(r, a0, a1, n=30, squash=1, dy=0):
    return [(math.cos(a0 + (a1 - a0) * i / (n - 1)) * r, dy, math.sin(a0 + (a1 - a0) * i / (n - 1)) * r * squash) for i in range(n)]


if LAYER == "far":
    def sky():
        star(2.5, RED, 1.1, "#ff5a10", (15.2, 60, 11.0))
        ball(9.2, (-9.5, 46, -3.4), cracked("planet", [(.34, "#1a0f1a"), (.52, "#3c2030"), (.68, "#6a3a3c")], "#ff6a1a", .42, .06, 1.3), seg=160)
        air("#ff7a3a", 9.42, 3.0, .9, (-9.5, 46, -3.4))
        # The part that left: slabs of crust still falling away from the wound.
        for i in range(26):
            a = rng.uniform(.12, .95)
            r = rng.uniform(9.8, 14.5)
            rock(rng.uniform(.18, .95) * (1.15 - (r - 9.8) * .11), (-9.5 + math.cos(a) * r, rng.uniform(36, 44), -3.4 + math.sin(a) * r), ob if i % 3 else plain, rng, (1.2, .8, .7), 3)
        ball(.75, (3.6, 58, 13.2), ramped("moon", [(.35, "#3a2230"), (.5, "#7a4a4c"), (.65, "#c08a78")], 1.2, bump=.6), seg=64)
        air("#ff9a7a", .77, 3.2, .7, (3.6, 58, 13.2))
    tiled(sky, 24)
elif LAYER == "mid":
    tiled(lambda: (assembly(lambda: monolith(9, 1.6, 2.2), (-18.5, 2, 9.6), (0, 14, 0)),
                   assembly(lambda: monolith(7, 1.1, 1.5), (8.2, 3, 11.8), (0, -20, 0)),
                   assembly(lambda: monolith(8, 1.3, 1.9), (20.6, 1, 5.4), (0, 8, 0)),
                   assembly(lambda: rock(1.5, (0, 0, 0), ob, rng, (1.4, .9, .8), 5), (-6.4, 2, 5.0)),
                   assembly(lambda: rock(.95, (0, 0, 0), ob, rng, (1.2, .9, .9), 4), (2.4, 2, 7.6)),
                   assembly(lambda: rock(.7, (0, 0, 0), plain, rng, (1.2, .9, .9), 4), (14.4, 2, 9.6)),
                   [rock(rng.uniform(.08, .26), (rng.uniform(-24, 24), rng.uniform(0, 4), rng.uniform(3, 14)), rng.choice([ob, plain]), rng, sub=2) for _ in range(34)]))
elif LAYER == "near":
    def belt():
        for i in range(44):
            x = -W / 2 + (i + rng.random() * .8) * W / 44
            r = .22 + rng.random() ** 2.0 * 1.35
            rock(r, (x, rng.uniform(-3, 5), .15 + rng.random() ** 1.6 * 2.1 - r * .35), ob if rng.random() < .8 else plain, rng, (1.2, .9, .8), 4 if r > .7 else 3)
        for i in range(70):
            rock(.05 + rng.random() * .10, (rng.uniform(-W / 2, W / 2), rng.uniform(-4, 2), rng.random() ** 1.5 * 4.4), rng.choice([ob, plain]), rng, sub=1)
    tiled(belt)
elif MARK == "OBSIDIAN_GATE":
    # A ring of obsidian with somewhere else inside.
    for i in range(18):
        a = TAU * i / 18
        shard((math.cos(a) * 3.5, 0, math.sin(a) * 3.5), (math.cos(a + 1.2), .1, math.sin(a + 1.2)), .52, 2.3 + (i % 3) * .3, ob, 6)
    for r, w, m in ((2.98, .05, white), (2.86, .10, hot)):
        torus(r, w, (0, -.3, 0), (math.pi / 2, 0, 0), m, 96)
    for i in range(34):
        r0, a0 = rng.uniform(.3, 2.7), rng.random() * TAU
        flow([(math.cos(a0 + j * .09) * (r0 + j * .012), .3, math.sin(a0 + j * .09) * (r0 + j * .012)) for j in range(14)], .035, rng.choice([hot, hot, white]), lambda t: math.sin(math.pi * max(.03, min(.97, t))))
elif MARK == "EMBER_ESCARPMENT":
    # A slab of the old crust, its rivers falling into nothing.
    for x, z, w, h in ((-3.6, .5, 1.7, 1.5), (-1.0, 1.1, 2.0, 2.1), (2.0, .7, 1.9, 1.9), (4.4, .1, 1.3, 1.2)):
        rock(w, (x, rng.uniform(-.4, .4), z), ob, rng, (1.25, .9, h / w * .8), 5)
    for i in range(9):
        shard((rng.uniform(-4, 4.4), .4, rng.uniform(-1.6, -.4)), (rng.uniform(-.2, .2), 0, -1), .42, rng.uniform(1.8, 3.6), plain if i % 2 else ob, 6)
    for x, top, l in ((-3.2, .4, 3.4), (-.6, .8, 4.6), (1.4, .6, 3.2), (3.8, .1, 2.8)):
        flow([(x + math.sin(t * 5 + x) * .08, -1.7, top - l * t) for t in [j / 14 for j in range(15)]], .19, hot, lambda t: (1 - t) ** .6 + .05)
        flow([(x + math.sin(t * 5 + x) * .08, -1.86, top - l * .7 * t) for t in [j / 14 for j in range(15)]], .08, white, lambda t: (1 - t) ** .6 + .05)
elif MARK == "LAVA_CAUSEWAY":
    # Rocks chained by the fire they share.
    stones = [(-5.6, -1.0, .95), (-2.9, .6, 1.25), (.2, -.5, 1.5), (3.2, .9, 1.15), (5.8, -.4, .9)]
    for (x, z, r) in stones:
        rock(r, (x, 0, z), ob, rng, (1.15, .9, .9), 5)
    for (x, z, r), (x2, z2, r2) in zip(stones, stones[1:]):
        for o, w, m in ((0, .17, hot), (.16, .07, white), (-.18, .07, hot)):
            flow([(x + (x2 - x) * t, .3, z + (z2 - z) * t - math.sin(math.pi * t) * .8 + o * math.sin(math.pi * t)) for t in [j / 16 for j in range(17)]], w, m, lambda t: .55 + .45 * abs(math.cos(math.pi * t)))
elif MARK == "PRESSURE_FISSURE":
    # A small world venting through three wounds.
    ball(2.5, (0, 0, -1.3), cracked("world", CRUST, "#ff6a1a", .7, .09, 1.5), seg=128)
    air("#ff7a3a", 2.57, 2.8, .9, (0, 0, -1.3))
    for a, l in ((.62, 2.7), (1.55, 3.1), (2.5, 2.5)):
        d = Vector((math.cos(a), 0, math.sin(a)))
        n = Vector((-d.z, 0, d.x))
        for i in range(13):
            s = (i - 6) / 6
            flow([tuple(Vector((0, -.6, -1.3)) + d * (2.35 + l * t * (1 - .35 * abs(s))) + n * s * (.12 + .75 * t * t)) for t in [j / 12 for j in range(13)]], .075, white if abs(s) < .3 else hot, lambda t: max(.03, 1 - t))
elif MARK == "MAGMA_SANCTUM":
    # The heart of the planet, guarded by what is left of it.
    star(1.35, GOLD, 1.8, "#ffb52e")
    for i in range(14):
        a = TAU * i / 14
        r = 2.75 + (i % 2) * .6
        shard((math.cos(a) * r, .2, math.sin(a) * r * .88), (math.cos(a), 0, math.sin(a)), .42 + (i % 2) * .14, 1.9 + (i % 2) * .5, ob, 6)
    for rot, r in (((1.25, .25, 0), 2.15), ((1.0, -.5, 0), 2.5)):
        torus(r, .065, (0, 0, 0), rot, gold, 96)
elif MARK == "CORE_CALDERA":
    # A forge ring closing around a living core.
    ball(1.7, (0, 0, 0), cracked("core", [(.34, "#5a1c10"), (.52, "#b03a14"), (.68, "#ff8a2a")], "#ffd070", .9, .14, 1.4), seg=128)
    air("#ff8a3a", 1.76, 2.4, 1.1)
    torus(3.3, .10, (0, -.2, 0), (math.pi / 2, 0, 0), hot, 120)
    torus(2.45, .06, (0, 0, 0), (1.15, .35, 0), white, 120)
    for i in range(12):
        a = TAU * i / 12
        if i in (2, 7):
            continue
        o = rock(.72, (math.cos(a) * 3.75, 0, math.sin(a) * 3.75), ob, rng, (1.3, .9, .7), 4)
        box((.42, .8, .26), (math.cos(a) * 3.3, -.3, math.sin(a) * 3.3), (0, -a, 0), gold, .05)
if LAYER in ("mid", "near"):
    for x in (-W, 0, W):
        area((x - 9, -18, 17), (x, 0, 6), 9, 2200, "#c0a0ff")
        area((x + 10, 8, -3), (x + 10, 0, 6), 10, 2600, "#ff6a20")
        area((x - 12, 8, -3), (x - 12, 0, 6), 10, 2400, "#ff6a20")
elif MARK:
    for i in range(16):
        a, r = rng.random() * TAU, rng.uniform(4.6, 6.6)
        rock(rng.uniform(.06, .20), (math.cos(a) * r, rng.uniform(-1, 1), math.sin(a) * r * .62), plain, rng, sub=1)
    area((-8, -14, 10), (0, 0, 0), 8, 1500, "#c0a0ff")
    area((6, 9, -6), (0, 0, 0), 9, 1500, "#ff6a1e")
render(f"{OUT}/pyra_{MARK or LAYER}.png")
