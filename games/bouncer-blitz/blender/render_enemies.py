"""Realistic PBR muscular bouncers + Armored Thanos-style Titan (Golden Gauntlet!) + Snorlax Final Boss."""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_cycles_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_tapered_limb,
    add_sculpted_head, add_glasses, render_spritesheet
)

ASSETS_DIR = os.path.join(SCRIPT_DIR, "..", "assets")


def build_snorlax_boss():
    """
    Final Boss: Colossal muscular bouncer dressed in a plush/realistic Snorlax costume!
    Features deep teal-blue plush fabric torso, huge cream oval belly, Snorlax hooded head with
    pointed ears, cream padded paws with claws, and iconic oversized gold-rimmed sunglasses!
    """
    root = make_empty("Bouncer_boss", (0, 0, 0))
    sb = 1.38
    pelvis = make_empty("Pelvis", (0, 0, 0.72 * sb), parent=root)
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)

    teal_fur = make_mat("SnorlaxTeal", (0.11, 0.29, 0.34), kind='fur')
    teal_dark = make_mat("SnorlaxTealDark", (0.07, 0.20, 0.25), kind='fur')
    cream_fur = make_mat("SnorlaxCream", (0.88, 0.83, 0.69), kind='fur')
    claw_mat = make_mat("SnorlaxClaw", (0.90, 0.88, 0.82), kind='leather')
    pad_mat = make_mat("SnorlaxPad", (0.58, 0.44, 0.30), kind='fabric')
    mouth_mat = make_mat("SnorlaxMouth", (0.14, 0.08, 0.08), kind='fabric')
    fang_mat = make_mat("SnorlaxFang", (0.94, 0.93, 0.89), kind='leather')

    # --- Heavy Wide Snorlax Legs & Cream Padded Feet with Claws ---
    leg_l = make_empty("LegL", (0.34 * sb, 0, -0.08), parent=pelvis)
    leg_r = make_empty("LegR", (-0.34 * sb, 0, -0.08), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_tapered_limb(f"Thigh_{tag}", 0.24 * sb, 0.19 * sb, 0.30 * sb, (0, 0, -0.18 * sb), mat=teal_fur, parent=leg)
        add_sphere(f"Foot_{tag}", 0.22 * sb, (1.05, 1.32, 0.68), (0, -0.08 * sb, -0.44 * sb), mat=cream_fur, parent=leg)
        add_sphere(f"FootPad_{tag}", 0.14 * sb, (0.95, 1.05, 0.32), (0, -0.06 * sb, -0.52 * sb), mat=pad_mat, parent=leg)
        for ci, cx in enumerate((-0.09, 0.0, 0.09)):
            add_tapered_limb(f"ToeClaw_{tag}_{ci}", 0.032 * sb, 0.008 * sb, 0.10 * sb,
                             (cx * sb, -0.33 * sb, -0.45 * sb), (math.radians(-78), 0, 0), mat=claw_mat, parent=leg, segs=8)

    # --- Colossal Round Snorlax Body + Iconic Huge Cream Belly ---
    add_sphere("SnorlaxBody", 0.66 * sb, (1.08, 0.92, 1.06), (0, 0.02, 0.36 * sb), mat=teal_fur, parent=torso, segs=22, rings=14)
    add_sphere("SnorlaxBelly", 0.54 * sb, (0.96, 0.62, 0.94), (0, -0.34 * sb, 0.32 * sb), mat=cream_fur, parent=torso, segs=20, rings=14)
    # Subtle plush costume seam / zipper detail on back so it reads like a massive Snorlax bouncer suit!
    add_box("SuitSeam", (0.04 * sb, 0.05 * sb, 0.95 * sb), (0, 0.60 * sb, 0.38 * sb), mat=teal_dark, parent=torso, bevel=0.01)

    # --- Heavy Snorlax Arms with Claws ---
    arm_l = make_empty("ArmL", (0.64 * sb, -0.04, 0.56 * sb), parent=torso)
    arm_r = make_empty("ArmR", (-0.64 * sb, -0.04, 0.56 * sb), parent=torso)
    for arm, tag in ((arm_l, "L"), (arm_r, "R")):
        side_s = 1 if tag == "L" else -1
        add_tapered_limb(f"SnArm_{tag}", 0.21 * sb, 0.17 * sb, 0.48 * sb,
                         (side_s * 0.06 * sb, -0.14 * sb, -0.16 * sb), (math.radians(46), 0, side_s * math.radians(-16)),
                         mat=teal_fur, parent=arm)
        add_sphere(f"SnPaw_{tag}", 0.17 * sb, (1.0, 1.12, 0.92), (side_s * 0.10 * sb, -0.34 * sb, -0.34 * sb), mat=teal_fur, parent=arm)
        for ci, cx in enumerate((-0.07, 0.0, 0.07)):
            add_tapered_limb(f"HandClaw_{tag}_{ci}", 0.026 * sb, 0.007 * sb, 0.09 * sb,
                             (side_s * 0.10 * sb + cx * sb, -0.49 * sb, -0.37 * sb), (math.radians(-70), 0, 0),
                             mat=claw_mat, parent=arm, segs=8)

    # --- Iconic Snorlax Head, Pointed Ears, Cream Face, Little Fangs & Boss Sunglasses! ---
    head = make_empty("Head", (0, -0.06, 0.98 * sb), parent=torso)
    hr = 0.34 * sb
    add_sphere("SnSkull", hr, (1.12, 0.98, 0.94), (0, 0, 0.04 * sb), mat=teal_fur, parent=head, segs=20, rings=14)
    # Iconic cream Snorlax face mask with widow's peak
    add_sphere("SnFace", hr * 0.86, (1.06, 0.55, 0.88), (0, -0.22 * sb, -0.01 * sb), mat=cream_fur, parent=head)
    add_box("SnWidowPeak", (0.12 * sb, 0.10 * sb, 0.14 * sb), (0, -0.34 * sb, 0.24 * sb), (math.radians(15), 0, 0), mat=teal_fur, parent=head, bevel=0.03)
    # Twin pointed Snorlax ears!
    for side in (-1, 1):
        add_tapered_limb(f"SnEar_{side}", 0.13 * sb, 0.024 * sb, 0.30 * sb,
                         (side * 0.27 * sb, 0.02 * sb, 0.32 * sb), (math.radians(6), side * math.radians(-26), 0),
                         mat=teal_fur, parent=head, segs=12)
    # Grinning Snorlax mouth + two little upturned lower fangs
    add_box("SnMouth", (0.20 * sb, 0.04 * sb, 0.032 * sb), (0, -0.38 * sb, -0.11 * sb), mat=mouth_mat, parent=head, bevel=0.008)
    for side in (-1, 1):
        add_tapered_limb(f"SnFang_{side}", 0.024 * sb, 0.006 * sb, 0.055 * sb,
                         (side * 0.068 * sb, -0.39 * sb, -0.08 * sb), (0, 0, 0), mat=fang_mat, parent=head, segs=8)

    # Oversized Gold-Rimmed Boss Sunglasses!
    add_glasses(head, head_radius=hr * 1.10, style="boss",
                frame_color=(0.88, 0.68, 0.16),
                lens_color=(0.04, 0.06, 0.10),
                lens_emission=(0.14, 0.55, 0.72), lens_emit_str=0.55,
                glint_color=(1.0, 0.98, 0.88), y_offset=-0.39 * sb, z_offset=0.07 * sb, scale_mul=sb * 1.32)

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
    Build realistic anatomically proportioned bouncer rig facing local -Y.
    Variants: 'classic', 'enforcer', 'master', 'vip', 'tracksuit', 'titan', 'boss'
    """
    if variant == "boss":
        return build_snorlax_boss()

    root = make_empty(f"Bouncer_{variant}", (0, 0, 0))

    is_titan = (variant == "titan")
    is_vip = (variant == "vip")
    is_enforcer = (variant == "enforcer")
    scale_body = 1.22 if is_titan else (1.10 if is_vip else (0.98 if is_enforcer else 1.03))
    shoulder_w = 0.50 if is_titan else (0.46 if is_vip else 0.42)

    pelvis = make_empty("Pelvis", (0, 0, 0.78 * scale_body), parent=root)
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)

    # Realistic natural skin tones (matte, non-plastic!) + Thanos-inspired purple Titan skin
    skin_tones = {
        "classic": (0.78, 0.58, 0.45),
        "enforcer": (0.68, 0.47, 0.34),
        "master": (0.81, 0.63, 0.47),
        "vip": (0.46, 0.30, 0.21),
        "tracksuit": (0.79, 0.60, 0.47),
        "titan": (0.44, 0.28, 0.54),  # Rich matte Titan lavender-purple skin!
    }
    skin_mat = make_mat(f"Skin_{variant}", skin_tones[variant], kind='skin')
    black_fabric = make_mat("BouncerBlackFab", (0.07, 0.08, 0.10), kind='fabric')
    charcoal_fabric = make_mat("BouncerCharcoalFab", (0.13, 0.15, 0.19), kind='fabric')
    white_fabric = make_mat("BouncerWhiteFab", (0.86, 0.86, 0.84), kind='fabric')
    gold_mat = make_mat("BouncerGold", (0.85, 0.65, 0.18), kind='gold')
    red_fabric = make_mat("BouncerRedFab", (0.68, 0.11, 0.14), kind='fabric')
    yellow_badge = make_mat("BouncerYellowBadge", (0.92, 0.74, 0.12), kind='fabric', emission=(0.75, 0.55, 0.05), emission_strength=0.18)
    boot_mat = make_mat("BouncerBoot", (0.07, 0.07, 0.09), kind='leather')
    hair_dark = make_mat("BouncerHairDark", (0.06, 0.05, 0.06), kind='fur')

    # Titan dark royal armor materials
    titan_armor_blue = make_mat("TitanArmorBlue", (0.10, 0.14, 0.28), kind='metal', roughness=0.32, metallic=0.82)
    titan_armor_gold = make_mat("TitanArmorGold", (0.88, 0.68, 0.18), kind='gold', roughness=0.22, metallic=0.95)
    titan_pants = make_mat("TitanPants", (0.14, 0.11, 0.18), kind='leather')

    if variant == "classic":
        pants_mat = black_fabric
        chest_mat = black_fabric
        sleeve_mat = black_fabric
        forearm_mat = black_fabric
    elif variant == "enforcer":
        pants_mat = make_mat("EnfCargo", (0.17, 0.20, 0.15), kind='denim')
        chest_mat = make_mat("EnfTank", (0.20, 0.23, 0.18), kind='fabric')
        sleeve_mat = skin_mat
        forearm_mat = skin_mat
    elif variant == "master":
        pants_mat = white_fabric
        chest_mat = white_fabric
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
    else:  # titan
        pants_mat = titan_pants
        chest_mat = titan_armor_blue
        sleeve_mat = skin_mat
        forearm_mat = skin_mat

    # --- Anatomically Tapered Muscular Legs & Leather Boots ---
    hip_x = 0.175 * scale_body
    leg_l = make_empty("LegL", (hip_x, 0, -0.04), parent=pelvis)
    leg_r = make_empty("LegR", (-hip_x, 0, -0.04), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_tapered_limb(f"Thigh_{tag}", 0.125 * scale_body, 0.095 * scale_body, 0.32 * scale_body, (0, 0, -0.18 * scale_body), mat=pants_mat, parent=leg)
        add_tapered_limb(f"Shin_{tag}", 0.094 * scale_body, 0.072 * scale_body, 0.32 * scale_body, (0, 0.012, -0.47 * scale_body), mat=pants_mat, parent=leg)
        if variant == "tracksuit":
            side_sign = 1 if tag == "L" else -1
            add_box(f"LegStripe_{tag}", (0.026, 0.048, 0.56), (side_sign * 0.108, 0, -0.32), mat=white_fabric, parent=leg, bevel=0.005)
        if variant == "titan":
            # Armored gold greaves & knee plates!
            add_cylinder(f"Greave_{tag}", 0.096 * scale_body, 0.112 * scale_body, 0.28 * scale_body, (0, 0.0, -0.48 * scale_body), mat=titan_armor_gold, parent=leg)
            add_sphere(f"KneePlate_{tag}", 0.092 * scale_body, (1.0, 0.85, 1.05), (0, -0.06 * scale_body, -0.33 * scale_body), mat=titan_armor_blue, parent=leg)
        shoe_m = white_fabric if variant == "tracksuit" else (black_fabric if variant == "master" else (titan_armor_gold if variant == "titan" else boot_mat))
        add_box(f"Boot_{tag}", (0.165 * scale_body, 0.31 * scale_body, 0.125 * scale_body),
                (0, -0.065 * scale_body, -0.67 * scale_body), mat=shoe_m, parent=leg, bevel=0.025)

    # --- Realistic Broad-Shouldered Muscular V-Taper Torso ---
    add_cylinder("Waist", 0.22 * scale_body, 0.27 * scale_body, 0.30 * scale_body, (0, 0, 0.16 * scale_body), mat=chest_mat, parent=torso)
    add_box("UpperChest", (shoulder_w * 1.48, 0.36 * scale_body, 0.44 * scale_body), (0, -0.01, 0.44 * scale_body), mat=chest_mat, parent=torso, bevel=0.085)
    for side in (-1, 1):
        add_sphere(f"Pec_{side}", radius=0.165 * scale_body, scale=(1.12, 0.78, 0.90),
                   loc=(side * 0.15 * scale_body, -0.125 * scale_body, 0.46 * scale_body), mat=chest_mat, parent=torso)

    # --- Variant-Specific Outfit / Armor Details ---
    if variant == "classic":
        add_box("WhiteShirt", (0.20, 0.06, 0.40), (0, -0.185, 0.45), mat=white_fabric, parent=torso, bevel=0.012)
        add_box("Tie", (0.060, 0.042, 0.34), (0, -0.215, 0.40), mat=black_fabric, parent=torso, bevel=0.008)
        add_box("TieKnot", (0.074, 0.048, 0.062), (0, -0.22, 0.58), mat=black_fabric, parent=torso, bevel=0.01)
        for side in (-1, 1):
            add_box(f"Lapel_{side}", (0.088, 0.055, 0.35), (side * 0.115, -0.195, 0.45), (0, side * math.radians(14), 0), mat=charcoal_fabric, parent=torso, bevel=0.01)
        add_box("PocketSq", (0.068, 0.032, 0.040), (0.19, -0.198, 0.51), mat=white_fabric, parent=torso, bevel=0.006)
        add_cylinder("SuitBelt", 0.245, 0.245, 0.075, (0, 0, 0.05), mat=boot_mat, parent=torso)
        add_box("Buckle", (0.082, 0.042, 0.062), (0, -0.242, 0.05), mat=gold_mat, parent=torso, bevel=0.008)

    elif variant == "enforcer":
        add_sphere("BareTrap", radius=0.20, scale=(1.48, 0.78, 0.62), loc=(0, 0.0, 0.64), mat=skin_mat, parent=torso)
        add_box("TankNeckSkin", (0.22, 0.12, 0.16), (0, -0.16, 0.57), mat=skin_mat, parent=torso, bevel=0.035)
        ink_mat = make_mat("TattooInk", (0.08, 0.10, 0.14), kind='skin')
        add_box("ChestTat", (0.17, 0.025, 0.045), (0, -0.215, 0.59), mat=ink_mat, parent=torso, bevel=0.006)
        add_cylinder("EnfBelt", 0.24, 0.24, 0.08, (0, 0, 0.04), mat=boot_mat, parent=torso)

    elif variant == "master":
        add_box("BareChestV", (0.19, 0.09, 0.32), (0, -0.18, 0.47), mat=skin_mat, parent=torso, bevel=0.025)
        for side in (-1, 1):
            add_box(f"GiLapel_{side}", (0.084, 0.06, 0.42), (side * 0.105, -0.195, 0.42), (0, side * math.radians(16), 0), mat=red_fabric, parent=torso, bevel=0.012)
        add_cylinder("BlackBelt", 0.265, 0.265, 0.10, (0, 0, 0.11), mat=black_fabric, parent=torso)
        add_box("BeltKnot", (0.13, 0.085, 0.10), (0, -0.26, 0.11), mat=black_fabric, parent=torso, bevel=0.02)
        add_box("BeltTailL", (0.068, 0.042, 0.28), (0.065, -0.275, -0.03), (math.radians(-15), math.radians(-14), 0), mat=black_fabric, parent=torso, bevel=0.01)
        add_box("BeltTailR", (0.068, 0.042, 0.26), (-0.065, -0.275, -0.02), (math.radians(-13), math.radians(16), 0), mat=black_fabric, parent=torso, bevel=0.01)

    elif variant == "vip":
        vest_mat = make_mat("KevlarVest", (0.07, 0.08, 0.10), kind='fabric', roughness=0.82)
        add_box("VestCore", (shoulder_w * 1.44, 0.44 * scale_body, 0.54 * scale_body), (0, -0.01, 0.41 * scale_body), mat=vest_mat, parent=torso, bevel=0.05)
        add_box("SecPlateFront", (0.40, 0.045, 0.10), (0, -0.26, 0.54), mat=yellow_badge, parent=torso, bevel=0.01)
        add_box("SecPlateBack", (0.44, 0.045, 0.11), (0, 0.25, 0.55), mat=yellow_badge, parent=torso, bevel=0.01)
        for side in (-1, 1):
            add_box(f"ArmorPad_{side}", (0.18, 0.28, 0.14), (side * 0.41, 0, 0.65), (0, side * math.radians(-15), 0), mat=vest_mat, parent=torso, bevel=0.03)
            add_box(f"Pouch_{side}", (0.13, 0.08, 0.14), (side * 0.17, -0.265, 0.25), mat=charcoal_fabric, parent=torso, bevel=0.018)

    elif variant == "tracksuit":
        add_box("TrackZip", (0.040, 0.035, 0.52), (0, -0.205, 0.36), mat=white_fabric, parent=torso, bevel=0.006)
        add_cylinder("PoppedCollar", 0.19, 0.21, 0.13, (0, 0.02, 0.67), mat=chest_mat, parent=torso)
        chain_pts = [(-0.13, -0.16, 0.59), (-0.08, -0.215, 0.49), (0.0, -0.23, 0.44), (0.08, -0.215, 0.49), (0.13, -0.16, 0.59)]
        for i, pt in enumerate(chain_pts):
            add_sphere(f"ChainLink_{i}", 0.036, (1.1, 0.85, 1.0), pt, mat=gold_mat, parent=torso)
        add_cylinder("GoldMedallion", 0.060, 0.060, 0.022, (0, -0.245, 0.42), (math.pi / 2, 0, 0), mat=gold_mat, parent=torso)

    elif variant == "titan":
        # Thanos-inspired Imperial Warlord Armor: sculpted gold breastplate, gorget, twin pauldrons, armored tassets!
        add_box("TitanBreastplate", (shoulder_w * 1.46, 0.44 * scale_body, 0.52 * scale_body), (0, -0.02, 0.45 * scale_body), mat=titan_armor_gold, parent=torso, bevel=0.06)
        add_box("TitanCoreInset", (shoulder_w * 0.92, 0.47 * scale_body, 0.34 * scale_body), (0, -0.025, 0.45 * scale_body), mat=titan_armor_blue, parent=torso, bevel=0.04)
        add_box("TitanCenterRib", (0.10 * scale_body, 0.50 * scale_body, 0.48 * scale_body), (0, -0.03, 0.44 * scale_body), mat=titan_armor_gold, parent=torso, bevel=0.02)
        # Imperial gold collar & massive shoulder pauldrons
        add_cylinder("TitanCollar", 0.28 * scale_body, 0.32 * scale_body, 0.12 * scale_body, (0, 0.0, 0.72 * scale_body), mat=titan_armor_gold, parent=torso)
        for side in (-1, 1):
            add_box(f"TitanPauldron_{side}", (0.26 * scale_body, 0.36 * scale_body, 0.18 * scale_body),
                    (side * 0.47 * scale_body, 0.0, 0.66 * scale_body), (0, side * math.radians(-20), 0),
                    mat=titan_armor_gold, parent=torso, bevel=0.045)
        # Armored gold belt + hanging warlord tasset skirt plates
        add_cylinder("TitanBelt", 0.30 * scale_body, 0.30 * scale_body, 0.12 * scale_body, (0, 0, 0.12 * scale_body), mat=titan_armor_gold, parent=torso)
        add_box("TitanTassetF", (0.22 * scale_body, 0.06 * scale_body, 0.26 * scale_body), (0, -0.30 * scale_body, -0.02 * scale_body), mat=titan_armor_gold, parent=torso, bevel=0.02)
        for side in (-1, 1):
            add_box(f"TitanTassetS_{side}", (0.08 * scale_body, 0.22 * scale_body, 0.24 * scale_body), (side * 0.28 * scale_body, 0, -0.02 * scale_body), mat=titan_armor_blue, parent=torso, bevel=0.02)

    # --- Anatomically Sculpted Muscular Arms ---
    arm_l = make_empty("ArmL", (shoulder_w, 0, 0.58 * scale_body), parent=torso)
    arm_r = make_empty("ArmR", (-shoulder_w, 0, 0.58 * scale_body), parent=torso)
    ink_mat = make_mat("TattooInk", (0.08, 0.10, 0.14), kind='skin')
    wrap_mat = make_mat("HandWrap", (0.84, 0.82, 0.76), kind='fabric')

    for arm, tag in ((arm_l, "L"), (arm_r, "R")):
        side_sign = 1 if tag == "L" else -1
        is_gauntlet_arm = (variant == "titan" and tag == "L")

        add_sphere(f"Delt_{tag}", 0.155 * scale_body, (1.02, 0.96, 1.0), (0, 0, 0), mat=sleeve_mat, parent=arm)
        add_tapered_limb(f"Bicep_{tag}", 0.122 * scale_body, 0.100 * scale_body, 0.28 * scale_body,
                         (side_sign * 0.035, -0.055, -0.18 * scale_body), (math.radians(24), 0, 0), mat=sleeve_mat, parent=arm)

        fa_mat = titan_armor_gold if is_gauntlet_arm else forearm_mat
        fa_rad_top = (0.145 if is_gauntlet_arm else 0.106) * scale_body
        fa_rad_bot = (0.132 if is_gauntlet_arm else 0.082) * scale_body
        add_tapered_limb(f"Forearm_{tag}", fa_rad_top, fa_rad_bot, 0.28 * scale_body,
                         (side_sign * 0.035, -0.21 * scale_body, -0.36 * scale_body), (math.radians(66), 0, 0), mat=fa_mat, parent=arm)

        fist_m = titan_armor_gold if is_gauntlet_arm else (wrap_mat if variant == "master" else skin_mat)
        fist_r = (0.155 if is_gauntlet_arm else 0.105) * scale_body
        add_sphere(f"Fist_{tag}", fist_r, (1.05, 1.18, 0.95), (side_sign * 0.025, -0.38 * scale_body, -0.44 * scale_body), mat=fist_m, parent=arm)

        if is_gauntlet_arm:
            # ICONIC GOLDEN GAUNTLET WITH 6 GLOWING INFINITY-STYLE GEMS!!
            add_cylinder("GauntletCuff", 0.165 * scale_body, 0.152 * scale_body, 0.12 * scale_body,
                         (0.035, -0.16 * scale_body, -0.33 * scale_body), (math.radians(66), 0, 0), mat=titan_armor_gold, parent=arm)
            gem_specs = [
                ("GemMind", (0.98, 0.88, 0.12), (0.025, -0.37 * scale_body, -0.30 * scale_body), 0.044),
                ("GemPower", (0.72, 0.14, 0.98), (0.12 * scale_body, -0.42 * scale_body, -0.34 * scale_body), 0.034),
                ("GemSpace", (0.12, 0.56, 1.0), (0.05 * scale_body, -0.45 * scale_body, -0.34 * scale_body), 0.034),
                ("GemReality", (0.98, 0.14, 0.18), (-0.02 * scale_body, -0.45 * scale_body, -0.34 * scale_body), 0.034),
                ("GemSoul", (1.0, 0.48, 0.08), (-0.09 * scale_body, -0.42 * scale_body, -0.34 * scale_body), 0.034),
                ("GemTime", (0.14, 0.94, 0.34), (-0.11 * scale_body, -0.34 * scale_body, -0.42 * scale_body), 0.036),
            ]
            for gname, gcol, gloc, grad in gem_specs:
                gmat = make_mat(gname, gcol, roughness=0.08, metallic=0.1, emission=gcol, emission_strength=3.2)
                add_sphere(gname, grad * scale_body, (1, 1, 1), gloc, mat=gmat, parent=arm, segs=10, rings=8)

        if variant == "enforcer":
            add_cylinder(f"TatBand1_{tag}", 0.116, 0.116, 0.075, (side_sign * 0.035, -0.055, -0.18), (math.radians(24), 0, 0), mat=ink_mat, parent=arm)
            add_cylinder(f"TatBand2_{tag}", 0.102, 0.102, 0.068, (side_sign * 0.035, -0.19, -0.35), (math.radians(66), 0, 0), mat=ink_mat, parent=arm)
        elif variant == "tracksuit":
            add_box(f"ArmStripe_{tag}", (0.035, 0.072, 0.34), (side_sign * 0.135, -0.055, -0.18), (math.radians(24), 0, 0), mat=white_fabric, parent=arm, bevel=0.005)

    # --- Realistic Sculpted Head + Prominent Glasses / Sunglasses ---
    head = make_empty("Head", (0, -0.02, 0.79 * scale_body), parent=torso)
    add_tapered_limb("BullNeck", 0.125 * scale_body, 0.145 * scale_body, 0.16 * scale_body, (0, 0, -0.08 * scale_body), mat=skin_mat, parent=head)
    hr = 0.21 * scale_body
    add_sculpted_head(head, radius=hr, skin_mat=skin_mat, brow_mat=hair_dark, scale_body=scale_body, heavy_jaw=True, add_mouth=True)

    if variant == "classic":
        add_sphere("SlickHair", radius=hr * 0.96, scale=(0.94, 1.04, 0.68), loc=(0, 0.03, 0.16 * scale_body), mat=hair_dark, parent=head)
        add_sphere("Earpiece", 0.036, (1, 1, 1), (-hr * 0.96, -0.01, 0.04), mat=white_fabric, parent=head)
        add_tapered_limb("EarWire", 0.013, 0.012, 0.17, (-hr * 0.94, 0.02, -0.08), (0, math.radians(-16), 0), mat=white_fabric, parent=head, segs=8)
        add_glasses(head, head_radius=hr, style="wraparound",
                    frame_color=(0.06, 0.06, 0.08),
                    lens_color=(0.03, 0.05, 0.09),
                    lens_emission=(0.14, 0.42, 0.70), lens_emit_str=0.40,
                    glint_color=(0.90, 0.98, 1.0), z_offset=0.075 * scale_body, scale_mul=scale_body * 1.18)

    elif variant == "enforcer":
        add_box("Beard", (0.27 * scale_body, 0.21 * scale_body, 0.17 * scale_body), (0, -0.08 * scale_body, -0.06 * scale_body), mat=hair_dark, parent=head, bevel=0.055)
        add_glasses(head, head_radius=hr, style="aviator",
                    frame_color=(0.78, 0.80, 0.84),
                    lens_color=(0.48, 0.05, 0.07),
                    lens_emission=(0.88, 0.16, 0.12), lens_emit_str=0.55,
                    glint_color=(1.0, 0.92, 0.85), z_offset=0.075 * scale_body, scale_mul=scale_body * 1.20)

    elif variant == "master":
        add_sphere("MasterHair", radius=hr * 0.98, scale=(0.98, 1.03, 0.74), loc=(0, 0.02, 0.17 * scale_body), mat=hair_dark, parent=head)
        add_cylinder("Headband", hr * 1.00, hr * 1.00, 0.074, (0, 0, 0.145 * scale_body), mat=red_fabric, parent=head)
        add_box("BandTail1", (0.060, 0.23, 0.026), (0.045, 0.25, 0.11), (math.radians(-18), 0, math.radians(-16)), mat=red_fabric, parent=head, bevel=0.007)
        add_box("BandTail2", (0.060, 0.20, 0.026), (-0.045, 0.23, 0.09), (math.radians(-26), 0, math.radians(18)), mat=red_fabric, parent=head, bevel=0.007)
        add_glasses(head, head_radius=hr, style="round",
                    frame_color=(0.86, 0.66, 0.16),
                    lens_color=(0.05, 0.04, 0.08),
                    lens_emission=(0.28, 0.16, 0.50), lens_emit_str=0.40,
                    glint_color=(1.0, 0.96, 0.82), z_offset=0.072 * scale_body, scale_mul=scale_body * 1.22)

    elif variant == "vip":
        add_cylinder("BuzzCut", hr * 0.88, hr * 0.84, 0.12 * scale_body, (0, 0.01, 0.19 * scale_body), mat=hair_dark, parent=head)
        add_glasses(head, head_radius=hr, style="tactical",
                    frame_color=(0.08, 0.09, 0.12),
                    lens_color=(0.88, 0.54, 0.06),
                    lens_emission=(0.95, 0.60, 0.08), lens_emit_str=0.68,
                    glint_color=(1.0, 1.0, 0.90), z_offset=0.076 * scale_body, scale_mul=scale_body * 1.18)

    elif variant == "tracksuit":
        add_box("Pomp", (0.24, 0.34, 0.14), (0, -0.02, 0.23 * scale_body), (math.radians(12), 0, 0), mat=hair_dark, parent=head, bevel=0.05)
        add_glasses(head, head_radius=hr, style="retro",
                    frame_color=(0.88, 0.68, 0.18),
                    lens_color=(0.04, 0.28, 0.38),
                    lens_emission=(0.12, 0.68, 0.80), lens_emit_str=0.55,
                    glint_color=(0.92, 1.0, 1.0), z_offset=0.076 * scale_body, scale_mul=scale_body * 1.20)

    elif variant == "titan":
        # Sculpted Thanos-style ridged chin + golden warlord helmet crest + golden tactical shades!
        ridge_mat = make_mat("TitanChinRidge", (0.34, 0.20, 0.44), kind='skin')
        for rx in (-0.045, 0.0, 0.045):
            add_box(f"ChinRidge_{rx}", (0.016 * scale_body, 0.04 * scale_body, 0.11 * scale_body),
                    (rx * scale_body, -hr * 0.90, -0.085 * scale_body), mat=ridge_mat, parent=head, bevel=0.005)
        # Golden imperial open helmet cap + brow crown
        add_sphere("TitanHelm", radius=hr * 1.02, scale=(0.96, 1.04, 0.72), loc=(0, 0.02, 0.16 * scale_body), mat=titan_armor_gold, parent=head)
        add_box("TitanHelmCrest", (0.075 * scale_body, 0.34 * scale_body, 0.08 * scale_body), (0, 0.01, 0.29 * scale_body), mat=titan_armor_gold, parent=head, bevel=0.018)
        # Golden-rimmed purple-glint Titan shades
        add_glasses(head, head_radius=hr, style="boss",
                    frame_color=(0.92, 0.72, 0.18),
                    lens_color=(0.30, 0.06, 0.44),
                    lens_emission=(0.68, 0.22, 0.95), lens_emit_str=0.75,
                    glint_color=(1.0, 0.96, 0.82), z_offset=0.078 * scale_body, scale_mul=scale_body * 1.18)

    return {
        "variant": variant,
        "scale_body": scale_body,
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
    parts["head"].rotation_euler = (math.radians(-24), 0, 0)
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
        if variant == "master":
            parts["pelvis"].location = (0, -0.14, 0.94 * sb)
            parts["pelvis"].rotation_euler = (math.radians(-22), 0, math.radians(16))
            parts["torso"].rotation_euler = (math.radians(8), 0, math.radians(-18))
            parts["leg_r"].rotation_euler = (math.radians(105), 0, math.radians(8))
            parts["leg_l"].rotation_euler = (math.radians(-45), 0, 0)
            parts["arm_l"].rotation_euler = (math.radians(65), math.radians(-25), 0)
            parts["arm_r"].rotation_euler = (math.radians(-35), math.radians(30), 0)
        elif variant == "titan":
            # Titan golden-gauntlet power smash!
            parts["pelvis"].location = (0, -0.12, 0.78 * sb)
            parts["torso"].rotation_euler = (math.radians(22), 0, math.radians(-28))
            parts["arm_l"].rotation_euler = (math.radians(108), math.radians(-12), 0)
            parts["arm_r"].rotation_euler = (math.radians(-28), math.radians(20), 0)
        elif variant == "boss":
            # Snorlax colossal leaping Body Slam!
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


def render_all():
    os.makedirs(ASSETS_DIR, exist_ok=True)
    specs = [
        ("classic", 128, 3.15, 1.00),
        ("enforcer", 128, 3.10, 0.96),
        ("master", 128, 3.25, 1.00),
        ("vip", 144, 3.50, 1.06),
        ("tracksuit", 128, 3.15, 1.00),
        ("titan", 160, 3.85, 1.15),
        ("boss", 192, 4.70, 1.30),
    ]
    for variant, cell, ortho_scale, cam_z in specs:
        clear_scene()
        scene, _ = setup_cycles_scene(res_x=cell, res_y=cell, samples=12, ortho_scale=ortho_scale, cam_z_center=cam_z)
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
    render_all()
