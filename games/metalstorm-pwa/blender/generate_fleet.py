"""
AEROSTRIKE Multi-Era Fleet Generator & glTF 2.0 Exporter (Blender 4.x / 5.x)
Generates 7 distinct aircraft GLBs into public/models/:
  1. f22_raptor.glb     (5th-Gen Stealth Twin-Tail Fighter)
  2. eurofighter.glb    (4.5-Gen Delta-Canard Eurofighter Typhoon)
  3. mig21_fishbed.glb  (Cold War Supersonic Delta Interceptor)
  4. spitfire_mk9.glb   (WWII Elliptical-Wing Prop Fighter)
  5. p51_mustang.glb    (WWII Escort Warbird with Ventral Scoop)
  6. mq9_reaper.glb     (Armed Tactical V-Tail Pusher-Prop Drone)
  7. x47b_ucav.glb      (Stealth Tailless Flying-Wing Combat Drone)

Axis Convention:
  Built facing +Y in Blender -> glTF export (+Y Up) maps:
    Blender +X -> Three.js +X (Right)
    Blender +Y -> Three.js -Z (Nose / Forward)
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
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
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


def ring_cyl(y, rx, rz, z_off=0.0, sides=8):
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


def build_propeller(parent, col, pivot, radius, blades, mat_dark, spinner_dir=1.0):
    """Creates a named Propeller_Main mesh with hub spinner and angled blades around local Y."""
    bm = bmesh.new()
    # Spinner cone along +Y (or -Y for pusher prop)
    cone = bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=10,
        radius1=0.28, radius2=0.04, depth=0.65
    )
    rot_x = Matrix.Rotation(-math.pi / 2.0 * spinner_dir, 4, 'X')
    bmesh.ops.transform(bm, matrix=rot_x, verts=cone["verts"])
    bmesh.ops.translate(bm, vec=(0.0, 0.25 * spinner_dir, 0.0), verts=cone["verts"])

    for i in range(blades):
        angle = (i / blades) * math.pi * 2.0
        blade = bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(0.14, 0.04, radius), verts=blade["verts"])
        bmesh.ops.translate(bm, vec=(0.0, 0.0, radius * 0.5), verts=blade["verts"])
        # Slight aerodynamic blade pitch + radial distribution around Y axis
        pitch_m = Matrix.Rotation(0.32, 4, 'Z')
        rad_m = Matrix.Rotation(angle, 4, 'Y')
        bmesh.ops.transform(bm, matrix=rad_m @ pitch_m, verts=blade["verts"])

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new("Propeller_Main_Mesh")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new("Propeller_Main", mesh)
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
    kwargs = dict(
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
    bpy.ops.export_scene.gltf(**kwargs)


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


# ---------------------------------------------------------------------------
# 1. F-22A RAPTOR (5th-Gen Stealth Twin-Tail)
# ---------------------------------------------------------------------------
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
        # Diamond stealth wings
        w_pts = [(side * 1.15, 1.9), (side * 5.4, -1.65), (side * 5.4, -2.55), (side * 1.15, -2.95)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.04, 0.24, 0.06, 5.4)
        # Caret intakes
        add_box(bm, (side * 1.18, 1.4, -0.06), (0.58, 2.5, 0.56))
        # Twin canted tail fin bases
        add_fin_slab(bm, [
            (side * 0.96, -3.0, 0.35),
            (side * 1.62, -5.0, 2.40),
            (side * 1.56, -5.7, 2.40),
            (side * 1.02, -5.1, 0.35),
        ], 0.05)

    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.02, segments=1, affect='EDGES', clamp_overlap=True)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_oct(4.2, 0.14, 0.12, 0.02, 0.46),
        ring_oct(2.6, 0.54, 0.60, 0.04, 0.60),
        ring_oct(0.4, 0.22, 0.22, 0.02, 0.48),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    # Control surfaces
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
        add_fin_slab(rbm, [
            (s * 1.05, -5.15, 0.42),
            (s * 1.56, -5.72, 2.34),
            (s * 1.62, -6.30, 2.28),
            (s * 1.12, -5.95, 0.45),
        ], 0.04)
        create_mesh_obj(name, rbm, root, col, mat_hull, pivot=(s * 1.32, -5.45, 1.38), smooth=False)

    add_standard_empties(
        root, col,
        exhaust=(0.0, -7.1, 0.0),
        wingtip_l=(-5.45, -2.4, 0.04),
        wingtip_r=(5.45, -2.4, 0.04),
        muzzle=(-0.88, 3.2, 0.14),
        hardpoints=[(-3.4, -1.4, -0.22), (3.4, -1.4, -0.22), (-1.9, -0.9, -0.34), (1.9, -0.9, -0.34)],
    )


# ---------------------------------------------------------------------------
# 2. EUROFIGHTER TYPHOON (4.5-Gen Delta-Canard + Tall Single Tail)
# ---------------------------------------------------------------------------
def build_eurofighter(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)

    mat_hull = make_pbr_mat("M_Euro_Hull", (0.50, 0.54, 0.58), metallic=0.35, roughness=0.40)
    mat_canopy = make_pbr_mat("M_Canopy_Blue", (0.12, 0.28, 0.42), metallic=0.88, roughness=0.08, alpha=0.85)

    bm = bmesh.new()
    add_loft(bm, [
        ring_cyl(7.6,  0.04, 0.04, -0.05),
        ring_cyl(5.4,  0.54, 0.48,  0.02),
        ring_cyl(2.6,  0.86, 0.72,  0.06),
        ring_cyl(-1.8, 1.10, 0.76,  0.02),
        ring_cyl(-5.6, 0.96, 0.62,  0.00),
        ring_cyl(-7.1, 0.74, 0.46,  0.00),
    ])
    # Iconic boxy ventral splitter intake
    add_box(bm, (0.0, 1.2, -0.66), (1.15, 3.6, 0.52))

    # Swept full-span delta wings
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.85, 1.1), (side * 5.25, -3.5), (side * 5.25, -4.4), (side * 0.85, -4.8)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.10, 0.24, 0.06, 5.25)

    # Tall single central tail fin
    add_fin_slab(bm, [
        (0.0, -2.5, 0.55),
        (0.0, -5.5, 3.25),
        (0.0, -6.3, 3.20),
        (0.0, -5.8, 0.55),
    ], 0.07)

    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_cyl(4.5, 0.16, 0.14, 0.46),
        ring_cyl(2.8, 0.48, 0.54, 0.66),
        ring_cyl(0.6, 0.18, 0.18, 0.52),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    # Animated Forward Canards (mapped as Elevator_L/R + Canard_L/R)
    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.62, 4.4), (s * 2.05, 3.55), (s * 2.0, 2.95), (s * 0.62, 3.35)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.16, 0.10, 0.04, 2.1, (s * 0.9, 3.75, 0.16), root, col, mat_hull)

    # Trailing-edge elevons
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 1.4, -4.55), (s * 4.8, -4.2), (s * 4.8, -4.95), (s * 1.4, -5.25)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.10, 0.10, 0.05, 4.9, (s * 3.1, -4.5, -0.10), root, col, mat_hull)

    # Single central rudder
    rbm = bmesh.new()
    add_fin_slab(rbm, [
        (0.0, -5.85, 0.65),
        (0.0, -6.32, 3.15),
        (0.0, -7.05, 3.05),
        (0.0, -6.70, 0.65),
    ], 0.05)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_hull, pivot=(0.0, -6.1, 1.9), smooth=False)

    add_standard_empties(
        root, col,
        exhaust=(0.0, -7.2, 0.0),
        wingtip_l=(-5.3, -4.2, -0.1),
        wingtip_r=(5.3, -4.2, -0.1),
        muzzle=(0.78, 2.8, -0.1),
        hardpoints=[(-3.6, -3.2, -0.32), (3.6, -3.2, -0.32), (-2.1, -2.6, -0.34), (2.1, -2.6, -0.34)],
    )


# ---------------------------------------------------------------------------
# 3. MiG-21bis FISHBED (Cold War Pencil-Tube Supersonic Delta Interceptor)
# ---------------------------------------------------------------------------
def build_mig21_fishbed(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)

    mat_hull = make_pbr_mat("M_MiG21_Silver", (0.64, 0.67, 0.69), metallic=0.72, roughness=0.30)
    mat_canopy = make_pbr_mat("M_Canopy_Tint", (0.14, 0.25, 0.28), metallic=0.80, roughness=0.10, alpha=0.84)

    bm = bmesh.new()
    # Cylindrical supersonic fuselage + iconic nose shock cone
    add_loft(bm, [
        ring_cyl(7.8,  0.03, 0.03, 0.0),   # Nose shock cone tip
        ring_cyl(6.8,  0.22, 0.22, 0.0),   # Shock cone base
        ring_cyl(6.6,  0.56, 0.56, 0.0),   # Circular intake lip
        ring_cyl(3.2,  0.74, 0.78, 0.08),  # Forward fuselage + spine
        ring_cyl(-2.0, 0.80, 0.86, 0.10),  # Dorsal spine
        ring_cyl(-5.8, 0.68, 0.68, 0.02),
        ring_cyl(-7.2, 0.52, 0.52, 0.0),   # Exhaust
    ])

    # Crisp cropped delta wings (short span, high speed)
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.72, 1.4), (side * 3.85, -2.1), (side * 3.85, -2.75), (side * 0.72, -2.75)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.05, 0.20, 0.06, 3.85)

    # Tall swept vertical fin + ventral stability fin
    add_fin_slab(bm, [
        (0.0, -3.2, 0.58),
        (0.0, -6.1, 2.95),
        (0.0, -6.8, 2.90),
        (0.0, -6.0, 0.58),
    ], 0.06)
    add_fin_slab(bm, [
        (0.0, -4.0, -0.58),
        (0.0, -6.3, -1.25),
        (0.0, -6.7, -0.58),
    ], 0.04)

    create_mesh_obj("Fuselage_Main", bm, root, col, mat_hull)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_cyl(4.2, 0.14, 0.14, 0.56),
        ring_cyl(2.8, 0.42, 0.48, 0.74),
        ring_cyl(1.1, 0.26, 0.28, 0.68),
    ])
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
    add_fin_slab(rbm, [
        (0.0, -6.05, 0.65),
        (0.0, -6.82, 2.85),
        (0.0, -7.38, 2.78),
        (0.0, -6.78, 0.65),
    ], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_hull, pivot=(0.0, -6.45, 1.75), smooth=False)

    add_standard_empties(
        root, col,
        exhaust=(0.0, -7.3, 0.0),
        wingtip_l=(-3.9, -2.6, -0.05),
        wingtip_r=(3.9, -2.6, -0.05),
        muzzle=(0.0, 2.1, -0.78),
        hardpoints=[(-2.5, -1.6, -0.28), (2.5, -1.6, -0.28), (-1.5, -1.2, -0.32), (1.5, -1.2, -0.32)],
    )


# ---------------------------------------------------------------------------
# 4. SUPERMARINE SPITFIRE Mk.IX (WWII Elliptical-Wing Prop Warbird)
# ---------------------------------------------------------------------------
def build_spitfire_mk9(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)

    mat_camo = make_pbr_mat("M_Spitfire_Camo", (0.28, 0.36, 0.24), metallic=0.18, roughness=0.58)
    mat_prop = make_pbr_mat("M_Prop_Black", (0.12, 0.12, 0.14), metallic=0.35, roughness=0.45)
    mat_canopy = make_pbr_mat("M_Canopy_Glass", (0.55, 0.72, 0.78), metallic=0.25, roughness=0.08, alpha=0.68)

    bm = bmesh.new()
    # Sleek Merlin inline-V12 nose tapering to slim tail
    add_loft(bm, [
        ring_cyl(5.2,  0.34, 0.34,  0.02),  # Behind spinner
        ring_cyl(3.2,  0.54, 0.64,  0.06),  # Engine cowling
        ring_cyl(0.6,  0.60, 0.74,  0.04),  # Cockpit bay
        ring_cyl(-2.6, 0.44, 0.56,  0.02),  # Aft fuselage
        ring_cyl(-5.4, 0.16, 0.32,  0.04),  # Tail cone
    ])

    # Iconic elliptical WWII Spitfire wings
    for side in (-1.0, 1.0):
        ellip = [
            (side * 0.55,  2.15),
            (side * 2.40,  2.00),
            (side * 4.50,  1.50),
            (side * 5.65,  0.65),
            (side * 5.60, -0.15),
            (side * 4.20, -0.68),
            (side * 2.10, -0.82),
            (side * 0.55, -0.85),
        ]
        if side < 0: ellip = ellip[::-1]
        add_slab(bm, ellip, -0.26, 0.28, 0.06, 5.65)

    # Rounded vertical fin
    add_fin_slab(bm, [
        (0.0, -4.1, 0.26),
        (0.0, -5.0, 1.82),
        (0.0, -5.5, 1.75),
        (0.0, -5.4, 0.26),
    ], 0.055)

    create_mesh_obj("Fuselage_Main", bm, root, col, mat_camo)

    cbm = bmesh.new()
    add_loft(cbm, [
        ring_cyl(1.4, 0.18, 0.20, 0.54),
        ring_cyl(0.3, 0.40, 0.48, 0.72),
        ring_cyl(-0.9, 0.24, 0.28, 0.58),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    # Spinning 4-blade WWII propeller at nose!
    build_propeller(root, col, pivot=(0.0, 5.35, 0.02), radius=1.55, blades=4, mat_dark=mat_prop, spinner_dir=1.0)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.6, -0.78), (s * 4.9, -0.42), (s * 4.9, -0.88), (s * 2.6, -1.16)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.26, 0.09, 0.05, 5.0, (s * 3.7, -0.68, -0.26), root, col, mat_camo)

    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.22, -4.45), (s * 1.95, -4.75), (s * 1.90, -5.45), (s * 0.22, -5.45)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.12, 0.10, 0.05, 2.0, (s * 1.0, -4.85, 0.12), root, col, mat_camo)

    rbm = bmesh.new()
    add_fin_slab(rbm, [
        (0.0, -5.42, 0.26),
        (0.0, -5.52, 1.75),
        (0.0, -6.12, 1.48),
        (0.0, -6.02, 0.24),
    ], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_camo, pivot=(0.0, -5.48, 1.0), smooth=False)

    add_standard_empties(
        root, col,
        exhaust=(0.0, -5.5, 0.0),
        wingtip_l=(-5.65, 0.35, -0.26),
        wingtip_r=(5.65, 0.35, -0.26),
        muzzle=(-1.85, 2.15, -0.26),
        hardpoints=[(-2.9, 0.8, -0.45), (2.9, 0.8, -0.45), (-1.9, 0.9, -0.45), (1.9, 0.9, -0.45)],
    )


# ---------------------------------------------------------------------------
# 5. P-51D MUSTANG (WWII Bare-Metal Long-Range Escort Fighter)
# ---------------------------------------------------------------------------
def build_p51_mustang(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)

    mat_metal = make_pbr_mat("M_Mustang_Alu", (0.76, 0.78, 0.80), metallic=0.84, roughness=0.24)
    mat_prop = make_pbr_mat("M_Prop_Black", (0.10, 0.10, 0.12), metallic=0.35, roughness=0.45)
    mat_canopy = make_pbr_mat("M_Canopy_Bubble", (0.52, 0.70, 0.78), metallic=0.30, roughness=0.07, alpha=0.68)

    bm = bmesh.new()
    add_loft(bm, [
        ring_oct(5.3,  0.34, 0.34, 0.34,  0.02),
        ring_oct(3.1,  0.56, 0.62, 0.60,  0.04),
        ring_oct(0.4,  0.62, 0.68, 0.64,  0.02),
        ring_oct(-2.4, 0.46, 0.52, 0.50,  0.02),
        ring_oct(-5.5, 0.18, 0.34, 0.28,  0.05),
    ])
    # Iconic belly radiator scoop
    add_box(bm, (0.0, -0.8, -0.78), (0.68, 2.2, 0.44))

    # Straight-tapered laminar-flow wings
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.58, 1.95), (side * 5.75, 1.15), (side * 5.75, 0.15), (side * 0.58, -0.65)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, -0.24, 0.28, 0.08, 5.75)

    # Angular swept dorsal fin
    add_fin_slab(bm, [
        (0.0, -3.5, 0.28),
        (0.0, -5.0, 1.95),
        (0.0, -5.6, 1.90),
        (0.0, -5.5, 0.28),
    ], 0.055)

    create_mesh_obj("Fuselage_Main", bm, root, col, mat_metal)

    # Iconic teardrop bubble canopy
    cbm = bmesh.new()
    add_loft(cbm, [
        ring_cyl(1.1, 0.16, 0.16, 0.56),
        ring_cyl(0.0, 0.44, 0.54, 0.78),
        ring_cyl(-1.3, 0.22, 0.24, 0.60),
    ])
    create_mesh_obj("Canopy_Glass", cbm, root, col, mat_canopy)

    build_propeller(root, col, pivot=(0.0, 5.45, 0.02), radius=1.62, blades=4, mat_dark=mat_prop, spinner_dir=1.0)

    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 2.9, -0.26), (s * 5.5, 0.14), (s * 5.5, -0.32), (s * 2.9, -0.72)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, -0.24, 0.09, 0.05, 5.6, (s * 4.2, -0.08, -0.24), root, col, mat_metal)

    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 0.22, -4.5), (s * 2.1, -4.8), (s * 2.05, -5.5), (s * 0.22, -5.45)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.12, 0.10, 0.05, 2.15, (s * 1.1, -4.88, 0.12), root, col, mat_metal)

    rbm = bmesh.new()
    add_fin_slab(rbm, [
        (0.0, -5.55, 0.28),
        (0.0, -5.62, 1.90),
        (0.0, -6.22, 1.82),
        (0.0, -6.15, 0.26),
    ], 0.045)
    create_mesh_obj("Rudder_Main", rbm, root, col, mat_metal, pivot=(0.0, -5.60, 1.08), smooth=False)

    add_standard_empties(
        root, col,
        exhaust=(0.0, -5.6, 0.0),
        wingtip_l=(-5.75, 0.65, -0.24),
        wingtip_r=(5.75, 0.65, -0.24),
        muzzle=(-2.1, 1.75, -0.24),
        hardpoints=[(-3.1, 0.7, -0.44), (3.1, 0.7, -0.44), (-2.0, 0.75, -0.44), (2.0, 0.75, -0.44)],
    )


# ---------------------------------------------------------------------------
# 6. MQ-9 REAPER UCAV (Bulbous SATCOM Nose, Long Glider Wings, V-Tail, Pusher Prop)
# ---------------------------------------------------------------------------
def build_mq9_reaper(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)

    mat_drone = make_pbr_mat("M_Reaper_Grey", (0.58, 0.61, 0.64), metallic=0.22, roughness=0.45)
    mat_optic = make_pbr_mat("M_Sensor_Ball", (0.08, 0.12, 0.16), metallic=0.85, roughness=0.12)
    mat_prop = make_pbr_mat("M_Prop_Black", (0.12, 0.12, 0.14), metallic=0.30, roughness=0.45)

    bm = bmesh.new()
    # Bulbous satellite-dome nose tapering to slender tail boom
    add_loft(bm, [
        ring_cyl(5.2,  0.14, 0.14,  0.04),
        ring_cyl(4.0,  0.54, 0.66,  0.22),  # Iconic SATCOM dome hump
        ring_cyl(2.2,  0.50, 0.56,  0.16),
        ring_cyl(-0.8, 0.42, 0.42,  0.04),
        ring_cyl(-4.6, 0.32, 0.32,  0.02),  # Engine tail boom
        ring_cyl(-5.4, 0.22, 0.22,  0.02),
    ])

    # Long high-aspect-ratio straight glider wings (14.6m span!)
    for side in (-1.0, 1.0):
        w_pts = [(side * 0.42, 0.85), (side * 7.30, 0.15), (side * 7.30, -0.45), (side * 0.42, -0.65)]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.0, 0.18, 0.05, 7.30)

    # Ventral stabilizing keel fin
    add_fin_slab(bm, [
        (0.0, -3.5, -0.25),
        (0.0, -4.9, -1.15),
        (0.0, -5.3, -1.10),
        (0.0, -5.1, -0.25),
    ], 0.035)

    create_mesh_obj("Fuselage_Main", bm, root, col, mat_drone)

    # Under-nose EO/IR targeting turret ball
    sbm = bmesh.new()
    bmesh.ops.create_uvsphere(sbm, u_segments=10, v_segments=8, radius=0.28)
    create_mesh_obj("Canopy_Glass", sbm, root, col, mat_optic, pivot=(0.0, 3.6, -0.45))

    # Rear pusher 4-blade propeller!
    build_propeller(root, col, pivot=(0.0, -5.55, 0.02), radius=1.15, blades=4, mat_dark=mat_prop, spinner_dir=-1.0)

    # Wing ailerons
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 3.8, -0.55), (s * 6.9, -0.42), (s * 6.9, -0.78), (s * 3.8, -0.92)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.0, 0.07, 0.04, 7.0, (s * 5.3, -0.50, 0.0), root, col, mat_drone)

    # Iconic upturned V-Tail (doubles as Rudder_L/R)
    for name, s in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        rbm = bmesh.new()
        add_fin_slab(rbm, [
            (s * 0.22, -3.8, 0.18),
            (s * 1.95, -5.0, 1.55),
            (s * 1.95, -5.6, 1.52),
            (s * 0.22, -4.9, 0.18),
        ], 0.045)
        create_mesh_obj(name, rbm, root, col, mat_drone, pivot=(s * 0.9, -4.6, 0.78), smooth=False)

    add_standard_empties(
        root, col,
        exhaust=(0.0, -5.6, 0.0),
        wingtip_l=(-7.35, -0.15, 0.0),
        wingtip_r=(7.35, -0.15, 0.0),
        muzzle=(0.0, 3.9, -0.42),
        hardpoints=[(-3.2, 0.0, -0.26), (3.2, 0.0, -0.26), (-1.8, 0.05, -0.28), (1.8, 0.05, -0.28)],
    )


# ---------------------------------------------------------------------------
# 7. X-47B PHANTOM UCAV (Stealth Tailless Cranked-Kite Flying Wing Drone)
# ---------------------------------------------------------------------------
def build_x47b_ucav(col):
    root = bpy.data.objects.new("Fighter_Root", None)
    link_obj(root, col)

    mat_stealth = make_pbr_mat("M_X47B_Stealth", (0.20, 0.23, 0.27), metallic=0.52, roughness=0.34)
    mat_glow = make_pbr_mat("M_X47B_Sensor", (0.04, 0.55, 0.75), metallic=0.6, roughness=0.15, emission=(0.0, 0.85, 1.0, 1.8))

    bm = bmesh.new()
    # Blended diamond stealth centerbody
    add_loft(bm, [
        ring_oct(5.2,  0.06, 0.04, 0.04,  0.0),
        ring_oct(3.2,  1.25, 0.52, 0.34,  0.06),
        ring_oct(0.4,  2.35, 0.68, 0.40,  0.08),
        ring_oct(-2.4, 1.95, 0.52, 0.34,  0.04),
        ring_oct(-4.8, 0.78, 0.22, 0.22,  0.0),
    ])

    # Iconic cranked-kite flying wings (tailless!)
    for side in (-1.0, 1.0):
        w_pts = [
            (side * 1.4,  2.4),
            (side * 6.4, -2.0),
            (side * 6.4, -2.85),
            (side * 3.8, -1.95),
            (side * 1.5, -3.55),
        ]
        if side < 0: w_pts = w_pts[::-1]
        add_slab(bm, w_pts, 0.02, 0.34, 0.06, 6.4)

    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.02, segments=1, affect='EDGES', clamp_overlap=True)
    create_mesh_obj("Fuselage_Main", bm, root, col, mat_stealth)

    # Flush dorsal optical / AI sensor slit (in place of pilot canopy)
    sbm = bmesh.new()
    add_box(sbm, (0.0, 2.95, 0.42), (0.95, 0.48, 0.14))
    create_mesh_obj("Canopy_Glass", sbm, root, col, mat_glow, smooth=False)

    # Split drag-rudders / elevons along trailing kite edge
    for name, s in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        pts = [(s * 3.9, -2.0), (s * 6.1, -2.75), (s * 6.0, -3.25), (s * 3.8, -2.5)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.09, 0.05, 6.2, (s * 5.0, -2.4, 0.02), root, col, mat_stealth)

    for name, s in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        pts = [(s * 1.4, -3.45), (s * 3.6, -2.15), (s * 3.5, -2.65), (s * 1.4, -3.95)]
        if s < 0: pts = pts[::-1]
        add_control_quad(name, pts, 0.02, 0.10, 0.06, 3.7, (s * 2.5, -2.85, 0.02), root, col, mat_stealth)

    add_standard_empties(
        root, col,
        exhaust=(0.0, -4.9, 0.02),
        wingtip_l=(-6.45, -2.45, 0.02),
        wingtip_r=(6.45, -2.45, 0.02),
        muzzle=(0.0, 4.2, -0.25),
        hardpoints=[(-2.2, 0.2, -0.38), (2.2, 0.2, -0.38), (-1.1, 0.4, -0.38), (1.1, 0.4, -0.38)],
    )


FLEET_BUILDERS = [
    ("f22_raptor",    build_f22_raptor),
    ("eurofighter",   build_eurofighter),
    ("mig21_fishbed", build_mig21_fishbed),
    ("spitfire_mk9",  build_spitfire_mk9),
    ("p51_mustang",   build_p51_mustang),
    ("mq9_reaper",    build_mq9_reaper),
    ("x47b_ucav",     build_x47b_ucav),
]


def main():
    out_dir = os.path.join(os.getcwd(), "public", "models")
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        if "--out-dir" in args:
            out_dir = args[args.index("--out-dir") + 1]

    for model_id, builder in FLEET_BUILDERS:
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
