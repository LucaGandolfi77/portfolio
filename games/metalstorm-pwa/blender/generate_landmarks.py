"""
AEROSTRIKE European & Italian 3D Landmarks Generator (Blender 4.x / 5.x)
Exports 11 ultra-lightweight Draco-compressed GLB landmarks into public/models/landmarks/:
  ITALY:
  - colosseum.glb         (Rome: tiered elliptical amphitheater with arches)
  - venice_campanile.glb  (Venice: St. Mark's brick bell tower + pyramid spire + domes)
  - leaning_tower.glb     (Pisa: tilted white marble colonnaded bell tower)
  - duomo_milan.glb       (Milan: Gothic white marble cathedral with twin-row spires)
  - messina_bridge.glb    (Strait of Messina: giant fly-under suspension bridge!)
  EUROPE:
  - eiffel_tower.glb      (Paris: tapered 4-leg iron lattice tower + 3 decks + spire)
  - big_ben.glb           (London: Elizabeth Tower gothic spire + illuminated clock faces)
  - brandenburg_gate.glb  (Berlin: neoclassical 6-column gate + quadriga crown)
  - sagrada_familia.glb   (Barcelona: iconic clustered soaring modernist spires)
  - parthenon.glb         (Athens: Acropolis Doric marble temple on rock pedestal)
  SHARED:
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
    bsdf = mat.node_tree.nodes.get("Principled BSDF") if mat.node_tree else None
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


def add_box(bm, loc, size, rot_z=0.0, rot_x=0.0):
    res = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=res["verts"])
    if rot_x != 0.0:
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(rot_x, 3, 'X'), verts=res["verts"])
    if rot_z != 0.0:
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(rot_z, 3, 'Z'), verts=res["verts"])
    bmesh.ops.translate(bm, vec=loc, verts=res["verts"])


def add_cyl(bm, loc, r1, r2, depth, segs=10):
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r1, radius2=r2, depth=depth)
    bmesh.ops.translate(bm, vec=loc, verts=res["verts"])
    return res["verts"]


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
    mat_stone = make_mat("M_Travertine", (0.80, 0.69, 0.52), metallic=0.05, roughness=0.82)
    mat_arena = make_mat("M_ArenaSand", (0.64, 0.52, 0.36), metallic=0.0, roughness=0.92)

    bm = bmesh.new()
    segs = 28
    rx_out, ry_out = 28.0, 22.0
    rx_in, ry_in = 19.5, 14.5
    for z0, z1, arc_ratio in [(0.0, 7.0, 1.0), (7.0, 13.5, 1.0), (13.5, 19.5, 0.58)]:
        count = int(segs * arc_ratio)
        for i in range(count):
            a0 = (i / segs) * math.pi * 2.0
            a1 = ((i + 1) / segs) * math.pi * 2.0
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
    mat_brick = make_mat("M_VeniceBrick", (0.74, 0.34, 0.24), roughness=0.78)
    mat_marble = make_mat("M_IstrianMarble", (0.88, 0.86, 0.80), roughness=0.55)
    mat_copper = make_mat("M_GreenCopper", (0.28, 0.60, 0.50), metallic=0.45, roughness=0.42)

    bm = bmesh.new()
    add_box(bm, (0, 0, 18.0), (7.0, 7.0, 36.0))
    add_mesh("Campanile_Shaft", bm, col, mat_brick)

    mbm = bmesh.new()
    add_box(mbm, (0, 0, 39.0), (7.6, 7.6, 6.5))
    add_box(mbm, (17.0, 0, 6.0), (18.0, 16.0, 12.0))
    add_mesh("Campanile_Marble", mbm, col, mat_marble)

    sbm = bmesh.new()
    cone = bmesh.ops.create_cone(sbm, cap_ends=True, segments=4, radius1=5.4, radius2=0.25, depth=14.0)
    bmesh.ops.rotate(sbm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=cone["verts"])
    bmesh.ops.translate(sbm, vec=(0, 0, 49.0), verts=cone["verts"])
    for dx, dy, r in ((17.0, 0.0, 4.6), (11.5, 0.0, 3.2), (22.5, 0.0, 3.2), (17.0, 5.5, 3.2), (17.0, -5.5, 3.2)):
        sp = bmesh.ops.create_uvsphere(sbm, u_segments=10, v_segments=6, radius=r)
        bmesh.ops.translate(sbm, vec=(dx, dy, 12.5), verts=sp["verts"])
    add_mesh("Campanile_Copper", sbm, col, mat_copper, smooth=True)


def build_leaning_tower(col):
    """Leaning Tower of Pisa — 7 colonnaded marble drums tilted ~6.5 degrees + Pisa Cathedral"""
    mat_marble = make_mat("M_PisaMarble", (0.91, 0.89, 0.84), roughness=0.45)
    mat_shadow = make_mat("M_PisaArches", (0.64, 0.61, 0.56), roughness=0.72)

    bm = bmesh.new()
    # Core shaft + 6 protruding gallery rings
    add_cyl(bm, (0, 0, 21.0), 5.6, 5.3, 42.0, segs=16)
    for tier in range(6):
        z = 7.0 + tier * 5.6
        add_cyl(bm, (0, 0, z), 6.2, 6.2, 1.3, segs=16)
    # Belfry top drum
    add_cyl(bm, (0, 0, 44.5), 4.2, 4.2, 6.0, segs=14)
    # Iconic tilt!
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.radians(8.5), 3, 'Y'), verts=bm.verts)
    add_mesh("Pisa_Tower", bm, col, mat_marble, smooth=True)

    # Adjacent Pisa Duomo + Baptistery dome
    dbm = bmesh.new()
    add_box(dbm, (-22.0, 0, 7.0), (22.0, 13.0, 14.0))
    sp = bmesh.ops.create_uvsphere(dbm, u_segments=12, v_segments=8, radius=7.5)
    bmesh.ops.translate(dbm, vec=(-42.0, 0, 9.5), verts=sp["verts"])
    add_cyl(dbm, (-42.0, 0, 5.0), 7.6, 7.6, 10.0, segs=14)
    add_mesh("Pisa_Complex", dbm, col, mat_shadow)


def build_duomo_milan(col):
    """Milan Duomo Gothic Marble Cathedral with soaring central Madonnina spire"""
    mat_marble = make_mat("M_DuomoMarble", (0.92, 0.90, 0.86), roughness=0.42)
    mat_gold = make_mat("M_MadonninaGold", (0.98, 0.82, 0.28), metallic=0.9, roughness=0.18, emission=(1.0, 0.85, 0.3, 0.9))

    bm = bmesh.new()
    # Nave & transept cruciform body
    add_box(bm, (0, 0, 11.0), (24.0, 44.0, 22.0))
    add_box(bm, (0, -4.0, 10.0), (36.0, 15.0, 20.0))
    # Triangular Gothic facade gable
    c = bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=16.5, radius2=0.4, depth=14.0)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=c["verts"])
    bmesh.ops.scale(bm, vec=(1.0, 0.35, 1.0), verts=c["verts"])
    bmesh.ops.translate(bm, vec=(0, 20.0, 26.0), verts=c["verts"])
    # Rows of iconic Gothic roof pinnacles
    for y in (-18, -10, -2, 6, 14):
        for x in (-10.5, 10.5):
            add_cyl(bm, (x, y, 27.5), 1.0, 0.12, 11.0, segs=6)
    # Central Tiburio spire
    add_cyl(bm, (0, -4.0, 36.0), 4.2, 0.4, 28.0, segs=8)
    add_mesh("Duomo_Body", bm, col, mat_marble)

    gbm = bmesh.new()
    add_cyl(gbm, (0, -4.0, 52.0), 0.9, 0.15, 5.0, segs=8)
    add_mesh("Duomo_Madonnina", gbm, col, mat_gold)


def build_messina_bridge(col):
    """Massive fly-under twin-tower suspension bridge spanning the Strait of Messina"""
    mat_steel = make_mat("M_BridgeSteel", (0.76, 0.79, 0.83), metallic=0.65, roughness=0.36)
    mat_road = make_mat("M_BridgeDeck", (0.22, 0.24, 0.27), roughness=0.82)
    mat_red = make_mat("M_AirBeacon", (1.0, 0.18, 0.18), emission=(1.0, 0.15, 0.15, 2.5))

    bm = bmesh.new()
    # Two giant H-pylons separated by 120 units (scaled 3.2x in game -> ~380m clear fly-through!)
    for sx in (-55.0, 55.0):
        add_box(bm, (sx, -10.0, 36.0), (4.5, 4.5, 72.0))
        add_box(bm, (sx,  10.0, 36.0), (4.5, 4.5, 72.0))
        add_box(bm, (sx,   0.0, 68.0), (4.0, 22.0, 3.5))
        add_box(bm, (sx,   0.0, 44.0), (3.5, 22.0, 3.0))
    # Suspension cables parabolic approximation
    for sy in (-10.0, 10.0):
        segs = 14
        for i in range(segs):
            t0 = i / segs
            t1 = (i + 1) / segs
            x0 = -55.0 + t0 * 110.0
            x1 = -55.0 + t1 * 110.0
            z0 = 26.0 + 44.0 * math.pow((t0 - 0.5) * 2.0, 2)
            z1 = 26.0 + 44.0 * math.pow((t1 - 0.5) * 2.0, 2)
            mx, mz = (x0 + x1) * 0.5, (z0 + z1) * 0.5
            seg_len = math.hypot(x1 - x0, z1 - z0)
            add_box(bm, (mx, sy, mz), (seg_len, 1.1, 1.1))
            # Vertical hanger
            if i % 2 == 1:
                h = mz - 22.0
                if h > 2.0:
                    add_box(bm, (mx, sy, 22.0 + h * 0.5), (0.6, 0.6, h))
    add_mesh("Messina_Towers", bm, col, mat_steel)

    rbm = bmesh.new()
    add_box(rbm, (0.0, 0.0, 22.0), (210.0, 18.0, 2.8))
    add_mesh("Messina_Deck", rbm, col, mat_road)

    lbm = bmesh.new()
    for sx in (-55.0, 55.0):
        for sy in (-10.0, 10.0):
            sp = bmesh.ops.create_uvsphere(lbm, u_segments=6, v_segments=4, radius=1.8)
            bmesh.ops.translate(lbm, vec=(sx, sy, 73.0), verts=sp["verts"])
    add_mesh("Messina_Beacons", lbm, col, mat_red, smooth=True)


def build_eiffel_tower(col):
    mat_iron = make_mat("M_EiffelIron", (0.38, 0.31, 0.27), metallic=0.65, roughness=0.48)
    mat_beacon = make_mat("M_Beacon", (1.0, 0.88, 0.55), emission=(1.0, 0.85, 0.4, 2.5))

    bm = bmesh.new()
    for sx in (-1.0, 1.0):
        for sy in (-1.0, 1.0):
            l1 = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(3.8, 3.8, 22.0), verts=l1["verts"])
            bmesh.ops.translate(bm, vec=(sx * 10.5, sy * 10.5, 10.0), verts=l1["verts"])
            for v in l1["verts"]:
                if v.co.z > 10.0:
                    v.co.x *= 0.68
                    v.co.y *= 0.68
            l2 = bmesh.ops.create_cube(bm, size=1.0)
            bmesh.ops.scale(bm, vec=(2.4, 2.4, 22.0), verts=l2["verts"])
            bmesh.ops.translate(bm, vec=(sx * 6.5, sy * 6.5, 31.0), verts=l2["verts"])
            for v in l2["verts"]:
                if v.co.z > 31.0:
                    v.co.x *= 0.48
                    v.co.y *= 0.48
    add_box(bm, (0, 0, 20.5), (17.5, 17.5, 2.8))
    add_box(bm, (0, 0, 41.0), (10.5, 10.5, 2.4))
    cone = bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=5.2, radius2=1.4, depth=42.0)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=cone["verts"])
    bmesh.ops.translate(bm, vec=(0, 0, 62.0), verts=cone["verts"])
    add_cyl(bm, (0, 0, 88.0), 0.7, 0.12, 12.0, segs=6)
    add_mesh("Eiffel_Structure", bm, col, mat_iron)

    bbm = bmesh.new()
    sp = bmesh.ops.create_uvsphere(bbm, u_segments=8, v_segments=6, radius=1.8)
    bmesh.ops.translate(bbm, vec=(0, 0, 83.0), verts=sp["verts"])
    add_mesh("Eiffel_Beacon", bbm, col, mat_beacon, smooth=True)


def build_big_ben(col):
    mat_stone = make_mat("M_Limestone", (0.76, 0.67, 0.50), roughness=0.76)
    mat_roof = make_mat("M_SlateRoof", (0.20, 0.25, 0.30), metallic=0.35, roughness=0.45)
    mat_clock = make_mat("M_ClockGlow", (1.0, 0.94, 0.72), emission=(1.0, 0.92, 0.62, 1.6))

    bm = bmesh.new()
    add_box(bm, (0, 0, 22.0), (9.5, 9.5, 44.0))
    add_box(bm, (0, 0, 47.0), (10.5, 10.5, 8.5))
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


def build_brandenburg_gate(col):
    mat_sand = make_mat("M_BerlinSandstone", (0.82, 0.76, 0.64), roughness=0.72)
    mat_copper = make_mat("M_QuadrigaCopper", (0.25, 0.58, 0.48), metallic=0.65, roughness=0.35)

    bm = bmesh.new()
    # 6 pairs of classical Doric columns
    for i in range(6):
        x = -20.0 + i * 8.0
        add_cyl(bm, (x, -4.2, 10.0), 1.6, 1.4, 20.0, segs=10)
        add_cyl(bm, (x,  4.2, 10.0), 1.6, 1.4, 20.0, segs=10)
    # Entablature & attic
    add_box(bm, (0, 0, 22.0), (46.0, 13.0, 4.5))
    add_box(bm, (0, 0, 26.2), (24.0, 9.0, 4.2))
    # Twin side gatehouses
    add_box(bm, (-28.0, 0, 6.5), (10.0, 12.0, 13.0))
    add_box(bm, ( 28.0, 0, 6.5), (10.0, 12.0, 13.0))
    add_mesh("Brandenburg_Stone", bm, col, mat_sand)

    qbm = bmesh.new()
    add_box(qbm, (0, 0, 31.0), (10.0, 5.0, 6.0))
    add_mesh("Brandenburg_Quadriga", qbm, col, mat_copper)


def build_sagrada_familia(col):
    mat_stone = make_mat("M_GaudiStone", (0.80, 0.68, 0.54), roughness=0.68)
    mat_mosaic = make_mat("M_GaudiCrown", (0.95, 0.74, 0.26), metallic=0.4, roughness=0.3, emission=(0.95, 0.7, 0.25, 0.7))

    bm = bmesh.new()
    add_box(bm, (0, 0, 12.0), (26.0, 38.0, 24.0))
    # 8 iconic parabolic bell towers + giant central Jesus tower
    spires = [
        (-8, -16, 44), (-3, -17, 48), (3, -17, 48), (8, -16, 44),
        (-8,  16, 44), (-3,  17, 48), (3,  17, 48), (8,  16, 44),
        (0, 0, 66)
    ]
    for sx, sy, sh in spires:
        add_cyl(bm, (sx, sy, sh * 0.5), 3.0 if sh > 55 else 2.1, 0.55, sh, segs=8)
    add_mesh("Sagrada_Towers", bm, col, mat_stone, smooth=True)

    cbm = bmesh.new()
    for sx, sy, sh in spires:
        sp = bmesh.ops.create_uvsphere(cbm, u_segments=8, v_segments=6, radius=1.8 if sh > 55 else 1.2)
        bmesh.ops.translate(cbm, vec=(sx, sy, sh + 1.0), verts=sp["verts"])
    add_mesh("Sagrada_Crowns", cbm, col, mat_mosaic, smooth=True)


def build_parthenon(col):
    mat_marble = make_mat("M_PentelicMarble", (0.90, 0.87, 0.80), roughness=0.58)
    mat_rock = make_mat("M_AcropolisRock", (0.58, 0.55, 0.50), roughness=0.88)

    rbm = bmesh.new()
    add_cyl(rbm, (0, 0, 7.0), 34.0, 28.0, 14.0, segs=10)
    add_mesh("Acropolis_Rock", rbm, col, mat_rock)

    bm = bmesh.new()
    add_box(bm, (0, 0, 15.0), (24.0, 42.0, 2.5))
    for i in range(8):
        y = -18.0 + i * 5.1
        add_cyl(bm, (-10.0, y, 22.0), 0.95, 0.82, 12.0, segs=8)
        add_cyl(bm, ( 10.0, y, 22.0), 0.95, 0.82, 12.0, segs=8)
    for x in (-6.0, -2.0, 2.0, 6.0):
        add_cyl(bm, (x, -18.0, 22.0), 0.95, 0.82, 12.0, segs=8)
        add_cyl(bm, (x,  18.0, 22.0), 0.95, 0.82, 12.0, segs=8)
    # Architrave + triangular pediments
    add_box(bm, (0, 0, 29.0), (23.0, 40.0, 2.4))
    for y in (-18.5, 18.5):
        c = bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=14.0, radius2=0.3, depth=5.5)
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=c["verts"])
        bmesh.ops.scale(bm, vec=(1.1, 0.16, 1.0), verts=c["verts"])
        bmesh.ops.translate(bm, vec=(0, y, 32.8), verts=c["verts"])
    add_mesh("Parthenon_Temple", bm, col, mat_marble)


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


def build_pyramids_giza(col):
    """Great Pyramids of Giza (3 stepped golden sandstone pyramids + Sphinx silhouette)"""
    mat_sand = make_mat("M_GizaLimestone", (0.86, 0.72, 0.46), roughness=0.85)
    mat_cap = make_mat("M_GoldCap", (0.96, 0.80, 0.34), metallic=0.75, roughness=0.25)

    bm = bmesh.new()
    # Khufu (Great Pyramid), Khafre, Menkaure
    for px, py, rad, h in ((0.0, 0.0, 32.0, 34.0), (-42.0, -34.0, 26.0, 28.0), (-72.0, -60.0, 15.0, 16.0)):
        c = bmesh.ops.create_cone(bm, cap_ends=True, segments=4, radius1=rad, radius2=0.8, depth=h)
        bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=c["verts"])
        bmesh.ops.translate(bm, vec=(px, py, h * 0.5), verts=c["verts"])
    # Sphinx body & head
    add_box(bm, (34.0, 14.0, 5.0), (18.0, 7.0, 9.0))
    add_box(bm, (42.0, 14.0, 11.0), (6.0, 5.5, 6.5))
    add_mesh("Giza_Pyramids", bm, col, mat_sand)

    cbm = bmesh.new()
    c2 = bmesh.ops.create_cone(cbm, cap_ends=True, segments=4, radius1=4.2, radius2=0.2, depth=4.5)
    bmesh.ops.rotate(cbm, matrix=Matrix.Rotation(math.pi / 4.0, 3, 'Z'), verts=c2["verts"])
    bmesh.ops.translate(cbm, vec=(0.0, 0.0, 34.5), verts=c2["verts"])
    add_mesh("Giza_Capstone", cbm, col, mat_cap)


def build_statue_liberty(col):
    """Statue of Liberty — Star-fort pedestal + oxidized copper figure + glowing torch"""
    mat_stone = make_mat("M_LibertyStone", (0.72, 0.69, 0.64), roughness=0.80)
    mat_copper = make_mat("M_LibertyCopper", (0.36, 0.72, 0.62), metallic=0.35, roughness=0.45)
    mat_torch = make_mat("M_LibertyFlame", (1.0, 0.82, 0.25), emission=(1.0, 0.75, 0.2, 2.8))

    sbm = bmesh.new()
    add_cyl(sbm, (0, 0, 12.0), 14.0, 10.5, 24.0, segs=8)
    add_box(sbm, (0, 0, 26.0), (14.0, 14.0, 6.0))
    add_mesh("Liberty_Pedestal", sbm, col, mat_stone)

    cbm = bmesh.new()
    add_cyl(cbm, (0, 0, 44.0), 6.2, 3.6, 30.0, segs=10)
    sp = bmesh.ops.create_uvsphere(cbm, u_segments=8, v_segments=6, radius=3.2)
    bmesh.ops.translate(cbm, vec=(0, 0, 61.5), verts=sp["verts"])
    # Raised torch arm
    add_cyl(cbm, (4.8, 0.0, 66.0), 1.2, 0.9, 18.0, segs=6)
    add_mesh("Liberty_Figure", cbm, col, mat_copper, smooth=True)

    tbm = bmesh.new()
    sp2 = bmesh.ops.create_uvsphere(tbm, u_segments=8, v_segments=6, radius=2.4)
    bmesh.ops.translate(tbm, vec=(4.8, 0.0, 76.5), verts=sp2["verts"])
    add_mesh("Liberty_Torch", tbm, col, mat_torch, smooth=True)


def build_japan_torii(col):
    """Giant Fly-Through Vermilion Torii Gate (Japan / Pacific)"""
    mat_red = make_mat("M_ToriiVermilion", (0.86, 0.18, 0.12), roughness=0.42)
    mat_dark = make_mat("M_ToriiCap", (0.12, 0.12, 0.14), roughness=0.55)

    bm = bmesh.new()
    add_cyl(bm, (-24.0, 0, 24.0), 3.6, 3.0, 48.0, segs=10)
    add_cyl(bm, ( 24.0, 0, 24.0), 3.6, 3.0, 48.0, segs=10)
    add_box(bm, (0.0, 0, 38.0), (62.0, 4.5, 4.2))
    add_box(bm, (0.0, 0, 47.0), (74.0, 6.2, 5.2))
    add_box(bm, (0.0, 0, 42.5), (4.5, 3.5, 7.0))
    add_mesh("Torii_Main", bm, col, mat_red)

    dbm = bmesh.new()
    add_box(dbm, (0.0, 0, 50.8), (78.0, 7.4, 3.0))
    add_mesh("Torii_Roof", dbm, col, mat_dark)


def build_sydney_opera(col):
    """Sydney Opera House — Iconic clustered white sail shells on harbor podium"""
    mat_podium = make_mat("M_HarborPodium", (0.68, 0.62, 0.54), roughness=0.80)
    mat_sail = make_mat("M_OperaWhite", (0.95, 0.96, 0.98), metallic=0.12, roughness=0.28)

    pbm = bmesh.new()
    add_box(pbm, (0, 0, 4.0), (54.0, 34.0, 8.0))
    add_mesh("Opera_Podium", pbm, col, mat_podium)

    sbm = bmesh.new()
    for sx, sy, h, r in ((-14, 0, 26, 13), (-2, 2, 32, 15), (10, -1, 24, 12), (20, 1, 18, 9)):
        c = bmesh.ops.create_cone(sbm, cap_ends=True, segments=6, radius1=r, radius2=0.8, depth=h)
        bmesh.ops.scale(sbm, vec=(0.75, 1.15, 1.0), verts=c["verts"])
        bmesh.ops.rotate(sbm, matrix=Matrix.Rotation(math.radians(16), 3, 'Y'), verts=c["verts"])
        bmesh.ops.translate(sbm, vec=(sx, sy, 8.0 + h * 0.48), verts=c["verts"])
    add_mesh("Opera_Sails", sbm, col, mat_sail, smooth=True)


LANDMARKS = [
    ("colosseum",        build_colosseum),
    ("venice_campanile", build_venice_campanile),
    ("leaning_tower",    build_leaning_tower),
    ("duomo_milan",      build_duomo_milan),
    ("messina_bridge",   build_messina_bridge),
    ("eiffel_tower",     build_eiffel_tower),
    ("big_ben",          build_big_ben),
    ("brandenburg_gate", build_brandenburg_gate),
    ("sagrada_familia",  build_sagrada_familia),
    ("parthenon",        build_parthenon),
    ("pyramids_giza",    build_pyramids_giza),
    ("statue_liberty",   build_statue_liberty),
    ("japan_torii",      build_japan_torii),
    ("sydney_opera",     build_sydney_opera),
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
