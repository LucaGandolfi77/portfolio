"""SELF / NON-SELF — cinematic Blender plates and sprites.

Run from the repository root:

    blender -b -P tools/blender/self_non_self_assets.py -- --scene heartland
    blender -b -P tools/blender/self_non_self_assets.py -- --all --size final

The script is intentionally self-contained: every scene is rebuilt from an
empty file, rendered, and forgotten. It writes WebP files into
projects/self-non-self/public/plates and .../sprites.

The film still draws its characters live in Canvas 2D. These plates are the
painted anatomy underneath: dark matte environments with a single warm source,
so the procedural linework keeps the foreground.
"""

from __future__ import annotations

import argparse
import math
import os
import random
import sys
from mathutils import Vector

import bpy

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
PUBLIC = os.path.join(ROOT, "projects", "self-non-self", "public")
PLATES = os.path.join(PUBLIC, "plates")
SPRITES = os.path.join(PUBLIC, "sprites")

PREVIEW = (540, 960)
FINAL = (1080, 1920)
SPRITE_SIZE = 512

# ---------------------------------------------------------------------------
# helpers


def smooth(ob):
    bpy.ops.object.select_all(action="DESELECT")
    ob.select_set(True)
    bpy.context.view_layer.objects.active = ob
    try:
        bpy.ops.object.shade_smooth()
    except RuntimeError:
        pass


def material(
    name,
    base,
    rough=0.5,
    emit=None,
    strength=0.0,
    metallic=0.0,
    alpha=1.0,
):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
    bsdf.inputs["Base Color"].default_value = (*base, 1.0)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metallic
    if emit is not None:
        bsdf.inputs["Emission Color"].default_value = (*emit, 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.blend_method = "BLEND"
        except Exception:
            pass
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            pass
        m.show_transparent_back = False
    return m


def fresnel_material(name, base, rim, strength=2.0, alpha=1.0):
    """A dark body with a glowing rim, like a cell lit from behind."""
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    tree = m.node_tree
    for node in list(tree.nodes):
        if node.type != "OUTPUT_MATERIAL":
            tree.nodes.remove(node)
    out = next(n for n in tree.nodes if n.type == "OUTPUT_MATERIAL")
    bsdf = tree.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.inputs["Base Color"].default_value = (*base, 1.0)
    bsdf.inputs["Roughness"].default_value = 0.35
    bsdf.inputs["Alpha"].default_value = alpha
    emission = tree.nodes.new("ShaderNodeEmission")
    emission.inputs["Color"].default_value = (*rim, 1.0)
    emission.inputs["Strength"].default_value = strength
    layer = tree.nodes.new("ShaderNodeLayerWeight")
    layer.inputs["Blend"].default_value = 0.35
    ramp = tree.nodes.new("ShaderNodeValToRGB")
    ramp.color_ramp.elements[0].position = 0.0
    ramp.color_ramp.elements[0].color = (0, 0, 0, 1)
    ramp.color_ramp.elements[1].position = 0.75
    ramp.color_ramp.elements[1].color = (1, 1, 1, 1)
    mix = tree.nodes.new("ShaderNodeMixShader")
    tree.links.new(layer.outputs["Fresnel"], ramp.inputs["Fac"])
    tree.links.new(ramp.outputs["Color"], mix.inputs["Fac"])
    tree.links.new(bsdf.outputs["BSDF"], mix.inputs[1])
    tree.links.new(emission.outputs["Emission"], mix.inputs[2])
    tree.links.new(mix.outputs["Shader"], out.inputs["Surface"])
    if alpha < 1.0:
        try:
            m.blend_method = "BLEND"
        except Exception:
            pass
        try:
            m.surface_render_method = "BLENDED"
        except Exception:
            pass
        m.show_transparent_back = False
    return m


def add_ico(loc, radius, mat=None, subdiv=2, scale=None):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=subdiv, radius=radius, location=loc)
    ob = bpy.context.object
    if scale:
        ob.scale = scale
    if mat:
        ob.data.materials.append(mat)
    smooth(ob)
    return ob


def add_uv(loc, radius, mat=None, segments=32, rings=16, scale=None):
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=segments, ring_count=rings, radius=radius, location=loc
    )
    ob = bpy.context.object
    if scale:
        ob.scale = scale
    if mat:
        ob.data.materials.append(mat)
    smooth(ob)
    return ob


def add_curve(name, points, radius, mat=None, radii=None, resolution=16, bevel_resolution=5):
    curve = bpy.data.curves.new(name, "CURVE")
    curve.dimensions = "3D"
    curve.resolution_u = resolution
    curve.bevel_depth = radius
    curve.bevel_resolution = bevel_resolution
    spline = curve.splines.new("BEZIER")
    spline.bezier_points.add(len(points) - 1)
    for i, point in enumerate(points):
        bp = spline.bezier_points[i]
        bp.co = Vector(point)
        bp.handle_left_type = "AUTO"
        bp.handle_right_type = "AUTO"
        if radii:
            bp.radius = radii[i]
    ob = bpy.data.objects.new(name, curve)
    bpy.context.collection.objects.link(ob)
    if mat:
        ob.data.materials.append(mat)
    return ob


def add_cylinder(p1, p2, radius, mat=None, vertices=20, smooth_shading=True):
    p1 = Vector(p1)
    p2 = Vector(p2)
    direction = p2 - p1
    if direction.length < 1e-6:
        return None
    bpy.ops.mesh.primitive_cylinder_add(
        vertices=vertices,
        radius=radius,
        depth=direction.length,
        location=(p1 + p2) / 2,
    )
    ob = bpy.context.object
    ob.rotation_euler = direction.to_track_quat("Z", "Y").to_euler()
    if mat:
        ob.data.materials.append(mat)
    if smooth_shading:
        smooth(ob)
    return ob


def add_torus(loc, major, minor, mat=None, rot=(math.pi / 2, 0, 0), major_seg=48, minor_seg=16):
    bpy.ops.mesh.primitive_torus_add(
        major_radius=major,
        minor_radius=minor,
        major_segments=major_seg,
        minor_segments=minor_seg,
        location=loc,
        rotation=rot,
    )
    ob = bpy.context.object
    if mat:
        ob.data.materials.append(mat)
    smooth(ob)
    return ob


def add_point(loc, energy, color, radius=0.6):
    bpy.ops.object.light_add(type="POINT", location=loc)
    light = bpy.context.object
    light.data.energy = energy
    light.data.color = color
    light.data.shadow_soft_size = radius
    return light


def add_area(loc, energy, color, size=4.0, rot=(0, 0, 0)):
    bpy.ops.object.light_add(type="AREA", location=loc, rotation=rot)
    light = bpy.context.object
    light.data.energy = energy
    light.data.color = color
    light.data.size = size
    return light


def add_spot(loc, energy, color, angle=0.6, rot=(0, 0, 0), blend=0.4):
    bpy.ops.object.light_add(type="SPOT", location=loc, rotation=rot)
    light = bpy.context.object
    light.data.energy = energy
    light.data.color = color
    light.data.spot_size = angle
    light.data.spot_blend = blend
    light.data.shadow_soft_size = 0.4
    return light


def add_camera(loc, look_at, lens, fstop=2.8, focus=None):
    bpy.ops.object.camera_add(location=loc)
    cam = bpy.context.object
    direction = Vector(look_at) - Vector(loc)
    cam.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    cam.data.lens = lens
    cam.data.dof.use_dof = True
    cam.data.dof.focus_distance = focus if focus is not None else direction.length
    cam.data.dof.aperture_fstop = fstop
    bpy.context.scene.camera = cam
    return cam


def add_motes(count, bounds, size_range, mat, seed=1):
    rng = random.Random(seed)
    for _ in range(count):
        x = rng.uniform(*bounds[0])
        y = rng.uniform(*bounds[1])
        z = rng.uniform(*bounds[2])
        add_ico((x, y, z), rng.uniform(*size_range), mat, subdiv=1)


def setup_compositor(scene, strength=0.35, threshold=1.2):
    tree = bpy.data.node_groups.new("Comp", "CompositorNodeTree")
    tree.interface.new_socket("Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    out = tree.nodes.new("NodeGroupOutput")
    out.location = (700, 0)
    rl = tree.nodes.new("CompositorNodeRLayers")
    rl.location = (-500, 0)
    glare = tree.nodes.new("CompositorNodeGlare")
    glare.location = (100, 0)
    glare.inputs["Type"].default_value = "Fog Glow"
    glare.inputs["Quality"].default_value = "High"
    glare.inputs["Threshold"].default_value = threshold
    glare.inputs["Strength"].default_value = strength
    glare.inputs["Size"].default_value = 8
    tree.links.new(rl.outputs["Image"], glare.inputs["Image"])
    tree.links.new(glare.outputs["Image"], out.inputs[0])
    scene.compositing_node_group = tree
    scene.render.use_compositing = True


def setup_world(scene, transparent=False, density=0.014, color=(0.3, 0.015, 0.025)):
    world = bpy.data.worlds.new("World")
    scene.world = world
    world.use_nodes = True
    tree = world.node_tree
    bg = next(n for n in tree.nodes if n.type == "BACKGROUND")
    bg.inputs[0].default_value = (0.002, 0.0008, 0.0015, 1.0)
    bg.inputs[1].default_value = 0.22
    if transparent:
        return
    vol = tree.nodes.new("ShaderNodeVolumeScatter")
    vol.inputs["Color"].default_value = (*color, 1.0)
    vol.inputs["Density"].default_value = density
    vol.inputs["Anisotropy"].default_value = 0.5
    out = next(n for n in tree.nodes if n.type == "OUTPUT_WORLD")
    tree.links.new(vol.outputs[0], out.inputs["Volume"])


def reset(
    width,
    height,
    transparent=False,
    exposure=-1.0,
    samples=64,
    glare_strength=0.35,
    glare_threshold=1.2,
    fog=0.014,
    fog_color=(0.3, 0.015, 0.025),
):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.eevee.taa_render_samples = samples
    scene.eevee.volumetric_samples = 64
    scene.eevee.use_volumetric_shadows = True
    scene.eevee.volumetric_start = 0.1
    scene.eevee.volumetric_end = 100.0
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.exposure = exposure
    scene.view_settings.gamma = 1.0
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.image_settings.quality = 90
    setup_compositor(scene, glare_strength, glare_threshold)
    setup_world(scene, transparent, fog, fog_color)
    return scene


def render(scene, path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print("WROTE", path, os.path.getsize(path) if os.path.exists(path) else -1)


# ---------------------------------------------------------------------------
# shared materials


def palette():
    return {
        "heart": material("Heart", (0.11, 0.003, 0.008), 0.42, (0.6, 0.03, 0.02), 0.3),
        "vein": material("Vein", (0.01, 0.0005, 0.001), 0.3, (1.0, 0.42, 0.12), 2.6),
        "gold": material("Gold", (0.02, 0.005, 0.001), 0.3, (1.0, 0.55, 0.18), 3.0),
        "rose": material("Rose", (0.08, 0.005, 0.008), 0.4, (1.0, 0.3, 0.22), 2.0),
        "teal": material("Teal", (0.005, 0.04, 0.035), 0.4, (0.3, 1.0, 0.75), 2.0),
        "violet": material("Violet", (0.03, 0.01, 0.08), 0.4, (0.55, 0.35, 1.0), 2.0),
        "bone": material("Bone", (0.14, 0.105, 0.075), 0.55, (0.35, 0.26, 0.17), 0.06),
        "bone_dark": material("BoneDark", (0.04, 0.025, 0.018), 0.7, (0.08, 0.05, 0.03), 0.02),
        "tissue": material("Tissue", (0.13, 0.012, 0.014), 0.5, (0.55, 0.03, 0.03), 0.1),
        "tissue_dark": material("TissueDark", (0.025, 0.002, 0.004), 0.7, (0.1, 0.004, 0.006), 0.02),
        "slate": material("Slate", (0.03, 0.035, 0.04), 0.6, (0.08, 0.1, 0.12), 0.02),
        "mote": material("Mote", (0.01, 0.001, 0.001), 0.3, (1.0, 0.55, 0.2), 3.0),
        "cold": material("Cold", (0.01, 0.02, 0.03), 0.3, (0.65, 0.85, 1.0), 4.0),
        "green": material("Green", (0.01, 0.03, 0.012), 0.4, (0.45, 1.0, 0.4), 2.0),
    }


# ---------------------------------------------------------------------------
# scenes


def scene_heartland(width, height):
    """A dark country with one warm heart on the horizon, vessel-trees in front."""
    scene = reset(width, height, exposure=-1.1, glare_strength=0.38, glare_threshold=1.3, fog=0.03)
    p = palette()
    rng = random.Random(41)

    bpy.ops.mesh.primitive_plane_add(size=120, location=(0, 30, -2.5))
    ground = bpy.context.object
    ground.data.materials.append(p["tissue_dark"])
    tex = bpy.data.textures.new("GroundClouds", type="CLOUDS")
    tex.noise_scale = 12.0
    tex.noise_depth = 2
    mod = ground.modifiers.new("Displace", "DISPLACE")
    mod.texture = tex
    mod.strength = 2.2
    mod.mid_level = 0.5

    glow = add_uv((0, 34, 2.5), 4.5, p["gold"], segments=64, rings=32)
    glow.data.materials.clear()
    glow_mat = material("Horizon", (0.01, 0.001, 0.001), 0.3, (1.0, 0.28, 0.07), 5.0)
    glow.data.materials.append(glow_mat)

    for x, y, z, sx, sy, sz in [
        (-18, 28, -2.0, 12, 9, 3.0),
        (18, 30, -1.5, 13, 10, 3.5),
        (0, 45, -2.0, 18, 12, 2.5),
    ]:
        add_ico((x, y, z), 1, p["slate"], subdiv=3, scale=(sx, sy, sz))

    for i in range(5):
        base_x = -7.0 + i * 3.5 + rng.uniform(-0.5, 0.5)
        base_y = 7.0 + rng.uniform(-1.0, 1.0)
        top = Vector(
            (
                base_x + rng.uniform(-1.4, 1.4),
                base_y + rng.uniform(-1.0, 1.0),
                3.5 + rng.random() * 3.5,
            )
        )
        mid = Vector(
            (
                base_x + rng.uniform(-0.6, 0.6),
                base_y + rng.uniform(-0.3, 0.5),
                rng.random() * 1.5,
            )
        )
        add_curve(
            f"Tree{i}",
            [(base_x, base_y, -2.5), mid, top],
            0.14 + rng.random() * 0.1,
            p["tissue_dark"],
            radii=[1.0, 0.7, 0.12],
        )
        for j in range(4):
            branch_end = Vector(
                (
                    top.x + rng.uniform(-2.8, 2.8),
                    top.y + rng.uniform(-1.5, 1.5),
                    top.z + rng.uniform(-0.5, 2.8),
                )
            )
            add_curve(
                f"Tree{i}B{j}",
                [mid, (mid + branch_end) / 2 + Vector((0, 0, 0.7)), branch_end],
                0.045,
                p["tissue_dark"],
                radii=[1.0, 0.6, 0.1],
            )

    add_motes(130, ((-10, 10), (2, 40), (-2, 10)), (0.02, 0.07), p["mote"], seed=5)

    add_point((0, 32, 3.0), 2500, (1.0, 0.3, 0.1), 5.0)
    add_point((0, 10, 2.5), 450, (1.0, 0.4, 0.15), 2.0)
    add_point((-7, 12, 1.0), 220, (0.9, 0.12, 0.18), 2.0)

    add_camera((0, -6.0, -0.8), (0, 24, 1.2), 34, fstop=2.8, focus=20.0)
    render(scene, os.path.join(PLATES, "heartland.webp"))


def scene_capillary(width, height):
    """Inside a vessel: rings, red cells, a vanishing point of light."""
    scene = reset(width, height, exposure=-1.0, glare_strength=0.35, glare_threshold=1.2, fog=0.01)
    p = palette()
    rng = random.Random(13)

    wall = material("CapWall", (0.07, 0.003, 0.006), 0.55, (0.45, 0.02, 0.02), 0.18)
    rim = material("CapRim", (0.01, 0.0005, 0.001), 0.3, (1.0, 0.32, 0.1), 4.0)
    cell = material("CapCell", (0.22, 0.008, 0.015), 0.35, (0.8, 0.06, 0.03), 0.55)

    for i in range(9):
        y = -1.8 + i * 1.5
        r = 1.9 + 0.16 * math.sin(i * 1.7)
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r,
            minor_radius=0.42 + 0.09 * math.sin(i * 0.9),
            major_segments=64,
            minor_segments=24,
            location=(0.12 * math.sin(i * 1.3), y, 0.1 * math.cos(i * 1.1)),
            rotation=(math.pi / 2 + 0.1 * math.sin(i), 0, 0.1 * math.cos(i * 0.7)),
        )
        ob = bpy.context.object
        ob.data.materials.append(wall)
        tex = bpy.data.textures.new(f"CapClouds{i}", type="CLOUDS")
        tex.noise_scale = 0.55
        tex.noise_depth = 2
        mod = ob.modifiers.new("Displace", "DISPLACE")
        mod.texture = tex
        mod.strength = 0.18
        mod.mid_level = 0.5
        add_torus(
            (0.12 * math.sin(i * 1.3), y - 0.05, 0.1 * math.cos(i * 1.1)),
            r - 0.02,
            0.05,
            rim,
            rot=(math.pi / 2 + 0.1 * math.sin(i), 0, 0.1 * math.cos(i * 0.7)),
        )

    for i in range(22):
        x = -1.4 + (i * 0.53) % 2.8
        y = -1.2 + (i * 1.07) % 12
        z = -1.0 + (i * 0.61) % 2.0
        ob = add_uv((x, y, z), 0.3, cell, segments=32, rings=16, scale=(1.0, 0.3, 1.0))
        ob.rotation_euler = (0.3 * math.sin(i), 0.8 * math.cos(i * 1.3), 0.4 * math.sin(i * 0.7))

    add_ico((0, 10.5, 0), 0.55, p["gold"], subdiv=2)
    add_point((0, 10.5, 0), 350, (1.0, 0.5, 0.2), 0.8)
    add_point((-3.0, 1.5, 1.5), 320, (1.0, 0.32, 0.15), 0.8)
    add_point((3.2, 4.0, -0.8), 280, (1.0, 0.18, 0.08), 0.8)
    add_point((0, 6.0, 0.0), 300, (1.0, 0.3, 0.12), 0.8)

    add_camera((0, -5.2, 0.1), (0, 8, 0), 26, fstop=2.8, focus=7.0)
    render(scene, os.path.join(PLATES, "capillary.webp"))


def scene_marrow(width, height):
    """A bone cavern: trabecular lattice and the last gold stem cells."""
    scene = reset(
        width,
        height,
        exposure=-0.8,
        glare_strength=0.34,
        glare_threshold=1.2,
        fog=0.02,
        fog_color=(0.25, 0.06, 0.04),
    )
    p = palette()
    rng = random.Random(29)

    # A warm cavity behind the lattice.
    add_uv((0, 15, 1), 4.0, p["rose"], segments=48, rings=24)
    add_uv((0, 14, 1), 1.6, p["gold"], segments=32, rings=16)

    # Trabecular lattice.
    for i in range(64):
        a = Vector((rng.uniform(-6, 6), rng.uniform(1, 13), rng.uniform(-5, 6)))
        b = Vector((rng.uniform(-6, 6), rng.uniform(1, 13), rng.uniform(-5, 6)))
        if (a - b).length < 1.5:
            continue
        add_cylinder(
            a,
            b,
            rng.uniform(0.06, 0.2),
            p["bone"] if i % 3 else p["bone_dark"],
            vertices=10,
        )

    # Larger framing columns.
    for x in (-5.4, 5.4):
        add_cylinder((x, 0, -5), (x * 0.7, 9, 5), 0.42, p["bone"], vertices=14)

    # Last stem cells, some in small clusters.
    for i in range(46):
        x = rng.uniform(-4.8, 4.8)
        y = rng.uniform(2, 12)
        z = rng.uniform(-3.8, 5.0)
        add_ico((x, y, z), rng.uniform(0.08, 0.22), p["gold"], subdiv=2)
        if i % 5 == 0:
            for k in range(3):
                add_ico(
                    (x + rng.uniform(-0.25, 0.25), y + rng.uniform(-0.2, 0.2), z + rng.uniform(-0.25, 0.25)),
                    rng.uniform(0.04, 0.09),
                    p["gold"],
                    subdiv=1,
                )

    add_point((0, 12, 2), 900, (1.0, 0.4, 0.15), 2.5)
    add_point((-5, 6, 3), 500, (1.0, 0.55, 0.25), 1.8)
    add_point((5, 9, -2), 420, (1.0, 0.25, 0.2), 1.8)
    add_area((0, -2, 3), 350, (1.0, 0.6, 0.4), size=6.0, rot=(1.2, 0, 0))
    add_motes(90, ((-6, 6), (2, 13), (-4, 5)), (0.015, 0.06), p["mote"], seed=9)

    add_camera((0, -7, 0.5), (0, 7, 0.8), 32, fstop=2.8, focus=9.0)
    render(scene, os.path.join(PLATES, "marrow.webp"))


def scene_lymph(width, height):
    """A lymph-node cathedral, arches and hanging lanterns."""
    scene = reset(
        width,
        height,
        exposure=-1.2,
        glare_strength=0.35,
        glare_threshold=1.2,
        fog=0.012,
        fog_color=(0.08, 0.12, 0.11),
    )
    p = palette()
    rng = random.Random(37)

    bpy.ops.mesh.primitive_plane_add(size=40, location=(0, 6, -2.5))
    floor = bpy.context.object
    floor_mat = material("Floor", (0.015, 0.03, 0.028), 0.25, (0.05, 0.1, 0.08), 0.04, 0.2)
    floor.data.materials.append(floor_mat)

    # Receding gothic arches.
    for i in range(5):
        y = 1.5 + i * 2.2
        w = 5.2 - i * 0.25
        h = 7.0 - i * 0.35
        add_curve(
            f"Arch{i}",
            [
                (-w / 2, y, -2.5),
                (-w / 2, y, h * 0.45),
                (0, y, h),
                (w / 2, y, h * 0.45),
                (w / 2, y, -2.5),
            ],
            0.13,
            p["bone"],
            radii=[1.0, 1.0, 0.9, 1.0, 1.0],
        )
        # A second, thinner inner rib.
        add_curve(
            f"ArchRib{i}",
            [
                (-w / 2 + 0.25, y - 0.15, -2.5),
                (-w / 2 + 0.25, y - 0.15, h * 0.45),
                (0, y - 0.15, h - 0.2),
                (w / 2 - 0.25, y - 0.15, h * 0.45),
                (w / 2 - 0.25, y - 0.15, -2.5),
            ],
            0.03,
            p["gold"],
            radii=[1.0, 1.0, 0.7, 1.0, 1.0],
        )

    # Hanging lanterns.
    for i in range(16):
        x = rng.uniform(-2.4, 2.4)
        y = rng.uniform(2.5, 10.5)
        z = rng.uniform(1.0, 5.5)
        size = rng.uniform(0.08, 0.2)
        add_ico((x, y, z), size, p["gold"], subdiv=2)
        add_curve(
            f"Filament{i}",
            [(x, y, z + size), (x + rng.uniform(-0.2, 0.2), y, z + 3.0)],
            0.008,
            p["bone_dark"],
        )

    # Altar.
    add_uv((0, 12.5, 1.5), 1.5, p["rose"], segments=32, rings=16)
    add_point((0, 12, 2), 600, (1.0, 0.35, 0.12), 2.0)
    add_point((0, 3, 6), 900, (1.0, 0.55, 0.25), 2.0)
    add_point((-3, 5, 2), 220, (0.3, 0.8, 0.7), 1.5)
    add_motes(50, ((-3, 3), (2, 11), (0, 6)), (0.01, 0.04), p["mote"], seed=17)

    add_camera((0, -6.5, 0.8), (0, 5, 1.5), 35, fstop=2.8, focus=11.0)
    render(scene, os.path.join(PLATES, "lymph.webp"))


def scene_gut(width, height):
    """A cathedral of villi, lit from above, with the microbiome drifting."""
    scene = reset(
        width,
        height,
        exposure=-1.2,
        glare_strength=0.38,
        glare_threshold=1.2,
        fog=0.016,
        fog_color=(0.1, 0.12, 0.05),
    )
    p = palette()
    rng = random.Random(53)

    bpy.ops.mesh.primitive_plane_add(size=50, location=(0, 10, -2.5))
    ground = bpy.context.object
    ground.data.materials.append(p["tissue_dark"])

    for i in range(24):
        x = rng.uniform(-6, 6)
        y = rng.uniform(1.5, 13)
        if abs(x) < 1.2:
            x += 2.2 if x >= 0 else -2.2
        height = rng.uniform(3.0, 7.0)
        sway = rng.uniform(-1.2, 1.2)
        base = (x, y, -2.5)
        mid = (x + sway * 0.4, y, -2.5 + height * 0.55)
        top = (x + sway, y, -2.5 + height)
        add_curve(
            f"Villus{i}",
            [base, mid, top],
            rng.uniform(0.18, 0.32),
            p["tissue"],
            radii=[1.0, 0.65, 0.08],
        )
        if i % 3 == 0:
            add_curve(
                f"VillusLight{i}",
                [base, mid, top],
                rng.uniform(0.02, 0.045),
                p["gold"],
                radii=[1.0, 0.6, 0.1],
            )
        if i % 4 == 0:
            add_ico(top, rng.uniform(0.08, 0.18), p["gold"], subdiv=2)

    # Microbiome.
    for i in range(34):
        x = rng.uniform(-5.5, 5.5)
        y = rng.uniform(0, 12)
        z = rng.uniform(-1.5, 5)
        mat = p["violet"] if i % 3 else p["teal"]
        add_ico((x, y, z), rng.uniform(0.04, 0.14), mat, subdiv=2)

    # Light from the surface.
    add_spot((0, 5, 12), 1600, (1.0, 0.75, 0.4), angle=0.7, rot=(0, 0, 0))
    add_point((0, 8, 6), 500, (1.0, 0.45, 0.18), 2.0)
    add_point((-4, 4, 2), 240, (0.4, 0.9, 0.55), 1.5)
    add_motes(80, ((-6, 6), (1, 13), (-1, 6)), (0.015, 0.05), p["mote"], seed=23)

    add_camera((0, -6, -1.5), (0, 6, 3), 28, fstop=2.8, focus=10.0)
    render(scene, os.path.join(PLATES, "gut.webp"))


def scene_barrier(width, height):
    """An epithelial wall with a breach and cold light behind it."""
    scene = reset(
        width,
        height,
        exposure=-1.15,
        glare_strength=0.35,
        glare_threshold=1.2,
        fog=0.014,
        fog_color=(0.04, 0.09, 0.08),
    )
    p = palette()
    rng = random.Random(61)

    tile_mat = material("Tile", (0.02, 0.07, 0.055), 0.42, (0.08, 0.32, 0.2), 0.18)
    breach_x, breach_z = 1.1, 0.9

    # A dark backing wall so the honeycomb gaps do not read as a diagram.
    bpy.ops.mesh.primitive_plane_add(size=22, location=(0, 4.45, 1.0), rotation=(math.pi / 2, 0, 0))
    backing = bpy.context.object
    backing.data.materials.append(material("Backing", (0.004, 0.012, 0.01), 0.8))

    for ix in range(-9, 10):
        for iz in range(-7, 10):
            x = ix * 0.5
            z = iz * 0.5
            d = math.hypot(x - breach_x, z - breach_z)
            jag = 1.05 + 0.28 * math.sin(ix * 1.9) + 0.2 * math.cos(iz * 2.3)
            if d < jag:
                continue
            y = 4.0 + 0.22 * math.sin(x * 0.55) + 0.14 * math.cos(z * 0.7) + rng.uniform(-0.03, 0.03)
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=6,
                radius=0.32 * rng.uniform(0.92, 1.05),
                depth=0.16,
                location=(x, y, z),
                rotation=(math.pi / 2 + rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08), rng.uniform(-0.08, 0.08)),
            )
            ob = bpy.context.object
            ob.data.materials.append(tile_mat)
            bev = ob.modifiers.new("Bevel", "BEVEL")
            bev.width = 0.025
            bev.segments = 2

    # A cold glow visible through the breach.
    bpy.ops.mesh.primitive_uv_sphere_add(
        segments=32, ring_count=16, radius=2.2, location=(breach_x, 4.35, breach_z)
    )
    glow = bpy.context.object
    glow_mat = material("BreachLight", (0.01, 0.02, 0.03), 0.3, (0.6, 0.85, 1.0), 2.2)
    glow.data.materials.append(glow_mat)

    # Cracks around the breach.
    for i in range(12):
        ang = i * math.tau / 12 + rng.uniform(-0.2, 0.2)
        r0 = 1.0
        r1 = r0 + rng.uniform(0.6, 2.2)
        add_curve(
            f"Crack{i}",
            [
                (breach_x + math.cos(ang) * r0, 3.9, breach_z + math.sin(ang) * r0),
                (
                    breach_x + math.cos(ang + 0.1) * r1,
                    3.9,
                    breach_z + math.sin(ang + 0.1) * r1,
                ),
            ],
            0.018,
            p["gold"],
        )

    # Debris tiles drifting away from the wound.
    for i in range(10):
        ang = rng.uniform(0, math.tau)
        r = rng.uniform(1.2, 2.2)
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=6,
            radius=rng.uniform(0.12, 0.22),
            depth=0.1,
            location=(breach_x + math.cos(ang) * r, 3.2 + rng.uniform(-0.3, 0.3), breach_z + math.sin(ang) * r),
            rotation=(math.pi / 2 + rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6), rng.uniform(-0.6, 0.6)),
        )
        bpy.context.object.data.materials.append(tile_mat)

    # Bacteria crossing.
    for i in range(30):
        x = breach_x + rng.uniform(-2.2, 2.2)
        y = rng.uniform(2.0, 4.0)
        z = breach_z + rng.uniform(-2.2, 2.2)
        mat = p["violet"] if i % 2 else p["teal"]
        add_ico((x, y, z), rng.uniform(0.04, 0.13), mat, subdiv=2)

    add_point((breach_x, 4.0, breach_z), 900, (0.65, 0.85, 1.0), 1.5)
    add_point((-4, 3, 3), 400, (0.4, 0.9, 0.55), 1.5)
    add_point((4, 3, -1), 350, (0.9, 0.2, 0.3), 1.5)
    add_motes(60, ((-5, 5), (2, 4.2), (-3, 5)), (0.01, 0.04), p["mote"], seed=31)

    add_camera((0, -6, 0), (0, 4, 0.8), 40, fstop=2.8, focus=10.0)
    render(scene, os.path.join(PLATES, "barrier.webp"))


def scene_empty_city(width, height):
    """An organ skyline in fog, one heart still lit."""
    scene = reset(
        width,
        height,
        exposure=-0.85,
        glare_strength=0.34,
        glare_threshold=1.2,
        fog=0.035,
        fog_color=(0.06, 0.08, 0.11),
    )
    p = palette()
    rng = random.Random(71)

    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 12, -2.5))
    floor = bpy.context.object
    floor_mat = material("WetFloor", (0.008, 0.012, 0.016), 0.18, (0.04, 0.05, 0.07), 0.06, 0.4)
    floor.data.materials.append(floor_mat)

    building_mat = material("Building", (0.022, 0.028, 0.038), 0.6, (0.06, 0.08, 0.1), 0.08)
    building_edge = material("BuildingEdge", (0.01, 0.012, 0.018), 0.4, (0.15, 0.18, 0.22), 0.15)
    window_mat = material("Window", (0.02, 0.01, 0.002), 0.3, (1.0, 0.55, 0.2), 3.5)
    window_cool = material("WindowCool", (0.005, 0.015, 0.02), 0.3, (0.3, 0.7, 0.8), 2.5)

    # A distant fog glow behind the skyline.
    add_uv((0, 24, 2.0), 5.0, p["slate"], segments=48, rings=24)

    for i in range(14):
        x = rng.uniform(-7.0, 7.0)
        y = rng.uniform(5, 16)
        w = rng.uniform(0.8, 1.8)
        d = rng.uniform(0.8, 1.8)
        h = rng.uniform(2.5, 9.0)
        if i % 3 == 0:
            add_cylinder((x, y, -2.5 + h / 2), (x, y, -2.5), w / 2, building_mat, vertices=8)
            add_cylinder((x, y, -2.5 + h + 0.2), (x, y, -2.5 + h - 0.2), w / 2.4, building_edge, vertices=8)
        else:
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x, y, -2.5 + h / 2))
            ob = bpy.context.object
            ob.scale = (w, d, h)
            ob.data.materials.append(building_mat)
            # A lit edge.
            bpy.ops.mesh.primitive_cube_add(size=1, location=(x - w / 2 + 0.02, y - d / 2 - 0.01, -2.5 + h / 2))
            edge = bpy.context.object
            edge.scale = (0.03, 0.02, h)
            edge.data.materials.append(building_edge)
        # windows
        for j in range(7):
            wz = -2.5 + 0.7 + j * (h - 1.0) / 7
            wx = x + rng.uniform(-w * 0.3, w * 0.3)
            bpy.ops.mesh.primitive_cube_add(size=0.08, location=(wx, y - d / 2 - 0.01, wz))
            win = bpy.context.object
            win.scale = (1.0, 0.2, 1.5)
            win.data.materials.append(window_mat if rng.random() > 0.35 else window_cool)

    # The heart lamp: a small glowing core in a dark cage.
    add_uv((0, 12, 3.6), 0.55, p["gold"], segments=32, rings=16)
    halo = add_uv((0, 12, 3.6), 1.1, None, segments=32, rings=16)
    halo.data.materials.append(material("HeartHalo", (0.01, 0.001, 0.001), 0.3, (1.0, 0.25, 0.08), 2.0, 0.0, 0.12))
    for i in range(5):
        add_torus((0, 12, 3.6), 0.9 + i * 0.06, 0.018, p["bone_dark"], rot=(0.5 * i, 0.8 * i, 0.4 * i))
    add_point((0, 12, 3.6), 600, (1.0, 0.3, 0.12), 1.5)

    # A cold moon with a soft halo.
    add_uv((-4.5, 20, 7.5), 1.2, p["cold"], segments=32, rings=16)
    moon_halo = add_uv((-4.5, 20, 7.5), 2.4, None, segments=32, rings=16)
    moon_halo.data.materials.append(material("MoonHalo", (0.01, 0.02, 0.03), 0.3, (0.4, 0.65, 0.9), 1.5, 0.0, 0.06))
    add_point((-4.5, 20, 7.5), 400, (0.5, 0.7, 0.9), 3.0)

    add_point((0, 6, 4), 250, (0.4, 0.55, 0.7), 3.0)
    add_area((0, -3, 4), 180, (0.4, 0.5, 0.7), size=6.0, rot=(1.1, 0, 0))
    add_motes(70, ((-7, 7), (4, 18), (0, 8)), (0.01, 0.045), p["mote"], seed=43)

    add_camera((0, -8, 1.0), (0, 9, 1.5), 36, fstop=2.8, focus=14.0)
    render(scene, os.path.join(PLATES, "empty_city.webp"))


def scene_surface(width, height):
    """Collagen cables, a cold window, a hand on the glass."""
    scene = reset(
        width,
        height,
        exposure=-1.25,
        glare_strength=0.35,
        glare_threshold=1.2,
        fog=0.008,
        fog_color=(0.06, 0.08, 0.12),
    )
    p = palette()
    rng = random.Random(83)

    # Window.
    bpy.ops.mesh.primitive_plane_add(size=1, location=(0, 8.0, 3.8), rotation=(math.pi / 2, 0, 0))
    window = bpy.context.object
    window.scale = (4.0, 2.6, 1.0)
    window_mat = material("WindowLight", (0.01, 0.02, 0.04), 0.3, (0.65, 0.85, 1.0), 6.0)
    window.data.materials.append(window_mat)

    frame_mat = material("Frame", (0.02, 0.018, 0.015), 0.5, (0.05, 0.04, 0.03), 0.02)
    for dx, dz, sx, sz in [
        (0, 1.45, 4.2, 0.12),
        (0, -1.45, 4.2, 0.12),
        (-2.05, 0, 0.12, 2.9),
        (2.05, 0, 0.12, 2.9),
    ]:
        bpy.ops.mesh.primitive_cube_add(size=1, location=(dx, 7.9, 3.8 + dz))
        bar = bpy.context.object
        bar.scale = (sx, 0.12, sz)
        bar.data.materials.append(frame_mat)

    # Hand silhouette.
    hand_mat = material("Hand", (0.002, 0.001, 0.001), 0.8, (0.01, 0.002, 0.002), 0.01)
    add_ico((0.2, 7.4, 2.6), 0.55, hand_mat, subdiv=3, scale=(0.9, 0.25, 1.0))
    for i, (fx, fz, length) in enumerate(
        [(-0.55, 0.55, 0.8), (-0.2, 0.75, 1.0), (0.15, 0.8, 1.05), (0.5, 0.65, 0.85), (0.8, 0.2, 0.65)]
    ):
        add_cylinder((0.2 + fx * 0.55, 7.35, 2.6 + fz * 0.6), (0.2 + fx * 0.7, 7.35, 2.6 + fz * 0.6 + length), 0.11, hand_mat, vertices=10)

    # Collagen cables around the edges.
    for i in range(14):
        x0 = rng.uniform(-6, 6)
        z0 = rng.uniform(-3, 8)
        x1 = rng.uniform(-6, 6)
        z1 = rng.uniform(-3, 8)
        add_curve(
            f"Collagen{i}",
            [(x0, rng.uniform(0, 3), z0), (rng.uniform(-3, 3), rng.uniform(3, 6), rng.uniform(0, 5)), (x1, rng.uniform(5, 8), z1)],
            rng.uniform(0.04, 0.12),
            p["bone"],
            radii=[1.0, 0.8, 0.2],
        )

    # Snow.
    for i in range(110):
        add_ico(
            (rng.uniform(-4, 4), rng.uniform(3, 8), rng.uniform(0, 7)),
            rng.uniform(0.01, 0.035),
            p["cold"],
            subdiv=1,
        )

    add_point((0, 7, 3.8), 500, (0.6, 0.8, 1.0), 2.0)
    add_point((0, 2, 5), 250, (1.0, 0.45, 0.2), 2.0)
    add_point((-4, 4, 1), 180, (0.3, 0.5, 0.8), 1.5)
    add_motes(40, ((-5, 5), (3, 8), (0, 7)), (0.01, 0.035), p["cold"], seed=59)

    add_camera((0, -7, -1.0), (0, 6, 3.8), 30, fstop=2.8, focus=14.0)
    render(scene, os.path.join(PLATES, "surface.webp"))


def scene_apoptosis(width, height):
    """A gold bloom: the cell opens, fragments carry its colors."""
    scene = reset(
        width,
        height,
        exposure=-1.2,
        glare_strength=0.45,
        glare_threshold=1.1,
        fog=0.012,
        fog_color=(0.3, 0.08, 0.03),
    )
    p = palette()
    rng = random.Random(97)

    # A soft gold weather behind the opening cell.
    add_uv((0, 4, 0.5), 2.3, None, segments=48, rings=24)
    bpy.context.object.data.materials.append(
        material("ApoptosisHalo", (0.02, 0.002, 0.001), 0.3, (1.0, 0.35, 0.08), 1.6, 0.0, 0.045)
    )

    add_uv((0, 4, 0.5), 0.78, p["heart"], segments=48, rings=24)
    add_uv((0, 4, 0.5), 0.3, p["gold"], segments=32, rings=16)
    add_torus((0, 4, 0.5), 0.58, 0.035, p["gold"], rot=(math.pi / 2, 0, 0))

    # Petals: the cell opens like a flower.
    for i in range(9):
        ang = i * math.tau / 9
        petal = add_ico(
            (math.cos(ang) * 1.15, 4 + math.sin(ang) * 0.15, 0.5 + math.sin(ang) * 1.05),
            0.42,
            p["rose"] if i % 2 else p["gold"],
            subdiv=2,
            scale=(1.0, 0.25, 0.55),
        )
        petal.rotation_euler = (0, ang, 0)

    for i in range(70):
        ang = rng.uniform(0, math.tau)
        elev = rng.uniform(-1.0, 1.0)
        r = rng.uniform(1.5, 4.0)
        x = math.cos(ang) * r * math.cos(elev)
        z = math.sin(ang) * r * math.cos(elev)
        y = 4 + math.sin(elev) * r * 0.8
        mat = p["gold"] if i % 3 else (p["rose"] if i % 3 == 1 else p["teal"])
        add_ico((x, y, z + 0.5), rng.uniform(0.04, 0.2), mat, subdiv=2)
        if i % 3 == 0:
            add_curve(
                f"Ray{i}",
                [(0, 4, 0.5), (x * 0.45, y, z * 0.45 + 0.5), (x * 0.8, y, z * 0.8 + 0.5), (x, y, z + 0.5)],
                0.01,
                p["gold"],
                radii=[1.0, 0.6, 0.25, 0.05],
            )

    add_point((0, 4, 0.5), 1100, (1.0, 0.5, 0.15), 1.5)
    add_point((-4, 3, 2), 260, (1.0, 0.2, 0.2), 1.5)
    add_point((4, 5, -1), 260, (0.3, 0.8, 0.7), 1.5)
    add_motes(70, ((-5, 5), (0, 8), (-3, 4)), (0.015, 0.05), p["mote"], seed=67)

    add_camera((0, -6, 0), (0, 4, 0.5), 45, fstop=2.8, focus=8.0)
    render(scene, os.path.join(PLATES, "apoptosis.webp"))


def scene_garden(width, height):
    """A night garden of glowing cells, the last image of the film."""
    scene = reset(
        width,
        height,
        exposure=-1.2,
        glare_strength=0.4,
        glare_threshold=1.2,
        fog=0.012,
        fog_color=(0.05, 0.12, 0.06),
    )
    p = palette()
    rng = random.Random(101)

    bpy.ops.mesh.primitive_plane_add(size=60, location=(0, 12, -2.5))
    ground = bpy.context.object
    ground_mat = material("GardenGround", (0.008, 0.02, 0.01), 0.3, (0.02, 0.06, 0.03), 0.05, 0.15)
    ground.data.materials.append(ground_mat)

    colors = [p["gold"], p["rose"], p["teal"], p["green"]]
    for i in range(38):
        x = rng.uniform(-6.5, 6.5)
        y = rng.uniform(2.0, 14.0)
        if abs(x) < 1.0:
            x += 1.8 if x >= 0 else -1.8
        height = rng.uniform(1.2, 5.5)
        sway = rng.uniform(-0.8, 0.8)
        base = (x, y, -2.5)
        mid = (x + sway * 0.3, y, -2.5 + height * 0.55)
        top = (x + sway, y, -2.5 + height)
        add_curve(
            f"Stem{i}",
            [base, mid, top],
            rng.uniform(0.015, 0.04),
            p["green"],
            radii=[1.0, 0.7, 0.25],
        )
        bud = rng.uniform(0.12, 0.3)
        add_ico(top, bud, colors[i % len(colors)], subdiv=2)
        if i % 2 == 0:
            for k in range(3):
                ang = k * math.tau / 3
                add_ico(
                    (top[0] + math.cos(ang) * bud * 1.2, top[1], top[2] + math.sin(ang) * bud * 0.5),
                    bud * 0.55,
                    colors[i % len(colors)],
                    subdiv=1,
                    scale=(1.0, 0.4, 0.6),
                )

    add_uv((0, 20, 2.5), 3.0, p["green"], segments=48, rings=24)
    add_point((0, 18, 3.0), 400, (0.5, 1.0, 0.4), 3.0)
    add_point((0, 7, 4), 300, (1.0, 0.45, 0.2), 2.0)
    add_point((-4, 5, 1), 180, (0.4, 0.8, 0.6), 1.5)
    add_motes(100, ((-6, 6), (1, 15), (-1, 6)), (0.015, 0.05), p["mote"], seed=73)

    add_camera((0, -7, -1.0), (0, 6, 1.0), 30, fstop=2.8, focus=11.0)
    render(scene, os.path.join(PLATES, "garden.webp"))


# ---------------------------------------------------------------------------
# the protagonist


def build_cell(p, wounded=False, transparent=False):
    """A dendritic cell: a translucent lantern held together by gold tendrils."""
    body_mat = fresnel_material(
        "CellBody",
        (0.02, 0.001, 0.003),
        (1.0, 0.25, 0.08),
        2.6,
        0.68 if transparent else 0.58,
    )
    dendrite_mat = fresnel_material(
        "Dendrite",
        (0.02, 0.001, 0.002),
        (1.0, 0.45, 0.15),
        2.2,
        1.0,
    )
    nucleus_mat = fresnel_material(
        "Nucleus",
        (0.004, 0.0005, 0.001),
        (0.4, 0.05, 0.02),
        1.2,
        1.0,
    )

    # Three lobes make an irregular, living silhouette.
    lobes = []
    for loc, scale in [
        ((-0.35, 3.5, 0.5), (0.9, 0.75, 1.0)),
        ((0.35, 3.5, 0.5), (0.9, 0.75, 1.0)),
        ((0, 3.45, 0.0), (1.0, 0.85, 0.8)),
    ]:
        ob = add_ico(loc, 0.95, body_mat, subdiv=4, scale=scale)
        tex = bpy.data.textures.new("CellClouds", type="CLOUDS")
        tex.noise_scale = 0.3
        mod = ob.modifiers.new("Displace", "DISPLACE")
        mod.texture = tex
        mod.strength = 0.16
        lobes.append(ob)

    # The nucleus, visible through the membrane.
    add_ico((0.08, 3.45, 0.55), 0.38, nucleus_mat, subdiv=3)
    add_ico((0.14, 3.45, 0.62), 0.1, p["gold"], subdiv=2)

    # Organelles, small lanterns inside the body.
    rng = random.Random(7)
    for i in range(18):
        ang = rng.uniform(0, math.tau)
        r = rng.uniform(0.2, 0.78)
        add_ico(
            (math.cos(ang) * r, 3.5 + rng.uniform(-0.2, 0.2), 0.5 + math.sin(ang) * r * 1.0),
            rng.uniform(0.025, 0.07),
            [p["gold"], p["teal"], p["rose"]][i % 3],
            subdiv=1,
        )

    # Nine main tendrils, each with forks.
    angles = [-2.85, -2.08, -1.38, -0.68, 0.02, 0.68, 1.36, 2.06, 2.8]
    lengths = [2.8, 2.1, 2.5, 1.9, 3.0, 2.2, 2.6, 2.0, 2.7]
    for i, ang in enumerate(angles):
        if wounded and i == 3:
            continue
        length = lengths[i]
        start = Vector((math.cos(ang) * 0.85, 3.5 + math.sin(ang) * 0.7, 0.5))
        mid1 = Vector(
            (
                math.cos(ang + 0.12) * length * 0.4,
                3.5 + math.sin(ang + 0.12) * length * 0.4,
                0.5 + math.sin(i) * 0.4,
            )
        )
        mid2 = Vector(
            (
                math.cos(ang - 0.08) * length * 0.72,
                3.5 + math.sin(ang - 0.08) * length * 0.72,
                0.5 + math.sin(i * 2) * 0.8,
            )
        )
        end = Vector(
            (
                math.cos(ang + 0.18) * length,
                3.5 + math.sin(ang + 0.18) * length,
                0.5 + math.sin(i * 2.4) * 1.1,
            )
        )
        add_curve(
            f"Dendrite{i}",
            [start, mid1, mid2, end],
            0.045,
            dendrite_mat,
            radii=[1.0, 0.65, 0.3, 0.02],
        )
        add_ico(end, 0.035, p["gold"], subdiv=1)
        for k, base in enumerate((mid1, mid2)):
            fork_ang = ang + (0.7 if k == 0 else -0.6)
            fork_end = base + Vector(
                (
                    math.cos(fork_ang) * length * 0.25,
                    math.sin(fork_ang) * length * 0.25,
                    0.4,
                )
            )
            add_curve(
                f"DendriteFork{i}_{k}",
                [base, (base + fork_end) / 2, fork_end],
                0.022,
                dendrite_mat,
                radii=[0.8, 0.3, 0.02],
            )
            add_ico(fork_end, 0.022, p["gold"], subdiv=1)

    if wounded:
        stump_ang = -0.68
        sx = math.cos(stump_ang) * 0.9
        sy = 3.5 + math.sin(stump_ang) * 0.72
        add_ico((sx, sy, 0.5), 0.14, p["rose"], subdiv=2)
        add_ico((sx, sy, 0.5), 0.07, p["gold"], subdiv=1)

    return lobes[0]


def scene_poster(width, height):
    """The poster: the cell as a lantern in a dark body."""
    scene = reset(width, height, exposure=-1.2, glare_strength=0.42, glare_threshold=1.1, fog=0.01)
    p = palette()
    build_cell(p)
    add_motes(70, ((-5, 5), (0, 8), (-2, 4)), (0.015, 0.05), p["mote"], seed=3)
    add_point((0, 9, 1.5), 1300, (1.0, 0.38, 0.12), 2.0)
    add_point((-4, 3, 2.0), 240, (1.0, 0.4, 0.2), 1.5)
    add_point((4, 4, -1), 220, (0.3, 0.8, 0.7), 1.5)
    add_area((0, -4, 2), 25, (1.0, 0.6, 0.4), size=5.0, rot=(1.1, 0, 0))
    add_camera((0, -7.5, 0.5), (0, 3.5, 0.5), 70, fstop=2.8, focus=11.0)
    render(scene, os.path.join(PLATES, "poster.webp"))

    # Transparent hero sprite from the same anatomy, square framing.
    scene2 = reset(
        SPRITE_SIZE,
        SPRITE_SIZE,
        transparent=True,
        exposure=-1.0,
        glare_strength=0.35,
        glare_threshold=1.1,
    )
    p = palette()
    build_cell(p, transparent=True)
    add_point((0, 9, 1.5), 1300, (1.0, 0.38, 0.12), 2.0)
    add_point((-4, 3, 2.0), 240, (1.0, 0.4, 0.2), 1.5)
    add_point((4, 4, -1), 220, (0.3, 0.8, 0.7), 1.5)
    add_area((0, -4, 2), 25, (1.0, 0.6, 0.4), size=5.0, rot=(1.1, 0, 0))
    add_camera((0, -7.5, 0.5), (0, 3.5, 0.5), 70, fstop=2.8, focus=11.0)
    render(scene2, os.path.join(SPRITES, "cell_hero.webp"))

    # Wounded variant for chapter V.
    scene3 = reset(
        SPRITE_SIZE,
        SPRITE_SIZE,
        transparent=True,
        exposure=-1.0,
        glare_strength=0.35,
        glare_threshold=1.1,
    )
    p = palette()
    build_cell(p, wounded=True, transparent=True)
    add_point((0, 9, 1.5), 1300, (1.0, 0.38, 0.12), 2.0)
    add_point((-4, 3, 2.0), 240, (1.0, 0.4, 0.2), 1.5)
    add_point((4, 4, -1), 220, (0.3, 0.8, 0.7), 1.5)
    add_area((0, -4, 2), 25, (1.0, 0.6, 0.4), size=5.0, rot=(1.1, 0, 0))
    add_camera((0, -7.5, 0.5), (0, 3.5, 0.5), 70, fstop=2.8, focus=11.0)
    render(scene3, os.path.join(SPRITES, "cell_wounded.webp"))


# ---------------------------------------------------------------------------
# cell sprites


def sprite_setup():
    scene = reset(
        SPRITE_SIZE,
        SPRITE_SIZE,
        transparent=True,
        exposure=-0.7,
        glare_strength=0.3,
        glare_threshold=1.2,
    )
    p = palette()
    return p, scene


def render_sprite(scene, name):
    add_camera((0, -5, 0.3), (0, 0, 0), 55, fstop=2.8, focus=5.0)
    render(scene, os.path.join(SPRITES, name))


def scene_sprites(width, height):
    # Erythrocyte
    p, scene = sprite_setup()
    red = material("Erythrocyte", (0.4, 0.015, 0.02), 0.35, (0.9, 0.08, 0.04), 0.7)
    add_torus((0, 0, 0), 0.7, 0.32, red, rot=(0.4, 0.2, 0.3))
    add_point((-3, -2, 2), 350, (1.0, 0.45, 0.25), 1.2)
    add_point((3, 2, -1), 250, (1.0, 0.2, 0.15), 1.2)
    render_sprite(scene, "erythrocyte.webp")

    # Bacterium
    p, scene = sprite_setup()
    germ = material("Bacterium", (0.04, 0.12, 0.11), 0.4, (0.2, 0.9, 0.75), 1.2)
    add_cylinder((0, -0.55, 0), (0, 0.55, 0), 0.26, germ, vertices=20)
    add_uv((0, -0.55, 0), 0.26, germ, segments=24, rings=12)
    add_uv((0, 0.55, 0), 0.26, germ, segments=24, rings=12)
    for i in range(4):
        add_curve(
            f"Flagellum{i}",
            [(0, 0.7, 0), (0.5 * math.cos(i), 1.4, 0.4 * math.sin(i)), (1.0 * math.cos(i * 1.7), 2.0, 0.7 * math.sin(i * 1.3))],
            0.02,
            germ,
            radii=[1.0, 0.6, 0.1],
        )
    add_point((-3, -2, 2), 300, (0.4, 1.0, 0.8), 1.2)
    add_point((3, 2, -1), 220, (0.6, 0.3, 1.0), 1.2)
    render_sprite(scene, "bacterium.webp")

    # T cell
    p, scene = sprite_setup()
    tcell = material("TCell", (0.12, 0.08, 0.02), 0.4, (0.9, 0.6, 0.2), 1.0)
    add_uv((0, 0, 0), 0.85, tcell, segments=32, rings=16)
    for i in range(14):
        ang = i * math.tau / 14
        add_ico((math.cos(ang) * 0.85, 0, math.sin(ang) * 0.85), 0.11, tcell, subdiv=1)
    add_point((-3, -2, 2), 320, (1.0, 0.55, 0.25), 1.2)
    add_point((3, 2, -1), 240, (0.3, 0.8, 0.7), 1.2)
    render_sprite(scene, "tcell.webp")

    # Antibody
    p, scene = sprite_setup()
    antibody = material("Antibody", (0.2, 0.12, 0.02), 0.35, (1.0, 0.65, 0.2), 1.4)
    add_cylinder((0, -0.8, 0), (0, 0.2, 0), 0.09, antibody, vertices=12)
    add_cylinder((0, 0.2, 0), (-0.55, 0.9, 0), 0.08, antibody, vertices=12)
    add_cylinder((0, 0.2, 0), (0.55, 0.9, 0), 0.08, antibody, vertices=12)
    add_ico((0, -0.8, 0), 0.12, antibody, subdiv=2)
    add_ico((-0.55, 0.9, 0), 0.1, antibody, subdiv=2)
    add_ico((0.55, 0.9, 0), 0.1, antibody, subdiv=2)
    add_point((-3, -2, 2), 300, (1.0, 0.55, 0.25), 1.2)
    add_point((3, 2, -1), 220, (0.3, 0.8, 0.7), 1.2)
    render_sprite(scene, "antibody.webp")

    # Platelet
    p, scene = sprite_setup()
    platelet = material("Platelet", (0.03, 0.1, 0.08), 0.45, (0.3, 0.9, 0.7), 1.0)
    ob = add_ico((0, 0, 0), 0.65, platelet, subdiv=3, scale=(1.2, 0.5, 0.9))
    tex = bpy.data.textures.new("PlateletClouds", type="CLOUDS")
    tex.noise_scale = 0.3
    mod = ob.modifiers.new("Displace", "DISPLACE")
    mod.texture = tex
    mod.strength = 0.25
    add_point((-3, -2, 2), 300, (0.4, 1.0, 0.8), 1.2)
    add_point((3, 2, -1), 220, (0.6, 0.3, 1.0), 1.2)
    render_sprite(scene, "platelet.webp")


# ---------------------------------------------------------------------------
# entry point


SCENES = {
    "heartland": scene_heartland,
    "capillary": scene_capillary,
    "marrow": scene_marrow,
    "lymph": scene_lymph,
    "gut": scene_gut,
    "barrier": scene_barrier,
    "empty_city": scene_empty_city,
    "surface": scene_surface,
    "apoptosis": scene_apoptosis,
    "garden": scene_garden,
    "poster": scene_poster,
    "sprites": scene_sprites,
}


def main():
    parser = argparse.ArgumentParser()
    parser.add_argument("--scene", action="append", choices=sorted(SCENES))
    parser.add_argument("--all", action="store_true")
    parser.add_argument("--size", choices=["preview", "final"], default="final")
    args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :] if "--" in sys.argv else [])

    names = args.scene or (sorted(SCENES) if args.all else ["heartland"])
    for name in names:
        width, height = PREVIEW if args.size == "preview" else FINAL
        if name == "sprites":
            width = height = SPRITE_SIZE
        print("SCENE", name, width, height)
        SCENES[name](width, height)


if __name__ == "__main__":
    main()
