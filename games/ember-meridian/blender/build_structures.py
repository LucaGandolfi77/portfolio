"""Build animated Jump Gate portal, Faction Station, and Black Hole .glb models."""
import math
import os
import bmesh
import bpy
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere,
    export_glb, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)


def build_portal(out_dir):
    reset_scene()
    root = make_empty("Portal")
    metal = mat_hull("#475569", "PortalMetal", metallic=0.8, roughness=0.3)
    cyan = mat_glow("#38bdf8", "PortalCyan", strength=4.2)
    violet = mat_glow("#a855f7", "PortalViolet", strength=3.4)

    bm_outer = bmesh.new()
    add_ring(bm_outer, (0, 0, 0), radius=2.3, thick=0.18, segments=24, sides=6)
    for i in range(4):
        a = (i / 4) * TAU
        add_box(bm_outer, (math.cos(a) * 2.35, math.sin(a) * 2.35, 0), (0.45, 0.45, 0.45), bevel=0.04)
    r_outer = make_mesh_obj("PortalOuter", bm_outer, metal, parent=root)

    bm_mid = bmesh.new()
    add_ring(bm_mid, (0, 0, 0), radius=1.75, thick=0.09, segments=24, sides=5)
    r_mid = make_mesh_obj("PortalMid", bm_mid, cyan, parent=root)

    bm_core = bmesh.new()
    add_sphere(bm_core, (0, 0, 0), (0.85, 0.85, 0.16), subdivisions=2)
    core = make_mesh_obj("PortalIris", bm_core, violet, parent=root)

    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(r_outer, f, (0, 0, a * 0.5))
        key_rot(r_mid, f, (0, 0, -a))
    for f, s in [(1, 0.9), (24, 1.15), (48, 0.9)]:
        key_scale(core, f, (s, s, 1.0))
    push_nla_action([r_outer, r_mid, core], "Idle")
    export_glb(os.path.join(out_dir, "portal.glb"))


def build_station(out_dir):
    """Trade station: tiered spire, spinning habitat ring, four docking arms with lit bays, solar wings."""
    reset_scene()
    root = make_empty("Station")
    steel = mat_hull("#5a6576", "StationSteel", metallic=0.7, roughness=0.42)
    plate = mat_hull("#333e50", "StationPlate", metallic=0.62, roughness=0.5)
    dark = mat_hull("#121926", "StationDark", metallic=0.55, roughness=0.55)
    accent = mat_hull("#ef4444", "MAT_Accent", metallic=0.4, roughness=0.45)
    solar = mat_hull("#0d1f4d", "StationSolar", metallic=0.85, roughness=0.22)
    warm = mat_glow("#ffc56b", "StationLampWarm", strength=1.0)
    cool = mat_glow("#7fe3ff", "StationLampCool", strength=1.0)
    polar = lambda a, r, z=0.0: (math.cos(a) * r, math.sin(a) * r, z)

    b_steel, b_plate, b_dark, b_acc, b_sol, b_warm, b_cool = (bmesh.new() for _ in range(7))
    # Spire: stacked drums, each with a band of windows
    for z0, z1, r0, r1, bm in [(-1.7, -1.0, 0.35, 0.95, b_dark), (-1.0, -0.35, 1.25, 1.25, b_plate), (-0.35, 0.25, 1.55, 1.55, b_steel),
                               (0.25, 0.75, 1.2, 1.0, b_plate), (0.75, 1.35, 0.78, 0.7, b_steel), (1.35, 1.75, 0.6, 0.3, b_dark)]:
        add_cone(bm, (0, 0, z0), (0, 0, z1), r0, r1, segments=16)
    for r, z, n in [(1.56, -0.05, 28), (0.76, 1.05, 14), (1.26, -0.68, 20)]:
        for i in range(n):
            if i % 7 == 5:
                continue
            a = i / n * TAU
            add_box(b_warm if i % 5 else b_cool, polar(a, r, z), (0.05, 0.13, 0.13), rot_euler=(0, 0, a))
    add_ring(b_acc, (0, 0, 0.27), radius=1.4, thick=0.07, segments=32, sides=5)
    add_ring(b_cool, (0, 0, 0.78), radius=0.9, thick=0.035, segments=28, sides=4)
    # Roof gear, visible from the game camera
    for a in (0.5, 2.1, 3.9, 5.3):
        add_box(b_dark, polar(a, 1.22, 0.36), (0.32, 0.22, 0.16), bevel=0.02, rot_euler=(0, 0, a))
    add_cone(b_steel, (0, 0, 1.7), (0, 0, 2.7), 0.06, 0.02, segments=6)
    add_cone(b_steel, (0.32, 0.1, 1.6), (0.32, 0.1, 2.15), 0.03, 0.015, segments=5)
    add_cone(b_plate, (-0.3, -0.16, 1.5), (-0.42, -0.24, 1.8), 0.05, 0.3, segments=12)

    # Docking arms: truss, hangar box with a lit mouth, landing strip lights, cargo
    for k in range(4):
        a = k / 4 * TAU + math.pi / 4
        c, s = math.cos(a), math.sin(a)
        at = lambda r, side=0.0, z=0.0: (c * r - s * side, s * r + c * side, z)
        for side in (-0.2, 0.2):
            add_cone(b_steel, at(1.4, side, -0.55), at(5.0, side, -0.55), 0.06, 0.06, segments=6)
        for i in range(7):
            r = 1.7 + i * 0.5
            add_cone(b_plate, at(r, -0.2, -0.55), at(r + 0.25, 0.2, -0.55), 0.035, 0.035, segments=5)
        add_box(b_plate, at(5.35, 0, -0.45), (1.25, 1.25, 0.6), bevel=0.08, rot_euler=(0, 0, a))
        add_box(b_steel, at(5.25, 0, -0.1), (0.85, 0.9, 0.14), bevel=0.03, rot_euler=(0, 0, a))
        add_box(b_acc, at(5.25, 0, 0.0), (0.16, 0.92, 0.09), rot_euler=(0, 0, a))
        add_box(b_warm, at(5.99, 0, -0.45), (0.03, 0.86, 0.32), rot_euler=(0, 0, a))
        for side in (-0.62, 0.62):
            add_box(b_steel, at(6.35, side, -0.68), (0.95, 0.09, 0.07), rot_euler=(0, 0, a))
            for i in range(4):
                add_box(b_cool, at(6.02 + i * 0.22, side, -0.62), (0.07, 0.07, 0.05), rot_euler=(0, 0, a))
        add_box(b_dark, at(6.35, 0, -0.74), (0.95, 1.2, 0.05), rot_euler=(0, 0, a))
        for i in range(3):
            add_box([b_acc, b_plate, b_sol][(i + k) % 3], at(4.45 - i * 0.42, 0.46 if (i + k) % 2 else -0.46, -0.5), (0.36, 0.3, 0.28), bevel=0.02, rot_euler=(0, 0, a))

    # Solar wings between the arms
    for k in range(2):
        a = k * math.pi
        c, s = math.cos(a), math.sin(a)
        at = lambda r, side=0.0, z=0.0: (c * r - s * side, s * r + c * side, z)
        add_cone(b_steel, at(1.2, 0, -0.9), at(6.3, 0, -0.9), 0.06, 0.04, segments=6)
        for i in range(4):
            for side in (-0.95, 0.95):
                add_box(b_sol, at(4.35 + i * 0.6, side, -0.9), (0.54, 1.5, 0.035), rot_euler=(0.16 if side > 0 else -0.16, 0, a))
                add_box(b_steel, at(4.35 + i * 0.6, side, -0.93), (0.05, 1.56, 0.04), rot_euler=(0.16 if side > 0 else -0.16, 0, a))

    for name, bm, mat in [("StationHub", b_steel, steel), ("StationPlates", b_plate, plate), ("StationCore", b_dark, dark), ("StationAccent", b_acc, accent),
                          ("StationSolar", b_sol, solar), ("StationWindows", b_warm, warm), ("StationStrips", b_cool, cool)]:
        make_mesh_obj(name, bm, mat, parent=root)

    # Habitat ring: modules around a rail, windows on the roof side
    r_steel, r_plate, r_warm = bmesh.new(), bmesh.new(), bmesh.new()
    add_ring(r_steel, (0, 0, 0), radius=3.05, thick=0.15, segments=48, sides=6)
    n = 20
    for i in range(n):
        a = i / n * TAU
        if i % 5 == 0:
            add_box(r_steel, polar(a, 2.25), (1.5, 0.16, 0.14), bevel=0.02, rot_euler=(0, 0, a))
            add_box(r_plate, polar(a, 3.05), (0.72, 0.6, 0.5), bevel=0.06, rot_euler=(0, 0, a))
        else:
            add_box(r_plate if i % 2 else r_steel, polar(a, 3.05), (0.54, 0.7, 0.34), bevel=0.05, rot_euler=(0, 0, a))
        for side in (-0.16, 0.0, 0.16):
            if (i * 3 + int(side * 10)) % 4:
                add_box(r_warm, polar(a + side / 3.05, 3.05, 0.27 if i % 5 == 0 else 0.18), (0.26, 0.07, 0.03), rot_euler=(0, 0, a + side / 3.05))
    ring = make_empty("HabRing", parent=root)
    for name, bm, mat in [("RingRail", r_steel, steel), ("RingModules", r_plate, plate), ("RingWindows", r_warm, warm)]:
        make_mesh_obj(name, bm, mat, parent=ring)
    # A slow quarter turn loops cleanly, because the ring repeats every five modules
    bpy.context.scene.frame_end = 480
    for f, a in [(1, 0.0), (480, math.pi * 0.5)]:
        key_rot(ring, f, (0, 0, a))
    for fc in _curves(ring):
        for kp in fc.keyframe_points:
            kp.interpolation = "LINEAR"
    push_nla_action([ring], "Idle")
    export_glb(os.path.join(out_dir, "station.glb"))


def _curves(obj):
    act = obj.animation_data.action
    if hasattr(act, "fcurves"):
        return list(act.fcurves)
    return [fc for layer in act.layers for strip in layer.strips for bag in strip.channelbags for fc in bag.fcurves]


def build_blackhole(out_dir):
    reset_scene()
    root = make_empty("BlackHole")
    void_mat = mat_hull("#020206", "EventHorizon", metallic=0.0, roughness=1.0)
    disk_inner = mat_glow("#ff7b29", "AccretionInner", strength=4.5)
    disk_outer = mat_glow("#7c3aed", "AccretionOuter", strength=3.0)

    bm_eh = bmesh.new()
    add_sphere(bm_eh, (0, 0, 0), (1.8, 1.8, 1.8), subdivisions=3)
    make_mesh_obj("EventHorizon", bm_eh, void_mat, parent=root)

    bm_in = bmesh.new()
    add_ring(bm_in, (0, 0, 0), radius=2.6, thick=0.22, segments=32, sides=5)
    r_in = make_mesh_obj("DiskInner", bm_in, disk_inner, parent=root)

    bm_out = bmesh.new()
    add_ring(bm_out, (0, 0, 0), radius=3.7, thick=0.16, segments=32, sides=5)
    r_out = make_mesh_obj("DiskOuter", bm_out, disk_outer, parent=root)

    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(r_in, f, (0.14, 0.0, a))
        key_rot(r_out, f, (-0.1, 0.0, -a * 0.5))
    push_nla_action([r_in, r_out], "Idle")
    export_glb(os.path.join(out_dir, "blackhole.glb"))


def build_all_structures(base_dir):
    out_dir = os.path.join(base_dir, "structures")
    build_portal(out_dir)
    build_station(out_dir)
    build_blackhole(out_dir)
    print(f"[blender] Built 3 structure models -> {out_dir}")
