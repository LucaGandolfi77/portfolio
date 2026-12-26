"""Build animated Jump Gate portal, Faction Station, and Black Hole .glb models."""
import math
import os
import bmesh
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
    reset_scene()
    root = make_empty("Station")
    steel = mat_hull("#94a3b8", "StationSteel", metallic=0.75, roughness=0.35)
    dark = mat_hull("#1e293b", "StationDark", metallic=0.6, roughness=0.45)
    amber = mat_glow("#fbbf24", "StationAmber", strength=3.5)

    bm_hub = bmesh.new()
    add_sphere(bm_hub, (0, 0, 0), (1.3, 1.3, 1.0), subdivisions=2)
    add_cone(bm_hub, (0, 0, -1.6), (0, 0, 1.9), 0.45, 0.08, segments=8)
    make_mesh_obj("StationHub", bm_hub, dark, parent=root)

    bm_ring = bmesh.new()
    add_ring(bm_ring, (0, 0, 0), radius=2.8, thick=0.28, segments=24, sides=6)
    for i in range(6):
        a = (i / 6) * TAU
        add_box(bm_ring, (math.cos(a) * 1.9, math.sin(a) * 1.9, 0),
                (1.5, 0.24, 0.24), bevel=0.02, rot_euler=(0, 0, a))
    hab_ring = make_mesh_obj("HabRing", bm_ring, steel, parent=root)

    bm_beacon = bmesh.new()
    add_sphere(bm_beacon, (0, 0, 2.0), (0.28, 0.28, 0.28), subdivisions=1)
    beacon = make_mesh_obj("Beacon", bm_beacon, amber, parent=root)

    for f, a in [(1, 0.0), (24, math.pi * 0.5), (48, math.pi)]:
        key_rot(hab_ring, f, (0, 0, a))
    for f, s in [(1, 0.85), (24, 1.35), (48, 0.85)]:
        key_scale(beacon, f, (s, s, s))
    push_nla_action([hab_ring, beacon], "Idle")
    export_glb(os.path.join(out_dir, "station.glb"))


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
