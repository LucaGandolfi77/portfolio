"""Walkie Talkie — procedural liquid-glass handheld radio for Blender 5.3 (headless).

Usage:
  blender -b -P projects/walkietalkie/blender/build_walkie.py
  blender -b -P projects/walkietalkie/blender/build_walkie.py -- --quick

Normal run writes:
  models3d/walkietalkie.glb
  assets/walkie/hero.webp
  assets/walkie/og.webp
  assets/walkie/state-{listening,tx,rx}.webp
  assets/walkie/turntable/walkie-00.webp .. walkie-23.webp

With --quick only a small preview is written to the system temp directory.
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
    BASE = os.path.join(tempfile.gettempdir(), 'walkie-blender-preview')
    MODELS_DIR = os.path.join(BASE, 'models3d')
    ASSETS_DIR = os.path.join(BASE, 'walkie')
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
    ASSETS_DIR = os.path.join(PROJECT, 'assets', 'walkie')
    TURNTABLE_DIR = os.path.join(ASSETS_DIR, 'turntable')
    PNG_DIR = os.path.join(tempfile.gettempdir(), 'walkie-blender-png')
    SAMPLES = 32
    FRAME_W, FRAME_H = 480, 600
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
    sc.cycles.adaptive_threshold = 0.04 if QUICK else 0.025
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
    sc.view_settings.exposure = -0.1
    return sc


def make_material(name, color, metallic=0.0, roughness=0.4, coat=0.0, coat_roughness=0.03,
                  transmission=0.0, ior=1.45, emission=None, emission_strength=0.0,
                  alpha=1.0, volume_absorption=None, volume_density=0.0):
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
    if alpha < 1.0:
        inputs['Alpha'].default_value = alpha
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
    if angle is not None:
        mod.limit_method = 'ANGLE'
        mod.angle_limit = math.radians(angle)
    else:
        mod.limit_method = 'NONE'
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


def cylinder(name, radius, depth, loc, mat, coll, vertices=48, rotation=(0, 0, 0),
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


def torus(name, major, minor, loc, mat, coll, rotation=(0, 0, 0), major_segments=48, minor_segments=12):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor,
                                     major_segments=major_segments, minor_segments=minor_segments,
                                     location=loc, rotation=rotation)
    obj = bpy.context.active_object
    obj.name = name
    if mat:
        obj.data.materials.append(mat)
    move_to(obj, coll)
    smooth(obj, 60)
    return obj


def parent_all(root, objects):
    for obj in objects:
        if obj is not root:
            obj.parent = root


# --------------------------------------------------------------------- stage

def setup_stage(sc):
    cam_data = bpy.data.cameras.new('Camera')
    cam_data.lens = 86
    cam = bpy.data.objects.new('Camera', cam_data)
    sc.collection.objects.link(cam)
    cam.location = (0, -7.9, 1.72)
    target = bpy.data.objects.new('CamTarget', None)
    sc.collection.objects.link(target)
    target.location = (0, 0, 1.42)
    con = cam.constraints.new('TRACK_TO')
    con.target = target
    con.track_axis = 'TRACK_NEGATIVE_Z'
    con.up_axis = 'UP_Y'
    sc.camera = cam

    def area(name, loc, energy, size, color, target_obj=target):
        ld = bpy.data.lights.new(name, 'AREA')
        ld.energy = energy
        ld.shape = 'DISK'
        ld.size = size
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        sc.collection.objects.link(lo)
        lo.location = loc
        c = lo.constraints.new('TRACK_TO')
        c.target = target_obj
        c.track_axis = 'TRACK_NEGATIVE_Z'
        c.up_axis = 'UP_Y'
        return lo

    area('Key', (-3.6, -5.6, 5.6), 175, 4.2, (1.0, 0.97, 0.93))
    area('FillCyan', (4.4, -3.6, 2.4), 95, 3.4, (0.24, 0.76, 1.0))
    area('FillViolet', (-4.6, -2.8, 0.4), 70, 3.0, (0.56, 0.38, 1.0))
    area('RimCyan', (2.7, 1.5, 4.2), 150, 2.8, (0.30, 0.84, 1.0))
    area('RimMagenta', (-3.0, 1.4, 0.9), 105, 2.4, (1.0, 0.24, 0.55))
    area('FrontSoft', (0, -6.4, 2.4), 38, 4.5, (0.94, 0.97, 1.0))

    world = bpy.data.worlds.new('World')
    world.use_nodes = True
    bg = world.node_tree.nodes.get('Background')
    bg.inputs['Color'].default_value = (0.012, 0.02, 0.065, 1.0)
    bg.inputs['Strength'].default_value = 0.55
    sc.world = world
    return cam, target


def build_backdrop(coll):
    """Opaque studio backdrop used for hero/OG/state stills (hidden on turntable frames)."""
    m = bpy.data.materials.new('BackdropGradient')
    m.use_nodes = True
    nodes = m.node_tree.nodes
    links = m.node_tree.links
    bsdf = nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (0.005, 0.01, 0.03, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.5
    if 'Emission Color' in bsdf.inputs:
        tex = nodes.new('ShaderNodeTexCoord')
        sep = nodes.new('ShaderNodeSeparateXYZ')
        ramp = nodes.new('ShaderNodeValToRGB')
        ramp.color_ramp.elements.remove(ramp.color_ramp.elements[1])
        e0 = ramp.color_ramp.elements[0]
        e0.position = 0.02
        e0.color = (0.003, 0.008, 0.03, 1.0)
        e1 = ramp.color_ramp.elements.new(0.42)
        e1.color = (0.02, 0.025, 0.15, 1.0)
        e2 = ramp.color_ramp.elements.new(0.74)
        e2.color = (0.11, 0.03, 0.28, 1.0)
        e3 = ramp.color_ramp.elements.new(1.0)
        e3.color = (0.01, 0.15, 0.26, 1.0)
        links.new(tex.outputs['Generated'], sep.inputs['Vector'])
        links.new(sep.outputs['Y'], ramp.inputs['Fac'])
        # Add a horizontal tint so the backdrop reads as liquid light, not a flat wall.
        mix = nodes.new('ShaderNodeMixRGB')
        mix.blend_type = 'ADD'
        mix.inputs['Fac'].default_value = 0.24
        cyan = nodes.new('ShaderNodeValToRGB')
        cyan.color_ramp.elements[0].position = 0.05
        cyan.color_ramp.elements[0].color = (0.018, 0.005, 0.04, 1.0)
        cyan.color_ramp.elements[1].position = 0.95
        cyan.color_ramp.elements[1].color = (0.0, 0.09, 0.15, 1.0)
        links.new(sep.outputs['X'], cyan.inputs['Fac'])
        links.new(ramp.outputs['Color'], mix.inputs['Color1'])
        links.new(cyan.outputs['Color'], mix.inputs['Color2'])
        links.new(mix.outputs['Color'], bsdf.inputs['Emission Color'])
        bsdf.inputs['Emission Strength'].default_value = 0.6

    bpy.ops.mesh.primitive_plane_add(size=14, location=(0, 2.6, 1.4), rotation=(math.radians(90), 0, 0))
    plane = bpy.context.active_object
    plane.name = 'StudioBackdrop'
    plane.data.materials.append(m)
    move_to(plane, coll)
    return plane


# --------------------------------------------------------------------- materials

MATS = {}


def create_materials():
    global MATS
    MATS = {
        'glass': make_material('GlassShell', (0.68, 0.92, 1.0), roughness=0.03, ior=1.46,
                               coat=0.45, coat_roughness=0.02, transmission=1.0,
                               volume_absorption=(0.30, 0.82, 0.98), volume_density=0.12),
        'glass_light': make_material('GlassLight', (0.80, 0.95, 1.0), roughness=0.045, ior=1.45,
                                     coat=0.4, coat_roughness=0.02, transmission=1.0,
                                     volume_absorption=(0.55, 0.75, 1.0), volume_density=0.08),
        'glass_rose': make_material('GlassRose', (1.0, 0.52, 0.62), roughness=0.07, ior=1.45,
                                    coat=0.5, coat_roughness=0.03, transmission=0.82,
                                    volume_absorption=(1.0, 0.16, 0.32), volume_density=0.45),
        'metal_dark': make_material('MetalDark', (0.09, 0.12, 0.20), metallic=0.9, roughness=0.28, coat=0.25),
        'metal_mid': make_material('MetalMid', (0.34, 0.42, 0.56), metallic=1.0, roughness=0.22, coat=0.2),
        'chassis': make_material('ChassisNavy', (0.03, 0.065, 0.17), metallic=0.55, roughness=0.22, coat=0.7,
                                 emission=(0.02, 0.05, 0.15), emission_strength=0.45),
        'chassis_deep': make_material('ChassisDeep', (0.014, 0.024, 0.07), metallic=0.5, roughness=0.3, coat=0.5),
        'screen': make_material('ScreenGlass', (0.025, 0.075, 0.14), metallic=0.25, roughness=0.12, coat=1.0,
                                transmission=0.28, emission=(0.01, 0.04, 0.08), emission_strength=0.5),
        'copper': make_material('CopperCoil', (0.86, 0.38, 0.16), metallic=1.0, roughness=0.2, coat=0.2),
        'black': make_material('BlackMatte', (0.004, 0.006, 0.012), roughness=0.62),
        'screen_glow': make_material('ScreenGlow', (0.18, 0.92, 1.0), roughness=0.25,
                                     emission=(0.18, 0.92, 1.0), emission_strength=3.2),
        'led': make_material('LedRing', (0.22, 0.95, 1.0), roughness=0.15,
                             emission=(0.22, 0.95, 1.0), emission_strength=3.0),
        'core': make_material('LiquidCore', (0.42, 0.18, 0.95), roughness=0.06, ior=1.42,
                              transmission=0.5, coat=0.6,
                              emission=(0.24, 0.32, 1.0), emission_strength=2.2),
        'core_glow': make_material('CoreGlow', (0.45, 0.8, 1.0), roughness=0.2,
                                   emission=(0.22, 0.66, 1.0), emission_strength=2.6),
        'ptt': make_material('PttCoral', (1.0, 0.10, 0.22), roughness=0.07, ior=1.45,
                             coat=0.6, coat_roughness=0.025, transmission=0.36,
                             emission=(1.0, 0.08, 0.2), emission_strength=0.65),
        'antenna_core': make_material('AntennaCore', (0.25, 0.92, 1.0), roughness=0.2,
                                      emission=(0.25, 0.92, 1.0), emission_strength=3.0),
        'side_glow': make_material('SideGlow', (0.22, 0.9, 1.0), roughness=0.2,
                                   emission=(0.2, 0.9, 1.0), emission_strength=2.4),
    }
    return MATS


# --------------------------------------------------------------------- model

def build_walkie(sc):
    coll = bpy.data.collections.new('WalkieTalkie')
    sc.collection.children.link(coll)
    root = bpy.data.objects.new('WalkieRoot', None)
    coll.objects.link(root)
    M = MATS
    objs = []

    # Clear glass shell: thick squircle slab, the star of the object.
    body = rounded_box('GlassBody', (0.98, 0.44, 1.98), (0, 0, 1.08), M['glass'], coll,
                       radius=0.17, segments=10)
    objs.append(body)

    # Inner opaque radio chassis, leaving a generous clear glass border all around.
    chassis = rounded_box('RadioChassis', (0.60, 0.235, 1.46), (0, 0.02, 1.14), M['chassis'], coll,
                          radius=0.085, segments=5)
    objs.append(chassis)
    backplate = rounded_box('BackPlate', (0.66, 0.045, 1.56), (0, 0.155, 1.13), M['chassis_deep'], coll,
                            radius=0.075, segments=4)
    objs.append(backplate)

    # Display (upper front).
    display_frame = rounded_box('DisplayFrame', (0.58, 0.04, 0.33), (0, -0.118, 1.585), M['chassis_deep'], coll,
                                radius=0.055, segments=4)
    objs.append(display_frame)
    display_glass = rounded_box('DisplayGlass', (0.52, 0.028, 0.27), (0, -0.145, 1.585), M['screen'], coll,
                                radius=0.045, segments=4)
    objs.append(display_glass)

    # Luminous waveform bars inside the display.
    heights = [0.04, 0.075, 0.11, 0.145, 0.09, 0.17, 0.115, 0.07, 0.045]
    for i, h in enumerate(heights):
        x = -0.184 + i * 0.046
        bar = rounded_box(f'DisplayBar_{i:02d}', (0.021, 0.014, h), (x, -0.165, 1.585),
                          M['screen_glow'], coll, radius=0.008, segments=2)
        objs.append(bar)
    # Thin frequency line at the bottom of the display.
    line = rounded_box('DisplayLine', (0.38, 0.012, 0.014), (-0.008, -0.165, 1.495), M['screen_glow'], coll,
                       radius=0.006, segments=2)
    objs.append(line)
    # Tiny status dot in the top-left corner of the display.
    dot = sphere('DisplayDot', 0.017, (-0.21, -0.163, 1.685), M['led'], coll, segments=16, rings=8)
    objs.append(dot)

    # Speaker plate with perforated grille (lower front of chassis).
    speaker_plate = rounded_box('SpeakerPlate', (0.58, 0.04, 0.43), (0, -0.118, 1.14), M['metal_dark'], coll,
                                radius=0.075, segments=4)
    objs.append(speaker_plate)
    for row in range(4):
        z = 0.985 + row * 0.102
        for col in range(7):
            x = -0.213 + col * 0.071
            # Slight honeycomb offset on alternate rows.
            if row % 2 == 1:
                x += 0.010
            hole = cylinder(f'Grille_{row}_{col}', 0.020, 0.018, (x, -0.145, z), M['black'], coll,
                            vertices=20, rotation=(math.radians(90), 0, 0), bevel_width=0.004)
            objs.append(hole)

    # Lower glass chamber: liquid core, copper torus and glowing jewel.
    core_ring = torus('CoreCopperRing', 0.115, 0.017, (0, -0.015, 0.265), M['copper'], coll,
                      rotation=(0, 0, 0), major_segments=48, minor_segments=10)
    objs.append(core_ring)
    core_orb = sphere('LiquidCore', 0.088, (0, -0.015, 0.265), M['core'], coll, segments=32, rings=16,
                      scale=(1.0, 0.72, 1.0))
    objs.append(core_orb)
    core_inner = sphere('LiquidCoreSpark', 0.036, (0, -0.082, 0.265), M['core_glow'], coll, segments=20, rings=10)
    objs.append(core_inner)
    # Glass fins around the core for refraction.
    for side in (-1, 1):
        fin = rounded_box(f'CoreFin_{side}', (0.035, 0.15, 0.15), (side * 0.245, 0.0, 0.265),
                          M['glass_light'], coll, radius=0.03, segments=4)
        objs.append(fin)

    # Thin light guides running through the clear glass borders.
    side_left = rounded_box('SideGlowLeft', (0.026, 0.028, 1.14), (-0.39, -0.13, 1.14),
                            M['side_glow'], coll, radius=0.012, segments=3)
    objs.append(side_left)
    side_right = rounded_box('SideGlowRight', (0.026, 0.028, 0.72), (0.39, -0.13, 1.26),
                             M['side_glow'], coll, radius=0.012, segments=3)
    objs.append(side_right)

    # Top LED ring and glowing orb.
    led_ring = torus('LedRing', 0.072, 0.014, (-0.285, -0.06, 1.94), M['metal_mid'], coll,
                     rotation=(math.radians(90), 0, 0), major_segments=40, minor_segments=10)
    objs.append(led_ring)
    led_orb = sphere('LedOrb', 0.052, (-0.285, -0.06, 1.94), M['led'], coll, segments=24, rings=12)
    objs.append(led_orb)

    # Antenna: metal collar, glass mast, luminous filament, top cap.
    collar = cylinder('AntennaCollar', 0.082, 0.13, (0.29, 0.045, 2.06), M['metal_dark'], coll,
                      vertices=40, bevel_width=0.02)
    objs.append(collar)
    collar_ring = torus('AntennaCollarRing', 0.086, 0.017, (0.29, 0.045, 2.105), M['metal_mid'], coll,
                        rotation=(0, 0, 0), major_segments=40, minor_segments=10)
    objs.append(collar_ring)
    mast = cylinder('AntennaMast', 0.05, 0.74, (0.29, 0.045, 2.47), M['glass_light'], coll,
                    vertices=32, radius_top=0.034, bevel_width=0.006)
    objs.append(mast)
    filament = cylinder('AntennaFilament', 0.017, 0.60, (0.29, 0.045, 2.46), M['antenna_core'], coll,
                        vertices=20, radius_top=0.012, bevel_width=0.004)
    objs.append(filament)
    for i, z in enumerate((2.27, 2.47, 2.67)):
        ring = torus(f'AntennaRing_{i}', 0.049 - i * 0.006, 0.010, (0.29, 0.045, z), M['metal_mid'], coll,
                     major_segments=36, minor_segments=8)
        objs.append(ring)
    tip = sphere('AntennaTip', 0.044, (0.29, 0.045, 2.875), M['antenna_core'], coll, segments=24, rings=12,
                 scale=(1.0, 1.0, 1.15))
    objs.append(tip)

    # Physical PTT bar on the right edge, in liquid coral glass.
    ptt_bezel = rounded_box('PttBezel', (0.075, 0.25, 0.54), (0.468, -0.02, 0.86), M['metal_dark'], coll,
                            radius=0.035, segments=4)
    objs.append(ptt_bezel)
    ptt = rounded_box('PttButton', (0.13, 0.21, 0.47), (0.512, -0.02, 0.86), M['ptt'], coll,
                      radius=0.055, segments=7)
    objs.append(ptt)
    # Little raised grip bars on the PTT.
    for i in range(3):
        grip = rounded_box(f'PttGrip_{i}', (0.012, 0.12, 0.018), (0.585, -0.02, 0.775 + i * 0.055),
                           M['glass_rose'], coll, radius=0.006, segments=2)
        objs.append(grip)

    # Left-side tuning dial.
    dial_base = cylinder('DialBase', 0.105, 0.06, (-0.49, 0.02, 1.32), M['metal_dark'], coll,
                         vertices=36, rotation=(0, math.radians(90), 0), bevel_width=0.015)
    objs.append(dial_base)
    dial = cylinder('DialKnob', 0.078, 0.085, (-0.535, 0.02, 1.32), M['metal_mid'], coll,
                    vertices=36, rotation=(0, math.radians(90), 0), bevel_width=0.02)
    objs.append(dial)
    dial_ring = torus('DialGlowRing', 0.088, 0.010, (-0.49, 0.02, 1.32), M['led'], coll,
                      rotation=(0, math.radians(90), 0), major_segments=40, minor_segments=8)
    objs.append(dial_ring)

    # Bottom lanyard loop.
    loop = torus('LanyardLoop', 0.075, 0.023, (-0.28, 0.0, 0.075), M['metal_mid'], coll,
                 rotation=(math.radians(90), 0, 0), major_segments=36, minor_segments=10)
    objs.append(loop)
    # Small rubber feet.
    for side in (-1, 1):
        foot = cylinder(f'Foot_{side}', 0.06, 0.035, (side * 0.27, 0.0, 0.075), M['black'], coll,
                        vertices=28, bevel_width=0.01)
        objs.append(foot)

    parent_all(root, objs)
    return coll, root, objs


# --------------------------------------------------------------------- states, export, render

def apply_state(state):
    M = MATS
    palette = {
        'listening': ((0.18, 0.92, 1.0), (0.90, 0.55, 1.0)),
        'tx': ((1.0, 0.22, 0.34), (1.0, 0.62, 0.36)),
        'rx': ((0.34, 1.0, 0.68), (0.26, 0.82, 1.0)),
    }
    primary, secondary = palette.get(state, palette['listening'])
    set_emission(M['screen_glow'], primary, 3.2)
    set_emission(M['led'], primary, 3.0)
    set_emission(M['side_glow'], primary, 2.4)
    set_emission(M['core_glow'], secondary, 2.6)
    set_emission(M['antenna_core'], primary, 3.0)
    set_emission(M['core'], (0.42, 0.2, 0.95), 2.2)
    if state == 'tx':
        set_emission(M['ptt'], (1.0, 0.12, 0.25), 2.2)
    else:
        set_emission(M['ptt'], (1.0, 0.10, 0.22), 0.65)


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
            cmd.insert(1, '-alpha_q')
            cmd.insert(2, '90')
        subprocess.run(cmd, check=True)
        print('WEBP', webp_path, os.path.getsize(webp_path), 'bytes')
    else:
        # Fallback: keep the PNG if cwebp is not installed.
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


def main():
    sc = reset_scene()
    cam, target = setup_stage(sc)
    create_materials()
    backdrop_coll = bpy.data.collections.new('Studio')
    sc.collection.children.link(backdrop_coll)
    backdrop = build_backdrop(backdrop_coll)
    coll, root, objs = build_walkie(sc)
    print('Walkie objects:', len(objs))

    apply_state('listening')

    if OG_ONLY:
        root.rotation_euler = (0, 0, math.radians(-14))
        cam.data.lens = 46
        target.location = (0, 0, 1.43)
        cam.location = (0, -7.9, 1.72)
        og_png = os.path.join(PNG_DIR, 'og.png')
        render_png(sc, og_png, 1200, 630, transparent=False, backdrop=backdrop)
        convert_webp(og_png, os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)
        print('DONE og only')
        return

    # Export the reusable GLB model (also in quick mode into the temp folder).
    export_glb(root, os.path.join(MODELS_DIR, 'walkietalkie.glb'))

    # Hero (opaque studio backdrop, slight 3/4 angle).
    root.rotation_euler = (0, 0, math.radians(-16))
    hero_png = os.path.join(PNG_DIR, 'hero.png')
    render_png(sc, hero_png, HERO_W, HERO_H, transparent=False, backdrop=backdrop)
    convert_webp(hero_png, os.path.join(ASSETS_DIR, 'hero.webp'), quality=84, alpha=False)

    # Wide Open Graph render.
    root.rotation_euler = (0, 0, math.radians(-14))
    og_png = os.path.join(PNG_DIR, 'og.png')
    old_lens = cam.data.lens
    cam.data.lens = 46
    target.location = (0, 0, 1.43)
    cam.location = (0, -7.9, 1.72)
    render_png(sc, og_png, OG_W, OG_H, transparent=False, backdrop=backdrop)
    cam.data.lens = old_lens
    cam.location = (0, -7.9, 1.72)
    target.location = (0, 0, 1.42)
    convert_webp(og_png, os.path.join(ASSETS_DIR, 'og.webp'), quality=84, alpha=False)

    # State stills (transparent) for TX/RX feedback over the liquid glass stage.
    for state in ('listening', 'tx', 'rx'):
        apply_state(state)
        root.rotation_euler = (0, 0, math.radians(-16))
        png = os.path.join(PNG_DIR, f'state-{state}.png')
        render_png(sc, png, STATE_W, STATE_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(ASSETS_DIR, f'state-{state}.webp'), quality=84, alpha=True)

    # Turntable frames (transparent) — neutral "listening" state.
    apply_state('listening')
    for i in FRAMES:
        root.rotation_euler = (0, 0, 2 * math.pi * i / FRAME_COUNT)
        png = os.path.join(PNG_DIR, f'frame-{i:02d}.png')
        render_png(sc, png, FRAME_W, FRAME_H, transparent=True, backdrop=backdrop)
        convert_webp(png, os.path.join(TURNTABLE_DIR, f'walkie-{i:02d}.webp'), quality=80, alpha=True)

    print('DONE', 'quick preview in ' + BASE if QUICK else 'assets written')


main()
