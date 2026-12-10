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
MODEL_DIR = os.path.join(ROOT_DIR, "assets", "models")
RENDER_DIR = os.path.join(ROOT_DIR, "assets", "renders")


def build_hamster_character(cid):
    """Armandino — super cute chunky 3D golden-brown hamster holding a seed!"""
    clear_scene()
    m_fur = make_mat("HamsterFur", "#e39c52", roughness=0.62)
    m_belly = make_mat("HamsterBelly", "#fff4e4", roughness=0.68)
    m_pink = make_mat("HamsterPink", "#ff7da8", roughness=0.45)
    m_eye = make_mat("HamsterEye", "#120c14", roughness=0.06, coat=1.0)
    m_shine = make_mat("EyeShine", "#ffffff", roughness=0.1, emission=1.8)
    m_seed = make_mat("Seed", "#ffe082", roughness=0.4)

    # Chunky oversized cute proportions (~0.75m tall so he stands out clearly in dollhouse!)
    add_sphere("Body", (0, 0, 0.36), 0.34, m_fur, scale=(1.08, 1.15, 0.98), segs=20, rings=14)
    add_sphere("Belly", (0, -0.20, 0.30), 0.23, m_belly, scale=(0.92, 0.65, 0.95), segs=16, rings=10)
    # Chubby cheeks
    add_sphere("CheekL", (-0.22, -0.24, 0.37), 0.135, m_belly, segs=14, rings=10)
    add_sphere("CheekR", (0.22, -0.24, 0.37), 0.135, m_belly, segs=14, rings=10)
    # Round ears
    add_sphere("EarL", (-0.23, -0.02, 0.65), 0.105, m_fur, scale=(1, 0.55, 1), segs=14, rings=10)
    add_sphere("EarR", (0.23, -0.02, 0.65), 0.105, m_fur, scale=(1, 0.55, 1), segs=14, rings=10)
    add_sphere("EarInL", (-0.23, -0.06, 0.65), 0.065, m_pink, scale=(1, 0.4, 1), segs=12, rings=8)
    add_sphere("EarInR", (0.23, -0.06, 0.65), 0.065, m_pink, scale=(1, 0.4, 1), segs=12, rings=8)
    # Sparkling eyes + pink nose
    add_sphere("EyeL", (-0.13, -0.33, 0.47), 0.055, m_eye, segs=12, rings=10)
    add_sphere("EyeR", (0.13, -0.33, 0.47), 0.055, m_eye, segs=12, rings=10)
    add_sphere("ShineL", (-0.11, -0.375, 0.495), 0.018, m_shine, segs=8, rings=6)
    add_sphere("ShineR", (0.15, -0.375, 0.495), 0.018, m_shine, segs=8, rings=6)
    add_sphere("Nose", (0, -0.38, 0.39), 0.045, m_pink, segs=12, rings=8)
    # Tiny paws & sunflower seed snack!
    for px in (-0.16, 0.16):
        add_sphere(f"PawF_{px}", (px, -0.26, 0.09), 0.08, m_pink, scale=(1, 1.25, 0.65), segs=12, rings=8)
        add_sphere(f"PawB_{px}", (px, 0.20, 0.09), 0.085, m_pink, scale=(1, 1.25, 0.65), segs=12, rings=8)
    add_sphere("Seed", (0, -0.36, 0.22), 0.075, m_seed, scale=(0.8, 0.65, 1.35), segs=12, rings=8)
    add_sphere("Tail", (0, 0.38, 0.22), 0.08, m_belly, segs=10, rings=8)

    export_glb(os.path.join(MODEL_DIR, f"char_{cid}.glb"))
    render_studio_png(
        os.path.join(RENDER_DIR, f"char_{cid}.png"),
        cam_loc=(0.9, -1.75, 0.72),
        target=(0, 0, 0.36),
        lens=52, res=224, samples=22
    )


def build_human_character(cid, cfg):
    """Bespoke stylized 3D toy figurine with unique hair, outfit, facial hair, and props!"""
    clear_scene()
    m_skin = make_mat("Skin", cfg["skin"], roughness=0.45)
    m_shirt = make_mat("Shirt", cfg["shirt"], roughness=0.48, coat=0.15)
    m_pants = make_mat("Pants", cfg["pants"], roughness=0.55)
    m_shoe = make_mat("Shoe", cfg.get("shoe", "#f4f6fc"), roughness=0.35, coat=0.3)
    m_hair = make_mat("Hair", cfg["hair"], roughness=0.5)
    m_eye = make_mat("Eye", "#140e1a", roughness=0.06, coat=1.0)
    m_shine = make_mat("EyeShine", "#ffffff", roughness=0.1, emission=1.6)
    m_blush = make_mat("Blush", "#ff7ea8", roughness=0.55)
    m_accent = make_mat("Accent", cfg.get("accent", "#ffd166"), roughness=0.3, coat=0.4)

    # Legs & Shoes
    add_cyl("LegL", (-0.12, 0, 0.26), 0.082, 0.36, m_pants, verts=14)
    add_cyl("LegR", (0.12, 0, 0.26), 0.082, 0.36, m_pants, verts=14)
    add_sphere("ShoeL", (-0.12, -0.04, 0.08), 0.095, m_shoe, scale=(0.92, 1.35, 0.72), segs=12, rings=8)
    add_sphere("ShoeR", (0.12, -0.04, 0.08), 0.095, m_shoe, scale=(0.92, 1.35, 0.72), segs=12, rings=8)

    # Torso (dress cone for Doris/Franci, rounded jacket/hoodie for others)
    if cfg.get("dress"):
        add_cone("Torso", (0, 0, 0.62), 0.33, 0.19, 0.56, m_shirt, verts=18)
        add_torus("Belt", (0, 0, 0.64), 0.24, 0.032, m_accent, major_seg=18, minor_seg=8)
    else:
        add_sphere("Torso", (0, 0, 0.65), 0.27, m_shirt, scale=(1.08, 0.86, 1.18), segs=18, rings=12)
        if cfg.get("hoodie"):
            add_torus("HoodCollar", (0, 0.03, 0.89), 0.23, 0.075, m_shirt, major_seg=18, minor_seg=10)
        if cfg.get("bowtie"):
            add_cone("BowL", (-0.06, -0.22, 0.85), 0.045, 0.01, 0.08, m_accent, rot=(0, math.pi/2, 0), verts=8)
            add_cone("BowR", (0.06, -0.22, 0.85), 0.045, 0.01, 0.08, m_accent, rot=(0, -math.pi/2, 0), verts=8)
        if cfg.get("apron"):
            m_white = make_mat("ApronW", "#ffffff", roughness=0.55)
            add_box("Apron", (0, -0.22, 0.58), (0.34, 0.06, 0.48), m_white, bevel=0.02)

    # Arms & Hands
    add_cyl("ArmL", (-0.33, 0, 0.68), 0.068, 0.34, m_shirt, rot=(0, 0.22, 0), verts=12)
    add_cyl("ArmR", (0.33, 0, 0.68), 0.068, 0.34, m_shirt, rot=(0, -0.22, 0), verts=12)
    add_sphere("HandL", (-0.37, 0, 0.50), 0.068, m_skin, segs=12, rings=8)
    add_sphere("HandR", (0.37, 0, 0.50), 0.068, m_skin, segs=12, rings=8)

    # Head & Face
    add_sphere("Head", (0, 0, 1.16), 0.285, m_skin, scale=(1.03, 0.96, 1.0), segs=20, rings=14)
    add_sphere("EarL", (-0.27, 0.01, 1.15), 0.06, m_skin, segs=10, rings=8)
    add_sphere("EarR", (0.27, 0.01, 1.15), 0.06, m_skin, segs=10, rings=8)
    # Eyes + Sparkles + Cheeks
    add_sphere("EyeL", (-0.10, -0.255, 1.18), 0.042, m_eye, segs=12, rings=8)
    add_sphere("EyeR", (0.10, -0.255, 1.18), 0.042, m_eye, segs=12, rings=8)
    add_sphere("ShineL", (-0.085, -0.29, 1.20), 0.014, m_shine, segs=8, rings=6)
    add_sphere("ShineR", (0.115, -0.29, 1.20), 0.014, m_shine, segs=8, rings=6)
    add_sphere("BlushL", (-0.17, -0.23, 1.10), 0.042, m_blush, scale=(1.1, 0.4, 0.7), segs=10, rings=6)
    add_sphere("BlushR", (0.17, -0.23, 1.10), 0.042, m_blush, scale=(1.1, 0.4, 0.7), segs=10, rings=6)

    # Hair styles
    hstyle = cfg.get("hstyle", "short")
    add_sphere("HairCap", (0, 0.03, 1.24), 0.30, m_hair, scale=(1.03, 0.98, 0.88), segs=18, rings=12)
    if hstyle == "long":
        add_sphere("HairBackL", (-0.22, 0.14, 1.04), 0.17, m_hair, scale=(0.8, 0.9, 1.65), segs=14, rings=10)
        add_sphere("HairBackR", (0.22, 0.14, 1.04), 0.17, m_hair, scale=(0.8, 0.9, 1.65), segs=14, rings=10)
        add_sphere("HairBackM", (0.0, 0.22, 1.02), 0.20, m_hair, scale=(1.2, 0.7, 1.65), segs=14, rings=10)
        add_sphere("HairBangs", (-0.06, -0.18, 1.38), 0.14, m_hair, scale=(1.5, 0.85, 0.65), segs=12, rings=8)
    elif hstyle == "curly":
        for i in range(7):
            ang = i * (2 * math.pi / 7)
            add_sphere(f"Curl_{i}", (math.cos(ang)*0.21, math.sin(ang)*0.19, 1.41 + (i%2)*0.05), 0.125, m_hair, segs=10, rings=8)
        add_sphere("CurlTop", (0, 0, 1.50), 0.14, m_hair, segs=10, rings=8)
    else:
        add_sphere("HairFront", (-0.05, -0.18, 1.38), 0.13, m_hair, scale=(1.45, 0.85, 0.65), segs=12, rings=8)

    # Beard
    if cfg.get("beard"):
        add_sphere("Beard", (0, -0.17, 0.99), 0.185, m_hair, scale=(1.05, 0.72, 0.78), segs=14, rings=10)

    # Accessories & Props
    acc = cfg.get("acc")
    if acc == "sunglasses":
        m_lens = make_mat("SunLens", "#121222", roughness=0.05, metallic=0.6, coat=1.0)
        m_fr = make_mat("SunFrame", "#ffd166", roughness=0.2, metallic=0.8)
        add_box("LensL", (-0.10, -0.28, 1.18), (0.14, 0.035, 0.085), m_lens, bevel=0.015)
        add_box("LensR", (0.10, -0.28, 1.18), (0.14, 0.035, 0.085), m_lens, bevel=0.015)
        add_box("Bridge", (0, -0.28, 1.20), (0.09, 0.025, 0.025), m_fr, bevel=0.005)
    elif acc == "glasses":
        m_fr = make_mat("GlassFrame", "#2a2438", roughness=0.25, metallic=0.5)
        add_torus("RimL", (-0.10, -0.28, 1.18), 0.075, 0.015, m_fr, rot=(math.pi/2, 0, 0), major_seg=18, minor_seg=8)
        add_torus("RimR", (0.10, -0.28, 1.18), 0.075, 0.015, m_fr, rot=(math.pi/2, 0, 0), major_seg=18, minor_seg=8)
        add_box("Bridge", (0, -0.28, 1.18), (0.06, 0.02, 0.02), m_fr, bevel=0.004)
    elif acc == "headphones":
        m_hp = make_mat("HPBand", "#261f38", roughness=0.3)
        m_pad = make_mat("HPPad", "#4deeff", roughness=0.25, emission=1.4)
        add_torus("Band", (0, 0, 1.24), 0.32, 0.035, m_hp, rot=(math.pi/2, 0, 0), major_seg=22, minor_seg=8)
        add_cyl("CupL", (-0.31, 0, 1.16), 0.105, 0.08, m_pad, rot=(0, math.pi/2, 0), verts=14)
        add_cyl("CupR", (0.31, 0, 1.16), 0.105, 0.08, m_pad, rot=(0, math.pi/2, 0), verts=14)
    elif acc == "chefhat":
        m_w = make_mat("ChefW", "#ffffff", roughness=0.55)
        add_cyl("HatBand", (0, 0, 1.46), 0.24, 0.16, m_w, verts=16)
        add_sphere("HatPuff", (0, 0, 1.66), 0.27, m_w, scale=(1.08, 1.08, 0.85), segs=16, rings=10)
    elif acc == "strawhat":
        m_st = make_mat("Straw", "#f2cf7e", roughness=0.7)
        m_rb = make_mat("StrawRib", "#ff5d8f", roughness=0.4)
        add_cyl("HatBrim", (0, 0, 1.42), 0.44, 0.04, m_st, verts=22)
        add_cyl("HatTop", (0, 0, 1.54), 0.24, 0.22, m_st, verts=18)
        add_cyl("HatRib", (0, 0, 1.46), 0.25, 0.06, m_rb, verts=18)
    elif acc == "crown":
        m_g = make_mat("CrownG", "#ffd042", roughness=0.2, metallic=0.85, emission=0.35)
        add_cyl("CrownB", (0, 0, 1.47), 0.21, 0.11, m_g, verts=16)
        for i in range(5):
            ang = i * (2 * math.pi / 5)
            add_cone(f"Sp_{i}", (math.cos(ang)*0.18, math.sin(ang)*0.18, 1.59), 0.06, 0.01, 0.15, m_g, verts=8)

    # Hand props!
    prop = cfg.get("prop")
    if prop == "beer":
        m_mug = make_mat("BeerGold", "#ffb400", roughness=0.2, coat=0.8, emission=0.25)
        m_foam = make_mat("BeerFoam", "#ffffff", roughness=0.7)
        add_cyl("Mug", (0.42, -0.10, 0.56), 0.075, 0.18, m_mug, verts=14)
        add_sphere("MugFoam", (0.42, -0.10, 0.67), 0.08, m_foam, scale=(1, 1, 0.65), segs=10, rings=8)
    elif prop == "phone":
        m_ph = make_mat("PhoneScr", "#6ee7ff", roughness=0.1, emission=1.6)
        add_box("Phone", (0.40, -0.14, 0.60), (0.09, 0.03, 0.16), m_ph, rot=(0.2, 0, -0.3), bevel=0.01)
    elif prop == "ball":
        m_bw = make_mat("BallW", "#ffffff", roughness=0.35)
        m_bb = make_mat("BallB", "#1c1c28", roughness=0.4)
        add_sphere("SoccerBall", (0.42, -0.06, 0.48), 0.15, m_bw, segs=14, rings=10)
        add_sphere("BallPatch", (0.42, -0.19, 0.50), 0.055, m_bb, segs=8, rings=6)
    elif prop == "laptop":
        m_lap = make_mat("LapBody", "#cfd8e8", roughness=0.25, metallic=0.8)
        m_scr = make_mat("LapScr", "#38f2c2", roughness=0.1, emission=1.8)
        add_box("LapBase", (0.38, -0.14, 0.52), (0.24, 0.18, 0.025), m_lap, bevel=0.005)
        add_box("LapLid", (0.38, -0.05, 0.61), (0.24, 0.025, 0.17), m_scr, rot=(-0.25, 0, 0), bevel=0.005)

    export_glb(os.path.join(MODEL_DIR, f"char_{cid}.glb"))
    render_studio_png(
        os.path.join(RENDER_DIR, f"char_{cid}.png"),
        cam_loc=(1.15, -2.55, 1.25),
        target=(0, 0, 0.88),
        lens=50, res=224, samples=22
    )


CHARS_SPEC = {
    "dario":  dict(skin="#ffd2ab", shirt="#ffb400", pants="#2b3859", hair="#4a2e1c", beard=True, acc="crown"),
    "doris":  dict(skin="#ffe2ca", shirt="#ff4d88", pants="#ffd6e8", hair="#f5d27a", hstyle="long", dress=True, acc="sunglasses", accent="#ffd166"),
    "tommy":  dict(skin="#ffdbb8", shirt="#38d9ff", pants="#222033", hair="#e6be5c", hstyle="curly", acc="headphones"),
    "ricca":  dict(skin="#e8b38c", shirt="#9b6bff", pants="#2d2942", hair="#3b2418", beard=True, hoodie=True, prop="beer"),
    "luca":   dict(skin="#f5c79e", shirt="#ffd147", pants="#325575", hair="#2e2018", acc="sunglasses"),
    "fede":   dict(skin="#ffd4b0", shirt="#ff7043", pants="#262c40", hair="#593622", bowtie=True, accent="#ffd166"),
    "ruben":  dict(skin="#ffdbb8", shirt="#34c769", pants="#2e4036", hair="#2f221c", acc="glasses"),
    "coppe":  dict(skin="#8c5432", shirt="#4a7dff", pants="#242f4d", hair="#1a1518", acc="sunglasses", prop="phone"),
    "franci": dict(skin="#ffe2ca", shirt="#ff80ab", pants="#ffe0ee", hair="#ecc66e", hstyle="long", dress=True, accent="#ffffff"),
    "gando":  dict(skin="#ffd8b8", shirt="#00c2a8", pants="#1f313b", hair="#2c221e", hoodie=True, acc="glasses", prop="laptop"),
    "pietro": dict(skin="#ffd5b2", shirt="#9c82ff", pants="#3e395e", hair="#9c703c", beard=True, acc="strawhat"),
    "tubo":   dict(skin="#e8b48c", shirt="#ff424e", pants="#282836", hair="#362218", beard=True, apron=True, acc="chefhat"),
    "marci":  dict(skin="#d99f72", shirt="#6ee048", pants="#1f4d30", hair="#2a1d16", prop="ball"),
}

if __name__ == "__main__":
    build_hamster_character("armandino")
    for cid, cfg in CHARS_SPEC.items():
        build_human_character(cid, cfg)
    print("ALL_14_CHARACTERS_AND_PORTRAITS_BUILT")
