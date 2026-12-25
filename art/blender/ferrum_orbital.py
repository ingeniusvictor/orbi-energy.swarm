"""FERRUM, seen where it is: a foundry in orbit around an iron planet.

usage: ferrum_orbital.py OUT far|mid|near [SCALE] [SAMPLES]
far  - the planet, its forge ring and distant modules (transparent, over a painted sky)
mid  - floating docks, furnaces and a captured asteroid (transparent)
near - the belt of iron rocks the route flies over (transparent)
Every layer repeats horizontally, like ferrum.py: 48 x 16 units.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from orbital import *  # noqa

OUT, LAYER = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else .75
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 36
rng = random.Random(29)

if LAYER != "PARTS":  # ascent.py borrows the pieces and sets its own stage
    setup(SAMPLES, (int(2880 * SCALE), int(960 * SCALE)))
warm, amber, cyan = glow("w1", "#ffb454", 1.4), glow("w2", "#ff7a2e", 1.4), glow("w3", "#58d6ff", 1.4)
steel, dark = metal("steel", "#7c8aa8", .4, .8, .12, 3), metal("dark", "#3a4460", .5, .8, .12, 3)
brass, rust = metal("brass", "#d79a45", .32, .95, .08, 4), metal("rust", "#8b4a2b", .65, .45, .2, 5)
panel = metal("panel", "#1f3f86", .25, .7, .05, 8)


def lamps(r, n, z, mats=(warm, warm, cyan), size=.10):
    for i in range(n):
        if rng.random() < .3:
            continue
        a = TAU * i / n
        box((size, size * 1.6, size), (math.cos(a) * r, math.sin(a) * r, z), (0, 0, a), rng.choice(mats))


def cogwheel(r, teeth=20, spokes=6):
    """The forge rings of FERRUM: a gear big enough to dock in."""
    pts = []
    for i in range(teeth):
        a, q = TAU * i / teeth, TAU / teeth
        for t, rr in ((0, r * .93), (.2, r * .93), (.28, r * 1.02), (.62, r * 1.02), (.7, r * .93)):
            pts.append((math.cos(a + q * t) * rr, math.sin(a + q * t) * rr))
    n = len(pts)
    inner = [(math.cos(math.atan2(y, x)) * r * .76, math.sin(math.atan2(y, x)) * r * .76) for x, y in pts]
    v = [(x, y, z) for z in (-.09 * r, .09 * r) for ring in (pts, inner) for x, y in ring]
    f = []
    for i in range(n):
        j = (i + 1) % n
        f += [(i, j, 2 * n + j, 2 * n + i), (n + j, n + i, 3 * n + i, 3 * n + j), (2 * n + i, 2 * n + j, 3 * n + j, 3 * n + i), (j, i, n + i, n + j)]
    mesh("wheel", v, f, dark)
    torus(r * .845, r * .022, (0, 0, .10 * r), mat=amber)
    torus(r * .92, r * .02, (0, 0, .10 * r), mat=brass)
    for i in range(spokes):
        a = TAU * i / spokes
        tube([(math.cos(a) * r * .76, math.sin(a) * r * .76, 0), (math.cos(a) * r * .22, math.sin(a) * r * .22, 0)], r * .035, steel)
    cyl(r * .24, r * .26, mat=steel, bevel=.02 * r)
    ball(r * .16, (0, 0, .12 * r), amber)
    lamps(r * .84, 26, .13 * r, size=r * .035)


def furnace(l=4.2, r=.85):
    """A foundry barrel: tanks, trusses, wings of panels and its mouth of fire."""
    cyl(r, l, (0, 0, 0), (0, math.pi / 2, 0), dark, 40, .06)
    for q in (-.42, -.14, .14, .42):
        torus(r * 1.03, .085, (l * q, 0, 0), (0, math.pi / 2, 0), brass, 48)
    for i in range(16):
        for q in (-.28, 0, .28):
            a = TAU * i / 16
            if rng.random() < .45:
                box((.30, .10, .14), (l * q, math.cos(a) * r, math.sin(a) * r), (a - math.pi / 2, 0, 0), rng.choice([warm, warm, cyan]))
    cyl(r * .72, .5, (l / 2 + .2, 0, 0), (0, math.pi / 2, 0), rust, 36, .05, r * .95)
    cyl(r * .56, .06, (l / 2 + .47, 0, 0), (0, math.pi / 2, 0), amber, 36)
    for i in range(3):
        a = TAU * i / 3 + .5
        ball(.42, (-l / 2 - .25, math.cos(a) * .48, math.sin(a) * .48), steel)
    for sgn in (-1, 1):
        tube([(-.4, 0, sgn * r), (-.4, 0, sgn * (r + 2.3))], .06, steel)
        for j in range(3):
            box((1.7, .05, .62), (-.4, 0, sgn * (r + .55 + j * .72)), mat=panel, bevel=.02)
            box((1.7, .06, .03), (-.4, 0, sgn * (r + .55 + j * .72)), mat=cyan)


def city(n=9):
    """Habitation towers welded around a spine; no ground, up and down are the same."""
    box((n * .62, .5, .34), mat=dark, bevel=.05)
    for i in range(n):
        for sgn in (-1, 1):
            h, w = rng.uniform(.7, 2.6) * (1.2 - abs(i - n / 2) / n), rng.uniform(.34, .56)
            x = (i - (n - 1) / 2) * .62
            box((w, .5, h), (x, 0, sgn * (h / 2 + .15)), mat=rng.choice([steel, dark, dark]), bevel=.04)
            for a in range(int(h / .22)):
                for b in (-.12, .12):
                    if rng.random() < .42:
                        box((.09, .04, .08), (x + b, -.27, sgn * (.35 + a * .22)), mat=rng.choice([warm, warm, amber, cyan]))
            if rng.random() < .4:
                tube([(x, 0, sgn * (h + .1)), (x, 0, sgn * (h + .8))], .025, steel)


ore = cracked("ore", [(.34, "#23283a"), (.52, "#454e68"), (.68, "#7f8aa6")], "#ff8a2a", .55, .05, 1.35)

def captured():
    rock(1.9, (0, 0, 0), ore, rng, (1.25, .9, .85), 5)
    for i in range(4):
        a = TAU * i / 4 + .5
        p, q = Vector((math.cos(a) * 3.1, -.5, math.sin(a) * 2.6)), Vector((math.cos(a) * 1.7, -.8, math.sin(a) * 1.35))
        tube([tuple(p), tuple(p.lerp(q, .5) + Vector((0, -.5, 0))), tuple(q)], .13, brass)
        box((.7, .6, .7), tuple(p), (0, a, 0), dark, .08)
        ball(.13, tuple(p + Vector((0, -.4, 0))), cyan, seg=16)


if LAYER == "far":
    def planet():
        p = ball(9.4, (-13.5, 46, -3.2), ramped("iron", [(.32, "#2a1c26"), (.46, "#6e3a30"), (.56, "#b56a42"), (.66, "#e0a06a")], 1.1, (.10, .10, .34), 1.4, .25, detail=12), seg=160)
        p.rotation_euler = (.3, .25, 0)
        a = air("#ffa25a", 9.62, 3.2, .9, (-13.5, 46, -3.2))
        assembly(lambda: (band(13.0, .9, dark, thick=.16), band(13.0, .16, amber, thick=.22), band(12.2, .12, brass, thick=.2), band(13.8, .12, brass, thick=.2),
                          lamps(13.0, 90, .3, size=.16)), (-13.5, 46, -3.2), (78, 14, 0))
        ball(1.25, (16.5, 60, 12.1), ramped("moon", [(.35, "#3c4256"), (.5, "#7c859c"), (.65, "#c4cbdc")], .9, bump=.7), seg=80)
        air("#9fb4e8", 1.28, 3.2, .7, (16.5, 60, 12.1))
    tiled(planet, 24)
    tiled(lambda: [assembly(lambda: city(m), at, rot, q) for m, at, rot, q in (
        (11, (3.2, 30, 5.6), (0, -8, 0), .95), (9, (18.5, 34, 6.6), (0, 10, 0), .8), (8, (11.0, 36, 11.2), (0, 4, 0), .55), (7, (-20.5, 28, 11.6), (0, -5, 0), .6))])
    tiled(lambda: [assembly(lambda: cogwheel(r, t), at, rot) for r, t, at, rot in (
        (1.9, 20, (10.2, 26, 3.4), (80, 18, 0)), (1.1, 16, (22.6, 30, 11.8), (66, -24, 0)))])
elif LAYER == "mid":
    tiled(lambda: (assembly(lambda: cogwheel(3.1, 24), (-15.5, 2, 10.4), (72, -26, 0)),
                   assembly(furnace, (-3.2, 0, 4.6), (0, -9, 0)),
                   assembly(captured, (9.6, 1, 9.6), (0, 0, 0)),
                   assembly(lambda: furnace(3.2, .62), (19.8, 2, 4.4), (0, 172, 0)),
                   assembly(lambda: cogwheel(1.5, 18), (3.6, 3, 12.6), (58, 30, 0)),
                   assembly(lambda: city(7), (-22.4, 1, 3.6), (0, 6, 0), .9)))
elif LAYER == "near":
    ore = cracked("ore2", [(.34, "#1b2030"), (.52, "#353d55"), (.68, "#66718e")], "#ff7a22", .8, .045, 1.25)
    plain = ramped("plain", [(.34, "#1d2333"), (.52, "#39425b"), (.68, "#6c7793")], .9, bump=.7)

    def belt():
        for i in range(46):
            x = -W / 2 + (i + rng.random() * .8) * W / 46
            r = .22 + rng.random() ** 2.2 * 1.35
            rock(r, (x, rng.uniform(-3, 5), .15 + rng.random() ** 1.6 * 2.1 - r * .35), ore if rng.random() < .45 else plain, rng, (1.2, .9, .8), 4 if r > .7 else 3)
        for i in range(60):
            rock(.05 + rng.random() * .10, (rng.uniform(-W / 2, W / 2), rng.uniform(-4, 2), rng.random() ** 1.5 * 4.4), plain, rng, sub=1)
    tiled(belt)
if LAYER not in ("far", "PARTS"):
    for x in (-W, 0, W):
        area((x - 9, -18, 17), (x, 0, 6), 9, 2600, "#a9c4ff")
        area((x + 10, 8, -3), (x + 10, 0, 6), 10, 2600, "#ff7a30")
        area((x - 12, 8, -3), (x - 12, 0, 6), 10, 2200, "#ff7a30")
if LAYER != "PARTS":
    render(f"{OUT}/orbital_{LAYER}.png")
