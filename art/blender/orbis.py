"""ORBI followers: gear body per evolution stage + glass core with neon emblem."""
import math
import sys
import os
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa

OUT = sys.argv[1]
ONLY = sys.argv[2].split(",") if len(sys.argv) > 2 else None
COLORS = {"FOTON": "#7cff56", "HYDRO": "#38bdf8", "AERO": "#cfeaff", "TERMO": "#ff5a36",
          "MAGNE": "#dde7f2", "ATON": "#ff4db8", "KINETRIX": "#facc15",
          "H2NOVA": "#38d9ed", "QUANTUM": "#ba53ff", "GAIA": "#72cf4f"}
FRAME = 3.0  # the solid silhouette has radius 1; the rest is room for glow


def lights(reflect=True):
    world("#3a4866", .9)
    for lamp in (area((-3, 4, 6), (0, 0, 0), 4.0, 620),
                 area((4, -2, 3), (0, 0, 0), 3.0, 190, "#8fb7ff"),
                 area((0, -5, 2.5), (0, 0, 0), 3.0, 120, "#ffd9a0")):
        lamp.data.shape = "DISK"
        lamp.visible_glossy = reflect


def body(stage, color):
    dark = metal("dark", "#4a5164", .38, .9, .1, 9)
    steel = metal("steel", "#c3ccdb", .3, .9, .08, 12)
    trim = metal("trim", "#f0b64a" if stage >= 3 else "#8f99ad", .28)
    neon = glow("neon", color, 1.25)
    # Armoured bezel around the glass core.
    torus(.60, .105, (0, 0, .02), mat=dark)
    torus(.60, .035, (0, 0, .125), mat=trim)
    cyl(.70, .16, (0, 0, -.09), mat=dark, bevel=.03)
    torus(.735, .030, (0, 0, .02), mat=neon)
    studs = {1: 4, 2: 6, 3: 8, 4: 8}[stage]
    outer = {1: .90, 2: .95, 3: 1.0, 4: 1.0}[stage]
    half = {1: .30, 2: .25, 3: .215, 4: .215}[stage]
    for i in range(studs):
        a = math.tau * i / studs + math.pi / 2
        c, s = math.cos(a), math.sin(a)

        def at(r, z=0.0):
            return (c * r, s * r, z)
        box((.15, half * 1.25, .24), at(.76, -.01), (0, 0, a), dark, .03)
        box((.10, half, .20), at(outer - .10, -.01), (0, 0, a), steel, .03)
        ball(.042, at(.765, .115), neon, seg=16)
        if stage >= 3:
            for side in (-1, 1):
                q = a + side * .085
                cyl(.036, .10, (math.cos(q) * (outer - .015), math.sin(q) * (outer - .015), 0),
                    (0, math.pi / 2, q), steel, 16, r2=.014)
            cyl(.045, .13, at(outer), (0, math.pi / 2, a), trim, 16, r2=.012)
        if stage >= 2:
            b = a + math.pi / studs
            cyl(.05, .16, (math.cos(b) * .79, math.sin(b) * .79, .0), (0, 0, 0), steel, 18, .012)
    if stage == 4:
        for i in range(8):
            a0 = math.tau * i / 8 + math.pi / 2 + .16
            tube([(math.cos(a0 + .465 * k / 8) * .905, math.sin(a0 + .465 * k / 8) * .905, .04)
                  for k in range(9)], .034, neon)


def flame(m):
    p = [(0, .40), (.10, .22), (.20, .10), (.255, -.06), (.22, -.24), (.10, -.35), (-.08, -.355), (-.21, -.25),
         (-.25, -.08), (-.19, .06), (-.12, .0), (-.10, .15), (-.03, .29)]
    prism(smooth(p), .30, .36, m)


def smooth(p, n=6):
    out = []
    k = len(p)
    for i in range(k):
        a, b, c, d = p[i - 1], p[i], p[(i + 1) % k], p[(i + 2) % k]
        for j in range(n):
            t = j / n
            out.append(tuple(.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t * t +
                                   (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t ** 3) for q in (0, 1)))
    return out


def emblem(kind, color):
    m = glow("emblem", color, 1.3)
    hot = glow("hot", "#ffffff", 1.0)
    Z = .345
    if kind == "TERMO":
        flame(m)
        inner = [(x * .45 + .01, y * .45 - .12) for x, y in
                 [(0, .40), (.10, .22), (.22, .06), (.2, -.2), (0, -.33), (-.2, -.2), (-.18, .06)]]
        prism(smooth(inner), .36, .38, hot)
    elif kind == "HYDRO":
        prism(smooth([(0, .40), (.12, .15), (.235, -.04), (.23, -.21), (.12, -.33), (-.12, -.33), (-.23, -.21),
                      (-.235, -.04), (-.12, .15)]), .30, .36, m)
        tube(circle(.13, 14, 0, -.13, math.pi * 1.05, math.pi * 1.5, .38), .022, hot)
    elif kind == "MAGNE":
        pts = [(-.19, .30, Z), (-.19, -.02, Z)] + [(.19 * math.cos(math.pi + math.pi * i / 14), -.02 + .24 * math.sin(math.pi + math.pi * i / 14), Z) for i in range(1, 14)] + [(.19, -.02, Z), (.19, .30, Z)]
        tube(pts, .068, m)
        for x in (-.19, .19):
            box((.155, .10, .15), (x, .27, Z), mat=glow("red", "#ff4a4a", 1.2))
    elif kind == "KINETRIX":
        prism([(.09, .40), (-.21, -.04), (-.02, -.04), (-.10, -.40), (.22, .08), (.03, .08)], .30, .37, m)
    elif kind == "ATON":
        for k in range(3):
            a = math.pi * k / 3 + math.pi / 2
            tube([(math.cos(a) * .37 * math.cos(t) - math.sin(a) * .135 * math.sin(t),
                   math.sin(a) * .37 * math.cos(t) + math.cos(a) * .135 * math.sin(t), Z) for t in
                  [math.tau * i / 48 for i in range(48)]], .021, m, True)
        ball(.075, (0, 0, Z + .02), hot, seg=20)
    elif kind == "FOTON":
        for i in range(3):
            for j in range(2):
                box((.19, .21, .04), (-.215 + i * .215, -.12 + j * .24, Z), mat=m, bevel=.012)
    elif kind == "H2NOVA":
        w = .052
        for pts in ([(-.27, .24), (-.27, -.22)], [(-.02, .24), (-.02, -.22)], [(-.27, .01), (-.02, .01)]):
            tube([(x, y, Z) for x, y in pts], w, m)
        two = [(.11, -.10), (.13, -.04), (.19, -.02), (.25, -.05), (.25, -.12), (.18, -.20), (.10, -.28), (.27, -.28)]
        tube([(x, y, Z) for x, y in two], .032, m)
    elif kind == "QUANTUM":
        torus(.255, .055, (0, 0, Z), mat=m)
        ball(.07, (0, 0, Z), hot, seg=20)
        tube(circle(.255, 14, 0, 0, .3, 1.25, Z + .05), .018, hot)
    elif kind == "AERO":
        for y, L, r in ((.16, .20, .085), (-.0, .28, .10), (-.17, .12, .08)):
            pts = [(-.32, y, Z), (L - .12, y, Z)]
            pts += [(L - .12 + r * math.sin(t), y + r - r * math.cos(t), Z) for t in [math.pi * 1.35 * i / 14 for i in range(1, 15)]] if y >= 0 else \
                   [(L - .12 + r * math.sin(t), y - r + r * math.cos(t), Z) for t in [math.pi * 1.35 * i / 14 for i in range(1, 15)]]
            tube(pts, .034, m)
    elif kind == "GAIA":
        leaf = [(-.26, -.20), (-.24, .06), (-.10, .25), (.10, .32), (.30, .33), (.31, .14), (.22, -.08), (.05, -.22), (-.13, -.25)]
        prism(smooth(leaf), .30, .355, m)
        tube([(-.34, -.33, .37), (-.12, -.12, .37), (.17, .19, .37)], .020, glow("vein", "#0d2a12", .3))


def core(kind, color):
    glass = metal("glass", "#07090f", .06, .0)
    glass.node_tree.nodes["Principled BSDF"].inputs["Coat Weight"].default_value = 1
    ball(.56, (0, 0, -.08), glass, (1, 1, .62), 64)
    torus(.535, .014, (0, 0, .075), mat=glow("rim", color, .9))
    # Painted glass highlight: a lamp reflection would read as a white square.
    tube(circle(.455, 22, 0, 0, math.pi * .58, math.pi * .93, .20), .020,
         glow("shine", "#dcecff", .85), taper=lambda t: math.sin(math.pi * t) + .05)
    emblem(kind, color)


for kind, color in COLORS.items():
    if ONLY and kind not in ONLY:
        continue
    for layer in (1, 2, 3, 4, "core"):
        s = reset(40, (384, 384))
        lights(layer != "core")
        if layer == "core":
            core(kind, color)
        else:
            body(layer, color)
        top_camera(FRAME)
        render(f"{OUT}/{kind}_{layer}.png")
