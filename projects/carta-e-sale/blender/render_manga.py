"""
Carta e Sale — EDIZIONE MANGA: render delle tavole e degli sprite (Cycles).

    blender -b --factory-startup --python blender/render_manga.py
    # opzioni dopo "--":  --only plate-tavola,sprite-ada  --scale 0.5 --samples 4

Scrive PNG grezzi in blender/manga-raw/; blender/manga_ink.py li trasforma in
WebP inchiostro + screentone dentro public/manga/.

Tavole (1600x900):
  plate-title, plate-bassaMarea, plate-paese, plate-temporale, plate-tavola,
  plate-ultimaGuardia, plate-insert-barattoli, plate-insert-lente,
  plate-insert-fortuna, plate-insert-lanterna, plate-ending-archive,
  plate-ending-release, plate-ending-community

Sprite (560x680, sfondo trasparente):
  sprite-{vittoria,ada,rina,elia,nino,lia}-{neutral,warm}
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

TAU = math.pi * 2


def setup(res, samples, transparent=False):
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.device = "CPU"
    sc.cycles.samples = samples
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.14
    sc.cycles.adaptive_min_samples = max(2, samples // 2)
    # Niente denoiser: l'inchiostro posterizza e filtra, e OIDN a 1600x900
    # aggiunge centinaia di MB di picco (il runner condiviso termina i processi
    # oltre ~1.3 GB).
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


def recam(pos, look, lens=30, fstop=5.6, dof=True):
    ob = R.camera(pos, look, lens=lens)
    cam = ob.data
    cam.dof.use_dof = dof
    if dof:
        cam.dof.aperture_fstop = fstop
    return ob


# --------------------------------------------------------------- tavole

def plate_title():
    pal = R.PALETTES["bassaMarea"]
    R.set_palette("bassaMarea")
    R.ground_and_water("bassaMarea")
    R.add_sun(pal, energy=3.4)
    R.island_props("bassaMarea")
    R.place(K.build_lighthouse(), 0, 0, -5.2)
    R.character("vittoria", 1.1, 4.9, ry=2.75, pose=0.15)
    R.character("lia", 3.0, 4.2, ry=-0.5)
    R.add_point(0, 5.0, -5.2, 0xFFD27A, power=120, radius=0.5)
    R.add_point(-2.3, 2.3, 4.9, 0xFFD27A, power=40)
    recam((2.9, 2.8, 15.4), (0.2, 4.7, -5.4), lens=24, fstop=8)


def plate_bassaMarea():
    R.scene_bassaMarea()
    recam((2.1, 3.6, 14.6), (0.3, 3.2, -4.6), lens=25, fstop=8)


def plate_paese():
    pal = R.PALETTES["paese"]
    R.set_palette("paese")
    R.ground_and_water("paese")
    R.add_sun(pal, energy=3.5)
    R.island_props("paese")
    R.place(K.build_lighthouse(), 0, 0, -5.2)
    R.character("vittoria", 0.3, 5.4, ry=2.4, pose=0.15)
    R.character("rina", -4.4, 3.3, ry=0.6)
    R.character("elia", 4.4, 7.6, ry=-0.2)
    R.character("lia", 2.9, 4.6, ry=-0.5)
    R.add_point(-5.6, 2.3, 3.2, 0xFFD27A, power=42)
    R.add_point(4.6, 2.4, 8.4, 0xFFD27A, power=40)
    R.add_point(-2.3, 2.3, 4.9, 0xFFD27A, power=36)
    recam((-3.4, 3.2, 13.8), (-1.4, 2.9, 0.6), lens=28, fstop=7)


def plate_temporale():
    pal = R.PALETTES["temporale"]
    R.set_palette("temporale")
    R.ground_and_water("temporale")
    R.add_sun(pal, energy=1.2)
    R.island_props("temporale")
    R.place(K.build_lighthouse(), 0, 0, -5.2)
    R.character("vittoria", -1.2, 1.5, ry=0.5, pose=0.2)
    R.character("ada", -2.3, 1.8, ry=0.4)
    R.character("lia", 2.9, 4.5, ry=-0.4)
    R.character("nino", 6.2, 2.3, ry=-0.7)
    R.add_point(-2.3, 2.3, 4.9, 0xFFD27A, power=55)
    R.add_point(-3.6, 2.2, 1.2, 0xFFD27A, power=45)
    R.add_point(0, 5.2, -5.2, 0xFFD27A, power=180, radius=0.6)
    R.add_point(4.7, 2.6, 0.4, 0xFFD27A, power=36)
    recam((-1.9, 2.7, 13.9), (-0.2, 3.7, -4.8), lens=24, fstop=8)


def plate_tavola():
    pal = R.PALETTES["tavola"]
    R.set_palette("tavola")
    R.ground_and_water("tavola")
    R.add_sun(pal, energy=3.1)
    R.island_props("tavola")
    R.place(K.build_lighthouse(), 0, 0, -5.2)
    R.character("vittoria", 4.2, 1.7, ry=-0.4, pose=0.22)
    R.character("ada", 1.7, -1.2, ry=-0.45)
    R.character("lia", 2.7, 4.5, ry=-0.5)
    # tavola di luce: banco con prismi e lente accesa davanti al laboratorio
    p = K.Prop("manga-light-table")
    p.add(K.box(1.5, 0.1, 0.75), "wood_light", x=0, y=0.92, z=0, bevel=0.03)
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(K.box(0.09, 0.9, 0.09), "wood_dark", x=sx * 0.62, y=0.45, z=sz * 0.28, bevel=0.02)
    p.add(K.box(1.1, 0.04, 0.5), "paper_white", x=0, y=1.0, z=0)
    for sx, rr in ((-0.32, 0.5), (0.05, 1.4), (0.34, 2.3)):
        p.add(K.lathe([(0.12, 0.0), (0.17, 0.14), (0.1, 0.26), (0.0, 0.3)], 12), "glass_lens", x=sx, y=1.03, z=0)
        p.add(K.cyl(0.13, 0.14, 0.03, 12), "brass", x=sx, y=1.03, z=0)
    p.add(K.sphere(0.11, 14, 10), "gold_glow", x=0.05, y=1.42, z=0)
    p.add(K.box(0.5, 0.04, 0.1), "brass", x=-0.02, y=1.06, z=0.3, ry=0.4)
    table = p.build()
    R.place(table, 3.4, 0, 0.6, ry=-0.35)
    R.add_point(3.4, 2.1, 0.8, 0xFFD27A, power=110, radius=0.35)
    R.add_point(4.7, 2.2, -0.6, 0xFFD27A, power=60)
    R.add_point(0, 5.0, -5.2, 0xFFD27A, power=80)
    recam((2.5, 3.2, 12.4), (2.7, 2.5, 0.2), lens=27, fstop=6)


def plate_ultimaGuardia():
    R.scene_ultimaGuardia()
    recam((1.7, 3.4, 14.4), (-0.2, 3.4, -4.2), lens=24, fstop=8)


def plate_insert_barattoli():
    pal = R.PALETTES["bassaMarea"]
    R.set_palette("bassaMarea")
    R.ground_and_water("bassaMarea")
    R.add_sun(pal, energy=2.8)
    R.place(K.build_keeper_house(), -4.6, 0, -0.6)
    R.place(K.build_jar_shelf(), -2.35, 0, 1.6, ry=0.22)
    R.place(K.build_jar_shelf(), -1.35, 0, 2.9, ry=0.05)
    R.place(K.build_bench(), -0.7, 0, 3.1, ry=0.3)
    for x, z in ((-1.6, 2.4), (-3.3, 2.0)):
        ob = K.build_lantern()
        R.place(ob, x, 0, z)
    R.add_point(-2.2, 1.7, 2.6, 0xFFD27A, power=52, radius=0.3)
    R.add_point(-0.4, 1.5, 3.8, 0xFFD27A, power=30, radius=0.35)
    recam((-0.8, 1.55, 5.6), (-2.35, 1.2, 1.7), lens=56, fstop=4.5)


def plate_insert_lente():
    R.set_palette("ultimaGuardia")
    p = K.Prop("manga-lantern-room")
    # piattaforma circolare e pavimento in pietra
    p.add(K.cyl(2.75, 2.9, 0.26, 40), "stone_dark", y=-0.13)
    p.add(K.torus(2.75, 0.07, 40, 6), "brass", y=-0.02)
    p.add(K.cyl(2.25, 2.3, 0.05, 40), "stone", y=0.03)
    # ringhiera con balaustri torniti
    for k in range(18):
        a = k / 18 * TAU
        bx, bz = math.cos(a) * 2.5, math.sin(a) * 2.5
        p.add(K.lathe([(0.075, 0.0), (0.05, 0.08), (0.075, 0.2), (0.045, 0.34), (0.07, 0.48),
                       (0.045, 0.62), (0.07, 0.76), (0.06, 0.86)], 9), "brass", x=bx, y=0.06, z=bz)
        if k % 3 == 0:
            p.add(K.cyl(0.085, 0.095, 1.0, 10), "dark_metal", x=bx, y=0.56, z=bz)
    p.add(K.torus(2.5, 0.065, 44, 7), "brass", y=0.98)
    p.add(K.torus(2.5, 0.045, 44, 6), "brass", y=0.5)
    # piedistallo del meccanismo a orologeria
    p.add(K.cyl(0.78, 0.92, 0.42, 24), "wood_dark", y=0.27)
    p.add(K.torus(0.86, 0.05, 28, 6), "brass", y=0.15)
    p.add(K.cyl(0.72, 0.78, 0.16, 24), "brass", y=0.55)
    for k in range(12):
        a = k / 12 * TAU
        p.add(K.sphere(0.055, 8, 6), "gold", x=math.cos(a) * 0.86, y=0.3, z=math.sin(a) * 0.86)
    # ingranaggi e manovella
    for k in range(16):
        a = k / 16 * TAU
        p.add(K.box(0.11, 0.07, 0.08), "brass", x=math.cos(a) * 0.95, y=0.44, z=math.sin(a) * 0.95, ry=-a)
    p.add(K.torus(0.95, 0.035, 36, 6), "brass", y=0.44)
    p.add(K.tube([(1.15, 0.45, 0.2), (1.45, 0.45, 0.35), (1.5, 0.7, 0.4)], 0.035, 6), "brass")
    p.add(K.sphere(0.075, 10, 7), "wood_dark", x=1.5, y=0.72, z=0.42)
    # lente di Fresnel: profilo a bugne in vetro, cerchiature in ottone
    lens_prof = [(0.34, 0.62), (0.62, 0.68), (0.7, 0.8), (0.52, 0.88), (0.62, 0.98), (0.76, 1.12),
                 (0.58, 1.22), (0.68, 1.34), (0.8, 1.5), (0.6, 1.62), (0.68, 1.74), (0.76, 1.9),
                 (0.56, 2.0), (0.62, 2.12), (0.52, 2.24), (0.3, 2.3)]
    p.add(K.lathe(lens_prof, 28), "glass_lens", y=0)
    for yy, rr in ((0.72, 0.66), (1.04, 0.68), (1.34, 0.74), (1.64, 0.68), (1.96, 0.64), (2.24, 0.5)):
        p.add(K.torus(rr, 0.045, 30, 6), "brass", y=yy)
    for k in range(6):
        a = k / 6 * TAU
        p.add(K.box(0.05, 1.62, 0.05), "brass", x=math.cos(a) * 0.63, y=1.47, z=math.sin(a) * 0.63)
    for yy in (0.86, 1.5, 2.06):
        p.add(K.sphere(0.11, 12, 8), "gold_glow", y=yy)
    p.add(K.cyl(0.2, 0.26, 0.7, 12), "gold_glow", y=1.46)
    p.add(K.sphere(0.3, 16, 12), "lamp_glow", y=1.48)
    # cappello in rame a nervature e parafulmine
    p.add(K.lathe([(0.82, 0.0), (0.78, 0.14), (0.56, 0.36), (0.24, 0.52), (0.0, 0.58)], 28), "copper", y=2.42)
    for k in range(8):
        a = k / 8 * TAU
        p.add(K.tube([(math.cos(a) * 0.8, 2.43, math.sin(a) * 0.8), (math.cos(a) * 0.5, 2.7, math.sin(a) * 0.5),
                      (math.cos(a) * 0.2, 2.9, math.sin(a) * 0.2)], 0.03, 6), "copper")
    p.add(K.cyl(0.035, 0.05, 0.5, 8), "dark_metal", y=3.16)
    p.add(K.sphere(0.07, 10, 7), "gold", y=3.44)
    ob = p.build()
    R.place(ob, 0, 0, 0)
    # luce calda della lanterna e luce fredda lunare
    R.add_point(0.0, 1.55, 0.0, 0xFFD27A, power=520, radius=0.35)
    R.add_point(2.4, 2.4, 2.6, 0xBFD6E8, power=140, radius=1.2)
    R.add_point(-2.2, 2.2, 2.4, 0x9FBBD6, power=90, radius=1.0)
    recam((2.5, 1.75, 5.4), (0.0, 1.45, 0.0), lens=46, fstop=4.0)


def plate_insert_fortuna():
    pal = R.PALETTES["tavola"]
    R.set_palette("tavola")
    R.ground_and_water("tavola")
    R.add_sun(pal, energy=3.4)
    R.island_props("tavola")
    R.place(K.build_lighthouse(), 0, 0, -5.2)
    R.add_point(7.9, 2.0, 4.4, 0xFFD27A, power=60, radius=0.5)
    recam((11.6, 2.5, 10.2), (7.9, 1.0, 4.4), lens=44, fstop=5.0)


def plate_insert_lanterna():
    pal = R.PALETTES["ultimaGuardia"]
    R.set_palette("ultimaGuardia")
    R.ground_and_water("ultimaGuardia")
    R.add_sun(pal, energy=0.7)
    R.place(K.build_lighthouse(), 0, 0, -5.2)
    R.floating_lanterns(26)
    R.add_point(0, 5.2, -5.2, 0xFFD27A, power=360, radius=0.6)
    R.add_point(7.2, 0.8, 12.2, 0xFFD27A, power=60, radius=0.4)
    R.add_point(9.4, 0.8, 13.4, 0xFFD27A, power=60, radius=0.4)
    R.add_point(4.8, 0.8, 11.6, 0xFFD27A, power=50, radius=0.4)
    R.add_point(5.8, 0.6, 14.2, 0xFFD27A, power=50, radius=0.35)
    recam((6.4, 1.5, 7.6), (8.4, 0.5, 12.6), lens=38, fstop=3.4)


def plate_ending_archive():
    pal = R.PALETTES["ultimaGuardia"]
    R.set_palette("ultimaGuardia")
    R.ground_and_water("ultimaGuardia")
    R.add_sun(pal, energy=0.8)
    R.island_props("ultimaGuardia")
    R.place(K.build_lighthouse(), 0, 0, -5.2)
    R.character("vittoria", -0.9, 2.2, ry=0.35, pose=0.12)
    R.character("ada", -1.8, -0.6, ry=0.25)
    R.floating_lanterns(16)
    R.add_point(-2.3, 2.4, 4.9, 0xFFD27A, power=90)
    R.add_point(0, 5.2, -5.2, 0xFFD27A, power=340, radius=0.7)
    R.add_point(-4.6, 2.7, 1.3, 0xFFD27A, power=80)
    R.add_point(4.7, 2.7, 0.6, 0xFFD27A, power=80)
    recam((0.8, 2.5, 12.8), (0.0, 4.7, -5.0), lens=26, fstop=8)


def plate_ending_release():
    pal = R.PALETTES["bassaMarea"]
    R.set_palette("bassaMarea")
    R.ground_and_water("bassaMarea")
    R.add_sun(pal, energy=2.6)
    R.place(K.build_lighthouse(), 0, 0, -5.2)
    R.place(K.build_pier(), 4.6, 0, 8.6)
    R.place(K.build_gozzo(), 8.4, 0, 11.2, ry=2.6)
    R.place(K.build_gulls(), 7.0, 0, 8.3, ry=0.8)
    R.place(K.build_rocks(), 0.0, 0, -9.8, ry=1.9)
    R.add_point(0, 5.0, -5.2, 0xFFD27A, power=20)
    recam((-3.2, 2.1, 14.6), (0.6, 3.4, -2.0), lens=30, fstop=8)


def plate_ending_community():
    R.scene_ultimaGuardia()
    R.floating_lanterns(30)
    recam((2.6, 3.2, 13.6), (0.4, 2.9, 0.6), lens=25, fstop=8)


PLATE_BUILDERS = {
    "plate-title": plate_title,
    "plate-bassaMarea": plate_bassaMarea,
    "plate-paese": plate_paese,
    "plate-temporale": plate_temporale,
    "plate-tavola": plate_tavola,
    "plate-ultimaGuardia": plate_ultimaGuardia,
    "plate-insert-barattoli": plate_insert_barattoli,
    "plate-insert-lente": plate_insert_lente,
    "plate-insert-fortuna": plate_insert_fortuna,
    "plate-insert-lanterna": plate_insert_lanterna,
    "plate-ending-archive": plate_ending_archive,
    "plate-ending-release": plate_ending_release,
    "plate-ending-community": plate_ending_community,
}


# --------------------------------------------------------------- sprite

SPRITE_CHARS = ("vittoria", "ada", "rina", "elia", "nino", "lia")
SPRITE_MOODS = ("neutral", "warm")


def render_sprite(cid, mood, res, samples):
    R.clear()
    setup(res, samples, transparent=True)
    neutral_world(1.0)
    pose = 0.08 if mood == "neutral" else 0.34
    ry = -0.06 if mood == "neutral" else 0.16
    R.character(cid, 0.0, 0.0, ry=ry, pose=pose)
    # luci da ritratto: sole morbido frontale + riempimento caldo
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
    parser.add_argument("--samples", type=int, default=8)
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
        print(f"[carta-manga-raw] {name} {res[0]}x{res[1]} in {time.time() - t0:.0f}s -> {path}", flush=True)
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
            print(f"[carta-manga-raw] {name} {res[0]}x{res[1]} in {time.time() - t0:.0f}s -> {path}", flush=True)
    print(f"[carta-manga-raw] done in {time.time() - started:.0f}s", flush=True)


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    main(argv)
