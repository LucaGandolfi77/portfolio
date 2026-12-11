"""
AEROSTRIKE European & Italian 3D Landmarks Generator (Blender 4.x / 5.x)
Exports ultra-lightweight Draco-compressed GLB landmarks into public/models/landmarks/:
  - colosseum.glb         (Rome: tiered elliptical amphitheater with arches)
  - venice_campanile.glb  (Venice: St. Mark's brick bell tower + pyramid spire + domes)
  - eiffel_tower.glb      (Paris: tapered 4-leg iron lattice tower + 3 decks + spire)
  - big_ben.glb           (London: Elizabeth Tower gothic spire + illuminated clock faces)
  - radar_bastion.glb     (Alps / Tactical Airbase: geodesic radome + comms tower)

Usage:
  blender --background --python blender/generate_landmarks.py -- --out-dir public/models/landmarks
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.collections):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def ensure_col(name):
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def make_mat(name, rgba, metallic=0.1, roughness=0.75, emission=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (emission[0], emission[1], emission[2], 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission[3]
    return mat


def add_mesh(name, bm, col, mat, smooth=False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    for p in mesh.polygons:
        p.use_smooth = smooth
    obj = bpy.data.objects.new(name, mesh)
    obj.data.materials.append(mat)
    col.objects.link(obj)
    return obj


def add_box(bm, loc, size, rot_z=0.0):
    res = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=res["verts"])
    if rot_z != 0.0:
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(rot_z, 3, 'Z'), verts=res["verts"])
    bmesh.ops.translate(bm, vec=loc, verts=res["verts"])


def export_glb(filepath):
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_lights=False,
        export_cameras=False,
    )


def build_colosseum(col):
    mat_stone = make_mat("M_Travertine", (0.78, 0.67, 0.50), metallic=0.05, roughness=0.82)
    mat_arena = make_mat("M_ArenaSand", (0.64, 0.52, 0.36), metallic=0.0, roughness=0.92)

    # Outer elliptical tiered wall with iconic broken higher rim on one side
    bm = bmesh.new()
    segs = 28
    rx_out, ry_out = 28.0, 22.0
    rx_in, ry_in = 19.5, 14.5
    for tier, (z0, z1, arc_ratio) in enumerate([(0.0, 7.0, 1.0), (7.0, 13.5, 1.0), (13.5, 19.5, 0.58)]):
        count = int(segs * arc_ratio)
        for i in range(count):
            a0 = (i / segs) * math.pi * 2.0
            a1 = ((i + 1) / segs) * math.pi * 2.0
            # Pier pillar + arch lintel
            mid = (a0 + a1) * 0.5
            px = math.cos(a0) * ((rx_out + rx_in) * 0.5)
            py = math.sin(a0) * ((ry_out + ry_in) * 0.5)
            add_box(bm, (px, py, (z0 + z1) * 0.5), (3.4, 2.2, z1 - z0), rot_z=a0)
            lx = math.cos(mid) * rx_out
            ly = math.sin(mid) * ry_out
            add_box(bm, (lx, ly, z1 - 1.1), (2.2, 6.2, 2.2), rot_z=mid)
    add_mesh("Colosseum_Walls", bm, col, mat_stone)

    abm = bmesh.new()
    c = bmesh.ops.create_cone(abm, cap_ends=True, segments=20, radius1=19.0, radius2=19.0, depth=1.2)
    bmesh.ops.scale(abm, vec=(1.0, 0.76, 1.0), verts=c["verts"])
    bmesh.ops.translate(abm, vec=(0.0, 0.0, 0.6), verts=c["verts"])
    add_mesh("Colosseum_Arena", abm, col, mat_arena)


def build_venice_campanile(col):
    mat_brick = make_mat("M_VeniceBrick", (0.72, 0.34, 0.24), roughness=0.78)
    mat_marble = make_mat("M_IstrianMarble", (0.86, 0.84, 0.78), roughness=0.55)
    mat_copper = make_mat("M_GreenCopper", (0.28, 0.58, 0.48), metallic=0.45, roughness=0.42)

    # Tall square brick shaft
    bm = bmesh.new()
    add_box(bm, (0, 0, 18.0), (7.0, 7.0, 36.0))
    add_mesh("Campanile_Shaft", bm, col, mat_brick)

    # White marble belfry loggia + St. Mark's Basilica base
    mbm = bmesh.new()
    add_box(mbm, (0, 0, 39.0), (7.6, 7.6, 6.5))
    add_box(mbm, (17.0, 0, 6.0), (18.0, 16.0, 12.0))
    add_mesh("Campanile_Marble", mbm, col, mat_marble)

    # Pyramid spire + Basilica domes
    sbm = bmesh.new()
    cone = bmesh.ops.create_cone(sbm, cap_ends=True, segments=4, radius1=5.4, radius2=0.25, depth=14.0)
    bmesh.ops.rotate(sbm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=cone["verts"])
    bmesh.ops.translate(sbm, vec=(0, 0, 49.0), verts=cone["verts"])
    for dx, dy, r in ((17.0, 0.0, 4.6), (11.5, 0.0, 3.2), (22.5, 0.0, 3.2), (17.0, 5.5, 3.2), (17.0, -5.5, 3.2)):
        sp = bmesh.ops.create_uvsphere(sbm, u_segments=10, v_segments=6, radius=r)
        bmesh.ops.translate(sbm, vec=(dx, dy, 12.5), verts=sp["verts"])
    add_mesh("Campanile_Copper", sbm, col, mat_copper, smooth=True)


def build_eiffel_tower(col):
    mat_iron = make_mat("M_EiffelIron", (0.36, 0.30, 0.26), metallic=0.65, roughness=0.48)
    mat_beacon = make_mat("M_Beacon", (1.0, 0.88, 0.55), emission=(1.0, 0.85, 0.4, 2.5))

    bm = bmesh.new()
    # 4 sloping legs meeting through 1st, 2nd, and top decks
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            # Lower leg segment
            l1 = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(3.8, 3.8, 22.0), verts=l1["verts"])
            bmesh.ops.translate(bm, vec=(sx * 10.5, sy * 10.5, 10.0), verts=l1["verts"])
            for v in l1["verts"]:
                if v.co.z > 10.0:
                    v.co.x *= 0.68
                    v.co.y *= 0.68
            # Mid leg segment
            l2 = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(2.4, 2.4, 22.0), verts=l2["verts"])
            bmesh.ops.translate(bm, vec=(sx * 6.5, sy * 6.5, 31.0), verts=l2["verts"])
            for v in l2["verts"]:
                if v.co.z > 31.0:
                    v.co.x *= 0.48
                    v.co.y *= 0.48

    # Platforms (1st, 2nd, Summit)
    add_box(bm, (0, 0, 20.5), (17.5, 17.5, 2.8))
    add_box(bm, (0, 0, 41.0), (10.5, 10.5, 2.4))
    # Upper tapered shaft
    cone = bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=5.2, radius2=1.4, depth=42.0)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=cone["verts"])
    bmesh.ops.translate(bm, vec=(0, 0, 62.0), verts=cone["verts"])
    # Antenna spire
    ant = bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.7, radius2=0.12, depth=12.0)
    bmesh.ops.translate(bm, vec=(0, 0, 88.0), verts=ant["verts"])
    add_mesh("Eiffel_Structure", bm, col, mat_iron)

    bbm = bmesh.new()
    sp = bmesh.ops.create_uvsphere(bbm, u_segments=8, v_segments=6, radius=1.8)
    bmesh.ops.translate(bbm, vec=(0, 0, 83.0), verts=sp["verts"])
    add_mesh("Eiffel_Beacon", bbm, col, mat_beacon, smooth=True)


def build_big_ben(col):
    mat_stone = make_mat("M_Limestone", (0.74, 0.65, 0.48), roughness=0.76)
    mat_roof = make_mat("M_SlateRoof", (0.20, 0.25, 0.30), metallic=0.35, roughness=0.45)
    mat_clock = make_mat("M_ClockGlow", (1.0, 0.94, 0.72), emission=(1.0, 0.92, 0.62, 1.6))

    bm = bmesh.new()
    add_box(bm, (0, 0, 22.0), (9.5, 9.5, 44.0))
    add_box(bm, (0, 0, 47.0), (10.5, 10.5, 8.5))
    # Adjacent Palace of Westminster wing
    add_box(bm, (18.0, 0, 8.5), (26.0, 12.0, 17.0))
    add_mesh("BigBen_Tower", bm, col, mat_stone)

    cbm = bmesh.new()
    add_box(cbm, (0, 0, 47.0), (10.9, 6.2, 6.2))
    add_box(cbm, (0, 0, 47.0), (6.2, 10.9, 6.2))
    add_mesh("BigBen_Clock", cbm, col, mat_clock)

    rbm = bmesh.new()
    c = bmesh.ops.create_cone(rbm, cap_ends=True, segments=4, radius1=7.2, radius2=0.3, depth=18.0)
    bmesh.ops.rotate(rbm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=c["verts"])
    bmesh.ops.translate(rbm, vec=(0, 0, 60.0), verts=c["verts"])
    add_mesh("BigBen_Roof", rbm, col, mat_roof)


def build_radar_bastion(col):
    mat_conc = make_mat("M_Concrete", (0.46, 0.48, 0.50), roughness=0.85)
    mat_dome = make_mat("M_RadomeWhite", (0.90, 0.92, 0.95), roughness=0.32)
    mat_red = make_mat("M_WarningLight", (1.0, 0.15, 0.2), emission=(1.0, 0.12, 0.18, 2.5))

    bm = bmesh.new()
    add_box(bm, (0, 0, 5.0), (16.0, 16.0, 10.0))
    add_box(bm, (12.0, 0, 11.0), (2.4, 2.4, 22.0))
    add_mesh("Bastion_Base", bm, col, mat_conc)

    dbm = bmesh.new()
    sp = bmesh.ops.create_icosphere(dbm, subdivisions=2, radius=7.5)
    bmesh.ops.translate(dbm, vec=(0, 0, 14.5), verts=sp["verts"])
    add_mesh("Bastion_Radome", dbm, col, mat_dome, smooth=True)

    lbm = bmesh.new()
    sp2 = bmesh.ops.create_uvsphere(lbm, u_segments=8, v_segments=6, radius=1.2)
    bmesh.ops.translate(lbm, vec=(12.0, 0, 23.0), verts=sp2["verts"])
    add_mesh("Bastion_Light", lbm, col, mat_red, smooth=True)


LANDMARKS = [
    ("colosseum",        build_colosseum),
    ("venice_campanile", build_venice_campanile),
    ("eiffel_tower",     build_eiffel_tower),
    ("big_ben",          build_big_ben),
    ("radar_bastion",    build_radar_bastion),
]


def main():
    out_dir = os.path.join(os.getcwd(), "public", "models", "landmarks")
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        if "--out-dir" in args:
            out_dir = args[args.index("--out-dir") + 1]

    for lid, builder in LANDMARKS:
        clear_scene()
        col = ensure_col(f"Landmark_{lid}")
        builder(col)
        out_path = os.path.join(out_dir, f"{lid}.glb")
        export_glb(out_path)
        size_kb = os.path.getsize(out_path) / 1024.0
        print(f"[AEROSTRIKE LANDMARK] {lid}.glb -> {size_kb:.1f} KB")


if __name__ == "__main__":
    main()
