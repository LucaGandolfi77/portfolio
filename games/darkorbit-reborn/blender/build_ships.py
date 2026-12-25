"""Shared ship animation helpers and the Wisp combat drone (ships: build_fleet.py)."""
import math
import os
import bmesh
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere,
    export_glb, key_loc, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)


def _animate_ship(root, thrusters, wings=None, turret=None):
    animated = [root] + thrusters + (wings or []) + ([turret] if turret else [])
    for f, dz, s in [(1, 0.0, 0.88), (24, 0.07, 1.16), (48, 0.0, 0.88)]:
        key_loc(root, f, (0, 0, dz))
        for t in thrusters:
            key_scale(t, f, (1.0, s, 1.0))
    if wings:
        for i, w in enumerate(wings):
            sign = 1 if i % 2 == 0 else -1
            for f, rz in [(1, 0.0), (24, 0.03 * sign), (48, 0.0)]:
                key_rot(w, f, (0, 0, rz))
    if turret:
        for f, rz in [(1, -0.35), (24, 0.35), (48, -0.35)]:
            key_rot(turret, f, (0, 0, rz))
    push_nla_action(animated, "Idle")

    for f, s in [(1, 1.5), (12, 2.2), (24, 1.5)]:
        for t in thrusters:
            key_scale(t, f, (1.15, s, 1.15))
    push_nla_action(animated, "Boost")


def _thruster(parent, pos, r, length, glow_mat):
    bm = bmesh.new()
    add_cone(bm, (0, 0, 0), (0, -length, 0), r, 0.015, segments=10)
    return make_mesh_obj("Thruster", bm, glow_mat, parent=parent, location=pos)


def _mats(hull_hex, trim_hex, cockpit_hex, glow_hex):
    return (
        mat_hull(hull_hex, "MAT_Primary", metallic=0.78, roughness=0.30),
        mat_hull(trim_hex, "MAT_Accent", metallic=0.84, roughness=0.24),
        mat_hull("#1e293b", "MAT_DarkMetal", metallic=0.72, roughness=0.42),
        mat_glow(cockpit_hex, "MAT_Cockpit", strength=2.6),
        mat_glow(glow_hex, "MAT_Glow", strength=4.2),
    )


def build_drone(out_dir):
    reset_scene()
    root = make_empty("Drone_Iris")
    hull = mat_hull("#cbd5e1", "MAT_Primary", metallic=0.85, roughness=0.24)
    glow = mat_glow("#38bdf8", "MAT_Glow", strength=4.2)

    bm_body = bmesh.new()
    add_sphere(bm_body, (0, 0, 0), (0.28, 0.34, 0.18), subdivisions=2)
    add_cone(bm_body, (0, 0.1, 0), (0, 0.56, 0), 0.11, 0.02, segments=6)
    make_mesh_obj("DroneBody", bm_body, hull, parent=root)

    bm_ring = bmesh.new()
    add_ring(bm_ring, (0, 0, 0), radius=0.44, thick=0.045, segments=18, sides=5)
    ring_obj = make_mesh_obj("DroneRing", bm_ring, glow, parent=root)

    for f, rz, dz in [(1, 0.0, 0.0), (24, math.pi, 0.08), (48, TAU, 0.0)]:
        key_rot(ring_obj, f, (0, 0, rz))
        key_loc(root, f, (0, 0, dz))
    push_nla_action([root, ring_obj], "Idle")
    export_glb(os.path.join(out_dir, "drone_iris.glb"))


def build_all_ships(base_dir):
    # Player ships come from build_fleet.py
    from build_fleet import FLEET
    for build in FLEET:
        build()
    build_drone(os.path.join(base_dir, "ships"))
