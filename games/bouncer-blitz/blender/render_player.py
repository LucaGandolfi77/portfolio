"""Build and render the skinny streetwear boy + oversized AK-47 sprite sheet in Blender."""
import math
import os
import sys

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_cycles_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_capsule, render_spritesheet
)

OUT_PATH = os.path.join(SCRIPT_DIR, "..", "assets", "player.png")


def build_ak47(parent):
    """Build a stylized, slightly oversized AK-47 aligned pointing along local -Y."""
    gun = make_empty("AK47_Root", (0, 0, 0), parent=parent)

    wood_mat = make_mat("AK_Wood", (0.58, 0.25, 0.08), roughness=0.42, metallic=0.05)
    metal_dark = make_mat("AK_Metal", (0.11, 0.13, 0.17), roughness=0.28, metallic=0.88)
    metal_mid = make_mat("AK_MetalMid", (0.24, 0.27, 0.33), roughness=0.24, metallic=0.92)
    grip_mat = make_mat("AK_Grip", (0.32, 0.14, 0.06), roughness=0.52)

    # Receiver body (centered around y=0, barrel toward -Y, stock toward +Y)
    add_box("Receiver", (0.095, 0.44, 0.125), (0, -0.02, 0.0), mat=metal_dark, parent=gun, bevel=0.014)
    # Ribbed top dust cover
    add_box("DustCover", (0.082, 0.40, 0.05), (0, -0.01, 0.062), mat=metal_mid, parent=gun, bevel=0.016)
    # Charging handle sticking out right side (-X)
    add_box("ChargingHandle", (0.06, 0.032, 0.024), (-0.068, -0.07, 0.025), mat=metal_mid, parent=gun, bevel=0.006)

    # Wooden Buttstock (+Y)
    add_box("Stock", (0.075, 0.36, 0.12), (0, 0.35, -0.03), (math.radians(8), 0, 0), mat=wood_mat, parent=gun, bevel=0.018)
    add_box("StockButt", (0.078, 0.04, 0.155), (0, 0.52, -0.048), (math.radians(8), 0, 0), mat=metal_dark, parent=gun, bevel=0.008)

    # Pistol Grip
    add_box("PistolGrip", (0.065, 0.09, 0.21), (0, 0.12, -0.14), (math.radians(-22), 0, 0), mat=grip_mat, parent=gun, bevel=0.015)

    # Wooden Handguard (front of receiver, -Y)
    add_box("HandguardLow", (0.088, 0.30, 0.085), (0, -0.37, -0.005), mat=wood_mat, parent=gun, bevel=0.018)
    add_box("HandguardUp", (0.072, 0.24, 0.055), (0, -0.36, 0.056), mat=wood_mat, parent=gun, bevel=0.014)

    # Gas tube + main barrel
    add_cylinder("GasTube", 0.022, 0.022, 0.28, (0, -0.58, 0.055), (math.pi / 2, 0, 0), mat=metal_dark, parent=gun)
    add_cylinder("GasBlock", 0.032, 0.032, 0.06, (0, -0.71, 0.03), (0, 0, 0), mat=metal_mid, parent=gun)
    add_cylinder("Barrel", 0.026, 0.024, 0.56, (0, -0.74, 0.005), (math.pi / 2, 0, 0), mat=metal_mid, parent=gun)
    # Slanted AK muzzle brake
    add_cylinder("Muzzle", 0.034, 0.030, 0.09, (0, -1.03, 0.005), (math.pi / 2, 0, 0), mat=metal_dark, parent=gun)
    # Iconic front sight tower
    add_box("FrontSight", (0.036, 0.048, 0.115), (0, -0.94, 0.062), mat=metal_dark, parent=gun, bevel=0.006)
    # Rear sight block
    add_box("RearSight", (0.065, 0.07, 0.045), (0, -0.22, 0.082), mat=metal_mid, parent=gun, bevel=0.008)

    # Iconic Curved Banana Magazine (separate empty so reload animation can pull/tilt it!)
    mag_pivot = make_empty("AK_MagPivot", (0, -0.17, -0.06), parent=gun)
    add_box("MagSeg1", (0.064, 0.11, 0.18), (0, -0.02, -0.09), (math.radians(14), 0, 0), mat=metal_dark, parent=mag_pivot, bevel=0.012)
    add_box("MagSeg2", (0.062, 0.105, 0.19), (0, -0.075, -0.25), (math.radians(32), 0, 0), mat=metal_mid, parent=mag_pivot, bevel=0.012)
    add_box("MagBase", (0.066, 0.11, 0.03), (0, -0.135, -0.34), (math.radians(36), 0, 0), mat=metal_dark, parent=mag_pivot, bevel=0.006)

    return gun, mag_pivot


def build_player():
    root = make_empty("PlayerRoot", (0, 0, 0))
    pelvis = make_empty("Pelvis", (0, 0, 0.72), parent=root)

    # Materials
    skin_mat = make_mat("PlayerSkin", (0.94, 0.74, 0.58), roughness=0.48)
    hair_mat = make_mat("PlayerHair", (0.05, 0.05, 0.08), roughness=0.40)
    hoodie_mat = make_mat("Hoodie", (0.14, 0.17, 0.28), roughness=0.62)
    hoodie_trim = make_mat("HoodieAccent", (0.18, 0.78, 0.96), roughness=0.35, emission=(0.1, 0.65, 0.95), emission_strength=0.35)
    jeans_mat = make_mat("SlimJeans", (0.09, 0.12, 0.20), roughness=0.65)
    shoe_white = make_mat("SneakerWhite", (0.94, 0.95, 0.98), roughness=0.35)
    shoe_red = make_mat("SneakerRed", (0.92, 0.18, 0.22), roughness=0.35)
    eye_dark = make_mat("EyeDark", (0.03, 0.03, 0.05), roughness=0.1)
    eye_white = make_mat("EyeWhite", (0.98, 0.98, 1.0), roughness=0.2)

    # --- Skinny Legs (slim jeans + chunky streetwear sneakers) ---
    leg_l = make_empty("LegL", (0.12, 0.0, -0.02), parent=pelvis)
    leg_r = make_empty("LegR", (-0.12, 0.0, -0.02), parent=pelvis)
    for leg, tag in ((leg_l, "L"), (leg_r, "R")):
        add_capsule(f"Thigh_{tag}", 0.068, 0.30, (0, 0, -0.18), mat=jeans_mat, parent=leg)
        add_capsule(f"Shin_{tag}", 0.058, 0.30, (0, 0.01, -0.44), mat=jeans_mat, parent=leg)
        # Chunky streetwear sneaker
        add_box(f"ShoeUpper_{tag}", (0.145, 0.27, 0.11), (0, -0.055, -0.62), mat=shoe_red, parent=leg, bevel=0.028)
        add_box(f"ShoeSole_{tag}", (0.155, 0.285, 0.048), (0, -0.055, -0.67), mat=shoe_white, parent=leg, bevel=0.016)
        add_box(f"ShoeToe_{tag}", (0.135, 0.08, 0.075), (0, -0.165, -0.635), mat=shoe_white, parent=leg, bevel=0.02)

    # --- Torso: very skinny frame draped in oversized dark streetwear hoodie ---
    torso = make_empty("Torso", (0, 0, 0.04), parent=pelvis)
    # Narrow waist, baggy hoodie silhouette
    add_cylinder("HoodieBody", 0.22, 0.185, 0.52, (0, 0.01, 0.26), mat=hoodie_mat, parent=torso)
    # Baggy hem & kangaroo pocket
    add_cylinder("HoodieHem", 0.235, 0.22, 0.10, (0, 0.01, 0.02), mat=hoodie_mat, parent=torso)
    add_box("Pocket", (0.26, 0.07, 0.16), (0, -0.18, 0.14), mat=hoodie_mat, parent=torso, bevel=0.025)
    # Bright cyan streetwear stripe across chest & drawstrings
    add_box("ChestStripe", (0.31, 0.06, 0.045), (0, -0.185, 0.34), mat=hoodie_trim, parent=torso, bevel=0.01)
    add_capsule("StringL", 0.014, 0.18, (0.055, -0.195, 0.36), (0.08, 0, 0.08), mat=hoodie_trim, parent=torso)
    add_capsule("StringR", 0.014, 0.18, (-0.055, -0.195, 0.36), (0.08, 0, -0.08), mat=hoodie_trim, parent=torso)
    # Draped hood collar around back of neck
    add_sphere("HoodBack", radius=0.22, scale=(1.1, 0.92, 0.65), loc=(0, 0.14, 0.50), mat=hoodie_mat, parent=torso)
    add_cylinder("HoodCollar", 0.18, 0.16, 0.12, (0, 0.02, 0.51), mat=hoodie_mat, parent=torso)

    # --- Head: skinny neck, stylized young face, messy spiky dark hair ---
    head = make_empty("Head", (0, -0.01, 0.68), parent=torso)
    add_cylinder("Neck", 0.068, 0.065, 0.14, (0, 0, -0.08), mat=skin_mat, parent=head)
    add_sphere("Skull", radius=0.21, scale=(0.95, 0.98, 1.06), loc=(0, 0, 0.05), mat=skin_mat, parent=head)
    # Ears
    add_sphere("EarL", 0.05, (0.55, 0.8, 1.0), (0.19, 0.01, 0.04), mat=skin_mat, parent=head)
    add_sphere("EarR", 0.05, (0.55, 0.8, 1.0), (-0.19, 0.01, 0.04), mat=skin_mat, parent=head)
    # Expressive eyes & determined eyebrows
    for side in (-1, 1):
        add_sphere(f"EyeW_{side}", 0.042, (0.9, 0.55, 1.05), (side * 0.072, -0.188, 0.055), mat=eye_white, parent=head)
        add_sphere(f"EyeP_{side}", 0.026, (0.9, 0.55, 1.05), (side * 0.070, -0.205, 0.055), mat=eye_dark, parent=head)
        add_box(f"Brow_{side}", (0.075, 0.025, 0.022), (side * 0.072, -0.195, 0.105), (0, side * math.radians(14), 0), mat=hair_mat, parent=head, bevel=0.006)

    # Messy dark hair crown + jagged spikes sticking out in all directions
    add_sphere("HairCap", radius=0.228, scale=(1.02, 1.04, 0.92), loc=(0, 0.025, 0.125), mat=hair_mat, parent=head)
    hair_spikes = [
        # (loc, rot, scale)
        ((0.0, -0.18, 0.21), (math.radians(-42), 0, 0), (0.11, 0.11, 0.22)),
        ((-0.11, -0.16, 0.20), (math.radians(-38), math.radians(22), 0), (0.095, 0.095, 0.21)),
        ((0.12, -0.15, 0.21), (math.radians(-34), math.radians(-26), 0), (0.10, 0.10, 0.20)),
        ((0.02, 0.03, 0.30), (math.radians(18), math.radians(-12), 0), (0.12, 0.12, 0.24)),
        ((-0.16, 0.05, 0.24), (math.radians(12), math.radians(48), 0), (0.10, 0.10, 0.22)),
        ((0.17, 0.04, 0.24), (math.radians(14), math.radians(-50), 0), (0.10, 0.10, 0.22)),
        ((0.0, 0.19, 0.21), (math.radians(52), 0, 0), (0.13, 0.12, 0.24)),
        ((-0.13, 0.16, 0.15), (math.radians(48), math.radians(32), 0), (0.10, 0.10, 0.20)),
        ((0.13, 0.16, 0.15), (math.radians(48), math.radians(-32), 0), (0.10, 0.10, 0.20)),
        ((-0.19, -0.05, 0.12), (math.radians(-10), math.radians(60), 0), (0.08, 0.08, 0.16)),
        ((0.19, -0.05, 0.12), (math.radians(-10), math.radians(-60), 0), (0.08, 0.08, 0.16)),
    ]
    for idx, (loc, rot, sc) in enumerate(hair_spikes):
        add_cylinder(f"HairSpike_{idx}", sc[0], 0.012, sc[2], loc, rot, mat=hair_mat, parent=head, segs=10)

    # --- Weapon & Arms Assembly (aimed straight ahead along -Y) ---
    gun_mount = make_empty("GunMount", (-0.13, -0.26, 0.31), parent=torso)
    gun_root, mag_pivot = build_ak47(gun_mount)
    # Slightly oversized iconic silhouette!
    gun_root.scale = (1.12, 1.12, 1.12)

    # Right arm (trigger hand, baggy hoodie sleeve on -X side)
    arm_r = make_empty("ArmR", (-0.23, -0.02, 0.43), parent=torso)
    add_capsule("SleeveR", 0.082, 0.26, (0.03, -0.10, -0.10), (math.radians(65), math.radians(-15), 0), mat=hoodie_mat, parent=arm_r)
    add_sphere("HandR", 0.055, (1, 1, 1), (0.09, -0.18, -0.19), mat=skin_mat, parent=arm_r)

    # Left arm (support hand reaching forward to AK handguard, +X side)
    arm_l = make_empty("ArmL", (0.23, -0.02, 0.43), parent=torso)
    add_capsule("SleeveL1", 0.082, 0.24, (-0.06, -0.16, -0.08), (math.radians(78), math.radians(28), math.radians(18)), mat=hoodie_mat, parent=arm_l)
    add_capsule("SleeveL2", 0.075, 0.24, (-0.21, -0.37, -0.12), (math.radians(85), math.radians(45), math.radians(24)), mat=hoodie_mat, parent=arm_l)
    add_sphere("HandL", 0.058, (1, 1, 1), (-0.31, -0.52, -0.13), mat=skin_mat, parent=arm_l)

    parts = {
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
    }
    return parts


def apply_player_pose(parts, frame_idx):
    """
    Frames 0-3: Energetic running cycle
    Frame 4: AK-47 firing recoil kickback
    Frame 5: AK-47 tactical reload (gun tilted, magazine pulled out)
    """
    # Reset defaults
    parts["pelvis"].location = (0, 0, 0.72)
    parts["torso"].rotation_euler = (math.radians(6), 0, 0)
    parts["head"].rotation_euler = (math.radians(-4), 0, 0)
    parts["leg_l"].rotation_euler = (0, 0, 0)
    parts["leg_r"].rotation_euler = (0, 0, 0)
    parts["arm_l"].rotation_euler = (0, 0, 0)
    parts["arm_r"].rotation_euler = (0, 0, 0)
    parts["gun_mount"].location = (-0.13, -0.26, 0.31)
    parts["gun_mount"].rotation_euler = (0, 0, 0)
    parts["mag_pivot"].location = (0, -0.17, -0.06)
    parts["mag_pivot"].rotation_euler = (0, 0, 0)

    if frame_idx in (0, 1, 2, 3):
        phase = frame_idx * (math.pi / 2.0)
        stride = math.sin(phase)
        bob = abs(math.cos(phase)) * 0.065
        parts["pelvis"].location = (0, 0, 0.72 + bob)
        parts["leg_l"].rotation_euler = (stride * 0.72, 0, 0)
        parts["leg_r"].rotation_euler = (-stride * 0.72, 0, 0)
        parts["torso"].rotation_euler = (math.radians(10), 0, stride * 0.08)
        parts["gun_mount"].location = (-0.13, -0.26, 0.31 + bob * 0.35)
    elif frame_idx == 4:
        # Sharp recoil kickback
        parts["pelvis"].location = (0, 0.04, 0.71)
        parts["torso"].rotation_euler = (math.radians(-6), 0, math.radians(-5))
        parts["head"].rotation_euler = (math.radians(5), 0, 0)
        parts["leg_l"].rotation_euler = (0.28, 0, 0)
        parts["leg_r"].rotation_euler = (-0.32, 0, 0)
        parts["gun_mount"].location = (-0.13, -0.12, 0.35)
        parts["gun_mount"].rotation_euler = (math.radians(12), 0, 0)
    elif frame_idx == 5:
        # Reload pose: gun canted sideways, banana magazine dropped/swapped
        parts["pelvis"].location = (0, 0, 0.70)
        parts["torso"].rotation_euler = (math.radians(10), 0, math.radians(10))
        parts["gun_mount"].location = (-0.08, -0.22, 0.34)
        parts["gun_mount"].rotation_euler = (math.radians(14), math.radians(-38), math.radians(24))
        parts["mag_pivot"].location = (0.04, -0.20, -0.28)
        parts["mag_pivot"].rotation_euler = (math.radians(22), math.radians(18), 0)
        parts["arm_l"].rotation_euler = (math.radians(-18), 0, math.radians(-22))


def main():
    clear_scene()
    scene, _ = setup_cycles_scene(res_x=128, res_y=128, samples=14, ortho_scale=3.45, cam_z_center=0.92)
    parts = build_player()
    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    render_spritesheet(
        scene=scene,
        root_obj=parts["root"],
        pose_fn=lambda f: apply_player_pose(parts, f),
        num_dirs=16,
        num_frames=6,
        cell_w=128,
        cell_h=128,
        out_path=OUT_PATH,
        outline_px=2,
    )


if __name__ == "__main__":
    main()
