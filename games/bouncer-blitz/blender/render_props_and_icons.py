"""Build and render high-resolution realistic 3D urban props (including breakable barrels, cocktail tables, planters, crates) and pickups."""
import math
import os
import sys
import tempfile
import bpy
import numpy as np

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, SCRIPT_DIR)

from common import (
    clear_scene, setup_cycles_scene, make_mat, make_empty,
    add_sphere, add_box, add_cylinder, add_capsule, add_tapered_limb,
    render_frame_to_array, save_png_rgba
)

ASSETS_DIR = os.path.join(SCRIPT_DIR, "..", "assets")


def render_single(out_path, res_x, res_y, ortho_scale, cam_z, build_fn, outline_px=2, samples=22):
    clear_scene()
    scene, _ = setup_cycles_scene(res_x=res_x, res_y=res_y, samples=samples, ortho_scale=ortho_scale, cam_z_center=cam_z)
    build_fn()
    bpy.context.view_layer.update()
    tmp_path = os.path.join(tempfile.gettempdir(), f"agy_prop_{os.getpid()}.png")
    arr = render_frame_to_array(scene, tmp_path, outline_px=outline_px)
    if os.path.exists(tmp_path):
        os.remove(tmp_path)
    save_png_rgba(arr, out_path)
    print(f"[OK] Saved {out_path} ({res_x}x{res_y})")


def build_bollard():
    root = make_empty("Bollard")
    conc = make_mat("Conc", (0.56, 0.58, 0.62), kind='fabric', roughness=0.86)
    yellow = make_mat("HazardYel", (0.94, 0.74, 0.10), kind='leather', roughness=0.38, emission=(0.7, 0.5, 0.02), emission_strength=0.12)
    dark = make_mat("HazardBlk", (0.08, 0.09, 0.11), kind='metal', roughness=0.50)
    steel = make_mat("SteelCap", (0.76, 0.80, 0.85), kind='metal', roughness=0.22)

    add_cylinder("BasePlate", 0.35, 0.33, 0.10, (0, 0, 0.05), mat=dark, parent=root)
    for bi in range(4):
        ang = bi * (math.pi / 2) + math.pi / 4
        add_cylinder(f"Bolt_{bi}", 0.028, 0.028, 0.04, (math.cos(ang) * 0.28, math.sin(ang) * 0.28, 0.10), mat=steel, parent=root, segs=8)
    add_cylinder("Body", 0.25, 0.23, 0.88, (0, 0, 0.50), mat=conc, parent=root)
    add_cylinder("StripeY1", 0.246, 0.242, 0.16, (0, 0, 0.66), mat=yellow, parent=root)
    add_cylinder("StripeB1", 0.248, 0.246, 0.10, (0, 0, 0.52), mat=dark, parent=root)
    add_sphere("Cap", 0.232, (1, 1, 0.55), (0, 0, 0.94), mat=steel, parent=root)


def build_crate():
    """Realistic breakable wooden supply crate with individual planks, diagonal bracing & iron corner brackets."""
    root = make_empty("Crate")
    wood1 = make_mat("CrateWood", (0.60, 0.39, 0.20), kind='wood')
    wood2 = make_mat("CrateFrame", (0.42, 0.25, 0.12), kind='wood')
    wood_dark = make_mat("CrateGap", (0.20, 0.12, 0.06), kind='wood')
    iron = make_mat("CrateIron", (0.18, 0.20, 0.24), kind='metal', roughness=0.38)

    add_box("Core", (1.24, 1.24, 1.02), (0, 0, 0.52), mat=wood_dark, parent=root, bevel=0.02)
    # Individual top & front wooden planks for realistic look
    for pi, off in enumerate((-0.38, -0.13, 0.13, 0.38)):
        add_box(f"TopPlank_{pi}", (1.18, 0.22, 0.06), (0, off, 1.03), mat=wood1, parent=root, bevel=0.012)
        add_box(f"FrontPlank_{pi}", (1.18, 0.05, 0.21), (0, -0.62, 0.18 + pi * 0.23), mat=wood1, parent=root, bevel=0.01)
    rib_w = 0.14
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(f"Post_{sx}_{sy}", (rib_w, rib_w, 1.12), (sx * 0.60, sy * 0.60, 0.56), mat=wood2, parent=root, bevel=0.02)
            add_box(f"Brk_{sx}_{sy}", (0.18, 0.18, 0.07), (sx * 0.60, sy * 0.60, 1.10), mat=iron, parent=root, bevel=0.01)
            add_sphere(f"Nail_{sx}_{sy}", 0.024, (1, 1, 0.5), (sx * 0.60, sy * 0.60, 1.14), mat=iron, parent=root, segs=8, rings=6)
    for s in (-1, 1):
        add_box(f"TopRailX_{s}", (1.32, 0.14, 0.09), (0, s * 0.60, 1.08), mat=wood2, parent=root, bevel=0.015)
        add_box(f"TopRailY_{s}", (0.14, 1.32, 0.09), (s * 0.60, 0, 1.08), mat=wood2, parent=root, bevel=0.015)
        add_box(f"FrontRail_{s}", (1.32, 0.12, 0.14), (0, -0.62, 0.10 if s < 0 else 0.98), mat=wood2, parent=root, bevel=0.015)
    add_box("TopDiag", (1.42, 0.14, 0.08), (0, 0, 1.08), (0, 0, math.radians(45)), mat=wood2, parent=root, bevel=0.015)
    add_box("FrontDiag", (1.36, 0.10, 0.12), (0, -0.64, 0.54), (0, math.radians(36), 0), mat=wood2, parent=root, bevel=0.015)


def build_barrel():
    """Realistic breakable explosive club fuel/industrial barrel with steel ribs, bung caps & hazard band!"""
    root = make_empty("ExplosiveBarrel")
    red_metal = make_mat("BarrelRed", (0.72, 0.14, 0.11), kind='metal', roughness=0.42, metallic=0.65)
    dark_steel = make_mat("BarrelSteel", (0.14, 0.16, 0.20), kind='metal', roughness=0.35, metallic=0.88)
    hazard_yel = make_mat("BarrelHazard", (0.95, 0.72, 0.08), kind='leather', roughness=0.36, emission=(0.75, 0.45, 0.04), emission_strength=0.22)
    cap_mat = make_mat("BarrelCap", (0.78, 0.80, 0.84), kind='metal', roughness=0.26)

    add_cylinder("DrumCore", 0.40, 0.40, 1.12, (0, 0, 0.56), mat=red_metal, parent=root)
    # Recessed top rim & bung caps
    add_cylinder("RimTop", 0.425, 0.425, 0.06, (0, 0, 1.11), mat=dark_steel, parent=root)
    add_cylinder("RimBot", 0.425, 0.425, 0.06, (0, 0, 0.03), mat=dark_steel, parent=root)
    # Structural rolling ribs
    add_cylinder("Rib1", 0.428, 0.428, 0.055, (0, 0, 0.36), mat=red_metal, parent=root)
    add_cylinder("Rib2", 0.428, 0.428, 0.055, (0, 0, 0.76), mat=red_metal, parent=root)
    # High-visibility center hazard band + flame warning diamond
    add_cylinder("HazardBand", 0.412, 0.412, 0.24, (0, 0, 0.56), mat=hazard_yel, parent=root)
    add_box("HazardDiamond", (0.18, 0.06, 0.18), (0, -0.40, 0.56), (0, math.radians(45), 0), mat=dark_steel, parent=root, bevel=0.01)
    # Top steel bung plugs
    add_cylinder("BungBig", 0.065, 0.065, 0.045, (0.16, -0.10, 1.13), mat=cap_mat, parent=root, segs=12)
    add_cylinder("BungSmall", 0.038, 0.038, 0.04, (-0.18, 0.08, 1.13), mat=cap_mat, parent=root, segs=10)


def build_table():
    """Realistic breakable VIP nightclub cocktail table with walnut top, chrome pedestal, glass bottles & glasses!"""
    root = make_empty("CocktailTable")
    chrome = make_mat("TableChrome", (0.80, 0.83, 0.88), kind='metal', roughness=0.16, metallic=0.96)
    walnut = make_mat("TableWalnut", (0.34, 0.18, 0.10), kind='wood', roughness=0.42)
    brass = make_mat("TableBrass", (0.84, 0.66, 0.20), kind='gold')
    bottle_green = make_mat("BottleGreen", (0.10, 0.44, 0.18), kind='glass', emission=(0.04, 0.18, 0.06), emission_strength=0.15)
    bottle_amber = make_mat("BottleAmber", (0.68, 0.34, 0.08), kind='glass', emission=(0.24, 0.10, 0.02), emission_strength=0.15)
    drink_glass = make_mat("CocktailGlass", (0.78, 0.90, 0.96), kind='glass', emission=(0.14, 0.28, 0.36), emission_strength=0.22)
    coaster_mat = make_mat("CoasterRed", (0.65, 0.12, 0.16), kind='fabric')

    # Heavy round base + chrome column + tabletop with brass trim rim
    add_cylinder("Base", 0.36, 0.30, 0.07, (0, 0, 0.035), mat=chrome, parent=root)
    add_cylinder("Column", 0.055, 0.055, 0.96, (0, 0, 0.52), mat=chrome, parent=root)
    add_cylinder("TopTrim", 0.56, 0.56, 0.065, (0, 0, 1.00), mat=brass, parent=root)
    add_cylinder("TableTop", 0.53, 0.53, 0.072, (0, 0, 1.005), mat=walnut, parent=root)

    # Props on tabletop: two glass bottles + two cocktail glasses + coaster!
    add_cylinder("Coaster", 0.11, 0.11, 0.012, (-0.18, -0.14, 1.045), mat=coaster_mat, parent=root, segs=14)
    # Green champagne bottle
    add_cylinder("BottleG_Body", 0.072, 0.068, 0.24, (0.16, 0.08, 1.16), mat=bottle_green, parent=root, segs=14)
    add_cylinder("BottleG_Neck", 0.066, 0.024, 0.14, (0.16, 0.08, 1.34), mat=bottle_green, parent=root, segs=12)
    add_cylinder("BottleG_Foil", 0.026, 0.026, 0.06, (0.16, 0.08, 1.42), mat=brass, parent=root, segs=10)
    # Amber spirits bottle
    add_cylinder("BottleA_Body", 0.068, 0.068, 0.20, (-0.04, 0.18, 1.14), mat=bottle_amber, parent=root, segs=14)
    add_cylinder("BottleA_Neck", 0.032, 0.024, 0.10, (-0.04, 0.18, 1.29), mat=bottle_amber, parent=root, segs=12)
    # Two cocktail tumblers
    add_cylinder("Glass1", 0.048, 0.058, 0.13, (-0.18, -0.14, 1.11), mat=drink_glass, parent=root, segs=12)
    add_cylinder("Glass2", 0.046, 0.056, 0.12, (0.12, -0.19, 1.10), mat=drink_glass, parent=root, segs=12)


def build_planter():
    """Realistic breakable club terrace terracotta/stone planter pot with sculpted lush palm/bush foliage!"""
    root = make_empty("TerracePlanter")
    terracotta = make_mat("PlanterClay", (0.62, 0.30, 0.19), kind='fabric', roughness=0.84)
    clay_rim = make_mat("PlanterRim", (0.52, 0.24, 0.15), kind='fabric', roughness=0.82)
    soil = make_mat("PlanterSoil", (0.14, 0.10, 0.07), kind='fur')
    leaf1 = make_mat("LeafDark", (0.11, 0.34, 0.15), kind='fabric', roughness=0.68)
    leaf2 = make_mat("LeafBright", (0.18, 0.46, 0.20), kind='fabric', roughness=0.62)

    add_cylinder("PotBase", 0.36, 0.48, 0.72, (0, 0, 0.36), mat=terracotta, parent=root)
    add_cylinder("PotRim", 0.51, 0.52, 0.12, (0, 0, 0.72), mat=clay_rim, parent=root)
    add_cylinder("Soil", 0.44, 0.44, 0.06, (0, 0, 0.74), mat=soil, parent=root)
    # Lush layered ornamental shrub + radial palm fronds
    add_sphere("BushCore", 0.36, (1.1, 1.1, 0.92), (0, 0, 1.04), mat=leaf1, parent=root)
    for i in range(7):
        ang = (i / 7.0) * math.pi * 2
        add_sphere(f"LeafCluster_{i}", 0.22, (1.15, 0.85, 0.75),
                   (math.cos(ang) * 0.28, math.sin(ang) * 0.28, 1.08 + (i % 2) * 0.14),
                   (0, 0, ang), mat=leaf2 if i % 2 == 0 else leaf1, parent=root, segs=12, rings=8)
    add_sphere("LeafCrown", 0.22, (1.0, 1.0, 0.9), (0, 0, 1.32), mat=leaf2, parent=root, segs=12, rings=8)


def build_velvet(vertical=False):
    root = make_empty("VelvetBarrier")
    if vertical:
        root.rotation_euler = (0, 0, math.pi / 2)
    gold = make_mat("StanchionGold", (0.88, 0.68, 0.20), kind='gold')
    velvet = make_mat("VelvetRed", (0.64, 0.07, 0.11), kind='fur')
    dark = make_mat("StanchionBase", (0.12, 0.11, 0.10), kind='metal', roughness=0.40)

    for side in (-1, 1):
        px = side * 1.15
        add_cylinder(f"Base_{side}", 0.28, 0.22, 0.10, (px, 0, 0.05), mat=gold, parent=root)
        add_cylinder(f"BaseRim_{side}", 0.30, 0.30, 0.04, (px, 0, 0.02), mat=dark, parent=root)
        add_cylinder(f"Pole_{side}", 0.065, 0.065, 1.02, (px, 0, 0.56), mat=gold, parent=root)
        add_sphere(f"Finial_{side}", 0.115, (1, 1, 1.05), (px, 0, 1.12), mat=gold, parent=root)

    segs = 11
    for i in range(segs):
        t0 = -1.0 + 2.0 * (i / segs)
        t1 = -1.0 + 2.0 * ((i + 1) / segs)
        x0, x1 = t0 * 1.08, t1 * 1.08
        z0 = 0.96 - 0.34 * (1.0 - t0 * t0)
        z1 = 0.96 - 0.34 * (1.0 - t1 * t1)
        xm = 0.5 * (x0 + x1)
        zm = 0.5 * (z0 + z1)
        dx, dz = x1 - x0, z1 - z0
        seg_len = math.hypot(dx, dz)
        pitch = math.atan2(dz, dx)
        add_capsule(f"Rope_{i}", 0.062, seg_len, (xm, 0, zm), (0, math.pi / 2 - pitch, 0), mat=velvet, parent=root, segs=14)


def build_van(vertical=False):
    root = make_empty("ClubVan")
    if vertical:
        root.rotation_euler = (0, 0, -math.pi / 2)

    body_mat = make_mat("VanBody", (0.13, 0.16, 0.22), roughness=0.30, metallic=0.52, coat=0.65)
    roof_mat = make_mat("VanRoof", (0.17, 0.21, 0.28), roughness=0.34, metallic=0.40)
    stripe_mat = make_mat("VanStripe", (0.90, 0.68, 0.16), kind='gold')
    glass_mat = make_mat("VanGlass", (0.05, 0.12, 0.20), kind='glass', emission=(0.06, 0.18, 0.30), emission_strength=0.18)
    tire_mat = make_mat("VanTire", (0.06, 0.06, 0.07), kind='fabric', roughness=0.86)
    rim_mat = make_mat("VanRim", (0.72, 0.76, 0.82), kind='metal', roughness=0.22)
    head_mat = make_mat("VanHeadlight", (1.0, 0.96, 0.78), roughness=0.1, emission=(1.0, 0.94, 0.70), emission_strength=2.2)
    tail_mat = make_mat("VanTaillight", (0.92, 0.12, 0.15), roughness=0.1, emission=(0.92, 0.10, 0.12), emission_strength=1.6)
    bumper_mat = make_mat("VanBumper", (0.08, 0.09, 0.11), kind='metal', roughness=0.50)

    add_box("BodyLower", (3.50, 1.72, 0.78), (0.0, 0, 0.62), mat=body_mat, parent=root, bevel=0.10)
    add_box("BodyUpper", (2.82, 1.62, 0.72), (-0.28, 0, 1.24), mat=body_mat, parent=root, bevel=0.12)
    add_box("Hood", (0.86, 1.60, 0.34), (1.36, 0, 0.92), (0, math.radians(10), 0), mat=body_mat, parent=root, bevel=0.09)
    add_box("RoofPanel", (2.52, 1.44, 0.09), (-0.30, 0, 1.61), mat=roof_mat, parent=root, bevel=0.04)
    for rx in (-1.2, -0.35, 0.5):
        add_box(f"Rack_{rx}", (0.10, 1.38, 0.08), (rx, 0, 1.70), mat=bumper_mat, parent=root, bevel=0.02)
    for sy in (-1, 1):
        add_box(f"Stripe_{sy}", (3.25, 0.04, 0.12), (-0.05, sy * 0.865, 0.72), mat=stripe_mat, parent=root, bevel=0.01)
        add_box(f"DoorHandle_{sy}", (0.18, 0.05, 0.05), (0.35, sy * 0.87, 0.88), mat=rim_mat, parent=root, bevel=0.01)
    add_box("Windshield", (0.28, 1.46, 0.54), (1.08, 0, 1.24), (0, math.radians(-28), 0), mat=glass_mat, parent=root, bevel=0.03)
    # Front radiator grille & license plate
    add_box("Grille", (0.08, 0.84, 0.28), (1.76, 0, 0.68), mat=bumper_mat, parent=root, bevel=0.02)
    add_box("Plate", (0.05, 0.42, 0.12), (1.84, 0, 0.36), mat=rim_mat, parent=root, bevel=0.01)
    for sy in (-1, 1):
        add_box(f"SideWin_{sy}", (0.82, 0.06, 0.44), (0.48, sy * 0.81, 1.26), mat=glass_mat, parent=root, bevel=0.02)
        add_box(f"Mirror_{sy}", (0.12, 0.22, 0.16), (1.12, sy * 0.94, 1.06), mat=bumper_mat, parent=root, bevel=0.03)
    add_box("FrontBumper", (0.22, 1.78, 0.24), (1.76, 0, 0.36), mat=bumper_mat, parent=root, bevel=0.05)
    add_box("RearBumper", (0.22, 1.78, 0.24), (-1.76, 0, 0.36), mat=bumper_mat, parent=root, bevel=0.05)
    for sy in (-1, 1):
        add_box(f"Head_{sy}", (0.08, 0.30, 0.18), (1.76, sy * 0.56, 0.72), mat=head_mat, parent=root, bevel=0.02)
        add_box(f"Tail_{sy}", (0.08, 0.24, 0.26), (-1.75, sy * 0.62, 0.78), mat=tail_mat, parent=root, bevel=0.02)
    for wx in (-1.05, 1.08):
        for sy in (-1, 1):
            add_cylinder(f"Wheel_{wx}_{sy}", 0.34, 0.34, 0.24, (wx, sy * 0.82, 0.34), (math.pi / 2, 0, 0), mat=tire_mat, parent=root)
            add_cylinder(f"Hub_{wx}_{sy}", 0.18, 0.18, 0.26, (wx, sy * 0.82, 0.34), (math.pi / 2, 0, 0), mat=rim_mat, parent=root, segs=14)


def render_pickups():
    """Render 4 high-resolution glowing 3D pickups into a 512x128 sprite sheet."""
    cell = 128
    sheet = np.zeros((cell, cell * 4, 4), dtype=np.float32)
    tmp_path = os.path.join(tempfile.gettempdir(), f"agy_pick_{os.getpid()}.png")

    def build_medkit():
        white = make_mat("MedWhite", (0.94, 0.96, 0.98), kind='leather', roughness=0.30)
        red = make_mat("MedRed", (0.95, 0.14, 0.18), roughness=0.22, emission=(1.0, 0.16, 0.20), emission_strength=1.1)
        metal = make_mat("MedHandle", (0.35, 0.38, 0.45), kind='metal')
        r = make_empty("Med", (0, 0, 0.35), (0, 0, math.radians(-18)))
        add_box("Box", (0.92, 0.72, 0.48), (0, 0, 0), mat=white, parent=r, bevel=0.08)
        add_box("CrossA", (0.50, 0.18, 0.08), (0, 0, 0.25), mat=red, parent=r, bevel=0.02)
        add_box("CrossB", (0.18, 0.50, 0.08), (0, 0, 0.25), mat=red, parent=r, bevel=0.02)
        add_box("Handle", (0.32, 0.08, 0.10), (0, 0.38, 0.06), mat=metal, parent=r, bevel=0.02)

    def build_overdrive():
        dark = make_mat("OdDark", (0.14, 0.12, 0.16), kind='metal', roughness=0.38)
        amber = make_mat("OdAmber", (1.0, 0.62, 0.08), roughness=0.18, metallic=0.3, emission=(1.0, 0.55, 0.05), emission_strength=1.5)
        r = make_empty("OD", (0, 0, 0.38), (0, 0, math.radians(15)))
        add_box("AmmoBox", (0.86, 0.64, 0.50), (0, 0, 0), mat=dark, parent=r, bevel=0.07)
        add_box("Bolt1", (0.16, 0.34, 0.09), (-0.06, 0.08, 0.27), (0, 0, math.radians(-26)), mat=amber, parent=r, bevel=0.015)
        add_box("Bolt2", (0.16, 0.34, 0.09), (0.06, -0.08, 0.27), (0, 0, math.radians(-26)), mat=amber, parent=r, bevel=0.015)
        add_box("Rim", (0.90, 0.68, 0.10), (0, 0, 0.16), mat=amber, parent=r, bevel=0.02)

    def build_piercing():
        steel = make_mat("ApSteel", (0.22, 0.26, 0.34), kind='metal')
        cyan = make_mat("ApCyan", (0.10, 0.88, 1.0), roughness=0.15, emission=(0.12, 0.88, 1.0), emission_strength=1.7)
        r = make_empty("AP", (0, 0, 0.38), (0, 0, math.radians(-22)))
        for idx, ox in enumerate((-0.24, 0.0, 0.24)):
            add_cylinder(f"Shell_{idx}", 0.10, 0.10, 0.44, (ox, 0.08, 0.0), (math.pi / 2, 0, 0), mat=steel, parent=r)
            add_cylinder(f"Tip_{idx}", 0.10, 0.015, 0.30, (ox, -0.28, 0.0), (math.pi / 2, 0, 0), mat=cyan, parent=r)
        add_box("Clip", (0.72, 0.18, 0.12), (0, 0.20, 0), mat=cyan, parent=r, bevel=0.03)

    def build_speed():
        lime = make_mat("SpLime", (0.22, 0.98, 0.42), roughness=0.20, emission=(0.18, 0.95, 0.38), emission_strength=1.5)
        white = make_mat("SpWhite", (0.94, 0.96, 0.98), kind='leather', roughness=0.30)
        dark = make_mat("SpDark", (0.12, 0.16, 0.14), kind='metal')
        r = make_empty("SPD", (0, 0, 0.36), (0, 0, math.radians(18)))
        add_cylinder("Can", 0.32, 0.32, 0.66, (0, 0, 0), (0, math.radians(24), 0), mat=dark, parent=r)
        add_cylinder("Core", 0.34, 0.34, 0.32, (0, 0, 0), (0, math.radians(24), 0), mat=lime, parent=r)
        for side in (-1, 1):
            add_box(f"Wing_{side}", (0.36, 0.10, 0.22), (side * 0.34, 0.0, 0.10), (0, side * math.radians(-22), side * math.radians(18)), mat=white, parent=r, bevel=0.02)

    builders = [build_medkit, build_overdrive, build_piercing, build_speed]
    for i, fn in enumerate(builders):
        clear_scene()
        scene, _ = setup_cycles_scene(res_x=cell, res_y=cell, samples=18, ortho_scale=1.75, cam_z_center=0.36)
        fn()
        bpy.context.view_layer.update()
        arr = render_frame_to_array(scene, tmp_path, outline_px=2)
        sheet[:, i * cell:(i + 1) * cell, :] = arr

    if os.path.exists(tmp_path):
        os.remove(tmp_path)
    out = os.path.join(ASSETS_DIR, "pickups.png")
    save_png_rgba(sheet, out)
    print(f"[OK] Saved {out} ({sheet.shape[1]}x{sheet.shape[0]})")


def main():
    os.makedirs(ASSETS_DIR, exist_ok=True)
    render_single(os.path.join(ASSETS_DIR, "prop_bollard.png"), 144, 144, 1.65, 0.45, build_bollard)
    render_single(os.path.join(ASSETS_DIR, "prop_crate.png"), 192, 192, 2.45, 0.54, build_crate)
    render_single(os.path.join(ASSETS_DIR, "prop_barrel.png"), 160, 160, 1.85, 0.56, build_barrel)
    render_single(os.path.join(ASSETS_DIR, "prop_table.png"), 192, 192, 2.15, 0.68, build_table)
    render_single(os.path.join(ASSETS_DIR, "prop_planter.png"), 192, 192, 2.25, 0.72, build_planter)
    render_single(os.path.join(ASSETS_DIR, "prop_velvet_h.png"), 256, 128, 3.45, 0.55, lambda: build_velvet(False))
    render_single(os.path.join(ASSETS_DIR, "prop_velvet_v.png"), 128, 256, 3.45, 0.55, lambda: build_velvet(True))
    render_single(os.path.join(ASSETS_DIR, "prop_van_h.png"), 384, 240, 4.95, 0.85, lambda: build_van(False))
    render_single(os.path.join(ASSETS_DIR, "prop_van_v.png"), 240, 384, 4.95, 0.85, lambda: build_van(True))
    render_pickups()


if __name__ == "__main__":
    main()
