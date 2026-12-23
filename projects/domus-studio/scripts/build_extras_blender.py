"""
Domus Studio — Procedural Blender 5.3 Extra Cozy Assets Generator.
Exports 4 detailed GLB models into projects/domus-studio/models/extras/:
  1. koi_pond.glb       (stone-rimmed garden pond with lily pads, lotus & 3 animated Koi fish)
  2. greenhouse.glb     (glass & cedar conservatory with planter benches and pots)
  3. resident_avatar.glb (articulated cozy resident with customizable skin/clothes/hair/eyes)
  4. christmas_tree.glb (layered evergreen tree with basket stand, star & glowing baubles)

Run headless:
  blender --background --python projects/domus-studio/scripts/build_extras_blender.py
"""

import math
import os
import bpy
import bmesh
from mathutils import Vector, Euler

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, '..', 'models', 'extras'))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, roughness=0.65, metallic=0.0, alpha=1.0, emission=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (rgba[0], rgba[1], rgba[2], 1.0)
    bsdf.inputs['Roughness'].default_value = roughness
    bsdf.inputs['Metallic'].default_value = metallic
    if alpha < 1.0:
        bsdf.inputs['Alpha'].default_value = alpha
        if hasattr(mat, 'surface_render_method'):
            mat.surface_render_method = 'BLENDED'
    if emission is not None and 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (emission[0], emission[1], emission[2], 1.0)
        bsdf.inputs['Emission Strength'].default_value = emission_strength
    return mat


def common_mats():
    return {
        'primary': make_mat('mat_primary', (0.90, 0.72, 0.56), roughness=0.68),
        'secondary': make_mat('mat_secondary', (0.36, 0.54, 0.44), roughness=0.78),
        'accent': make_mat('mat_accent', (0.82, 0.34, 0.28), roughness=0.52),
        'eyes': make_mat('mat_eyes', (0.24, 0.16, 0.10), roughness=0.10),
        'pupil': make_mat('mat_pupil', (0.04, 0.04, 0.05), roughness=0.05),
        'sclera': make_mat('mat_sclera', (0.98, 0.97, 0.95), roughness=0.14),
        'wood': make_mat('mat_wood', (0.64, 0.44, 0.25), roughness=0.58),
        'wood_dark': make_mat('mat_wood_dark', (0.36, 0.24, 0.14), roughness=0.56),
        'stone': make_mat('mat_stone', (0.58, 0.55, 0.50), roughness=0.88),
        'stone_dark': make_mat('mat_stone_dark', (0.42, 0.40, 0.36), roughness=0.90),
        'sand': make_mat('mat_sand', (0.78, 0.69, 0.54), roughness=0.92),
        'water': make_mat('mat_water', (0.22, 0.58, 0.66), roughness=0.08, alpha=0.45),
        'glass': make_mat('mat_glass', (0.85, 0.95, 0.98), roughness=0.06, alpha=0.22),
        'plant': make_mat('mat_plant', (0.20, 0.46, 0.24), roughness=0.78),
        'plant_bright': make_mat('mat_plant_bright', (0.38, 0.68, 0.34), roughness=0.74),
        'lotus': make_mat('mat_lotus', (0.96, 0.66, 0.72), roughness=0.55),
        'gold': make_mat('mat_gold', (0.92, 0.74, 0.26), roughness=0.24, metallic=0.88),
        'glow': make_mat('mat_glow', (1.0, 0.90, 0.62), roughness=0.18, emission=(1.0, 0.86, 0.50), emission_strength=2.5),
        'pants': make_mat('mat_pants', (0.26, 0.32, 0.40), roughness=0.82),
        'shoes': make_mat('mat_shoes', (0.34, 0.22, 0.15), roughness=0.55),
        'terracotta': make_mat('mat_terracotta', (0.76, 0.40, 0.26), roughness=0.78),
        'soil': make_mat('mat_soil', (0.28, 0.20, 0.14), roughness=0.96),
        'white': make_mat('mat_white', (0.96, 0.94, 0.90), roughness=0.65),
    }


def smooth(obj):
    for p in obj.data.polygons:
        p.use_smooth = True


def create_empty(name, loc=(0, 0, 0), parent=None):
    emp = bpy.data.objects.new(name, None)
    bpy.context.collection.objects.link(emp)
    emp.location = Vector(loc)
    if parent:
        emp.parent = parent
    return emp


def build_obj(name, bm, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, is_smooth=True):
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot, 'XYZ')
    if mat:
        obj.data.materials.append(mat)
    if is_smooth:
        smooth(obj)
    if parent:
        obj.parent = parent
    return obj


def add_ellipsoid(name, radii, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, segs=12, rings=8):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=Vector(radii), verts=bm.verts)
    return build_obj(name, bm, mat, loc=loc, rot=rot, parent=parent)


def add_box(name, size, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=Vector(size), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect='EDGES', clamp_overlap=True)
    return build_obj(name, bm, mat, loc=loc, rot=rot, parent=parent, is_smooth=bevel > 0)


def add_cyl(name, r1, r2, depth, mat, loc=(0, 0, 0), rot=(0, 0, 0), parent=None, segs=16):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=depth)
    return build_obj(name, bm, mat, loc=loc, rot=rot, parent=parent)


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
    print(f'[Blender] Exported {filename} ({os.path.getsize(path) / 1024:.1f} KB)')


# 1. KOI POND (natural stone border, water, lily pads, lotus, 3 Koi fish)
def build_koi_pond():
    clear_scene()
    m = common_mats()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.94, 0.42, 0.16, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.98, 0.94, 0.88, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.96, 0.72, 0.24, 1.0)

    root = create_empty('PondRoot')
    # Sandy pond bed & calm teal water surface
    add_cyl('Bed', 0.96, 1.05, 0.04, m['sand'], loc=(0, 0, 0.02), parent=root, segs=24)
    add_cyl('Water_Surface', 0.94, 0.94, 0.12, m['water'], loc=(0, 0, 0.09), parent=root, segs=24)

    # Ring of 16 sculpted river stones
    for i in range(16):
        a = (i / 16) * math.tau
        rad = 0.96 + (i % 3) * 0.05
        sx = 0.22 + (i % 2) * 0.07
        sy = 0.17 + (i % 3) * 0.04
        sz = 0.11 + (i % 2) * 0.05
        smat = m['stone'] if i % 2 == 0 else m['stone_dark']
        add_ellipsoid(f'Stone_{i}', (sx, sy, sz), smat, loc=(math.cos(a) * rad, math.sin(a) * rad, sz * 0.78), rot=(0, 0, a + 0.4), parent=root)

    # Lily pads & pink lotus flowers
    pads = [(-0.42, 0.34, 0.18), (-0.54, 0.16, 0.13), (0.38, -0.32, 0.19), (0.50, -0.14, 0.14), (0.12, 0.56, 0.15)]
    for pi, (px, py, pr) in enumerate(pads):
        add_cyl(f'LilyPad_{pi}', pr, pr, 0.012, m['plant_bright'] if pi % 2 == 0 else m['plant'], loc=(px, py, 0.155), parent=root, segs=14)
        if pi in (0, 2):
            for li in range(5):
                la = (li / 5) * math.tau
                add_ellipsoid(f'Lotus_{pi}_{li}', (0.04, 0.018, 0.032), m['lotus'], loc=(px + math.cos(la) * 0.03, py + math.sin(la) * 0.03, 0.18), rot=(0.45, 0, la), parent=root, segs=8, rings=6)
            add_ellipsoid(f'LotusCore_{pi}', (0.022, 0.022, 0.018), m['gold'], loc=(px, py, 0.185), parent=root, segs=8, rings=6)

    # 3 animated Koi fish
    koi_specs = [
        ('Fish_1', m['primary'], m['secondary'], (-0.18, -0.22, 0.115), 1.15),
        ('Fish_2', m['secondary'], m['primary'], (0.24, 0.12, 0.105), 1.05),
        ('Fish_3', m['accent'], m['secondary'], (-0.06, 0.28, 0.11), 0.95),
    ]
    for fname, bmat, fmat, floc, sc in koi_specs:
        f = create_empty(fname, loc=floc, parent=root)
        add_ellipsoid(f'{fname}_Body', (0.042 * sc, 0.135 * sc, 0.038 * sc), bmat, loc=(0, 0, 0), parent=f)
        add_ellipsoid(f'{fname}_Spot', (0.038 * sc, 0.065 * sc, 0.032 * sc), fmat, loc=(0, -0.025 * sc, 0.016 * sc), parent=f)
        tail = create_empty(f'{fname}_Tail', loc=(0, 0.12 * sc, 0), parent=f)
        add_ellipsoid(f'{fname}_TailFin', (0.012 * sc, 0.075 * sc, 0.034 * sc), fmat, loc=(0, 0.045 * sc, 0), parent=tail)

    export_glb('koi_pond.glb')


# 2. GLASS GREENHOUSE CONSERVATORY
def build_greenhouse():
    clear_scene()
    m = common_mats()
    root = create_empty('GreenhouseRoot')
    w, d, h_wall, h_peak = 2.40, 1.80, 1.72, 2.38

    # Low stone foundation curb
    add_box('Curb_Back', (w, 0.10, 0.34), m['stone'], loc=(0, d / 2 - 0.05, 0.17), parent=root)
    add_box('Curb_Left', (0.10, d, 0.34), m['stone'], loc=(-w / 2 + 0.05, 0, 0.17), parent=root)
    add_box('Curb_Right', (0.10, d, 0.34), m['stone'], loc=(w / 2 - 0.05, 0, 0.17), parent=root)

    # Cedar corner & center posts
    for sx in [-1, 1]:
        for sy in [-1, 1]:
            add_box(f'Post_{sx}_{sy}', (0.07, 0.07, h_wall), m['wood'], loc=(sx * (w / 2 - 0.035), sy * (d / 2 - 0.035), h_wall / 2), parent=root)
    # Front doorway posts
    for sx in [-0.36, 0.36]:
        add_box(f'DoorPost_{sx}', (0.06, 0.06, h_wall), m['wood'], loc=(sx, -d / 2 + 0.035, h_wall / 2), parent=root)

    # Eaves beams & ridge beam
    add_box('Eave_L', (0.07, d, 0.07), m['wood'], loc=(-w / 2 + 0.035, 0, h_wall), parent=root)
    add_box('Eave_R', (0.07, d, 0.07), m['wood'], loc=(w / 2 - 0.035, 0, h_wall), parent=root)
    add_box('Ridge', (0.08, d + 0.1, 0.08), m['wood_dark'], loc=(0, 0, h_peak), parent=root)

    # Gable roof rafters
    roof_rise = h_peak - h_wall
    slope_len = math.hypot(w / 2, roof_rise)
    slope_ang = math.atan2(roof_rise, w / 2)
    for ry in [-d / 2 + 0.05, 0, d / 2 - 0.05]:
        add_box(f'RafterL_{ry}', (slope_len, 0.055, 0.06), m['wood'], loc=(-w / 4, ry, h_wall + roof_rise / 2), rot=(0, -slope_ang, 0), parent=root)
        add_box(f'RafterR_{ry}', (slope_len, 0.055, 0.06), m['wood'], loc=(w / 4, ry, h_wall + roof_rise / 2), rot=(0, slope_ang, 0), parent=root)

    # Glass enclosure & pitched roof panes
    add_box('Glass_Wall_L', (0.02, d - 0.1, h_wall - 0.34), m['glass'], loc=(-w / 2 + 0.04, 0, 0.34 + (h_wall - 0.34) / 2), parent=root)
    add_box('Glass_Wall_R', (0.02, d - 0.1, h_wall - 0.34), m['glass'], loc=(w / 2 - 0.04, 0, 0.34 + (h_wall - 0.34) / 2), parent=root)
    add_box('Glass_Wall_B', (w - 0.1, 0.02, h_wall - 0.34), m['glass'], loc=(0, d / 2 - 0.04, 0.34 + (h_wall - 0.34) / 2), parent=root)
    add_box('Glass_Roof_L', (slope_len, d, 0.02), m['glass'], loc=(-w / 4, 0, h_wall + roof_rise / 2 + 0.02), rot=(0, -slope_ang, 0), parent=root)
    add_box('Glass_Roof_R', (slope_len, d, 0.02), m['glass'], loc=(w / 4, 0, h_wall + roof_rise / 2 + 0.02), rot=(0, slope_ang, 0), parent=root)

    # Interior cedar potting benches & terracotta plant pots
    for sx in [-1, 1]:
        add_box(f'Bench_{sx}', (0.52, d - 0.36, 0.05), m['wood'], loc=(sx * (w / 2 - 0.34), 0.04, 0.78), parent=root)
        add_box(f'BenchLeg_{sx}', (0.48, d - 0.42, 0.74), m['wood_dark'], loc=(sx * (w / 2 - 0.34), 0.04, 0.39), parent=root)
        for py in [-0.45, 0.0, 0.45]:
            add_cyl(f'Pot_{sx}_{py}', 0.09, 0.12, 0.16, m['terracotta'], loc=(sx * (w / 2 - 0.34), py, 0.88), parent=root, segs=12)
            add_cyl(f'Soil_{sx}_{py}', 0.10, 0.10, 0.02, m['soil'], loc=(sx * (w / 2 - 0.34), py, 0.95), parent=root, segs=10)
            add_ellipsoid(f'Plant_{sx}_{py}', (0.14, 0.14, 0.18), m['plant_bright'] if py == 0 else m['plant'], loc=(sx * (w / 2 - 0.34), py, 1.12), parent=root)

    export_glb('greenhouse.glb')


# 3. CUSTOMIZABLE COZY RESIDENT AVATAR (articulated limbs & customizable skin/clothes/hair/eyes)
def build_resident_avatar():
    clear_scene()
    m = common_mats()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.91, 0.74, 0.60, 1.0)  # Skin
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.44, 0.62, 0.50, 1.0)  # Cozy Sweater
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.34, 0.22, 0.15, 1.0)  # Hair

    root = create_empty('AvatarRoot')
    body = create_empty('Body', loc=(0, 0, 0.84), parent=root)

    # Cozy oversized knit sweater torso
    add_ellipsoid('Sweater_Torso', (0.19, 0.13, 0.28), m['secondary'], loc=(0, 0, 0.14), parent=body, segs=16, rings=10)
    add_cyl('Sweater_Hem', 0.18, 0.19, 0.10, m['secondary'], loc=(0, 0, -0.06), parent=body)
    add_cyl('Neck', 0.055, 0.058, 0.12, m['primary'], loc=(0, 0, 0.42), parent=body)

    # Articulated Head
    head = create_empty('Head', loc=(0, 0, 0.48), parent=body)
    add_ellipsoid('Skull', (0.135, 0.135, 0.155), m['primary'], loc=(0, 0, 0.12), parent=head, segs=16, rings=12)
    # Cozy rounded hair cap + fringe
    add_ellipsoid('Hair_Cap', (0.148, 0.148, 0.135), m['accent'], loc=(0, 0.02, 0.165), parent=head, segs=16, rings=10)
    add_ellipsoid('Hair_Bun', (0.072, 0.072, 0.068), m['accent'], loc=(0, 0.15, 0.19), parent=head, segs=12, rings=8)
    # Subtle ears & nose
    for sx in [-1, 1]:
        add_ellipsoid(f'Ear_{sx}', (0.022, 0.026, 0.036), m['primary'], loc=(sx * 0.132, 0.0, 0.11), parent=head, segs=8, rings=6)
        add_ellipsoid(f'Eye_Iris_{sx}', (0.022, 0.014, 0.024), m['eyes'], loc=(sx * 0.048, -0.122, 0.12), parent=head, segs=10, rings=6)
        add_ellipsoid(f'Eye_Gleam_{sx}', (0.008, 0.007, 0.008), m['sclera'], loc=(sx * 0.043, -0.133, 0.128), parent=head, segs=6, rings=5)
    add_ellipsoid('Nose', (0.016, 0.022, 0.015), m['primary'], loc=(0, -0.138, 0.095), parent=head, segs=8, rings=6)

    # Articulated Arms
    for sx, side in [(-1, 'L'), (1, 'R')]:
        arm = create_empty(f'Arm_{side}', loc=(sx * 0.21, 0, 0.34), parent=body)
        add_cyl(f'Sleeve_{side}', 0.056, 0.048, 0.38, m['secondary'], loc=(0, 0, -0.19), parent=arm, segs=12)
        add_ellipsoid(f'Hand_{side}', (0.038, 0.038, 0.046), m['primary'], loc=(0, 0, -0.40), parent=arm, segs=10, rings=8)

    # Articulated Legs & Boots
    for sx, side in [(-1, 'L'), (1, 'R')]:
        leg = create_empty(f'Leg_{side}', loc=(sx * 0.095, 0, -0.06), parent=body)
        add_cyl(f'Pant_{side}', 0.072, 0.062, 0.64, m['pants'], loc=(0, 0, -0.34), parent=leg, segs=12)
        add_ellipsoid(f'Boot_{side}', (0.064, 0.115, 0.056), m['shoes'], loc=(0, -0.035, -0.71), parent=leg, segs=12, rings=8)

    export_glb('resident_avatar.glb')


# 4. TWINKLING COZY CHRISTMAS TREE
def build_christmas_tree():
    clear_scene()
    m = common_mats()
    m['primary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.14, 0.38, 0.22, 1.0)
    m['secondary'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.88, 0.68, 0.26, 1.0)
    m['accent'].node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.78, 0.20, 0.20, 1.0)

    root = create_empty('TreeRoot')
    # Woven basket base & trunk
    add_cyl('Basket', 0.22, 0.27, 0.28, m['wood'], loc=(0, 0, 0.14), parent=root, segs=16)
    add_cyl('Trunk', 0.065, 0.085, 0.42, m['wood_dark'], loc=(0, 0, 0.32), parent=root, segs=10)

    # 5 layered evergreen bough tiers
    tiers = [
        (0.68, 0.56, 0.52),
        (0.56, 0.48, 0.86),
        (0.45, 0.42, 1.18),
        (0.34, 0.36, 1.48),
        (0.22, 0.32, 1.76),
    ]
    for ti, (rad, th, tz) in enumerate(tiers):
        add_cyl(f'Bough_{ti}', rad, 0.06, th, m['primary'], loc=(0, 0, tz), parent=root, segs=16)
        # Ring of red/gold baubles and warm fairy bulbs
        count = max(4, 10 - ti)
        for bi in range(count):
            a = (bi / count) * math.tau + ti * 0.45
            br = rad * 0.78
            bx, by = math.cos(a) * br, math.sin(a) * br
            bz = tz - th * 0.32
            bmat = m['glow'] if bi % 2 == 0 else (m['accent'] if bi % 4 == 1 else m['secondary'])
            add_ellipsoid(f'Ornament_{ti}_{bi}', (0.036, 0.036, 0.036), bmat, loc=(bx, by, bz), parent=root, segs=8, rings=6)

    # Golden star topper
    add_ellipsoid('Star_Top', (0.095, 0.032, 0.095), m['glow'], loc=(0, 0, 2.02), parent=root, segs=8, rings=6)
    add_ellipsoid('Star_Cross', (0.032, 0.032, 0.13), m['secondary'], loc=(0, 0, 2.02), parent=root, segs=8, rings=6)

    export_glb('christmas_tree.glb')


def main():
    print(f'[Blender] Generating 4 cozy extra GLBs in {OUT_DIR}')
    build_koi_pond()
    build_greenhouse()
    build_resident_avatar()
    build_christmas_tree()
    print('[Blender] Done!')


if __name__ == '__main__':
    main()
