"""FERRUM MECHANICA: three parallax layers of an industrial world.

far  - sky, furnace glow and distant foundry city
mid  - cranes, stacks, giant gears and catwalks (transparent)
near - deck the route travels on (transparent)
Every layer repeats horizontally: the scene is built twice around the seam.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa

OUT, LAYER = sys.argv[1], sys.argv[2]
W, H = 48.0, 16.0  # world units; one tile. 3:1 like 1440x480
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 48


def camera():
    c = bpy.data.cameras.new("cam")
    c.type = "ORTHO"
    c.ortho_scale = W
    o = bpy.data.objects.new("cam", c)
    bpy.context.collection.objects.link(o)
    o.location = (0, -60, H / 2)
    o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.camera = o


def tiled(build):
    """Copies what `build` made one tile to each side so both edges match."""
    before = set(bpy.data.objects)
    build()
    for o in [x for x in bpy.data.objects if x not in before]:
        for dx in (-W, W):
            if abs(o.location.x + dx) > W * .5 + 14:
                continue
            c = o.copy()
            c.location.x += dx
            bpy.context.collection.objects.link(c)


def windows(x, z0, w, h, y, rng, mats, density=.42):
    cols, rows = max(2, int(w / .42)), max(2, int(h / .55))
    cw = w / cols
    verts = {m: ([], []) for m in range(len(mats))}
    for i in range(cols):
        for j in range(rows):
            if rng.random() > density:
                continue
            m = rng.choice([0, 0, 0, 1, 2]) % len(mats)
            v, f = verts[m]
            a, b = x - w / 2 + (i + .28) * cw, z0 + (j + .25) * h / rows
            k = len(v)
            v += [(a, y, b), (a + cw * .46, y, b), (a + cw * .46, y, b + .24), (a, y, b + .24)]
            f.append((k, k + 1, k + 2, k + 3))
    for m, (v, f) in verts.items():
        if f:
            o = mesh("win", [(p[0] - x, p[1], p[2]) for p in v], f, mats[m])
            o.location.x = x


def gear(x, y, z, r, teeth, depth, mat, trim, hub=None):
    pts = []
    for i in range(teeth):
        a = math.tau * i / teeth
        s = math.tau / teeth
        for t, rr in ((0, r * .86), (.22, r * .86), (.3, r), (.62, r), (.7, r * .86)):
            pts.append((math.cos(a + s * t) * rr, math.sin(a + s * t) * rr))
    o = prism(pts, -depth / 2, depth / 2, mat, .04 * r)
    o.location, o.rotation_euler = (x, y, z), (math.pi / 2, 0, 0)
    for R, rr in ((r * .70, .05 * r), (r * .34, .06 * r)):
        t = torus(R, rr, (x, y - depth / 2, z), (math.pi / 2, 0, 0), trim)
    for i in range(6):
        a = math.tau * i / 6
        cyl(r * .115, depth * 1.1, (x + math.cos(a) * r * .52, y - .02, z + math.sin(a) * r * .52),
            (math.pi / 2, 0, 0), trim, 28, .01 * r)
    cyl(r * .2, depth * 1.5, (x, y, z), (math.pi / 2, 0, 0), hub or trim, 32, .02 * r)


def truss(x0, x1, z, y, mat, h=.7, step=.8, r=.05):
    tube([(x0, y, z), (x1, y, z)], r * 1.4, mat)
    tube([(x0, y, z + h), (x1, y, z + h)], r * 1.4, mat)
    n = max(1, int((x1 - x0) / step))
    for i in range(n):
        a, b = x0 + (x1 - x0) * i / n, x0 + (x1 - x0) * (i + 1) / n
        tube([(a, y, z), ((a + b) / 2, y, z + h), (b, y, z)], r, mat)


def move(objs, dx):
    for o in objs:
        o.location.x += dx


def group(fn, dx):
    before = set(bpy.data.objects)
    fn()
    move([o for o in bpy.data.objects if o not in before], dx)


rng = random.Random(7)
size = (int(2880 * SCALE), int(960 * SCALE))
s = reset(SAMPLES, size, LAYER != "far")
warm, amber, cyan = glow("w1", "#ffb454", 2.4), glow("w2", "#ff7a2e", 2.6), glow("w3", "#58d6ff", 2.2)

if LAYER == "far":
    world("#141a2c", .5)
    iron = metal("iron", "#4d5870", .55, .6, .12, 2)
    iron2 = metal("iron2", "#5f4f58", .6, .5, .12, 2)

    def sky():
        # Furnace-lit gradient on a plane far behind everything.
        m = bpy.data.materials.new("sky")
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        geo = nt.nodes.new("ShaderNodeNewGeometry")
        sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        mp = nt.nodes.new("ShaderNodeMapRange")
        mp.inputs["From Min"].default_value, mp.inputs["From Max"].default_value = 0, H
        ramp = nt.nodes.new("ShaderNodeValToRGB")
        cr = ramp.color_ramp
        stops = [(0, "#ff7a2a"), (.2, "#c24a22"), (.42, "#6b2f3a"), (.68, "#2a2745"), (1, "#0a1230")]
        while len(cr.elements) < len(stops):
            cr.elements.new(.5)
        for e, (p, c) in zip(cr.elements, stops):
            e.position, e.color = p, rgb(c)
        # Smoke must wrap: sample noise on a circle.
        mapx = nt.nodes.new("ShaderNodeMath"); mapx.operation = "MULTIPLY"; mapx.inputs[1].default_value = math.tau / W
        sn = nt.nodes.new("ShaderNodeMath"); sn.operation = "SINE"
        cs = nt.nodes.new("ShaderNodeMath"); cs.operation = "COSINE"
        comb = nt.nodes.new("ShaderNodeCombineXYZ")
        zz = nt.nodes.new("ShaderNodeMath"); zz.operation = "MULTIPLY"; zz.inputs[1].default_value = .42
        noise = nt.nodes.new("ShaderNodeTexNoise")
        noise.inputs["Scale"].default_value = 1.5
        noise.inputs["Detail"].default_value = 9
        noise.inputs["Roughness"].default_value = .58
        mix = nt.nodes.new("ShaderNodeMath"); mix.operation = "MULTIPLY_ADD"
        mix.inputs[1].default_value, mix.inputs[2].default_value = .55, -.27
        add = nt.nodes.new("ShaderNodeMath"); add.operation = "ADD"
        e = nt.nodes.new("ShaderNodeEmission"); e.inputs[1].default_value = .95
        o = nt.nodes.new("ShaderNodeOutputMaterial")
        L = nt.links.new
        L(geo.outputs["Position"], sep.inputs[0]); L(sep.outputs["Z"], mp.inputs["Value"])
        L(sep.outputs["X"], mapx.inputs[0]); L(mapx.outputs[0], sn.inputs[0]); L(mapx.outputs[0], cs.inputs[0])
        L(sep.outputs["Z"], zz.inputs[0])
        L(sn.outputs[0], comb.inputs[0]); L(cs.outputs[0], comb.inputs[1]); L(zz.outputs[0], comb.inputs[2])
        L(comb.outputs[0], noise.inputs["Vector"]); L(noise.outputs[0], mix.inputs[0])
        L(mp.outputs[0], add.inputs[0]); L(mix.outputs[0], add.inputs[1]); L(add.outputs[0], ramp.inputs[0])
        L(ramp.outputs[0], e.inputs[0]); L(e.outputs[0], o.inputs[0])
        mesh("sky", [(-90, 80, -20), (90, 80, -20), (90, 80, 40), (-90, 80, 40)], [(0, 1, 2, 3)], m)

    def haze(y, color, alpha, top):
        """Flat veil between building rows: cheap aerial perspective."""
        m = bpy.data.materials.new("haze")
        m.use_nodes = True
        nt = m.node_tree
        nt.nodes.clear()
        geo = nt.nodes.new("ShaderNodeNewGeometry"); sep = nt.nodes.new("ShaderNodeSeparateXYZ")
        mp = nt.nodes.new("ShaderNodeMapRange")
        mp.inputs["From Max"].default_value = top
        mp.inputs["To Min"].default_value, mp.inputs["To Max"].default_value = alpha, 0
        mp.interpolation_type = "SMOOTHSTEP"
        t = nt.nodes.new("ShaderNodeBsdfTransparent"); e = nt.nodes.new("ShaderNodeEmission")
        e.inputs[0].default_value = rgb(color)
        mx = nt.nodes.new("ShaderNodeMixShader"); o = nt.nodes.new("ShaderNodeOutputMaterial")
        L = nt.links.new
        L(geo.outputs["Position"], sep.inputs[0]); L(sep.outputs["Z"], mp.inputs["Value"])
        L(mp.outputs[0], mx.inputs[0]); L(t.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
        q = mesh("haze", [(-90, y, -20), (90, y, -20), (90, y, 40), (-90, y, 40)], [(0, 1, 2, 3)], m)
        q.visible_shadow = False
        q.visible_diffuse = q.visible_glossy = False

    def row(y, n, hmin, hmax, wmin, wmax, mat, dens):
        for i in range(n):
            x = -W / 2 + (i + rng.random() * .7) * W / n
            w, h = rng.uniform(wmin, wmax), rng.uniform(hmin, hmax)
            box((w, 3, h), (x, y, h / 2), mat=mat, bevel=.05)
            k = rng.random()
            if k < .35:
                box((w * .55, 2, h * .22), (x, y, h * 1.1), mat=mat, bevel=.04)
                tube([(x, y - 1, h * 1.2), (x, y - 1, h * 1.2 + rng.uniform(.8, 2.2))], .05, mat)
            elif k < .7:
                for q in (-.25, .2):
                    cyl(w * .13, h * .5, (x + q * w, y - .6, h * 1.18), mat=mat, n=20, bevel=.03)
                    torus(w * .135, .05, (x + q * w, y - .6, h * 1.38), mat=mat, n=24)
            else:
                cyl(w * .42, .8, (x, y, h + .3), mat=mat, n=28, bevel=.08)
            for zz in (.33, .66):
                box((w * 1.03, 3.1, .10), (x, y, h * zz), mat=mat)
            windows(x, .6, w * .84, h * .9, y - 1.56, rng, [warm, amber, cyan], dens)

    sky()
    tiled(lambda: row(40, 20, 6.0, 11.2, 1.7, 3.2, iron, .26))
    haze(34, "#8d3b2c", .82, 11)
    tiled(lambda: row(26, 15, 4.2, 8.2, 2.0, 3.8, iron2, .34))
    haze(20, "#a8482a", .66, 8)

    def foundry():
        for i in range(5):
            x = -W / 2 + (i + .5) * W / 5 + rng.uniform(-1, 1)
            gear(x, 14, 3.7 + rng.uniform(-.4, .8), rng.uniform(1.7, 2.7), rng.choice([12, 14, 16]), .8, iron, metal("brass", "#c98d3c", .35), amber)
    tiled(foundry)
    tiled(lambda: row(10, 11, 2.0, 4.6, 2.6, 4.6, iron, .40))
    haze(4, "#c55b2c", .42, 5.5)
    for x in (-W, 0, W):
        area((x - 10, -20, 18), (x, 20, 4), 14, 5200, "#7ba6ff")
        area((x + 8, 0, -2), (x + 8, 30, 8), 16, 4200, "#ff8038")
        area((x - 14, 0, -2), (x - 14, 30, 8), 12, 2600, "#ffab4d")
elif LAYER == "mid":
    world("#2a3350", .75)
    steel = metal("steel", "#76839c", .42, .8, .12, 3)
    dark = metal("dark", "#444c60", .5, .8, .12, 3)
    brass = metal("brass", "#d79a45", .32, .95, .08, 4)
    rust = metal("rust", "#8b4a2b", .7, .4, .2, 5)

    def crane(x, h, flip=1):
        tube([(x - .35, 0, 0), (x - .35, 0, h)], .09, steel); tube([(x + .35, 0, 0), (x + .35, 0, h)], .09, steel)
        n = int(h / .8)
        for i in range(n):
            a, b = h * i / n, h * (i + 1) / n
            tube([(x - .35, 0, a), (x + .35, 0, b), (x - .35, 0, b)], .045, steel)
        L0, L1 = (x - 1.8, x + 6.2) if flip > 0 else (x - 6.2, x + 1.8)
        truss(L0, L1, h, 0, steel, .62, .8, .045)
        box((1.3, 1.0, 1.0), (x - 1.4 * flip, 0, h + .2), mat=rust, bevel=.06)
        box((.95, .9, .9), (x + .2 * flip, -.2, h - .55), mat=brass, bevel=.08)
        box((.6, .1, .42), (x + .25 * flip, -.70, h - .5), mat=cyan)
        hx = x + 4.6 * flip
        dz = rng.uniform(1.6, 3.4)
        tube([(hx, 0, h), (hx, 0, h - dz)], .028, dark)
        box((.5, .4, .3), (hx, 0, h - dz), mat=brass, bevel=.05)
        ball(.10, (L1 if flip > 0 else L0, -.1, h + .66), glow("red", "#ff4030", 3), seg=14)

    def stack(x, r, h):
        cyl(r, h, (x, .8, h / 2), mat=dark, n=40, bevel=.05)
        for q in (.3, .55, .8, .985):
            torus(r * 1.03, .09, (x, .8, h * q), mat=brass, n=48)
        for q in (.42, .68):
            box((r * .9, .1, .16), (x, .8 - r, h * q), mat=amber, bevel=.02)
        tube([(x + r, .4, h * .2), (x + r + .7, .4, h * .2), (x + r + .7, .4, h * .62), (x + r, .4, h * .62)], .13, rust)

    def build():
        crane(-19, 10.8, 1); crane(-3.5, 12.0, -1); crane(9.5, 9.8, 1)
        stack(-10.2, .95, 6.9); stack(-8.0, .62, 5.5); stack(4.6, 1.05, 7.7); stack(20.0, .8, 6.4); stack(21.9, .55, 5.0)
        gear(-14.7, .2, 2.7, 2.0, 14, .6, dark, brass, amber)
        gear(-12.0, .5, 1.5, 1.25, 10, .5, steel, brass, amber)
        gear(1.2, .2, 2.4, 1.85, 13, .6, dark, brass, amber)
        gear(15.0, .2, 3.1, 2.3, 16, .6, dark, brass, amber)
        gear(18.1, .5, 1.7, 1.2, 10, .5, steel, brass, amber)
        for a, b, z in ((-24, -15.6, 4.6), (-7.0, 3.4, 4.2), (5.8, 13.5, 5.0), (21, 24, 4.6)):
            truss(a, b, z, .6, dark, .55, .7, .04)
            for i in range(int(b - a)):
                box((.16, .06, .07), (a + i + .5, .35, z + .3), mat=warm)
        for i in range(24):
            x = -24 + i * 2 + .3
            box((1.4 + rng.random() * .6, 1.4, .8 + rng.random() * 1.1), (x, 1.6, .4), mat=rng.choice([dark, rust, dark]), bevel=.06)
    tiled(build)
    for x in (-W, 0, W):
        area((x - 9, -16, 17), (x, 0, 5), 9, 3600, "#a9c4ff")
        area((x + 12, -12, 6), (x + 12, 2, 5), 8, 900, "#ff9a50")
        area((x - 14, 9, 3), (x - 12, 0, 6), 9, 2600, "#ff6a26")
        area((x + 10, 9, 3), (x + 10, 0, 6), 9, 2600, "#ff6a26")
else:
    world("#26304a", .8)
    plate = metal("plate", "#59647c", .4, .85, .13, 2.5)
    dark = metal("dark", "#343c50", .5, .85, .1, 3)
    brass = metal("brass", "#d79a45", .3, .95, .08, 4)

    def deck():
        n = 16
        for i in range(n):
            x = -W / 2 + (i + .5) * W / n
            box((W / n - .07, 3, .52), (x, 0, 3.32), mat=plate, bevel=.06)
            box((W / n - .5, .2, .16), (x, -1.55, 3.34), mat=dark, bevel=.02)
            box((1.0, .08, .075), (x, -1.62, 3.34), mat=amber if i % 2 else warm)
            for q in (-1.25, 1.25):
                cyl(.07, .1, (x + q, -1.56, 3.45), (math.pi / 2, 0, 0), brass, 12)
            box((.42, 2.4, 3.0), (x - W / n / 2, .3, 1.55), mat=dark, bevel=.07)
            box((.62, 2.5, .3), (x - W / n / 2, .2, 2.75), mat=brass, bevel=.05)
        box((W, 2.0, 1.2), (0, 1.6, .4), mat=dark)
        for zz, r, m in ((2.15, .19, brass), (1.55, .13, plate), (1.12, .10, dark)):
            tube([(-W / 2, -.9, zz), (W / 2, -.9, zz)], r, m)
        for i in range(12):
            x = -W / 2 + (i + .5) * W / 12
            cyl(.30, .16, (x, -.9, 2.15), (0, math.pi / 2, 0), plate, 24, .02)
            if i % 3 == 1:
                gear(x, -.3, 1.1, .95, 12, .4, plate, brass, amber)
        tube([(-W / 2, -1.5, 3.62), (W / 2, -1.5, 3.62)], .05, glow("rail", "#ffb347", 2.2))
    tiled(deck)
    for x in (-W, 0, W):
        area((x - 8, -14, 13), (x, 0, 3), 10, 2600, "#b6ccff")
        area((x + 10, -9, 1), (x + 10, 0, 2), 9, 700, "#ff8b3f")

camera()
render(f"{OUT}/ferrum_{LAYER}.png")
