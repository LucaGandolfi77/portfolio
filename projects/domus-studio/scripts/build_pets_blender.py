"""
Domus Studio — Procedural High-Detail Blender 5.3 Pet & Aquatic Habitat Generator.
Generates 14 richly sculpted, subdivided, joint-pivoted GLB models with named
customizable material slots (mat_primary, mat_secondary, mat_accent, mat_eyes, etc.)
and named animated parts (Head, Tail, Leg_FL..BR, Wing_L/R, Ear_L/R, Wheel, Fish_1..5).

Run headless:
  blender --background --python projects/domus-studio/scripts/build_pets_blender.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, '..', 'models', 'pets'))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, roughness=0.65, metallic=0.0, alpha=1.0, emission=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        if hasattr(mat, 'blend_method'):
            mat.blend_method = 'BLEND'
        if hasattr(mat, 'surface_render_method'):
            mat.surface_render_method = 'BLENDED'
    if emission is not None and 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (emission[0], emission[1], emission[2], 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission_strength
    return mat


def common_materials():
    return {
        'primary': make_mat('mat_primary', (0.78, 0.56, 0.34), roughness=0.72),
        'secondary': make_mat('mat_secondary', (0.95, 0.90, 0.82), roughness=0.76),
        'accent': make_mat('mat_accent', (0.78, 0.32, 0.26), roughness=0.52),
        'eyes': make_mat('mat_eyes', (0.28, 0.18, 0.10), roughness=0.08),
        'pupil': make_mat('mat_pupil', (0.03, 0.03, 0.04), roughness=0.04),
        'sclera': make_mat('mat_sclera', (0.98, 0.97, 0.95), roughness=0.12),
        'nose': make_mat('mat_nose', (0.08, 0.06, 0.06), roughness=0.25),
        'pink': make_mat('mat_pink', (0.92, 0.62, 0.64), roughness=0.58),
        'beak': make_mat('mat_beak', (0.92, 0.68, 0.24), roughness=0.38),
        'gold': make_mat('mat_gold', (0.86, 0.68, 0.30), roughness=0.26, metallic=0.85),
        'wood': make_mat('mat_wood', (0.64, 0.44, 0.26), roughness=0.58),
        'wood_dark': make_mat('mat_wood_dark', (0.36, 0.23, 0.14), roughness=0.54),
        'metal': make_mat('mat_metal', (0.22, 0.22, 0.24), roughness=0.35, metallic=0.78),
        'glass': make_mat('mat_glass', (0.84, 0.94, 0.98), roughness=0.06, alpha=0.24),
        'water': make_mat('mat_water', (0.34, 0.72, 0.82), roughness=0.08, alpha=0.34),
        'plant': make_mat('mat_plant', (0.28, 0.56, 0.30), roughness=0.75),
        'plant_bright': make_mat('mat_plant_bright', (0.44, 0.72, 0.36), roughness=0.72),
        'stone': make_mat('mat_stone', (0.56, 0.52, 0.46), roughness=0.88),
        'sand': make_mat('mat_sand', (0.82, 0.72, 0.56), roughness=0.92),
        'bedding': make_mat('mat_bedding', (0.88, 0.80, 0.64), roughness=0.95),
        'glow': make_mat('mat_glow', (1.0, 0.92, 0.72), roughness=0.2, emission=(1.0, 0.9, 0.65), emission_strength=2.2),
        'bubble': make_mat('mat_bubble', (0.92, 0.98, 1.0), roughness=0.05, alpha=0.55),
    }


def smooth_mesh(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def add_subsurf(obj, levels=2):
    mod = obj.modifiers.new('Subsurf', 'SUBSURF')
    mod.levels = levels
    mod.render_levels = levels


def create_empty(name, loc=(0, 0, 0), parent=None):
    emp = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(emp)
    emp.location = Vector(loc)
    if parent:
        emp.parent = parent
    return emp


def build_mesh_obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, subsurf=0, smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    if mat:
        obj.data.materials.append(mat)
    if smooth:
        smooth_mesh(obj)
    if subsurf > 0:
        add_subsurf(obj, subsurf)
    if parent:
        obj.parent = parent
    return obj


def add_ellipsoid(name, radii, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, segs=12, rings=8, subsurf=1):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector(radii), verts=bm.verts)
    return build_mesh_obj(name, bm, mat, loc=loc, rot=rot, parent=parent, subsurf=min(subsurf, 1))


def add_capsule(name, radius, length, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, segs=12, subsurf=1, offset_z=0.0):
    """Creates a smooth vertical capsule/limb from z=offset_z to z=offset_z+length."""
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius * 0.88,
        radius2=radius,
        depth=length
    )
    bmesh.ops.translate(bm, vec=Vector((0, 0, offset_z + length * 0.5)), verts=bm.verts)
    # Round caps slightly with bevel
    edges = [e for e in bm.edges if len(e.link_faces) == 2]
    bmesh.ops.bevel(bm, geom=edges, offset=radius * 0.25, segments=2, affect='EDGES', clamp_overlap=True)
    return build_mesh_obj(name, bm, mat, loc=loc, rot=rot, parent=parent, subsurf=subsurf)


def add_box(name, size, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, bevel=0.0, subsurf=0, smooth=False):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
        smooth = True
    return build_mesh_obj(name, bm, mat, loc=loc, rot=rot, parent=parent, subsurf=subsurf, smooth=smooth)


def add_cyl(name, r1, r2, depth, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, segs=20, smooth=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    return build_mesh_obj(name, bm, mat, loc=loc, rot=rot, parent=parent, smooth=smooth)


def add_torus(name, major_r, minor_r, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, maj_seg=24, min_seg=10):
    bm = bmesh.new()
    verts_ring = []
    for i in range(maj_seg):
        theta = (i / maj_seg) * math.tau
        ct, st = math.cos(theta), math.sin(theta)
        ring = []
        for j in range(min_seg):
            phi = (j / min_seg) * math.tau
            cp, sp = math.cos(phi), math.sin(phi)
            r = major_r + minor_r * cp
            v = bm.verts.new((r * ct, r * st, minor_r * sp))
            ring.append(v)
        verts_ring.append(ring)
    for i in range(maj_seg):
        r0 = verts_ring[i]
        r1 = verts_ring[(i + 1) % maj_seg]
        for j in range(min_seg):
            jn = (j + 1) % min_seg
            bm.faces.new((r0[j], r1[j], r1[jn], r0[jn]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return build_mesh_obj(name, bm, mat, loc=loc, rot=rot, parent=parent, smooth=True)


def add_expressive_eyes(parent, mats, x_off, y_off, z_off, radius=0.022):
    """Adds detailed glossy eyes with sclera, colored customizable iris, dark pupil and catchlight."""
    for sx, side in [(-1, 'L'), (1, 'R')]:
        ex = sx * x_off
        add_ellipsoid(f'Eye_Sclera_{side}', (radius, radius * 0.9, radius), mats['sclera'], loc=(ex, y_off, z_off), parent=parent, segs=12, rings=8, subsurf=0)
        add_ellipsoid(f'Eye_Iris_{side}', (radius * 0.72, radius * 0.5, radius * 0.72), mats['eyes'], loc=(ex, y_off - radius * 0.55, z_off), parent=parent, segs=12, rings=8, subsurf=0)
        add_ellipsoid(f'Eye_Pupil_{side}', (radius * 0.44, radius * 0.35, radius * 0.44), mats['pupil'], loc=(ex, y_off - radius * 0.78, z_off), parent=parent, segs=10, rings=6, subsurf=0)
        add_ellipsoid(f'Eye_Gleam_{side}', (radius * 0.19, radius * 0.18, radius * 0.19), mats['sclera'], loc=(ex - sx * radius * 0.22, y_off - radius * 0.92, z_off + radius * 0.24), parent=parent, segs=8, rings=6, subsurf=0)


def export_glb(filename):
    path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_materials='EXPORT',
        export_normals=True,
        export_texcoords=False,
    )
    size_kb = os.path.getsize(path) / 1024
    print(f'[Blender] Exported {filename} ({size_kb:.1f} KB)')


# =============================================================================
# 1. DOG GOLDEN / LABRADOR (Roams house) — height ~0.58 m
# =============================================================================
def build_dog_golden():
    clear_scene()
    m = common_materials()
    root = create_empty('PetRoot')
    body = create_empty('Body', loc=(0, 0, 0.32), parent=root)

    # Organic sculpted chest + torso + haunches
    add_ellipsoid('Torso_Main', (0.145, 0.28, 0.135), m['primary'], loc=(0, 0.0, 0.0), parent=body, subsurf=2)
    add_ellipsoid('Chest_Ruff', (0.13, 0.14, 0.14), m['secondary'], loc=(0, -0.17, -0.015), parent=body, subsurf=1)
    add_ellipsoid('Belly_Soft', (0.115, 0.21, 0.095), m['secondary'], loc=(0, 0.01, -0.055), parent=body, subsurf=1)
    add_ellipsoid('Haunch_L', (0.075, 0.12, 0.105), m['primary'], loc=(-0.10, 0.17, -0.02), parent=body, subsurf=1)
    add_ellipsoid('Haunch_R', (0.075, 0.12, 0.105), m['primary'], loc=(0.10, 0.17, -0.02), parent=body, subsurf=1)

    # Collar + shiny gold name tag
    add_torus('Collar', 0.115, 0.022, m['accent'], loc=(0, -0.22, 0.07), rot=(0.65, 0, 0), parent=body)
    add_cyl('Collar_Tag', 0.024, 0.024, 0.008, m['gold'], loc=(0, -0.32, 0.00), rot=(math.pi / 2, 0, 0), parent=body)

    # Articulated Head
    head = create_empty('Head', loc=(0, -0.25, 0.12), parent=body)
    add_ellipsoid('Skull', (0.115, 0.125, 0.11), m['primary'], loc=(0, -0.04, 0.05), parent=head, subsurf=2)
    add_ellipsoid('Muzzle', (0.068, 0.095, 0.058), m['secondary'], loc=(0, -0.14, 0.018), parent=head, subsurf=1)
    add_ellipsoid('Jaw', (0.052, 0.072, 0.032), m['secondary'], loc=(0, -0.125, -0.018), parent=head, subsurf=1)
    add_ellipsoid('Tongue', (0.028, 0.042, 0.014), m['pink'], loc=(0, -0.175, -0.022), rot=(0.4, 0, 0), parent=head, subsurf=1)
    add_ellipsoid('Nose', (0.032, 0.024, 0.022), m['nose'], loc=(0, -0.225, 0.038), parent=head, subsurf=1)
    add_expressive_eyes(head, m, x_off=0.058, y_off=-0.125, z_off=0.082, radius=0.022)
    # Soft floppy golden ears
    for sx, s in [(-1, 'L'), (1, 'R')]:
        add_ellipsoid(f'Ear_{s}', (0.036, 0.065, 0.095), m['primary'], loc=(sx * 0.115, -0.02, 0.035), rot=(0.25, sx * -0.28, sx * 0.18), parent=head, subsurf=1)

    # Articulated Legs with cute paws & toes
    leg_specs = [
        ('Leg_FL', (-0.095, -0.17, -0.04)),
        ('Leg_FR', (0.095, -0.17, -0.04)),
        ('Leg_BL', (-0.10, 0.18, -0.04)),
        ('Leg_BR', (0.10, 0.18, -0.04)),
    ]
    for lname, lloc in leg_specs:
        leg = create_empty(lname, loc=lloc, parent=body)
        add_capsule(f'{lname}_Upper', 0.044, 0.24, m['primary'], loc=(0, 0, 0), parent=leg, offset_z=-0.24)
        add_ellipsoid(f'{lname}_Paw', (0.048, 0.064, 0.028), m['secondary'], loc=(0, -0.02, -0.26), parent=leg, subsurf=1)

    # Articulated Feathered Tail
    tail = create_empty('Tail', loc=(0, 0.26, 0.05), parent=body)
    add_capsule('Tail_Main', 0.034, 0.26, m['primary'], loc=(0, 0, 0), rot=(-0.75, 0, 0), parent=tail, offset_z=0.0)
    add_ellipsoid('Tail_Tip', (0.032, 0.07, 0.045), m['secondary'], loc=(0, 0.17, 0.19), rot=(-0.6, 0, 0), parent=tail, subsurf=1)

    export_glb('dog_golden.glb')


# =============================================================================
# 2. DOG CORGI (Roams house) — adorable short-legged fluffy corgi
# =============================================================================
def build_dog_corgi():
    clear_scene()
    m = common_materials()
    root = create_empty('PetRoot')
    body = create_empty('Body', loc=(0, 0, 0.21), parent=root)

    add_ellipsoid('Torso_Loaf', (0.135, 0.27, 0.12), m['primary'], loc=(0, 0.0, 0.0), parent=body, subsurf=2)
    add_ellipsoid('Chest_Fluff', (0.125, 0.13, 0.115), m['secondary'], loc=(0, -0.17, -0.02), parent=body, subsurf=1)
    add_ellipsoid('Belly_Cream', (0.11, 0.22, 0.085), m['secondary'], loc=(0, 0.01, -0.055), parent=body, subsurf=1)
    add_torus('Collar', 0.11, 0.02, m['accent'], loc=(0, -0.20, 0.055), rot=(0.55, 0, 0), parent=body)
    add_ellipsoid('Bell', (0.02, 0.02, 0.02), m['gold'], loc=(0, -0.30, -0.005), parent=body, subsurf=0)

    head = create_empty('Head', loc=(0, -0.23, 0.095), parent=body)
    add_ellipsoid('Skull', (0.11, 0.115, 0.10), m['primary'], loc=(0, -0.03, 0.045), parent=head, subsurf=2)
    add_ellipsoid('Cheeks_White', (0.105, 0.085, 0.065), m['secondary'], loc=(0, -0.085, 0.015), parent=head, subsurf=1)
    add_ellipsoid('Muzzle', (0.055, 0.08, 0.045), m['secondary'], loc=(0, -0.135, 0.018), parent=head, subsurf=1)
    add_ellipsoid('Nose', (0.026, 0.02, 0.018), m['nose'], loc=(0, -0.205, 0.032), parent=head, subsurf=1)
    add_expressive_eyes(head, m, x_off=0.054, y_off=-0.115, z_off=0.072, radius=0.022)
    # Big perky fox-like corgi ears with pink inner ear!
    for sx, s in [(-1, 'L'), (1, 'R')]:
        add_ellipsoid(f'Ear_{s}', (0.042, 0.032, 0.105), m['primary'], loc=(sx * 0.082, -0.01, 0.145), rot=(0.15, sx * 0.25, sx * -0.1), parent=head, subsurf=1)
        add_ellipsoid(f'Ear_In_{s}', (0.026, 0.016, 0.072), m['pink'], loc=(sx * 0.082, -0.028, 0.14), rot=(0.15, sx * 0.25, sx * -0.1), parent=head, subsurf=0)

    for lname, lloc in [
        ('Leg_FL', (-0.085, -0.16, -0.05)),
        ('Leg_FR', (0.085, -0.16, -0.05)),
        ('Leg_BL', (-0.09, 0.17, -0.05)),
        ('Leg_BR', (0.09, 0.17, -0.05)),
    ]:
        leg = create_empty(lname, loc=lloc, parent=body)
        add_capsule(f'{lname}_Stub', 0.038, 0.135, m['secondary'], loc=(0, 0, 0), parent=leg, offset_z=-0.135)
        add_ellipsoid(f'{lname}_Paw', (0.044, 0.055, 0.024), m['secondary'], loc=(0, -0.018, -0.145), parent=leg, subsurf=1)

    tail = create_empty('Tail', loc=(0, 0.25, 0.045), parent=body)
    add_ellipsoid('Tail_Pom', (0.045, 0.068, 0.055), m['secondary'], loc=(0, 0.04, 0.03), parent=tail, subsurf=1)

    export_glb('dog_corgi.glb')


# =============================================================================
# 3. CAT COZY (Sleek Domestic Cat — roams house)
# =============================================================================
def build_cat_cozy(fluffy=False, filename='cat_cozy.glb'):
    clear_scene()
    m = common_materials()
    # Default warm ginger/emerald cat look (customizable!)
    m['eyes'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.28, 0.68, 0.36, 1.0)
    root = create_empty('PetRoot')
    body = create_empty('Body', loc=(0, 0, 0.23), parent=root)

    w_mul = 1.18 if fluffy else 1.0
    add_ellipsoid('Torso', (0.095 * w_mul, 0.21, 0.095 * w_mul), m['primary'], loc=(0, 0, 0), parent=body, subsurf=2)
    add_ellipsoid('Chest_Bib', (0.085 * w_mul, 0.10 * w_mul, 0.095 * w_mul), m['secondary'], loc=(0, -0.14, -0.015), parent=body, subsurf=1)
    add_torus('Collar', 0.072 * w_mul, 0.015, m['accent'], loc=(0, -0.16, 0.055), rot=(0.55, 0, 0), parent=body)
    add_ellipsoid('Bell', (0.016, 0.016, 0.016), m['gold'], loc=(0, -0.23, 0.01), parent=body, subsurf=0)

    head = create_empty('Head', loc=(0, -0.18, 0.095), parent=body)
    add_ellipsoid('Skull', (0.086 * w_mul, 0.082 * w_mul, 0.078 * w_mul), m['primary'], loc=(0, -0.02, 0.035), parent=head, subsurf=2)
    add_ellipsoid('Cheek_Puffs', (0.064, 0.048, 0.036), m['secondary'], loc=(0, -0.078, 0.012), parent=head, subsurf=1)
    add_ellipsoid('Nose_Pink', (0.016, 0.014, 0.012), m['pink'], loc=(0, -0.118, 0.024), parent=head, subsurf=1)
    add_expressive_eyes(head, m, x_off=0.038, y_off=-0.082, z_off=0.052, radius=0.019)

    # Pointed feline ears with pink inside
    for sx, s in [(-1, 'L'), (1, 'R')]:
        add_cyl(f'Ear_{s}', 0.034, 0.006, 0.068, m['primary'], loc=(sx * 0.056, -0.008, 0.108), rot=(0.12, sx * 0.25, 0), parent=head, segs=10)
        add_cyl(f'Ear_In_{s}', 0.02, 0.004, 0.048, m['pink'], loc=(sx * 0.056, -0.022, 0.104), rot=(0.12, sx * 0.25, 0), parent=head, segs=8)
        # Delicate 3D whiskers
        for wi, dz in enumerate([-0.008, 0.0, 0.008]):
            add_cyl(f'Whisker_{s}_{wi}', 0.002, 0.001, 0.075, m['secondary'], loc=(sx * 0.085, -0.092, 0.016 + dz), rot=(0, math.pi / 2 + sx * 0.12, sx * (wi - 1) * 0.16), parent=head, segs=5)

    for lname, lloc in [
        ('Leg_FL', (-0.056, -0.125, -0.03)),
        ('Leg_FR', (0.056, -0.125, -0.03)),
        ('Leg_BL', (-0.062, 0.135, -0.03)),
        ('Leg_BR', (0.062, 0.135, -0.03)),
    ]:
        leg = create_empty(lname, loc=lloc, parent=body)
        add_capsule(f'{lname}_Seg', 0.026 * w_mul, 0.175, m['primary'], loc=(0, 0, 0), parent=leg, offset_z=-0.175)
        add_ellipsoid(f'{lname}_Paw', (0.028 * w_mul, 0.038, 0.018), m['secondary'], loc=(0, -0.012, -0.185), parent=leg, subsurf=1)

    # Graceful S-curved upright feline tail
    tail = create_empty('Tail', loc=(0, 0.19, 0.04), parent=body)
    t_r = 0.032 if fluffy else 0.02
    add_capsule('Tail_Base', t_r, 0.16, m['primary'], loc=(0, 0, 0), rot=(-0.45, 0, 0), parent=tail, offset_z=0.0)
    add_capsule('Tail_Top', t_r * 0.9, 0.15, m['secondary'] if fluffy else m['primary'], loc=(0, 0.07, 0.135), rot=(-0.15, 0, 0), parent=tail, offset_z=0.0)

    export_glb(filename)


# =============================================================================
# 5. PARROT ON WOODEN PERCH (Detailed customizable parrot with moving wings/head)
# =============================================================================
def build_bird_helper(parent, m, scale=1.0, loc=(0, 0, 0), name_prefix='Bird'):
    bird = create_empty(name_prefix, loc=loc, parent=parent)
    s = scale
    add_ellipsoid(f'{name_prefix}_Body', (0.065 * s, 0.085 * s, 0.105 * s), m['primary'], loc=(0, 0, 0.10 * s), rot=(-0.35, 0, 0), parent=bird, subsurf=2)
    add_ellipsoid(f'{name_prefix}_Belly', (0.056 * s, 0.065 * s, 0.08 * s), m['accent'], loc=(0, -0.035 * s, 0.088 * s), rot=(-0.3, 0, 0), parent=bird, subsurf=1)

    head = create_empty(f'{name_prefix}_Head', loc=(0, -0.04 * s, 0.185 * s), parent=bird)
    add_ellipsoid(f'{name_prefix}_Skull', (0.056 * s, 0.062 * s, 0.056 * s), m['primary'], loc=(0, 0, 0.025 * s), parent=head, subsurf=2)
    # Crest feathers
    for ci in range(3):
        add_ellipsoid(f'{name_prefix}_Crest_{ci}', (0.012 * s, 0.025 * s, 0.042 * s), m['accent'], loc=(0, 0.01 * s + ci * 0.014 * s, 0.082 * s - ci * 0.008 * s), rot=(0.45 + ci * 0.2, 0, 0), parent=head, subsurf=0)
    # Hooked curved beak
    add_cyl(f'{name_prefix}_BeakTop', 0.026 * s, 0.005 * s, 0.056 * s, m['beak'], loc=(0, -0.068 * s, 0.018 * s), rot=(-1.25, 0, 0), parent=head, segs=12)
    add_cyl(f'{name_prefix}_BeakBot', 0.018 * s, 0.006 * s, 0.032 * s, m['beak'], loc=(0, -0.056 * s, -0.002 * s), rot=(-1.6, 0, 0), parent=head, segs=10)
    add_expressive_eyes(head, m, x_off=0.044 * s, y_off=-0.028 * s, z_off=0.032 * s, radius=0.013 * s)

    # Articulated Wings
    for sx, side in [(-1, 'L'), (1, 'R')]:
        wing = create_empty(f'{name_prefix}_Wing_{side}', loc=(sx * 0.06 * s, 0.0, 0.135 * s), parent=bird)
        add_ellipsoid(f'{name_prefix}_WingMesh_{side}', (0.022 * s, 0.075 * s, 0.115 * s), m['secondary'], loc=(sx * 0.012 * s, 0.03 * s, -0.045 * s), rot=(-0.4, 0, sx * -0.1), parent=wing, subsurf=1)

    # Long expressive tail feathers
    tail = create_empty(f'{name_prefix}_Tail', loc=(0, 0.065 * s, 0.035 * s), parent=bird)
    add_ellipsoid(f'{name_prefix}_TailMesh', (0.028 * s, 0.018 * s, 0.135 * s), m['accent'], loc=(0, 0.045 * s, -0.085 * s), rot=(0.45, 0, 0), parent=tail, subsurf=1)

    # Tiny grasping feet
    for sx in [-1, 1]:
        add_cyl(f'{name_prefix}_Foot_{sx}', 0.008 * s, 0.008 * s, 0.045 * s, m['beak'], loc=(sx * 0.026 * s, -0.01 * s, 0.015 * s), parent=bird, segs=8)
    return bird


def build_bird_parrot():
    clear_scene()
    m = common_materials()
    # Vibrant cozy parrot defaults (customizable in inspector!)
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.20, 0.66, 0.36, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.18, 0.48, 0.78, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.94, 0.72, 0.20, 1.0)

    root = create_empty('PetRoot')
    # Cozy wooden floor perch stand
    add_cyl('Stand_Base', 0.18, 0.20, 0.035, m['wood'], loc=(0, 0, 0.018), parent=root)
    add_cyl('Stand_Pole', 0.022, 0.028, 1.12, m['wood'], loc=(0, 0, 0.57), parent=root)
    add_cyl('Perch_Bar', 0.018, 0.018, 0.44, m['wood_dark'], loc=(0, 0, 1.12), rot=(0, math.pi / 2, 0), parent=root)
    # Seed cup & water bowl clipped to perch
    add_cyl('Seed_Cup', 0.042, 0.036, 0.055, m['gold'], loc=(-0.18, 0, 1.13), parent=root, segs=14)
    add_cyl('Water_Cup', 0.042, 0.036, 0.055, m['gold'], loc=(0.18, 0, 1.13), parent=root, segs=14)

    build_bird_helper(root, m, scale=1.15, loc=(0, 0, 1.135), name_prefix='Bird_1')
    export_glb('bird_parrot.glb')


# =============================================================================
# 6. COZY AVIARY CAGE WITH TWO CANARIES / BUDGIES
# =============================================================================
def build_bird_cage_canary():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.96, 0.80, 0.22, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.34, 0.76, 0.78, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.95, 0.56, 0.34, 1.0)

    root = create_empty('PetRoot')
    # Wooden stand + brass domed birdcage
    add_cyl('Base_Foot', 0.22, 0.24, 0.04, m['wood'], loc=(0, 0, 0.02), parent=root)
    add_cyl('Base_Pedestal', 0.035, 0.045, 0.68, m['wood'], loc=(0, 0, 0.36), parent=root)
    add_cyl('Cage_Tray', 0.25, 0.23, 0.09, m['wood'], loc=(0, 0, 0.74), parent=root)
    add_torus('Ring_Bot', 0.235, 0.01, m['gold'], loc=(0, 0, 0.79), parent=root)
    add_torus('Ring_Mid', 0.235, 0.009, m['gold'], loc=(0, 0, 1.06), parent=root)
    add_torus('Ring_Top', 0.235, 0.01, m['gold'], loc=(0, 0, 1.32), parent=root)
    add_torus('Ring_Crown', 0.14, 0.009, m['gold'], loc=(0, 0, 1.46), parent=root)
    add_torus('Hang_Loop', 0.036, 0.008, m['gold'], loc=(0, 0, 1.56), rot=(math.pi / 2, 0, 0), parent=root)

    # 16 vertical delicate brass bars + dome ribs
    for i in range(16):
        a = (i / 16) * math.tau
        bx, by = math.cos(a) * 0.235, math.sin(a) * 0.235
        add_cyl(f'Bar_{i}', 0.004, 0.004, 0.54, m['gold'], loc=(bx, by, 1.06), parent=root, segs=6)
        dx, dy = math.cos(a) * 0.125, math.sin(a) * 0.125
        add_cyl(f'DomeBar_{i}', 0.004, 0.004, 0.29, m['gold'], loc=(dx, dy, 1.43), rot=(math.sin(a) * 0.85, -math.cos(a) * 0.85, 0), parent=root, segs=6)

    # Two interior perches + hanging swing
    add_cyl('Perch_Low', 0.01, 0.01, 0.42, m['wood_dark'], loc=(0, -0.05, 0.96), rot=(0, math.pi / 2, 0), parent=root)
    add_cyl('Perch_High', 0.01, 0.01, 0.38, m['wood_dark'], loc=(0, 0.07, 1.15), rot=(0, math.pi / 2, 0), parent=root)

    build_bird_helper(root, m, scale=0.68, loc=(-0.06, -0.05, 0.97), name_prefix='Bird_1')
    build_bird_helper(root, m, scale=0.64, loc=(0.07, 0.07, 1.16), name_prefix='Bird_2')

    export_glb('bird_cage_canary.glb')


# =============================================================================
# 7. TROPICAL AQUARIUM WITH 5 SWIMMING SCULPTED FISH & AQUASCAPE
# =============================================================================
def build_fish_helper(parent, name, body_mat, fin_mat, eye_mat, scale=1.0, loc=(0, 0, 0)):
    fish = create_empty(name, loc=loc, parent=parent)
    s = scale
    # Streamlined plump fish body facing -Y (Three.js +Z)
    add_ellipsoid(f'{name}_Body', (0.022 * s, 0.065 * s, 0.042 * s), body_mat, loc=(0, 0, 0), parent=fish, subsurf=1)
    # Flowing caudal tail fin + dorsal fin + pectoral fins
    tail = create_empty(f'{name}_Tail', loc=(0, 0.055 * s, 0), parent=fish)
    add_ellipsoid(f'{name}_TailFin', (0.006 * s, 0.048 * s, 0.046 * s), fin_mat, loc=(0, 0.032 * s, 0), parent=tail, subsurf=1)
    add_ellipsoid(f'{name}_Dorsal', (0.006 * s, 0.038 * s, 0.024 * s), fin_mat, loc=(0, 0.005 * s, 0.042 * s), rot=(-0.3, 0, 0), parent=fish, subsurf=1)
    for sx in [-1, 1]:
        add_ellipsoid(f'{name}_Pec_{sx}', (0.022 * s, 0.02 * s, 0.008 * s), fin_mat, loc=(sx * 0.024 * s, -0.01 * s, -0.01 * s), rot=(0, sx * 0.4, sx * -0.4), parent=fish, subsurf=0)
        add_ellipsoid(f'{name}_Eye_{sx}', (0.007 * s, 0.007 * s, 0.007 * s), eye_mat, loc=(sx * 0.016 * s, -0.042 * s, 0.01 * s), parent=fish, segs=8, rings=6, subsurf=0)
    return fish


def build_aquarium_tropical():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.96, 0.48, 0.14, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.16, 0.68, 0.88, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.96, 0.82, 0.24, 1.0)

    root = create_empty('PetRoot')
    # Cozy walnut cabinet stand (1.20 x 0.46 x 0.72 m)
    add_box('Stand_Cabinet', (1.20, 0.46, 0.70), m['wood'], loc=(0, 0, 0.35), bevel=0.012, parent=root)
    add_box('Stand_Top', (1.24, 0.48, 0.035), m['wood_dark'], loc=(0, 0, 0.715), bevel=0.008, parent=root)
    # Brass cabinet handles
    add_box('Handle_L', (0.015, 0.022, 0.18), m['gold'], loc=(-0.05, -0.24, 0.42), parent=root)
    add_box('Handle_R', (0.015, 0.022, 0.18), m['gold'], loc=(0.05, -0.24, 0.42), parent=root)

    # Tank frame, substrate, rocks, driftwood, aquatic plants, water & glass
    tank_z = 0.735
    add_box('Tank_RimBot', (1.16, 0.42, 0.025), m['metal'], loc=(0, 0, tank_z + 0.012), parent=root)
    add_box('Tank_Substrate', (1.12, 0.38, 0.065), m['sand'], loc=(0, 0, tank_z + 0.055), bevel=0.01, parent=root)
    # Aquascape river rocks & driftwood arch
    add_ellipsoid('Rock_1', (0.12, 0.08, 0.09), m['stone'], loc=(-0.34, 0.04, tank_z + 0.11), parent=root, subsurf=1)
    add_ellipsoid('Rock_2', (0.09, 0.07, 0.065), m['stone'], loc=(-0.20, -0.05, tank_z + 0.095), parent=root, subsurf=1)
    add_ellipsoid('Rock_3', (0.14, 0.09, 0.10), m['stone'], loc=(0.30, 0.06, tank_z + 0.11), parent=root, subsurf=1)
    add_capsule('Driftwood_1', 0.028, 0.42, m['wood_dark'], loc=(-0.18, 0.02, tank_z + 0.10), rot=(0.2, 0.95, 0.3), parent=root)
    add_capsule('Driftwood_2', 0.022, 0.30, m['wood_dark'], loc=(0.14, -0.02, tank_z + 0.10), rot=(-0.2, -0.75, -0.2), parent=root)

    # Lush aquatic plants
    for pi, (px, py, ph) in enumerate([(-0.44, 0.09, 0.34), (-0.38, -0.08, 0.24), (0.04, 0.11, 0.38), (0.38, 0.08, 0.32), (0.45, -0.06, 0.26)]):
        pmat = m['plant'] if pi % 2 == 0 else m['plant_bright']
        for leaf in range(4):
            ang = (leaf / 4) * math.tau
            add_ellipsoid(f'AqPlant_{pi}_{leaf}', (0.024, 0.01, ph * 0.48), pmat, loc=(px + math.cos(ang) * 0.03, py + math.sin(ang) * 0.03, tank_z + 0.08 + ph * 0.42), rot=(math.sin(ang) * 0.25, math.cos(ang) * 0.25, ang), parent=root, subsurf=0)

    # 5 detailed tropical fish (animated along 3D curves in Three.js!)
    fish_configs = [
        ('Fish_1', m['primary'], m['accent'], 1.15, (-0.24, 0.0, tank_z + 0.28)),
        ('Fish_2', m['secondary'], m['accent'], 1.0, (0.18, -0.04, tank_z + 0.34)),
        ('Fish_3', m['accent'], m['primary'], 0.92, (0.0, 0.05, tank_z + 0.24)),
        ('Fish_4', m['primary'], m['secondary'], 0.85, (0.32, 0.0, tank_z + 0.29)),
        ('Fish_5', m['secondary'], m['primary'], 0.88, (-0.10, -0.05, tank_z + 0.38)),
    ]
    for fname, bmat, fmat, fsc, floc in fish_configs:
        build_fish_helper(root, fname, bmat, fmat, m['pupil'], scale=fsc, loc=floc)

    # Rising air bubbles
    for bi in range(6):
        add_ellipsoid(f'Bubble_{bi + 1}', (0.009, 0.009, 0.009), m['bubble'], loc=(-0.40 + (bi % 2) * 0.04, 0.08, tank_z + 0.12 + bi * 0.06), parent=root, segs=8, rings=6, subsurf=0)

    # Water volume + crystal glass walls + sleek LED canopy light
    add_box('Water_Volume', (1.13, 0.39, 0.44), m['water'], loc=(0, 0, tank_z + 0.26), parent=root)
    add_box('Glass_Tank', (1.16, 0.42, 0.50), m['glass'], loc=(0, 0, tank_z + 0.27), parent=root)
    add_box('Tank_RimTop', (1.18, 0.44, 0.025), m['metal'], loc=(0, 0, tank_z + 0.53), parent=root)
    add_box('LED_LightBar', (1.02, 0.09, 0.025), m['metal'], loc=(0, 0, tank_z + 0.61), parent=root)
    add_box('LED_Glow', (0.96, 0.06, 0.012), m['glow'], loc=(0, 0, tank_z + 0.594), parent=root)
    for sx in [-1, 1]:
        add_box(f'LED_Arm_{sx}', (0.018, 0.04, 0.08), m['metal'], loc=(sx * 0.52, 0, tank_z + 0.57), parent=root)

    export_glb('aquarium_tropical.glb')


# =============================================================================
# 8. GOLDFISH BOWL / NANO-AQUARIUM (Tabletop with 2 swimming goldfish)
# =============================================================================
def build_fishbowl_goldfish():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.98, 0.46, 0.10, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (1.0, 0.80, 0.36, 1.0)

    root = create_empty('PetRoot')
    add_cyl('Wood_Coaster', 0.14, 0.15, 0.024, m['wood'], loc=(0, 0, 0.012), parent=root)
    add_ellipsoid('Gravel_Bed', (0.145, 0.145, 0.036), m['sand'], loc=(0, 0, 0.06), parent=root, subsurf=1)
    for pi, (px, py) in enumerate([(-0.04, 0.04), (0.04, -0.02)]):
        add_ellipsoid(f'MiniPlant_{pi}', (0.02, 0.012, 0.095), m['plant_bright'], loc=(px, py, 0.14), rot=(0.2, -0.15, pi), parent=root, subsurf=0)

    build_fish_helper(root, 'Fish_1', m['primary'], m['accent'], m['pupil'], scale=0.72, loc=(-0.05, 0.0, 0.19))
    build_fish_helper(root, 'Fish_2', m['accent'], m['primary'], m['pupil'], scale=0.62, loc=(0.05, 0.03, 0.15))

    add_ellipsoid('Water_Sphere', (0.175, 0.175, 0.145), m['water'], loc=(0, 0, 0.17), parent=root, segs=20, rings=14, subsurf=0)
    add_ellipsoid('Glass_Bowl', (0.19, 0.19, 0.165), m['glass'], loc=(0, 0, 0.18), parent=root, segs=24, rings=16, subsurf=0)
    add_torus('Bowl_Rim', 0.125, 0.008, m['glass'], loc=(0, 0, 0.325), parent=root)

    export_glb('fishbowl_goldfish.glb')


# =============================================================================
# 9. LAND TURTLE / TORTOISE (Roams house & garden!)
# =============================================================================
def build_turtle_helper(parent, m, scale=1.0, loc=(0, 0, 0), name_prefix='Turtle'):
    t = create_empty(name_prefix, loc=loc, parent=parent)
    s = scale
    # Sculpted domed shell + hexagonal raised scute pattern + plastron
    add_ellipsoid(f'{name_prefix}_ShellBase', (0.125 * s, 0.155 * s, 0.095 * s), m['primary'], loc=(0, 0, 0.09 * s), parent=t, subsurf=2)
    add_ellipsoid(f'{name_prefix}_Plastron', (0.11 * s, 0.14 * s, 0.028 * s), m['secondary'], loc=(0, 0, 0.048 * s), parent=t, subsurf=1)
    # Sculpted domed scute plates on shell
    scute_pts = [(0, -0.05, 0.16), (0, 0.04, 0.165), (-0.065, -0.02, 0.138), (0.065, -0.02, 0.138), (-0.062, 0.055, 0.132), (0.062, 0.055, 0.132)]
    for si, (sx, sy, sz) in enumerate(scute_pts):
        add_ellipsoid(f'{name_prefix}_Scute_{si}', (0.042 * s, 0.046 * s, 0.022 * s), m['secondary'], loc=(sx * s, sy * s, sz * s), parent=t, subsurf=1)

    head = create_empty(f'{name_prefix}_Head', loc=(0, -0.14 * s, 0.072 * s), parent=t)
    add_capsule(f'{name_prefix}_Neck', 0.026 * s, 0.065 * s, m['accent'], loc=(0, 0, 0), rot=(1.35, 0, 0), parent=head, offset_z=0.0)
    add_ellipsoid(f'{name_prefix}_Skull', (0.036 * s, 0.044 * s, 0.032 * s), m['accent'], loc=(0, -0.075 * s, 0.024 * s), parent=head, subsurf=1)
    add_expressive_eyes(head, m, x_off=0.025 * s, y_off=-0.092 * s, z_off=0.034 * s, radius=0.009 * s)

    for lname, (lx, ly) in [('Leg_FL', (-0.09, -0.08)), ('Leg_FR', (0.09, -0.08)), ('Leg_BL', (-0.088, 0.085)), ('Leg_BR', (0.088, 0.085))]:
        leg = create_empty(f'{name_prefix}_{lname}', loc=(lx * s, ly * s, 0.052 * s), parent=t)
        add_capsule(f'{name_prefix}_{lname}_M', 0.026 * s, 0.055 * s, m['accent'], loc=(0, 0, 0), parent=leg, offset_z=-0.052 * s)

    tail = create_empty(f'{name_prefix}_Tail', loc=(0, 0.145 * s, 0.05 * s), parent=t)
    add_cyl(f'{name_prefix}_TailTip', 0.015 * s, 0.004 * s, 0.045 * s, m['accent'], loc=(0, 0.02 * s, -0.005 * s), rot=(-1.2, 0, 0), parent=tail, segs=8)
    return t


def build_turtle_roaming():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.36, 0.42, 0.24, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.68, 0.56, 0.34, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.48, 0.56, 0.34, 1.0)
    root = create_empty('PetRoot')
    build_turtle_helper(root, m, scale=1.25, loc=(0, 0, 0), name_prefix='Turtle')
    export_glb('turtle_roaming.glb')


# =============================================================================
# 10. TURTLE AQUA-TERRARIUM WITH BASKING ROCK, HEAT LAMP & 2 WATER TURTLES
# =============================================================================
def build_turtle_terrarium():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.28, 0.46, 0.26, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.64, 0.62, 0.32, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.40, 0.58, 0.32, 1.0)

    root = create_empty('PetRoot')
    # Low warm wooden plinth + rimless glass aqua-terrarium
    add_box('Terr_Stand', (0.94, 0.52, 0.56), m['wood'], loc=(0, 0, 0.28), bevel=0.012, parent=root)
    base_z = 0.56
    add_box('Terr_Substrate', (0.88, 0.46, 0.045), m['sand'], loc=(0, 0, base_z + 0.025), parent=root)
    # Basking rock island on right + ramp
    add_ellipsoid('Bask_Island', (0.19, 0.16, 0.075), m['stone'], loc=(0.24, 0.02, base_z + 0.09), parent=root, subsurf=1)
    add_ellipsoid('Bask_Ramp', (0.11, 0.11, 0.04), m['stone'], loc=(0.06, 0.04, base_z + 0.055), rot=(0, 0.25, 0), parent=root, subsurf=1)
    add_ellipsoid('Moss_Plant', (0.08, 0.07, 0.07), m['plant_bright'], loc=(0.35, 0.13, base_z + 0.14), parent=root, subsurf=1)

    # 2 cute water turtles: Turtle_1 basking on warm stone, Turtle_2 swimming!
    build_turtle_helper(root, m, scale=0.62, loc=(0.24, 0.0, base_z + 0.155), name_prefix='Turtle_1')
    build_turtle_helper(root, m, scale=0.56, loc=(-0.20, -0.03, base_z + 0.085), name_prefix='Turtle_2')

    # Water + rimless glass + clip-on warm basking lamp
    add_box('Terr_Water', (0.87, 0.45, 0.13), m['water'], loc=(0, 0, base_z + 0.095), parent=root)
    add_box('Terr_Glass', (0.90, 0.48, 0.34), m['glass'], loc=(0, 0, base_z + 0.17), parent=root)
    add_cyl('Lamp_Neck', 0.01, 0.01, 0.28, m['metal'], loc=(0.44, 0.10, base_z + 0.42), rot=(0, -0.35, 0), parent=root)
    add_cyl('Lamp_Dome', 0.035, 0.075, 0.09, m['metal'], loc=(0.32, 0.04, base_z + 0.50), rot=(0, 0.35, 0), parent=root)
    add_ellipsoid('Lamp_Bulb', (0.04, 0.04, 0.04), m['glow'], loc=(0.30, 0.04, base_z + 0.46), parent=root, subsurf=0)

    export_glb('turtle_terrarium.glb')


# =============================================================================
# 11. COZY HAMSTER HABITAT WITH SPINNING WHEEL, CHALET & RUNNING HAMSTER
# =============================================================================
def build_hamster_helper(parent, m, scale=1.0, loc=(0, 0, 0), name_prefix='Hamster'):
    h = create_empty(name_prefix, loc=loc, parent=parent)
    s = scale
    add_ellipsoid(f'{name_prefix}_Body', (0.052 * s, 0.068 * s, 0.046 * s), m['primary'], loc=(0, 0, 0.048 * s), parent=h, subsurf=2)
    add_ellipsoid(f'{name_prefix}_Belly', (0.044 * s, 0.052 * s, 0.028 * s), m['secondary'], loc=(0, -0.008 * s, 0.026 * s), parent=h, subsurf=1)
    head = create_empty(f'{name_prefix}_Head', loc=(0, -0.052 * s, 0.058 * s), parent=h)
    add_ellipsoid(f'{name_prefix}_Skull', (0.042 * s, 0.040 * s, 0.036 * s), m['primary'], loc=(0, -0.012 * s, 0.006 * s), parent=head, subsurf=2)
    # Chubby hamster cheeks!
    for sx in [-1, 1]:
        add_ellipsoid(f'{name_prefix}_Cheek_{sx}', (0.026 * s, 0.024 * s, 0.022 * s), m['secondary'], loc=(sx * 0.028 * s, -0.025 * s, -0.004 * s), parent=head, subsurf=1)
        add_ellipsoid(f'{name_prefix}_Ear_{sx}', (0.015 * s, 0.008 * s, 0.018 * s), m['pink'], loc=(sx * 0.03 * s, 0.005 * s, 0.038 * s), rot=(0.2, sx * 0.25, 0), parent=head, subsurf=1)
    add_ellipsoid(f'{name_prefix}_Nose', (0.009 * s, 0.008 * s, 0.007 * s), m['pink'], loc=(0, -0.052 * s, 0.004 * s), parent=head, subsurf=0)
    add_expressive_eyes(head, m, x_off=0.022 * s, y_off=-0.038 * s, z_off=0.018 * s, radius=0.008 * s)
    # Tiny pink paws & cotton stub tail
    for sx in [-1, 1]:
        for sy in [-0.03, 0.032]:
            add_ellipsoid(f'{name_prefix}_Paw_{sx}_{sy:.2f}', (0.012 * s, 0.016 * s, 0.009 * s), m['pink'], loc=(sx * 0.03 * s, sy * s, 0.009 * s), parent=h, subsurf=0)
    add_ellipsoid(f'{name_prefix}_Tail', (0.014 * s, 0.016 * s, 0.014 * s), m['secondary'], loc=(0, 0.068 * s, 0.042 * s), parent=h, subsurf=0)
    return h


def build_hamster_habitat():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.86, 0.62, 0.34, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.98, 0.94, 0.88, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.48, 0.72, 0.56, 1.0)

    root = create_empty('PetRoot')
    # Cozy wooden table stand + panoramic acrylic/wood natural hamster enclosure
    add_box('Hab_Table', (0.92, 0.48, 0.64), m['wood'], loc=(0, 0, 0.32), bevel=0.012, parent=root)
    z0 = 0.64
    add_box('Hab_Bedding', (0.86, 0.42, 0.08), m['bedding'], loc=(0, 0, z0 + 0.04), bevel=0.012, parent=root)
    # Tiny wooden chalet hideout
    add_box('Mini_House', (0.20, 0.18, 0.14), m['wood'], loc=(-0.28, 0.04, z0 + 0.14), bevel=0.008, parent=root)
    add_box('Mini_Roof', (0.24, 0.21, 0.024), m['accent'], loc=(-0.28, 0.04, z0 + 0.22), bevel=0.005, parent=root)
    add_ellipsoid('Mini_Door', (0.038, 0.015, 0.048), m['wood_dark'], loc=(-0.28, -0.05, z0 + 0.12), parent=root, subsurf=0)
    # Food bowl + water bottle
    add_cyl('Food_Bowl', 0.045, 0.04, 0.03, m['accent'], loc=(0.0, -0.10, z0 + 0.095), parent=root)
    add_cyl('Water_Bottle', 0.025, 0.025, 0.14, m['glass'], loc=(-0.38, -0.16, z0 + 0.24), parent=root)

    # Spinning Exercise Wheel pivoted cleanly at axle!
    add_box('Wheel_Stand', (0.14, 0.12, 0.02), m['wood_dark'], loc=(0.22, 0.04, z0 + 0.085), parent=root)
    add_box('Wheel_Post', (0.024, 0.024, 0.16), m['wood_dark'], loc=(0.22, 0.10, z0 + 0.16), parent=root)
    wheel = create_empty('Wheel', loc=(0.22, 0.04, z0 + 0.23), parent=root)
    add_torus('Wheel_RimF', 0.115, 0.012, m['accent'], loc=(0, -0.04, 0), rot=(math.pi / 2, 0, 0), parent=wheel)
    add_torus('Wheel_RimB', 0.115, 0.012, m['accent'], loc=(0, 0.04, 0), rot=(math.pi / 2, 0, 0), parent=wheel)
    for si in range(8):
        a = (si / 8) * math.tau
        add_box(f'Wheel_Rung_{si}', (0.014, 0.085, 0.012), m['wood'], loc=(math.cos(a) * 0.115, 0, math.sin(a) * 0.115), rot=(0, -a, 0), parent=wheel)
    for sp in range(4):
        a = (sp / 4) * math.pi
        add_box(f'Wheel_Spoke_{sp}', (0.22, 0.008, 0.012), m['wood'], loc=(0, 0.04, 0), rot=(0, a, 0), parent=wheel)

    # Cute chubby running Hamster inside wheel + second peeking near food bowl!
    build_hamster_helper(root, m, scale=0.82, loc=(0.22, 0.03, z0 + 0.125), name_prefix='Hamster_1')
    build_hamster_helper(root, m, scale=0.76, loc=(-0.08, -0.06, z0 + 0.075), name_prefix='Hamster_2')

    # Glass walls + wooden top frame
    add_box('Hab_Glass', (0.88, 0.44, 0.40), m['glass'], loc=(0, 0, z0 + 0.20), parent=root)
    add_box('Hab_TopFrame', (0.90, 0.46, 0.022), m['wood_dark'], loc=(0, 0, z0 + 0.405), parent=root)

    export_glb('hamster_habitat.glb')


# =============================================================================
# 12. ROAMING HAMSTER (Standalone cute fluffy hamster)
# =============================================================================
def build_hamster_roaming():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.88, 0.65, 0.38, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.98, 0.94, 0.88, 1.0)
    root = create_empty('PetRoot')
    build_hamster_helper(root, m, scale=1.55, loc=(0, 0, 0), name_prefix='Hamster')
    export_glb('hamster_roaming.glb')


# =============================================================================
# 13. COZY DWARF BUNNY (Hops gently around the house!)
# =============================================================================
def build_bunny_cozy():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.94, 0.89, 0.82, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.78, 0.64, 0.52, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.84, 0.44, 0.46, 1.0)

    root = create_empty('PetRoot')
    body = create_empty('Body', loc=(0, 0, 0.13), parent=root)
    add_ellipsoid('Torso', (0.105, 0.145, 0.105), m['primary'], loc=(0, 0.01, 0), parent=body, subsurf=2)
    add_ellipsoid('Patch', (0.098, 0.085, 0.088), m['secondary'], loc=(0, 0.04, 0.025), parent=body, subsurf=1)
    add_torus('Ribbon', 0.068, 0.012, m['accent'], loc=(0, -0.08, 0.04), rot=(0.6, 0, 0), parent=body)

    head = create_empty('Head', loc=(0, -0.105, 0.085), parent=body)
    add_ellipsoid('Skull', (0.072, 0.082, 0.068), m['primary'], loc=(0, -0.02, 0.03), parent=head, subsurf=2)
    add_ellipsoid('Nose_Pink', (0.015, 0.012, 0.011), m['pink'], loc=(0, -0.10, 0.022), parent=head, subsurf=1)
    add_expressive_eyes(head, m, x_off=0.046, y_off=-0.062, z_off=0.044, radius=0.016)
    # Articulated tall expressive bunny ears!
    for sx, side in [(-1, 'L'), (1, 'R')]:
        ear = create_empty(f'Ear_{side}', loc=(sx * 0.036, 0.01, 0.085), parent=head)
        add_ellipsoid(f'EarMesh_{side}', (0.022, 0.014, 0.095), m['primary'], loc=(0, 0, 0.08), rot=(0.18, sx * 0.18, 0), parent=ear, subsurf=1)
        add_ellipsoid(f'EarIn_{side}', (0.013, 0.008, 0.068), m['pink'], loc=(0, -0.008, 0.076), rot=(0.18, sx * 0.18, 0), parent=ear, subsurf=0)

    for lname, (lx, ly, rd) in [('Leg_FL', (-0.05, -0.08, 0.026)), ('Leg_FR', (0.05, -0.08, 0.026)), ('Leg_BL', (-0.075, 0.07, 0.04)), ('Leg_BR', (0.075, 0.07, 0.04))]:
        leg = create_empty(lname, loc=(lx, ly, -0.05), parent=body)
        add_ellipsoid(f'{lname}_Foot', (rd, rd * 1.5, 0.024), m['secondary'], loc=(0, -0.015, -0.055), parent=leg, subsurf=1)

    tail = create_empty('Tail', loc=(0, 0.145, 0.01), parent=body)
    add_ellipsoid('Cotton_Tail', (0.042, 0.042, 0.042), m['primary'], loc=(0, 0.02, 0.01), parent=tail, subsurf=1)

    export_glb('bunny_cozy.glb')


# =============================================================================
# 14. TRICOLOR GUINEA PIG (Adorable waddling rodent pet)
# =============================================================================
def build_guinea_pig():
    clear_scene()
    m = common_materials()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.76, 0.44, 0.22, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.97, 0.94, 0.89, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.24, 0.18, 0.14, 1.0)

    root = create_empty('PetRoot')
    body = create_empty('Body', loc=(0, 0, 0.085), parent=root)
    add_ellipsoid('Torso_Bean', (0.088, 0.145, 0.074), m['primary'], loc=(0, 0, 0), parent=body, subsurf=2)
    add_ellipsoid('Band_White', (0.09, 0.058, 0.075), m['secondary'], loc=(0, -0.015, 0.002), parent=body, subsurf=1)
    add_ellipsoid('Rump_Dark', (0.084, 0.068, 0.072), m['accent'], loc=(0, 0.075, 0), parent=body, subsurf=1)

    head = create_empty('Head', loc=(0, -0.105, 0.015), parent=body)
    add_ellipsoid('Skull', (0.068, 0.072, 0.06), m['primary'], loc=(0, -0.02, 0.012), parent=head, subsurf=2)
    add_ellipsoid('Muzzle', (0.042, 0.036, 0.032), m['secondary'], loc=(0, -0.075, -0.002), parent=head, subsurf=1)
    add_ellipsoid('Nose', (0.014, 0.01, 0.01), m['pink'], loc=(0, -0.106, 0.006), parent=head, subsurf=0)
    add_expressive_eyes(head, m, x_off=0.046, y_off=-0.048, z_off=0.026, radius=0.014)
    for sx, s in [(-1, 'L'), (1, 'R')]:
        add_ellipsoid(f'Ear_{s}', (0.024, 0.012, 0.024), m['pink'], loc=(sx * 0.062, 0.005, 0.042), rot=(0.3, sx * -0.5, 0), parent=head, subsurf=1)

    for lname, (lx, ly) in [('Leg_FL', (-0.052, -0.075)), ('Leg_FR', (0.052, -0.075)), ('Leg_BL', (-0.058, 0.075)), ('Leg_BR', (0.058, 0.075))]:
        leg = create_empty(lname, loc=(lx, ly, -0.05), parent=body)
        add_ellipsoid(f'{lname}_Paw', (0.02, 0.026, 0.016), m['pink'], loc=(0, -0.005, -0.022), parent=leg, subsurf=0)

    export_glb('guinea_pig.glb')


def main():
    print(f'[Blender] Generating 14 detailed cozy pet GLBs in {OUT_DIR}')
    build_dog_golden()
    build_dog_corgi()
    build_cat_cozy(fluffy=False, filename='cat_cozy.glb')
    build_cat_cozy(fluffy=True, filename='cat_fluffy.glb')
    build_bird_parrot()
    build_bird_cage_canary()
    build_aquarium_tropical()
    build_fishbowl_goldfish()
    build_turtle_roaming()
    build_turtle_terrarium()
    build_hamster_habitat()
    build_hamster_roaming()
    build_bunny_cozy()
    build_guinea_pig()
    print('[Blender] All 14 GLB pet models exported successfully!')


if __name__ == '__main__':
    main()
