"""Build high-detail Blender 5.3 GLB models + Cycles denoised UI portraits for:
- aegis.glb (Support Cruiser with dual medical-blue shield wings, armor ribs, emerald core & cowled engines)
- spearhead.glb (Sleek faceted stealth recon needle-ship with ECM dish, wing blades & nav lights)
- repair_pod.glb (Deployable 3D orbital Repair Buoy for Aegis [T] ability)
"""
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
VFX_DIR = os.path.join(BASE_DIR, "assets", "models", "vfx")
UI_SHIPS_DIR = os.path.join(BASE_DIR, "assets", "ui", "ships")


def _nav_lights(parent, x_off, y_off, z_off=0.14):
    bm_l = bmesh.new()
    add_sphere(bm_l, (-x_off, y_off, z_off), (0.06, 0.06, 0.06), subdivisions=2)
    make_mesh_obj("NavPort", bm_l, mat_glow("#ef4444", "MAT_NavRed", strength=2.6), parent=parent)
    bm_r = bmesh.new()
    add_sphere(bm_r, (x_off, y_off, z_off), (0.06, 0.06, 0.06), subdivisions=2)
    make_mesh_obj("NavStbd", bm_r, mat_glow("#22c55e", "MAT_NavGreen", strength=2.6), parent=parent)


def build_aegis(out_dir):
    reset_scene()
    root = make_empty("Aegis")
    hull = mat_hull("#dce4f0", "MAT_Primary", metallic=0.84, roughness=0.24)
    accent = mat_hull("#0ea5e9", "MAT_Accent", metallic=0.82, roughness=0.22)
    dark = mat_hull("#0f172a", "MAT_DarkMetal", metallic=0.82, roughness=0.34)
    cockpit = mat_glow("#38bdf8", "MAT_Cockpit", strength=2.4)
    heal_glow = mat_glow("#4ade80", "MAT_Heal", strength=3.4)
    thruster = mat_glow("#facc15", "MAT_Thruster", strength=3.4)

    bm_f = bmesh.new()
    add_box(bm_f, (0, 0.08, 0), (1.36, 2.34, 0.54), bevel=0.11)
    add_cone(bm_f, (0, 1.15, 0), (0, 2.18, 0), 0.58, 0.14, segments=12)
    add_box(bm_f, (0, -0.12, 0.28), (0.68, 1.48, 0.18), bevel=0.05)
    make_mesh_obj("Fuselage", bm_f, hull, parent=root)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.72, 0.24, 0.14), (0.24, 1.42, 0.14), bevel=0.03)
        add_cone(bm_d, (s * 0.72, 0.92, 0.14), (s * 0.72, 1.56, 0.14), 0.055, 0.018, segments=8)
    add_sphere(bm_d, (0, 0.56, 0.33), (0.44, 0.62, 0.19), subdivisions=2)
    make_mesh_obj("ArmorRibs", bm_d, dark, parent=root)

    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 1.18, -0.05, 0), (0.96, 1.62, 0.22), bevel=0.05, rot_euler=(0, 0, s * -0.18))
        add_box(bm_w, (s * 1.54, 0.15, 0.04), (0.24, 1.38, 0.26), bevel=0.04)
        add_cone(bm_w, (s * 1.54, 0.82, 0.04), (s * 1.58, 1.84, 0.04), 0.18, 0.035, segments=10)
        make_mesh_obj(f"Wing_{s}", bm_w, accent, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.58, 0.37), (0.34, 0.52, 0.18), subdivisions=3)
    make_mesh_obj("Cockpit", bm_c, cockpit, parent=root)

    bm_h = bmesh.new()
    add_ring(bm_h, (0, -0.35, 0.40), radius=0.44, thick=0.065, segments=24, sides=6)
    add_sphere(bm_h, (0, -0.35, 0.42), (0.19, 0.19, 0.19), subdivisions=2)
    heal_core = make_mesh_obj("HealCore", bm_h, heal_glow, parent=root)

    thrusters = []
    for idx, sx in enumerate((-0.44, 0.44)):
        bm_cw = bmesh.new()
        add_cone(bm_cw, (sx, -0.95, 0), (sx, -1.24, 0), 0.32, 0.26, segments=12)
        make_mesh_obj(f"Cowling_{idx}", bm_cw, dark, parent=root)
        bm_t = bmesh.new()
        add_cone(bm_t, (sx, -1.20, 0), (sx, -1.92, 0), 0.22, 0.03, segments=12)
        thrusters.append(make_mesh_obj(f"Thruster_{idx}", bm_t, thruster, parent=root))

    _nav_lights(root, 1.66, 0.15, 0.18)
    for f, a, sc in [(1, 0.0, 0.92), (24, math.pi, 1.16), (48, TAU, 0.92)]:
        key_rot(heal_core, f, (0, 0, a))
        for t in thrusters:
            key_scale(t, f, (1.0, sc, 1.0))
    push_nla_action([heal_core] + thrusters, "Idle")
    export_glb(os.path.join(out_dir, "aegis.glb"))


def build_spearhead(out_dir):
    reset_scene()
    root = make_empty("Spearhead")
    hull = mat_hull("#1e293b", "MAT_Primary", metallic=0.88, roughness=0.20)
    accent = mat_hull("#a855f7", "MAT_Accent", metallic=0.84, roughness=0.22)
    dark = mat_hull("#020617", "MAT_DarkMetal", metallic=0.84, roughness=0.30)
    cockpit = mat_glow("#c084fc", "MAT_Cockpit", strength=2.6)
    thruster = mat_glow("#22d3ee", "MAT_Thruster", strength=3.6)

    bm_f = bmesh.new()
    add_cone(bm_f, (0, -1.28, 0), (0, 2.48, 0), 0.52, 0.03, segments=12)
    add_box(bm_f, (0, -0.35, 0), (0.82, 1.72, 0.28), bevel=0.06)
    add_box(bm_f, (0, 0.25, 0.14), (0.18, 1.55, 0.12), bevel=0.03)
    make_mesh_obj("Fuselage", bm_f, hull, parent=root)

    bm_d = bmesh.new()
    for s in (-1, 1):
        add_box(bm_d, (s * 0.42, -0.20, 0.08), (0.16, 1.12, 0.12), bevel=0.025)
        add_cone(bm_d, (s * 0.42, 0.36, 0.08), (s * 0.42, 1.25, 0.08), 0.045, 0.014, segments=8)
    add_sphere(bm_d, (0, 0.44, 0.18), (0.27, 0.64, 0.14), subdivisions=2)
    make_mesh_obj("StealthFacets", bm_d, dark, parent=root)

    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.98, -0.54, 0), (1.22, 0.66, 0.11), bevel=0.03, rot_euler=(0, 0, s * -0.58))
        add_box(bm_w, (s * 1.40, -0.45, 0.03), (0.14, 0.95, 0.18), bevel=0.025)
        add_cone(bm_w, (s * 1.40, 0.02, 0.03), (s * 1.52, 0.96, 0.03), 0.10, 0.018, segments=8)
        make_mesh_obj(f"Wing_{s}", bm_w, accent, parent=root)

    bm_ant = bmesh.new()
    add_ring(bm_ant, (0, -0.45, 0.25), radius=0.36, thick=0.042, segments=24, sides=6)
    antenna = make_mesh_obj("JammerDish", bm_ant, cockpit, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.46, 0.21), (0.21, 0.56, 0.12), subdivisions=3)
    make_mesh_obj("Cockpit", bm_c, cockpit, parent=root)

    bm_cw = bmesh.new()
    add_cone(bm_cw, (0, -1.05, 0), (0, -1.34, 0), 0.34, 0.27, segments=12)
    make_mesh_obj("Cowling", bm_cw, dark, parent=root)

    bm_t = bmesh.new()
    add_cone(bm_t, (0, -1.30, 0), (0, -2.08, 0), 0.24, 0.03, segments=12)
    thr = make_mesh_obj("Thruster", bm_t, thruster, parent=root)

    _nav_lights(root, 1.50, -0.45, 0.13)
    for f, a, sc in [(1, 0.0, 0.88), (24, math.pi, 1.20), (48, TAU, 0.88)]:
        key_rot(antenna, f, (0, 0, a))
        key_scale(thr, f, (1.0, sc, 1.0))
    push_nla_action([antenna, thr], "Idle")
    export_glb(os.path.join(out_dir, "spearhead.glb"))


def build_repair_pod(out_dir):
    reset_scene()
    root = make_empty("RepairPod")
    metal = mat_hull("#e2e8f0", "MAT_Primary", metallic=0.84, roughness=0.24)
    heal = mat_glow("#4ade80", "MAT_Glow", strength=3.8)
    cyan = mat_glow("#38bdf8", "MAT_Cyan", strength=3.4)

    bm_b = bmesh.new()
    add_sphere(bm_b, (0, 0, 0), (0.65, 0.65, 0.9), subdivisions=3)
    add_box(bm_b, (0, 0, 0), (1.3, 0.28, 0.28), bevel=0.04)
    add_box(bm_b, (0, 0, 0), (0.28, 1.3, 0.28), bevel=0.04)
    body = make_mesh_obj("PodCore", bm_b, metal, parent=root)

    bm_r = bmesh.new()
    add_ring(bm_r, (0, 0, 0), radius=1.55, thick=0.08, segments=28, sides=6)
    ring1 = make_mesh_obj("HealRing1", bm_r, heal, parent=root)

    bm_r2 = bmesh.new()
    add_ring(bm_r2, (0, 0, 0), radius=1.15, thick=0.06, segments=24, sides=5, axis="X")
    ring2 = make_mesh_obj("HealRing2", bm_r2, cyan, parent=root)

    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(body, f, (0, 0, a * 0.5))
        key_rot(ring1, f, (0, 0, a))
        key_rot(ring2, f, (a, -a, 0))
    push_nla_action([body, ring1, ring2], "Idle")
    export_glb(os.path.join(out_dir, "repair_pod.glb"))


def render_portrait(ship_id):
    glb_path = os.path.join(SHIPS_DIR, f"{ship_id}.glb")
    if not os.path.exists(glb_path):
        return
    os.makedirs(UI_SHIPS_DIR, exist_ok=True)
    reset_scene()
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = 24
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.render.resolution_x = 320
    scene.render.resolution_y = 180
    scene.render.image_settings.file_format = "PNG"
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = 0.05

    world = bpy.data.worlds.new("Studio")
    scene.world = world
    if world.node_tree:
        bg = world.node_tree.nodes.get("Background")
        if bg:
            bg.inputs[0].default_value = (0.010, 0.020, 0.055, 1.0)
            bg.inputs[1].default_value = 0.7

    bpy.ops.import_scene.gltf(filepath=glb_path)

    bm_r = bmesh.new()
    add_ring(bm_r, (0, 0, -0.58), radius=2.15, thick=0.05, segments=36, sides=6)
    make_mesh_obj("StudioRing", bm_r, mat_glow("#38bdf8", "StudioRingGlow", strength=3.4))

    bm_p = bmesh.new()
    add_cone(bm_p, (0, 0, -0.88), (0, 0, -0.62), 2.55, 2.25, segments=12)
    make_mesh_obj("StudioDeck", bm_p, mat_hull("#0b1326", "StudioDeckMat", metallic=0.85, roughness=0.25))

    def add_light(name, loc, energy, color):
        ld = bpy.data.lights.new(name=name, type="AREA")
        ld.energy = energy
        ld.color = color
        ld.size = 3.5
        obj = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(obj)
        obj.location = loc
        obj.rotation_euler = (Vector((0, 0, 0)) - Vector(loc)).to_track_quat("-Z", "Y").to_euler()

    add_light("Key", (4.5, 5.0, 4.8), 340, (0.95, 0.98, 1.0))
    add_light("RimCyan", (-4.8, -4.0, 2.5), 280, (0.22, 0.74, 0.97))
    add_light("RimGold", (3.2, -4.2, 1.8), 170, (0.98, 0.75, 0.14))

    cd = bpy.data.cameras.new("Cam")
    cd.lens = 40
    cam = bpy.data.objects.new("Cam", cd)
    scene.collection.objects.link(cam)
    cam.location = (3.9, 4.4, 2.75)
    cam.rotation_euler = (Vector((0, 0, -0.15)) - Vector(cam.location)).to_track_quat("-Z", "Y").to_euler()
    scene.camera = cam

    scene.render.filepath = os.path.join(UI_SHIPS_DIR, f"{ship_id}.png")
    bpy.ops.render.render(write_still=True)


if __name__ == "__main__":
    build_aegis(SHIPS_DIR)
    build_spearhead(SHIPS_DIR)
    build_repair_pod(VFX_DIR)
    for sid in ["phoenix", "liberator", "piranha", "vengeance", "bigboy", "hecate", "goliath", "citadel", "aegis", "spearhead"]:
        render_portrait(sid)
    print("[blender] Built restyled aegis/spearhead/repair_pod + re-rendered all 10 ship portraits!")
