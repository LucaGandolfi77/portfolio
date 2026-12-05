"""Portraits, cover and icons, rendered from the same models the game uses."""
import math
import os
import sys
sys.path.insert(0, os.path.dirname(__file__))
from common import *  # noqa
import build_actors as A

OUT = out_dir()
IMG = os.path.join(OUT, "img")
ICONS = os.path.join(OUT, "icons")


def stage(w, h, transparent=True, world="#dfeefa", strength=0.75):
    sc = bpy.context.scene
    sc.render.engine = "BLENDER_EEVEE"
    sc.render.resolution_x, sc.render.resolution_y = w, h
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = "Standard"
    wd = bpy.data.worlds.new("w")
    sc.world = wd
    wd.use_nodes = True
    bg = wd.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (*rgb(world), 1)
    bg.inputs["Strength"].default_value = strength
    for energy, color, r in ((2.4, (1, 0.93, 0.8), (0.8, 0.2, -0.5)), (0.7, (0.7, 0.8, 1), (1.1, 0, 2.2))):
        sun = bpy.data.lights.new("sun", "SUN")
        sun.energy, sun.color = energy, color
        o = bpy.data.objects.new("sun", sun)
        o.rotation_euler = r
        sc.collection.objects.link(o)


def camera(pos, target, lens=60):
    cam = bpy.data.cameras.new("cam")
    cam.lens = lens
    o = bpy.data.objects.new("cam", cam)
    o.location = pos
    o.rotation_euler = (Vector(target) - Vector(pos)).to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.collection.objects.link(o)
    bpy.context.scene.camera = o


def shoot(path, fmt="WEBP"):
    sc = bpy.context.scene
    sc.render.image_settings.file_format = fmt
    sc.render.image_settings.color_mode = "RGBA"
    sc.render.image_settings.quality = 82
    sc.render.image_settings.compression = 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


def sit(name, hips, lean=0.25):
    """Pose a person as a rider: hips at `hips`, legs forward, arms to the handlebar."""
    root = bpy.data.objects[name]
    root.location = Vector(hips) - Vector((0, 0, 0.9))
    for part, a in (("legL", -1.15), ("legR", -1.15), ("armL", -0.95), ("armR", -0.95)):
        bpy.data.objects[f"{name}_{part}"].rotation_euler.x = a


for name in ("nina", "samira", "oreste", "dario", "ermanno", "vera", "adele"):
    reset()
    A.person(name, *A.PEOPLE[name])
    stage(192, 192)
    camera((0.55, -2.3, 1.95), (0, 0, 1.68), 80)
    shoot(os.path.join(IMG, f"{name}.webp"))

# cover: Nina pedalling under the aeroclub plane
reset()
A.bike()
A.person("nina", *A.PEOPLE["nina"])
sit("nina", (0, 0.2, 0.98))
A.plane()
plane = bpy.data.objects["plane"]
plane.location = (3.2, 12, 4.2)
plane.rotation_euler = (-0.16, -0.22, 0.9)
plane.scale = (0.72,) * 3
import build_city  # noqa: E402  (building the city helpers does not export anything on import)
stage(720, 960, False, "#8fd0f2", 0.9)
g = Piece("floor")
g.box((0, 20, -0.6), (80, 90, 1.1), "#7fb458")
g.box((0, 12, -0.02), (5, 60, 0.08), "#55535e")
for y in range(-6, 40, 4):
    g.box((0, y, 0.03), (0.15, 1.6, 0.02), "#f1e9c8")
colors = ["#f0c27b", "#e9877a", "#a9cbb0", "#f6e3b4", "#8fb6c9"]
for i in range(10):
    x = (-1) ** i * (8 + (i % 3))
    y = 12 + (i // 2) * 6
    h = 3 + (i * 7 % 5)
    g.box((x, y, h / 2), (5, 5, h), colors[i % 5])
    g.poly([(y - 3, h), (y + 3, h), (y, h + 2)], "#b4533c", 5.4, axis="x", at=x)
    for k in (-1, 1):
        g.box((x + k * 1.2, y - 2.55, h * 0.6), (1, 0.1, 1.2), "#ffe39a")
for c, s in (((-9, 34, 17), 2.6), ((10, 40, 12), 3.2), ((-3, 45, 23), 2.2)):
    for dx, k in ((0, 1), (2.4, 0.7), (-2.4, 0.6)):
        g.ball((c[0] + dx, c[1], c[2]), (s * k, s * k * 0.6, s * k * 0.6), "#ffffff")
g.build()
bpy.data.objects["bike"].rotation_euler.z = 0.62
n = bpy.data.objects["nina"]
n.rotation_euler.z = 0.62
n.location = Matrix.Rotation(0.62, 4, "Z") @ n.location
camera((0.2, -6.6, 2.0), (0.4, 3, 2.7), 40)
shoot(os.path.join(IMG, "cover.webp"))

# icons: the folded paper plane over a road
for size, file, pad in ((192, "icon-192.png", 1.0), (512, "icon-512.png", 1.0), (512, "icon-maskable.png", 1.28)):
    reset()
    stage(size, size, False, "#2f8f8a", 1.0)
    p = Piece("icon")
    p.box((0, 3, 0), (40, 0.2, 40), "#2f8f8a")
    p.ball((0.9, 2.5, 0.9), (1.5, 0.2, 1.5), "#ffd23f", 24, 14)
    p.poly([(-2.0, -0.35), (2.1, 1.55), (-0.35, -0.55)], "#fffaf0", 0.1, axis="y", at=0)
    p.poly([(2.1, 1.55), (0.45, -1.35), (-0.35, -0.55)], "#cfd8e6", 0.1, axis="y", at=0.02)
    for i, (x, z) in enumerate(((-1.7, -1.55), (-1.05, -1.15), (-0.55, -0.8))):
        p.box((x, 0, z), (0.38, 0.1, 0.14), "#f6efe2", r=rot(y=-0.55))
    p.build()
    camera((0, -8.6 * pad, 0), (0, 0, 0), 70)
    shoot(os.path.join(ICONS, file), "PNG")
