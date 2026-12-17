"""Build and render VITTO — tall, lean protagonist dressed in light streetwear (white oversized tee, light denim, white sneakers) with swept-up dark hair and 3 upgradeable weapons (Bat -> Katana -> AK-47)."""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_cycles_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_tapered_limb,
    add_sculpted_head, render_spritesheet
)

ASSETS_DIR = os.path.join(SCRIPT_DIR, "..", "assets")


def build_baseball_bat(parent):
    """Turned ash-wood baseball bat with black grip tape & red slugger band."""
    bat = make_empty("Weapon_Bat", (0, 0, 0), parent=parent)
    ash_wood = make_mat("BatWood", (0.68, 0.50, 0.28), kind='wood')
    grip_tape = make_mat("BatGrip", (0.07, 0.07, 0.09), kind='leather')
    red_band = make_mat("BatBand", (0.72, 0.14, 0.14), kind='fabric')

    pivot = make_empty("BatPivot", (0.02, -0.05, 0.06), (math.radians(-38), 0, math.radians(-18)), parent=bat)
    add_cylinder("BatKnob", 0.036, 0.024, 0.04, (0, 0.14, 0), (math.pi / 2, 0, 0), mat=grip_tape, parent=pivot)
    add_cylinder("BatGrip", 0.024, 0.028, 0.34, (0, -0.04, 0), (math.pi / 2, 0, 0), mat=grip_tape, parent=pivot)
    add_cylinder("BatNeck", 0.028, 0.052, 0.36, (0, -0.38, 0), (math.pi / 2, 0, 0), mat=ash_wood, parent=pivot)
    add_cylinder("BatBarrel", 0.052, 0.062, 0.44, (0, -0.77, 0), (math.pi / 2, 0, 0), mat=ash_wood, parent=pivot)
    add_cylinder("BatStripe", 0.058, 0.060, 0.08, (0, -0.72, 0), (math.pi / 2, 0, 0), mat=red_band, parent=pivot)
    add_sphere("BatTip", 0.060, (1.0, 0.65, 1.0), (0, -0.99, 0), mat=ash_wood, parent=pivot)
    return bat


def build_katana(parent):
    """Realistic curved Japanese katana: brushed steel blade, gold tsuba, wrapped tsuka."""
    kat = make_empty("Weapon_Katana", (0, 0, 0), parent=parent)
    steel_blade = make_mat("KatanaSteel", (0.82, 0.86, 0.92), kind='metal', roughness=0.14, metallic=0.96)
    edge_gleam = make_mat("KatanaEdge", (0.94, 0.98, 1.0), kind='metal', roughness=0.08, metallic=0.98,
                          emission=(0.30, 0.72, 0.95), emission_strength=0.22)
    gold_tsuba = make_mat("KatanaGold", (0.78, 0.60, 0.18), kind='gold')
    wrap_mat = make_mat("KatanaWrap", (0.06, 0.06, 0.09), kind='fabric')
    crimson_under = make_mat("KatanaCrimson", (0.58, 0.09, 0.12), kind='fabric')

    pivot = make_empty("KatanaPivot", (0.04, -0.02, 0.05), (math.radians(-16), 0, math.radians(-12)), parent=kat)
    add_box("Tsuka", (0.036, 0.34, 0.052), (0, 0.06, 0), mat=wrap_mat, parent=pivot, bevel=0.008)
    add_box("TsukaUnder", (0.040, 0.26, 0.026), (0, 0.06, 0), mat=crimson_under, parent=pivot, bevel=0.005)
    add_box("Kashira", (0.042, 0.035, 0.058), (0, 0.235, 0), mat=gold_tsuba, parent=pivot, bevel=0.006)
    add_cylinder("Tsuba", 0.082, 0.082, 0.022, (0, -0.115, 0), (math.pi / 2, 0, 0), mat=gold_tsuba, parent=pivot)
    add_box("Habaki", (0.034, 0.055, 0.052), (0, -0.15, 0), mat=gold_tsuba, parent=pivot, bevel=0.006)
    add_box("Blade1", (0.016, 0.44, 0.056), (0, -0.39, 0.008), (math.radians(-2.5), 0, 0), mat=steel_blade, parent=pivot, bevel=0.003)
    add_box("Blade2", (0.015, 0.44, 0.052), (0, -0.82, 0.038), (math.radians(-6.0), 0, 0), mat=steel_blade, parent=pivot, bevel=0.003)
    add_box("BladeTip", (0.012, 0.22, 0.040), (0, -1.13, 0.072), (math.radians(-9.5), 0, 0), mat=edge_gleam, parent=pivot, bevel=0.003)
    add_box("BladeEdge", (0.008, 0.88, 0.016), (0, -0.62, 0.004), (math.radians(-4.5), 0, 0), mat=edge_gleam, parent=pivot, bevel=0.002)
    return kat


def build_ak47(parent):
    """Realistic AK-47: walnut wood stock/handguard, gunmetal receiver, curved steel banana mag."""
    gun = make_empty("Weapon_AK47", (0, 0, 0), parent=parent)

    wood_mat = make_mat("AK_Wood", (0.44, 0.21, 0.09), kind='wood')
    metal_dark = make_mat("AK_Metal", (0.10, 0.11, 0.14), kind='metal', roughness=0.34, metallic=0.88)
    metal_mid = make_mat("AK_MetalMid", (0.20, 0.22, 0.26), kind='metal', roughness=0.28, metallic=0.92)
    grip_mat = make_mat("AK_Grip", (0.24, 0.12, 0.07), kind='wood')

    add_box("Receiver", (0.088, 0.44, 0.12), (0, -0.02, 0.0), mat=metal_dark, parent=gun, bevel=0.012)
    add_box("DustCover", (0.076, 0.40, 0.048), (0, -0.01, 0.058), mat=metal_mid, parent=gun, bevel=0.014)
    add_box("ChargingHandle", (0.055, 0.03, 0.022), (-0.064, -0.07, 0.024), mat=metal_mid, parent=gun, bevel=0.005)

    add_box("Stock", (0.070, 0.36, 0.115), (0, 0.35, -0.028), (math.radians(8), 0, 0), mat=wood_mat, parent=gun, bevel=0.014)
    add_box("StockButt", (0.074, 0.038, 0.148), (0, 0.52, -0.046), (math.radians(8), 0, 0), mat=metal_dark, parent=gun, bevel=0.006)
    add_box("PistolGrip", (0.060, 0.086, 0.205), (0, 0.12, -0.135), (math.radians(-22), 0, 0), mat=grip_mat, parent=gun, bevel=0.012)

    add_box("HandguardLow", (0.082, 0.30, 0.082), (0, -0.37, -0.005), mat=wood_mat, parent=gun, bevel=0.014)
    add_box("HandguardUp", (0.068, 0.24, 0.052), (0, -0.36, 0.054), mat=wood_mat, parent=gun, bevel=0.012)

    add_cylinder("GasTube", 0.020, 0.020, 0.28, (0, -0.58, 0.052), (math.pi / 2, 0, 0), mat=metal_dark, parent=gun)
    add_cylinder("GasBlock", 0.030, 0.030, 0.058, (0, -0.71, 0.028), (0, 0, 0), mat=metal_mid, parent=gun)
    add_cylinder("Barrel", 0.024, 0.022, 0.56, (0, -0.74, 0.005), (math.pi / 2, 0, 0), mat=metal_mid, parent=gun)
    add_cylinder("Muzzle", 0.032, 0.028, 0.085, (0, -1.03, 0.005), (math.pi / 2, 0, 0), mat=metal_dark, parent=gun)
    add_box("FrontSight", (0.034, 0.044, 0.11), (0, -0.94, 0.058), mat=metal_dark, parent=gun, bevel=0.005)
    add_box("RearSight", (0.060, 0.066, 0.042), (0, -0.22, 0.078), mat=metal_mid, parent=gun, bevel=0.006)

    mag_pivot = make_empty("AK_MagPivot", (0, -0.17, -0.06), parent=gun)
    add_box("MagSeg1", (0.058, 0.105, 0.175), (0, -0.02, -0.088), (math.radians(14), 0, 0), mat=metal_dark, parent=mag_pivot, bevel=0.010)
    add_box("MagSeg2", (0.056, 0.10, 0.185), (0, -0.072, -0.245), (math.radians(32), 0, 0), mat=metal_mid, parent=mag_pivot, bevel=0.010)
    add_box("MagBase", (0.062, 0.106, 0.028), (0, -0.132, -0.335), (math.radians(36), 0, 0), mat=metal_dark, parent=mag_pivot, bevel=0.005)

    return gun, mag_pivot


def build_player(weapon="all"):
    """
    Build VITTO matching the reference photo:
    - Tall, very lean frame, slim neck, clean-shaven oval face
    - Thick swept-up messy dark brown/black hair with volume on top
    - Crisp off-white / cream oversized short-sleeve crew-neck t-shirt
    - Slim light-wash stone/denim trousers & clean white/cream sneakers
    """
    root = make_empty("PlayerRoot", (0, 0, 0))
    pelvis = make_empty("Pelvis", (0, 0, 0.78), parent=root)

    # Realistic non-plastic PBR materials for Vitto
    skin_mat = make_mat("VittoSkin", (0.86, 0.66, 0.54), kind='skin')
    hair_mat = make_mat("VittoHair", (0.08, 0.06, 0.05), kind='fur')
    tee_white = make_mat("VittoTee", (0.91, 0.89, 0.85), kind='fabric')
    tee_rib = make_mat("VittoTeeRib", (0.84, 0.82, 0.78), kind='fabric')
    pants_light = make_mat("VittoLightJeans", (0.52, 0.56, 0.62), kind='denim')
    belt_mat = make_mat("VittoBelt", (0.18, 0.14, 0.11), kind='leather')
    shoe_white = make_mat("VittoShoeWhite", (0.90, 0.89, 0.87), kind='leather')
    shoe_accent = make_mat("VittoShoeAccent", (0.72, 0.70, 0.66), kind='fabric')
    shoe_sole = make_mat("VittoShoeSole", (0.22, 0.22, 0.24), kind='fabric')
    eye_dark = make_mat("VittoEyeDark", (0.06, 0.04, 0.04), roughness=0.18, specular=0.55)
    eye_white = make_mat("VittoEyeWhite", (0.92, 0.91, 0.89), roughness=0.30)
    lip_mat = make_mat("VittoLip", (0.72, 0.45, 0.40), kind='skin')

    # --- Tall Lean Legs (slim light-wash jeans + clean white sneakers) ---
    leg_l = make_empty("LegL", (0.11, 0.0, -0.02), parent=pelvis)
    leg_r = make_empty("LegR", (-0.11, 0.0, -0.02), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_tapered_limb(f"Thigh_{tag}", 0.078, 0.060, 0.36, (0, 0, -0.20), mat=pants_light, parent=leg)
        add_tapered_limb(f"Shin_{tag}", 0.058, 0.045, 0.35, (0, 0.012, -0.51), mat=pants_light, parent=leg)
        add_box(f"ShoeUpper_{tag}", (0.122, 0.26, 0.090), (0, -0.055, -0.70), mat=shoe_white, parent=leg, bevel=0.024)
        add_box(f"ShoeHeel_{tag}", (0.112, 0.11, 0.072), (0, 0.03, -0.665), mat=shoe_accent, parent=leg, bevel=0.02)
        add_box(f"ShoeMidsole_{tag}", (0.130, 0.275, 0.036), (0, -0.055, -0.745), mat=shoe_white, parent=leg, bevel=0.012)
        add_box(f"ShoeOutsole_{tag}", (0.132, 0.28, 0.018), (0, -0.055, -0.766), mat=shoe_sole, parent=leg, bevel=0.005)

    # --- Lean Torso in Crisp Light Off-White Crew-Neck T-Shirt ---
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)
    add_cylinder("BeltLine", 0.175, 0.175, 0.05, (0, 0.0, 0.01), mat=belt_mat, parent=torso)
    add_cylinder("TeeWaist", 0.195, 0.205, 0.25, (0, 0.005, 0.15), mat=tee_white, parent=torso)
    add_box("TeeChest", (0.39, 0.23, 0.34), (0, 0.0, 0.39), mat=tee_white, parent=torso, bevel=0.065)
    # Natural relaxed crew-neck rib collar
    add_cylinder("CrewCollar", 0.132, 0.138, 0.055, (0, -0.005, 0.56), mat=tee_rib, parent=torso)
    # Subtle chest fold/seam detail so white fabric has realistic depth
    add_box("TeeHem", (0.38, 0.23, 0.032), (0, 0.005, 0.035), mat=tee_rib, parent=torso, bevel=0.01)

    # --- Vitto's Head: Long Slim Neck, Clean-Shaven Sharp Jaw, High Swept-Up Dark Hair ---
    head = make_empty("Head", (0, -0.01, 0.72), parent=torso)
    add_tapered_limb("Neck", 0.060, 0.068, 0.16, (0, 0.01, -0.08), mat=skin_mat, parent=head)
    add_sculpted_head(head, radius=0.192, skin_mat=skin_mat, brow_mat=lip_mat, scale_body=0.92, heavy_jaw=False, add_mouth=True)

    # Expressive dark eyes & defined dark brows (matching Vitto's photo)
    for side in (-1, 1):
        add_sphere(f"EyeW_{side}", 0.030, (0.95, 0.42, 0.78), (side * 0.062, -0.166, 0.052), mat=eye_white, parent=head)
        add_sphere(f"EyeP_{side}", 0.019, (0.9, 0.45, 0.85), (side * 0.060, -0.178, 0.052), mat=eye_dark, parent=head)
        add_box(f"Brow_{side}", (0.066, 0.020, 0.018), (side * 0.062, -0.174, 0.088), (0, side * math.radians(6), 0), mat=hair_mat, parent=head, bevel=0.004)

    # Vitto's Signature Swept-Up Voluminous Dark Hair (higher quiff/messy crown, neater sides!)
    add_sphere("HairBase", radius=0.202, scale=(0.91, 1.02, 0.86), loc=(0, 0.025, 0.125), mat=hair_mat, parent=head)
    # Voluminous swept-up front-top quiff
    add_box("HairQuiffCore", (0.25, 0.24, 0.14), (0.01, -0.04, 0.245), (math.radians(-18), math.radians(-8), 0), mat=hair_mat, parent=head, bevel=0.055)
    swept_locks = [
        ((-0.07, -0.12, 0.27), (math.radians(-26), math.radians(14), 0), (0.078, 0.17)),
        ((0.02, -0.13, 0.29), (math.radians(-22), math.radians(-6), 0), (0.088, 0.20)),
        ((0.10, -0.10, 0.27), (math.radians(-18), math.radians(-22), 0), (0.078, 0.18)),
        ((-0.04, 0.03, 0.29), (math.radians(12), math.radians(10), 0), (0.090, 0.18)),
        ((0.08, 0.04, 0.28), (math.radians(14), math.radians(-18), 0), (0.085, 0.18)),
        ((0.0, 0.16, 0.21), (math.radians(48), 0, 0), (0.095, 0.17)),
        ((-0.14, 0.04, 0.18), (math.radians(10), math.radians(38), 0), (0.065, 0.14)),
        ((0.14, 0.04, 0.18), (math.radians(10), math.radians(-38), 0), (0.065, 0.14)),
    ]
    for idx, (loc, rot, (r_top, ln)) in enumerate(swept_locks):
        add_tapered_limb(f"HairLock_{idx}", r_top, 0.020, ln, loc, rot, mat=hair_mat, parent=head, segs=8)

    # --- Weapons inside GunMount ---
    gun_mount = make_empty("GunMount", (-0.13, -0.24, 0.36), parent=torso)
    bat_root = None
    katana_root = None
    ak_root = None
    mag_pivot = None

    if weapon in ("bat", "all"):
        bat_root = build_baseball_bat(gun_mount)
    if weapon in ("katana", "all"):
        katana_root = build_katana(gun_mount)
    if weapon in ("ak47", "all"):
        ak_root, mag_pivot = build_ak47(gun_mount)
        ak_root.scale = (1.06, 1.06, 1.06)

    # --- Short-Sleeve T-Shirt Shoulders + Slim Bare Arms! ---
    arm_r = make_empty("ArmR", (-0.21, -0.01, 0.46), parent=torso)
    add_tapered_limb("TeeSleeveR", 0.082, 0.074, 0.16, (0.01, -0.04, -0.06), (math.radians(52), math.radians(-12), 0), mat=tee_white, parent=arm_r)
    add_tapered_limb("BareArmR", 0.052, 0.044, 0.22, (0.04, -0.14, -0.14), (math.radians(68), math.radians(-14), 0), mat=skin_mat, parent=arm_r)
    add_sphere("HandR", 0.046, (0.95, 1.1, 0.85), (0.08, -0.22, -0.19), mat=skin_mat, parent=arm_r)

    arm_l = make_empty("ArmL", (0.21, -0.01, 0.46), parent=torso)
    add_tapered_limb("TeeSleeveL", 0.082, 0.074, 0.16, (-0.02, -0.07, -0.05), (math.radians(66), math.radians(22), math.radians(12)), mat=tee_white, parent=arm_l)
    add_tapered_limb("BareUpperL", 0.054, 0.048, 0.17, (-0.09, -0.20, -0.09), (math.radians(78), math.radians(28), math.radians(18)), mat=skin_mat, parent=arm_l)
    add_tapered_limb("BareForearmL", 0.048, 0.040, 0.22, (-0.20, -0.37, -0.12), (math.radians(84), math.radians(42), math.radians(22)), mat=skin_mat, parent=arm_l)
    add_sphere("HandL", 0.048, (0.95, 1.1, 0.85), (-0.29, -0.49, -0.13), mat=skin_mat, parent=arm_l)

    return {
        "weapon": weapon,
        "root": root,
        "pelvis": pelvis,
        "torso": torso,
        "head": head,
        "leg_l": leg_l,
        "leg_r": leg_r,
        "arm_l": arm_l,
        "arm_r": arm_r,
        "gun_mount": gun_mount,
        "mag_pivot": mag_pivot,
        "bat": bat_root,
        "katana": katana_root,
        "ak47": ak_root,
    }


def apply_player_pose(parts, frame_idx):
    w = parts["weapon"]
    parts["pelvis"].location = (0, 0, 0.78)
    parts["torso"].rotation_euler = (math.radians(6), 0, 0)
    parts["head"].rotation_euler = (math.radians(-6), 0, 0)
    parts["leg_l"].rotation_euler = (0, 0, 0)
    parts["leg_r"].rotation_euler = (0, 0, 0)
    parts["arm_l"].rotation_euler = (0, 0, 0)
    parts["arm_r"].rotation_euler = (0, 0, 0)
    parts["gun_mount"].location = (-0.13, -0.24, 0.36)
    parts["gun_mount"].rotation_euler = (0, 0, 0)
    if parts["mag_pivot"] is not None:
        parts["mag_pivot"].location = (0, -0.17, -0.06)
        parts["mag_pivot"].rotation_euler = (0, 0, 0)

    if frame_idx in (0, 1, 2, 3):
        phase = frame_idx * (math.pi / 2.0)
        stride = math.sin(phase)
        bob = abs(math.cos(phase)) * 0.06
        parts["pelvis"].location = (0, 0, 0.78 + bob)
        parts["leg_l"].rotation_euler = (stride * 0.70, 0, 0)
        parts["leg_r"].rotation_euler = (-stride * 0.70, 0, 0)
        parts["torso"].rotation_euler = (math.radians(9), 0, stride * 0.08)
        parts["gun_mount"].location = (-0.13, -0.24, 0.36 + bob * 0.35)
        if w in ("bat", "katana"):
            parts["gun_mount"].rotation_euler = (0, 0, math.radians(-24) + stride * 0.12)
    elif frame_idx == 4:
        if w in ("bat", "katana"):
            parts["pelvis"].location = (0, -0.06, 0.76)
            parts["torso"].rotation_euler = (math.radians(14), 0, math.radians(38))
            parts["leg_l"].rotation_euler = (0.45, 0, 0)
            parts["leg_r"].rotation_euler = (-0.42, 0, 0)
            parts["gun_mount"].location = (0.06, -0.30, 0.38)
            parts["gun_mount"].rotation_euler = (math.radians(28), math.radians(12), math.radians(68))
        else:
            parts["pelvis"].location = (0, 0.04, 0.77)
            parts["torso"].rotation_euler = (math.radians(-6), 0, math.radians(-5))
            parts["head"].rotation_euler = (math.radians(4), 0, 0)
            parts["leg_l"].rotation_euler = (0.26, 0, 0)
            parts["leg_r"].rotation_euler = (-0.30, 0, 0)
            parts["gun_mount"].location = (-0.13, -0.11, 0.39)
            parts["gun_mount"].rotation_euler = (math.radians(11), 0, 0)
    elif frame_idx == 5:
        if w in ("bat", "katana"):
            parts["pelvis"].location = (0, -0.04, 0.77)
            parts["torso"].rotation_euler = (math.radians(12), 0, math.radians(-34))
            parts["gun_mount"].location = (-0.18, -0.26, 0.40)
            parts["gun_mount"].rotation_euler = (math.radians(22), math.radians(-16), math.radians(-58))
        else:
            parts["pelvis"].location = (0, 0, 0.76)
            parts["torso"].rotation_euler = (math.radians(10), 0, math.radians(10))
            parts["gun_mount"].location = (-0.08, -0.20, 0.38)
            parts["gun_mount"].rotation_euler = (math.radians(14), math.radians(-38), math.radians(24))
            if parts["mag_pivot"] is not None:
                parts["mag_pivot"].location = (0.04, -0.20, -0.28)
                parts["mag_pivot"].rotation_euler = (math.radians(22), math.radians(18), 0)
            parts["arm_l"].rotation_euler = (math.radians(-18), 0, math.radians(-22))


def main():
    os.makedirs(ASSETS_DIR, exist_ok=True)
    renders = [
        ("bat", os.path.join(ASSETS_DIR, "player_bat.png")),
        ("katana", os.path.join(ASSETS_DIR, "player_katana.png")),
        ("ak47", os.path.join(ASSETS_DIR, "player.png")),
    ]
    for weapon, out_path in renders:
        clear_scene()
        scene, _ = setup_cycles_scene(res_x=160, res_y=160, samples=18, ortho_scale=3.60, cam_z_center=0.98)
        parts = build_player(weapon=weapon)
        render_spritesheet(
            scene=scene,
            root_obj=parts["root"],
            pose_fn=lambda f, p=parts: apply_player_pose(p, f),
            num_dirs=16,
            num_frames=6,
            cell_w=160,
            cell_h=160,
            out_path=out_path,
            outline_px=2,
        )


if __name__ == "__main__":
    main()
