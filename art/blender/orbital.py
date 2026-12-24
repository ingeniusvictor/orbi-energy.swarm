"""What every world seen from orbit shares: its camera, its sun and how a layer repeats.

One tile is 48 x 16 units. `setup` must run before anything is built.
"""
import math
import os
import random
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
_argv, sys.argv = sys.argv, [sys.argv[0], sys.argv[1], "NOTHING"]
from celestial import cracked, ramped, air, rock, band, shard, star, on_ring, RED, GOLD, glow  # noqa
sys.argv = _argv
from mathutils import Vector, Euler
import bpy
from common import reset, world, metal, put, mesh, prism, tube, circle, cyl, box, ball, torus, area, render, rgb  # noqa

W, H, TAU = 48.0, 16.0, math.tau


def setup(samples, size, width=W, center=H / 2, sun=(-.72, .55, -.42), color=(1, .93, .84), sky="#26305a"):
    reset(samples, size)
    world(sky, .55)
    c = bpy.data.cameras.new("cam")
    c.type, c.ortho_scale = "ORTHO", width
    o = bpy.data.objects.new("cam", c)
    bpy.context.collection.objects.link(o)
    o.location, o.rotation_euler = (0, -80, center), (math.pi / 2, 0, 0)
    bpy.context.scene.camera = o
    k = bpy.data.lights.new("sun", "SUN")
    k.energy, k.angle, k.color = 3.4, .05, color
    s = bpy.data.objects.new("sun", k)
    bpy.context.collection.objects.link(s)
    s.rotation_euler = Vector(sun).to_track_quat("-Z", "Y").to_euler()


def tiled(build, reach=16):
    """Copies what `build` made one tile to each side so both edges match."""
    before = set(bpy.data.objects)
    build()
    bpy.context.view_layer.update()
    for x in [x for x in bpy.data.objects if x not in before and x.parent is None]:
        for dx in (-W, W):
            if abs(x.location.x + dx) > W * .5 + reach:
                continue
            q = x.copy()
            q.location.x += dx
            bpy.context.collection.objects.link(q)
            for child in [y for y in bpy.data.objects if y.parent == x]:
                r = child.copy()
                r.parent = q
                bpy.context.collection.objects.link(r)


def assembly(build, at, rot=(0, 0, 0), k=1.0):
    """Builds around the origin and then places the whole thing."""
    before = set(bpy.data.objects)
    build()
    root = bpy.data.objects.new("root", None)
    bpy.context.collection.objects.link(root)
    for x in [x for x in bpy.data.objects if x not in before and x != root]:
        x.parent = root
    root.location, root.rotation_euler, root.scale = at, [math.radians(a) for a in rot], (k, k, k)
