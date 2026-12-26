"""Build the multi-part Dreadnought mothership and its shield generator (aliens: build_creatures.py)."""
import math
import os
import bmesh
from common import (
    TAU, add_box, add_cone, add_ring, add_sphere,
    export_glb, key_loc, key_rot, key_scale,
    make_empty, make_mesh_obj, mat_glow, mat_hull, push_nla_action, reset_scene,
)


def build_giant_dreadnought(base_dir):
    """Build gigantic multi-section Dreadnought Mothership + destructible Shield Generator Node."""
    out_dir = os.path.join(base_dir, "structures")

    # 1. Giant Dreadnought Titan Hull
    reset_scene()
    root = make_empty("DreadnoughtTitan")
    hull = mat_hull("#1e293b", "DreadHull", metallic=0.82, roughness=0.32)
    armor = mat_hull("#475569", "DreadArmor", metallic=0.78, roughness=0.36)
    glow = mat_glow("#f43f5e", "DreadCore", strength=4.6)
    cyan = mat_glow("#38bdf8", "DreadShield", strength=3.6)

    bm_h = bmesh.new()
    # Massive central spine & armored wings
    add_box(bm_h, (0, 0, 0), (3.6, 8.8, 1.8), bevel=0.22)
    add_cone(bm_h, (0, 4.0, 0), (0, 7.2, 0), 1.9, 0.35, segments=8)
    for s in (-1, 1):
        add_box(bm_h, (s * 3.8, -0.4, -0.1), (4.2, 5.4, 1.1), bevel=0.18, rot_euler=(0, 0, s * -0.18))
        add_box(bm_h, (s * 5.8, 0.4, 0.15), (1.2, 4.8, 1.3), bevel=0.14)
    make_mesh_obj("TitanHull", bm_h, hull, parent=root)

    bm_a = bmesh.new()
    add_box(bm_a, (0, -1.8, 1.25), (2.0, 3.6, 0.9), bevel=0.12)
    for s in (-1, 1):
        add_box(bm_a, (s * 2.4, 2.2, 0.75), (1.1, 2.2, 0.55), bevel=0.08)
    make_mesh_obj("TitanSuperstructure", bm_a, armor, parent=root)

    bm_c = bmesh.new()
    add_sphere(bm_c, (0, 0.6, 1.2), (1.15, 1.15, 0.75), subdivisions=2)
    for tx in (-2.4, -1.2, 0, 1.2, 2.4):
        add_cone(bm_c, (tx, -4.4, 0), (tx, -6.2, 0), 0.45, 0.06, segments=8)
    core = make_mesh_obj("TitanCore", bm_c, glow, parent=root)

    bm_r = bmesh.new()
    add_ring(bm_r, (0, 0.6, 1.25), radius=2.1, thick=0.16, segments=28, sides=5)
    ring = make_mesh_obj("TitanReactorRing", bm_r, cyan, parent=root)

    for f, a, s in [(1, 0.0, 0.95), (24, math.pi, 1.12), (48, TAU, 0.95)]:
        key_rot(ring, f, (0, 0, a))
        key_scale(core, f, (s, s, s))
    push_nla_action([ring, core], "Idle")
    export_glb(os.path.join(out_dir, "dreadnought_titan.glb"))

    # 2. Destructible Shield Generator Node mounted on the Dreadnought
    reset_scene()
    nroot = make_empty("ShieldNode")
    nmetal = mat_hull("#334155", "NodeMetal", metallic=0.8, roughness=0.35)
    nglow = mat_glow("#38bdf8", "NodeGlow", strength=5.0)
    bm_nm = bmesh.new()
    add_box(bm_nm, (0, 0, 0), (1.0, 1.0, 0.7), bevel=0.08)
    make_mesh_obj("NodeBase", bm_nm, nmetal, parent=nroot)
    bm_ng = bmesh.new()
    add_sphere(bm_ng, (0, 0, 0.45), (0.55, 0.55, 0.55), subdivisions=2)
    add_ring(bm_ng, (0, 0, 0.45), radius=0.88, thick=0.09, segments=18, sides=5)
    nring = make_mesh_obj("NodeCore", bm_ng, nglow, parent=nroot)
    for f, a in [(1, 0.0), (24, math.pi), (48, TAU)]:
        key_rot(nring, f, (0, 0, a))
    push_nla_action([nring], "Idle")
    export_glb(os.path.join(out_dir, "dreadnought_node.glb"))
    print(f"[blender] Built Giant Dreadnought + Shield Node -> {out_dir}")
