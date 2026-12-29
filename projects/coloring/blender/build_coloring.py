"""Coloring Studio — liquid-glass art tools, procedural scene for Blender 5.3 (headless).

Usage:
  blender -b -P projects/coloring/blender/build_coloring.py
  blender -b -P projects/coloring/blender/build_coloring.py -- --quick
  blender -b -P projects/coloring/blender/build_coloring.py -- --og-only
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
OG_ONLY = '--og-only' in sys.argv
FRAME_COUNT = 24

if QUICK:
    BASE = os.path.join(tempfile.gettempdir(), 'coloring-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'blender')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(BASE, 'png')
    SAMPLES = 8
    FRAME_W, FRAME_H = 240, 300
    HERO_W, HERO_H = 400, 500
    OG_W, OG_H = 600, 315
    STATE_W, STATE_H = 300, 375
    FRAMES = [0, 6, 12, 18]
else:
    MODELS_DIR = os.path.join(PROJECT, 'models3d')
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'blender')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'coloring-blender-png')
    SAMPLES = 24
    FRAME_W, FRAME_H = 420, 525
    HERO_W, HERO_H = 900, 1125
    OG_W, OG_H = 1200, 630
    STATE_W, STATE_H = 600, 750
    FRAMES = list(range(FRAME_COUNT))

for folder in (MODELS_DIR, ASSETS_DIR, TURNTABLE_DIR, PNG_DIR):
    os.makedirs(folder, exist_ok=True)


# --------------------------------------------------------------------- helpers

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = SAMPLES
    sc.cycles.use_denoising = True
    sc.cycles.use_adaptive_sampling = True
    sc.cycles.adaptive_threshold = 0.05 if QUICK else 0.03
    sc.cycles.max_bounces = 10
    sc.cycles.transmission_bounces = 10
    sc.cycles.glossy_bounces = 6
    sc.cycles.diffuse_bounces = 3
    sc.cycles.transparent_max_bounces = 12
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


def set_emission(mat, color, strength):
    bsdf = mat.node_tree.nodes.get('Principled BSDF')
    if 'Base Color' in bsdf.inputs:
        bsdf.inputs['Base Color'].default_value = (*color, 1.0)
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


def cylinder(name, radius, depth, loc, mat, coll, vertices=40, rotation=(0, 0, 0), bevel_width=0.0):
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


def sphere(name, radius, loc, mat, coll, segments=36, rings=18, scale=None):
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


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=64, minor_segments=14):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_segments,
                                     minor_segments=minor_segments, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 60)
    return obj


def cone(name, radius, depth, loc, mat, coll, rotation=(0, 0, 0), vertices=32, radius2=0.0, bevel_width=0.0):
    bpy.ops.mesh.primitive_cone_add(vertices=vertices, radius1=radius, radius2=radius2, depth=depth, location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    if bevel_width > 0:
        bevel(obj, bevel_width, 2)
    smooth(obj, 45)
    return obj


def add_text(name, body, loc, size, mat, coll, extrude=0.015, rotation=(math.radians(90), 0, 0)):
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
    obj.select_set(False)
    return obj


def axis_point(center, angle_y, z_offset, x_offset=0.0, y_offset=0.0):
    c = math.cos(angle_y)
    s = math.sin(angle_y)
    return (
        center[0] + x_offset * c + z_offset * s,
        center[1] + y_offset,
        center[2] - x_offset * s + z_offset * c,
    )


def parent_all(root, objects):
    for obj in objects:
        if obj is not root:
            obj.parent = root


# --------------------------------------------------------------------- stage

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 82
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -8.6, 0.35)
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, -0.05)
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

    area('Key', (-3.4, -5.4, 5.2), 175, 4.0, (1.0, 0.95, 0.9))
    area('FillCyan', (4.4, -3.4, 2.6), 120, 3.4, (0.16, 0.76, 1.0))
    area('FillViolet', (-4.6, -2.6, 0.4), 95, 3.0, (0.56, 0.3, 1.0))
    area('RimPink', (2.6, 1.4, 4.0), 135, 2.8, (1.0, 0.26, 0.58))
    area('RimAmber', (-3.0, 1.3, 0.8), 105, 2.4, (1.0, 0.62, 0.2))
    area('FrontSoft', (0, -6.2, 2.0), 35, 4.6, (1.0, 0.97, 0.95))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.018, 0.012, 0.065, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    sc.world = world
    return cam, target


def build_backdrop(coll):
    m = bpy.data.materials.new('BackdropGradient')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.006, 0.006, 0.03, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.0
        e0.color = (0.003, 0.004, 0.028, 1.0)
        e1 = ramp.color_ramp.elements.new(0.35)
        e1.color = (0.015, 0.008, 0.095, 1.0)
        e2 = ramp.color_ramp.elements.new(0.7)
        e2.color = (0.075, 0.012, 0.16, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.008, 0.08, 0.15, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.28
        side = nodes.new('ShaderNodeValToRGB')
        side.color_ramp.elements[0].position = 0.05
        side.color_ramp.elements[0].color = (0.085, 0.005, 0.07, 1.0)
        side.color_ramp.elements[1].position = 0.95
        side.color_ramp.elements[1].color = (0.0, 0.05, 0.09, 1.0)
        links.new(sep.outputs['X'], side.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(side.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.68
    bpy.ops.mesh.primitive_plane_add(size=16, location=(0, 2.8, 0.0), rotation=(math.radians(90), 0, 0))
    plane = bpy.context.active_object
    plane.name = 'StudioBackdrop'
    plane.data.materials.append(m)
    move_to(plane, coll)
    return plane


# ------------------------------------------------------------------ materials

MATS = {}
PAINT_KEYS = ['cyan', 'coral', 'amber', 'mint', 'violet', 'magenta', 'lime', 'sky']


def create_materials():
    global MATS
    MATS = {
        'glass': make_material('PaletteGlass', (0.66, 0.86, 1.0), roughness=0.025, ior=1.46, coat=0.55,
                               coat_roughness=0.02, transmission=0.97,
                               volume_absorption=(0.24, 0.55, 0.98), volume_density=0.14),
        'opal': make_material('PaletteOpal', (0.97, 0.98, 1.0), roughness=0.16, ior=1.44, coat=0.4,
                              transmission=0.55, volume_absorption=(0.62, 0.68, 0.98), volume_density=0.12),
        'glass_handle': make_material('BrushGlass', (0.72, 0.85, 1.0), roughness=0.035, ior=1.45, coat=0.45,
                                      transmission=0.92, volume_absorption=(0.42, 0.3, 0.98), volume_density=0.28),
        'glass_amber': make_material('PencilAmber', (1.0, 0.72, 0.3), roughness=0.16, coat=0.5,
                                      emission=(1.0, 0.52, 0.16), emission_strength=0.55),
        'metal_gold': make_material('MetalGold', (0.95, 0.68, 0.28), metallic=1.0, roughness=0.18, coat=0.3),
        'metal_dark': make_material('MetalDark', (0.08, 0.09, 0.16), metallic=0.9, roughness=0.24, coat=0.3),
        'wood': make_material('PencilWood', (0.86, 0.7, 0.48), roughness=0.55),
        'graphite': make_material('Graphite', (0.035, 0.035, 0.045), metallic=0.25, roughness=0.32),
        'eraser': make_material('Eraser', (1.0, 0.42, 0.55), roughness=0.42, coat=0.25,
                                emission=(1.0, 0.3, 0.42), emission_strength=0.25),
        'label': make_material('LabelLight', (0.88, 0.96, 1.0), roughness=0.24,
                               emission=(0.48, 0.9, 1.0), emission_strength=1.15),
        'ring': make_material('ColorRing', (0.45, 0.78, 1.0), roughness=0.12, metallic=0.1, coat=0.6,
                              emission=(0.35, 0.85, 1.0), emission_strength=2.2),
        'tile_violet': make_material('TileViolet', (0.58, 0.42, 1.0), roughness=0.05, ior=1.45,
                                     transmission=0.82, coat=0.5, volume_absorption=(0.42, 0.28, 0.95), volume_density=0.4,
                                     emission=(0.42, 0.28, 0.95), emission_strength=0.35),
        'tile_coral': make_material('TileCoral', (1.0, 0.4, 0.52), roughness=0.06, ior=1.45,
                                    transmission=0.8, coat=0.5, volume_absorption=(1.0, 0.2, 0.35), volume_density=0.4,
                                    emission=(1.0, 0.2, 0.35), emission_strength=0.35),
        'tile_mint': make_material('TileMint', (0.32, 0.95, 0.7), roughness=0.06, ior=1.45,
                                   transmission=0.82, coat=0.5, volume_absorption=(0.2, 0.9, 0.6), volume_density=0.35,
                                   emission=(0.2, 0.9, 0.6), emission_strength=0.35),
        'jar_water': make_material('JarWater', (0.14, 0.72, 0.98), roughness=0.08, ior=1.33,
                                   transmission=0.86, coat=0.3, volume_absorption=(0.1, 0.55, 0.95), volume_density=0.55,
                                   emission=(0.1, 0.55, 0.95), emission_strength=0.35),
    }
    palette = {
        'cyan': ((0.02, 0.68, 0.92), (0.04, 0.72, 1.0)),
        'coral': ((0.96, 0.16, 0.32), (1.0, 0.2, 0.36)),
        'amber': ((1.0, 0.56, 0.06), (1.0, 0.54, 0.1)),
        'mint': ((0.1, 0.84, 0.5), (0.12, 0.88, 0.52)),
        'violet': ((0.4, 0.2, 0.94), (0.44, 0.24, 1.0)),
        'magenta': ((0.86, 0.08, 0.62), (0.92, 0.12, 0.68)),
        'lime': ((0.44, 0.82, 0.1), (0.46, 0.86, 0.12)),
        'sky': ((0.16, 0.38, 0.98), (0.18, 0.42, 1.0)),
    }
    for key in PAINT_KEYS:
        base, em = palette[key]
        MATS['paint_' + key] = make_material('Paint_' + key, base, roughness=0.12, coat=0.8,
                                             coat_roughness=0.02, ior=1.48,
                                             emission=em, emission_strength=0.3)
    return MATS


# ---------------------------------------------------------------------- model

def build_scene_objects(sc):
    coll = bpy.data.collections.new('ColorStudio')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('ColorStudioRoot', None)
    coll.objects.link(root)
    M = MATS
    objs = []
    paint_objs = []

    # Main glass palette tray facing the camera, with an opal inner panel.
    palette = rounded_box('PaletteTray', (2.02, 0.13, 1.42), (-0.04, 0.0, 0.04), M['glass'], coll,
                          radius=0.19, segments=9)
    objs.append(palette)
    panel = rounded_box('PalettePanel', (1.76, 0.035, 1.16), (-0.04, -0.078, 0.04), M['opal'], coll,
                        radius=0.12, segments=6)
    objs.append(panel)

    # Glossy paint pools on the palette.
    blob_specs = [
        ('cyan', -0.68, 0.36, 0.17), ('coral', -0.22, 0.40, 0.18),
        ('amber', 0.25, 0.38, 0.17), ('mint', 0.68, 0.33, 0.16),
        ('violet', -0.55, 0.06, 0.17), ('magenta', -0.07, 0.08, 0.18),
        ('lime', 0.42, 0.03, 0.16), ('sky', 0.72, -0.08, 0.13),
    ]
    for i, (key, x, z, r) in enumerate(blob_specs):
        blob = sphere(f'PaintBlob_{key}', r, (x, -0.145, z), M['paint_' + key], coll,
                      segments=40, rings=20, scale=(1.0, 0.30, 1.0))
        objs.append(blob)
        paint_objs.append(blob)
        # Wet highlight droplet.
        hi = sphere(f'PaintDrop_{i}', r * 0.17, (x - r * 0.28, -0.195, z + r * 0.24),
                    M['glass'], coll, segments=18, rings=9, scale=(1.0, 0.5, 1.0))
        objs.append(hi)
    # Tiny splashes near the palette.
    for i, (x, z, r, key) in enumerate([
        (-0.8, -0.24, 0.055, 'amber'), (-0.02, -0.24, 0.045, 'cyan'),
        (0.48, -0.3, 0.05, 'coral'), (-0.62, -0.4, 0.04, 'mint'),
    ]):
        drop = sphere(f'PaintSplash_{i}', r, (x, -0.135, z), M['paint_' + key], coll,
                      segments=20, rings=10, scale=(1.0, 0.34, 1.0))
        objs.append(drop)

    label = add_text('PaletteLabel', 'COLOR STUDIO', (-0.04, -0.118, -0.4), 0.115, M['label'], coll, 0.01)
    objs.append(label)

    # Paint jar at the right bottom with glass rim, glowing water and a brush.
    jar_x, jar_z = 1.08, -0.46
    jar = cylinder('PaintJar', 0.23, 0.46, (jar_x, -0.16, jar_z), M['glass'], coll,
                   vertices=48, bevel_width=0.03)
    objs.append(jar)
    water = cylinder('JarWater', 0.175, 0.3, (jar_x, -0.16, jar_z - 0.06), M['jar_water'], coll,
                     vertices=40)
    objs.append(water)
    rim = torus('JarRim', 0.23, 0.026, (jar_x, -0.16, jar_z + 0.23), M['metal_gold'], coll,
                major_segments=56, minor_segments=10)
    objs.append(rim)

    # Brush standing in the jar (handle pointing up and slightly right).
    brush_center = (jar_x + 0.08, -0.17, 0.16)
    brush_angle = math.radians(13)
    handle = cylinder('JarBrushHandle', 0.052, 0.92, axis_point(brush_center, brush_angle, 0.08),
                      M['glass_handle'], coll, vertices=32, rotation=(0, brush_angle, 0), bevel_width=0.012)
    objs.append(handle)
    ferrule = cylinder('JarBrushFerrule', 0.058, 0.15, axis_point(brush_center, brush_angle, -0.35),
                       M['metal_gold'], coll, vertices=36, rotation=(0, brush_angle, 0), bevel_width=0.012)
    objs.append(ferrule)
    bristles = cone('JarBrushBristles', 0.075, 0.22, axis_point(brush_center, brush_angle, -0.53),
                    M['paint_cyan'], coll, vertices=32, radius2=0.035,
                    rotation=(0, brush_angle, 0))
    objs.append(bristles)
    cap = sphere('JarBrushCap', 0.06, axis_point(brush_center, brush_angle, 0.55),
                 M['metal_gold'], coll, segments=24, rings=12)
    objs.append(cap)

    # Flat paintbrush lying across the bottom-left foreground.
    flat_center = (-0.32, -0.38, -0.78)
    flat_angle = math.radians(-78)
    flat_handle = cylinder('FlatBrushHandle', 0.06, 0.66, axis_point(flat_center, flat_angle, 0.34),
                           M['glass_handle'], coll, vertices=32, rotation=(0, flat_angle, 0), bevel_width=0.015)
    objs.append(flat_handle)
    flat_cap = sphere('FlatBrushCap', 0.066, axis_point(flat_center, flat_angle, 0.67),
                      M['metal_gold'], coll, segments=24, rings=12)
    objs.append(flat_cap)
    flat_ferrule = cylinder('FlatBrushFerrule', 0.067, 0.17, axis_point(flat_center, flat_angle, -0.07),
                            M['metal_gold'], coll, vertices=36, rotation=(0, flat_angle, 0), bevel_width=0.015)
    objs.append(flat_ferrule)
    flat_bristles = cone('FlatBrushBristles', 0.09, 0.30, axis_point(flat_center, flat_angle, -0.3),
                         M['paint_coral'], coll, vertices=36, radius2=0.045,
                         rotation=(0, flat_angle, 0))
    objs.append(flat_bristles)

    # Pencil floating at the top-left.
    pencil_center = (-0.82, -0.34, 1.02)
    pencil_angle = math.radians(-68)
    p_body = cylinder('PencilBody', 0.056, 0.72, axis_point(pencil_center, pencil_angle, 0.02),
                      M['glass_amber'], coll, vertices=36, rotation=(0, pencil_angle, 0), bevel_width=0.01)
    objs.append(p_body)
    p_band = cylinder('PencilBand', 0.063, 0.08, axis_point(pencil_center, pencil_angle, 0.39),
                      M['metal_gold'], coll, vertices=32, rotation=(0, pencil_angle, 0), bevel_width=0.008)
    objs.append(p_band)
    p_eraser = cylinder('PencilEraser', 0.058, 0.12, axis_point(pencil_center, pencil_angle, 0.48),
                        M['eraser'], coll, vertices=32, rotation=(0, pencil_angle, 0), bevel_width=0.015)
    objs.append(p_eraser)
    p_wood = cone('PencilWood', 0.056, 0.16, axis_point(pencil_center, pencil_angle, -0.41),
                  M['wood'], coll, vertices=32, radius2=0.012,
                  rotation=(0, pencil_angle + math.pi, 0))
    objs.append(p_wood)
    p_tip = sphere('PencilGraphite', 0.026, axis_point(pencil_center, pencil_angle, -0.485),
                   M['graphite'], coll, segments=18, rings=9)
    objs.append(p_tip)

    # Floating rainbow color ring at top-right.
    ring_center = (0.93, 0.1, 0.93)
    ring = torus('ColorRing', 0.25, 0.04, ring_center, M['ring'], coll,
                 rotation=(math.radians(90), 0, 0), major_segments=64, minor_segments=14)
    objs.append(ring)
    ring_colors = ['paint_cyan', 'paint_mint', 'paint_lime', 'paint_amber',
                   'paint_coral', 'paint_magenta', 'paint_violet', 'paint_sky']
    for i, mat_key in enumerate(ring_colors):
        a = 2 * math.pi * i / len(ring_colors)
        bead = sphere(f'RingBead_{i}', 0.073,
                      (ring_center[0] + math.cos(a) * 0.25, ring_center[1] - 0.075, ring_center[2] + math.sin(a) * 0.25),
                      M[mat_key], coll, segments=24, rings=12)
        objs.append(bead)

    # Floating glass swatch tiles for depth.
    tiles = [
        ('SwatchMint', (-1.18, -0.3, 0.52), M['tile_mint'], 0.24, 0.22),
        ('SwatchCoral', (1.25, -0.3, -0.8), M['tile_coral'], 0.22, -0.2),
        ('SwatchViolet', (-1.12, -0.28, -0.52), M['tile_violet'], 0.2, 0.16),
    ]
    for name, loc, mat, size, rot in tiles:
        tile = rounded_box(name, (size, 0.12, size), loc, mat, coll, radius=0.07, segments=5,
                           rotation=(0, rot, 0))
        objs.append(tile)
        gem = sphere(name + 'Gem', size * 0.22, (loc[0], loc[1] - 0.075, loc[2]),
                     M['glass'], coll, segments=20, rings=10, scale=(1.0, 0.4, 1.0))
        objs.append(gem)

    # Floating paint droplets around the scene.
    drops = [
        ((-1.26, -0.4, 0.86), 0.068, 'paint_coral'),
        ((-0.6, -0.4, 0.84), 0.045, 'paint_cyan'),
        ((0.42, -0.44, -0.93), 0.06, 'paint_amber'),
        ((0.14, -0.44, -0.98), 0.04, 'paint_magenta'),
        ((1.32, -0.36, -0.34), 0.05, 'paint_violet'),
        ((1.3, -0.32, 0.38), 0.045, 'paint_mint'),
        ((-1.35, -0.34, 0.08), 0.042, 'paint_lime'),
    ]
    for i, (loc, r, key) in enumerate(drops):
        drop = sphere(f'FloatingDrop_{i}', r, loc, M[key], coll, segments=24, rings=12)
        objs.append(drop)

    parent_all(root, objs)
    return coll, root, objs, {'ring': ring, 'label': label, 'paint_objs': paint_objs}


# --------------------------------------------------------------------- states

def apply_state(state):
    M = MATS
    palette = {
        'idle': ((0.28, 0.82, 1.0), (0.62, 0.36, 1.0), 2.0, 0.3),
        'active': ((1.0, 0.32, 0.52), (1.0, 0.62, 0.18), 4.0, 0.75),
        'saved': ((0.26, 1.0, 0.68), (0.22, 0.8, 1.0), 2.8, 0.45),
        'error': ((1.0, 0.5, 0.22), (1.0, 0.28, 0.38), 3.4, 0.4),
    }
    primary, secondary, ring_power, paint_power = palette.get(state, palette['idle'])
    set_emission(M['ring'], primary, ring_power)
    set_emission(M['label'], primary if state != 'error' else secondary, 1.2 if state != 'active' else 1.8)
    for key in PAINT_KEYS:
        mat = M['paint_' + key]
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        base = bsdf.inputs['Base Color'].default_value
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = paint_power
        # Keep base color, nudge emission colour toward primary on active state.
        if state == 'active' and 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = (
                base[0] * 0.7 + primary[0] * 0.3,
                base[1] * 0.7 + primary[1] * 0.3,
                base[2] * 0.7 + primary[2] * 0.3,
                1.0,
            )
        elif state == 'error' and 'Emission Color' in bsdf.inputs:
            bsdf.inputs['Emission Color'].default_value = (secondary[0], secondary[1], secondary[2], 1.0)
        else:
            bsdf.inputs['Emission Color'].default_value = (base[0], base[1], base[2], 1.0)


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


def main():
    sc = reset_scene()
    cam, target = setup_stage(sc)
    create_materials()
    studio = bpy.data.collections.new('Studio')
    sc.collection.children.link(studio)
    backdrop = build_backdrop(studio)
    coll, root, objs, refs = build_scene_objects(sc)
    print('ColorStudio objects:', len(objs))
    apply_state('idle')

    if OG_ONLY:
        root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
        old_lens = cam.data.lens
        cam.data.lens = 50
        cam.location = (0, -8.4, 0.3)
        target.location = (0, 0, 0)
        render_png(sc, os.path.join(PNG_DIR, 'og.png'), 1200, 630, transparent=False, backdrop=backdrop)
        convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    export_glb(root, os.path.join(MODELS_DIR, 'coloring-studio.glb'))

    # Hero.
    root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
    render_png(sc, os.path.join(PNG_DIR, 'hero.png'), HERO_W, HERO_H, transparent=False, backdrop=backdrop)
    convert_webp(os.path.join(PNG_DIR, 'hero.png'), os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    # OG.
    root.rotation_euler = (math.radians(-4), math.radians(4), math.radians(-8))
    old_lens = cam.data.lens
    cam.data.lens = 50
    cam.location = (0, -8.4, 0.3)
    target.location = (0, 0, 0)
    render_png(sc, os.path.join(PNG_DIR, 'og.png'), OG_W, OG_H, transparent=False, backdrop=backdrop)
    convert_webp(os.path.join(PNG_DIR, 'og.png'), os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
    cam.data.lens = old_lens
    cam.location = (0, -8.6, 0.35)
    target.location = (0, 0, -0.05)

    # State stills (transparent).
    for state in ('idle', 'active', 'saved', 'error'):
        apply_state(state)
        root.rotation_euler = (math.radians(-5), math.radians(5), math.radians(-10))
        png = os.path.join(PNG_DIR, f'state-{state}.png')
        render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    # Turntable frames (idle, transparent).
    apply_state('idle')
    for i in FRAMES:
        root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
        png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
        render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(TURNTABLE_DIR, f'colorstudio-{i:02d}.webp'), quality=80, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written')


main()
