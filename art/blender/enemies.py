"""Enemy bodies seen from above. Unit radius = `enemy.size` in the engine and
+X is the travel direction, so sprites reuse the original hitbox and heading.

usage: enemies.py OUT [KIND,KIND|ALL] [samples]
"""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa

OUT = sys.argv[1]
ONLY = None if len(sys.argv) < 3 or sys.argv[2] == "ALL" else sys.argv[2].split(",")
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 40
FRAME = {"default": 4.4}
TAU = math.tau
P = {}


def paint(hull, plate, trim, neon, hot="#fff3c4", hull_rough=.42):
    P.update(
        hull=metal("hull", hull, hull_rough, .75, .12, 5),
        plate=metal("plate", plate, .34, .85, .1, 6),
        trim=metal("trim", trim, .28, .95, .06, 8),
        dark=metal("dark", "#1d212c", .5, .6, .1, 6),
        neon=glow("neon", neon, 1.35), hot=glow("hot", hot, 1.15), dim=glow("dim", neon, .55))


ASTERIA = ("#33507a", "#a9bdd8", "#e3c06a", "#35dcff")
FERRUM = ("#4a4f5e", "#8a93a6", "#d99a3e", "#ff9a2e")
PYRA = ("#3b2f3f", "#6b5563", "#c9793a", "#ff7420")
VOID = ("#2f2640", "#6a5b86", "#8f86a8", "#ff3d74")
RIFT = ("#27304a", "#7582a8", "#b7c3e6", "#8f6bff")


def poly(pts, z0, z1, mat, bevel=.05):
    return prism(pts, z0, z1, mat, bevel)


def edge(pts, z, r=.03, mat=None, closed=True):
    return tube([(x, y, z) for x, y in pts], r, mat or P["neon"], closed)


def ring(n, r, phase=0.0, r2=None):
    out = []
    for i in range(n):
        a = TAU * i / n + phase
        rr = r if r2 is None or i % 2 == 0 else r2
        out.append((math.cos(a) * rr, math.sin(a) * rr))
    return out


def at(a, r):
    return math.cos(a) * r, math.sin(a) * r


def scale(pts, k, cx=0, cy=0):
    return [(cx + (x - cx) * k, cy + (y - cy) * k) for x, y in pts]


def mirror(pts):
    return [(x, -y) for x, y in pts][::-1]


def eye(r, x=0, y=0, z=.42, iris=True):
    """The reactor: every enemy keeps its original readable core."""
    cyl(r * 1.28, .22, (x, y, z - .10), mat=P["dark"], n=40, bevel=.03)
    torus(r * 1.16, r * .13, (x, y, z + .02), mat=P["trim"], n=48)
    ball(r, (x, y, z - .06), P["neon"], (1, 1, .5), 32)
    if iris:
        cyl(r * .36, .06, (x, y, z + r * .42), mat=P["hot"], n=24)


def limb(points, r, mat=None, joints=True):
    tube(points, r, mat or P["plate"])
    if joints:
        for p in points:
            ball(r * 1.55, p, P["dark"], seg=20)
            cyl(r * .75, .05, (p[0], p[1], p[2] + r * 1.45), mat=P["trim"], n=20)


def crawler():
    paint(*VOID)
    poly(ring(6, 1.18), -.25, .12, P["hull"], .08); poly(ring(6, .92), .1, .34, P["plate"], .07)
    for i in range(6):
        a = TAU * i / 6
        x, y = at(a, 1.02)
        cyl(.23, .42, (x, y, .08), mat=P["dark"], n=24, bevel=.04); torus(.19, .035, (x, y, .30), mat=P["trim"], n=32)
        b = a + TAU / 12
        limb([(*at(b, .85), .05), (*at(b, 1.28), .16), (*at(b + .12, 1.52), -.1)], .06)
    poly([(-.55, -.62), (.45, -.62), (.70, 0), (.45, .62), (-.55, .62), (-.72, 0)], .32, .5, P["hull"], .06)
    for y in (-.28, .28):
        ball(.15, (.36, y, .50), P["neon"], (1.35, 1, .6), 24)
    edge(ring(6, 1.05), .13, .022)


def parasite():
    paint("#2a1230", "#5a2a55", "#a0547f", "#ff3fa4")
    for i in range(6):
        a = TAU * i / 6 + .3
        k = .22 if i % 2 else -.22
        limb([(*at(a, .4), .1), (*at(a + k, 1.0), .34), (*at(a - k * .4, 1.55), -.05)], .055)
        x, y = at(a - k * .4, 1.55)
        cyl(.07, .3, at(a - k * .3, 1.66) + (-.05,), (0, math.pi / 2, a), P["hot"], 12, r2=.005)
    poly(ring(10, 1.08, 0, .52), -.15, .16, P["hull"], .05); poly(ring(10, .8, 0, .42), .14, .34, P["plate"], .05)
    edge(ring(10, 1.0, 0, .5), .17, .02); eye(.33)


def drone():
    paint("#3a2a78", "#6d56d8", "#5bb8ff", "#b47bff")
    w = [(1.05, 0), (.35, .55), (-1.15, 1.55), (-.72, .5)]
    for q in (w, mirror(w)):
        poly(q, -.12, .06, P["dark"], .04); edge(scale(q, .92, -.1, .55 if q is w else -.55), .07, .02)
    b = [(1.3, 0), (.2, .62), (-.72, .5), (-.5, 0), (-.72, -.5), (.2, -.62)]
    poly(b, -.08, .24, P["hull"], .08); poly(scale(b, .7), .22, .36, P["plate"], .06)
    for y in (-.42, .42):
        cyl(.13, .5, (-.72, y, .08), (0, math.pi / 2, 0), P["dark"], 20, .02); ball(.11, (-.98, y, .08), P["neon"], seg=16)
    eye(.31, .05)


def splitter():
    paint("#5c1b22", "#a23a2e", "#d98048", "#ff7a28")
    for s in (-1, 1):
        ball(.80, (0, s * .52, 0), P["hull"], (1, 1, .55)); poly([(x + 0, y + s * .55) for x, y in ring(8, .56, .39)], .3, .46, P["plate"], .06)
        eye(.30, 0, s * .55, .52)
        for i in range(5):
            a = s * (math.pi / 2) + (i - 2) * .42
            x, y = at(a, .78)
            cyl(.12, .34, (x, y + s * .52, .02), (0, math.pi / 2, a), P["trim"], 12, r2=.02)
    box((2.0, .10, .5), (0, 0, .12), mat=P["dark"], bevel=.03); tube([(-1.0, 0, .40), (1.0, 0, .40)], .055, P["hot"])
    for x in (-.55, 0, .55):
        box((.16, .36, .12), (x, 0, .42), mat=P["trim"], bevel=.02)


def siege_prism():
    paint("#4a2358", "#8d4a96", "#6fe0f5", "#ff72c0")
    d = [(0, 1.28), (.92, 0), (0, -1.28), (-.92, 0)]
    mesh("gem", [(x, y, 0) for x, y in d] + [(x * .5, y * .5, .55) for x, y in d] + [(x * .5, y * .5, -.4) for x, y in d],
         [(0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7), (4, 5, 6, 7), (1, 0, 8, 9), (2, 1, 9, 10), (3, 2, 10, 11), (0, 3, 11, 8)], P["plate"])
    edge(d, .0, .035); edge(scale(d, .52), .55, .022, glow("cy", "#67e8f9", 1.2))
    for x, y in d:
        poly([(x * 1.02 + p, y * 1.02 + q) for p, q in ring(6, .2)], -.1, .16, P["dark"], .03)
    eye(.27, z=.72)


def railcutter():
    paint(*ASTERIA)
    b = [(1.55, 0), (.15, .52), (-1.1, .40), (-.66, 0), (-1.1, -.40), (.15, -.52)]
    poly(b, -.12, .18, P["hull"], .07); poly([(1.2, 0), (.2, .32), (-.62, .24), (-.45, 0), (-.62, -.24), (.2, -.32)], .16, .34, P["plate"], .05)
    k = [(.85, .62), (-.18, 1.26), (-1.34, .74), (-.3, .84)]
    for q in (k, mirror(k)):
        poly(q, -.03, .08, P["plate"], .03); edge(q, .09, .03)
    for s in (-1, 1):
        limb([(-.2, s * .4, .1), (-.35, s * .82, .1)], .07)
        ball(.10, (-1.08, s * .28, .06), P["hot"], seg=16)
    eye(.25, .32, z=.44)


def sky_specter():
    paint("#3b3f8e", "#8e98f0", "#d8defc", "#8fb4ff")
    w = [(.9, .06), (.1, .42), (-.55, .98), (-.98, 1.68), (-1.0, .95), (-1.18, .34), (-.5, .2)]
    for q in (w, mirror(w)):
        poly(q, -.03, .05, P["plate"], .02); edge(q, .06, .022)
        s = 1 if q is w else -1
        for t in (.35, .6, .85):
            tube([(.7 - t * .9, s * (.1 + t * .2), .07), (-.45 - t * .55, s * (.5 + t * 1.0), .07)], .018, P["neon"])
    b = [(1.35, 0), (.1, .3), (-.7, .42), (-.55, 0), (-.7, -.42), (.1, -.3)]
    poly(b, -.08, .26, P["hull"], .08); eye(.24, .02)


def beacon_prism():
    paint("#2b3a78", "#7f93d6", "#ffd45a", "#58f0d0")
    for i in range(3):
        a = TAU * i / 3
        limb([(*at(a, .3), 0), (*at(a, 1.22), 0)], .065, P["trim"], False)
        x, y = at(a, 1.27)
        cyl(.17, .26, (x, y, 0), mat=P["dark"], n=24, bevel=.03); ball(.12, (x, y, .12), glow("y", "#ffd23c", 1.35), seg=20)
    t = [at(math.pi / 2 + TAU * i / 3, 1.05) for i in range(3)]
    poly(t, -.15, .2, P["hull"], .09); poly(scale(t, .72), .18, .36, P["plate"], .06); edge(scale(t, .92), .21, .028, glow("y2", "#ffd23c", 1.3))
    eye(.30, z=.46)


def ion_sail():
    paint("#1d5a5a", "#4fb7a8", "#d6fff4", "#4ff0d2")
    w = [(.9, .04), (.35, .62), (-.35, 1.10), (-1.36, 1.18), (-1.0, .72), (-.55, .2)]
    for q in (w, mirror(w)):
        s = 1 if q is w else -1
        poly(q, -.02, .04, P["plate"], .015); edge(q, .05, .024)
        for k in (.25, .5, .75):
            tube([(.75, s * .06, .055), (-1.36 + k * .7, s * (1.16 - k * .86), .055)], .016, P["neon"])
        tube([(.9, s * .04, .02), (.35, s * .62, .02), (-.35, s * 1.1, .02), (-1.36, s * 1.18, .02)], .05, P["trim"])
    poly([(1.2, 0), (.2, .28), (-.45, .36), (-.45, -.36), (.2, -.28)], -.08, .24, P["hull"], .07); eye(.22, 0)


def span_warden():
    paint(*ASTERIA)
    for s in (-1, 1):
        for f in (-1, 1):
            limb([(f * .5, s * .5, .1), (f * 1.2, s * 1.02, .22), (f * 1.52, s * .68, .0)], .10)
            for d in (-.18, .18):
                tube([(f * 1.52, s * .68, 0), (f * (1.72 + abs(d) * .2), s * (.86 + d), -.02)], .045, P["trim"], taper=lambda t: 1 - .7 * t)
    b = [(1.05, 0), (.6, .77), (-.62, .84), (-1.05, 0), (-.62, -.84), (.6, -.77)]
    poly(b, -.2, .2, P["hull"], .09); edge(scale(b, .95), .21, .022)
    for s in (-1, 1):
        poly([(-.42, s * .48), (-.38, s * .2), (.58, s * .17), (.3, s * .55)][::s], .18, .36, P["plate"], .05)
    poly([(.62, .3), (.95, 0), (.62, -.3)], .18, .32, P["trim"], .04); eye(.36, z=.46)


def toothed(n, r0, r1):
    pts = []
    for i in range(n):
        a, s = TAU * i / n, TAU / n
        for t, r in ((0, r0), (.24, r0), (.34, r1), (.62, r1), (.72, r0)):
            pts.append(at(a + s * t, r))
    return pts


def shade_gear():
    paint(*FERRUM)
    poly(toothed(9, 1.02, 1.36), -.18, .16, P["hull"], .05); poly(ring(40, .86), .14, .24, P["trim"], .03)
    for i in range(6):
        x, y = at(TAU * i / 6, .74)
        cyl(.085, .16, (x, y, .26), mat=P["dark"], n=16, bevel=.02)
    for i in range(9):
        x, y = at(TAU * (i + .48) / 9, 1.18)
        ball(.055, (x, y, .16), P["neon"], seg=12)
    torus(.52, .05, (0, 0, .28), mat=P["neon"]); eye(.30, z=.42)


def m9_welder():
    paint(*FERRUM)
    for x in (-.5, .36):
        for s in (-1, 1):
            box((.62, .24, .3), (x, s * .92, -.12), mat=P["dark"], bevel=.06)
            for k in (-.2, 0, .2):
                box((.08, .27, .32), (x + k, s * .92, -.1), mat=P["plate"], bevel=.01)
    poly([(-.85, -.78), (.62, -.78), (.92, -.3), (.92, .3), (.62, .78), (-.85, .78)], -.15, .3, P["hull"], .1)
    poly([(-.7, -.5), (.3, -.5), (.3, .5), (-.7, .5)], .28, .46, P["trim"], .07)
    cyl(.17, .5, (-.62, .42, .5), mat=P["dark"], n=24, bevel=.03); cyl(.17, .5, (-.62, -.42, .5), mat=P["dark"], n=24, bevel=.03)
    box((.14, .72, .16), (.62, 0, .34), mat=P["dark"], bevel=.03); box((.06, .58, .08), (.70, 0, .37), mat=glow("visor", "#58d6ff", 1.4))
    limb([(.55, -.55, .3), (1.25, -.62, .42), (1.72, -.28, .15)], .10)
    cyl(.10, .36, (1.84, -.18, .12), (0, math.pi / 2, .7), P["trim"], 20, r2=.05); ball(.12, (1.97, -.06, .10), P["hot"], seg=16)
    eye(.22, -.2, z=.56)


def foundry_claw():
    paint("#4c4657", "#9aa3b5", "#d99a3e", "#ff5a78")
    for s in (-1, 1):
        limb([(.1, s * .5, .1), (.35, s * 1.25, .24), (1.0, s * 1.62, .1)], .12)
        jaw = [(.95, s * 1.78), (1.55, s * 1.62), (1.98, s * .92), (1.86, s * .62), (1.55, s * 1.12), (1.02, s * 1.42)]
        poly(jaw[::s], -.06, .16, P["plate"], .04); edge(jaw, .17, .022)
        for t in ((1.72, 1.0), (1.5, 1.28)):
            cyl(.07, .22, (t[0] - .12, s * (t[1] - .12), .05), (0, math.pi / 2, math.pi + s * .7), P["hot"], 10, r2=.01)
    b = [(1.0, 0), (.66, .72), (-.8, .66), (-1.06, 0), (-.8, -.66), (.66, -.72)]
    poly(b, -.2, .2, P["hull"], .09); poly(scale(b, .68), .18, .34, P["trim"], .06); eye(.30, z=.46)


def oxide_modulator():
    paint("#2f4a33", "#6f9456", "#c8b04a", "#b4ff3c")
    poly(ring(6, 1.18), -.18, .16, P["hull"], .08); edge(ring(6, 1.06), .17, .03); poly(ring(6, .78), .14, .3, P["plate"], .06)
    for i in range(6):
        a = TAU * i / 6
        x, y = at(a, .88)
        cyl(.15, .5, (x, y, .16), mat=P["trim"], n=20, bevel=.03); ball(.12, (x, y, .42), P["neon"], seg=18)
        tube([(*at(a, .45), .3), (*at(a, .8), .34)], .05, P["dark"])
    eye(.44, z=.40)


def ferrite_foreman():
    paint("#3f5068", "#8794a8", "#e0a23c", "#ffb52e")
    pts = ring(8, 1.06, 0, .88)
    poly(pts, -.22, .22, P["hull"], .09); edge(scale(pts, .95), .23, .026)
    for s in (-1, 1):
        box((1.0, .46, .5), (-.06, s * .66, .24), mat=P["trim"], bevel=.09)
        for k in (-.3, 0, .3):
            box((.09, .48, .06), (k - .06, s * .66, .51), mat=P["dark"])
    limb([(.2, .46, .3), (.85, .92, .5), (1.4, .90, .4)], .13)
    box((.86, .84, .8), (1.55, .92, .3), mat=P["plate"], bevel=.10); box((.12, .90, .86), (1.95, .92, .3), mat=P["dark"], bevel=.04)
    for k in (-.22, 0, .22):
        box((.42, .07, .03), (1.5, .92 + k, .715), mat=P["neon"])
    limb([(.2, -.46, .3), (.8, -.9, .3), (1.2, -.62, .1)], .09); eye(.36, z=.5)


def cracked(name, base, hot):
    m = metal(name, base, .7, .2, .2, 4)
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    v = nt.nodes.new("ShaderNodeTexVoronoi"); v.feature = "DISTANCE_TO_EDGE"; v.inputs["Scale"].default_value = 2.6
    c = nt.nodes.new("ShaderNodeTexCoord"); r = nt.nodes.new("ShaderNodeMapRange")
    r.inputs["From Max"].default_value = .035; r.inputs["To Min"].default_value, r.inputs["To Max"].default_value = 1.4, 0
    nt.links.new(c.outputs["Object"], v.inputs["Vector"]); nt.links.new(v.outputs[0], r.inputs["Value"])
    nt.links.new(r.outputs[0], b.inputs["Emission Strength"]); b.inputs["Emission Color"].default_value = rgb(hot)
    return m


def ember_skater():
    paint(*PYRA)
    rock = cracked("rock", "#4a3a4c", "#ff7a1c")
    for i in range(5):
        a = TAU * i / 5
        fin = [at(a - .30, .86), at(a - .12, 1.12), at(a + .10, 1.46), at(a + .16, 1.05), at(a + .30, .86)]
        poly(fin, -.08, .1, P["trim"], .03); edge(fin, .11, .022)
    poly(ring(30, .98), -.16, .14, rock, .06)
    for i in range(5):
        x, y = at(TAU * (i + .5) / 5, .74)
        cyl(.14, .14, (x, y, .18), mat=P["dark"], n=20, bevel=.02); ball(.09, (x, y, .22), P["neon"], seg=14)
    eye(.42, z=.34)


def slag_spear():
    paint(*PYRA)
    rock = cracked("rock", "#43364a", "#ff7a1c")
    b = [(1.0, 0), (.45, .74), (-.65, .66), (-1.1, 0), (-.65, -.66), (.45, -.74)]
    poly(b, -.16, .2, rock, .08); edge(scale(b, .96), .21, .024)
    for s in (-1, 1):
        poly([(-.3, s * .5), (.72, s * .98), (1.5, s * .36), (1.36, s * .28), (.66, s * .72), (.0, s * .42)][::s], .02, .2, P["plate"], .04)
    box((1.0, .40, .16), (.1, 0, .28), mat=P["dark"], bevel=.04); box((.86, .22, .06), (.1, 0, .37), mat=P["neon"])
    cyl(.20, 1.0, (1.12, 0, .2), (0, math.pi / 2, 0), P["trim"], 24, .02, r2=.12); cyl(.17, .55, (1.75, 0, .2), (0, math.pi / 2, 0), P["hot"], 20, r2=.01)
    for y in (-.3, .3):
        ball(.11, (-.92, y, .1), P["neon"], seg=16)


def lava_dredger():
    paint(*PYRA)
    for s in (-1, 1):
        box((2.0, .5, .5), (.05, s * .82, -.05), mat=P["dark"], bevel=.12)
        for i in range(9):
            box((.09, .56, .54), (-.82 + i * .215, s * .82, -.04), mat=P["plate"], bevel=.015)
        tube([(-.9, s * 1.08, .15), (1.0, s * 1.08, .15)], .03, P["neon"])
    b = [(1.18, 0), (.6, .62), (-.96, .58), (-.96, -.58), (.6, -.62)]
    poly(b, .0, .4, cracked("rock", "#4a3a44", "#ff7a1c"), .10); box((.72, .84, .2), (-.18, 0, .46), mat=P["trim"], bevel=.06)
    for y in (-.38, .38):
        cyl(.15, .5, (-.78, y, .55), mat=P["dark"], n=20, bevel=.03); ball(.11, (-.78, y, .8), P["neon"], seg=14)
    cyl(.16, .8, (1.05, 0, .32), (0, math.pi / 2, 0), P["plate"], 24, .02)
    cyl(.32, .52, (1.5, 0, .32), (0, math.pi / 2, 0), P["trim"], 8, r2=.03); eye(.27, -.12, z=.66)


def cinderling():
    paint("#3a2f42", "#6d5a68", "#e0a23c", "#ffa62e")
    rock = cracked("rock", "#46384c", "#ffa02c")
    for i in range(6):
        a = TAU * i / 6
        w = [at(a - .34, .62), at(a - .16, 1.0), at(a + .02, 1.52), at(a + .20, .98), at(a + .34, .62)]
        poly(w, -.06, .1, rock, .03); edge([w[1], w[2], w[3]], .11, .024, closed=False)
    poly(ring(12, .74), -.1, .2, P["hull"], .07); eye(.46, z=.30)


def caldera_seraph():
    paint(*PYRA)
    rock = cracked("rock", "#43364a", "#ff7a1c")
    for s in (-1, 1):
        for i in range(3):
            d, w = i * .43, 1.42 - i * .2
            q = [(-.2 + d, s * .05), (-.34 + d, s * w * .72), (-.5 + d, s * (w + .12)), (-.72 + d, s * w * .9), (-.92 + d, s * w * .66), (-.6 + d, s * .34)]
            poly(q[::s], -.10 + i * .05, -.02 + i * .05, P["trim"] if i == 1 else rock, .025)
            edge([q[0], q[1], q[2]], i * .05, .024, closed=False)
    b = [(1.25, 0), (.75, .34), (.1, .56), (-.6, .42), (-1.0, .16), (-1.0, -.16), (-.6, -.42), (.1, -.56), (.75, -.34)]
    poly(b, .06, .34, P["hull"], .10); edge(scale(b, .93), .35, .022); eye(.38, .1, z=.48)


def rift_hunter():
    paint("#3a2a24", "#8a5a3e", "#d9a05a", "#ff8f3a")
    b = [(1.45, 0), (.5, .26), (-.35, .44), (-1.05, .22), (-.8, 0), (-1.05, -.22), (-.35, -.44), (.5, -.26)]
    poly(b, -.1, .22, P["hull"], .08)
    for s in (-1, 1):
        w = [(.45, s * .3), (.25, s * .85), (-.85, s * 1.42), (-.35, s * .8), (-.45, s * .4)]
        poly(w[::s], -.03, .08, P["plate"], .03); edge(w[1:4], .09, .03, closed=False)
        poly([(1.2, s * .1), (1.72, s * .34), (.8, s * .3)][::s], .0, .12, P["trim"], .02)
    tube([(-.95, 0, .1), (-1.5, .12, .05), (-1.95, -.08, .0)], .06, P["neon"], taper=lambda t: 1 - .9 * t); eye(.24, .25, z=.36)


def swarm_reaver():
    paint("#4a2418", "#a2502c", "#e0a05a", "#ff6a1e")
    for i in range(3):
        a = TAU * i / 3
        k = [at(a - .15, .5), at(a - .05, 1.05), at(a + .45, 1.62), at(a + .85, 1.5), at(a + .55, 1.12), at(a + .5, .55)]
        poly(k, -.05, .09, P["plate"], .03); edge([k[1], k[2], k[3]], .10, .034, closed=False)
    poly(ring(9, .78), -.14, .2, P["hull"], .08); torus(.56, .05, (0, 0, .22), mat=P["trim"]); eye(.32, z=.36)


def void_anchor():
    paint("#1c3d52", "#5d95ad", "#b8d4e0", "#2fdcff")
    for i in range(4):
        a = TAU * i / 4 + TAU / 8
        limb([(*at(a, .6), .05), (*at(a, 1.25), .12)], .13)
        c = [at(a - .34, 1.36), at(a - .16, 1.62), at(a + .16, 1.62), at(a + .34, 1.36), at(a + .14, 1.22), at(a - .14, 1.22)]
        poly(c, -.1, .16, P["plate"], .04); edge(c[:4], .17, .026, closed=False)
    poly(ring(8, .98, TAU / 16), -.24, .2, P["hull"], .10); torus(.72, .09, (0, 0, .24), mat=P["trim"]); torus(.90, .03, (0, 0, .2), mat=P["neon"])
    eye(.42, z=.36)


def mine_weaver():
    paint("#4a4220", "#94853e", "#ded08a", "#ffd21e")
    ball(.62, (-.5, 0, .05), P["hull"], (1.25, 1, .6)); ball(.42, (.45, 0, .05), P["plate"], (1, 1, .7))
    for s in (-1, 1):
        for i, x in enumerate((.55, .15, -.3, -.7)):
            limb([(x, s * .35, .1), (x + (.45 - i * .28), s * 1.0, .38), (x + (.75 - i * .5), s * 1.5, -.05)], .055)
        ball(.10, (.74, s * .16, .22), P["hot"], seg=14)
    for i in range(3):
        cyl(.13, .16, (-.85 + i * .34, 0, .40 - abs(i - 1) * .04), mat=P["dark"], n=18, bevel=.02); ball(.09, (-.85 + i * .34, 0, .48 - abs(i - 1) * .04), P["neon"], seg=14)
    cyl(.14, .4, (-1.35, 0, .05), (0, math.pi / 2, 0), P["trim"], 16, r2=.05)


def mirror_warden():
    paint("#33486a", "#dcebff", "#a9c4ea", "#9fe0ff")
    mir = metal("mir", "#eaf4ff", .06, 1)
    for i in range(6):
        a = TAU * i / 6
        q = [at(a - .42, 1.02), at(a - .34, 1.42), at(a, 1.54), at(a + .34, 1.42), at(a + .42, 1.02), at(a, 1.08)]
        poly(q, -.02, .10, mir, .03); edge(q, .11, .018)
        limb([(*at(a, .55), .05), (*at(a, 1.05), .05)], .05, P["trim"], False)
    poly(ring(12, .82), -.16, .2, P["hull"], .09); poly(ring(6, .60), .18, .34, mir, .06); eye(.28, z=.46)


def energy_thief():
    """A mechanical magpie: hooded, all claws, with the cage it hides loot in."""
    paint("#241b3a", "#54467e", "#e0b040", "#c6ff3d", "#fbffe0")
    # cage on its back, open to show the stolen ORBI drawn underneath
    for i in range(9):
        a = TAU * i / 9
        limb([(-.78 + .62 * math.cos(a), .62 * math.sin(a), -.18), (-.78 + .5 * math.cos(a), .5 * math.sin(a), .22), (-.78, 0, .44)], .035, P["trim"], False)
    torus(.62, .06, (-.78, 0, -.16), mat=P["trim"])
    # swept wings
    wing = [(.30, .22), (-.05, .62), (-.55, 1.22), (-1.25, 1.62), (-.92, 1.12), (-1.12, 1.02), (-.62, .70), (-.40, .30)]
    for pts in (wing, mirror(wing)):
        poly(pts, .0, .13, P["hull"], .05); poly(scale(pts, .74, -.38, .74 if pts is wing else -.74), .12, .2, P["plate"], .04)
        edge([pts[i] for i in ((1, 2, 3) if pts is wing else (6, 5, 4))], .16, .024, closed=False)
    # hooded head
    poly([(1.05, 0), (.62, .40), (.02, .46), (-.28, .28), (-.28, -.28), (.02, -.46), (.62, -.40)], .12, .40, P["hull"], .09)
    poly([(.92, 0), (.58, .28), (.1, .32), (-.05, 0), (.1, -.32), (.58, -.28)], .38, .52, P["plate"], .06)
    poly([(1.42, 0), (.92, .12), (.92, -.12)], .16, .30, P["trim"], .03)
    for y in (-.17, .17):
        ball(.11, (.60, y, .52), P["neon"], (1.5, .8, .6), 20)
    # grabbing claws
    for s in (-1, 1):
        limb([(.35, .40 * s, .1), (.92, .86 * s, .26), (1.46, .56 * s, .06)], .07)
        for k in (-.32, .06, .44):
            a = -.9 * s + k
            limb([(1.46, .56 * s, .06), (1.46 + .32 * math.cos(a * .5), .56 * s + .32 * math.sin(a), .02)], .035, P["trim"], False)


def cartographer():
    """A living astrolabe: rings, ticks and three map plates around one eye."""
    paint("#26304e", "#8593bd", "#e4bd62", "#59efff", "#eaffff")
    torus(1.42, .075, (0, 0, .05), mat=P["trim"]); torus(1.28, .03, (0, 0, .08), mat=P["neon"])
    for i in range(36):
        a = TAU * i / 36
        k = .17 if i % 3 == 0 else .09
        box((k, .035, .06), (*at(a, 1.42 - .11 - k / 2), .08), (0, 0, a), P["trim"])
    torus(1.0, .05, (0, 0, .16), (.34, .16, 0), P["plate"]); torus(.86, .035, (0, 0, .18), (-.30, .26, 0), P["neon"])
    for i in range(3):
        a = TAU * i / 3 + .35
        x, y = at(a, 1.30)
        c, s = math.cos(a), math.sin(a)
        quad = [(x + c * u - s * v, y + s * u + c * v) for u, v in ((-.20, -.42), (.24, -.36), (.24, .36), (-.20, .42))]
        poly(quad, .14, .26, P["hull"], .05); poly(scale(quad, .78, x, y), .25, .29, P["dim"], .02)
        for v in (-.2, 0, .2):
            tube([(x + c * -.08 - s * v, y + s * -.08 + c * v, .31), (x + c * .12 - s * v, y + s * .12 + c * v, .31)], .014, P["hot"])
    limb([(0, 0, .36), (1.12, 0, .30)], .035, P["trim"], False)
    poly([(1.36, 0), (1.02, .13), (1.10, 0), (1.02, -.13)], .27, .33, P["hot"], .01)
    poly([(-.86, 0), (-.40, .10), (-.40, -.10)], .27, .33, P["trim"], .01)
    poly(ring(8, .62), .06, .32, P["hull"], .08); poly(ring(8, .48), .3, .40, P["plate"], .05)
    eye(.27, 0, 0, .50)


def corruption_shell():
    """Black crystal that grows around a captive ORBI. The centre stays open."""
    import random
    rng = random.Random(11)
    paint("#120a1c", "#2c1838", "#4a2a5c", "#ff2f7d", "#ffd0e4", .22)
    glass = metal("glass", "#1a0d26", .16, .35)
    for i in range(17):
        a = TAU * i / 17 + rng.uniform(-.09, .09)
        r = rng.uniform(1.02, 1.12); long = rng.uniform(.45, 1.0) if i % 2 else rng.uniform(.28, .5)
        w = rng.uniform(.13, .22)
        base = at(a, r - .22)
        o = cyl(w, long + .3, (*at(a, r + long / 2 - .1), rng.uniform(-.05, .2)), (0, math.pi / 2 - rng.uniform(.0, .28), a), rng.choice([glass, P["plate"]]), 5, r2=.01)
        if i % 3 == 0:
            tube([(*base, .24), (*at(a + .08, r + .1), .28), (*at(a - .03, r + long * .7), .12)], .022, P["neon"], taper=lambda t: 1 - .8 * t)
    torus(.98, .11, (0, 0, .0), mat=glass, n=17); edge(ring(17, .95, .1, .90), .12, .02)


def worm():
    paint("#3a2358", "#7a55b8", "#cdb6f2", "#b56bff")
    b = [(1.18, 0), (.75, .52), (.2, .80), (-.92, .58), (-1.1, 0), (-.92, -.58), (.2, -.80), (.75, -.52)]
    poly(b, -.3, .2, P["hull"], .14)
    for k, x in enumerate((-.75, -.38, 0)):
        poly([(x + .18, 0), (x + .05, .62 + k * .06), (x - .24, .56 + k * .06), (x - .1, 0), (x - .24, -.56 - k * .06), (x + .05, -.62 - k * .06)], .16 + k * .06, .34 + k * .06, P["plate"], .05)
    for s in (-1, 1):
        limb([(.75, s * .4, .1), (1.25, s * .72, .2), (1.72, s * .26, .05)], .10)
        cyl(.08, .4, (1.80, s * .16, .02), (0, math.pi / 2, -s * .9), P["hot"], 14, r2=.01)
        ball(.10, (.62, s * .34, .42), P["neon"], seg=16)
    eye(.30, .32, z=.62)


def titan():
    paint("#1e4560", "#6fa8c4", "#cfe8f2", "#45dcff")
    b = [(-1.45, .18), (-.72, .64), (.72, .64), (1.45, .18), (1.12, -.52), (-1.12, -.52)]
    poly(b, -.3, .15, P["hull"], .12); edge(scale(b, .95), .16, .026); poly(scale(b, .72), .14, .34, P["plate"], .10)
    for x, y in ((-1.25, 0), (0, -.74), (1.25, 0), (0, .74)):
        cyl(.24, .5, (x, y, .05), mat=P["dark"], n=32, bevel=.05); torus(.18, .04, (x, y, .31), mat=P["trim"]); ball(.13, (x, y, .28), P["neon"], seg=20)
    for s in (-1, 1):
        for k in range(3):
            box((.16, .5, .1), (s * (.55 + k * .22), 0, .37), mat=P["trim"], bevel=.03)
    eye(.40, z=.56)


def archon():
    paint("#24386a", "#a8b8dc", "#ffd45a", "#35dcff")
    b = ring(16, 1.0, TAU / 32, .80)
    poly(b, -.3, .18, P["hull"], .09); edge(scale(b, .95), .19, .02); poly(ring(8, .74, TAU / 16), .16, .36, P["plate"], .08)
    for i in range(4):
        a = TAU * i / 4 + TAU / 8
        poly([at(a - .10, .5), at(a - .16, 1.0), at(a, 1.28), at(a + .16, 1.0), at(a + .10, .5)], .3, .48, P["trim"], .05)
        x, y = at(a, 1.02)
        ball(.09, (x, y, .5), P["neon"], seg=16)
        c = TAU * i / 4
        poly([at(c - .2, .86), at(c, 1.34), at(c + .2, .86)], .0, .16, P["plate"], .05)
    torus(.56, .05, (0, 0, .40), mat=P["neon"]); eye(.36, z=.56)


def omega():
    """Side view, like the original walking factory (up is -Y in canvas)."""
    paint(*FERRUM)
    for s in (-1, 1):
        box((.80, .60, .5), (s * .7, -.92, -.1), mat=P["dark"], bevel=.10)
        for k in (-.24, 0, .24):
            cyl(.12, .1, (s * .7 + k, -.94, .18), mat=P["trim"], n=24, bevel=.02)
        tube([(s * .7 - .4, -1.24, .1), (s * .7 + .4, -1.24, .1)], .04, P["neon"])
        limb([(s * .55, -.35, .1), (s * .82, -.62, .25), (s * .7, -.85, .1)], .13)
        cyl(.18, .9, (s * .5, 1.10, 0), (math.pi / 2, 0, 0), P["hull"], 32, .03); torus(.19, .05, (s * .5, 1.50, 0), (math.pi / 2, 0, 0), P["trim"], 32); torus(.185, .035, (s * .5, 1.2, 0), (math.pi / 2, 0, 0), P["neon"], 32)
        box((.80, .44, .4), (s * 1.26, .06, 0), mat=P["hull"], bevel=.07)
        for k in range(3):
            torus(.11, .035, (s * (1.02 + k * .25), .06, .22), mat=P["trim"], n=28)
        limb([(s * 1.0, -.1, .2), (s * 1.42, -.5, .3), (s * 1.76, -.36, .2)], .10); ball(.15, (s * 1.80, -.34, .2), P["neon"], seg=20)
    b = [(-.86, .85), (.86, .85), (.98, -.6), (-.98, -.6)][::-1]
    poly(b, -.3, .24, P["hull"], .10); edge(scale(b, .95), .25, .022); box((1.24, .74, .16), (0, .06, .28), mat=P["dark"], bevel=.05)
    for k in range(5):
        box((.13, .5, .08), (-.46 + k * .23, .06, .37), mat=P["neon"] if k % 2 else P["hot"], bevel=.02)
    box((1.4, .12, .14), (0, -.44, .30), mat=P["trim"], bevel=.03); cyl(.44, .3, (0, .68, .2), mat=P["trim"], n=40, bevel=.05); eye(.32, 0, .68, .46)


def solfernax():
    paint(*PYRA)
    rock = cracked("rock", "#4b3a4a", "#ff7a1c")
    for i in range(8):
        a = TAU * i / 8
        q = [(math.cos(a) * x - math.sin(a) * y, math.sin(a) * x + math.cos(a) * y) for x, y in ((.44, -.16), (.98, -.29), (1.10, 0), (.98, .29), (.44, .16))]
        poly(q, -.1, .26, rock, .06)
        x, y = at(a, .84)
        box((.2, .14, .06), (x, y, .30), (0, 0, a), P["neon"], .02)
    torus(.52, .08, (0, 0, .28), mat=P["trim"]); eye(.44, z=.40)


def scythe(phase, reach, sweep, width, z0, z1, mat, rim):
    """A hooked blade that spirals out of the maw and ends in a point."""
    steps = 22
    lead, trail = [], []
    for k in range(steps + 1):
        t = k / steps
        a = phase + sweep * t ** 1.15
        r = .58 + reach * t
        w = width * (1 - t) ** .72 * (1 + .35 * math.sin(math.pi * t))
        lead.append(at(a + w / r * .5, r + w * .12))
        trail.append(at(a - w / r * .5, r - w * .12))
    poly(lead + trail[::-1][1:], z0, z1, mat, .035)
    if rim:
        edge(lead[3:], z1 + .02, .017, P["neon"], False)


def devourer():
    """The Blackout itself: a maw that swallows light, dragged by its scythes."""
    paint("#1c1830", "#e4d9f2", "#8b7ab8", "#d946ef", "#ffd9a0", .5)
    rock = cracked("rock", "#4a4058", "#ff4a1c")
    under = cracked("under", "#2c2440", "#c2185b")
    blade = metal("blade", "#6f63a0", .34, .55, .14, 5)
    dark = metal("void", "#050309", .2, .9)
    for i in range(6):
        scythe(TAU * (i + .5) / 6, .78, .95, .62, -.30, -.06, under, False)
    for i in range(6):
        scythe(TAU * i / 6, 1.12, 1.18, .60, -.10, .16, blade, True)
        b = TAU * i / 6 + .30
        shard = [(.56, -.24), (.94, -.30), (1.20, -.05), (1.02, .22), (.56, .24)]
        poly([(math.cos(b) * x - math.sin(b) * y, math.sin(b) * x + math.cos(b) * y) for x, y in shard], .02, .34, rock, .06)
    torus(.68, .11, (0, 0, .34), mat=P["trim"], n=96)
    torus(.80, .035, (0, 0, .34), mat=P["neon"], n=96)
    cyl(.66, .2, (0, 0, .28), mat=dark)
    torus(.50, .05, (0, 0, .36), mat=glow("throat", "#ff3a12", 2.2), n=64)
    for i in range(14):
        a = TAU * i / 14
        r, half = (.24, .10) if i % 2 == 0 else (.36, .085)
        tooth = [(.66, -half), (r, 0), (.66, half)]
        poly([(math.cos(a) * x - math.sin(a) * y, math.sin(a) * x + math.cos(a) * y) for x, y in tooth], .40, .54, P["plate"], .02)
    ball(.15, (0, 0, .42), mat=glow("heart", "#ff6a2a", 2.4))
    ball(.075, (0, 0, .54), mat=dark)


def spin(pts, a):
    return [(math.cos(a) * x - math.sin(a) * y, math.sin(a) * x + math.cos(a) * y) for x, y in pts]


def pane(pts, z0, z1, tip, mat):
    """A shard whose face leans: each one keeps a different piece of the light."""
    n = len(pts)
    cx, cy = sum(x for x, _ in pts) / n, sum(y for _, y in pts) / n
    v = [(x, y, z0) for x, y in pts] + [(x, y, z1 + (x - cx) * tip[0] + (y - cy) * tip[1]) for x, y in pts]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))] + [(k, (k + 1) % n, n + (k + 1) % n, n + k) for k in range(n)]
    return mesh("pane", v, f, mat)


def reverse():
    """ES-27: ENERGY seen in a broken mirror. Nine shards, one for each energy that could have been there."""
    paint("#0d0b18", "#c9d2ea", "#6d5fc0", "#a98bff", "#ffffff", .22)
    glass = metal("glass", "#dfe6fb", .16, 1.0, .03, 3)
    smoke = metal("smoke", "#5b4fa6", .2, 1.0, .03, 3)
    black = metal("black", "#07060f", .08, 1.0)
    back = metal("back", "#1c1738", .35, .7, .08, 6)
    longs = (1.95, 1.34, 1.62, 1.22, 1.86, 1.40, 1.70, 1.26, 1.55)
    for i in range(9):
        a, long, side = TAU * i / 9 + .12 * math.sin(i * 2.3), longs[i], 1 if i % 2 else -1
        shard = [(.64, -.21), (1.0, -.30 * (1 + .2 * side)), (long, side * .10), (1.02, .20), (.66, .17)]
        poly(spin(shard, a), -.12, .04, back, .02)
        # Each one is broken in two, and its halves do not agree.
        cut = 1.0 + .10 * side
        inner = [(.70, -.17), (cut - .04, -.24), (cut + .02, .15), (.72, .13)]
        outer = [(cut + .05, -.235), (long - .10, side * .085), (cut + .10, .145)]
        pane(spin(inner, a), .04, .15, (.34 * math.cos(i * 1.9), .34 * math.sin(i * 1.9)), glass if i % 3 else smoke)
        pane(spin(outer, a), .04, .13, (.42 * math.cos(i * 2.7 + 1), .42 * math.sin(i * 2.7 + 1)), smoke if i % 3 else glass)
        tube([(*q, .09) for q in spin([(cut + .02, -.27), (cut + .06, .17)], a)], .012, P["neon"])
        for k in range(2):
            x, y = at(a + .30 + .12 * k, 1.42 + .26 * ((i + k) % 3) / 2)
            q = [(x + dx * (.42 - .14 * k), y + dy * (.42 - .14 * k)) for dx, dy in spin([(-.18, -.04), (.02, -.15), (.24, .05), (-.04, .10)], a * 2.3 + k)]
            pane(q, .06, .12, (.4 * math.sin(i + k), .4 * math.cos(i * 1.3)), glass)
    torus(.66, .085, (0, 0, .16), mat=P["trim"], n=96)
    torus(.66, .022, (0, 0, .255), mat=P["neon"], n=96)
    ball(.61, (0, 0, .12), black, (1, 1, .62), 64)
    # The face of ENERGY, turned: where there was light there is a hollow with a cold rim, and the smile hangs down.
    cold = glow("rim", "#e9e2ff", 2.0)
    for side in (-1, 1):
        x, y = side * .215, .10
        poly([(x - .125, y + side * .035 + .02), (x - .02, y + .115), (x + .125, y - side * .035 + .02), (x + .04, y - .13), (x - .06, y - .13)][::-1], .40, .475, cold, .012)
        poly([(x - .085, y + side * .025 + .01), (x - .015, y + .075), (x + .085, y - side * .025 + .01), (x + .028, y - .095), (x - .042, y - .095)][::-1], .40, .492, black, .008)
    tube([(-.20, -.31, .43), (-.10, -.235, .465), (0, -.215, .475), (.10, -.235, .465), (.20, -.31, .43)], .021, cold)
    for a0 in (.95, 2.9, 5.1):
        tube([(*at(a0, .60), .24), (*at(a0 + .16, .45), .38), (*at(a0 - .05, .34), .43)], .009, P["neon"])


def cacophony():
    """ES-27: an orchestra swallowed by one mouth: horns that point everywhere and strings that never agree."""
    paint("#2b1330", "#7a3d63", "#e2ab4e", "#ff5fc4", "#fff0c9", .4)
    brass = metal("brass", "#d79a3a", .24, 1.0, .06, 7)
    skin = metal("skin", "#a5786f", .62, .15, .12, 4)
    worn = metal("worn", "#6d3f55", .6, .2, .12, 5)
    inside = metal("inside", "#3a1016", .5, .6)
    voice = glow("voice", "#ff4fb8", 1.5)
    for i in range(7):
        a = TAU * i / 7 + (.10 if i % 2 else -.06)
        reach = 1.50 if i % 2 else 1.28
        bend = .20 if i % 2 else -.16
        path = [(.50, 0), (.78, bend * .55), (reach - .28, bend), (reach - .12, bend)]
        tube([(*q, .16) for q in spin(path, a)], .085, brass)
        x, y = spin([(reach, bend)], a)[0]
        cyl(.10, .36, (x, y, .16), (0, math.pi / 2, a), brass, 40, r2=.27)
        x, y = spin([(reach + .17, bend)], a)[0]
        cyl(.22, .03, (x, y, .16), (0, math.pi / 2, a), inside, 40)
        x, y = spin([(reach + .19, bend)], a)[0]
        torus(.20, .018, (x, y, .20), (0, math.pi / 2, a), voice, 40)
        torus(.265, .026, (x, y, .16), (0, math.pi / 2, a), brass, 40)
        for k in (.62, .80):
            x, y = spin([(k, bend * (k - .4))], a)[0]
            cyl(.05, .16, (x, y, .27), mat=P["trim"], n=20, bevel=.01)
    cyl(.74, .40, (0, 0, .10), mat=P["hull"], n=72, bevel=.05)
    torus(.74, .055, (0, 0, .30), mat=brass, n=96)
    cyl(.66, .05, (0, 0, .31), mat=skin, n=72)
    for r, w in ((.60, .016), (.47, .010), (.34, .010)):
        torus(r, w, (0, 0, .336), mat=worn, n=80)
    # Cymbals that nobody holds.
    for i in range(3):
        x, y = at(TAU * i / 3 + .52, 1.06)
        cyl(.23, .035, (x, y, .02), (.22, .16 * i, 0), brass, 48, r2=.05)
        torus(.225, .012, (x, y, .03), (.22, .16 * i, 0), P["trim"], 48)
    for i in range(14):
        x, y = at(TAU * i / 14, .74)
        cyl(.036, .20, (x, y, .30), mat=P["trim"], n=16, bevel=.008)
    # The skin of the drum is torn, and something looks through the tear.
    tear = [(-.50, .05), (-.30, .16), (-.12, .09), (.05, .21), (.24, .10), (.50, .02), (.26, -.12), (.08, -.05), (-.10, -.19), (-.30, -.07)]
    poly(tear[::-1], .33, .35, inside, .0)
    edge(tear, .355, .016, glow("wound", "#ff5fc4", 2.4))
    ball(.115, (.02, .0, .36), glow("pupil", "#ffe7a6", 2.6), (1, 1, .5), 32)
    ball(.05, (.05, .0, .43), P["dark"], seg=20)
    for k, (a0, a1) in enumerate(((.5, 2.7), (3.5, 5.7), (1.7, 4.4))):
        x0, y0 = at(a0, .72)
        x1, y1 = at(a1, .72)
        tube([(x0, y0, .40), ((x0 + x1) / 2 * .8, (y0 + y1) / 2 * .8, .47), (x1, y1, .40)], .011, P["neon"] if k % 2 else P["hot"])


NULA = ("#12303a", "#d9d2bf", "#8fb6b0", "#7ff3e6")


def sweep(a0, a1, r0, r1, n=24):
    return [at(a0 + (a1 - a0) * k / n, r0 + (r1 - r0) * k / n) for k in range(n + 1)]


def bend(pts, n=9, closed=False):
    """The same points, joined by a curve that passes through all of them."""
    m, out = len(pts), []
    get = (lambda i: pts[i % m]) if closed else (lambda i: pts[max(0, min(m - 1, i))])
    for i in range(m if closed else m - 1):
        a, b, c, d = get(i - 1), get(i), get(i + 1), get(i + 2)
        for j in range(n):
            t = j / n
            out.append(tuple(.5 * (2 * q + (r - p) * t + (2 * p - 5 * q + 4 * r - w) * t * t + (3 * q - p - 3 * r + w) * t ** 3)
                             for p, q, r, w in zip(a, b, c, d)))
    return out if closed else out + [tuple(pts[-1])]


def ear(cx, cy, a, k, flesh, bone, lines=4):
    """A listening fin: thin skin between ribs, folded towards whatever makes a sound."""
    outer = [(cx + math.cos(a + t) * k * r, cy + math.sin(a + t) * k * r) for t, r in
             ((-.95, .42), (-.70, .86), (-.40, 1.10), (-.08, 1.20), (.24, 1.12), (.52, .90), (.78, .52))]
    outer = bend(outer)
    poly([(cx, cy)] + outer, -.02, .05, flesh, .02)
    for i in range(lines):
        t = -.82 + 1.5 * i / (lines - 1)
        r = 1.13 - .5 * abs(t + .06) ** 1.6
        tube(bend([(cx, cy, .08), (cx + math.cos(a + t * .7) * k * r * .55, cy + math.sin(a + t * .7) * k * r * .55, .16),
              (cx + math.cos(a + t) * k * r, cy + math.sin(a + t) * k * r, .06)]), .026 * k ** .5, bone, taper=lambda u: 1.25 - u)
    tube([(x, y, .055) for x, y in outer], .016, P["dim"])


def murmur():
    """ES-28: it has no eyes. It drifts with its two fins open and only knows what it hears."""
    paint(*NULA, hot="#eafffb", hull_rough=.55)
    flesh, bone = metal("flesh", "#1c4a54", .5, .25, .1, 4), metal("bone", "#efe7d2", .4, .1, .08, 7)
    for side in (-1, 1):
        ear(.10, side * .30, side * 1.28, 1.22, flesh, bone)
        ear(-.30, side * .26, side * 2.15, .74, flesh, bone, 3)
    body = [(.86, 0), (.70, .24), (.34, .40), (-.16, .38), (-.62, .20), (-1.0, .07), (-1.0, -.07), (-.62, -.20), (-.16, -.38), (.34, -.40), (.70, -.24)]
    poly(bend(body, 5, True)[::-1], -.10, .20, P["hull"], .09)
    for x, w, l in ((.44, .30, .30), (.10, .30, .28), (-.22, .24, .26), (-.50, .16, .22)):
        poly([(x + l * .62, 0), (x + .02, w), (x - l * .42, w * .72), (x - l * .20, 0), (x - l * .42, -w * .72), (x + .02, -w)][::-1], .18, .30, bone, .04)
    tube(bend([(-.95, 0, .05), (-1.30, .10, .02), (-1.62, -.08, 0), (-1.95, .05, 0)]), .05, P["hull"], taper=lambda u: 1.1 - u * .9)
    # Where a face would be there is a smooth plate with a groove that shivers.
    ball(.23, (.64, 0, .16), bone, (1.15, 1, .6), 40)
    for k in range(3):
        tube([(.60 + .07 * k, -.13 + .025 * k, .29 - .012 * k), (.66 + .07 * k, 0, .315 - .02 * k), (.60 + .07 * k, .13 - .025 * k, .29 - .012 * k)], .012, P["neon"])


def stalker():
    """ES-28: the one that follows a sound to its end. All its head is a horn."""
    paint(*NULA, hot="#ffffff", hull_rough=.5)
    flesh, bone = metal("flesh", "#163b45", .48, .3, .1, 4), metal("bone", "#e6dcc3", .38, .1, .08, 6)
    for i, x in enumerate((.18, -.18, -.52)):
        for side in (-1, 1):
            r = 1.18 - .14 * i
            tube(bend([(x, side * .26, .10), (x - .06 - .10 * i, side * .70 * r, .30), (x - .40 - .12 * i, side * 1.14 * r, .08), (x - .78 - .16 * i, side * 1.38 * r, -.10)]), .060, bone, taper=lambda u: 1.25 - u * .95)
            poly([(x - .02, side * .30), (x - .16 - .1 * i, side * .80 * r), (x - .52 - .1 * i, side * .96 * r), (x - .34, side * .32)][::side], .0, .06, flesh, .02)
    poly(bend([(.55, .20), (.20, .38), (-.42, .33), (-.98, .10), (-1.55, .02), (-1.55, -.02), (-.98, -.10), (-.42, -.33), (.20, -.38), (.55, -.20)], 5, True), -.10, .22, P["hull"], .09)
    for k in range(6):
        x, w = .18 - .24 * k, .32 - .040 * k
        poly([(x + .16, 0), (x - .02, w), (x - .15, w * .8), (x - .05, 0), (x - .15, -w * .8), (x - .02, -w)][::-1], .20, .34 - .012 * k, bone, .035)
    # The horn: rings that grow, and a dark mouth where the sound goes in.
    for k in range(6):
        torus(.17 + .064 * k, .040, (.50 + .125 * k, 0, .20 + .012 * k), (0, math.pi / 2, 0), bone if k % 2 == 0 else P["hull"], 48)
    cyl(.20, .46, (.72, 0, .20), (0, math.pi / 2 - .22, 0), P["hull"], 48, r2=.33)
    lean = (0, math.pi / 2 - .82, 0)
    torus(.50, .062, (1.12, 0, .36), lean, bone, 72)
    torus(.36, .024, (1.13, 0, .36), lean, P["neon"], 64)
    torus(.21, .018, (1.10, 0, .34), lean, P["dim"], 48)
    cyl(.46, .03, (1.09, 0, .33), lean, P["dark"], 48)
    for a in (-.9, -.32, .32, .9):
        tube(bend([(1.24, .44 * math.sin(a), .58), (1.44, .60 * math.sin(a), .62), (1.72, .80 * math.sin(a), .50)]), .018, P["neon"], taper=lambda u: 1.25 - u)


def listener():
    """ES-28: El Gran Oído. A shell that is an ear, and an ear that is a mouth."""
    paint("#0f2a33", "#d9d2bf", "#87b3ab", "#6ff0e0", "#f4fffd", .5)
    flesh, bone, old = metal("flesh", "#174550", .46, .25, .1, 4), metal("bone", "#efe6cf", .36, .12, .1, 5), metal("old", "#a99f86", .5, .1, .14, 5)
    for i in range(16):
        a = TAU * i / 16
        reach = 1.62 + .24 * math.sin(i * 2.4)
        pts = [(*at(a, .95), .02), (*at(a + .16, 1.25), .10), (*at(a + .05, 1.45), .05), (*at(a + .28, reach), -.04)]
        tube(bend(pts), .066, flesh, taper=lambda u: 1.3 - u)
        x, y = at(a + .28, reach)
        ball(.050, (x, y, -.02), P["neon"], seg=16)
    cyl(1.16, .26, (0, 0, -.02), mat=P["hull"], n=96, bevel=.08)
    # The spiral: each turn thinner and higher, as in the inside of an ear.
    turns, n = 2.35, 130
    path = []
    for k in range(n + 1):
        t = k / n
        a, r = -.5 + TAU * turns * t, 1.02 * (1 - t) ** .82 + .05
        path.append((*at(a, r), .20 + .52 * t))
    tube(path, .245, bone, taper=lambda u: 1.12 - .86 * u)
    for k in range(4, n - 4, 5):
        t = k / n
        x, y, z = path[k]
        a = -.5 + TAU * turns * t
        w = .245 * (1.12 - .86 * t)
        nx, ny = math.cos(a), math.sin(a)
        tube([(x + nx * w * 1.02, y + ny * w * 1.02, z + .02), (x + nx * w * .45, y + ny * w * .45, z + w * .92), (x - nx * w * .45, y - ny * w * .45, z + w * .92), (x - nx * w * 1.02, y - ny * w * 1.02, z + .02)], .018 + .010 * (1 - t), old)
    tube([(p[0], p[1], p[2] + .245 * (1.12 - .86 * k / n) + .012) for k, p in enumerate(path)], .014, P["neon"])
    # The mouth where the first turn opens.
    x, y = at(-.5, 1.04)
    out = -.5 - math.pi / 2
    cx, cy = x + math.cos(out) * .22, y + math.sin(out) * .22
    lean = (0, math.pi / 2 - .95, out)
    torus(.40, .085, (cx, cy, .34), lean, bone, 72)
    cyl(.38, .04, (cx, cy, .30), lean, P["dark"], 56)
    torus(.29, .026, (cx, cy, .34), lean, P["neon"], 56)
    torus(.16, .020, (cx, cy, .32), lean, P["dim"], 48)
    ball(.13, (0, 0, .78), P["hot"], (1, 1, .6), 32)
    torus(.19, .035, (0, 0, .76), mat=P["trim"], n=48)


# -------------------------------------------------------------------- living worlds (ES-29)
TIDE = ("#17406f", "#dfe9fb", "#ff9a7d", "#5fd6ff")


def fin(pts, ribs, skin, bone, z0=-.02, z1=.05, r=.03):
    """A sheet of skin held by its bones."""
    poly(bend(pts, 7, True), z0, z1, skin, .015)
    for rib in ribs:
        tube(bend([(x, y, z1 + .02) for x, y in rib]), r, bone, taper=lambda u: 1.25 - u)


def pincer():
    """ES-29: it walks on the bed, and when the sea comes back it closes and waits."""
    paint(*TIDE, hot="#eafaff", hull_rough=.4)
    pearl, coral = metal("pearl", "#e7eefb", .24, .35, .08, 5), metal("coral", "#ff8a6d", .34, .3, .08, 6)
    for side in (-1, 1):
        for i, a in enumerate((1.45, 1.95, 2.5)):
            x, y = at(a, .72)
            tube(bend([(x, side * y, .02), (x * 1.5 - .05 * i, side * y * 1.55, .24), (x * 1.75 - .22 * i, side * y * 1.98, -.12)]), .075, coral, taper=lambda u: 1.3 - u * .95)
        # The claws: a thumb and a hand as big as its body.
        tube(bend([(.42, side * .58, .10), (.80, side * 1.02, .20), (1.10, side * 1.02, .18)]), .12, P["hull"], taper=lambda u: 1.0 + u * .2)
        big = 1.0 if side > 0 else .80
        hand = [(1.00, .78), (1.32, .50), (1.78, .46), (2.08, .72), (1.72, .80), (1.52, .92), (1.80, 1.10), (1.94, 1.36), (1.46, 1.46), (1.10, 1.24)]
        poly([(1.06 + (x - 1.06) * big, side * (1.0 + (y - 1.0) * big)) for x, y in bend(hand, 5, True)][::side], .02, .36, coral, .07)
        for t in (1.62, 1.78, 1.92):
            ball(.045 * big, (1.06 + (t - 1.06) * big, side * (1.0 + (.80 - 1.0) * big), .34), pearl, seg=16)
    shell = [(.78, 0), (.66, .46), (.24, .80), (-.30, .86), (-.76, .58), (-.92, 0), (-.76, -.58), (-.30, -.86), (.24, -.80), (.66, -.46)]
    poly(bend(shell, 6, True)[::-1], -.12, .22, P["hull"], .10)
    poly(bend([(x * .86 - .02, y * .86) for x, y in shell], 6, True)[::-1], .18, .30, P["plate"], .06)
    # A shell of the sea: its ribs open from the hinge like a fan.
    for k in range(9):
        a = (k - 4) * .30
        long = 1.42 - .10 * abs(k - 4) ** 1.25
        tube(bend([(-.74, .03 * (k - 4), .30), (-.74 + long * .5 * math.cos(a), long * .56 * math.sin(a), .47 - .02 * abs(k - 4)), (-.74 + long * math.cos(a), long * .92 * math.sin(a), .27)]), .072, pearl if k % 2 == 0 else P["hull"], taper=lambda u: .45 + u * .95)
    ball(.15, (-.76, 0, .30), coral, (1, 1.5, .8), 28)
    for side in (-1, 1):
        tube([(.66, side * .20, .22), (.92, side * .27, .40)], .045, P["hull"])
        ball(.10, (.95, side * .28, .44), P["hot"], seg=24)
    edge(bend([(x * .94, y * .94) for x, y in shell], 6, True), .255, .018, P["neon"])


def remora():
    """ES-29: it comes in with the sea. The plate on its head holds on to whatever it catches."""
    paint(*TIDE, hot="#eafaff", hull_rough=.36)
    skin, pale = metal("skin", "#1d5a92", .34, .4, .08, 5), metal("pale", "#d6e6fb", .26, .35, .06, 6)
    for side in (-1, 1):
        wing = [(.62, side * .20), (.42, side * .80), (-.02, side * 1.42), (-.34, side * 1.66), (-.36, side * 1.10), (-.52, side * .62), (-.60, side * .18)]
        fin(wing if side < 0 else wing, [[(.40, side * .26), (.16, side * .90), (-.28, side * 1.56)], [(.10, side * .28), (-.06, side * .78), (-.32, side * 1.22)], [(-.22, side * .24), (-.30, side * .52), (-.46, side * .78)]], skin, P["neon"], r=.024)
        fin([(-.92, side * .06), (-1.10, side * .34), (-1.42, side * .56), (-1.24, side * .10)], [], skin, P["neon"])
    body = [(1.02, 0), (.92, .24), (.52, .36), (-.10, .32), (-.72, .16), (-1.20, .05), (-1.20, -.05), (-.72, -.16), (-.10, -.32), (.52, -.36), (.92, -.24)]
    poly(bend(body, 6, True)[::-1], -.10, .24, P["hull"], .10)
    poly(bend([(.92, 0), (.82, .19), (.46, .25), (.16, .17), (.08, 0), (.16, -.17), (.46, -.25), (.82, -.19)], 6, True)[::-1], .20, .32, pale, .04)
    for k in range(6):
        x = .22 + .115 * k
        w = .13 + .035 * math.sin(k / 5 * math.pi)
        for side in (-1, 1):
            tube([(x, side * .02, .335), (x - .05, side * w, .325)], .020, P["dark"])
    tube(bend([(-1.15, 0, .06), (-1.50, .10, .04), (-1.84, -.06, .02), (-2.12, .06, 0)]), .055, P["hull"], taper=lambda u: 1.2 - u)
    for side in (-1, 1):
        ball(.07, (.80, side * .28, .20), P["hot"], seg=20)


def undertow():
    """ES-29: La Resaca. The size of an island, and all its back is a whirlpool that never closes."""
    paint("#0f2c55", "#cfe0fb", "#ff9a7d", "#58d4ff", "#f2fdff", .42)
    skin, bone, coral = metal("skin", "#164a83", .38, .35, .1, 4), metal("bone", "#e4ecfb", .26, .3, .08, 5), metal("coral", "#ff8a6d", .36, .3, .08, 6)
    for side in (-1, 1):
        wing = [(.98, side * .34), (.86, side * .92), (.40, side * 1.52), (-.24, side * 2.02), (-.66, side * 2.14), (-.58, side * 1.62), (-.82, side * 1.24), (-.74, side * .86), (-1.02, side * .52), (-.94, side * .18)]
        poly(bend(wing, 7, True)[::1 if side < 0 else -1] if side < 0 else bend(wing, 7, True), -.06, .06, skin, .03)
        for k, (a, b, c) in enumerate((((.72, .42), (.42, 1.14), (-.56, 2.02)), ((.40, .46), (.10, 1.02), (-.52, 1.56)), ((.02, .44), (-.22, .82), (-.70, 1.18)), ((-.36, .36), (-.56, .52), (-.86, .72)))):
            tube(bend([(a[0], side * a[1], .10), (b[0], side * b[1], .12), (c[0], side * c[1], .08)]), .055 - .006 * k, bone, taper=lambda u: 1.35 - u * 1.05)
        for t in range(7):
            u = t / 6
            ball(.034 + .012 * (t % 2), (.80 - 1.28 * u, side * (.98 + 1.02 * u - .1 * u * u), .10), P["neon"], seg=14)
        # The horns that lead whatever it swallows to its mouth.
        tube(bend([(.90, side * .36, .10), (1.28, side * .56, .16), (1.56, side * .44, .12), (1.62, side * .24, .06)]), .095, coral, taper=lambda u: 1.3 - u * .85)
        tube(bend([(-.96, side * .22, .04), (-1.40, side * .40, .02), (-1.78, side * .20, 0), (-2.10, side * .46, -.02)]), .05, P["hull"], taper=lambda u: 1.35 - u * 1.1)
    body = [(1.18, 0), (1.10, .32), (.66, .60), (.02, .66), (-.62, .44), (-1.12, .14), (-1.12, -.14), (-.62, -.44), (.02, -.66), (.66, -.60), (1.10, -.32)]
    poly(bend(body, 7, True)[::-1], -.14, .30, P["hull"], .14)
    # The whirlpool: arms of light that go down into the dark.
    cyl(.50, .10, (.02, 0, .30), mat=P["dark"], n=72, bevel=.03)
    for arm in range(5):
        pts = []
        for k in range(26):
            t = k / 25
            a, r = TAU * arm / 5 + t * 3.3, .54 * (1 - t) ** .8 + .05
            pts.append((.02 + math.cos(a) * r, math.sin(a) * r, .40 - .03 * t))
        tube(pts, .036, P["neon"] if arm % 2 else bone, taper=lambda u: 1.35 - u)
    ball(.10, (.02, 0, .40), P["hot"], (1, 1, .5), 32)
    torus(.56, .050, (.02, 0, .33), mat=bone, n=96)
    # The mouth, with its row of teeth.
    for k in range(9):
        a = (k - 4) * .20
        poly([(1.05 + .10 * math.cos(a), .36 * math.sin(a * 1.6) + .035), (1.32 + .05 * math.cos(a), .36 * math.sin(a * 1.6)), (1.05 + .10 * math.cos(a), .36 * math.sin(a * 1.6) - .035)][::-1], .10, .20, bone, .012)
    for side in (-1, 1):
        ball(.085, (.86, side * .40, .32), P["hot"], seg=24)
        torus(.11, .024, (.86, side * .40, .32), mat=coral, n=32)


def nest():
    """ES-29: what the sea hides. Eggs with a light inside, held by a crown of coral."""
    paint(*TIDE, hot="#dff6ff", hull_rough=.6)
    rock_, coral, egg = metal("rock", "#2b4468", .75, .1, .1, 4), metal("coral", "#ff8468", .42, .15, .1, 6), metal("egg", "#bfe4ff", .16, .1, .05, 5)
    egg.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = rgb("#2aa9ff")
    egg.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = .55
    poly(bend([(*at(TAU * i / 11, 1.02 + .16 * math.sin(i * 2.7)),) for i in range(11)], 5, True), -.20, .06, rock_, .10)
    for i in range(13):
        a = TAU * i / 13
        r = 1.36 + .22 * math.sin(i * 3.1)
        tube(bend([(*at(a, .88), .02), (*at(a + .10, 1.14), .26), (*at(a - .04, r), .20)]), .10, coral if i % 3 else P["plate"], taper=lambda u: 1.25 - u * .8)
        x, y = at(a - .04, r)
        ball(.075, (x, y, .20), P["neon"] if i % 3 == 0 else coral, seg=18)
    for i, (x, y, r) in enumerate(((0, 0, .42), (.52, .22, .30), (-.44, .38, .31), (-.38, -.42, .33), (.34, -.50, .29), (.08, .66, .24), (-.76, -.04, .23), (.76, -.18, .22))):
        ball(r, (x, y, .20 + r * .35), egg, (1, 1, 1.1), 40)
        ball(r * .34, (x + r * .16, y - r * .1, .20 + r * 1.22), P["hot"], (1, 1, .4), 20)


LIVE = ("#2f6a48", "#a9ec86", "#ffd36b", "#7dffb0")


def leaf(root, a, long, wide, skin, vein, z=.06, lift=.16):
    c, n = math.cos(a), math.sin(a)
    shape = [(0, 0), (.22, .30), (.55, .50), (.84, .30), (1.0, 0), (.84, -.30), (.55, -.50), (.22, -.30)]
    put_ = lambda u, v: (root[0] + c * u * long - n * v * wide, root[1] + n * u * long + c * v * wide)
    poly([put_(u, v) for u, v in bend(shape, 5, True)][::-1], z - .03, z + .05, skin, .025)
    tube(bend([(*put_(0, 0), z + .05), (*put_(.5, .02), z + lift * .5), (*put_(.98, 0), z + .05)]), .028, vein, taper=lambda u: 1.3 - u)
    for k in (.30, .52, .72):
        for side in (-1, 1):
            tube([(*put_(k, 0), z + .07), (*put_(k + .16, side * .30 * (1.1 - k * .5)), z + .06)], .014, vein)


def sprout(angry):
    paint(*LIVE, hot="#fffbe0", hull_rough=.5)
    skin = metal("skin", "#5fcf6d" if not angry else "#a83a52", .42, .1, .08, 5)
    vein = P["neon"] if not angry else glow("rage", "#ff7a6b", 1.3)
    seed = metal("seed", "#f2ddb0" if not angry else "#5a2036", .38, .12, .1, 5)
    if angry:
        # Its leaves close into thorns.
        for i in range(9):
            a = 1.15 + (TAU - 2.3) * i / 8
            poly([(*at(a - .16, .50),), (*at(a + .05, 1.26 + .24 * (i % 2)),), (*at(a + .16, .50),)][::1], .02, .22, skin, .03)
        for side in (-1, 1):
            tube(bend([(.42, side * .34, .18), (.92, side * .56, .26), (1.26, side * .22, .20)]), .075, skin, taper=lambda u: 1.3 - u)
    else:
        for a, l, w in ((1.75, 1.22, .74), (-1.75, 1.22, .74), (2.55, 1.0, .56), (-2.55, 1.0, .56)):
            leaf((-.06, 0), a, l, w, skin, vein)
        for side in (-1, 1):
            tube(bend([(.44, side * .14, .34), (.82, side * .34, .56), (1.10, side * .26, .60)]), .022, vein)
            ball(.065, (1.12, side * .25, .60), P["trim"], seg=18)
    ball(.56, (.06, 0, .16), seed, (1.10, .96, .80), 56)
    for i in range(5):
        a = TAU * i / 5 + math.pi
        tube(bend([(-.20 + .1 * math.cos(a), .1 * math.sin(a), .60), (-.20 + .40 * math.cos(a), .40 * math.sin(a), .48), (-.18 + .56 * math.cos(a), .52 * math.sin(a), .22)]), .035, skin, taper=lambda u: 1.3 - u * .8)
    for side in (-1, 1):
        x, y = .46, side * .22
        ball(.115, (x, y, .46), metal("eye", "#1a1522", .15, .2), (1, 1, .8), 24)
        ball(.050, (x + .05, y - .02, .555), P["hot"] if not angry else glow("glare", "#ffd166", 1.5), (1, 1, .5), 16)
        if angry:
            tube([(x - .06, side * .09, .60), (x + .10, side * .36, .58)][::1], .030, P["dark"])


def blight():
    """ES-29: a piece of the Blackout that eats what is alive."""
    paint("#2a1533", "#5b3570", "#c7ff52", "#c7ff52", "#f3ffd0", .5)
    rot, thorn = metal("rot", "#3a1d47", .5, .2, .12, 4), metal("thorn", "#8d5bb0", .35, .3, .1, 6)
    for k in range(6):
        x, r = .56 - .34 * k, .46 - .035 * abs(k - 1.4) * 1.5 - .02 * k
        ball(r, (x, .07 * math.sin(k * 1.7), .06), rot if k % 2 else P["plate"], (.62, 1, .72), 36)
        for side in (-1, 1):
            tube(bend([(x, side * r * .8, .10), (x - .10, side * (r + .34), .20), (x - .34, side * (r + .56 - .04 * k), .02)]), .055, thorn, taper=lambda u: 1.35 - u * 1.2)
        ball(.075, (x - .02, .07 * math.sin(k * 1.7), .06 + r * .70), P["neon"], (1.3, 1, .5), 18)
    for side in (-1, 1):
        tube(bend([(.74, side * .20, .10), (1.12, side * .46, .16), (1.42, side * .16, .10)]), .085, thorn, taper=lambda u: 1.3 - u)
        ball(.085, (.82, side * .19, .30), P["hot"], seg=20)
    torus(.15, .045, (.98, 0, .12), (0, math.pi / 2 - .5, 0), P["neon"], 32)


def tizon():
    """ES-29: El Tizón. It grew inside the heart of the world and does not mean to leave."""
    paint("#241030", "#5b3570", "#c7ff52", "#c7ff52", "#f7ffdc", .5)
    rot, thorn, flesh = metal("rot", "#33163f", .55, .2, .14, 3), metal("thorn", "#8f5cb4", .34, .3, .1, 5), metal("flesh", "#742a5c", .4, .15, .1, 4)
    for i in range(11):
        a = TAU * i / 11
        long = 1.86 + .22 * math.sin(i * 2.3)
        pts = bend([(*at(a, .70), .02), (*at(a + .20, 1.10), .22), (*at(a + .02, 1.46), .12), (*at(a + .34, long), -.02)])
        tube(pts, .155, rot if i % 2 else flesh, taper=lambda u: 1.25 - u * 1.05)
        for t in (5, 10, 15, 20):
            x, y, z = pts[t]
            for side in (-1, 1):
                b = a + side * 1.25
                w = .15 * (1.25 - t / len(pts) * 1.05)
                poly([(x + math.cos(b) * w * .6 - math.sin(b) * .05, y + math.sin(b) * w * .6 + math.cos(b) * .05), (x + math.cos(b) * (w + .17), y + math.sin(b) * (w + .17)), (x + math.cos(b) * w * .6 + math.sin(b) * .05, y + math.sin(b) * w * .6 - math.cos(b) * .05)][::-1], z, z + .07, thorn, .01)
    cyl(1.00, .30, (0, 0, .02), mat=rot, n=64, bevel=.12)
    for ring_, (n, r0, r1, z) in enumerate(((13, .60, 1.12, .14), (10, .42, .84, .28), (7, .26, .56, .42))):
        for i in range(n):
            a = TAU * i / n + ring_ * .22
            w = .20 - .02 * ring_
            poly([(*at(a - w, r0),), (*at(a, r1),), (*at(a + w, r0),)], z, z + .12, thorn if ring_ != 1 else flesh, .025)
    ball(.36, (0, 0, .46), glow("sick", "#b6f53a", 1.2), (1, 1, .6), 48)
    # Three mouths, and all of them are open.
    for i in range(3):
        a = TAU * i / 3 + .4
        x, y = at(a, .20)
        ball(.115, (x, y, .66), P["dark"], (1, 1, .5), 24)
        for k in range(6):
            b = TAU * k / 6
            tube([(x + math.cos(b) * .12, y + math.sin(b) * .12, .70), (x + math.cos(b) * .05, y + math.sin(b) * .05, .74)], .020, P["hot"], taper=lambda u: 1.3 - u)
    for i in range(9):
        a = TAU * i / 9 + .2
        x, y = at(a, .94)
        ball(.060, (x, y, .24), P["neon"], seg=16)


def solfernax_ring(r, n, w):
    paint(*PYRA)
    torus(r, w, (0, 0, 0), mat=metal("dk", "#4a3630", .5, .6, .15, 5), n=128); torus(r, w * .34, (0, 0, w * .92), mat=P["neon"], n=128)
    for i in range(n):
        a = TAU * i / n
        q = [(math.cos(a) * x - math.sin(a) * y, math.sin(a) * x + math.cos(a) * y) for x, y in ((r - .18, -.15), (r + .16, -.12), (r + .30, 0), (r + .16, .12), (r - .18, .15))]
        poly(q, -.08, .2, P["trim"] if i % 2 else P["plate"], .04)


ART = {
    "CRAWLER": crawler, "PARASITE": parasite, "DRONE": drone, "SPLITTER": splitter, "SIEGE_PRISM": siege_prism,
    "RAILCUTTER": railcutter, "SKY_SPECTER": sky_specter, "BEACON_PRISM": beacon_prism, "ION_SAIL": ion_sail, "SPAN_WARDEN": span_warden,
    "SHADE_GEAR": shade_gear, "M9_WELDER": m9_welder, "FOUNDRY_CLAW": foundry_claw, "OXIDE_MODULATOR": oxide_modulator, "FERRITE_FOREMAN": ferrite_foreman,
    "EMBER_SKATER": ember_skater, "SLAG_SPEAR": slag_spear, "LAVA_DREDGER": lava_dredger, "CINDERLING": cinderling, "CALDERA_SERAPH": caldera_seraph,
    "RIFT_HUNTER": rift_hunter, "SWARM_REAVER": swarm_reaver, "VOID_ANCHOR": void_anchor, "MINE_WEAVER": mine_weaver, "MIRROR_WARDEN": mirror_warden,
    "ENERGY_THIEF": energy_thief, "FORMATION_CARTOGRAPHER": cartographer, "CORRUPTION_SHELL": corruption_shell,
    "BOSS_WORM": worm, "BOSS_TITAN": titan, "BOSS_ARCHON": archon, "BOSS_OMEGA": omega, "BOSS_SOLFERNAX": solfernax, "BOSS_DEVOURER": devourer,
    "BOSS_REVERSE": reverse, "BOSS_CACOPHONY": cacophony,
    "NULA_MURMUR": murmur, "NULA_STALKER": stalker, "NULA_LISTENER": listener,
    "TIDE_PINCER": pincer, "TIDE_REMORA": remora, "TIDE_UNDERTOW": undertow, "TIDE_NEST": nest,
    "SYMBIA_SPROUT_CALM": lambda: sprout(False), "SYMBIA_SPROUT": lambda: sprout(True), "SYMBIA_BLIGHT": blight, "SYMBIA_TIZON": tizon,
    "SOLFERNAX_RING_OUTER": lambda: solfernax_ring(1.62, 8, .075), "SOLFERNAX_RING_INNER": lambda: solfernax_ring(1.24, 8, .05),
}

for kind, build in ART.items():
    if ONLY and kind not in ONLY:
        continue
    big = kind.startswith("BOSS") or kind.startswith("SOLF") or kind in ("NULA_LISTENER", "TIDE_UNDERTOW", "SYMBIA_TIZON")
    side = 720 if big else 360
    reset(SAMPLES, (side, side))
    world("#46557a", .95)
    for lamp in (area((-3, 4, 7), (0, 0, 0), 4, 700), area((5, -3, 3), (0, 0, 0), 3, 210, "#9fc0ff"), area((-5, -3, 2.5), (0, 0, 0), 3, 170, "#ffb27a")):
        lamp.data.shape = "DISK"
    build()
    top_camera(4.4)
    render(f"{OUT}/{kind}.png")
