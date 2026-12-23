"""PYRA MAGMA CORE: volcanic parallax layers plus its six landmarks.

usage: pyra.py OUT far|mid|near|landmark:<SCENE> [scale] [samples]
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *  # noqa
from mathutils import noise, Vector

OUT, LAYER = sys.argv[1], sys.argv[2]
SCALE = float(sys.argv[3]) if len(sys.argv) > 3 else 1.0
SAMPLES = int(sys.argv[4]) if len(sys.argv) > 4 else 48
W, H = 48.0, 16.0
rng = random.Random(11)


def camera(width=W, height=H, cx=0.0):
    c = bpy.data.cameras.new("cam")
    c.type = "ORTHO"
    c.ortho_scale = max(width, height)
    o = bpy.data.objects.new("cam", c)
    bpy.context.collection.objects.link(o)
    o.location = (cx, -60, height / 2)
    o.rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.scene.camera = o


def tiled(build):
    before = set(bpy.data.objects)
    build()
    for o in [x for x in bpy.data.objects if x not in before]:
        for dx in (-W, W):
            c = o.copy()
            c.location.x += dx
            bpy.context.collection.objects.link(c)


def wrapped(x, y, z, f):
    """Noise that repeats every W units along x."""
    a = math.tau * x / W
    R = W * f / math.tau
    return Vector((math.cos(a) * R, math.sin(a) * R + y * f, z * f))


def lava_rock(name, base, crack, strength=4.0, scale=.55, width=.045, rough=.85):
    """Dark basalt whose Voronoi seams glow, hotter near the ground."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(base)
    b.inputs["Roughness"].default_value = rough
    L = nt.links.new
    co = nt.nodes.new("ShaderNodeTexCoord")
    warp = nt.nodes.new("ShaderNodeTexNoise"); warp.inputs["Scale"].default_value = scale * 2.2; warp.inputs["Detail"].default_value = 6
    mixv = nt.nodes.new("ShaderNodeMixRGB"); mixv.inputs[0].default_value = .16
    L(co.outputs["Object"], warp.inputs["Vector"]); L(co.outputs["Object"], mixv.inputs[1]); L(warp.outputs[1], mixv.inputs[2])
    v = nt.nodes.new("ShaderNodeTexVoronoi"); v.feature = "DISTANCE_TO_EDGE"; v.inputs["Scale"].default_value = scale
    L(mixv.outputs[0], v.inputs["Vector"])
    mr = nt.nodes.new("ShaderNodeMapRange")
    mr.inputs["From Max"].default_value = width
    mr.inputs["To Min"].default_value, mr.inputs["To Max"].default_value = 1, 0
    L(v.outputs[0], mr.inputs["Value"])
    geo = nt.nodes.new("ShaderNodeNewGeometry"); sep = nt.nodes.new("ShaderNodeSeparateXYZ")
    fade = nt.nodes.new("ShaderNodeMapRange")
    fade.inputs["From Min"].default_value, fade.inputs["From Max"].default_value = 1.5, 9
    fade.inputs["To Min"].default_value, fade.inputs["To Max"].default_value = 1, .12
    L(geo.outputs["Position"], sep.inputs[0]); L(sep.outputs["Z"], fade.inputs["Value"])
    mul = nt.nodes.new("ShaderNodeMath"); mul.operation = "MULTIPLY"
    L(mr.outputs[0], mul.inputs[0]); L(fade.outputs[0], mul.inputs[1])
    st = nt.nodes.new("ShaderNodeMath"); st.operation = "MULTIPLY"; st.inputs[1].default_value = strength
    L(mul.outputs[0], st.inputs[0])
    b.inputs["Emission Color"].default_value = rgb(crack)
    L(st.outputs[0], b.inputs["Emission Strength"])
    n2 = nt.nodes.new("ShaderNodeTexNoise"); n2.inputs["Scale"].default_value = 3.2; n2.inputs["Detail"].default_value = 10
    bump = nt.nodes.new("ShaderNodeBump"); bump.inputs["Strength"].default_value = .55
    L(co.outputs["Object"], n2.inputs["Vector"]); L(n2.outputs[0], bump.inputs["Height"]); L(bump.outputs[0], b.inputs["Normal"])
    return m


def lava(name="lava", strength=2.4, scale=.6, stretch=(1, 1, 1), periodic=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    L = nt.links.new
    co = nt.nodes.new("ShaderNodeTexCoord"); mp = nt.nodes.new("ShaderNodeMapping")
    mp.inputs["Scale"].default_value = stretch
    n = nt.nodes.new("ShaderNodeTexNoise"); n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = 9; n.inputs["Distortion"].default_value = 1.6
    r = nt.nodes.new("ShaderNodeValToRGB")
    stops = [(.30, "#3a0a08"), (.43, "#c22a08"), (.54, "#ff6a12"), (.66, "#ffc13c"), (.8, "#fff2b0")]
    while len(r.color_ramp.elements) < 5:
        r.color_ramp.elements.new(.5)
    for e, (p, c) in zip(r.color_ramp.elements, stops):
        e.position, e.color = p, rgb(c)
    e = nt.nodes.new("ShaderNodeEmission"); e.inputs[1].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    if periodic:  # wrap x around a circle so the river has no seam
        sep, cmb = nt.nodes.new("ShaderNodeSeparateXYZ"), nt.nodes.new("ShaderNodeCombineXYZ")
        R = W * stretch[0] / math.tau
        ang, sn, cs, sx, cx, sz = (nt.nodes.new("ShaderNodeMath") for _ in range(6))
        for node, op in ((ang, "MULTIPLY"), (sn, "SINE"), (cs, "COSINE"), (sx, "MULTIPLY"), (cx, "MULTIPLY"), (sz, "MULTIPLY")):
            node.operation = op
        ang.inputs[1].default_value = math.tau / W
        sx.inputs[1].default_value = cx.inputs[1].default_value = R
        sz.inputs[1].default_value = stretch[2]
        L(co.outputs["Object"], sep.inputs[0]); L(sep.outputs[0], ang.inputs[0]); L(ang.outputs[0], sn.inputs[0]); L(ang.outputs[0], cs.inputs[0])
        L(sn.outputs[0], sx.inputs[0]); L(cs.outputs[0], cx.inputs[0]); L(sep.outputs[2], sz.inputs[0])
        L(sx.outputs[0], cmb.inputs[0]); L(cx.outputs[0], cmb.inputs[1]); L(sz.outputs[0], cmb.inputs[2]); L(cmb.outputs[0], n.inputs["Vector"])
    else:
        L(co.outputs["Object"], mp.inputs[0]); L(mp.outputs[0], n.inputs["Vector"])
    L(n.outputs[0], r.inputs[0])
    L(r.outputs[0], e.inputs[0]); L(e.outputs[0], o.inputs[0])
    return m


def ridge(y, base, amp, mat, seed, f=.12, depth=5, peak=1.0):
    """A mountain sheet facing the camera, periodic along x."""
    nx, nz = 320, 26
    v, f_ = [], []
    for i in range(nx + 1):
        x = -W / 2 + W * i / nx
        h = base + amp * abs(noise.fractal(wrapped(x, seed, 0, f), .9, 2.1, 6, noise_basis="PERLIN_NEW")) ** peak * 1.7
        for j in range(nz + 1):
            t = j / nz
            d = noise.fractal(wrapped(x, seed + 9, t * h, .55), .8, 2.2, 5) * (.9 if j < nz else .3)
            v.append((x, y - depth * (1 - t) ** 1.4 + d, h * t))
    for i in range(nx):
        for j in range(nz):
            a = i * (nz + 1) + j
            f_.append((a, a + nz + 1, a + nz + 2, a + 1))
    return mesh("ridge", v, f_, mat, True)


def column(x, y, h, r, mat, n=6, lean=0.0):
    pts = [(math.cos(math.tau * i / n + .2) * r, math.sin(math.tau * i / n + .2) * r) for i in range(n)]
    o = prism(pts, 0, h, mat, .04)
    o.location, o.rotation_euler = (x, y, 0), (0, lean, 0)
    return o


def rock(x, y, z, r, mat, seed, rough=.55):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=4, radius=r, location=(x, y, z))
    o = put(bpy.context.object, mat, True)
    for q in o.data.vertices:
        d = q.co / r
        q.co *= 1 + rough * noise.fractal(d * 1.1 + Vector((seed, 0, 0)), .75, 2.2, 5)
    return o


def gradient_sky():
    m = bpy.data.materials.new("sky")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    geo, sep = N("ShaderNodeNewGeometry"), N("ShaderNodeSeparateXYZ")
    mp = N("ShaderNodeMapRange"); mp.inputs["From Max"].default_value = H
    ramp = N("ShaderNodeValToRGB")
    stops = [(0, "#ffb14a"), (.2, "#f0601c"), (.4, "#8e2a22"), (.66, "#3c1530"), (1, "#120a22")]
    while len(ramp.color_ramp.elements) < len(stops):
        ramp.color_ramp.elements.new(.5)
    for e, (p, c) in zip(ramp.color_ramp.elements, stops):
        e.position, e.color = p, rgb(c)
    mx = N("ShaderNodeMath"); mx.operation = "MULTIPLY"; mx.inputs[1].default_value = math.tau / W
    sn, cs = N("ShaderNodeMath"), N("ShaderNodeMath"); sn.operation, cs.operation = "SINE", "COSINE"
    zz = N("ShaderNodeMath"); zz.operation = "MULTIPLY"; zz.inputs[1].default_value = .34
    comb, nz = N("ShaderNodeCombineXYZ"), N("ShaderNodeTexNoise")
    nz.inputs["Scale"].default_value, nz.inputs["Detail"].default_value = 1.9, 11
    nz.inputs["Roughness"].default_value = .62; nz.inputs["Distortion"].default_value = .7
    ma = N("ShaderNodeMath"); ma.operation = "MULTIPLY_ADD"; ma.inputs[1].default_value, ma.inputs[2].default_value = .95, -.47
    add = N("ShaderNodeMath"); add.operation = "ADD"
    e, o = N("ShaderNodeEmission"), N("ShaderNodeOutputMaterial")
    L(geo.outputs["Position"], sep.inputs[0]); L(sep.outputs["Z"], mp.inputs["Value"])
    L(sep.outputs["X"], mx.inputs[0]); L(mx.outputs[0], sn.inputs[0]); L(mx.outputs[0], cs.inputs[0]); L(sep.outputs["Z"], zz.inputs[0])
    L(sn.outputs[0], comb.inputs[0]); L(cs.outputs[0], comb.inputs[1]); L(zz.outputs[0], comb.inputs[2]); L(comb.outputs[0], nz.inputs["Vector"])
    L(nz.outputs[0], ma.inputs[0]); L(mp.outputs[0], add.inputs[0]); L(ma.outputs[0], add.inputs[1]); L(add.outputs[0], ramp.inputs[0])
    L(ramp.outputs[0], e.inputs[0]); L(e.outputs[0], o.inputs[0])
    mesh("sky", [(-90, 90, -20), (90, 90, -20), (90, 90, 40), (-90, 90, 40)], [(0, 1, 2, 3)], m)


def veil(y, color, alpha, top):
    m = bpy.data.materials.new("veil")
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    N, L = nt.nodes.new, nt.links.new
    geo, sep, mp = N("ShaderNodeNewGeometry"), N("ShaderNodeSeparateXYZ"), N("ShaderNodeMapRange")
    mp.inputs["From Max"].default_value = top; mp.interpolation_type = "SMOOTHSTEP"
    mp.inputs["To Min"].default_value, mp.inputs["To Max"].default_value = alpha, 0
    t, e, mx, o = N("ShaderNodeBsdfTransparent"), N("ShaderNodeEmission"), N("ShaderNodeMixShader"), N("ShaderNodeOutputMaterial")
    e.inputs[0].default_value = rgb(color)
    L(geo.outputs["Position"], sep.inputs[0]); L(sep.outputs["Z"], mp.inputs["Value"]); L(mp.outputs[0], mx.inputs[0])
    L(t.outputs[0], mx.inputs[1]); L(e.outputs[0], mx.inputs[2]); L(mx.outputs[0], o.inputs[0])
    q = mesh("veil", [(-90, y, -20), (90, y, -20), (90, y, 40), (-90, y, 40)], [(0, 1, 2, 3)], m)
    q.visible_shadow = q.visible_diffuse = q.visible_glossy = False


def suns(cool=1.0):
    for x in (-W, 0, W):
        area((x - 12, -18, 20), (x, 10, 4), 14, 4200 * cool, "#a88cff")
        area((x + 6, 2, -1), (x + 6, 26, 8), 18, 4200, "#ff6a1e")
        area((x - 14, 2, -1), (x - 14, 26, 8), 14, 3200, "#ff8f2e")


if LAYER in ("far", "mid", "near"):
    reset(SAMPLES, (int(2880 * SCALE), int(960 * SCALE)), LAYER != "far")
if LAYER == "far":
    world("#2a1226", .6)
    gradient_sky()
    far = lava_rock("far", "#5a3346", "#ff5a14", 1.0, .16, .012)
    midr = lava_rock("midr", "#4a2833", "#ff6a14", 1.6, .22, .014)

    def volcano(x, h, r):
        n, k = 72, 22
        v, f = [], []
        for i in range(n):
            a = math.tau * i / n
            for j in range(k + 1):
                t = j / k
                rr = r * (1 - t) ** 1.5 + r * .16
                q = noise.fractal(Vector((math.cos(a) * 2.2 + x, math.sin(a) * 2.2, t * 3.4)), .8, 2.1, 6)
                rr *= 1 + .24 * q * (1 - t * .6)
                v.append((x + math.cos(a) * rr, 54 + math.sin(a) * rr * .6, h * t))
        for i in range(n):
            for j in range(k):
                a, b = i * (k + 1) + j, ((i + 1) % n) * (k + 1) + j
                f.append((a, b, b + 1, a + 1))
        mesh("volcano", v, f, far, True)
        flow = lava("flow", 1.5, .9, (1.5, 1, .35))
        for s, w in ((-.12, .30), (.10, .22), (.02, .16)):
            pts = []
            for i in range(18):
                t = i / 17
                rr = r * t ** 1.5 + r * .16
                pts.append((x + s * r * 1.1 + math.sin(t * 7 + s * 40) * .38 * t + s * rr * 2.0,
                            54 - rr * .66 - .35, h * (1 - t) + .1))
            tube(pts, w, flow, taper=lambda t: .55 + .9 * t)
        for q in range(34):
            t = q / 33
            m = smoke[min(3, int(t * 4.2))]
            rock(x + 5.4 * t ** 1.5 + rng.uniform(-1, 1) * (.35 + 1.5 * t), 56 + rng.uniform(-1.5, 1.5),
                 h + .2 + 5.6 * t ** .8 + rng.uniform(-.5, .5) * (1 + t), (.45 + 1.25 * t) * rng.uniform(.6, 1.0), m, q * 3.3, .55)

    smoke = []
    for c, e, k in (("#a8583a", "#ff6a1e", .22), ("#7c4038", "#e2571e", .10), ("#5a3342", "#a03a24", .05), ("#46304a", "#6a2a30", .03)):
        q = metal("smoke", c, .95, 0, .3, 1.2)
        q.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = rgb(e)
        q.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = k
        smoke.append(q)
    tiled(lambda: (volcano(-11, 9.6, 8.5), volcano(12.5, 7.4, 6.5)))
    veil(46, "#c2441c", .75, 8.5)
    tiled(lambda: ridge(36, 1.4, 7.0, far, 3, .16))
    veil(28, "#b63d1a", .70, 7)
    tiled(lambda: ridge(20, .9, 5.4, midr, 21, .22))
    falls = lava("falls", 1.8, 1.1, (2.4, 1, .28))

    def cascades():
        for x, z, w in ((-18.5, 4.4, .5), (-2.5, 4.0, .7), (6.2, 3.4, .4), (20.5, 4.6, .6)):
            pts = [(x + math.sin(i * .7) * .10, 13.6 - i * .16, z - i * .34) for i in range(int(z / .34) + 1)]
            tube(pts, w * .55, falls, taper=lambda t: .7 + .8 * t)
    tiled(cascades)
    veil(8, "#e2571a", .52, 4.6)
    suns()
elif LAYER == "mid":
    world("#33203c", .8)
    basalt = lava_rock("basalt", "#5a4659", "#ff7a1c", 2.6, .34, .016)
    dark = lava_rock("dark", "#43334a", "#ff5a10", 2.0, .46, .013)

    def build():
        for cx, n, hmax in ((-20, 9, 7.4), (-9.5, 6, 4.6), (1.5, 8, 6.2), (10.5, 5, 4.2), (19.0, 9, 7.8)):
            for i in range(n):
                d = (i - n / 2) * .78 + rng.uniform(-.2, .2)
                h = hmax * math.exp(-(d / (n * .27)) ** 2) * rng.uniform(.72, 1.08) + .8
                column(cx + d, rng.uniform(-.6, .8), h, rng.uniform(.48, .66), rng.choice([basalt, dark]))
            rock(cx + n * .42, -.4, 1.0, .95, dark, cx); rock(cx - n * .46, -.2, .9, .8, basalt, cx + 5)
        for i in range(26):
            rock(-24 + i * 1.85 + rng.uniform(-.4, .4), .5, .55, rng.uniform(.5, .95), dark, i * 3.1)
        # Floating shards: broad crown, torn underside.
        for x, z, q in ((-14.6, 9.4, 1.0), (-4.0, 10.8, .75), (6.4, 9.2, 1.1), (14.8, 11.0, .7)):
            for k in range(5):
                dx = (k - 2) * .52 * q
                drop = (1.9 - abs(k - 2) * .62) * q * rng.uniform(.8, 1.15)
                c = cyl(.44 * q, drop, (x + dx, .4 + rng.uniform(-.3, .3), z - drop / 2), (math.pi, rng.uniform(-.1, .1), rng.random()), dark, 7, r2=.05)
                box((.62 * q, .9 * q, .24 * q), (x + dx, .4, z + rng.uniform(-.04, .08)), (0, rng.uniform(-.1, .1), rng.random()), basalt, .06)
    tiled(build)
    suns(.9)
    for x in (-W, 0, W):
        area((x, -20, 4), (x, 0, 4), 16, 900, "#ffb27a")
elif LAYER == "near":
    world("#2c1a30", .8)
    slab = lava_rock("slab", "#665063", "#ff8a24", 2.6, .30, .013)
    side = lava_rock("side", "#3a2a38", "#ff6a14", 3.2, .42, .024)

    def build():
        x = -W / 2
        k = 0
        while x < W / 2 - .01:
            w = min(rng.uniform(1.5, 2.8), W / 2 - x)
            if W / 2 - x - w < .9:
                w = W / 2 - x
            o = box((w - .07, 2.6, .62), (x + w / 2, 0, 3.28 + rng.uniform(-.05, .05)), mat=slab, bevel=.10)
            box((w - .16, 2.2, .75), (x + w / 2, .2, 2.62), mat=side, bevel=.13)
            x += w
            k += 1
        for i in range(30):
            rock(-24 + i * 1.6 + rng.uniform(-.5, .5), .4, 1.85 + rng.uniform(-.2, .3), rng.uniform(.5, .85), side, i * 1.7)
        lv = lava("river", 1.45, .42, (.55, 1, 1.7), True)
        mesh("river", [(-W / 2, 1.2, -.2), (W / 2, 1.2, -.2), (W / 2, 1.2, 1.9), (-W / 2, 1.2, 1.9)], [(0, 1, 2, 3)], lv)
        for i in range(16):
            o = rock(-24 + i * 3 + rng.uniform(-1, 1), .8, rng.uniform(.2, 1.2), rng.uniform(.25, .6), side, i * 7.7)
            o.scale = (1.9, .5, .55)
    tiled(build)
    for x in (-W, 0, W):
        area((x - 8, -14, 13), (x, 0, 3), 10, 1900, "#c0a0ff")
        area((x + 4, -8, -1), (x + 4, 0, 3), 16, 1500, "#ff7a22")
else:
    scene = LAYER.split(":")[1]
    LW, LH = 15.0, 10.0
    reset(SAMPLES, (int(1080 * SCALE), int(720 * SCALE)), True)
    world("#33203c", .8)
    ob = lava_rock("ob", "#5a4766", "#ff7a1c", 2.6, .42, .015, .5)
    dk = lava_rock("dk", "#42324f", "#ff5a10", 2.0, .5, .013, .55)
    gold = metal("gold", "#d58a3c", .35, .9, .1, 3)
    hot, white = glow("hot", "#ff9a30", 1.7), glow("white", "#fff0b0", 1.8)
    fall = lava("fall", 1.8, 1.1, (2.2, 1, .3))

    def arch(R, a0, a1, r, mat, cz, n=14, y=0):
        for i in range(n):
            a = a0 + (a1 - a0) * (i + .5) / n
            box((r, 1.5, R * abs(a1 - a0) / n * 1.06), (math.cos(a) * R, y, cz + math.sin(a) * R), (0, -a, 0), mat, .09)
    if scene == "OBSIDIAN_GATE":
        for sx in (-1, 1):
            column(sx * 3.5, 0, 6.4, .95, ob, 5); column(sx * 4.6, .4, 4.6, .8, dk, 6); column(sx * 2.7, .5, 3.4, .55, dk, 5)
            c = cyl(.8, 2.4, (sx * 3.5, 0, 7.5), mat=ob, n=5, r2=.05)
        arch(3.6, .25, 1.35, 1.0, ob, 4.6); arch(3.6, 1.62, 2.9, 1.0, dk, 4.6)
        ball(.42, (0, -1.4, 8.1), white); torus(.8, .07, (0, -1.4, 8.1), (math.pi / 2, 0, 0), hot)
        for x in (-1.3, 0, 1.3):
            tube([(x, .9, 6.4), (x + .08, .9, 3.2), (x, .9, .1)], .20, fall, taper=lambda t: .5 + t)
    elif scene == "EMBER_ESCARPMENT":
        for i, (x, h, w) in enumerate(((-5.2, 3.0, 3.4), (-2.2, 4.4, 3.0), (1.0, 5.8, 3.2), (4.4, 7.4, 3.6))):
            box((w, 2.4, h), (x, i * .3, h / 2), mat=ob if i % 2 else dk, bevel=.25)
            box((w * 1.05, 2.6, .34), (x, i * .3, h), mat=ob, bevel=.12)
            for q in (-.28, .22):
                tube([(x + q * w, -1.35 + i * .3, h + .1), (x + q * w, -1.55 + i * .3, h * .55), (x + q * w + .1, -1.6 + i * .3, .1)], .17, fall, taper=lambda t: .7 + t)
    elif scene == "LAVA_CAUSEWAY":
        for x in (-5, 0, 5):
            box((1.0, 1.6, 5.4), (x, 0, 2.7), mat=dk, bevel=.12); box((1.6, 1.9, .5), (x, 0, 5.2), mat=gold, bevel=.08)
        box((14, 1.8, .7), (0, 0, 5.9), mat=ob, bevel=.12)
        tube([(-7, -.95, 5.9), (7, -.95, 5.9)], .13, fall)
        for x in (-3.4, 1.6, 6.0):
            tube([(x, -1.0, 5.8), (x + .05, -1.1, 3.0), (x, -1.1, .1)], .15, fall, taper=lambda t: .7 + t)
        for i in range(13):
            box((.18, .2, .7), (-6.6 + i * 1.1, -.8, 6.6), mat=gold, bevel=.03)
    elif scene == "PRESSURE_FISSURE":
        for x, h, r in ((-4.4, 5.6, .95), (0, 7.4, 1.15), (4.4, 6.0, .95)):
            cyl(r, h, (x, 0, h / 2), mat=dk, n=40, r2=r * .8)
            for q in (.2, .45, .7):
                torus(r * (1 - q * .2) * 1.02, .11, (x, 0, h * q), mat=gold, n=48)
            cyl(r * 1.35, .5, (x, 0, h), mat=ob, n=40, bevel=.08); cyl(r * 1.0, .12, (x, 0, h + .27), mat=white, n=40)
            for k in range(4):
                rock(x + math.sin(k * 2.1) * .3, 0, h + .8 + k * .62, .34 + k * .13, metal("steam", ["#c98a62", "#96604e", "#6b4450", "#4a3446"][k], .95, 0, .3, 1.5), k + x)
        for a, b in ((-4.4, 0), (0, 4.4)):
            tube([(a, -.7, 2.2), ((a + b) / 2, -.9, 1.5), (b, -.7, 2.2)], .22, gold)
    elif scene == "MAGMA_SANCTUM":
        box((13, 3, .8), (0, 0, .4), mat=ob, bevel=.12); box((11.6, 2.6, .6), (0, 0, 1.1), mat=dk, bevel=.1)
        for x in (-4.9, -2.9, 2.9, 4.9):
            cyl(.52, 5, (x, 0, 3.9), mat=ob, n=10, bevel=.04); box((1.4, 1.5, .4), (x, 0, 6.4), mat=gold, bevel=.06)
            torus(.56, .08, (x, 0, 2.2), mat=hot, n=32)
        o = prism([(-6.4, 0), (6.4, 0), (5.2, 1.0), (0, 2.6), (-5.2, 1.0)], -.9, .9, ob, .08)
        o.location, o.rotation_euler = (0, 0, 6.7), (math.pi / 2, 0, 0)
        o = cyl(1.05, 1.7, (0, 0, 4.9), mat=white, n=6, r2=0); o = cyl(1.05, 2.3, (0, 0, 2.95), (math.pi, 0, 0), hot, 6, r2=0)
        torus(1.75, .07, (0, 0, 4.0), (1.25, .2, 0), gold)
    else:  # CORE_CALDERA
        for x, h in ((-5.4, 6), (-4.2, 4.2), (4.4, 4.6), (5.6, 6.4)):
            cyl(1.15, h, (x, .3, h / 2), mat=dk, n=6, r2=.12)
        arch(3.7, .15, 2.3, .85, ob, 4.6, 14); arch(3.7, 2.75, 5.9, .85, dk, 4.6, 20)
        torus(3.05, .10, (0, -.3, 4.6), (math.pi / 2, 0, 0), hot, 96)
        ball(1.35, (0, 0, 4.6), lava("core", 1.9, 1.0)); torus(1.9, .07, (0, 0, 4.6), (1.2, .4, 0), white)
        for i in range(9):
            a = math.tau * i / 9
            box((.5, .9, .28), (math.cos(a) * 3.05, -.3, 4.6 + math.sin(a) * 3.05), (0, -a, 0), gold, .05)
    for i in range(12):
        rock(-6.6 + i * 1.2, -.2, .25, rng.uniform(.45, .8), dk, i * 2.3)
    area((-8, -14, 14), (0, 0, 4), 8, 1700, "#c0a0ff"); area((8, -8, 2), (0, 0, 4), 7, 620, "#ff9a50")
    area((0, 9, 4), (0, 0, 5), 9, 1300, "#ff6a1e")
    camera(LW, LH)
    render(f"{OUT}/pyra_{scene}.png")
    sys.exit()

camera()
render(f"{OUT}/pyra_{LAYER}.png")
