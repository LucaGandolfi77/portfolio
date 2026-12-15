"""
AEROSTRIKE Expanded Multi-Era & Multi-Class Fleet Generator (Blender 4.x / 5.x)
Generates 11 distinct aircraft GLBs into public/models/:
  1. f22_raptor.glb          (5th-Gen Stealth Twin-Tail Fighter)
  2. eurofighter.glb         (4.5-Gen Delta-Canard Eurofighter Typhoon)
  3. mig21_fishbed.glb       (Cold War Supersonic Delta Interceptor)
  4. sr71_blackbird.glb      (Hypersonic Twin-Nacelle Recon Jet)
  5. spitfire_mk9.glb        (WWII Elliptical-Wing Prop Fighter)
  6. p51_mustang.glb         (WWII Escort Warbird with Ventral Scoop)
  7. mq9_reaper.glb          (Armed Tactical V-Tail Pusher-Prop Drone)
  8. x47b_ucav.glb           (Stealth Tailless Flying-Wing Combat Drone)
  9. apache_heli.glb         (Attack Helicopter with Main + Tail Rotors)
 10. zeppelin_dirigible.glb  (Armored Sky Dreadnought Dirigible Airship)
 11. space_shuttle.glb       (Orbital Space Shuttle Delta-Wing Spaceplane)

Axis Convention:
  Built facing +Y in Blender -> glTF export (+Y Up) maps:
    Blender +X -> Three.js +X (Right)
    Blender +Y -> Three.js -Z (Forward / Nose)
    Blender +Z -> Three.js +Y (Up)

Usage:
  blender --background --python blender/generate_fleet.py -- --out-dir public/models
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler


def clear_scene():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images, bpy.data.collections):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def ensure_collection(name: str):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_obj(obj, collection):
    for col in list(obj.users_collection):
        col.objects.unlink(obj)
    collection.objects.link(obj)


def make_pbr_mat(name: str, rgba, metallic=0.35, roughness=0.42, emission=None, alpha=1.0):
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get("Principled BSDF") if mat.node_tree else None
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if "Alpha" in bsdf.inputs and alpha < 1.0:
            bsdf.inputs["Alpha"].default_value = alpha
        if emission is not None and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (emission[0], emission[1], emission[2], 1.0)
            if "Emission Strength" in bsdf.inputs:
                bsdf.inputs["Emission Strength"].default_value = emission[3]
    if alpha < 1.0 and hasattr(mat, "blend_method"):
        try:
            mat.blend_method = 'BLEND'
        except Exception:
            pass
    return mat


def create_empty(name: str, loc, parent, col):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'ARROWS'
    empty.empty_display_size = 0.4
    empty.location = Vector(loc)
    empty.parent = parent
    link_obj(empty, col)
    return empty


def create_mesh_obj(name: str, bm: bmesh.types.BMesh, parent, col, mat, pivot=(0.0, 0.0, 0.0), smooth=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    pivot_inv = Matrix.Translation(Vector(pivot)).inverted()
    bmesh.ops.transform(bm, matrix=pivot_inv, verts=bm.verts)

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    for poly in mesh.polygons:
        poly.use_smooth = smooth

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(pivot)
    obj.parent = parent
    if mat is not None:
        obj.data.materials.append(mat)
    link_obj(obj, col)
    return obj


def add_loft(bm: bmesh.types.BMesh, stations):
    rings = [[bm.verts.new(Vector(p)) for p in pts] for pts in stations]
    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        n = len(r0)
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def ring_oct(y, rx, rz_top, rz_bot, z_off=0.0):
    return [
        (0.0, y, z_off + rz_top),
        (rx * 0.70, y, z_off + rz_top * 0.56),
        (rx, y, z_off + 0.02),
        (rx * 0.72, y, z_off - rz_bot * 0.70),
        (0.0, y, z_off - rz_bot),
        (-rx * 0.72, y, z_off - rz_bot * 0.70),
        (-rx, y, z_off + 0.02),
        (-rx * 0.70, y, z_off + rz_top * 0.56),
    ]


def ring_cyl(y, rx, rz, z_off=0.0, sides=10):
    pts = []
    for k in range(sides):
        a = (k / sides) * math.pi * 2.0
        pts.append((math.sin(a) * rx, y, z_off + math.cos(a) * rz))
    return pts


def add_slab(bm: bmesh.types.BMesh, pts_2d, z_center, th_root, th_tip, tip_x_abs):
    top_v, bot_v = [], []
    for (x, y) in pts_2d:
        t = min(1.0, abs(x) / max(0.01, tip_x_abs))
        half = (th_root * (1.0 - t) + th_tip * t) * 0.5
        top_v.append(bm.verts.new((x, y, z_center + half)))
        bot_v.append(bm.verts.new((x, y, z_center - half)))
    bm.faces.new(top_v)
    bm.faces.new(bot_v[::-1])
    n = len(pts_2d)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((top_v[i], bot_v[i], bot_v[j], top_v[j]))


def add_fin_slab(bm: bmesh.types.BMesh, verts_3d, half_thick=0.045):
    l_v = [bm.verts.new((x - half_thick, y, z)) for (x, y, z) in verts_3d]
    r_v = [bm.verts.new((x + half_thick, y, z)) for (x, y, z) in verts_3d]
    bm.faces.new(r_v)
    bm.faces.new(l_v[::-1])
    n = len(verts_3d)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((r_v[i], l_v[i], l_v[j], r_v[j]))


def add_box(bm: bmesh.types.BMesh, center, size):
    res = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=res["verts"])
    bmesh.ops.translate(bm, vec=center, verts=res["verts"])


def add_cyl_y(bm, loc, r1, r2, length, segs=10):
    res = bmesh.ops.create_cone(bm, cap_ends=True, segments=segs, radius1=r1, radius2=r2, depth=length)
    bmesh.ops.rotate(bm, matrix=Matrix.Rotation(math.pi / 2.0, 3, 'X'), verts=res["verts"])
    bmesh.ops.translate(bm, vec=loc, verts=res["verts"])


def add_box_rot(bm, center, size, rot=(0.0, 0.0, 0.0)):
    res = bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=size, verts=res["verts"])
    if rot != (0.0, 0.0, 0.0):
        bmesh.ops.transform(bm, matrix=Euler(rot, 'XYZ').to_matrix().to_4x4(), verts=res["verts"])
    bmesh.ops.translate(bm, vec=center, verts=res["verts"])


def add_uvsphere(bm, center, radius, scale=(1.0, 1.0, 1.0), u_segs=10, v_segs=6):
    res = bmesh.ops.create_uvsphere(bm, u_segments=u_segs, v_segments=v_segs, radius=radius)
    if scale != (1.0, 1.0, 1.0):
        bmesh.ops.scale(bm, vec=scale, verts=res["verts"])
    bmesh.ops.translate(bm, vec=center, verts=res["verts"])
    return res["verts"]


def mirror_slab_pts(pts, side):
    out = [(side * x, y) for (x, y) in pts]
    return out if side > 0 else out[::-1]


def add_greeble_row(bm, x, z, ys, size_x, size_y, size_z, z_step=0.0):
    for idx, y in enumerate(ys):
        add_box(bm, (x, y, z + (idx % 2) * z_step), (size_x, size_y, size_z))


def add_torus_y(bm, center, major_r, minor_r, major_segs=20, minor_segs=6):
    cx, cy, cz = center
    rings = []
    for i in range(major_segs):
        a = (i / major_segs) * math.pi * 2.0
        ring = []
        for j in range(minor_segs):
            b = (j / minor_segs) * math.pi * 2.0
            r = major_r + math.cos(b) * minor_r
            ring.append(bm.verts.new((cx + math.cos(a) * r, cy + math.sin(b) * minor_r, cz + math.sin(a) * r)))
        rings.append(ring)
    for i in range(major_segs):
        r0 = rings[i]
        r1 = rings[(i + 1) % major_segs]
        for j in range(minor_segs):
            jn = (j + 1) % minor_segs
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))


def build_propeller(name, parent, col, pivot, radius, blades, mat_dark, spinner_dir=1.0):
    bm = bmesh.new()
    cone = bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.26, radius2=0.04, depth=0.62)
    bmesh.ops.transform(bm, matrix=Matrix.Rotation(-math.pi / 2.0 * spinner_dir, 4, 'X'), verts=cone["verts"])
    bmesh.ops.translate(bm, vec=(0.0, 0.24 * spinner_dir, 0.0), verts=cone["verts"])
    for i in range(blades):
        angle = (i / blades) * math.pi * 2.0
        blade = bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(0.14, 0.04, radius), verts=blade["verts"])
        bmesh.ops.translate(bm, vec=(0.0, 0.0, radius * 0.5), verts=blade["verts"])
        bmesh.ops.transform(bm, matrix=Matrix.Rotation(angle, 4, 'Y') @ Matrix.Rotation(0.32, 4, 'Z'), verts=blade["verts"])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(pivot)
    obj.parent = parent
    obj.data.materials.append(mat_dark)
    link_obj(obj, col)
    return obj


def add_standard_empties(root, col, exhaust, wingtip_l, wingtip_r, muzzle, hardpoints):
    create_empty("Exhaust_01", exhaust, root, col)
    create_empty("Wingtip_L", wingtip_l, root, col)
    create_empty("Wingtip_R", wingtip_r, root, col)
    create_empty("Cannon_Muzzle", muzzle, root, col)
    for idx, hp in enumerate(hardpoints, start=1):
        create_empty(f"Hardpoint_0{idx}", hp, root, col)


def add_control_quad(name, pts_2d, z_center, th_r, th_t, tip_x, pivot, root, col, mat):
    bm = bmesh.new()
    add_slab(bm, pts_2d, z_center, th_r, th_t, tip_x)
    return create_mesh_obj(name, bm, root, col, mat, pivot=pivot, smooth=False)


def export_glb(filepath: str):
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_extras=False,
        export_lights=False,
        export_cameras=False,
    )


def count_tris(col):
    total = 0
    dg = bpy.context.evaluated_depsgraph_get()
    for obj in col.objects:
        if obj.type == 'MESH':
            eo = obj.evaluated_get(dg)
            m = eo.to_mesh()
            m.calc_loop_triangles()
            total += len(m.loop_triangles)
            eo.to_mesh_clear()
    return total


# 1. F-22A RAPTOR
def build_f22_raptor(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_F22_Hull", (0.38, 0.43, 0.48), metallic=0.45, roughness=0.38)
    mat_canopy = make_pbr_mat("M_Canopy_Gold", (0.68, 0.54, 0.22), metallic=0.92, roughness=0.07, alpha=0.88)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(7.4,  0.04, 0.03, 0.03, -0.05),
        ring_oct(5.6,  0.52, 0.36, 0.28, -0.02),
        ring_oct(3.4,  0.92, 0.62, 0.42,  0.06),
        ring_oct(1.0,  1.42, 0.68, 0.52,  0.04),
        ring_oct(-2.2, 1.50, 0.64, 0.50,  0.02),
        ring_oct(-5.2, 1.18, 0.52, 0.44,  0.00),
        ring_oct(-7.0, 0.84, 0.36, 0.36,  0.00),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 1.15, 1.9), (side * 5.4, -1.65), (side * 5.4, -2.55), (side * 1.15, -2.95)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.04, 0.24, 0.06, 5.4)
        add_box(bm, (side * 1.18, 1.4, -0.06), (0.58, 2.5, 0.56))
        add_fin_slab(bm, [
            (side * 0.96, -3.0, 0.35), (side * 1.62, -5.0, 2.40),
            (side * 1.56, -5.7, 2.40), (side * 1.02, -5.1, 0.35),
        ], 0.05)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.02, segments=1, affect='EDGES', clamp_overlap=True)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [ring_oct(4.2, 0.14, 0.12, 0.02, 0.46), ring_oct(2.6, 0.54, 0.60, 0.04, 0.60), ring_oct(0.4, 0.22, 0.22, 0.02, 0.48)])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.1, -2.6), (s * 4.7, -2.5), (s * 4.7, -3.1), (s * 2.1, -3.15)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.04, 0.09, 0.05, 4.8, (s * 3.4, -2.6, 0.04), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 1.0, -4.5), (s * 3.3, -5.6), (s * 3.2, -6.4), (s * 1.0, -6.1)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.12, 0.05, 3.4, (s * 1.6, -5.25, 0.0), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [(s * 1.05, -5.15, 0.42), (s * 1.56, -5.72, 2.34), (s * 1.62, -6.30, 2.28), (s * 1.12, -5.95, 0.45)], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.32, -5.45, 1.38), smooth=False)

    add_standard_empties(root, col, (0.0, -7.1, 0.0), (-5.45, -2.4, 0.04), (5.45, -2.4, 0.04), (-0.88, 3.2, 0.14),
                         [(-3.4, -1.4, -0.22), (3.4, -1.4, -0.22), (-1.9, -0.9, -0.34), (1.9, -0.9, -0.34)])


# 2. EUROFIGHTER TYPHOON
def build_eurofighter(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Euro_Hull", (0.50, 0.54, 0.58), metallic=0.35, roughness=0.40)
    mat_canopy = make_pbr_mat("M_Canopy_Blue", (0.12, 0.28, 0.42), metallic=0.88, roughness=0.08, alpha=0.85)

    bm = bmesh.new()
    add_loft(bm, [
        ring_cyl(7.6, 0.04, 0.04, -0.05), ring_cyl(5.4, 0.54, 0.48, 0.02), ring_cyl(2.6, 0.86, 0.72, 0.06),
        ring_cyl(-1.8, 1.10, 0.76, 0.02), ring_cyl(-5.6, 0.96, 0.62, 0.00), ring_cyl(-7.1, 0.74, 0.46, 0.00),
    ])
    add_box(bm, (0.0, 1.2, -0.66), (1.15, 3.6, 0.52))
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.85, 1.1), (side * 5.25, -3.5), (side * 5.25, -4.4), (side * 0.85, -4.8)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.10, 0.24, 0.06, 5.25)
    add_fin_slab(bm, [(0.0, -2.5, 0.55), (0.0, -5.5, 3.25), (0.0, -6.3, 3.20), (0.0, -5.8, 0.55)], 0.07)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [ring_cyl(4.5, 0.16, 0.14, 0.46), ring_cyl(2.8, 0.48, 0.54, 0.66), ring_cyl(0.6, 0.18, 0.18, 0.52)])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.62, 4.4), (s * 2.05, 3.55), (s * 2.0, 2.95), (s * 0.62, 3.35)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.16, 0.10, 0.04, 2.1, (s * 0.9, 3.75, 0.16), root, col, mat_hull)
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.4, -4.55), (s * 4.8, -4.2), (s * 4.8, -4.95), (s * 1.4, -5.25)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.10, 0.10, 0.05, 4.9, (s * 3.1, -4.5, -0.10), root, col, mat_hull)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -5.85, 0.65), (0.0, -6.32, 3.15), (0.0, -7.05, 3.05), (0.0, -6.70, 0.65)], 0.05)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_hull, pivot=(0.0, -6.1, 1.9), smooth=False)

    add_standard_empties(root, col, (0.0, -7.2, 0.0), (-5.3, -4.2, -0.1), (5.3, -4.2, -0.1), (0.78, 2.8, -0.1),
                         [(-3.6, -3.2, -0.32), (3.6, -3.2, -0.32), (-2.1, -2.6, -0.34), (2.1, -2.6, -0.34)])


# 3. MiG-21bis FISHBED
def build_mig21_fishbed(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_MiG21_Silver", (0.64, 0.67, 0.69), metallic=0.72, roughness=0.30)
    mat_canopy = make_pbr_mat("M_Canopy_Tint", (0.14, 0.25, 0.28), metallic=0.80, roughness=0.10, alpha=0.84)

    bm = bmesh.new()
    add_loft(bm, [
        ring_cyl(7.8, 0.03, 0.03, 0.0), ring_cyl(6.8, 0.22, 0.22, 0.0), ring_cyl(6.6, 0.56, 0.56, 0.0),
        ring_cyl(3.2, 0.74, 0.78, 0.08), ring_cyl(-2.0, 0.80, 0.86, 0.10), ring_cyl(-5.8, 0.68, 0.68, 0.02),
        ring_cyl(-7.2, 0.52, 0.52, 0.0),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.72, 1.4), (side * 3.85, -2.1), (side * 3.85, -2.75), (side * 0.72, -2.75)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.05, 0.20, 0.06, 3.85)
    add_fin_slab(bm, [(0.0, -3.2, 0.58), (0.0, -6.1, 2.95), (0.0, -6.8, 2.90), (0.0, -6.0, 0.58)], 0.06)
    add_fin_slab(bm, [(0.0, -4.0, -0.58), (0.0, -6.3, -1.25), (0.0, -6.7, -0.58)], 0.04)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [ring_cyl(4.2, 0.14, 0.14, 0.56), ring_cyl(2.8, 0.42, 0.48, 0.74), ring_cyl(1.1, 0.26, 0.28, 0.68)])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.4, -2.72), (s * 3.65, -2.72), (s * 3.65, -3.22), (s * 1.4, -3.22)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.05, 0.09, 0.05, 3.7, (s * 2.5, -2.75, -0.05), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.62, -5.1), (s * 2.35, -6.2), (s * 2.25, -6.85), (s * 0.62, -6.4)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.02, 0.10, 0.05, 2.4, (s * 1.2, -5.85, -0.02), root, col, mat_hull)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -6.05, 0.65), (0.0, -6.82, 2.85), (0.0, -7.38, 2.78), (0.0, -6.78, 0.65)], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_hull, pivot=(0.0, -6.45, 1.75), smooth=False)

    add_standard_empties(root, col, (0.0, -7.3, 0.0), (-3.9, -2.6, -0.05), (3.9, -2.6, -0.05), (0.0, 2.1, -0.78),
                         [(-2.5, -1.6, -0.28), (2.5, -1.6, -0.28), (-1.5, -1.2, -0.32), (1.5, -1.2, -0.32)])


# 4. SR-71 BLACKBIRD (Hypersonic Mach 3+ Stealth Recon Dart)
def build_sr71_blackbird(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_black = make_pbr_mat("M_SR71_Titanium", (0.09, 0.10, 0.12), metallic=0.55, roughness=0.38)
    mat_glass = make_pbr_mat("M_SR71_Cockpit", (0.14, 0.36, 0.48), metallic=0.85, roughness=0.10, alpha=0.85)

    bm = bmesh.new()
    # Long needle-like chined fuselage
    add_loft(bm, [
        ring_oct(9.4,  0.04, 0.03, 0.03, 0.0),
        ring_oct(6.2,  0.95, 0.42, 0.24, 0.05),
        ring_oct(2.4,  1.25, 0.56, 0.34, 0.06),
        ring_oct(-3.2, 1.32, 0.54, 0.34, 0.04),
        ring_oct(-7.6, 0.92, 0.40, 0.30, 0.02),
        ring_oct(-8.8, 0.42, 0.20, 0.18, 0.0),
    ])
    # Swept ogival delta wings + twin massive outboard J58 nacelles & canted fins
    for side in (-1.0, 1.0):
        w_pts = [(side * 1.0, 2.2), (side * 5.5, -4.4), (side * 5.5, -6.2), (side * 1.0, -7.2)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.0, 0.22, 0.05, 5.5)
        # J58 engine nacelle + intake spike
        add_cyl_y(bm, (side * 2.65, -3.5, 0.06), 0.68, 0.64, 6.2, segs=12)
        add_cyl_y(bm, (side * 2.65,  0.2, 0.06), 0.10, 0.48, 1.6, segs=10)
        # Inward-canted twin tails atop nacelles
        add_fin_slab(bm, [
            (side * 2.65, -3.8, 0.65), (side * 2.25, -5.9, 2.55),
            (side * 2.25, -6.8, 2.45), (side * 2.65, -6.4, 0.65),
        ], 0.05)

    create_mesh_obj("Fuselage_Main", bm, root, col, mat_black)

    cbm = bmesh.new()
    add_loft(cbm, [ring_oct(5.2, 0.16, 0.14, 0.02, 0.42), ring_oct(3.4, 0.46, 0.48, 0.04, 0.56), ring_oct(1.5, 0.20, 0.20, 0.02, 0.46)])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_glass)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 3.4, -5.8), (s * 5.3, -6.1), (s * 5.3, -6.7), (s * 3.4, -6.5)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.08, 0.04, 5.4, (s * 4.3, -6.0, 0.0), root, col, mat_black)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 1.1, -6.9), (s * 2.1, -6.7), (s * 2.1, -7.4), (s * 1.1, -7.6)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.09, 0.05, 2.2, (s * 1.6, -7.0, 0.0), root, col, mat_black)

    add_standard_empties(root, col, (0.0, -7.2, 0.05), (-5.55, -5.8, 0.0), (5.55, -5.8, 0.0), (0.0, 6.4, -0.22),
                         [(-2.6, -2.5, -0.68), (2.6, -2.5, -0.68), (-1.4, -1.8, -0.45), (1.4, -1.8, -0.45)])


# 5. SPITFIRE Mk.IX
def build_spitfire_mk9(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_camo = make_pbr_mat("M_Spitfire_Camo", (0.28, 0.36, 0.24), metallic=0.18, roughness=0.58)
    mat_prop = make_pbr_mat("M_Prop_Black", (0.12, 0.12, 0.14), metallic=0.35, roughness=0.45)
    mat_canopy = make_pbr_mat("M_Canopy_Glass", (0.55, 0.72, 0.78), metallic=0.25, roughness=0.08, alpha=0.68)

    bm = bmesh.new()
    add_loft(bm, [
        ring_cyl(5.2, 0.34, 0.34, 0.02), ring_cyl(3.2, 0.54, 0.64, 0.06),
        ring_cyl(0.6, 0.60, 0.74, 0.04), ring_cyl(-2.6, 0.44, 0.56, 0.02), ring_cyl(-5.4, 0.16, 0.32, 0.04),
    ])
    for side in (-1.0, 1.0):
        ellip = [(side*0.55,2.15),(side*2.40,2.00),(side*4.50,1.50),(side*5.65,0.65),(side*5.60,-0.15),(side*4.20,-0.68),(side*2.10,-0.82),(side*0.55,-0.85)]
        if side < 0: ellip = ellip[::-1]
        add_slab(bm, ellip, -0.26, 0.28, 0.06, 5.65)
    add_fin_slab(bm, [(0.0, -4.1, 0.26), (0.0, -5.0, 1.82), (0.0, -5.5, 1.75), (0.0, -5.4, 0.26)], 0.055)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_camo)

    cbm = bmesh.new()
    add_loft(cbm, [ring_cyl(1.4, 0.18, 0.20, 0.54), ring_cyl(0.3, 0.40, 0.48, 0.72), ring_cyl(-0.9, 0.24, 0.28, 0.58)])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    build_propeller("Propeller_Main", root, col, (0.0, 5.35, 0.02), 1.55, 4, mat_prop, 1.0)
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.6, -0.78), (s * 4.9, -0.42), (s * 4.9, -0.88), (s * 2.6, -1.16)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.26, 0.09, 0.05, 5.0, (s * 3.7, -0.68, -0.26), root, col, mat_camo)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.22, -4.45), (s * 1.95, -4.75), (s * 1.90, -5.45), (s * 0.22, -5.45)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.12, 0.10, 0.05, 2.0, (s * 1.0, -4.85, 0.12), root, col, mat_camo)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -5.42, 0.26), (0.0, -5.52, 1.75), (0.0, -6.12, 1.48), (0.0, -6.02, 0.24)], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_camo, pivot=(0.0, -5.48, 1.0), smooth=False)

    add_standard_empties(root, col, (0.0, -5.5, 0.0), (-5.65, 0.35, -0.26), (5.65, 0.35, -0.26), (-1.85, 2.15, -0.26),
                         [(-2.9, 0.8, -0.45), (2.9, 0.8, -0.45), (-1.9, 0.9, -0.45), (1.9, 0.9, -0.45)])


# 6. P-51D MUSTANG
def build_p51_mustang(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_metal = make_pbr_mat("M_Mustang_Alu", (0.76, 0.78, 0.80), metallic=0.84, roughness=0.24)
    mat_prop = make_pbr_mat("M_Prop_Black", (0.10, 0.10, 0.12), metallic=0.35, roughness=0.45)
    mat_canopy = make_pbr_mat("M_Canopy_Bubble", (0.52, 0.70, 0.78), metallic=0.30, roughness=0.07, alpha=0.68)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(5.3, 0.34, 0.34, 0.34, 0.02), ring_oct(3.1, 0.56, 0.62, 0.60, 0.04),
        ring_oct(0.4, 0.62, 0.68, 0.64, 0.02), ring_oct(-2.4, 0.46, 0.52, 0.50, 0.02), ring_oct(-5.5, 0.18, 0.34, 0.28, 0.05),
    ])
    add_box(bm, (0.0, -0.8, -0.78), (0.68, 2.2, 0.44))
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.58, 1.95), (side * 5.75, 1.15), (side * 5.75, 0.15), (side * 0.58, -0.65)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.24, 0.28, 0.08, 5.75)
    add_fin_slab(bm, [(0.0, -3.5, 0.28), (0.0, -5.0, 1.95), (0.0, -5.6, 1.90), (0.0, -5.5, 0.28)], 0.055)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_metal)

    cbm = bmesh.new()
    add_loft(cbm, [ring_cyl(1.1, 0.16, 0.16, 0.56), ring_cyl(0.0, 0.44, 0.54, 0.78), ring_cyl(-1.3, 0.22, 0.24, 0.60)])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    build_propeller("Propeller_Main", root, col, (0.0, 5.45, 0.02), 1.62, 4, mat_prop, 1.0)
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.9, -0.26), (s * 5.5, 0.14), (s * 5.5, -0.32), (s * 2.9, -0.72)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.24, 0.09, 0.05, 5.6, (s * 4.2, -0.08, -0.24), root, col, mat_metal)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.22, -4.5), (s * 2.1, -4.8), (s * 2.05, -5.5), (s * 0.22, -5.45)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.12, 0.10, 0.05, 2.15, (s * 1.1, -4.88, 0.12), root, col, mat_metal)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -5.55, 0.28), (0.0, -5.62, 1.90), (0.0, -6.22, 1.82), (0.0, -6.15, 0.26)], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_metal, pivot=(0.0, -5.60, 1.08), smooth=False)

    add_standard_empties(root, col, (0.0, -5.6, 0.0), (-5.75, 0.65, -0.24), (5.75, 0.65, -0.24), (-2.1, 1.75, -0.24),
                         [(-3.1, 0.7, -0.44), (3.1, 0.7, -0.44), (-2.0, 0.75, -0.44), (2.0, 0.75, -0.44)])


# 7. MQ-9 REAPER DRONE
def build_mq9_reaper(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_drone = make_pbr_mat("M_Reaper_Grey", (0.58, 0.61, 0.64), metallic=0.22, roughness=0.45)
    mat_optic = make_pbr_mat("M_Sensor_Ball", (0.08, 0.12, 0.16), metallic=0.85, roughness=0.12)
    mat_prop = make_pbr_mat("M_Prop_Black", (0.12, 0.12, 0.14), metallic=0.30, roughness=0.45)

    bm = bmesh.new()
    add_loft(bm, [
        ring_cyl(5.2, 0.14, 0.14, 0.04), ring_cyl(4.0, 0.54, 0.66, 0.22), ring_cyl(2.2, 0.50, 0.56, 0.16),
        ring_cyl(-0.8, 0.42, 0.42, 0.04), ring_cyl(-4.6, 0.32, 0.32, 0.02), ring_cyl(-5.4, 0.22, 0.22, 0.02),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.42, 0.85), (side * 7.30, 0.15), (side * 7.30, -0.45), (side * 0.42, -0.65)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.0, 0.18, 0.05, 7.30)
    add_fin_slab(bm, [(0.0, -3.5, -0.25), (0.0, -4.9, -1.15), (0.0, -5.3, -1.10), (0.0, -5.1, -0.25)], 0.035)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_drone)

    sbm = bmesh.new()
    bmesh.ops.create_uvsphere(sbm, u_segments=10, v_segments=8, radius=0.28)
    create_mesh_obj("Canopy_Glass", sbm, root, col, mat_optic, pivot=(0.0, 3.6, -0.45))

    build_propeller("Propeller_Main", root, col, (0.0, -5.55, 0.02), 1.15, 4, mat_prop, -1.0)
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 3.8, -0.55), (s * 6.9, -0.42), (s * 6.9, -0.78), (s * 3.8, -0.92)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.07, 0.04, 7.0, (s * 5.3, -0.50, 0.0), root, col, mat_drone)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [(s * 0.22, -3.8, 0.18), (s * 1.95, -5.0, 1.55), (s * 1.95, -5.6, 1.52), (s * 0.22, -4.9, 0.18)], 0.045)
        create_mesh_obj(name, rbm, root, col, mat_drone, pivot=(s * 0.9, -4.6, 0.78), smooth=False)

    add_standard_empties(root, col, (0.0, -5.6, 0.0), (-7.35, -0.15, 0.0), (7.35, -0.15, 0.0), (0.0, 3.9, -0.42),
                         [(-3.2, 0.0, -0.26), (3.2, 0.0, -0.26), (-1.8, 0.05, -0.28), (1.8, 0.05, -0.28)])


# 8. X-47B PHANTOM STEALTH DRONE
def build_x47b_ucav(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_stealth = make_pbr_mat("M_X47B_Stealth", (0.20, 0.23, 0.27), metallic=0.52, roughness=0.34)
    mat_glow = make_pbr_mat("M_X47B_Sensor", (0.04, 0.55, 0.75), metallic=0.6, roughness=0.15, emission=(0.0, 0.85, 1.0, 1.8))

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(5.2, 0.06, 0.04, 0.04, 0.0), ring_oct(3.2, 1.25, 0.52, 0.34, 0.06),
        ring_oct(0.4, 2.35, 0.68, 0.40, 0.08), ring_oct(-2.4, 1.95, 0.52, 0.34, 0.04), ring_oct(-4.8, 0.78, 0.22, 0.22, 0.0),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 1.4, 2.4), (side * 6.4, -2.0), (side * 6.4, -2.85), (side * 3.8, -1.95), (side * 1.5, -3.55)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.02, 0.34, 0.06, 6.4)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.02, segments=1, affect='EDGES', clamp_overlap=True)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_stealth)

    sbm = bmesh.new()
    add_box(sbm, (0.0, 2.95, 0.42), (0.95, 0.48, 0.14))
    create_mesh_obj("Canopy_Glass", sbm, root, col, mat_glow, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 3.9, -2.0), (s * 6.1, -2.75), (s * 6.0, -3.25), (s * 3.8, -2.5)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.09, 0.05, 6.2, (s * 5.0, -2.4, 0.02), root, col, mat_stealth)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 1.4, -3.45), (s * 3.6, -2.15), (s * 3.5, -2.65), (s * 1.4, -3.95)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.10, 0.06, 3.7, (s * 2.5, -2.85, 0.02), root, col, mat_stealth)

    add_standard_empties(root, col, (0.0, -4.9, 0.02), (-6.45, -2.45, 0.02), (6.45, -2.45, 0.02), (0.0, 4.2, -0.25),
                         [(-2.2, 0.2, -0.38), (2.2, 0.2, -0.38), (-1.1, 0.4, -0.38), (1.1, 0.4, -0.38)])


# 9. AH-64 ATTACK HELICOPTER (Main Spinning Rotor + Tail Rotor + Stub Weapons Wings)
def build_apache_heli(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_olive = make_pbr_mat("M_Heli_Olive", (0.24, 0.28, 0.22), metallic=0.28, roughness=0.55)
    mat_rotor = make_pbr_mat("M_Rotor_Dark", (0.10, 0.11, 0.12), metallic=0.45, roughness=0.42)
    mat_glass = make_pbr_mat("M_Heli_Glass", (0.14, 0.30, 0.36), metallic=0.75, roughness=0.08, alpha=0.82)

    bm = bmesh.new()
    # Armored Apache forward fuselage tapering into slim tail boom
    add_loft(bm, [
        ring_oct(4.8,  0.34, 0.32, 0.28, -0.18),  # Nose TADS sensor turret
        ring_oct(3.2,  0.72, 0.72, 0.62,  0.00),  # Gunner cockpit
        ring_oct(0.4,  0.94, 0.96, 0.74,  0.06),  # Engine bay / mast base
        ring_oct(-1.8, 0.72, 0.78, 0.56,  0.08),  # Aft transition
        ring_oct(-5.8, 0.26, 0.34, 0.28,  0.36),  # Tail boom
        ring_oct(-6.8, 0.20, 0.30, 0.24,  0.42),
    ])
    # Twin side turboshaft pods
    for side in (-1.0, 1.0):
        add_cyl_y(bm, (side * 0.95, 0.0, 0.52), 0.34, 0.32, 2.8, segs=8)
        # Stub weapon wings
        w_pts = [(side * 0.75, 1.0), (side * 3.1, 0.55), (side * 3.1, -0.45), (side * 0.75, -0.65)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.15, 0.26, 0.12, 3.1)
        # Landing skids / wheel struts
        add_box(bm, (side * 0.95, 1.2, -1.05), (0.18, 2.8, 0.18))
        add_box(bm, (side * 0.85, 1.6, -0.72), (0.14, 0.16, 0.72))
        add_box(bm, (side * 0.85, 0.2, -0.72), (0.14, 0.16, 0.72))

    # Tall swept tail fin + horizontal stabilator
    add_fin_slab(bm, [(0.0, -5.6, 0.42), (0.0, -6.5, 2.15), (0.0, -7.2, 2.10), (0.0, -6.7, 0.42)], 0.07)
    add_box(bm, (0.0, -6.4, 0.45), (2.4, 0.65, 0.10))
    # Rotor mast pylon
    c = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.22, radius2=0.18, depth=0.95)
    bmesh.ops.translate(bm, vec=(0.0, 0.3, 1.45), verts=c["verts"])
    # Under-nose 30mm chain gun barrel
    add_cyl_y(bm, (0.0, 3.6, -0.82), 0.12, 0.08, 1.6, segs=6)

    create_mesh_obj("Fuselage_Main", bm, root, col, mat_olive)

    # Angular tandem armored canopy
    cbm = bmesh.new()
    add_loft(cbm, [ring_oct(3.7, 0.44, 0.34, 0.04, 0.45), ring_oct(2.1, 0.64, 0.62, 0.04, 0.62), ring_oct(0.8, 0.56, 0.56, 0.04, 0.68)])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_glass, smooth=False)

    # Spinning 4-blade Overhead Main Rotor (rotates around Z in Blender -> Y in Three.js!)
    mrbm = bmesh.new()
    hub = bmesh.ops.create_uvsphere(mrbm, u_segments=8, v_segments=6, radius=0.35)
    bmesh.ops.translate(mrbm, vec=(0, 0, 0.12), verts=hub["verts"])
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0
        bl = bmesh.ops.create_cube(mrbm, size=1.0)
        bmesh.ops.scale(mrbm, vec=(5.4, 0.32, 0.06), verts=bl["verts"])
        bmesh.ops.translate(mrbm, vec=(2.7, 0.0, 0.0), verts=bl["verts"])
        bmesh.ops.rotate(mrbm, matrix=Matrix.Rotation(ang, 3, 'Z'), verts=bl["verts"])
    create_mesh_obj("MainRotor_Main", mrbm, root, col, mat_rotor, pivot=(0.0, 0.3, 1.92), smooth=False)

    # Spinning 4-blade Side Tail Rotor (rotates around X in Blender -> X in Three.js!)
    trbm = bmesh.new()
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0
        bl = bmesh.ops.create_cube(trbm, size=1.0)
        bmesh.ops.scale(trbm, vec=(0.06, 0.16, 1.35), verts=bl["verts"])
        bmesh.ops.translate(trbm, vec=(0.0, 0.0, 0.68), verts=bl["verts"])
        bmesh.ops.rotate(trbm, matrix=Matrix.Rotation(ang, 3, 'X'), verts=bl["verts"])
    create_mesh_obj("TailRotor_Main", trbm, root, col, mat_rotor, pivot=(-0.28, -6.65, 1.65), smooth=False)

    add_standard_empties(root, col, (0.0, -1.6, 0.5), (-3.1, 0.0, -0.15), (3.1, 0.0, -0.15), (0.0, 4.4, -0.82),
                         [(-2.5, 0.1, -0.45), (2.5, 0.1, -0.45), (-1.6, 0.1, -0.45), (1.6, 0.1, -0.45)])


# 10. SKY DREADNOUGHT DIRIGIBLE (Rigid Zeppelin Airship + Gondola + Twin Outrigger Props)
def build_zeppelin_dirigible(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Zeppelin_Silver", (0.78, 0.80, 0.84), metallic=0.38, roughness=0.44)
    mat_brass = make_pbr_mat("M_Zeppelin_Trim", (0.64, 0.48, 0.24), metallic=0.72, roughness=0.35)
    mat_glass = make_pbr_mat("M_Gondola_Glass", (0.14, 0.42, 0.54), metallic=0.78, roughness=0.10, alpha=0.84)

    bm = bmesh.new()
    # Majestic elongated 18m rigid zeppelin envelope (12-sided ribbed silhouette)
    add_loft(bm, [
        ring_cyl(9.2,  0.12, 0.12, 0.65, 12),
        ring_cyl(7.6,  1.65, 1.65, 0.65, 12),
        ring_cyl(4.8,  2.75, 2.75, 0.65, 12),
        ring_cyl(0.5,  3.10, 3.10, 0.65, 12),
        ring_cyl(-4.2, 2.65, 2.65, 0.65, 12),
        ring_cyl(-7.4, 1.50, 1.50, 0.65, 12),
        ring_cyl(-9.4, 0.18, 0.18, 0.65, 12),
    ])
    # 4 Cruciform tail stabilizer fins (top, bottom, left, right)
    add_fin_slab(bm, [(0.0, -5.0, 2.6), (0.0, -7.8, 4.4), (0.0, -8.8, 4.1), (0.0, -8.0, 1.8)], 0.08)
    add_fin_slab(bm, [(0.0, -5.0, -1.2), (0.0, -7.8, -3.0), (0.0, -8.8, -2.7), (0.0, -8.0, -0.5)], 0.08)
    for side in (-1.0, 1.0):
        pts = [(side * 1.4, -5.0), (side * 4.4, -7.4), (side * 4.2, -8.6), (side * 1.0, -8.0)]
        if side < 0: pts = pts[::-1]
        add_slab(bm, pts, 0.65, 0.18, 0.08, 4.5)
        # Outrigger engine pods under hull
        add_box(bm, (side * 2.5, -0.6, -2.0), (1.8, 0.25, 0.25))
        add_cyl_y(bm, (side * 3.4, -0.6, -2.0), 0.42, 0.36, 1.8, segs=8)
    # Underslung armored command gondola hull
    add_box(bm, (0.0, 1.6, -2.85), (1.65, 5.4, 1.35))
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    # Panoramic glass command bridge at front of gondola
    gbm = bmesh.new()
    add_box(gbm, (0.0, 4.45, -2.78), (1.48, 0.95, 0.88))
    create_mesh_obj("Canopy_Glass", gbm, root, col, mat_glass, smooth=False)

    # Twin outboard spinning propellers + rear rudder
    build_propeller("Propeller_Main", root, col, (-3.4, -1.65, -2.0), 1.05, 4, mat_brass, -1.0)
    build_propeller("Propeller_R",    root, col, ( 3.4, -1.65, -2.0), 1.05, 4, mat_brass, -1.0)

    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -8.0, 1.8), (0.0, -8.8, 4.1), (0.0, -9.5, 3.8), (0.0, -8.9, 1.6)], 0.06)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_brass, pivot=(0.0, -8.4, 2.8), smooth=False)

    add_standard_empties(root, col, (0.0, -9.5, 0.65), (-4.4, -8.0, 0.65), (4.4, -8.0, 0.65), (0.0, 4.9, -3.1),
                         [(-1.2, 0.8, -3.55), (1.2, 0.8, -3.55), (-1.2, -0.6, -3.55), (1.2, -0.6, -3.55)])


# 11. ORBITAL SPACE SHUTTLE (White Thermal-Tile Delta Orbiter + Black Belly + 3 SSME Rocket Bells)
def build_space_shuttle(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_white = make_pbr_mat("M_Shuttle_White", (0.93, 0.94, 0.96), metallic=0.10, roughness=0.45)
    mat_tiles = make_pbr_mat("M_Shuttle_Tiles", (0.09, 0.10, 0.12), metallic=0.25, roughness=0.65)
    mat_glass = make_pbr_mat("M_Shuttle_FlightDeck", (0.06, 0.12, 0.18), metallic=0.90, roughness=0.06)

    bm = bmesh.new()
    # Chunky cylindrical payload-bay orbiter fuselage
    add_loft(bm, [
        ring_cyl(7.6,  0.38, 0.36, -0.10, 10),  # Blunt re-entry nose cap
        ring_cyl(5.8,  1.05, 0.95,  0.10, 10),  # Forward flight deck
        ring_cyl(3.2,  1.42, 1.38,  0.22, 10),  # Payload bay front
        ring_cyl(-3.8, 1.44, 1.38,  0.22, 10),  # Payload bay rear
        ring_cyl(-6.6, 1.32, 1.24,  0.16, 10),  # Aft engine bulkhead
    ])
    # Iconic double-delta wings (cranked leading edge!)
    for side in (-1.0, 1.0):
        w_pts = [
            (side * 1.15,  3.2),
            (side * 2.20,  0.6),
            (side * 5.85, -3.4),
            (side * 5.85, -4.6),
            (side * 1.15, -5.8),
        ]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.78, 0.42, 0.12, 5.85)
        # Twin OMS thruster pods flanking tail
        add_cyl_y(bm, (side * 1.15, -5.3, 0.78), 0.56, 0.48, 2.8, segs=8)

    # Tall iconic vertical stabilizer fin
    add_fin_slab(bm, [(0.0, -3.2, 1.45), (0.0, -5.9, 4.95), (0.0, -7.1, 4.85), (0.0, -6.5, 1.45)], 0.14)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_white)

    # Black thermal re-entry nose cap, belly heat-shield & 3 giant SSME rocket bells
    tbm = bmesh.new()
    add_box(tbm, (0.0, 0.2, -1.04), (2.4, 13.0, 0.22))
    # 3 triangularly arranged Main Engine Rocket Nozzles!
    for nx, nz in ((0.0, 0.42), (-0.68, -0.42), (0.68, -0.42)):
        add_cyl_y(tbm, (nx, -7.35, nz), 0.52, 0.24, 1.35, segs=10)
    create_mesh_obj("Thermal_Shield", tbm, root, col, mat_tiles, smooth=False)

    # Iconic wrap-around black Orbiter flight-deck windshield
    cbm = bmesh.new()
    add_box(cbm, (0.0, 5.35, 0.86), (1.42, 1.05, 0.52))
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_glass, smooth=False)

    # Trailing-edge elevons + split speedbrake rudder
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.5, -5.75), (s * 5.4, -4.6), (s * 5.4, -5.35), (s * 1.5, -6.45)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.78, 0.14, 0.08, 5.5, (s * 3.4, -5.2, -0.78), root, col, mat_tiles)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.2, -6.45), (s * 1.1, -6.45), (s * 1.1, -7.1), (s * 0.2, -7.1)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.82, 0.12, 0.10, 1.2, (s * 0.65, -6.5, -0.82), root, col, mat_tiles)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -6.55, 1.55), (0.0, -7.15, 4.82), (0.0, -7.85, 4.65), (0.0, -7.25, 1.55)], 0.10)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_white, pivot=(0.0, -6.85, 3.15), smooth=False)

    add_standard_empties(root, col, (0.0, -8.1, -0.05), (-5.9, -4.2, -0.78), (5.9, -4.2, -0.78), (0.0, 6.9, -0.55),
                         [(-3.6, -2.6, -1.05), (3.6, -2.6, -1.05), (-2.1, -1.8, -1.05), (2.1, -1.8, -1.05)])


# 12. F-35B LIGHTNING II (STOVL stealth multirole, lift-fan spine, canted tails)
def build_f35b_lightning(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_F35_Hull", (0.40, 0.45, 0.50), metallic=0.46, roughness=0.36)
    mat_fan = make_pbr_mat("M_F35_FanDoor", (0.20, 0.23, 0.27), metallic=0.52, roughness=0.42)
    mat_canopy = make_pbr_mat("M_F35_Canopy", (0.46, 0.36, 0.20), metallic=0.90, roughness=0.08, alpha=0.86)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(7.2,  0.04, 0.03, 0.03, -0.04),
        ring_oct(5.6,  0.42, 0.32, 0.26, -0.02),
        ring_oct(3.2,  0.86, 0.60, 0.44,  0.06),
        ring_oct(0.6,  1.34, 0.68, 0.52,  0.05),
        ring_oct(-2.4, 1.32, 0.64, 0.48,  0.02),
        ring_oct(-5.2, 1.02, 0.50, 0.42,  0.00),
        ring_oct(-6.8, 0.72, 0.38, 0.34,  0.00),
    ])
    for side in (-1.0, 1.0):
        add_box(bm, (side * 1.02, 0.5, 0.02), (0.62, 2.8, 0.72))
        w_pts = [(side * 1.05, 1.5), (side * 5.25, -1.7), (side * 5.25, -2.55), (side * 1.05, -2.95)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.02, 0.26, 0.06, 5.25)
        add_fin_slab(bm, [
            (side * 0.86, -3.2, 0.35), (side * 1.35, -5.3, 2.35),
            (side * 1.28, -6.0, 2.32), (side * 0.92, -5.2, 0.35),
        ], 0.05)
    # Lift-fan doors on the spine and a single stealth exhaust.
    add_box(bm, (0.0, 2.1, 0.74), (1.15, 1.5, 0.12))
    add_box(bm, (0.0, -1.8, 0.68), (0.8, 1.2, 0.08))
    add_cyl_y(bm, (0.0, -7.0, 0.0), 0.42, 0.48, 1.15, segs=10)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.3, 0.14, 0.12, 0.02, 0.46),
        ring_oct(2.7, 0.54, 0.60, 0.04, 0.58),
        ring_oct(0.8, 0.24, 0.22, 0.02, 0.48),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.0, -2.55), (s * 4.75, -2.45), (s * 4.75, -3.05), (s * 2.0, -3.1)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.10, 0.05, 4.8, (s * 3.35, -2.55, 0.02), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.8, -4.7), (s * 2.9, -5.7), (s * 2.8, -6.35), (s * 0.8, -6.0)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.12, 0.05, 3.0, (s * 1.35, -5.4, 0.0), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 1.02, -5.35, 0.45), (s * 1.34, -5.95, 2.30),
            (s * 1.40, -6.50, 2.25), (s * 1.08, -6.05, 0.45),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.20, -5.65, 1.35), smooth=False)

    add_standard_empties(root, col, (0.0, -7.75, 0.0), (-5.3, -2.2, 0.02), (5.3, -2.2, 0.02), (-1.0, 3.0, 0.12),
                         [(-3.3, -1.3, -0.22), (3.3, -1.3, -0.22), (-1.9, -0.9, -0.32), (1.9, -0.9, -0.32)])


# 13. F-14 TOMCAT (Twin-engine fleet defender, swept wings, twin tails, Phoenix truck)
def build_f14_tomcat(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_F14_Hull", (0.56, 0.60, 0.65), metallic=0.42, roughness=0.38)
    mat_dark = make_pbr_mat("M_F14_Exhaust", (0.18, 0.20, 0.24), metallic=0.60, roughness=0.38)
    mat_canopy = make_pbr_mat("M_F14_Canopy", (0.12, 0.24, 0.34), metallic=0.86, roughness=0.08, alpha=0.84)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(8.2,  0.04, 0.03, 0.03, -0.02),
        ring_oct(6.4,  0.40, 0.30, 0.26,  0.00),
        ring_oct(4.0,  0.78, 0.58, 0.48,  0.04),
        ring_oct(1.2,  1.42, 0.70, 0.52,  0.02),
        ring_oct(-2.2, 1.46, 0.68, 0.50,  0.00),
        ring_oct(-5.0, 1.20, 0.56, 0.44,  0.00),
        ring_oct(-7.4, 0.82, 0.40, 0.36,  0.00),
    ])
    for side in (-1.0, 1.0):
        add_box(bm, (side * 1.35, 0.2, 0.0), (0.70, 2.4, 0.45))
        w_pts = [(side * 1.0, 1.7), (side * 5.5, -2.2), (side * 5.5, -3.0), (side * 1.0, -2.7)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.0, 0.28, 0.07, 5.5)
        add_fin_slab(bm, [
            (side * 0.98, -4.0, 0.42), (side * 1.32, -5.7, 2.85),
            (side * 1.38, -6.5, 2.78), (side * 1.02, -5.8, 0.42),
        ], 0.05)
        add_cyl_y(bm, (side * 0.82, -4.9, 0.0), 0.52, 0.48, 3.4, segs=9)
        add_cyl_y(bm, (side * 0.82, -7.1, 0.0), 0.38, 0.46, 1.2, segs=9)
    # Long tail stabilizer plane.
    add_slab(bm, [(-3.3, -5.7), (3.3, -5.7), (2.9, -6.9), (-2.9, -6.9)], 0.35, 0.16, 0.06, 3.3)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(5.0, 0.16, 0.14, 0.02, 0.46),
        ring_oct(3.2, 0.52, 0.58, 0.04, 0.58),
        ring_oct(1.0, 0.24, 0.22, 0.02, 0.50),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.1, -2.85), (s * 5.0, -2.55), (s * 5.0, -3.15), (s * 2.1, -3.35)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.10, 0.05, 5.1, (s * 3.5, -2.85, 0.0), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.5, -6.0), (s * 3.1, -6.0), (s * 2.85, -6.95), (s * 0.5, -6.95)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.35, 0.10, 0.05, 3.2, (s * 1.65, -6.4, 0.35), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 1.10, -5.75, 0.60), (s * 1.36, -6.35, 2.76),
            (s * 1.42, -6.95, 2.70), (s * 1.16, -6.35, 0.60),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.25, -6.05, 1.65), smooth=False)

    add_standard_empties(root, col, (0.0, -8.2, 0.0), (-5.6, -2.5, 0.0), (5.6, -2.5, 0.0), (0.0, 3.4, 0.2),
                         [(-3.5, -1.2, -0.20), (3.5, -1.2, -0.20), (-2.0, -0.8, -0.30), (2.0, -0.8, -0.30)])


# 14. A-10 THUNDERBOLT II (CAS tank, straight high wing, twin engines, GAU-8 nose)
def build_a10_thunderbolt(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_A10_Hull", (0.39, 0.43, 0.37), metallic=0.32, roughness=0.48)
    mat_dark = make_pbr_mat("M_A10_Engine", (0.18, 0.20, 0.19), metallic=0.48, roughness=0.44)
    mat_canopy = make_pbr_mat("M_A10_Canopy", (0.12, 0.24, 0.28), metallic=0.76, roughness=0.10, alpha=0.84)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(7.4,  0.45, 0.38, 0.34, -0.10),
        ring_oct(5.2,  0.75, 0.62, 0.52,  0.00),
        ring_oct(2.4,  1.02, 0.72, 0.62,  0.04),
        ring_oct(-1.5, 1.00, 0.68, 0.58,  0.03),
        ring_oct(-5.0, 0.72, 0.55, 0.46,  0.02),
        ring_oct(-6.8, 0.42, 0.40, 0.34,  0.02),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.82, 1.9), (side * 6.0, 1.2), (side * 6.0, 0.2), (side * 0.82, -1.1)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.12, 0.30, 0.08, 6.0)
        add_cyl_y(bm, (side * 1.45, -2.7, 0.58), 0.62, 0.55, 3.8, segs=10)
        add_fin_slab(bm, [
            (side * 1.38, -4.6, 0.72), (side * 1.50, -6.0, 2.28),
            (side * 1.44, -6.8, 2.25), (side * 1.42, -6.2, 0.72),
        ], 0.05)
    # Twin tail plane and GAU-8 nose cannon.
    add_slab(bm, [(-3.4, -5.7), (3.4, -5.7), (2.9, -6.9), (-2.9, -6.9)], 0.78, 0.16, 0.06, 3.4)
    add_cyl_y(bm, (0.0, 5.9, -0.30), 0.34, 0.26, 2.0, segs=8)
    add_cyl_y(bm, (0.0, 6.9, -0.30), 0.14, 0.12, 2.8, segs=6)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.4, 0.18, 0.16, 0.02, 0.46),
        ring_oct(2.9, 0.56, 0.62, 0.04, 0.58),
        ring_oct(1.1, 0.26, 0.24, 0.02, 0.48),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.1, 0.95), (s * 5.7, 0.72), (s * 5.7, 0.18), (s * 2.1, 0.35)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.12, 0.10, 0.05, 5.8, (s * 3.9, 0.7, 0.12), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.5, -6.0), (s * 3.2, -6.0), (s * 2.9, -6.95), (s * 0.5, -6.95)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.78, 0.10, 0.05, 3.3, (s * 1.65, -6.4, 0.78), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 1.42, -6.18, 0.80), (s * 1.50, -6.55, 2.25),
            (s * 1.46, -7.05, 2.23), (s * 1.44, -6.65, 0.80),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.46, -6.45, 1.55), smooth=False)

    add_standard_empties(root, col, (0.0, -7.6, 0.58), (-6.1, 0.2, 0.1), (6.1, 0.2, 0.1), (0.0, 7.9, -0.30),
                         [(-4.4, 0.3, -0.05), (4.4, 0.3, -0.05), (-2.6, 0.4, -0.18), (2.6, 0.4, -0.18)])


# 15. B-2 SPIRIT (Flying-wing stealth bomber, low observable, long range)
def build_b2_spirit(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_B2_Stealth", (0.14, 0.16, 0.19), metallic=0.46, roughness=0.40)
    mat_canopy = make_pbr_mat("M_B2_Canopy", (0.08, 0.13, 0.18), metallic=0.84, roughness=0.08, alpha=0.86)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(5.8, 0.06, 0.04, 0.04, 0.0),
        ring_oct(3.9, 1.1, 0.48, 0.34, 0.06),
        ring_oct(0.6, 2.4, 0.72, 0.42, 0.08),
        ring_oct(-2.6, 2.0, 0.50, 0.34, 0.04),
        ring_oct(-5.2, 0.72, 0.22, 0.20, 0.0),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 1.0, 2.8), (side * 11.0, -2.2), (side * 10.4, -3.6), (side * 3.2, -2.2), (side * 1.0, -3.4)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.02, 0.34, 0.04, 11.0)
        # Buried engine humps and sawtooth trailing edges.
        add_box(bm, (side * 2.2, 0.7, 0.40), (1.2, 2.6, 0.40))
        add_box(bm, (side * 4.2, 0.2, 0.30), (0.9, 2.0, 0.28))
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.6, 0.12, 0.10, 0.02, 0.44),
        ring_oct(3.2, 0.48, 0.32, 0.02, 0.56),
        ring_oct(1.8, 0.20, 0.18, 0.02, 0.48),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 6.4, -2.5), (s * 10.5, -3.0), (s * 10.2, -3.55), (s * 6.2, -3.05)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.09, 0.05, 10.6, (s * 8.4, -2.85, 0.02), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 2.8, -2.65), (s * 6.2, -2.7), (s * 6.0, -3.35), (s * 2.8, -3.35)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.11, 0.05, 6.3, (s * 4.5, -2.95, 0.02), root, col, mat_hull)

    add_standard_empties(root, col, (0.0, -5.3, 0.22), (-10.9, -2.55, 0.02), (10.9, -2.55, 0.02), (0.0, 4.4, -0.10),
                         [(-6.5, 0.0, -0.34), (6.5, 0.0, -0.34), (-3.4, 0.2, -0.40), (3.4, 0.2, -0.40)])


# 16. V-22 OSPREY (Twin tiltrotor utility / rescue, high wing, twin props)
def build_v22_osprey(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_V22_Hull", (0.38, 0.42, 0.38), metallic=0.28, roughness=0.52)
    mat_prop = make_pbr_mat("M_V22_Prop", (0.10, 0.11, 0.12), metallic=0.36, roughness=0.44)
    mat_canopy = make_pbr_mat("M_V22_Canopy", (0.12, 0.26, 0.32), metallic=0.80, roughness=0.08, alpha=0.84)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(6.2, 0.05, 0.04, 0.04, 0.02),
        ring_oct(4.6, 0.68, 0.60, 0.54, 0.04),
        ring_oct(1.6, 1.05, 0.94, 0.80, 0.05),
        ring_oct(-2.0, 1.00, 0.84, 0.72, 0.05),
        ring_oct(-4.8, 0.64, 0.62, 0.50, 0.24),
        ring_oct(-6.6, 0.30, 0.35, 0.25, 0.52),
    ])
    for side in (-1.0, 1.0):
        # High-mounted straight wing.
        w_pts = [(side * 0.80, 2.0), (side * 6.2, 1.5), (side * 6.2, 0.45), (side * 0.80, -0.5)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 1.05, 0.26, 0.10, 6.2)
        # Wingtip engine nacelles.
        add_cyl_y(bm, (side * 6.25, 0.95, 1.15), 0.55, 0.50, 3.0, segs=10)
        # Tail fins and landing gear sponsons.
        add_fin_slab(bm, [
            (side * 0.35, -5.5, 0.40), (side * 0.55, -5.7, 2.40),
            (side * 0.75, -6.3, 2.35), (side * 0.65, -6.0, 0.40),
        ], 0.05)
        add_box(bm, (side * 1.2, 1.0, -0.65), (0.45, 2.2, 0.45))
    # Tail plane and rear ramp.
    add_slab(bm, [(-3.0, -5.8), (3.0, -5.8), (2.6, -6.8), (-2.6, -6.8)], 0.75, 0.16, 0.06, 3.0)
    add_box(bm, (0.0, -4.5, -0.15), (1.1, 1.3, 0.65))
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.4, 0.18, 0.16, 0.02, 0.52),
        ring_oct(2.6, 0.56, 0.52, 0.03, 0.66),
        ring_oct(0.8, 0.52, 0.46, 0.02, 0.58),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.2, 0.42), (s * 5.7, 0.66), (s * 5.7, 1.10), (s * 2.2, 1.20)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 1.05, 0.10, 0.05, 5.8, (s * 4.0, 0.72, 1.05), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.45, -6.0), (s * 2.8, -6.0), (s * 2.5, -6.85), (s * 0.45, -6.85)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.75, 0.10, 0.05, 2.9, (s * 1.55, -6.35, 0.75), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 0.60, -5.95, 0.45), (s * 0.72, -6.3, 2.34),
            (s * 0.78, -6.85, 2.30), (s * 0.68, -6.45, 0.45),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 0.68, -6.2, 1.35), smooth=False)

    build_propeller("Propeller_Main", root, col, (-6.25, 2.65, 1.15), 1.55, 4, mat_prop, 1.0)
    build_propeller("Propeller_R", root, col, (6.25, 2.65, 1.15), 1.55, 4, mat_prop, -1.0)

    add_standard_empties(root, col, (0.0, -7.2, 0.48), (-6.3, 1.1, 1.15), (6.3, 1.1, 1.15), (0.0, 4.6, 0.20),
                         [(-4.6, 0.5, 0.70), (4.6, 0.5, 0.70), (-2.6, 0.7, 0.62), (2.6, 0.7, 0.62)])


# 17. MESSERSCHMITT Bf 109 G-6 (WWII energy fighter, angular wings, single prop)
def build_bf109_gustav(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_camo = make_pbr_mat("M_Bf109_Camo", (0.43, 0.47, 0.39), metallic=0.18, roughness=0.56)
    mat_prop = make_pbr_mat("M_Bf109_Prop", (0.12, 0.12, 0.13), metallic=0.34, roughness=0.46)
    mat_canopy = make_pbr_mat("M_Bf109_Canopy", (0.50, 0.68, 0.74), metallic=0.28, roughness=0.08, alpha=0.66)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(6.6, 0.04, 0.03, 0.03, 0.0),
        ring_oct(5.4, 0.36, 0.30, 0.24, 0.02),
        ring_oct(3.0, 0.62, 0.56, 0.44, 0.05),
        ring_oct(0.2, 0.75, 0.66, 0.50, 0.05),
        ring_oct(-3.0, 0.55, 0.48, 0.38, 0.03),
        ring_oct(-6.0, 0.28, 0.32, 0.26, 0.12),
        ring_oct(-7.0, 0.18, 0.24, 0.20, 0.16),
    ])
    for side in (-1.0, 1.0):
        # Angular Bf 109 wings with squared tips.
        w_pts = [(side * 0.65, 1.9), (side * 4.45, 0.4), (side * 4.35, -0.3), (side * 3.8, 0.25), (side * 0.65, -1.0)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.10, 0.26, 0.06, 4.5)
        # Supercharger intake and tailplane.
        add_box(bm, (side * 0.42, 3.2, -0.30), (0.22, 1.0, 0.22))
        add_slab(bm, [
            (side * 0.20, -5.2), (side * 2.1, -5.65), (side * 2.0, -6.15), (side * 0.20, -5.95)
        ], 0.15, 0.14, 0.05, 2.1)
    add_fin_slab(bm, [(0.02, -4.8, 0.28), (0.04, -5.85, 1.95), (0.04, -6.45, 1.90), (0.02, -6.0, 0.28)], 0.055)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_camo)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(1.9, 0.16, 0.18, 0.02, 0.54),
        ring_oct(0.8, 0.36, 0.44, 0.03, 0.68),
        ring_oct(-0.4, 0.22, 0.26, 0.02, 0.56),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    build_propeller("Propeller_Main", root, col, (0.0, 6.55, 0.02), 1.45, 3, mat_prop, 1.0)
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.3, -0.35), (s * 4.25, 0.28), (s * 4.22, -0.34), (s * 2.3, -0.95)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.10, 0.09, 0.05, 4.35, (s * 3.25, -0.35, -0.10), root, col, mat_camo)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.25, -5.55), (s * 1.9, -5.7), (s * 1.85, -6.15), (s * 0.25, -5.95)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.15, 0.09, 0.05, 2.0, (s * 1.05, -5.85, 0.15), root, col, mat_camo)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.02, -5.95, 0.30), (0.04, -6.45, 1.88), (0.04, -6.82, 1.72), (0.02, -6.42, 0.28)], 0.04)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_camo, pivot=(0.03, -6.3, 1.15), smooth=False)

    add_standard_empties(root, col, (0.0, -7.3, 0.0), (-4.45, -0.05, -0.10), (4.45, -0.05, -0.10), (-0.8, 2.4, -0.10),
                         [(-2.6, 0.7, -0.28), (2.6, 0.7, -0.28), (-1.5, 0.8, -0.30), (1.5, 0.8, -0.30)])


# 18. SU-57 FELON (Twin-engine 5th-gen super-maneuverable air superiority fighter)
def build_su57_felon(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Su57_Hull", (0.35, 0.39, 0.43), metallic=0.46, roughness=0.37)
    mat_dark = make_pbr_mat("M_Su57_Nozzle", (0.17, 0.19, 0.22), metallic=0.58, roughness=0.40)
    mat_canopy = make_pbr_mat("M_Su57_Canopy", (0.16, 0.30, 0.38), metallic=0.88, roughness=0.07, alpha=0.86)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(7.8, 0.04, 0.03, 0.03, 0.00),
        ring_oct(6.0, 0.44, 0.32, 0.26, 0.00),
        ring_oct(3.4, 0.90, 0.62, 0.46, 0.06),
        ring_oct(0.6, 1.45, 0.74, 0.56, 0.05),
        ring_oct(-2.6, 1.42, 0.68, 0.52, 0.02),
        ring_oct(-5.4, 1.05, 0.52, 0.44, 0.00),
        ring_oct(-7.0, 0.75, 0.38, 0.34, 0.00),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 1.0, 1.9), (side * 5.7, -1.9), (side * 5.7, -2.8), (side * 1.0, -3.0)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.02, 0.26, 0.06, 5.7)
        add_box(bm, (side * 1.06, 0.5, 0.02), (0.58, 2.6, 0.68))
        add_fin_slab(bm, [
            (side * 0.88, -3.3, 0.36), (side * 1.42, -5.4, 2.42),
            (side * 1.34, -6.1, 2.36), (side * 0.94, -5.3, 0.36),
        ], 0.05)
        add_cyl_y(bm, (side * 0.78, -5.0, 0.0), 0.48, 0.44, 3.2, segs=9)
        add_cyl_y(bm, (side * 0.78, -7.25, 0.0), 0.34, 0.42, 1.1, segs=9)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.6, 0.14, 0.12, 0.02, 0.48),
        ring_oct(2.9, 0.54, 0.60, 0.04, 0.60),
        ring_oct(0.9, 0.24, 0.22, 0.02, 0.50),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.2, -2.6), (s * 5.15, -2.45), (s * 5.15, -3.05), (s * 2.2, -3.12)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.10, 0.05, 5.2, (s * 3.65, -2.6, 0.02), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.8, -4.75), (s * 3.1, -5.75), (s * 3.0, -6.4), (s * 0.8, -6.05)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.12, 0.05, 3.2, (s * 1.45, -5.45, 0.0), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 1.06, -5.35, 0.48), (s * 1.40, -6.02, 2.34),
            (s * 1.46, -6.58, 2.28), (s * 1.12, -6.08, 0.48),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.25, -5.68, 1.38), smooth=False)

    add_standard_empties(root, col, (0.0, -7.9, 0.0), (-5.75, -2.4, 0.02), (5.75, -2.4, 0.02), (-0.95, 3.2, 0.14),
                         [(-3.6, -1.35, -0.22), (3.6, -1.35, -0.22), (-2.0, -0.9, -0.32), (2.0, -0.9, -0.32)])


# 19. F-117A NIGHTHAWK (Faceted angular stealth strike aircraft, V-tail)
def build_f117_nighthawk(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_F117_Stealth", (0.09, 0.10, 0.12), metallic=0.44, roughness=0.42)
    mat_canopy = make_pbr_mat("M_F117_Canopy", (0.07, 0.11, 0.15), metallic=0.80, roughness=0.10, alpha=0.88)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(7.0, 0.04, 0.03, 0.03, 0.00),
        ring_oct(5.2, 0.50, 0.32, 0.24, 0.02),
        ring_oct(2.0, 1.35, 0.55, 0.38, 0.04),
        ring_oct(-1.0, 1.80, 0.45, 0.30, 0.02),
        ring_oct(-3.6, 1.20, 0.30, 0.22, 0.00),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 1.2, 1.8), (side * 6.4, -1.8), (side * 5.8, -3.1), (side * 1.2, -3.2)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.0, 0.26, 0.04, 6.4)
        add_fin_slab(bm, [
            (side * 0.55, -3.4, 0.30), (side * 1.75, -5.0, 2.40),
            (side * 1.65, -5.8, 2.35), (side * 0.55, -5.2, 0.25),
        ], 0.05)
    add_cyl_y(bm, (0.0, -4.9, 0.0), 0.42, 0.36, 1.4, segs=8)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_box(cbm, (0.0, 2.7, 0.34), (0.72, 1.6, 0.22))
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.6, -2.55), (s * 5.9, -2.8), (s * 5.6, -3.35), (s * 2.6, -3.15)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.09, 0.05, 6.0, (s * 4.2, -2.85, 0.0), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.9, -4.25), (s * 2.9, -4.8), (s * 2.75, -5.35), (s * 0.9, -5.25)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.10, 0.05, 3.0, (s * 1.85, -4.75, 0.02), root, col, mat_hull)

    add_standard_empties(root, col, (0.0, -5.4, 0.0), (-6.35, -2.45, 0.0), (6.35, -2.45, 0.0), (0.0, 3.2, -0.10),
                         [(-3.8, -1.2, -0.20), (3.8, -1.2, -0.20), (-2.1, -0.8, -0.26), (2.1, -0.8, -0.26)])


# 20. MQ-25 STINGRAY (Carrier-based unmanned tanker, straight high wing, V-tail)
def build_mq25_stingray(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_MQ25_Hull", (0.48, 0.52, 0.55), metallic=0.38, roughness=0.42)
    mat_dark = make_pbr_mat("M_MQ25_Intake", (0.20, 0.22, 0.25), metallic=0.50, roughness=0.40)
    mat_canopy = make_pbr_mat("M_MQ25_Sensor", (0.10, 0.16, 0.20), metallic=0.80, roughness=0.10, alpha=0.86)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(6.2, 0.06, 0.05, 0.04, 0.00),
        ring_oct(4.4, 0.42, 0.36, 0.32, 0.02),
        ring_oct(1.2, 0.62, 0.58, 0.52, 0.04),
        ring_oct(-2.0, 0.58, 0.52, 0.46, 0.03),
        ring_oct(-5.0, 0.32, 0.34, 0.28, 0.06),
        ring_oct(-5.8, 0.20, 0.24, 0.20, 0.08),
    ])
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.50, 2.4), (side * 7.0, 2.0), (side * 7.0, 1.2), (side * 0.50, -0.3)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.25, 0.20, 0.07, 7.0)
        add_fin_slab(bm, [
            (side * 0.25, -4.5, 0.25), (side * 0.90, -5.6, 1.60),
            (side * 0.86, -6.0, 1.55), (side * 0.25, -5.0, 0.25),
        ], 0.035)
    add_box(bm, (0.0, 0.3, 0.65), (0.80, 2.2, 0.30))
    add_cyl_y(bm, (0.0, -5.9, 0.05), 0.32, 0.28, 0.9, segs=8)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_box(cbm, (0.0, 3.0, 0.30), (0.52, 1.0, 0.20))
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.4, 1.22), (s * 6.6, 1.80), (s * 6.6, 1.30), (s * 2.4, 0.72)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.25, 0.09, 0.05, 6.7, (s * 4.5, 1.25, 0.25), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.24, -4.8), (s * 0.95, -5.35), (s * 0.90, -5.85), (s * 0.24, -5.35)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.30, 0.09, 0.05, 1.0, (s * 0.6, -5.3, 0.30), root, col, mat_hull)

    add_standard_empties(root, col, (0.0, -6.5, 0.05), (-7.05, 1.6, 0.25), (7.05, 1.6, 0.25), (0.0, 3.4, -0.10),
                         [(-4.2, 1.6, 0.12), (4.2, 1.6, 0.12), (-2.4, 1.2, 0.10), (2.2, 1.2, 0.10)])


# 21. F-4 PHANTOM II (Cold War twin-engine interceptor, single tall fin, heavy missiles)
def build_f4_phantom(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_F4_Hull", (0.57, 0.60, 0.64), metallic=0.42, roughness=0.38)
    mat_dark = make_pbr_mat("M_F4_Nozzle", (0.17, 0.19, 0.22), metallic=0.58, roughness=0.40)
    mat_canopy = make_pbr_mat("M_F4_Canopy", (0.14, 0.26, 0.34), metallic=0.86, roughness=0.08, alpha=0.84)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(8.4, 0.04, 0.03, 0.03, -0.02),
        ring_oct(6.6, 0.38, 0.28, 0.24, 0.00),
        ring_oct(4.2, 0.74, 0.54, 0.44, 0.04),
        ring_oct(1.2, 1.38, 0.66, 0.50, 0.02),
        ring_oct(-2.4, 1.42, 0.64, 0.48, 0.00),
        ring_oct(-5.2, 1.08, 0.52, 0.42, 0.00),
        ring_oct(-7.8, 0.72, 0.38, 0.34, 0.00),
    ])
    for side in (-1.0, 1.0):
        # Rectangular side intakes.
        add_box(bm, (side * 1.02, 0.9, -0.02), (0.62, 2.8, 0.80))
        # Low-mounted swept wings with upturned outer tips.
        w_pts = [(side * 0.95, 1.6), (side * 5.9, -1.7), (side * 5.9, -2.55), (side * 0.95, -2.65)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.28, 0.26, 0.06, 5.9)
        add_box(bm, (side * 5.65, -1.8, 0.05), (0.14, 1.8, 0.22))
        # Twin tailpipes and all-moving low tailplanes.
        add_cyl_y(bm, (side * 0.78, -5.3, 0.0), 0.46, 0.42, 3.4, segs=9)
        add_cyl_y(bm, (side * 0.78, -7.6, 0.0), 0.34, 0.42, 1.1, segs=9)
        add_slab(bm, [
            (side * 0.50, -5.7), (side * 2.9, -6.35), (side * 2.8, -6.95), (side * 0.50, -6.6)
        ], -0.32, 0.16, 0.05, 3.0)
    # Single tall swept fin.
    add_fin_slab(bm, [(0.0, -4.9, 0.35), (0.0, -6.0, 2.95), (0.0, -6.7, 2.85), (0.0, -6.0, 0.35)], 0.06)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(5.2, 0.14, 0.12, 0.02, 0.46),
        ring_oct(3.4, 0.52, 0.58, 0.04, 0.58),
        ring_oct(1.4, 0.24, 0.22, 0.02, 0.50),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.4, -2.48), (s * 5.45, -2.42), (s * 5.45, -2.98), (s * 2.4, -3.02)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.28, 0.10, 0.05, 5.5, (s * 3.9, -2.5, -0.28), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.6, -6.0), (s * 2.75, -6.35), (s * 2.7, -6.95), (s * 0.6, -6.6)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.32, 0.10, 0.05, 2.9, (s * 1.65, -6.45, -0.32), root, col, mat_hull)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -6.1, 0.40), (0.0, -6.75, 2.85), (0.0, -7.25, 2.72), (0.0, -6.75, 0.40)], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_hull, pivot=(0.0, -6.45, 1.65), smooth=False)

    add_standard_empties(root, col, (0.0, -8.4, 0.0), (-6.0, -1.9, -0.28), (6.0, -1.9, -0.28), (0.0, 3.5, -0.10),
                         [(-3.8, -1.2, -0.50), (3.8, -1.2, -0.50), (-2.1, -0.8, -0.58), (2.1, -0.8, -0.58)])


# 22. F-15E STRIKE EAGLE (Twin-engine heavy strike fighter, twin tails, conformal tanks)
def build_f15e_strike_eagle(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_F15E_Hull", (0.44, 0.49, 0.54), metallic=0.44, roughness=0.38)
    mat_tank = make_pbr_mat("M_F15E_Tank", (0.34, 0.38, 0.42), metallic=0.40, roughness=0.42)
    mat_canopy = make_pbr_mat("M_F15E_Canopy", (0.48, 0.38, 0.20), metallic=0.90, roughness=0.08, alpha=0.86)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(8.4, 0.04, 0.03, 0.03, 0.00),
        ring_oct(6.6, 0.42, 0.30, 0.26, 0.00),
        ring_oct(4.0, 0.84, 0.58, 0.46, 0.05),
        ring_oct(1.0, 1.50, 0.72, 0.54, 0.04),
        ring_oct(-2.4, 1.46, 0.68, 0.52, 0.02),
        ring_oct(-5.4, 1.08, 0.54, 0.44, 0.00),
        ring_oct(-7.6, 0.78, 0.40, 0.34, 0.00),
    ])
    for side in (-1.0, 1.0):
        add_box(bm, (side * 1.05, 0.8, 0.40), (0.66, 2.9, 0.70))
        w_pts = [(side * 1.0, 1.8), (side * 5.9, -1.9), (side * 5.9, -2.8), (side * 1.0, -3.0)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.02, 0.26, 0.06, 5.9)
        add_box(bm, (side * 1.55, 0.0, -0.28), (0.52, 2.6, 0.34))
        add_fin_slab(bm, [
            (side * 0.92, -3.4, 0.36), (side * 1.46, -5.5, 2.65),
            (side * 1.38, -6.2, 2.58), (side * 0.98, -5.35, 0.36),
        ], 0.05)
        add_cyl_y(bm, (side * 0.80, -5.5, 0.0), 0.50, 0.46, 3.4, segs=9)
        add_cyl_y(bm, (side * 0.80, -7.75, 0.0), 0.36, 0.44, 1.1, segs=9)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.8, 0.15, 0.13, 0.02, 0.48),
        ring_oct(3.0, 0.56, 0.62, 0.04, 0.60),
        ring_oct(1.0, 0.24, 0.22, 0.02, 0.50),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.3, -2.62), (s * 5.35, -2.48), (s * 5.35, -3.06), (s * 2.3, -3.14)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.10, 0.05, 5.4, (s * 3.8, -2.62, 0.02), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.8, -4.9), (s * 3.2, -5.9), (s * 3.1, -6.55), (s * 0.8, -6.2)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.12, 0.05, 3.3, (s * 1.5, -5.6, 0.0), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 1.10, -5.45, 0.48), (s * 1.44, -6.12, 2.58),
            (s * 1.50, -6.68, 2.52), (s * 1.16, -6.18, 0.48),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.29, -5.78, 1.5), smooth=False)

    add_standard_empties(root, col, (0.0, -8.5, 0.0), (-6.0, -2.4, 0.02), (6.0, -2.4, 0.02), (-0.95, 3.3, 0.14),
                         [(-3.8, -1.35, -0.22), (3.8, -1.35, -0.22), (-2.0, -0.9, -0.32), (2.0, -0.9, -0.32)])


# 23. MI-24 HIND (Armored attack helicopter gunship, twin cockpits, stub wings, tail rotor)
def build_mi24_hind(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Mi24_Hull", (0.34, 0.38, 0.28), metallic=0.26, roughness=0.55)
    mat_rotor = make_pbr_mat("M_Mi24_Rotor", (0.09, 0.10, 0.11), metallic=0.42, roughness=0.45)
    mat_glass = make_pbr_mat("M_Mi24_Glass", (0.14, 0.30, 0.34), metallic=0.76, roughness=0.08, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(4.6, 0.32, 0.30, 0.26, -0.22),
        ring_oct(3.1, 0.82, 0.76, 0.64, -0.05),
        ring_oct(0.4, 1.06, 1.02, 0.82, 0.04),
        ring_oct(-1.9, 0.76, 0.80, 0.58, 0.08),
        ring_oct(-5.8, 0.28, 0.36, 0.28, 0.38),
        ring_oct(-7.0, 0.20, 0.30, 0.24, 0.44),
    ])
    for side in (-1.0, 1.0):
        add_cyl_y(bm, (side * 1.02, 0.0, 0.58), 0.38, 0.34, 3.0, segs=8)
        # Stub wings with rocket pods.
        w_pts = [(side * 0.80, 1.0), (side * 3.4, 0.55), (side * 3.4, -0.45), (side * 0.80, -0.65)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.16, 0.28, 0.12, 3.4)
        add_cyl_y(bm, (side * 2.9, 0.05, -0.38), 0.28, 0.26, 1.5, segs=8)
        add_box(bm, (side * 1.0, 1.2, -1.05), (0.18, 2.9, 0.18))
        add_box(bm, (side * 0.9, 1.6, -0.72), (0.14, 0.16, 0.72))
        add_box(bm, (side * 0.9, 0.2, -0.72), (0.14, 0.16, 0.72))
    add_fin_slab(bm, [(0.0, -5.8, 0.44), (0.0, -6.7, 2.35), (0.0, -7.4, 2.28), (0.0, -6.9, 0.44)], 0.07)
    add_box(bm, (0.0, -6.6, 0.48), (2.7, 0.70, 0.11))
    # Rotor mast and chin gun.
    c = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.24, radius2=0.20, depth=1.0)
    bmesh.ops.translate(bm, vec=(0.0, 0.3, 1.50), verts=c["verts"])
    add_cyl_y(bm, (0.0, 3.2, -0.86), 0.14, 0.09, 1.6, segs=6)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    # Raised tandem cockpit / greenhouse.
    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(3.7, 0.34, 0.32, 0.04, 0.46),
        ring_oct(2.3, 0.62, 0.58, 0.04, 0.60),
        ring_oct(0.9, 0.58, 0.52, 0.04, 0.64),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_glass, smooth=False)

    # Five-blade main rotor.
    mrbm = bmesh.new()
    hub = bmesh.ops.create_uvsphere(mrbm, u_segments=8, v_segments=6, radius=0.36)
    bmesh.ops.translate(mrbm, vec=(0, 0, 0.12), verts=hub["verts"])
    for i in range(5):
        ang = (i / 5.0) * math.pi * 2.0
        bl = bmesh.ops.create_cube(mrbm, size=1.0)
        bmesh.ops.scale(mrbm, vec=(5.7, 0.30, 0.06), verts=bl["verts"])
        bmesh.ops.translate(mrbm, vec=(2.85, 0.0, 0.0), verts=bl["verts"])
        bmesh.ops.rotate(mrbm, matrix=Matrix.Rotation(ang, 3, 'Z'), verts=bl["verts"])
    create_mesh_obj("MainRotor_Main", mrbm, root, col, mat_rotor, pivot=(0.0, 0.3, 2.02), smooth=False)

    # Tail rotor.
    trbm = bmesh.new()
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0
        bl = bmesh.ops.create_cube(trbm, size=1.0)
        bmesh.ops.scale(trbm, vec=(0.06, 0.16, 1.30), verts=bl["verts"])
        bmesh.ops.translate(trbm, vec=(0.0, 0.0, 0.65), verts=bl["verts"])
        bmesh.ops.rotate(trbm, matrix=Matrix.Rotation(ang, 3, 'X'), verts=bl["verts"])
    create_mesh_obj("TailRotor_Main", trbm, root, col, mat_rotor, pivot=(-0.3, -6.85, 1.75), smooth=False)

    add_standard_empties(root, col, (0.0, -1.7, 0.55), (-3.5, 0.0, -0.16), (3.5, 0.0, -0.16), (0.0, 4.2, -0.86),
                         [(-2.8, 0.1, -0.46), (2.8, 0.1, -0.46), (-1.7, 0.1, -0.46), (1.7, 0.1, -0.46)])


# 24. LEONARDO M-346 MASTER (Twin-engine jet trainer / light attack, single fin, wingtip rails)
def build_m346_master(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_M346_Hull", (0.56, 0.62, 0.68), metallic=0.42, roughness=0.38)
    mat_dark = make_pbr_mat("M_M346_Intake", (0.16, 0.18, 0.21), metallic=0.56, roughness=0.42)
    mat_canopy = make_pbr_mat("M_M346_Canopy", (0.12, 0.28, 0.40), metallic=0.88, roughness=0.08, alpha=0.85)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(7.2, 0.04, 0.03, 0.03, 0.00),
        ring_oct(5.6, 0.36, 0.28, 0.24, 0.00),
        ring_oct(3.2, 0.70, 0.52, 0.42, 0.04),
        ring_oct(0.6, 1.18, 0.64, 0.48, 0.04),
        ring_oct(-2.2, 1.12, 0.60, 0.46, 0.02),
        ring_oct(-4.8, 0.84, 0.48, 0.40, 0.00),
        ring_oct(-6.8, 0.58, 0.36, 0.32, 0.00),
    ])
    for side in (-1.0, 1.0):
        add_box(bm, (side * 0.88, 0.8, 0.0), (0.50, 2.2, 0.60))
        w_pts = [(side * 0.85, 1.6), (side * 4.9, -1.6), (side * 4.9, -2.35), (side * 0.85, -2.5)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.08, 0.22, 0.06, 4.9)
        add_box(bm, (side * 4.75, -1.8, 0.08), (0.16, 1.7, 0.18))
        add_cyl_y(bm, (side * 0.42, -5.6, 0.08), 0.36, 0.34, 3.2, segs=8)
        add_cyl_y(bm, (side * 0.42, -7.25, 0.08), 0.28, 0.34, 0.9, segs=8)
    add_fin_slab(bm, [(0.0, -4.4, 0.34), (0.0, -5.6, 2.75), (0.0, -6.25, 2.68), (0.0, -5.6, 0.34)], 0.055)
    add_slab(bm, [(-2.4, -5.2), (2.4, -5.2), (2.1, -6.2), (-2.1, -6.2)], 0.34, 0.14, 0.05, 2.4)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.4, 0.15, 0.13, 0.02, 0.48),
        ring_oct(2.7, 0.54, 0.58, 0.04, 0.60),
        ring_oct(0.8, 0.24, 0.22, 0.02, 0.50),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    ibm = bmesh.new()
    add_box(ibm, (0.0, 4.2, -0.34), (0.62, 1.2, 0.36))
    create_mesh_obj("Nose_Intake", ibm, root, col, mat_dark, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.0, -2.40), (s * 4.55, -2.30), (s * 4.55, -2.85), (s * 2.0, -2.90)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.08, 0.09, 0.05, 4.6, (s * 3.25, -2.42, 0.08), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.35, -5.75), (s * 2.1, -5.72), (s * 1.95, -6.22), (s * 0.35, -6.2)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.34, 0.09, 0.05, 2.2, (s * 1.15, -5.95, 0.34), root, col, mat_hull)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -5.85, 0.40), (0.0, -6.30, 2.68), (0.0, -6.78, 2.58), (0.0, -6.45, 0.40)], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_hull, pivot=(0.0, -6.15, 1.55), smooth=False)

    add_standard_empties(root, col, (0.0, -7.7, 0.08), (-5.0, -2.0, 0.08), (5.0, -2.0, 0.08), (-0.8, 2.8, 0.00),
                         [(-3.4, -1.1, -0.16), (3.4, -1.1, -0.16), (-1.8, -0.7, -0.24), (1.8, -0.7, -0.24)])


# 25. LEONARDO MB-339A (Single-engine jet trainer / light attack, straight wings, tip tanks)
def build_mb339_frecce(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_MB339_Hull", (0.58, 0.64, 0.70), metallic=0.38, roughness=0.38)
    mat_blue = make_pbr_mat("M_MB339_Blue", (0.10, 0.28, 0.52), metallic=0.32, roughness=0.40)
    mat_canopy = make_pbr_mat("M_MB339_Canopy", (0.12, 0.26, 0.36), metallic=0.86, roughness=0.08, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(7.0, 0.04, 0.03, 0.03, 0.00),
        ring_oct(5.4, 0.38, 0.30, 0.26, 0.00),
        ring_oct(3.2, 0.68, 0.54, 0.42, 0.04),
        ring_oct(0.6, 1.08, 0.66, 0.50, 0.04),
        ring_oct(-2.2, 1.00, 0.60, 0.46, 0.02),
        ring_oct(-4.8, 0.72, 0.48, 0.38, 0.00),
        ring_oct(-6.6, 0.48, 0.36, 0.30, 0.00),
    ])
    for side in (-1.0, 1.0):
        # Straight-ish wings with classic tip fuel tanks.
        w_pts = [(side * 0.75, 1.6), (side * 5.35, 1.25), (side * 5.35, 0.35), (side * 0.75, -0.85)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.05, 0.26, 0.07, 5.35)
        add_cyl_y(bm, (side * 5.50, 0.70, 0.05), 0.34, 0.30, 2.55, segs=10)
        add_box(bm, (side * 0.95, 0.9, -0.02), (0.42, 2.0, 0.54))
    add_fin_slab(bm, [(0.0, -4.0, 0.32), (0.0, -5.3, 2.72), (0.0, -6.0, 2.64), (0.0, -5.4, 0.32)], 0.055)
    add_slab(bm, [(-2.3, -5.0), (2.3, -5.0), (2.0, -5.9), (-2.0, -5.9)], 0.32, 0.14, 0.05, 2.3)
    add_cyl_y(bm, (0.0, -5.6, 0.0), 0.44, 0.38, 2.2, segs=9)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.4, 0.15, 0.13, 0.02, 0.46),
        ring_oct(2.8, 0.54, 0.60, 0.04, 0.58),
        ring_oct(1.1, 0.28, 0.28, 0.02, 0.48),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    ibm = bmesh.new()
    add_box(ibm, (0.0, 4.0, -0.36), (0.65, 1.3, 0.36))
    create_mesh_obj("Nose_Intake", ibm, root, col, mat_blue, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.2, 0.78), (s * 5.0, 0.48), (s * 5.0, -0.04), (s * 2.2, 0.18)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.05, 0.09, 0.05, 5.1, (s * 3.55, 0.55, 0.05), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.36, -5.45), (s * 2.0, -5.45), (s * 1.85, -5.95), (s * 0.36, -5.95)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.32, 0.09, 0.05, 2.1, (s * 1.1, -5.68, 0.32), root, col, mat_hull)
    rbm = bmesh.new()
    add_fin_slab(rbm, [(0.0, -5.58, 0.38), (0.0, -6.05, 2.62), (0.0, -6.55, 2.52), (0.0, -6.2, 0.38)], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_hull, pivot=(0.0, -5.88, 1.5), smooth=False)

    add_standard_empties(root, col, (0.0, -7.3, 0.0), (-5.55, 0.4, 0.05), (5.55, 0.4, 0.05), (-0.7, 2.7, -0.05),
                         [(-3.4, 0.9, -0.16), (3.4, 0.9, -0.16), (-1.8, 1.0, -0.22), (1.8, 1.0, -0.22)])


# 26. LEONARDO AW129 MANGUSTA (Light attack helicopter, tandem cockpit, stub wings, chin gun)
def build_aw129_mangusta(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_AW129_Hull", (0.30, 0.34, 0.28), metallic=0.30, roughness=0.52)
    mat_rotor = make_pbr_mat("M_AW129_Rotor", (0.09, 0.10, 0.11), metallic=0.42, roughness=0.45)
    mat_glass = make_pbr_mat("M_AW129_Glass", (0.13, 0.29, 0.34), metallic=0.78, roughness=0.08, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(4.6, 0.28, 0.26, 0.22, -0.22),
        ring_oct(3.0, 0.66, 0.62, 0.54, -0.08),
        ring_oct(0.5, 0.86, 0.84, 0.68, 0.04),
        ring_oct(-1.8, 0.62, 0.68, 0.50, 0.08),
        ring_oct(-5.6, 0.24, 0.31, 0.24, 0.36),
        ring_oct(-6.8, 0.17, 0.26, 0.21, 0.42),
    ])
    for side in (-1.0, 1.0):
        add_cyl_y(bm, (side * 0.82, 0.0, 0.50), 0.30, 0.27, 2.6, segs=8)
        # Compact stub wings with missile pods.
        w_pts = [(side * 0.68, 0.85), (side * 2.75, 0.50), (side * 2.75, -0.32), (side * 0.68, -0.50)]
        if side < 0:
            w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.14, 0.24, 0.10, 2.75)
        add_cyl_y(bm, (side * 2.35, 0.04, -0.34), 0.24, 0.22, 1.35, segs=8)
        # Skid landing gear.
        add_box(bm, (side * 0.85, 1.1, -1.02), (0.15, 2.7, 0.15))
        add_box(bm, (side * 0.78, 1.5, -0.70), (0.12, 0.14, 0.68))
        add_box(bm, (side * 0.78, 0.2, -0.70), (0.12, 0.14, 0.68))
    add_fin_slab(bm, [(0.0, -5.6, 0.40), (0.0, -6.45, 2.20), (0.0, -7.1, 2.14), (0.0, -6.6, 0.40)], 0.06)
    add_box(bm, (0.0, -6.3, 0.44), (2.2, 0.62, 0.10))
    c = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.20, radius2=0.16, depth=0.85)
    bmesh.ops.translate(bm, vec=(0.0, 0.3, 1.38), verts=c["verts"])
    add_cyl_y(bm, (0.0, 3.25, -0.82), 0.12, 0.08, 1.5, segs=6)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(3.55, 0.28, 0.28, 0.04, 0.44),
        ring_oct(2.15, 0.54, 0.52, 0.04, 0.58),
        ring_oct(0.75, 0.50, 0.46, 0.04, 0.60),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_glass, smooth=False)

    mrbm = bmesh.new()
    hub = bmesh.ops.create_uvsphere(mrbm, u_segments=8, v_segments=6, radius=0.28)
    bmesh.ops.translate(mrbm, vec=(0, 0, 0.10), verts=hub["verts"])
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0
        bl = bmesh.ops.create_cube(mrbm, size=1.0)
        bmesh.ops.scale(mrbm, vec=(4.65, 0.22, 0.05), verts=bl["verts"])
        bmesh.ops.translate(mrbm, vec=(2.32, 0.0, 0.0), verts=bl["verts"])
        bmesh.ops.rotate(mrbm, matrix=Matrix.Rotation(ang, 3, 'Z'), verts=bl["verts"])
    create_mesh_obj("MainRotor_Main", mrbm, root, col, mat_rotor, pivot=(0.0, 0.3, 1.85), smooth=False)

    trbm = bmesh.new()
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0
        bl = bmesh.ops.create_cube(trbm, size=1.0)
        bmesh.ops.scale(trbm, vec=(0.05, 0.14, 1.10), verts=bl["verts"])
        bmesh.ops.translate(trbm, vec=(0.0, 0.0, 0.55), verts=bl["verts"])
        bmesh.ops.rotate(trbm, matrix=Matrix.Rotation(ang, 3, 'X'), verts=bl["verts"])
    create_mesh_obj("TailRotor_Main", trbm, root, col, mat_rotor, pivot=(-0.26, -6.55, 1.55), smooth=False)

    add_standard_empties(root, col, (0.0, -1.6, 0.48), (-2.85, 0.0, -0.14), (2.85, 0.0, -0.14), (0.0, 4.0, -0.82),
                         [(-2.2, 0.1, -0.42), (2.2, 0.1, -0.42), (-1.3, 0.1, -0.42), (1.3, 0.1, -0.42)])


# 27. LEONARDO AW101 MERLIN (Medium-lift SAR helicopter, 5-blade rotor, 3 engines, wheeled gear)
def build_aw101_merlin(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_AW101_Hull", (0.46, 0.50, 0.52), metallic=0.30, roughness=0.48)
    mat_dark = make_pbr_mat("M_AW101_Engine", (0.16, 0.18, 0.20), metallic=0.52, roughness=0.42)
    mat_rotor = make_pbr_mat("M_AW101_Rotor", (0.09, 0.10, 0.11), metallic=0.42, roughness=0.45)
    mat_glass = make_pbr_mat("M_AW101_Glass", (0.12, 0.26, 0.32), metallic=0.78, roughness=0.08, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(5.0, 0.38, 0.34, 0.30, -0.06),
        ring_oct(3.8, 0.86, 0.76, 0.68, 0.00),
        ring_oct(2.2, 1.24, 1.02, 0.88, 0.02),
        ring_oct(-0.6, 1.26, 1.04, 0.88, 0.02),
        ring_oct(-3.2, 1.10, 0.92, 0.76, 0.04),
        ring_oct(-5.2, 0.58, 0.56, 0.46, 0.22),
        ring_oct(-6.8, 0.26, 0.36, 0.24, 0.46),
    ])
    # Three-engine dorsal cowling and twin side intakes.
    add_box(bm, (0.0, -1.4, 1.12), (1.25, 3.8, 0.65))
    for side in (-1.0, 1.0):
        add_cyl_y(bm, (side * 0.74, -1.4, 0.86), 0.42, 0.38, 3.6, segs=9)
        # Sponsons and wheeled landing gear.
        add_box(bm, (side * 1.32, 0.2, -0.86), (0.52, 2.4, 0.46))
        add_box(bm, (side * 1.12, 1.1, -1.28), (0.18, 0.18, 0.60))
        add_cyl_y(bm, (side * 1.12, 1.1, -1.60), 0.36, 0.36, 0.22, segs=10)
        add_box(bm, (side * 1.12, -1.5, -1.22), (0.16, 0.16, 0.50))
        add_cyl_y(bm, (side * 1.12, -1.5, -1.48), 0.28, 0.28, 0.20, segs=10)
    # Tail pylon / fin and rear ramp.
    add_fin_slab(bm, [(0.0, -4.6, 0.86), (0.0, -5.7, 3.05), (0.0, -6.4, 2.95), (0.0, -5.8, 0.86)], 0.10)
    add_box(bm, (0.0, -4.3, -0.08), (1.15, 1.2, 0.62))
    c = bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.32, radius2=0.26, depth=0.95)
    bmesh.ops.translate(bm, vec=(0.0, 0.2, 1.88), verts=c["verts"])
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    # Cockpit glazing and cabin windows.
    cbm = bmesh.new()
    add_box(cbm, (0.0, 3.2, 0.56), (1.30, 1.1, 0.50))
    for side in (-1.0, 1.0):
        for idx in range(3):
            add_box(cbm, (side * 1.24, 1.2 - idx * 1.15, 0.50), (0.10, 0.72, 0.42))
    add_box(cbm, (0.0, -4.35, 0.10), (0.88, 0.70, 0.34))
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_glass, smooth=False)

    # Exhausts behind engine cowling.
    ebm = bmesh.new()
    for side in (-1.0, 1.0):
        add_cyl_y(ebm, (side * 0.74, -3.45, 1.02), 0.26, 0.22, 0.9, segs=8)
    add_cyl_y(ebm, (0.0, -3.50, 1.22), 0.28, 0.24, 0.9, segs=8)
    create_mesh_obj("Engine_Exhaust", ebm, root, col, mat_dark, smooth=False)

    mrbm = bmesh.new()
    hub = bmesh.ops.create_uvsphere(mrbm, u_segments=10, v_segments=6, radius=0.42)
    bmesh.ops.translate(mrbm, vec=(0, 0, 0.14), verts=hub["verts"])
    for i in range(5):
        ang = (i / 5.0) * math.pi * 2.0
        bl = bmesh.ops.create_cube(mrbm, size=1.0)
        bmesh.ops.scale(mrbm, vec=(6.6, 0.34, 0.07), verts=bl["verts"])
        bmesh.ops.translate(mrbm, vec=(3.3, 0.0, 0.0), verts=bl["verts"])
        bmesh.ops.rotate(mrbm, matrix=Matrix.Rotation(ang, 3, 'Z'), verts=bl["verts"])
    create_mesh_obj("MainRotor_Main", mrbm, root, col, mat_rotor, pivot=(0.0, 0.2, 2.38), smooth=False)

    trbm = bmesh.new()
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0
        bl = bmesh.ops.create_cube(trbm, size=1.0)
        bmesh.ops.scale(trbm, vec=(0.06, 0.18, 1.45), verts=bl["verts"])
        bmesh.ops.translate(trbm, vec=(0.0, 0.0, 0.72), verts=bl["verts"])
        bmesh.ops.rotate(trbm, matrix=Matrix.Rotation(ang, 3, 'X'), verts=bl["verts"])
    create_mesh_obj("TailRotor_Main", trbm, root, col, mat_rotor, pivot=(-0.34, -6.2, 1.78), smooth=False)

    add_standard_empties(root, col, (0.0, -4.4, 0.48), (-1.45, 0.0, -0.78), (1.45, 0.0, -0.78), (0.0, 4.6, -0.30),
                         [(-3.0, 0.0, -0.35), (3.0, 0.0, -0.35), (-1.8, 0.0, -0.35), (1.8, 0.0, -0.35)])


# 28. HELIOS VX-9 SOLARIS (Invented space-superiority hyperfighter, twin ion engines, forward-swept dagger wings)
def build_helios_vx9(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Solaris_Hull", (0.74, 0.80, 0.88), metallic=0.64, roughness=0.26)
    mat_dark = make_pbr_mat("M_Solaris_Dark", (0.07, 0.09, 0.13), metallic=0.72, roughness=0.34)
    mat_gold = make_pbr_mat("M_Solaris_Gold", (0.94, 0.58, 0.14), metallic=0.84, roughness=0.23)
    mat_glow = make_pbr_mat("M_Solaris_Glow", (0.10, 0.72, 1.0), metallic=0.12, roughness=0.20, emission=(0.10, 0.72, 1.0, 3.8))
    mat_canopy = make_pbr_mat("M_Solaris_Canopy", (0.06, 0.22, 0.36), metallic=0.90, roughness=0.05, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(8.4, 0.03, 0.03, 0.03, 0.00),
        ring_oct(6.6, 0.34, 0.26, 0.20, 0.00),
        ring_oct(4.5, 0.72, 0.46, 0.34, 0.04),
        ring_oct(2.2, 1.10, 0.58, 0.42, 0.02),
        ring_oct(-1.2, 1.36, 0.60, 0.44, 0.00),
        ring_oct(-4.6, 1.18, 0.52, 0.40, 0.00),
        ring_oct(-7.4, 0.86, 0.42, 0.36, 0.00),
    ])
    for side in (-1.0, 1.0):
        # Forward-swept dagger wing with layered root strake
        add_slab(bm, mirror_slab_pts([(0.95, 1.8), (5.6, -2.0), (5.35, -3.4), (0.95, -4.1)], side), -0.04, 0.26, 0.06, 5.6)
        add_slab(bm, mirror_slab_pts([(0.85, 3.3), (2.25, 1.7), (1.95, 0.7), (0.85, 1.2)], side), 0.04, 0.18, 0.05, 2.25)
        # Forward canards
        add_slab(bm, mirror_slab_pts([(0.72, 4.0), (2.15, 2.9), (2.05, 2.35), (0.72, 2.85)], side), 0.08, 0.14, 0.04, 2.15)
        # Twin outboard ion nacelles blended into the wing roots
        add_cyl_y(bm, (side * 1.42, -5.2, -0.05), 0.58, 0.64, 4.0, segs=12)
        add_cyl_y(bm, (side * 1.42, -3.25, -0.05), 0.38, 0.60, 0.8, segs=12)
        # Wingtip weapon rails
        add_box(bm, (side * 5.38, -2.55, -0.04), (0.28, 2.75, 0.22))
        # Dorsal intake humps
        add_box(bm, (side * 0.98, 1.35, 0.44), (0.42, 2.5, 0.28))
    # Layered dorsal spine / avionics ridge
    add_slab(bm, [(-0.32, 2.4), (0.32, 2.4), (0.38, -4.8), (-0.38, -4.8)], 0.58, 0.16, 0.12, 0.4)
    add_box(bm, (0.0, -6.5, 0.18), (1.45, 1.1, 0.44))
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(5.45, 0.14, 0.12, 0.02, 0.45),
        ring_oct(4.15, 0.44, 0.50, 0.04, 0.56),
        ring_oct(2.8, 0.46, 0.48, 0.03, 0.52),
        ring_oct(1.7, 0.22, 0.22, 0.02, 0.44),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    # Dark mechanical details, intakes, exhaust bells, panel plates and greebles
    dbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box(dbm, (side * 1.18, 1.45, -0.26), (0.64, 2.35, 0.36))
        add_box(dbm, (side * 1.02, 2.72, -0.06), (0.36, 0.45, 0.30))
        # Nacelle bands and vectoring exhaust bells
        for y in (-4.95, -5.65, -6.35, -7.0):
            add_cyl_y(dbm, (side * 1.42, y, -0.05), 0.70, 0.66, 0.16, segs=12)
        add_cyl_y(dbm, (side * 1.42, -7.55, -0.05), 0.56, 0.44, 1.15, segs=12)
        # Wing armor plates
        add_box_rot(dbm, (side * 2.75, -1.55, 0.055), (2.4, 0.55, 0.09), (0.0, 0.0, -0.685 * side))
        add_box_rot(dbm, (side * 4.35, -2.55, 0.035), (1.35, 0.42, 0.08), (0.0, 0.0, -0.685 * side))
        add_box(dbm, (side * 3.25, -3.0, -0.03), (0.85, 0.62, 0.22))
        # Dorsal/ventral greebles & antenna fins
        add_greeble_row(dbm, side * 0.72, 0.38, [-3.6, -2.8, -2.0, -1.1], 0.22, 0.48, 0.10, 0.02)
        add_box(dbm, (side * 0.55, -4.2, 0.33), (0.12, 1.25, 0.16))
        add_cyl_y(dbm, (side * 1.42, -7.12, -0.05), 0.36, 0.32, 0.26, segs=10)
    add_box(dbm, (0.0, -5.9, 0.48), (0.48, 1.4, 0.16))
    add_box(dbm, (0.0, 3.6, 0.30), (0.10, 1.0, 0.10))
    add_box_rot(dbm, (0.0, 5.8, 0.02), (0.05, 1.4, 0.14), (0.25, 0.0, 0.0))
    create_mesh_obj("Armor_Dark", dbm, root, col, mat_dark, smooth=False)

    gbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box_rot(gbm, (side * 3.24, -0.10, 0.11), (4.75, 0.055, 0.075), (0.0, 0.0, -0.685 * side))
        add_box(gbm, (side * 1.18, 2.58, -0.26), (0.48, 0.10, 0.24))
        add_box(gbm, (side * 2.05, -1.35, 0.055), (1.6, 0.08, 0.05))
        add_box(gbm, (side * 0.72, -1.8, 0.67), (0.05, 1.8, 0.04))
        add_box(gbm, (side * 5.38, -3.55, -0.04), (0.20, 0.10, 0.16))
    # Emerald/gold dorsal reactor line and intake/energy details
    add_box(gbm, (0.0, -1.6, 0.70), (0.10, 3.6, 0.045))
    add_box(gbm, (0.0, 5.3, 0.56), (0.06, 0.85, 0.045))
    create_mesh_obj("Energy_Glow", gbm, root, col, mat_glow, smooth=False)

    abm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box_rot(abm, (side * 3.3, -1.9, 0.09), (3.8, 0.08, 0.05), (0.0, 0.0, -0.685 * side))
        add_cyl_y(abm, (side * 1.42, -4.45, -0.05), 0.67, 0.67, 0.14, segs=12)
        add_box(abm, (side * 0.96, 2.3, 0.455), (0.36, 0.18, 0.16))
    add_box_rot(abm, (0.0, 6.7, 0.12), (0.20, 1.0, 0.05), (0.18, 0.0, 0.0))
    add_box(abm, (0.0, -0.6, 0.67), (0.28, 1.5, 0.04))
    create_mesh_obj("Gold_Trim", abm, root, col, mat_gold, smooth=False)

    glow_bm = bmesh.new()
    for side in (-1.0, 1.0):
        add_cyl_y(glow_bm, (side * 1.42, -8.16, -0.05), 0.38, 0.38, 0.10, segs=12)
        add_cyl_y(glow_bm, (side * 1.42, -8.08, -0.05), 0.24, 0.24, 0.08, segs=10)
    create_mesh_obj("Engine_Glow", glow_bm, root, col, mat_glow, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.55, -4.05), (s * 5.25, -3.38), (s * 5.18, -3.88), (s * 1.55, -4.5)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.04, 0.10, 0.05, 5.4, (s * 3.35, -3.95, -0.04), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.72, -6.15), (s * 2.45, -6.65), (s * 2.32, -7.25), (s * 0.72, -6.95)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.10, 0.05, 2.5, (s * 1.55, -6.7, 0.0), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 0.98, -4.5, 0.35), (s * 1.74, -6.7, 2.25),
            (s * 1.56, -7.45, 2.18), (s * 0.88, -5.7, 0.35),
        ], 0.045)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.3, -5.8, 1.1), smooth=False)

    add_standard_empties(root, col, (0.0, -8.35, -0.05), (-5.45, -2.55, -0.04), (5.45, -2.55, -0.04), (0.0, 6.2, 0.05),
                         [(-3.75, -1.7, -0.28), (3.75, -1.7, -0.28), (-2.2, -1.0, -0.34), (2.2, -1.0, -0.34)])


# 29. NYX SR-7 SPECTER (Invented stealth orbital strike craft, faceted obsidian wing-body, violet plasma glow, quad engines)
def build_nyx_sr7(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Specter_Hull", (0.055, 0.060, 0.080), metallic=0.70, roughness=0.27)
    mat_panel = make_pbr_mat("M_Specter_Panel", (0.115, 0.130, 0.170), metallic=0.82, roughness=0.33)
    mat_glow = make_pbr_mat("M_Specter_Glow", (0.72, 0.25, 1.0), metallic=0.10, roughness=0.22, emission=(0.72, 0.25, 1.0, 3.6))
    mat_canopy = make_pbr_mat("M_Specter_Canopy", (0.18, 0.10, 0.32), metallic=0.90, roughness=0.05, alpha=0.84)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(8.4, 0.03, 0.03, 0.03, 0.00),
        ring_oct(6.2, 0.52, 0.24, 0.18, 0.00),
        ring_oct(3.8, 1.08, 0.36, 0.28, 0.02),
        ring_oct(1.2, 1.72, 0.46, 0.36, 0.00),
        ring_oct(-2.4, 1.92, 0.44, 0.34, 0.00),
        ring_oct(-5.2, 1.72, 0.40, 0.32, 0.00),
        ring_oct(-7.4, 1.12, 0.32, 0.26, 0.00),
    ])
    for side in (-1.0, 1.0):
        # Faceted flying-wing blade with chined leading edge
        add_slab(bm, mirror_slab_pts([(1.15, 2.3), (6.2, -2.4), (5.95, -3.9), (1.15, -4.6)], side), -0.07, 0.24, 0.055, 6.2)
        add_slab(bm, mirror_slab_pts([(0.95, 4.2), (2.9, 1.7), (2.55, 0.6), (0.95, 1.0)], side), 0.04, 0.16, 0.045, 2.9)
        # Twin shoulder intake armor
        add_box(bm, (side * 1.05, 1.6, 0.28), (0.72, 2.65, 0.34))
        add_box(bm, (side * 1.35, -4.4, 0.18), (0.95, 3.2, 0.38))
        # Angular wingtip knife rails
        add_box(bm, (side * 6.0, -2.95, -0.05), (0.24, 2.45, 0.20))
    # Faceted central weapons bay / spine
    add_slab(bm, [(-0.72, 2.5), (0.72, 2.5), (0.82, -5.8), (-0.82, -5.8)], 0.26, 0.26, 0.18, 0.82)
    add_box(bm, (0.0, -7.05, 0.02), (2.95, 0.72, 0.34))
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_slab(cbm, [(-0.15, 5.55), (0.15, 5.55), (0.50, 3.65), (0.42, 2.7), (-0.42, 2.7), (-0.50, 3.65)], 0.30, 0.14, 0.09, 0.5)
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy, smooth=False)

    dbm = bmesh.new()
    for side in (-1.0, 1.0):
        # Layered stealth armor plates on wing upper surface
        add_slab(dbm, mirror_slab_pts([(1.45, 1.55), (4.95, -2.55), (4.7, -3.45), (1.45, -3.85)], side), 0.045, 0.075, 0.04, 5.0)
        add_box_rot(dbm, (side * 3.0, -2.0, 0.10), (2.85, 0.09, 0.045), (0.0, 0.0, -0.74 * side))
        add_box_rot(dbm, (side * 4.35, -2.65, 0.085), (1.45, 0.07, 0.045), (0.0, 0.0, -0.74 * side))
        # Intake grille slats and shoulder sensor blisters
        for k in range(4):
            add_box(dbm, (side * 1.02, 2.45 - k * 0.42, 0.47), (0.58, 0.13, 0.07))
        add_uvsphere(dbm, (side * 1.36, 0.9, 0.46), 0.17, (1.2, 1.0, 0.55), 10, 6)
        # Under-wing bay door frames and stabilizer pods
        add_box(dbm, (side * 2.15, -2.4, -0.32), (0.66, 2.15, 0.12))
        add_box(dbm, (side * 3.45, -3.25, -0.22), (0.95, 0.52, 0.16))
        # Quad engine housings: two per side
        for ex, er, ey in ((0.86, 0.44, -7.25), (1.74, 0.38, -7.15)):
            add_cyl_y(dbm, (side * ex, ey, 0.02), er + 0.09, er, 1.35, segs=10)
            add_cyl_y(dbm, (side * ex, ey - 0.72, 0.02), er + 0.02, er - 0.08, 0.28, segs=10)
            for yb in (ey + 0.36, ey - 0.06):
                add_cyl_y(dbm, (side * ex, yb, 0.02), er + 0.13, er + 0.10, 0.13, segs=10)
        # Dorsal greebles / EW antennas
        add_greeble_row(dbm, side * 0.62, 0.50, [-3.8, -3.0, -2.2, -1.35], 0.20, 0.45, 0.08, 0.015)
        add_box(dbm, (side * 0.42, -4.65, 0.50), (0.08, 1.15, 0.10))
        # Canted stealth fins are separate control meshes; add thin actuator strip
        add_box(dbm, (side * 0.95, -5.0, 0.30), (0.28, 1.5, 0.16))
    # Belly bay seams and nose sensor strips
    add_box(dbm, (0.0, -1.2, -0.36), (1.15, 5.4, 0.10))
    add_box(dbm, (0.0, 0.7, -0.42), (0.72, 1.1, 0.10))
    add_box(dbm, (0.0, 6.15, 0.02), (0.18, 1.0, 0.10))
    create_mesh_obj("Armor_Panels", dbm, root, col, mat_panel, smooth=False)

    gbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box_rot(gbm, (side * 3.65, -2.08, 0.13), (4.6, 0.045, 0.05), (0.0, 0.0, -0.74 * side))
        add_box(gbm, (side * 1.02, 2.55, 0.505), (0.52, 0.055, 0.04))
        add_box(gbm, (side * 2.25, -1.1, 0.095), (1.55, 0.055, 0.04))
        add_box(gbm, (side * 0.6, -2.7, 0.60), (0.045, 1.6, 0.035))
        # Bay outline glow
        add_box(gbm, (side * 0.56, -1.2, -0.41), (0.045, 5.1, 0.035))
        add_box(gbm, (side * 0.58, 1.35, -0.41), (0.045, 0.05, 0.035))
        add_box(gbm, (side * 0.58, -3.75, -0.41), (0.045, 0.05, 0.035))
        # Engine emitter cores
        for ex, er, ey in ((0.86, 0.30, -7.98), (1.74, 0.25, -7.90)):
            add_cyl_y(gbm, (side * ex, ey, 0.02), er, er, 0.08, segs=10)
    add_box(gbm, (0.0, 5.9, 0.13), (0.08, 1.15, 0.035))
    create_mesh_obj("Plasma_Glow", gbm, root, col, mat_glow, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.75, -4.55), (s * 5.85, -3.88), (s * 5.75, -4.38), (s * 1.75, -5.0)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.07, 0.09, 0.045, 5.95, (s * 3.75, -4.45, -0.07), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.65, -6.85), (s * 2.35, -6.95), (s * 2.25, -7.55), (s * 0.65, -7.5)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.04, 0.09, 0.05, 2.4, (s * 1.5, -7.2, -0.04), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 0.92, -4.55, 0.34), (s * 1.55, -6.55, 2.02),
            (s * 1.36, -7.25, 1.96), (s * 0.82, -5.65, 0.34),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.2, -5.75, 1.05), smooth=False)

    add_standard_empties(root, col, (0.0, -8.05, 0.02), (-6.08, -2.95, -0.05), (6.08, -2.95, -0.05), (0.0, 6.9, 0.03),
                         [(-4.05, -2.0, -0.32), (4.05, -2.0, -0.32), (-2.35, -1.25, -0.38), (2.35, -1.25, -0.38)])


# 30. ATLAS HK-4 LEVIATHAN (Invented heavy deep-space gunship, armored hull, twin outrigger pods, turrets, bridge, hangar bays)
def build_atlas_hk4(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Leviathan_Hull", (0.34, 0.39, 0.43), metallic=0.56, roughness=0.42)
    mat_dark = make_pbr_mat("M_Leviathan_Dark", (0.105, 0.125, 0.155), metallic=0.68, roughness=0.44)
    mat_orange = make_pbr_mat("M_Leviathan_Orange", (0.95, 0.42, 0.10), metallic=0.42, roughness=0.38)
    mat_glow = make_pbr_mat("M_Leviathan_Glow", (1.0, 0.55, 0.14), metallic=0.12, roughness=0.22, emission=(1.0, 0.55, 0.14, 3.4))
    mat_cyan = make_pbr_mat("M_Leviathan_Cyan", (0.12, 0.74, 1.0), metallic=0.12, roughness=0.22, emission=(0.12, 0.74, 1.0, 3.0))
    mat_glass = make_pbr_mat("M_Leviathan_Bridge", (0.07, 0.25, 0.34), metallic=0.90, roughness=0.05, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(10.2, 0.10, 0.12, 0.10, -0.05),
        ring_oct(8.6, 1.12, 0.82, 0.66, 0.00),
        ring_oct(6.2, 2.05, 1.18, 0.92, 0.04),
        ring_oct(2.6, 2.62, 1.36, 1.02, 0.02),
        ring_oct(-2.2, 2.78, 1.34, 1.00, 0.00),
        ring_oct(-6.1, 2.42, 1.18, 0.90, 0.00),
        ring_oct(-8.9, 1.92, 0.96, 0.78, 0.00),
    ])
    for side in (-1.0, 1.0):
        # Armored outrigger sponsons with heavy engine pods
        add_slab(bm, mirror_slab_pts([(1.95, 3.4), (5.8, -1.3), (5.65, -4.4), (1.95, -5.2)], side), -0.28, 0.42, 0.18, 5.8)
        add_cyl_y(bm, (side * 4.45, -4.65, 0.04), 0.88, 0.98, 5.4, segs=12)
        add_cyl_y(bm, (side * 4.45, -1.65, 0.04), 0.58, 0.86, 1.1, segs=12)
        # Outrigger pylon bridges
        add_box(bm, (side * 2.9, -1.2, -0.08), (1.6, 1.9, 0.52))
        add_box(bm, (side * 3.15, -4.5, 0.06), (1.1, 2.6, 0.48))
        # Dorsal armored shoulder blocks
        add_box(bm, (side * 1.45, 2.0, 1.05), (0.95, 2.8, 0.62))
        # Ventral keel armor
        add_box(bm, (side * 1.15, -1.2, -1.06), (0.80, 5.2, 0.34))
    # Stepped armored prow and dorsal bridge superstructure
    add_box(bm, (0.0, 7.6, -0.12), (1.9, 2.4, 0.86))
    add_slab(bm, [(-1.05, 5.9), (1.05, 5.9), (1.38, 2.2), (-1.38, 2.2)], 1.18, 0.72, 0.48, 1.38)
    add_box(bm, (0.0, 4.65, 1.66), (1.72, 1.15, 0.54))
    add_box(bm, (0.0, 0.6, 1.52), (1.35, 3.3, 0.48))
    # Dorsal sensor mast and aft fin base
    add_cyl_y(bm, (0.0, -5.8, 0.98), 0.44, 0.52, 2.3, segs=10)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_box(cbm, (0.0, 5.05, 1.72), (1.38, 0.18, 0.34))
    add_box(cbm, (0.0, 4.3, 1.98), (0.95, 0.16, 0.24))
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_glass, smooth=False)

    dbm = bmesh.new()
    for side in (-1.0, 1.0):
        # Engine pods armor rings, intake cowls and heavy vectoring nozzles
        for y in (-2.25, -3.15, -4.05, -5.0, -5.95, -6.85):
            add_cyl_y(dbm, (side * 4.45, y, 0.04), 1.06, 1.02, 0.22, segs=12)
        add_cyl_y(dbm, (side * 4.45, -7.58, 0.04), 0.88, 0.64, 1.35, segs=12)
        add_box(dbm, (side * 4.45, -1.25, 0.82), (0.72, 1.5, 0.22))
        # Side radiator fins
        for k in range(3):
            add_box_rot(dbm, (side * 4.92, -2.9 - k * 1.05, 0.92), (0.14, 0.86, 0.78), (0.0, 0.32 * side, 0.0))
        # Prow cheek armor and sponson edge rails
        add_box_rot(dbm, (side * 1.15, 7.1, 0.18), (0.36, 2.5, 0.44), (0.0, 0.0, -0.10 * side))
        add_box(dbm, (side * 2.45, 4.9, 0.24), (0.52, 1.5, 0.40))
        add_box_rot(dbm, (side * 4.05, -1.05, -0.14), (3.45, 0.16, 0.48), (0.0, 0.0, -0.38 * side))
        add_box_rot(dbm, (side * 4.15, -3.75, -0.10), (3.2, 0.16, 0.40), (0.0, 0.0, 0.08 * side))
        # Side turret barbettes + barrels
        for ty, tz in ((2.6, 0.78), (-1.6, 0.82), (-4.4, 0.74)):
            add_uvsphere(dbm, (side * 2.45, ty, tz), 0.44, (1.0, 1.0, 0.72), 10, 6)
            add_box(dbm, (side * 2.66, ty + 0.42, tz + 0.06), (0.46, 0.72, 0.34))
            add_cyl_y(dbm, (side * 2.72, ty + 1.42, tz + 0.06), 0.085, 0.07, 1.9, segs=8)
            add_cyl_y(dbm, (side * 2.48, ty + 1.42, tz + 0.06), 0.085, 0.07, 1.9, segs=8)
        # Ventral docking clamps / hangar rails
        add_box(dbm, (side * 1.62, -2.0, -1.12), (0.48, 3.6, 0.24))
        add_box(dbm, (side * 2.4, 0.6, -0.80), (0.62, 1.8, 0.30))
        # Greeble rows on upper hull shoulders
        add_greeble_row(dbm, side * 1.5, 1.42, [3.2, 2.4, 1.6, 0.8, -0.1], 0.28, 0.55, 0.12, 0.025)
        add_greeble_row(dbm, side * 1.15, 1.38, [-1.0, -2.0, -3.0, -4.0], 0.30, 0.65, 0.10, 0.02)
        # Antenna masts / side sensor booms
        add_box(dbm, (side * 1.88, 4.0, 1.86), (0.08, 1.9, 0.12))
        add_cyl_y(dbm, (side * 4.45, -7.12, 0.04), 0.58, 0.50, 0.24, segs=10)
    # Command bridge armor, sensor domes, dorsal turrets, hangar deck framing
    add_box(dbm, (0.0, 4.65, 2.02), (1.20, 0.86, 0.22))
    add_box(dbm, (0.0, 2.3, 1.68), (0.92, 1.3, 0.34))
    add_uvsphere(dbm, (0.0, 4.20, 2.24), 0.30, (1.1, 1.0, 0.72), 12, 6)
    add_box(dbm, (0.0, -4.1, 1.40), (1.05, 2.5, 0.38))
    for ty in (1.4, -2.0):
        add_uvsphere(dbm, (0.0, ty, 1.48), 0.48, (1.05, 1.05, 0.72), 10, 6)
        add_box(dbm, (0.0, ty + 0.35, 1.90), (0.50, 0.72, 0.34))
        add_cyl_y(dbm, (0.0, ty + 1.55, 1.98), 0.08, 0.065, 2.1, segs=8)
        add_cyl_y(dbm, (-0.18, ty + 1.55, 1.97), 0.08, 0.065, 2.1, segs=8)
    # Side hangar bay doors (dark recessed decks)
    add_box(dbm, (0.0, -4.0, -0.74), (1.34, 3.4, 0.38))
    add_box(dbm, (0.0, -7.5, -0.28), (1.68, 1.2, 0.72))
    # Armored nose antenna cluster
    add_box(dbm, (0.0, 8.9, 0.30), (0.22, 1.4, 0.16))
    add_box(dbm, (0.0, 8.2, 0.58), (0.12, 1.9, 0.12))
    add_uvsphere(dbm, (0.0, 7.2, 0.66), 0.28, (1.0, 1.2, 0.55), 10, 6)
    create_mesh_obj("Armor_Dark", dbm, root, col, mat_dark, smooth=False)

    obm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box(obm, (side * 1.76, 5.3, 0.72), (0.12, 1.8, 0.36))
        add_box(obm, (side * 2.08, 2.2, 0.20), (0.14, 1.55, 0.42))
        add_box(obm, (side * 4.45, -7.05, 0.04), (0.2, 0.18, 1.60))
        add_box(obm, (side * 4.45, -6.35, 0.04), (0.2, 0.18, 1.60))
        add_box(obm, (side * 2.45, -4.0, -0.55), (0.16, 1.8, 0.24))
    add_box(obm, (0.0, 8.55, 0.34), (0.42, 0.18, 0.28))
    add_box(obm, (0.0, -1.2, 1.76), (0.62, 1.4, 0.08))
    create_mesh_obj("Hazard_Trim", obm, root, col, mat_orange, smooth=False)

    cgbm = bmesh.new()
    add_box(cgbm, (0.0, 5.9, 1.72), (1.10, 0.06, 0.09))
    add_box(cgbm, (0.0, 0.7, 1.78), (0.82, 0.06, 0.07))
    for side in (-1.0, 1.0):
        add_box(cgbm, (side * 1.06, 4.65, 1.72), (0.06, 1.0, 0.16))
        add_box(cgbm, (side * 2.66, 4.75, 0.38), (0.05, 1.1, 0.08))
    create_mesh_obj("Sensor_Lights", cgbm, root, col, mat_cyan, smooth=False)

    glow_bm = bmesh.new()
    for side in (-1.0, 1.0):
        # Outrigger thrusters (2 per pod) + central main engines
        add_cyl_y(glow_bm, (side * 4.45, -8.28, 0.42), 0.44, 0.44, 0.12, segs=10)
        add_cyl_y(glow_bm, (side * 4.45, -8.28, -0.34), 0.44, 0.44, 0.12, segs=10)
        add_cyl_y(glow_bm, (side * 1.72, -9.02, -0.36), 0.42, 0.42, 0.12, segs=10)
        add_box(glow_bm, (side * 2.55, 4.85, 0.58), (0.06, 0.85, 0.08))
    add_cyl_y(glow_bm, (0.0, -9.05, 0.52), 0.56, 0.56, 0.12, segs=12)
    add_cyl_y(glow_bm, (0.0, -9.05, -0.22), 0.48, 0.48, 0.12, segs=12)
    create_mesh_obj("Engine_Glow", glow_bm, root, col, mat_glow, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.6, -5.1), (s * 5.55, -4.3), (s * 5.5, -5.05), (s * 2.6, -5.85)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.28, 0.14, 0.08, 5.6, (s * 4.05, -5.1, -0.28), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.7, -8.0), (s * 2.35, -8.4), (s * 2.25, -9.1), (s * 0.7, -8.9)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.05, 0.14, 0.08, 2.4, (s * 1.5, -8.5, -0.05), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 1.85, -5.8, 0.55), (s * 2.45, -7.7, 2.65),
            (s * 2.20, -8.5, 2.55), (s * 1.68, -6.8, 0.55),
        ], 0.08)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 2.02, -6.9, 1.45), smooth=False)

    add_standard_empties(root, col, (0.0, -9.25, 0.05), (-5.85, -2.8, -0.20), (5.85, -2.8, -0.20), (0.0, 8.45, 0.35),
                         [(-4.7, -2.8, -0.55), (4.7, -2.8, -0.55), (-3.1, -1.8, -0.68), (3.1, -1.8, -0.68)])


# 31. ORION C-7 COMET (Invented light space scout / recon racer, needle dart hull, single main drive + wingtip thrusters)
def build_orion_c7(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Comet_Hull", (0.78, 0.83, 0.89), metallic=0.64, roughness=0.24)
    mat_dark = make_pbr_mat("M_Comet_Dark", (0.065, 0.08, 0.11), metallic=0.74, roughness=0.32)
    mat_orange = make_pbr_mat("M_Comet_Orange", (0.96, 0.44, 0.11), metallic=0.42, roughness=0.34)
    mat_glow = make_pbr_mat("M_Comet_Glow", (0.16, 0.76, 1.0), metallic=0.10, roughness=0.20, emission=(0.16, 0.76, 1.0, 3.7))
    mat_canopy = make_pbr_mat("M_Comet_Canopy", (0.06, 0.22, 0.36), metallic=0.92, roughness=0.05, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(9.2, 0.02, 0.02, 0.02, 0.00),
        ring_oct(7.4, 0.26, 0.20, 0.16, 0.00),
        ring_oct(5.4, 0.58, 0.38, 0.28, 0.03),
        ring_oct(3.0, 0.88, 0.50, 0.36, 0.04),
        ring_oct(0.4, 1.05, 0.50, 0.38, 0.02),
        ring_oct(-3.0, 0.92, 0.44, 0.34, 0.00),
        ring_oct(-6.2, 0.72, 0.36, 0.30, 0.00),
        ring_oct(-7.4, 0.52, 0.28, 0.24, 0.00),
    ])
    for side in (-1.0, 1.0):
        add_slab(bm, mirror_slab_pts([(0.85, 1.7), (5.25, -2.9), (4.95, -3.55), (0.85, -3.9)], side), -0.02, 0.22, 0.05, 5.25)
        add_slab(bm, mirror_slab_pts([(0.8, 3.7), (2.25, 2.0), (1.95, 0.7), (0.8, 1.3)], side), 0.04, 0.15, 0.04, 2.25)
        add_slab(bm, mirror_slab_pts([(0.7, 4.4), (1.85, 3.55), (1.75, 3.05), (0.7, 3.3)], side), 0.08, 0.11, 0.03, 1.85)
        # Wingtip vector thruster pods
        add_cyl_y(bm, (side * 4.95, -3.2, -0.02), 0.26, 0.32, 2.2, segs=10)
        # Dorsal intake shoulders
        add_box(bm, (side * 0.76, 1.7, 0.34), (0.30, 2.1, 0.22))
    # Central main drive housing & dorsal spine
    add_cyl_y(bm, (0.0, -6.9, 0.02), 0.62, 0.76, 2.2, segs=12)
    add_slab(bm, [(-0.26, 2.3), (0.26, 2.3), (0.34, -4.4), (-0.34, -4.4)], 0.48, 0.12, 0.08, 0.34)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(5.8, 0.12, 0.10, 0.02, 0.40),
        ring_oct(4.6, 0.38, 0.44, 0.04, 0.50),
        ring_oct(3.3, 0.34, 0.34, 0.03, 0.46),
        ring_oct(2.5, 0.15, 0.15, 0.02, 0.38),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    dbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box(dbm, (side * 0.92, 1.9, -0.22), (0.46, 2.15, 0.28))
        add_box(dbm, (side * 0.82, 3.0, 0.02), (0.28, 0.36, 0.24))
        # Main engine bands and nozzle
        for y in (-5.75, -6.45, -7.1):
            add_cyl_y(dbm, (side * 0.0, y, 0.02), 0.80, 0.76, 0.15, segs=12)
        add_cyl_y(dbm, (0.0, -8.05, 0.02), 0.58, 0.44, 1.15, segs=12)
        # Wingtip thruster bells
        add_cyl_y(dbm, (side * 4.95, -4.45, -0.02), 0.29, 0.21, 0.55, segs=10)
        add_cyl_y(dbm, (side * 4.95, -3.85, -0.02), 0.34, 0.32, 0.18, segs=10)
        # Wing armor plates
        add_box_rot(dbm, (side * 2.7, -1.9, 0.045), (2.3, 0.45, 0.075), (0.0, 0.0, -0.80 * side))
        add_box_rot(dbm, (side * 4.15, -2.8, 0.03), (1.2, 0.36, 0.07), (0.0, 0.0, -0.80 * side))
        add_box(dbm, (side * 2.85, -2.95, -0.02), (0.72, 0.55, 0.18))
        # Greebles and antenna blade
        add_greeble_row(dbm, side * 0.54, 0.34, [-3.2, -2.4, -1.6, -0.8], 0.18, 0.44, 0.08, 0.02)
        add_box(dbm, (side * 0.38, -4.1, 0.42), (0.08, 1.05, 0.12))
        add_box_rot(dbm, (side * 1.7, 4.0, 0.03), (0.06, 1.15, 0.10), (0.16, 0.0, 0.0))
    add_box(dbm, (0.0, 5.6, 0.36), (0.08, 0.9, 0.10))
    add_box(dbm, (0.0, -5.2, 0.40), (0.42, 1.2, 0.12))
    add_cyl_y(dbm, (0.0, -2.2, -0.42), 0.34, 0.42, 1.8, segs=10)
    create_mesh_obj("Armor_Dark", dbm, root, col, mat_dark, smooth=False)

    obm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box_rot(obm, (side * 3.25, -2.15, 0.085), (3.75, 0.075, 0.045), (0.0, 0.0, -0.80 * side))
        add_box(obm, (side * 4.95, -3.0, 0.35), (0.20, 0.48, 0.10))
        add_box(obm, (side * 0.9, 2.7, 0.36), (0.32, 0.16, 0.12))
    add_cyl_y(obm, (0.0, -5.35, 0.02), 0.82, 0.82, 0.12, segs=12)
    add_box_rot(obm, (0.0, 7.2, 0.10), (0.18, 0.85, 0.05), (0.14, 0.0, 0.0))
    add_box(obm, (0.0, 0.2, 0.55), (0.22, 1.6, 0.04))
    create_mesh_obj("Racing_Trim", obm, root, col, mat_orange, smooth=False)

    glow_bm = bmesh.new()
    add_cyl_y(glow_bm, (0.0, -8.66, 0.02), 0.38, 0.38, 0.10, segs=12)
    add_cyl_y(glow_bm, (0.0, -8.58, 0.02), 0.22, 0.22, 0.08, segs=10)
    for side in (-1.0, 1.0):
        add_cyl_y(glow_bm, (side * 4.95, -4.74, -0.02), 0.22, 0.22, 0.09, segs=10)
        add_box_rot(glow_bm, (side * 3.3, -0.2, 0.10), (4.55, 0.045, 0.06), (0.0, 0.0, -0.80 * side))
        add_box(glow_bm, (side * 0.58, -1.6, 0.60), (0.045, 2.2, 0.035))
        add_box(glow_bm, (side * 0.92, 2.72, 0.36), (0.19, 0.075, 0.12))
    add_box(glow_bm, (0.0, 5.15, 0.46), (0.05, 1.0, 0.045))
    create_mesh_obj("Energy_Glow", glow_bm, root, col, mat_glow, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.5, -3.85), (s * 4.9, -3.45), (s * 4.82, -3.95), (s * 1.5, -4.35)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.02, 0.09, 0.04, 5.1, (s * 3.2, -3.9, -0.02), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.55, -6.0), (s * 2.0, -6.45), (s * 1.9, -7.0), (s * 0.55, -6.75)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.09, 0.05, 2.05, (s * 1.25, -6.5, 0.0), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 0.82, -4.5, 0.30), (s * 1.44, -6.55, 2.05),
            (s * 1.28, -7.2, 1.98), (s * 0.74, -5.5, 0.30),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.08, -5.7, 1.05), smooth=False)

    add_standard_empties(root, col, (0.0, -8.9, 0.02), (-5.12, -3.2, -0.02), (5.12, -3.2, -0.02), (0.0, 6.8, 0.0),
                         [(-3.4, -2.15, -0.24), (3.4, -2.15, -0.24), (-2.0, -1.4, -0.32), (2.0, -1.4, -0.32)])


# 32. VALKYRIE MK-II AEGIS (Invented twin-boom space escort fighter, connecting wing, canards, twin canted tails)
def build_valkyrie_mk2(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Valkyrie_Hull", (0.70, 0.76, 0.82), metallic=0.58, roughness=0.30)
    mat_dark = make_pbr_mat("M_Valkyrie_Dark", (0.08, 0.10, 0.13), metallic=0.75, roughness=0.34)
    mat_gold = make_pbr_mat("M_Valkyrie_Gold", (0.92, 0.68, 0.20), metallic=0.82, roughness=0.24)
    mat_glow = make_pbr_mat("M_Valkyrie_Glow", (0.10, 0.85, 0.72), metallic=0.10, roughness=0.20, emission=(0.10, 0.85, 0.72, 3.5))
    mat_canopy = make_pbr_mat("M_Valkyrie_Canopy", (0.06, 0.28, 0.32), metallic=0.90, roughness=0.05, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(7.6, 0.03, 0.03, 0.03, 0.00),
        ring_oct(6.0, 0.38, 0.28, 0.22, 0.00),
        ring_oct(4.0, 0.74, 0.46, 0.34, 0.04),
        ring_oct(1.8, 0.98, 0.54, 0.38, 0.02),
        ring_oct(-1.2, 0.94, 0.50, 0.38, 0.00),
        ring_oct(-4.4, 0.70, 0.38, 0.32, 0.00),
        ring_oct(-6.0, 0.46, 0.28, 0.24, 0.00),
    ])
    for side in (-1.0, 1.0):
        # Connecting wing and outer swept wing
        add_slab(bm, mirror_slab_pts([(0.72, 1.8), (5.25, -1.9), (5.0, -3.0), (0.72, -3.45)], side), 0.06, 0.24, 0.055, 5.25)
        # Escort canards
        add_slab(bm, mirror_slab_pts([(0.65, 3.7), (2.05, 2.65), (1.92, 2.15), (0.65, 2.65)], side), 0.10, 0.13, 0.04, 2.05)
        # Twin booms / long-range engine nacelles
        add_cyl_y(bm, (side * 2.35, -2.45, -0.02), 0.58, 0.63, 6.2, segs=12)
        add_cyl_y(bm, (side * 2.35, 1.25, -0.02), 0.20, 0.52, 1.45, segs=12)
        add_box(bm, (side * 2.35, -0.4, 0.40), (0.34, 1.8, 0.20))
        # Tail connecting plane
        add_slab(bm, mirror_slab_pts([(0.42, -4.9), (2.55, -5.15), (2.4, -5.9), (0.42, -5.7)], side), 0.05, 0.15, 0.06, 2.55)
        # Wingtip missile rails
        add_box(bm, (side * 5.18, -2.45, 0.06), (0.22, 1.8, 0.18))
    add_slab(bm, [(-0.28, 2.2), (0.28, 2.2), (0.34, -4.0), (-0.34, -4.0)], 0.46, 0.12, 0.08, 0.34)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(5.0, 0.12, 0.10, 0.02, 0.36),
        ring_oct(3.9, 0.42, 0.46, 0.04, 0.48),
        ring_oct(2.6, 0.36, 0.36, 0.03, 0.44),
        ring_oct(1.7, 0.16, 0.16, 0.02, 0.36),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    dbm = bmesh.new()
    for side in (-1.0, 1.0):
        # Boom intake lips, bands, nozzle and wing armor
        add_box(dbm, (side * 0.82, 1.6, -0.24), (0.44, 2.1, 0.28))
        add_cyl_y(dbm, (side * 2.35, 0.65, -0.02), 0.60, 0.57, 0.22, segs=12)
        for y in (-2.8, -3.75, -4.7, -5.35):
            add_cyl_y(dbm, (side * 2.35, y, -0.02), 0.69, 0.65, 0.16, segs=12)
        add_cyl_y(dbm, (side * 2.35, -5.85, -0.02), 0.56, 0.42, 1.15, segs=12)
        add_box_rot(dbm, (side * 2.72, -1.55, 0.105), (2.2, 0.5, 0.085), (0.0, 0.0, -0.65 * side))
        add_box_rot(dbm, (side * 4.12, -2.38, 0.09), (1.35, 0.36, 0.075), (0.0, 0.0, -0.65 * side))
        add_box(dbm, (side * 3.05, -2.85, -0.04), (0.82, 0.65, 0.20))
        # Outer boom armor and greebles
        add_box(dbm, (side * 2.72, -3.4, 0.30), (0.30, 2.2, 0.16))
        add_greeble_row(dbm, side * 2.35, 0.48, [-0.7, -1.5, -2.3], 0.29, 0.42, 0.09, 0.02)
        add_box(dbm, (side * 2.15, 2.0, 0.10), (0.10, 0.85, 0.12))
        # Underwing missile pods
        add_box(dbm, (side * 3.55, -1.95, -0.26), (0.58, 1.55, 0.22))
    add_box(dbm, (0.0, -4.7, 0.28), (0.5, 0.8, 0.16))
    add_box(dbm, (0.0, 3.0, 0.22), (0.10, 1.15, 0.10))
    create_mesh_obj("Armor_Dark", dbm, root, col, mat_dark, smooth=False)

    gbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box_rot(gbm, (side * 3.25, -0.55, 0.125), (4.3, 0.05, 0.06), (0.0, 0.0, -0.65 * side))
        add_box(gbm, (side * 2.35, 0.9, 0.56), (0.25, 0.06, 0.10))
        add_box(gbm, (side * 2.35, -1.2, 0.56), (0.05, 1.7, 0.045))
        add_box(gbm, (side * 2.35, -6.40, 0.0), (0.02, 0.02, 0.02))
        add_cyl_y(gbm, (side * 2.35, -6.46, -0.02), 0.34, 0.34, 0.09, segs=12)
        add_cyl_y(gbm, (side * 2.35, -6.38, -0.02), 0.20, 0.20, 0.07, segs=10)
        add_box(gbm, (side * 5.17, -2.4, 0.10), (0.042, 1.3, 0.055))
    add_box(gbm, (0.0, 4.2, 0.42), (0.045, 1.1, 0.045))
    add_box(gbm, (0.0, -1.8, 0.57), (0.05, 2.4, 0.04))
    create_mesh_obj("Engine_Glow", gbm, root, col, mat_glow, smooth=False)

    tbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box_rot(tbm, (side * 3.48, -0.9, 0.13), (3.4, 0.075, 0.048), (0.0, 0.0, -0.65 * side))
        add_cyl_y(tbm, (side * 2.35, -1.25, -0.02), 0.635, 0.635, 0.13, segs=12)
        add_box(tbm, (side * 0.78, 2.6, 0.34), (0.28, 0.14, 0.10))
    add_box_rot(tbm, (0.0, 6.0, 0.15), (0.18, 0.95, 0.05), (0.20, 0.0, 0.0))
    add_box(tbm, (0.0, -0.4, 0.54), (0.20, 1.35, 0.04))
    create_mesh_obj("Gold_Trim", tbm, root, col, mat_gold, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.5, -3.35), (s * 4.9, -2.95), (s * 4.8, -3.5), (s * 1.5, -3.95)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.06, 0.10, 0.045, 5.1, (s * 3.25, -3.42, 0.06), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.55, -5.55), (s * 2.05, -5.7), (s * 2.0, -6.2), (s * 0.55, -6.1)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.05, 0.10, 0.05, 2.1, (s * 1.28, -5.82, 0.05), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 2.20, -4.0, 0.48), (s * 2.62, -5.55, 2.48),
            (s * 2.46, -6.22, 2.38), (s * 2.08, -5.0, 0.48),
        ], 0.055)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 2.34, -4.85, 1.38), smooth=False)

    add_standard_empties(root, col, (0.0, -6.65, -0.02), (-5.3, -2.45, 0.06), (5.3, -2.45, 0.06), (0.0, 6.0, 0.02),
                         [(-3.9, -1.95, -0.36), (3.9, -1.95, -0.36), (-2.95, -1.2, -0.30), (2.95, -1.2, -0.30)])


# 33. NOVA R-1 PULSAR (Invented ring-drive plasma interceptor, toroidal accelerator, violet/cyan energy vanes, delta wings)
def build_nova_r1(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Pulsar_Hull", (0.68, 0.72, 0.82), metallic=0.66, roughness=0.26)
    mat_dark = make_pbr_mat("M_Pulsar_Dark", (0.07, 0.075, 0.11), metallic=0.76, roughness=0.32)
    mat_glow = make_pbr_mat("M_Pulsar_Glow", (0.82, 0.24, 1.0), metallic=0.10, roughness=0.20, emission=(0.82, 0.24, 1.0, 3.8))
    mat_cyan = make_pbr_mat("M_Pulsar_Cyan", (0.12, 0.78, 1.0), metallic=0.10, roughness=0.20, emission=(0.12, 0.78, 1.0, 3.2))
    mat_canopy = make_pbr_mat("M_Pulsar_Canopy", (0.16, 0.08, 0.28), metallic=0.92, roughness=0.05, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(8.8, 0.02, 0.02, 0.02, 0.00),
        ring_oct(7.0, 0.28, 0.22, 0.18, 0.00),
        ring_oct(5.0, 0.62, 0.42, 0.30, 0.04),
        ring_oct(2.6, 0.92, 0.54, 0.38, 0.02),
        ring_oct(-0.4, 1.08, 0.52, 0.38, 0.00),
        ring_oct(-3.8, 0.88, 0.42, 0.34, 0.00),
        ring_oct(-6.8, 0.62, 0.32, 0.28, 0.00),
    ])
    for side in (-1.0, 1.0):
        add_slab(bm, mirror_slab_pts([(0.85, 1.6), (5.2, -2.5), (4.95, -3.6), (0.85, -4.0)], side), -0.02, 0.24, 0.06, 5.2)
        add_slab(bm, mirror_slab_pts([(0.78, 3.6), (2.15, 2.0), (1.92, 0.8), (0.78, 1.3)], side), 0.06, 0.15, 0.04, 2.15)
        add_box(bm, (side * 5.0, -2.8, -0.02), (0.28, 2.45, 0.20))
        # Wing-root plasma feed channels
        add_box(bm, (side * 1.15, -0.6, 0.42), (0.20, 2.5, 0.18))
    # Twin ion cores at rear
    for side in (-1.0, 1.0):
        add_cyl_y(bm, (side * 0.72, -6.5, 0.0), 0.45, 0.54, 2.6, segs=12)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(5.6, 0.12, 0.10, 0.02, 0.42),
        ring_oct(4.4, 0.40, 0.46, 0.04, 0.52),
        ring_oct(3.1, 0.34, 0.34, 0.03, 0.46),
        ring_oct(2.3, 0.16, 0.16, 0.02, 0.38),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    # Toroidal accelerator ring and struts
    ring_bm = bmesh.new()
    add_torus_y(ring_bm, (0.0, -4.8, 0.0), 2.5, 0.23, 24, 6)
    for side in (-1.0, 1.0):
        add_box(ring_bm, (side * 1.85, -4.8, 0.0), (1.2, 0.92, 0.34))
        add_box_rot(ring_bm, (side * 4.95, -3.9, -0.02), (1.3, 0.64, 0.18), (0.0, 0.0, 0.35 * side))
    add_box(ring_bm, (0.0, -4.8, 2.0), (0.34, 0.92, 1.0))
    add_box(ring_bm, (0.0, -4.8, -2.0), (0.34, 0.92, 1.0))
    create_mesh_obj("Accelerator_Ring", ring_bm, root, col, mat_dark, smooth=False)

    dbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box(dbm, (side * 0.92, 1.8, -0.22), (0.48, 2.25, 0.30))
        # Engine bands / nozzles
        for y in (-5.4, -6.15, -6.9):
            add_cyl_y(dbm, (side * 0.72, y, 0.0), 0.60, 0.56, 0.15, segs=12)
        add_cyl_y(dbm, (side * 0.72, -7.56, 0.0), 0.48, 0.36, 1.05, segs=12)
        # Wing armor plates & greebles
        add_box_rot(dbm, (side * 2.65, -1.90, 0.065), (2.25, 0.5, 0.08), (0.0, 0.0, -0.76 * side))
        add_box_rot(dbm, (side * 4.05, -2.72, 0.05), (1.25, 0.36, 0.07), (0.0, 0.0, -0.76 * side))
        add_greeble_row(dbm, side * 0.55, 0.36, [-2.9, -2.1, -1.3], 0.18, 0.45, 0.08, 0.02)
        add_box(dbm, (side * 0.86, 3.05, 0.04), (0.30, 0.4, 0.24))
        add_box(dbm, (side * 1.05, -0.2, 0.56), (0.08, 2.3, 0.10))
    add_box(dbm, (0.0, 5.8, 0.40), (0.10, 0.95, 0.10))
    add_box(dbm, (0.0, -1.4, 0.54), (0.46, 1.3, 0.13))
    create_mesh_obj("Armor_Dark", dbm, root, col, mat_dark, smooth=False)

    # Ring energy face + engine plasma cores
    gbm = bmesh.new()
    add_torus_y(gbm, (0.0, -4.63, 0.0), 2.5, 0.085, 24, 5)
    add_torus_y(gbm, (0.0, -4.97, 0.0), 2.5, 0.065, 24, 5)
    for side in (-1.0, 1.0):
        add_cyl_y(gbm, (side * 0.72, -8.16, 0.0), 0.32, 0.32, 0.10, segs=12)
        add_cyl_y(gbm, (side * 0.72, -8.08, 0.0), 0.18, 0.18, 0.07, segs=10)
        add_box_rot(gbm, (side * 3.25, -0.35, 0.105), (4.45, 0.05, 0.06), (0.0, 0.0, -0.76 * side))
        add_box(gbm, (side * 1.15, -0.6, 0.53), (0.05, 1.6, 0.035))
        add_box(gbm, (side * 5.0, -4.06, -0.02), (0.18, 0.08, 0.16))
    create_mesh_obj("Plasma_Coil", gbm, root, col, mat_glow, smooth=False)

    cgbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box(cgbm, (side * 0.95, 2.1, 0.44), (0.24, 1.15, 0.06))
        add_box(cgbm, (side * 0.64, -1.8, 0.55), (0.035, 1.9, 0.035))
        add_box_rot(cgbm, (side * 3.55, -1.45, 0.095), (3.65, 0.04, 0.05), (0.0, 0.0, -0.76 * side))
    add_box(cgbm, (0.0, 4.9, 0.50), (0.05, 1.35, 0.04))
    create_mesh_obj("Cyan_Vanes", cgbm, root, col, mat_cyan, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.5, -3.95), (s * 4.9, -3.5), (s * 4.82, -4.0), (s * 1.5, -4.45)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.02, 0.09, 0.045, 5.1, (s * 3.2, -3.98, -0.02), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.5, -6.1), (s * 1.95, -6.55), (s * 1.85, -7.1), (s * 0.5, -6.85)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.09, 0.05, 2.0, (s * 1.22, -6.6, 0.0), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 2.45, -2.6, 0.28), (s * 3.35, -4.2, 1.95),
            (s * 3.16, -4.85, 1.88), (s * 2.28, -3.5, 0.28),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 2.84, -3.72, 1.0), smooth=False)

    add_standard_empties(root, col, (0.0, -8.4, 0.0), (-5.12, -2.8, -0.02), (5.12, -2.8, -0.02), (0.0, 6.8, 0.0),
                         [(-3.4, -2.0, -0.22), (3.4, -2.0, -0.22), (-2.0, -1.3, -0.30), (2.0, -1.3, -0.30)])


# 34. TEMPEST H-2 REAVER (Invented heavy strike interceptor, forward-swept wings, rail cannons, four engines, twin canted tails)
def build_tempest_h2(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Reaver_Hull", (0.20, 0.24, 0.27), metallic=0.62, roughness=0.36)
    mat_dark = make_pbr_mat("M_Reaver_Dark", (0.065, 0.075, 0.095), metallic=0.78, roughness=0.36)
    mat_red = make_pbr_mat("M_Reaver_Crimson", (0.78, 0.12, 0.10), metallic=0.45, roughness=0.34)
    mat_glow = make_pbr_mat("M_Reaver_Glow", (1.0, 0.26, 0.10), metallic=0.12, roughness=0.20, emission=(1.0, 0.26, 0.10, 3.5))
    mat_canopy = make_pbr_mat("M_Reaver_Canopy", (0.34, 0.10, 0.08), metallic=0.90, roughness=0.05, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(8.8, 0.04, 0.04, 0.04, 0.00),
        ring_oct(7.0, 0.52, 0.36, 0.28, 0.00),
        ring_oct(5.0, 1.05, 0.62, 0.44, 0.04),
        ring_oct(2.2, 1.48, 0.72, 0.52, 0.02),
        ring_oct(-1.4, 1.56, 0.68, 0.52, 0.00),
        ring_oct(-4.6, 1.30, 0.56, 0.44, 0.00),
        ring_oct(-7.6, 0.92, 0.42, 0.36, 0.00),
    ])
    for side in (-1.0, 1.0):
        # Forward-swept blade wings
        add_slab(bm, mirror_slab_pts([(1.0, 1.0), (5.9, 2.5), (5.6, 1.35), (1.0, -2.7)], side), 0.04, 0.30, 0.07, 5.9)
        # Angled wing-root strakes
        add_slab(bm, mirror_slab_pts([(0.9, 3.8), (2.65, 1.6), (2.3, 0.2), (0.9, 0.9)], side), 0.08, 0.22, 0.06, 2.65)
        # Twin central engine + wing-root engines
        add_cyl_y(bm, (side * 0.86, -6.4, 0.0), 0.62, 0.72, 3.4, segs=12)
        add_cyl_y(bm, (side * 2.65, -4.0, 0.04), 0.48, 0.58, 3.4, segs=12)
        add_cyl_y(bm, (side * 2.65, -2.1, 0.04), 0.22, 0.46, 0.9, segs=10)
        # Wingtip rail accents
        add_box(bm, (side * 5.65, 1.75, 0.04), (0.26, 2.15, 0.20))
        # Dorsal intake shoulders
        add_box(bm, (side * 1.08, 2.1, 0.48), (0.52, 2.8, 0.32))
    # Dorsal spine & razor nose probe
    add_slab(bm, [(-0.42, 2.8), (0.42, 2.8), (0.52, -5.6), (-0.52, -5.6)], 0.62, 0.20, 0.12, 0.52)
    add_box(bm, (0.0, 9.6, 0.02), (0.14, 2.1, 0.12))
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(5.5, 0.14, 0.12, 0.02, 0.46),
        ring_oct(4.2, 0.52, 0.56, 0.04, 0.58),
        ring_oct(2.8, 0.46, 0.44, 0.03, 0.52),
        ring_oct(1.7, 0.18, 0.18, 0.02, 0.44),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    dbm = bmesh.new()
    for side in (-1.0, 1.0):
        # Rail cannon housings and long accelerator barrels
        add_box(dbm, (side * 1.58, 4.4, -0.12), (0.52, 3.7, 0.48))
        add_cyl_y(dbm, (side * 1.58, 8.2, -0.12), 0.155, 0.105, 4.9, segs=8)
        for y in (5.9, 6.7, 7.5):
            add_box(dbm, (side * 1.58, y, -0.12), (0.46, 0.22, 0.34))
        # Engine bands / nozzle shells
        for y in (-5.2, -6.0, -6.8, -7.5):
            add_cyl_y(dbm, (side * 0.86, y, 0.0), 0.78, 0.74, 0.16, segs=12)
        add_cyl_y(dbm, (side * 0.86, -7.95, 0.0), 0.58, 0.42, 1.15, segs=12)
        for y in (-3.4, -4.2, -5.0, -5.6):
            add_cyl_y(dbm, (side * 2.65, y, 0.04), 0.62, 0.58, 0.15, segs=12)
        add_cyl_y(dbm, (side * 2.65, -5.85, 0.04), 0.46, 0.34, 1.0, segs=12)
        # Wing armor plates along forward-swept blades
        add_box_rot(dbm, (side * 3.3, 0.35, 0.14), (3.6, 0.62, 0.12), (0.0, 0.0, 0.26 * side))
        add_box_rot(dbm, (side * 4.5, 1.0, 0.11), (1.7, 0.5, 0.10), (0.0, 0.0, 0.26 * side))
        add_box(dbm, (side * 3.55, 1.15, 0.06), (0.82, 0.95, 0.26))
        add_box(dbm, (side * 1.02, -1.3, -0.48), (0.62, 2.2, 0.28))
        # Intake scoops and dorsal greebles
        add_box(dbm, (side * 1.06, 2.1, -0.30), (0.56, 2.15, 0.34))
        add_greeble_row(dbm, side * 0.74, 0.50, [-4.1, -3.2, -2.3, -1.4], 0.24, 0.5, 0.09, 0.02)
        add_box(dbm, (side * 0.55, -4.6, 0.48), (0.12, 1.25, 0.14))
        # Side sensor pods
        add_uvsphere(dbm, (side * 1.82, 1.2, 0.18), 0.30, (1.0, 1.4, 0.7), 10, 6)
    add_box(dbm, (0.0, -5.7, 0.46), (0.62, 1.25, 0.16))
    add_box(dbm, (0.0, 7.8, -0.22), (0.62, 0.8, 0.24))
    create_mesh_obj("Armor_Dark", dbm, root, col, mat_dark, smooth=False)

    rbm_trim = bmesh.new()
    for side in (-1.0, 1.0):
        add_box_rot(rbm_trim, (side * 3.25, 0.75, 0.17), (3.7, 0.09, 0.055), (0.0, 0.0, 0.26 * side))
        add_box(rbm_trim, (side * 1.58, 4.45, 0.14), (0.36, 1.8, 0.08))
        add_box(rbm_trim, (side * 2.65, -2.55, 0.42), (0.36, 0.55, 0.10))
        add_cyl_y(rbm_trim, (side * 0.86, -4.9, 0.0), 0.80, 0.80, 0.12, segs=12)
    add_box(rbm_trim, (0.0, 5.8, 0.38), (0.18, 1.0, 0.08))
    add_box_rot(rbm_trim, (0.0, 8.6, 0.02), (0.20, 1.2, 0.07), (0.1, 0.0, 0.0))
    create_mesh_obj("Crimson_Trim", rbm_trim, root, col, mat_red, smooth=False)

    gbm = bmesh.new()
    for side in (-1.0, 1.0):
        add_cyl_y(gbm, (side * 0.86, -8.56, 0.0), 0.38, 0.38, 0.10, segs=12)
        add_cyl_y(gbm, (side * 0.86, -8.48, 0.0), 0.22, 0.22, 0.08, segs=10)
        add_cyl_y(gbm, (side * 2.65, -6.38, 0.04), 0.28, 0.28, 0.09, segs=10)
        add_box_rot(gbm, (side * 3.45, 1.2, 0.17), (4.35, 0.045, 0.055), (0.0, 0.0, 0.26 * side))
        add_box(gbm, (side * 0.74, -2.2, 0.67), (0.045, 2.1, 0.035))
        add_box(gbm, (side * 0.98, 3.3, 0.55), (0.28, 0.07, 0.075))
        add_box(gbm, (side * 1.58, 5.0, 0.16), (0.12, 1.4, 0.04))
    add_box(gbm, (0.0, 3.6, 0.56), (0.055, 1.6, 0.045))
    create_mesh_obj("Reaver_Glow", gbm, root, col, mat_glow, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.25, -2.55), (s * 5.35, 1.15), (s * 5.32, 0.5), (s * 2.05, -3.15)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.04, 0.11, 0.05, 5.5, (s * 3.75, -0.95, 0.04), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.7, -6.55), (s * 2.3, -6.9), (s * 2.2, -7.5), (s * 0.7, -7.25)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.11, 0.05, 2.35, (s * 1.48, -7.0, 0.02), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 1.16, -4.7, 0.42), (s * 1.88, -6.9, 2.42),
            (s * 1.68, -7.6, 2.32), (s * 1.02, -5.8, 0.42),
        ], 0.055)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.46, -5.95, 1.25), smooth=False)

    add_standard_empties(root, col, (0.0, -8.85, 0.0), (-5.78, 1.75, 0.04), (5.78, 1.75, 0.04), (0.0, 8.6, -0.08),
                         [(-4.1, 0.3, -0.28), (4.1, 0.3, -0.28), (-2.45, -0.4, -0.36), (2.45, -0.4, -0.36)])


# 35. KRAKEN DS-9 BASTION (Invented heavy orbital carrier/bomber, broad flight decks, twin islands, four outrigger pods, turret battery)
def build_kraken_ds9(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)
    mat_hull = make_pbr_mat("M_Kraken_Hull", (0.26, 0.33, 0.42), metallic=0.52, roughness=0.44)
    mat_dark = make_pbr_mat("M_Kraken_Dark", (0.085, 0.105, 0.135), metallic=0.72, roughness=0.42)
    mat_orange = make_pbr_mat("M_Kraken_Hazard", (0.96, 0.50, 0.10), metallic=0.42, roughness=0.38)
    mat_glow = make_pbr_mat("M_Kraken_Glow", (1.0, 0.46, 0.12), metallic=0.12, roughness=0.22, emission=(1.0, 0.46, 0.12, 3.5))
    mat_cyan = make_pbr_mat("M_Kraken_DeckLights", (0.16, 0.78, 1.0), metallic=0.10, roughness=0.20, emission=(0.16, 0.78, 1.0, 3.0))
    mat_glass = make_pbr_mat("M_Kraken_Bridge", (0.07, 0.24, 0.34), metallic=0.90, roughness=0.05, alpha=0.82)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(10.8, 0.16, 0.16, 0.14, 0.00),
        ring_oct(9.2, 1.65, 0.95, 0.80, 0.00),
        ring_oct(6.6, 2.55, 1.18, 0.95, 0.04),
        ring_oct(2.8, 3.00, 1.30, 1.02, 0.02),
        ring_oct(-2.4, 3.10, 1.28, 1.00, 0.00),
        ring_oct(-6.4, 2.80, 1.12, 0.90, 0.00),
        ring_oct(-9.4, 2.25, 0.92, 0.78, 0.00),
    ])
    for side in (-1.0, 1.0):
        # Broad carrier flight decks
        add_slab(bm, mirror_slab_pts([(2.2, 4.2), (8.6, -1.0), (8.4, -4.8), (2.2, -5.4)], side), 0.10, 0.52, 0.26, 8.6)
        add_box(bm, (side * 8.48, -2.9, 0.10), (0.30, 4.0, 0.34))
        # Four outrigger engine pods (inner and outer per side)
        add_cyl_y(bm, (side * 4.55, -5.4, 0.02), 0.76, 0.84, 4.8, segs=12)
        add_cyl_y(bm, (side * 7.15, -4.25, 0.02), 0.56, 0.64, 3.9, segs=12)
        add_cyl_y(bm, (side * 4.55, -2.65, 0.02), 0.48, 0.74, 0.95, segs=12)
        add_cyl_y(bm, (side * 7.15, -2.0, 0.02), 0.36, 0.55, 0.75, segs=12)
        # Pylon arms and armored sponsons
        add_box(bm, (side * 3.15, -4.2, 0.02), (1.5, 2.1, 0.58))
        # Twin command islands
        add_slab(bm, [(-0.9, 4.7), (0.9, 4.7), (1.15, 1.5), (-1.15, 1.5)], 1.85, 0.90, 0.62, 1.15)
        add_box(bm, (side * 1.35, 2.6, 1.92), (1.35, 2.4, 1.25))
        # Aft hangar block
        add_box(bm, (side * 1.75, -3.9, 0.72), (1.55, 3.4, 0.52))
    add_box(bm, (0.0, 10.1, 0.02), (1.55, 1.7, 0.78))
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_box(cbm, (0.0, 5.45, 2.12), (1.72, 0.20, 0.40))
    add_box(cbm, (0.0, 4.5, 2.42), (1.24, 0.18, 0.28))
    for side in (-1.0, 1.0):
        add_box(cbm, (side * 1.36, 2.65, 2.12), (1.02, 0.18, 0.34))
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_glass, smooth=False)

    dbm = bmesh.new()
    for side in (-1.0, 1.0):
        # Engine pod armor rings and heavy nozzles
        for y in (-3.2, -4.0, -4.8, -5.6, -6.3, -7.0):
            add_cyl_y(dbm, (side * 4.55, y, 0.02), 0.92, 0.88, 0.22, segs=12)
        add_cyl_y(dbm, (side * 4.55, -7.75, 0.02), 0.78, 0.54, 1.35, segs=12)
        for y in (-2.4, -3.0, -3.6, -4.2, -4.8, -5.4):
            add_cyl_y(dbm, (side * 7.15, y, 0.02), 0.70, 0.68, 0.18, segs=12)
        add_cyl_y(dbm, (side * 7.15, -6.2, 0.02), 0.58, 0.40, 1.15, segs=12)
        # Flight deck armor strips, landing guide rails and hangar bays
        add_box_rot(dbm, (side * 4.9, -0.4, 0.38), (7.2, 0.22, 0.10), (0.0, 0.0, -0.62 * side))
        add_box_rot(dbm, (side * 6.55, -2.55, 0.40), (4.7, 0.20, 0.10), (0.0, 0.0, -0.34 * side))
        add_box(dbm, (side * 2.55, 0.8, 0.62), (0.95, 4.8, 0.28))
        add_box(dbm, (side * 2.65, -3.4, -0.22), (1.15, 4.2, 0.40))
        # Side hangar deck openings (recessed dark bays)
        add_box(dbm, (side * 2.35, 1.0, -0.72), (0.85, 3.6, 0.32))
        # Point defense turrets along deck edges and sponsons
        for ty in (2.8, 0.6, -1.8, -4.0):
            add_uvsphere(dbm, (side * 4.3, ty, 0.62), 0.42, (1.0, 1.0, 0.72), 10, 6)
            add_box(dbm, (side * 4.3, ty + 0.28, 0.95), (0.42, 0.62, 0.30))
            add_cyl_y(dbm, (side * 4.3, ty + 1.18, 0.99), 0.075, 0.06, 1.65, segs=8)
            add_cyl_y(dbm, (side * 4.55, ty + 1.18, 0.97), 0.075, 0.06, 1.65, segs=8)
        # Deck rail blisters, greebles, antenna booms
        add_greeble_row(dbm, side * 5.6, 0.49, [-0.8, -1.5, -2.2, -2.9, -3.6], 0.32, 0.55, 0.10, 0.02)
        add_box(dbm, (side * 2.9, 3.0, 1.95), (0.40, 1.5, 0.90))
        add_box(dbm, (side * 2.55, -0.2, 1.62), (0.10, 2.6, 0.14))
        add_box(dbm, (side * 7.55, -2.8, 0.30), (0.28, 2.7, 0.24))
        # Stabilizer fins / deck edge barriers
        add_box_rot(dbm, (side * 8.3, -3.2, 0.60), (0.20, 2.8, 0.52), (0.0, 0.0, 0.05 * side))
        # Landing skid pods
        add_box(dbm, (side * 4.5, -1.0, -1.12), (1.5, 3.2, 0.24))
    # Twin command islands details: windows, mast, shield domes, turrets
    add_box(dbm, (0.0, 5.0, 2.55), (1.28, 0.95, 0.22))
    add_box(dbm, (0.0, 3.6, 1.82), (2.6, 3.8, 0.92))
    add_cyl_y(dbm, (0.0, 2.7, 2.82), 0.30, 0.40, 2.6, segs=10)
    add_box(dbm, (0.0, 3.1, 3.35), (0.45, 1.5, 0.18))
    add_uvsphere(dbm, (0.0, 5.2, 2.95), 0.34, (1.0, 1.0, 0.9), 12, 6)
    add_uvsphere(dbm, (-1.35, 2.6, 2.78), 0.28, (1.0, 1.0, 0.8), 10, 6)
    add_uvsphere(dbm, (1.35, 2.6, 2.78), 0.28, (1.0, 1.0, 0.8), 10, 6)
    # Dorsal centerline heavy turrets (3) + ventral turret housings
    for ty in (0.2, -2.2, -4.9):
        add_uvsphere(dbm, (0.0, ty, 1.34), 0.56, (1.0, 1.0, 0.72), 10, 6)
        add_box(dbm, (0.0, ty + 0.36, 1.94), (0.58, 0.84, 0.38))
        add_cyl_y(dbm, (0.0, ty + 1.72, 2.04), 0.09, 0.07, 2.4, segs=8)
        add_cyl_y(dbm, (-0.24, ty + 1.72, 2.02), 0.09, 0.07, 2.4, segs=8)
        add_uvsphere(dbm, (0.0, ty, -1.20), 0.50, (1.0, 1.0, 0.7), 10, 6)
    # Central ventral hangar block / keel
    add_box(dbm, (0.0, -2.0, -0.95), (2.50, 5.4, 0.45))
    add_box(dbm, (0.0, -7.6, -0.18), (2.1, 1.4, 0.86))
    # Bow ram plates, sensor cluster and bow turret
    add_box(dbm, (0.0, 9.6, 0.28), (1.25, 1.2, 0.52))
    add_uvsphere(dbm, (0.0, 8.9, 0.66), 0.32, (1.1, 1.2, 0.65), 10, 6)
    add_cyl_y(dbm, (0.0, 10.9, 0.02), 0.10, 0.05, 1.6, segs=6)
    create_mesh_obj("Armor_Dark", dbm, root, col, mat_dark, smooth=False)

    obm = bmesh.new()
    for side in (-1.0, 1.0):
        add_box_rot(obm, (side * 5.15, -0.45, 0.455), (6.8, 0.10, 0.05), (0.0, 0.0, -0.62 * side))
        add_box_rot(obm, (side * 6.88, -2.95, 0.455), (4.5, 0.10, 0.05), (0.0, 0.0, -0.34 * side))
        add_box(obm, (side * 2.85, 2.9, 0.50), (0.16, 1.7, 0.10))
        add_box(obm, (side * 2.85, -3.1, 0.50), (0.16, 1.9, 0.10))
        add_box(obm, (side * 4.55, -7.1, 0.02), (0.18, 0.16, 1.5))
        add_box(obm, (side * 7.15, -5.7, 0.02), (0.16, 0.16, 1.1))
        add_box(obm, (side * 2.42, 1.2, -0.54), (0.10, 3.2, 0.10))
        add_box(obm, (side * 2.42, -2.6, -0.54), (0.10, 2.4, 0.10))
    add_box(obm, (0.0, 8.4, 0.32), (0.90, 0.18, 0.38))
    add_box(obm, (0.0, 6.1, 1.56), (0.64, 1.1, 0.10))
    create_mesh_obj("Hazard_Trim", obm, root, col, mat_orange, smooth=False)

    cgbm = bmesh.new()
    # Flight deck running lights & hangar interiors
    for side in (-1.0, 1.0):
        add_box(cgbm, (side * 4.2, 1.8, 0.50), (0.08, 2.8, 0.05))
        add_box(cgbm, (side * 6.7, -1.4, 0.48), (0.08, 2.2, 0.05))
        add_box(cgbm, (side * 2.46, 1.0, -0.54), (0.05, 2.9, 0.06))
        add_box(cgbm, (side * 2.46, -3.3, -0.54), (0.05, 2.2, 0.06))
        add_box(cgbm, (side * 2.95, 4.2, 2.15), (0.05, 1.35, 0.10))
        add_box(cgbm, (side * 7.15, -0.75, 0.54), (0.25, 0.07, 0.10))
    add_box(cgbm, (0.0, 5.0, 2.22), (1.05, 0.08, 0.08))
    add_box(cgbm, (0.0, -1.4, 1.80), (0.72, 0.08, 0.08))
    create_mesh_obj("Deck_Lights", cgbm, root, col, mat_cyan, smooth=False)

    glow_bm = bmesh.new()
    for side in (-1.0, 1.0):
        add_cyl_y(glow_bm, (side * 4.55, -8.46, 0.38), 0.42, 0.42, 0.10, segs=10)
        add_cyl_y(glow_bm, (side * 4.55, -8.46, -0.34), 0.42, 0.42, 0.10, segs=10)
        add_cyl_y(glow_bm, (side * 7.15, -6.82, 0.02), 0.34, 0.34, 0.09, segs=10)
        add_cyl_y(glow_bm, (side * 1.72, -9.55, -0.28), 0.38, 0.38, 0.11, segs=10)
        add_cyl_y(glow_bm, (side * 1.72, -9.55, 0.34), 0.38, 0.38, 0.11, segs=10)
    add_cyl_y(glow_bm, (0.0, -9.65, 0.42), 0.44, 0.44, 0.12, segs=10)
    add_cyl_y(glow_bm, (0.0, -9.65, -0.28), 0.44, 0.44, 0.12, segs=10)
    create_mesh_obj("Engine_Glow", glow_bm, root, col, mat_glow, smooth=False)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 3.0, -5.35), (s * 8.32, -4.72), (s * 8.22, -5.35), (s * 3.0, -6.05)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, 0.10, 0.14, 0.09, 8.4, (s * 5.65, -5.45, 0.10), root, col, mat_hull)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.6, -8.25), (s * 2.4, -8.6), (s * 2.3, -9.25), (s * 0.6, -9.1)]
        if s < 0:
            pts = pts[::-1]
        add_control_quad(name, pts, -0.04, 0.13, 0.08, 2.5, (s * 1.5, -8.7, -0.04), root, col, mat_hull)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 1.72, -6.1, 0.50), (s * 2.46, -8.25, 2.86),
            (s * 2.22, -9.10, 2.76), (s * 1.56, -7.15, 0.50),
        ], 0.085)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 2.0, -7.35, 1.55), smooth=False)

    add_standard_empties(root, col, (0.0, -9.9, 0.05), (-8.5, -2.9, 0.10), (8.5, -2.9, 0.10), (0.0, 9.8, 0.30),
                         [(-5.6, -2.8, -0.55), (5.6, -2.8, -0.55), (-3.8, -1.8, -0.65), (3.8, -1.8, -0.65)])


FLEET_BUILDERS = [
    ("f22_raptor",         build_f22_raptor),
    ("eurofighter",        build_eurofighter),
    ("mig21_fishbed",      build_mig21_fishbed),
    ("sr71_blackbird",     build_sr71_blackbird),
    ("spitfire_mk9",       build_spitfire_mk9),
    ("p51_mustang",        build_p51_mustang),
    ("mq9_reaper",         build_mq9_reaper),
    ("x47b_ucav",          build_x47b_ucav),
    ("apache_heli",        build_apache_heli),
    ("zeppelin_dirigible", build_zeppelin_dirigible),
    ("space_shuttle",      build_space_shuttle),
    ("f35b_lightning",     build_f35b_lightning),
    ("f14_tomcat",         build_f14_tomcat),
    ("a10_thunderbolt",    build_a10_thunderbolt),
    ("b2_spirit",          build_b2_spirit),
    ("v22_osprey",         build_v22_osprey),
    ("bf109_gustav",       build_bf109_gustav),
    ("su57_felon",         build_su57_felon),
    ("f117_nighthawk",     build_f117_nighthawk),
    ("mq25_stingray",      build_mq25_stingray),
    ("f4_phantom",         build_f4_phantom),
    ("f15e_strike_eagle",  build_f15e_strike_eagle),
    ("mi24_hind",          build_mi24_hind),
    ("m346_master",        build_m346_master),
    ("mb339_frecce",       build_mb339_frecce),
    ("aw129_mangusta",     build_aw129_mangusta),
    ("aw101_merlin",       build_aw101_merlin),
    ("helios_vx9",         build_helios_vx9),
    ("nyx_sr7",            build_nyx_sr7),
    ("atlas_hk4",          build_atlas_hk4),
    ("orion_c7",           build_orion_c7),
    ("valkyrie_mk2",       build_valkyrie_mk2),
    ("nova_r1",            build_nova_r1),
    ("tempest_h2",         build_tempest_h2),
    ("kraken_ds9",         build_kraken_ds9),
]


def main():
    out_dir = os.path.join(os.getcwd(), "public", "models")
    only = set()
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        if "--out-dir" in args:
            out_dir = args[args.index("--out-dir") + 1]
        if "--only" in args:
            only = {item.strip() for item in args[args.index("--only") + 1].split(",") if item.strip()}

    for model_id, builder in FLEET_BUILDERS:
        if only and model_id not in only:
            continue
        clear_scene()
        col = ensure_collection(f"Fleet_{model_id}")
        builder(col)
        tris = count_tris(col)
        out_path = os.path.join(out_dir, f"{model_id}.glb")
        export_glb(out_path)
        size_kb = os.path.getsize(out_path) / 1024.0
        print(f"[AEROSTRIKE FLEET] {model_id}.glb -> {tris} tris | {size_kb:.1f} KB")


if __name__ == "__main__":
    main()
