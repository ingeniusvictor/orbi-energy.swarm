"""ES-20B — the two hub pictures that were still flat drawings.

A controller lit from inside for Controls, and an orrery whose rings are
dials for Settings. Rendered over the same painted space as the other tiles.

usage: hub_props.py SPACE.webp OUT_DIR [samples]
"""
import math
import os
import sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from common import *  # noqa
from mathutils import Vector
import cv2
import numpy as np

SPACE, OUT = sys.argv[1:3]
SAMPLES = int(sys.argv[3]) if len(sys.argv) > 3 else 72
W, H = 760, 560


def aim(eye, lens=62):
    data = bpy.data.cameras.new("eye")
    data.lens = lens
    obj = bpy.data.objects.new("eye", data)
    obj.location = eye
    obj.rotation_euler = (-Vector(eye)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.collection.objects.link(obj)
    bpy.context.scene.camera = obj


def stage():
    reset(SAMPLES, (W * 3 // 2, H * 3 // 2))
    world("#46557a", .75)
    area((4, -5, 7), (0, 0, 0), 4, 900, "#ffe6c4")
    area((-6, 3, 3), (0, 0, 0), 4, 900, "#6fa8ff")
    area((0, 5, -2), (0, 0, 0), 4, 500, "#b48cff")


def smooth(obj):
    for face in obj.data.polygons:
        face.use_smooth = True
    return obj


def controller():
    stage()
    shell = metal("shell", "#5a5684", .34, .55, .05, 6)
    dark = metal("dark", "#191b2c", .35, .7, .05, 6)
    gold = metal("gold", "#e6b24a", .25, .95, .05, 6)
    # One soft body: a bar and two grips melted together.
    ball_data = bpy.data.metaballs.new("body")
    ball_data.resolution = ball_data.render_resolution = .05
    body = bpy.data.objects.new("body", ball_data)
    bpy.context.collection.objects.link(body)
    for x, y, r in ((0, .1, 1.3), (-.75, .15, 1.35), (.75, .15, 1.35), (-1.45, .1, 1.5), (1.45, .1, 1.5),
                    (-1.8, -.65, 1.15), (1.8, -.65, 1.15), (-2, -1.25, .9), (2, -1.25, .9)):
        e = ball_data.elements.new()
        e.co, e.radius, e.type = (x, y, 0), r, "BALL"
    body.scale = (.92, .92, .46)
    ball_data.materials.append(shell)
    top = .4
    for x, y in ((-.66, -.36), (.66, -.36)):
        cyl(.36, .12, (x, y, top + .02), mat=dark)
        torus(.36, .035, (x, y, top + .09), mat=glow("ring", "#35dcff", 1.5), n=64)
        cyl(.13, .34, (x, y, top + .16), mat=dark)
        cyl(.25, .1, (x, y, top + .36), mat=gold)
    for i, color in enumerate(("#ffd94d", "#ff6a4a", "#7cf28a", "#c084fc")):
        a = math.tau * i / 4 + math.pi / 2
        ball(.15, (1.42 + math.cos(a) * .27, .16 + math.sin(a) * .27, top + .06), mat=glow(f"b{i}", color, 1.05))
    prism([(-1.72, .08), (-1.12, .08), (-1.12, .26), (-1.72, .26)], top - .1, top + .14, gold, .04)
    prism([(-1.51, -.13), (-1.33, -.13), (-1.33, .47), (-1.51, .47)], top - .1, top + .14, gold, .04)
    torus(.27, .05, (0, .34, top + .02), mat=gold, n=64)
    ball(.2, (0, .34, top - .03), mat=glow("core", "#ffb92e", 1.3))
    aim((.8, -5.6, 7.4), 56)


def orrery():
    stage()
    gold = metal("gold", "#e0ac48", .24, .95, .08, 7)
    steel = metal("steel", "#8f9bd0", .28, .9, .06, 7)
    ball(.62, (0, 0, 0), mat=glow("sun", "#ffa62e", 1.25))
    for r, w, tilt, turn, mat, world_color, size, at_angle in (
            (1.15, .05, .18, .2, gold, "#35dcff", .17, .6), (1.72, .06, -.3, 1.2, steel, "#ff7a4a", .22, 2.5),
            (2.35, .075, .42, 2.2, gold, "#7cf28a", .27, 4.3), (2.95, .05, -.12, .6, steel, "#c084fc", .19, 5.6)):
        rot = (tilt, tilt * .6, turn)
        ring = torus(r, w, (0, 0, 0), mat=mat, n=160)
        ring.rotation_euler = rot
        matrix = ring.rotation_euler.to_matrix()
        # Marks around each ring: it can be turned, like a dial.
        for i in range(24):
            a = math.tau * i / 24
            tick = ball(w * (1.15 if i % 6 else 1.9), matrix @ Vector((math.cos(a) * r, math.sin(a) * r, 0)), mat=mat if i % 6 else glow("tick", "#ffd98a", 1))
            smooth(tick)
        ball(size, matrix @ Vector((math.cos(at_angle) * r, math.sin(at_angle) * r, 0)), mat=glow(f"w{r}", world_color, .95))
    aim((0, -7.8, 6), 50)


def compose(name, tone):
    art = cv2.imread(f"{OUT}/{name}.png", cv2.IMREAD_UNCHANGED).astype(np.float32)
    art[..., :3] *= art[..., 3:] / 255
    art = cv2.resize(art, (W, H), interpolation=cv2.INTER_AREA)
    sky = cv2.imread(SPACE)
    k = max(W / sky.shape[1], H / sky.shape[0]) * 1.25
    sky = cv2.resize(sky, None, fx=k, fy=k, interpolation=cv2.INTER_CUBIC)[40:40 + H, 60:60 + W].astype(np.float32)
    y, x = np.mgrid[0:H, 0:W]
    halo = np.clip(1 - np.hypot(x - W / 2, y - H / 2) / 330, 0, 1) ** 2 * .5
    sky = 255 - (255 - sky) * (1 - halo[..., None] * np.array(tone[::-1], np.float32) / 255)
    lit = art[..., :3] * (np.clip((art[..., :3].max(2) - 140) / 90, 0, 1) * np.clip((art[..., :3].max(2) - art[..., :3].min(2) - 60) / 90, 0, 1))[..., None]
    bloom = cv2.GaussianBlur(lit, (0, 0), 9) * .7 + cv2.GaussianBlur(lit, (0, 0), 34) * .7
    out = sky * (1 - art[..., 3:] / 255) + art[..., :3] + bloom
    d = np.hypot((x / W - .5) * 1.25, (y / H - .5) * 1.25)
    out *= (1 - np.clip((d - .38) * 1.25, 0, .72))[..., None]
    cv2.imwrite(f"{OUT}/{name}.webp", np.clip(out, 0, 255).astype(np.uint8), [cv2.IMWRITE_WEBP_QUALITY, 86])
    os.remove(f"{OUT}/{name}.png")


for name, build, tone in (("hub-controls", controller, (120, 110, 255)), ("hub-settings", orrery, (255, 170, 70))):
    build()
    render(f"{OUT}/{name}.png")
    compose(name, tone)
