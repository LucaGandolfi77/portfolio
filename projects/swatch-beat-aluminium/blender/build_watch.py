"""Genera modelli 3D e grafica per Beat Aluminium con Blender 5.x (headless).

Uso:
  blender -b -P projects/swatch-beat-aluminium/blender/build_watch.py
  blender -b -P projects/swatch-beat-aluminium/blender/build_watch.py -- --quick

Output (modalita' normale):
  models3d/beat-aluminium.glb
  models3d/beat-ufo.glb
  models3d/frames/beat-00.png .. beat-23.png   (360x360, RGBA)
  models3d/frames/ufo-00.png .. ufo-15.png     (320x320, RGBA)
  graphics/watch-hero.png                      (800x800, RGBA)

Con --quick scrive solo un'anteprima in una cartella temporanea.
"""
import bpy
import bmesh
import math
import os
import sys
import tempfile
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, '..'))
QUICK = '--quick' in sys.argv

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'beat-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    FRAMES_DIR = os.path.join(BASE, 'models3d', 'frames')
    GRAPHICS_DIR = os.path.join(BASE, 'graphics')
    SAMPLES = 8
    WATCH_RES = 220
    WATCH_FRAMES = [0, 6, 12, 18]
    HERO_RES = 420
    UFO_RES = 200
    UFO_FRAMES = [0, 4, 8, 12]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    FRAMES_DIR = os.path.join(PROJECT, 'models3d', 'frames')
    GRAPHICS_DIR = os.path.join(PROJECT, 'graphics')
    SAMPLES = 32
    WATCH_RES = 360
    WATCH_FRAMES = list(range(24))
    HERO_RES = 800
    UFO_RES = 320
    UFO_FRAMES = list(range(16))

for d in (MODELS_DIR, FRAMES_DIR, GRAPHICS_DIR):
    os.makedirs(d, exist_ok=True)


# --------------------------------------------------------------------- scene

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 4
    sc.cycles.transmission_bounces = 6
    sc.cycles.transparent_max_bounces = 8
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.03
    sc.render.film_transparent = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 85
    sc.view_settings.view_transform = 'Standard'
    sc.view_settings.look = 'Medium High Contrast' if not QUICK else 'None'
    sc.view_settings.exposure = 0.1
    return sc


def make_material(name, color, metallic=0.0, roughness=0.45, emission=None,
                  emission_strength=0.0, coat=0.0, transmission=0.0, ior=1.45, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    inputs = bsdf.inputs
    inputs['Base Color'].default_value = (*color, 1.0)
    inputs['Metallic'].default_value = metallic
    inputs['Roughness'].default_value = roughness
    if coat and 'Coat Weight' in inputs:
        inputs['Coat Weight'].default_value = coat
        inputs['Coat Roughness'].default_value = 0.05
    if transmission and 'Transmission Weight' in inputs:
        inputs['Transmission Weight'].default_value = transmission
        inputs['IOR'].default_value = ior
    if emission is not None:
        inputs['Emission Color'].default_value = (*emission, 1.0)
        inputs['Emission Strength'].default_value = emission_strength
    if alpha < 1.0:
        inputs['Alpha'].default_value = alpha
    return m


def smooth(obj, angle=35):
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.shade_smooth()
    try:
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception:
        pass
    obj.select_set(False)


def move_to(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)


def add_bevel(obj, width=0.04, segments=2, angle=40):
    mod = obj.modifiers.new('Bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE'
    mod.angle_limit = math.radians(angle)
    mod.harden_normals = True
    return mod


def box(name, dims, loc, mat, coll, bevel=0.04, segments=2, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.data.materials.append(mat)
    move_to(obj, coll)
    if bevel:
        add_bevel(obj, bevel, segments)
    smooth(obj, 30)
    return obj


def cylinder(name, radius, depth, loc, mat, coll, vertices=64, bevel=0.03,
             rotation=(math.radians(90), 0, 0)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth,
                                        location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    move_to(obj, coll)
    if bevel:
        add_bevel(obj, bevel, 2)
    smooth(obj, 35)
    return obj


def ring(name, r_out, r_in, depth, loc, mat, coll, segments=96, bevel=0.025):
    bm = bmesh.new()
    vs = {}
    for j, y in enumerate((-depth / 2, depth / 2)):
        for k, r in enumerate((r_out, r_in)):
            for i in range(segments):
                a = 2 * math.pi * i / segments
                vs[(j, k, i)] = bm.verts.new((r * math.cos(a), y, r * math.sin(a)))
    for i in range(segments):
        n = (i + 1) % segments
        bm.faces.new((vs[(0, 0, i)], vs[(0, 0, n)], vs[(0, 1, n)], vs[(0, 1, i)]))
        bm.faces.new((vs[(1, 0, n)], vs[(1, 0, i)], vs[(1, 1, i)], vs[(1, 1, n)]))
        bm.faces.new((vs[(0, 0, n)], vs[(0, 0, i)], vs[(1, 0, i)], vs[(1, 0, n)]))
        bm.faces.new((vs[(0, 1, i)], vs[(0, 1, n)], vs[(1, 1, n)], vs[(1, 1, i)]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    obj.location = loc
    obj.data.materials.append(mat)
    if bevel:
        add_bevel(obj, bevel, 2)
    smooth(obj, 35)
    return obj


def text_mesh(name, body, size, loc, mat, coll, extrude=0.015, spacing=1.0, front=True):
    cu = bpy.data.curves.new(name, 'FONT')
    cu.body = body
    cu.size = size
    cu.extrude = extrude
    cu.align_x = 'CENTER'
    cu.align_y = 'CENTER'
    cu.space_character = spacing
    cu.resolution_u = 4
    obj = bpy.data.objects.new(name, cu)
    coll.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = (math.radians(90 if front else -90), 0, 0)
    cu.materials.append(mat)
    for o in bpy.context.selected_objects:
        o.select_set(False)
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.convert(target='MESH')
    obj = bpy.context.active_object
    obj.select_set(False)
    return obj


def empty(name, coll, loc=(0, 0, 0)):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.1
    coll.objects.link(e)
    e.location = loc
    return e


def parent_all(root, objects):
    for o in objects:
        if o is root:
            continue
        o.parent = root


# --------------------------------------------------------------------- lighting & camera

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 52
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -13.0, 0.35)
    target = empty('CamTarget', sc.collection, (0, 0, 0))
    con = cam.constraints.new('TRACK_TO')
    con.target = target
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    sc.camera = cam

    def area(name, loc, energy, size, color):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = energy
        ld.shape = 'DISK'
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        c = lo.constraints.new('TRACK_TO')
        c.target = target
        c.track_axis = 'TRACK_NEGATIVE_Z'
        c.up_axis = 'UP_Y'
        return lo

    area('Key', (-4.8, -7.5, 5.2), 560, 5.5, (1.0, 0.97, 0.92))
    area('Fill', (5.2, -6.0, -1.8), 270, 5.5, (0.74, 0.86, 1.0))
    area('Rim', (0.5, 6.5, 3.6), 520, 4.8, (0.58, 0.86, 1.0))
    area('Front', (0, -9.5, -4.2), 110, 6.5, (1.0, 1.0, 1.0))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.34, 0.39, 0.47, 1.0)
    bg.inputs['Strength'].default_value = 0.8
    sc.world = world
    return cam, target


def render_to(sc, path, width, height=None):
    height = height or width
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)


# --------------------------------------------------------------------- watch model

M_ALUM = None
M_ALUM_LIGHT = None
M_ALUM_DARK = None
M_DIAL = None
M_INK = None
M_LCD = None
M_FRAME = None
M_GLASS = None
M_ACCENT = None
M_PUSHER = None


def create_watch_materials():
    global M_ALUM, M_ALUM_LIGHT, M_ALUM_DARK, M_DIAL, M_INK, M_LCD, M_FRAME, M_GLASS, M_ACCENT, M_PUSHER
    M_ALUM = make_material('AluminiumBrushed', (0.58, 0.61, 0.65), metallic=1.0, roughness=0.31, coat=0.12)
    M_ALUM_LIGHT = make_material('AluminiumPolished', (0.78, 0.81, 0.84), metallic=1.0, roughness=0.18)
    M_ALUM_DARK = make_material('AluminiumShadow', (0.27, 0.30, 0.34), metallic=1.0, roughness=0.38)
    M_DIAL = make_material('DialGraphite', (0.025, 0.032, 0.038), metallic=0.35, roughness=0.42)
    M_INK = make_material('LcdInk', (0.012, 0.035, 0.045), metallic=0.0, roughness=0.65)
    M_LCD = make_material('LcdBacklight', (0.42, 0.68, 0.72), metallic=0.0, roughness=0.22,
                          emission=(0.36, 0.78, 0.88), emission_strength=1.55, coat=0.4)
    M_FRAME = make_material('LcdFrame', (0.05, 0.065, 0.075), metallic=0.8, roughness=0.25)
    M_GLASS = make_material('CrystalGlass', (0.75, 0.92, 0.96), metallic=0.0, roughness=0.025,
                            transmission=0.94, ior=1.46, coat=0.5)
    M_ACCENT = make_material('CyanAccent', (0.08, 0.42, 0.48), metallic=0.2, roughness=0.3,
                             emission=(0.25, 0.85, 0.95), emission_strength=1.1)
    M_PUSHER = make_material('PusherSteel', (0.74, 0.77, 0.80), metallic=1.0, roughness=0.20)


SEG_SHAPES = {
    'a': [(12, 4), (48, 4), (42, 12), (18, 12)],
    'f': [(6, 11), (13, 18), (13, 42), (6, 49), (1, 43), (1, 17)],
    'b': [(54, 11), (59, 17), (59, 43), (54, 49), (47, 42), (47, 18)],
    'g': [(13, 50), (19, 44), (41, 44), (47, 50), (41, 56), (19, 56)],
    'e': [(6, 55), (13, 62), (13, 81), (6, 88), (1, 82), (1, 60)],
    'c': [(54, 55), (59, 60), (59, 82), (54, 88), (47, 81), (47, 62)],
    'd': [(12, 95), (48, 95), (42, 87), (18, 87)],
}
SEGMENTS = {
    '0': 'abcdef', '1': 'bc', '2': 'abdeg', '3': 'abcdg', '4': 'bcfg',
    '5': 'acdfg', '6': 'acdefg', '7': 'abc', '8': 'abcdefg', '9': 'abcdfg',
}
AT_GLYPH = ['01110', '10001', '10111', '10101', '10111', '10000', '01111']


def add_lcd_graphics(coll, y_plane):
    """7-segment digits + @ pixel glyph as thin flat faces on the LCD plane."""
    scale = 0.00472
    total_w = 238.0
    total_h = 100.0
    bm = bmesh.new()

    def point(u, v):
        return (u - total_w / 2) * scale, (total_h / 2 - v) * scale

    def add_rect(x0, y0, w, h):
        pts = [point(x0, y0), point(x0 + w, y0), point(x0 + w, y0 + h), point(x0, y0 + h)]
        vs = [bm.verts.new((p[0], 0.0, p[1])) for p in pts]
        bm.faces.new(vs)

    def add_poly(poly, ox, oy=0.0):
        vs = [bm.verts.new((point(ox + px, oy + py)[0], 0.0, point(ox + px, oy + py)[1])) for px, py in poly]
        bm.faces.new(vs)

    # pixel @ (5x7), vertically centred in the 100-unit tall glyph box
    cell_w, cell_h, pitch_x, pitch_y = 5.4, 7.6, 6.0, 8.5
    at_w = 4 * pitch_x + cell_w
    at_y0 = (total_h - ((len(AT_GLYPH) - 1) * pitch_y + cell_h)) / 2
    for row_idx, row in enumerate(AT_GLYPH):
        for col_idx, cell in enumerate(row):
            if cell == '1':
                add_rect(col_idx * pitch_x, at_y0 + row_idx * pitch_y, cell_w, cell_h)

    digits = '542'
    for idx, digit in enumerate(digits):
        ox = 42.0 + idx * 68.0
        for seg in SEGMENTS[digit]:
            add_poly(SEG_SHAPES[seg], ox)

    mesh = bpy.data.meshes.new('LcdDigits')
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new('LcdDigits', mesh)
    coll.objects.link(obj)
    obj.location = (0, y_plane, 0.0)
    obj.data.materials.append(M_INK)
    return obj


def build_watch(sc):
    create_watch_materials()
    coll = bpy.data.collections.new('WatchCollection')
    sc.collection.children.link(coll)
    root = empty('BeatAluminium', coll, (0, 0, 0))
    objs = [root]

    # case body + back plate
    objs.append(cylinder('CaseBody', 2.05, 0.62, (0, 0, 0), M_ALUM, coll, vertices=96, bevel=0.11))
    objs.append(cylinder('CaseBack', 1.58, 0.06, (0, 0.34, 0), M_ALUM_DARK, coll, vertices=96, bevel=0.02))
    objs.append(ring('CaseBackRing', 1.72, 1.58, 0.035, (0, 0.335, 0), M_ALUM_LIGHT, coll, bevel=0.01))

    # bezel and dark dial
    objs.append(ring('Bezel', 2.06, 1.36, 0.17, (0, -0.365, 0), M_ALUM_LIGHT, coll, bevel=0.035))
    objs.append(ring('BezelInner', 1.44, 1.34, 0.22, (0, -0.355, 0), M_ALUM_DARK, coll, bevel=0.02))
    objs.append(ring('DialAccent', 1.335, 1.30, 0.028, (0, -0.336, 0), M_ACCENT, coll, bevel=0.0))
    objs.append(cylinder('Dial', 1.37, 0.045, (0, -0.322, 0), M_DIAL, coll, vertices=96, bevel=0.015))

    # LCD frame, screen, digits, glass
    objs.append(box('LcdFrame', (1.34, 0.11, 0.78), (0, -0.345, 0), M_FRAME, coll, bevel=0.07, segments=3))
    objs.append(box('LcdScreen', (1.16, 0.028, 0.60), (0, -0.40, 0), M_LCD, coll, bevel=0.045, segments=2))
    objs.append(add_lcd_graphics(coll, -0.4155))
    objs.append(cylinder('CrystalGlass', 1.35, 0.045, (0, -0.415, 0), M_GLASS, coll, vertices=96, bevel=0.01))

    # bezel print (converted to mesh)
    objs.append(text_mesh('LogoSwatch', 'swatch', 0.47, (0, -0.462, 1.69), M_INK, coll, extrude=0.014, spacing=0.98))
    objs.append(text_mesh('LogoSub', '.beat · aluminium', 0.155, (0, -0.462, -1.71), M_INK, coll, extrude=0.008, spacing=1.05))
    objs.append(text_mesh('BackLogo', 'beat · aluminium', 0.24, (0, 0.374, 0), M_INK, coll,
                          extrude=0.008, spacing=1.02, front=False))

    # four side pushers
    for side in (-1, 1):
        for zpos in (-0.58, 0.58):
            objs.append(cylinder(
                f'Pusher_{"L" if side < 0 else "R"}_{"T" if zpos > 0 else "B"}',
                0.155, 0.30, (side * 2.12, -0.02, zpos), M_PUSHER, coll,
                vertices=48, bevel=0.045, rotation=(0, math.radians(90), 0)
            ))
            objs.append(cylinder(
                f'PusherCollar_{"L" if side < 0 else "R"}_{"T" if zpos > 0 else "B"}',
                0.21, 0.09, (side * 1.99, -0.02, zpos), M_ALUM_DARK, coll,
                vertices=48, bevel=0.025, rotation=(0, math.radians(90), 0)
            ))

    # lugs
    for zpos in (-2.18, 2.18):
        objs.append(box(f'Lug_{"T" if zpos > 0 else "B"}', (1.78, 0.42, 0.52),
                        (0, 0.04, zpos), M_ALUM, coll, bevel=0.11, segments=3))

    # link bracelet (4 rows each side, curving away from the camera)
    for sign in (-1, 1):
        for row in range(4):
            zc = sign * (2.56 + row * 0.43)
            yc = 0.05 + row * 0.13
            depth = 0.30
            mat = M_ALUM_LIGHT if (row + (0 if sign > 0 else 1)) % 2 == 0 else M_ALUM
            objs.append(box(f'LinkCenter_{"T" if sign > 0 else "B"}_{row}', (0.95, depth, 0.37),
                            (0, yc, zc), mat, coll, bevel=0.06, segments=2))
            for side in (-1, 1):
                objs.append(box(
                    f'LinkSide_{"T" if sign > 0 else "B"}_{row}_{"L" if side < 0 else "R"}',
                    (0.70, depth, 0.37), (side * 0.86, yc + 0.015, zc),
                    M_ALUM if mat is M_ALUM_LIGHT else M_ALUM_LIGHT, coll, bevel=0.06, segments=2
                ))

    parent_all(root, objs)
    return coll, root


# --------------------------------------------------------------------- UFO model

def build_ufo(sc):
    m_steel = make_material('UfoSteel', (0.24, 0.29, 0.34), metallic=0.9, roughness=0.28, coat=0.3)
    m_steel_light = make_material('UfoRim', (0.62, 0.68, 0.74), metallic=1.0, roughness=0.18)
    m_cyan = make_material('UfoGlow', (0.04, 0.38, 0.44), metallic=0.0, roughness=0.25,
                           emission=(0.12, 0.78, 0.86), emission_strength=2.2)
    m_dome = make_material('UfoDome', (0.10, 0.34, 0.42), metallic=0.35, roughness=0.07,
                           coat=0.6, emission=(0.08, 0.36, 0.46), emission_strength=0.6)
    m_lime = make_material('UfoLime', (0.42, 0.6, 0.09), metallic=0.0, roughness=0.25,
                           emission=(0.62, 0.86, 0.16), emission_strength=2.0)

    coll = bpy.data.collections.new('UfoCollection')
    sc.collection.children.link(coll)
    root = empty('BeatUfo', coll, (0, 0, 0))
    objs = [root]

    bpy.ops.mesh.primitive_uv_sphere_add(segments=48, ring_count=24, radius=1.85, location=(0, 0, 0))
    body = bpy.context.active_object
    body.name = 'UfoSaucer'
    body.scale = (1.0, 1.0, 0.26)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    body.data.materials.append(m_steel)
    move_to(body, coll)
    smooth(body, 60)
    objs.append(body)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=40, ring_count=20, radius=0.82, location=(0, 0, 0.25))
    dome = bpy.context.active_object
    dome.name = 'UfoDome'
    dome.scale = (1.0, 1.0, 0.85)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    dome.data.materials.append(m_dome)
    move_to(dome, coll)
    smooth(dome, 60)
    objs.append(dome)

    for ring_radius, ring_z, ring_minor, mat in ((1.48, 0.235, 0.085, m_cyan), (1.79, 0.0, 0.06, m_cyan)):
        bpy.ops.mesh.primitive_torus_add(major_segments=64, minor_segments=14, major_radius=ring_radius,
                                         minor_radius=ring_minor, location=(0, 0, ring_z))
        torus = bpy.context.active_object
        torus.name = f'UfoRing_{ring_radius}'
        torus.data.materials.append(mat)
        move_to(torus, coll)
        smooth(torus, 60)
        objs.append(torus)

    objs.append(cylinder('UfoUnderside', 1.18, 0.16, (0, 0, -0.30), m_steel_light, coll,
                         vertices=64, bevel=0.04))
    objs.append(cylinder('UfoCore', 0.46, 0.26, (0, 0, -0.39), m_cyan, coll, vertices=48, bevel=0.03))

    # ring of lights around the saucer rim
    for i in range(10):
        a = 2 * math.pi * i / 10
        bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=8, radius=0.115,
                                             location=(1.82 * math.cos(a), 1.82 * math.sin(a), -0.03))
        bulb = bpy.context.active_object
        bulb.name = f'UfoLight_{i:02d}'
        bulb.data.materials.append(m_cyan if i % 2 == 0 else m_lime)
        move_to(bulb, coll)
        smooth(bulb, 60)
        objs.append(bulb)

    parent_all(root, objs)
    return coll, root


# --------------------------------------------------------------------- export & cleanup

def export_glb(root, filepath):
    bpy.ops.object.select_all(action='DESELECT')

    def select_tree(o):
        o.select_set(True)
        for child in o.children:
            select_tree(child)

    select_tree(root)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=filepath, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True)
    bpy.ops.object.select_all(action='DESELECT')
    print('GLB:', filepath, os.path.getsize(filepath), 'bytes')


def remove_collection(coll):
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(coll)


# --------------------------------------------------------------------- main

def main():
    sc = reset_scene()
    cam, _ = setup_stage(sc)

    # --- Watch
    watch_coll, watch_root = build_watch(sc)
    snapshot_render_objects = set(o.name for o in watch_coll.objects)
    if not QUICK:
        export_glb(watch_root, os.path.join(MODELS_DIR, 'beat-aluminium.glb'))
    print('Watch objects:', len(watch_coll.objects))

    cam.data.lens = 52
    sc.render.resolution_x = WATCH_RES
    sc.render.resolution_y = WATCH_RES
    for i in WATCH_FRAMES:
        watch_root.rotation_euler = (0, 0, 2 * math.pi * i / 24.0)
        render_to(sc, os.path.join(FRAMES_DIR, f'beat-{i:02d}.png'), WATCH_RES)
        print('rendered beat frame', i)

    watch_root.rotation_euler = (0, 0, math.radians(-19))
    render_to(sc, os.path.join(GRAPHICS_DIR, 'watch-hero.png'), HERO_RES)
    print('rendered watch hero')

    remove_collection(watch_coll)
    del snapshot_render_objects

    # --- UFO
    ufo_coll, ufo_root = build_ufo(sc)
    if not QUICK:
        export_glb(ufo_root, os.path.join(MODELS_DIR, 'beat-ufo.glb'))
    print('UFO objects:', len(ufo_coll.objects))

    cam.location = (0, -10.2, 3.3)
    cam.data.lens = 74
    for i in UFO_FRAMES:
        ufo_root.rotation_euler = (0.12, 0, 2 * math.pi * i / 16.0)
        render_to(sc, os.path.join(FRAMES_DIR, f'ufo-{i:02d}.png'), UFO_RES)
        print('rendered ufo frame', i)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written')


main()
