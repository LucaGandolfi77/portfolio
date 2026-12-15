"""Build and render 3D urban plaza props, glowing pickups, and PWA app icons in Blender."""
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
    add_sphere, add_box, add_cylinder, add_capsule, add_glasses,
    render_frame_to_array, save_png_rgba, load_png_rgba
)

ASSETS_DIR = os.path.join(SCRIPT_DIR, "..", "assets")
ICONS_DIR = os.path.join(SCRIPT_DIR, "..", "icons")


def render_single(out_path, res_x, res_y, ortho_scale, cam_z, build_fn, outline_px=2, samples=16):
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
    conc = make_mat("Conc", (0.62, 0.64, 0.68), roughness=0.72)
    yellow = make_mat("HazardYel", (0.98, 0.78, 0.08), roughness=0.35, emission=(0.8, 0.6, 0.02), emission_strength=0.15)
    dark = make_mat("HazardBlk", (0.08, 0.09, 0.12), roughness=0.45)
    steel = make_mat("SteelCap", (0.78, 0.82, 0.88), roughness=0.22, metallic=0.92)

    add_cylinder("BasePlate", 0.34, 0.32, 0.10, (0, 0, 0.05), mat=dark, parent=root)
    add_cylinder("Body", 0.25, 0.23, 0.88, (0, 0, 0.50), mat=conc, parent=root)
    add_cylinder("StripeY1", 0.246, 0.242, 0.16, (0, 0, 0.66), mat=yellow, parent=root)
    add_cylinder("StripeB1", 0.248, 0.246, 0.10, (0, 0, 0.52), mat=dark, parent=root)
    add_sphere("Cap", 0.232, (1, 1, 0.55), (0, 0, 0.94), mat=steel, parent=root)


def build_crate():
    root = make_empty("Crate")
    wood1 = make_mat("CrateWood", (0.66, 0.42, 0.19), roughness=0.62)
    wood2 = make_mat("CrateFrame", (0.48, 0.28, 0.12), roughness=0.58)
    iron = make_mat("CrateIron", (0.18, 0.20, 0.25), roughness=0.35, metallic=0.82)

    # Core wooden box
    add_box("Core", (1.28, 1.28, 1.05), (0, 0, 0.53), mat=wood1, parent=root, bevel=0.03)
    # Recessed slats / raised outer border ribs
    rib_w = 0.14
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(f"Post_{sx}_{sy}", (rib_w, rib_w, 1.12), (sx * 0.60, sy * 0.60, 0.56), mat=wood2, parent=root, bevel=0.02)
            # Metal corner brackets on top
            add_box(f"Brk_{sx}_{sy}", (0.18, 0.18, 0.07), (sx * 0.60, sy * 0.60, 1.10), mat=iron, parent=root, bevel=0.01)
    # Top frame rails & diagonal brace
    for s in (-1, 1):
        add_box(f"TopRailX_{s}", (1.32, 0.14, 0.09), (0, s * 0.60, 1.08), mat=wood2, parent=root, bevel=0.015)
        add_box(f"TopRailY_{s}", (0.14, 1.32, 0.09), (s * 0.60, 0, 1.08), mat=wood2, parent=root, bevel=0.015)
        add_box(f"FrontRail_{s}", (1.32, 0.12, 0.14), (0, -0.62, 0.10 if s < 0 else 0.98), mat=wood2, parent=root, bevel=0.015)
    add_box("TopDiag", (1.42, 0.14, 0.08), (0, 0, 1.07), (0, 0, math.radians(45)), mat=wood2, parent=root, bevel=0.015)
    add_box("FrontDiag", (1.36, 0.10, 0.12), (0, -0.63, 0.54), (0, math.radians(36), 0), mat=wood2, parent=root, bevel=0.015)


def build_velvet(vertical=False):
    root = make_empty("VelvetBarrier")
    if vertical:
        root.rotation_euler = (0, 0, math.pi / 2)
    gold = make_mat("StanchionGold", (0.96, 0.76, 0.22), roughness=0.18, metallic=0.95)
    velvet = make_mat("VelvetRed", (0.78, 0.06, 0.12), roughness=0.68)
    dark = make_mat("StanchionBase", (0.14, 0.12, 0.10), roughness=0.35, metallic=0.65)

    for side in (-1, 1):
        px = side * 1.15
        add_cylinder(f"Base_{side}", 0.28, 0.22, 0.10, (px, 0, 0.05), mat=gold, parent=root)
        add_cylinder(f"BaseRim_{side}", 0.30, 0.30, 0.04, (px, 0, 0.02), mat=dark, parent=root)
        add_cylinder(f"Pole_{side}", 0.065, 0.065, 1.02, (px, 0, 0.56), mat=gold, parent=root)
        add_sphere(f"Finial_{side}", 0.115, (1, 1, 1.05), (px, 0, 1.12), mat=gold, parent=root)

    # Sagging plush crimson velvet rope made of smooth linked capsules along a catenary curve
    segs = 11
    for i in range(segs):
        t0 = -1.0 + 2.0 * (i / segs)
        t1 = -1.0 + 2.0 * ((i + 1) / segs)
        tm = 0.5 * (t0 + t1)
        x0, x1 = t0 * 1.08, t1 * 1.08
        z0 = 0.96 - 0.34 * (1.0 - t0 * t0)
        z1 = 0.96 - 0.34 * (1.0 - t1 * t1)
        xm = 0.5 * (x0 + x1)
        zm = 0.5 * (z0 + z1)
        dx, dz = x1 - x0, z1 - z0
        seg_len = math.hypot(dx, dz)
        pitch = math.atan2(dz, dx)
        add_capsule(f"Rope_{i}", 0.062, seg_len, (xm, 0, zm), (0, math.pi / 2 - pitch, 0), mat=velvet, parent=root, segs=12)


def build_van(vertical=False):
    root = make_empty("ClubVan")
    if vertical:
        root.rotation_euler = (0, 0, -math.pi / 2)

    body_mat = make_mat("VanBody", (0.14, 0.17, 0.24), roughness=0.28, metallic=0.45, coat=0.7)
    roof_mat = make_mat("VanRoof", (0.19, 0.23, 0.31), roughness=0.32, metallic=0.35)
    stripe_mat = make_mat("VanStripe", (0.96, 0.72, 0.14), roughness=0.30, emission=(0.8, 0.55, 0.05), emission_strength=0.15)
    glass_mat = make_mat("VanGlass", (0.06, 0.14, 0.24), roughness=0.06, metallic=0.5, specular=1.0, emission=(0.08, 0.22, 0.36), emission_strength=0.25, coat=1.0)
    tire_mat = make_mat("VanTire", (0.06, 0.06, 0.08), roughness=0.72)
    head_mat = make_mat("VanHeadlight", (1.0, 0.96, 0.78), roughness=0.1, emission=(1.0, 0.94, 0.70), emission_strength=2.4)
    tail_mat = make_mat("VanTaillight", (0.95, 0.12, 0.15), roughness=0.1, emission=(0.95, 0.10, 0.12), emission_strength=1.8)
    bumper_mat = make_mat("VanBumper", (0.08, 0.09, 0.11), roughness=0.45, metallic=0.4)

    # Main van cabin along X (front is +X, rear is -X)
    add_box("BodyLower", (3.50, 1.72, 0.78), (0.0, 0, 0.62), mat=body_mat, parent=root, bevel=0.10)
    add_box("BodyUpper", (2.82, 1.62, 0.72), (-0.28, 0, 1.24), mat=body_mat, parent=root, bevel=0.12)
    add_box("Hood", (0.86, 1.60, 0.34), (1.36, 0, 0.92), (0, math.radians(10), 0), mat=body_mat, parent=root, bevel=0.09)
    # Roof panel & luggage/security bars
    add_box("RoofPanel", (2.52, 1.44, 0.09), (-0.30, 0, 1.61), mat=roof_mat, parent=root, bevel=0.04)
    for rx in (-1.2, -0.35, 0.5):
        add_box(f"Rack_{rx}", (0.10, 1.38, 0.08), (rx, 0, 1.70), mat=bumper_mat, parent=root, bevel=0.02)
    # Gold VIP security side accent stripes
    for sy in (-1, 1):
        add_box(f"Stripe_{sy}", (3.25, 0.04, 0.12), (-0.05, sy * 0.865, 0.72), mat=stripe_mat, parent=root, bevel=0.01)
    # Windshield & rear/side tinted windows
    add_box("Windshield", (0.28, 1.46, 0.54), (1.08, 0, 1.24), (0, math.radians(-28), 0), mat=glass_mat, parent=root, bevel=0.03)
    for sy in (-1, 1):
        add_box(f"SideWin_{sy}", (0.82, 0.06, 0.44), (0.48, sy * 0.81, 1.26), mat=glass_mat, parent=root, bevel=0.02)
        add_box(f"Mirror_{sy}", (0.12, 0.22, 0.16), (1.12, sy * 0.94, 1.06), mat=bumper_mat, parent=root, bevel=0.03)
    # Bumpers & lights
    add_box("FrontBumper", (0.22, 1.78, 0.24), (1.76, 0, 0.36), mat=bumper_mat, parent=root, bevel=0.05)
    add_box("RearBumper", (0.22, 1.78, 0.24), (-1.76, 0, 0.36), mat=bumper_mat, parent=root, bevel=0.05)
    for sy in (-1, 1):
        add_box(f"Head_{sy}", (0.08, 0.30, 0.18), (1.76, sy * 0.56, 0.72), mat=head_mat, parent=root, bevel=0.02)
        add_box(f"Tail_{sy}", (0.08, 0.24, 0.26), (-1.75, sy * 0.62, 0.78), mat=tail_mat, parent=root, bevel=0.02)
    # Wheels
    for wx in (-1.05, 1.08):
        for sy in (-1, 1):
            add_cylinder(f"Wheel_{wx}_{sy}", 0.34, 0.34, 0.24, (wx, sy * 0.82, 0.34), (math.pi / 2, 0, 0), mat=tire_mat, parent=root)


def render_pickups():
    """Render 4 glowing 3D pickups into a single 384x96 sprite sheet."""
    cell = 96
    sheet = np.zeros((cell, cell * 4, 4), dtype=np.float32)
    tmp_path = os.path.join(tempfile.gettempdir(), f"agy_pick_{os.getpid()}.png")

    def build_medkit():
        white = make_mat("MedWhite", (0.96, 0.98, 1.0), roughness=0.25)
        red = make_mat("MedRed", (0.98, 0.14, 0.18), roughness=0.22, emission=(1.0, 0.16, 0.20), emission_strength=1.1)
        metal = make_mat("MedHandle", (0.35, 0.38, 0.45), roughness=0.3, metallic=0.8)
        r = make_empty("Med", (0, 0, 0.35), (0, 0, math.radians(-18)))
        add_box("Box", (0.92, 0.72, 0.48), (0, 0, 0), mat=white, parent=r, bevel=0.08)
        add_box("CrossA", (0.50, 0.18, 0.08), (0, 0, 0.25), mat=red, parent=r, bevel=0.02)
        add_box("CrossB", (0.18, 0.50, 0.08), (0, 0, 0.25), mat=red, parent=r, bevel=0.02)
        add_box("Handle", (0.32, 0.08, 0.10), (0, 0.38, 0.06), mat=metal, parent=r, bevel=0.02)

    def build_overdrive():
        dark = make_mat("OdDark", (0.14, 0.12, 0.16), roughness=0.35, metallic=0.5)
        amber = make_mat("OdAmber", (1.0, 0.62, 0.08), roughness=0.18, metallic=0.3, emission=(1.0, 0.55, 0.05), emission_strength=1.6)
        r = make_empty("OD", (0, 0, 0.38), (0, 0, math.radians(15)))
        add_box("AmmoBox", (0.86, 0.64, 0.50), (0, 0, 0), mat=dark, parent=r, bevel=0.07)
        # Glowing lightning bolt emblem on top
        add_box("Bolt1", (0.16, 0.34, 0.09), (-0.06, 0.08, 0.27), (0, 0, math.radians(-26)), mat=amber, parent=r, bevel=0.015)
        add_box("Bolt2", (0.16, 0.34, 0.09), (0.06, -0.08, 0.27), (0, 0, math.radians(-26)), mat=amber, parent=r, bevel=0.015)
        add_box("Rim", (0.90, 0.68, 0.10), (0, 0, 0.16), mat=amber, parent=r, bevel=0.02)

    def build_piercing():
        steel = make_mat("ApSteel", (0.20, 0.25, 0.34), roughness=0.22, metallic=0.92)
        cyan = make_mat("ApCyan", (0.10, 0.88, 1.0), roughness=0.15, emission=(0.12, 0.88, 1.0), emission_strength=1.8)
        r = make_empty("AP", (0, 0, 0.38), (0, 0, math.radians(-22)))
        for idx, ox in enumerate((-0.24, 0.0, 0.24)):
            add_cylinder(f"Shell_{idx}", 0.10, 0.10, 0.44, (ox, 0.08, 0.0), (math.pi / 2, 0, 0), mat=steel, parent=r)
            add_cylinder(f"Tip_{idx}", 0.10, 0.015, 0.30, (ox, -0.28, 0.0), (math.pi / 2, 0, 0), mat=cyan, parent=r)
        add_box("Clip", (0.72, 0.18, 0.12), (0, 0.20, 0), mat=cyan, parent=r, bevel=0.03)

    def build_speed():
        lime = make_mat("SpLime", (0.22, 0.98, 0.42), roughness=0.20, emission=(0.18, 0.95, 0.38), emission_strength=1.5)
        white = make_mat("SpWhite", (0.95, 0.98, 1.0), roughness=0.28)
        dark = make_mat("SpDark", (0.10, 0.16, 0.14), roughness=0.35)
        r = make_empty("SPD", (0, 0, 0.36), (0, 0, math.radians(18)))
        add_cylinder("Can", 0.32, 0.32, 0.66, (0, 0, 0), (0, math.radians(24), 0), mat=dark, parent=r)
        add_cylinder("Core", 0.34, 0.34, 0.32, (0, 0, 0), (0, math.radians(24), 0), mat=lime, parent=r)
        # Dual chevrons / wings
        for side in (-1, 1):
            add_box(f"Wing_{side}", (0.36, 0.10, 0.22), (side * 0.34, 0.0, 0.10), (0, side * math.radians(-22), side * math.radians(18)), mat=white, parent=r, bevel=0.02)

    builders = [build_medkit, build_overdrive, build_piercing, build_speed]
    for i, fn in enumerate(builders):
        clear_scene()
        scene, _ = setup_cycles_scene(res_x=cell, res_y=cell, samples=14, ortho_scale=1.75, cam_z_center=0.36)
        fn()
        bpy.context.view_layer.update()
        arr = render_frame_to_array(scene, tmp_path, outline_px=2)
        sheet[:, i * cell:(i + 1) * cell, :] = arr

    if os.path.exists(tmp_path):
        os.remove(tmp_path)
    out = os.path.join(ASSETS_DIR, "pickups.png")
    save_png_rgba(sheet, out)
    print(f"[OK] Saved {out} ({sheet.shape[1]}x{sheet.shape[0]})")


def render_pwa_icons():
    """Render vibrant 3D Blender PWA app icons (512x512, 192x192, and maskable 512x512)."""
    os.makedirs(ICONS_DIR, exist_ok=True)
    for filename, res, ortho_s, maskable in [
        ("icon-512.png", 512, 2.75, False),
        ("icon-192.png", 192, 2.75, False),
        ("icon-maskable-512.png", 512, 3.35, True),
    ]:
        clear_scene()
        scene = bpy.context.scene
        scene.render.engine = 'CYCLES'
        scene.cycles.device = 'CPU'
        scene.cycles.samples = 24
        scene.cycles.use_denoising = True
        scene.render.resolution_x = res
        scene.render.resolution_y = res
        scene.render.film_transparent = False
        scene.render.image_settings.file_format = 'PNG'
        scene.render.image_settings.color_mode = 'RGBA'
        scene.view_settings.view_transform = 'Standard'
        scene.view_settings.look = 'Medium High Contrast'

        # Rich deep arcade midnight gradient backdrop
        world = bpy.data.worlds.new("IconWorld")
        scene.world = world
        world.use_nodes = True
        bg = world.node_tree.nodes.get("Background")
        bg.inputs["Color"].default_value = (0.05, 0.07, 0.14, 1.0)
        bg.inputs["Strength"].default_value = 1.0

        cam_data = bpy.data.cameras.new("IconCam")
        cam_data.type = 'ORTHO'
        cam_data.ortho_scale = ortho_s
        cam_obj = bpy.data.objects.new("IconCam", cam_data)
        scene.collection.objects.link(cam_obj)
        scene.camera = cam_obj
        cam_obj.location = (0, -8.0, 0.55)
        cam_obj.rotation_euler = (math.radians(88), 0, 0)

        # Dramatic arcade rim + key lights
        key = bpy.data.lights.new("IKey", type='AREA')
        key.energy = 260.0
        key.size = 4.0
        key.color = (1.0, 0.92, 0.78)
        ko = bpy.data.objects.new("IKey", key)
        scene.collection.objects.link(ko)
        ko.location = (-3.0, -5.0, 4.0)
        ko.rotation_euler = (math.radians(52), 0, math.radians(-30))

        rim = bpy.data.lights.new("IRim", type='AREA')
        rim.energy = 220.0
        rim.size = 3.5
        rim.color = (0.15, 0.80, 1.0)
        ro = bpy.data.objects.new("IRim", rim)
        scene.collection.objects.link(ro)
        ro.location = (3.5, -2.5, 3.0)
        ro.rotation_euler = (math.radians(60), 0, math.radians(48))

        # Glowing arcade badge disc behind emblem (clean dark inner disc, vibrant neon rings)
        badge_bg = make_mat("BadgeBG", (0.08, 0.11, 0.22), roughness=0.55)
        badge_ring = make_mat("BadgeRing", (1.0, 0.42, 0.12), roughness=0.25, emission=(1.0, 0.36, 0.08), emission_strength=1.5)
        cyan_ring = make_mat("CyanRing", (0.10, 0.85, 1.0), roughness=0.2, emission=(0.10, 0.85, 1.0), emission_strength=1.3)
        add_cylinder("RingOuter", 1.14, 1.14, 0.08, (0, 0.82, 0.55), (math.pi / 2, 0, 0), mat=badge_ring, segs=64)
        add_cylinder("RingInner", 1.03, 1.03, 0.09, (0, 0.78, 0.55), (math.pi / 2, 0, 0), mat=cyan_ring, segs=64)
        add_cylinder("Disc", 0.96, 0.96, 0.10, (0, 0.72, 0.55), (math.pi / 2, 0, 0), mat=badge_bg, segs=64)

        # Iconic Bouncer Head with bold glowing Sunglasses + Stylized AK-47 across front!
        emblem = make_empty("Emblem", (0, 0, 0.58))
        skin = make_mat("IconSkin", (0.88, 0.66, 0.48), roughness=0.45)
        suit = make_mat("IconSuit", (0.06, 0.07, 0.10), roughness=0.45)
        white = make_mat("IconWhite", (0.96, 0.97, 1.0), roughness=0.35)
        gold = make_mat("IconGold", (0.98, 0.76, 0.18), roughness=0.18, metallic=0.95)
        hair = make_mat("IconHair", (0.04, 0.04, 0.06), roughness=0.4)
        wood = make_mat("IconWood", (0.64, 0.28, 0.09), roughness=0.4)
        gunmetal = make_mat("IconGun", (0.14, 0.16, 0.22), roughness=0.22, metallic=0.92)

        # Broad bouncer shoulders & tie (smooth sculpted)
        add_sphere("Shoulders", 0.54, (1.18, 0.55, 0.62), (0, 0.22, -0.34), mat=suit, parent=emblem)
        add_box("Shirt", (0.24, 0.08, 0.40), (0, -0.05, -0.26), mat=white, parent=emblem, bevel=0.015)
        add_box("Tie", (0.08, 0.06, 0.34), (0, -0.09, -0.30), mat=suit, parent=emblem, bevel=0.01)
        # Bouncer head + iconic mirrored sunglasses
        h_node = make_empty("Head", (0, 0.10, 0.24), parent=emblem)
        add_sphere("Skull", 0.34, (0.96, 0.96, 1.06), (0, 0, 0.04), mat=skin, parent=h_node)
        add_box("Jaw", (0.44, 0.38, 0.24), (0, -0.04, -0.08), mat=skin, parent=h_node, bevel=0.05)
        add_sphere("Hair", 0.35, (1.02, 1.04, 0.62), (0, 0.04, 0.20), mat=hair, parent=h_node)
        add_glasses(h_node, head_radius=0.34, style="boss",
                    frame_color=(0.98, 0.78, 0.18),
                    lens_color=(0.04, 0.06, 0.14),
                    lens_emission=(0.15, 0.68, 1.0), lens_emit_str=0.85,
                    glint_color=(1.0, 0.98, 0.90), z_offset=0.08, scale_mul=1.55)

        # Centered diagonal stylized AK-47 foreground hero weapon!
        gun = make_empty("HeroAK", (-0.18, -0.46, -0.30), (0, math.radians(-16), math.pi / 2), parent=emblem)
        gun.scale = (0.78, 0.78, 0.78)
        add_box("Rec", (0.14, 0.66, 0.19), (0, 0, 0), mat=gunmetal, parent=gun, bevel=0.02)
        add_box("Stk", (0.11, 0.48, 0.18), (0, 0.52, -0.04), (math.radians(8), 0, 0), mat=wood, parent=gun, bevel=0.025)
        add_box("Hgd", (0.13, 0.42, 0.14), (0, -0.50, 0.0), mat=wood, parent=gun, bevel=0.025)
        add_cylinder("Brl", 0.04, 0.036, 0.72, (0, -0.98, 0.02), (math.pi / 2, 0, 0), mat=gunmetal, parent=gun)
        add_box("Sight", (0.05, 0.07, 0.16), (0, -1.22, 0.10), mat=gunmetal, parent=gun, bevel=0.01)
        add_box("Mag1", (0.10, 0.16, 0.28), (0, -0.22, -0.20), (math.radians(16), 0, 0), mat=gold, parent=gun, bevel=0.018)
        add_box("Mag2", (0.10, 0.15, 0.26), (0, -0.32, -0.42), (math.radians(34), 0, 0), mat=gold, parent=gun, bevel=0.018)
        add_box("Grip", (0.10, 0.12, 0.28), (0, 0.20, -0.22), (math.radians(-22), 0, 0), mat=wood, parent=gun, bevel=0.02)

        out_path = os.path.join(ICONS_DIR, filename)
        scene.render.filepath = out_path
        bpy.ops.render.render(write_still=True)
        print(f"[OK] Saved icon {out_path} ({res}x{res}, maskable={maskable})")


def main():
    os.makedirs(ASSETS_DIR, exist_ok=True)
    render_single(os.path.join(ASSETS_DIR, "prop_bollard.png"), 96, 96, 1.65, 0.45, build_bollard)
    render_single(os.path.join(ASSETS_DIR, "prop_crate.png"), 128, 128, 2.45, 0.52, build_crate)
    render_single(os.path.join(ASSETS_DIR, "prop_velvet_h.png"), 192, 96, 3.45, 0.55, lambda: build_velvet(False))
    render_single(os.path.join(ASSETS_DIR, "prop_velvet_v.png"), 96, 192, 3.45, 0.55, lambda: build_velvet(True))
    render_single(os.path.join(ASSETS_DIR, "prop_van_h.png"), 256, 160, 4.95, 0.85, lambda: build_van(False))
    render_single(os.path.join(ASSETS_DIR, "prop_van_v.png"), 160, 256, 4.95, 0.85, lambda: build_van(True))
    render_pickups()
    render_pwa_icons()


if __name__ == "__main__":
    main()
