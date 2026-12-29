"""RSA Crypto Lab — procedural glass padlock for Blender 5.3 (headless).

Usage:
  blender -b -P projects/rsa/blender/build_crypto_lab.py
  blender -b -P projects/rsa/blender/build_crypto_lab.py -- --quick
  blender -b -P projects/rsa/blender/build_crypto_lab.py -- --showcase-only

Outputs (normal run):
  models3d/rsa-lock.glb
  models3d/stills/{locked,unlocked,error}.webp
  graphics/hero.webp, graphics/og.webp, graphics/icon-source.png
"""
import bpy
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
SHOWCASE_ONLY = '--showcase-only' in ARGS

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'rsa-crypto-lab-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    STILLS_DIR = os.path.join(MODELS_DIR, 'stills')
    GRAPHICS_DIR = os.path.join(BASE, 'graphics')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    STILL_RES = 320
    HERO_W, HERO_H = 640, 430
    OG_W, OG_H = 600, 315
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    STILLS_DIR = os.path.join(MODELS_DIR, 'stills')
    GRAPHICS_DIR = os.path.join(PROJECT, 'graphics')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'rsa-crypto-lab-png')
    SAMPLES = 24
    STILL_RES = 720
    HERO_W, HERO_H = 1200, 800
    OG_W, OG_H = 1200, 630

for folder in (MODELS_DIR, STILLS_DIR, GRAPHICS_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

STATE = 'locked'


# ------------------------------------------------------------------ helpers

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.04
    sc.cycles.max_bounces = 8
    sc.cycles.glossy_bounces = 5
    sc.cycles.transmission_bounces = 8
    sc.cycles.transparent_max_bounces = 8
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
    sc.view_settings.exposure = 0.2
    return sc


def make_material(name, color, metallic=0.0, roughness=0.4, coat=0.0, coat_roughness=0.03,
                  transmission=0.0, ior=1.45, emission=None, emission_strength=0.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    inputs = b.inputs
    inputs['Base Color'].default_value = (*color, 1.0)
    inputs['Metallic'].default_value = metallic
    inputs['Roughness'].default_value = roughness
    if 'IOR' in inputs:
        inputs['IOR'].default_value = ior
    if coat and 'Coat Weight' in inputs:
        inputs['Coat Weight'].default_value = coat
        inputs['Coat Roughness'].default_value = coat_roughness
    if transmission and 'Transmission Weight' in inputs:
        inputs['Transmission Weight'].default_value = transmission
    if emission is not None:
        if 'Emission Color' in inputs:
            inputs['Emission Color'].default_value = (*emission, 1.0)
        if 'Emission Strength' in inputs:
            inputs['Emission Strength'].default_value = emission_strength
    m.diffuse_color = (*color, 1.0)
    return m


def set_emission(mat, color, strength):
    b = mat.node_tree.nodes.get('Principled BSDF')
    if 'Base Color' in b.inputs:
        b.inputs['Base Color'].default_value = (*color, 1.0)
    if 'Emission Color' in b.inputs:
        b.inputs['Emission Color'].default_value = (*color, 1.0)
    if 'Emission Strength' in b.inputs:
        b.inputs['Emission Strength'].default_value = strength


def move_to(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)


def smooth(obj, angle=36):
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


def bevel(obj, width=0.08, segments=4):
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


def rounded_box(name, dims, loc, mat, coll, radius=0.1, segments=4, rotation=(0, 0, 0), parent=None):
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
    smooth(obj, 34)
    if parent is not None:
        obj.parent = parent
    return obj


def cylinder(name, radius, depth, loc, mat, coll, vertices=40, rotation=(0, 0, 0),
             bevel_width=0.0, bevel_segments=2, radius_top=None, parent=None):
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
    if parent is not None:
        obj.parent = parent
    return obj


def sphere(name, radius, loc, mat, coll, segments=24, rings=12, scale=None, parent=None, ico=False, subdiv=1):
    if ico:
        bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=loc)
    else:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    if scale:
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if ico:
        for poly in obj.data.polygons:
            poly.use_smooth = False
    else:
        smooth(obj, 55)
    if parent is not None:
        obj.parent = parent
    return obj


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=40, minor_segments=10, parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=major_segments, minor_segments=minor_segments,
                                     location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 55)
    if parent is not None:
        obj.parent = parent
    return obj


def empty(name, loc, coll, parent=None):
    e = bpy.data.objects.new(name, None)
    coll.objects.link(e)
    e.location = loc
    if parent is not None:
        e.parent = parent
    return e


# ------------------------------------------------------------------ materials

def create_materials():
    return {
        'glass': make_material('LockGlass', (0.62, 0.86, 1.0), roughness=0.045, ior=1.46,
                               coat=0.55, coat_roughness=0.02, transmission=0.92,
                               emission=(0.05, 0.16, 0.26), emission_strength=0.15),
        'chassis': make_material('LockChassis', (0.012, 0.024, 0.06), metallic=0.75, roughness=0.32, coat=0.4),
        'metal': make_material('LockMetal', (0.56, 0.72, 0.92), metallic=1.0, roughness=0.20, coat=0.25),
        'primeA': make_material('PrimeA', (0.12, 0.78, 1.0), roughness=0.18, coat=0.35,
                                emission=(0.15, 0.85, 1.0), emission_strength=3.2),
        'primeB': make_material('PrimeB', (0.72, 0.38, 1.0), roughness=0.18, coat=0.35,
                                emission=(0.82, 0.36, 1.0), emission_strength=3.2),
        'core': make_material('CoreGlow', (0.85, 0.95, 1.0), roughness=0.2,
                              emission=(0.65, 0.85, 1.0), emission_strength=2.6),
        'keyhole': make_material('Keyhole', (0.005, 0.008, 0.015), roughness=0.5),
        'key': make_material('KeyMetal', (0.95, 0.74, 0.32), metallic=1.0, roughness=0.2, coat=0.3),
        'ink': make_material('Ink', (0.94, 0.97, 1.0), roughness=0.35,
                             emission=(0.7, 0.85, 1.0), emission_strength=0.8),
    }


def apply_state(M, state, shackle_pivot, root, key_obj):
    palette = {
        'locked': ((0.15, 0.85, 1.0), (0.82, 0.36, 1.0), (0.6, 0.85, 1.0), 3.2, 3.2, 2.4),
        'unlocked': ((0.22, 1.0, 0.55), (0.35, 0.95, 0.78), (0.5, 1.0, 0.75), 3.6, 3.2, 3.0),
        'error': ((1.0, 0.20, 0.32), (1.0, 0.42, 0.28), (1.0, 0.45, 0.35), 4.0, 3.6, 3.2),
    }
    a, b, core, sa, sb, sc = palette[state]
    set_emission(M['primeA'], a, sa)
    set_emission(M['primeB'], b, sb)
    set_emission(M['core'], core, sc)
    if state == 'unlocked':
        set_emission(M['glass'], (0.55, 0.95, 0.78), 0.28)
        shackle_pivot.location = (0.98 + 0.28, 0.0, 3.85 + 0.55)
        shackle_pivot.rotation_euler = (0, math.radians(-24), 0)
        key_obj.location = (2.65, -0.35, 1.55)
        key_obj.rotation_euler = (0, math.radians(-28), 0)
    elif state == 'error':
        set_emission(M['glass'], (1.0, 0.35, 0.42), 0.25)
        shackle_pivot.location = (0.98, 0.0, 3.85)
        shackle_pivot.rotation_euler = (0, 0, 0)
        key_obj.location = (2.6, -0.3, 1.1)
        key_obj.rotation_euler = (0, math.radians(-18), 0)
    else:
        set_emission(M['glass'], (0.05, 0.16, 0.26), 0.15)
        shackle_pivot.location = (0.98, 0.0, 3.85)
        shackle_pivot.rotation_euler = (0, 0, 0)
        key_obj.location = (2.6, -0.3, 1.1)
        key_obj.rotation_euler = (0, math.radians(-18), 0)


# ------------------------------------------------------------------ model

def build_lock(sc, M):
    coll = bpy.data.collections.new('RsaLock')
    sc.collection.children.link(coll)
    root = empty('RsaLockRoot', (0, 0, 0), coll)

    # Outer glass body
    rounded_box('LockBodyGlass', (3.3, 0.86, 3.7), (0, 0, 2.05), M['glass'], coll, radius=0.52, segments=6, parent=root)
    # Dark inner backplate
    rounded_box('BackPlate', (2.78, 0.20, 3.08), (0, 0.15, 2.05), M['chassis'], coll, radius=0.34, segments=4, parent=root)
    # Front bevel line / inlay
    torus('GlassRing', 0.9, 0.035, (0, -0.435, 2.05), M['metal'], coll, rotation=(math.radians(90), 0, 0),
          major_segments=56, minor_segments=8, parent=root)

    # Two prime crystals inside the glass
    for idx, (name, x, mat) in enumerate((('PrimeA', -0.72, M['primeA']), ('PrimeB', 0.72, M['primeB']))):
        sphere(name, 0.28, (x, -0.14, 2.52), mat, coll, ico=True, subdiv=2, parent=root)
        torus(name + '_Ring', 0.38, 0.022, (x, -0.1, 2.52), M['metal'], coll,
              rotation=(math.radians(90), 0, 0), major_segments=36, minor_segments=8, parent=root)
        rounded_box(name + '_Rod', (0.66, 0.09, 0.10), (x * 0.45, -0.1, 2.5), M['metal'], coll,
                    radius=0.045, segments=2, parent=root,
                    rotation=(0, 0, math.radians(28 if idx == 0 else -28)))

    # Central modulus core
    sphere('Core', 0.17, (0, -0.16, 2.14), M['core'], coll, segments=24, rings=12, parent=root)
    torus('CoreRing', 0.26, 0.025, (0, -0.14, 2.14), M['metal'], coll,
          rotation=(math.radians(90), 0, 0), major_segments=32, minor_segments=8, parent=root)

    # Keyhole plate
    cylinder('KeyholePlate', 0.42, 0.14, (0, -0.44, 0.98), M['metal'], coll,
             vertices=44, rotation=(math.radians(90), 0, 0), bevel_width=0.03, parent=root)
    cylinder('KeyholeCircle', 0.13, 0.07, (0, -0.53, 1.04), M['keyhole'], coll,
             vertices=28, rotation=(math.radians(90), 0, 0), bevel_width=0.02, parent=root)
    rounded_box('KeyholeSlot', (0.12, 0.06, 0.30), (0, -0.53, 0.87), M['keyhole'], coll,
                radius=0.04, segments=2, parent=root)

    # Rivets
    for sx in (-1, 1):
        for sz in (0.42, 3.68):
            cylinder(f'Rivet_{sx}_{sz}', 0.07, 0.05, (sx * 1.32, -0.44, sz), M['metal'], coll,
                     vertices=20, rotation=(math.radians(90), 0, 0), bevel_width=0.015, parent=root)

    # Shackle pivot + U shackle
    pivot = empty('ShacklePivot', (0.98, 0.0, 3.85), coll, parent=root)
    cylinder('ShackleLeftLeg', 0.18, 2.0, (-1.96, 0, 1.0), M['metal'], coll,
             vertices=36, bevel_width=0.03, parent=pivot)
    cylinder('ShackleRightLeg', 0.18, 2.0, (0.0, 0, 1.0), M['metal'], coll,
             vertices=36, bevel_width=0.03, parent=pivot)
    rounded_box('ShackleTop', (2.32, 0.40, 0.42), (-0.98, 0, 1.98), M['metal'], coll,
                radius=0.20, segments=5, parent=pivot)
    cylinder('ShackleCapL', 0.24, 0.20, (-1.96, 0, 0.02), M['chassis'], coll,
             vertices=32, bevel_width=0.04, parent=pivot)
    cylinder('ShackleCapR', 0.24, 0.20, (0.0, 0, 0.02), M['chassis'], coll,
             vertices=32, bevel_width=0.04, parent=pivot)
    # Hinge pin at the right base
    cylinder('HingePin', 0.10, 0.56, (0.98, 0, 3.85), M['metal'], coll,
             vertices=24, rotation=(math.radians(90), 0, 0), bevel_width=0.02, parent=root)

    # Floating key on the right
    key_root = empty('Key', (2.6, -0.3, 1.1), coll, parent=root)
    torus('KeyBow', 0.34, 0.09, (0, 0, 0.52), M['key'], coll,
          rotation=(math.radians(90), 0, 0), major_segments=40, minor_segments=12, parent=key_root)
    rounded_box('KeyShaft', (0.16, 0.14, 1.12), (0, 0, -0.42), M['key'], coll,
                radius=0.06, segments=3, parent=key_root)
    rounded_box('KeyTooth1', (0.34, 0.14, 0.14), (0.18, 0, -0.62), M['key'], coll,
                radius=0.05, segments=2, parent=key_root)
    rounded_box('KeyTooth2', (0.26, 0.14, 0.14), (0.13, 0, -0.82), M['key'], coll,
                radius=0.05, segments=2, parent=key_root)

    return coll, root, pivot, key_root


# ------------------------------------------------------------------ stage / render

def setup_lights(sc, mode='still'):
    def area(name, loc, energy, size, color, target=(0, 0, 2.8)):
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
    area('Key', (-4.5, -7.5, 8.5), 720, 5.0, (1.0, 0.97, 0.94))
    area('Fill', (5.5, -5.0, 4.5), 330, 4.5, (0.62, 0.80, 1.0))
    area('RimCyan', (0.0, 4.0, 7.5), 620, 4.0, (0.35, 0.78, 1.0))
    area('FillPink', (-4.5, 2.5, 3.0), 240, 3.5, (1.0, 0.42, 0.68))
    if mode == 'showcase':
        area('Top', (0, 0.5, 10.5), 520, 5.5, (0.55, 0.70, 1.0), target=(0, 0, 2.0))
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.007, 0.011, 0.03, 1.0)
    bg.inputs['Strength'].default_value = 0.35
    sc.world = world


def build_backdrop(sc, coll):
    m = bpy.data.materials.new('StudioBackdrop')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    b = nodes.get('Principled BSDF')
    b.inputs['Base Color'].default_value = (0.005, 0.008, 0.022, 1.0)
    b.inputs['Roughness'].default_value = 0.55
    if 'Emission Color' in b.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements[0].position = 0.0
        ramp.color_ramp.elements[0].color = (0.004, 0.01, 0.04, 1.0)
        ramp.color_ramp.elements[1].position = 1.0
        ramp.color_ramp.elements[1].color = (0.06, 0.05, 0.20, 1.0)
        mid = ramp.color_ramp.elements.new(0.55)
        mid.color = (0.02, 0.06, 0.16, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        links.new(ramp.outputs['Color'], b.inputs['Emission Color'])
        b.inputs['Emission Strength'].default_value = 0.8
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 5.0, 3.0), rotation=(math.radians(90), 0, 0))
    back = bpy.context.active_object
    back.name = 'StudioBackdrop'
    back.scale = (28, 16, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    back.data.materials.append(m)
    move_to(back, coll)

    fm = bpy.data.materials.new('StudioFloor')
    fm.use_nodes = True
    fb = fm.node_tree.nodes.get('Principled BSDF')
    fb.inputs['Base Color'].default_value = (0.01, 0.014, 0.028, 1.0)
    fb.inputs['Roughness'].default_value = 0.26
    fb.inputs['Metallic'].default_value = 0.35
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 0, 0.0))
    floor = bpy.context.active_object
    floor.name = 'StudioFloor'
    floor.scale = (40, 40, 1)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    floor.data.materials.append(fm)
    move_to(floor, coll)
    return back, floor


def setup_camera(sc):
    cd = bpy.data.cameras.new('Camera')
    cd.lens = 58
    cam = bpy.data.objects.new('Camera', cd)
    sc.collection.objects.link(cam)
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0.35, 0, 2.85)
    cam.location = (0.1, -17.5, 4.4)
    con = cam.constraints.new('TRACK_TO')
    con.target = target
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    sc.camera = cam
    return cam, target


def render_png(sc, path, width, height, transparent=True):
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)


def convert_webp(png_path, webp_path, quality=85, alpha=True):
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
                              export_apply=True, export_yup=True, export_materials='EXPORT', export_extras=True)
    bpy.ops.object.select_all(action='DESELECT')
    print('GLB:', filepath, os.path.getsize(filepath), 'bytes')


def main():
    sc = reset_scene()
    M = create_materials()
    coll, root, pivot, key_root = build_lock(sc, M)
    setup_lights(sc)
    cam, target = setup_camera(sc)
    backdrop_coll = bpy.data.collections.new('Studio')
    sc.collection.children.link(backdrop_coll)
    back, floor = build_backdrop(sc, backdrop_coll)

    if not SHOWCASE_ONLY:
        apply_state(M, 'locked', pivot, root, key_root)
        export_glb(root, os.path.join(MODELS_DIR, 'rsa-lock.glb'))

        # Transparent stills for the 3D viewer fallback and UI cards
        back.hide_render = True
        floor.hide_render = True
        for state in ('locked', 'unlocked', 'error'):
            apply_state(M, state, pivot, root, key_root)
            png = os.path.join(PNG_DIR, f'still-{state}.png')
            render_png(sc, png, STILL_RES, STILL_RES, transparent=True)
            convert_webp(png, os.path.join(STILLS_DIR, f'{state}.webp'), quality=85, alpha=True)

    if QUICK and not SHOWCASE_ONLY:
        print('DONE quick preview in ' + BASE)
        return

    # Hero / OG / icon source
    back.hide_render = False
    floor.hide_render = False
    apply_state(M, 'locked', pivot, root, key_root)
    root.rotation_euler = (0, 0, 0)
    cam.data.lens = 58
    cam.location = (0.1, -17.5, 4.4)
    target.location = (0.35, 0, 2.85)
    png = os.path.join(PNG_DIR, 'hero.png')
    render_png(sc, png, HERO_W, HERO_H, transparent=False)
    convert_webp(png, os.path.join(GRAPHICS_DIR, 'hero.webp'), quality=86, alpha=False)

    cam.data.lens = 48
    cam.location = (0.1, -19.5, 4.6)
    png = os.path.join(PNG_DIR, 'og.png')
    render_png(sc, png, OG_W, OG_H, transparent=False)
    convert_webp(png, os.path.join(GRAPHICS_DIR, 'og.webp'), quality=86, alpha=False)

    # Icon source: unlocked glow, transparent square
    apply_state(M, 'unlocked', pivot, root, key_root)
    back.hide_render = True
    floor.hide_render = True
    cam.data.lens = 68
    cam.location = (0.05, -16.5, 4.1)
    target.location = (0.3, 0, 2.95)
    png = os.path.join(GRAPHICS_DIR, 'icon-source.png')
    render_png(sc, png, 640, 640, transparent=True)
    print('DONE crypto lab assets')


if __name__ == '__main__':
    main()
