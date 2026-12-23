"""Shared helpers for ORBI art. Original models, generated from code.

Run with a Python that has Blender's `bpy` module (pip install bpy).
These scripts are not part of the web build; only their WebP output ships.
"""
import math
import bpy


def reset(samples=48, size=(320, 320), transparent=True, exposure=0.0):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 6
    s.cycles.transparent_max_bounces = 8
    s.render.resolution_x, s.render.resolution_y = size
    s.render.film_transparent = transparent
    s.render.image_settings.file_format = "PNG"
    s.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    s.view_settings.view_transform = "Standard"
    s.view_settings.exposure = exposure
    s.render.use_persistent_data = True
    return s


def rgb(hex_color):
    h = hex_color.lstrip("#")
    out = []
    for i in (0, 2, 4):
        c = int(h[i:i + 2], 16) / 255
        out.append(c / 12.92 if c <= .04045 else ((c + .055) / 1.055) ** 2.4)
    return (*out, 1)


def world(color="#0b1020", strength=1.0):
    w = bpy.data.worlds.new("w")
    bpy.context.scene.world = w
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = rgb(color)
    bg.inputs[1].default_value = strength
    return w


def metal(name, color, rough=.35, metallic=1.0, noise=0.0, scale=6.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    b = nt.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = rgb(color)
    b.inputs["Metallic"].default_value = metallic
    b.inputs["Roughness"].default_value = rough
    if noise:
        n = nt.nodes.new("ShaderNodeTexNoise")
        n.inputs["Scale"].default_value = scale
        n.inputs["Detail"].default_value = 8
        r = nt.nodes.new("ShaderNodeMapRange")
        r.inputs["To Min"].default_value = max(.05, rough - noise)
        r.inputs["To Max"].default_value = min(1, rough + noise)
        nt.links.new(n.outputs[0], r.inputs["Value"])
        nt.links.new(r.outputs[0], b.inputs["Roughness"])
        bump = nt.nodes.new("ShaderNodeBump")
        bump.inputs["Strength"].default_value = noise * .7
        nt.links.new(n.outputs[0], bump.inputs["Height"])
        nt.links.new(bump.outputs[0], b.inputs["Normal"])
    return m


def glow(name, color, strength=6.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    nt.nodes.clear()
    e = nt.nodes.new("ShaderNodeEmission")
    e.inputs[0].default_value = rgb(color)
    e.inputs[1].default_value = strength
    o = nt.nodes.new("ShaderNodeOutputMaterial")
    nt.links.new(e.outputs[0], o.inputs[0])
    return m


def put(obj, mat=None, smooth=False):
    if mat:
        obj.data.materials.clear()
        obj.data.materials.append(mat)
    if smooth and hasattr(obj.data, "polygons"):
        for p in obj.data.polygons:
            p.use_smooth = True
    return obj


def mesh(name, verts, faces, mat=None, smooth=False):
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    me.update()
    o = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(o)
    return put(o, mat, smooth)


def prism(points, z0, z1, mat, bevel=0.0):
    """Extrudes a 2D outline between two heights."""
    n = len(points)
    v = [(x, y, z0) for x, y in points] + [(x, y, z1) for x, y in points]
    f = [tuple(range(n))[::-1], tuple(range(n, 2 * n))]
    f += [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh("prism", v, f, mat)
    if bevel:
        add_bevel(o, bevel)
    return o


def add_bevel(o, width, segments=2):
    b = o.modifiers.new("bevel", "BEVEL")
    b.width = width
    b.segments = segments
    b.limit_method = "ANGLE"
    return o


def tube(points, radius, mat, closed=False, z=0.0, taper=None):
    c = bpy.data.curves.new("tube", "CURVE")
    c.dimensions = "3D"
    c.bevel_depth = radius
    c.bevel_resolution = 4
    c.use_fill_caps = True
    sp = c.splines.new("POLY")
    sp.points.add(len(points) - 1)
    for i, p in enumerate(points):
        sp.points[i].co = (p[0], p[1], p[2] if len(p) > 2 else z, 1)
        if taper:
            sp.points[i].radius = taper(i / max(1, len(points) - 1))
    sp.use_cyclic_u = closed
    o = bpy.data.objects.new("tube", c)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat)
    return o


def circle(r, n=64, cx=0, cy=0, a0=0, a1=math.tau, z=None):
    closed = abs(a1 - a0 - math.tau) < 1e-6
    k = n if closed else n - 1
    pts = [(cx + r * math.cos(a0 + (a1 - a0) * i / k),
            cy + r * math.sin(a0 + (a1 - a0) * i / k)) for i in range(n)]
    return pts if z is None else [(x, y, z) for x, y in pts]


def cyl(r, h, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, n=48, bevel=0.0, r2=None):
    if r2 is None:
        bpy.ops.mesh.primitive_cylinder_add(vertices=n, radius=r, depth=h, location=loc, rotation=rot)
    else:
        bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r2, depth=h, location=loc, rotation=rot)
    o = put(bpy.context.object, mat)
    if bevel:
        add_bevel(o, bevel)
    return o


def box(size, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, bevel=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    put(o, mat)
    if bevel:
        add_bevel(o, bevel)
    return o


def ball(r, loc=(0, 0, 0), mat=None, scale=(1, 1, 1), seg=48):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r, location=loc, segments=seg, ring_count=seg // 2)
    o = bpy.context.object
    o.scale = scale
    return put(o, mat, True)


def torus(R, r, loc=(0, 0, 0), rot=(0, 0, 0), mat=None, n=72):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, location=loc, rotation=rot,
                                     major_segments=n, minor_segments=16)
    return put(bpy.context.object, mat, True)


def area(loc, target, size, energy, color="#ffffff"):
    from mathutils import Vector
    l = bpy.data.lights.new("area", "AREA")
    l.size = size
    l.energy = energy
    l.color = rgb(color)[:3]
    o = bpy.data.objects.new("area", l)
    bpy.context.collection.objects.link(o)
    o.location = loc
    d = Vector(target) - Vector(loc)
    o.rotation_euler = d.to_track_quat("-Z", "Y").to_euler()
    return o


def top_camera(width, z=10):
    c = bpy.data.cameras.new("cam")
    c.type = "ORTHO"
    c.ortho_scale = width
    o = bpy.data.objects.new("cam", c)
    bpy.context.collection.objects.link(o)
    o.location = (0, 0, z)
    bpy.context.scene.camera = o
    return o


def render(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
