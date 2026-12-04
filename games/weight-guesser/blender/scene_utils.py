"""Peso Massimo — utilidades de Blender para el gabinete.

Low-poly, flat shading, orthographic framing. Nada de add-ons.
"""
import bpy
import math
import os
import random
from mathutils import Vector

# ── palette ────────────────────────────────────────────────────
INK = "#1c1310"
PAPER = "#f2e6cf"
PAPER_WARM = "#e8d5b3"
BRASS = "#c9973f"
BRASS_LIGHT = "#e8bd68"
BRASS_DARK = "#7c541e"
MAROON = "#3b1719"
MAROON_DEEP = "#21100f"
WINE = "#7c2f30"
RED = "#9c3d36"
SAGE = "#7c8b6f"
TEAL = "#4f9487"
TEAL_DARK = "#2f635b"
GOLD = "#d8a63c"
CREAM = "#f2e6cf"
ORANGE = "#d8793f"
PURPLE = "#8e7bb5"
BLUE = "#6f9aa4"
PINK = "#d99a91"
WOOD = "#7a5238"
WOOD_DARK = "#4b2e20"
IRON = "#4b4f56"
GLASS = "#cfe4e0"
NIGHT = "#2a2336"

_mats = {}


def srgb(hexstr):
    h = hexstr.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((x / 12.92) if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c)


def mat(hexstr, rough=0.78, metal=0.0, emission=0.0):
    key = (hexstr, round(rough, 3), round(metal, 3), round(emission, 3))
    if key not in _mats:
        m = bpy.data.materials.new(f"{hexstr}-{len(_mats)}")
        m.diffuse_color = (*srgb(hexstr), 1)
        if m.node_tree is None:
            m.use_nodes = True
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = (*srgb(hexstr), 1)
            bsdf.inputs["Roughness"].default_value = rough
            bsdf.inputs["Metallic"].default_value = metal
            if emission > 0:
                for name in ("Emission Color", "Emission"):
                    if name in bsdf.inputs:
                        bsdf.inputs[name].default_value = (*srgb(hexstr), 1)
                        break
                if "Emission Strength" in bsdf.inputs:
                    bsdf.inputs["Emission Strength"].default_value = emission
        _mats[key] = m
    return _mats[key]


# ── primitives ─────────────────────────────────────────────────

def _finish(o, color, smooth=False, bevel=0.0, rough=0.78, metal=0.0, emission=0.0):
    o.data.materials.append(mat(color, rough=rough, metal=metal, emission=emission))
    if bevel:
        m = o.modifiers.new("bevel", "BEVEL")
        m.width = bevel
        m.segments = 2
        m.limit_method = "ANGLE"
    for p in o.data.polygons:
        p.use_smooth = smooth
    return o


def _new(name, loc, rot, scale):
    o = bpy.context.object
    o.name = name
    o.location = loc
    o.rotation_euler = rot
    o.scale = scale
    return o


def cube(name, loc, size, color, rot=(0, 0, 0), bevel=0.015, smooth=False, rough=0.78, metal=0.0, emission=0.0):
    bpy.ops.mesh.primitive_cube_add(size=1)
    return _finish(_new(name, loc, rot, size), color, smooth, bevel, rough, metal, emission)


def sphere(name, loc, r, color, scale=(1, 1, 1), seg=16, ring=10, rot=(0, 0, 0), smooth=False, rough=0.78, metal=0.0, emission=0.0):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=ring, radius=r)
    return _finish(_new(name, loc, rot, scale), color, smooth, 0, rough, metal, emission)


def ico(name, loc, r, color, subdiv=1, scale=(1, 1, 1), rot=(0, 0, 0), smooth=False, rough=0.9):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=r)
    return _finish(_new(name, loc, rot, scale), color, smooth, 0, rough)


def cyl(name, loc, r, d, color, verts=12, rot=(0, 0, 0), smooth=False, bevel=0.0, rough=0.78, metal=0.0, emission=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=r, depth=d)
    return _finish(_new(name, loc, rot, (1, 1, 1)), color, smooth, bevel, rough, metal, emission)


def cone(name, loc, r1, r2, d, color, verts=12, rot=(0, 0, 0), smooth=False, bevel=0.0, rough=0.78, metal=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=d)
    return _finish(_new(name, loc, rot, (1, 1, 1)), color, smooth, bevel, rough, metal, 0)


def torus(name, loc, R, r, color, rot=(0, 0, 0), scale=(1, 1, 1), major=16, minor=6, smooth=False, rough=0.78, metal=0.0):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=major, minor_segments=minor)
    return _finish(_new(name, loc, rot, scale), color, smooth, 0, rough, metal, 0)


def plane(name, loc, size, color, rot=(0, 0, 0), rough=1.0):
    bpy.ops.mesh.primitive_plane_add(size=1)
    o = _new(name, loc, rot, (size[0], size[1], 1))
    return _finish(o, color, False, 0, rough)


def star(name, loc, outer, inner, depth, color, points=5, rot=(0, 0, 0), emission=0.0):
    verts = []
    for i in range(points * 2):
        a = math.pi / 2 + i * math.pi / points
        r = outer if i % 2 == 0 else inner
        verts.append((math.cos(a) * r, math.sin(a) * r, 0))
    faces = [tuple(range(points * 2))]
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    o = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    o.data.materials.append(mat(color, rough=0.55, metal=0.25, emission=emission))
    mod = o.modifiers.new("solid", "SOLIDIFY")
    mod.thickness = depth
    mod.offset = 0
    return o


def text(name, body, loc, size, color, font_path=None, rot=(math.pi / 2, 0, 0), extrude=0.02, align="CENTER", spacing=1.0):
    curve = bpy.data.curves.new(name, type="FONT")
    curve.body = body
    curve.size = size
    curve.align_x = align
    curve.align_y = "CENTER"
    curve.extrude = extrude
    curve.bevel_depth = 0.006
    curve.space_character = spacing
    if font_path:
        try:
            curve.font = bpy.data.fonts.load(font_path)
        except Exception:
            pass
    o = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    o.data.materials.append(mat(color, rough=0.65, metal=0.0))
    return o


def tube(name, a, b, radius, color, verts=8, rough=0.5, metal=0.6, emission=0.0):
    a = Vector(a)
    b = Vector(b)
    mid = (a + b) / 2
    d = (b - a).length
    o = cyl(name, tuple(mid), radius, d, color, verts=verts, rot=(0, 0, 0), smooth=True, rough=rough, metal=metal, emission=emission)
    o.rotation_euler = (b - a).to_track_quat("Z", "Y").to_euler()
    return o


def group(name="group", loc=(0, 0, 0), rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None)
    o.empty_display_size = 0.2
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    o.rotation_euler = rot
    return o


def parent(objs, empty):
    for o in objs:
        o.parent = empty


# ── scena ──────────────────────────────────────────────────────

def persistent_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.view_settings.view_transform = "Standard"
    try:
        scene.view_settings.look = "None"
    except Exception:
        pass
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"
    scene.render.image_settings.compression = 60
    scene.render.film_transparent = False
    scene.render.resolution_percentage = 100
    try:
        scene.eevee.taa_render_samples = 32
        scene.eevee.use_shadows = True
        scene.eevee.use_raytracing = True
        scene.eevee.shadow_ray_count = 4
        scene.eevee.shadow_step_count = 8
        scene.eevee.shadow_resolution_scale = 1.0
    except Exception:
        pass
    world = bpy.data.worlds.new("PMWorld")
    scene.world = world
    if world.node_tree is None:
        world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (*srgb("#24140f"), 1)
        bg.inputs[1].default_value = 0.5
    return scene


def add_lights():
    def area(name, loc, energy, color, size):
        data = bpy.data.lights.new(name, "AREA")
        data.energy = energy
        data.color = color
        data.size = size
        o = bpy.data.objects.new(name, data)
        bpy.context.scene.collection.objects.link(o)
        o.location = loc
        o.rotation_euler = (Vector((0, 0, 1.4)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()
        return o

    area("key", (4.0, -6.0, 8.0), 1200, (1.0, 0.82, 0.62), 4.0)
    area("fill", (-5.0, -3.5, 3.5), 260, (0.62, 0.78, 1.0), 6.0)
    area("rim", (0.0, 5.0, 7.0), 700, (1.0, 0.55, 0.3), 4.0)
    area("front", (0.0, -7.0, 1.8), 120, (1.0, 0.9, 0.75), 6.0)


def add_camera(scene, ortho=True, lens=52):
    data = bpy.data.cameras.new("Cam")
    data.type = "ORTHO" if ortho else "PERSP"
    data.lens = lens
    data.ortho_scale = 3.0
    cam = bpy.data.objects.new("Cam", data)
    scene.collection.objects.link(cam)
    scene.camera = cam
    return cam


def clear_scene(keep=()):
    for o in list(bpy.data.objects):
        if o in keep:
            continue
        bpy.data.objects.remove(o, do_unlink=True)


def bbox(objs):
    pts = []
    for o in objs:
        if o.type not in {"MESH", "CURVE"}:
            continue
        for c in o.bound_box:
            pts.append(o.matrix_world @ Vector(c))
    if not pts:
        return Vector((0, 0, 0)), Vector((0, 0, 0))
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    return lo, hi


def frame_sprites(cam, objs, margin=1.13, direction=(1.15, -1.0, 0.62)):
    lo, hi = bbox(objs)
    center = (lo + hi) / 2
    d = Vector(direction).normalized()
    right = d.cross(Vector((0, 0, 1))).normalized()
    up = right.cross(d).normalized()
    w = max(abs((p - center).dot(right)) for p in (lo, hi)) * 2
    h = max(abs((p - center).dot(up)) for p in (lo, hi)) * 2
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = max(w, h) * margin
    cam.location = center + d * 10
    cam.rotation_euler = (center - cam.location).to_track_quat("-Z", "Y").to_euler()
    return center


def render_to(scene, filepath, width, height, samples=32, transparent=False):
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.film_transparent = transparent
    try:
        scene.eevee.taa_render_samples = samples
    except Exception:
        pass
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)


def set_orientation(o, direction):
    o.rotation_euler = Vector(direction).to_track_quat("Z", "Y").to_euler()


def rand_color(seed):
    random.seed(seed)
    palette = [BRASS, TEAL, RED, SAGE, PURPLE, ORANGE, BLUE, PINK, GOLD, CREAM]
    return random.choice(palette)


_glass = {}


def glass_material(hexstr="#cfe4e0", alpha=0.32, rough=0.12):
    key = (hexstr, round(alpha, 2))
    if key not in _glass:
        m = bpy.data.materials.new(f"glass-{hexstr}-{len(_glass)}")
        m.diffuse_color = (*srgb(hexstr), alpha)
        if m.node_tree is None:
            m.use_nodes = True
        bsdf = m.node_tree.nodes.get("Principled BSDF")
        if bsdf:
            bsdf.inputs["Base Color"].default_value = (*srgb(hexstr), 1)
            bsdf.inputs["Roughness"].default_value = rough
            if "Alpha" in bsdf.inputs:
                bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            try:
                m.surface_render_method = "BLENDED"
            except Exception:
                pass
        try:
            m.use_transparency_overlap = False
        except Exception:
            pass
        _glass[key] = m
    return _glass[key]


def apply_glass(o, alpha=0.32, color="#cfe4e0", rough=0.12):
    o.data.materials.clear()
    o.data.materials.append(glass_material(color, alpha, rough))
    return o
