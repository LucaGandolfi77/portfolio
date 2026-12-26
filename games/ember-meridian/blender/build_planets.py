"""Build 3D background planets & explosion debris shard .glb models."""
import math
import os
import bmesh
from common import (
    TAU, add_box, add_ring, add_sphere,
    export_glb, key_rot,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)

PLANET_SPECS = [
    {"id": "planet_mars",   "body": "#9a3412", "atmo": "#fb923c", "ring": False},
    {"id": "planet_earth",  "body": "#1d4ed8", "atmo": "#38bdf8", "ring": False},
    {"id": "planet_venus",  "body": "#a16207", "atmo": "#fde047", "ring": True},
    {"id": "planet_nebula", "body": "#4c1d95", "atmo": "#c084fc", "ring": True},
]


def build_planet(spec, out_dir):
    reset_scene()
    root = make_empty(spec["id"])
    body_mat = mat_hull(spec["body"], f"Mat_{spec['id']}", metallic=0.15, roughness=0.8)
    atmo_mat = mat_glow(spec["atmo"], f"Atmo_{spec['id']}", strength=1.4)

    bm = bmesh.new()
    add_sphere(bm, (0, 0, 0), (8.0, 8.0, 8.0), subdivisions=3)
    planet = make_mesh_obj("PlanetBody", bm, body_mat, parent=root)

    animated = [planet]
    if spec["ring"]:
        bm_r = bmesh.new()
        add_ring(bm_r, (0, 0, 0), radius=12.5, thick=0.45, segments=40, sides=4)
        ring = make_mesh_obj("PlanetRing", bm_r, atmo_mat, parent=root)
        ring.rotation_euler = (0.35, 0.25, 0)
        animated.append(ring)

    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(planet, f, (0, 0, a * 0.25))
    push_nla_action(animated, "Idle")
    export_glb(os.path.join(out_dir, f"{spec['id']}.glb"))


def build_all_planets(base_dir):
    out_dir = os.path.join(base_dir, "structures")
    for spec in PLANET_SPECS:
        build_planet(spec, out_dir)
    print(f"[blender] Built {len(PLANET_SPECS)} background 3D planets -> {out_dir}")
