"""
Build and render LUCONE — giant, towering, broad-shouldered bouncer modeled consistently from the reference photo
(round cheerful-tough face, neat short dark brown hair, trim jawline beard, iconic dark-framed eyeglasses!)
across 10 rich, detailed Blender outfits:
  1. classic   — Photo Outfit! Black graphic tee ("19.." red/white crest) + open cream/beige hoodie jacket
  2. enforcer  — Sleeveless Enforcer (olive tank, huge tattooed arms, wrist wraps)
  3. master    — Martial Arts Master (white/crimson karate gi, black belt, red headband)
  4. vip       — VIP Tactical Security (armored SECURITY vest, shoulder radio, yellow plates)
  5. tracksuit — 90s Retro Cobalt Tracksuit (twin white stripes, popped collar, gold medallion chain)
  6. chef      — Starred Chef Lucone (double-breasted white chef coat, red neckerchief, apron, pleated toque hat!)
  7. biker     — Leather Biker Lucone (studded black biker jacket, diagonal silver zip, burgundy tee, fingerless gloves)
  8. samurai   — Shogun Samurai Lucone (crimson & black O-Yoroi armor, gold lamellae, Kabuto crescent crest!)
  9. titan     — Armored Titan Lucone (Thanos-inspired purple skin, blue/gold imperial armor & 6-gem Golden Gauntlet!)
 10. boss      — FINAL BOSS: Colossal Lucone in Snorlax Plush Costume (huge teal body, cream belly, ears, claws & Lucone's face/glasses!)
"""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_cycles_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_tapered_limb,
    render_spritesheet
)

ASSETS_DIR = os.path.join(SCRIPT_DIR, "..", "assets")


def add_lucone_eyeglasses(parent, head_radius, scale_body, tint="clear", frame_color=(0.05, 0.05, 0.07), y_override=None, z_offset=0.055):
    """
    Build Lucone's unmistakable dark-framed rounded-rectangular eyeglasses from the photo:
    dark acetate browline + lower rims, bridge, side temples, and subtle glossy reflective lenses
    (or tinted/gold lenses for Titan/Boss) with crisp specular gleam!
    """
    g_root = make_empty("LuconeGlasses", (0, 0, z_offset * scale_body), parent=parent)
    y_front = y_override if y_override is not None else -(head_radius * 0.96)
    s = scale_body * 1.18

    frame_mat = make_mat(f"LuconeFrame_{tint}", frame_color, roughness=0.22, metallic=0.25 if tint == "clear" else 0.92)
    if tint == "clear":
        # Subtle semi-reflective clear eyeglasses lens look (bright cool sheen over Lucone's eyes!)
        lens_mat = make_mat("LuconeLensClear", (0.72, 0.84, 0.94), roughness=0.05, metallic=0.18,
                            specular=0.95, emission=(0.18, 0.30, 0.42), emission_strength=0.22, coat=1.0)
    elif tint == "titan":
        lens_mat = make_mat("LuconeLensTitan", (0.34, 0.08, 0.48), roughness=0.05, metallic=0.65,
                            specular=1.0, emission=(0.72, 0.24, 0.96), emission_strength=0.72, coat=1.0)
    elif tint == "gold":
        lens_mat = make_mat("LuconeLensGold", (0.08, 0.14, 0.22), roughness=0.05, metallic=0.65,
                            specular=1.0, emission=(0.18, 0.56, 0.72), emission_strength=0.55, coat=1.0)
    else:
        lens_mat = make_mat(f"LuconeLens_{tint}", (0.14, 0.18, 0.26), roughness=0.05, metallic=0.45,
                            specular=0.98, emission=(0.18, 0.36, 0.52), emission_strength=0.30, coat=1.0)

    glint_mat = make_mat("LuconeGlassGlint", (0.96, 0.99, 1.0), roughness=0.05, emission=(0.96, 0.99, 1.0), emission_strength=1.9)

    # Top keyhole bridge
    add_box("GBridge", (0.068 * s, 0.028 * s, 0.022 * s), (0, y_front - 0.012 * s, 0.026 * s), mat=frame_mat, parent=g_root, bevel=0.005)
    for side in (-1, 1):
        lx = side * 0.086 * s
        # Hollow-look rim built from 4 sleek dark acetate edges so eyes peek right through in 3D & 2D!
        add_box(f"GRimTop_{side}", (0.138 * s, 0.032 * s, 0.022 * s), (lx, y_front - 0.012 * s, 0.048 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        add_box(f"GRimBot_{side}", (0.128 * s, 0.028 * s, 0.018 * s), (lx, y_front - 0.010 * s, -0.044 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        add_box(f"GRimOut_{side}", (0.022 * s, 0.030 * s, 0.098 * s), (lx + side * 0.062 * s, y_front - 0.011 * s, 0.002 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        add_box(f"GRimIn_{side}", (0.020 * s, 0.028 * s, 0.092 * s), (lx - side * 0.058 * s, y_front - 0.011 * s, 0.002 * s), mat=frame_mat, parent=g_root, bevel=0.005)
        # Sleek lens pane & crisp diagonal light glint
        add_box(f"GLens_{side}", (0.104 * s, 0.012 * s, 0.074 * s), (lx, y_front - 0.006 * s, 0.002 * s), mat=lens_mat, parent=g_root, bevel=0.004)
        add_box(f"GGlint_{side}", (0.046 * s, 0.008 * s, 0.012 * s), (lx - 0.018 * s, y_front - 0.016 * s, 0.018 * s), (0, math.radians(28), 0), mat=glint_mat, parent=g_root, bevel=0.002)
        # Side temple arms extending cleanly to Lucone's ears
        add_box(f"GArm_{side}", (0.018 * s, 0.24 * s, 0.024 * s), (side * 0.152 * s, y_front + 0.105 * s, 0.024 * s), mat=frame_mat, parent=g_root, bevel=0.004)
    return g_root


def build_lucone_head(parent, scale_body, skin_mat, hair_mat, glasses_tint="clear", frame_color=(0.05, 0.05, 0.07), add_hair=True):
    """
    Build Lucone's consistent, unmistakable likeness from the photo:
    - Fuller, friendly-tough round face with fuller cheeks
    - Short neat dark-brown hair (slightly higher swept front, clean short sides)
    - Trim short jawline & chin beard
    - Expressive brows, warm eyes & slight smirk
    - Iconic dark-framed eyeglasses!
    """
    sb = scale_body
    hr = 0.225 * sb
    eye_white = make_mat("LuconeEyeW", (0.92, 0.91, 0.89), roughness=0.30)
    eye_dark = make_mat("LuconeEyeP", (0.08, 0.05, 0.04), roughness=0.18)
    beard_mat = make_mat("LuconeBeard", (0.15, 0.10, 0.08), kind='fur')
    lip_mat = make_mat("LuconeMouth", (0.58, 0.36, 0.32), kind='skin')

    # Fuller round cheeks & solid jaw matching photo
    add_sphere("Skull", hr, (1.02, 1.00, 1.04), (0, 0.0, 0.05 * sb), mat=skin_mat, parent=parent)
    add_sphere("CheekL", hr * 0.56, (1.0, 0.88, 0.85), (0.11 * sb, -0.10 * sb, -0.02 * sb), mat=skin_mat, parent=parent)
    add_sphere("CheekR", hr * 0.56, (1.0, 0.88, 0.85), (-0.11 * sb, -0.10 * sb, -0.02 * sb), mat=skin_mat, parent=parent)
    add_box("Jaw", (0.31 * sb, 0.26 * sb, 0.16 * sb), (0, -0.045 * sb, -0.04 * sb), mat=skin_mat, parent=parent, bevel=0.065)
    add_box("Nose", (0.058 * sb, 0.082 * sb, 0.088 * sb), (0, -hr * 0.98, 0.015 * sb), (math.radians(-10), 0, 0), mat=skin_mat, parent=parent, bevel=0.020)
    add_sphere("EarL", 0.052 * sb, (0.48, 0.76, 1.12), (hr * 0.96, 0.01, 0.03 * sb), mat=skin_mat, parent=parent)
    add_sphere("EarR", 0.052 * sb, (0.48, 0.76, 1.12), (-hr * 0.96, 0.01, 0.03 * sb), mat=skin_mat, parent=parent)

    # Trim short jawline & chin beard (subtle, realistic like photo!)
    add_box("JawBeard", (0.325 * sb, 0.22 * sb, 0.095 * sb), (0, -0.075 * sb, -0.095 * sb), mat=beard_mat, parent=parent, bevel=0.038)
    for side in (-1, 1):
        add_box(f"SideBeard_{side}", (0.045 * sb, 0.16 * sb, 0.11 * sb), (side * 0.175 * sb, -0.03 * sb, -0.03 * sb), mat=beard_mat, parent=parent, bevel=0.016)
    # Confident smirk mouth
    add_box("Smirk", (0.115 * sb, 0.024 * sb, 0.020 * sb), (0, -hr * 0.92, -0.062 * sb), mat=lip_mat, parent=parent, bevel=0.006)

    # Friendly dark eyes & arched expressive brows visible right behind the glasses!
    for side in (-1, 1):
        add_sphere(f"EyeW_{side}", 0.034 * sb, (1.0, 0.45, 0.85), (side * 0.075 * sb, -hr * 0.88, 0.055 * sb), mat=eye_white, parent=parent)
        add_sphere(f"EyeP_{side}", 0.022 * sb, (0.95, 0.48, 0.92), (side * 0.074 * sb, -hr * 0.93, 0.055 * sb), mat=eye_dark, parent=parent)
        add_box(f"Brow_{side}", (0.082 * sb, 0.024 * sb, 0.022 * sb), (side * 0.078 * sb, -hr * 0.90, 0.106 * sb), (0, side * math.radians(6), 0), mat=hair_mat, parent=parent, bevel=0.006)

    if add_hair:
        # Neat short dark brown hair matching Lucone's cut (short cropped sides + soft textured top)
        add_sphere("LuconeHairTop", hr * 1.02, (0.99, 1.03, 0.72), (0, 0.025 * sb, 0.155 * sb), mat=hair_mat, parent=parent)
        add_box("LuconeHairFront", (0.29 * sb, 0.16 * sb, 0.085 * sb), (0, -0.095 * sb, 0.215 * sb), (math.radians(-10), 0, 0), mat=hair_mat, parent=parent, bevel=0.036)
        add_cylinder("LuconeHairBack", hr * 0.98, hr * 0.92, 0.14 * sb, (0, 0.04 * sb, 0.12 * sb), mat=hair_mat, parent=parent)

    add_lucone_eyeglasses(parent, hr, sb, tint=glasses_tint, frame_color=frame_color, z_offset=0.055)
    return hr


def build_snorlax_boss():
    """
    FINAL BOSS: Colossal Lucone dressed in a realistic plush Snorlax costume!
    Huge teal plush body, massive cream belly, Snorlax hood with pointed ears framing Lucone's
    smiling bearded face + gold-rimmed Lucone glasses, padded cream paws with claws!
    """
    root = make_empty("Bouncer_boss", (0, 0, 0))
    sb = 1.62  # Towering final boss!
    pelvis = make_empty("Pelvis", (0, 0, 0.72 * sb), parent=root)
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)

    teal_fur = make_mat("SnorlaxTeal", (0.11, 0.29, 0.34), kind='fur')
    teal_dark = make_mat("SnorlaxTealDark", (0.07, 0.19, 0.24), kind='fur')
    cream_fur = make_mat("SnorlaxCream", (0.88, 0.83, 0.69), kind='fur')
    claw_mat = make_mat("SnorlaxClaw", (0.90, 0.88, 0.82), kind='leather')
    pad_mat = make_mat("SnorlaxPad", (0.58, 0.44, 0.30), kind='fabric')
    skin_mat = make_mat("LuconeSkinBoss", (0.82, 0.62, 0.50), kind='skin')
    hair_mat = make_mat("LuconeHairBoss", (0.14, 0.09, 0.07), kind='fur')

    # Heavy wide Snorlax legs & cream clawed paws
    leg_l = make_empty("LegL", (0.35 * sb, 0, -0.08), parent=pelvis)
    leg_r = make_empty("LegR", (-0.35 * sb, 0, -0.08), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_tapered_limb(f"Thigh_{tag}", 0.24 * sb, 0.19 * sb, 0.30 * sb, (0, 0, -0.18 * sb), mat=teal_fur, parent=leg)
        add_sphere(f"Foot_{tag}", 0.22 * sb, (1.06, 1.32, 0.68), (0, -0.08 * sb, -0.44 * sb), mat=cream_fur, parent=leg)
        add_sphere(f"FootPad_{tag}", 0.14 * sb, (0.95, 1.05, 0.32), (0, -0.06 * sb, -0.52 * sb), mat=pad_mat, parent=leg)
        for ci, cx in enumerate((-0.09, 0.0, 0.09)):
            add_tapered_limb(f"ToeClaw_{tag}_{ci}", 0.032 * sb, 0.008 * sb, 0.10 * sb,
                             (cx * sb, -0.33 * sb, -0.45 * sb), (math.radians(-78), 0, 0), mat=claw_mat, parent=leg, segs=8)

    # Colossal plush Snorlax torso + cream belly + back zipper seam
    add_sphere("SnorlaxBody", 0.68 * sb, (1.10, 0.92, 1.05), (0, 0.02, 0.36 * sb), mat=teal_fur, parent=torso, segs=22, rings=14)
    add_sphere("SnorlaxBelly", 0.55 * sb, (0.96, 0.62, 0.94), (0, -0.35 * sb, 0.32 * sb), mat=cream_fur, parent=torso, segs=20, rings=14)
    add_box("SuitZip", (0.04 * sb, 0.05 * sb, 0.96 * sb), (0, 0.62 * sb, 0.38 * sb), mat=teal_dark, parent=torso, bevel=0.01)

    # Heavy clawed Snorlax arms
    arm_l = make_empty("ArmL", (0.66 * sb, -0.04, 0.56 * sb), parent=torso)
    arm_r = make_empty("ArmR", (-0.66 * sb, -0.04, 0.56 * sb), parent=torso)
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

    # Snorlax Hood framing Lucone's real face, beard & glasses!!
    head = make_empty("Head", (0, -0.06, 1.00 * sb), parent=torso)
    # Outer teal plush Snorlax hood + twin pointed ears + cream inner hood rim
    add_sphere("SnHoodOuter", 0.34 * sb, (1.12, 1.02, 0.96), (0, 0.04 * sb, 0.06 * sb), mat=teal_fur, parent=head, segs=20, rings=14)
    add_cylinder("SnHoodRim", 0.29 * sb, 0.29 * sb, 0.08 * sb, (0, -0.16 * sb, 0.04 * sb), (math.pi / 2, 0, 0), mat=cream_fur, parent=head)
    for side in (-1, 1):
        add_tapered_limb(f"SnEar_{side}", 0.13 * sb, 0.024 * sb, 0.32 * sb,
                         (side * 0.27 * sb, 0.04 * sb, 0.34 * sb), (math.radians(6), side * math.radians(-26), 0),
                         mat=teal_fur, parent=head, segs=12)
    # Lucone's unmistakable face + beard + gold-framed glasses peeking out of the Snorlax hood!
    face_anchor = make_empty("LuconeFaceInsideHood", (0, -0.12 * sb, 0.01 * sb), parent=head)
    build_lucone_head(face_anchor, sb * 0.92, skin_mat, hair_mat, glasses_tint="gold", frame_color=(0.88, 0.68, 0.18), add_hair=True)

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
    Build taller, wider, imposing LUCONE bouncer in 10 detailed Blender outfits!
    All variants share Lucone's consistent face, short dark-brown hair, trim beard & dark-framed glasses.
    """
    if variant == "boss":
        return build_snorlax_boss()

    root = make_empty(f"Bouncer_{variant}", (0, 0, 0))

    # Taller AND wider imposing proportions compared to lean Vitto!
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
    scale_body = scale_map.get(variant, 1.24)
    # Extra-broad imposing bouncer shoulders!
    shoulder_w = (0.48 if variant not in ("vip", "samurai", "titan") else (0.54 if variant == "titan" else 0.51)) * (scale_body / 1.15)

    pelvis = make_empty("Pelvis", (0, 0, 0.78 * scale_body), parent=root)
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)

    # Consistent Lucone skin & hair (purple Titan tint for Thanos variant!)
    skin_col = (0.44, 0.28, 0.54) if variant == "titan" else (0.82, 0.62, 0.50)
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
    yellow_badge = make_mat("BYellowBadge", (0.92, 0.74, 0.12), kind='fabric', emission=(0.70, 0.52, 0.05), emission_strength=0.18)

    titan_blue = make_mat("TitanArmorBlue", (0.10, 0.14, 0.28), kind='metal', roughness=0.32, metallic=0.82)
    titan_gold = make_mat("TitanArmorGold", (0.88, 0.68, 0.18), kind='gold', roughness=0.22, metallic=0.95)
    samurai_red = make_mat("SamuraiLacquer", (0.58, 0.08, 0.10), kind='leather', roughness=0.38, metallic=0.18)
    samurai_blk = make_mat("SamuraiIron", (0.09, 0.09, 0.12), kind='metal', roughness=0.36, metallic=0.78)

    # Variant base outfit materials
    if variant == "classic":
        # PHOTO OUTFIT: Black vintage graphic tee + open beige/cream hoodie jacket + dark jeans!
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
        forearm_mat = skin_mat  # Rolled-up chef sleeves!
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
        pants_mat = make_mat("TitanPants", (0.14, 0.11, 0.18), kind='leather')
        chest_mat = titan_blue
        sleeve_mat = skin_mat
        forearm_mat = skin_mat

    # --- Heavy Broad Muscular Legs ---
    hip_x = 0.20 * scale_body
    leg_l = make_empty("LegL", (hip_x, 0, -0.04), parent=pelvis)
    leg_r = make_empty("LegR", (-hip_x, 0, -0.04), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_tapered_limb(f"Thigh_{tag}", 0.142 * scale_body, 0.108 * scale_body, 0.32 * scale_body, (0, 0, -0.18 * scale_body), mat=pants_mat, parent=leg)
        add_tapered_limb(f"Shin_{tag}", 0.106 * scale_body, 0.080 * scale_body, 0.32 * scale_body, (0, 0.012, -0.47 * scale_body), mat=pants_mat, parent=leg)
        if variant == "tracksuit":
            side_s = 1 if tag == "L" else -1
            add_box(f"LegStripe_{tag}", (0.03 * scale_body, 0.055 * scale_body, 0.56 * scale_body), (side_s * 0.125 * scale_body, 0, -0.32 * scale_body), mat=white_fab, parent=leg, bevel=0.005)
        elif variant == "titan":
            add_cylinder(f"Greave_{tag}", 0.105 * scale_body, 0.122 * scale_body, 0.28 * scale_body, (0, 0, -0.48 * scale_body), mat=titan_gold, parent=leg)
            add_sphere(f"KneePlate_{tag}", 0.10 * scale_body, (1.0, 0.85, 1.05), (0, -0.065 * scale_body, -0.33 * scale_body), mat=titan_blue, parent=leg)
        elif variant == "samurai":
            add_cylinder(f"Suneate_{tag}", 0.102 * scale_body, 0.115 * scale_body, 0.28 * scale_body, (0, 0, -0.48 * scale_body), mat=samurai_red, parent=leg)
            add_box(f"GoldShinTrim_{tag}", (0.04 * scale_body, 0.12 * scale_body, 0.26 * scale_body), (0, -0.05 * scale_body, -0.48 * scale_body), mat=gold_mat, parent=leg, bevel=0.008)
        elif variant == "biker":
            if tag == "L":
                add_box("PocketChain", (0.025 * scale_body, 0.14 * scale_body, 0.14 * scale_body), (0.12 * scale_body, -0.04 * scale_body, -0.10 * scale_body), mat=silver_mat, parent=leg, bevel=0.006)
        shoe_m = white_fab if variant == "tracksuit" else (titan_gold if variant == "titan" else leather_blk)
        add_box(f"Boot_{tag}", (0.18 * scale_body, 0.33 * scale_body, 0.13 * scale_body),
                (0, -0.07 * scale_body, -0.67 * scale_body), mat=shoe_m, parent=leg, bevel=0.025)

    # --- Massive Broad Torso (Extra-Wide Bouncer Build!) ---
    add_cylinder("Waist", 0.27 * scale_body, 0.32 * scale_body, 0.30 * scale_body, (0, 0, 0.16 * scale_body), mat=chest_mat, parent=torso)
    add_box("UpperChest", (shoulder_w * 1.54, 0.43 * scale_body, 0.45 * scale_body), (0, -0.01, 0.44 * scale_body), mat=chest_mat, parent=torso, bevel=0.095)
    for side in (-1, 1):
        add_sphere(f"Pec_{side}", radius=0.185 * scale_body, scale=(1.14, 0.80, 0.90),
                   loc=(side * 0.17 * scale_body, -0.145 * scale_body, 0.46 * scale_body), mat=chest_mat, parent=torso)

    # --- DETAILED BLENDER OUTFITS ---
    if variant == "classic":
        # LUCONE'S PHOTO OUTFIT: Open cream/beige casual hoodie over black graphic tee with red/white circular crest!
        for side in (-1, 1):
            add_box(f"OpenHoodie_{side}", (0.22 * scale_body, 0.46 * scale_body, 0.56 * scale_body),
                    (side * 0.25 * scale_body, 0.01, 0.36 * scale_body), mat=cream_fab, parent=torso, bevel=0.05)
        add_box("OpenHoodieBack", (0.68 * scale_body, 0.14 * scale_body, 0.56 * scale_body),
                (0, 0.18 * scale_body, 0.36 * scale_body), mat=cream_fab, parent=torso, bevel=0.04)
        add_sphere("DrapedHood", 0.26 * scale_body, (1.2, 0.85, 0.55), (0, 0.17 * scale_body, 0.65 * scale_body), mat=cream_fab, parent=torso)
        # Vintage circular red/white crest print on black t-shirt chest (just like the photo!)
        add_cylinder("TeeCrestOuter", 0.135 * scale_body, 0.135 * scale_body, 0.02 * scale_body,
                     (0, -0.228 * scale_body, 0.42 * scale_body), (math.pi / 2, 0, 0), mat=white_fab, parent=torso)
        add_cylinder("TeeCrestInner", 0.105 * scale_body, 0.105 * scale_body, 0.026 * scale_body,
                     (0, -0.232 * scale_body, 0.42 * scale_body), (math.pi / 2, 0, 0), mat=red_fab, parent=torso)
        add_box("TeeCrestBar", (0.16 * scale_body, 0.032 * scale_body, 0.042 * scale_body),
                (0, -0.236 * scale_body, 0.42 * scale_body), (0, math.radians(-12), 0), mat=white_fab, parent=torso, bevel=0.006)

    elif variant == "enforcer":
        add_sphere("BareTrap", 0.22 * scale_body, (1.52, 0.78, 0.62), (0, 0, 0.64 * scale_body), mat=skin_mat, parent=torso)
        add_box("TankNeckSkin", (0.24 * scale_body, 0.13 * scale_body, 0.16 * scale_body), (0, -0.18 * scale_body, 0.57 * scale_body), mat=skin_mat, parent=torso, bevel=0.035)
        ink_mat = make_mat("TattooInk", (0.08, 0.10, 0.14), kind='skin')
        add_box("ChestTat", (0.19 * scale_body, 0.025 * scale_body, 0.048 * scale_body), (0, -0.245 * scale_body, 0.59 * scale_body), mat=ink_mat, parent=torso, bevel=0.006)
        add_cylinder("EnfBelt", 0.285 * scale_body, 0.285 * scale_body, 0.08 * scale_body, (0, 0, 0.04 * scale_body), mat=leather_blk, parent=torso)

    elif variant == "master":
        add_box("BareChestV", (0.21 * scale_body, 0.10 * scale_body, 0.32 * scale_body), (0, -0.20 * scale_body, 0.47 * scale_body), mat=skin_mat, parent=torso, bevel=0.025)
        for side in (-1, 1):
            add_box(f"GiLapel_{side}", (0.095 * scale_body, 0.065 * scale_body, 0.44 * scale_body),
                    (side * 0.12 * scale_body, -0.22 * scale_body, 0.42 * scale_body), (0, side * math.radians(16), 0), mat=red_fab, parent=torso, bevel=0.012)
        add_cylinder("BlackBelt", 0.315 * scale_body, 0.315 * scale_body, 0.105 * scale_body, (0, 0, 0.11 * scale_body), mat=black_fab, parent=torso)
        add_box("BeltKnot", (0.14 * scale_body, 0.09 * scale_body, 0.105 * scale_body), (0, -0.31 * scale_body, 0.11 * scale_body), mat=black_fab, parent=torso, bevel=0.02)
        add_box("BeltTailL", (0.072 * scale_body, 0.045 * scale_body, 0.28 * scale_body), (0.075 * scale_body, -0.32 * scale_body, -0.03 * scale_body), (math.radians(-15), math.radians(-14), 0), mat=black_fab, parent=torso, bevel=0.01)
        add_box("BeltTailR", (0.072 * scale_body, 0.045 * scale_body, 0.26 * scale_body), (-0.075 * scale_body, -0.32 * scale_body, -0.02 * scale_body), (math.radians(-13), math.radians(16), 0), mat=black_fab, parent=torso, bevel=0.01)

    elif variant == "vip":
        vest_mat = make_mat("KevlarVest", (0.07, 0.08, 0.10), kind='fabric', roughness=0.82)
        add_box("VestCore", (shoulder_w * 1.48, 0.50 * scale_body, 0.54 * scale_body), (0, -0.01, 0.41 * scale_body), mat=vest_mat, parent=torso, bevel=0.05)
        add_box("SecPlateFront", (0.44 * scale_body, 0.045 * scale_body, 0.105 * scale_body), (0, -0.27 * scale_body, 0.54 * scale_body), mat=yellow_badge, parent=torso, bevel=0.01)
        add_box("SecPlateBack", (0.48 * scale_body, 0.045 * scale_body, 0.115 * scale_body), (0, 0.26 * scale_body, 0.55 * scale_body), mat=yellow_badge, parent=torso, bevel=0.01)
        # Shoulder tactical radio + antenna!
        add_box("SecRadio", (0.08 * scale_body, 0.07 * scale_body, 0.14 * scale_body), (0.28 * scale_body, -0.24 * scale_body, 0.58 * scale_body), mat=charcoal_fab, parent=torso, bevel=0.012)
        add_cylinder("RadioAnt", 0.008 * scale_body, 0.006 * scale_body, 0.20 * scale_body, (0.30 * scale_body, -0.24 * scale_body, 0.72 * scale_body), mat=black_fab, parent=torso)
        for side in (-1, 1):
            add_box(f"ArmorPad_{side}", (0.19 * scale_body, 0.30 * scale_body, 0.14 * scale_body), (side * 0.42 * scale_body, 0, 0.65 * scale_body), (0, side * math.radians(-15), 0), mat=vest_mat, parent=torso, bevel=0.03)
            add_box(f"Pouch_{side}", (0.14 * scale_body, 0.085 * scale_body, 0.14 * scale_body), (side * 0.18 * scale_body, -0.275 * scale_body, 0.25 * scale_body), mat=charcoal_fab, parent=torso, bevel=0.018)

    elif variant == "tracksuit":
        add_box("TrackZip", (0.042 * scale_body, 0.035 * scale_body, 0.52 * scale_body), (0, -0.225 * scale_body, 0.36 * scale_body), mat=white_fab, parent=torso, bevel=0.006)
        add_cylinder("PoppedCollar", 0.21 * scale_body, 0.23 * scale_body, 0.13 * scale_body, (0, 0.02, 0.67 * scale_body), mat=chest_mat, parent=torso)
        chain_pts = [(-0.14, -0.18, 0.59), (-0.09, -0.235, 0.49), (0.0, -0.25, 0.44), (0.09, -0.235, 0.49), (0.14, -0.18, 0.59)]
        for i, (cx, cy, cz) in enumerate(chain_pts):
            add_sphere(f"ChainLink_{i}", 0.038 * scale_body, (1.1, 0.85, 1.0), (cx * scale_body, cy * scale_body, cz * scale_body), mat=gold_mat, parent=torso)
        add_cylinder("GoldMedallion", 0.064 * scale_body, 0.064 * scale_body, 0.024 * scale_body, (0, -0.265 * scale_body, 0.42 * scale_body), (math.pi / 2, 0, 0), mat=gold_mat, parent=torso)

    elif variant == "chef":
        # STARRED CHEF LUCONE: Double-breasted white chef coat, twin rows of black buttons, red neckerchief, black bistro apron & steel ladle!
        add_box("ChefLapel", (0.28 * scale_body, 0.04 * scale_body, 0.46 * scale_body), (0.03 * scale_body, -0.215 * scale_body, 0.40 * scale_body), mat=cream_fab, parent=torso, bevel=0.012)
        for row_i, bz in enumerate((0.26, 0.36, 0.46, 0.56)):
            for side in (-1, 1):
                add_sphere(f"ChefBtn_{row_i}_{side}", 0.022 * scale_body, (1, 0.6, 1),
                           (side * 0.095 * scale_body, -0.24 * scale_body, bz * scale_body), mat=black_fab, parent=torso, segs=10, rings=6)
        # Iconic crimson chef neckerchief knotted at throat!
        add_cylinder("ChefScarf", 0.19 * scale_body, 0.21 * scale_body, 0.09 * scale_body, (0, -0.01, 0.66 * scale_body), mat=red_fab, parent=torso)
        add_box("ScarfKnot", (0.12 * scale_body, 0.09 * scale_body, 0.11 * scale_body), (0, -0.21 * scale_body, 0.62 * scale_body), mat=red_fab, parent=torso, bevel=0.025)
        add_box("ScarfTail", (0.09 * scale_body, 0.04 * scale_body, 0.16 * scale_body), (0.02 * scale_body, -0.23 * scale_body, 0.50 * scale_body), (0, math.radians(-10), 0), mat=red_fab, parent=torso, bevel=0.012)
        # Black bistro apron wrapped around waist + pocket + steel spoon!
        add_cylinder("ChefApronWaist", 0.315 * scale_body, 0.315 * scale_body, 0.16 * scale_body, (0, 0, 0.08 * scale_body), mat=black_fab, parent=torso)
        add_box("ChefApronFront", (0.48 * scale_body, 0.05 * scale_body, 0.34 * scale_body), (0, -0.27 * scale_body, -0.04 * scale_body), mat=black_fab, parent=torso, bevel=0.016)
        add_box("ApronPocket", (0.22 * scale_body, 0.04 * scale_body, 0.12 * scale_body), (0.10 * scale_body, -0.295 * scale_body, 0.02 * scale_body), mat=charcoal_fab, parent=torso, bevel=0.01)
        add_cylinder("ChefLadle", 0.016 * scale_body, 0.016 * scale_body, 0.24 * scale_body, (0.14 * scale_body, -0.305 * scale_body, 0.12 * scale_body), (0, math.radians(-18), 0), mat=silver_mat, parent=torso)

    elif variant == "biker":
        # LEATHER BIKER LUCONE: Studded black moto jacket, burgundy tee, wide asymmetric lapels, diagonal chrome zip & heavy belt!
        add_box("BikerTeeV", (0.20 * scale_body, 0.06 * scale_body, 0.38 * scale_body), (0, -0.205 * scale_body, 0.44 * scale_body), mat=burgundy_fab, parent=torso, bevel=0.012)
        for side in (-1, 1):
            add_box(f"MotoLapel_{side}", (0.14 * scale_body, 0.055 * scale_body, 0.26 * scale_body),
                    (side * 0.16 * scale_body, -0.225 * scale_body, 0.50 * scale_body), (0, side * math.radians(24), 0), mat=leather_blk, parent=torso, bevel=0.014)
            add_sphere(f"LapelStud_{side}", 0.022 * scale_body, (1, 0.6, 1),
                       (side * 0.20 * scale_body, -0.258 * scale_body, 0.54 * scale_body), mat=silver_mat, parent=torso, segs=10, rings=6)
            # Shoulder epaulettes with silver studs
            add_box(f"Epaulette_{side}", (0.16 * scale_body, 0.08 * scale_body, 0.04 * scale_body),
                    (side * 0.34 * scale_body, 0.0, 0.68 * scale_body), (0, side * math.radians(-10), 0), mat=leather_blk, parent=torso, bevel=0.008)
            add_sphere(f"EpStud_{side}", 0.020 * scale_body, (1, 1, 0.6), (side * 0.28 * scale_body, 0.0, 0.705 * scale_body), mat=silver_mat, parent=torso, segs=8, rings=6)
        # Diagonal chrome zipper + heavy buckle belt
        add_box("MotoZip", (0.028 * scale_body, 0.03 * scale_body, 0.44 * scale_body), (0.05 * scale_body, -0.23 * scale_body, 0.32 * scale_body), (0, math.radians(14), 0), mat=silver_mat, parent=torso, bevel=0.005)
        add_cylinder("BikerBelt", 0.305 * scale_body, 0.305 * scale_body, 0.095 * scale_body, (0, 0, 0.06 * scale_body), mat=leather_blk, parent=torso)
        add_box("BikerBuckle", (0.12 * scale_body, 0.05 * scale_body, 0.085 * scale_body), (0, -0.30 * scale_body, 0.06 * scale_body), mat=silver_mat, parent=torso, bevel=0.012)

    elif variant == "samurai":
        # SHOGUN SAMURAI LUCONE: Layered crimson & black O-Yoroi cuirass, gold lacing ribs, massive tiered sode pauldrons, golden obi & kusazuri skirt!
        add_box("SamuraiDo", (shoulder_w * 1.48, 0.48 * scale_body, 0.52 * scale_body), (0, -0.01, 0.42 * scale_body), mat=samurai_red, parent=torso, bevel=0.05)
        for li, lz in enumerate((0.24, 0.36, 0.48, 0.58)):
            add_box(f"DoRib_{li}", (shoulder_w * 1.52, 0.50 * scale_body, 0.042 * scale_body), (0, -0.01, lz * scale_body), mat=gold_mat if li % 2 == 0 else samurai_blk, parent=torso, bevel=0.008)
        # Massive layered rectangular Samurai Sode shoulder shields!
        for side in (-1, 1):
            for pi in range(3):
                add_box(f"Sode_{side}_{pi}", (0.08 * scale_body, 0.34 * scale_body, 0.14 * scale_body),
                        (side * (0.48 + pi * 0.02) * scale_body, 0, (0.64 - pi * 0.11) * scale_body),
                        (0, side * math.radians(-16), 0), mat=samurai_red if pi != 1 else gold_mat, parent=torso, bevel=0.014)
        # Golden Obi sash + armored Kusazuri tasset plates
        add_cylinder("SamuraiObi", 0.32 * scale_body, 0.32 * scale_body, 0.12 * scale_body, (0, 0, 0.12 * scale_body), mat=gold_mat, parent=torso)
        for sx in (-0.20, 0.0, 0.20):
            add_box(f"KusazuriF_{sx}", (0.17 * scale_body, 0.05 * scale_body, 0.26 * scale_body),
                    (sx * scale_body, -0.30 * scale_body, -0.03 * scale_body), (math.radians(-10), 0, 0), mat=samurai_red, parent=torso, bevel=0.012)

    elif variant == "titan":
        # ARMORED TITAN LUCONE (Thanos-inspired blue/gold armor!)
        add_box("TitanBreastplate", (shoulder_w * 1.48, 0.48 * scale_body, 0.54 * scale_body), (0, -0.02, 0.45 * scale_body), mat=titan_gold, parent=torso, bevel=0.06)
        add_box("TitanCoreInset", (shoulder_w * 0.94, 0.51 * scale_body, 0.35 * scale_body), (0, -0.025, 0.45 * scale_body), mat=titan_blue, parent=torso, bevel=0.04)
        add_box("TitanCenterRib", (0.105 * scale_body, 0.54 * scale_body, 0.49 * scale_body), (0, -0.03, 0.44 * scale_body), mat=titan_gold, parent=torso, bevel=0.02)
        add_cylinder("TitanCollar", 0.30 * scale_body, 0.34 * scale_body, 0.12 * scale_body, (0, 0, 0.72 * scale_body), mat=titan_gold, parent=torso)
        for side in (-1, 1):
            add_box(f"TitanPauldron_{side}", (0.28 * scale_body, 0.38 * scale_body, 0.19 * scale_body),
                    (side * 0.49 * scale_body, 0, 0.66 * scale_body), (0, side * math.radians(-20), 0), mat=titan_gold, parent=torso, bevel=0.045)
        add_cylinder("TitanBelt", 0.32 * scale_body, 0.32 * scale_body, 0.12 * scale_body, (0, 0, 0.12 * scale_body), mat=titan_gold, parent=torso)
        add_box("TitanTassetF", (0.24 * scale_body, 0.06 * scale_body, 0.27 * scale_body), (0, -0.32 * scale_body, -0.02 * scale_body), mat=titan_gold, parent=torso, bevel=0.02)

    # --- Massive Broad Muscular Arms ---
    arm_l = make_empty("ArmL", (shoulder_w, 0, 0.58 * scale_body), parent=torso)
    arm_r = make_empty("ArmR", (-shoulder_w, 0, 0.58 * scale_body), parent=torso)
    ink_mat = make_mat("TattooInk", (0.08, 0.10, 0.14), kind='skin')
    wrap_mat = make_mat("HandWrap", (0.84, 0.82, 0.76), kind='fabric')

    for arm, tag in ((arm_l, "L"), (arm_r, "R")):
        side_sign = 1 if tag == "L" else -1
        is_gauntlet_arm = (variant == "titan" and tag == "L")

        add_sphere(f"Delt_{tag}", 0.165 * scale_body, (1.04, 0.96, 1.0), (0, 0, 0), mat=sleeve_mat, parent=arm)
        add_tapered_limb(f"Bicep_{tag}", 0.130 * scale_body, 0.106 * scale_body, 0.28 * scale_body,
                         (side_sign * 0.035, -0.055, -0.18 * scale_body), (math.radians(24), 0, 0), mat=sleeve_mat, parent=arm)

        fa_mat = titan_gold if is_gauntlet_arm else forearm_mat
        fa_r1 = (0.155 if is_gauntlet_arm else 0.112) * scale_body
        fa_r2 = (0.140 if is_gauntlet_arm else 0.088) * scale_body
        add_tapered_limb(f"Forearm_{tag}", fa_r1, fa_r2, 0.28 * scale_body,
                         (side_sign * 0.035, -0.21 * scale_body, -0.36 * scale_body), (math.radians(66), 0, 0), mat=fa_mat, parent=arm)

        fist_m = titan_gold if is_gauntlet_arm else (leather_blk if variant == "biker" else (wrap_mat if variant == "master" else skin_mat))
        fist_r = (0.165 if is_gauntlet_arm else 0.112) * scale_body
        add_sphere(f"Fist_{tag}", fist_r, (1.05, 1.18, 0.95), (side_sign * 0.025, -0.38 * scale_body, -0.44 * scale_body), mat=fist_m, parent=arm)

        if is_gauntlet_arm:
            add_cylinder("GauntletCuff", 0.172 * scale_body, 0.158 * scale_body, 0.12 * scale_body,
                         (0.035, -0.16 * scale_body, -0.33 * scale_body), (math.radians(66), 0, 0), mat=titan_gold, parent=arm)
            gem_specs = [
                ("GemMind", (0.98, 0.88, 0.12), (0.025, -0.37 * scale_body, -0.30 * scale_body), 0.046),
                ("GemPower", (0.72, 0.14, 0.98), (0.12 * scale_body, -0.42 * scale_body, -0.34 * scale_body), 0.036),
                ("GemSpace", (0.12, 0.56, 1.0), (0.05 * scale_body, -0.45 * scale_body, -0.34 * scale_body), 0.036),
                ("GemReality", (0.98, 0.14, 0.18), (-0.02 * scale_body, -0.45 * scale_body, -0.34 * scale_body), 0.036),
                ("GemSoul", (1.0, 0.48, 0.08), (-0.09 * scale_body, -0.42 * scale_body, -0.34 * scale_body), 0.036),
                ("GemTime", (0.14, 0.94, 0.34), (-0.11 * scale_body, -0.34 * scale_body, -0.42 * scale_body), 0.038),
            ]
            for gname, gcol, gloc, grad in gem_specs:
                gmat = make_mat(gname, gcol, roughness=0.08, metallic=0.1, emission=gcol, emission_strength=3.2)
                add_sphere(gname, grad * scale_body, (1, 1, 1), gloc, mat=gmat, parent=arm, segs=10, rings=8)

        if variant == "enforcer":
            add_cylinder(f"TatBand1_{tag}", 0.124 * scale_body, 0.124 * scale_body, 0.075 * scale_body, (side_sign * 0.035, -0.055, -0.18 * scale_body), (math.radians(24), 0, 0), mat=ink_mat, parent=arm)
            add_cylinder(f"TatBand2_{tag}", 0.108 * scale_body, 0.108 * scale_body, 0.068 * scale_body, (side_sign * 0.035, -0.19 * scale_body, -0.35 * scale_body), (math.radians(66), 0, 0), mat=ink_mat, parent=arm)
        elif variant == "tracksuit":
            add_box(f"ArmStripe_{tag}", (0.038 * scale_body, 0.076 * scale_body, 0.34 * scale_body), (side_sign * 0.145 * scale_body, -0.055, -0.18 * scale_body), (math.radians(24), 0, 0), mat=white_fab, parent=arm, bevel=0.005)
        elif variant == "chef":
            add_cylinder(f"RolledCuff_{tag}", 0.118 * scale_body, 0.118 * scale_body, 0.07 * scale_body, (side_sign * 0.035, -0.12 * scale_body, -0.28 * scale_body), (math.radians(48), 0, 0), mat=cream_fab, parent=arm)
        elif variant == "biker":
            add_cylinder(f"BikerCuff_{tag}", 0.098 * scale_body, 0.098 * scale_body, 0.05 * scale_body, (side_sign * 0.030, -0.29 * scale_body, -0.40 * scale_body), (math.radians(66), 0, 0), mat=silver_mat, parent=arm)

    # --- CONSISTENT LUCONE HEAD + OUTFIT HEADGEAR ---
    head = make_empty("Head", (0, -0.02, 0.80 * scale_body), parent=torso)
    add_tapered_limb("BullNeck", 0.135 * scale_body, 0.155 * scale_body, 0.16 * scale_body, (0, 0, -0.08 * scale_body), mat=skin_mat, parent=head)

    glasses_tint = "titan" if variant == "titan" else ("clear" if variant in ("classic", "chef", "biker", "vip", "master", "samurai") else "clear")
    frame_col = (0.92, 0.72, 0.18) if variant == "titan" else (0.05, 0.05, 0.07)
    hr = build_lucone_head(head, scale_body, skin_mat, hair_mat, glasses_tint=glasses_tint, frame_color=frame_col, add_hair=True)

    # Variant-specific headgear on top of Lucone's head
    if variant == "vip":
        add_sphere("Earpiece", 0.038 * scale_body, (1, 1, 1), (-hr * 1.02, -0.01, 0.03 * scale_body), mat=white_fab, parent=head)
        add_tapered_limb("EarWire", 0.013 * scale_body, 0.012 * scale_body, 0.18 * scale_body, (-hr * 0.98, 0.02, -0.08 * scale_body), (0, math.radians(-16), 0), mat=white_fab, parent=head, segs=8)
    elif variant == "master":
        add_cylinder("Headband", hr * 1.06, hr * 1.06, 0.074 * scale_body, (0, 0, 0.15 * scale_body), mat=red_fab, parent=head)
        add_box("BandTail1", (0.062 * scale_body, 0.24 * scale_body, 0.026 * scale_body), (0.045 * scale_body, 0.27 * scale_body, 0.11 * scale_body), (math.radians(-18), 0, math.radians(-16)), mat=red_fab, parent=head, bevel=0.007)
        add_box("BandTail2", (0.062 * scale_body, 0.21 * scale_body, 0.026 * scale_body), (-0.045 * scale_body, 0.25 * scale_body, 0.09 * scale_body), (math.radians(-26), 0, math.radians(18)), mat=red_fab, parent=head, bevel=0.007)
    elif variant == "chef":
        # Tall iconic pleated white Chef Toque hat!!
        add_cylinder("ToqueBand", hr * 1.02, hr * 1.04, 0.16 * scale_body, (0, 0.01, 0.24 * scale_body), mat=white_fab, parent=head)
        add_sphere("ToquePuffCenter", 0.23 * scale_body, (1.12, 1.08, 0.85), (0, 0.01, 0.42 * scale_body), mat=white_fab, parent=head)
        for pi in range(5):
            ang = (pi / 5.0) * math.pi * 2
            add_sphere(f"ToquePleat_{pi}", 0.14 * scale_body, (1, 1, 0.82),
                       (math.cos(ang) * 0.13 * scale_body, math.sin(ang) * 0.13 * scale_body, 0.44 * scale_body), mat=white_fab, parent=head, segs=10, rings=8)
    elif variant == "samurai":
        # Iconic Samurai Kabuto Helmet with Golden Kuwagata Crescent Horns!!
        add_sphere("KabutoDome", hr * 1.08, (1.04, 1.08, 0.72), (0, 0.02, 0.18 * scale_body), mat=samurai_blk, parent=head)
        add_cylinder("KabutoSkirt", hr * 1.24, hr * 1.10, 0.14 * scale_body, (0, 0.06 * scale_body, 0.08 * scale_body), mat=samurai_red, parent=head)
        # Gleaming golden crescent horns on front brow!
        add_sphere("CrestHub", 0.055 * scale_body, (1, 0.5, 1), (0, -hr * 1.06, 0.21 * scale_body), mat=gold_mat, parent=head)
        for side in (-1, 1):
            add_box(f"Kuwagata_{side}", (0.048 * scale_body, 0.028 * scale_body, 0.30 * scale_body),
                    (side * 0.14 * scale_body, -hr * 1.06, 0.32 * scale_body), (math.radians(-10), side * math.radians(-38), 0),
                    mat=gold_mat, parent=head, bevel=0.008)
    elif variant == "titan":
        add_sphere("TitanHelm", hr * 1.06, (1.02, 1.06, 0.72), (0, 0.02, 0.17 * scale_body), mat=titan_gold, parent=head)
        add_box("TitanHelmCrest", (0.08 * scale_body, 0.36 * scale_body, 0.085 * scale_body), (0, 0.01, 0.30 * scale_body), mat=titan_gold, parent=head, bevel=0.018)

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


def render_all():
    os.makedirs(ASSETS_DIR, exist_ok=True)
    specs = [
        ("classic", 144, 3.85, 1.22),
        ("enforcer", 144, 3.75, 1.18),
        ("master", 144, 3.90, 1.22),
        ("vip", 160, 4.15, 1.28),
        ("tracksuit", 144, 3.85, 1.22),
        ("chef", 160, 4.35, 1.38),
        ("biker", 144, 4.00, 1.26),
        ("samurai", 160, 4.35, 1.36),
        ("titan", 176, 4.55, 1.40),
        ("boss", 208, 5.55, 1.54),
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
