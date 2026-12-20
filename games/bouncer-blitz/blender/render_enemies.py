"""
Build and render LUCONE — giant, towering, broad-shouldered bouncer modeled consistently from the reference photo
with SEAMLESS continuous anatomical meshes (zero ball-joint / sphere segmentation!) and rich clothing details
across all 10 Blender outfits:
  1. classic   — Photo Outfit! Black vintage crest tee + open cream/beige hoodie jacket + dark jeans
  2. enforcer  — Sleeveless Enforcer (ribbed olive tank, continuous muscular tattooed arms, cargo pants)
  3. master    — Martial Arts Master (tailored karate gi, crimson lapels, black belt, red headband)
  4. vip       — VIP Tactical Security (contoured Kevlar vest, SECURITY plates, shoulder radio, earpiece)
  5. tracksuit — 90s Retro Cobalt Tracksuit (twin white stripes, popped collar, smooth curved gold chain)
  6. chef      — Starred Chef Lucone (double-breasted coat, neckerchief, bistro apron, ladle, fluted toque!)
  7. biker     — Leather Biker Lucone (studded moto jacket, diagonal chrome zip, chain, buckled belt)
  8. samurai   — Shogun Samurai Lucone (curved O-Yoroi armor, tiered sode, Kabuto with curved crescent horns!)
  9. titan     — Iron Lucone (gunmetal plate armour with copper trim, riveted iron work glove, welder-amber lenses)
 10. boss      — FINAL BOSS: Lucone Colossus, the giant doorman (burgundy greatcoat, brass buttons, knitted scarf, peaked cap)
"""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_cycles_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_loft, add_tube_path,
    add_sculpted_shoe, add_sculpted_hand,
    render_spritesheet
)

ASSETS_DIR = os.path.join(SCRIPT_DIR, "..", "assets")


def add_lucone_eyeglasses(parent, head_radius, scale_body, tint="clear", frame_color=(0.05, 0.05, 0.07), y_override=None, z_offset=0.052):
    """Build Lucone's unmistakable sleek dark-framed rounded-rectangular eyeglasses from the photo."""
    g_root = make_empty("LuconeGlasses", (0, 0, z_offset * scale_body), parent=parent)
    y_front = y_override if y_override is not None else -(head_radius * 0.96)
    s = scale_body * 1.15

    frame_mat = make_mat(f"LuconeFrame_{tint}", frame_color, roughness=0.22, metallic=0.25 if tint == "clear" else 0.92)
    if tint == "clear":
        lens_mat = make_mat("LuconeLensClear", (0.76, 0.86, 0.95), roughness=0.05, metallic=0.16,
                            specular=0.95, emission=(0.16, 0.28, 0.40), emission_strength=0.18, coat=1.0)
    elif tint == "amber":
        lens_mat = make_mat("LuconeLensAmber", (0.42, 0.22, 0.04), roughness=0.05, metallic=0.55,
                            specular=1.0, emission=(1.0, 0.52, 0.10), emission_strength=0.60, coat=1.0)
    elif tint == "gold":
        lens_mat = make_mat("LuconeLensGold", (0.08, 0.14, 0.22), roughness=0.05, metallic=0.65,
                            specular=1.0, emission=(0.18, 0.56, 0.72), emission_strength=0.55, coat=1.0)
    else:
        lens_mat = make_mat(f"LuconeLens_{tint}", (0.14, 0.18, 0.26), roughness=0.05, metallic=0.45,
                            specular=0.98, emission=(0.18, 0.36, 0.52), emission_strength=0.30, coat=1.0)

    glint_mat = make_mat("LuconeGlassGlint", (0.96, 0.99, 1.0), roughness=0.05, emission=(0.96, 0.99, 1.0), emission_strength=1.8)

    # Keyhole bridge
    add_box("GBridge", (0.064 * s, 0.022 * s, 0.018 * s), (0, y_front - 0.010 * s, 0.024 * s), mat=frame_mat, parent=g_root, bevel=0.004)
    for side in (-1, 1):
        lx = side * 0.084 * s
        # Sleek continuous acetate rim built with tight rounded proportions
        add_box(f"GRimTop_{side}", (0.132 * s, 0.024 * s, 0.018 * s), (lx, y_front - 0.010 * s, 0.044 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        add_box(f"GRimBot_{side}", (0.122 * s, 0.022 * s, 0.015 * s), (lx, y_front - 0.008 * s, -0.040 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        add_box(f"GRimOut_{side}", (0.018 * s, 0.024 * s, 0.090 * s), (lx + side * 0.058 * s, y_front - 0.009 * s, 0.002 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        add_box(f"GRimIn_{side}", (0.016 * s, 0.022 * s, 0.086 * s), (lx - side * 0.055 * s, y_front - 0.009 * s, 0.002 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        # Lens pane & crisp specular glint
        add_box(f"GLens_{side}", (0.100 * s, 0.010 * s, 0.070 * s), (lx, y_front - 0.005 * s, 0.002 * s), mat=lens_mat, parent=g_root, bevel=0.004)
        add_box(f"GGlint_{side}", (0.042 * s, 0.007 * s, 0.010 * s), (lx - 0.016 * s, y_front - 0.014 * s, 0.018 * s), (0, math.radians(26), 0), mat=glint_mat, parent=g_root, bevel=0.002)
        # Sleek curved side temples reaching cleanly back over the ears
        add_tube_path(f"GArm_{side}", [
            (side * 0.144 * s, y_front - 0.004 * s, 0.026 * s, 0.009 * s, 0.011 * s),
            (side * 0.168 * s, y_front + 0.105 * s, 0.026 * s, 0.008 * s, 0.010 * s),
            (side * 0.162 * s, y_front + 0.215 * s, 0.016 * s, 0.007 * s, 0.009 * s),
            (side * 0.154 * s, y_front + 0.245 * s, -0.012 * s, 0.006 * s, 0.007 * s),
        ], segs=8, substeps=2, mat=frame_mat, parent=g_root)
    return g_root


def build_lucone_head(parent, scale_body, skin_mat, hair_mat, glasses_tint="clear", frame_color=(0.05, 0.05, 0.07), add_hair=True):
    """
    Build Lucone's seamless, realistic likeness from the reference photo (ONE continuous head loft, zero cheek balls!):
    - Fuller friendly-tough round face with natural smooth cheeks & solid jaw
    - Form-fitting trim short jawline & chin beard
    - Neat short dark brown hair loft with brushed front fringe
    - Expressive warm eyes, arched eyebrows, confident slight smirk & iconic dark-framed eyeglasses
    """
    sb = scale_body
    hr = 0.215 * sb
    eye_white = make_mat("LuconeEyeW", (0.92, 0.91, 0.89), roughness=0.30)
    eye_dark = make_mat("LuconeEyeP", (0.08, 0.05, 0.04), roughness=0.18)
    beard_mat = make_mat("LuconeBeard", (0.15, 0.10, 0.08), kind='fur')
    lip_mat = make_mat("LuconeMouth", (0.58, 0.36, 0.32), kind='skin')

    # ONE seamless sculpted head mesh (neck blend -> solid chin -> full cheeks -> brow -> rounded cranium)
    add_loft("LuconeHeadMesh", [
        (0, 0.008 * sb, -0.155 * sb, 0.135 * sb, 0.130 * sb, 0.0, 0.06),          # solid bull neck blend
        (0, -0.020 * sb, -0.115 * sb, 0.172 * sb, 0.178 * sb, 0.016 * sb, 0.16),  # chin & jaw base
        (0, -0.012 * sb, -0.048 * sb, 0.212 * sb, 0.205 * sb, 0.014 * sb, 0.14),  # full friendly cheeks
        (0, -0.004 * sb, 0.025 * sb, 0.218 * sb, 0.215 * sb, 0.010 * sb, 0.08),   # cheekbone & mid-face
        (0, 0.004 * sb, 0.098 * sb, 0.208 * sb, 0.212 * sb, 0.006 * sb, 0.06),    # brow & temples
        (0, 0.012 * sb, 0.175 * sb, 0.186 * sb, 0.198 * sb, 0.0, 0.04),           # upper forehead
        (0, 0.016 * sb, 0.228 * sb, 0.125 * sb, 0.142 * sb, 0.0, 0.02),           # crown
    ], segs=26, substeps=2, mat=skin_mat, parent=parent)

    # Smooth sculpted nose & tucked ears
    add_loft("LuconeNose", [
        (0, -0.206 * sb, 0.068 * sb, 0.019 * sb, 0.020 * sb),
        (0, -0.228 * sb, 0.022 * sb, 0.029 * sb, 0.026 * sb, 0.008 * sb, 0.12),
        (0, -0.216 * sb, -0.010 * sb, 0.032 * sb, 0.022 * sb, 0.004 * sb, 0.12),
    ], segs=12, substeps=1, mat=skin_mat, parent=parent)
    for side in (-1, 1):
        add_loft(f"LuconeEar_{side}", [
            (side * 0.212 * sb, 0.010 * sb, -0.018 * sb, 0.018 * sb, 0.028 * sb),
            (side * 0.224 * sb, 0.014 * sb, 0.030 * sb, 0.022 * sb, 0.038 * sb),
            (side * 0.210 * sb, 0.012 * sb, 0.075 * sb, 0.018 * sb, 0.026 * sb),
        ], segs=12, substeps=1, mat=skin_mat, parent=parent)

    # Continuous contoured jawline & chin beard hugging the lower face smoothly
    add_tube_path("LuconeBeardArc", [
        (-0.198 * sb, -0.010 * sb, 0.008 * sb, 0.020 * sb, 0.028 * sb),
        (-0.175 * sb, -0.095 * sb, -0.068 * sb, 0.032 * sb, 0.034 * sb),
        (-0.088 * sb, -0.178 * sb, -0.104 * sb, 0.036 * sb, 0.036 * sb),
        (0.0, -0.200 * sb, -0.112 * sb, 0.040 * sb, 0.038 * sb),
        (0.088 * sb, -0.178 * sb, -0.104 * sb, 0.036 * sb, 0.036 * sb),
        (0.175 * sb, -0.095 * sb, -0.068 * sb, 0.032 * sb, 0.034 * sb),
        (0.198 * sb, -0.010 * sb, 0.008 * sb, 0.020 * sb, 0.028 * sb),
    ], segs=12, substeps=3, mat=beard_mat, parent=parent)

    # Confident subtle smirk
    add_tube_path("LuconeSmirk", [
        (-0.052 * sb, -0.196 * sb, -0.056 * sb, 0.010 * sb),
        (0.0, -0.208 * sb, -0.062 * sb, 0.011 * sb),
        (0.055 * sb, -0.194 * sb, -0.052 * sb, 0.010 * sb),
    ], segs=8, substeps=2, mat=lip_mat, parent=parent)

    # Expressive eyes & smooth curved brows visible behind the eyeglasses
    for side in (-1, 1):
        add_sphere(f"EyeW_{side}", 0.031 * sb, (1.0, 0.42, 0.80), (side * 0.072 * sb, -0.198 * sb, 0.052 * sb), mat=eye_white, parent=parent, segs=14, rings=10)
        add_sphere(f"EyeP_{side}", 0.020 * sb, (0.95, 0.46, 0.90), (side * 0.071 * sb, -0.209 * sb, 0.052 * sb), mat=eye_dark, parent=parent, segs=12, rings=10)
        add_tube_path(f"Brow_{side}", [
            (side * 0.032 * sb, -0.206 * sb, 0.092 * sb, 0.010 * sb),
            (side * 0.075 * sb, -0.208 * sb, 0.102 * sb, 0.013 * sb),
            (side * 0.116 * sb, -0.190 * sb, 0.094 * sb, 0.009 * sb),
        ], segs=8, substeps=2, mat=hair_mat, parent=parent)

    if add_hair:
        # ONE continuous neat short-cropped dark brown hair loft (clean sides, slightly textured lifted front)
        add_loft("LuconeHairMesh", [
            (0, 0.050 * sb, 0.025 * sb, 0.196 * sb, 0.180 * sb, -0.032 * sb, 0.06),  # short tapered nape/sides
            (0, 0.034 * sb, 0.105 * sb, 0.214 * sb, 0.208 * sb, -0.018 * sb, 0.08),  # side contour
            (0, 0.014 * sb, 0.175 * sb, 0.206 * sb, 0.214 * sb, 0.012 * sb, 0.10),   # crown
            (0, -0.010 * sb, 0.232 * sb, 0.168 * sb, 0.188 * sb, 0.026 * sb, 0.12),  # neatly brushed top/front
        ], segs=24, substeps=2, flute_amp=0.022, flute_freq=9, mat=hair_mat, parent=parent)

    add_lucone_eyeglasses(parent, hr, sb, tint=glasses_tint, frame_color=frame_color, z_offset=0.052)
    return hr


def build_colossus_boss():
    """
    FINAL BOSS: Lucone Colossus, the giant doorman of the last club.
    Long burgundy greatcoat with a double row of brass buttons, gold epaulettes and a black belt,
    a thick mustard knitted scarf, big leather gloves, heavy boots and a peaked doorman cap
    over Lucone's own face and dark-framed glasses.
    """
    root = make_empty("Bouncer_boss", (0, 0, 0))
    sb = 1.62
    pelvis = make_empty("Pelvis", (0, 0, 0.72 * sb), parent=root)
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)

    coat = make_mat("ColossusCoat", (0.36, 0.06, 0.10), kind='fabric')
    coat_dark = make_mat("ColossusCoatDark", (0.22, 0.04, 0.07), kind='fabric')
    trousers = make_mat("ColossusTrousers", (0.08, 0.09, 0.14), kind='fabric')
    brass = make_mat("ColossusBrass", (0.86, 0.64, 0.22), kind='gold')
    leather = make_mat("ColossusLeather", (0.07, 0.07, 0.08), kind='leather')
    sole = make_mat("ColossusSole", (0.15, 0.15, 0.17), kind='fabric')
    scarf = make_mat("ColossusScarf", (0.86, 0.62, 0.16), kind='fabric')
    scarf_stripe = make_mat("ColossusScarfStripe", (0.16, 0.20, 0.30), kind='fabric')
    skin_mat = make_mat("LuconeSkinBoss", (0.82, 0.62, 0.50), kind='skin')
    hair_mat = make_mat("LuconeHairBoss", (0.14, 0.09, 0.07), kind='fur')

    # Heavy trouser legs and big laced boots
    leg_l = make_empty("LegL", (0.27 * sb, 0, -0.06), parent=pelvis)
    leg_r = make_empty("LegR", (-0.27 * sb, 0, -0.06), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_tube_path(f"ColLeg_{tag}", [
            (0, 0, 0.06 * sb, 0.20 * sb, 0.20 * sb),
            (0, -0.01 * sb, -0.24 * sb, 0.18 * sb, 0.18 * sb),
            (0, 0.0, -0.46 * sb, 0.155 * sb, 0.16 * sb),
            (0, 0.01 * sb, -0.62 * sb, 0.14 * sb, 0.145 * sb),
        ], segs=20, substeps=2, mat=trousers, parent=leg)
        add_sculpted_shoe(
            f"ColBoot_{tag}", leg,
            loc=(0, -0.02 * sb, -0.64 * sb),
            scale=(1.55 * sb, 1.40 * sb, 1.30 * sb),
            upper_mat=leather, sole_mat=sole, accent_mat=coat_dark, lace_mat=brass, is_boot=True)

    # One long greatcoat: broad shoulders, solid barrel chest, skirt flaring over the thighs
    add_loft("ColossusCoatBody", [
        (0, 0.02 * sb, -0.44 * sb, 0.64 * sb, 0.50 * sb, 0.02 * sb, 0.22),
        (0, 0.01 * sb, -0.12 * sb, 0.59 * sb, 0.47 * sb, 0.03 * sb, 0.24),
        (0, 0.00 * sb, 0.20 * sb, 0.61 * sb, 0.48 * sb, 0.04 * sb, 0.26),
        (0, 0.00 * sb, 0.50 * sb, 0.69 * sb, 0.50 * sb, 0.05 * sb, 0.30),
        (0, 0.01 * sb, 0.78 * sb, 0.68 * sb, 0.45 * sb, 0.02 * sb, 0.34),
        (0, 0.01 * sb, 0.92 * sb, 0.40 * sb, 0.33 * sb, 0.0, 0.18),
        (0, 0.01 * sb, 0.99 * sb, 0.22 * sb, 0.22 * sb, 0.0, 0.06),
    ], segs=28, substeps=2, mat=coat, parent=torso)

    # Darker front placket, double row of brass buttons, back vent
    add_box("CoatPlacket", (0.07 * sb, 0.03 * sb, 1.18 * sb), (0, -0.505 * sb, 0.18 * sb), mat=coat_dark, parent=torso, bevel=0.01)
    for bi, bz in enumerate((-0.02, 0.18, 0.38, 0.58)):
        for bx in (-0.17, 0.17):
            add_sphere(f"CoatButton_{bi}_{bx}", 0.038 * sb, (1, 0.55, 1), (bx * sb, -0.51 * sb, bz * sb), mat=brass, parent=torso, segs=12, rings=8)
    add_box("CoatBackVent", (0.035 * sb, 0.03 * sb, 0.40 * sb), (0, 0.515 * sb, -0.24 * sb), mat=coat_dark, parent=torso, bevel=0.008)

    # Wide black belt with a square brass buckle
    add_loft("CoatBelt", [
        (0, 0.01 * sb, 0.02 * sb, 0.605 * sb, 0.485 * sb, 0.035 * sb, 0.26),
        (0, 0.01 * sb, 0.11 * sb, 0.607 * sb, 0.487 * sb, 0.037 * sb, 0.26),
    ], segs=28, substeps=1, mat=leather, parent=torso)
    add_box("BeltBuckle", (0.16 * sb, 0.04 * sb, 0.12 * sb), (0, -0.53 * sb, 0.065 * sb), mat=brass, parent=torso, bevel=0.012)

    # Gold epaulettes with a short fringe
    for side in (-1, 1):
        add_box(f"Epaulette_{side}", (0.26 * sb, 0.30 * sb, 0.05 * sb), (side * 0.52 * sb, 0.0, 0.84 * sb),
                (0, side * math.radians(-14), 0), mat=brass, parent=torso, bevel=0.02)
        for fi, fy in enumerate((-0.11, -0.04, 0.04, 0.11)):
            add_cylinder(f"EpFringe_{side}_{fi}", 0.016 * sb, 0.012 * sb, 0.10 * sb,
                         (side * 0.65 * sb, fy * sb, 0.77 * sb), mat=brass, parent=torso, segs=8)

    # Thick knitted scarf wrapped around the neck, one striped tail hanging down the chest
    add_loft("ScarfWrap", [
        (0, 0.0, 0.86 * sb, 0.37 * sb, 0.33 * sb, 0.02 * sb, 0.10),
        (0, 0.0, 0.94 * sb, 0.36 * sb, 0.32 * sb, 0.02 * sb, 0.10),
        (0, 0.0, 1.01 * sb, 0.30 * sb, 0.28 * sb, 0.01 * sb, 0.08),
    ], segs=24, substeps=2, flute_amp=0.012, flute_freq=14, mat=scarf, parent=torso)
    add_box("ScarfTail", (0.17 * sb, 0.05 * sb, 0.46 * sb), (0.20 * sb, -0.53 * sb, 0.66 * sb),
            (math.radians(-6), math.radians(6), 0), mat=scarf, parent=torso, bevel=0.02)
    for si, sz in enumerate((0.52, 0.60)):
        add_box(f"ScarfStripe_{si}", (0.175 * sb, 0.055 * sb, 0.03 * sb), (0.205 * sb, -0.535 * sb, sz * sb),
                (math.radians(-6), math.radians(6), 0), mat=scarf_stripe, parent=torso, bevel=0.006)

    # Coat sleeves with brass-trimmed cuffs and big leather gloves
    arm_l = make_empty("ArmL", (0.62 * sb, -0.02, 0.66 * sb), parent=torso)
    arm_r = make_empty("ArmR", (-0.62 * sb, -0.02, 0.66 * sb), parent=torso)
    for arm, tag in ((arm_l, "L"), (arm_r, "R")):
        side_s = 1 if tag == "L" else -1
        add_tube_path(f"ColSleeve_{tag}", [
            (-side_s * 0.14 * sb, 0.02 * sb, 0.06 * sb, 0.20 * sb, 0.19 * sb),
            (side_s * 0.04 * sb, -0.04 * sb, -0.10 * sb, 0.19 * sb, 0.18 * sb),
            (side_s * 0.09 * sb, -0.18 * sb, -0.30 * sb, 0.17 * sb, 0.165 * sb),
            (side_s * 0.08 * sb, -0.34 * sb, -0.40 * sb, 0.16 * sb, 0.155 * sb),
        ], segs=18, substeps=3, mat=coat, parent=arm)
        add_cylinder(f"ColCuff_{tag}", 0.168 * sb, 0.168 * sb, 0.07 * sb,
                     (side_s * 0.08 * sb, -0.33 * sb, -0.40 * sb), (math.radians(80), 0, 0), mat=coat_dark, parent=arm, segs=20)
        add_cylinder(f"ColCuffTrim_{tag}", 0.172 * sb, 0.172 * sb, 0.02 * sb,
                     (side_s * 0.08 * sb, -0.30 * sb, -0.395 * sb), (math.radians(80), 0, 0), mat=brass, parent=arm, segs=20)
        add_sculpted_hand(f"ColGlove_{tag}", arm, loc=(side_s * 0.08 * sb, -0.44 * sb, -0.42 * sb),
                          rot=(math.radians(18), 0, side_s * math.radians(-8)), scale=1.85 * sb, mat=leather, is_fist=True)

    # Lucone's own face and glasses under a peaked doorman cap
    head = make_empty("Head", (0, -0.04, 1.06 * sb), parent=torso)
    hr = build_lucone_head(head, sb * 0.92, skin_mat, hair_mat, glasses_tint="clear", add_hair=True)
    add_cylinder("CapCrown", hr * 1.04, hr * 1.20, 0.15 * sb, (0, 0.02 * sb, hr * 0.80), mat=coat, parent=head, segs=28)
    add_cylinder("CapTop", hr * 1.20, hr * 1.18, 0.025 * sb, (0, 0.02 * sb, hr * 0.80 + 0.085 * sb), mat=coat_dark, parent=head, segs=28)
    add_cylinder("CapBand", hr * 1.06, hr * 1.06, 0.045 * sb, (0, 0.02 * sb, hr * 0.62), mat=leather, parent=head, segs=28)
    add_cylinder("CapCord", hr * 1.075, hr * 1.075, 0.014 * sb, (0, 0.02 * sb, hr * 0.66), mat=brass, parent=head, segs=28)
    add_sphere("CapVisor", hr * 0.62, (1.25, 0.85, 0.12), (0, -hr * 0.92, hr * 0.56), (math.radians(-14), 0, 0), mat=leather, parent=head, segs=20, rings=10)
    add_sphere("CapBadge", 0.045 * sb, (1, 0.5, 1), (0, -hr * 1.10, hr * 0.84), mat=brass, parent=head, segs=12, rings=8)

    return {
        "variant": "boss",
        "scale_body": sb,
        "root": root,
        "pelvis": pelvis,
        "torso": torso,
        "head": head,
        "leg_l": leg_l,
        "leg_r": leg_r,
        "arm_l": arm_l,
        "arm_r": arm_r,
    }


def build_bouncer(variant):
    """
    Build taller, wider, imposing LUCONE bouncer with SEAMLESS, continuous anatomical meshes
    (zero sphere-joint segmentation!) across all 10 richly detailed Blender outfits.
    """
    if variant == "boss":
        return build_colossus_boss()

    root = make_empty(f"Bouncer_{variant}", (0, 0, 0))

    scale_map = {
        "classic": 1.24,
        "enforcer": 1.20,
        "master": 1.24,
        "vip": 1.32,
        "tracksuit": 1.24,
        "chef": 1.26,
        "biker": 1.28,
        "samurai": 1.30,
        "titan": 1.44,
    }
    sb = scale_map.get(variant, 1.24)
    shoulder_w = (0.44 if variant not in ("vip", "samurai", "titan") else (0.50 if variant == "titan" else 0.47)) * (sb / 1.15)

    pelvis = make_empty("Pelvis", (0, 0, 0.78 * sb), parent=root)
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)

    skin_col = (0.82, 0.62, 0.50)
    skin_mat = make_mat(f"LuconeSkin_{variant}", skin_col, kind='skin')
    hair_mat = make_mat("LuconeHair", (0.14, 0.09, 0.07), kind='fur')

    black_fab = make_mat("BBlackFab", (0.07, 0.08, 0.10), kind='fabric')
    charcoal_fab = make_mat("BCharcoalFab", (0.14, 0.16, 0.20), kind='fabric')
    white_fab = make_mat("BWhiteFab", (0.90, 0.89, 0.86), kind='fabric')
    cream_fab = make_mat("BCreamFab", (0.82, 0.77, 0.68), kind='fabric')
    red_fab = make_mat("BRedFab", (0.68, 0.12, 0.15), kind='fabric')
    burgundy_fab = make_mat("BBurgundyFab", (0.42, 0.09, 0.14), kind='fabric')
    gold_mat = make_mat("BGold", (0.86, 0.66, 0.18), kind='gold')
    silver_mat = make_mat("BSilver", (0.78, 0.82, 0.86), kind='metal')
    leather_blk = make_mat("BLeatherBlk", (0.08, 0.08, 0.09), kind='leather')
    sole_dark = make_mat("BShoeSole", (0.16, 0.17, 0.20), kind='fabric')
    yellow_badge = make_mat("BYellowBadge", (0.92, 0.74, 0.12), kind='fabric', emission=(0.70, 0.52, 0.05), emission_strength=0.18)

    # Iron Lucone: dark gunmetal plates, weathered copper trim, bare steel work glove
    titan_blue = make_mat("IronPlate", (0.13, 0.14, 0.16), kind='metal', roughness=0.42, metallic=0.85)
    titan_gold = make_mat("IronCopperTrim", (0.62, 0.32, 0.18), kind='metal', roughness=0.36, metallic=0.88)
    iron_glove = make_mat("IronGlove", (0.46, 0.48, 0.52), kind='metal', roughness=0.30, metallic=0.92)
    rivet_mat = make_mat("IronRivet", (0.10, 0.10, 0.11), kind='metal', roughness=0.40, metallic=0.80)
    strap_mat = make_mat("IronStrap", (0.30, 0.18, 0.10), kind='leather')
    samurai_red = make_mat("SamuraiLacquer", (0.58, 0.08, 0.10), kind='leather', roughness=0.38, metallic=0.18)
    samurai_blk = make_mat("SamuraiIron", (0.09, 0.09, 0.12), kind='metal', roughness=0.36, metallic=0.78)

    # Variant base outfit materials
    if variant == "classic":
        pants_mat = make_mat("ClassicJeans", (0.12, 0.14, 0.20), kind='denim')
        chest_mat = black_fab
        sleeve_mat = cream_fab
        forearm_mat = cream_fab
    elif variant == "enforcer":
        pants_mat = make_mat("EnfCargo", (0.17, 0.20, 0.15), kind='denim')
        chest_mat = make_mat("EnfTank", (0.20, 0.24, 0.18), kind='fabric')
        sleeve_mat = skin_mat
        forearm_mat = skin_mat
    elif variant == "master":
        pants_mat = white_fab
        chest_mat = white_fab
        sleeve_mat = skin_mat
        forearm_mat = skin_mat
    elif variant == "vip":
        pants_mat = make_mat("VipPants", (0.10, 0.13, 0.18), kind='denim')
        chest_mat = make_mat("VipShirt", (0.12, 0.16, 0.24), kind='fabric')
        sleeve_mat = chest_mat
        forearm_mat = skin_mat
    elif variant == "tracksuit":
        track_blue = make_mat("TrackBlue", (0.12, 0.30, 0.68), kind='fabric', roughness=0.66)
        pants_mat = track_blue
        chest_mat = track_blue
        sleeve_mat = track_blue
        forearm_mat = track_blue
    elif variant == "chef":
        pants_mat = charcoal_fab
        chest_mat = white_fab
        sleeve_mat = white_fab
        forearm_mat = skin_mat
    elif variant == "biker":
        pants_mat = make_mat("BikerDenim", (0.09, 0.10, 0.14), kind='denim')
        chest_mat = leather_blk
        sleeve_mat = leather_blk
        forearm_mat = leather_blk
    elif variant == "samurai":
        pants_mat = samurai_blk
        chest_mat = samurai_red
        sleeve_mat = samurai_blk
        forearm_mat = samurai_red
    else:  # titan
        pants_mat = make_mat("IronPants", (0.16, 0.15, 0.13), kind='leather')
        chest_mat = titan_blue
        sleeve_mat = make_mat("IronUnderShirt", (0.20, 0.19, 0.17), kind='fabric')
        forearm_mat = skin_mat

    # --- Seamless Pelvis / Hip Basin (bridges torso & legs with zero gaps!) ---
    add_loft("PelvisBasin", [
        (0, 0.006 * sb, -0.10 * sb, 0.255 * sb, 0.175 * sb, 0.0, 0.24),
        (0, 0.004 * sb, 0.00 * sb, 0.305 * sb, 0.208 * sb, 0.010 * sb, 0.26),
        (0, 0.002 * sb, 0.095 * sb, 0.295 * sb, 0.200 * sb, 0.008 * sb, 0.26),
    ], segs=24, substeps=2, mat=pants_mat, parent=pelvis)

    # --- Seamless Single-Piece Broad Legs + Sculpted Boots / Sneakers ---
    hip_x = 0.185 * sb
    leg_l = make_empty("LegL", (hip_x, 0, -0.02), parent=pelvis)
    leg_r = make_empty("LegR", (-hip_x, 0, -0.02), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        side_s = 1 if tag == "L" else -1
        # ONE continuous smooth anatomical trouser leg (zero thigh/shin seam!)
        add_tube_path(f"LegMesh_{tag}", [
            (0.0, 0.0, 0.04 * sb, 0.146 * sb, 0.152 * sb),
            (0.0, -0.008 * sb, -0.17 * sb, 0.132 * sb, 0.138 * sb),
            (0.0, -0.016 * sb, -0.35 * sb, 0.108 * sb, 0.114 * sb),  # knee
            (0.0, 0.008 * sb, -0.50 * sb, 0.100 * sb, 0.106 * sb),   # calf
            (0.0, 0.010 * sb, -0.64 * sb, 0.084 * sb, 0.088 * sb),   # ankle hem
        ], segs=20, substeps=3, mat=pants_mat, parent=leg)

        if variant == "enforcer":
            # Cargo side utility pocket on outer thigh
            add_box(f"CargoPocket_{tag}", (0.042 * sb, 0.14 * sb, 0.16 * sb),
                    (side_s * 0.135 * sb, 0.0, -0.20 * sb), mat=pants_mat, parent=leg, bevel=0.012)
        elif variant == "tracksuit":
            add_tube_path(f"LegStripe_{tag}", [
                (side_s * 0.138 * sb, 0.0, -0.04 * sb, 0.018 * sb, 0.032 * sb),
                (side_s * 0.114 * sb, -0.010 * sb, -0.34 * sb, 0.016 * sb, 0.030 * sb),
                (side_s * 0.090 * sb, 0.008 * sb, -0.60 * sb, 0.015 * sb, 0.028 * sb),
            ], segs=8, substeps=2, mat=white_fab, parent=leg)
        elif variant == "titan":
            add_loft(f"Greave_{tag}", [
                (0, 0.008 * sb, -0.62 * sb, 0.094 * sb, 0.098 * sb, 0.006 * sb, 0.18),
                (0, 0.004 * sb, -0.46 * sb, 0.114 * sb, 0.118 * sb, 0.012 * sb, 0.22),
                (0, -0.010 * sb, -0.33 * sb, 0.118 * sb, 0.122 * sb, 0.018 * sb, 0.24),
            ], segs=18, substeps=2, mat=titan_gold, parent=leg)
        elif variant == "samurai":
            add_loft(f"Suneate_{tag}", [
                (0, 0.008 * sb, -0.62 * sb, 0.092 * sb, 0.096 * sb, 0.006 * sb, 0.18),
                (0, -0.004 * sb, -0.46 * sb, 0.110 * sb, 0.116 * sb, 0.012 * sb, 0.22),
                (0, -0.012 * sb, -0.34 * sb, 0.114 * sb, 0.118 * sb, 0.014 * sb, 0.24),
            ], segs=18, substeps=2, mat=samurai_red, parent=leg)
            add_box(f"GoldShinTrim_{tag}", (0.036 * sb, 0.118 * sb, 0.26 * sb), (0, -0.05 * sb, -0.48 * sb), mat=gold_mat, parent=leg, bevel=0.008)
        elif variant == "biker" and tag == "L":
            add_tube_path("WalletChain", [
                (0.115 * sb, -0.095 * sb, -0.01 * sb, 0.012 * sb),
                (0.155 * sb, -0.030 * sb, -0.15 * sb, 0.012 * sb),
                (0.128 * sb, 0.070 * sb, -0.04 * sb, 0.012 * sb),
            ], segs=8, substeps=3, mat=silver_mat, parent=leg)

        shoe_upper = white_fab if variant == "tracksuit" else (titan_blue if variant == "titan" else leather_blk)
        shoe_acc = charcoal_fab if variant != "tracksuit" else silver_mat
        add_sculpted_shoe(
            f"Boot_{tag}", leg,
            loc=(0, -0.010 * sb, -0.668 * sb),
            scale=(1.32 * sb, 1.24 * sb, 1.18 * sb),
            upper_mat=shoe_upper, sole_mat=sole_dark, accent_mat=shoe_acc,
            lace_mat=silver_mat if variant == "biker" else shoe_acc,
            is_boot=(variant not in ("tracksuit", "classic"))
        )

    # --- ONE Seamless, Linear, Broad Anatomical Torso (ZERO chest balls or box/cylinder shelf!) ---
    torso_w = shoulder_w * 0.86
    add_loft("LuconeTorsoMesh", [
        (0, 0.004 * sb, 0.00 * sb, 0.295 * sb, 0.202 * sb, 0.012 * sb, 0.28),          # waist base
        (0, 0.002 * sb, 0.16 * sb, 0.308 * sb, 0.214 * sb, 0.018 * sb, 0.28),          # strong midsection
        (0, -0.002 * sb, 0.34 * sb, torso_w * 0.96, 0.236 * sb, 0.032 * sb, 0.30),     # lower ribcage / broad chest
        (0, -0.006 * sb, 0.50 * sb, torso_w * 1.06, 0.244 * sb, 0.042 * sb, 0.32),     # broad imposing chest & upper back
        (0, 0.000 * sb, 0.62 * sb, torso_w * 0.94, 0.208 * sb, 0.018 * sb, 0.26),      # broad trapezius & shoulder slope
        (0, 0.006 * sb, 0.70 * sb, 0.178 * sb, 0.158 * sb, 0.0, 0.10),                 # collar / neck base
    ], segs=28, substeps=2, mat=chest_mat, parent=torso)

    # --- DETAILED SEAMLESS BLENDER OUTFITS ---
    if variant == "classic":
        # PHOTO OUTFIT: Continuous open cream/beige hoodie jacket over black graphic tee ("19.." circular red/white crest)
        for side in (-1, 1):
            add_loft(f"OpenHoodie_{side}", [
                (side * 0.22 * sb, 0.02 * sb, 0.00 * sb, 0.145 * sb, 0.220 * sb, 0.008 * sb, 0.32),
                (side * 0.24 * sb, 0.01 * sb, 0.28 * sb, 0.160 * sb, 0.242 * sb, 0.014 * sb, 0.32),
                (side * 0.25 * sb, 0.01 * sb, 0.56 * sb, 0.175 * sb, 0.235 * sb, 0.012 * sb, 0.30),
                (side * 0.16 * sb, 0.02 * sb, 0.67 * sb, 0.110 * sb, 0.170 * sb, 0.0, 0.20),
            ], segs=18, substeps=2, mat=cream_fab, parent=torso)
            # Hoodie drawstring hanging cleanly down each side
            add_tube_path(f"HoodString_{side}", [
                (side * 0.105 * sb, -0.220 * sb, 0.62 * sb, 0.010 * sb),
                (side * 0.112 * sb, -0.245 * sb, 0.48 * sb, 0.009 * sb),
                (side * 0.108 * sb, -0.240 * sb, 0.36 * sb, 0.009 * sb),
            ], segs=8, substeps=2, mat=white_fab, parent=torso)
        # Continuous hoodie back & draped hood behind neck
        add_loft("HoodieBack", [
            (0, 0.155 * sb, 0.00 * sb, 0.29 * sb, 0.085 * sb, 0.0, 0.30),
            (0, 0.175 * sb, 0.35 * sb, 0.35 * sb, 0.095 * sb, 0.0, 0.30),
            (0, 0.160 * sb, 0.62 * sb, 0.32 * sb, 0.095 * sb, 0.0, 0.24),
        ], segs=18, substeps=2, mat=cream_fab, parent=torso)
        add_loft("DrapedHood", [
            (0, 0.155 * sb, 0.56 * sb, 0.24 * sb, 0.14 * sb, 0.0, 0.16),
            (0, 0.175 * sb, 0.65 * sb, 0.28 * sb, 0.17 * sb, 0.0, 0.14),
            (0, 0.150 * sb, 0.72 * sb, 0.21 * sb, 0.14 * sb, 0.0, 0.10),
        ], segs=20, substeps=2, mat=cream_fab, parent=torso)
        # Vintage circular red/white crest print on black t-shirt chest!
        add_cylinder("TeeCrestOuter", 0.125 * sb, 0.125 * sb, 0.016 * sb,
                     (0, -0.275 * sb, 0.42 * sb), (math.pi / 2, 0, 0), mat=white_fab, parent=torso, segs=24)
        add_cylinder("TeeCrestInner", 0.098 * sb, 0.098 * sb, 0.020 * sb,
                     (0, -0.278 * sb, 0.42 * sb), (math.pi / 2, 0, 0), mat=red_fab, parent=torso, segs=24)
        add_box("TeeCrestBar", (0.148 * sb, 0.024 * sb, 0.036 * sb),
                (0, -0.282 * sb, 0.42 * sb), (0, math.radians(-12), 0), mat=white_fab, parent=torso, bevel=0.006)

    elif variant == "enforcer":
        # Continuous bare upper chest/shoulders rising seamlessly out of tank neckline
        add_loft("EnfUpperSkin", [
            (0, -0.02 * sb, 0.54 * sb, 0.25 * sb, 0.22 * sb, 0.03 * sb, 0.18),
            (0, -0.01 * sb, 0.64 * sb, 0.28 * sb, 0.19 * sb, 0.01 * sb, 0.16),
            (0, 0.005 * sb, 0.71 * sb, 0.17 * sb, 0.15 * sb, 0.0, 0.08),
        ], segs=22, substeps=2, mat=skin_mat, parent=torso)
        # Tank top shoulder straps
        for side in (-1, 1):
            add_tube_path(f"TankStrap_{side}", [
                (side * 0.16 * sb, -0.23 * sb, 0.52 * sb, 0.038 * sb, 0.016 * sb),
                (side * 0.18 * sb, -0.08 * sb, 0.66 * sb, 0.040 * sb, 0.016 * sb),
                (side * 0.16 * sb, 0.14 * sb, 0.62 * sb, 0.038 * sb, 0.016 * sb),
            ], segs=10, substeps=2, mat=chest_mat, parent=torso)
        ink_mat = make_mat("TattooInk", (0.08, 0.10, 0.14), kind='skin')
        add_box("ChestTat", (0.18 * sb, 0.020 * sb, 0.042 * sb), (0, -0.255 * sb, 0.59 * sb), mat=ink_mat, parent=torso, bevel=0.006)
        add_loft("EnfBelt", [
            (0, 0.004 * sb, 0.00 * sb, 0.305 * sb, 0.212 * sb, 0.010 * sb, 0.28),
            (0, 0.004 * sb, 0.07 * sb, 0.305 * sb, 0.212 * sb, 0.010 * sb, 0.28),
        ], segs=24, substeps=1, mat=leather_blk, parent=torso)
        add_box("EnfBuckle", (0.085 * sb, 0.035 * sb, 0.068 * sb), (0, -0.228 * sb, 0.035 * sb), mat=silver_mat, parent=torso, bevel=0.008)

    elif variant == "master":
        # Smooth V-neck bare chest inset + crimson stitched karate gi lapels
        add_box("BareChestV", (0.19 * sb, 0.07 * sb, 0.30 * sb), (0, -0.24 * sb, 0.50 * sb), mat=skin_mat, parent=torso, bevel=0.022)
        for side in (-1, 1):
            add_tube_path(f"GiLapel_{side}", [
                (side * 0.16 * sb, -0.14 * sb, 0.66 * sb, 0.036 * sb, 0.022 * sb),
                (side * 0.11 * sb, -0.265 * sb, 0.48 * sb, 0.038 * sb, 0.022 * sb),
                (side * 0.02 * sb, -0.255 * sb, 0.24 * sb, 0.036 * sb, 0.020 * sb),
            ], segs=10, substeps=2, mat=red_fab, parent=torso)
        # Wrapped Black Belt + knot + hanging tails
        add_loft("BlackBelt", [
            (0, 0.002 * sb, 0.08 * sb, 0.318 * sb, 0.222 * sb, 0.016 * sb, 0.28),
            (0, 0.002 * sb, 0.17 * sb, 0.320 * sb, 0.224 * sb, 0.016 * sb, 0.28),
        ], segs=24, substeps=1, mat=black_fab, parent=torso)
        add_box("BeltKnot", (0.13 * sb, 0.085 * sb, 0.095 * sb), (0, -0.255 * sb, 0.125 * sb), mat=black_fab, parent=torso, bevel=0.022)
        add_tube_path("BeltTailL", [(0.04 * sb, -0.26 * sb, 0.10 * sb, 0.032 * sb, 0.016 * sb), (0.09 * sb, -0.29 * sb, -0.08 * sb, 0.030 * sb, 0.014 * sb)], segs=8, substeps=2, mat=black_fab, parent=torso)
        add_tube_path("BeltTailR", [(-0.04 * sb, -0.26 * sb, 0.10 * sb, 0.032 * sb, 0.016 * sb), (-0.09 * sb, -0.28 * sb, -0.06 * sb, 0.030 * sb, 0.014 * sb)], segs=8, substeps=2, mat=black_fab, parent=torso)

    elif variant == "vip":
        # Contoured tactical Kevlar plate carrier hugging the seamless torso
        vest_mat = make_mat("KevlarVest", (0.07, 0.08, 0.10), kind='fabric', roughness=0.82)
        add_loft("VestCore", [
            (0, 0.000 * sb, 0.14 * sb, 0.335 * sb, 0.245 * sb, 0.022 * sb, 0.36),
            (0, -0.004 * sb, 0.42 * sb, torso_w * 1.06, 0.272 * sb, 0.030 * sb, 0.38),
            (0, 0.000 * sb, 0.62 * sb, torso_w * 0.90, 0.232 * sb, 0.014 * sb, 0.30),
        ], segs=24, substeps=2, mat=vest_mat, parent=torso)
        add_box("SecPlateFront", (0.40 * sb, 0.036 * sb, 0.098 * sb), (0, -0.298 * sb, 0.52 * sb), mat=yellow_badge, parent=torso, bevel=0.01)
        add_box("SecPlateBack", (0.44 * sb, 0.036 * sb, 0.108 * sb), (0, 0.276 * sb, 0.53 * sb), mat=yellow_badge, parent=torso, bevel=0.01)
        # Shoulder radio + antenna + utility pouches
        add_box("SecRadio", (0.075 * sb, 0.065 * sb, 0.135 * sb), (0.26 * sb, -0.26 * sb, 0.56 * sb), mat=charcoal_fab, parent=torso, bevel=0.012)
        add_cylinder("RadioAnt", 0.007 * sb, 0.005 * sb, 0.20 * sb, (0.28 * sb, -0.26 * sb, 0.70 * sb), mat=black_fab, parent=torso, segs=10)
        for side in (-1, 1):
            add_box(f"Pouch_{side}", (0.13 * sb, 0.075 * sb, 0.13 * sb), (side * 0.17 * sb, -0.282 * sb, 0.24 * sb), mat=charcoal_fab, parent=torso, bevel=0.018)

    elif variant == "tracksuit":
        add_box("TrackZip", (0.032 * sb, 0.025 * sb, 0.56 * sb), (0, -0.270 * sb, 0.36 * sb), mat=white_fab, parent=torso, bevel=0.006)
        add_loft("PoppedCollar", [
            (0, 0.008 * sb, 0.64 * sb, 0.195 * sb, 0.178 * sb, 0.0, 0.12),
            (0, 0.012 * sb, 0.74 * sb, 0.212 * sb, 0.192 * sb, 0.0, 0.12),
        ], segs=22, substeps=1, cap_top=False, mat=chest_mat, parent=torso)
        # Continuous smooth curved gold chain + medallion!
        add_tube_path("GoldChain", [
            (-0.145 * sb, -0.17 * sb, 0.64 * sb, 0.019 * sb),
            (-0.105 * sb, -0.275 * sb, 0.51 * sb, 0.020 * sb),
            (0.0, -0.295 * sb, 0.45 * sb, 0.021 * sb),
            (0.105 * sb, -0.275 * sb, 0.51 * sb, 0.020 * sb),
            (0.145 * sb, -0.17 * sb, 0.64 * sb, 0.019 * sb),
        ], segs=10, substeps=3, mat=gold_mat, parent=torso)
        add_cylinder("GoldMedallion", 0.062 * sb, 0.062 * sb, 0.020 * sb, (0, -0.305 * sb, 0.42 * sb), (math.pi / 2, 0, 0), mat=gold_mat, parent=torso, segs=20)

    elif variant == "chef":
        # Double-breasted tailored chef coat panel, twin neat button rows, crimson neckerchief, bistro apron & ladle
        add_box("ChefLapel", (0.26 * sb, 0.032 * sb, 0.46 * sb), (0.03 * sb, -0.258 * sb, 0.40 * sb), mat=cream_fab, parent=torso, bevel=0.012)
        for row_i, bz in enumerate((0.26, 0.36, 0.46, 0.56)):
            for side in (-1, 1):
                add_cylinder(f"ChefBtn_{row_i}_{side}", 0.018 * sb, 0.018 * sb, 0.014 * sb,
                             (side * 0.092 * sb, -0.278 * sb, bz * sb), (math.pi / 2, 0, 0), mat=black_fab, parent=torso, segs=12)
        # Silk crimson chef neckerchief wrapped cleanly around collar
        add_loft("ChefScarf", [
            (0, 0.002 * sb, 0.63 * sb, 0.195 * sb, 0.178 * sb, 0.012 * sb, 0.10),
            (0, 0.002 * sb, 0.71 * sb, 0.182 * sb, 0.168 * sb, 0.008 * sb, 0.08),
        ], segs=22, substeps=1, mat=red_fab, parent=torso)
        add_box("ScarfKnot", (0.10 * sb, 0.07 * sb, 0.09 * sb), (0, -0.22 * sb, 0.62 * sb), mat=red_fab, parent=torso, bevel=0.022)
        add_box("ScarfTail", (0.08 * sb, 0.032 * sb, 0.15 * sb), (0.02 * sb, -0.265 * sb, 0.50 * sb), (0, math.radians(-10), 0), mat=red_fab, parent=torso, bevel=0.010)
        # Black bistro apron wrapped smoothly around waist + pocket + steel ladle
        add_loft("ChefApronWaist", [
            (0, 0.002 * sb, -0.02 * sb, 0.312 * sb, 0.220 * sb, 0.016 * sb, 0.28),
            (0, 0.002 * sb, 0.14 * sb, 0.316 * sb, 0.222 * sb, 0.016 * sb, 0.28),
        ], segs=24, substeps=1, mat=black_fab, parent=torso)
        add_box("ChefApronFront", (0.46 * sb, 0.042 * sb, 0.32 * sb), (0, -0.242 * sb, -0.04 * sb), mat=black_fab, parent=torso, bevel=0.014)
        add_box("ApronPocket", (0.20 * sb, 0.035 * sb, 0.11 * sb), (0.10 * sb, -0.264 * sb, 0.02 * sb), mat=charcoal_fab, parent=torso, bevel=0.01)
        add_cylinder("ChefLadle", 0.015 * sb, 0.015 * sb, 0.24 * sb, (0.14 * sb, -0.275 * sb, 0.12 * sb), (0, math.radians(-18), 0), mat=silver_mat, parent=torso, segs=12)

    elif variant == "biker":
        # Studded black moto leather jacket: burgundy tee inset, notched lapels, diagonal chrome zip, epaulettes & buckle belt
        add_box("BikerTeeV", (0.18 * sb, 0.05 * sb, 0.36 * sb), (0, -0.252 * sb, 0.45 * sb), mat=burgundy_fab, parent=torso, bevel=0.012)
        for side in (-1, 1):
            add_box(f"MotoLapel_{side}", (0.13 * sb, 0.045 * sb, 0.24 * sb),
                    (side * 0.15 * sb, -0.270 * sb, 0.50 * sb), (0, side * math.radians(24), 0), mat=leather_blk, parent=torso, bevel=0.012)
            add_cylinder(f"LapelStud_{side}", 0.018 * sb, 0.018 * sb, 0.014 * sb,
                         (side * 0.19 * sb, -0.296 * sb, 0.54 * sb), (math.pi / 2, 0, 0), mat=silver_mat, parent=torso, segs=12)
            add_box(f"Epaulette_{side}", (0.15 * sb, 0.07 * sb, 0.032 * sb),
                    (side * 0.31 * sb, 0.0, 0.65 * sb), (0, side * math.radians(-14), 0), mat=leather_blk, parent=torso, bevel=0.008)
            add_cylinder(f"EpStud_{side}", 0.016 * sb, 0.016 * sb, 0.014 * sb, (side * 0.25 * sb, 0.0, 0.67 * sb), mat=silver_mat, parent=torso, segs=10)
        add_box("MotoZip", (0.024 * sb, 0.024 * sb, 0.44 * sb), (0.05 * sb, -0.275 * sb, 0.32 * sb), (0, math.radians(14), 0), mat=silver_mat, parent=torso, bevel=0.005)
        add_loft("BikerBelt", [
            (0, 0.002 * sb, 0.01 * sb, 0.308 * sb, 0.214 * sb, 0.014 * sb, 0.28),
            (0, 0.002 * sb, 0.09 * sb, 0.308 * sb, 0.214 * sb, 0.014 * sb, 0.28),
        ], segs=24, substeps=1, mat=leather_blk, parent=torso)
        add_box("BikerBuckle", (0.11 * sb, 0.042 * sb, 0.078 * sb), (0, -0.236 * sb, 0.05 * sb), mat=silver_mat, parent=torso, bevel=0.010)

    elif variant == "samurai":
        # Continuous curved O-Yoroi cuirass, horizontal gold lamellar ribs, curved tiered Sode shields, golden obi & tassets
        for li, lz in enumerate((0.24, 0.36, 0.48, 0.58)):
            add_loft(f"DoRib_{li}", [
                (0, -0.002 * sb, (lz - 0.018) * sb, torso_w * 1.07, 0.252 * sb, 0.036 * sb, 0.34),
                (0, -0.002 * sb, (lz + 0.018) * sb, torso_w * 1.07, 0.252 * sb, 0.036 * sb, 0.34),
            ], segs=24, substeps=1, mat=gold_mat if li % 2 == 0 else samurai_blk, parent=torso)
        for side in (-1, 1):
            for pi in range(3):
                add_box(f"Sode_{side}_{pi}", (0.072 * sb, 0.32 * sb, 0.13 * sb),
                        (side * (0.45 + pi * 0.02) * sb, 0, (0.62 - pi * 0.105) * sb),
                        (0, side * math.radians(-16), 0), mat=samurai_red if pi != 1 else gold_mat, parent=torso, bevel=0.014)
        add_loft("SamuraiObi", [
            (0, 0.002 * sb, 0.07 * sb, 0.322 * sb, 0.226 * sb, 0.016 * sb, 0.28),
            (0, 0.002 * sb, 0.17 * sb, 0.322 * sb, 0.226 * sb, 0.016 * sb, 0.28),
        ], segs=24, substeps=1, mat=gold_mat, parent=torso)
        for sx in (-0.19, 0.0, 0.19):
            add_box(f"KusazuriF_{sx}", (0.16 * sb, 0.044 * sb, 0.24 * sb),
                    (sx * sb, -0.255 * sb, -0.03 * sb), (math.radians(-10), 0, 0), mat=samurai_red, parent=torso, bevel=0.012)

    elif variant == "titan":
        # Riveted gunmetal plates with copper trim hugging the broad torso
        add_loft("TitanBreastplate", [
            (0, -0.004 * sb, 0.16 * sb, 0.34 * sb, 0.248 * sb, 0.026 * sb, 0.34),
            (0, -0.006 * sb, 0.48 * sb, torso_w * 1.09, 0.272 * sb, 0.045 * sb, 0.36),
            (0, 0.000 * sb, 0.65 * sb, torso_w * 0.94, 0.232 * sb, 0.022 * sb, 0.30),
        ], segs=24, substeps=2, mat=titan_blue, parent=torso)
        for ri, rz in enumerate((0.30, 0.42, 0.54)):
            add_box(f"IronBand_{ri}", (torso_w * 1.10, 0.05 * sb, 0.030 * sb), (0, -0.292 * sb, rz * sb), mat=titan_gold, parent=torso, bevel=0.010)
            for rx in (-0.22, 0.22):
                add_sphere(f"IronChestRivet_{ri}_{rx}", 0.020 * sb, (1, 0.6, 1), (rx * sb, -0.322 * sb, rz * sb), mat=rivet_mat, parent=torso, segs=10, rings=6)
        add_loft("TitanCollar", [
            (0, 0.004 * sb, 0.65 * sb, 0.25 * sb, 0.21 * sb, 0.01 * sb, 0.16),
            (0, 0.004 * sb, 0.74 * sb, 0.28 * sb, 0.23 * sb, 0.01 * sb, 0.16),
        ], segs=22, substeps=1, cap_top=False, mat=titan_gold, parent=torso)
        for side in (-1, 1):
            add_box(f"TitanPauldron_{side}", (0.26 * sb, 0.36 * sb, 0.16 * sb),
                    (side * 0.46 * sb, 0, 0.64 * sb), (0, side * math.radians(-20), 0), mat=titan_blue, parent=torso, bevel=0.042)
            add_box(f"IronPauldronEdge_{side}", (0.27 * sb, 0.37 * sb, 0.035 * sb),
                    (side * 0.47 * sb, 0, 0.58 * sb), (0, side * math.radians(-20), 0), mat=titan_gold, parent=torso, bevel=0.012)
        add_loft("TitanBelt", [
            (0, 0.002 * sb, 0.07 * sb, 0.325 * sb, 0.228 * sb, 0.016 * sb, 0.28),
            (0, 0.002 * sb, 0.16 * sb, 0.325 * sb, 0.228 * sb, 0.016 * sb, 0.28),
        ], segs=24, substeps=1, mat=titan_gold, parent=torso)
        add_box("TitanTassetF", (0.22 * sb, 0.052 * sb, 0.26 * sb), (0, -0.265 * sb, -0.02 * sb), mat=titan_gold, parent=torso, bevel=0.018)

    # --- SEAMLESS CONTINUOUS CURVED MUSCULAR ARMS (ZERO deltoid/bicep/forearm/fist ball joints!) ---
    arm_l = make_empty("ArmL", (shoulder_w * 0.94, 0, 0.56 * sb), parent=torso)
    arm_r = make_empty("ArmR", (-shoulder_w * 0.94, 0, 0.56 * sb), parent=torso)
    ink_mat = make_mat("TattooInk", (0.08, 0.10, 0.14), kind='skin')
    wrap_mat = make_mat("HandWrap", (0.84, 0.82, 0.76), kind='fabric')

    for arm, tag in ((arm_l, "L"), (arm_r, "R")):
        side_s = 1 if tag == "L" else -1
        is_gauntlet_arm = (variant == "titan" and tag == "L")

        # Continuous anatomical arm spline flowing smoothly OUT of torso shoulder -> elbow -> wrist!
        if sleeve_mat == forearm_mat and not is_gauntlet_arm:
            # Single seamless full-length sleeve OR full-length bare muscular arm
            add_tube_path(f"FullArm_{tag}", [
                (-side_s * 0.10 * sb, 0.01 * sb, 0.02 * sb, 0.145 * sb, 0.138 * sb),   # deep inside torso shoulder socket
                (side_s * 0.01 * sb, -0.01 * sb, -0.04 * sb, 0.138 * sb, 0.132 * sb),  # smooth deltoid taper
                (side_s * 0.04 * sb, -0.06 * sb, -0.22 * sb, 0.118 * sb, 0.114 * sb),  # upper arm
                (side_s * 0.04 * sb, -0.14 * sb, -0.34 * sb, 0.106 * sb, 0.104 * sb),  # elbow curve
                (side_s * 0.03 * sb, -0.32 * sb, -0.43 * sb, 0.088 * sb, 0.086 * sb),  # wrist
            ], segs=18, substeps=3, mat=sleeve_mat, parent=arm)
        else:
            # Upper sleeve transitioning cleanly into continuous bare forearm (or the iron work glove)
            add_tube_path(f"UpperSleeve_{tag}", [
                (-side_s * 0.10 * sb, 0.01 * sb, 0.02 * sb, 0.148 * sb, 0.140 * sb),
                (side_s * 0.01 * sb, -0.01 * sb, -0.04 * sb, 0.142 * sb, 0.136 * sb),
                (side_s * 0.04 * sb, -0.06 * sb, -0.21 * sb, 0.124 * sb, 0.120 * sb),
            ], segs=18, substeps=3, mat=sleeve_mat, parent=arm)

            fa_mat = iron_glove if is_gauntlet_arm else forearm_mat
            fa_r1 = (0.148 if is_gauntlet_arm else 0.112) * sb
            fa_r2 = (0.132 if is_gauntlet_arm else 0.088) * sb
            add_tube_path(f"LowerArm_{tag}", [
                (side_s * 0.04 * sb, -0.04 * sb, -0.16 * sb, fa_r1 * 0.94, fa_r1 * 0.92),
                (side_s * 0.04 * sb, -0.13 * sb, -0.33 * sb, fa_r1, fa_r1 * 0.96),
                (side_s * 0.03 * sb, -0.32 * sb, -0.43 * sb, fa_r2, fa_r2 * 0.95),
            ], segs=18, substeps=3, mat=fa_mat, parent=arm)

        # Sculpted Hand / Fist / iron glove
        fist_m = iron_glove if is_gauntlet_arm else (leather_blk if variant == "biker" else (wrap_mat if variant == "master" else skin_mat))
        fist_scale = (1.65 if is_gauntlet_arm else 1.18) * sb
        add_sculpted_hand(f"Fist_{tag}", arm, loc=(side_s * 0.025 * sb, -0.37 * sb, -0.45 * sb),
                          rot=(math.radians(18), 0, side_s * math.radians(-8)), scale=fist_scale, mat=fist_m, is_fist=True)

        if is_gauntlet_arm:
            # Plain riveted iron work glove: leather strap cuff and dark knuckle rivets, no ornaments
            add_cylinder("IronGloveStrap", 0.160 * sb, 0.150 * sb, 0.075 * sb,
                         (0.04 * sb, -0.15 * sb, -0.33 * sb), (math.radians(66), 0, 0), mat=strap_mat, parent=arm, segs=20)
            add_box("IronGloveBuckle", (0.06 * sb, 0.03 * sb, 0.05 * sb), (0.04 * sb, -0.12 * sb, -0.27 * sb), mat=rivet_mat, parent=arm, bevel=0.006)
            for ki, kx in enumerate((-0.075, -0.025, 0.025, 0.075)):
                add_sphere(f"IronKnuckle_{ki}", 0.024 * sb, (1, 1, 0.8), (kx * sb + 0.02 * sb, -0.45 * sb, -0.40 * sb), mat=rivet_mat, parent=arm, segs=10, rings=6)

        if variant == "enforcer":
            add_cylinder(f"TatBand1_{tag}", 0.124 * sb, 0.122 * sb, 0.068 * sb, (side_s * 0.04 * sb, -0.06 * sb, -0.21 * sb), (math.radians(22), 0, 0), mat=ink_mat, parent=arm, segs=18)
            add_cylinder(f"TatBand2_{tag}", 0.104 * sb, 0.100 * sb, 0.062 * sb, (side_s * 0.035 * sb, -0.22 * sb, -0.38 * sb), (math.radians(66), 0, 0), mat=ink_mat, parent=arm, segs=18)
        elif variant == "tracksuit":
            add_tube_path(f"ArmStripe_{tag}", [
                (side_s * 0.140 * sb, -0.01 * sb, -0.03 * sb, 0.016 * sb, 0.028 * sb),
                (side_s * 0.158 * sb, -0.06 * sb, -0.22 * sb, 0.015 * sb, 0.026 * sb),
                (side_s * 0.142 * sb, -0.14 * sb, -0.34 * sb, 0.014 * sb, 0.024 * sb),
                (side_s * 0.118 * sb, -0.30 * sb, -0.42 * sb, 0.013 * sb, 0.022 * sb),
            ], segs=8, substeps=2, mat=white_fab, parent=arm)
        elif variant == "chef":
            add_cylinder(f"RolledCuff_{tag}", 0.130 * sb, 0.128 * sb, 0.062 * sb, (side_s * 0.04 * sb, -0.07 * sb, -0.21 * sb), (math.radians(28), 0, 0), mat=cream_fab, parent=arm, segs=18)
        elif variant == "biker":
            add_cylinder(f"BikerCuff_{tag}", 0.094 * sb, 0.094 * sb, 0.042 * sb, (side_s * 0.03 * sb, -0.30 * sb, -0.42 * sb), (math.radians(66), 0, 0), mat=silver_mat, parent=arm, segs=16)

    # --- SEAMLESS CONSISTENT LUCONE HEAD + OUTFIT HEADGEAR ---
    head = make_empty("Head", (0, -0.015, 0.79 * sb), parent=torso)
    add_loft("BullNeck", [
        (0, 0.012 * sb, -0.175 * sb, 0.165 * sb, 0.152 * sb),
        (0, 0.010 * sb, -0.105 * sb, 0.142 * sb, 0.136 * sb),
        (0, 0.008 * sb, -0.040 * sb, 0.136 * sb, 0.132 * sb),
    ], segs=22, substeps=2, mat=skin_mat, parent=head)

    glasses_tint = "amber" if variant == "titan" else "clear"
    frame_col = (0.10, 0.10, 0.11) if variant == "titan" else (0.05, 0.05, 0.07)
    hr = build_lucone_head(head, sb, skin_mat, hair_mat, glasses_tint=glasses_tint, frame_color=frame_col, add_hair=True)

    # Variant-specific headgear
    if variant == "vip":
        add_sphere("Earpiece", 0.034 * sb, (1, 1, 1), (-hr * 1.02, -0.01, 0.03 * sb), mat=white_fab, parent=head, segs=12, rings=8)
        add_tube_path("EarWire", [
            (-hr * 1.00, 0.01 * sb, 0.02 * sb, 0.010 * sb),
            (-hr * 0.96, 0.04 * sb, -0.07 * sb, 0.010 * sb),
            (-hr * 0.85, 0.02 * sb, -0.16 * sb, 0.010 * sb),
        ], segs=8, substeps=2, mat=white_fab, parent=head)
    elif variant == "master":
        add_loft("Headband", [
            (0, 0.008 * sb, 0.120 * sb, hr * 1.04, hr * 1.04, 0.0, 0.06),
            (0, 0.008 * sb, 0.178 * sb, hr * 1.03, hr * 1.03, 0.0, 0.06),
        ], segs=24, substeps=1, cap_bottom=False, cap_top=False, mat=red_fab, parent=head)
        add_tube_path("BandTail1", [(0.02 * sb, hr * 1.02, 0.145 * sb, 0.024 * sb, 0.010 * sb), (0.08 * sb, hr * 1.55, 0.09 * sb, 0.022 * sb, 0.009 * sb), (0.12 * sb, hr * 2.05, 0.02 * sb, 0.018 * sb, 0.008 * sb)], segs=8, substeps=2, mat=red_fab, parent=head)
        add_tube_path("BandTail2", [(-0.02 * sb, hr * 1.02, 0.140 * sb, 0.024 * sb, 0.010 * sb), (-0.08 * sb, hr * 1.48, 0.06 * sb, 0.022 * sb, 0.009 * sb), (-0.11 * sb, hr * 1.92, -0.02 * sb, 0.018 * sb, 0.008 * sb)], segs=8, substeps=2, mat=red_fab, parent=head)
    elif variant == "chef":
        # ONE continuous fluted Michelin Chef Toque Hat (ZERO sphere blobs!)
        add_loft("ChefToqueMesh", [
            (0, 0.010 * sb, 0.175 * sb, hr * 0.98, hr * 1.00, 0.0, 0.04),
            (0, 0.010 * sb, 0.305 * sb, hr * 1.02, hr * 1.04, 0.0, 0.04),
            (0, 0.010 * sb, 0.370 * sb, hr * 1.32, hr * 1.30, 0.0, 0.04),
            (0, 0.010 * sb, 0.465 * sb, hr * 1.34, hr * 1.32, 0.0, 0.04),
            (0, 0.010 * sb, 0.545 * sb, hr * 1.06, hr * 1.04, 0.0, 0.04),
        ], segs=30, substeps=2, flute_amp=0.055, flute_freq=10, mat=white_fab, parent=head)
    elif variant == "samurai":
        # Seamless Samurai Kabuto Helmet + sweeping curved golden Kuwagata crescent horns!
        add_loft("KabutoDome", [
            (0, 0.025 * sb, 0.115 * sb, hr * 1.18, hr * 1.22, -0.01 * sb, 0.06),
            (0, 0.020 * sb, 0.195 * sb, hr * 1.08, hr * 1.12, 0.0, 0.04),
            (0, 0.015 * sb, 0.280 * sb, hr * 0.78, hr * 0.82, 0.0, 0.04),
        ], segs=24, substeps=2, mat=samurai_blk, parent=head)
        add_loft("KabutoSkirt", [
            (0, 0.065 * sb, 0.02 * sb, hr * 1.30, hr * 1.18, -0.04 * sb, 0.10),
            (0, 0.045 * sb, 0.125 * sb, hr * 1.18, hr * 1.12, -0.02 * sb, 0.08),
        ], segs=22, substeps=1, cap_bottom=False, cap_top=False, mat=samurai_red, parent=head)
        add_sphere("CrestHub", 0.050 * sb, (1, 0.5, 1), (0, -hr * 1.06, 0.20 * sb), mat=gold_mat, parent=head, segs=14, rings=8)
        for side in (-1, 1):
            add_tube_path(f"Kuwagata_{side}", [
                (side * 0.03 * sb, -hr * 1.06, 0.21 * sb, 0.022 * sb, 0.012 * sb),
                (side * 0.13 * sb, -hr * 1.08, 0.29 * sb, 0.026 * sb, 0.012 * sb),
                (side * 0.22 * sb, -hr * 1.04, 0.42 * sb, 0.018 * sb, 0.010 * sb),
                (side * 0.19 * sb, -hr * 1.00, 0.52 * sb, 0.008 * sb, 0.006 * sb),
            ], segs=10, substeps=3, mat=gold_mat, parent=head)
    elif variant == "titan":
        # Low riveted iron skull-cap with a short front brim (no crest)
        add_loft("IronCap", [
            (0, 0.015 * sb, 0.150 * sb, hr * 1.04, hr * 1.08, 0.0, 0.10),
            (0, 0.015 * sb, 0.205 * sb, hr * 0.98, hr * 1.02, 0.0, 0.08),
            (0, 0.014 * sb, 0.250 * sb, hr * 0.62, hr * 0.66, 0.0, 0.04),
        ], segs=24, substeps=2, mat=titan_blue, parent=head)
        add_cylinder("IronCapBand", hr * 1.07, hr * 1.07, 0.034 * sb, (0, 0.015 * sb, 0.155 * sb), mat=titan_gold, parent=head, segs=24)
        add_box("IronCapBrim", (hr * 1.30, hr * 0.42, 0.018 * sb), (0, -hr * 0.98, 0.150 * sb), (math.radians(-8), 0, 0), mat=titan_blue, parent=head, bevel=0.008)
        for side in (-1, 1):
            add_sphere(f"IronCapRivet_{side}", 0.020 * sb, (1, 1, 1), (side * hr * 1.05, 0.0, 0.17 * sb), mat=rivet_mat, parent=head, segs=10, rings=6)

    return {
        "variant": variant,
        "scale_body": sb,
        "root": root,
        "pelvis": pelvis,
        "torso": torso,
        "head": head,
        "leg_l": leg_l,
        "leg_r": leg_r,
        "arm_l": arm_l,
        "arm_r": arm_r,
    }


def apply_bouncer_pose(parts, frame_idx):
    sb = parts["scale_body"]
    variant = parts["variant"]
    base_z = (0.72 if variant == "boss" else 0.78) * sb

    parts["pelvis"].location = (0, 0, base_z)
    parts["pelvis"].rotation_euler = (0, 0, 0)
    parts["torso"].rotation_euler = (math.radians(8), 0, 0)
    parts["head"].rotation_euler = (math.radians(-22), 0, 0)
    parts["leg_l"].rotation_euler = (0, 0, 0)
    parts["leg_r"].rotation_euler = (0, 0, 0)
    parts["arm_l"].rotation_euler = (0, 0, 0)
    parts["arm_r"].rotation_euler = (0, 0, 0)

    if frame_idx in (0, 1, 2, 3):
        phase = frame_idx * (math.pi / 2.0)
        stride = math.sin(phase)
        stomp = abs(math.cos(phase)) * 0.08 * sb
        parts["pelvis"].location = (0, 0, base_z + stomp)
        parts["torso"].rotation_euler = (math.radians(12), 0, stride * 0.14)
        parts["leg_l"].rotation_euler = (stride * 0.62, 0, 0)
        parts["leg_r"].rotation_euler = (-stride * 0.62, 0, 0)
        parts["arm_l"].rotation_euler = (-stride * 0.56 + 0.22, 0, 0)
        parts["arm_r"].rotation_euler = (stride * 0.56 + 0.22, 0, 0)

    elif frame_idx == 4:
        if variant in ("master", "samurai"):
            parts["pelvis"].location = (0, -0.14, 0.94 * sb)
            parts["pelvis"].rotation_euler = (math.radians(-20), 0, math.radians(16))
            parts["torso"].rotation_euler = (math.radians(8), 0, math.radians(-18))
            parts["leg_r"].rotation_euler = (math.radians(102), 0, math.radians(8))
            parts["leg_l"].rotation_euler = (math.radians(-42), 0, 0)
            parts["arm_l"].rotation_euler = (math.radians(65), math.radians(-25), 0)
            parts["arm_r"].rotation_euler = (math.radians(-35), math.radians(30), 0)
        elif variant == "titan":
            parts["pelvis"].location = (0, -0.12, 0.78 * sb)
            parts["torso"].rotation_euler = (math.radians(22), 0, math.radians(-28))
            parts["arm_l"].rotation_euler = (math.radians(108), math.radians(-12), 0)
            parts["arm_r"].rotation_euler = (math.radians(-28), math.radians(20), 0)
        elif variant == "boss":
            parts["pelvis"].location = (0, -0.18, 1.05 * sb)
            parts["pelvis"].rotation_euler = (math.radians(36), 0, 0)
            parts["arm_l"].rotation_euler = (math.radians(85), math.radians(-32), 0)
            parts["arm_r"].rotation_euler = (math.radians(85), math.radians(32), 0)
            parts["leg_l"].rotation_euler = (math.radians(-35), 0, 0)
            parts["leg_r"].rotation_euler = (math.radians(-35), 0, 0)
        else:
            parts["pelvis"].location = (0, -0.12, 0.75 * sb)
            parts["torso"].rotation_euler = (math.radians(22), 0, math.radians(26))
            parts["leg_l"].rotation_euler = (0.52, 0, 0)
            parts["leg_r"].rotation_euler = (-0.50, 0, 0)
            parts["arm_r"].rotation_euler = (math.radians(95), 0, math.radians(-18))
            parts["arm_l"].rotation_euler = (math.radians(-30), 0, math.radians(24))

    elif frame_idx == 5:
        parts["pelvis"].location = (0, 0.16, 0.42 * sb)
        parts["pelvis"].rotation_euler = (math.radians(-78), math.radians(12), 0)
        parts["torso"].rotation_euler = (math.radians(-10), 0, math.radians(-14))
        parts["head"].rotation_euler = (math.radians(-16), math.radians(18), 0)
        parts["leg_l"].rotation_euler = (math.radians(40), math.radians(15), 0)
        parts["leg_r"].rotation_euler = (math.radians(25), math.radians(-22), 0)
        parts["arm_l"].rotation_euler = (math.radians(115), math.radians(-42), 0)
        parts["arm_r"].rotation_euler = (math.radians(102), math.radians(50), 0)


def render_all(only=None):
    os.makedirs(ASSETS_DIR, exist_ok=True)
    specs = [
        ("classic", 176, 3.85, 1.22),
        ("enforcer", 176, 3.75, 1.18),
        ("master", 176, 3.90, 1.22),
        ("vip", 192, 4.15, 1.28),
        ("tracksuit", 176, 3.85, 1.22),
        ("chef", 192, 4.35, 1.38),
        ("biker", 176, 4.00, 1.26),
        ("samurai", 192, 4.35, 1.36),
        ("titan", 208, 4.55, 1.40),
        ("boss", 240, 5.55, 1.54),
    ]
    for variant, cell, ortho_scale, cam_z in specs:
        if only and variant not in only:
            continue
        clear_scene()
        scene, _ = setup_cycles_scene(res_x=cell, res_y=cell, samples=16, ortho_scale=ortho_scale, cam_z_center=cam_z)
        parts = build_bouncer(variant)
        out_path = os.path.join(ASSETS_DIR, f"bouncer_{variant}.png")
        render_spritesheet(
            scene=scene,
            root_obj=parts["root"],
            pose_fn=lambda f, p=parts: apply_bouncer_pose(p, f),
            num_dirs=8,
            num_frames=6,
            cell_w=cell,
            cell_h=cell,
            out_path=out_path,
            outline_px=2,
        )


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
    render_all(set(argv) or None)
