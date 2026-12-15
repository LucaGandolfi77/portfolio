"""Build and render all 5 distinct muscular bouncer variants + Grandmaster Mini-Boss (all wearing glasses/sunglasses!)."""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_cycles_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_capsule, add_glasses, render_spritesheet
)

ASSETS_DIR = os.path.join(SCRIPT_DIR, "..", "assets")


def build_bouncer(variant):
    """
    Build a muscular broad-shouldered bouncer rig facing local -Y.
    Variants: 'classic', 'enforcer', 'master', 'vip', 'tracksuit', 'boss'
    """
    root = make_empty(f"Bouncer_{variant}", (0, 0, 0))

    # Shared & variant-specific proportions
    is_boss = (variant == "boss")
    is_vip = (variant == "vip")
    is_enforcer = (variant == "enforcer")
    scale_body = 1.24 if is_boss else (1.12 if is_vip else (0.98 if is_enforcer else 1.04))
    shoulder_w = 0.56 if is_boss else (0.50 if is_vip else 0.45)

    pelvis = make_empty("Pelvis", (0, 0, 0.78 * scale_body), parent=root)
    torso = make_empty("Torso", (0, 0, 0.05), parent=pelvis)

    # Skin tone per variant for extra visual diversity
    skin_tones = {
        "classic": (0.86, 0.65, 0.50),
        "enforcer": (0.76, 0.52, 0.37),
        "master": (0.90, 0.70, 0.52),
        "vip": (0.54, 0.35, 0.24),
        "tracksuit": (0.88, 0.67, 0.53),
        "boss": (0.82, 0.58, 0.43),
    }
    skin_mat = make_mat(f"Skin_{variant}", skin_tones[variant], roughness=0.48)
    black_mat = make_mat("BouncerBlack", (0.07, 0.08, 0.11), roughness=0.48)
    charcoal_mat = make_mat("BouncerCharcoal", (0.14, 0.16, 0.20), roughness=0.52)
    white_mat = make_mat("BouncerWhite", (0.95, 0.96, 0.98), roughness=0.45)
    gold_mat = make_mat("BouncerGold", (0.95, 0.74, 0.18), roughness=0.20, metallic=0.95)
    red_mat = make_mat("BouncerRed", (0.86, 0.12, 0.16), roughness=0.42)
    yellow_mat = make_mat("BouncerYellow", (0.98, 0.80, 0.10), roughness=0.32, emission=(0.9, 0.7, 0.05), emission_strength=0.22)
    boot_mat = make_mat("BouncerBoot", (0.06, 0.06, 0.08), roughness=0.32, metallic=0.15)
    hair_dark = make_mat("BouncerHairDark", (0.05, 0.05, 0.07), roughness=0.42)

    # Variant outfit materials
    if variant == "classic":
        pants_mat = black_mat
        chest_mat = black_mat
        sleeve_mat = black_mat
        forearm_mat = black_mat
    elif variant == "enforcer":
        pants_mat = make_mat("EnfCargo", (0.16, 0.19, 0.15), roughness=0.65)
        chest_mat = make_mat("EnfTank", (0.20, 0.24, 0.18), roughness=0.58)
        sleeve_mat = skin_mat
        forearm_mat = skin_mat
    elif variant == "master":
        pants_mat = white_mat
        chest_mat = white_mat
        sleeve_mat = skin_mat
        forearm_mat = skin_mat
    elif variant == "vip":
        pants_mat = make_mat("VipPants", (0.10, 0.13, 0.19), roughness=0.55)
        chest_mat = make_mat("VipShirt", (0.12, 0.17, 0.28), roughness=0.52)
        sleeve_mat = chest_mat
        forearm_mat = skin_mat
    elif variant == "tracksuit":
        track_blue = make_mat("TrackBlue", (0.10, 0.34, 0.84), roughness=0.42)
        pants_mat = track_blue
        chest_mat = track_blue
        sleeve_mat = track_blue
        forearm_mat = track_blue
    else:  # boss
        pants_mat = black_mat
        chest_mat = black_mat
        sleeve_mat = skin_mat
        forearm_mat = skin_mat

    # --- Heavy Stomping Legs ---
    hip_x = 0.19 * scale_body
    leg_l = make_empty("LegL", (hip_x, 0, -0.04), parent=pelvis)
    leg_r = make_empty("LegR", (-hip_x, 0, -0.04), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_capsule(f"Thigh_{tag}", 0.125 * scale_body, 0.30 * scale_body, (0, 0, -0.18 * scale_body), mat=pants_mat, parent=leg)
        add_capsule(f"Shin_{tag}", 0.108 * scale_body, 0.30 * scale_body, (0, 0.01, -0.46 * scale_body), mat=pants_mat, parent=leg)
        # Tracksuit white stripes on legs
        if variant == "tracksuit":
            side_sign = 1 if tag == "L" else -1
            add_box(f"LegStripe_{tag}", (0.03, 0.055, 0.56), (side_sign * 0.12, 0, -0.32), mat=white_mat, parent=leg, bevel=0.006)
        # Heavy stomping boot / martial sneaker
        shoe_m = white_mat if variant == "tracksuit" else (black_mat if variant == "master" else boot_mat)
        add_box(f"Boot_{tag}", (0.19 * scale_body, 0.34 * scale_body, 0.14 * scale_body),
                (0, -0.07 * scale_body, -0.66 * scale_body), mat=shoe_m, parent=leg, bevel=0.03)
        if variant == "boss":
            add_box(f"BootTrim_{tag}", (0.20 * scale_body, 0.12 * scale_body, 0.06 * scale_body),
                    (0, -0.18 * scale_body, -0.68 * scale_body), mat=gold_mat, parent=leg, bevel=0.012)

    # --- Massive Broad-Shouldered Muscular Torso ---
    # Broad V-taper chest
    add_cylinder("Waist", 0.25 * scale_body, 0.31 * scale_body, 0.30 * scale_body, (0, 0, 0.16 * scale_body), mat=chest_mat, parent=torso)
    add_box("UpperChest", (shoulder_w * 1.55, 0.42 * scale_body, 0.46 * scale_body), (0, -0.01, 0.44 * scale_body), mat=chest_mat, parent=torso, bevel=0.10)
    # Huge pectoral bulk
    for side in (-1, 1):
        add_sphere(f"Pec_{side}", radius=0.19 * scale_body, scale=(1.1, 0.85, 0.95),
                   loc=(side * 0.17 * scale_body, -0.14 * scale_body, 0.46 * scale_body), mat=chest_mat, parent=torso)

    # --- Variant-Specific Torso Details ---
    if variant == "classic":
        # Crisp white dress shirt V-front & black tie + suit lapels + belt
        add_box("WhiteShirt", (0.22, 0.08, 0.42), (0, -0.21, 0.46), mat=white_mat, parent=torso, bevel=0.015)
        add_box("Tie", (0.068, 0.055, 0.36), (0, -0.245, 0.41), mat=black_mat, parent=torso, bevel=0.01)
        add_box("TieKnot", (0.082, 0.06, 0.07), (0, -0.25, 0.59), mat=black_mat, parent=torso, bevel=0.012)
        for side in (-1, 1):
            add_box(f"Lapel_{side}", (0.095, 0.065, 0.36), (side * 0.125, -0.22, 0.46), (0, side * math.radians(14), 0), mat=charcoal_mat, parent=torso, bevel=0.012)
        # White pocket square
        add_box("PocketSq", (0.075, 0.04, 0.045), (0.21, -0.225, 0.52), mat=white_mat, parent=torso, bevel=0.008)
        # Belt with silver buckle
        add_cylinder("SuitBelt", 0.275, 0.275, 0.08, (0, 0, 0.05), mat=charcoal_mat, parent=torso)
        add_box("Buckle", (0.09, 0.05, 0.07), (0, -0.27, 0.05), mat=gold_mat, parent=torso, bevel=0.01)

    elif variant == "enforcer":
        # Muscular bare traps & upper chest above tight tank top
        add_sphere("BareTrap", radius=0.22, scale=(1.55, 0.85, 0.65), loc=(0, 0.0, 0.65), mat=skin_mat, parent=torso)
        add_box("TankNeckSkin", (0.24, 0.14, 0.18), (0, -0.18, 0.58), mat=skin_mat, parent=torso, bevel=0.04)
        # Bold chest tattoo ink accent
        ink_mat = make_mat("TattooInk", (0.06, 0.09, 0.14), roughness=0.5)
        add_box("ChestTat", (0.18, 0.03, 0.05), (0, -0.245, 0.60), mat=ink_mat, parent=torso, bevel=0.008)
        add_cylinder("EnfBelt", 0.265, 0.265, 0.085, (0, 0, 0.04), mat=black_mat, parent=torso)

    elif variant == "master":
        # Open V-neck bare chest inside sleeveless white karate gi + crimson trim + iconic BLACK BELT
        add_box("BareChestV", (0.20, 0.11, 0.34), (0, -0.20, 0.48), mat=skin_mat, parent=torso, bevel=0.03)
        for side in (-1, 1):
            add_box(f"GiLapel_{side}", (0.09, 0.07, 0.44), (side * 0.11, -0.22, 0.43), (0, side * math.radians(16), 0), mat=red_mat, parent=torso, bevel=0.015)
        # Iconic thick Black Belt + dangling knot tails
        add_cylinder("BlackBelt", 0.295, 0.295, 0.11, (0, 0, 0.11), mat=black_mat, parent=torso)
        add_box("BeltKnot", (0.14, 0.10, 0.11), (0, -0.29, 0.11), mat=black_mat, parent=torso, bevel=0.025)
        add_box("BeltTailL", (0.075, 0.05, 0.30), (0.07, -0.31, -0.04), (math.radians(-16), math.radians(-14), 0), mat=black_mat, parent=torso, bevel=0.012)
        add_box("BeltTailR", (0.075, 0.05, 0.28), (-0.07, -0.31, -0.03), (math.radians(-14), math.radians(16), 0), mat=black_mat, parent=torso, bevel=0.012)

    elif variant == "vip":
        # Heavy armored tactical Kevlar SECURITY vest + bright yellow/gold SECURITY chest & back plates
        vest_mat = make_mat("KevlarVest", (0.06, 0.07, 0.09), roughness=0.55, metallic=0.12)
        add_box("VestCore", (shoulder_w * 1.50, 0.50 * scale_body, 0.56 * scale_body), (0, -0.01, 0.41 * scale_body), mat=vest_mat, parent=torso, bevel=0.06)
        # Bright high-contrast yellow SECURITY badge bars (front + back so readable from all 8 angles!)
        add_box("SecPlateFront", (0.44, 0.05, 0.11), (0, -0.295, 0.55), mat=yellow_mat, parent=torso, bevel=0.012)
        add_box("SecPlateBack", (0.48, 0.05, 0.12), (0, 0.285, 0.56), mat=yellow_mat, parent=torso, bevel=0.012)
        # Tactical armor shoulder pads
        for side in (-1, 1):
            add_box(f"ArmorPad_{side}", (0.20, 0.32, 0.16), (side * 0.44, 0, 0.67), (0, side * math.radians(-15), 0), mat=vest_mat, parent=torso, bevel=0.035)
            add_box(f"Pouch_{side}", (0.14, 0.09, 0.15), (side * 0.18, -0.30, 0.25), mat=charcoal_mat, parent=torso, bevel=0.02)

    elif variant == "tracksuit":
        # White center zip + popped collar + chunky gleaming GOLD CHAIN!
        add_box("TrackZip", (0.045, 0.04, 0.54), (0, -0.23, 0.36), mat=white_mat, parent=torso, bevel=0.008)
        add_cylinder("PoppedCollar", 0.21, 0.23, 0.14, (0, 0.02, 0.68), mat=chest_mat, parent=torso)
        # Chunky Gold Chain necklace + medallion
        chain_pts = [(-0.14, -0.18, 0.60), (-0.09, -0.24, 0.49), (0.0, -0.26, 0.44), (0.09, -0.24, 0.49), (0.14, -0.18, 0.60)]
        for i, pt in enumerate(chain_pts):
            add_sphere(f"ChainLink_{i}", 0.042, (1.1, 0.9, 1.0), pt, mat=gold_mat, parent=torso)
        add_cylinder("GoldMedallion", 0.068, 0.068, 0.026, (0, -0.275, 0.42), (math.pi / 2, 0, 0), mat=gold_mat, parent=torso)

    elif variant == "boss":
        # Grandmaster ornate black & gold sleeveless tuxedo-gi + crimson/gold sash + glowing gold shoulder crest!
        add_box("BossBareChest", (0.24, 0.13, 0.36), (0, -0.24, 0.58), mat=skin_mat, parent=torso, bevel=0.035)
        for side in (-1, 1):
            add_box(f"BossLapel_{side}", (0.12, 0.09, 0.52), (side * 0.15, -0.26, 0.52), (0, side * math.radians(15), 0), mat=gold_mat, parent=torso, bevel=0.018)
            add_box(f"BossPauldron_{side}", (0.24, 0.34, 0.15), (side * 0.52, 0, 0.78), (0, side * math.radians(-18), 0), mat=gold_mat, parent=torso, bevel=0.04)
        # Crimson Grandmaster Sash + Gold buckle
        add_cylinder("BossSash", 0.37, 0.37, 0.14, (0, 0, 0.13), mat=red_mat, parent=torso)
        add_box("BossBuckle", (0.18, 0.09, 0.14), (0, -0.37, 0.13), mat=gold_mat, parent=torso, bevel=0.025)
        add_box("BossSashTailL", (0.09, 0.06, 0.38), (0.09, -0.38, -0.06), (math.radians(-18), math.radians(-14), 0), mat=red_mat, parent=torso, bevel=0.014)
        add_box("BossSashTailR", (0.09, 0.06, 0.35), (-0.09, -0.38, -0.05), (math.radians(-15), math.radians(16), 0), mat=red_mat, parent=torso, bevel=0.014)

    # --- Massive Muscular Arms ---
    arm_l = make_empty("ArmL", (shoulder_w, 0, 0.58 * scale_body), parent=torso)
    arm_r = make_empty("ArmR", (-shoulder_w, 0, 0.58 * scale_body), parent=torso)
    ink_mat = make_mat("TattooInk", (0.06, 0.09, 0.14), roughness=0.5)
    wrap_mat = make_mat("HandWrap", (0.92, 0.90, 0.86), roughness=0.6)
    glow_gold = make_mat("BossBracerGlow", (1.0, 0.78, 0.15), roughness=0.18, metallic=0.9, emission=(1.0, 0.65, 0.05), emission_strength=0.9)

    for arm, tag in ((arm_l, "L"), (arm_r, "R")):
        side_sign = 1 if tag == "L" else -1
        # Huge deltoid shoulder
        add_sphere(f"Delt_{tag}", 0.175 * scale_body, (1.05, 1.0, 1.0), (0, 0, 0), mat=sleeve_mat, parent=arm)
        # Bicep + forearm bent forward in ready/brawling posture
        add_capsule(f"Bicep_{tag}", 0.13 * scale_body, 0.28 * scale_body, (side_sign * 0.04, -0.06, -0.18 * scale_body), (math.radians(24), 0, 0), mat=sleeve_mat, parent=arm)
        add_capsule(f"Forearm_{tag}", 0.115 * scale_body, 0.28 * scale_body, (side_sign * 0.04, -0.22 * scale_body, -0.36 * scale_body), (math.radians(66), 0, 0), mat=forearm_mat, parent=arm)
        # Huge brawling fist
        fist_m = glow_gold if variant == "boss" else (wrap_mat if variant == "master" else skin_mat)
        add_sphere(f"Fist_{tag}", 0.125 * scale_body, (1.05, 1.15, 0.95), (side_sign * 0.03, -0.39 * scale_body, -0.44 * scale_body), mat=fist_m, parent=arm)

        # Variant arm accents
        if variant == "enforcer":
            # Bold black tribal tattoo bands on bare biceps & forearms
            add_cylinder(f"TatBand1_{tag}", 0.136, 0.136, 0.08, (side_sign * 0.04, -0.06, -0.18), (math.radians(24), 0, 0), mat=ink_mat, parent=arm)
            add_cylinder(f"TatBand2_{tag}", 0.120, 0.120, 0.07, (side_sign * 0.04, -0.20, -0.35), (math.radians(66), 0, 0), mat=ink_mat, parent=arm)
        elif variant == "tracksuit":
            # Twin white athletic stripes along sleeves
            add_box(f"ArmStripe_{tag}", (0.04, 0.08, 0.34), (side_sign * 0.15, -0.06, -0.18), (math.radians(24), 0, 0), mat=white_mat, parent=arm, bevel=0.006)
        elif variant == "boss":
            # Glowing gold martial bracers
            add_cylinder(f"Bracer_{tag}", 0.145 * scale_body, 0.135 * scale_body, 0.18 * scale_body, (side_sign * 0.04, -0.28 * scale_body, -0.40 * scale_body), (math.radians(66), 0, 0), mat=glow_gold, parent=arm)

    # --- Head, Hair, Earpiece/Headband & UNMISTAKABLE GLASSES / SUNGLASSES ---
    head = make_empty("Head", (0, -0.02, 0.80 * scale_body), parent=torso)
    # Thick muscular bull neck
    add_cylinder("BullNeck", 0.15 * scale_body, 0.135 * scale_body, 0.16 * scale_body, (0, 0, -0.08 * scale_body), mat=skin_mat, parent=head)
    hr = 0.22 * scale_body
    # Strong square-jawed head
    add_sphere("Skull", radius=hr, scale=(0.98, 1.0, 1.08), loc=(0, 0, 0.06 * scale_body), mat=skin_mat, parent=head)
    add_box("Jaw", (0.31 * scale_body, 0.29 * scale_body, 0.18 * scale_body), (0, -0.04 * scale_body, -0.02 * scale_body), mat=skin_mat, parent=head, bevel=0.06)
    add_sphere("EarL", 0.055 * scale_body, (0.55, 0.8, 1.0), (hr * 0.96, 0.0, 0.05 * scale_body), mat=skin_mat, parent=head)
    add_sphere("EarR", 0.055 * scale_body, (0.55, 0.8, 1.0), (-hr * 0.96, 0.0, 0.05 * scale_body), mat=skin_mat, parent=head)
    # Stern mouth/frown
    add_box("Mouth", (0.11 * scale_body, 0.025, 0.022), (0, -hr * 0.94, -0.045 * scale_body), mat=hair_dark, parent=head, bevel=0.006)

    if variant == "classic":
        # Slicked-back dark bouncer hair
        add_sphere("SlickHair", radius=hr * 1.03, scale=(1.0, 1.05, 0.72), loc=(0, 0.03, 0.16 * scale_body), mat=hair_dark, parent=head)
        # Security earpiece + white coiled wire on right ear
        add_sphere("Earpiece", 0.04, (1, 1, 1), (-hr * 1.04, -0.02, 0.04), mat=white_mat, parent=head)
        add_capsule("EarWire", 0.015, 0.18, (-hr * 1.0, 0.02, -0.08), (0, math.radians(-16), 0), mat=white_mat, parent=head)
        # Sleek black club-bouncer wraparound sunglasses
        add_glasses(head, head_radius=hr, style="wraparound",
                    frame_color=(0.04, 0.04, 0.06),
                    lens_color=(0.02, 0.04, 0.08),
                    lens_emission=(0.15, 0.45, 0.75), lens_emit_str=0.45,
                    glint_color=(0.90, 0.98, 1.0), z_offset=0.08 * scale_body, scale_mul=scale_body * 1.26)

    elif variant == "enforcer":
        # Glossy shaved head + thick dark sculpted beard
        add_box("Beard", (0.31 * scale_body, 0.22 * scale_body, 0.19 * scale_body), (0, -0.09 * scale_body, -0.05 * scale_body), mat=hair_dark, parent=head, bevel=0.06)
        # Sporty crimson-tinted aviator sunglasses
        add_glasses(head, head_radius=hr, style="aviator",
                    frame_color=(0.82, 0.85, 0.90),
                    lens_color=(0.55, 0.04, 0.06),
                    lens_emission=(0.95, 0.16, 0.12), lens_emit_str=0.65,
                    glint_color=(1.0, 0.92, 0.85), z_offset=0.08 * scale_body, scale_mul=scale_body * 1.28)

    elif variant == "master":
        # Spiky dark martial arts hair + iconic bright RED HEADBAND with trailing tails
        add_sphere("MasterHair", radius=hr * 1.04, scale=(1.04, 1.04, 0.78), loc=(0, 0.02, 0.17 * scale_body), mat=hair_dark, parent=head)
        add_cylinder("Headband", hr * 1.07, hr * 1.07, 0.078, (0, 0, 0.145 * scale_body), mat=red_mat, parent=head)
        add_box("BandTail1", (0.065, 0.24, 0.03), (0.05, 0.27, 0.11), (math.radians(-18), 0, math.radians(-16)), mat=red_mat, parent=head, bevel=0.008)
        add_box("BandTail2", (0.065, 0.21, 0.03), (-0.05, 0.25, 0.09), (math.radians(-26), 0, math.radians(18)), mat=red_mat, parent=head, bevel=0.008)
        # Iconic gold-rimmed round martial arts master sunglasses
        add_glasses(head, head_radius=hr, style="round",
                    frame_color=(0.96, 0.76, 0.18),
                    lens_color=(0.05, 0.04, 0.08),
                    lens_emission=(0.30, 0.16, 0.55), lens_emit_str=0.45,
                    glint_color=(1.0, 0.96, 0.82), z_offset=0.078 * scale_body, scale_mul=scale_body * 1.32)

    elif variant == "vip":
        # Military flat-top buzzcut
        add_cylinder("BuzzCut", hr * 0.96, hr * 0.92, 0.13 * scale_body, (0, 0.01, 0.20 * scale_body), mat=hair_dark, parent=head)
        # Heavy amber-gold reflective tactical ballistic glasses/visor
        add_glasses(head, head_radius=hr, style="tactical",
                    frame_color=(0.08, 0.09, 0.12),
                    lens_color=(0.95, 0.58, 0.05),
                    lens_emission=(1.0, 0.65, 0.08), lens_emit_str=0.80,
                    glint_color=(1.0, 1.0, 0.90), z_offset=0.082 * scale_body, scale_mul=scale_body * 1.24)

    elif variant == "tracksuit":
        # Retro slick pompadour hair
        add_box("Pomp", (0.28, 0.36, 0.15), (0, -0.02, 0.24 * scale_body), (math.radians(12), 0, 0), mat=hair_dark, parent=head, bevel=0.055)
        # Retro gold-framed teal/cyan tinted shades
        add_glasses(head, head_radius=hr, style="retro",
                    frame_color=(0.96, 0.78, 0.20),
                    lens_color=(0.04, 0.32, 0.42),
                    lens_emission=(0.12, 0.75, 0.88), lens_emit_str=0.65,
                    glint_color=(0.92, 1.0, 1.0), z_offset=0.082 * scale_body, scale_mul=scale_body * 1.28)

    elif variant == "boss":
        # Wild grandmaster silver-streaked spiked hair
        silver_hair = make_mat("BossHair", (0.72, 0.76, 0.84), roughness=0.35, metallic=0.15)
        add_sphere("BossHairCap", radius=hr * 1.06, scale=(1.06, 1.08, 0.82), loc=(0, 0.03, 0.17 * scale_body), mat=silver_hair, parent=head)
        for idx, ang in enumerate((-45, -15, 15, 45)):
            rad = math.radians(ang)
            add_cylinder(f"BossSpike_{idx}", 0.09, 0.015, 0.28,
                         (math.sin(rad) * 0.18, 0.14, 0.30 * scale_body),
                         (math.radians(42), math.radians(-ang * 0.6), 0), mat=silver_hair, parent=head, segs=10)
        # Iconic oversized gold-rimmed mirrored grandmaster sunglasses
        add_glasses(head, head_radius=hr, style="boss",
                    frame_color=(1.0, 0.80, 0.18),
                    lens_color=(0.75, 0.08, 0.25),
                    lens_emission=(1.0, 0.22, 0.42), lens_emit_str=0.90,
                    glint_color=(1.0, 0.98, 0.86), z_offset=0.086 * scale_body, scale_mul=scale_body * 1.26)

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
    """
    Frames 0-3: Heavy stomping charge cycle
    Frame 4: Martial arts punch / flying-kick lunge attack
    Frame 5: Dramatic KO / knockback tumble pose
    """
    sb = parts["scale_body"]
    variant = parts["variant"]

    # Reset
    parts["pelvis"].location = (0, 0, 0.78 * sb)
    parts["pelvis"].rotation_euler = (0, 0, 0)
    parts["torso"].rotation_euler = (math.radians(8), 0, 0)
    parts["head"].rotation_euler = (math.radians(-26), 0, 0)
    parts["leg_l"].rotation_euler = (0, 0, 0)
    parts["leg_r"].rotation_euler = (0, 0, 0)
    parts["arm_l"].rotation_euler = (0, 0, 0)
    parts["arm_r"].rotation_euler = (0, 0, 0)

    if frame_idx in (0, 1, 2, 3):
        phase = frame_idx * (math.pi / 2.0)
        stride = math.sin(phase)
        stomp = abs(math.cos(phase)) * 0.08 * sb
        parts["pelvis"].location = (0, 0, 0.78 * sb + stomp)
        parts["torso"].rotation_euler = (math.radians(14), 0, stride * 0.15)
        parts["leg_l"].rotation_euler = (stride * 0.68, 0, 0)
        parts["leg_r"].rotation_euler = (-stride * 0.68, 0, 0)
        # Heavy brawler arm pump
        parts["arm_l"].rotation_euler = (-stride * 0.62 + 0.25, 0, 0)
        parts["arm_r"].rotation_euler = (stride * 0.62 + 0.25, 0, 0)

    elif frame_idx == 4:
        if variant in ("master", "boss"):
            # Dramatic flying martial arts kick / shockwave lunge!
            parts["pelvis"].location = (0, -0.14, 0.94 * sb)
            parts["pelvis"].rotation_euler = (math.radians(-22), 0, math.radians(16))
            parts["torso"].rotation_euler = (math.radians(8), 0, math.radians(-18))
            parts["leg_r"].rotation_euler = (math.radians(108), 0, math.radians(8))
            parts["leg_l"].rotation_euler = (math.radians(-48), 0, 0)
            parts["arm_l"].rotation_euler = (math.radians(65), math.radians(-25), 0)
            parts["arm_r"].rotation_euler = (math.radians(-35), math.radians(30), 0)
        else:
            # Heavy lunging haymaker / martial arts straight punch!
            parts["pelvis"].location = (0, -0.12, 0.75 * sb)
            parts["torso"].rotation_euler = (math.radians(24), 0, math.radians(28))
            parts["leg_l"].rotation_euler = (0.55, 0, 0)
            parts["leg_r"].rotation_euler = (-0.52, 0, 0)
            parts["arm_r"].rotation_euler = (math.radians(95), 0, math.radians(-18))
            parts["arm_l"].rotation_euler = (math.radians(-30), 0, math.radians(25))

    elif frame_idx == 5:
        # Dramatic KO / knockback tumble backwards
        parts["pelvis"].location = (0, 0.16, 0.42 * sb)
        parts["pelvis"].rotation_euler = (math.radians(-78), math.radians(12), 0)
        parts["torso"].rotation_euler = (math.radians(-10), 0, math.radians(-14))
        parts["head"].rotation_euler = (math.radians(-16), math.radians(18), 0)
        parts["leg_l"].rotation_euler = (math.radians(40), math.radians(15), 0)
        parts["leg_r"].rotation_euler = (math.radians(25), math.radians(-22), 0)
        parts["arm_l"].rotation_euler = (math.radians(120), math.radians(-45), 0)
        parts["arm_r"].rotation_euler = (math.radians(105), math.radians(55), 0)


def render_all():
    os.makedirs(ASSETS_DIR, exist_ok=True)
    specs = [
        ("classic", 128, 3.15, 1.00),
        ("enforcer", 128, 3.10, 0.96),
        ("master", 128, 3.25, 1.00),
        ("vip", 144, 3.50, 1.06),
        ("tracksuit", 128, 3.15, 1.00),
        ("boss", 192, 4.10, 1.20),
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
