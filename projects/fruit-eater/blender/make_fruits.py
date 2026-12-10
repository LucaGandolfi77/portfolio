"""Generate 10 stylized 3D fruits for Fruit Eater and export to models/fruits.glb.

Run headless with:
  blender --background --python projects/fruit-eater/blender/make_fruits.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    return scene


def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


_mats = {}


def mat(name, color, rough=0.45, metal=0.0):
    key = (name, color, rough, metal)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes['Principled BSDF']
    bsdf.inputs['Base Color'].default_value = hexrgb(color) if isinstance(color, str) else color
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    _mats[key] = m
    return m


def make_empty(name):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def make_mesh(name, bm, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rot
    if material is not None:
        me.materials.append(material)
    if parent is not None:
        obj.parent = parent
    return obj


def uv_sphere(r=1.0, seg=(16, 12), scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return bm


def cone(r1=1.0, r2=0.0, h=1.0, seg=12):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    return bm


def leaf_bm(length=0.28, width=0.14):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=6, radius=0.5)
    bmesh.ops.scale(bm, vec=(length, width, 0.03), verts=bm.verts)
    bmesh.ops.translate(bm, vec=(length * 0.45, 0, 0), verts=bm.verts)
    return bm


def build_apple():
    root = make_empty('apple')
    m_red = mat('apple_red', '#e52521', rough=0.28)
    m_stem = mat('stem_brown', '#6b4226', rough=0.8)
    m_leaf = mat('leaf_green', '#3ca33c', rough=0.5)

    bm = uv_sphere(0.46, seg=(20, 14), scale=(1.0, 1.0, 0.92))
    # Subtle apple indent at top and bottom
    for v in bm.verts:
        r_xy = math.hypot(v.co.x, v.co.y)
        if r_xy < 0.22:
            factor = (0.22 - r_xy) / 0.22
            if v.co.z > 0:
                v.co.z -= factor * 0.10
            else:
                v.co.z += factor * 0.06
    make_mesh('apple_body', bm, m_red, root)

    bm_stem = cone(0.035, 0.025, 0.22, seg=8)
    make_mesh('apple_stem', bm_stem, m_stem, root, loc=(0, 0, 0.42), rot=(0.15, 0.1, 0))

    bm_leaf = leaf_bm(0.28, 0.14)
    make_mesh('apple_leaf', bm_leaf, m_leaf, root, loc=(0.02, 0, 0.46), rot=(0.25, -0.3, 0.4))
    return root


def build_banana():
    root = make_empty('banana')
    m_yellow = mat('banana_yellow', '#ffd82b', rough=0.38)
    m_tip = mat('banana_tip', '#5a3a1e', rough=0.85)

    bm = bmesh.new()
    steps = 14
    rings = []
    for i in range(steps + 1):
        t = i / steps
        ang = (t - 0.5) * 1.45
        cx = math.sin(ang) * 0.65
        cz = (math.cos(ang) - 0.85) * 0.55
        # Tapered hexagonal/octagonal cross section
        radius = 0.14 * math.sin(t * math.pi) ** 0.55 + 0.025
        ring = []
        n_sides = 8
        # tangent in xz
        tx = math.cos(ang)
        tz = -math.sin(ang)
        nx, nz = -tz, tx
        for j in range(n_sides):
            a = 2 * math.pi * j / n_sides
            vx = cx + nx * math.cos(a) * radius
            vy = math.sin(a) * radius
            vz = cz + nz * math.cos(a) * radius
            ring.append(bm.verts.new((vx, vy, vz)))
        rings.append(ring)

    for i in range(steps):
        r0, r1 = rings[i], rings[i + 1]
        n = len(r0)
        for j in range(n):
            bm.faces.new((r0[j], r0[(j + 1) % n], r1[(j + 1) % n], r1[j]))
    bm.faces.new(reversed(rings[0]))
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    make_mesh('banana_body', bm, m_yellow, root, rot=(0.2, 0.3, 0.2))

    # Small dark tips at both ends
    for idx, ang in enumerate((-0.74, 0.74)):
        cx = math.sin(ang) * 0.65
        cz = (math.cos(ang) - 0.85) * 0.55
        bm_t = uv_sphere(0.035, seg=(8, 6))
        make_mesh(f'banana_tip_{idx}', bm_t, m_tip, root, loc=(cx, 0, cz))
    return root


def build_grapes():
    root = make_empty('grapes')
    m_purple = mat('grape_purple', '#7b2cbf', rough=0.25)
    m_stem = mat('stem_brown', '#6b4226', rough=0.8)
    m_leaf = mat('leaf_green', '#3ca33c', rough=0.5)

    positions = [
        (0, 0, 0.22), (-0.15, 0.08, 0.18), (0.15, 0.08, 0.18),
        (-0.08, -0.14, 0.18), (0.09, -0.14, 0.18),
        (-0.12, 0.0, 0.02), (0.12, 0.0, 0.02), (0.0, 0.13, 0.02), (0.0, -0.13, 0.02),
        (-0.08, 0.06, -0.14), (0.08, -0.06, -0.14), (0.0, 0.0, -0.28),
    ]
    for i, pos in enumerate(positions):
        bm = uv_sphere(0.135, seg=(12, 9))
        make_mesh(f'grape_{i}', bm, m_purple, root, loc=pos)

    bm_stem = cone(0.03, 0.02, 0.24, seg=8)
    make_mesh('grapes_stem', bm_stem, m_stem, root, loc=(0, 0, 0.40), rot=(0.1, 0, 0))
    bm_leaf = leaf_bm(0.26, 0.16)
    make_mesh('grapes_leaf', bm_leaf, m_leaf, root, loc=(0.02, 0, 0.42), rot=(0.2, -0.25, 0.5))
    return root


def build_orange():
    root = make_empty('orange')
    m_orange = mat('orange_peel', '#ff7b00', rough=0.55)
    m_leaf = mat('leaf_green', '#3ca33c', rough=0.5)

    bm = uv_sphere(0.46, seg=(20, 14), scale=(1.0, 1.0, 0.96))
    make_mesh('orange_body', bm, m_orange, root)

    bm_calyx = cone(0.06, 0.03, 0.05, seg=6)
    make_mesh('orange_calyx', bm_calyx, m_leaf, root, loc=(0, 0, 0.44))
    bm_leaf = leaf_bm(0.24, 0.12)
    make_mesh('orange_leaf', bm_leaf, m_leaf, root, loc=(0.02, 0, 0.45), rot=(0.15, -0.2, 0.3))
    return root


def build_strawberry():
    root = make_empty('strawberry')
    m_red = mat('strawberry_red', '#e6192e', rough=0.42)
    m_leaf = mat('leaf_green', '#3ca33c', rough=0.5)
    m_seed = mat('seed_yellow', '#ffe066', rough=0.4)

    bm = uv_sphere(0.42, seg=(18, 14))
    for v in bm.verts:
        # Taper towards bottom (-Z), widen near top (+Z)
        t = (v.co.z + 0.42) / 0.84  # 0 at bottom, 1 at top
        scale_xy = 0.25 + 0.85 * (t ** 0.65)
        v.co.x *= scale_xy
        v.co.y *= scale_xy
        v.co.z *= 1.1
    make_mesh('strawberry_body', bm, m_red, root)

    # Leafy cap
    for i in range(6):
        ang = i * math.pi / 3
        bm_l = leaf_bm(0.24, 0.10)
        make_mesh(f'strawberry_cap_{i}', bm_l, m_leaf, root, loc=(0, 0, 0.41), rot=(0.25, 0.35, ang))

    # Seeds around mid-section
    for i in range(12):
        ang = i * (2 * math.pi / 12) + (0.25 if i % 2 else 0)
        z = -0.1 + (i % 3) * 0.16
        t = (z + 0.46) / 0.92
        r = 0.42 * (0.25 + 0.85 * (t ** 0.65)) * 0.98
        bm_s = uv_sphere(0.022, seg=(6, 4))
        make_mesh(f'strawberry_seed_{i}', bm_s, m_seed, root, loc=(math.cos(ang) * r, math.sin(ang) * r, z))
    return root


def build_cherry():
    root = make_empty('cherry')
    m_red = mat('cherry_red', '#b80c24', rough=0.18)
    m_stem = mat('cherry_stem', '#4a7c2c', rough=0.6)
    m_leaf = mat('leaf_green', '#3ca33c', rough=0.5)

    for idx, sx in enumerate((-0.22, 0.22)):
        bm = uv_sphere(0.22, seg=(16, 12))
        make_mesh(f'cherry_{idx}', bm, m_red, root, loc=(sx, 0, -0.18))

        bm_st = cone(0.018, 0.015, 0.52, seg=8)
        tilt = 0.38 if sx < 0 else -0.38
        make_mesh(f'cherry_stem_{idx}', bm_st, m_stem, root, loc=(sx * 0.55, 0, 0.12), rot=(0, tilt, 0))

    bm_leaf = leaf_bm(0.28, 0.13)
    make_mesh('cherry_leaf', bm_leaf, m_leaf, root, loc=(0.0, 0, 0.36), rot=(0.2, -0.25, 0.2))
    return root


def build_peach():
    root = make_empty('peach')
    m_peach = mat('peach_skin', '#ff8c69', rough=0.65)
    m_leaf = mat('leaf_green', '#3ca33c', rough=0.5)

    bm = uv_sphere(0.45, seg=(20, 14), scale=(1.0, 0.95, 0.98))
    for v in bm.verts:
        # Subtle peach cleft along +Y
        if v.co.y > 0 and abs(v.co.x) < 0.18:
            groove = (1.0 - abs(v.co.x) / 0.18) * 0.07
            v.co.y -= groove
        # Slight point at bottom
        if v.co.z < -0.2:
            v.co.z -= 0.04
    make_mesh('peach_body', bm, m_peach, root)

    bm_leaf = leaf_bm(0.26, 0.12)
    make_mesh('peach_leaf', bm_leaf, m_leaf, root, loc=(0.02, 0, 0.43), rot=(0.15, -0.25, 0.4))
    return root


def build_pineapple():
    root = make_empty('pineapple')
    m_gold = mat('pineapple_gold', '#e09f1f', rough=0.6)
    m_leaf = mat('pineapple_leaf', '#2d8a3e', rough=0.5)

    bm = uv_sphere(0.36, seg=(12, 8), scale=(0.95, 0.95, 1.25))
    make_mesh('pineapple_body', bm, m_gold, root, loc=(0, 0, -0.10), smooth=False)

    # Crown of spiky leaves
    for ring_idx, (count, tilt, z_off, length) in enumerate((
        (7, 0.55, 0.34, 0.32),
        (5, 0.28, 0.40, 0.36),
        (3, 0.08, 0.44, 0.38),
    )):
        for i in range(count):
            ang = i * (2 * math.pi / count) + ring_idx * 0.4
            bm_l = cone(0.06, 0.005, length, seg=4)
            make_mesh(
                f'pineapple_crown_{ring_idx}_{i}',
                bm_l,
                m_leaf,
                root,
                loc=(math.cos(ang) * 0.08, math.sin(ang) * 0.08, z_off + length * 0.35),
                rot=(math.sin(ang) * tilt, -math.cos(ang) * tilt, ang),
                smooth=False,
            )
    return root


def build_kiwi():
    root = make_empty('kiwi')
    m_skin = mat('kiwi_skin', '#8b5e34', rough=0.9)
    m_flesh = mat('kiwi_flesh', '#7bc950', rough=0.35)
    m_core = mat('kiwi_core', '#e9f5c9', rough=0.4)
    m_seed = mat('seed_black', '#1a1a1a', rough=0.3)

    # Half kiwi so the bright green inside is immediately recognizable
    bm = uv_sphere(0.42, seg=(18, 12), scale=(1.0, 0.72, 1.15))
    for v in bm.verts:
        if v.co.y > 0:
            v.co.y = 0.0
    make_mesh('kiwi_skin', bm, m_skin, root)

    bm_f = cone(0.38, 0.38, 0.02, seg=18)
    make_mesh('kiwi_flesh', bm_f, m_flesh, root, loc=(0, 0.015, 0), rot=(math.pi / 2, 0, 0))

    bm_c = cone(0.14, 0.14, 0.025, seg=14)
    make_mesh('kiwi_core', bm_c, m_core, root, loc=(0, 0.02, 0), rot=(math.pi / 2, 0, 0))

    for i in range(10):
        ang = i * (2 * math.pi / 10)
        bm_s = uv_sphere(0.02, seg=(6, 4))
        make_mesh(f'kiwi_seed_{i}', bm_s, m_seed, root, loc=(math.cos(ang) * 0.22, 0.025, math.sin(ang) * 0.24))
    return root


def build_watermelon():
    root = make_empty('watermelon')
    m_rind = mat('melon_rind', '#1f7a32', rough=0.5)
    m_pith = mat('melon_pith', '#e8f5e0', rough=0.5)
    m_flesh = mat('melon_flesh', '#ff3b4e', rough=0.35)
    m_seed = mat('seed_black', '#1a1a1a', rough=0.3)

    def wedge_bm(radius, thickness, angle_span):
        bm = bmesh.new()
        segs = 10
        top_v = [bm.verts.new((0, 0, thickness / 2))]
        bot_v = [bm.verts.new((0, 0, -thickness / 2))]
        for i in range(segs + 1):
            a = -angle_span / 2 + angle_span * (i / segs)
            x = math.sin(a) * radius
            y = -math.cos(a) * radius + radius * 0.45
            top_v.append(bm.verts.new((x, y, thickness / 2)))
            bot_v.append(bm.verts.new((x, y, -thickness / 2)))
        # Center offset to match
        top_v[0].co.y = radius * 0.45
        bot_v[0].co.y = radius * 0.45
        for i in range(1, segs + 1):
            bm.faces.new((top_v[0], top_v[i], top_v[i + 1]))
            bm.faces.new((bot_v[0], bot_v[i + 1], bot_v[i]))
            bm.faces.new((top_v[i], bot_v[i], bot_v[i + 1], top_v[i + 1]))
        bm.faces.new((top_v[0], bot_v[0], bot_v[1], top_v[1]))
        bm.faces.new((top_v[0], top_v[-1], bot_v[-1], bot_v[0]))
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return bm

    make_mesh('melon_rind', wedge_bm(0.62, 0.16, 1.35), m_rind, root, rot=(math.pi / 2, 0, 0), smooth=False)
    make_mesh('melon_pith', wedge_bm(0.56, 0.17, 1.32), m_pith, root, loc=(0, 0, 0.015), rot=(math.pi / 2, 0, 0), smooth=False)
    make_mesh('melon_flesh', wedge_bm(0.51, 0.18, 1.28), m_flesh, root, loc=(0, 0, 0.03), rot=(math.pi / 2, 0, 0), smooth=False)

    for idx, (sx, sz) in enumerate(((-0.14, 0.05), (0.14, 0.05), (0.0, -0.05), (-0.08, -0.14), (0.08, -0.14))):
        bm_s = uv_sphere(0.022, seg=(6, 4), scale=(0.8, 1.8, 1.2))
        make_mesh(f'melon_seed_{idx}', bm_s, m_seed, root, loc=(sx, 0.0, sz))
    return root


def main():
    reset_scene()
    builders = [
        build_apple,
        build_banana,
        build_grapes,
        build_orange,
        build_strawberry,
        build_cherry,
        build_peach,
        build_pineapple,
        build_kiwi,
        build_watermelon,
    ]
    for fn in builders:
        fn()

    here = os.path.dirname(os.path.abspath(__file__))
    out_path = os.path.normpath(os.path.join(here, '..', 'models', 'fruits.glb'))
    os.makedirs(os.path.dirname(out_path), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    print('Exported', out_path, os.path.getsize(out_path), 'bytes')


if __name__ == '__main__':
    main()
