import math
import os
import sys
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)
from common import (
    clear_scene, make_mat, add_box, add_cyl, add_sphere, add_cone, add_torus,
    export_glb, render_studio_png
)

ROOT_DIR = os.path.dirname(SCRIPT_DIR)
RENDER_DIR = os.path.join(ROOT_DIR, "assets", "renders")
MODEL_DIR = os.path.join(ROOT_DIR, "assets", "models")


def _add_wheel(name, x, y, r=0.24, w=0.14):
    m_tire = make_mat("Tire", "#22202b", roughness=0.8)
    m_rim = make_mat("Rim", "#dce3ee", roughness=0.2, metallic=0.85)
    add_cyl(name, (x, y, r), r, w, m_tire, rot=(0, math.pi/2, 0), verts=18)
    add_cyl(name + "_rim", (x + (0.04 if x > 0 else -0.04), y, r), r * 0.56, w * 0.65, m_rim, rot=(0, math.pi/2, 0), verts=14)


def build_vehicle(vid, cfg):
    clear_scene()
    m_paint = make_mat("CarPaint", cfg["color"], roughness=cfg.get("rough", 0.22), metallic=cfg.get("metal", 0.25), coat=0.9)
    m_glass = make_mat("CarGlass", "#8fd8ff", roughness=0.08, metallic=0.2, coat=1.0)
    m_bump = make_mat("CarBumper", cfg.get("trim", "#3a3447"), roughness=0.4, metallic=0.4)
    m_head = make_mat("Headlight", "#fff3b0", roughness=0.1, emission=2.2)
    m_tail = make_mat("Taillight", "#ff3b5c", roughness=0.15, emission=1.8)

    L = cfg["length"]
    W = cfg["width"]
    H = cfg["height"]
    cab_l = cfg["cab_l"]
    cab_h = cfg["cab_h"]
    cab_y = cfg.get("cab_y", 0.12)
    wr = cfg.get("wr", 0.24)

    # Lower body
    add_box("Body", (0, 0, wr + H * 0.45), (W, L, H), m_paint, bevel=0.09)
    # Bumpers
    add_box("FrontBumper", (0, -L/2 - 0.03, wr + 0.12), (W * 0.94, 0.12, 0.18), m_bump, bevel=0.04)
    add_box("RearBumper", (0, L/2 + 0.03, wr + 0.12), (W * 0.94, 0.12, 0.18), m_bump, bevel=0.04)
    # Cabin (unless cabrio open-top)
    if cfg.get("open_top"):
        # Windshield only + seats
        add_box("Windshield", (0, -0.25, wr + H + 0.18), (W * 0.84, 0.08, 0.38), m_glass, rot=(-0.45, 0, 0), bevel=0.02)
        m_seat = make_mat("CabrioSeat", "#ffd6a5", roughness=0.6)
        add_box("SeatL", (-0.28, 0.22, wr + H + 0.08), (0.34, 0.26, 0.34), m_seat, bevel=0.05)
        add_box("SeatR", (0.28, 0.22, wr + H + 0.08), (0.34, 0.26, 0.34), m_seat, bevel=0.05)
    else:
        add_box("Cabin", (0, cab_y, wr + H + cab_h * 0.44), (W * 0.86, cab_l, cab_h), m_paint, bevel=0.10)
        add_box("WinFront", (0, cab_y - cab_l/2 + 0.02, wr + H + cab_h * 0.44), (W * 0.78, 0.08, cab_h * 0.70), m_glass, bevel=0.02)
        add_box("WinSide", (0, cab_y, wr + H + cab_h * 0.44), (W * 0.88, cab_l * 0.78, cab_h * 0.66), m_glass, bevel=0.02)

    # Headlights & Taillights
    for hx in (-W * 0.33, W * 0.33):
        add_sphere(f"Head_{hx}", (hx, -L/2 - 0.01, wr + H * 0.56), 0.10, m_head, scale=(1.1, 0.5, 0.85), segs=12, rings=8)
        add_box(f"Tail_{hx}", (hx, L/2 + 0.01, wr + H * 0.56), (0.20, 0.05, 0.11), m_tail, bevel=0.02)

    # Extra flavor per car
    if vid == "macchina_scassata":
        # Mismatched door patch & roof luggage
        m_rust = make_mat("RustDoor", "#d97b4a", roughness=0.85)
        add_box("PatchDoor", (W/2 + 0.005, -0.05, wr + H * 0.45), (0.02, 0.65, 0.42), m_rust, bevel=0.005)
    elif vid == "sportiva":
        # Rear spoiler + racing stripe
        m_stripe = make_mat("Stripe", "#ffffff", roughness=0.2)
        add_box("Stripe", (0, 0, wr + H + 0.01), (0.24, L * 0.96, 0.02), m_stripe, bevel=0.005)
        add_box("Wing", (0, L/2 - 0.14, wr + H + 0.24), (W * 0.96, 0.22, 0.05), m_bump, bevel=0.01)
        for sx in (-0.42, 0.42):
            add_box(f"WingLeg_{sx}", (sx, L/2 - 0.14, wr + H + 0.10), (0.05, 0.12, 0.24), m_bump, bevel=0.01)
    elif vid == "van":
        # Surfboard / luggage on roof!
        m_surf = make_mat("Surf", "#ffd166", roughness=0.25, coat=0.7)
        add_sphere("Surfboard", (0.12, 0.0, wr + H + cab_h + 0.08), 0.32, m_surf, scale=(0.75, 2.9, 0.18), segs=14, rings=8)
    elif vid == "limousine":
        m_gold = make_mat("LimoGold", "#ffd042", roughness=0.2, metallic=0.9)
        add_box("GoldTrim", (0, 0, wr + 0.22), (W + 0.03, L * 0.94, 0.05), m_gold, bevel=0.01)

    # Wheels
    wy = L * 0.31
    wx = W * 0.48
    _add_wheel("W_FL", -wx, -wy, wr)
    _add_wheel("W_FR", wx, -wy, wr)
    _add_wheel("W_RL", -wx, wy, wr)
    _add_wheel("W_RR", wx, wy, wr)

    # Render studio thumbnail PNG
    dist = max(L, 2.2) * 1.45
    render_studio_png(
        os.path.join(RENDER_DIR, f"car_{vid}.png"),
        cam_loc=(dist * 0.85, -dist * 0.95, dist * 0.56),
        target=(0, 0, 0.46),
        lens=44, res=256, samples=22
    )
    if vid == "cabrio":
        export_glb(os.path.join(MODEL_DIR, "car_parked.glb"))


def build_house_diorama(hid):
    clear_scene()
    m_grass = make_mat("Grass", "#6fd66b", roughness=0.75)
    m_base = make_mat("DioramaBase", "#d9a066", roughness=0.6)
    m_glass = make_mat("WinGlass", "#7ce2ff", roughness=0.1, emission=0.45)
    m_warm = make_mat("WinWarm", "#ffe082", roughness=0.1, emission=1.4)
    m_door = make_mat("Door", "#8c5030", roughness=0.45)
    m_pool = make_mat("Pool", "#29d3ff", roughness=0.08, emission=0.35)
    m_tree = make_mat("TreeLeaf", "#3fb556", roughness=0.6)
    m_trunk = make_mat("TreeTrunk", "#7a4e2d", roughness=0.7)

    # Floating island base
    add_box("BaseDirt", (0, 0, -0.14), (3.1, 2.7, 0.28), m_base, bevel=0.06)
    add_box("Lawn", (0, 0, 0.04), (3.2, 2.8, 0.12), m_grass, bevel=0.04)

    if hid == "stanza_studenti":
        m_wall = make_mat("W_Stud", "#f5d0e0", roughness=0.6)
        m_roof = make_mat("R_Stud", "#c95b7a", roughness=0.55)
        add_box("Main", (0, 0.1, 0.65), (1.7, 1.4, 1.15), m_wall, bevel=0.04)
        add_box("Roof", (0, 0.1, 1.28), (1.88, 1.56, 0.18), m_roof, bevel=0.04)
        add_box("Win1", (-0.38, -0.61, 0.74), (0.42, 0.05, 0.42), m_warm, bevel=0.01)
        add_box("Win2", (0.38, -0.61, 0.74), (0.42, 0.05, 0.42), m_warm, bevel=0.01)
        add_box("Door", (0, -0.61, 0.38), (0.34, 0.06, 0.56), m_door, bevel=0.01)
    elif hid == "appartamento":
        m_wall = make_mat("W_Apt", "#dce8f8", roughness=0.5)
        m_roof = make_mat("R_Apt", "#5b79b8", roughness=0.45)
        m_bal = make_mat("Balc", "#ff7aa2", roughness=0.4)
        add_box("Main", (0, 0.1, 0.95), (1.8, 1.4, 1.75), m_wall, bevel=0.04)
        add_box("Roof", (0, 0.1, 1.88), (1.95, 1.55, 0.16), m_roof, bevel=0.04)
        for z in (0.62, 1.32):
            for x in (-0.45, 0.45):
                add_box(f"W_{x}_{z}", (x, -0.61, z), (0.42, 0.05, 0.40), m_warm if z > 1 else m_glass, bevel=0.01)
        add_box("Balcony", (0, -0.76, 1.05), (1.2, 0.30, 0.10), m_bal, bevel=0.02)
        add_box("Door", (0, -0.61, 0.35), (0.36, 0.06, 0.52), m_door, bevel=0.01)
    elif hid == "casa":
        m_wall = make_mat("W_Casa", "#ffe6ef", roughness=0.5)
        m_roof = make_mat("R_Casa", "#e65b75", roughness=0.5)
        add_box("Main", (-0.25, 0.1, 0.68), (1.65, 1.35, 1.2), m_wall, bevel=0.04)
        add_cone("Roof", (-0.25, 0.1, 1.66), 1.38, 0.05, 0.80, m_roof, rot=(0, 0, math.pi/4), verts=4)
        add_box("Win1", (-0.65, -0.58, 0.72), (0.38, 0.05, 0.38), m_warm, bevel=0.01)
        add_box("Win2", (0.12, -0.58, 0.72), (0.38, 0.05, 0.38), m_warm, bevel=0.01)
        add_box("Door", (-0.26, -0.58, 0.36), (0.34, 0.06, 0.54), m_door, bevel=0.01)
        # Garden tree
        add_cyl("Trunk", (1.02, -0.15, 0.40), 0.09, 0.62, m_trunk, verts=10)
        add_sphere("Crown", (1.02, -0.15, 0.88), 0.42, m_tree, segs=14, rings=10)
    elif hid == "villa":
        m_wall = make_mat("W_Villa", "#f5fbff", roughness=0.35)
        m_accent = make_mat("A_Villa", "#5ca8e6", roughness=0.35)
        add_box("Main", (-0.35, 0.25, 0.65), (1.85, 1.35, 1.15), m_wall, bevel=0.05)
        add_box("Upper", (-0.55, 0.28, 1.48), (1.25, 1.05, 0.66), m_wall, bevel=0.05)
        add_box("Roof1", (-0.35, 0.25, 1.24), (1.98, 1.48, 0.10), m_accent, bevel=0.02)
        add_box("Roof2", (-0.55, 0.28, 1.84), (1.38, 1.18, 0.10), m_accent, bevel=0.02)
        add_box("BigWin", (-0.35, -0.43, 0.65), (1.20, 0.06, 0.62), m_warm, bevel=0.01)
        add_box("UpWin", (-0.55, -0.26, 1.48), (0.82, 0.06, 0.38), m_glass, bevel=0.01)
        # Pool in front yard
        add_box("Pool", (0.78, -0.52, 0.13), (1.05, 0.78, 0.12), m_pool, bevel=0.02)
        add_cyl("Trunk", (-1.22, -0.58, 0.42), 0.08, 0.65, m_trunk, verts=10)
        add_sphere("Crown", (-1.22, -0.58, 0.92), 0.36, m_tree, segs=12, rings=8)
    elif hid == "mega_villa":
        m_wall = make_mat("W_Mega", "#fff2f8", roughness=0.3)
        m_gold = make_mat("G_Mega", "#ffd042", roughness=0.22, metallic=0.85)
        m_neon = make_mat("N_Mega", "#ff4da6", roughness=0.2, emission=2.2)
        add_box("Main", (0, 0.28, 0.68), (2.4, 1.4, 1.2), m_wall, bevel=0.05)
        add_box("Upper", (0, 0.30, 1.55), (1.65, 1.15, 0.72), m_wall, bevel=0.05)
        add_box("GoldTrim", (0, 0.28, 1.30), (2.52, 1.52, 0.10), m_gold, bevel=0.02)
        add_box("NeonRoof", (0, 0.30, 1.94), (1.74, 1.24, 0.10), m_neon, bevel=0.02)
        add_box("GlassWall", (0, -0.43, 0.70), (1.80, 0.06, 0.75), m_warm, bevel=0.01)
        add_box("UpGlass", (0, -0.29, 1.56), (1.20, 0.06, 0.42), m_glass, bevel=0.01)
        # Giant pool + party lights
        add_box("Pool", (0.0, -0.82, 0.13), (1.9, 0.68, 0.12), m_pool, bevel=0.03)
        for px in (-1.15, 1.15):
            add_cyl(f"PalmT_{px}", (px, -0.78, 0.48), 0.07, 0.78, m_trunk, verts=10)
            add_sphere(f"PalmC_{px}", (px, -0.78, 0.98), 0.32, m_tree, scale=(1.1, 1.1, 0.65), segs=12, rings=8)

    render_studio_png(
        os.path.join(RENDER_DIR, f"house_{hid}.png"),
        cam_loc=(3.9, -4.2, 3.1),
        target=(0, 0, 0.65),
        lens=44, res=256, samples=22
    )


VEHICLES_CFG = {
    "macchina_scassata": dict(color="#7d8f7b", rough=0.72, metal=0.1, length=2.15, width=1.18, height=0.46, cab_l=1.08, cab_h=0.46),
    "city_car":          dict(color="#ff5d8f", length=1.95, width=1.16, height=0.48, cab_l=1.10, cab_h=0.50),
    "berlina":           dict(color="#3e6ce8", length=2.45, width=1.22, height=0.46, cab_l=1.18, cab_h=0.46),
    "van":               dict(color="#6ee7ff", length=2.65, width=1.30, height=0.58, cab_l=2.15, cab_h=0.64, cab_y=0.06),
    "suv":               dict(color="#3ecf6b", length=2.50, width=1.34, height=0.58, cab_l=1.55, cab_h=0.56, wr=0.29),
    "cabrio":            dict(color="#ffb400", length=2.35, width=1.22, height=0.44, cab_l=1.0, cab_h=0.35, open_top=True),
    "sportiva":          dict(color="#ff2e4c", length=2.45, width=1.32, height=0.38, cab_l=0.95, cab_h=0.34, cab_y=0.14, wr=0.23),
    "limousine":         dict(color="#282138", metal=0.45, length=3.45, width=1.26, height=0.46, cab_l=2.25, cab_h=0.46, cab_y=0.18),
}

HOUSES_IDS = ["stanza_studenti", "appartamento", "casa", "villa", "mega_villa"]

if __name__ == "__main__":
    for vid, cfg in VEHICLES_CFG.items():
        build_vehicle(vid, cfg)
    for hid in HOUSES_IDS:
        build_house_diorama(hid)
    print("ALL_VEHICLES_AND_HOUSES_BUILT")
