"""
Il Giardino delle Ore Fredde — EDIZIONE MANGA: tavole e sprite (Cycles).

    blender -b --factory-startup --python blender/render_manga.py
    # opzioni dopo "--": --only plate-ultimaEstate,sprite-nella --samples 4

Scrive PNG grezzi in blender/manga-raw/; blender/manga_ink.py li trasforma
in WebP inchiostro + screentone dentro public/manga/.
"""
import argparse
import math
import os
import sys
import time

import bpy
from mathutils import Euler, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import build_kit as K  # noqa: E402
import render_backdrops as R  # noqa: E402

ROOT = os.path.abspath(os.path.join(HERE, ".."))
RAW = os.path.join(HERE, "manga-raw")
os.makedirs(RAW, exist_ok=True)


def setup(res, samples, transparent=False):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.14
    sc.cycles.adaptive_min_samples = max(2, samples // 2)
    sc.cycles.use_denoising = False
    sc.render.resolution_x = res[0]
    sc.render.resolution_y = res[1]
    sc.render.resolution_percentage = 100
    sc.render.image_settings.file_format = "PNG"
    sc.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    sc.render.image_settings.compression = 40
    sc.render.film_transparent = transparent
    sc.view_settings.view_transform = "AgX"
    try:
        sc.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    if not sc.world:
        sc.world = bpy.data.worlds.new("w")
    sc.world.use_nodes = True
    return sc


def neutral_world(strength=0.9):
    w = bpy.context.scene.world
    nt = w.node_tree
    nt.nodes.clear()
    out = nt.nodes.new("ShaderNodeOutputWorld")
    bg = nt.nodes.new("ShaderNodeBackground")
    bg.inputs[0].default_value = (0.82, 0.82, 0.80, 1.0)
    bg.inputs[1].default_value = strength
    nt.links.new(bg.outputs[0], out.inputs["Surface"])


def recam(pos, look, lens=30, fstop=5.6):
    ob = R.camera(pos, look, lens=lens)
    cam = ob.data
    cam.dof.use_dof = True
    cam.dof.aperture_fstop = fstop
    return ob


def snow_blobs(seed=4):
    import random
    rnd = random.Random(seed)
    snow = bpy.data.materials.get("white_enamel") or bpy.data.materials.new("snow")
    spots = [(-2.2, 1.92, -2.5), (0.2, 0.55, 0.9), (5.0, 1.4, 1.3), (-2.6, 0.74, 1.9), (1.8, 5.3, -2.7),
             (1.0, 5.15, -2.4), (-0.6, 0.72, 5.6), (4.9, 2.68, 4.6), (0.9, 1.0, 4.5)]
    for x, y, z in spots:
        for k in range(3):
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rnd.uniform(0.16, 0.36),
                                                  location=(x + rnd.uniform(-0.5, 0.5), -z + rnd.uniform(-0.3, 0.3), y + rnd.uniform(0.0, 0.08)))
            ob = bpy.context.active_object
            ob.scale.z = 0.32
            ob.data.materials.append(snow)


def blossom_dots():
    import random
    rnd = random.Random(9)
    bloom = bpy.data.materials.get("paper_white") or bpy.data.materials.get("white_enamel")
    for k in range(46):
        a = rnd.uniform(0, math.tau)
        r = rnd.uniform(0.2, 1.5)
        x = 0.55 + math.cos(a) * r
        z = -2.6 + math.sin(a) * r * 0.8
        y = rnd.uniform(3.6, 5.4)
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=rnd.uniform(0.045, 0.09), location=(x, -z, y))
        bpy.context.active_object.data.materials.append(bloom)


def extra_lanterns(spots):
    for (x, z, s) in spots:
        R.place(K.build_lantern(), x, 0, z, s=s)


def manga_props(name, flowers=True, extra_lanterns_count=0, background_wall=True):
    """Allestimento essenziale per le tavole: niente cancello/recinzioni in
    primo piano, solo gli elementi che leggono bene in inchiostro."""
    R.place(K.build_greenhouse(), -2.2, 0, -2.5, ry=0.12)
    R.place(K.build_pear_tree(), 1.8, 0, -2.7, ry=0.3)
    R.place(K.build_seed_table(), -0.2, 0, -1.5, ry=0.12)
    R.place(K.build_seed_box(), -0.7, 0, -1.05, ry=0.5)
    R.place(K.build_flower_beds(), 0.2, 0, 0.9, ry=-0.2)
    R.place(K.build_beehives(), 5.0, 0, 1.3, ry=-0.5)
    R.place(K.build_wheelbarrow(), 1.1, 0, 2.0, ry=0.8)
    R.place(K.build_bench(), -2.6, 0, 1.9, ry=0.25)
    R.place(K.build_watering_can(), -1.3, 0, -0.9, ry=0.6)
    R.place(K.build_rain_barrel(), -3.9, 0, -1.9, ry=0.4)
    R.place(K.build_crates(), -3.4, 0, -1.2, ry=0.3)
    R.place(K.build_station(), 4.9, 0, 4.6, ry=-0.78)
    R.place(K.build_funicular_car(), 5.9, 0, 5.5, ry=-0.95)
    if background_wall:
        R.place(K.build_stone_wall(), -4.9, 0, -3.0, ry=0.5, s=1.15)
        R.place(K.build_stone_wall(), 4.6, 0, -2.6, ry=0.3, s=1.1)
        R.place(K.build_ivy_patch(), -3.1, 0, -3.4, ry=0.2)
    for (x, z) in ((-3.4, 3.6), (3.8, 2.9)):
        R.place(K.build_lantern_post(), x, 0, z)
        R.add_point(x, 2.1, z, 0xFFD27A, power=46)
    for (x, z, s) in ((-1.7, -0.7, 0.85), (2.6, 3.4, 0.85), (-4.8, 1.0, 0.8)):
        R.place(K.build_lantern(), x, 0, z, s=s)
    for (x, z, ry, s) in ((-5.6, -2.0, 0.4, 1.0), (6.6, -2.8, 1.2, 0.9), (-3.2, -4.3, 1.7, 0.9),
                          (3.9, -4.2, 2.4, 0.9), (-6.6, 2.6, 0.9, 0.9)):
        R.place(K.build_rocks(), x, 0, z, ry=ry, s=s)
    for (x, z, ry, s) in ((-5.1, -1.8, 0.3, 1.05), (2.9, -1.3, 1.4, 0.95), (4.2, 3.0, 2.1, 1.0),
                          (-1.9, 3.4, 0.8, 0.95), (-5.7, 3.6, 1.7, 0.95), (6.2, 0.6, 0.2, 0.95)):
        R.place(K.build_ferns(), x, 0, z, ry=ry, s=s)
    for (x, z, ry, s) in ((-5.8, -1.0, 0.3, 1.1), (-2.7, -4.0, 1.0, 1.0), (3.2, -3.6, 2.0, 1.0),
                          (6.0, 3.8, 0.8, 1.0), (-6.0, 2.6, 1.4, 1.0), (-0.8, 3.4, 2.3, 0.9), (4.4, -0.2, 1.6, 1.0)):
        R.place(K.build_grass_tufts(), x, 0, z, ry=ry, s=s)
    if flowers:
        import random
        rnd = random.Random(3)
        mats = [m for m in (bpy.data.materials.get("accent_glow"), bpy.data.materials.get("gold_glow"),
                            bpy.data.materials.get("white_enamel"), bpy.data.materials.get("accent")) if m]
        for i in range(26):
            a = rnd.uniform(0, math.tau)
            r = rnd.uniform(1.8, 6.4)
            x, z = math.cos(a) * r, math.sin(a) * r * 0.85 + 0.4
            if abs(x + 2.2) < 2.4 and abs(z + 2.5) < 1.7:
                continue
            bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.085, location=(x, -z, 0.26 + rnd.uniform(0, 0.08)))
            bpy.context.active_object.data.materials.append(mats[i % len(mats)])
            bpy.ops.mesh.primitive_cylinder_add(vertices=5, radius=0.012, depth=0.26, location=(x, -z, 0.13))
            stem = bpy.context.active_object
            if bpy.data.materials.get("foliage_dark"):
                stem.data.materials.append(bpy.data.materials["foliage_dark"])
    for i in range(extra_lanterns_count):
        a = i * 1.25 + 0.4
        x, z = math.cos(a) * 3.8, math.sin(a) * 3.0 + 1.3
        R.place(K.build_lantern(), x, 0, z, s=0.78)


# --------------------------------------------------------------- tavole

def plate_title():
    R.set_palette("oraFredda")
    R.ground_and_fog("oraFredda")
    R.add_sun(R.PALETTES["oraFredda"], energy=1.0)
    manga_props("oraFredda", extra_lanterns_count=5)
    R.character("nella", 0.3, 4.6, ry=2.9, pose=0.15)
    R.character("mira", 2.9, 0.2, ry=1.9)
    R.character("rosa", -2.4, 1.9, ry=0.6)
    R.character("teo", 4.3, 3.8, ry=2.4)
    R.character("sami", 4.8, 1.4, ry=-1.3)
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=260, radius=0.6)
    R.add_point(-3.4, 2.2, 3.6, 0xFFD27A, power=85)
    R.add_point(3.8, 2.2, 2.9, 0xFFD27A, power=85)
    R.add_point(0.0, 2.2, 4.4, 0xFFD27A, power=70)
    recam((2.2, 3.7, 10.8), (0.2, 1.8, -1.3), lens=29, fstop=8)


def plate_ultimaEstate():
    R.set_palette("ultimaEstate")
    R.ground_and_fog("ultimaEstate")
    R.add_sun(R.PALETTES["ultimaEstate"], energy=3.6)
    manga_props("ultimaEstate")
    R.character("nella", 0.4, 4.2, ry=2.9, pose=0.12)
    R.character("mira", 3.0, -0.4, ry=2.2)
    R.character("sami", 4.9, 1.3, ry=-1.4)
    R.character("rosa", -2.5, 1.7, ry=0.7)
    R.character("teo", 4.4, 4.0, ry=2.5)
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=90, radius=0.5)
    recam((1.7, 3.6, 10.8), (0.2, 1.8, -1.3), lens=29, fstop=8)


def plate_vendemmiaApi():
    R.set_palette("vendemmiaApi")
    R.ground_and_fog("vendemmiaApi")
    R.add_sun(R.PALETTES["vendemmiaApi"], energy=3.4)
    manga_props("vendemmiaApi")
    R.character("nella", 0.6, 3.2, ry=2.9, pose=0.12)
    R.character("sami", 4.7, 1.4, ry=-1.5)
    R.character("rosa", -2.5, 1.8, ry=0.7)
    R.character("teo", 4.1, 4.2, ry=2.4)
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=90, radius=0.5)
    R.add_point(4.9, 2.4, 4.4, 0xFFD27A, power=55)
    recam((1.4, 3.4, 9.8), (1.2, 1.4, -0.3), lens=29, fstop=8)


def plate_oraFredda():
    R.set_palette("oraFredda")
    R.ground_and_fog("oraFredda")
    R.add_sun(R.PALETTES["oraFredda"], energy=1.0)
    manga_props("oraFredda", extra_lanterns_count=5)
    R.character("nella", -0.4, 3.0, ry=3.1, pose=0.12)
    R.character("rosa", -2.4, 1.7, ry=0.7)
    R.character("mira", 1.7, -0.5, ry=1.4)
    R.character("teo", 4.2, 4.0, ry=2.4)
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=240, radius=0.6)
    R.add_point(-3.4, 2.2, 3.6, 0xFFD27A, power=80)
    R.add_point(3.8, 2.2, 2.9, 0xFFD27A, power=80)
    R.add_point(0.0, 2.2, 4.4, 0xFFD27A, power=70)
    recam((-0.7, 3.6, 10.6), (0.2, 1.8, -0.7), lens=28, fstop=8)


def plate_primaGelata():
    R.set_palette("primaGelata")
    R.ground_and_fog("primaGelata")
    R.add_sun(R.PALETTES["primaGelata"], energy=0.8)
    manga_props("primaGelata", flowers=False, extra_lanterns_count=5)
    snow_blobs()
    R.character("nella", -1.0, 1.2, ry=2.8, pose=0.1)
    R.character("rosa", -2.5, 1.8, ry=0.7)
    R.character("mira", 2.9, 0.6, ry=1.9)
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=280, radius=0.6)
    R.add_point(-3.4, 2.2, 3.6, 0xFFD27A, power=90)
    R.add_point(3.8, 2.2, 2.9, 0xFFD27A, power=90)
    R.add_point(0.0, 2.2, 4.4, 0xFFD27A, power=75)
    R.add_point(1.8, 2.4, -2.2, 0xD7E6FF, power=55, radius=0.8)
    recam((1.0, 3.6, 10.8), (0.2, 1.8, -0.8), lens=28, fstop=8)


def plate_disgelo():
    R.set_palette("disgelo")
    R.ground_and_fog("disgelo")
    R.add_sun(R.PALETTES["disgelo"], energy=3.3)
    manga_props("disgelo")
    blossom_dots()
    R.character("nella", 0.2, 3.6, ry=2.9, pose=0.12)
    R.character("mira", 1.7, -0.3, ry=1.7)
    R.character("rosa", -2.4, 1.7, ry=0.7)
    R.character("teo", 4.2, 4.0, ry=2.4)
    R.character("sami", 4.8, 1.4, ry=-1.3)
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=70, radius=0.5)
    R.add_point(1.8, 3.2, -2.4, 0xFFC7D2, power=65, radius=0.7)
    recam((0.8, 3.6, 10.8), (0.4, 1.8, -0.8), lens=29, fstop=8)


def close_set(palette_name, flowers=True, extra=None):
    R.set_palette(palette_name)
    R.ground_and_fog(palette_name)
    R.add_sun(R.PALETTES[palette_name], energy=3.0)
    p = R.PALETTES[palette_name]
    R.place(K.build_greenhouse(), -2.2, 0, -2.5, ry=0.12)
    R.place(K.build_pear_tree(), 1.8, 0, -2.7, ry=0.3)
    R.place(K.build_seed_table(), -0.2, 0, -1.5, ry=0.12)
    R.place(K.build_seed_box(), -0.7, 0, -1.05, ry=0.5)
    R.place(K.build_flower_beds(), 0.2, 0, 0.9, ry=-0.2)
    R.place(K.build_beehives(), 5.0, 0, 1.3, ry=-0.5)
    R.place(K.build_bench(), -2.6, 0, 1.9, ry=0.25)
    R.place(K.build_rain_barrel(), -3.9, 0, -1.9, ry=0.4)
    R.place(K.build_stone_wall(), -4.9, 0, -3.0, ry=0.5, s=1.15)
    R.place(K.build_ferns(), -1.6, 0, 2.6, ry=0.6, s=1.0)
    R.place(K.build_grass_tufts(), 1.5, 0, 1.4, ry=0.4, s=1.0)
    if extra:
        for ob, x, z, ry, s in extra:
            R.place(ob, x, 0, z, ry=ry, s=s)
    return p


def plate_insert_tazze():
    pal = close_set("ultimaEstate", extra=[(K.build_lantern(), -1.25, 1.15, 0, 0.75)])
    R.place(K.build_seed_box(), -1.2, 0, 2.4, ry=0.4)
    R.add_point(-1.6, 1.6, 2.4, 0xFFD27A, power=34, radius=0.3)
    recam((-0.35, 1.25, 4.35), (-2.55, 0.72, 1.9), lens=62, fstop=4.5)


def plate_insert_semi():
    pal = close_set("vendemmiaApi", extra=[(K.build_lantern(), 0.85, -0.6, 0, 0.7)])
    R.add_point(-0.4, 1.8, -0.2, 0xFFD27A, power=28, radius=0.3)
    recam((-1.45, 2.2, 0.35), (-0.3, 0.98, -1.45), lens=48, fstop=4.5)


def plate_insert_arnie():
    pal = close_set("vendemmiaApi", extra=[(K.build_bee_hotel(), -2.9, 0.4, 0.4, 1.0), (K.build_compost(), -3.6, 2.0, 0.4, 1.0)])
    R.character("sami", 4.1, 2.35, ry=-0.85)
    R.add_point(5.4, 1.6, 1.0, 0xFFC27A, power=50, radius=0.4)
    recam((3.1, 1.75, 4.3), (5.0, 0.95, 1.4), lens=48, fstop=4.2)


def plate_insert_gelo():
    pal = close_set("primaGelata", flowers=False)
    R.place(K.build_bench(), -2.6, 0, 1.9, ry=0.25)
    for x, y, z, r in ((1.8, 5.2, -2.6, 0.75), (1.1, 4.5, -2.2, 0.55), (2.4, 4.4, -2.9, 0.5),
                       (0.5, 4.9, -2.9, 0.45)):
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=r, location=(x, -z, y))
        ob = bpy.context.active_object
        ob.scale.z = 0.35
        ob.data.materials.append(bpy.data.materials.get("white_enamel") or bpy.data.materials.new("snow"))
    R.add_point(1.7, 2.6, -1.4, 0xC8DDF2, power=70, radius=0.6)
    R.add_point(-0.2, 1.8, -2.0, 0xFFD27A, power=45, radius=0.5)
    recam((1.15, 2.25, 1.65), (1.75, 3.35, -2.7), lens=40, fstop=4.5)


def plate_ending_open():
    R.set_palette("oraFredda")
    R.ground_and_fog("oraFredda")
    R.add_sun(R.PALETTES["oraFredda"], energy=1.1)
    manga_props("oraFredda", extra_lanterns_count=5)
    extra_lanterns([(1.2, 4.9, 0.85), (-1.4, 3.1, 0.85), (3.3, 2.0, 0.8), (-3.8, 4.4, 0.8)])
    R.character("nella", -0.8, 3.2, ry=2.8, pose=0.12)
    R.character("rosa", -2.4, 1.9, ry=0.8)
    R.character("mira", 1.5, -0.4, ry=1.6)
    R.character("sami", 4.6, 1.5, ry=-1.4)
    R.character("teo", 4.1, 4.0, ry=2.4)
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=300, radius=0.6)
    R.add_point(-3.4, 2.2, 3.6, 0xFFD27A, power=95)
    R.add_point(3.8, 2.2, 2.9, 0xFFD27A, power=95)
    R.add_point(0.0, 2.2, 4.4, 0xFFD27A, power=80)
    R.add_point(1.2, 2.2, 4.9, 0xFFD27A, power=60)
    recam((1.6, 3.7, 10.9), (0.2, 1.8, -1.0), lens=28, fstop=8)


def plate_ending_rest():
    R.set_palette("primaGelata")
    R.ground_and_fog("primaGelata")
    R.add_sun(R.PALETTES["primaGelata"], energy=0.6)
    manga_props("primaGelata", flowers=False)
    snow_blobs(8)
    R.character("nella", 0.2, 3.8, ry=2.9, pose=0.08)
    R.place(K.build_lantern(), -1.2, 0, 2.6, s=0.8)
    R.add_point(-1.2, 1.2, 2.6, 0xFFD27A, power=30, radius=0.4)
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=90, radius=0.5)
    recam((1.4, 3.9, 11.2), (0.2, 1.7, -1.2), lens=28, fstop=8)


def plate_ending_sown():
    R.set_palette("disgelo")
    R.ground_and_fog("disgelo")
    R.add_sun(R.PALETTES["disgelo"], energy=3.4)
    manga_props("disgelo")
    blossom_dots()
    R.character("nella", 0.2, 4.2, ry=2.9, pose=0.12)
    R.character("mira", 1.6, -0.3, ry=1.6)
    R.character("rosa", -2.4, 1.9, ry=0.8)
    R.character("teo", 4.2, 3.9, ry=2.4)
    R.character("sami", 4.7, 1.5, ry=-1.3)
    # lanterne lontane in valle: semi che viaggiano
    for k in range(22):
        a = k * 0.9
        r = 12 + (k % 4) * 2.4
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.10,
                                              location=(math.cos(a) * r, -math.sin(a) * r * 0.8 - 4, -2.8 + (k % 3) * 0.2))
        ob = bpy.context.active_object
        ob.data.materials.append(bpy.data.materials.get("gold_glow") or bpy.data.materials.get("lamp_glow"))
    R.add_point(-2.2, 2.2, -2.2, 0xFFD27A, power=70, radius=0.5)
    R.add_point(1.8, 3.2, -2.4, 0xFFC7D2, power=65, radius=0.7)
    recam((2.6, 4.6, 12.4), (0.2, 1.6, -1.6), lens=27, fstop=8)


PLATE_BUILDERS = {
    "plate-title": plate_title,
    "plate-ultimaEstate": plate_ultimaEstate,
    "plate-vendemmiaApi": plate_vendemmiaApi,
    "plate-oraFredda": plate_oraFredda,
    "plate-primaGelata": plate_primaGelata,
    "plate-disgelo": plate_disgelo,
    "plate-insert-tazze": plate_insert_tazze,
    "plate-insert-semi": plate_insert_semi,
    "plate-insert-arnie": plate_insert_arnie,
    "plate-insert-gelo": plate_insert_gelo,
    "plate-ending-open": plate_ending_open,
    "plate-ending-rest": plate_ending_rest,
    "plate-ending-sown": plate_ending_sown,
}


# --------------------------------------------------------------- sprite

SPRITE_CHARS = ("nella", "sami", "rosa", "mira", "teo")
SPRITE_MOODS = ("neutral", "warm")


def render_sprite(cid, mood, res, samples):
    R.clear()
    setup(res, samples, transparent=True)
    neutral_world(1.0)
    pose = 0.08 if mood == "neutral" else 0.34
    ry = -0.06 if mood == "neutral" else 0.16
    R.character(cid, 0.0, 0.0, ry=ry, pose=pose)
    light = bpy.data.lights.new("key", "SUN")
    light.energy = 3.2
    light.angle = math.radians(18)
    ob = bpy.data.objects.new("key", light)
    bpy.context.scene.collection.objects.link(ob)
    ob.rotation_euler = Euler((math.radians(58), 0, math.radians(24)), "XYZ")
    fill = bpy.data.lights.new("fill", "POINT")
    fill.energy = 120
    fill.color = Vector((1.0, 0.93, 0.82))
    fill.shadow_soft_size = 0.8
    fo = bpy.data.objects.new("fill", fill)
    bpy.context.scene.collection.objects.link(fo)
    fo.location = (1.4, -2.6, 1.9)
    cam_pos = (0.35 if mood == "warm" else 0.0, 1.28, 2.75)
    cam = R.camera(cam_pos, (0.0, 1.22, 0.0), lens=46)
    cam.data.dof.use_dof = False


# --------------------------------------------------------------- main

def main(argv):
    parser = argparse.ArgumentParser()
    parser.add_argument("--only", default="")
    parser.add_argument("--scale", type=float, default=1.0)
    parser.add_argument("--samples", type=int, default=4)
    args = parser.parse_args(argv)
    wanted = [part.strip() for part in args.only.split(",") if part.strip()]

    def match(name):
        return not wanted or any(part in name for part in wanted)

    started = time.time()
    for name, build in PLATE_BUILDERS.items():
        if not match(name):
            continue
        t0 = time.time()
        R.clear()
        res = (int(1600 * args.scale) // 2 * 2, int(900 * args.scale) // 2 * 2)
        setup(res, args.samples)
        build()
        path = os.path.join(RAW, f"{name}.png")
        bpy.context.scene.render.filepath = path
        bpy.ops.render.render(write_still=True)
        print(f"[giardino-manga-raw] {name} {res[0]}x{res[1]} in {time.time() - t0:.0f}s -> {path}", flush=True)
    for cid in SPRITE_CHARS:
        for mood in SPRITE_MOODS:
            name = f"sprite-{cid}-{mood}"
            if not match(name):
                continue
            t0 = time.time()
            res = (int(560 * args.scale) // 2 * 2, int(680 * args.scale) // 2 * 2)
            render_sprite(cid, mood, res, max(4, args.samples))
            path = os.path.join(RAW, f"{name}.png")
            bpy.context.scene.render.filepath = path
            bpy.ops.render.render(write_still=True)
            print(f"[giardino-manga-raw] {name} {res[0]}x{res[1]} in {time.time() - t0:.0f}s -> {path}", flush=True)
    print(f"[giardino-manga-raw] done in {time.time() - started:.0f}s", flush=True)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    main(argv)
