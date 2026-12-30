"""Genetic Art — liquid-glass Helix Core scene & gene-type tokens (Blender 5.3 headless).

Usage:
  blender -b -P projects/genetic-art/blender/build_helix_core.py
  blender -b -P projects/genetic-art/blender/build_helix_core.py -- --quick
  blender -b -P projects/genetic-art/blender/build_helix_core.py -- --icons-only

Outputs (in projects/genetic-art/):
  models3d/helix-core.glb
  assets/genetic/hero.webp
  assets/genetic/state-{idle,evolve,compare,diorama}.webp
  assets/genetic/turntable/helix-00.webp .. helix-23.webp
  assets/genetic/types/<orb|stem|ribbon|ring|crystal|amoeba>.webp
  assets/genetic/icon-source.png
"""
import bpy
import math
import os
import shutil
import subprocess
import sys
import tempfile

HERE = os.path.dirname(os.path.abspath(__file__))
PROJECT = os.path.normpath(os.path.join(HERE, '..'))
QUICK = '--quick' in sys.argv
ICONS_ONLY = '--icons-only' in sys.argv
FRAME_COUNT = 24

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'helix-core-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'genetic')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    TYPE_DIR = os.path.join(ASSETS_DIR, 'types')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    FRAME_W, FRAME_H = 260, 200
    HERO_W, HERO_H = 720, 420
    STATE_W, STATE_H = 320, 250
    ICON_SIZE = 128
    FRAMES = [0, 6, 12, 18]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'genetic')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    TYPE_DIR = os.path.join(ASSETS_DIR, 'types')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'genetic-art-helix-png')
    SAMPLES = 24
    FRAME_W, FRAME_H = 420, 320
    HERO_W, HERO_H = 1400, 780
    STATE_W, STATE_H = 640, 480
    ICON_SIZE = 160
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, TYPE_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

MATS = {}


# ------------------------------------------------------------------ helpers

def reset_scene(samples=SAMPLES):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = samples
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.05 if QUICK else 0.03
    sc.cycles.max_bounces = 9
    sc.cycles.transmission_bounces = 9
    sc.cycles.glossy_bounces = 5
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transparent_max_bounces = 10
    sc.cycles.caustics_reflective = True
    sc.cycles.caustics_refractive = True
    sc.render.image_settings.file_format = 'PNG'
    sc.render.image_settings.color_mode = 'RGBA'
    sc.render.image_settings.color_depth = '8'
    sc.render.image_settings.compression = 30
    sc.render.film_transparent = False
    sc.render.threads_mode = 'AUTO'
    sc.view_settings.view_transform = 'AgX'
    sc.view_settings.look = 'AgX - Medium High Contrast'
    sc.view_settings.exposure = -0.05
    return sc


def make_material(name, color, metallic=0.0, roughness=0.4, coat=0.0, coat_roughness=0.03,
                  transmission=0.0, ior=1.45, emission=None, emission_strength=0.0,
                  volume_absorption=None, volume_density=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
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
    if alpha < 1.0 and 'Alpha' in inputs:
        inputs['Alpha'].default_value = alpha
    if volume_absorption is not None and volume_density > 0:
        out = nodes.get('Material Output')
        vol = nodes.new('ShaderNodeVolumeAbsorption')
        vol.inputs['Color'].default_value = (*volume_absorption, 1.0)
        vol.inputs['Density'].default_value = volume_density
        links.new(vol.outputs['Volume'], out.inputs['Volume'])
    m.diffuse_color = (*color, 1.0)
    return m


def set_glow(mat, color, strength, base=None):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if not bsdf:
        return
    if base is not None:
        bsdf.inputs['Base Color'].default_value = (*base, 1.0)
    if 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*color, 1.0)
    if 'Emission Strength' in bsdf.inputs:
        bsdf.inputs['Emission Strength'].default_value = strength


def move_to(obj, coll):
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)


def smooth(obj, angle=35):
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


def bevel(obj, width=0.04, segments=3, angle=None):
    mod = obj.modifiers.new('Bevel', 'BEVEL')
    mod.width = width
    mod.segments = segments
    mod.limit_method = 'ANGLE' if angle is not None else 'NONE'
    if angle is not None:
        mod.angle_limit = math.radians(angle)
    mod.harden_normals = True
    try:
        wn = obj.modifiers.new('WeightedNormal', 'WEIGHTED_NORMAL')
        wn.keep_sharp = True
        wn.weight = 50
    except Exception:
        pass
    return mod


def rounded_box(name, dims, loc, mat, coll, radius=0.06, segments=5, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if radius > 0:
        bevel(obj, radius, segments)
    smooth(obj, 32)
    return obj


def cylinder(name, radius, depth, loc, mat, coll, vertices=48, rotation=(0, 0, 0), bevel_width=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 40)
    return obj


def sphere(name, radius, loc, mat, coll, segments=32, rings=16, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    obj.name = name
    if scale:
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 60)
    return obj


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=56, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 60)
    return obj


def cone(name, radius1, radius2, depth, loc, mat, coll, vertices=40, rotation=(0, 0, 0), bevel_width=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius1, radius2=radius2, depth=depth,
                                    location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 45)
    return obj


def poly_prism(name, points_xz, depth, loc, mat, coll, bevel_w=0.025, rotation=(0, 0, 0)):
    n = len(points_xz)
    verts = [(x, -depth / 2, z) for x, z in points_xz] + [(x, depth / 2, z) for x, z in points_xz]
    faces = [list(range(n))[::-1], list(range(n, 2 * n))]
    for i in range(n):
        j = (i + 1) % n
        faces.append([i, n + i, n + j, j])
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(verts, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rotation
    coll.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')
    if bevel_w > 0:
        bevel(obj, bevel_w, 3)
    smooth(obj, 30)
    obj.select_set(False)
    return obj


def parent_all(root, objects):
    for obj in objects:
        if obj is not root:
            obj.parent = root


# ------------------------------------------------------------------ stage

def setup_stage(sc, lens=62, cam_pos=(0, -8.8, 0.25), target_z=-0.02):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = lens
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = cam_pos
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, target_z)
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

    area('Key', (-3.6, -5.8, 5.4), 240, 4.4, (1.0, 0.97, 0.94))
    area('FillCyan', (4.4, -4.0, 2.8), 150, 3.8, (0.24, 0.86, 0.95))
    area('FillViolet', (-4.6, -3.2, 0.4), 130, 3.4, (0.62, 0.42, 1.0))
    area('RimMint', (2.8, 1.4, 4.4), 190, 3.0, (0.35, 1.0, 0.75))
    area('RimPink', (-3.2, 1.4, 0.8), 130, 2.6, (1.0, 0.38, 0.72))
    area('FrontSoft', (0, -6.8, 1.8), 48, 4.8, (0.9, 0.98, 1.0))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.008, 0.02, 0.03, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropGradient')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.004, 0.012, 0.018, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.02
        e0.color = (0.002, 0.012, 0.016, 1.0)
        e1 = ramp.color_ramp.elements.new(0.42)
        e1.color = (0.01, 0.07, 0.09, 1.0)
        e2 = ramp.color_ramp.elements.new(0.74)
        e2.color = (0.06, 0.03, 0.18, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.05, 0.14, 0.12, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.2
        cyan = nodes.new('ShaderNodeValToRGB')
        cyan.color_ramp.elements[0].position = 0.05
        cyan.color_ramp.elements[0].color = (0.008, 0.005, 0.03, 1.0)
        cyan.color_ramp.elements[1].position = 0.95
        cyan.color_ramp.elements[1].color = (0.0, 0.08, 0.07, 1.0)
        links.new(sep.outputs['X'], cyan.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(cyan.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.62
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 3.4, 0.0), rotation=(math.radians(90), 0, 0))
    plane = bpy.context.active_object
    plane.name = 'StudioBackdrop'
    plane.data.materials.append(m)
    move_to(plane, coll)
    return plane


# ------------------------------------------------------------------ materials

def create_materials():
    global MATS
    MATS = {
        'glass_body': make_material('GlassBody', (0.62, 0.9, 0.95), roughness=0.035, ior=1.46, coat=0.65,
                                    coat_roughness=0.02, transmission=0.95,
                                    volume_absorption=(0.2, 0.62, 0.7), volume_density=0.18),
        'glass_cover': make_material('GlassCover', (0.86, 0.98, 0.96), roughness=0.02, ior=1.45, coat=0.85,
                                     coat_roughness=0.015, transmission=0.97),
        'glass_drop': make_material('GlassDrop', (0.72, 0.95, 0.92), roughness=0.05, ior=1.46, coat=0.6,
                                    transmission=0.91, volume_absorption=(0.24, 0.7, 0.68), volume_density=0.26),
        'panel': make_material('PanelAbyss', (0.012, 0.035, 0.045), metallic=0.55, roughness=0.24, coat=0.7,
                               emission=(0.008, 0.035, 0.04), emission_strength=0.45),
        'panel_soft': make_material('PanelSoft', (0.03, 0.075, 0.09), metallic=0.4, roughness=0.3, coat=0.5),
        'metal_dark': make_material('MetalDark', (0.05, 0.1, 0.12), metallic=0.9, roughness=0.25, coat=0.3),
        'metal_mid': make_material('MetalMid', (0.38, 0.55, 0.6), metallic=1.0, roughness=0.2, coat=0.2),
        'glass_card': make_material('GlassCard', (0.74, 0.94, 0.95), roughness=0.05, ior=1.45, coat=0.5,
                                    transmission=0.93, volume_absorption=(0.3, 0.55, 0.8), volume_density=0.22),
        'strand_a': make_material('StrandA', (0.3, 0.88, 1.0), roughness=0.14, coat=0.7,
                                  emission=(0.3, 0.88, 1.0), emission_strength=2.4),
        'strand_b': make_material('StrandB', (0.35, 0.98, 0.72), roughness=0.14, coat=0.7,
                                  emission=(0.35, 0.98, 0.72), emission_strength=2.4),
        'orb': make_material('SeedOrb', (0.55, 0.95, 1.0), roughness=0.12, coat=0.8,
                             emission=(0.55, 0.95, 1.0), emission_strength=4.4),
        'orb_halo': make_material('SeedHalo', (0.32, 0.9, 0.9), roughness=0.25, alpha=0.3,
                                  emission=(0.32, 0.9, 0.9), emission_strength=1.5),
        'ring': make_material('GeneRing', (0.35, 0.95, 0.85), roughness=0.15,
                              emission=(0.35, 0.95, 0.85), emission_strength=3.2),
        'gene_0': make_material('GeneCyan', (0.28, 0.86, 1.0), roughness=0.14, coat=0.7,
                                emission=(0.28, 0.86, 1.0), emission_strength=3.0),
        'gene_1': make_material('GeneMint', (0.35, 0.98, 0.72), roughness=0.14, coat=0.7,
                                emission=(0.35, 0.98, 0.72), emission_strength=3.0),
        'gene_2': make_material('GeneViolet', (0.6, 0.46, 1.0), roughness=0.14, coat=0.7,
                                emission=(0.6, 0.46, 1.0), emission_strength=3.0),
        'gene_3': make_material('GeneGold', (1.0, 0.8, 0.4), roughness=0.14, coat=0.7,
                                emission=(1.0, 0.8, 0.4), emission_strength=2.8),
        'gene_4': make_material('GenePink', (1.0, 0.46, 0.72), roughness=0.14, coat=0.7,
                                emission=(1.0, 0.46, 0.72), emission_strength=3.0),
        'gene_5': make_material('GeneCoral', (1.0, 0.55, 0.4), roughness=0.14, coat=0.7,
                                emission=(1.0, 0.55, 0.4), emission_strength=3.0),
        'trait_0': make_material('Trait0', (0.3, 0.88, 1.0), roughness=0.15, emission=(0.3, 0.88, 1.0), emission_strength=2.6),
        'trait_1': make_material('Trait1', (0.35, 0.98, 0.72), roughness=0.15, emission=(0.35, 0.98, 0.72), emission_strength=2.6),
        'trait_2': make_material('Trait2', (0.6, 0.46, 1.0), roughness=0.15, emission=(0.6, 0.46, 1.0), emission_strength=2.6),
        'trait_3': make_material('Trait3', (1.0, 0.8, 0.4), roughness=0.15, emission=(1.0, 0.8, 0.4), emission_strength=2.4),
        'trait_4': make_material('Trait4', (1.0, 0.46, 0.72), roughness=0.15, emission=(1.0, 0.46, 0.72), emission_strength=2.6),
        'trait_5': make_material('Trait5', (1.0, 0.55, 0.4), roughness=0.15, emission=(1.0, 0.55, 0.4), emission_strength=2.6),
        'card_a': make_material('CardA', (0.3, 0.86, 1.0), roughness=0.15, coat=0.5,
                                emission=(0.3, 0.86, 1.0), emission_strength=2.0),
        'card_b': make_material('CardB', (0.62, 0.44, 1.0), roughness=0.15, coat=0.5,
                                emission=(0.62, 0.44, 1.0), emission_strength=2.0),
        'card_c': make_material('CardC', (1.0, 0.46, 0.7), roughness=0.15, coat=0.5,
                                emission=(1.0, 0.46, 0.7), emission_strength=2.0),
    }
    return MATS


# ------------------------------------------------------------------ model

def build_scene_objects(sc):
    coll = bpy.data.collections.new('HelixCore')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('HelixCoreRoot', None)
    coll.objects.link(root)
    M = MATS
    objs = []

    # Back panel / glass body.
    body = rounded_box('GlassBody', (3.24, 0.3, 1.86), (0, 0.28, 0), M['glass_body'], coll, radius=0.32, segments=10)
    objs.append(body)
    panel = rounded_box('BodyPanel', (2.92, 0.07, 1.56), (0, 0.12, 0), M['panel'], coll, radius=0.18, segments=6)
    objs.append(panel)
    back_disc = cylinder('HelixBackDisc', 0.58, 0.04, (0, 0.075, 0.08), M['panel_soft'], coll, vertices=64,
                         rotation=(math.radians(90), 0, 0), bevel_width=0.02)
    objs.append(back_disc)
    panel_ring = torus('BackDiscRing', 0.62, 0.014, (0, 0.05, 0.08), M['ring'], coll,
                       rotation=(math.radians(90), 0, 0), major_segments=64, minor_segments=8)
    objs.append(panel_ring)

    # DNA double helix: beaded strands + 12 glowing gene rungs.
    y_h = -0.1
    z_c = 0.08
    r_helix = 0.44
    n_beads = 36
    for i in range(n_beads):
        t = i / (n_beads - 1)
        x = -1.12 + 2.24 * t
        ang = x * 2.35 + 0.3
        za = z_c + math.sin(ang) * r_helix
        zb = z_c - math.sin(ang) * r_helix
        sb = sphere(f'StrandBead_{i:02d}', 0.052, (x, y_h, za), M['strand_a'], coll, segments=18, rings=10)
        objs.append(sb)
        sb2 = sphere(f'StrandBeadB_{i:02d}', 0.052, (x, y_h, zb), M['strand_b'], coll, segments=18, rings=10)
        objs.append(sb2)

    gene_keys = ['gene_0', 'gene_1', 'gene_2', 'gene_3', 'gene_4', 'gene_5']
    for i in range(12):
        x = -1.02 + i * 0.1855
        ang = x * 2.35 + 0.3
        za = z_c + math.sin(ang) * r_helix
        zb = z_c - math.sin(ang) * r_helix
        depth = max(0.03, abs(zb - za) - 0.09)
        if depth > 0.035:
            rung = cylinder(f'Rung_{i:02d}', 0.018, depth, (x, y_h + 0.01, (za + zb) / 2), M['metal_mid'], coll,
                            vertices=16, bevel_width=0.006)
            objs.append(rung)
        bead = sphere(f'GeneBead_{i:02d}', 0.088, (x, -0.2, (za + zb) / 2), M[gene_keys[i % 6]], coll,
                      segments=24, rings=12)
        objs.append(bead)

    # Central seed orb + halo + ring.
    orb_halo = sphere('SeedHalo', 0.3, (0, -0.16, z_c), M['orb_halo'], coll, segments=32, rings=16)
    objs.append(orb_halo)
    orb = sphere('SeedOrb', 0.165, (0, -0.26, z_c), M['orb'], coll, segments=32, rings=16, scale=(1.0, 0.55, 1.0))
    objs.append(orb)
    orb_ring = torus('SeedOrbRing', 0.26, 0.018, (0, -0.24, z_c), M['ring'], coll,
                     rotation=(math.radians(90), 0, 0), major_segments=56, minor_segments=8)
    objs.append(orb_ring)

    # Fitness trait bars along the top edge (6 glowing pills).
    widths = [0.3, 0.22, 0.27, 0.24, 0.3, 0.2]
    for i in range(6):
        bx = -0.72 + i * 0.288
        bar = rounded_box(f'TraitBar_{i}', (widths[i], 0.05, 0.085), (bx, -0.06, 0.68), M[f'trait_{i}'], coll,
                          radius=0.04, segments=4)
        objs.append(bar)

    # Glass front cover.
    cover = rounded_box('GlassCover', (2.86, 0.035, 1.5), (0, -0.3, 0), M['glass_cover'], coll, radius=0.16, segments=8)
    objs.append(cover)

    # Pedestal base + glowing ring + feet.
    base = cylinder('Pedestal', 1.36, 0.16, (0, 0.2, -1.02), M['glass_body'], coll, vertices=72, bevel_width=0.04)
    objs.append(base)
    ped_ring = torus('PedestalRing', 1.3, 0.035, (0, 0.2, -0.93), M['ring'], coll, major_segments=72, minor_segments=10)
    objs.append(ped_ring)
    inner_disc = cylinder('PedestalCore', 1.0, 0.06, (0, 0.2, -0.955), M['panel_soft'], coll, vertices=64)
    objs.append(inner_disc)

    # Floating glass tiles with gene dots.
    def tile(name, loc, rot, accent_key):
        t = rounded_box(name, (0.56, 0.08, 0.42), loc, M['glass_card'], coll, radius=0.11, segments=5, rotation=rot)
        objs.append(t)
        for j in range(3):
            dot = sphere(f'{name}Dot{j}', 0.045, (loc[0] - 0.14 + j * 0.14, loc[1] - 0.07, loc[2]), M[accent_key], coll,
                         segments=16, rings=8)
            objs.append(dot)

    tile('TileA', (-1.62, -0.36, 0.86), (math.radians(6), math.radians(-14), 0), 'card_a')
    tile('TileB', (1.58, -0.34, -0.84), (math.radians(-4), math.radians(13), 0), 'card_b')

    # Floating liquid drops.
    for i, (loc, r, key) in enumerate([((0.1, -0.44, 0.94), 0.07, 'card_c'),
                                       ((-0.42, -0.36, -0.9), 0.055, 'card_a'),
                                       ((0.92, -0.42, 0.9), 0.046, 'strand_b'),
                                       ((-1.86, -0.4, -0.7), 0.05, 'card_b')]):
        obj = sphere(f'Drop_{i}', r, loc, M[key], coll, segments=22, rings=11)
        objs.append(obj)

    parent_all(root, objs)
    return coll, root, objs, {'orb': orb, 'ring': orb_ring, 'ped_ring': ped_ring}


# ------------------------------------------------------------------ states

STATE_PALETTES = {
    'idle': {
        'strand_a': (0.30, 0.88, 1.0), 'strand_b': (0.35, 0.98, 0.72),
        'genes': [(0.28, 0.86, 1.0), (0.35, 0.98, 0.72), (0.6, 0.46, 1.0), (1.0, 0.8, 0.4), (1.0, 0.46, 0.72), (1.0, 0.55, 0.4)],
        'gene_s': 3.0, 'orb': (0.55, 0.95, 1.0), 'orb_s': 4.4,
        'halo': (0.32, 0.9, 0.9), 'halo_s': 1.4, 'ring': (0.35, 0.95, 0.85), 'ring_s': 3.0,
        'traits': [(0.3, 0.88, 1.0), (0.35, 0.98, 0.72), (0.6, 0.46, 1.0), (1.0, 0.8, 0.4), (1.0, 0.46, 0.72), (1.0, 0.55, 0.4)],
        'trait_s': 2.4, 'strand_s': 2.4,
        'cards': [(0.3, 0.86, 1.0), (0.62, 0.44, 1.0), (1.0, 0.46, 0.7)],
    },
    'evolve': {
        'strand_a': (0.4, 0.98, 0.74), 'strand_b': (0.85, 0.98, 0.5),
        'genes': [(0.4, 0.98, 0.74), (0.9, 0.98, 0.5), (0.3, 0.9, 1.0), (1.0, 0.84, 0.42), (1.0, 0.62, 0.42), (0.55, 0.98, 0.6)],
        'gene_s': 3.8, 'orb': (0.8, 1.0, 0.66), 'orb_s': 5.6,
        'halo': (0.55, 1.0, 0.66), 'halo_s': 2.0, 'ring': (0.5, 1.0, 0.72), 'ring_s': 4.0,
        'traits': [(0.4, 0.98, 0.74), (0.9, 0.98, 0.5), (0.3, 0.9, 1.0), (1.0, 0.84, 0.42), (1.0, 0.62, 0.42), (0.55, 0.98, 0.6)],
        'trait_s': 3.2, 'strand_s': 3.2,
        'cards': [(0.4, 0.98, 0.74), (1.0, 0.84, 0.42), (0.3, 0.9, 1.0)],
    },
    'compare': {
        'strand_a': (0.3, 0.88, 1.0), 'strand_b': (0.62, 0.46, 1.0),
        'genes': [(0.3, 0.88, 1.0), (1.0, 0.78, 0.34), (0.62, 0.46, 1.0), (1.0, 0.78, 0.34), (1.0, 0.46, 0.72), (1.0, 0.78, 0.34)],
        'gene_s': 3.4, 'orb': (1.0, 0.82, 0.42), 'orb_s': 5.0,
        'halo': (1.0, 0.7, 0.32), 'halo_s': 1.8, 'ring': (1.0, 0.78, 0.36), 'ring_s': 3.6,
        'traits': [(0.3, 0.88, 1.0), (0.62, 0.46, 1.0), (1.0, 0.78, 0.34), (0.62, 0.46, 1.0), (1.0, 0.46, 0.72), (1.0, 0.78, 0.34)],
        'trait_s': 2.8, 'strand_s': 2.4,
        'cards': [(0.62, 0.46, 1.0), (1.0, 0.78, 0.34), (0.3, 0.88, 1.0)],
    },
    'diorama': {
        'strand_a': (1.0, 0.5, 0.78), 'strand_b': (0.62, 0.5, 1.0),
        'genes': [(1.0, 0.5, 0.78), (0.62, 0.5, 1.0), (0.35, 0.98, 0.78), (1.0, 0.82, 0.44), (0.3, 0.88, 1.0), (1.0, 0.6, 0.46)],
        'gene_s': 3.4, 'orb': (1.0, 0.72, 0.86), 'orb_s': 5.2,
        'halo': (0.9, 0.45, 0.8), 'halo_s': 2.0, 'ring': (0.75, 0.55, 1.0), 'ring_s': 3.8,
        'traits': [(1.0, 0.5, 0.78), (0.62, 0.5, 1.0), (0.35, 0.98, 0.78), (1.0, 0.82, 0.44), (0.3, 0.88, 1.0), (1.0, 0.6, 0.46)],
        'trait_s': 2.8, 'strand_s': 2.8,
        'cards': [(1.0, 0.5, 0.78), (0.62, 0.5, 1.0), (0.35, 0.98, 0.78)],
    },
}


def apply_state(state):
    M = MATS
    pal = STATE_PALETTES.get(state, STATE_PALETTES['idle'])
    set_glow(M['strand_a'], pal['strand_a'], pal['strand_s'], base=pal['strand_a'])
    set_glow(M['strand_b'], pal['strand_b'], pal['strand_s'], base=pal['strand_b'])
    for key, color in zip(('gene_0', 'gene_1', 'gene_2', 'gene_3', 'gene_4', 'gene_5'), pal['genes']):
        set_glow(M[key], color, pal['gene_s'], base=color)
    set_glow(M['orb'], pal['orb'], pal['orb_s'], base=pal['orb'])
    set_glow(M['orb_halo'], pal['halo'], pal['halo_s'], base=pal['halo'])
    set_glow(M['ring'], pal['ring'], pal['ring_s'], base=pal['ring'])
    for i, color in enumerate(pal['traits']):
        set_glow(M[f'trait_{i}'], color, pal['trait_s'], base=color)
    for key, color in zip(('card_a', 'card_b', 'card_c'), pal['cards']):
        set_glow(M[key], color, 2.0, base=color)


# ------------------------------------------------------------------ render / export

def render_png(sc, path, width, height, transparent=False, backdrop=None):
    sc.render.resolution_x = width
    sc.render.resolution_y = height
    sc.render.resolution_percentage = 100
    sc.render.film_transparent = transparent
    if backdrop is not None:
        backdrop.hide_render = transparent
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('RENDERED', path)


def convert_webp(png_path, webp_path, quality=82, alpha=True):
    cwebp = shutil.which('cwebp')
    if cwebp:
        cmd = [cwebp, '-quiet', '-q', str(quality), png_path, '-o', webp_path]
        if alpha:
            cmd[1:1] = ['-alpha_q', '90']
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


# ------------------------------------------------------------------ gene type icons

TYPES = [
    ('orb', (0.3, 0.88, 1.0)),
    ('stem', (0.36, 0.98, 0.72)),
    ('ribbon', (1.0, 0.62, 0.5)),
    ('ring', (1.0, 0.8, 0.42)),
    ('crystal', (0.62, 0.48, 1.0)),
    ('amoeba', (1.0, 0.46, 0.74)),
]


def build_icon_scene():
    sc = reset_scene(samples=16 if not QUICK else 6)
    cam_data = bpy.data.cameras.new('IconCam')
    cam_data.type = 'ORTHO'
    cam_data.ortho_scale = 2.55
    cam = bpy.data.objects.new('IconCam', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -7.5, 0)
    cam.rotation_euler = (math.radians(90), 0, 0)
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
        c.target = cam
        lo.constraints.remove(c)
        lo.rotation_euler = (math.radians(72), 0, 0)
        return lo

    area('Key', (-2.2, -5.5, 2.6), 150, 3.6, (1.0, 0.97, 0.94))
    area('FillCyan', (2.8, -4.2, 1.2), 80, 3.0, (0.3, 0.8, 1.0))
    area('FillPink', (-2.6, -3.8, -1.2), 70, 2.8, (1.0, 0.4, 0.65))
    world = bpy.data.worlds.new('IconWorld')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.012, 0.03, 0.04, 1.0)
    bg.inputs['Strength'].default_value = 0.6
    sc.world = world
    return sc


def build_emblem(cid, coll, A, M):
    y = -0.2
    if cid == 'orb':
        sphere('OrbOuter', 0.36, (0, y, 0), A, coll, scale=(1.0, 0.5, 1.0))
        sphere('OrbCore', 0.18, (0, y - 0.1, 0), M['cat_white'], coll, scale=(1.0, 0.5, 1.0))
        torus('OrbRing', 0.46, 0.025, (0, y, 0), A, coll, rotation=(math.radians(90), 0, 0))
    elif cid == 'stem':
        cylinder('StemBody', 0.11, 0.78, (0, y, -0.02), A, coll, vertices=32, bevel_width=0.03)
        sphere('StemLeafL', 0.16, (-0.22, y, 0.16), A, coll, scale=(1.2, 0.45, 0.65))
        sphere('StemLeafR', 0.16, (0.22, y, -0.02), A, coll, scale=(1.2, 0.45, 0.65))
        sphere('StemTip', 0.14, (0, y, 0.42), M['cat_white'], coll, scale=(1, 0.5, 1))
    elif cid == 'ribbon':
        for i in range(9):
            t = i / 8
            x = -0.4 + 0.8 * t
            z = math.sin(t * math.pi * 2) * 0.22
            r = 0.115 if i % 2 == 0 else 0.095
            sphere(f'Ribbon{i}', r, (x, y, z), A if i % 2 == 0 else M['cat_white'], coll, scale=(1, 0.55, 1))
    elif cid == 'ring':
        torus('RingMain', 0.38, 0.11, (0, y, 0), A, coll, rotation=(math.radians(90), 0, 0))
        sphere('RingCore', 0.14, (0, y - 0.06, 0), M['cat_white'], coll)
    elif cid == 'crystal':
        poly_prism('Crystal', [(0, 0.48), (0.3, 0.02), (0, -0.48), (-0.3, 0.02)], 0.16, (0, y, 0), A, coll, bevel_w=0.05)
        poly_prism('CrystalInner', [(0, 0.28), (0.15, 0.02), (0, -0.26), (-0.15, 0.02)], 0.05, (0, y - 0.11, 0), M['cat_white'], coll, bevel_w=0.02)
    elif cid == 'amoeba':
        sphere('AmoebaMain', 0.32, (0, y, 0), A, coll, scale=(1.05, 0.5, 0.95))
        for i, (dx, dz, r) in enumerate([(-0.26, 0.16, 0.17), (0.24, 0.2, 0.15), (0.28, -0.16, 0.16), (-0.2, -0.22, 0.14)]):
            sphere(f'AmoebaLobe{i}', r, (dx, y, dz), A, coll, scale=(1, 0.5, 1))
        sphere('AmoebaCore', 0.13, (0.02, y - 0.1, 0.02), M['cat_white'], coll, scale=(1, 0.5, 1))


def build_type_icons():
    for cid, color in TYPES:
        sc = build_icon_scene()
        coll = bpy.data.collections.new('Type_' + cid)
        sc.collection.children.link(coll)
        base = make_material('TileGlass', (0.66, 0.92, 0.95), roughness=0.04, ior=1.46, coat=0.7,
                             transmission=0.95, volume_absorption=(0.22, 0.55, 0.68), volume_density=0.22)
        core = make_material('TileCore', (0.018, 0.05, 0.065), metallic=0.45, roughness=0.3, coat=0.6,
                             emission=(0.02, 0.045, color[2] * 0.12), emission_strength=0.5)
        accent = make_material('EmblemAccent', color, roughness=0.16, coat=0.7, emission=color, emission_strength=2.6)
        white = make_material('EmblemWhite', (0.92, 0.99, 1.0), roughness=0.2, coat=0.5,
                              emission=(0.85, 0.96, 1.0), emission_strength=1.7)
        dark = make_material('EmblemDark', (0.02, 0.04, 0.05), metallic=0.3, roughness=0.35)
        cover_glass = make_material('TileCoverGlass', (0.86, 0.97, 0.95), roughness=0.02, ior=1.45, coat=0.85, transmission=1.0)

        rounded_box('Tile', (1.82, 0.24, 1.82), (0, 0.1, 0), base, coll, radius=0.36, segments=10)
        rounded_box('TileCore', (1.5, 0.08, 1.5), (0, 0.01, 0), core, coll, radius=0.28, segments=6)
        rounded_box('TileCover', (1.44, 0.04, 1.44), (0, -0.055, 0), cover_glass, coll, radius=0.26, segments=6)
        torus('TileRing', 0.74, 0.018, (0, -0.085, 0), accent, coll, rotation=(math.radians(90), 0, 0), major_segments=64, minor_segments=8)
        build_emblem(cid, coll, accent, {'cat_white': white, 'cat_dark': dark})

        png = os.path.join(PNG_DIR, f'type-{cid}.png')
        render_png(sc, png, ICON_SIZE, ICON_SIZE, transparent=True)
        convert_webp(png, os.path.join(TYPE_DIR, f'{cid}.webp'), quality=86, alpha=True)


# ------------------------------------------------------------------ main

def main():
    if ICONS_ONLY:
        build_type_icons()
        print('DONE icons only')
        return

    sc = reset_scene(samples=SAMPLES)
    cam, target = setup_stage(sc, lens=60)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    backdrop = build_backdrop(studio)
    coll, root, objs, refs = build_scene_objects(sc)
    print('HelixCore objects:', len(objs))
    apply_state('idle')

    export_glb(root, os.path.join(MODELS_DIR, 'helix-core.glb'))

    # Hero render (landscape, full gradient backdrop).
    root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
    png = os.path.join(PNG_DIR, 'hero.png')
    render_png(sc, png, HERO_W, HERO_H, transparent=False, backdrop=backdrop)
    convert_webp(png, os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    # Transparent still used for icons and Open Graph composition.
    png_icon = os.path.join(PNG_DIR, 'icon-source.png')
    render_png(sc, png_icon, 1000, 800, transparent=True, backdrop=backdrop)
    shutil.copyfile(png_icon, os.path.join(ASSETS_DIR, 'icon-source.png'))

    # State stills (transparent).
    root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
    for state in ('idle', 'evolve', 'compare', 'diorama'):
        apply_state(state)
        png = os.path.join(PNG_DIR, f'state-{state}.png')
        render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    # Turntable frames (idle palette, transparent).
    sc.cycles.samples = 8 if QUICK else 12
    sc.cycles.max_bounces = 7
    sc.cycles.transmission_bounces = 7
    apply_state('idle')
    for i in FRAMES:
        root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
        png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
        render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(TURNTABLE_DIR, f'helix-{i:02d}.webp'), quality=80, alpha=True)

    build_type_icons()
    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written')


main()
