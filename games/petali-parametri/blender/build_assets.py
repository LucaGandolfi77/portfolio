"""
Procedural characters, props, flowers and menu scene for Petali & Parametri.

  blender -b --factory-startup -P games/petali-parametri/blender/build_assets.py [-- name ...]

Renders PNGs to a temporary folder and converts them to assets/*.webp with cwebp.
"""
import math
import os
import random
import shutil
import subprocess
import sys
import tempfile

import bpy
from mathutils import Vector

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, "assets")
TMP = tempfile.mkdtemp(prefix="pp_render_")
CWEBP = shutil.which("cwebp") or "/opt/homebrew/bin/cwebp"


def srgb(h):
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return [x / 12.92 if x <= 0.04045 else ((x + 0.055) / 1.055) ** 2.4 for x in c]


MATS = {}


def mat(color, rough=0.65, metal=0.0, glow=0.0):
    key = (color, rough, metal, glow)
    if key not in MATS:
        m = bpy.data.materials.new(color)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = (*srgb(color), 1)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        if glow:
            b.inputs["Emission Color"].default_value = (*srgb(color), 1)
            b.inputs["Emission Strength"].default_value = glow
        MATS[key] = m
    return MATS[key]


def link(name, mesh, material, loc, rot, scale):
    ob = bpy.data.objects.new(name, mesh)
    mesh.materials.append(material)
    for p in mesh.polygons:
        p.use_smooth = True
    ob.location, ob.rotation_euler, ob.scale = loc, rot, scale
    bpy.context.scene.collection.objects.link(ob)
    return ob


def take(material, smooth=True):
    ob = bpy.context.object
    ob.data.materials.append(material)
    if smooth:
        bpy.ops.object.shade_smooth()
    return ob


def ball(loc, scale, color, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=32, ring_count=16, location=loc, rotation=rot)
    ob = take(mat(color, **kw))
    ob.scale = (scale,) * 3 if isinstance(scale, (int, float)) else scale
    return ob


def box(loc, size, color, bevel=0.1, rot=(0, 0, 0), **kw):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    ob = bpy.context.object
    ob.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    m = ob.modifiers.new("bevel", "BEVEL")
    m.width, m.segments = bevel, 4
    ob.data.materials.append(mat(color, **kw))
    bpy.ops.object.shade_smooth()
    return ob


def cone(loc, r1, r2, depth, color, rot=(0, 0, 0), verts=32, **kw):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    ob = take(mat(color, **kw), smooth=False)
    bpy.ops.object.shade_auto_smooth(angle=math.radians(45))
    return ob


def tube(points, radius, color, **kw):
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions, cu.bevel_depth, cu.bevel_resolution, cu.use_fill_caps = "3D", radius, 6, True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p in zip(sp.bezier_points, points):
        bp.co = p
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    ob = bpy.data.objects.new("tube", cu)
    cu.materials.append(mat(color, **kw))
    bpy.context.scene.collection.objects.link(ob)
    return ob


def blossom(center, n, length, width, color, cup=0.2, offset=0.0, tip_color=None, **kw):
    """Petals radiating in the XZ plane (facing the camera on -Y)."""
    c = Vector(center)
    for i in range(n):
        a = offset + i * math.tau / n
        d = Vector((math.sin(a), 0, math.cos(a)))
        p = c + d * length * 0.55 + Vector((0, -cup * length * 0.5, 0))
        ob = ball(p, (width, width * 0.28, length * 0.55), color, **kw)
        ob.rotation_euler = (0, a, 0)


def leaf(loc, size, rot, color="7da06a"):
    ball(loc, (size * 0.45, size * 0.12, size), color, rot=rot)


def musa(o=(0, 0, 0)):
    o = Vector(o)
    at = lambda x, y, z: tuple(o + Vector((x, y, z)))
    fur, light, pink = "4a3b46", "f7e7dc", "e8a0b4"
    ball(at(0, 0.1, 0.62), (0.62, 0.55, 0.66), fur)
    ball(at(0, -0.34, 0.62), (0.34, 0.22, 0.45), light)
    ball(at(0, -0.04, 1.55), (0.72, 0.62, 0.6), fur)
    for s in (-1, 1):
        cone(at(s * 0.45, -0.02, 2.08), 0.27, 0.01, 0.52, fur, rot=(0, s * 0.42, 0))
        cone(at(s * 0.44, -0.13, 2.04), 0.15, 0.005, 0.34, pink, rot=(0, s * 0.42, 0))
        ball(at(s * 0.13, -0.6, 1.37), (0.18, 0.12, 0.13), light)
        ball(at(s * 0.27, -0.4, 0.1), (0.19, 0.27, 0.13), light)
        ball(at(s * 0.46, -0.52, 1.4), (0.12, 0.05, 0.07), pink)
        for k in (-1, 0, 1):
            tube([at(s * 0.28, -0.66, 1.37 + k * 0.05), at(s * 0.9, -0.55, 1.37 + k * 0.17)], 0.007, "f7e7dc")
    for s in (-1, 1):
        ball(at(s * 0.27, -0.57, 1.6), (0.13, 0.07, 0.15), "e8c15a", rough=0.2)
        ball(at(s * 0.27, -0.635, 1.6), (0.06, 0.03, 0.12), "1d1216", rough=0.1)
        ball(at(s * 0.235, -0.67, 1.66), 0.03, "ffffff", glow=1.0)
    ball(at(0, -0.71, 1.43), (0.06, 0.04, 0.045), pink)
    tube([at(0.5, 0.25, 0.3), at(1.0, 0.0, 0.35), at(1.05, -0.05, 0.95), at(0.82, -0.05, 1.18)], 0.11, fur)
    tube([at(-0.46, -0.2, 1.08), at(0, -0.55, 0.98), at(0.46, -0.2, 1.08)], 0.05, "c2185b")
    ball(at(0, -0.6, 0.9), 0.09, "d4a853", metal=0.8, rough=0.25)


def pot(o, color="c9785a"):
    o = Vector(o)
    cone(tuple(o + Vector((0, 0, 0.3))), 0.34, 0.48, 0.6, color)
    cone(tuple(o + Vector((0, 0, 0.63))), 0.54, 0.54, 0.14, color)
    ball(tuple(o + Vector((0, 0, 0.68))), (0.46, 0.46, 0.08), "5b3a2e", rough=0.9)


def primo(o=(0, 0, 0), sad=False):
    o = Vector(o)
    at = lambda x, y, z: tuple(o + Vector((x, y, z)))
    pot(o)
    top = (0.28, -0.1, 1.6) if sad else (0, 0, 1.78)
    tube([at(0, 0, 0.65), at(-0.1 if sad else 0.08, 0, 1.2), at(top[0], top[1] + 0.1, top[2])], 0.07, "7da06a")
    leaf(at(-0.3, 0, 1.05), 0.34, (0, -1.0, 0))
    leaf(at(0.32, 0, 1.18), 0.3, (0, 1.2 if sad else 0.9, 0))
    c = Vector(at(*top))
    blossom(c + Vector((0, 0.06, 0)), 12, 0.62, 0.17, "fff6ea", cup=0.0 if sad else 0.15)
    ball(tuple(c), (0.4, 0.24, 0.4), "f2bd45")
    y = c.y - 0.23
    for s in (-1, 1):
        ball((c.x + s * 0.14, y, c.z + 0.05), (0.055, 0.035, 0.07), "3d2b2b", rough=0.2)
        ball((c.x + s * 0.125, y - 0.035, c.z + 0.08), 0.018, "ffffff", glow=1.0)
        ball((c.x + s * 0.25, y + 0.03, c.z - 0.07), (0.07, 0.03, 0.045), "ee8f7f")
    k = -1 if sad else 1
    tube([(c.x - 0.09, y - 0.01, c.z - 0.09 + 0.03 * k), (c.x, y - 0.03, c.z - 0.09 - 0.04 * k), (c.x + 0.09, y - 0.01, c.z - 0.09 + 0.03 * k)], 0.016, "3d2b2b")


def computer(o=(0, 0, 0)):
    o = Vector(o)
    at = lambda x, y, z: tuple(o + Vector((x, y, z)))
    beige = "e6d7bc"
    box(at(0, 0.1, 1.25), (1.9, 1.2, 1.55), beige, 0.18)
    box(at(0, -0.52, 1.3), (1.6, 0.06, 1.18), "6f625a", 0.12)
    box(at(0, -0.555, 1.3), (1.42, 0.05, 0.98), "43315e", 0.1, glow=0.55)
    blossom(at(0, -0.6, 1.33), 5, 0.26, 0.1, "f6b8cb", cup=0.0, glow=1.2)
    ball(at(0, -0.63, 1.33), (0.07, 0.04, 0.07), "ffe08a", glow=2.0)
    for x, z in ((-0.5, 1.6), (0.52, 1.02), (0.46, 1.68), (-0.55, 0.98)):
        ball(at(x, -0.6, z), 0.028, "d5c4e0", glow=2.5)
    box(at(0, 0.1, 0.38), (0.6, 0.5, 0.24), beige, 0.06)
    box(at(0, 0.0, 0.2), (1.3, 0.9, 0.16), beige, 0.07)
    box(at(0, -0.82, 0.12), (1.8, 0.55, 0.14), beige, 0.05)
    for r in range(3):
        for c in range(10):
            box(at(-0.72 + c * 0.16, -0.99 + r * 0.16, 0.21), (0.12, 0.11, 0.06), "fff8ec", 0.02)
    ball(at(0.78, -0.53, 0.62), 0.035, "8fe08a", glow=3.0)


def book(o=(0, 0, 0)):
    for s in (-1, 1):
        box((s * 0.62, 0.12, 0.9), (1.34, 0.16, 1.5), "7b5ea7", 0.06, rot=(0, 0, -s * 0.22))
        box((s * 0.6, -0.02, 0.92), (1.18, 0.14, 1.34), "fff3dc", 0.04, rot=(0, 0, -s * 0.22))
        for i in range(6):
            tube([(s * 0.16, -0.12 + 0.03, 1.38 - i * 0.18), (s * 1.0, -0.12 - 0.15, 1.38 - i * 0.18)], 0.016, "b59a86")
    tube([(0, -0.02, 1.6), (0, -0.14, 0.9), (0.14, -0.2, 0.05)], 0.035, "c2185b")
    blossom((0.78, -0.4, 1.62), 5, 0.24, 0.12, "f6b8cb")
    ball((0.78, -0.44, 1.62), 0.07, "f2bd45")


def petal():
    ob = ball((0, 0, 0), (0.55, 0.14, 0.85), "f3a9c0", rot=(0, 0.6, 0))
    ball((0.22, -0.08, 0.3), (0.2, 0.08, 0.36), "ffd3df", rot=(0, 0.6, 0))
    return ob


def stem():
    tube([(0, 0.1, -1.5), (0.1, 0.08, -0.7), (0, 0.12, 0)], 0.07, "7da06a")
    leaf((-0.32, 0.1, -0.9), 0.38, (0, -0.95, 0))
    leaf((0.36, 0.1, -0.65), 0.34, (0, 0.95, 0))


def flower(kind):
    stem()
    if kind == "sakura":
        blossom((0, 0, 0), 5, 0.9, 0.36, "f7b3c8")
        for i in range(7):
            a = i * math.tau / 7
            tip = (math.sin(a) * 0.35, -0.38, math.cos(a) * 0.35)
            tube([(0, -0.15, 0), tip], 0.012, "c2185b")
            ball(tip, 0.045, "f2bd45")
    elif kind == "daisy":
        blossom((0, 0.05, 0), 16, 0.95, 0.13, "fff8ee")
        ball((0, -0.1, 0), (0.32, 0.22, 0.32), "f2bd45")
    elif kind == "sunflower":
        blossom((0, 0.12, 0), 18, 0.98, 0.14, "f4b223", offset=0.17)
        blossom((0, 0.03, 0), 18, 0.82, 0.13, "ffd34a")
        ball((0, -0.1, 0), (0.45, 0.22, 0.45), "6b4330", rough=0.9)
    elif kind == "tulip":
        for x, y, tilt, col in ((-0.27, 0, -0.28, "e5637f"), (0.27, 0, 0.28, "e5637f"), (0, 0.18, 0, "c9486a"), (0, -0.16, 0, "f17c93")):
            ball((x, y, 0.38), (0.33, 0.2, 0.62), col, rot=(0, tilt, 0))
    elif kind == "rose":
        for ring, (n, ln, col, y) in enumerate(((7, 0.8, "b81e50", 0.12), (6, 0.62, "d03363", -0.02), (5, 0.45, "e04a75", -0.16))):
            blossom((0, y, 0), n, ln, ln * 0.42, col, cup=0.35, offset=ring * 0.5)
        tube([(0.12, -0.3, 0), (0, -0.34, 0.13), (-0.13, -0.33, 0), (0, -0.34, -0.1), (0.07, -0.36, 0)], 0.05, "b81e50")
    elif kind == "lotus":
        for n, ln, col, y, spread in ((7, 1.05, "e9a2cf", 0.1, 1.35), (5, 0.9, "f6c3e0", -0.05, 0.85), (3, 0.7, "fde0ef", -0.18, 0.45)):
            for i in range(n):
                a = -spread + i * 2 * spread / (n - 1)
                ball((math.sin(a) * ln * 0.5, y, math.cos(a) * ln * 0.5), (ln * 0.2, 0.1, ln * 0.55), col, rot=(0, a, 0))
        ball((0, -0.25, 0.05), (0.2, 0.12, 0.14), "f2bd45")
    elif kind == "moon":
        blossom((0, 0, 0), 6, 0.95, 0.27, "9fb2ef", glow=0.25)
        blossom((0, -0.14, 0), 6, 0.55, 0.18, "d7ddff", offset=0.5, glow=0.4)
        ball((0, -0.27, 0), 0.2, "fff4b8", glow=2.0)
        for x, z in ((-0.9, 0.7), (0.95, 0.45), (0.65, 1.05)):
            ball((x, 0, z), 0.05, "fff4b8", glow=3.0)
    elif kind == "crystal":
        for n, ln, col, off in ((8, 1.05, "e7b64f", 0.0), (8, 0.72, "8fd8e0", 0.39)):
            for i in range(n):
                a = off + i * math.tau / n
                d = Vector((math.sin(a), 0, math.cos(a)))
                cone(tuple(d * ln * 0.55 + Vector((0, -off * 0.4, 0))), 0.18, 0.0, ln * 0.9, col, rot=(0, a, 0), verts=5, metal=0.55, rough=0.15, glow=0.12)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.28, location=(0, -0.3, 0))
        take(mat("fff1c4", 0.1, 0.3, 0.9), smooth=False)


def garden_scene():
    random.seed(7)
    ball((0, 1.2, -2.35), (6.5, 5.0, 2.4), "b7c9a0", rough=0.9)
    ball((-3.4, 4.2, -0.6), (3.0, 1.2, 2.2), "a3bb92", rough=0.9)
    ball((3.5, 4.6, -0.5), (3.2, 1.2, 2.5), "93ae88", rough=0.9)
    box((0, 6.0, 2.0), (16, 0.2, 12), "f6d9dc", 0.0, glow=0.35)
    ball((-1.9, 5.5, 4.1), 0.65, "fff0c2", glow=1.2)
    computer((0.05, 0.75, 0.04))
    musa((-1.25, -0.65, -0.02))
    primo((1.38, -0.7, -0.02))
    for _ in range(90):
        x, y = random.uniform(-3.4, 3.4), random.uniform(-2.2, 1.9)
        if abs(x) < 2.1 and -1.3 < y < 1.4:
            continue
        z = -2.35 + 2.4 * math.sqrt(max(0, 1 - (x / 6.5) ** 2 - ((y - 1.2) / 5.0) ** 2))
        col = random.choice(["f7b3c8", "fff8ee", "ffd34a", "d5c4e0"])
        blossom((x, y, z + 0.13), 5, 0.12, 0.055, col)
        ball((x, y - 0.04, z + 0.13), 0.035, "f2bd45")
    for _ in range(26):
        ball((random.uniform(-2.8, 2.8), random.uniform(-1.0, 2.5), random.uniform(1.9, 4.2)),
             (0.07, 0.02, 0.11), "ee93af", rot=(random.random(), random.random() * 3, 0))


def aim(ob, target):
    ob.rotation_euler = (Vector(target) - ob.location).to_track_quat("-Z", "Y").to_euler()


def setup(size, transparent, target, ortho, elev):
    sc = bpy.context.scene
    cam = bpy.data.cameras.new("cam")
    cam.type, cam.ortho_scale = "ORTHO", ortho
    co = bpy.data.objects.new("cam", cam)
    co.location = Vector(target) + Vector((0, -math.cos(elev), math.sin(elev))) * 14
    sc.collection.objects.link(co)
    aim(co, target)
    sc.camera = co
    for loc, energy, color, angle in (((-5, -7, 8), 2.6, (1.0, 0.93, 0.86), 25), ((7, -3, 2), 0.8, (0.85, 0.87, 1.0), 60), ((2, 5, 5), 1.4, (1.0, 0.8, 0.86), 20)):
        li = bpy.data.lights.new("sun", "SUN")
        li.energy, li.color, li.angle = energy, color, math.radians(angle)
        ob = bpy.data.objects.new("sun", li)
        ob.location = loc
        sc.collection.objects.link(ob)
        aim(ob, (0, 0, 0))
    w = bpy.data.worlds.new("w")
    w.use_nodes = True
    bg = w.node_tree.nodes["Background"]
    bg.inputs[0].default_value = (*srgb("fdf0ea"), 1)
    bg.inputs[1].default_value = 0.5
    sc.world = w
    sc.render.engine = "CYCLES"
    sc.cycles.samples = 64
    sc.cycles.use_denoising = True
    sc.render.film_transparent = transparent
    sc.render.resolution_x = sc.render.resolution_y = size
    sc.view_settings.view_transform = "Standard"
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA"


# name: (builder, size, transparent, camera target, ortho scale, elevation, webp quality)
FRONT = math.radians(8)
ASSETS = {
    "hero": (garden_scene, 720, False, (0, 0, 1.25), 4.9, math.radians(14), 82),
    "musa": (musa, 300, True, (0.12, 0, 1.18), 2.55, FRONT, 86),
    "primo": (primo, 300, True, (0, 0, 1.23), 2.65, FRONT, 86),
    "primo-sad": (lambda: primo(sad=True), 300, True, (0, 0, 1.15), 2.55, FRONT, 86),
    "computer": (computer, 300, True, (0, -0.3, 1.05), 2.6, math.radians(16), 86),
    "book": (book, 300, True, (0, 0, 0.95), 2.8, math.radians(14), 86),
    "petal": (petal, 64, True, (0, 0, 0), 1.9, 0.0, 80),
}
for k in ("sakura", "daisy", "tulip", "sunflower", "rose", "lotus", "moon", "crystal"):
    ASSETS["flower-" + k] = (lambda k=k: flower(k), 256, True, (0, 0, -0.2), 2.75, FRONT, 84)


def main():
    os.makedirs(OUT, exist_ok=True)
    wanted = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else list(ASSETS)
    for name in wanted:
        build, size, transparent, target, ortho, elev, quality = ASSETS[name]
        bpy.ops.wm.read_factory_settings(use_empty=True)
        MATS.clear()
        setup(size, transparent, target, ortho, elev)
        build()
        png = os.path.join(TMP, name + ".png")
        bpy.context.scene.render.filepath = png
        bpy.ops.render.render(write_still=True)
        subprocess.run([CWEBP, "-quiet", "-q", str(quality), "-alpha_q", "90", png, "-o", os.path.join(OUT, name + ".webp")], check=True)
        print("OK", name)
    shutil.rmtree(TMP, ignore_errors=True)


main()
