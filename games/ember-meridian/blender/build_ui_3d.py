"""Build 3D Hangar Bay Pedestal GLB & Cycles-rendered 3D UI studio assets for Ember Meridian."""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Vector

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere, export_glb, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)

BASE_DIR = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SHIPS_DIR = os.path.join(BASE_DIR, "assets", "models", "ships")
STRUCT_DIR = os.path.join(BASE_DIR, "assets", "models", "structures")
UI_DIR = os.path.join(BASE_DIR, "assets", "ui")
UI_SHIPS_DIR = os.path.join(UI_DIR, "ships")


def build_hangar_bay_glb():
    """Sci-fi 3D Hangar Docking Platform rendered beneath the live rotating 3D ship turntable."""
    reset_scene()
    root = make_empty("HangarBay")
    deck = mat_hull("#0f172a", "MAT_Deck", metallic=0.85, roughness=0.28)
    trim = mat_hull("#334155", "MAT_Trim", metallic=0.82, roughness=0.32)
    cyan = mat_glow("#38bdf8", "MAT_CyanGlow", strength=4.2)
    amber = mat_glow("#f59e0b", "MAT_AmberGlow", strength=3.8)

    bm_d = bmesh.new()
    add_cone(bm_d, (0, 0, -1.15), (0, 0, -0.58), 2.85, 2.35, segments=8)
    add_ring(bm_d, (0, 0, -0.56), radius=2.32, thick=0.12, segments=24, sides=6)
    make_mesh_obj("HangarDeck", bm_d, deck, parent=root)

    bm_t = bmesh.new()
    for i in range(4):
        a = (i / 4) * TAU + math.pi / 4
        px, py = math.cos(a) * 2.45, math.sin(a) * 2.45
        add_box(bm_t, (px, py, -0.32), (0.34, 0.34, 0.72), bevel=0.04, rot_euler=(0, 0, a))
        add_box(bm_t, (px * 0.9, py * 0.9, 0.08), (0.14, 0.45, 0.12), bevel=0.02, rot_euler=(0, 0, a))
    make_mesh_obj("HangarPylons", bm_t, trim, parent=root)

    bm_r1 = bmesh.new()
    add_ring(bm_r1, (0, 0, -0.52), radius=1.95, thick=0.05, segments=32, sides=6)
    add_ring(bm_r1, (0, 0, -0.52), radius=1.25, thick=0.035, segments=24, sides=5)
    ring_inner = make_mesh_obj("HoloRingInner", bm_r1, cyan, parent=root)

    bm_r2 = bmesh.new()
    for i in range(4):
        a = (i / 4) * TAU + math.pi / 4
        add_sphere(bm_r2, (math.cos(a) * 2.45, math.sin(a) * 2.45, 0.12), (0.12, 0.12, 0.12), subdivisions=2)
    beacons = make_mesh_obj("PylonLights", bm_r2, amber, parent=root)

    for f, a, sc in [(1, 0.0, 0.96), (24, math.pi, 1.04), (48, TAU, 0.96)]:
        key_rot(ring_inner, f, (0, 0, a))
        key_scale(beacons, f, (sc, sc, sc))
    push_nla_action([ring_inner, beacons], "Idle")
    export_glb(os.path.join(STRUCT_DIR, "hangar_bay.glb"))


def _setup_cycles(width, height, samples=24, bg_rgb=(0.012, 0.022, 0.062)):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "PNG"
    scene.render.film_transparent = False

    world = bpy.data.worlds.new("SpaceUIWorld")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (*bg_rgb, 1.0)
        bg.inputs[1].default_value = 0.7


def _add_area_light(name, loc, target, energy, color, size=4.0):
    ld = bpy.data.lights.new(name=name, type="AREA")
    ld.energy = energy
    ld.color = color
    ld.size = size
    obj = bpy.data.objects.new(name, ld)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    direction = Vector(target) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    return obj


def _add_camera(loc, target, lens=42):
    cd = bpy.data.cameras.new("Cam")
    cd.lens = lens
    cam = bpy.data.objects.new("Cam", cd)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = loc
    direction = Vector(target) - Vector(loc)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    bpy.context.scene.camera = cam
    return cam


def render_ship_portraits():
    os.makedirs(UI_SHIPS_DIR, exist_ok=True)
    ships = ["phoenix", "liberator", "piranha", "vengeance", "bigboy", "hecate", "goliath", "citadel"]
    for sid in ships:
        glb_path = os.path.join(SHIPS_DIR, f"{sid}.glb")
        if not os.path.exists(glb_path):
            continue
        reset_scene()
        _setup_cycles(320, 180, samples=24, bg_rgb=(0.010, 0.020, 0.055))
        bpy.ops.import_scene.gltf(filepath=glb_path)

        # Glowing holographic pedestal ring under the ship
        bm_r = bmesh.new()
        add_ring(bm_r, (0, 0, -0.58), radius=2.15, thick=0.05, segments=36, sides=6)
        make_mesh_obj("StudioRing", bm_r, mat_glow("#38bdf8", "StudioRingGlow", strength=3.8))

        bm_p = bmesh.new()
        add_cone(bm_p, (0, 0, -0.88), (0, 0, -0.62), 2.55, 2.25, segments=8)
        make_mesh_obj("StudioDeck", bm_p, mat_hull("#0b1326", "StudioDeckMat", metallic=0.85, roughness=0.25))

        _add_area_light("Key", (4.5, 5.0, 4.8), (0, 0, 0), 340, (0.95, 0.98, 1.0), 3.6)
        _add_area_light("RimCyan", (-4.8, -4.0, 2.5), (0, 0, 0), 280, (0.22, 0.74, 0.97), 3.5)
        _add_area_light("RimGold", (3.2, -4.2, 1.8), (0, 0, 0), 170, (0.98, 0.75, 0.14), 2.5)
        # Heroic front-3/4 angle so nose, cockpit & full wings are completely visible!
        _add_camera((3.9, 4.4, 2.75), (0, 0, -0.15), lens=40)

        bpy.context.scene.render.filepath = os.path.join(UI_SHIPS_DIR, f"{sid}.png")
        bpy.ops.render.render(write_still=True)


def render_gate_machine_3d():
    os.makedirs(UI_DIR, exist_ok=True)
    reset_scene()
    _setup_cycles(520, 190, samples=16, bg_rgb=(0.014, 0.018, 0.055))

    gold = mat_hull("#eab308", "MatGold", metallic=0.92, roughness=0.22)
    steel = mat_hull("#1e293b", "MatSteel", metallic=0.85, roughness=0.28)
    cyan = mat_glow("#38bdf8", "MatCyan", strength=5.5)
    violet = mat_glow("#c084fc", "MatViolet", strength=5.0)
    amber = mat_glow("#facc15", "MatAmber", strength=6.0)

    # Outer sculpted Materializer frame + 3 gyroscopic energy rings + central vortex sphere
    bm_outer = bmesh.new()
    add_ring(bm_outer, (0, 0, 0), radius=2.35, thick=0.26, segments=32, sides=8, axis="Y")
    for i in range(8):
        a = (i / 8) * TAU
        add_box(bm_outer, (math.cos(a) * 2.55, 0, math.sin(a) * 2.55), (0.36, 0.52, 0.36), bevel=0.05, rot_euler=(0, a, 0))
    make_mesh_obj("GateFrame", bm_outer, steel)

    bm_g = bmesh.new()
    add_ring(bm_g, (0, 0, 0), radius=1.95, thick=0.11, segments=36, sides=6, axis="Y")
    make_mesh_obj("GoldRing", bm_g, gold)

    bm_c = bmesh.new()
    add_ring(bm_c, (0, 0, 0), radius=1.55, thick=0.08, segments=32, sides=6, axis="X")
    add_ring(bm_c, (0, 0, 0), radius=1.22, thick=0.06, segments=32, sides=6, axis="Z")
    make_mesh_obj("GyroCyan", bm_c, cyan)

    bm_v = bmesh.new()
    add_sphere(bm_v, (0, 0, 0), (0.62, 0.62, 0.62), subdivisions=3)
    make_mesh_obj("CoreVortex", bm_v, violet)

    # Side holographic wing conduits
    bm_s = bmesh.new()
    for sx in (-1, 1):
        add_box(bm_s, (sx * 4.4, 0.3, 0), (2.4, 0.28, 0.68), bevel=0.05)
        add_box(bm_s, (sx * 4.4, 0.1, 0), (2.2, 0.08, 0.14), bevel=0.02)
    make_mesh_obj("SideWings", bm_s, steel)

    bm_sb = bmesh.new()
    for sx in (-1, 1):
        add_cone(bm_sb, (sx * 2.8, 0, 0), (sx * 5.4, 0, 0), 0.09, 0.04, segments=8)
    make_mesh_obj("SideBeams", bm_sb, amber)

    _add_area_light("Key", (4.5, -6.5, 4.2), (0, 0, 0), 420, (0.95, 0.97, 1.0), 4.5)
    _add_area_light("Fill", (-4.5, -5.0, -2.0), (0, 0, 0), 260, (0.22, 0.74, 0.97), 4.2)
    _add_camera((0.0, -10.8, 1.25), (0, 0, 0), lens=36)

    bpy.context.scene.render.filepath = os.path.join(UI_DIR, "gate_machine_3d.png")
    bpy.ops.render.render(write_still=True)


def render_start_backdrop():
    os.makedirs(UI_DIR, exist_ok=True)
    reset_scene()
    _setup_cycles(640, 320, samples=16, bg_rgb=(0.01, 0.018, 0.052))

    # The flagship meets the Spinneret Empress in front of a jump gate
    cast = [
        (os.path.join(STRUCT_DIR, "portal.glb"), (-0.2, 5.4, 0.6), (1.45, 0.0, 0.15), 0.8),
        (os.path.join(SHIPS_DIR, "goliath.glb"), (-2.1, -0.6, -0.2), (0.35, 0.25, -0.85), 0.95),
        (os.path.join(SHIPS_DIR, "vengeance.glb"), (-3.6, 1.8, 0.7), (0.3, 0.3, -0.95), 0.6),
        (os.path.join(BASE_DIR, "assets", "models", "aliens", "emperor_kristallon.glb"), (2.3, 1.3, 0.1), (0.75, -0.1, 2.35), 0.8),
    ]
    for path, loc, rot, k in cast:
        before = set(bpy.data.objects)
        bpy.ops.import_scene.gltf(filepath=path)
        holder = bpy.data.objects.new("Cast", None)
        bpy.context.scene.collection.objects.link(holder)
        for obj in [o for o in bpy.data.objects if o not in before and o is not holder and o.parent is None]:
            obj.parent = holder
        holder.location, holder.rotation_euler, holder.scale = loc, rot, (k, k, k)

    # Glowing cosmic star ring behind
    bm_r = bmesh.new()
    add_ring(bm_r, (0, 5.2, -0.4), radius=4.8, thick=0.06, segments=48, sides=6, axis="Y")
    make_mesh_obj("VistaRing", bm_r, mat_glow("#38bdf8", "VistaGlow", strength=3.8))

    _add_area_light("Sun", (5.5, -5.5, 5.5), (0, 0, 0), 460, (0.95, 0.98, 1.0), 4.8)
    _add_area_light("CyanRim", (-5.5, 2.5, 2.0), (0, 0, 0), 360, (0.22, 0.74, 0.97), 4.5)
    _add_area_light("VioletBack", (0.0, 6.5, -2.0), (0, 0, 0), 280, (0.75, 0.42, 0.98), 4.0)
    _add_camera((0.0, -7.2, 2.2), (0.0, 0.6, 0.0), lens=36)

    bpy.context.scene.render.filepath = os.path.join(UI_DIR, "start_backdrop.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_hangar_bay_glb()
    render_ship_portraits()
    render_gate_machine_3d()
    render_start_backdrop()
    print("[blender] Built hangar_bay.glb + 8 ship studio portraits + 3D Gate Machine & Start backdrop!")
