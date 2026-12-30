"""Matcha Gacha — procedural Blender scene and asset pipeline (Blender 5.3, headless).

Usage:
  blender -b -P projects/ecommerce/blender/build_matcha_shop.py
  blender -b -P projects/ecommerce/blender/build_matcha_shop.py -- --quick
  blender -b -P projects/ecommerce/blender/build_matcha_shop.py -- --only chests

Outputs (full mode):
  assets/blender/hero.webp · og.webp
  assets/blender/chests/{bamboo,ceramic,jade,golden,chaos}-{closed,open}.webp
  assets/blender/items/{chawan,chasen,boba,dorayaki,teapot,luckycat,lantern,bonsai,planet,multiverse}.webp
  assets/blender/turntable/chest-00..11.webp
  models3d/matcha-chest.glb · assets/blender/manifest.json
"""
import bpy
import glob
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
ONLY = ARGS[ARGS.index('--only') + 1] if '--only' in ARGS else None

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'matcha-blender-preview')
    ASSETS_DIR = os.path.join(BASE, 'assets')
    MODELS_DIR = os.path.join(BASE, 'models')
    SAMPLES = 8
    CHEST_SIZE = 240
    ITEM_SIZE = 180
    TURN_SIZE = (200, 230)
    HERO_SIZE = (400, 500)
    OG_SIZE = (600, 315)
    TURN_FRAMES = 6
else:
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'blender')
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    SAMPLES = 20
    CHEST_SIZE = 360
    ITEM_SIZE = 256
    TURN_SIZE = (320, 360)
    HERO_SIZE = (800, 1000)
    OG_SIZE = (1200, 630)
    TURN_FRAMES = 12

PNG_DIR = os.path.join(tempfile.gettempdir(), 'matcha-gacha-png')
CHEST_DIR = os.path.join(ASSETS_DIR, 'chests')
ITEM_DIR = os.path.join(ASSETS_DIR, 'items')
TURN_DIR = os.path.join(ASSETS_DIR, 'turntable')
for folder in (ASSETS_DIR, CHEST_DIR, ITEM_DIR, TURN_DIR, MODELS_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)


# ------------------------------------------------------------------ scene

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.05 if QUICK else 0.03
    sc.cycles.max_bounces = 8
    sc.cycles.glossy_bounces = 5
    sc.cycles.transmission_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 30
    sc.render.film_transparent = True
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = 0.15
    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.035, 0.055, 0.04, 1.0)
    bg.inputs['Strength'].default_value = 0.7
    sc.world = world
    return sc


def make_material(name, color, metallic=0.0, roughness=0.4, emission=None,
                  emission_strength=0.0, coat=0.0, transmission=0.0, alpha=1.0):
    mat = bpy.data.materials.get(name)
    if mat is not None:
        return mat
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    inp = bsdf.inputs
    inp['Base Color'].default_value = (*color, 1.0)
    inp['Metallic'].default_value = metallic
    inp['Roughness'].default_value = roughness
    if 'Coat Weight' in inp and coat:
        inp['Coat Weight'].default_value = coat
    if 'Coat Roughness' in inp:
        inp['Coat Roughness'].default_value = 0.05
    if 'Transmission Weight' in inp and transmission:
        inp['Transmission Weight'].default_value = transmission
    if emission is not None:
        if 'Emission Color' in inp:
            inp['Emission Color'].default_value = (*emission, 1.0)
        if 'Emission Strength' in inp:
            inp['Emission Strength'].default_value = emission_strength
    if alpha < 1.0:
        inp['Alpha'].default_value = alpha
    mat.diffuse_color = (*color, 1.0)
    return mat


MATS = {}


def build_materials():
    MATS['gold'] = make_material('MG_Gold', (0.86, 0.64, 0.22), metallic=0.9, roughness=0.2, coat=0.4)
    MATS['cream'] = make_material('MG_Cream', (0.92, 0.88, 0.76), roughness=0.35, coat=0.25)
    MATS['matcha'] = make_material('MG_Matcha', (0.4, 0.62, 0.3), roughness=0.32, coat=0.3)
    MATS['matcha_dark'] = make_material('MG_MatchaDark', (0.13, 0.3, 0.19), roughness=0.3, coat=0.35)
    MATS['bamboo'] = make_material('MG_Bamboo', (0.72, 0.58, 0.32), roughness=0.5)
    MATS['ink'] = make_material('MG_Ink', (0.045, 0.07, 0.055), roughness=0.35)
    MATS['jade'] = make_material('MG_Jade', (0.12, 0.52, 0.4), metallic=0.25, roughness=0.16, coat=0.6)
    MATS['violet'] = make_material('MG_Violet', (0.24, 0.09, 0.46), metallic=0.35, roughness=0.22, coat=0.5,
                                   emission=(0.35, 0.08, 0.6), emission_strength=0.4)
    MATS['magenta'] = make_material('MG_Magenta', (0.95, 0.18, 0.72), metallic=0.5, roughness=0.2,
                                    emission=(0.95, 0.18, 0.72), emission_strength=2.2)
    MATS['lime'] = make_material('MG_Lime', (0.55, 1.0, 0.22), roughness=0.2,
                                 emission=(0.55, 1.0, 0.22), emission_strength=4.5)
    MATS['glow'] = make_material('MG_Glow', (0.35, 0.82, 0.55), roughness=0.3,
                                 emission=(0.45, 0.95, 0.65), emission_strength=4.0)
    MATS['tea'] = make_material('MG_Tea', (0.28, 0.5, 0.2), roughness=0.15, coat=0.6)
    MATS['berry'] = make_material('MG_Berry', (0.75, 0.16, 0.26), roughness=0.35)
    MATS['white'] = make_material('MG_White', (0.96, 0.95, 0.9), roughness=0.3)
    MATS['steam'] = make_material('MG_Steam', (0.9, 0.96, 0.9), roughness=0.5, transmission=0.6, alpha=0.25)
    MATS['stage'] = make_material('MG_Stage', (0.07, 0.13, 0.1), roughness=0.35, coat=0.3)
    MATS['planet'] = make_material('MG_Planet', (0.5, 0.75, 0.35), roughness=0.3, coat=0.4,
                                   emission=(0.3, 0.8, 0.45), emission_strength=0.5)
    MATS['ring'] = make_material('MG_Ring', (0.95, 0.75, 0.35), metallic=0.7, roughness=0.2,
                                 emission=(0.9, 0.65, 0.25), emission_strength=1.5)
    MATS['cube'] = make_material('MG_Cube', (0.32, 0.12, 0.55), metallic=0.4, roughness=0.15, coat=0.6,
                                 emission=(0.55, 0.2, 0.9), emission_strength=1.2)
    MATS['boba'] = make_material('MG_Boba', (0.85, 0.68, 0.45), roughness=0.25, coat=0.3)
    MATS['tea_light'] = make_material('MG_TeaLight', (0.68, 0.82, 0.52), roughness=0.2, coat=0.4)


def link_obj(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


def smooth(obj):
    for poly in obj.data.polygons:
        poly.use_smooth = True
    return obj


def bevel(obj, width=0.06, segments=3):
    mod = obj.modifiers.new('Bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.harden_normals = True
    return obj


def cube(name, size, loc, mat, coll, bevel_width=0.06, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.dimensions = size
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    obj.rotation_euler = rot
    if mat is not None:
        obj.data.materials.append(mat)
    if bevel_width:
        bevel(obj, bevel_width, 4)
    if parent is not None:
        obj.parent = parent
    link_obj(obj, coll)
    return obj


def cylinder(name, radius, depth, loc, mat, coll, rot=(0, 0, 0), verts=36, parent=None, bevel_width=0.02):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    if mat is not None:
        obj.data.materials.append(mat)
    smooth(obj)
    if bevel_width:
        bevel(obj, bevel_width, 2)
    if parent is not None:
        obj.parent = parent
    link_obj(obj, coll)
    return obj


def sphere(name, radius, loc, mat, coll, scale=(1, 1, 1), parent=None, segments=32, rings=18):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.object
    obj.name = name
    obj.scale = scale
    if mat is not None:
        obj.data.materials.append(mat)
    smooth(obj)
    if parent is not None:
        obj.parent = parent
    link_obj(obj, coll)
    return obj


def torus(name, major, minor, loc, mat, coll, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=36,
                                     minor_segments=12, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    if mat is not None:
        obj.data.materials.append(mat)
    smooth(obj)
    if parent is not None:
        obj.parent = parent
    link_obj(obj, coll)
    return obj


def cone(name, r1, r2, depth, loc, mat, coll, rot=(0, 0, 0), parent=None):
    bpy.ops.mesh.primitive_cone_add(vertices=32, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.object
    obj.name = name
    if mat is not None:
        obj.data.materials.append(mat)
    smooth(obj)
    if parent is not None:
        obj.parent = parent
    link_obj(obj, coll)
    return obj


def empty(name, loc, coll, parent=None):
    obj = bpy.data.objects.new(name, None)
    obj.location = loc
    link_obj(obj, coll)
    if parent is not None:
        obj.parent = parent
    return obj


def clear_collection(coll):
    for obj in list(coll.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for child in list(coll.children):
        bpy.data.collections.remove(child)


def aim(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat('-Z', 'Y').to_euler()


# ------------------------------------------------------------------ studio

class Studio:
    def __init__(self, sc):
        self.sc = sc
        self.coll = bpy.data.collections.new('Studio')
        sc.collection.children.link(self.coll)
        self.art = bpy.data.collections.new('Art')
        sc.collection.children.link(self.art)
        cam_data = bpy.data.cameras.new('Cam')
        self.cam = bpy.data.objects.new('Cam', cam_data)
        self.coll.objects.link(self.cam)
        sc.camera = self.cam
        self.cam.data.lens = 58

        def area(name, loc, energy, color, size):
            data = bpy.data.lights.new(name, 'AREA')
            data.energy = energy
            data.color = color
            data.shape = 'DISK'
            data.size = size
            obj = bpy.data.objects.new(name, data)
            obj.location = loc
            self.coll.objects.link(obj)
            aim(obj, (0, 0, 0.7))
            return obj

        self.key = area('Key', (-4.2, -5.2, 6.2), 950, (1.0, 0.95, 0.84), 5.5)
        self.fill = area('Fill', (5.0, -3.4, 3.4), 420, (0.72, 1.0, 0.78), 4.5)
        self.rim = area('Rim', (0.5, 5.4, 5.2), 780, (1.0, 0.78, 0.45), 4.0)

        self.ground = cube('Ground', (18, 18, 0.12), (0, 0, -0.08), MATS['stage'], self.coll, bevel_width=0.0)
        self.ground.hide_render = True

    def clear_art(self):
        clear_collection(self.art)

    def camera(self, loc, target, lens=58):
        self.cam.location = loc
        self.cam.data.lens = lens
        aim(self.cam, target)

    def render(self, name, width, height, transparent=True, folder=None):
        sc = self.sc
        self.ground.hide_render = transparent
        sc.render.resolution_x = width
        sc.render.resolution_y = height
        sc.render.resolution_percentage = 100
        sc.render.film_transparent = transparent
        png = os.path.join(PNG_DIR, name + '.png')
        sc.render.filepath = png
        bpy.ops.render.render(write_still=True)
        out_dir = folder or ASSETS_DIR
        os.makedirs(out_dir, exist_ok=True)
        webp = os.path.join(out_dir, name + '.webp')
        convert_webp(png, webp, quality=82 if transparent else 84, alpha=transparent)
        return webp


def convert_webp(png_path, webp_path, quality=82, alpha=True):
    cwebp = shutil.which('cwebp')
    if cwebp:
        cmd = [cwebp, '-quiet', '-q', str(quality), png_path, '-o', webp_path]
        if alpha:
            cmd[1:1] = ['-alpha_q', '90']
        subprocess.run(cmd, check=True)
        print('WEBP', os.path.relpath(webp_path), os.path.getsize(webp_path))
    else:
        shutil.copyfile(png_path, os.path.splitext(webp_path)[0] + '.png')
        print('PNG fallback', webp_path)


def export_glb(root, path):
    bpy.ops.object.select_all(action='DESELECT')
    def select_tree(obj):
        obj.select_set(True)
        for child in obj.children:
            select_tree(child)
    select_tree(root)
    bpy.context.view_layer.objects.active = root
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True,
                              export_apply=True, export_yup=True, export_materials='EXPORT')
    print('GLB', os.path.relpath(path), os.path.getsize(path))


# ------------------------------------------------------------------ chest

CHEST_TIERS = {
    'bamboo': {'body': (0.34, 0.56, 0.28), 'lid': (0.66, 0.8, 0.48), 'band': (0.78, 0.62, 0.34),
               'metal': 0.0, 'rough': 0.38, 'glow': None},
    'ceramic': {'body': (0.93, 0.89, 0.78), 'lid': (0.44, 0.64, 0.44), 'band': (0.86, 0.66, 0.28),
                'metal': 0.25, 'rough': 0.24, 'glow': None},
    'jade': {'body': (0.11, 0.5, 0.37), 'lid': (0.18, 0.64, 0.48), 'band': (0.9, 0.72, 0.32),
             'metal': 0.45, 'rough': 0.16, 'glow': None},
    'golden': {'body': (0.88, 0.65, 0.22), 'lid': (0.98, 0.82, 0.4), 'band': (1.0, 0.92, 0.62),
               'metal': 0.85, 'rough': 0.16, 'glow': None},
    'chaos': {'body': (0.24, 0.09, 0.46), 'lid': (0.52, 0.13, 0.72), 'band': (1.0, 0.2, 0.75),
              'metal': 0.4, 'rough': 0.18, 'glow': (0.64, 1.0, 0.25)},
}


def build_chest(tier, opened=False, coll=None, parent_loc=(0, 0, 0)):
    spec = CHEST_TIERS[tier]
    body_mat = make_material('Chest_%s_Body' % tier, spec['body'], metallic=spec['metal'],
                             roughness=spec['rough'], coat=0.4)
    lid_mat = make_material('Chest_%s_Lid' % tier, spec['lid'], metallic=spec['metal'],
                            roughness=spec['rough'], coat=0.4)
    band_mat = make_material('Chest_%s_Band' % tier, spec['band'], metallic=0.85, roughness=0.18, coat=0.5)
    if tier == 'chaos':
        band_mat = MATS['magenta']
    root = empty('ChestRoot_%s' % tier, parent_loc, coll)

    # feet
    for fx in (-0.62, 0.62):
        for fy in (-0.34, 0.34):
            cube('Foot', (0.22, 0.22, 0.12), (fx, fy, 0.06), band_mat, coll, 0.04, parent=root)

    # body
    cube('Body', (1.72, 1.02, 0.82), (0, 0, 0.52), body_mat, coll, 0.12, parent=root)
    # bands
    for bx in (-0.7, 0.7):
        cube('Band', (0.1, 1.06, 0.86), (bx, 0, 0.52), band_mat, coll, 0.03, parent=root)
    cube('BandBottom', (1.78, 1.08, 0.09), (0, 0, 0.16), band_mat, coll, 0.03, parent=root)

    # lid pivot at back hinge
    pivot = empty('LidPivot', (0, 0.52, 0.93), coll, parent=root)
    cube('Lid', (1.78, 1.06, 0.34), (0, -0.52, 0.17), lid_mat, coll, 0.12, parent=pivot)
    for bx in (-0.7, 0.7):
        cube('LidBand', (0.1, 1.1, 0.38), (bx, -0.52, 0.17), band_mat, coll, 0.03, parent=pivot)
    cube('LidTop', (1.5, 0.84, 0.07), (0, -0.52, 0.37), band_mat, coll, 0.03, parent=pivot)

    # lock plate and leaf emblem
    cube('LockPlate', (0.3, 0.08, 0.3), (0, -0.535, 0.62), band_mat, coll, 0.04, parent=root)
    sphere('LockGem', 0.075, (0, -0.585, 0.62), MATS['glow'] if tier not in ('chaos',) else MATS['lime'],
           coll, scale=(1, 0.55, 1), parent=root, segments=20, rings=12)
    for ang in (-0.5, 0.5):
        leaf = sphere('Leaf', 0.11, (0.12 * math.sin(ang * 2), -0.54, 0.99), MATS['gold'], coll,
                      scale=(1.5, 0.35, 0.7), parent=root, segments=18, rings=10)
        leaf.rotation_euler = (0, 0, ang)
    cylinder('LeafStem', 0.018, 0.34, (0, -0.53, 0.99), MATS['gold'], coll, rot=(0, math.radians(78), 0),
             parent=root, verts=16, bevel_width=0.0)

    if tier == 'chaos':
        torus('ChaosRing', 0.38, 0.035, (0, -0.4, 1.35), MATS['lime'], coll, rot=(math.radians(70), 0, 0), parent=root)
        sphere('ChaosOrb', 0.14, (0, -0.4, 1.35), MATS['lime'], coll, parent=root, segments=24, rings=14)
        for i in range(3):
            a = i * 2.1
            sphere('ChaosBit', 0.055, (math.cos(a) * 0.52, -0.4, 1.35 + math.sin(a) * 0.22), MATS['magenta'],
                   coll, parent=root, segments=16, rings=10)

    if opened:
        pivot.rotation_euler = (math.radians(-104), 0, 0)
        # matcha glow inside
        cube('InnerGlow', (1.42, 0.78, 0.06), (0, 0, 0.94), MATS['glow'] if tier != 'chaos' else MATS['lime'],
             coll, 0.03, parent=root)
        for i, (sx, sz) in enumerate(((-0.32, 0.13), (0.05, 0.2), (0.36, 0.1))):
            sphere('Steam', 0.16 + i * 0.02, (sx, 0.05, 1.1 + sz), MATS['steam'], coll,
                   scale=(1, 1, 1.5), parent=root, segments=16, rings=10)

    if opened:
        pivot.rotation_euler = (math.radians(-104), 0, 0)
    return root


# ------------------------------------------------------------------ props

def build_prop(kind, coll):
    root = empty('Prop_' + kind, (0, 0, 0), coll)
    if kind == 'chawan':
        sphere('Bowl', 0.62, (0, 0, 0.55), MATS['matcha_dark'], coll, scale=(1, 1, 0.72), parent=root)
        torus('Rim', 0.52, 0.055, (0, 0, 0.86), MATS['cream'], coll, parent=root)
        cylinder('Tea', 0.45, 0.04, (0, 0, 0.84), MATS['tea'], coll, parent=root, bevel_width=0.01)
        cylinder('Base', 0.3, 0.08, (0, 0, 0.12), MATS['cream'], coll, parent=root)
    elif kind == 'chasen':
        cylinder('Handle', 0.1, 0.75, (0, 0, 0.45), MATS['bamboo'], coll, parent=root)
        cylinder('Collar', 0.19, 0.1, (0, 0, 0.86), MATS['gold'], coll, parent=root)
        for i in range(14):
            a = i * math.tau / 14
            tine = cylinder('Tine', 0.016, 0.62, (math.cos(a) * 0.2, math.sin(a) * 0.2, 1.18), MATS['cream'],
                            coll, rot=(math.sin(a) * 0.2, math.cos(a) * 0.2, 0), verts=10, parent=root,
                            bevel_width=0.0)
            tine.rotation_euler = (math.sin(a) * 0.22, -math.cos(a) * 0.22, 0)
    elif kind == 'boba':
        cone('Cup', 0.34, 0.46, 1.0, (0, 0, 0.62), MATS['tea_light'], coll, rot=(math.radians(180), 0, 0), parent=root)
        cylinder('Lid', 0.48, 0.07, (0, 0, 1.14), MATS['cream'], coll, parent=root)
        cylinder('Straw', 0.055, 1.15, (0.14, 0, 1.42), MATS['magenta'], coll, rot=(0, math.radians(12), 0), parent=root)
        for i in range(9):
            a = i * 2.4
            r = 0.12 + (i % 3) * 0.08
            sphere('Pearl', 0.085, (math.cos(a) * r, math.sin(a) * r * 0.6, 0.2 + (i % 3) * 0.11),
                   MATS['ink'], coll, parent=root, segments=16, rings=10)
    elif kind == 'dorayaki':
        for z, mat in ((0.3, MATS['bamboo']), (0.52, MATS['berry']), (0.74, MATS['bamboo'])):
            sphere('Pancake', 0.55, (0, 0, z), make_material('Dorayaki_%s' % z, (0.78, 0.53, 0.28), roughness=0.4) if mat is MATS['bamboo'] else mat,
                   coll, scale=(1, 1, 0.36), parent=root)
        cylinder('Plate', 0.72, 0.06, (0, 0, 0.12), MATS['cream'], coll, parent=root)
    elif kind == 'teapot':
        sphere('Pot', 0.62, (0, 0, 0.62), MATS['matcha'], coll, scale=(1, 1, 0.85), parent=root)
        sphere('Lid', 0.28, (0, 0, 1.13), MATS['gold'], coll, scale=(1, 1, 0.5), parent=root)
        sphere('Knob', 0.09, (0, 0, 1.28), MATS['cream'], coll, parent=root, segments=16, rings=10)
        cone('Spout', 0.2, 0.07, 0.7, (0.62, 0, 0.72), MATS['matcha'], coll, rot=(0, math.radians(58), 0), parent=root)
        torus('Handle', 0.38, 0.07, (-0.62, 0, 0.68), MATS['gold'], coll, rot=(math.radians(90), 0, 0), parent=root)
        cylinder('PotBase', 0.4, 0.08, (0, 0, 0.08), MATS['matcha_dark'], coll, parent=root)
    elif kind == 'luckycat':
        sphere('Body', 0.5, (0, 0, 0.5), MATS['white'], coll, scale=(0.9, 0.8, 1.0), parent=root)
        sphere('Head', 0.4, (0, -0.08, 1.0), MATS['white'], coll, parent=root)
        for sx in (-0.27, 0.27):
            cone('Ear', 0.16, 0.01, 0.32, (sx, -0.06, 1.38), MATS['white'], coll, rot=(0, 0, 0), parent=root)
            sphere('Eye', 0.05, (sx * 0.7, -0.42, 1.06), MATS['ink'], coll, scale=(1, 0.5, 1), parent=root,
                   segments=16, rings=10)
        sphere('Nose', 0.04, (0, -0.46, 0.94), MATS['berry'], coll, parent=root, segments=12, rings=8)
        cylinder('Collar', 0.32, 0.08, (0, -0.05, 0.72), MATS['gold'], coll, parent=root)
        sphere('Bell', 0.1, (0, -0.42, 0.7), MATS['gold'], coll, parent=root, segments=18, rings=12)
        sphere('Paw', 0.15, (0.38, -0.3, 0.98), MATS['white'], coll, scale=(0.8, 0.8, 1.2), parent=root)
    elif kind == 'lantern':
        for z in (0.18, 1.38):
            cylinder('LanternCap', 0.24, 0.1, (0, 0, z), MATS['ink'], coll, parent=root)
        sphere('LanternBody', 0.42, (0, 0, 0.78), MATS['glow'], coll, scale=(1, 1, 1.25), parent=root)
        for i in range(5):
            a = i * math.tau / 5
            torus('Rib', 0.42, 0.018, (math.cos(a) * 0.05, math.sin(a) * 0.05, 0.78), MATS['bamboo'], coll,
                  rot=(math.radians(90), 0, a), parent=root)
        cylinder('Hang', 0.02, 0.35, (0, 0, 1.58), MATS['gold'], coll, parent=root, verts=10)
    elif kind == 'bonsai':
        cylinder('Pot', 0.42, 0.42, (0, 0, 0.25), MATS['ink'], coll, parent=root)
        cylinder('Trunk', 0.09, 0.7, (0.02, 0, 0.68), MATS['bamboo'], coll, rot=(0, 0.18, 0), parent=root)
        for i, (x, y, z, r) in enumerate(((-0.2, 0.05, 1.05, 0.28), (0.25, -0.05, 1.18, 0.3),
                                           (0.02, 0.18, 1.36, 0.26), (-0.05, -0.18, 1.3, 0.22))):
            sphere('Foliage', r, (x, y, z), MATS['matcha'], coll, scale=(1.1, 1, 0.75), parent=root)
        cylinder('Moss', 0.36, 0.05, (0, 0, 0.47), MATS['matcha_dark'], coll, parent=root)
    elif kind == 'planet':
        sphere('Planet', 0.56, (0, 0, 0.78), MATS['planet'], coll, parent=root)
        torus('Ring', 0.86, 0.055, (0, 0, 0.78), MATS['ring'], coll, rot=(math.radians(72), 0, 0.3), parent=root)
        sphere('Moon', 0.13, (0.82, -0.22, 1.12), MATS['cream'], coll, parent=root, segments=18, rings=12)
        sphere('Moon2', 0.09, (-0.68, 0.25, 0.52), MATS['magenta'], coll, parent=root, segments=16, rings=10)
    elif kind == 'multiverse':
        cube('Core', (0.78, 0.78, 0.78), (0, 0, 0.82), MATS['cube'], coll, 0.14, rot=(0.3, 0.25, 0.35), parent=root)
        torus('OrbitA', 0.78, 0.035, (0, 0, 0.82), MATS['magenta'], coll, rot=(math.radians(70), 0, 0.4), parent=root)
        torus('OrbitB', 0.78, 0.035, (0, 0, 0.82), MATS['lime'], coll, rot=(math.radians(35), 0.9, 0.2), parent=root)
        sphere('OrbA', 0.12, (0.74, 0.1, 1.1), MATS['glow'], coll, parent=root, segments=18, rings=12)
        sphere('OrbB', 0.1, (-0.6, -0.35, 0.55), MATS['magenta'], coll, parent=root, segments=18, rings=12)
    return root


# ------------------------------------------------------------------ main

def render_chests(studio, manifest):
    for tier in ('bamboo', 'ceramic', 'jade', 'golden', 'chaos'):
        for state in ('closed', 'open'):
            studio.clear_art()
            build_chest(tier, opened=(state == 'open'), coll=studio.art)
            studio.camera((0, -5.0, 2.55), (0, 0, 0.82), lens=58)
            name = '%s-%s' % (tier, state)
            path = studio.render(name, CHEST_SIZE, CHEST_SIZE, transparent=True, folder=CHEST_DIR)
            manifest['chests'].append({'tier': tier, 'state': state, 'file': os.path.relpath(path, PROJECT)})


def render_items(studio, manifest):
    kinds = ('chawan', 'chasen', 'boba', 'dorayaki', 'teapot', 'luckycat', 'lantern', 'bonsai', 'planet', 'multiverse')
    for kind in kinds:
        studio.clear_art()
        build_prop(kind, studio.art)
        if kind in ('planet', 'multiverse', 'luckycat'):
            studio.camera((0, -4.4, 2.1), (0, 0, 0.8), lens=60)
        elif kind in ('chawan', 'chasen', 'dorayaki'):
            studio.camera((0, -4.0, 1.9), (0, 0, 0.65), lens=62)
        else:
            studio.camera((0, -4.4, 2.0), (0, 0, 0.75), lens=60)
        path = studio.render('item-' + kind, ITEM_SIZE, ITEM_SIZE, transparent=True, folder=ITEM_DIR)
        manifest['items'].append({'kind': kind, 'file': os.path.relpath(path, PROJECT)})


def render_turntable(studio, manifest):
    for frame in range(TURN_FRAMES):
        studio.clear_art()
        root = build_chest('jade', opened=False, coll=studio.art)
        root.rotation_euler = (0, 0, math.tau * frame / TURN_FRAMES)
        studio.camera((0, -4.9, 2.3), (0, 0, 0.78), lens=60)
        name = 'chest-%02d' % frame
        path = studio.render(name, TURN_SIZE[0], TURN_SIZE[1], transparent=True, folder=TURN_DIR)
        manifest['turntable'].append(os.path.relpath(path, PROJECT))


def render_hero_og(studio, manifest):
    studio.ground.hide_render = False
    # Hero composition.
    studio.clear_art()
    chest = build_chest('jade', opened=True, coll=studio.art, parent_loc=(-0.35, 0, 0))
    chest.scale = (1.15, 1.15, 1.15)
    bowl = build_prop('chawan', studio.art)
    bowl.location = (1.15, -0.25, 0.02)
    bowl.scale = (0.85, 0.85, 0.85)
    chasen = build_prop('chasen', studio.art)
    chasen.location = (0.95, 0.62, 0.05)
    chasen.scale = (0.8, 0.8, 0.8)
    chasen.rotation_euler = (0, math.radians(-12), math.radians(18))
    boba = build_prop('boba', studio.art)
    boba.location = (-1.2, 0.35, 0.02)
    boba.scale = (0.8, 0.8, 0.8)
    for i, (x, y, z, r) in enumerate(((-1.25, -0.55, 0.14, 0.16), (1.35, 0.45, 0.13, 0.14),
                                      (-0.45, -0.85, 0.12, 0.12), (0.55, 0.85, 0.16, 0.13))):
        sphere('Coin', r, (x, y, z), MATS['gold'], studio.art, scale=(1, 1, 0.25),
               segments=24, rings=12)
    for i, (x, y, z) in enumerate(((-0.15, -0.75, 1.9), (0.55, 0.2, 2.08), (-0.85, 0.35, 2.0),
                                    (0.15, 0.75, 1.72), (0.9, -0.35, 1.65))):
        leaf = sphere('FloatingLeaf', 0.11, (x, y, z), MATS['matcha'], studio.art, scale=(1.4, 0.3, 0.7),
                      segments=16, rings=10)
        leaf.rotation_euler = (0.4 * i, 0.3 * i, i * 0.8)
    studio.camera((0, -6.6, 3.1), (0, 0, 0.95), lens=56)
    hero_path = studio.render('hero', HERO_SIZE[0], HERO_SIZE[1], transparent=False, folder=ASSETS_DIR)
    manifest['hero'] = os.path.relpath(hero_path, PROJECT)
    # OG card framing.
    studio.camera((0, -7.8, 3.2), (0, 0, 0.86), lens=54)
    og_path = studio.render('og', OG_SIZE[0], OG_SIZE[1], transparent=False, folder=ASSETS_DIR)
    manifest['og'] = os.path.relpath(og_path, PROJECT)
    # GLB export (closed jade chest).
    studio.clear_art()
    glb_root = build_chest('jade', opened=False, coll=studio.art)
    glb_path = os.path.join(MODELS_DIR, 'matcha-chest.glb')
    try:
        export_glb(glb_root, glb_path)
        manifest['model'] = os.path.relpath(glb_path, PROJECT)
    except Exception as exc:
        print('GLB export skipped:', exc)


def main():
    sc = reset_scene()
    build_materials()
    studio = Studio(sc)
    manifest = {'chests': [], 'items': [], 'turntable': [], 'hero': None, 'og': None, 'model': None,
                'quick': QUICK, 'blender': bpy.app.version_string}
    if ONLY == 'chests':
        render_chests(studio, manifest)
    elif ONLY == 'items':
        render_items(studio, manifest)
    elif ONLY == 'hero':
        render_hero_og(studio, manifest)
    else:
        render_chests(studio, manifest)
        render_items(studio, manifest)
        render_turntable(studio, manifest)
        render_hero_og(studio, manifest)
    with open(os.path.join(ASSETS_DIR, 'manifest.json'), 'w') as fh:
        json.dump(manifest, fh, indent=2)
    print('DONE', 'quick preview in ' + ASSETS_DIR if QUICK else 'assets written')


main()
