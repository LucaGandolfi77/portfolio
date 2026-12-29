"""DUMB//PHONE — procedural feature-phone hardware for Blender 5.3 (headless).

Rebuilds every handset from scratch (no external assets), renders the front
hardware plates used by the web UI, exports the GLB models for the live 3D
Device Studio, the layout JSON shared with the DOM, the hero/OG/stills and
the PWA icon source.

Usage:
  blender -b -P projects/dumb-phone/blender/build_dumb_phone.py
  blender -b -P projects/dumb-phone/blender/build_dumb_phone.py -- --quick
  blender -b -P projects/dumb-phone/blender/build_dumb_phone.py -- --only brick,keys
  blender -b -P projects/dumb-phone/blender/build_dumb_phone.py -- --quick --only brick --finish graphite

Normal run writes:
  models3d/{brick,slide,clam,joy,keys}.glb
  models3d/{slide,clam}-closed.glb
  models3d/layout.json
  models3d/stills/{model}.webp
  assets/hardware/{model}-{finish}.webp
  assets/hardware/{slide,clam}-closed-{finish}.webp
  graphics/hero.webp
  graphics/og.webp
  graphics/icon-source.png
  icons/og-image.png

With --quick everything goes to a temporary preview directory and only a few
finishes are rendered so the models can be iterated quickly.
"""
import bpy
import json
import math
import os
import shutil
import subprocess
import sys
import tempfile
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, '..'))
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in ARGS


def arg(name):
    if name in ARGS:
        i = ARGS.index(name)
        if i + 1 < len(ARGS):
            return ARGS[i + 1]
    return None


ONLY = [x.strip() for x in (arg('--only') or '').split(',') if x.strip()]
ONLY_FINISH = arg('--finish')
SHOWCASE_ONLY = '--showcase-only' in ARGS

MODELS = ['brick', 'slide', 'clam', 'joy', 'keys']
FINISHES = ['graphite', 'ivory', 'translucent', 'cherry', 'gold', 'midnight']
if ONLY_FINISH:
    FINISHES = [f for f in FINISHES if f == ONLY_FINISH]

# Each handset gets a tightly framed orthographic plate: same pixel height,
# width proportional to its body so the hardware fills the canvas.
CANVAS_H = 1280
FRAME = {'w': 640, 'h': 1280, 'ortho': 9.4, 'half_w': 3.32, 'z_min': 1.2, 'z_center': 5.9}
MODEL_FRAMES = {
    'brick': (3.05, 8.50, 5.70),
    'slide': (3.05, 8.50, 5.70),
    'clam': (2.88, 8.40, 5.75),
    'joy': (2.78, 8.10, 5.90),
    'keys': (4.20, 8.50, 5.70),
}


def set_frame(model, quick=False):
    W, H, zc = MODEL_FRAMES[model]
    ortho = H * 1.16
    aspect = W / H
    height = 640 if quick else CANVAS_H
    width = int(round(height * aspect))
    FRAME.update({
        'w': width, 'h': height, 'ortho': ortho,
        'half_w': ortho * aspect / 2,
        'z_min': zc - ortho / 2, 'z_center': zc,
    })


set_frame('brick', QUICK)

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'dumb-phone-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    STILLS_DIR = os.path.join(MODELS_DIR, 'stills')
    HARDWARE_DIR = os.path.join(BASE, 'assets', 'hardware')
    GRAPHICS_DIR = os.path.join(BASE, 'graphics')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    HERO_W, HERO_H = 640, 720
    OG_W, OG_H = 600, 315
    STILL_W, STILL_H = 320, 400
    FINISHES = FINISHES[:1]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    STILLS_DIR = os.path.join(MODELS_DIR, 'stills')
    HARDWARE_DIR = os.path.join(PROJECT, 'assets', 'hardware')
    GRAPHICS_DIR = os.path.join(PROJECT, 'graphics')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'dumb-phone-blender-png')
    SAMPLES = 20
    HERO_W, HERO_H = 1200, 800
    OG_W, OG_H = 1200, 630
    STILL_W, STILL_H = 640, 800

if not ONLY:
    ONLY = list(MODELS)

for folder in (MODELS_DIR, STILLS_DIR, HARDWARE_DIR, GRAPHICS_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)


# ------------------------------------------------------------------ finishes

FINISH_SPECS = {
    'graphite': {
        'name': 'Graphite',
        'shell': (0.045, 0.050, 0.064), 'shell_metal': 0.45, 'shell_rough': 0.42, 'shell_coat': 0.35,
        'key': (0.105, 0.112, 0.138), 'key_metal': 0.05, 'key_rough': 0.50,
        'metal': (0.36, 0.38, 0.44), 'metal_metal': 1.0, 'metal_rough': 0.24,
        'ink': (0.86, 0.87, 0.89), 'transmission': 0.0,
    },
    'ivory': {
        'name': 'Ivory',
        'shell': (0.78, 0.745, 0.66), 'shell_metal': 0.05, 'shell_rough': 0.40, 'shell_coat': 0.30,
        'key': (0.89, 0.85, 0.75), 'key_metal': 0.02, 'key_rough': 0.48,
        'metal': (0.64, 0.59, 0.49), 'metal_metal': 0.85, 'metal_rough': 0.28,
        'ink': (0.12, 0.11, 0.09), 'transmission': 0.0,
    },
    'translucent': {
        'name': 'Translucent',
        'shell': (0.11, 0.30, 0.54), 'shell_metal': 0.05, 'shell_rough': 0.10, 'shell_coat': 0.65,
        'key': (0.13, 0.27, 0.46), 'key_metal': 0.05, 'key_rough': 0.30,
        'metal': (0.48, 0.66, 0.86), 'metal_metal': 1.0, 'metal_rough': 0.20,
        'ink': (0.83, 0.94, 1.0), 'transmission': 0.55,
    },
    'cherry': {
        'name': 'Cherry',
        'shell': (0.46, 0.055, 0.085), 'shell_metal': 0.38, 'shell_rough': 0.30, 'shell_coat': 0.48,
        'key': (0.29, 0.045, 0.070), 'key_metal': 0.08, 'key_rough': 0.38,
        'metal': (0.72, 0.57, 0.52), 'metal_metal': 1.0, 'metal_rough': 0.24,
        'ink': (1.0, 0.88, 0.86), 'transmission': 0.0,
    },
    'gold': {
        'name': 'Gold',
        'shell': (0.64, 0.46, 0.16), 'shell_metal': 0.88, 'shell_rough': 0.20, 'shell_coat': 0.55,
        'key': (0.39, 0.29, 0.115), 'key_metal': 0.55, 'key_rough': 0.32,
        'metal': (0.92, 0.75, 0.36), 'metal_metal': 1.0, 'metal_rough': 0.18,
        'ink': (1.0, 0.95, 0.82), 'transmission': 0.0,
    },
    'midnight': {
        'name': 'Midnight',
        'shell': (0.028, 0.054, 0.16), 'shell_metal': 0.62, 'shell_rough': 0.32, 'shell_coat': 0.48,
        'key': (0.055, 0.095, 0.20), 'key_metal': 0.25, 'key_rough': 0.34,
        'metal': (0.33, 0.46, 0.76), 'metal_metal': 1.0, 'metal_rough': 0.22,
        'ink': (0.86, 0.92, 1.0), 'transmission': 0.0,
    },
}


# ------------------------------------------------------------------ helpers

STATE = ['open']


def mark(obj):
    obj['__state__'] = STATE[0]
    return obj


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.04
    sc.cycles.max_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.glossy_bounces = 4
    sc.cycles.transmission_bounces = 5
    sc.cycles.transparent_max_bounces = 6
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 30
    sc.render.film_transparent = True
    sc.render.threads_mode = 'AUTO'
    sc.view_settings.view_transform = 'AgX'
    try:
        sc.view_settings.look = 'AgX - Medium High Contrast'
    except Exception:
        pass
    sc.view_settings.exposure = 0.25
    return sc


def make_material(name, color, metallic=0.0, roughness=0.4, coat=0.0, coat_roughness=0.03,
                  transmission=0.0, ior=1.45, emission=None, emission_strength=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    inputs = bsdf.inputs
    inputs['Base Color'].default_value = (*color, 1.0)
    inputs['Metallic'].default_value = metallic
    inputs['Roughness'].default_value = roughness
    if 'IOR' in inputs:
        inputs['IOR'].default_value = ior
    if 'Coat Weight' in inputs and coat:
        inputs['Coat Weight'].default_value = coat
        inputs['Coat Roughness'].default_value = coat_roughness
    if 'Transmission Weight' in inputs and transmission:
        inputs['Transmission Weight'].default_value = transmission
    if emission is not None:
        if 'Emission Color' in inputs:
            inputs['Emission Color'].default_value = (*emission, 1.0)
        if 'Emission Strength' in inputs:
            inputs['Emission Strength'].default_value = emission_strength
    if alpha < 1.0:
        inputs['Alpha'].default_value = alpha
    m.diffuse_color = (*color, 1.0)
    return m


def set_mat(mat, color=None, metallic=None, roughness=None, coat=None, transmission=None,
            emission=None, emission_strength=None, alpha=None):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    inputs = bsdf.inputs
    if color is not None:
        inputs['Base Color'].default_value = (*color, 1.0)
        mat.diffuse_color = (*color, 1.0)
    if metallic is not None:
        inputs['Metallic'].default_value = metallic
    if roughness is not None:
        inputs['Roughness'].default_value = roughness
    if coat is not None and 'Coat Weight' in inputs:
        inputs['Coat Weight'].default_value = coat
    if transmission is not None and 'Transmission Weight' in inputs:
        inputs['Transmission Weight'].default_value = transmission
    if emission is not None:
        if 'Emission Color' in inputs:
            inputs['Emission Color'].default_value = (*emission, 1.0)
        if emission_strength is not None and 'Emission Strength' in inputs:
            inputs['Emission Strength'].default_value = emission_strength
    if alpha is not None and 'Alpha' in inputs:
        inputs['Alpha'].default_value = alpha


def move_to(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)


def smooth(obj, angle=34):
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.shade_smooth()
        bpy.ops.object.shade_auto_smooth(angle=math.radians(angle))
    except Exception:
        for poly in obj.data.polygons:
            poly.use_smooth = True
    obj.select_set(False)


def bevel(obj, width=0.04, segments=3):
    mod = obj.modifiers.new('Bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'NONE'
    mod.harden_normals = True
    try:
        wn = obj.modifiers.new('WeightedNormal', 'WEIGHTED_NORMAL')
        wn.keep_sharp = True
        wn.weight = 50
    except Exception:
        pass
    return mod


def rounded_box(name, dims, loc, mat, coll, radius=0.06, segments=3, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if radius > 0:
        bevel(obj, min(radius, min(dims) * 0.45), segments)
    smooth(obj, 32)
    return mark(obj)


def cylinder(name, radius, depth, loc, mat, coll, vertices=40, rotation=(0, 0, 0),
             bevel_width=0.0, bevel_segments=2, radius_top=None):
    if radius_top is not None and abs(radius_top - radius) > 1e-6:
        bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=radius_top,
                                        depth=depth, location=loc, rotation=rotation)
    else:
        bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth,
                                            location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, bevel_segments)
    smooth(obj, 40)
    return mark(obj)


def sphere(name, radius, loc, mat, coll, segments=24, rings=12, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    if scale:
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 55)
    return mark(obj)


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=40, minor_segments=10):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=major_segments, minor_segments=minor_segments,
                                     location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 55)
    return mark(obj)


def text_mesh(name, body, size, loc, mat, coll, rotation=(math.radians(90), 0, 0),
              extrude=0.002, align_x='CENTER', align_y='CENTER'):
    curve = bpy.data.curves.new(name, 'FONT')
    curve.body = body
    curve.size = size
    curve.extrude = extrude
    curve.align_x = align_x
    curve.align_y = align_y
    if mat:
        curve.materials.append(mat)
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rotation
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    try:
        bpy.ops.object.convert(target='MESH')
    except Exception:
        pass
    obj.select_set(False)
    return mark(obj)


def parent_all(root, objects):
    for obj in objects:
        if obj is not root and obj.parent is None:
            obj.parent = root


# ------------------------------------------------------------------ materials

def create_materials():
    return {
        'shell': make_material('Shell', (0.04, 0.045, 0.06), metallic=0.5, roughness=0.3, coat=0.5),
        'face': make_material('FacePanel', (0.045, 0.050, 0.064), metallic=0.45, roughness=0.58, coat=0.08),
        'key': make_material('Keys', (0.09, 0.095, 0.12), metallic=0.05, roughness=0.45),
        'key_dark': make_material('KeysDark', (0.035, 0.038, 0.048), metallic=0.1, roughness=0.42),
        'metal': make_material('Metal', (0.36, 0.38, 0.44), metallic=1.0, roughness=0.24, coat=0.2),
        'ink': make_material('Ink', (0.86, 0.87, 0.89), roughness=0.42),
        'call': make_material('CallKey', (0.12, 0.56, 0.31), roughness=0.36, coat=0.25),
        'end': make_material('EndKey', (0.64, 0.12, 0.14), roughness=0.36, coat=0.25),
        'screen': make_material('Screen', (0.012, 0.017, 0.024), metallic=0.2, roughness=0.10, coat=0.9),
        'screen_glow': make_material('ScreenGlow', (0.20, 0.82, 0.42), roughness=0.25,
                                     emission=(0.20, 0.82, 0.42), emission_strength=1.2),
        'led': make_material('Led', (0.34, 0.92, 0.42), roughness=0.2,
                             emission=(0.34, 0.92, 0.42), emission_strength=2.2),
        'speaker': make_material('Speaker', (0.012, 0.013, 0.017), roughness=0.55),
        'rubber': make_material('Rubber', (0.014, 0.015, 0.019), roughness=0.72),
        'glass': make_material('Glass', (0.05, 0.12, 0.20), roughness=0.04, coat=0.8, transmission=0.55, ior=1.46),
        'back': make_material('BackPanel', (0.03, 0.034, 0.045), metallic=0.35, roughness=0.42),
    }


def apply_finish(M, finish_id):
    spec = FINISH_SPECS[finish_id]
    set_mat(M['shell'], color=spec['shell'], metallic=spec['shell_metal'], roughness=spec['shell_rough'],
            coat=spec['shell_coat'], transmission=spec['transmission'])
    face_color = tuple(min(1.0, c * 1.06 + 0.006) for c in spec['shell'])
    set_mat(M['face'], color=face_color, metallic=spec['shell_metal'] * 0.4, roughness=0.60,
            coat=0.08, transmission=spec['transmission'] * 0.35)
    set_mat(M['key'], color=spec['key'], metallic=spec['key_metal'], roughness=spec['key_rough'])
    set_mat(M['metal'], color=spec['metal'], metallic=spec['metal_metal'], roughness=spec['metal_rough'])
    set_mat(M['ink'], color=spec['ink'], roughness=0.4)
    # key_dark follows the finish key color, slightly darker, for D-pad and soft keys.
    kd = tuple(c * 0.62 for c in spec['key'])
    set_mat(M['key_dark'], color=kd, metallic=spec['key_metal'], roughness=spec['key_rough'])


# ------------------------------------------------------------------ geometry kits

Y_FRONT = -0.275        # front face of all phone bodies (body depth 0.55)
KEY_DEPTH = 0.16


def add_key(coll, M, name, x, z, w, h, mat, control=None, label=None, sub=None,
            label_size=0.22, sub_size=0.085, radius=None, depth=KEY_DEPTH, ink=None,
            label_dy=0.06, sub_dy=-0.15, circular=False):
    front = Y_FRONT - 0.02
    cy = front - depth / 2
    if circular:
        obj = cylinder(name, w / 2, depth, (x, cy, z), mat, coll,
                       vertices=36, rotation=(math.radians(90), 0, 0),
                       bevel_width=min(w, h) * 0.10, bevel_segments=3)
    else:
        r = radius if radius is not None else min(w, h) * 0.24
        obj = rounded_box(name, (w, depth, h), (x, cy, z), mat, coll, radius=r, segments=2)
    if control:
        obj['control'] = control
    ink_mat = ink or M['ink']
    y_text = front - depth - 0.004
    if label:
        text_mesh(name + '_label', label, label_size, (x, y_text, z + label_dy), ink_mat, coll, extrude=0.0025)
    if sub:
        text_mesh(name + '_sub', sub, sub_size, (x, y_text, z + sub_dy), ink_mat, coll, extrude=0.002)
    return obj


def add_soft_key(coll, M, name, x, z, w, h, control, label=''):
    obj = add_key(coll, M, name, x, z, w, h, M['key_dark'], control=control, label=label,
                  label_size=0.075, radius=0.12, depth=0.13)
    # small status dot on the outer side
    dot_x = x + (w * 0.28 if 'Left' in name else -w * 0.28)
    sphere(name + '_dot', 0.035, (dot_x, Y_FRONT - 0.03, z), M['led'], coll, segments=12, rings=6,
           scale=(1.0, 0.35, 1.0))
    return obj


def add_body(coll, M, W, z0, z1, radius=0.34, name='Body'):
    H = z1 - z0
    zc = (z0 + z1) / 2
    body = rounded_box(name, (W, 0.55, H), (0, 0, zc), M['shell'], coll, radius=radius, segments=4)
    rounded_box(name + '_Face', (W - 0.15, 0.03, H - 0.15), (0, Y_FRONT - 0.015, zc), M['face'], coll,
                radius=max(0.12, radius * 0.82), segments=3)
    # back panel seam detail (visible in the 3D viewer)
    rounded_box(name + '_BackInset', (W - 0.22, 0.035, H - 0.44), (0, 0.287, zc), M['back'], coll,
                radius=radius * 0.7, segments=2)
    return body


def add_top_details(coll, M, W, z_top, x_led=None, brand=True):
    # speaker slot (recessed dark capsule with 4 bars)
    sp_w = min(0.82, W * 0.36)
    rounded_box('SpeakerSlot', (sp_w + 0.08, 0.035, 0.15), (0, Y_FRONT - 0.005, z_top - 0.40),
                M['speaker'], coll, radius=0.07, segments=2)
    for i in range(5):
        x = -sp_w / 2 + i * sp_w / 4
        rounded_box(f'SpeakerBar_{i}', (0.055, 0.02, 0.085), (x, Y_FRONT - 0.028, z_top - 0.40),
                    M['metal'], coll, radius=0.02, segments=1)
    if brand:
        text_mesh('Brand', 'DUMB//PHONE', 0.125, (0, Y_FRONT - 0.048, z_top - 0.17), M['metal'], coll,
                  extrude=0.003)
    lx = x_led if x_led is not None else W / 2 - 0.28
    sphere('Led', 0.045, (lx, Y_FRONT - 0.045, z_top - 0.36), M['led'], coll, segments=14, rings=8,
           scale=(1.0, 0.45, 1.0))
    return


def add_lcd(coll, M, x, z, w, h):
    # bezel slab + dark screen; the DOM LCD sits on top of the screen rect
    rounded_box('LcdBezel', (w + 0.24, 0.07, h + 0.26), (x, Y_FRONT - 0.035, z), M['screen'], coll,
                radius=0.15, segments=3)
    lcd = rounded_box('Lcd', (w, 0.035, h), (x, Y_FRONT - 0.085, z), M['screen'], coll, radius=0.06, segments=2)
    lcd['control'] = '__lcd__'
    # subtle edge highlight bar under the screen
    rounded_box('LcdChin', (w * 0.30, 0.025, 0.04), (x, Y_FRONT - 0.055, z - h / 2 - 0.25), M['metal'], coll,
                radius=0.02, segments=1)
    return lcd


def add_dpad(coll, M, cx, cz, size=1.28):
    rounded_box('DpadBase', (size, 0.09, size), (cx, Y_FRONT - 0.04, cz), M['key_dark'], coll,
                radius=size * 0.28, segments=3)
    arm = size * 0.30
    gap = size * 0.035
    # directional buttons (rounded squares arranged around the centre)
    add_key(coll, M, 'DpadUp', cx, cz + arm + gap, arm * 1.6, arm, M['key'], control='btnUp',
            label='▲', label_size=arm * 0.72, radius=arm * 0.24, depth=0.13, label_dy=0.0)
    add_key(coll, M, 'DpadDown', cx, cz - arm - gap, arm * 1.6, arm, M['key'], control='btnDown',
            label='▼', label_size=arm * 0.72, radius=arm * 0.24, depth=0.13, label_dy=0.0)
    add_key(coll, M, 'DpadLeft', cx - arm - gap, cz, arm, arm * 1.6, M['key'], control='btnLeft',
            label='◀', label_size=arm * 0.72, radius=arm * 0.24, depth=0.13, label_dy=0.0)
    add_key(coll, M, 'DpadRight', cx + arm + gap, cz, arm, arm * 1.6, M['key'], control='btnRight',
            label='▶', label_size=arm * 0.72, radius=arm * 0.24, depth=0.13, label_dy=0.0)
    add_key(coll, M, 'DpadCenter', cx, cz, arm * 1.5, arm * 1.5, M['metal'], control='btnCenter',
            label='OK', label_size=arm * 0.42, radius=arm * 0.5, depth=0.15, label_dy=0.0, circular=True)


def add_keypad(coll, M, cx, top_z, key_w=0.70, key_h=0.54, gap_x=0.09, gap_z=0.10):
    labels = [
        ('1', '.,?!'), ('2', 'ABC'), ('3', 'DEF'),
        ('4', 'GHI'), ('5', 'JKL'), ('6', 'MNO'),
        ('7', 'PQRS'), ('8', 'TUV'), ('9', 'WXYZ'),
        ('*', 'SYM'), ('0', 'SPACE'), ('#', 'CAPS'),
    ]
    xs = [cx - key_w - gap_x, cx, cx + key_w + gap_x]
    step_z = key_h + gap_z
    for i, (main, sub) in enumerate(labels):
        row, col = divmod(i, 3)
        x = xs[col]
        z = top_z - row * step_z - key_h / 2
        add_key(coll, M, f'Key_{main}', x, z, key_w, key_h, M['key'], control=f'key:{main}',
                label=main, sub=sub, label_size=0.24, sub_size=0.085, label_dy=0.08, sub_dy=-0.16)
    return top_z - 3 * step_z - key_h


def add_call_row(coll, M, cx, z, spread=0.74, call_w=0.64, end_w=0.64, h=0.42):
    add_key(coll, M, 'CallKey', cx - spread, z, call_w, h, M['call'], control='btnCall',
            label='CALL', label_size=0.10, label_dy=0.0, radius=0.15)
    add_key(coll, M, 'EndKey', cx + spread, z, end_w, h, M['end'], control='btnEnd',
            label='END', label_size=0.10, label_dy=0.0, radius=0.15)
    # microphone pinhole
    sphere('Mic', 0.045, (cx, Y_FRONT - 0.02, z), M['speaker'], coll, segments=12, rings=6,
           scale=(1.0, 0.3, 1.0))


def add_side_rocker(coll, M, x, z, h=0.9):
    obj = rounded_box('SideRocker', (0.14, 0.26, h), (x, 0.0, z), M['metal'], coll, radius=0.06, segments=2)
    # a visible sliver on the front edge so the hit area has rendered context
    rounded_box('SideRockerHighlight', (0.05, 0.05, h * 0.9), (x - 0.06, Y_FRONT - 0.05, z), M['metal'], coll,
                radius=0.025, segments=2)
    return obj


# ------------------------------------------------------------------ models

def build_brick(coll, M):
    W, z0, z1 = 3.05, 1.45, 9.95
    objs = [add_body(coll, M, W, z0, z1, 0.38)]
    add_top_details(coll, M, W, z1)
    add_lcd(coll, M, 0, 8.05, 2.68, 2.50)
    add_soft_key(coll, M, 'SoftLeft', -0.98, 6.36, 0.98, 0.36, 'btnSoftLeft')
    add_soft_key(coll, M, 'SoftRight', 0.98, 6.36, 0.98, 0.36, 'btnSoftRight')
    add_dpad(coll, M, 0, 5.48, 1.28)
    add_keypad(coll, M, 0, 4.64, key_w=0.80, key_h=0.46, gap_x=0.10, gap_z=0.08)
    add_call_row(coll, M, 0, 2.02, spread=0.86, call_w=0.72, end_w=0.72, h=0.40)
    return {'open': {'objects': objs, 'lcd': None}}


def build_joy(coll, M):
    W, z0, z1 = 2.78, 1.85, 9.95
    objs = [add_body(coll, M, W, z0, z1, 0.54)]
    add_top_details(coll, M, W, z1)
    add_lcd(coll, M, 0, 8.05, 2.42, 2.36)
    add_soft_key(coll, M, 'SoftLeft', -0.86, 6.58, 0.86, 0.30, 'btnSoftLeft')
    add_soft_key(coll, M, 'SoftRight', 0.86, 6.58, 0.86, 0.30, 'btnSoftRight')
    # round joystick base + cap with four small directional arrows around it
    cx, cz = 0, 5.62
    cylinder('JoyBase', 0.64, 0.12, (cx, Y_FRONT - 0.04, cz), M['key_dark'], coll,
             vertices=44, rotation=(math.radians(90), 0, 0), bevel_width=0.05)
    torus('JoyRing', 0.60, 0.035, (cx, Y_FRONT - 0.10, cz), M['metal'], coll,
          rotation=(math.radians(90), 0, 0), major_segments=40, minor_segments=8)
    add_key(coll, M, 'JoyUp', cx, cz + 0.43, 0.28, 0.20, M['key'], control='btnUp',
            label='▲', label_size=0.11, depth=0.10, radius=0.06, label_dy=0.0)
    add_key(coll, M, 'JoyDown', cx, cz - 0.43, 0.28, 0.20, M['key'], control='btnDown',
            label='▼', label_size=0.11, depth=0.10, radius=0.06, label_dy=0.0)
    add_key(coll, M, 'JoyLeft', cx - 0.43, cz, 0.20, 0.28, M['key'], control='btnLeft',
            label='◀', label_size=0.11, depth=0.10, radius=0.06, label_dy=0.0)
    add_key(coll, M, 'JoyRight', cx + 0.43, cz, 0.20, 0.28, M['key'], control='btnRight',
            label='▶', label_size=0.11, depth=0.10, radius=0.06, label_dy=0.0)
    add_key(coll, M, 'JoyCenter', cx, cz, 0.46, 0.46, M['metal'], control='btnCenter',
            label='OK', label_size=0.12, depth=0.18, circular=True, label_dy=0.0)
    sphere('JoyCap', 0.20, (cx, Y_FRONT - 0.20, cz), M['metal'], coll, segments=24, rings=12,
           scale=(1.0, 0.5, 1.0))
    add_keypad(coll, M, 0, 4.74, key_w=0.70, key_h=0.44, gap_x=0.10, gap_z=0.08)
    add_call_row(coll, M, 0, 2.18, spread=0.74, call_w=0.64, end_w=0.64, h=0.38)
    return {'open': {'objects': objs, 'lcd': None}}


def qwerty_layout(W_inner=3.10):
    """Mirrors QWERTY_ROWS in js/models.js with proportional key widths."""
    rows = [
        ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'],
        ['q', 'w', 'e', 'r', 't', 'y', 'u', 'i', 'o', 'p'],
        ['a', 's', 'd', 'f', 'g', 'h', 'j', 'k', 'l', 'DEL'],
        ['SHIFT', 'z', 'x', 'c', 'v', 'b', 'n', 'm', '.', 'ENTER'],
        ['*', 'SPACE', '#', ',', '?'],
    ]
    weights_row1 = [1] * 10
    weights_row2 = [1] * 10
    weights_row3 = [1] * 9 + [1.45]
    weights_row4 = [1.55] + [1] * 8 + [1.55]
    weights_row5 = [1, 2.6, 1, 1, 1]
    weights = [weights_row1, weights_row2, weights_row3, weights_row4, weights_row5]
    out = []
    gap = 0.06
    for row, ws in zip(rows, weights):
        total = sum(ws)
        usable = W_inner - gap * (len(ws) - 1)
        x = -W_inner / 2
        cells = []
        for label, weight in zip(row, ws):
            w = usable * weight / total
            cells.append((label, x + w / 2, w))
            x += w + gap
        out.append(cells)
    return out


def build_keys(coll, M):
    W, z0, z1 = 4.20, 1.45, 9.95
    objs = [add_body(coll, M, W, z0, z1, 0.32)]
    add_top_details(coll, M, W, z1)
    add_lcd(coll, M, 0, 8.17, 3.55, 2.00)
    # soft keys + MENU / HOME / ESC row
    row_z = 6.83
    add_soft_key(coll, M, 'SoftLeft', -1.66, row_z, 0.62, 0.30, 'btnSoftLeft')
    add_soft_key(coll, M, 'SoftRight', 1.66, row_z, 0.62, 0.30, 'btnSoftRight')
    for i, (label, cid) in enumerate([('MENU', 'btnMenu'), ('HOME', 'btnHome'), ('ESC', 'btnEsc')]):
        x = -0.86 + i * 0.86
        add_key(coll, M, f'Menu_{label}', x, row_z, 0.72, 0.30, M['key_dark'], control=cid,
                label=label, label_size=0.085, depth=0.11, radius=0.07, label_dy=0.0)
    # trackpad recess
    rounded_box('TrackpadRecess', (2.64, 0.05, 0.48), (0, Y_FRONT - 0.045, 6.27), M['key_dark'], coll,
                radius=0.21, segments=3)
    pad = rounded_box('Trackpad', (2.48, 0.06, 0.38), (0, Y_FRONT - 0.085, 6.27), M['key'], coll,
                      radius=0.18, segments=3)
    pad['control'] = 'trackpad'
    cylinder('TrackpadDisc', 0.10, 0.04, (0, Y_FRONT - 0.13, 6.27), M['metal'], coll,
             vertices=24, rotation=(math.radians(90), 0, 0), bevel_width=0.02)
    # QWERTY rows
    rows = qwerty_layout(3.66)
    row_z_top = 5.60
    row_step = 0.54
    key_h = 0.38
    for r, cells in enumerate(rows):
        z = row_z_top - r * row_step
        for label, x, w in cells:
            special = label in ('DEL', 'ENTER', 'SHIFT', 'SPACE')
            add_key(coll, M, f'Q_{label}', x, z, w, key_h, M['key'] if not special else M['key_dark'],
                    control=f'qwerty:{label}', label=label,
                    label_size=0.08 if special else (0.10 if len(label) > 1 else 0.16),
                    depth=0.12, radius=min(w, key_h) * 0.20, label_dy=0.0)
    # bottom speaker bars + carrier detail
    for i in range(9):
        bx = -0.94 + i * 0.235
        rounded_box(f'BottomBar_{i}', (0.14, 0.03, 0.075), (bx, Y_FRONT - 0.05, 2.98), M['speaker'], coll,
                    radius=0.03, segments=1)
    add_call_row(coll, M, 0, 2.36, spread=1.40, call_w=0.84, end_w=0.84, h=0.38)
    return {'open': {'objects': objs, 'lcd': None}}


def build_slide(coll, M):
    W = 3.05
    open_objs = []
    open_objs.append(add_body(coll, M, W, 1.45, 9.95, 0.36, 'BodyOpen'))
    rounded_box('SliderSeam', (W * 0.86, 0.03, 0.045), (0, Y_FRONT - 0.01, 6.08), M['speaker'], coll,
                radius=0.02, segments=1)
    add_top_details(coll, M, W, 9.95)
    add_lcd(coll, M, 0, 8.05, 2.68, 2.50)
    add_side_rocker(coll, M, W / 2 + 0.03, 6.45, 1.0)
    add_soft_key(coll, M, 'SoftLeft', -0.98, 6.36, 0.98, 0.36, 'btnSoftLeft')
    add_soft_key(coll, M, 'SoftRight', 0.98, 6.36, 0.98, 0.36, 'btnSoftRight')
    add_dpad(coll, M, 0, 5.48, 1.28)
    add_keypad(coll, M, 0, 4.60, key_w=0.80, key_h=0.45, gap_x=0.10, gap_z=0.075)
    add_call_row(coll, M, 0, 2.02, spread=0.86, call_w=0.72, end_w=0.72, h=0.40)
    hinge_open = rounded_box('SlideHingeBtn', (0.36, 0.08, 0.17), (W / 2 - 0.36, Y_FRONT - 0.055, 9.68),
                             M['metal'], coll, radius=0.07, segments=2)
    hinge_open['control'] = 'btnHinge'
    side = rounded_box('SideKeyOverlay', (0.20, 0.1, 0.95), (W / 2 + 0.02, Y_FRONT - 0.06, 6.45),
                       M['key_dark'], coll, radius=0.07, segments=2)
    side['control'] = 'btnSide'
    rounded_box('SideKeyGlyph', (0.035, 0.02, 0.42), (W / 2 + 0.02, Y_FRONT - 0.12, 6.45), M['metal'], coll,
                radius=0.015, segments=1)

    STATE[0] = 'closed'
    closed_objs = []
    cW, cz0, cz1 = 3.05, 4.35, 9.95
    closed_objs.append(add_body(coll, M, cW, cz0, cz1, 0.36, 'BodyClosed'))
    add_top_details(coll, M, cW, cz1, brand=True)
    add_lcd(coll, M, 0, 7.86, 2.68, 2.62)
    hinge_closed = rounded_box('SlideHingeClosed', (0.36, 0.08, 0.17), (cW / 2 - 0.36, Y_FRONT - 0.055, 9.66),
                               M['metal'], coll, radius=0.07, segments=2)
    hinge_closed['control'] = 'btnHinge'
    add_side_rocker(coll, M, cW / 2 + 0.03, 6.2, 0.9)
    cside = rounded_box('SideKeyClosed', (0.20, 0.1, 0.85), (cW / 2 + 0.02, Y_FRONT - 0.06, 6.2),
                        M['key_dark'], coll, radius=0.07, segments=2)
    cside['control'] = 'btnSide'
    for i in range(5):
        bx = -0.52 + i * 0.26
        rounded_box(f'SlideVent_{i}', (0.16, 0.03, 0.06), (bx, Y_FRONT - 0.05, 4.85), M['speaker'], coll,
                    radius=0.025, segments=1)
    STATE[0] = 'open'
    return {
        'open': {'objects': open_objs, 'lcd': None},
        'closed': {'objects': closed_objs, 'lcd': None},
    }


def build_clam(coll, M):
    W = 2.88
    open_objs = []
    open_objs.append(add_body(coll, M, W, 5.86, 9.95, 0.34, 'Lid'))
    add_top_details(coll, M, W, 9.95)
    add_lcd(coll, M, 0, 8.12, 2.50, 2.32)
    cylinder('Hinge', 0.20, W - 0.16, (0, 0.0, 5.66), M['metal'], coll,
             vertices=36, rotation=(0, math.radians(90), 0), bevel_width=0.04)
    for sx in (-1, 1):
        cylinder(f'HingeCap_{sx}', 0.23, 0.14, (sx * (W / 2 - 0.09), 0, 5.66), M['key_dark'], coll,
                 vertices=32, rotation=(0, math.radians(90), 0), bevel_width=0.03)
    open_objs.append(add_body(coll, M, W, 1.55, 5.46, 0.36, 'Base'))
    add_soft_key(coll, M, 'SoftLeft', -0.90, 5.16, 0.88, 0.28, 'btnSoftLeft')
    add_soft_key(coll, M, 'SoftRight', 0.90, 5.16, 0.88, 0.28, 'btnSoftRight')
    add_dpad(coll, M, 0, 4.50, 1.02)
    add_keypad(coll, M, 0, 3.92, key_w=0.70, key_h=0.32, gap_x=0.09, gap_z=0.045)
    add_call_row(coll, M, 0, 2.04, spread=0.72, call_w=0.62, end_w=0.62, h=0.28)
    hinge_btn = rounded_box('HingeBtn', (0.28, 0.08, 0.17), (W / 2 - 0.32, Y_FRONT - 0.055, 9.68),
                            M['metal'], coll, radius=0.06, segments=2)
    hinge_btn['control'] = 'btnHinge'

    STATE[0] = 'closed'
    closed_objs = []
    cW, cz0, cz1 = 2.88, 2.95, 8.15
    closed_objs.append(add_body(coll, M, cW, cz0, cz1, 0.36, 'ClamClosed'))
    rounded_box('ClamSeam', (cW * 0.88, 0.03, 0.04), (0, Y_FRONT - 0.01, 4.45), M['speaker'], coll,
                radius=0.02, segments=1)
    cover_rect = rounded_box('CoverDisplay', (1.54, 0.04, 0.98), (0, Y_FRONT - 0.062, 7.02), M['screen'], coll,
                             radius=0.14, segments=3)
    cover_rect['control'] = '__cover__'
    rounded_box('CoverBezel', (1.72, 0.03, 1.14), (0, Y_FRONT - 0.038, 7.02), M['metal'], coll,
                radius=0.17, segments=2)
    text_mesh('CoverBrand', 'DUMB//PHONE', 0.125, (0, Y_FRONT - 0.05, 7.92), M['metal'], coll, extrude=0.003)
    chinge = rounded_box('ClamHingeBtn', (0.30, 0.09, 0.20), (0, Y_FRONT - 0.06, 3.28), M['metal'], coll,
                         radius=0.08, segments=2)
    chinge['control'] = 'btnHinge'
    cylinder('ClamHingeClosed', 0.18, cW - 0.2, (0, 0.0, 3.04), M['key_dark'], coll,
             vertices=36, rotation=(0, math.radians(90), 0), bevel_width=0.04)
    STATE[0] = 'open'
    return {
        'open': {'objects': open_objs, 'lcd': None},
        'closed': {'objects': closed_objs, 'lcd': None, 'cover': cover_rect},
    }


BUILDERS = {
    'brick': build_brick,
    'slide': build_slide,
    'clam': build_clam,
    'joy': build_joy,
    'keys': build_keys,
}

MODEL_DIMS = {
    'brick': (2.60, 8.10),
    'slide': (2.62, 8.10),
    'clam': (2.46, 8.00),
    'joy': (2.30, 7.45),
    'keys': (3.62, 8.10),
}


# ------------------------------------------------------------------ controls / layout

def active_controls(coll):
    out = {}
    for obj in coll.objects:
        cid = obj.get('control')
        if cid:
            out[cid] = obj
    return out


def rect_for(obj):
    corners = [obj.matrix_world @ Vector(c) for c in obj.bound_box]
    xs = [c.x for c in corners]
    zs = [c.z for c in corners]
    x0, x1 = min(xs), max(xs)
    z0, z1 = min(zs), max(zs)
    half_w = FRAME['half_w']
    nx = (x0 + half_w) / (2 * half_w)
    nw = (x1 - x0) / (2 * half_w)
    nz = 1.0 - (z1 - FRAME['z_min']) / FRAME['ortho']
    nh = (z1 - z0) / FRAME['ortho']
    return {
        'x': round(nx, 4), 'y': round(nz, 4), 'w': round(nw, 4), 'h': round(nh, 4),
    }


def layout_for_state(objs):
    bpy.context.view_layer.update()
    controls = {}
    lcd = None
    cover = None
    for obj in objs:
        cid = obj.get('control')
        if cid == '__lcd__':
            lcd = rect_for(obj)
        elif cid == '__cover__':
            cover = rect_for(obj)
        elif cid:
            controls[cid] = rect_for(obj)
    state = {'controls': controls}
    if lcd:
        state['lcd'] = lcd
    if cover:
        state['cover'] = cover
    return state


def state_objects(state_cfg):
    outp = []
    for o in state_cfg['objects']:
        outp.append(o)
        for child in o.children_recursive:
            outp.append(child)
    return outp


def hide_objects(objs, hide):
    for o in objs:
        o.hide_render = hide
        o.hide_viewport = hide


# ------------------------------------------------------------------ studio / camera

def setup_camera(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = FRAME['ortho']
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -20, FRAME['z_center'])
    cam.rotation_euler = (math.radians(90), 0, 0)
    sc.camera = cam
    return cam


def add_area(sc, name, loc, energy, size, color, target=(0, 0, 6.4)):
    ld = bpy.data.lights.new(name, 'AREA')
    ld.energy = energy
    ld.shape = 'DISK'
    ld.size = size
    ld.color = color
    lo = bpy.data.objects.new(name, ld)
    sc.collection.objects.link(lo)
    lo.location = loc
    tgt = bpy.data.objects.new(name + '_Target', None)
    sc.collection.objects.link(tgt)
    tgt.location = target
    con = lo.constraints.new('TRACK_TO')
    con.target = tgt
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    return lo


def setup_studio(sc):
    add_area(sc, 'Key', (-5.5, -8.5, 12.5), 760, 5.5, (1.0, 0.97, 0.94))
    add_area(sc, 'Fill', (6.0, -5.5, 7.0), 360, 5.0, (0.72, 0.86, 1.0))
    add_area(sc, 'Rim', (0.0, 4.5, 10.0), 700, 4.0, (0.55, 0.85, 1.0))
    add_area(sc, 'LowFront', (0.0, -9.0, 1.2), 45, 3.0, (1.0, 0.95, 0.88))
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.01, 0.014, 0.025, 1.0)
    bg.inputs['Strength'].default_value = 0.35
    sc.world = world


def render_png(sc, path, width, height, transparent=True):
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)


def convert_webp(png_path, webp_path, quality=82, alpha=True):
    cwebp = shutil.which('cwebp')
    if cwebp:
        cmd = [cwebp, '-quiet']
        if alpha:
            cmd += ['-alpha_q', '92']
        cmd += ['-q', str(quality), png_path, '-o', webp_path]
        subprocess.run(cmd, check=True)
        print('WEBP', webp_path, os.path.getsize(webp_path), 'bytes')
    else:
        target = os.path.splitext(webp_path)[0] + '.png'
        shutil.copyfile(png_path, target)
        print('PNG (cwebp missing)', target)


def export_glb(root, filepath):
    bpy.ops.object.select_all(action='DESELECT')

    def select_tree(obj):
        obj.select_set(True)
        for child in obj.children:
            select_tree(child)

    select_tree(root)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=filepath, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_materials='EXPORT',
                              export_extras=True)
    bpy.ops.object.select_all(action='DESELECT')
    print('GLB:', filepath, os.path.getsize(filepath), 'bytes')


# ------------------------------------------------------------------ main build

def coll_for(sc, name):
    c = bpy.data.collections.new(name)
    sc.collection.children.link(c)
    return c


def build_model_scene(sc, model, M):
    """Build one model at the origin and return its root + collection + states."""
    coll = coll_for(sc, model)
    root = bpy.data.objects.new('Root_' + model, None)
    coll.objects.link(root)
    states_cfg = BUILDERS[model](coll, M)
    for st_name, cfg in states_cfg.items():
        cfg['objects'] = list(cfg['objects'])
        for o in cfg['objects']:
            for child in o.children:
                pass
    # Parent everything in the collection to the root; keep closed assemblies in sub-empties.
    return coll, root, states_cfg


def build_closed_root(sc, name):
    coll = coll_for(sc, name)
    root = bpy.data.objects.new('Root_' + name, None)
    coll.objects.link(root)
    return coll, root


def layout_from_state(states_cfg, state_name):
    cfg = states_cfg[state_name]
    # gather objects (top-level + children) that belong to this state
    objs = []
    for o in cfg['objects']:
        objs.append(o)
        for ch in o.children_recursive:
            objs.append(ch)
    controls = {}
    lcd = None
    cover = None
    for o in objs:
        cid = o.get('control')
        if cid == '__lcd__':
            lcd = rect_for(o)
        elif cid == '__cover__':
            cover = rect_for(o)
        elif cid:
            controls[cid] = rect_for(o)
    st = {'controls': controls}
    if lcd:
        st['lcd'] = lcd
    if cover:
        st['cover'] = cover
    return st


def hide_objects(objs, hide):
    for o in objs:
        o.hide_render = hide
        o.hide_viewport = hide


def layout_from_objects(objs):
    bpy.context.view_layer.update()
    controls = {}
    lcd = None
    cover = None
    for o in objs:
        cid = o.get('control')
        if cid == '__lcd__':
            lcd = rect_for(o)
        elif cid == '__cover__':
            cover = rect_for(o)
        elif cid:
            controls[cid] = rect_for(o)
    st = {'controls': controls}
    if lcd:
        st['lcd'] = lcd
    if cover:
        st['cover'] = cover
    return st


def state_objects(coll, state_name):
    return [o for o in coll.objects if o.get('__state__', 'open') == state_name]


def export_state_glb(coll, state_name, filepath):
    bpy.ops.object.select_all(action='DESELECT')
    active = state_objects(coll, state_name)
    for o in active:
        o.select_set(True)
    if active:
        bpy.context.view_layer.objects.active = active[0]
    bpy.ops.export_scene.gltf(filepath=filepath, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_materials='EXPORT',
                              export_extras=True)
    bpy.ops.object.select_all(action='DESELECT')
    print('GLB:', filepath, os.path.getsize(filepath), 'bytes')


def delete_collection(coll):
    for o in list(coll.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.data.collections.remove(coll)


def build_showcase(sc, M):
    """Render hero, OG and the icon source with three handsets as a lineup."""
    coll = coll_for(sc, 'Showcase')

    # dark studio backdrop with a soft blue/violet sweep
    bm = bpy.data.materials.new('ShowBackdrop')
    bm.use_nodes = True
    nodes = bm.node_tree.nodes
    links = bm.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.006, 0.010, 0.022, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.6
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (0.004, 0.010, 0.028, 1.0)
        ramp.color_ramp.elements[1].position = 1.0
        ramp.color_ramp.elements[1].color = (0.035, 0.075, 0.16, 1.0)
        mid = ramp.color_ramp.elements.new(0.55)
        mid.color = (0.012, 0.030, 0.075, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        links.new(ramp.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.85
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 7.5, 4.8), rotation=(math.radians(90), 0, 0))
    back = bpy.context.active_object
    back.name = 'ShowBackdrop'
    back.scale = (34, 20, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    back.data.materials.append(bm)
    move_to(back, coll)

    # glossy dark floor for contact reflections
    fm = bpy.data.materials.new('ShowFloor')
    fm.use_nodes = True
    fb = fm.node_tree.nodes.get('Principled BSDF')
    fb.inputs['Base Color'].default_value = (0.012, 0.016, 0.028, 1.0)
    fb.inputs['Roughness'].default_value = 0.28
    fb.inputs['Metallic'].default_value = 0.35
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.0))
    floor = bpy.context.active_object
    floor.name = 'ShowFloor'
    floor.scale = (40, 40, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    floor.data.materials.append(fm)
    move_to(floor, coll)

    # showroom lights
    add_area(sc, 'ShowKey', (-6, -9, 12), 1300, 6.0, (1.0, 0.96, 0.9), target=(0, 0, 4.5))
    add_area(sc, 'ShowFill', (8, -4, 7), 520, 6.0, (0.55, 0.8, 1.0), target=(0, 0, 4.5))
    add_area(sc, 'ShowRim', (0, 5, 11), 1500, 5.0, (0.35, 0.72, 1.0), target=(0, 0, 5.0))
    add_area(sc, 'ShowMagenta', (-7, 3, 6), 420, 4.0, (0.95, 0.35, 0.65), target=(0, 0, 4.0))

    models = {}
    finishes = {'keys': 'midnight', 'brick': 'ivory', 'clam': 'cherry'}
    for model in ('brick', 'keys', 'clam'):
        STATE[0] = 'open'
        mc = coll_for(sc, 'Show_' + model)
        root = bpy.data.objects.new('ShowRoot_' + model, None)
        mc.objects.link(root)
        M_model = create_materials()
        apply_finish(M_model, finishes[model])
        BUILDERS[model](mc, M_model)
        for o in list(mc.objects):
            if o.get('__state__', 'open') != 'open':
                o.hide_render = True
                continue
            if o is not root and o.parent is None:
                o.parent = root
        models[model] = (mc, root)

    # lineup placement
    root = models['brick'][1]
    root.location = (0.15, 0.0, -1.85)
    root.rotation_euler = (0, 0, math.radians(-5))
    root.scale = (0.94, 0.94, 0.94)
    root = models['keys'][1]
    root.location = (-2.80, 1.7, -1.85)
    root.rotation_euler = (0, 0, math.radians(17))
    root.scale = (0.80, 0.80, 0.80)
    root = models['clam'][1]
    root.location = (2.95, 1.0, -1.85)
    root.rotation_euler = (0, 0, math.radians(-17))
    root.scale = (0.86, 0.86, 0.86)

    pc_data = bpy.data.cameras.new('ShowCamData')
    pc_data.lens = 52
    pc = bpy.data.objects.new('ShowCam', pc_data)
    sc.collection.objects.link(pc)
    target = Vector((0, 0, 4.55))
    pc.location = (0, -22.5, 10.0)
    pc.rotation_euler = (target - pc.location).to_track_quat('-Z', 'Y').to_euler()
    old_cam = sc.camera
    sc.camera = pc

    hero_png = os.path.join(PNG_DIR, 'hero.png')
    render_png(sc, hero_png, HERO_W, HERO_H, transparent=False)
    convert_webp(hero_png, os.path.join(GRAPHICS_DIR, 'hero.webp'), quality=85, alpha=False)

    # OG is wider: pull the camera back and keep the lineup centered
    pc.location = (0, -39.0, 12.2)
    pc.rotation_euler = (target - pc.location).to_track_quat('-Z', 'Y').to_euler()
    og_png = os.path.join(PNG_DIR, 'og.png')
    render_png(sc, og_png, OG_W, OG_H, transparent=False)
    convert_webp(og_png, os.path.join(GRAPHICS_DIR, 'og.webp'), quality=86, alpha=False)

    # icon source: a single cherry Brick, transparent square, slight 3/4 angle
    for model in ('brick', 'keys', 'clam'):
        delete_collection(models[model][0])
    back.hide_render = True
    floor.hide_render = True
    icon_coll = coll_for(sc, 'IconShow')
    icon_root = bpy.data.objects.new('IconRoot', None)
    icon_coll.objects.link(icon_root)
    M_icon = create_materials()
    apply_finish(M_icon, 'cherry')
    BUILDERS['brick'](icon_coll, M_icon)
    for o in list(icon_coll.objects):
        if o is not icon_root and o.get('__state__', 'open') == 'open' and o.parent is None:
            o.parent = icon_root
    icon_root.location = (0.0, 0.0, -1.55)
    icon_root.rotation_euler = (0, 0, math.radians(-20))
    ic_data = bpy.data.cameras.new('IconCamData')
    ic_data.lens = 78
    icam = bpy.data.objects.new('IconCam', ic_data)
    sc.collection.objects.link(icam)
    itarget = Vector((0, 0, 5.0))
    icam.location = (0, -19.5, 8.4)
    icam.rotation_euler = (itarget - icam.location).to_track_quat('-Z', 'Y').to_euler()
    sc.camera = icam
    icon_png = os.path.join(GRAPHICS_DIR, 'icon-source.png')
    render_png(sc, icon_png, 640, 640, transparent=True)
    sc.camera = old_cam
    print('DONE showcase')


def main():
    sc = reset_scene()
    cam = setup_camera(sc)
    setup_studio(sc)
    M = create_materials()
    apply_finish(M, 'graphite')

    if SHOWCASE_ONLY:
        build_showcase(sc, M)
        print('DONE showcase only')
        return

    layout = {'canvas': {'width': 640, 'height': 1280}, 'models': {}}

    for model in ONLY:
        print('=== MODEL', model)
        set_frame(model, QUICK)
        cam.data.ortho_scale = FRAME['ortho']
        cam.location = (0, -20, FRAME['z_center'])
        STATE[0] = 'open'
        coll = coll_for(sc, model)
        root = bpy.data.objects.new('Root_' + model, None)
        coll.objects.link(root)
        BUILDERS[model](coll, M)
        states = sorted({o.get('__state__', 'open') for o in coll.objects})
        if 'open' not in states:
            states = ['open'] + states
        for o in list(coll.objects):
            if o is not root and o.parent is None:
                o.parent = root

        open_objs = state_objects(coll, 'open')
        closed_objs = state_objects(coll, 'closed') if 'closed' in states else []

        model_layout = {'canvas': {'width': FRAME['w'], 'height': FRAME['h']}, 'states': {}}
        for st_name in states:
            active = open_objs if st_name == 'open' else closed_objs
            other = closed_objs if st_name == 'open' else open_objs
            hide_objects(active, False)
            hide_objects(other, True)
            bpy.context.view_layer.update()
            model_layout['states'][st_name] = layout_from_objects(active)
            filename = f'{model}.glb' if st_name == 'open' else f'{model}-{st_name}.glb'
            export_state_glb(coll, st_name, os.path.join(MODELS_DIR, filename))
        layout['models'][model] = model_layout

        # Front plates for every finish (open + shell states)
        for finish in FINISHES:
            apply_finish(M, finish)
            for st_name in states:
                active = open_objs if st_name == 'open' else closed_objs
                other = closed_objs if st_name == 'open' else open_objs
                hide_objects(active, False)
                hide_objects(other, True)
                bpy.context.view_layer.update()
                name = f'{model}-{finish}.webp' if st_name == 'open' else f'{model}-{st_name}-{finish}.webp'
                png = os.path.join(PNG_DIR, name.replace('.webp', '.png'))
                render_png(sc, png, FRAME['w'], FRAME['h'], transparent=True)
                convert_webp(png, os.path.join(HARDWARE_DIR, name), quality=84, alpha=True)

        # 3/4 transparent still for the Device Studio fallback
        apply_finish(M, 'graphite')
        hide_objects(closed_objs, True)
        hide_objects(open_objs, False)
        root.rotation_euler = (0, 0, math.radians(-18))
        target = Vector((0, 0, 5.85))
        still_cam = bpy.data.objects.get('StillCamera')
        if still_cam is None:
            cd = bpy.data.cameras.new('StillCamData')
            cd.lens = 62
            still_cam = bpy.data.objects.new('StillCamera', cd)
            sc.collection.objects.link(still_cam)
        still_cam.location = (0, -16.8, 12.3)
        still_cam.rotation_euler = (target - still_cam.location).to_track_quat('-Z', 'Y').to_euler()
        old_cam = sc.camera
        sc.camera = still_cam
        png = os.path.join(PNG_DIR, f'still-{model}.png')
        render_png(sc, png, STILL_W, STILL_H, transparent=True)
        convert_webp(png, os.path.join(STILLS_DIR, f'{model}.webp'), quality=84, alpha=True)
        sc.camera = old_cam
        root.rotation_euler = (0, 0, 0)

        delete_collection(coll)

    # Layout JSON (merge with existing if --only was used)
    layout_path = os.path.join(MODELS_DIR, 'layout.json')
    if ONLY != MODELS and os.path.exists(layout_path):
        with open(layout_path, 'r', encoding='utf-8') as fh:
            old = json.load(fh)
        old.setdefault('models', {}).update(layout['models'])
        layout = old
        layout['canvas'] = {'width': 640, 'height': 1280}
    with open(layout_path, 'w', encoding='utf-8') as fh:
        json.dump(layout, fh, indent=2, sort_keys=False)
        fh.write('\n')
    print('LAYOUT', layout_path)

    if not QUICK and not ONLY_FINISH and ONLY == MODELS:
        build_showcase(sc, M)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written')


if __name__ == '__main__':
    main()
