import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from common import (
    clear_scene, make_mat, add_box, add_cyl, add_sphere, add_cone, add_torus, export_glb
)

OUT_DIR = os.path.join(os.path.dirname(SCRIPT_DIR), "assets", "models")


def build_divano(lux=False):
    clear_scene()
    if lux:
        m_main = make_mat("SofaVelvet", "#8b3a9c", roughness=0.55)
        m_cush = make_mat("SofaCushion", "#c766d8", roughness=0.5)
        m_gold = make_mat("SofaGold", "#f5c451", roughness=0.25, metallic=0.85)
        m_pill1 = make_mat("Pillow1", "#ff5d8f", roughness=0.5)
        m_pill2 = make_mat("Pillow2", "#6ee7ff", roughness=0.5)
        m_glow = make_mat("SofaGlow", "#ff70e0", roughness=0.2, emission=2.2)
    else:
        m_main = make_mat("SofaFabric", "#e86392", roughness=0.72)
        m_cush = make_mat("SofaCushion", "#ff99bb", roughness=0.68)
        m_gold = make_mat("SofaWood", "#8d5b34", roughness=0.55)
        m_pill1 = make_mat("Pillow1", "#ffd166", roughness=0.65)
        m_pill2 = make_mat("Pillow2", "#6ee7ff", roughness=0.65)
        m_glow = None

    # Base frame (normalized ~2.0w x 0.95d)
    for lx in (-0.82, 0.82):
        for ly in (-0.34, 0.34):
            add_cyl(f"Leg_{lx}_{ly}", (lx, ly, 0.08), 0.045, 0.16, m_gold, verts=12)

    add_box("Base", (0, 0, 0.24), (1.92, 0.86, 0.20), m_main, bevel=0.04)
    # Backrest (at +Y in Blender -> -Z in Three.js, facing front +Z)
    add_box("Backrest", (0, 0.31, 0.62), (1.88, 0.24, 0.60), m_main, bevel=0.06)
    # Armrests
    add_box("ArmL", (-0.87, 0.0, 0.48), (0.22, 0.88, 0.44), m_main, bevel=0.06)
    add_box("ArmR", (0.87, 0.0, 0.48), (0.22, 0.88, 0.44), m_main, bevel=0.06)
    # Cushions
    for cx in (-0.52, 0.0, 0.52):
        add_box(f"Cush_{cx}", (cx, -0.05, 0.40), (0.50, 0.66, 0.15), m_cush, bevel=0.05)
    # Throw pillows
    add_box("PillowL", (-0.64, 0.14, 0.57), (0.30, 0.14, 0.28), m_pill1, rot=(0.2, 0.18, 0.35), bevel=0.05)
    add_box("PillowR", (0.64, 0.14, 0.57), (0.30, 0.14, 0.28), m_pill2, rot=(0.2, -0.18, -0.35), bevel=0.05)

    if lux:
        # Gold trim strip & glowing under-strip + crown pillow
        add_box("GoldTrim", (0, -0.43, 0.20), (1.94, 0.03, 0.05), m_gold, bevel=0.01)
        add_box("NeonStrip", (0, -0.42, 0.14), (1.70, 0.04, 0.03), m_glow, bevel=0.01)
        add_box("PillowMid", (0, 0.16, 0.59), (0.34, 0.15, 0.28), m_gold, rot=(0.18, 0, 0), bevel=0.05)

    export_glb(os.path.join(OUT_DIR, "divano_lux.glb" if lux else "divano.glb"))


def build_tavolo():
    clear_scene()
    m_wood = make_mat("OakTop", "#d89c5b", roughness=0.42)
    m_leg = make_mat("OakLeg", "#9a6534", roughness=0.5)
    m_runner = make_mat("Runner", "#fff0f6", roughness=0.7)
    m_pizza_box = make_mat("PizzaBox", "#f4e1c1", roughness=0.75)
    m_pizza_crust = make_mat("PizzaCrust", "#d98d3c", roughness=0.6)
    m_pizza_red = make_mat("PizzaRed", "#e64833", roughness=0.5)
    m_cup = make_mat("Cup", "#6ee7ff", roughness=0.25, coat=0.5)
    m_cup2 = make_mat("Cup2", "#ff5d8f", roughness=0.25, coat=0.5)

    add_box("Top", (0, 0, 0.74), (1.6, 1.05, 0.08), m_wood, bevel=0.025)
    for lx in (-0.68, 0.68):
        for ly in (-0.42, 0.42):
            add_cyl(f"Leg_{lx}_{ly}", (lx, ly, 0.36), 0.045, 0.72, m_leg, verts=12)
    # Runner
    add_box("Runner", (0, 0, 0.785), (1.42, 0.34, 0.01), m_runner, bevel=0.004)
    # Pizza box & mini pizza on table
    add_box("PizzaBox", (-0.22, 0.02, 0.81), (0.44, 0.44, 0.045), m_pizza_box, rot=(0, 0, 0.14), bevel=0.008)
    add_cyl("Pizza", (0.28, -0.05, 0.795), 0.18, 0.02, m_pizza_crust, verts=18)
    add_cyl("PizzaSauce", (0.28, -0.05, 0.808), 0.15, 0.01, m_pizza_red, verts=18)
    # Cups
    add_cyl("Cup1", (0.52, 0.22, 0.84), 0.045, 0.11, m_cup, verts=14)
    add_cyl("Cup2", (-0.54, -0.24, 0.84), 0.045, 0.11, m_cup2, verts=14)
    export_glb(os.path.join(OUT_DIR, "tavolo.glb"))


def build_sedia():
    clear_scene()
    m_wood = make_mat("ChairWood", "#b87e42", roughness=0.45)
    m_seat = make_mat("ChairSeat", "#ffd6e6", roughness=0.65)
    add_box("Seat", (0, 0, 0.44), (0.46, 0.44, 0.07), m_seat, bevel=0.02)
    add_box("Back", (0, 0.19, 0.72), (0.44, 0.06, 0.48), m_wood, bevel=0.02)
    for lx in (-0.18, 0.18):
        for ly in (-0.17, 0.17):
            add_cyl(f"Leg_{lx}_{ly}", (lx, ly, 0.21), 0.028, 0.42, m_wood, verts=10)
    export_glb(os.path.join(OUT_DIR, "sedia.glb"))


def build_tv(cinema=False):
    clear_scene()
    m_cab = make_mat("TVCab", "#5e4c75", roughness=0.4)
    m_wood = make_mat("TVWood", "#d49a6a", roughness=0.45)
    m_frame = make_mat("TVFrame", "#1f1829", roughness=0.3, metallic=0.3)
    m_screen = make_mat("TVScreen", "#5ce1ff", roughness=0.1, emission=1.6, emission_color="#5ce1ff")
    m_console = make_mat("Console", "#f4f6fc", roughness=0.25, coat=0.4)
    m_led = make_mat("ConsoleLED", "#3ecf6b", roughness=0.2, emission=2.5)

    w = 1.65 if cinema else 1.25
    add_box("Stand", (0, 0, 0.24), (w, 0.46, 0.44), m_cab, bevel=0.03)
    add_box("StandTop", (0, 0, 0.47), (w + 0.06, 0.48, 0.04), m_wood, bevel=0.015)
    # TV neck & body
    add_box("Neck", (0, 0.04, 0.56), (0.24, 0.08, 0.16), m_frame, bevel=0.01)
    tv_w = 1.56 if cinema else 1.12
    tv_h = 0.94 if cinema else 0.68
    tv_z = 0.62 + tv_h / 2
    add_box("TVBody", (0, 0.02, tv_z), (tv_w, 0.08, tv_h), m_frame, bevel=0.02)
    add_box("TVScreen", (0, -0.025, tv_z), (tv_w - 0.08, 0.01, tv_h - 0.08), m_screen, bevel=0.0)
    # Console
    add_box("Console", (-0.28, -0.08, 0.53), (0.28, 0.22, 0.07), m_console, bevel=0.015)
    add_box("ConsoleLED", (-0.28, -0.19, 0.53), (0.14, 0.01, 0.015), m_led, bevel=0.0)

    if cinema:
        # Twin speaker towers + soundbar
        m_spk = make_mat("Speaker", "#2c223a", roughness=0.35)
        m_cone = make_mat("SpkCone", "#ffb400", roughness=0.3, metallic=0.6)
        add_box("Soundbar", (0, -0.12, 0.53), (0.85, 0.10, 0.07), m_spk, bevel=0.02)
        for sx in (-0.98, 0.98):
            add_box(f"Tower_{sx}", (sx, 0.0, 0.58), (0.24, 0.28, 1.16), m_spk, bevel=0.025)
            add_cyl(f"Woofer1_{sx}", (sx, -0.14, 0.82), 0.075, 0.03, m_cone, rot=(math.pi/2, 0, 0), verts=16)
            add_cyl(f"Woofer2_{sx}", (sx, -0.14, 0.52), 0.085, 0.03, m_cone, rot=(math.pi/2, 0, 0), verts=16)

    export_glb(os.path.join(OUT_DIR, "tv_cinema.glb" if cinema else "tv.glb"))


def build_cucina():
    clear_scene()
    m_cab = make_mat("KitchenCab", "#79b4eb", roughness=0.35)
    m_top = make_mat("Marble", "#f7f9fc", roughness=0.2, coat=0.4)
    m_metal = make_mat("Steel", "#cfd6e0", roughness=0.25, metallic=0.85)
    m_stove = make_mat("Stove", "#2b2530", roughness=0.3)
    m_pot = make_mat("Pot", "#ff5d8f", roughness=0.28, coat=0.5)
    m_flame = make_mat("Burner", "#ff7733", roughness=0.3, emission=1.8)

    add_box("Counter", (0, 0, 0.45), (1.9, 0.76, 0.90), m_cab, bevel=0.025)
    add_box("CounterTop", (0, 0, 0.92), (1.98, 0.82, 0.06), m_top, bevel=0.015)
    # Drawer handles
    for hx in (-0.6, 0.0, 0.6):
        add_box(f"Handle_{hx}", (hx, -0.39, 0.72), (0.26, 0.03, 0.03), m_metal, bevel=0.008)
    # Stovetop & glowing pot
    add_box("Stove", (-0.36, -0.02, 0.96), (0.72, 0.56, 0.03), m_stove, bevel=0.008)
    for bx, by in ((-0.54, -0.12), (-0.18, -0.12), (-0.54, 0.12), (-0.18, 0.12)):
        add_cyl(f"Burn_{bx}_{by}", (bx, by, 0.98), 0.09, 0.015, m_flame if bx < -0.4 and by < 0 else m_metal, verts=16)
    add_cyl("Pot", (-0.54, -0.12, 1.08), 0.12, 0.17, m_pot, verts=18)
    add_cyl("PotLid", (-0.54, -0.12, 1.175), 0.125, 0.02, m_metal, verts=18)
    # Sink & faucet
    add_box("Sink", (0.50, -0.02, 0.955), (0.56, 0.48, 0.02), m_metal, bevel=0.005)
    add_cyl("FaucetStem", (0.50, 0.24, 1.07), 0.025, 0.24, m_metal, verts=12)
    add_cyl("FaucetSpout", (0.50, 0.16, 1.18), 0.022, 0.16, m_metal, rot=(math.pi/2, 0, 0), verts=12)
    # Range hood
    add_box("HoodBase", (-0.36, 0.10, 1.78), (0.80, 0.52, 0.14), m_metal, bevel=0.02)
    add_box("HoodChimney", (-0.36, 0.22, 2.15), (0.28, 0.28, 0.62), m_metal, bevel=0.02)
    export_glb(os.path.join(OUT_DIR, "cucina.glb"))


def build_bagno():
    clear_scene()
    m_tub = make_mat("TubPorcelain", "#f2f8ff", roughness=0.18, coat=0.7)
    m_water = make_mat("BathWater", "#6ee7ff", roughness=0.12, alpha=0.85)
    m_foam = make_mat("Foam", "#ffffff", roughness=0.8)
    m_duck = make_mat("DuckYellow", "#ffd166", roughness=0.3, coat=0.4)
    m_beak = make_mat("DuckBeak", "#ff7a33", roughness=0.35)
    m_metal = make_mat("Chrome", "#d6dde8", roughness=0.2, metallic=0.9)

    add_box("TubOuter", (0, 0, 0.34), (1.35, 0.78, 0.64), m_tub, bevel=0.08)
    add_box("Water", (0, 0, 0.59), (1.14, 0.58, 0.08), m_water, bevel=0.02)
    # Bubbles
    for bx, by, br in ((-0.36, 0.12, 0.09), (-0.22, 0.18, 0.07), (0.35, -0.10, 0.08), (0.20, 0.15, 0.065), (-0.05, -0.15, 0.07)):
        add_sphere(f"Foam_{bx}_{by}", (bx, by, 0.65), br, m_foam, segs=12, rings=8)
    # Cute rubber ducky!
    add_sphere("DuckBody", (0.05, 0.0, 0.67), 0.085, m_duck, scale=(1.2, 0.9, 0.85), segs=14, rings=10)
    add_sphere("DuckHead", (0.12, 0.0, 0.75), 0.055, m_duck, segs=12, rings=8)
    add_cone("DuckBeak", (0.18, 0.0, 0.74), 0.025, 0.005, 0.045, m_beak, rot=(0, math.pi/2, 0), verts=10)
    # Faucet
    add_cyl("Faucet", (-0.58, 0.0, 0.74), 0.03, 0.22, m_metal, verts=12)
    add_cyl("Spout", (-0.50, 0.0, 0.84), 0.022, 0.16, m_metal, rot=(0, math.pi/2, 0), verts=12)
    export_glb(os.path.join(OUT_DIR, "bagno.glb"))


def build_pianta():
    clear_scene()
    m_pot = make_mat("Terracotta", "#d47348", roughness=0.6)
    m_soil = make_mat("Soil", "#523624", roughness=0.9)
    m_leaf1 = make_mat("Leaf1", "#46b85d", roughness=0.45)
    m_leaf2 = make_mat("Leaf2", "#68d87a", roughness=0.45)
    m_leaf3 = make_mat("Leaf3", "#2e9647", roughness=0.5)

    add_cone("Pot", (0, 0, 0.24), 0.18, 0.26, 0.48, m_pot, verts=16)
    add_torus("PotRim", (0, 0, 0.46), 0.25, 0.035, m_pot, major_seg=18, minor_seg=8)
    add_cyl("Soil", (0, 0, 0.45), 0.22, 0.05, m_soil, verts=14)
    # Lush layered spheres/leaves
    mats = [m_leaf1, m_leaf2, m_leaf3]
    for i in range(7):
        ang = i * (2 * math.pi / 7)
        r = 0.17 if i % 2 == 0 else 0.12
        z = 0.72 + (i % 3) * 0.14
        add_sphere(f"Leaf_{i}", (math.cos(ang)*r, math.sin(ang)*r, z), 0.19, mats[i % 3], scale=(1.1, 0.85, 0.9), segs=12, rings=8)
    add_sphere("LeafTop", (0, 0, 1.08), 0.21, m_leaf2, segs=12, rings=8)
    export_glb(os.path.join(OUT_DIR, "pianta.glb"))


def build_piscina():
    clear_scene()
    m_deck = make_mat("PoolDeck", "#eaf4fc", roughness=0.35)
    m_tile = make_mat("PoolTile", "#5fb8e8", roughness=0.25, coat=0.5)
    m_water = make_mat("PoolWater", "#29d3ff", roughness=0.08, coat=0.8, emission=0.25, emission_color="#29d3ff")
    m_ring = make_mat("Floatie", "#ff5d8f", roughness=0.25, coat=0.7)
    m_ball1 = make_mat("BallYellow", "#ffd166", roughness=0.25, coat=0.6)
    m_chrome = make_mat("Ladder", "#dde4ed", roughness=0.2, metallic=0.9)

    # Raised tiled edge + recessed shimmering water
    add_box("OuterRim", (0, 0, 0.16), (2.6, 1.85, 0.32), m_deck, bevel=0.05)
    add_box("InnerTile", (0, 0, 0.25), (2.28, 1.54, 0.18), m_tile, bevel=0.02)
    add_box("WaterSurface", (0, 0, 0.32), (2.20, 1.46, 0.06), m_water, bevel=0.01)
    # Pink flamingo/donut floatie
    add_torus("FloatRing", (-0.42, 0.12, 0.40), 0.24, 0.085, m_ring, major_seg=22, minor_seg=10)
    add_cyl("FlamingoNeck", (-0.18, 0.12, 0.56), 0.045, 0.28, m_ring, rot=(0, 0.25, 0), verts=12)
    add_sphere("FlamingoHead", (-0.12, 0.12, 0.70), 0.065, m_ring, segs=12, rings=8)
    # Beach ball
    add_sphere("BeachBall", (0.58, -0.25, 0.44), 0.15, m_ball1, segs=14, rings=10)
    # Pool ladder
    for lx in (0.98, 1.18):
        add_cyl(f"Lad_{lx}", (lx, 0.72, 0.54), 0.022, 0.56, m_chrome, verts=10)
    add_cyl("LadStep", (1.08, 0.72, 0.55), 0.018, 0.22, m_chrome, rot=(0, math.pi/2, 0), verts=10)
    export_glb(os.path.join(OUT_DIR, "piscina.glb"))


def build_dj():
    clear_scene()
    m_booth = make_mat("DJBooth", "#2d1e4a", roughness=0.35)
    m_neon1 = make_mat("NeonPink", "#ff4da6", roughness=0.2, emission=2.6)
    m_neon2 = make_mat("NeonCyan", "#4deeff", roughness=0.2, emission=2.6)
    m_deck = make_mat("Turntable", "#1b1626", roughness=0.25, metallic=0.4)
    m_vinyl = make_mat("Vinyl", "#111116", roughness=0.2, coat=0.8)
    m_silver = make_mat("DiscoMirror", "#e6f2ff", roughness=0.08, metallic=0.95)

    add_box("Booth", (0, 0, 0.52), (1.30, 0.68, 1.04), m_booth, bevel=0.03)
    add_box("NeonBarTop", (0, -0.35, 0.94), (1.18, 0.03, 0.06), m_neon1, bevel=0.01)
    add_box("NeonBarBot", (0, -0.35, 0.18), (1.18, 0.03, 0.05), m_neon2, bevel=0.01)
    # Dual turntables
    for tx in (-0.34, 0.34):
        add_box(f"Deck_{tx}", (tx, 0.0, 1.07), (0.42, 0.36, 0.05), m_deck, bevel=0.01)
        add_cyl(f"Vinyl_{tx}", (tx, 0.0, 1.11), 0.14, 0.015, m_vinyl, verts=18)
    # Mixer in center
    add_box("Mixer", (0, 0, 1.07), (0.20, 0.32, 0.06), m_deck, bevel=0.01)
    # Speakers flanking
    for sx in (-0.82, 0.82):
        add_box(f"Spk_{sx}", (sx, 0.06, 0.56), (0.32, 0.36, 1.12), m_deck, bevel=0.025)
        add_torus(f"SpkRing1_{sx}", (sx, -0.13, 0.80), 0.09, 0.02, m_neon2, rot=(math.pi/2, 0, 0), major_seg=18, minor_seg=8)
        add_torus(f"SpkRing2_{sx}", (sx, -0.13, 0.42), 0.11, 0.02, m_neon1, rot=(math.pi/2, 0, 0), major_seg=18, minor_seg=8)
    # Floating disco ball above booth
    add_cyl("DiscoRod", (0, 0, 2.25), 0.015, 0.5, m_silver, verts=8)
    add_sphere("DiscoBall", (0, 0, 1.95), 0.22, m_silver, segs=12, rings=8)
    export_glb(os.path.join(OUT_DIR, "dj.glb"))


def build_bar():
    clear_scene()
    m_wood = make_mat("BarWood", "#6e462d", roughness=0.45)
    m_top = make_mat("BarTop", "#d89c5b", roughness=0.3, coat=0.4)
    m_neon = make_mat("BarNeon", "#ffb400", roughness=0.2, emission=2.0)
    m_b1 = make_mat("BottleGreen", "#3ecf6b", roughness=0.15, coat=0.8)
    m_b2 = make_mat("BottlePink", "#ff5d8f", roughness=0.15, coat=0.8)
    m_b3 = make_mat("BottleGold", "#ffd166", roughness=0.15, coat=0.8)
    m_stool = make_mat("StoolRed", "#e85478", roughness=0.4)
    m_metal = make_mat("BarMetal", "#cfd6e0", roughness=0.25, metallic=0.85)

    add_box("BarBody", (0, 0, 0.52), (1.55, 0.62, 1.04), m_wood, bevel=0.03)
    add_box("BarTop", (0, -0.04, 1.07), (1.68, 0.74, 0.07), m_top, bevel=0.02)
    add_box("BarNeon", (0, -0.32, 0.96), (1.46, 0.03, 0.04), m_neon, bevel=0.008)
    # Bottles
    bmats = [m_b1, m_b2, m_b3, m_b1, m_b2]
    for i, bm in enumerate(bmats):
        bx = -0.48 + i * 0.22
        add_cyl(f"Bot_{i}", (bx, 0.10, 1.22), 0.04, 0.22, bm, verts=12)
        add_cyl(f"BotNeck_{i}", (bx, 0.10, 1.37), 0.016, 0.09, bm, verts=10)
    # Bar stools
    for sx in (-0.42, 0.42):
        add_cyl(f"StoolBase_{sx}", (sx, -0.62, 0.03), 0.15, 0.05, m_metal, verts=14)
        add_cyl(f"StoolPost_{sx}", (sx, -0.62, 0.36), 0.028, 0.65, m_metal, verts=10)
        add_cyl(f"StoolTop_{sx}", (sx, -0.62, 0.72), 0.17, 0.09, m_stool, verts=16)
    export_glb(os.path.join(OUT_DIR, "bar.glb"))


def build_scaffale():
    clear_scene()
    m_wood = make_mat("ShelfWood", "#b57c47", roughness=0.48)
    m_back = make_mat("ShelfBack", "#8f5f35", roughness=0.55)
    bcolors = ["#ff5d8f", "#6ee7ff", "#ffd166", "#3ecf6b", "#b388ff", "#ff7a45"]
    bmats = [make_mat(f"Book_{i}", c, roughness=0.5) for i, c in enumerate(bcolors)]
    m_gold = make_mat("TrophyGold", "#ffd042", roughness=0.2, metallic=0.9)

    add_box("Back", (0, 0.16, 0.96), (1.12, 0.04, 1.92), m_back, bevel=0.01)
    add_box("SideL", (-0.54, 0, 0.96), (0.06, 0.36, 1.92), m_wood, bevel=0.012)
    add_box("SideR", (0.54, 0, 0.96), (0.06, 0.36, 1.92), m_wood, bevel=0.012)
    for sz in (0.06, 0.52, 0.98, 1.44, 1.89):
        add_box(f"Shelf_{sz}", (0, 0, sz), (1.10, 0.36, 0.05), m_wood, bevel=0.01)
    # Books across shelves
    for si, sz in enumerate((0.26, 0.72, 1.18)):
        for bi in range(6):
            bx = -0.38 + bi * 0.14
            bh = 0.28 + ((bi + si) % 3) * 0.04
            tilt = 0.15 if (bi == 5 and si == 1) else 0.0
            add_box(f"Book_{si}_{bi}", (bx, 0.0, sz), (0.09, 0.24, bh), bmats[(bi + si * 2) % len(bmats)], rot=(0, tilt, 0), bevel=0.008)
    # Golden trophy on top shelf
    add_cyl("TrophyBase", (0.12, 0, 1.50), 0.09, 0.06, m_gold, verts=12)
    add_cone("TrophyCup", (0.12, 0, 1.66), 0.04, 0.11, 0.22, m_gold, verts=14)
    export_glb(os.path.join(OUT_DIR, "scaffale.glb"))


def build_lampada():
    clear_scene()
    m_metal = make_mat("LampMetal", "#474059", roughness=0.3, metallic=0.7)
    m_shade = make_mat("LampShade", "#ffe082", roughness=0.4, emission=1.4, emission_color="#ffd166")
    add_cyl("Base", (0, 0, 0.03), 0.20, 0.06, m_metal, verts=18)
    add_cyl("Pole", (0, 0, 0.80), 0.025, 1.54, m_metal, verts=12)
    add_cone("Shade", (0, 0, 1.62), 0.28, 0.16, 0.34, m_shade, verts=18)
    export_glb(os.path.join(OUT_DIR, "lampada.glb"))


def build_cassa():
    """Retro mini-arcade / party jukebox cabinet (replaces plain wooden crate!)"""
    clear_scene()
    m_body = make_mat("ArcadeBody", "#3a2563", roughness=0.35)
    m_trim = make_mat("ArcadeTrim", "#ff5d8f", roughness=0.3, emission=1.2)
    m_scr = make_mat("ArcadeScr", "#6ee7ff", roughness=0.15, emission=2.0)
    m_btn = make_mat("ArcadeBtn", "#ffd166", roughness=0.3)

    add_box("CabLow", (0, 0, 0.42), (0.64, 0.56, 0.84), m_body, bevel=0.025)
    add_box("CabMid", (0, 0.06, 1.06), (0.64, 0.44, 0.48), m_body, bevel=0.025)
    add_box("Marquee", (0, -0.06, 1.38), (0.66, 0.32, 0.18), m_trim, bevel=0.02)
    add_box("Screen", (0, -0.17, 1.06), (0.50, 0.03, 0.36), m_scr, rot=(-0.22, 0, 0), bevel=0.01)
    add_box("Deck", (0, -0.22, 0.84), (0.62, 0.24, 0.06), m_trim, bevel=0.01)
    add_cyl("Stick", (-0.14, -0.24, 0.91), 0.015, 0.09, m_btn, verts=10)
    add_sphere("StickBall", (-0.14, -0.24, 0.96), 0.032, m_btn, segs=10, rings=8)
    for bx in (0.08, 0.18):
        add_cyl(f"Btn_{bx}", (bx, -0.24, 0.88), 0.028, 0.02, m_btn, verts=10)
    export_glb(os.path.join(OUT_DIR, "cassa.glb"))


def build_barbecue():
    clear_scene()
    m_black = make_mat("GrillBlack", "#25212b", roughness=0.35, metallic=0.6)
    m_red = make_mat("GrillRed", "#e63946", roughness=0.3, coat=0.6)
    m_coal = make_mat("CoalGlow", "#ff5500", roughness=0.7, emission=2.8)
    m_steel = make_mat("GrillGrate", "#d0d7e2", roughness=0.25, metallic=0.85)
    m_saus = make_mat("Sausage", "#b84c28", roughness=0.5)

    for ang in (0, 2.1, 4.2):
        add_cyl(f"Leg_{ang}", (math.cos(ang)*0.22, math.sin(ang)*0.22, 0.32), 0.022, 0.64, m_steel, verts=10)
    add_sphere("Bowl", (0, 0, 0.72), 0.34, m_red, scale=(1, 1, 0.65), segs=18, rings=10)
    add_cyl("Coals", (0, 0, 0.78), 0.28, 0.06, m_coal, verts=16)
    add_torus("Rim", (0, 0, 0.84), 0.33, 0.02, m_steel, major_seg=22, minor_seg=8)
    for sx in (-0.12, 0.0, 0.12):
        add_cyl(f"Saus_{sx}", (sx, 0, 0.87), 0.032, 0.22, m_saus, rot=(math.pi/2, 0, 0.15), verts=10)
    # Tilted open lid
    add_sphere("Lid", (0, 0.30, 1.02), 0.32, m_red, scale=(1, 1, 0.45), segs=16, rings=8)
    export_glb(os.path.join(OUT_DIR, "barbecue.glb"))


def build_pickups():
    # 1. Floating Gold Coin
    clear_scene()
    m_gold = make_mat("CoinGold", "#ffd042", roughness=0.2, metallic=0.85, emission=0.45)
    m_rim = make_mat("CoinRim", "#ffaa00", roughness=0.25, metallic=0.9)
    add_cyl("CoinBody", (0, 0, 0.35), 0.26, 0.07, m_gold, rot=(math.pi/2, 0, 0), verts=22)
    add_torus("CoinRim", (0, 0, 0.35), 0.26, 0.035, m_rim, rot=(math.pi/2, 0, 0), major_seg=22, minor_seg=8)
    export_glb(os.path.join(OUT_DIR, "pickup_coin.glb"))

    # 2. Floating Mystery Gift
    clear_scene()
    m_box = make_mat("GiftBox", "#ff5d8f", roughness=0.35, coat=0.4)
    m_rib = make_mat("GiftRibbon", "#ffd166", roughness=0.25, metallic=0.5, emission=0.4)
    add_box("Box", (0, 0, 0.28), (0.44, 0.44, 0.42), m_box, bevel=0.04)
    add_box("Rib1", (0, 0, 0.28), (0.47, 0.10, 0.44), m_rib, bevel=0.01)
    add_box("Rib2", (0, 0, 0.28), (0.10, 0.47, 0.44), m_rib, bevel=0.01)
    add_torus("Bow1", (-0.09, 0, 0.54), 0.09, 0.03, m_rib, rot=(0, 0.5, 0), major_seg=14, minor_seg=8)
    add_torus("Bow2", (0.09, 0, 0.54), 0.09, 0.03, m_rib, rot=(0, -0.5, 0), major_seg=14, minor_seg=8)
    export_glb(os.path.join(OUT_DIR, "pickup_gift.glb"))

    # 3. Floating Energy Coffee / Slice
    clear_scene()
    m_cup = make_mat("CoffeeCup", "#fff7fb", roughness=0.3, coat=0.5)
    m_sleeve = make_mat("CoffeeSleeve", "#ffb400", roughness=0.5, emission=0.3)
    m_lid = make_mat("CoffeeLid", "#4a2c40", roughness=0.35)
    add_cone("Cup", (0, 0, 0.28), 0.14, 0.20, 0.46, m_cup, verts=18)
    add_cone("Sleeve", (0, 0, 0.28), 0.165, 0.19, 0.18, m_sleeve, verts=18)
    add_cyl("Lid", (0, 0, 0.52), 0.21, 0.06, m_lid, verts=18)
    export_glb(os.path.join(OUT_DIR, "pickup_coffee.glb"))


if __name__ == "__main__":
    build_divano(lux=False)
    build_divano(lux=True)
    build_tavolo()
    build_sedia()
    build_tv(cinema=False)
    build_tv(cinema=True)
    build_cucina()
    build_bagno()
    build_pianta()
    build_piscina()
    build_dj()
    build_bar()
    build_scaffale()
    build_lampada()
    build_cassa()
    build_barbecue()
    build_pickups()
    print("ALL_FURNITURE_BUILT")
