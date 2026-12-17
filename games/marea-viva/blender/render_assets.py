"""Marea Viva: every picture of the game is modelled and rendered here.

Usage (from the game folder):
    blender -b --factory-startup --python blender/render_assets.py -- [all|creatures|backdrop|icons]
"""
import math
import os
import random
import sys

import bpy
from mathutils import Vector

GAME = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
ASSETS = os.path.join(GAME, "assets")
ICONS = os.path.join(GAME, "icons")
TAU = math.tau


def linear(hexcolor):
    c = [int(hexcolor[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in c) + (1.0,)


def mat(color, rough=0.35, glow=0.06, metal=0.0):
    name = f"{color}-{rough}-{glow}-{metal}"
    m = bpy.data.materials.get(name)
    if not m:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        b = m.node_tree.nodes["Principled BSDF"]
        b.inputs["Base Color"].default_value = linear(color)
        b.inputs["Roughness"].default_value = rough
        b.inputs["Metallic"].default_value = metal
        b.inputs["Emission Color"].default_value = linear(color)
        b.inputs["Emission Strength"].default_value = glow
    return m


def finish(o, material):
    o.data.materials.append(material)
    for p in o.data.polygons:
        p.use_smooth = True
    return o


def ball(loc, scale, material, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=24, location=loc, rotation=rot)
    o = bpy.context.object
    o.scale = scale if isinstance(scale, (tuple, list)) else (scale,) * 3
    return finish(o, material)


def cone(a, b, r1, r2, material):
    a, b = Vector(a), Vector(b)
    d = b - a
    bpy.ops.mesh.primitive_cone_add(vertices=24, radius1=r1, radius2=r2, depth=d.length, location=(a + b) / 2)
    o = bpy.context.object
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = d.to_track_quat("Z", "Y")
    return finish(o, material)


def tube(points, radii, material):
    """A soft rounded limb through the points, tapering along them."""
    cu = bpy.data.curves.new("tube", "CURVE")
    cu.dimensions = "3D"
    cu.bevel_depth = 1.0
    cu.bevel_resolution = 6
    cu.use_fill_caps = True
    sp = cu.splines.new("BEZIER")
    sp.bezier_points.add(len(points) - 1)
    for bp, p, r in zip(sp.bezier_points, points, radii):
        bp.co = p
        bp.radius = r
        bp.handle_left_type = bp.handle_right_type = "AUTO"
    o = bpy.data.objects.new("tube", cu)
    bpy.context.collection.objects.link(o)
    cu.materials.append(material)
    ball(points[-1], radii[-1] * 1.02, material)
    return o


def eyes(x, z, y, gap, r):
    """Eyes on the face toward the camera (-Y)."""
    for s in (-1, 1):
        ball((x + s * gap, y, z), (r, r * 0.6, r), mat("ffffff", 0.2, 0.15))
        ball((x + s * gap * 0.94, y - r * 0.55, z - r * 0.08), (r * 0.56, r * 0.35, r * 0.62), mat("10152b", 0.15, 0.0))
        ball((x + s * gap * 0.94 - r * 0.2, y - r * 0.9, z + r * 0.22), r * 0.17, mat("ffffff", 0.2, 1.0))


def smile(x, z, y, w):
    tube([(x - w, y, z + w * 0.35), (x, y - 0.02, z - w * 0.15), (x + w, y, z + w * 0.35)], [0.035] * 3, mat("2a1430", 0.4, 0.0))


# ─────────────── creatures (fit in a 3x3 square around the origin) ───────────────

def shell():
    pink, deep = mat("ff9fbe"), mat("e8638f")
    for i in range(9):
        a = math.radians(-72 + i * 18)
        tip = (math.sin(a) * 1.15, 0.1, -0.7 + math.cos(a) * 1.75)
        tube([(math.sin(a) * 0.15, 0.1, -0.8), tip], [0.12, 0.29], pink if i % 2 else deep)
    ball((0, 0.28, -0.05), (1.2, 0.22, 0.95), pink)
    ball((0, 0.0, -0.9), (0.65, 0.38, 0.28), deep)
    eyes(0, -0.1, -0.33, 0.3, 0.22)
    smile(0, -0.5, -0.33, 0.17)


def star():
    body, spot = mat("ffc53d"), mat("ff8c1a")
    ball((0, 0, 0), (0.72, 0.45, 0.72), body)
    for i in range(5):
        a = i * TAU / 5
        d = Vector((math.sin(a), 0, math.cos(a)))
        tube([d * 0.15, d * 0.85, d * 1.38], [0.46, 0.3, 0.15], body)
        ball(d * 0.98 + Vector((0, -0.29, 0)), 0.07, spot)
        ball(d * 0.72 + Vector((0, -0.36, 0)), 0.09, spot)
    eyes(0, 0.1, -0.47, 0.25, 0.2)
    smile(0, -0.28, -0.46, 0.16)


def crab():
    red, dark = mat("ff5a48"), mat("c93428")
    ball((0, 0, -0.25), (1.0, 0.6, 0.68), red)
    for s in (-1, 1):
        for k in range(3):
            tube([(s * 0.7, 0.1, -0.4 - k * 0.16), (s * (1.3 - k * 0.1), 0, -0.55 - k * 0.24),
                  (s * (1.34 - k * 0.2), -0.1, -0.95 - k * 0.2)], [0.12, 0.1, 0.05], dark)
        tube([(s * 0.75, 0, -0.1), (s * 1.2, -0.1, 0.25), (s * 1.0, -0.15, 0.65)], [0.16, 0.14, 0.14], red)
        ball((s * 1.03, -0.15, 0.86), (0.4, 0.3, 0.34), red)
        cone((s * 0.9, -0.15, 0.98), (s * 0.62, -0.15, 1.42), 0.2, 0.0, red)
        cone((s * 1.15, -0.15, 1.02), (s * 1.0, -0.15, 1.45), 0.17, 0.0, dark)
        tube([(s * 0.25, -0.2, 0.2), (s * 0.3, -0.35, 0.55)], [0.1, 0.09], red)
    eyes(0, 0.62, -0.42, 0.3, 0.23)
    smile(0, -0.32, -0.61, 0.24)


def horse():
    green, belly = mat("35d0a0"), mat("d9f77a")
    tube([(0.0, 0, 0.7), (0.3, 0, 0.1), (0.1, 0, -0.55), (-0.35, 0, -0.95), (-0.55, 0, -1.2),
          (-0.2, 0, -1.4), (0.05, 0, -1.2), (-0.12, 0, -1.05)],
         [0.4, 0.52, 0.34, 0.2, 0.16, 0.13, 0.1, 0.08], green)
    for k in range(5):
        ball((0.02 - k * 0.025, -0.4 + k * 0.025, 0.25 - k * 0.21), (0.27 - k * 0.025, 0.16, 0.11), belly)
    ball((-0.02, 0, 0.85), (0.55, 0.48, 0.5), green)
    tube([(-0.3, -0.05, 0.75), (-0.8, -0.05, 0.55), (-1.15, -0.05, 0.5)], [0.25, 0.14, 0.14], green)
    for k, (x, z) in enumerate(((0.0, 1.35), (0.38, 1.18), (0.58, 0.82))):
        cone((x * 0.7, 0, z - 0.2), (x + 0.12, 0, z + 0.1), 0.14, 0.0, belly)
    for k in range(4):
        cone((0.55, 0, 0.35 - k * 0.2), (1.05 - k * 0.06, 0, 0.42 - k * 0.28), 0.13, 0.0, belly)
    eyes(-0.12, 0.95, -0.44, 0.22, 0.19)


def jelly():
    top, rim = mat("a57bff", 0.2, 0.22), mat("d7bdff", 0.2, 0.35)
    ball((0, 0, 0.4), (1.2, 0.8, 0.95), top)
    for i in range(7):
        x = -1.0 + i / 3
        ball((x, -0.1, -0.18), (0.22, 0.5, 0.2), rim)
        sway = 0.2 if i % 2 else -0.2
        tube([(x * 0.85, 0.1, -0.2), (x * 0.9 + sway, 0.1, -0.7), (x - sway * 0.6, 0.1, -1.1),
              (x + sway * 0.7, 0.1, -1.42)], [0.12, 0.1, 0.08, 0.05], rim if i % 2 else top)
    for x, z, r in ((-0.6, 0.9, 0.13), (0.15, 1.12, 0.1), (0.7, 0.75, 0.09)):
        ball((x, -0.52, z), r, mat("f2e9ff", 0.2, 0.8))
    eyes(0, 0.4, -0.78, 0.34, 0.24)
    smile(0, 0.0, -0.79, 0.18)


def puffer():
    body, belly, spine = mat("2fb4ff"), mat("e6f7ff"), mat("ffd45e")
    ball((0, 0, 0), 1.02, body)
    ball((0, -0.2, -0.28), (0.86, 0.86, 0.72), belly)
    for i in range(70):
        y = 1 - 2 * (i + 0.5) / 70
        r = math.sqrt(1 - y * y)
        d = Vector((math.cos(i * 2.39996) * r, math.sin(i * 2.39996) * r, y))
        if d.y < -0.55:
            continue
        cone(d * 0.96, d * 1.36, 0.1, 0.0, spine)
    for s in (-1, 1):
        ball((s * 1.2, -0.2, -0.15), (0.34, 0.1, 0.26), spine, (0, s * 0.4, 0))
    eyes(0, 0.28, -0.93, 0.38, 0.28)
    ball((0, -1.06, -0.22), (0.2, 0.1, 0.17), mat("ff7a9a"))
    ball((0, -1.15, -0.22), (0.09, 0.05, 0.08), mat("3a1630", 0.4, 0.0))


def pearl():
    ball((0, 0, -0.05), 0.92, mat("fdf6ff", 0.08, 0.32, 0.35))
    ball((-0.32, -0.82, 0.3), (0.2, 0.08, 0.14), mat("ffffff", 0.1, 2.0))
    for i in range(8):
        a = i * TAU / 8
        d = Vector((math.sin(a), 0, math.cos(a)))
        cone(d * 1.08, d * (1.55 if i % 2 == 0 else 1.34), 0.09, 0.0, mat("ffe9a3", 0.3, 1.4))


CREATURES = (shell, star, crab, horse, jelly, puffer, pearl)


# ─────────────── scenes ───────────────

def reset(width, height, transparent):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    engines = bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys()
    sc.render.engine = "BLENDER_EEVEE_NEXT" if "BLENDER_EEVEE_NEXT" in engines else "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = width, height
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = "Standard"
    world = bpy.data.worlds.new("w")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = linear("35538f")
    bg.inputs["Strength"].default_value = 0.7
    sc.world = world
    return sc


def camera(sc, ortho, z=0.0):
    cam = bpy.data.cameras.new("cam")
    cam.type = "ORTHO"
    cam.ortho_scale = ortho
    o = bpy.data.objects.new("cam", cam)
    o.location = (0, -12, z)
    o.rotation_euler = (math.pi / 2, 0, 0)
    sc.collection.objects.link(o)
    sc.camera = o


def sun(direction, color, power):
    light = bpy.data.lights.new("sun", "SUN")
    light.energy = power
    light.color = linear(color)[:3]
    o = bpy.data.objects.new("sun", light)
    o.rotation_mode = "QUATERNION"
    o.rotation_quaternion = Vector(direction).to_track_quat("Z", "Y")
    bpy.context.collection.objects.link(o)


def lights():
    sun((-0.6, -0.8, 0.8), "fff1dc", 2.2)
    sun((0.9, -0.5, 0.1), "8fd8ff", 0.8)
    sun((0.3, 0.7, 0.9), "ff9fe0", 2.5)


def save(sc, path, fmt="WEBP", quality=88):
    s = sc.render.image_settings
    s.file_format = fmt
    s.color_mode = "RGBA" if sc.render.film_transparent else "RGB"
    if fmt == "WEBP":
        s.quality = quality
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def creatures():
    for build in CREATURES:
        sc = reset(256, 256, True)
        camera(sc, 3.15)
        lights()
        build()
        save(sc, os.path.join(ASSETS, build.__name__ + ".webp"))


def backdrop():
    """Night sea seen in section: sky and lighthouse above, reef below."""
    rng = random.Random(7)
    sc = reset(900, 1600, False)
    camera(sc, 16.0)
    lights()

    def flat(loc, size, color, strength):
        m = bpy.data.materials.new(color)
        m.use_nodes = True
        nt = m.node_tree
        e = nt.nodes.new("ShaderNodeEmission")
        e.inputs["Color"].default_value = linear(color)
        e.inputs["Strength"].default_value = strength
        nt.links.new(e.outputs[0], nt.nodes["Material Output"].inputs["Surface"])
        bpy.ops.mesh.primitive_plane_add(size=1, location=loc, rotation=(math.pi / 2, 0, 0))
        o = bpy.context.object
        o.scale = (size[0], size[1], 1)
        o.data.materials.append(m)

    bands = ["071033", "0a1a47", "10285c", "17396f", "225184"]
    for i, c in enumerate(bands):  # sky, down to the horizon
        flat((0, 6, 7.4 - i * 0.8), (12, 0.81), c, 1.0)
    water = ["12557a", "0f4a70", "0d4066", "0b375c", "0a2f52", "082848", "07213f", "061c37", "051830", "04142a",
             "041126", "030f22"]
    for i, c in enumerate(water):
        flat((0, 6, 3.75 - i * 1.02), (12, 1.03), c, 1.0)
    for _ in range(70):
        ball((rng.uniform(-4.4, 4.4), 5, rng.uniform(5.0, 8.0)), rng.uniform(0.008, 0.028), mat("ffffff", 0.5, 2.0))
    ball((-2.7, 5, 6.7), 0.5, mat("fff3c4", 0.8, 0.9))
    # rock and lighthouse
    for x, z, s in ((2.9, 4.15, 1.0), (3.6, 4.0, 0.9), (2.3, 4.0, 0.6)):
        ball((x, 3, z), (s, 0.6, s * 0.45), mat("1c2347", 0.9, 0.02))
    for k in range(4):
        cone((3.0, 3, 4.4 + k * 0.42), (3.0, 3, 4.82 + k * 0.42), 0.36 - k * 0.04, 0.32 - k * 0.04,
             mat("e9e4da" if k % 2 == 0 else "d4574c", 0.6, 0.12))
    ball((3.0, 3, 6.2), 0.19, mat("ffe28a", 0.3, 4.0))
    cone((3.0, 3, 6.35), (3.0, 3, 6.7), 0.3, 0.0, mat("d4574c", 0.6, 0.1))
    for k in range(26):  # light on the surface
        flat((rng.uniform(-4.3, 4.3), 4, 4.15 - rng.random() ** 2 * 0.9), (rng.uniform(0.15, 0.8), 0.025), "6fd0d8", 0.9)
    # sea bed, weeds and corals, kept to the edges and the bottom
    for i in range(16):
        ball((-4.5 + i * 0.6, 2 + rng.random(), -8.1 + rng.uniform(-0.2, 0.2)),
             (rng.uniform(0.6, 1.0), 0.5, rng.uniform(0.4, 0.75)), mat("14213f", 0.9, 0.04))
    for i in range(22):
        x = rng.choice((-1, 1)) * rng.uniform(1.2, 4.4)
        h = rng.uniform(0.8, 3.2) * (1.0 if abs(x) > 3 else 0.5)
        z0 = -8.0
        pts = [(x + math.sin(k * 1.7 + i) * 0.18, 1.5, z0 + h * k / 4) for k in range(5)]
        tube(pts, [0.12, 0.11, 0.09, 0.07, 0.04], mat(rng.choice(("1f8f7a", "2aa86a", "17706f")), 0.6, 0.12))
    for x, color in ((-3.4, "c2558a"), (3.2, "d9774a"), (1.7, "7a5bd0"), (-1.8, "d9774a")):
        for k in range(7):
            a = (k - 3) * 0.32
            tube([(x, 1, -7.9), (x + math.sin(a) * 0.5, 1, -7.35), (x + math.sin(a) * 0.95, 1, -6.95 + math.cos(a) * 0.25)],
                 [0.16, 0.1, 0.07], mat(color, 0.5, 0.25))
    for _ in range(45):
        x = rng.choice((-1, 1)) * rng.uniform(2.6, 4.4)
        ball((x, 3, rng.uniform(-6.5, 3.4)), rng.uniform(0.025, 0.09), mat("8fe9ff", 0.1, 0.7))
    save(sc, os.path.join(ASSETS, "backdrop.webp"), quality=84)


def icons():
    for name, px, ortho in (("icon-192.png", 192, 3.4), ("icon-512.png", 512, 3.4), ("icon-maskable-512.png", 512, 4.4)):
        sc = reset(px, px, False)
        camera(sc, ortho)
        lights()
        sc.world.node_tree.nodes["Background"].inputs["Color"].default_value = linear("0c3a66")
        sc.world.node_tree.nodes["Background"].inputs["Strength"].default_value = 1.0
        puffer()
        save(sc, os.path.join(ICONS, name), "PNG")


if __name__ == "__main__":
    what = sys.argv[sys.argv.index("--") + 1] if "--" in sys.argv else "all"
    for task in (creatures, backdrop, icons):
        if what in ("all", task.__name__):
            task()
