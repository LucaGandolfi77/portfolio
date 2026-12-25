"""Build Blender 5.3 GLB models + Cycles denoised UI portraits for:
- aegis.glb (Support Cruiser with dual medical-blue shield wings)
- spearhead.glb (Sleek stealth recon needle-ship with jammer fins)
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


def build_aegis(out_dir):
    reset_scene()
    root = make_empty("Aegis")
    hull = mat_hull("#cbd5e1", "MAT_Primary", metallic=0.8, roughness=0.28)
    accent = mat_hull("#0ea5e9", "MAT_Accent", metallic=0.72, roughness=0.28)
    cockpit = mat_glow("#38bdf8", "MAT_Cockpit", strength=3.6)
    heal_glow = mat_glow("#4ade80", "MAT_Heal", strength=4.8)
    thruster = mat_glow("#facc15", "MAT_Thruster", strength=4.6)

    # Broad armored support fuselage (nose +Y)
    bm_f = bmesh.new()
    add_box(bm_f, (0, 0.1, 0), (1.35, 2.3, 0.56), bevel=0.1)
    add_cone(bm_f, (0, 1.15, 0), (0, 2.05, 0), 0.58, 0.16, segments=6)
    make_mesh_obj("Fuselage", bm_f, hull, parent=root)

    # Curved shield-wing nacelles with forward medical emitter prongs
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 1.15, -0.05, 0), (0.92, 1.55, 0.24), bevel=0.05, rot_euler=(0, 0, s * -0.18))
        add_cone(bm_w, (s * 1.48, 0.45, 0), (s * 1.55, 1.72, 0), 0.22, 0.06, segments=6)
        make_mesh_obj(f"Wing_{s}", bm_w, accent, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.55, 0.34), (0.38, 0.56, 0.22), subdivisions=2)
    make_mesh_obj("Cockpit", bm_c, cockpit, parent=root)

    # Glowing emerald repair core ring on dorsal deck
    bm_h = bmesh.new()
    add_ring(bm_h, (0, -0.35, 0.34), radius=0.45, thick=0.07, segments=20, sides=6)
    add_sphere(bm_h, (0, -0.35, 0.36), (0.2, 0.2, 0.2), subdivisions=2)
    heal_core = make_mesh_obj("HealCore", bm_h, heal_glow, parent=root)

    thrusters = []
    for sx in (-0.42, 0.42):
        bm_t = bmesh.new()
        add_cone(bm_t, (sx, -1.1, 0), (sx, -1.9, 0), 0.24, 0.04, segments=8)
        thrusters.append(make_mesh_obj("Thruster", bm_t, thruster, parent=root))

    for f, a, sc in [(1, 0.0, 0.92), (24, math.pi, 1.18), (48, TAU, 0.92)]:
        key_rot(heal_core, f, (0, 0, a))
        for t in thrusters:
            key_scale(t, f, (1.0, sc, 1.0))
    push_nla_action([heal_core] + thrusters, "Idle")
    export_glb(os.path.join(out_dir, "aegis.glb"))


def build_spearhead(out_dir):
    reset_scene()
    root = make_empty("Spearhead")
    hull = mat_hull("#1e293b", "MAT_Primary", metallic=0.86, roughness=0.22)
    accent = mat_hull("#a855f7", "MAT_Accent", metallic=0.78, roughness=0.26)
    cockpit = mat_glow("#c084fc", "MAT_Cockpit", strength=4.2)
    thruster = mat_glow("#22d3ee", "MAT_Thruster", strength=5.0)

    # Razor-thin elongated recon needle fuselage
    bm_f = bmesh.new()
    add_cone(bm_f, (0, -1.25, 0), (0, 2.35, 0), 0.52, 0.04, segments=6)
    add_box(bm_f, (0, -0.35, 0), (0.78, 1.65, 0.28), bevel=0.06)
    make_mesh_obj("Fuselage", bm_f, hull, parent=root)

    # Swept stealth blades + dorsal ECM jammer antenna
    for s in (-1, 1):
        bm_w = bmesh.new()
        add_box(bm_w, (s * 0.95, -0.52, 0), (1.15, 0.65, 0.12), bevel=0.03, rot_euler=(0, 0, s * -0.58))
        add_cone(bm_w, (s * 1.25, -0.25, 0), (s * 1.55, 0.85, 0), 0.12, 0.02, segments=5)
        make_mesh_obj(f"Wing_{s}", bm_w, accent, parent=root)

    bm_ant = bmesh.new()
    add_ring(bm_ant, (0, -0.45, 0.24), radius=0.35, thick=0.045, segments=18, sides=5)
    antenna = make_mesh_obj("JammerDish", bm_ant, cockpit, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.45, 0.19), (0.22, 0.58, 0.14), subdivisions=2)
    make_mesh_obj("Cockpit", bm_c, cockpit, parent=root)

    bm_t = bmesh.new()
    add_cone(bm_t, (0, -1.2, 0), (0, -2.05, 0), 0.26, 0.03, segments=8)
    thr = make_mesh_obj("Thruster", bm_t, thruster, parent=root)

    for f, a, sc in [(1, 0.0, 0.88), (24, math.pi, 1.22), (48, TAU, 0.88)]:
        key_rot(antenna, f, (0, 0, a))
        key_scale(thr, f, (1.0, sc, 1.0))
    push_nla_action([antenna, thr], "Idle")
    export_glb(os.path.join(out_dir, "spearhead.glb"))


def build_repair_pod(out_dir):
    reset_scene()
    root = make_empty("RepairPod")
    metal = mat_hull("#e2e8f0", "MAT_Primary", metallic=0.82, roughness=0.25)
    heal = mat_glow("#4ade80", "MAT_Glow", strength=5.2)
    cyan = mat_glow("#38bdf8", "MAT_Cyan", strength=4.2)

    bm_b = bmesh.new()
    add_sphere(bm_b, (0, 0, 0), (0.65, 0.65, 0.9), subdivisions=2)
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

    world = bpy.data.worlds.new("Studio")
    scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs[0].default_value = (0.010, 0.020, 0.055, 1.0)
        bg.inputs[1].default_value = 0.7

    bpy.ops.import_scene.gltf(filepath=glb_path)

    bm_r = bmesh.new()
    add_ring(bm_r, (0, 0, -0.58), radius=2.15, thick=0.05, segments=36, sides=6)
    make_mesh_obj("StudioRing", bm_r, mat_glow("#38bdf8", "StudioRingGlow", strength=3.8))

    bm_p = bmesh.new()
    add_cone(bm_p, (0, 0, -0.88), (0, 0, -0.62), 2.55, 2.25, segments=8)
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
    # aegis and spearhead hulls now come from build_fleet.py
    build_repair_pod(VFX_DIR)
    render_portrait("aegis")
    render_portrait("spearhead")
    print("[blender] Built aegis.glb, spearhead.glb, repair_pod.glb + Cycles denoised portraits!")
