"""Procedural Blender 5.3 Cycles 3D asset generator for Syncro Roller Cup PWA.

Generates all 3D-rendered graphics:
- 4 distinct synchronized roller skater sprites (gold/rose/aqua/violet costumes & hairstyles)
- 1 twizzle/spin skater action sprite
- 1 high-res 3/4 hero skater showcase portrait
- 1 portrait hardwood parquet competition arena rink with LED perimeter boards & spotlights
- 1 cinematic 16-skater hero arena banner
- 1 World Cup championship trophy + gold/silver/bronze 3D medals
- 1 3D quad roller skate emblem + iOS/PWA icons (512, 192, maskable-512, apple-touch-icon)
- 2 tactile 3D coaching badges (Push & Balance)

Run via:
  blender --background --python games/syncro-roller-cup/blender/build_assets.py
"""
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
GAME_DIR = os.path.dirname(SCRIPT_DIR)
OUT_DIR = os.path.join(GAME_DIR, "assets", "renders")
ICONS_DIR = os.path.join(GAME_DIR, "icons")
os.makedirs(OUT_DIR, exist_ok=True)
os.makedirs(ICONS_DIR, exist_ok=True)


# ---------------------------------------------------------------------------
# Scene & Material Helpers
# ---------------------------------------------------------------------------

def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def setup_cycles(width, height, samples=28, transparent=True, exposure=0.0):
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.device = "CPU"
    scene.cycles.samples = samples
    scene.cycles.use_denoising = True
    scene.cycles.denoiser = "OPENIMAGEDENOISE"
    scene.cycles.max_bounces = 6
    scene.cycles.diffuse_bounces = 3
    scene.cycles.glossy_bounces = 3
    scene.cycles.transmission_bounces = 4
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.view_settings.view_transform = "AgX"
    try:
        scene.view_settings.look = "AgX - Medium High Contrast"
    except Exception:
        pass
    scene.view_settings.exposure = exposure


def set_world(color=(0.04, 0.03, 0.08, 1.0), strength=0.35):
    world = bpy.data.worlds.new("StudioWorld")
    bpy.context.scene.world = world
    nodes = world.node_tree.nodes
    bg = nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = color
        bg.inputs["Strength"].default_value = strength


def make_material(
    name,
    color=(0.8, 0.8, 0.8, 1.0),
    metallic=0.0,
    roughness=0.35,
    coat=0.0,
    coat_roughness=0.1,
    emission=None,
    emission_strength=0.0,
    transmission=0.0,
    thin_film=0.0,
    sheen=0.0,
):
    mat = bpy.data.materials.new(name=name)
    nodes = mat.node_tree.nodes
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = color
    bsdf.inputs["Metallic"].default_value = metallic
    bsdf.inputs["Roughness"].default_value = roughness
    if "Coat Weight" in bsdf.inputs:
        bsdf.inputs["Coat Weight"].default_value = coat
    if "Coat Roughness" in bsdf.inputs:
        bsdf.inputs["Coat Roughness"].default_value = coat_roughness
    if "Transmission Weight" in bsdf.inputs:
        bsdf.inputs["Transmission Weight"].default_value = transmission
    if "Thin Film Thickness" in bsdf.inputs and thin_film > 0:
        bsdf.inputs["Thin Film Thickness"].default_value = thin_film
    if "Sheen Weight" in bsdf.inputs and sheen > 0:
        bsdf.inputs["Sheen Weight"].default_value = sheen
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = emission
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def link_obj(obj):
    bpy.context.collection.objects.link(obj)
    return obj


def shade_smooth(obj):
    if obj.type == "MESH":
        for poly in obj.data.polygons:
            poly.use_smooth = True


def assign_mat(obj, mat):
    if obj.data.materials:
        obj.data.materials[0] = mat
    else:
        obj.data.materials.append(mat)


def add_sphere(name, radius, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), segs=24, rings=16, mat=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=radius)
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.scale = scale
    obj.rotation_euler = rot
    link_obj(obj)
    shade_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_cylinder(name, radius, depth, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), segs=24, mat=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=radius,
        radius2=radius,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    link_obj(obj)
    shade_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_cone(name, r1, r2, depth, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), segs=28, mat=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r1,
        radius2=r2,
        depth=depth,
    )
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    link_obj(obj)
    shade_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_box(name, size=(1, 1, 1), loc=(0, 0, 0), rot=(0, 0, 0), bevel=0.04, mat=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= size[0]
        v.co.y *= size[1]
        v.co.z *= size[2]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=3, affect="EDGES")
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    link_obj(obj)
    shade_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_torus(name, major_r, minor_r, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), major_seg=48, minor_seg=18, mat=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    for i in range(major_seg):
        a0 = 2.0 * math.pi * i / major_seg
        c_a, s_a = math.cos(a0), math.sin(a0)
        for j in range(minor_seg):
            b0 = 2.0 * math.pi * j / minor_seg
            r = major_r + minor_r * math.cos(b0)
            x = r * c_a
            y = r * s_a
            z = minor_r * math.sin(b0)
            bm.verts.new((x, y, z))
    bm.verts.ensure_lookup_table()
    for i in range(major_seg):
        ni = (i + 1) % major_seg
        for j in range(minor_seg):
            nj = (j + 1) % minor_seg
            v1 = bm.verts[i * minor_seg + j]
            v2 = bm.verts[ni * minor_seg + j]
            v3 = bm.verts[ni * minor_seg + nj]
            v4 = bm.verts[i * minor_seg + nj]
            bm.faces.new((v1, v2, v3, v4))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    obj.scale = scale
    link_obj(obj)
    shade_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_capsule(name, p1, p2, r1, r2=None, mat=None, segs=18):
    if r2 is None:
        r2 = r1
    v1 = Vector(p1)
    v2 = Vector(p2)
    diff = v2 - v1
    length = diff.length
    if length < 1e-5:
        return add_sphere(name, r1, loc=p1, mat=mat)
    mid = (v1 + v2) * 0.5
    rot_q = Vector((0, 0, 1)).rotation_difference(diff.normalized())
    cone = add_cone(name, r1, r2, length, loc=mid, rot=rot_q.to_euler(), segs=segs, mat=mat)
    s1 = add_sphere(name + "_j1", r1, loc=p1, segs=segs, rings=12, mat=mat)
    s2 = add_sphere(name + "_j2", r2, loc=p2, segs=segs, rings=12, mat=mat)
    return [cone, s1, s2]


def add_pleated_skirt(name, top_r, bot_r, height, pleats=14, wave=0.055, loc=(0, 0, 0), rot=(0, 0, 0), mat=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    segs = pleats * 6
    rings = 8
    grid = []
    for ri in range(rings + 1):
        t = ri / rings  # 0=top, 1=bottom
        z = (0.5 - t) * height
        base_r = top_r + (bot_r - top_r) * (t ** 1.18)
        row = []
        for si in range(segs):
            ang = 2.0 * math.pi * si / segs
            ripple = wave * (t ** 1.35) * math.sin(ang * pleats)
            r = base_r + ripple
            z_off = 0.02 * (t ** 1.4) * math.cos(ang * pleats)
            row.append(bm.verts.new((r * math.cos(ang), r * math.sin(ang), z + z_off)))
        grid.append(row)
    for ri in range(rings):
        for si in range(segs):
            ns = (si + 1) % segs
            bm.faces.new((grid[ri][si], grid[ri + 1][si], grid[ri + 1][ns], grid[ri][ns]))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    link_obj(obj)
    shade_smooth(obj)
    solid = obj.modifiers.new("Solidify", "SOLIDIFY")
    solid.thickness = 0.025
    if mat:
        assign_mat(obj, mat)
    return obj


def add_star_mesh(name, outer_r, inner_r, depth, points=8, loc=(0, 0, 0), rot=(0, 0, 0), mat=None):
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    top_center = bm.verts.new((0, 0, depth * 0.5))
    bot_center = bm.verts.new((0, 0, -depth * 0.5))
    ring = []
    n = points * 2
    for i in range(n):
        ang = 2.0 * math.pi * i / n + math.pi * 0.5
        r = outer_r if i % 2 == 0 else inner_r
        ring.append(bm.verts.new((r * math.cos(ang), r * math.sin(ang), 0.0)))
    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((top_center, ring[i], ring[ni]))
        bm.faces.new((bot_center, ring[ni], ring[i]))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    obj.location = loc
    obj.rotation_euler = rot
    link_obj(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def add_area_light(name, loc, target, energy, color=(1, 1, 1), size=2.5):
    data = bpy.data.lights.new(name=name, type="AREA")
    data.energy = energy
    data.color = color
    data.size = size
    obj = bpy.data.objects.new(name, data)
    obj.location = loc
    direction = Vector(target) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    link_obj(obj)
    return obj


def add_camera(name, loc, target, ortho=False, ortho_scale=3.0, lens=50.0):
    data = bpy.data.cameras.new(name=name)
    if ortho:
        data.type = "ORTHO"
        data.ortho_scale = ortho_scale
    else:
        data.type = "PERSP"
        data.lens = lens
    obj = bpy.data.objects.new(name, data)
    obj.location = loc
    direction = Vector(target) - Vector(loc)
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()
    link_obj(obj)
    bpy.context.scene.camera = obj
    return obj


def render_to(filepath):
    bpy.context.scene.render.filepath = filepath
    bpy.ops.render.render(write_still=True)
    print(f"[Blender] Rendered: {filepath}")


# ---------------------------------------------------------------------------
# 1. Build Stylized Quad Roller Skate (reused on skaters & hero icon)
# ---------------------------------------------------------------------------

def build_quad_skate(parent_loc=(0, 0, 0), rot=(0, 0, 0), scale=1.0, wheel_mat=None, accent_mat=None, prefix="skate"):
    """Build a detailed stylized quad roller skate centered around sole bottom."""
    root = bpy.data.objects.new(prefix + "_root", None)
    root.location = parent_loc
    root.rotation_euler = rot
    root.scale = (scale, scale, scale)
    link_obj(root)

    boot_mat = make_material(prefix + "_boot", (0.97, 0.96, 0.99, 1.0), metallic=0.05, roughness=0.22, coat=0.65)
    chrome_mat = make_material(prefix + "_chrome", (0.86, 0.89, 0.96, 1.0), metallic=0.95, roughness=0.14)
    gold_mat = accent_mat or make_material(prefix + "_gold", (0.98, 0.78, 0.28, 1.0), metallic=0.92, roughness=0.18)
    w_mat = wheel_mat or make_material(prefix + "_wheel", (0.14, 0.86, 0.98, 1.0), metallic=0.12, roughness=0.18, coat=0.8, emission=(0.14, 0.86, 0.98, 1.0), emission_strength=0.35)
    stop_mat = make_material(prefix + "_stop", (0.98, 0.30, 0.58, 1.0), metallic=0.05, roughness=0.28, coat=0.4)

    objs = []
    # Boot ankle shaft
    objs.append(add_cone(prefix + "_shaft", 0.14, 0.16, 0.42, loc=(0, -0.06, 0.36), mat=boot_mat))
    # Ankle collar cuff
    objs.append(add_torus(prefix + "_cuff", 0.155, 0.035, loc=(0, -0.06, 0.56), mat=gold_mat))
    # Boot foot vamp & toe box (facing +Y)
    objs.append(add_sphere(prefix + "_foot", 0.155, loc=(0, 0.12, 0.21), scale=(0.92, 1.55, 0.75), mat=boot_mat))
    objs.append(add_sphere(prefix + "_heel", 0.15, loc=(0, -0.08, 0.20), scale=(0.94, 0.98, 0.82), mat=boot_mat))
    # Gold side stripe / wing detail
    objs.append(add_box(prefix + "_wingL", (0.025, 0.24, 0.06), loc=(-0.145, 0.02, 0.31), rot=(0.25, 0, 0), bevel=0.01, mat=gold_mat))
    objs.append(add_box(prefix + "_wingR", (0.025, 0.24, 0.06), loc=(0.145, 0.02, 0.31), rot=(0.25, 0, 0), bevel=0.01, mat=gold_mat))
    # Laces bars
    for li in range(4):
        z_l = 0.29 + li * 0.065
        y_l = 0.12 - li * 0.025
        objs.append(add_cylinder(prefix + f"_lace{li}", 0.014, 0.14, loc=(0, y_l, z_l), rot=(0, math.pi * 0.5, 0), mat=gold_mat))
    # Sole & Heel block
    objs.append(add_box(prefix + "_sole", (0.26, 0.52, 0.048), loc=(0, 0.06, 0.115), bevel=0.016, mat=gold_mat))
    # Chrome plate & trucks
    objs.append(add_box(prefix + "_plate", (0.16, 0.44, 0.032), loc=(0, 0.05, 0.082), bevel=0.01, mat=chrome_mat))
    # Front and rear axles
    for ay in (-0.10, 0.19):
        objs.append(add_cylinder(prefix + f"_axle_{ay:.2f}", 0.022, 0.34, loc=(0, ay, 0.055), rot=(0, math.pi * 0.5, 0), mat=chrome_mat))
        # 2 Quad Wheels per axle!
        for ax in (-0.155, 0.155):
            objs.append(add_cylinder(prefix + f"_wh_{ax:.2f}_{ay:.2f}", 0.082, 0.085, loc=(ax, ay, 0.055), rot=(0, math.pi * 0.5, 0), segs=24, mat=w_mat))
            objs.append(add_cylinder(prefix + f"_hub_{ax:.2f}_{ay:.2f}", 0.036, 0.092, loc=(ax, ay, 0.055), rot=(0, math.pi * 0.5, 0), segs=16, mat=gold_mat))
    # Front rubber toe stop!
    objs.append(add_cone(prefix + "_toestop", 0.056, 0.040, 0.075, loc=(0, 0.33, 0.072), rot=(0.35, 0, 0), mat=stop_mat))

    for o in objs:
        o.parent = root
    return root


# ---------------------------------------------------------------------------
# 2. Build Stylized Synchronized Roller Skater (4 Variants + Spin + Hero)
# ---------------------------------------------------------------------------

SKATER_VARIANTS = [
    {
        "key": "skater_gold",
        "dress": (0.86, 0.12, 0.36, 1.0),    # Royal Ruby
        "trim": (0.99, 0.80, 0.30, 1.0),     # Champagne Gold
        "wheel": (1.00, 0.72, 0.18, 1.0),    # Golden Amber wheels
        "hair": (0.18, 0.09, 0.05, 1.0),     # Rich Espresso
        "skin": (0.92, 0.72, 0.60, 1.0),
        "hairstyle": "ponytail",
    },
    {
        "key": "skater_rose",
        "dress": (0.92, 0.16, 0.62, 1.0),    # Electric Magenta-Rose
        "trim": (0.98, 0.92, 0.96, 1.0),     # Pearl Silver-Pink
        "wheel": (1.00, 0.28, 0.68, 1.0),    # Neon Pink wheels
        "hair": (0.76, 0.52, 0.22, 1.0),     # Honey Blonde
        "skin": (0.96, 0.79, 0.69, 1.0),
        "hairstyle": "bun",
    },
    {
        "key": "skater_aqua",
        "dress": (0.09, 0.56, 0.86, 1.0),    # Deep Sapphire-Cyan
        "trim": (0.40, 0.96, 1.00, 1.0),     # Ice Cyan
        "wheel": (0.16, 0.94, 0.98, 1.0),    # Aqua Glow wheels
        "hair": (0.08, 0.07, 0.12, 1.0),     # Raven Black
        "skin": (0.84, 0.63, 0.50, 1.0),
        "hairstyle": "bob",
    },
    {
        "key": "skater_violet",
        "dress": (0.48, 0.16, 0.90, 1.0),    # Royal Amethyst
        "trim": (1.00, 0.82, 0.36, 1.0),     # Star Gold
        "wheel": (0.78, 0.42, 1.00, 1.0),    # Violet Glow wheels
        "hair": (0.58, 0.20, 0.10, 1.0),     # Auburn Copper
        "skin": (0.94, 0.76, 0.65, 1.0),
        "hairstyle": "twinbuns",
    },
]


def build_skater_figure(cfg, pose="glide", root_loc=(0, 0, 0), root_rot=(0, 0, 0), scale=1.0, prefix="sk"):
    root = bpy.data.objects.new(prefix + "_root", None)
    root.location = root_loc
    root.rotation_euler = root_rot
    root.scale = (scale, scale, scale)
    link_obj(root)

    dress_mat = make_material(
        prefix + "_dress",
        cfg["dress"],
        metallic=0.45,
        roughness=0.22,
        coat=0.75,
        thin_film=420.0,
        sheen=0.35,
    )
    trim_mat = make_material(
        prefix + "_trim",
        cfg["trim"],
        metallic=0.92,
        roughness=0.16,
        emission=cfg["trim"],
        emission_strength=0.25,
    )
    wheel_mat = make_material(
        prefix + "_wheel",
        cfg["wheel"],
        metallic=0.10,
        roughness=0.15,
        coat=0.85,
        emission=cfg["wheel"],
        emission_strength=0.55,
    )
    skin_mat = make_material(prefix + "_skin", cfg["skin"], metallic=0.0, roughness=0.42, sheen=0.15)
    tights_mat = make_material(prefix + "_tights", (0.95, 0.83, 0.76, 1.0), metallic=0.04, roughness=0.32, sheen=0.4)
    hair_mat = make_material(prefix + "_hair", cfg["hair"], metallic=0.12, roughness=0.26, coat=0.55)

    parts = []

    # Torso & Bodice
    lean_x = 0.08 if pose == "glide" else 0.0
    hip_z = 0.86
    chest_z = 1.24

    parts.append(add_cone(prefix + "_bodice", 0.135, 0.19, 0.42, loc=(0, 0.02, 1.06), rot=(lean_x, 0, 0), mat=dress_mat))
    parts.append(add_sphere(prefix + "_pelvis", 0.15, loc=(0, 0.0, 0.86), scale=(1.08, 0.92, 0.82), mat=dress_mat))
    # Waist golden sash belt
    parts.append(add_torus(prefix + "_belt", 0.142, 0.026, loc=(0, 0.01, 0.92), rot=(lean_x, 0, 0), mat=trim_mat))
    # Sparkle collar / chest crest
    parts.append(add_torus(prefix + "_collar", 0.105, 0.022, loc=(0, 0.04, 1.26), rot=(lean_x + 0.15, 0, 0), mat=trim_mat))
    parts.append(add_star_mesh(prefix + "_cheststar", 0.06, 0.026, 0.03, points=5, loc=(0, 0.175, 1.15), rot=(math.pi * 0.5, 0, 0), mat=trim_mat))

    # Pleated Skating Skirt (flares wider when spinning!)
    skirt_bot = 0.48 if pose == "spin" else 0.39
    skirt_wave = 0.075 if pose == "spin" else 0.05
    parts.append(add_pleated_skirt(prefix + "_skirt", 0.145, skirt_bot, 0.33, pleats=14, wave=skirt_wave, loc=(0, 0.0, 0.78), rot=(lean_x * 0.5, 0, 0), mat=dress_mat))
    # Trim hem ring
    parts.append(add_torus(prefix + "_hem", skirt_bot * 0.96, 0.016, loc=(0, 0.0, 0.625), rot=(lean_x * 0.4, 0, 0), mat=trim_mat))

    # Neck & Head
    parts.append(add_cylinder(prefix + "_neck", 0.055, 0.12, loc=(0, 0.04, 1.32), mat=skin_mat))
    head_loc = (0.0, 0.05, 1.48)
    parts.append(add_sphere(prefix + "_head", 0.165, loc=head_loc, scale=(0.94, 0.98, 1.04), mat=skin_mat))
    # Cute stylized eyes & rosy cheeks on front (+Y)
    eye_mat = make_material(prefix + "_eye", (0.04, 0.03, 0.08, 1.0), metallic=0.1, roughness=0.08, coat=0.95)
    blush_mat = make_material(prefix + "_blush", (0.98, 0.48, 0.56, 1.0), roughness=0.5)
    for sx in (-1, 1):
        parts.append(add_sphere(prefix + f"_eye{sx}", 0.024, loc=(sx * 0.056, 0.195, 1.485), scale=(0.85, 0.55, 1.05), mat=eye_mat))
        parts.append(add_sphere(prefix + f"_cheek{sx}", 0.026, loc=(sx * 0.088, 0.175, 1.445), scale=(1.0, 0.45, 0.65), mat=blush_mat))

    # Hair cap + distinct hairstyle per archetype
    parts.append(add_sphere(prefix + "_haircap", 0.176, loc=(0, 0.005, 1.515), scale=(0.99, 1.01, 0.98), mat=hair_mat))
    style = cfg["hairstyle"]
    if style == "ponytail":
        parts.append(add_torus(prefix + "_scrunchie", 0.055, 0.02, loc=(0, -0.14, 1.56), rot=(1.1, 0, 0), mat=trim_mat))
        parts.extend(add_capsule(prefix + "_pony1", (0, -0.15, 1.56), (0.05, -0.34, 1.42), 0.068, 0.048, mat=hair_mat))
        parts.extend(add_capsule(prefix + "_pony2", (0.05, -0.34, 1.42), (0.09, -0.44, 1.24), 0.048, 0.018, mat=hair_mat))
    elif style == "bun":
        parts.append(add_sphere(prefix + "_bun", 0.105, loc=(0, -0.09, 1.65), scale=(1.05, 1.0, 0.88), mat=hair_mat))
        parts.append(add_torus(prefix + "_bunring", 0.105, 0.022, loc=(0, -0.08, 1.61), rot=(0.45, 0, 0), mat=trim_mat))
    elif style == "bob":
        parts.append(add_cone(prefix + "_bob", 0.21, 0.175, 0.24, loc=(0, 0.01, 1.44), mat=hair_mat))
        parts.append(add_torus(prefix + "_tiara", 0.17, 0.018, loc=(0, 0.06, 1.58), rot=(-0.45, 0, 0), mat=trim_mat))
    else:  # twinbuns
        for sx in (-1, 1):
            parts.append(add_sphere(prefix + f"_tbun{sx}", 0.082, loc=(sx * 0.16, -0.04, 1.61), mat=hair_mat))
            parts.append(add_torus(prefix + f"_tband{sx}", 0.072, 0.016, loc=(sx * 0.14, -0.03, 1.59), rot=(0, sx * 0.7, 0), mat=trim_mat))

    # Arms (graceful synchronized pose vs high-energy spin pose)
    if pose == "spin":
        # Arms swept gracefully upward into a halo spin
        parts.extend(add_capsule(prefix + "_armL1", (-0.17, 0.03, 1.22), (-0.28, 0.06, 1.48), 0.046, 0.038, mat=dress_mat))
        parts.extend(add_capsule(prefix + "_armL2", (-0.28, 0.06, 1.48), (-0.12, 0.10, 1.72), 0.036, 0.030, mat=skin_mat))
        parts.extend(add_capsule(prefix + "_armR1", (0.17, 0.03, 1.22), (0.28, 0.06, 1.48), 0.046, 0.038, mat=dress_mat))
        parts.extend(add_capsule(prefix + "_armR2", (0.28, 0.06, 1.48), (0.12, 0.10, 1.72), 0.036, 0.030, mat=skin_mat))
    else:
        # Expressive synchronized glide pose (arms outstretched cleanly!)
        parts.extend(add_capsule(prefix + "_armL1", (-0.17, 0.03, 1.22), (-0.42, 0.14, 1.18), 0.046, 0.036, mat=dress_mat))
        parts.extend(add_capsule(prefix + "_armL2", (-0.42, 0.14, 1.18), (-0.64, 0.28, 1.26), 0.035, 0.028, mat=skin_mat))
        parts.extend(add_capsule(prefix + "_armR1", (0.17, 0.03, 1.22), (0.44, -0.08, 1.24), 0.046, 0.036, mat=dress_mat))
        parts.extend(add_capsule(prefix + "_armR2", (0.44, -0.08, 1.24), (0.68, -0.18, 1.34), 0.035, 0.028, mat=skin_mat))
    # Sparkle wrist cuffs
    if pose != "spin":
        parts.append(add_torus(prefix + "_wL", 0.034, 0.012, loc=(-0.56, 0.23, 1.23), rot=(0, 1.2, 0.4), mat=trim_mat))
        parts.append(add_torus(prefix + "_wR", 0.034, 0.012, loc=(0.60, -0.14, 1.31), rot=(0, 1.2, -0.3), mat=trim_mat))

    # Legs & Quad Skates!
    if pose == "spin":
        # Compact twizzle stance (left foot gliding, right leg tucked slightly)
        parts.extend(add_capsule(prefix + "_legL1", (-0.08, 0.0, 0.80), (-0.07, 0.04, 0.45), 0.072, 0.056, mat=tights_mat))
        parts.extend(add_capsule(prefix + "_legL2", (-0.07, 0.04, 0.45), (-0.06, 0.02, 0.16), 0.054, 0.042, mat=tights_mat))
        parts.extend(add_capsule(prefix + "_legR1", (0.09, 0.0, 0.80), (0.18, 0.08, 0.50), 0.072, 0.056, mat=tights_mat))
        parts.extend(add_capsule(prefix + "_legR2", (0.18, 0.08, 0.50), (0.10, -0.04, 0.26), 0.054, 0.042, mat=tights_mat))
        sk_l = build_quad_skate(parent_loc=(-0.06, 0.04, 0.0), rot=(0, 0, 0.18), scale=0.62, wheel_mat=wheel_mat, accent_mat=trim_mat, prefix=prefix + "_skL")
        sk_r = build_quad_skate(parent_loc=(0.10, -0.04, 0.14), rot=(0.35, 0, -0.35), scale=0.60, wheel_mat=wheel_mat, accent_mat=trim_mat, prefix=prefix + "_skR")
    else:
        # Dynamic artistic skating stride (left leg forward gliding, right leg gracefully extended back!)
        parts.extend(add_capsule(prefix + "_legL1", (-0.09, 0.02, 0.80), (-0.11, 0.20, 0.46), 0.074, 0.056, mat=tights_mat))
        parts.extend(add_capsule(prefix + "_legL2", (-0.11, 0.20, 0.46), (-0.12, 0.16, 0.15), 0.054, 0.042, mat=tights_mat))
        parts.extend(add_capsule(prefix + "_legR1", (0.09, -0.02, 0.80), (0.14, -0.22, 0.50), 0.074, 0.056, mat=tights_mat))
        parts.extend(add_capsule(prefix + "_legR2", (0.14, -0.22, 0.50), (0.17, -0.44, 0.26), 0.054, 0.042, mat=tights_mat))
        sk_l = build_quad_skate(parent_loc=(-0.12, 0.18, 0.0), rot=(0, 0, 0.08), scale=0.64, wheel_mat=wheel_mat, accent_mat=trim_mat, prefix=prefix + "_skL")
        sk_r = build_quad_skate(parent_loc=(0.17, -0.46, 0.15), rot=(0.45, 0, -0.22), scale=0.62, wheel_mat=wheel_mat, accent_mat=trim_mat, prefix=prefix + "_skR")

    for p in parts:
        p.parent = root
    sk_l.parent = root
    sk_r.parent = root
    return root


def render_skater_sprites():
    for cfg in SKATER_VARIANTS:
        reset_scene()
        setup_cycles(256, 256, samples=26, transparent=True, exposure=0.1)
        set_world((0.08, 0.06, 0.14, 1.0), strength=0.45)

        build_skater_figure(cfg, pose="glide", root_rot=(0, 0, 2.68), prefix=cfg["key"])

        # Elevated 3/4 arena broadcast orthographic camera for clean uniform rink sprites
        add_camera("Cam", loc=(0.0, -3.6, 3.3), target=(0.0, 0.0, 0.88), ortho=True, ortho_scale=2.25)
        add_area_light("Key", loc=(-2.8, -3.5, 4.6), target=(0, 0, 0.9), energy=260, color=(1.0, 0.96, 0.92), size=3.2)
        add_area_light("Fill", loc=(3.2, -2.0, 2.8), target=(0, 0, 0.9), energy=140, color=(0.76, 0.90, 1.0), size=3.5)
        add_area_light("Rim", loc=(0.6, 3.2, 3.4), target=(0, 0, 1.0), energy=220, color=(1.0, 0.72, 0.92), size=2.4)

        render_to(os.path.join(OUT_DIR, f"{cfg['key']}.png"))

    # Render Spin Showcase Sprite
    reset_scene()
    setup_cycles(256, 256, samples=26, transparent=True, exposure=0.12)
    set_world((0.08, 0.06, 0.16, 1.0), strength=0.45)
    build_skater_figure(SKATER_VARIANTS[0], pose="spin", root_rot=(0, 0, 2.85), prefix="spin")
    # Swirling golden ribbon ring around spin
    ring_mat = make_material("SpinTrail", (1.0, 0.84, 0.34, 1.0), metallic=0.8, roughness=0.15, emission=(1.0, 0.78, 0.25, 1.0), emission_strength=2.2)
    add_torus("Trail1", 0.56, 0.018, loc=(0, 0, 0.55), rot=(0.25, 0.15, 0), mat=ring_mat)
    add_torus("Trail2", 0.44, 0.014, loc=(0, 0, 1.08), rot=(-0.22, 0.25, 0), mat=ring_mat)
    add_camera("Cam", loc=(0.0, -3.6, 3.3), target=(0.0, 0.0, 0.92), ortho=True, ortho_scale=2.25)
    add_area_light("Key", loc=(-2.8, -3.5, 4.6), target=(0, 0, 0.9), energy=260, color=(1.0, 0.96, 0.92), size=3.2)
    add_area_light("Rim", loc=(1.5, 3.0, 3.2), target=(0, 0, 1.0), energy=240, color=(0.55, 0.95, 1.0), size=2.6)
    render_to(os.path.join(OUT_DIR, "skater_spin.png"))

    # Render Hero 3/4 Skater Portrait
    reset_scene()
    setup_cycles(512, 512, samples=36, transparent=True, exposure=0.1)
    set_world((0.06, 0.04, 0.12, 1.0), strength=0.4)
    build_skater_figure(SKATER_VARIANTS[0], pose="glide", root_rot=(0, 0, 2.55), prefix="hero_sk")
    add_camera("Cam", loc=(0.35, -3.55, 1.55), target=(0.0, 0.0, 0.92), ortho=False, lens=65.0)
    add_area_light("Key", loc=(-2.6, -3.2, 3.8), target=(0, 0, 0.9), energy=320, color=(1.0, 0.95, 0.88), size=3.0)
    add_area_light("Fill", loc=(3.2, -1.8, 2.2), target=(0, 0, 0.9), energy=180, color=(0.45, 0.85, 1.0), size=3.2)
    add_area_light("Rim", loc=(0.2, 3.0, 2.8), target=(0, 0, 1.1), energy=340, color=(1.0, 0.35, 0.78), size=2.2)
    render_to(os.path.join(OUT_DIR, "hero_skater.png"))


# ---------------------------------------------------------------------------
# 3. Render Portrait Hardwood Parquet Competition Arena Rink
# ---------------------------------------------------------------------------

def make_parquet_material():
    mat = bpy.data.materials.new("MapleParquet")
    nt = mat.node_tree
    nodes = nt.nodes
    links = nt.links
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = 0.17
    bsdf.inputs["Coat Weight"].default_value = 0.88
    bsdf.inputs["Coat Roughness"].default_value = 0.08
    bsdf.inputs["Specular IOR Level"].default_value = 0.62

    tex_coord = nodes.new("ShaderNodeTexCoord")
    mapping = nodes.new("ShaderNodeMapping")
    mapping.inputs["Scale"].default_value = (2.6, 0.65, 1.0)
    links.new(tex_coord.outputs["Object"], mapping.inputs["Vector"])

    # Brick texture creates staggered hardwood planks
    brick = nodes.new("ShaderNodeTexBrick")
    brick.offset = 0.5
    brick.inputs["Scale"].default_value = 5.5
    brick.inputs["Mortar Size"].default_value = 0.012
    brick.inputs["Mortar Smooth"].default_value = 0.25
    brick.inputs["Brick Width"].default_value = 0.95
    brick.inputs["Row Height"].default_value = 0.14
    brick.inputs["Color1"].default_value = (0.48, 0.27, 0.11, 1.0)  # Rich Honey Maple
    brick.inputs["Color2"].default_value = (0.36, 0.19, 0.08, 1.0)  # Warm Amber Oak
    brick.inputs["Mortar"].default_value = (0.14, 0.07, 0.03, 1.0)
    links.new(mapping.outputs["Vector"], brick.inputs["Vector"])

    # Subtle wood grain noise mixed into plank color
    grain_map = nodes.new("ShaderNodeMapping")
    grain_map.inputs["Scale"].default_value = (1.5, 18.0, 1.0)
    links.new(tex_coord.outputs["Object"], grain_map.inputs["Vector"])

    noise = nodes.new("ShaderNodeTexNoise")
    noise.inputs["Scale"].default_value = 4.0
    noise.inputs["Detail"].default_value = 6.0
    links.new(grain_map.outputs["Vector"], noise.inputs["Vector"])

    mix = nodes.new("ShaderNodeMix")
    mix.data_type = "RGBA"
    mix.blend_type = "MULTIPLY"
    mix.inputs["Factor"].default_value = 0.22
    links.new(brick.outputs["Color"], mix.inputs["A"])
    links.new(noise.outputs["Color"], mix.inputs["B"])
    links.new(mix.outputs["Result"], bsdf.inputs["Base Color"])

    bump = nodes.new("ShaderNodeBump")
    bump.inputs["Strength"].default_value = 0.07
    bump.inputs["Distance"].default_value = 0.01
    links.new(brick.outputs["Fac"], bump.inputs["Height"])
    links.new(bump.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def add_rounded_rect_frame(name, rx, ry, corner_r, width, height, z=0.01, mat=None):
    """Build a crisp rounded-rectangle rink boundary strip or dasher wall."""
    pts = []
    segs = 10
    corners = [
        (rx - corner_r, ry - corner_r, 0.0),
        (-(rx - corner_r), ry - corner_r, math.pi * 0.5),
        (-(rx - corner_r), -(ry - corner_r), math.pi),
        (rx - corner_r, -(ry - corner_r), math.pi * 1.5),
    ]
    for cx, cy, start_a in corners:
        for i in range(segs + 1):
            a = start_a + (math.pi * 0.5) * (i / segs)
            pts.append((cx + corner_r * math.cos(a), cy + corner_r * math.sin(a)))

    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    n = len(pts)
    outer_b, inner_b, outer_t, inner_t = [], [], [], []
    for i in range(n):
        p_prev = Vector(pts[(i - 1) % n])
        p_curr = Vector(pts[i])
        p_next = Vector(pts[(i + 1) % n])
        tang = (p_next - p_prev).normalized()
        norm = Vector((tang.y, -tang.x))
        po = p_curr + norm * (width * 0.5)
        pi = p_curr - norm * (width * 0.5)
        outer_b.append(bm.verts.new((po.x, po.y, z)))
        inner_b.append(bm.verts.new((pi.x, pi.y, z)))
        outer_t.append(bm.verts.new((po.x, po.y, z + height)))
        inner_t.append(bm.verts.new((pi.x, pi.y, z + height)))

    for i in range(n):
        ni = (i + 1) % n
        bm.faces.new((outer_t[i], outer_t[ni], inner_t[ni], inner_t[i]))
        bm.faces.new((outer_b[i], outer_b[ni], outer_t[ni], outer_t[i]))
        bm.faces.new((inner_t[i], inner_t[ni], inner_b[ni], inner_b[i]))
    bm.to_mesh(mesh)
    bm.free()
    obj = bpy.data.objects.new(name, mesh)
    link_obj(obj)
    shade_smooth(obj)
    if mat:
        assign_mat(obj, mat)
    return obj


def render_parquet_rink():
    reset_scene()
    setup_cycles(900, 1080, samples=32, transparent=False, exposure=-0.05)
    set_world((0.03, 0.02, 0.07, 1.0), strength=0.30)

    # Outer dark stadium surround floor
    stadium_mat = make_material("StadiumFloor", (0.04, 0.03, 0.09, 1.0), metallic=0.25, roughness=0.48)
    add_box("StadiumBase", (18.0, 22.0, 0.2), loc=(0, 0, -0.14), bevel=0.0, mat=stadium_mat)

    # Main Varnished Maple Parquet Rink Floor
    parquet_mat = make_parquet_material()
    add_box("RinkFloor", (8.2, 10.2, 0.08), loc=(0, 0, -0.04), bevel=0.0, mat=parquet_mat)

    # Competition Painted Line Markings
    ivory_mat = make_material("IvoryLine", (0.98, 0.95, 0.88, 1.0), metallic=0.1, roughness=0.2, coat=0.7, emission=(0.98, 0.95, 0.88, 1.0), emission_strength=0.18)
    gold_line = make_material("GoldLine", (0.98, 0.78, 0.28, 1.0), metallic=0.85, roughness=0.18, emission=(0.98, 0.78, 0.28, 1.0), emission_strength=0.25)
    cyan_line = make_material("CyanLine", (0.20, 0.86, 0.98, 1.0), metallic=0.4, roughness=0.18, emission=(0.20, 0.86, 0.98, 1.0), emission_strength=0.35)

    # Outer Competition Track Boundary
    add_rounded_rect_frame("TrackOuter", 3.55, 4.55, 1.25, 0.07, 0.008, z=0.002, mat=ivory_mat)
    add_rounded_rect_frame("TrackInner", 3.30, 4.30, 1.10, 0.035, 0.006, z=0.002, mat=gold_line)

    # Center Precision Medallion Circles & Star
    add_torus("CenterOuterRing", 1.38, 0.022, loc=(0, 0, 0.005), scale=(1, 1, 0.2), mat=gold_line)
    add_torus("CenterInnerRing", 0.72, 0.016, loc=(0, 0, 0.005), scale=(1, 1, 0.2), mat=ivory_mat)
    add_star_mesh("CenterEmblem", 0.56, 0.22, 0.01, points=8, loc=(0, 0, 0.006), mat=gold_line)

    # Judge Zone Circles (Top & Bottom ends)
    for sy in (-2.75, 2.75):
        add_torus(f"EndCircle_{sy}", 0.85, 0.015, loc=(0, sy, 0.005), scale=(1, 1, 0.2), mat=cyan_line)
        add_cylinder(f"EndDot_{sy}", 0.08, 0.006, loc=(0, sy, 0.004), mat=gold_line)

    # Center horizontal midline
    add_box("MidLine", (6.8, 0.04, 0.006), loc=(0, 0, 0.003), bevel=0.0, mat=ivory_mat)

    # Glossy Navy Arena Dasher Boards + Glowing LED Rail
    wall_mat = make_material("DasherWall", (0.07, 0.06, 0.18, 1.0), metallic=0.35, roughness=0.24, coat=0.7)
    led_gold = make_material("LedRail", (1.0, 0.76, 0.28, 1.0), emission=(1.0, 0.76, 0.28, 1.0), emission_strength=3.2)
    led_pink = make_material("LedPink", (0.98, 0.26, 0.68, 1.0), emission=(0.98, 0.26, 0.68, 1.0), emission_strength=2.8)

    add_rounded_rect_frame("DasherBoard", 4.02, 5.02, 1.55, 0.22, 0.34, z=0.0, mat=wall_mat)
    add_rounded_rect_frame("DasherLEDTop", 3.92, 4.92, 1.50, 0.05, 0.04, z=0.34, mat=led_gold)
    add_rounded_rect_frame("DasherLEDBase", 3.88, 4.88, 1.48, 0.035, 0.035, z=0.04, mat=led_pink)

    # Overhead Portrait Broadcast Camera (subtle 10° arena depth tilt for 3D richness while keeping exact top-down mapping!)
    add_camera("RinkCam", loc=(0.0, -1.05, 11.4), target=(0.0, 0.0, 0.0), ortho=True, ortho_scale=10.65)

    # Rich Multi-Zone Stadium Spotlights casting reflections on the varnished wood!
    add_area_light("CenterSpot", loc=(0.0, 0.4, 7.2), target=(0, 0, 0), energy=1550, color=(1.0, 0.94, 0.84), size=3.4)
    add_area_light("TopRim", loc=(-2.8, 4.6, 5.5), target=(0, 1.2, 0), energy=850, color=(0.45, 0.85, 1.0), size=3.2)
    add_area_light("BotRim", loc=(2.8, -4.6, 5.5), target=(0, -1.2, 0), energy=820, color=(1.0, 0.42, 0.76), size=3.2)
    add_area_light("SideFill", loc=(4.8, 0.0, 4.8), target=(0, 0, 0), energy=520, color=(1.0, 0.86, 0.68), size=4.0)

    render_to(os.path.join(OUT_DIR, "rink_parquet.png"))


# ---------------------------------------------------------------------------
# 4. Render Hero Title Arena Banner (16 Skaters in Starburst around World Cup Emblem)
# ---------------------------------------------------------------------------

def render_hero_arena():
    reset_scene()
    setup_cycles(840, 480, samples=34, transparent=False, exposure=0.05)
    set_world((0.03, 0.02, 0.08, 1.0), strength=0.35)

    # Circular Glossy Maple Stage
    parquet_mat = make_parquet_material()
    add_cylinder("StageFloor", 5.8, 0.14, loc=(0, 0, -0.07), segs=64, mat=parquet_mat)

    gold_emit = make_material("HeroGoldEmit", (1.0, 0.80, 0.28, 1.0), metallic=0.9, roughness=0.14, emission=(1.0, 0.78, 0.26, 1.0), emission_strength=2.6)
    cyan_emit = make_material("HeroCyanEmit", (0.20, 0.92, 1.0, 1.0), emission=(0.20, 0.92, 1.0, 1.0), emission_strength=2.4)
    pink_emit = make_material("HeroPinkEmit", (1.0, 0.24, 0.68, 1.0), emission=(1.0, 0.24, 0.68, 1.0), emission_strength=2.2)
    gold_solid = make_material("HeroGold", (0.99, 0.80, 0.28, 1.0), metallic=0.96, roughness=0.14, coat=0.5)

    # Concentric Glowing Arena Rings
    add_torus("RingOuter", 4.15, 0.035, loc=(0, 0, 0.02), mat=gold_emit)
    add_torus("RingMid", 2.55, 0.028, loc=(0, 0, 0.02), mat=cyan_emit)
    add_torus("RingInner", 1.20, 0.022, loc=(0, 0, 0.02), mat=pink_emit)

    # 16 Synchronized Skaters in a Twin-Ring Starburst Formation!
    for i in range(16):
        cfg = SKATER_VARIANTS[i % 4]
        if i < 8:
            ang = 2.0 * math.pi * i / 8.0 + math.pi * 0.125
            r = 2.55
        else:
            ang = 2.0 * math.pi * (i - 8) / 8.0
            r = 4.10
        x = r * math.cos(ang)
        y = r * math.sin(ang)
        # Facing tangent clockwise like a synchronized spinning wheel!
        rot_z = ang - math.pi * 0.5
        build_skater_figure(cfg, pose="glide", root_loc=(x, y, 0.0), root_rot=(0, 0, rot_z), scale=0.62, prefix=f"hsk{i}")

    # Floating Center World Cup Star Crown
    add_star_mesh("CenterStar", 0.72, 0.28, 0.16, points=8, loc=(0, 0, 1.45), rot=(math.pi * 0.5, 0, 0.3), mat=gold_solid)
    add_torus("StarOrbit1", 0.92, 0.024, loc=(0, 0, 1.45), rot=(0.55, 0.3, 0), mat=cyan_emit)
    add_torus("StarOrbit2", 0.92, 0.024, loc=(0, 0, 1.45), rot=(-0.55, -0.3, 0.5), mat=pink_emit)

    add_camera("HeroCam", loc=(0.0, -7.8, 4.35), target=(0.0, 0.2, 0.85), ortho=False, lens=36.0)
    add_area_light("SpotMain", loc=(0.0, -2.5, 7.5), target=(0, 0, 0.6), energy=1800, color=(1.0, 0.94, 0.82), size=3.5)
    add_area_light("SpotPink", loc=(-6.5, 3.0, 4.8), target=(0, 0, 0.8), energy=1150, color=(1.0, 0.28, 0.72), size=3.0)
    add_area_light("SpotCyan", loc=(6.5, 3.0, 4.8), target=(0, 0, 0.8), energy=1150, color=(0.24, 0.88, 1.0), size=3.0)
    add_area_light("BackGold", loc=(0.0, 7.0, 3.6), target=(0, 0, 1.1), energy=950, color=(1.0, 0.82, 0.38), size=4.0)

    render_to(os.path.join(OUT_DIR, "hero_arena.png"))


# ---------------------------------------------------------------------------
# 5. Render 3D World Cup Trophy & Gold/Silver/Bronze Medals
# ---------------------------------------------------------------------------

def render_world_cup_trophy():
    reset_scene()
    setup_cycles(512, 512, samples=36, transparent=True, exposure=0.1)
    set_world((0.05, 0.04, 0.10, 1.0), strength=0.45)

    gold = make_material("TrophyGold", (1.0, 0.80, 0.26, 1.0), metallic=0.97, roughness=0.14, coat=0.5)
    rose_gold = make_material("RoseGold", (0.98, 0.58, 0.42, 1.0), metallic=0.95, roughness=0.18)
    obsidian = make_material("Obsidian", (0.06, 0.05, 0.11, 1.0), metallic=0.25, roughness=0.16, coat=0.9)
    crystal = make_material("CrystalGlobe", (0.62, 0.92, 1.0, 1.0), metallic=0.05, roughness=0.08, transmission=0.72, coat=0.9, emission=(0.18, 0.72, 1.0, 1.0), emission_strength=0.45)

    # Octagonal Obsidian Pedestal
    add_cone("Base1", 0.78, 0.72, 0.34, loc=(0, 0, 0.17), segs=8, mat=obsidian)
    add_cone("Base2", 0.64, 0.56, 0.22, loc=(0, 0, 0.44), segs=8, mat=obsidian)
    add_torus("BaseTrim", 0.66, 0.032, loc=(0, 0, 0.34), mat=gold)
    add_box("Plaque", (0.54, 0.06, 0.18), loc=(0, -0.68, 0.19), bevel=0.015, mat=gold)

    # Sculpted Fluted Cup Stem & Goblet
    add_cone("Stem1", 0.36, 0.16, 0.42, loc=(0, 0, 0.72), segs=24, mat=gold)
    add_torus("StemRing", 0.22, 0.045, loc=(0, 0, 0.96), mat=rose_gold)
    add_cone("CupLower", 0.18, 0.58, 0.72, loc=(0, 0, 1.34), segs=32, mat=gold)
    add_torus("CupRim", 0.58, 0.048, loc=(0, 0, 1.70), mat=gold)

    # Sweeping Helical Sculpted Ribbons / Handles
    for sx in (-1, 1):
        add_torus(f"Handle{sx}", 0.46, 0.052, loc=(sx * 0.52, 0, 1.44), rot=(math.pi * 0.5, 0, sx * 0.18), scale=(0.82, 1.0, 1.25), mat=gold)

    # Crystalline World Globe & 8-Point Star Crown
    add_sphere("Globe", 0.44, loc=(0, 0, 1.98), mat=crystal)
    add_torus("OrbitWheel", 0.64, 0.026, loc=(0, 0, 1.98), rot=(0.55, 0.35, 0), mat=gold)
    # 4 miniature quad wheels orbiting the globe!
    for i in range(4):
        a = i * math.pi * 0.5 + 0.4
        wx = 0.64 * math.cos(a)
        wy = 0.64 * math.sin(a) * 0.85
        wz = 1.98 + 0.64 * math.sin(a) * 0.52
        add_cylinder(f"OrbWheel{i}", 0.08, 0.055, loc=(wx, wy, wz), rot=(0.5, a, 0), mat=rose_gold)
    add_star_mesh("CrownStar", 0.34, 0.14, 0.09, points=8, loc=(0, 0, 2.58), rot=(math.pi * 0.5, 0, 0), mat=gold)

    add_camera("Cam", loc=(0.0, -4.6, 1.65), target=(0.0, 0.0, 1.35), ortho=False, lens=55.0)
    add_area_light("Key", loc=(-3.2, -4.0, 4.2), target=(0, 0, 1.4), energy=420, color=(1.0, 0.95, 0.84), size=3.2)
    add_area_light("Fill", loc=(3.6, -2.2, 2.8), target=(0, 0, 1.4), energy=260, color=(0.55, 0.88, 1.0), size=3.0)
    add_area_light("Rim", loc=(0.2, 3.6, 3.4), target=(0, 0, 1.7), energy=360, color=(1.0, 0.45, 0.78), size=2.6)

    render_to(os.path.join(OUT_DIR, "trophy_worldcup.png"))


def render_medals():
    specs = [
        ("medal_gold",   (1.00, 0.80, 0.22, 1.0), (0.86, 0.12, 0.34, 1.0)),
        ("medal_silver", (0.86, 0.90, 0.97, 1.0), (0.14, 0.48, 0.92, 1.0)),
        ("medal_bronze", (0.86, 0.48, 0.24, 1.0), (0.46, 0.18, 0.78, 1.0)),
    ]
    for name, metal_col, ribbon_col in specs:
        reset_scene()
        setup_cycles(256, 256, samples=26, transparent=True, exposure=0.1)
        set_world((0.05, 0.04, 0.10, 1.0), strength=0.45)

        metal = make_material(name + "_m", metal_col, metallic=0.96, roughness=0.16, coat=0.4)
        ribbon = make_material(name + "_r", ribbon_col, metallic=0.15, roughness=0.35, sheen=0.6)

        # V-shaped silk ribbon
        add_box("RibL", (0.28, 0.04, 1.1), loc=(-0.26, 0.04, 0.82), rot=(0, 0.34, 0), bevel=0.01, mat=ribbon)
        add_box("RibR", (0.28, 0.04, 1.1), loc=(0.26, 0.04, 0.82), rot=(0, -0.34, 0), bevel=0.01, mat=ribbon)
        # Medallion disc + embossed rim + star
        add_cylinder("Disc", 0.56, 0.10, loc=(0, 0, 0.0), rot=(math.pi * 0.5, 0, 0), segs=40, mat=metal)
        add_torus("Rim", 0.56, 0.055, loc=(0, 0, 0.0), rot=(math.pi * 0.5, 0, 0), mat=metal)
        add_star_mesh("Star", 0.36, 0.15, 0.08, points=5, loc=(0, -0.06, 0.0), rot=(math.pi * 0.5, 0, 0), mat=metal)

        add_camera("Cam", loc=(0.0, -3.4, 0.38), target=(0.0, 0.0, 0.25), ortho=False, lens=55.0)
        add_area_light("Key", loc=(-2.2, -3.0, 2.8), target=(0, 0, 0.2), energy=280, color=(1.0, 0.96, 0.88), size=2.6)
        add_area_light("Fill", loc=(2.4, -2.0, 1.8), target=(0, 0, 0.2), energy=150, color=(0.70, 0.90, 1.0), size=2.6)
        render_to(os.path.join(OUT_DIR, f"{name}.png"))


# ---------------------------------------------------------------------------
# 6. Render 3D Push & Balance Tactile Badges
# ---------------------------------------------------------------------------

def render_action_badges():
    # PUSH Badge (fiery amber-gold speed ring + double upward chevrons)
    reset_scene()
    setup_cycles(256, 256, samples=24, transparent=True, exposure=0.1)
    set_world((0.06, 0.03, 0.05, 1.0), strength=0.4)
    gold = make_material("PushGold", (1.0, 0.68, 0.12, 1.0), metallic=0.88, roughness=0.16, emission=(1.0, 0.56, 0.10, 1.0), emission_strength=0.9)
    coral = make_material("PushCoral", (1.0, 0.28, 0.18, 1.0), metallic=0.6, roughness=0.18, emission=(1.0, 0.26, 0.14, 1.0), emission_strength=0.6)
    add_torus("Ring", 0.78, 0.075, loc=(0, 0, 0), rot=(math.pi * 0.5, 0, 0), mat=coral)
    for zi in (-0.20, 0.24):
        add_box(f"ChevL{zi}", (0.50, 0.14, 0.16), loc=(-0.18, 0, zi), rot=(0, -0.62, 0), bevel=0.03, mat=gold)
        add_box(f"ChevR{zi}", (0.50, 0.14, 0.16), loc=(0.18, 0, zi), rot=(0, 0.62, 0), bevel=0.03, mat=gold)
    add_camera("Cam", loc=(0.0, -3.0, 0.25), target=(0, 0, 0), ortho=False, lens=55.0)
    add_area_light("Key", loc=(-2.0, -2.5, 2.6), target=(0, 0, 0), energy=260, color=(1.0, 0.9, 0.72), size=2.4)
    add_area_light("Rim", loc=(2.2, 1.8, 2.0), target=(0, 0, 0), energy=180, color=(1.0, 0.45, 0.2), size=2.0)
    render_to(os.path.join(OUT_DIR, "badge_push.png"))

    # BALANCE Badge (iridescent cyan gyroscopic rings + floating diamond core)
    reset_scene()
    setup_cycles(256, 256, samples=24, transparent=True, exposure=0.1)
    set_world((0.02, 0.05, 0.09, 1.0), strength=0.4)
    cyan = make_material("BalCyan", (0.16, 0.90, 1.0, 1.0), metallic=0.72, roughness=0.14, emission=(0.14, 0.84, 1.0, 1.0), emission_strength=0.9)
    pearl = make_material("BalPearl", (0.94, 0.97, 1.0, 1.0), metallic=0.85, roughness=0.12, coat=0.7)
    add_torus("GyroOuter", 0.78, 0.065, loc=(0, 0, 0), rot=(math.pi * 0.5, 0, 0), mat=cyan)
    add_torus("GyroMid", 0.54, 0.048, loc=(0, 0, 0), rot=(0.45, 0.52, 0.2), mat=pearl)
    add_torus("GyroInner", 0.54, 0.048, loc=(0, 0, 0), rot=(-0.45, -0.52, 0.2), mat=cyan)
    add_star_mesh("CoreGem", 0.28, 0.14, 0.18, points=4, loc=(0, 0, 0), rot=(math.pi * 0.5, 0, 0), mat=pearl)
    add_camera("Cam", loc=(0.0, -3.0, 0.25), target=(0, 0, 0), ortho=False, lens=55.0)
    add_area_light("Key", loc=(-2.0, -2.5, 2.6), target=(0, 0, 0), energy=260, color=(0.82, 0.96, 1.0), size=2.4)
    add_area_light("Rim", loc=(2.2, 1.8, 2.0), target=(0, 0, 0), energy=200, color=(0.35, 0.85, 1.0), size=2.0)
    render_to(os.path.join(OUT_DIR, "badge_balance.png"))


# ---------------------------------------------------------------------------
# 7. Render Hero 3D Quad Roller Skate Emblem & PWA Icons (512, 192, maskable, apple-touch)
# ---------------------------------------------------------------------------

def render_skate_and_icons():
    # 7a. Transparent Hero 3D Quad Roller Skate Emblem
    reset_scene()
    setup_cycles(512, 512, samples=36, transparent=True, exposure=0.12)
    set_world((0.06, 0.04, 0.14, 1.0), strength=0.45)

    w_mat = make_material("IconWheel", (0.18, 0.90, 1.0, 1.0), metallic=0.15, roughness=0.14, coat=0.9, emission=(0.14, 0.82, 1.0, 1.0), emission_strength=0.45)
    g_mat = make_material("IconGold", (1.0, 0.78, 0.26, 1.0), metallic=0.95, roughness=0.14, coat=0.6)
    build_quad_skate(parent_loc=(0, 0, -0.05), rot=(0.08, 0.0, -1.18), scale=1.9, wheel_mat=w_mat, accent_mat=g_mat, prefix="emblem")
    # Sweeping sparkle ring behind skate
    halo_mat = make_material("HaloPink", (1.0, 0.28, 0.68, 1.0), emission=(1.0, 0.28, 0.68, 1.0), emission_strength=2.2)
    add_torus("Halo", 0.95, 0.025, loc=(0, 0.12, 0.48), rot=(1.25, 0.35, 0.15), mat=halo_mat)

    add_camera("Cam", loc=(0.0, -3.1, 1.05), target=(0.0, 0.0, 0.50), ortho=False, lens=52.0)
    add_area_light("Key", loc=(-2.6, -3.0, 3.4), target=(0, 0, 0.5), energy=340, color=(1.0, 0.96, 0.90), size=2.8)
    add_area_light("Fill", loc=(3.0, -1.8, 2.2), target=(0, 0, 0.5), energy=200, color=(0.45, 0.88, 1.0), size=2.8)
    add_area_light("Rim", loc=(0.5, 2.8, 2.6), target=(0, 0, 0.6), energy=320, color=(1.0, 0.36, 0.78), size=2.4)
    render_to(os.path.join(OUT_DIR, "skate_emblem.png"))

    # 7b. Full-bleed Luxury App Icon (512x512, 192x192, apple-touch-icon 180x180, maskable 512x512)
    def render_app_icon(filename, size, cam_dist=3.25):
        reset_scene()
        setup_cycles(size, size, samples=30, transparent=False, exposure=0.1)
        set_world((0.05, 0.03, 0.12, 1.0), strength=0.6)

        # Deep midnight-violet studio backdrop wall behind the skate (keeps camera unobstructed!)
        bg_mat = make_material("IconBG", (0.06, 0.03, 0.16, 1.0), metallic=0.25, roughness=0.38, coat=0.4)
        add_box("Backdrop", (12.0, 0.2, 12.0), loc=(0, 1.85, 0.5), bevel=0.0, mat=bg_mat)
        # Golden circular studio crest ring
        ring_g = make_material("IconRingGold", (1.0, 0.80, 0.28, 1.0), metallic=0.95, roughness=0.14, emission=(1.0, 0.76, 0.24, 1.0), emission_strength=1.4)
        ring_p = make_material("IconRingPink", (1.0, 0.26, 0.68, 1.0), emission=(1.0, 0.26, 0.68, 1.0), emission_strength=1.8)
        add_torus("CrestOuter", 1.15, 0.042, loc=(0, 0.35, 0.52), rot=(math.pi * 0.5, 0, 0), mat=ring_g)
        add_torus("CrestInner", 0.96, 0.022, loc=(0, 0.30, 0.52), rot=(math.pi * 0.5, 0, 0), mat=ring_p)

        w_m = make_material("IW", (0.18, 0.92, 1.0, 1.0), metallic=0.12, roughness=0.12, coat=0.9, emission=(0.14, 0.85, 1.0, 1.0), emission_strength=0.65)
        g_m = make_material("IG", (1.0, 0.80, 0.26, 1.0), metallic=0.96, roughness=0.14, coat=0.6)
        build_quad_skate(parent_loc=(0.02, -0.05, -0.02), rot=(0.06, 0.0, -1.16), scale=1.78, wheel_mat=w_m, accent_mat=g_m, prefix="ico")

        add_camera("Cam", loc=(0.0, -cam_dist, 0.92), target=(0.0, 0.0, 0.52), ortho=False, lens=50.0)
        add_area_light("Key", loc=(-2.6, -3.2, 3.2), target=(0, 0, 0.5), energy=360, color=(1.0, 0.96, 0.90), size=2.8)
        add_area_light("Fill", loc=(2.8, -1.6, 2.0), target=(0, 0, 0.5), energy=220, color=(0.45, 0.88, 1.0), size=2.6)
        add_area_light("Rim", loc=(0.0, 1.8, 2.8), target=(0, 0, 0.55), energy=340, color=(1.0, 0.32, 0.78), size=2.6)
        render_to(os.path.join(ICONS_DIR, filename))

    render_app_icon("icon-512.png", 512, cam_dist=3.35)
    render_app_icon("icon-192.png", 192, cam_dist=3.35)
    render_app_icon("apple-touch-icon.png", 180, cam_dist=3.35)
    render_app_icon("icon-maskable-512.png", 512, cam_dist=4.15)


# ---------------------------------------------------------------------------
# Entry Point
# ---------------------------------------------------------------------------

def main():
    print("=== Syncro Roller Cup: Building Blender 5.3 3D Assets ===")
    render_skater_sprites()
    render_parquet_rink()
    render_hero_arena()
    render_world_cup_trophy()
    render_medals()
    render_action_badges()
    render_skate_and_icons()
    print("=== All Blender 3D Assets Rendered Successfully ===")


if __name__ == "__main__":
    main()
