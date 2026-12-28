"""Generate the Sunset Compass 3D observatory for models/tramonto.glb.

Run headless from the repository root:
  blender --background --python projects/tramonto/blender/make_tramonto.py

Scene layout (Blender Z-up; glTF exports Y-up):
  - HorizonRing: floating glass/obsidian disc with two 360° low-poly mountain ridges.
  - CompassDial: graduated brass/glass bezel, tick ring and block cardinal letters.
  - Sun: emissive core + translucent halo, moved by the app with real solar azimuth/altitude.
  - HeadingMarker: fixed gold pointer at the front of the scene.
  - Clouds: four stylised cloud clusters drifting around the horizon.

Also renders blender/preview.png for visual review.
"""
import math
import os
import random
import bpy
import bmesh
from mathutils import Matrix, Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT_GLB = os.path.normpath(os.path.join(HERE, '..', 'models', 'tramonto.glb'))
OUT_PREVIEW = os.path.join(HERE, 'preview.png')

TAU = math.pi * 2


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.fps = 30
    return scene


def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


_mats = {}


def mat(name, color, rough=0.5, metal=0.0, alpha=1.0, emit=None, emit_strength=1.0):
    key = (name, color, rough, metal, alpha, emit, emit_strength)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexrgb(color) if isinstance(color, str) else color
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if alpha < 1.0:
        b.inputs['Alpha'].default_value = alpha
        try:
            m.surface_render_method = 'BLENDED'
        except Exception:
            try:
                m.blend_method = 'BLEND'
            except Exception:
                pass
    if emit:
        b.inputs['Emission Color'].default_value = hexrgb(emit) if isinstance(emit, str) else emit
        b.inputs['Emission Strength'].default_value = emit_strength
    try:
        m.use_backface_culling = False
    except Exception:
        pass
    _mats[key] = m
    return m


def make_empty(name, parent=None, loc=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = loc
    if parent is not None:
        obj.parent = parent
    return obj


def make_mesh(name, bm, material, parent=None, loc=(0, 0, 0), rot=(0, 0, 0), smooth=False):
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


def cube(bm, size, matrix):
    res = bmesh.ops.create_cube(bm, size=1.0)
    verts = res['verts']
    bmesh.ops.scale(bm, vec=size, verts=verts)
    bmesh.ops.transform(bm, matrix=matrix, verts=verts)
    return verts


def bar(bm, p0, p1, width, z0, z1):
    x1, y1 = p0
    x2, y2 = p1
    dx, dy = x2 - x1, y2 - y1
    length = math.hypot(dx, dy)
    if length < 1e-6:
        return
    angle = math.atan2(dy, dx) - math.pi / 2
    mid = Vector(((x1 + x2) / 2, (y1 + y2) / 2, (z0 + z1) / 2))
    m = Matrix.Translation(mid) @ Matrix.Rotation(angle, 4, 'Z')
    cube(bm, (width, length, z1 - z0), m)


def cylinder_bm(radius, depth, segs=48):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=segs,
        radius1=radius, radius2=radius, depth=depth
    )
    return bm


def ring_bm(r_in, r_out, z0, z1, segs=64):
    bm = bmesh.new()
    rings = {k: [] for k in ('ib', 'ob', 'it', 'ot')}
    for i in range(segs):
        a = TAU * i / segs
        s, c = math.sin(a), math.cos(a)
        rings['ib'].append(bm.verts.new((r_in * s, r_in * c, z0)))
        rings['ob'].append(bm.verts.new((r_out * s, r_out * c, z0)))
        rings['it'].append(bm.verts.new((r_in * s, r_in * c, z1)))
        rings['ot'].append(bm.verts.new((r_out * s, r_out * c, z1)))
    for i in range(segs):
        j = (i + 1) % segs
        ib0, ib1 = rings['ib'][i], rings['ib'][j]
        ob0, ob1 = rings['ob'][i], rings['ob'][j]
        it0, it1 = rings['it'][i], rings['it'][j]
        ot0, ot1 = rings['ot'][i], rings['ot'][j]
        bm.faces.new((it0, ot0, ot1, it1))
        bm.faces.new((ib1, ob1, ob0, ib0))
        bm.faces.new((ob0, ob1, ot1, ot0))
        bm.faces.new((ib1, ib0, it0, it1))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sphere_bm(radius, seg=(20, 14), scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=radius)
    if scale != (1, 1, 1):
        bmesh.ops.scale(bm, vec=scale, verts=bm.verts)
    return bm


def ridge(name, r_in, r_out, base_z, base_h, amp, phase, segs, material, parent):
    bm = bmesh.new()
    cols = []
    for i in range(segs):
        a = TAU * i / segs
        h = base_h + amp * (
            0.48
            + 0.27 * math.sin(3 * a + phase)
            + 0.16 * math.sin(5 * a + phase * 1.7 + 0.4)
            + 0.09 * math.sin(9 * a + phase * 0.6 + 1.1)
        )
        h = max(0.10, h)
        jitter = 0.10 * math.sin(7 * a + phase * 2.3) + 0.05 * math.sin(13 * a + 0.7)
        r_top = max(r_in + 0.14, min(r_out - 0.14, (r_in + r_out) / 2 + jitter))
        r_ou = r_out - (r_out - r_in) * 0.34
        r_iu = r_in + (r_out - r_in) * 0.34
        profile = [
            (r_out * math.sin(a), r_out * math.cos(a), base_z),
            (r_ou * math.sin(a), r_ou * math.cos(a), base_z + h * 0.56),
            (r_top * math.sin(a), r_top * math.cos(a), base_z + h),
            (r_iu * math.sin(a), r_iu * math.cos(a), base_z + h * 0.34),
            (r_in * math.sin(a), r_in * math.cos(a), base_z),
        ]
        cols.append([bm.verts.new(p) for p in profile])
    for i in range(segs):
        c0 = cols[i]
        c1 = cols[(i + 1) % segs]
        for k in range(4):
            bm.faces.new((c0[k], c1[k], c1[k + 1], c0[k + 1]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make_mesh(name, bm, material, parent, smooth=False)


GLYPHS = {
    'N': [
        ((-0.11, 0.20), (-0.11, -0.20)),
        ((0.11, 0.20), (0.11, -0.20)),
        ((-0.11, 0.20), (0.11, -0.20)),
    ],
    'E': [
        ((-0.11, 0.20), (-0.11, -0.20)),
        ((-0.11, 0.20), (0.11, 0.20)),
        ((-0.11, 0.0), (0.06, 0.0)),
        ((-0.11, -0.20), (0.11, -0.20)),
    ],
    'S': [
        ((0.10, 0.20), (-0.11, 0.20)),
        ((-0.11, 0.20), (-0.11, 0.0)),
        ((-0.11, 0.0), (0.11, 0.0)),
        ((0.11, 0.0), (0.11, -0.20)),
        ((0.11, -0.20), (-0.10, -0.20)),
    ],
    'W': [
        ((-0.14, 0.20), (-0.07, -0.20)),
        ((-0.07, -0.20), (0.0, 0.02)),
        ((0.0, 0.02), (0.07, -0.20)),
        ((0.07, -0.20), (0.14, 0.20)),
    ],
}


def cardinal_letters(dial, material_gold, material_light):
    radius = 1.58
    z0, z1 = 0.115, 0.155
    width = 0.058
    for idx, letter in enumerate(('N', 'E', 'S', 'W')):
        angle = idx * math.pi / 2
        bm = bmesh.new()
        for p0, p1 in GLYPHS[letter]:
            bar(bm, p0, p1, width, z0, z1)
        place = Matrix.Translation((math.sin(angle) * radius, math.cos(angle) * radius, 0))
        bmesh.ops.transform(bm, matrix=place, verts=bm.verts)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        make_mesh('Dial_' + letter, bm, material_gold if letter == 'N' else material_light, dial, smooth=False)


OCT_FACES = [(0, 2, 4), (2, 1, 4), (1, 3, 4), (3, 0, 4),
             (2, 0, 5), (1, 2, 5), (3, 1, 5), (0, 3, 5)]


def add_octa(bm, center, r):
    cx, cy, cz = center
    pts = [
        (cx + r, cy, cz), (cx - r, cy, cz),
        (cx, cy + r, cz), (cx, cy - r, cz),
        (cx, cy, cz + r), (cx, cy, cz - r),
    ]
    verts = [bm.verts.new(p) for p in pts]
    for a, b, c in OCT_FACES:
        bm.faces.new((verts[a], verts[b], verts[c]))


def unit_vector(rng):
    z = rng.uniform(-1.0, 1.0)
    a = rng.uniform(0, TAU)
    r = math.sqrt(max(0.0, 1.0 - z * z))
    return Vector((r * math.cos(a), r * math.sin(a), z))


def build_sky(root):
    """A star dome + Milky Way band that follows the camera in Three.js."""
    m_star = mat('Star', '#eef2ff', rough=0.4, emit='#eef2ff', emit_strength=2.4)
    m_milky = mat('MilkyWay', '#aebcff', rough=0.5, alpha=0.75, emit='#a3b4ff', emit_strength=1.4)
    rng = random.Random(73)

    sky = make_empty('SkyDome', root)
    sky.scale = (42, 42, 42)

    bm = bmesh.new()
    for i in range(170):
        d = unit_vector(rng)
        size = rng.uniform(0.0011, 0.0025)
        if i % 13 == 0:
            size = 0.0033
        add_octa(bm, tuple(d), size)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    stars = make_mesh('Stars', bm, m_star, sky, smooth=False)

    # Tilted galactic band with a denser stream of tiny stars.
    normal = Vector((0.46, -0.34, 0.82)).normalized()
    u = Vector((1, 0, 0)).cross(normal).normalized()
    v = normal.cross(u).normalized()
    bm_band = bmesh.new()
    for i in range(150):
        phi = rng.uniform(0, TAU)
        offset = rng.gauss(0.0, 0.10)
        d = (u * math.cos(phi) + v * math.sin(phi) + normal * offset).normalized()
        size = rng.uniform(0.0008, 0.0017)
        add_octa(bm_band, tuple(d), size)
    bmesh.ops.recalc_face_normals(bm_band, faces=bm_band.faces)
    band = make_mesh('MilkyWay', bm_band, m_milky, sky, smooth=False)
    return sky, stars, band


def build_moon(root):
    m_moon = mat('MoonCore', '#f2efe2', rough=0.86, emit='#e9e5ff', emit_strength=0.42)
    m_crater = mat('MoonCrater', '#c3c1d8', rough=0.95)
    moon = make_empty('Moon', root, loc=(-2.2, 2.1, 2.4))
    make_mesh('Moon_Core', sphere_bm(0.26, (18, 12)), m_moon, moon, smooth=True)
    craters = [(-0.12, 0.10, 0.045), (0.09, 0.14, 0.032), (0.15, -0.04, 0.05),
               (-0.06, -0.05, 0.034), (-0.01, 0.06, 0.022), (0.04, -0.17, 0.036)]
    for i, (cx, cz, cr) in enumerate(craters):
        cy = -math.sqrt(max(0.001, 0.26 * 0.26 - cx * cx - cz * cz))
        bm = sphere_bm(cr, (8, 6), scale=(1.0, 0.25, 1.0))
        make_mesh(f'Moon_Crater_{i}', bm, m_crater, moon,
                  loc=(cx, cy - 0.004, cz), smooth=True)
    return moon


def build_scene():
    reset()
    root = make_empty('TramontoRoot')
    build_sky(root)
    build_moon(root)

    m_base = mat('BaseDark', '#10142f', rough=0.42, metal=0.45)
    m_rim = mat('BaseRim', '#c9a46e', rough=0.28, metal=0.72)
    m_glass = mat('GlassEdge', '#7fb6ff', rough=0.12, metal=0.2, alpha=0.55)
    m_water = mat('Water', '#0e1b45', rough=0.16, metal=0.55)
    m_far = mat('RidgeFar', '#2b2860', rough=0.78)
    m_near = mat('RidgeNear', '#17183e', rough=0.82)
    m_brass = mat('DialBrass', '#e2bd82', rough=0.25, metal=0.78)
    m_tick = mat('DialTick', '#f2e6cc', rough=0.4, metal=0.25, emit='#ffdca0', emit_strength=0.15)
    m_gold = mat('DialNorth', '#ffcf7a', rough=0.32, metal=0.45, emit='#ffb347', emit_strength=0.85)
    m_light = mat('DialLight', '#e8ecff', rough=0.42, metal=0.2, emit='#bcd0ff', emit_strength=0.18)
    m_pointer = mat('HeadingMarker', '#ffd166', rough=0.28, metal=0.4, emit='#ffb347', emit_strength=1.3)
    m_cloud = mat('Cloud', '#d9d8ff', rough=0.95, alpha=0.86)
    m_sun = mat('SunCore', '#ffd27a', rough=0.25, emit='#ffbe5c', emit_strength=3.2)
    m_halo = mat('SunHalo', '#ff9d5c', rough=0.5, alpha=0.12, emit='#ff8b4a', emit_strength=1.1)

    # --- Base disc -----------------------------------------------------
    base = make_empty('Base', root)
    bm = cylinder_bm(3.38, 0.20, 72)
    bmesh.ops.translate(bm, vec=(0, 0, -0.10), verts=bm.verts)
    make_mesh('Base_Disc', bm, m_base, base, smooth=True)
    make_mesh('Base_Rim', ring_bm(3.16, 3.40, 0.00, 0.11, 72), m_rim, base, smooth=False)
    make_mesh('Base_GlassRing', ring_bm(2.26, 2.44, 0.02, 0.09, 64), m_glass, base, smooth=False)
    bm = cylinder_bm(2.26, 0.06, 64)
    bmesh.ops.translate(bm, vec=(0, 0, 0.01), verts=bm.verts)
    make_mesh('Base_Water', bm, m_water, base, smooth=True)

    # --- Horizon mountain ring ----------------------------------------
    horizon = make_empty('HorizonRing', root)
    ridge('Ridge_Far', 2.72, 3.28, 0.00, 0.34, 0.82, 0.7, 64, m_far, horizon)
    ridge('Ridge_Near', 2.34, 2.86, 0.01, 0.18, 0.54, 2.15, 52, m_near, horizon)

    # --- Compass dial --------------------------------------------------
    dial = make_empty('CompassDial', root)
    make_mesh('Dial_Bezel', ring_bm(2.08, 2.30, 0.055, 0.17, 72), m_brass, dial, smooth=False)
    make_mesh('Dial_InnerRing', ring_bm(1.16, 1.23, 0.06, 0.10, 64), m_brass, dial, smooth=False)

    bm = bmesh.new()
    for deg in range(0, 360, 5):
        a = math.radians(deg)
        if deg % 30 == 0:
            length, width = 0.26, 0.060
        elif deg % 15 == 0:
            length, width = 0.18, 0.046
        else:
            length, width = 0.11, 0.036
        r_out = 2.06
        r_in = r_out - length
        p0 = (math.sin(a) * r_in, math.cos(a) * r_in)
        p1 = (math.sin(a) * r_out, math.cos(a) * r_out)
        bar(bm, p0, p1, width, 0.095, 0.135)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    make_mesh('Dial_Ticks', bm, m_tick, dial, smooth=False)
    cardinal_letters(dial, m_gold, m_light)

    # Fixed heading pointer at the front of the view (north/top side).
    bm = bmesh.new()
    tip = bm.verts.new((0.0, 2.38, 0.36))
    left = bm.verts.new((-0.13, 2.62, 0.36))
    right = bm.verts.new((0.13, 2.62, 0.36))
    low_tip = bm.verts.new((0.0, 2.38, 0.25))
    low_left = bm.verts.new((-0.13, 2.62, 0.25))
    low_right = bm.verts.new((0.13, 2.62, 0.25))
    bm.faces.new((tip, left, right))
    bm.faces.new((low_tip, low_right, low_left))
    bm.faces.new((tip, right, low_right, low_tip))
    bm.faces.new((right, left, low_left, low_right))
    bm.faces.new((left, tip, low_tip, low_left))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    make_mesh('HeadingMarker', bm, m_pointer, root, smooth=False)

    # --- Sun -----------------------------------------------------------
    sun = make_empty('Sun', root, loc=(2.20, 1.60, 1.35))
    make_mesh('Sun_Core', sphere_bm(0.36, (24, 16)), m_sun, sun, smooth=True)
    make_mesh('Sun_Halo', sphere_bm(0.56, (20, 14)), m_halo, sun, smooth=True)

    # --- Clouds --------------------------------------------------------
    clouds = make_empty('Clouds', root)
    cloud_defs = [
        (35.0, 3.85, 2.35, 0.86),
        (128.0, 3.98, 2.62, 0.72),
        (224.0, 3.92, 2.40, 0.80),
        (318.0, 4.02, 2.72, 0.68),
    ]
    puffs = [(-0.36, 0.0, -0.04, 0.26), (0.0, 0.02, 0.10, 0.34), (0.38, 0.0, 0.0, 0.25), (0.12, -0.02, -0.10, 0.22)]
    for ci, (deg, radius, z, scale) in enumerate(cloud_defs):
        a = math.radians(deg)
        cloud = make_empty(f'Cloud_{ci}', clouds, loc=(math.sin(a) * radius, math.cos(a) * radius, z))
        for pi, (dx, dy, dz, size) in enumerate(puffs):
            bm = sphere_bm(size * scale, (10, 7), scale=(1.5, 1.0, 0.55))
            bmesh.ops.translate(bm, vec=(dx * scale * 1.5, dy * scale, dz * scale), verts=bm.verts)
            make_mesh(f'Cloud_{ci}_Puff_{pi}', bm, m_cloud, cloud, smooth=True)
    return root


def export_glb():
    os.makedirs(os.path.dirname(OUT_GLB), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=OUT_GLB,
        export_format='GLB',
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
    )
    tris = 0
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            for p in o.data.polygons:
                tris += max(1, len(p.vertices) - 2)
    print(f'Exported {OUT_GLB} — {os.path.getsize(OUT_GLB)} bytes, {tris} triangles')


def look_at(obj, target):
    d = Vector(target) - obj.location
    obj.rotation_euler = d.to_track_quat('-Z', 'Y').to_euler()


def render_preview():
    scene = bpy.context.scene
    try:
        scene.render.engine = 'BLENDER_EEVEE'
    except Exception:
        pass
    try:
        scene.eevee.taa_render_samples = 24
    except Exception:
        pass
    scene.render.resolution_x = 900
    scene.render.resolution_y = 700
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = 'PNG'
    scene.render.film_transparent = False

    world = bpy.data.worlds.new('PreviewWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    if bg:
        bg.inputs['Color'].default_value = hexrgb('#070a20')
        bg.inputs['Strength'].default_value = 0.55
    scene.world = world

    cam_data = bpy.data.cameras.new('PreviewCam')
    cam_data.lens = 40
    cam = bpy.data.objects.new('PreviewCam', cam_data)
    scene.collection.objects.link(cam)
    cam.location = (0.0, -10.2, 6.1)
    look_at(cam, (0.0, 0.0, 0.36))
    scene.camera = cam

    def add_light(name, kind, loc, color, energy, size=4.0):
        ld = bpy.data.lights.new(name, kind)
        ld.color = hexrgb(color)[:3]
        ld.energy = energy
        try:
            ld.use_shadow = False
        except Exception:
            pass
        if kind == 'AREA':
            ld.size = size
        lo = bpy.data.objects.new(name, ld)
        scene.collection.objects.link(lo)
        lo.location = loc
        look_at(lo, (0, 0, 0.2))
        return lo

    add_light('KeyWarm', 'AREA', (3.6, 3.0, 5.2), '#ffbe86', 620, 4.5)
    add_light('RimBlue', 'AREA', (-4.4, 2.2, 3.4), '#7298ff', 360, 4.0)
    add_light('FrontFill', 'AREA', (0.0, -5.0, 3.0), '#ffe6c4', 180, 4.0)
    add_light('SunGlow', 'POINT', (2.20, 1.60, 1.35), '#ffb45c', 120)

    scene.render.filepath = OUT_PREVIEW
    try:
        bpy.ops.render.render(write_still=True)
        print('Rendered', OUT_PREVIEW)
    except Exception as exc:
        print('Preview render skipped:', exc)


def main():
    build_scene()
    export_glb()
    render_preview()


if __name__ == '__main__':
    main()
