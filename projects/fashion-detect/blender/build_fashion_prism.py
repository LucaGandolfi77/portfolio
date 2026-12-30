"""Fashion Detect — Atelier Prism, procedural Blender 5.3 scene (headless).

Usage:
  blender -b -P projects/fashion-detect/blender/build_fashion_prism.py
  blender -b -P projects/fashion-detect/blender/build_fashion_prism.py -- --quick
  blender -b -P projects/fashion-detect/blender/build_fashion_prism.py -- --only states
  blender -b -P projects/fashion-detect/blender/build_fashion_prism.py -- --only frames --frames=36
  blender -b -P projects/fashion-detect/blender/build_fashion_prism.py -- --og-only

Outputs (normal run):
  models3d/fashion-prism.glb
  assets/fashion/hero.webp · og.webp
  assets/fashion/state-{idle,scanning,analyzing,result,error}.webp
  assets/fashion/detail-{form,swatches,focus}.webp
  assets/fashion/turntable/fashion-00..35.webp
  assets/fashion/icon-source.png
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
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
QUICK = '--quick' in ARGS
OG_ONLY = '--og-only' in ARGS


def arg_value(name, default):
    for i, a in enumerate(ARGS):
        if a == name and i + 1 < len(ARGS):
            return ARGS[i + 1]
        if a.startswith(name + '='):
            return a.split('=', 1)[1]
    return default


ONLY = arg_value('--only', 'all')
FRAME_COUNT = int(arg_value('--frames', '36')) if not QUICK else 4
FRAMES_LIMIT = int(arg_value('--frames', str(FRAME_COUNT))) if not QUICK else 4

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'fashion-detect-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'assets', 'fashion')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    FRAME_W, FRAME_H = 320, 240
    HERO_W, HERO_H = 800, 500
    OG_W, OG_H = 800, 420
    STATE_W, STATE_H = 480, 360
    DETAIL_SIZE = 360
    FRAMES = [0, 9, 18, 27]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'fashion')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'fashion-detect-png')
    SAMPLES = 24
    FRAME_W, FRAME_H = 640, 480
    HERO_W, HERO_H = 1600, 1000
    OG_W, OG_H = 1200, 630
    STATE_W, STATE_H = 960, 720
    DETAIL_SIZE = 640
    FRAMES = list(range(max(1, min(FRAME_COUNT, FRAMES_LIMIT))))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)

MATS = {}
LIGHTS = {}
SWATCHES = []
TAGS = []
MOTES = []


def wanted(section):
    if QUICK:
        return True
    return ONLY in ('all', section)


# --------------------------------------------------------------------- helpers

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.04 if QUICK else 0.025
    sc.cycles.max_bounces = 10
    sc.cycles.transmission_bounces = 10
    sc.cycles.glossy_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transparent_max_bounces = 14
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
    sc.view_settings.exposure = 0.0
    return sc


def make_material(name, color, metallic=0.0, roughness=0.4, coat=0.0, coat_roughness=0.03,
                  transmission=0.0, ior=1.45, emission=None, emission_strength=0.0,
                  volume_absorption=None, volume_density=0.0):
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
    if volume_absorption is not None and volume_density > 0:
        out = nodes.get('Material Output')
        vol = nodes.new('ShaderNodeVolumeAbsorption')
        vol.inputs['Color'].default_value = (*volume_absorption, 1.0)
        vol.inputs['Density'].default_value = volume_density
        links.new(vol.outputs['Volume'], out.inputs['Volume'])
    m.diffuse_color = (*color, 1.0)
    return m


def set_emission(mat, color, strength, base=None):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if not bsdf:
        return
    if base is not None and 'Base Color' in bsdf.inputs:
        bsdf.inputs['Base Color'].default_value = (*base, 1.0)
    if 'Emission Color' in bsdf.inputs:
        bsdf.inputs['Emission Color'].default_value = (*color, 1.0)
    if 'Emission Strength' in bsdf.inputs:
        bsdf.inputs['Emission Strength'].default_value = strength


def finish(obj, name, mat, coll):
    obj.name = name
    if obj.data:
        obj.data.name = name
    if mat:
        obj.data.materials.append(mat)
    for c in list(obj.users_collection):
        c.objects.unlink(obj)
    coll.objects.link(obj)
    return obj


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


def rounded_box(name, dims, loc, mat, coll, radius=0.05, segments=4, rotation=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.dimensions = dims
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(obj, name, mat, coll)
    if radius > 0:
        bevel(obj, radius, segments)
    smooth(obj, 32)
    return obj


def cylinder(name, radius, depth, loc, mat, coll, vertices=52, rotation=(0, 0, 0), bevel_width=0.0):
    bpy.ops.mesh.primitive_cylinder_add(vertices=vertices, radius=radius, depth=depth, location=loc, rotation=rotation)
    obj = finish(bpy.context.active_object, name, mat, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 40)
    return obj


def sphere(name, radius, loc, mat, coll, segments=28, rings=14, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=segments, ring_count=rings, radius=radius, location=loc)
    obj = bpy.context.active_object
    if scale:
        obj.scale = scale
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    finish(obj, name, mat, coll)
    smooth(obj, 60)
    return obj


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=72, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = finish(bpy.context.active_object, name, mat, coll)
    smooth(obj, 60)
    return obj


def add_text(name, body, loc, size, mat, coll, extrude=0.006, rotation=(math.radians(90), 0, 0)):
    curve = bpy.data.curves.new(name + 'Curve', 'FONT')
    curve.body = body
    curve.size = size
    curve.extrude = extrude
    curve.align_x = 'CENTER'
    curve.align_y = 'CENTER'
    curve.resolution_u = 6
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
    obj.location = loc
    obj.rotation_euler = rotation
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.convert(target='MESH')
    except Exception:
        pass
    obj.name = name
    if obj.data:
        obj.data.name = name
    obj.select_set(False)
    return obj


def octahedron(name, radius, loc, mat, coll, height=None):
    h = height if height is not None else radius * 1.45
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=radius, radius2=0, depth=h, location=(loc[0], loc[1], loc[2] + h / 2))
    top = bpy.context.active_object
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0, radius2=radius, depth=h, location=(loc[0], loc[1], loc[2] - h / 2))
    bottom = bpy.context.active_object
    bpy.ops.object.select_all(action='DESELECT')
    top.select_set(True)
    bottom.select_set(True)
    bpy.context.view_layer.objects.active = top
    bpy.ops.object.join()
    obj = bpy.context.active_object
    finish(obj, name, mat, coll)
    bevel(obj, 0.018, 2)
    return obj


def poly_curve(name, points, radius, mat, coll, cyclic=False):
    curve = bpy.data.curves.new(name + 'Curve', 'CURVE')
    curve.dimensions = '3D'
    curve.bevel_depth = radius
    curve.bevel_resolution = 4
    curve.resolution_u = 8
    spline = curve.splines.new('POLY')
    spline.points.add(len(points) - 1)
    for i, p in enumerate(points):
        spline.points[i].co = (p[0], p[1], p[2], 1.0)
    spline.use_cyclic_u = cyclic
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
    obj.data.materials.append(mat)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.convert(target='MESH')
    except Exception:
        pass
    obj.name = name
    if obj.data:
        obj.data.name = name
    smooth(obj, 60)
    obj.select_set(False)
    return obj


def lathe(name, profile, mat, coll, segments=56, loc=(0, 0, 0)):
    """Revolve a (radius, z) profile around Z into a closed mesh."""
    verts = []
    rings = len(profile)
    for r, z in profile:
        for s in range(segments):
            a = 2 * math.pi * s / segments
            verts.append((math.cos(a) * r + loc[0], math.sin(a) * r + loc[1], z + loc[2]))
    faces = []
    for ring in range(rings - 1):
        for s in range(segments):
            a = ring * segments + s
            b = ring * segments + (s + 1) % segments
            c = (ring + 1) * segments + (s + 1) % segments
            d = (ring + 1) * segments + s
            faces.append((a, b, c, d))
    # close bottom and top with fan faces around center points
    bottom_center = len(verts)
    verts.append((loc[0], loc[1], profile[0][1] + loc[2]))
    top_center = len(verts)
    verts.append((loc[0], loc[1], profile[-1][1] + loc[2]))
    for s in range(segments):
        faces.append((bottom_center, (s + 1) % segments, s))
        top_idx = (rings - 1) * segments
        faces.append((top_center, top_idx + s, top_idx + (s + 1) % segments))
    mesh = bpy.data.meshes.new(name + 'Mesh')
    mesh.from_pydata(verts, [], faces)
    mesh.validate()
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if mat:
        obj.data.materials.append(mat)
    smooth(obj, 50)
    return obj


def parent_all(root, objects):
    for obj in objects:
        if obj is not root and obj.parent is None:
            obj.parent = root


# --------------------------------------------------------------------- stage

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 55
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -9.8, 3.2)
    target = bpy.data.objects.new('CameraTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, 1.38)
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
        LIGHTS[name] = lo
        return lo

    area('KeyWarm', (-3.4, -5.8, 6.8), 135, 4.0, (1.0, 0.94, 0.86))
    area('FillCyan', (4.8, -3.2, 3.6), 90, 3.8, (0.2, 0.82, 1.0))
    area('FillViolet', (-4.8, -2.6, 1.8), 75, 3.4, (0.58, 0.42, 1.0))
    area('RimPink', (3.2, 2.6, 4.8), 115, 2.8, (1.0, 0.42, 0.7))
    area('RimGold', (-2.8, 2.2, 2.4), 85, 2.8, (1.0, 0.72, 0.32))
    area('FrontSoft', (0, -7.0, 2.8), 18, 4.8, (1.0, 0.97, 0.94))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.012, 0.01, 0.035, 1.0)
    bg.inputs['Strength'].default_value = 0.35
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropNight')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.012, 0.008, 0.032, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.0
        e0.color = (0.008, 0.006, 0.026, 1.0)
        e1 = ramp.color_ramp.elements.new(0.42)
        e1.color = (0.05, 0.022, 0.1, 1.0)
        e2 = ramp.color_ramp.elements.new(0.76)
        e2.color = (0.11, 0.035, 0.13, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.02, 0.085, 0.16, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.3
        warm = nodes.new('ShaderNodeValToRGB')
        warm.color_ramp.elements[0].position = 0.05
        warm.color_ramp.elements[0].color = (0.06, 0.016, 0.07, 1.0)
        warm.color_ramp.elements[1].position = 0.95
        warm.color_ramp.elements[1].color = (0.2, 0.055, 0.16, 1.0)
        links.new(sep.outputs['X'], warm.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(warm.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.72
    bpy.ops.mesh.primitive_plane_add(size=20, location=(0, 3.4, 0.0), rotation=(math.radians(90), 0, 0))
    plane = finish(bpy.context.active_object, 'StudioBackdrop', m, coll)
    return plane


# ------------------------------------------------------------------ materials

def create_materials():
    global MATS
    MATS = {
        'form_glass': make_material('GlassForm', (0.5, 0.62, 0.95), roughness=0.035, ior=1.47, coat=0.7,
                                    coat_roughness=0.02, transmission=0.94,
                                    volume_absorption=(0.2, 0.26, 0.64), volume_density=0.2,
                                    emission=(0.08, 0.1, 0.28), emission_strength=0.12),
        'form_core': make_material('FormCore', (0.72, 0.82, 1.0), roughness=0.06, ior=1.45, coat=0.6,
                                   transmission=0.86, volume_absorption=(0.3, 0.36, 0.7), volume_density=0.14),
        'podium_glass': make_material('GlassBase', (0.42, 0.55, 0.9), roughness=0.035, ior=1.47, coat=0.7,
                                      coat_roughness=0.02, transmission=0.95,
                                      volume_absorption=(0.18, 0.22, 0.62), volume_density=0.22),
        'plinth_floor': make_material('PlinthFloor', (0.025, 0.035, 0.085), roughness=0.32, coat=0.5,
                                      emission=(0.05, 0.08, 0.2), emission_strength=0.32),
        'brass': make_material('Brass', (0.95, 0.7, 0.32), metallic=1.0, roughness=0.16, coat=0.3),
        'brass_dark': make_material('BrassDark', (0.32, 0.22, 0.12), metallic=0.9, roughness=0.28, coat=0.2),
        'glow_cyan': make_material('GlowCyan', (0.08, 0.68, 0.95), roughness=0.12, coat=0.6,
                                   emission=(0.04, 0.75, 1.0), emission_strength=2.6, transmission=0.2),
        'glow_pink': make_material('GlowPink', (0.98, 0.35, 0.62), roughness=0.12, coat=0.6,
                                   emission=(1.0, 0.3, 0.58), emission_strength=2.4, transmission=0.2),
        'glow_gold': make_material('GlowGold', (1.0, 0.68, 0.24), roughness=0.1, coat=0.65,
                                   emission=(1.0, 0.62, 0.18), emission_strength=2.8, transmission=0.15),
        'glow_mint': make_material('GlowMint', (0.2, 0.9, 0.58), roughness=0.12, coat=0.6,
                                   emission=(0.15, 0.9, 0.55), emission_strength=2.1, transmission=0.2),
        'glow_coral': make_material('GlowCoral', (1.0, 0.4, 0.34), roughness=0.12, coat=0.6,
                                    emission=(1.0, 0.32, 0.28), emission_strength=2.2, transmission=0.2),
        'tape_glow': make_material('TapeGlow', (1.0, 0.8, 0.4), roughness=0.12,
                                   emission=(1.0, 0.7, 0.28), emission_strength=3.8),
        'halo_glass': make_material('HaloGlass', (0.66, 0.8, 1.0), roughness=0.04, ior=1.45, coat=0.65,
                                    transmission=0.92, volume_absorption=(0.32, 0.42, 0.84), volume_density=0.16),
        'focus_core': make_material('FocusCore', (1.0, 0.82, 0.42), roughness=0.08, coat=0.6,
                                    emission=(1.0, 0.68, 0.26), emission_strength=4.2),
        'fabric_pink': make_material('FabricPink', (0.95, 0.36, 0.62), roughness=0.22, coat=0.4,
                                     transmission=0.44, emission=(1.0, 0.28, 0.55), emission_strength=0.5),
        'fabric_cyan': make_material('FabricCyan', (0.2, 0.68, 1.0), roughness=0.22, coat=0.4,
                                     transmission=0.44, emission=(0.18, 0.72, 1.0), emission_strength=0.5),
        'fabric_gold': make_material('FabricGold', (1.0, 0.74, 0.32), roughness=0.22, coat=0.4,
                                     transmission=0.38, emission=(1.0, 0.66, 0.24), emission_strength=0.55),
        'tag_glass': make_material('TagGlass', (0.78, 0.84, 1.0), roughness=0.04, ior=1.46, coat=0.65,
                                   transmission=0.86, volume_absorption=(0.3, 0.36, 0.72), volume_density=0.18),
        'plaque_glass': make_material('PlaqueGlass', (0.34, 0.4, 0.78), roughness=0.04, ior=1.46, coat=0.65,
                                      transmission=0.88, volume_absorption=(0.24, 0.28, 0.68), volume_density=0.24),
        'label': make_material('LabelInk', (1.0, 0.9, 0.7), roughness=0.2,
                               emission=(1.0, 0.84, 0.54), emission_strength=2.2),
        'mote': make_material('Mote', (1.0, 0.86, 0.52), roughness=0.15,
                              emission=(1.0, 0.74, 0.3), emission_strength=4.5),
    }
    return MATS


# ---------------------------------------------------------------------- model

FORM_PROFILE = [
    (0.04, 0.78), (0.30, 0.82), (0.44, 0.98), (0.52, 1.28), (0.52, 1.46),
    (0.42, 1.68), (0.36, 1.82), (0.40, 1.98), (0.49, 2.18), (0.47, 2.32),
    (0.34, 2.44), (0.16, 2.5), (0.12, 2.58)
]


def build_podium(coll, objs):
    M = MATS
    base = cylinder('Podium', 1.52, 0.22, (0, 0, 0.11), M['podium_glass'], coll, vertices=80, bevel_width=0.045)
    objs.append(base)
    floor = cylinder('PlinthFloor', 1.3, 0.18, (0, 0, 0.3), M['plinth_floor'], coll, vertices=80, bevel_width=0.035)
    objs.append(floor)
    rim = torus('BrassRim', 1.5, 0.048, (0, 0, 0.16), M['brass'], coll, major_segments=96, minor_segments=12)
    objs.append(rim)
    inner = torus('InnerRing', 1.26, 0.024, (0, 0, 0.4), M['brass_dark'], coll, major_segments=88, minor_segments=8)
    objs.append(inner)
    light_ring = torus('LightRing', 1.06, 0.03, (0, 0, 0.405), M['glow_cyan'], coll, major_segments=96, minor_segments=10)
    objs.append(light_ring)
    # little runway ticks on the podium
    for i in range(12):
        a = i * math.pi / 6
        tick = rounded_box(f'Tick_{i}', (0.2, 0.035, 0.02),
                           (math.cos(a) * 1.16, math.sin(a) * 1.16, 0.405), M['brass'], coll,
                           radius=0.012, segments=2, rotation=(0, 0, a))
        objs.append(tick)
    # Spiral measuring tape on podium floor
    pts = []
    for i in range(42):
        a = i * 0.4
        rr = 0.42 + i * 0.015
        pts.append((math.cos(a) * rr, math.sin(a) * rr, 0.41))
    tape = poly_curve('FloorTape', pts, 0.022, M['tape_glow'], coll)
    objs.append(tape)
    # Plaque at front rim
    plaque = rounded_box('Plaque', (1.42, 0.06, 0.3), (0, -1.06, 0.27), M['plaque_glass'], coll,
                         radius=0.07, segments=5, rotation=(math.radians(-16), 0, 0))
    objs.append(plaque)
    label = add_text('PlaqueText', 'ATELIER PRISM', (0, -1.11, 0.275), 0.145, M['label'], coll, 0.007,
                     rotation=(math.radians(74), 0, 0))
    objs.append(label)
    return base


def build_form(coll, objs):
    M = MATS
    # brass stand
    pole = cylinder('StandPole', 0.065, 0.56, (0, 0, 0.67), M['brass'], coll, vertices=32, bevel_width=0.012)
    objs.append(pole)
    stand_base = cylinder('StandBase', 0.26, 0.08, (0, 0, 0.42), M['brass_dark'], coll, vertices=48, bevel_width=0.02)
    objs.append(stand_base)
    collar = torus('StandCollar', 0.13, 0.03, (0, 0, 0.9), M['brass'], coll, major_segments=48, minor_segments=10)
    objs.append(collar)
    # glass dress form (lathe profile)
    form = lathe('GlassForm', FORM_PROFILE, M['form_glass'], coll, segments=56)
    objs.append(form)
    # inner luminous core hint visible through glass
    core = lathe('FormCore', [(0.02, 0.95), (0.14, 1.08), (0.18, 1.38), (0.12, 1.72), (0.06, 1.9)],
                 M['form_core'], coll, segments=36)
    objs.append(core)
    # shoulder caps
    for side, x in (('L', -0.44), ('R', 0.44)):
        cap = sphere(f'Shoulder_{side}', 0.125, (x, 0, 2.36), M['form_core'], coll, segments=22, rings=12,
                     scale=(1.05, 0.9, 0.78))
        objs.append(cap)
    # neck cap + finial
    neck = cylinder('FormNeck', 0.12, 0.18, (0, 0, 2.62), M['form_core'], coll, vertices=36, bevel_width=0.025)
    objs.append(neck)
    finial = sphere('FormFinial', 0.085, (0, 0, 2.77), M['brass'], coll, segments=22, rings=12)
    objs.append(finial)
    # glowing measuring tape spiral around waist
    pts = []
    turns = 2.4
    for i in range(96):
        t = i / 95
        a = t * turns * 2 * math.pi
        z = 1.42 + t * 0.62
        # approximate radius at z through profile interpolation
        rr = 0.5
        for j in range(len(FORM_PROFILE) - 1):
            r0, z0 = FORM_PROFILE[j]
            r1, z1 = FORM_PROFILE[j + 1]
            if z0 <= z <= z1:
                rr = r0 + (r1 - r0) * ((z - z0) / max(1e-6, z1 - z0)) + 0.035
                break
        pts.append((math.cos(a) * rr, math.sin(a) * rr, z))
    tape = poly_curve('WaistTape', pts, 0.026, M['tape_glow'], coll)
    objs.append(tape)
    # chest scanner lens
    lens = sphere('LensCore', 0.12, (0, -0.42, 2.08), M['focus_core'], coll, segments=26, rings=14)
    objs.append(lens)
    lens_ring = torus('LensRing', 0.17, 0.028, (0, -0.38, 2.08), M['brass'], coll,
                      rotation=(math.radians(74), 0, 0), major_segments=56, minor_segments=10)
    objs.append(lens_ring)
    return form


def build_scan_and_halo(coll, objs):
    M = MATS
    # vertical halo behind the form
    halo = torus('HaloRing', 1.04, 0.045, (0, 0.48, 1.64), M['halo_glass'], coll,
                 rotation=(math.radians(90), 0, 0), major_segments=96, minor_segments=12)
    objs.append(halo)
    # horizontal scan rings around torso
    scan = torus('ScanRing', 0.7, 0.03, (0, 0, 1.66), M['glow_cyan'], coll,
                 rotation=(math.radians(9), 0, 0), major_segments=88, minor_segments=10)
    objs.append(scan)
    scan2 = torus('ScanRing2', 0.84, 0.018, (0, 0, 1.3), M['glow_pink'], coll,
                  rotation=(math.radians(-7), 0, math.radians(12)), major_segments=88, minor_segments=8)
    objs.append(scan2)
    # focus gems orbiting the halo
    for i in range(4):
        a = math.radians(90 + i * 90)
        gem = octahedron(f'FocusGem_{i}', 0.09, (math.cos(a) * 1.04, 0.5, 1.64 + math.sin(a) * 1.04),
                         M[['glow_cyan', 'glow_pink', 'glow_gold', 'glow_mint'][i]], coll, height=0.25)
        objs.append(gem)
    core = sphere('FocusCore', 0.12, (0, 0.5, 2.7), M['focus_core'], coll, segments=24, rings=12)
    objs.append(core)
    return halo


def build_swatches_and_tags(coll, objs):
    M = MATS
    # garment rail behind the podium
    rail = cylinder('Rail', 0.035, 2.65, (0, 0.86, 2.86), M['brass'], coll, vertices=24,
                    rotation=(0, math.radians(90), 0), bevel_width=0.008)
    objs.append(rail)
    for side, x in (('L', -1.3), ('R', 1.3)):
        post = cylinder(f'RailPost_{side}', 0.036, 2.85, (x, 0.86, 1.44), M['brass'], coll, vertices=24, bevel_width=0.008)
        objs.append(post)
        foot = sphere(f'RailFoot_{side}', 0.09, (x, 0.86, 0.04), M['brass_dark'], coll, segments=20, rings=10)
        objs.append(foot)
    # hanging fabric swatches from the rail
    swatch_mats = ['fabric_pink', 'fabric_cyan', 'fabric_gold']
    for i, x in enumerate((-0.74, 0.0, 0.74)):
        z = 2.02 + (i % 2) * 0.06
        swatch = rounded_box(f'Swatch_{i}', (0.44, 0.055, 0.74), (x, 0.82, z), M[swatch_mats[i]], coll,
                             radius=0.075, segments=5, rotation=(0, math.radians((i - 1) * 5), math.radians((i - 1) * 4)))
        objs.append(swatch)
        SWATCHES.append(swatch)
        # hook over the rail
        hook_pts = [(x, 0.86, 2.86), (x, 0.83, 2.72), (x, 0.81, 2.52), (x, 0.82, 2.39)]
        hook = poly_curve(f'SwatchHook_{i}', hook_pts, 0.018, M['brass'], coll)
        objs.append(hook)
    # hanging tags on the front / side of podium
    for i, (x, y, z) in enumerate([(-0.72, -0.95, 0.62), (0.72, -0.95, 0.62), (1.0, 0.22, 0.58)]):
        tag = rounded_box(f'Tag_{i}', (0.28, 0.035, 0.19), (x, y, z), M['tag_glass'], coll,
                          radius=0.055, segments=4, rotation=(math.radians(18), 0, math.radians(-8 + i * 8)))
        objs.append(tag)
        TAGS.append(tag)
        hole = torus(f'TagHole_{i}', 0.028, 0.009, (x - 0.09, y - 0.02, z + 0.045), M['brass'], coll,
                     rotation=(math.radians(72), 0, 0), major_segments=24, minor_segments=6)
        objs.append(hole)
    # floating dust motes
    for i in range(14):
        a = i * 2.399
        rr = 0.52 + (i % 5) * 0.3
        x = math.cos(a) * rr
        y = 0.12 + math.sin(a) * rr * 0.58
        z = 0.98 + (i % 7) * 0.24
        mote = sphere(f'DustMote_{i}', 0.022, (x, y, z), M['mote'], coll, segments=10, rings=6)
        objs.append(mote)
        MOTES.append(mote)
    return rail


def build_scene_objects(sc):
    coll = bpy.data.collections.new('AtelierDiorama')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('AtelierRoot', None)
    coll.objects.link(root)
    objs = [root]
    build_podium(coll, objs)
    build_form(coll, objs)
    build_scan_and_halo(coll, objs)
    build_swatches_and_tags(coll, objs)
    parent_all(root, objs)
    return coll, root, objs


# --------------------------------------------------------------------- states

STATE_LOOK = {
    'idle': {
        'scan': (0.08, 0.72, 1.0), 'scan_power': 2.4,
        'pink': (1.0, 0.32, 0.58), 'pink_power': 2.0,
        'tape': (1.0, 0.7, 0.28), 'tape_power': 3.4,
        'focus': (1.0, 0.68, 0.26), 'focus_power': 3.8,
        'halo': (0.32, 0.6, 1.0), 'halo_power': 0.85,
        'form': 0.14, 'exposure': 0.02, 'key': 135, 'fill_cyan': 90, 'fill_violet': 78, 'rim_pink': 118, 'rim_gold': 85,
    },
    'scanning': {
        'scan': (0.05, 0.86, 1.0), 'scan_power': 4.6,
        'pink': (0.35, 0.75, 1.0), 'pink_power': 2.2,
        'tape': (0.3, 0.86, 1.0), 'tape_power': 4.2,
        'focus': (0.28, 0.84, 1.0), 'focus_power': 4.8,
        'halo': (0.3, 0.8, 1.0), 'halo_power': 1.25,
        'form': 0.3, 'exposure': 0.03, 'key': 140, 'fill_cyan': 125, 'fill_violet': 88, 'rim_pink': 105, 'rim_gold': 82,
    },
    'analyzing': {
        'scan': (0.55, 0.4, 1.0), 'scan_power': 4.8,
        'pink': (0.8, 0.42, 1.0), 'pink_power': 2.8,
        'tape': (0.75, 0.48, 1.0), 'tape_power': 3.8,
        'focus': (0.72, 0.42, 1.0), 'focus_power': 5.0,
        'halo': (0.5, 0.4, 1.0), 'halo_power': 1.3,
        'form': 0.34, 'exposure': 0.04, 'key': 142, 'fill_cyan': 105, 'fill_violet': 125, 'rim_pink': 118, 'rim_gold': 84,
    },
    'result': {
        'scan': (1.0, 0.72, 0.3), 'scan_power': 4.2,
        'pink': (1.0, 0.32, 0.58), 'pink_power': 3.4,
        'tape': (1.0, 0.72, 0.3), 'tape_power': 4.8,
        'focus': (1.0, 0.72, 0.28), 'focus_power': 6.0,
        'halo': (1.0, 0.56, 0.32), 'halo_power': 1.5,
        'form': 0.4, 'exposure': 0.07, 'key': 158, 'fill_cyan': 100, 'fill_violet': 84, 'rim_pink': 140, 'rim_gold': 145,
    },
    'error': {
        'scan': (1.0, 0.32, 0.26), 'scan_power': 3.0,
        'pink': (1.0, 0.24, 0.22), 'pink_power': 2.0,
        'tape': (1.0, 0.36, 0.26), 'tape_power': 2.6,
        'focus': (1.0, 0.3, 0.2), 'focus_power': 3.2,
        'halo': (0.9, 0.26, 0.22), 'halo_power': 0.8,
        'form': 0.12, 'exposure': -0.02, 'key': 110, 'fill_cyan': 65, 'fill_violet': 60, 'rim_pink': 70, 'rim_gold': 55,
    },
}


def apply_state(state):
    look = STATE_LOOK.get(state, STATE_LOOK['idle'])
    set_emission(MATS['glow_cyan'], look['scan'], look['scan_power'])
    set_emission(MATS['glow_pink'], look['pink'], look['pink_power'])
    set_emission(MATS['tape_glow'], look['tape'], look['tape_power'])
    set_emission(MATS['focus_core'], look['focus'], look['focus_power'])
    set_emission(MATS['form_glass'], look['halo'], look['form'])
    set_emission(MATS['halo_glass'], look['halo'], look['halo_power'])
    set_emission(MATS['mote'], look['focus'], 4.0)
    for mname in ('fabric_pink', 'fabric_cyan', 'fabric_gold'):
        mat = MATS[mname]
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        col = bsdf.inputs['Emission Color'].default_value[:3] if bsdf else (1, 1, 1)
        set_emission(mat, col, 0.45 + look['exposure'] * 4)
    for key, lk in (('KeyWarm', look['key']), ('FillCyan', look['fill_cyan']), ('FillViolet', look['fill_violet']),
                    ('RimPink', look['rim_pink']), ('RimGold', look['rim_gold'])):
        if key in LIGHTS:
            LIGHTS[key].data.energy = lk
    bpy.context.scene.view_settings.exposure = look['exposure']


# ---------------------------------------------------------------- export/render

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


def set_camera(cam, target, loc, look, lens=55):
    cam.data.lens = lens
    cam.location = loc
    target.location = look


def main():
    sc = reset_scene()
    cam, target = setup_stage(sc)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    backdrop = build_backdrop(studio)
    coll, root, objs = build_scene_objects(sc)
    print('AtelierDiorama objects:', len(objs))

    if OG_ONLY and not QUICK:
        apply_state('result')
        root.rotation_euler = (0, 0, math.radians(-8))
        set_camera(cam, target, (0, -10.0, 3.35), (0, 0, 1.42), 56)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    if ONLY in ('all', 'glb') or QUICK:
        apply_state('idle')
        export_glb(root, os.path.join(MODELS_DIR, 'fashion-prism.glb'))

    if wanted('hero'):
        apply_state('result')
        root.rotation_euler = (0, 0, math.radians(-10))
        set_camera(cam, target, (0, -9.9, 3.25), (0, 0, 1.4), 58)
        render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    if wanted('og'):
        apply_state('result')
        root.rotation_euler = (0, 0, math.radians(-8))
        set_camera(cam, target, (0, -10.0, 3.35), (0, 0, 1.42), 56)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)

    if wanted('icon-source'):
        apply_state('idle')
        root.rotation_euler = (0, 0, math.radians(-10))
        set_camera(cam, target, (0, -10.4, 3.3), (0, 0, 1.42), 54)
        png_icon = os.path.join(PNG_DIR, 'icon-source.png')
        render_png(sc, png_icon, 900, 720, transparent=True, backdrop=backdrop)
        shutil.copyfile(png_icon, os.path.join(ASSETS_DIR, 'icon-source.png'))

    if wanted('states'):
        for state in ('idle', 'scanning', 'analyzing', 'result', 'error'):
            apply_state(state)
            if state == 'scanning':
                root.rotation_euler = (0, 0, math.radians(12))
                set_camera(cam, target, (0, -9.4, 3.15), (0, 0, 1.38), 58)
            elif state == 'analyzing':
                root.rotation_euler = (0, 0, math.radians(-16))
                set_camera(cam, target, (0, -9.1, 3.1), (0, 0, 1.36), 58)
            elif state == 'result':
                root.rotation_euler = (0, 0, math.radians(5))
                set_camera(cam, target, (0, -9.5, 3.2), (0, 0, 1.42), 56)
            elif state == 'error':
                root.rotation_euler = (0, 0, math.radians(-8))
                set_camera(cam, target, (0, -9.8, 3.2), (0, 0, 1.38), 57)
            else:
                root.rotation_euler = (0, 0, math.radians(-10))
                set_camera(cam, target, (0, -9.9, 3.25), (0, 0, 1.4), 57)
            png = os.path.join(PNG_DIR, f'state-{state}.png')
            render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    if wanted('details'):
        apply_state('idle')
        root.rotation_euler = (0, 0, 0)
        details = [
            ('form', (0.2, -4.8, 2.2), (0.0, -0.1, 1.72), 78),
            ('swatches', (0.6, -4.6, 2.55), (0.0, 0.76, 2.16), 74),
            ('focus', (1.5, -4.6, 2.6), (0.0, 0.1, 2.1), 76),
        ]
        for name, loc, look, lens in details:
            set_camera(cam, target, loc, look, lens)
            png = os.path.join(PNG_DIR, f'detail-{name}.png')
            render_png(sc, png, DETAIL_SIZE, DETAIL_SIZE, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(ASSETS_DIR, f'detail-{name}.webp'), quality=82, alpha=True)
        set_camera(cam, target, (0, -9.9, 3.25), (0, 0, 1.4), 57)

    if wanted('frames'):
        sc.cycles.samples = 8 if QUICK else 12
        sc.cycles.max_bounces = 7
        sc.cycles.transmission_bounces = 7
        apply_state('idle')
        for i in FRAMES:
            root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
            png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
            render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
            convert_webp(png, os.path.join(TURNTABLE_DIR, f'fashion-{i:02d}.webp'), quality=78, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written (only=' + ONLY + ')')


if __name__ == '__main__':
    main()
