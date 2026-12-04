"""Peso Massimo — render pipeline.

Uso:
    /Volumes/PortableSSD/Programs/Blender.app/Contents/MacOS/Blender \
        --background --factory-startup --python blender/build_art.py

Variabili utili:
    PM_ONLY=teiera,sfera     renderizza solo alcuni sprite
    PM_SKIP_SPRITES=1        salta gli sprite
    PM_SKIP_BOOTH=1          salta il fondale
    PM_SAMPLES=16            campioni EEVEE (default 24 sprite, 48 booth)
"""
import bpy
import math
import os
import random
import sys
import traceback
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
if HERE not in sys.path:
    sys.path.insert(0, HERE)

from scene_utils import (  # noqa: E402
    PAPER, PAPER_WARM, BRASS, BRASS_LIGHT, BRASS_DARK, MAROON, MAROON_DEEP,
    WINE, RED, SAGE, TEAL, TEAL_DARK, GOLD, CREAM, ORANGE, PURPLE, BLUE, PINK,
    WOOD, WOOD_DARK, IRON, GLASS, NIGHT, INK,
    persistent_scene, add_lights, add_camera, clear_scene, frame_sprites,
    render_to, cube, sphere, cyl, cone, torus, star, text, tube, group, parent,
    mat, apply_glass,
)
from object_lib import BUILDERS  # noqa: E402

RENDER_DIR = os.path.join(HERE, "renders")
SPRITE_DIR = os.path.join(RENDER_DIR, "sprites")
FONT = "/System/Library/Fonts/Supplemental/Georgia.ttf"
FONT_BOLD = "/System/Library/Fonts/Supplemental/Georgia Bold.ttf"

ONLY = {x.strip() for x in os.environ.get("PM_ONLY", "").split(",") if x.strip()}
SKIP_SPRITES = os.environ.get("PM_SKIP_SPRITES") == "1"
SKIP_BOOTH = os.environ.get("PM_SKIP_BOOTH") == "1"
SAMPLES = int(os.environ.get("PM_SAMPLES", "24"))


def scene_objects():
    return [o for o in bpy.context.scene.objects if o.type in {"MESH", "CURVE"}]


def sprite_scene(cam, keep):
    clear_scene(keep=keep)
    bpy.context.scene.render.resolution_x = 640
    bpy.context.scene.render.resolution_y = 640
    bpy.context.scene.render.film_transparent = True
    bpy.context.scene.render.image_settings.color_mode = "RGBA"
    bpy.context.scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.55


def render_sprites(cam, keep):
    os.makedirs(SPRITE_DIR, exist_ok=True)
    names = list(BUILDERS)
    if ONLY:
        names = [n for n in names if n in ONLY]
    for index, name in enumerate(names, 1):
        sprite_scene(cam, keep)
        try:
            BUILDERS[name]()
            bpy.context.view_layer.update()
            objs = scene_objects()
            frame_sprites(cam, objs, margin=1.14)
            out = os.path.join(SPRITE_DIR, f"{name}.png")
            render_to(bpy.context.scene, out, 640, 640, samples=SAMPLES, transparent=True)
            print(f"[sprite] {index}/{len(names)} {name} -> {out}")
        except Exception:
            print(f"[sprite] ERRORE {name}")
            traceback.print_exc()
        finally:
            # materiali e mesh restano in memoria: è voluto, sono pochi
            pass


# ── booth ──────────────────────────────────────────────────────
def build_booth():
    """Il palcoscenico: legno, velluto, ottone, lampadine e il banco."""
    # pavimento
    cube("floor", (0, 0.5, -0.08), (5.4, 4.4, 0.18), "#3b2420", bevel=0.02)
    for i in range(8):
        cube(f"plank-{i}", (-2.3 + i * 0.66, 0.5, 0.015), (0.018, 4.2, 0.01), "#24120f", bevel=0)
    # parete di fondo
    cube("back", (0, 1.8, 2.95), (5.2, 0.35, 5.9), MAROON_DEEP, bevel=0.03)
    for i in range(5):
        x = -1.9 + i * 0.95
        cube(f"wall-panel-{i}", (x, 1.59, 2.95), (0.82, 0.06, 5.5), "#341615" if i % 2 else "#3b1a18", bevel=0.02)
        cube(f"wall-strip-{i}", (x + 0.47, 1.54, 2.95), (0.025, 0.03, 5.5), BRASS_DARK, bevel=0)
    # quinte laterali e ali larghe
    for side in (-1, 1):
        cube(f"side-wall-{side}", (side * 2.55, 0.6, 2.95), (0.22, 2.4, 5.9), "#2b1211", bevel=0.02)
        cube(f"wing-{side}", (side * 3.35, 0.7, 2.9), (0.18, 1.7, 5.4), "#321514", bevel=0.02)
        for i in range(5):
            x = side * (3.05 + i * 0.14)
            cyl(f"wing-fold-{side}-{i}", (x, 0.45, 2.9), 0.085, 5.2, "#5b1e22" if i % 2 else "#48171a", verts=8, smooth=True)
        torus(f"wing-rope-{side}", (side * 3.2, 0.2, 2.5), 0.22, 0.035, BRASS_DARK, rot=(0, math.radians(90), 0), major=14, minor=5)
        # mensola laterale, visibile soprattutto nel formato wide
        cube(f"wing-shelf-{side}", (side * 3.2, 0.45, 2.15), (0.7, 0.3, 0.06), WOOD, bevel=0.01)
        for i in range(3):
            c = [TEAL, GOLD, RED, PURPLE][(i + (0 if side < 0 else 1)) % 4]
            sphere(f"wing-orb-{side}-{i}", (side * (3.05 + i * 0.16), 0.4, 2.36 + (i % 2) * 0.06), 0.08, c, seg=10, ring=8)
    # struttura del banco
    for side in (-1, 1):
        cube(f"post-{side}", (side * 2.1, 0.28, 2.8), (0.22, 0.38, 5.6), WOOD_DARK, bevel=0.03)
        cube(f"post-inner-{side}", (side * 2.1, 0.05, 2.8), (0.06, 0.06, 5.4), BRASS, bevel=0.0)
        cube(f"capital-{side}", (side * 2.1, 0.22, 5.28), (0.34, 0.42, 0.16), BRASS_DARK, bevel=0.02)
    cube("top-beam", (0, 0.28, 5.55), (4.55, 0.4, 0.3), WOOD_DARK, bevel=0.03)
    cube("top-gold", (0, 0.07, 5.54), (4.55, 0.03, 0.045), BRASS, bevel=0)
    # insegna
    cube("sign-board", (0, 0.18, 5.24), (3.85, 0.2, 0.82), "#4a241b", bevel=0.04)
    cube("sign-inner", (0, 0.06, 5.24), (3.58, 0.03, 0.65), "#2b120f", bevel=0.02)
    text("sign-title", "PESO MASSIMO", (0, 0.035, 5.31), 0.34, BRASS_LIGHT, font_path=FONT_BOLD, extrude=0.02)
    text("sign-sub", "GABINETTO DEI PESI IMPOSSIBILI", (0, 0.03, 5.0), 0.105, CREAM, font_path=FONT, extrude=0.006)
    for i in range(6):
        x = -1.5 + i * 0.6
        sphere(f"sign-bulb-{i}", (x, 0.0, 5.68), 0.05, "#ffd98a", seg=10, ring=8, emission=6.0)
    # tende
    for side in (-1, 1):
        base_x = side * 1.78
        for i in range(4):
            x = base_x + side * (i - 1.5) * 0.14
            cyl(f"curtain-{side}-{i}", (x, 0.55, 2.75), 0.12, 4.2, "#5f1c21" if i % 2 else "#4a1419", verts=10, smooth=True)
        torus(f"curtain-tie-{side}", (base_x, 0.38, 2.35), 0.43, 0.05, BRASS_DARK, rot=(0, math.radians(90), 0), scale=(1, 1, 0.35), major=18, minor=6)
        for i in range(5):
            x = side * (1.0 + i * 0.28)
            sphere(f"valance-{side}-{i}", (x, 0.45, 4.86), 0.24, "#6e2228", scale=(1, 0.38, 0.8), seg=12, ring=8, smooth=True)
    # arco di legno dietro la bilancia
    torus("arch", (0, 0.8, 2.55), 1.82, 0.07, WOOD_DARK, rot=(math.radians(90), 0, 0), major=28, minor=7)
    torus("arch-brass", (0, 0.72, 2.55), 1.68, 0.018, BRASS, rot=(math.radians(90), 0, 0), major=28, minor=5)
    # mensole e curiosità sul fondo
    for shelf_z in (2.05, 3.15):
        cube(f"shelf-{shelf_z}", (0, 1.28, shelf_z), (3.3, 0.3, 0.08), WOOD, bevel=0.02)
        cube(f"shelf-lip-{shelf_z}", (0, 1.1, shelf_z + 0.03), (3.3, 0.04, 0.03), BRASS_DARK, bevel=0)
        for i in range(7):
            x = -1.4 + i * 0.46
            h = 0.16 + (i * 7 % 5) * 0.06
            c = [TEAL, RED, GOLD, PURPLE, SAGE, BLUE][i % 6]
            if i % 3 == 0:
                cyl(f"jar-{shelf_z}-{i}", (x, 1.02, shelf_z + 0.4 + h / 2), 0.075, h, c, verts=8, bevel=0.01)
                sphere(f"jar-lid-{shelf_z}-{i}", (x, 1.02, shelf_z + 0.4 + h + 0.015), 0.06, BRASS, seg=8, ring=6)
            elif i % 3 == 1:
                sphere(f"orb-{shelf_z}-{i}", (x, 1.02, shelf_z + 0.45), 0.1, c, seg=10, ring=8)
            else:
                cube(f"box-{shelf_z}-{i}", (x, 1.02, shelf_z + 0.4), (0.22, 0.18, h), c, bevel=0.02)
    # bancone
    cube("counter", (0, 0.05, 0.62), (4.2, 0.55, 1.05), "#5a3424", bevel=0.04)
    cube("counter-top", (0, 0.05, 1.18), (4.35, 0.75, 0.14), "#7a4b2d", bevel=0.03)
    cube("counter-edge", (0, -0.32, 1.18), (4.35, 0.05, 0.06), BRASS, bevel=0)
    for i in range(3):
        x = -1.3 + i * 1.3
        cube(f"counter-panel-{i}", (x, -0.32, 0.65), (1.05, 0.03, 0.62), "#4a2a1d", bevel=0.02)
        cube(f"counter-panel-in-{i}", (x, -0.345, 0.65), (0.9, 0.01, 0.5), "#3b2018", bevel=0.01)
        sphere(f"counter-knob-{i}", (x + 0.34, -0.38, 0.55), 0.035, BRASS_LIGHT, seg=8, ring=6, metal=0.5)
    # bilancia centrale
    build_booth_scale()
    # lampadine appese
    bulb_y = 0.3
    for i, x in enumerate((-1.5, -0.75, 0, 0.75, 1.5)):
        z = 4.45 + (i % 2) * 0.1
        tube(f"bulb-wire-{i}", (x, bulb_y, 5.45), (x, bulb_y, z + 0.08), 0.012, "#2b1a12", metal=0, rough=0.9)
        cyl(f"bulb-cap-{i}", (x, bulb_y, z + 0.07), 0.06, 0.1, BRASS_DARK, verts=8)
        sphere(f"bulb-{i}", (x, bulb_y, z), 0.105, "#ffd98a", seg=12, ring=8, emission=7.0)
        sphere(f"bulb-halo-{i}", (x, bulb_y, z), 0.17, "#ffd98a", seg=12, ring=8, emission=0.6)
    # bandierine
    for i in range(8):
        x = -1.65 + i * 0.47
        z = 4.7 - abs(x) * 0.05
        cone(f"bunting-{i}", (x, 0.42, z), 0.12, 0.01, 0.02, [GOLD, TEAL, RED, CREAM][i % 4], verts=3, rot=(math.radians(90), 0, 0))
        tube(f"bunting-wire-{i}", (x - 0.24, 0.42, z + 0.1), (x + 0.24, 0.42, z + 0.1), 0.006, "#3a2417", metal=0, rough=0.9)
    # piccoli oggetti sul banco
    cyl("bell", (-1.55, -0.1, 1.34), 0.1, 0.16, BRASS, verts=10, bevel=0.01, metal=0.5)
    sphere("bell-top", (-1.55, -0.1, 1.44), 0.03, BRASS_LIGHT, seg=8, ring=6)
    for i in range(4):
        cube(f"ticket-stack-{i}", (1.45, -0.12, 1.27 + i * 0.016), (0.3, 0.2, 0.018), PAPER, rot=(0, 0, math.radians(8 + i * 2)), bevel=0.005)
    # polvere luminosa
    random.seed(13)
    for i in range(18):
        x = random.uniform(-2.0, 2.0)
        y = random.uniform(-0.2, 0.8)
        z = random.uniform(1.6, 4.8)
        sphere(f"dust-{i}", (x, y, z), 0.014, "#ffe6a4", seg=6, ring=4, emission=2.5)
    # luce calda locale
    for x in (-1.2, 1.2):
        data = bpy.data.lights.new(f"booth-point-{x}", "POINT")
        data.energy = 20
        data.color = (1.0, 0.72, 0.38)
        data.shadow_soft_size = 0.5
        o = bpy.data.objects.new(f"booth-point-{x}", data)
        bpy.context.scene.collection.objects.link(o)
        o.location = (x, 0.0, 4.2)


def build_booth_scale():
    x, y = 0, 0.02
    cube("scale-base", (x, y, 1.32), (1.05, 0.65, 0.16), BRASS_DARK, bevel=0.05)
    cube("scale-base2", (x, y - 0.02, 1.42), (0.82, 0.5, 0.09), BRASS, bevel=0.03)
    cyl("scale-column", (x, y, 2.0), 0.09, 1.1, BRASS, verts=10, metal=0.5, rough=0.28)
    cyl("scale-collar", (x, y, 2.48), 0.15, 0.1, BRASS_DARK, verts=12, metal=0.45)
    # quadrante frontale
    cyl("scale-dial", (x, y - 0.14, 2.8), 0.52, 0.14, CREAM, verts=28, rot=(math.radians(90), 0, 0), bevel=0.02)
    for i in range(5):
        a = -0.9 + i * 0.45
        cube(f"scale-tick-{i}", (x + math.sin(a) * 0.39, y - 0.225, 2.8 + math.cos(a) * 0.39), (0.026, 0.02, 0.09), INK, rot=(0, -a, 0), bevel=0)
    hand_len = 0.36
    hand_angle = math.radians(24)
    cube("scale-hand", (x + math.sin(hand_angle) * hand_len / 2, y - 0.23, 2.8 + math.cos(hand_angle) * hand_len / 2), (0.04, 0.02, hand_len), "#8d2f2f", rot=(0, -hand_angle, 0), bevel=0)
    cyl("scale-pin", (x, y - 0.24, 2.8), 0.05, 0.032, BRASS, verts=12, rot=(math.radians(90), 0, 0), metal=0.5)
    torus("scale-rim", (x, y - 0.21, 2.8), 0.53, 0.035, BRASS_LIGHT, rot=(math.radians(90), 0, 0), major=28, minor=6, metal=0.55)
    cube("scale-arm", (x, y, 3.27), (1.55, 0.06, 0.06), BRASS, bevel=0.02, metal=0.5)
    for side in (-1, 1):
        tube(f"scale-chain-{side}", (x + side * 0.68, y, 3.22), (x + side * 0.68, y, 2.8), 0.016, BRASS_DARK, metal=0.45)
        cyl(f"scale-pan-{side}", (x + side * 0.68, y, 2.74), 0.3, 0.055, BRASS, verts=18, bevel=0.02, metal=0.45)
        torus(f"scale-pan-rim-{side}", (x + side * 0.68, y, 2.78), 0.3, 0.022, BRASS_LIGHT, major=18, minor=5, metal=0.5)
    star("scale-finial", (x, y, 3.42), 0.12, 0.05, 0.02, BRASS_LIGHT, emission=0.4)
    cube("scale-plaque", (x, y - 0.36, 1.46), (0.46, 0.02, 0.14), BRASS, rot=(math.radians(12), 0, 0), metal=0.5, bevel=0.005)


def render_booth(cam, keep):
    clear_scene(keep=keep)
    scene = bpy.context.scene
    scene.render.film_transparent = False
    scene.render.image_settings.color_mode = "RGB"
    scene.world.node_tree.nodes["Background"].inputs[0].default_value = (0.035, 0.014, 0.012, 1)
    scene.world.node_tree.nodes["Background"].inputs[1].default_value = 0.35
    build_booth()
    bpy.context.view_layer.update()
    # portrait
    cam.data.type = "ORTHO"
    cam.data.ortho_scale = 7.0
    cam.location = (0, -20, 3.0)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    render_to(scene, os.path.join(RENDER_DIR, "booth-portrait.png"), 1080, 1920, samples=int(os.environ.get("PM_BOOTH_SAMPLES", "48")), transparent=False)
    print("[booth] portrait")
    # wide
    cam.data.ortho_scale = 10.8
    cam.location = (0, -20, 2.95)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    render_to(scene, os.path.join(RENDER_DIR, "booth-wide.png"), 1920, 1080, samples=int(os.environ.get("PM_BOOTH_SAMPLES", "48")), transparent=False)
    print("[booth] wide")
    # icona quadrata stretta su insegna + bilancia
    cam.data.ortho_scale = 5.6
    cam.location = (0, -20, 3.3)
    cam.rotation_euler = (math.pi / 2, 0, 0)
    render_to(scene, os.path.join(RENDER_DIR, "icon.png"), 1024, 1024, samples=int(os.environ.get("PM_BOOTH_SAMPLES", "48")), transparent=False)
    print("[booth] icon")


def main():
    scene = persistent_scene()
    add_lights()
    cam = add_camera(scene)
    keep = tuple(o for o in scene.objects if o.type in {"LIGHT", "CAMERA"})
    if not SKIP_SPRITES:
        render_sprites(cam, keep)
    if not SKIP_BOOTH and not ONLY:
        render_booth(cam, keep)
    print("DONE")


if __name__ == "__main__":
    main()
