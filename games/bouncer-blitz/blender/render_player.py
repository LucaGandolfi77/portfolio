"""Build and render VITTO — tall, lean protagonist dressed in light streetwear (white oversized tee, light denim, white sneakers) with continuous seamless anatomical meshes, sculpted swept-up dark hair, fine details, and 3 upgradeable weapons (Bat -> Katana -> AK-47)."""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_cycles_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_loft, add_tube_path,
    add_sculpted_head, add_sculpted_shoe, add_sculpted_hand,
    render_spritesheet
)

ASSETS_DIR = os.path.join(SCRIPT_DIR, "..", "assets")


def build_baseball_bat(parent):
    """Smooth continuously-turned ash-wood baseball bat with black grip tape & crimson slugger band."""
    bat = make_empty("Weapon_Bat", (0, 0, 0), parent=parent)
    ash_wood = make_mat("BatWood", (0.68, 0.50, 0.28), kind='wood')
    grip_tape = make_mat("BatGrip", (0.07, 0.07, 0.09), kind='leather')
    red_band = make_mat("BatBand", (0.72, 0.14, 0.14), kind='fabric')

    pivot = make_empty("BatPivot", (0.02, -0.05, 0.06), (math.radians(-38), 0, math.radians(-18)), parent=bat)
    # Continuous lathe-turned bat silhouette (rotated along -Y)
    add_loft("BatBody", [
        (0, 0, -0.15, 0.036, 0.036),
        (0, 0, -0.12, 0.023, 0.023),
        (0, 0, 0.14, 0.026, 0.026),
        (0, 0, 0.36, 0.038, 0.038),
        (0, 0, 0.62, 0.056, 0.056),
        (0, 0, 0.88, 0.062, 0.062),
        (0, 0, 0.99, 0.052, 0.052),
    ], segs=22, substeps=2, rot=(math.pi / 2, 0, 0), mat=ash_wood, parent=pivot)
    # Wrapped leather grip & crimson slugger stripe
    add_loft("BatGripWrap", [
        (0, 0, -0.152, 0.038, 0.038),
        (0, 0, -0.115, 0.026, 0.026),
        (0, 0, 0.22, 0.030, 0.030),
    ], segs=20, substeps=1, rot=(math.pi / 2, 0, 0), mat=grip_tape, parent=pivot)
    add_cylinder("BatStripe", 0.061, 0.063, 0.075, (0, -0.72, 0), (math.pi / 2, 0, 0), mat=red_band, parent=pivot)
    return bat


def build_katana(parent):
    """Realistic curved Japanese katana: smooth continuous brushed-steel blade, ornate gold tsuba, wrapped tsuka."""
    kat = make_empty("Weapon_Katana", (0, 0, 0), parent=parent)
    steel_blade = make_mat("KatanaSteel", (0.82, 0.86, 0.92), kind='metal', roughness=0.14, metallic=0.96)
    edge_gleam = make_mat("KatanaEdge", (0.94, 0.98, 1.0), kind='metal', roughness=0.08, metallic=0.98,
                          emission=(0.30, 0.72, 0.95), emission_strength=0.22)
    gold_tsuba = make_mat("KatanaGold", (0.78, 0.60, 0.18), kind='gold')
    wrap_mat = make_mat("KatanaWrap", (0.06, 0.06, 0.09), kind='fabric')
    crimson_under = make_mat("KatanaCrimson", (0.58, 0.09, 0.12), kind='fabric')

    pivot = make_empty("KatanaPivot", (0.04, -0.02, 0.05), (math.radians(-16), 0, math.radians(-12)), parent=kat)
    # Wrapped tsuka handle with crimson samegawa core & gold pommel/guard
    add_box("Tsuka", (0.034, 0.34, 0.050), (0, 0.06, 0), mat=wrap_mat, parent=pivot, bevel=0.008)
    add_box("TsukaUnder", (0.038, 0.27, 0.024), (0, 0.06, 0), mat=crimson_under, parent=pivot, bevel=0.005)
    add_box("Kashira", (0.040, 0.035, 0.056), (0, 0.235, 0), mat=gold_tsuba, parent=pivot, bevel=0.006)
    add_cylinder("Tsuba", 0.082, 0.082, 0.020, (0, -0.115, 0), (math.pi / 2, 0, 0), mat=gold_tsuba, parent=pivot)
    add_box("Habaki", (0.032, 0.056, 0.052), (0, -0.15, 0), mat=gold_tsuba, parent=pivot, bevel=0.006)
    # Continuous smoothly curved katana blade
    add_tube_path("BladeBody", [
        (0, -0.17, 0.002, 0.009, 0.030),
        (0, -0.45, 0.012, 0.009, 0.029),
        (0, -0.78, 0.036, 0.008, 0.026),
        (0, -1.06, 0.068, 0.007, 0.022),
        (0, -1.24, 0.094, 0.004, 0.008),
    ], segs=12, substeps=3, mat=steel_blade, parent=pivot)
    add_tube_path("BladeEdge", [
        (0, -0.19, -0.020, 0.004, 0.008),
        (0, -0.48, -0.010, 0.004, 0.008),
        (0, -0.80, 0.014, 0.004, 0.008),
        (0, -1.08, 0.048, 0.003, 0.007),
        (0, -1.23, 0.086, 0.002, 0.004),
    ], segs=8, substeps=3, mat=edge_gleam, parent=pivot)
    return kat


def build_ak47(parent):
    """Realistic AK-47: walnut stock/handguard, gunmetal receiver, curved continuous banana mag."""
    gun = make_empty("Weapon_AK47", (0, 0, 0), parent=parent)

    wood_mat = make_mat("AK_Wood", (0.44, 0.21, 0.09), kind='wood')
    metal_dark = make_mat("AK_Metal", (0.10, 0.11, 0.14), kind='metal', roughness=0.34, metallic=0.88)
    metal_mid = make_mat("AK_MetalMid", (0.20, 0.22, 0.26), kind='metal', roughness=0.28, metallic=0.92)
    grip_mat = make_mat("AK_Grip", (0.24, 0.12, 0.07), kind='wood')

    add_box("Receiver", (0.088, 0.44, 0.12), (0, -0.02, 0.0), mat=metal_dark, parent=gun, bevel=0.012)
    add_box("DustCover", (0.076, 0.40, 0.048), (0, -0.01, 0.058), mat=metal_mid, parent=gun, bevel=0.014)
    add_box("ChargingHandle", (0.055, 0.03, 0.022), (-0.064, -0.07, 0.024), mat=metal_mid, parent=gun, bevel=0.005)
    add_box("TriggerGuard", (0.034, 0.10, 0.048), (0, 0.04, -0.078), mat=metal_dark, parent=gun, bevel=0.006)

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
    add_tube_path("MagCurve", [
        (0, 0.0, 0.0, 0.029, 0.054),
        (0, -0.028, -0.11, 0.029, 0.053),
        (0, -0.078, -0.23, 0.028, 0.052),
        (0, -0.136, -0.34, 0.030, 0.054),
    ], segs=12, substeps=3, mat=metal_dark, parent=mag_pivot)

    return gun, mag_pivot


def build_player(weapon="all"):
    """
    Build VITTO matching the reference photo with SEAMLESS, continuous anatomical meshes (zero ball-joint segmentation!):
    - Tall, lean athletic build, slim neck, clean-shaven sculpted oval face
    - Continuous swept-up dark hair (smooth lofted crown + flowing quiff waves, zero hair spheres)
    - Continuous draped off-white crew-neck tee (smooth torso loft, ribbed collar, chest pocket, cuffed short sleeves)
    - Seamless slim light-wash jeans (hip basin + single continuous tapered trouser legs + stitched pockets + belt/buckle)
    - Detailed white streetwear sneakers (layered sole, heel counter, tongue & laces) + wristwatch on left arm
    """
    root = make_empty("PlayerRoot", (0, 0, 0))
    pelvis = make_empty("Pelvis", (0, 0, 0.78), parent=root)

    skin_mat = make_mat("VittoSkin", (0.86, 0.66, 0.54), kind='skin')
    hair_mat = make_mat("VittoHair", (0.08, 0.06, 0.05), kind='fur')
    tee_white = make_mat("VittoTee", (0.91, 0.89, 0.85), kind='fabric')
    tee_rib = make_mat("VittoTeeRib", (0.83, 0.81, 0.77), kind='fabric')
    pants_light = make_mat("VittoLightJeans", (0.52, 0.56, 0.62), kind='denim')
    pants_seam = make_mat("VittoJeansSeam", (0.43, 0.47, 0.53), kind='denim')
    belt_mat = make_mat("VittoBelt", (0.18, 0.14, 0.11), kind='leather')
    silver_mat = make_mat("VittoSilver", (0.76, 0.80, 0.84), kind='metal')
    shoe_white = make_mat("VittoShoeWhite", (0.91, 0.90, 0.88), kind='leather')
    shoe_accent = make_mat("VittoShoeAccent", (0.72, 0.71, 0.68), kind='fabric')
    shoe_sole = make_mat("VittoShoeSole", (0.20, 0.21, 0.24), kind='fabric')
    watch_mat = make_mat("VittoWatch", (0.12, 0.13, 0.16), kind='metal')
    eye_dark = make_mat("VittoEyeDark", (0.06, 0.04, 0.04), roughness=0.18, specular=0.55)
    eye_white = make_mat("VittoEyeWhite", (0.92, 0.91, 0.89), roughness=0.30)
    lip_mat = make_mat("VittoLip", (0.72, 0.45, 0.40), kind='skin')

    # --- Seamless Pelvis/Jeans Seat (eliminates any gap between torso and legs!) ---
    add_loft("JeansPelvis", [
        (0, 0.008, -0.075, 0.155, 0.105, 0.0, 0.22),
        (0, 0.004, 0.00, 0.184, 0.124, 0.006, 0.26),
        (0, 0.002, 0.068, 0.178, 0.118, 0.004, 0.24),
    ], segs=24, substeps=2, mat=pants_light, parent=pelvis)

    # --- Seamless Single-Piece Tapered Jeans Legs + Detailed White Sneakers ---
    leg_l = make_empty("LegL", (0.105, 0.0, -0.01), parent=pelvis)
    leg_r = make_empty("LegR", (-0.105, 0.0, -0.01), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        side_s = 1 if tag == "L" else -1
        # ONE continuous smooth trouser leg from hip -> thigh -> natural slight knee curve -> calf -> ankle cuff
        add_tube_path(f"JeansLeg_{tag}", [
            (0.0, 0.0, 0.04, 0.088, 0.094),
            (0.0, -0.006, -0.16, 0.079, 0.084),
            (0.0, -0.014, -0.35, 0.064, 0.068),  # knee
            (0.0, 0.006, -0.52, 0.060, 0.064),   # calf
            (0.0, 0.010, -0.685, 0.050, 0.054),  # ankle cuff tucked cleanly into sneaker
        ], segs=20, substeps=3, mat=pants_light, parent=leg)
        # Subtle denim cuff hem ring & side seam detail
        add_cylinder(f"JeansCuff_{tag}", 0.054, 0.055, 0.026, (0, 0.010, -0.672), mat=pants_seam, parent=leg, segs=18)
        # Sculpted streetwear white sneaker (sole, midsole, heel counter, tongue & laces!)
        add_sculpted_shoe(f"Sneaker_{tag}", leg, loc=(0, -0.012, -0.718), scale=(0.98, 1.0, 0.96),
                          upper_mat=shoe_white, sole_mat=shoe_sole, accent_mat=shoe_accent, lace_mat=tee_rib, is_boot=False)

    # --- Seamless Continuous Oversized Off-White Crew-Neck T-Shirt Torso ---
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)
    # Leather belt & silver buckle peeking cleanly at waist hem
    add_loft("BeltStrap", [
        (0, 0.002, -0.015, 0.184, 0.123, 0.004, 0.24),
        (0, 0.002, 0.028, 0.184, 0.123, 0.004, 0.24),
    ], segs=24, substeps=1, mat=belt_mat, parent=torso)
    add_box("BeltBuckle", (0.056, 0.022, 0.040), (0, -0.126, 0.008), mat=silver_mat, parent=torso, bevel=0.005)

    # ONE single continuous smooth t-shirt torso mesh (hem -> waist -> ribcage -> broad lean shoulders -> collar!)
    add_loft("TeeTorsoMesh", [
        (0, 0.004, 0.015, 0.198, 0.132, 0.008, 0.28),    # relaxed tee hem
        (0, 0.004, 0.135, 0.188, 0.125, 0.008, 0.26),    # natural lean waist
        (0, 0.002, 0.285, 0.204, 0.132, 0.014, 0.26),    # mid ribcage
        (0, 0.000, 0.435, 0.228, 0.138, 0.018, 0.28),    # chest & upper back
        (0, 0.002, 0.540, 0.214, 0.126, 0.008, 0.24),    # shoulder slope / clavicle
        (0, 0.004, 0.592, 0.120, 0.098, 0.0, 0.08),      # neckline transition
    ], segs=28, substeps=2, mat=tee_white, parent=torso)

    # Fine realistic tee details: ribbed crew-neck collar, hem stitch, subtle left chest pocket
    add_loft("CrewCollar", [
        (0, 0.002, 0.576, 0.124, 0.104, 0.004, 0.06),
        (0, 0.002, 0.614, 0.102, 0.090, 0.002, 0.04),
    ], segs=24, substeps=1, mat=tee_rib, parent=torso)
    add_loft("TeeHemRim", [
        (0, 0.004, 0.008, 0.201, 0.134, 0.008, 0.28),
        (0, 0.004, 0.032, 0.200, 0.133, 0.008, 0.28),
    ], segs=24, substeps=1, mat=tee_rib, parent=torso)
    add_box("TeeChestPocket", (0.072, 0.014, 0.078), (0.095, -0.145, 0.425), (0, 0, math.radians(-8)), mat=tee_rib, parent=torso, bevel=0.006)

    # --- Vitto's Continuous Neck, Sculpted Clean-Shaven Face & Continuous Swept-Up Dark Hair ---
    head = make_empty("Head", (0, -0.008, 0.74), parent=torso)
    add_loft("VittoNeck", [
        (0, 0.012, -0.165, 0.082, 0.082),
        (0, 0.010, -0.105, 0.064, 0.066),
        (0, 0.008, -0.045, 0.062, 0.065),
    ], segs=20, substeps=2, mat=skin_mat, parent=head)
    add_sculpted_head(head, radius=0.192, skin_mat=skin_mat, brow_mat=lip_mat, scale_body=0.92, heavy_jaw=False, add_mouth=True)

    # Realistic eyes & sculpted dark brows
    for side in (-1, 1):
        add_sphere(f"EyeW_{side}", 0.028, (0.96, 0.40, 0.72), (side * 0.060, -0.172, 0.052), mat=eye_white, parent=head, segs=16, rings=10)
        add_sphere(f"EyeP_{side}", 0.017, (0.92, 0.44, 0.84), (side * 0.059, -0.183, 0.052), mat=eye_dark, parent=head, segs=14, rings=10)
        add_tube_path(f"Brow_{side}", [
            (side * 0.026, -0.180, 0.084, 0.009),
            (side * 0.062, -0.182, 0.092, 0.011),
            (side * 0.096, -0.166, 0.084, 0.008),
        ], segs=8, substeps=2, mat=hair_mat, parent=head)

    # Vitto's Continuous Sculpted Swept-Up Hair (ONE seamless smooth hair shell + 3 sleek curved front wave locks — ZERO spheres!)
    add_loft("VittoHairShell", [
        (0.0, 0.048, 0.025, 0.162, 0.158, -0.025, 0.08),   # clean nape & short tapered sides
        (0.0, 0.032, 0.098, 0.178, 0.188, -0.015, 0.10),   # temples / upper sides
        (0.004, 0.014, 0.168, 0.180, 0.205, 0.016, 0.12),  # full crown
        (0.010, -0.012, 0.236, 0.162, 0.204, 0.042, 0.16), # swept-up voluminous quiff
        (0.016, -0.028, 0.288, 0.118, 0.165, 0.032, 0.14), # stylized swept crest
    ], segs=26, substeps=2, flute_amp=0.035, flute_freq=7, mat=hair_mat, parent=head)

    # 3 sleek curved swept-back top hair waves blending organically into the crown
    hair_waves = [
        [(-0.068, -0.168, 0.215, 0.030, 0.024), (-0.046, -0.095, 0.292, 0.044, 0.032), (-0.024, 0.045, 0.282, 0.040, 0.028), (-0.015, 0.155, 0.215, 0.024, 0.018)],
        [(0.012, -0.182, 0.222, 0.034, 0.026), (0.018, -0.098, 0.308, 0.050, 0.035), (0.026, 0.042, 0.292, 0.045, 0.030), (0.020, 0.160, 0.220, 0.026, 0.020)],
        [(0.088, -0.150, 0.210, 0.028, 0.022), (0.082, -0.072, 0.286, 0.042, 0.030), (0.066, 0.052, 0.272, 0.038, 0.026), (0.048, 0.152, 0.205, 0.022, 0.018)],
    ]
    for idx, pts in enumerate(hair_waves):
        add_tube_path(f"HairWave_{idx}", pts, segs=12, substeps=3, mat=hair_mat, parent=head)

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

    # --- Seamless Short-Sleeve T-Shirt Arms + Continuous Bare Forearms + Sculpted Hands ---
    arm_r = make_empty("ArmR", (-0.20, -0.005, 0.48), parent=torso)
    # Continuous draped short sleeve flowing right out of torso shoulder
    add_tube_path("TeeSleeveR", [
        (0.055, 0.008, 0.022, 0.086, 0.082),
        (0.012, -0.018, -0.022, 0.082, 0.078),
        (0.022, -0.072, -0.085, 0.074, 0.070),
    ], segs=18, substeps=2, mat=tee_white, parent=arm_r)
    # ONE continuous bare right arm from inside sleeve -> elbow -> wrist (zero seam!)
    add_tube_path("BareArmR", [
        (0.018, -0.045, -0.055, 0.054, 0.052),
        (0.038, -0.118, -0.128, 0.050, 0.048),
        (0.072, -0.212, -0.185, 0.042, 0.040),
    ], segs=16, substeps=3, mat=skin_mat, parent=arm_r)
    add_sculpted_hand("HandR", arm_r, loc=(0.082, -0.245, -0.198), rot=(0, 0, math.radians(-16)), scale=0.88, mat=skin_mat, is_fist=True)

    arm_l = make_empty("ArmL", (0.20, -0.005, 0.48), parent=torso)
    add_tube_path("TeeSleeveL", [
        (-0.055, 0.008, 0.022, 0.086, 0.082),
        (-0.016, -0.030, -0.022, 0.082, 0.078),
        (-0.042, -0.105, -0.068, 0.074, 0.070),
    ], segs=18, substeps=2, mat=tee_white, parent=arm_l)
    # ONE continuous curved bare left arm reaching forward to grip bat/katana/AK handguard!
    add_tube_path("BareArmL", [
        (-0.030, -0.075, -0.050, 0.054, 0.052),
        (-0.095, -0.205, -0.102, 0.050, 0.048),
        (-0.195, -0.355, -0.125, 0.044, 0.042),
        (-0.278, -0.470, -0.135, 0.038, 0.036),
    ], segs=16, substeps=3, mat=skin_mat, parent=arm_l)
    # Sleek wristwatch on left wrist
    add_cylinder("WristWatch", 0.044, 0.044, 0.030, (-0.258, -0.440, -0.132),
                 (math.radians(82), math.radians(38), math.radians(24)), mat=watch_mat, parent=arm_l, segs=16)
    add_sculpted_hand("HandL", arm_l, loc=(-0.295, -0.495, -0.138), rot=(0, 0, math.radians(32)), scale=0.90, mat=skin_mat, is_fist=True)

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
