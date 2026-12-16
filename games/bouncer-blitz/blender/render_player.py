"""Realistic PBR streetwear protagonist with 3 upgradeable weapons: Baseball Bat -> Katana -> AK-47."""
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
    """Turned ash-wood baseball bat with black grip tape & slugger barrel band."""
    bat = make_empty("Weapon_Bat", (0, 0, 0), parent=parent)
    ash_wood = make_mat("BatWood", (0.68, 0.50, 0.28), kind='wood')
    grip_tape = make_mat("BatGrip", (0.07, 0.07, 0.09), kind='leather')
    red_band = make_mat("BatBand", (0.72, 0.14, 0.14), kind='fabric')

    # Oriented forward along -Y (with slight upward slugger carry pitch)
    pivot = make_empty("BatPivot", (0.02, -0.05, 0.06), (math.radians(-38), 0, math.radians(-18)), parent=bat)
    add_cylinder("BatKnob", 0.036, 0.024, 0.04, (0, 0.14, 0), (math.pi / 2, 0, 0), mat=grip_tape, parent=pivot)
    add_cylinder("BatGrip", 0.024, 0.028, 0.34, (0, -0.04, 0), (math.pi / 2, 0, 0), mat=grip_tape, parent=pivot)
    add_cylinder("BatNeck", 0.028, 0.052, 0.36, (0, -0.38, 0), (math.pi / 2, 0, 0), mat=ash_wood, parent=pivot)
    add_cylinder("BatBarrel", 0.052, 0.062, 0.44, (0, -0.77, 0), (math.pi / 2, 0, 0), mat=ash_wood, parent=pivot)
    add_cylinder("BatStripe", 0.058, 0.060, 0.08, (0, -0.72, 0), (math.pi / 2, 0, 0), mat=red_band, parent=pivot)
    add_sphere("BatTip", 0.060, (1.0, 0.65, 1.0), (0, -0.99, 0), mat=ash_wood, parent=pivot)
    return bat


def build_katana(parent):
    """Realistic curved Japanese katana: brushed steel blade, brass habaki, gold tsuba, wrapped tsuka."""
    kat = make_empty("Weapon_Katana", (0, 0, 0), parent=parent)
    steel_blade = make_mat("KatanaSteel", (0.82, 0.86, 0.92), kind='metal', roughness=0.14, metallic=0.96)
    edge_gleam = make_mat("KatanaEdge", (0.94, 0.98, 1.0), kind='metal', roughness=0.08, metallic=0.98,
                          emission=(0.30, 0.72, 0.95), emission_strength=0.22)
    gold_tsuba = make_mat("KatanaGold", (0.78, 0.60, 0.18), kind='gold')
    wrap_mat = make_mat("KatanaWrap", (0.06, 0.06, 0.09), kind='fabric')
    crimson_under = make_mat("KatanaCrimson", (0.58, 0.09, 0.12), kind='fabric')

    pivot = make_empty("KatanaPivot", (0.04, -0.02, 0.05), (math.radians(-16), 0, math.radians(-12)), parent=kat)
    # Handle (tsuka)
    add_box("Tsuka", (0.036, 0.34, 0.052), (0, 0.06, 0), mat=wrap_mat, parent=pivot, bevel=0.008)
    add_box("TsukaUnder", (0.040, 0.26, 0.026), (0, 0.06, 0), mat=crimson_under, parent=pivot, bevel=0.005)
    add_box("Kashira", (0.042, 0.035, 0.058), (0, 0.235, 0), mat=gold_tsuba, parent=pivot, bevel=0.006)
    # Circular guard (tsuba) & habaki collar
    add_cylinder("Tsuba", 0.082, 0.082, 0.022, (0, -0.115, 0), (math.pi / 2, 0, 0), mat=gold_tsuba, parent=pivot)
    add_box("Habaki", (0.034, 0.055, 0.052), (0, -0.15, 0), mat=gold_tsuba, parent=pivot, bevel=0.006)
    # Gently curved segmented katana blade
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
    Build realistic lean young streetwear protagonist.
    weapon: 'bat' | 'katana' | 'ak47' | 'all' (includes all 3 weapon nodes for Three.js live switching)
    """
    root = make_empty("PlayerRoot", (0, 0, 0))
    pelvis = make_empty("Pelvis", (0, 0, 0.76), parent=root)

    # Realistic non-plastic PBR materials
    skin_mat = make_mat("PlayerSkin", (0.82, 0.62, 0.49), kind='skin')
    hair_mat = make_mat("PlayerHair", (0.06, 0.05, 0.06), kind='fur')
    hoodie_mat = make_mat("Hoodie", (0.14, 0.17, 0.24), kind='fabric')
    hoodie_dark = make_mat("HoodieShadow", (0.09, 0.11, 0.16), kind='fabric')
    hoodie_trim = make_mat("HoodieAccent", (0.16, 0.64, 0.78), kind='fabric')
    jeans_mat = make_mat("SlimJeans", (0.11, 0.15, 0.23), kind='denim')
    shoe_white = make_mat("SneakerWhite", (0.82, 0.83, 0.85), kind='leather')
    shoe_red = make_mat("SneakerRed", (0.64, 0.15, 0.17), kind='leather')
    shoe_sole = make_mat("SneakerSole", (0.12, 0.12, 0.14), kind='fabric')
    eye_dark = make_mat("EyeDark", (0.04, 0.03, 0.04), roughness=0.18, specular=0.6)
    eye_white = make_mat("EyeWhite", (0.90, 0.89, 0.88), roughness=0.30)

    # --- Realistic Slim Legs & Streetwear Sneakers ---
    leg_l = make_empty("LegL", (0.115, 0.0, -0.02), parent=pelvis)
    leg_r = make_empty("LegR", (-0.115, 0.0, -0.02), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_tapered_limb(f"Thigh_{tag}", 0.082, 0.064, 0.34, (0, 0, -0.19), mat=jeans_mat, parent=leg)
        add_tapered_limb(f"Shin_{tag}", 0.062, 0.048, 0.34, (0, 0.012, -0.49), mat=jeans_mat, parent=leg)
        # Sculpted streetwear sneaker
        add_box(f"ShoeUpper_{tag}", (0.125, 0.26, 0.095), (0, -0.055, -0.68), mat=shoe_red, parent=leg, bevel=0.024)
        add_box(f"ShoeCollar_{tag}", (0.11, 0.12, 0.075), (0, 0.02, -0.635), mat=shoe_white, parent=leg, bevel=0.02)
        add_box(f"ShoeMidsole_{tag}", (0.132, 0.275, 0.036), (0, -0.055, -0.725), mat=shoe_white, parent=leg, bevel=0.012)
        add_box(f"ShoeOutsole_{tag}", (0.135, 0.28, 0.018), (0, -0.055, -0.746), mat=shoe_sole, parent=leg, bevel=0.005)
        add_box(f"ShoeToe_{tag}", (0.118, 0.078, 0.062), (0, -0.165, -0.695), mat=shoe_white, parent=leg, bevel=0.018)

    # --- Lean Streetwear Torso (draped matte cotton hoodie) ---
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)
    add_cylinder("HoodieWaist", 0.19, 0.21, 0.24, (0, 0.01, 0.14), mat=hoodie_mat, parent=torso)
    add_box("HoodieChest", (0.40, 0.25, 0.34), (0, 0.0, 0.37), mat=hoodie_mat, parent=torso, bevel=0.065)
    add_cylinder("HoodieRibHem", 0.20, 0.195, 0.08, (0, 0.01, 0.02), mat=hoodie_dark, parent=torso)
    add_box("Pocket", (0.25, 0.055, 0.15), (0, -0.145, 0.15), mat=hoodie_dark, parent=torso, bevel=0.022)
    add_box("ChestStripe", (0.32, 0.045, 0.036), (0, -0.135, 0.36), mat=hoodie_trim, parent=torso, bevel=0.008)
    add_tapered_limb("StringL", 0.011, 0.009, 0.18, (0.05, -0.145, 0.38), (0.08, 0, 0.06), mat=hoodie_trim, parent=torso, segs=8)
    add_tapered_limb("StringR", 0.011, 0.009, 0.18, (-0.05, -0.145, 0.38), (0.08, 0, -0.06), mat=hoodie_trim, parent=torso, segs=8)
    # Layered draped hood around collar
    add_sphere("HoodBack", radius=0.20, scale=(1.06, 0.90, 0.62), loc=(0, 0.13, 0.53), mat=hoodie_dark, parent=torso)
    add_cylinder("HoodCollar", 0.16, 0.145, 0.11, (0, 0.02, 0.53), mat=hoodie_mat, parent=torso)

    # --- Sculpted Realistic Young Head + Natural Messy Dark Hair ---
    head = make_empty("Head", (0, -0.01, 0.69), parent=torso)
    add_tapered_limb("Neck", 0.062, 0.068, 0.14, (0, 0.01, -0.07), mat=skin_mat, parent=head)
    add_sculpted_head(head, radius=0.195, skin_mat=skin_mat, brow_mat=hair_mat, scale_body=0.92, heavy_jaw=False, add_mouth=True)

    # Eyes & brows
    for side in (-1, 1):
        add_sphere(f"EyeW_{side}", 0.032, (0.95, 0.45, 0.85), (side * 0.064, -0.168, 0.052), mat=eye_white, parent=head)
        add_sphere(f"EyeP_{side}", 0.020, (0.9, 0.45, 0.9), (side * 0.062, -0.180, 0.052), mat=eye_dark, parent=head)
        add_box(f"Brow_{side}", (0.064, 0.020, 0.016), (side * 0.064, -0.176, 0.092), (0, side * math.radians(12), 0), mat=hair_mat, parent=head, bevel=0.004)

    # Natural textured messy hair locks (not plastic cones!)
    add_sphere("HairCap", radius=0.208, scale=(0.94, 1.03, 0.90), loc=(0, 0.025, 0.125), mat=hair_mat, parent=head)
    hair_locks = [
        ((0.0, -0.15, 0.19), (math.radians(-48), 0, 0), (0.085, 0.085, 0.18)),
        ((-0.09, -0.14, 0.18), (math.radians(-42), math.radians(24), 0), (0.075, 0.075, 0.17)),
        ((0.10, -0.13, 0.19), (math.radians(-38), math.radians(-26), 0), (0.078, 0.078, 0.17)),
        ((0.02, 0.03, 0.27), (math.radians(16), math.radians(-10), 0), (0.095, 0.095, 0.20)),
        ((-0.14, 0.04, 0.21), (math.radians(12), math.radians(46), 0), (0.08, 0.08, 0.18)),
        ((0.15, 0.03, 0.21), (math.radians(14), math.radians(-48), 0), (0.08, 0.08, 0.18)),
        ((0.0, 0.17, 0.18), (math.radians(52), 0, 0), (0.10, 0.10, 0.20)),
        ((-0.11, 0.15, 0.13), (math.radians(46), math.radians(30), 0), (0.08, 0.08, 0.17)),
        ((0.11, 0.15, 0.13), (math.radians(46), math.radians(-30), 0), (0.08, 0.08, 0.17)),
    ]
    for idx, (loc, rot, sc) in enumerate(hair_locks):
        add_tapered_limb(f"HairLock_{idx}", sc[0] * 0.82, 0.018, sc[2], loc, rot, mat=hair_mat, parent=head, segs=8)

    # --- Weapons inside GunMount ---
    gun_mount = make_empty("GunMount", (-0.13, -0.24, 0.34), parent=torso)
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

    # --- Proportionate Hooded Arms ---
    arm_r = make_empty("ArmR", (-0.21, -0.01, 0.45), parent=torso)
    add_tapered_limb("SleeveR", 0.074, 0.058, 0.28, (0.03, -0.10, -0.11), (math.radians(64), math.radians(-14), 0), mat=hoodie_mat, parent=arm_r)
    add_sphere("HandR", 0.048, (0.95, 1.1, 0.85), (0.08, -0.20, -0.19), mat=skin_mat, parent=arm_r)

    arm_l = make_empty("ArmL", (0.21, -0.01, 0.45), parent=torso)
    add_tapered_limb("SleeveL1", 0.074, 0.062, 0.24, (-0.05, -0.15, -0.08), (math.radians(76), math.radians(26), math.radians(16)), mat=hoodie_mat, parent=arm_l)
    add_tapered_limb("SleeveL2", 0.062, 0.050, 0.24, (-0.19, -0.35, -0.12), (math.radians(84), math.radians(42), math.radians(22)), mat=hoodie_mat, parent=arm_l)
    add_sphere("HandL", 0.050, (0.95, 1.1, 0.85), (-0.29, -0.49, -0.13), mat=skin_mat, parent=arm_l)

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
    """
    Frames 0-3: Running cycle
    Frame 4: Melee swing / AK-47 firing recoil
    Frame 5: Melee follow-through / AK-47 tactical reload
    """
    w = parts["weapon"]
    parts["pelvis"].location = (0, 0, 0.76)
    parts["torso"].rotation_euler = (math.radians(6), 0, 0)
    parts["head"].rotation_euler = (math.radians(-5), 0, 0)
    parts["leg_l"].rotation_euler = (0, 0, 0)
    parts["leg_r"].rotation_euler = (0, 0, 0)
    parts["arm_l"].rotation_euler = (0, 0, 0)
    parts["arm_r"].rotation_euler = (0, 0, 0)
    parts["gun_mount"].location = (-0.13, -0.24, 0.34)
    parts["gun_mount"].rotation_euler = (0, 0, 0)
    if parts["mag_pivot"] is not None:
        parts["mag_pivot"].location = (0, -0.17, -0.06)
        parts["mag_pivot"].rotation_euler = (0, 0, 0)

    if frame_idx in (0, 1, 2, 3):
        phase = frame_idx * (math.pi / 2.0)
        stride = math.sin(phase)
        bob = abs(math.cos(phase)) * 0.06
        parts["pelvis"].location = (0, 0, 0.76 + bob)
        parts["leg_l"].rotation_euler = (stride * 0.70, 0, 0)
        parts["leg_r"].rotation_euler = (-stride * 0.70, 0, 0)
        parts["torso"].rotation_euler = (math.radians(9), 0, stride * 0.08)
        parts["gun_mount"].location = (-0.13, -0.24, 0.34 + bob * 0.35)
        if w in ("bat", "katana"):
            # Ready battle stance angled back slightly
            parts["gun_mount"].rotation_euler = (0, 0, math.radians(-24) + stride * 0.12)
    elif frame_idx == 4:
        if w in ("bat", "katana"):
            # Wide sweeping horizontal slash/home-run swing!
            parts["pelvis"].location = (0, -0.06, 0.74)
            parts["torso"].rotation_euler = (math.radians(14), 0, math.radians(38))
            parts["leg_l"].rotation_euler = (0.45, 0, 0)
            parts["leg_r"].rotation_euler = (-0.42, 0, 0)
            parts["gun_mount"].location = (0.06, -0.30, 0.36)
            parts["gun_mount"].rotation_euler = (math.radians(28), math.radians(12), math.radians(68))
        else:
            # AK-47 sharp recoil
            parts["pelvis"].location = (0, 0.04, 0.75)
            parts["torso"].rotation_euler = (math.radians(-6), 0, math.radians(-5))
            parts["head"].rotation_euler = (math.radians(4), 0, 0)
            parts["leg_l"].rotation_euler = (0.26, 0, 0)
            parts["leg_r"].rotation_euler = (-0.30, 0, 0)
            parts["gun_mount"].location = (-0.13, -0.11, 0.37)
            parts["gun_mount"].rotation_euler = (math.radians(11), 0, 0)
    elif frame_idx == 5:
        if w in ("bat", "katana"):
            # Opposite side slash follow-through
            parts["pelvis"].location = (0, -0.04, 0.75)
            parts["torso"].rotation_euler = (math.radians(12), 0, math.radians(-34))
            parts["gun_mount"].location = (-0.18, -0.26, 0.38)
            parts["gun_mount"].rotation_euler = (math.radians(22), math.radians(-16), math.radians(-58))
        else:
            # AK-47 reload: gun canted, banana mag pulled out
            parts["pelvis"].location = (0, 0, 0.74)
            parts["torso"].rotation_euler = (math.radians(10), 0, math.radians(10))
            parts["gun_mount"].location = (-0.08, -0.20, 0.36)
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
        scene, _ = setup_cycles_scene(res_x=128, res_y=128, samples=14, ortho_scale=3.55, cam_z_center=0.95)
        parts = build_player(weapon=weapon)
        render_spritesheet(
            scene=scene,
            root_obj=parts["root"],
            pose_fn=lambda f, p=parts: apply_player_pose(p, f),
            num_dirs=16,
            num_frames=6,
            cell_w=128,
            cell_h=128,
            out_path=out_path,
            outline_px=2,
        )


if __name__ == "__main__":
    main()
