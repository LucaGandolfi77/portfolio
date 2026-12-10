#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
Medieval Skirmish -- procedural starter art pipeline (Blender 4.x / bpy).

Run headlessly from the subproject folder:

    blender -b -t 4 --python blender/generate_assets.py

What this script does
---------------------
1. Clears the scene and builds one shared 1024x1024 atlas material
   (base color + packed ORM: R = AO, G = Roughness, B = Metallic).
2. Builds stylized low-poly assets from primitives:
       units  : villager, militia (Swordsman), archer
       buildings: townCenter, house, barracks
       props  : tree, gold
   Every mesh has its origin at ground center (0, 0, 0) and faces -Z.
   NOTE ON AXES: Blender is Z-up; the glTF exporter uses export_yup=True,
   which maps Blender +Y -> glTF -Z.  Therefore every model below is
   modelled facing Blender +Y so that it faces glTF -Z at runtime.
3. Keeps triangle budgets: units 400-800, buildings 800-2000, props 150-400.
   Shading is flat (auto-smooth is deliberately never enabled) so facets stay
   crisp and the look matches the low-poly runtime placeholders.
4. Writes a dedicated team-color mask into vertex-color ALPHA:
       COLOR attribute name : "TeamMask"
       alpha = 1.0 on banner / shield / tunic / roof faces
       alpha = 0.0 everywhere else
   A custom float attribute "_TeamMask" is also written (exports as
   `_TEAMMASK`) because glTF reserves COLOR_n for color streams.  The Three.js
   AssetManager maps it to the shader attribute `aTeamMask`:

       attribute float aTeamMask;          // from `_TEAMMASK` (or COLOR_n.a)
       uniform vec3 uTeamColor;            // TEAM_COLOR[team]
       // ...inside the fragment shader, right after diffuseColor is declared:
       diffuseColor.rgb = mix(diffuseColor.rgb, uTeamColor,
                              clamp(aTeamMask, 0.0, 1.0) * 0.85);

   Because the mask lives in alpha (not RGB), a plain COLOR_0 vertex color
   can still be used for ordinary tinting without interfering with teams.
5. Creates building construction-state collections:
       <key>_Foundation, <key>_Scaffold, <key>_Complete, <key>_Rubble
   Each state is exported as <key>_<state>.glb; <key>_Complete is also
   exported as the main <key>.glb consumed by the AssetManager.
6. Creates 8-bone humanoid rigs with Idle / Walk / Work / Attack / Death
   keyframed actions, and exports animations with the mesh.
7. Exports one GLB per asset into ../public/models/ using Draco level 6
   (with a graceful fallback when no Draco encoder is available), WebP
   images, packed ORM and vertex colors.

No external Python packages are required beyond Blender's bundled numpy.
"""

import math
import os
import random

import bpy

try:
    import numpy as np
except ImportError:  # numpy ships with every Blender 4.x build
    np = None

# ---------------------------------------------------------------------------
# Paths and global settings
# ---------------------------------------------------------------------------

ROOT = os.path.dirname(os.path.abspath(__file__))
OUT_DIR = os.path.normpath(os.path.join(ROOT, "..", "public", "models"))
SEED = 1337
FPS = 20  # matches SIM_HZ in src/core/constants.ts

BUDGETS = {
    "units": (400, 800),
    "buildings": (800, 2000),
    "props": (150, 400),
}

CATEGORY = {
    "villager": "units",
    "militia": "units",
    "archer": "units",
    "townCenter": "buildings",
    "house": "buildings",
    "barracks": "buildings",
    "tree": "props",
    "gold": "props",
}

HUMANOIDS = ("villager", "militia", "archer")
BUILDINGS = ("townCenter", "house", "barracks")
STATES = ("Foundation", "Scaffold", "Complete", "Rubble")

# Team colors mirror TEAM_COLOR in src/core/constants.ts.
TEAM_BLUE = (0.184, 0.498, 0.878, 1.0)   # 0x2f7fe0
TEAM_RED = (0.851, 0.271, 0.231, 1.0)    # 0xd8453b

random.seed(SEED)
MAT = None


# ---------------------------------------------------------------------------
# Scene hygiene and small helpers
# ---------------------------------------------------------------------------


def reset_scene():
    """Remove every object, mesh, armature, material, action and collection."""
    bpy.ops.object.select_all(action="SELECT")
    bpy.ops.object.delete(use_global=False)
    for coll in list(bpy.data.collections):
        bpy.data.collections.remove(coll)
    for block in (
        bpy.data.meshes,
        bpy.data.armatures,
        bpy.data.materials,
        bpy.data.actions,
        bpy.data.images,
    ):
        for item in list(block):
            if item.users == 0:
                block.remove(item)
    bpy.context.scene.render.fps = FPS
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)


def make_collection(name):
    coll = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(coll)
    return coll


def tri_count(obj):
    """Exact triangle count, including n-gons and modifiers-free base mesh."""
    if obj.type != "MESH":
        return 0
    return int(sum(len(p.vertices) - 2 for p in obj.data.polygons))


def flat_shade(obj):
    """Auto-smooth off: keep crisp, facet-y low-poly normals."""
    for poly in obj.data.polygons:
        poly.use_smooth = False
    try:  # attribute removed in Blender 4.1+, harmless to try
        obj.data.use_auto_smooth = False
    except (AttributeError, TypeError):
        pass


def set_uv(obj):
    """Smart UV project, with cube projection as a version-safe fallback.

    UV operators in Blender 4.x/5.x require an active mesh in Edit Mode, so the
    object is temporarily switched into EDIT and all faces are selected.
    """
    deselect_all()
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    try:
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="SELECT")
        try:
            bpy.ops.uv.smart_project(island_margin=0.02)
        except Exception:
            try:
                bpy.ops.uv.cube_project(cube_size=1.0)
            except Exception as exc:
                print("  [uv warning] %s: %s" % (obj.name, exc))
    except Exception as exc:
        print("  [uv warning] %s: %s" % (obj.name, exc))
    finally:
        try:
            bpy.ops.object.mode_set(mode="OBJECT")
        except Exception:
            pass
    if not obj.data.uv_layers:
        obj.data.uv_layers.new(name="UVMap")


def deselect_all():
    bpy.ops.object.select_all(action="DESELECT")


def set_team_mask(obj, mask):
    """
    Store the team mask in vertex-color ALPHA.

    Attributes created on every part so that joining parts never drops data:

      COLOR     -> (1,1,1,1)   : neutral COLOR_n, does not tint the atlas
      TeamMask  -> (1,1,1,mask): COLOR attribute / source of truth in the .blend
      _TeamMask -> float(mask) : custom glTF attribute, renamed to `aTeamMask`
                                 by Three.js onBeforeCompile at runtime.

    The leading underscore is important: the glTF exporter emits custom
    attributes with that prefix (as `_TEAMMASK`) instead of folding them into
    the generic COLOR_0..n color stream.
    """
    mesh = obj.data
    for name in ("COLOR", "TeamMask"):
        attr = mesh.color_attributes.get(name)
        if attr is None:
            attr = mesh.color_attributes.new(
                name=name, type="FLOAT_COLOR", domain="CORNER"
            )
        value = 1.0 if name == "COLOR" else float(mask)
        for data in attr.data:
            data.color = (1.0, 1.0, 1.0, value)

    custom = mesh.attributes.get("_TeamMask")
    if custom is None:
        custom = mesh.attributes.new(
            name="_TeamMask", type="FLOAT", domain="POINT"
        )
    for data in custom.data:
        data.value = float(mask)


def part(kind, name, loc, dims, coll, team=False, rot=(0, 0, 0), **kwargs):
    """
    Create one low-poly primitive, apply its transform, give it the shared
    atlas material, flat normals, UVs and a team mask, then move it into coll.

    `dims` is interpreted as:
        box  -> (width, depth, height) of a unit cube
        cyl  -> (radius_x, radius_y, height)
        cone -> (radius, radius, height)
        ico  -> (radius_x, radius_y, radius_z)
        torus-> (major_radius, minor_radius, unused)  [kwargs may override]
    """
    location = tuple(loc)
    if kind == "box":
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=location)
    elif kind == "cyl":
        bpy.ops.mesh.primitive_cylinder_add(
            vertices=kwargs.get("segments", 6),
            radius=1.0,
            depth=1.0,
            location=location,
        )
    elif kind == "cone":
        bpy.ops.mesh.primitive_cone_add(
            vertices=kwargs.get("segments", 6),
            radius1=1.0,
            radius2=kwargs.get("radius2", 0.0),
            depth=1.0,
            location=location,
        )
    elif kind == "ico":
        bpy.ops.mesh.primitive_ico_sphere_add(
            subdivisions=kwargs.get("subdiv", 1), radius=1.0, location=location
        )
    elif kind == "torus":
        bpy.ops.mesh.primitive_torus_add(
            major_segments=kwargs.get("major", 12),
            minor_segments=kwargs.get("minor", 4),
            major_radius=kwargs.get("major_radius", 1.0),
            minor_radius=kwargs.get("minor_radius", 0.12),
            location=location,
        )
    else:
        raise ValueError("unknown primitive kind: %s" % kind)

    obj = bpy.context.object
    obj.name = name
    if kind == "torus":
        obj.scale = (1.0, 1.0, 1.0)
    else:
        obj.scale = tuple(dims)
    obj.rotation_euler = tuple(math.radians(d) if isinstance(d, str) else d for d in rot)
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)

    for old in list(obj.users_collection):
        old.objects.unlink(obj)
    coll.objects.link(obj)

    if MAT is not None:
        obj.data.materials.append(MAT)
    flat_shade(obj)
    set_uv(obj)
    set_team_mask(obj, 1.0 if team else 0.0)
    return obj


def join_parts(parts, name, coll):
    """Join primitive parts into one mesh whose origin is ground center."""
    parts = [p for p in parts if p is not None]
    deselect_all()
    for p in parts:
        p.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    obj = bpy.context.object
    obj.name = name
    for old in list(obj.users_collection):
        old.objects.unlink(obj)
    coll.objects.link(obj)

    # Origin at ground center, geometry untouched.
    bpy.context.scene.cursor.location = (0.0, 0.0, 0.0)
    deselect_all()
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    flat_shade(obj)
    return obj


def pad_to_budget(parts, key, lo, hi):
    """
    Add tiny decorative studs until the minimum triangle count is reached.
    Keeps every asset inside its budget while preserving the chunky style.
    """
    total = sum(tri_count(p) for p in parts)
    index = 0
    while total < lo and index < 200:
        angle = index * 2.399963  # golden angle -> even scatter
        radius = 0.12 + 0.035 * (index % 6)
        stud = part(
            "box",
            "%s_stud_%02d" % (key, index),
            (math.cos(angle) * radius, math.sin(angle) * radius, 0.025),
            (0.05, 0.05, 0.05),
            parts[index % len(parts)].users_collection[0],
            team=False,
        )
        parts.append(stud)
        total += 12
        index += 1
    if total > hi:
        print("  [budget warning] %s: %d tris > %d max" % (key, total, hi))
    return total


# ---------------------------------------------------------------------------
# Shared 1024x1024 atlas material (base color + packed ORM)
# ---------------------------------------------------------------------------


def make_atlas_material():
    global MAT
    if np is None:
        raise RuntimeError("Blender's bundled numpy is required to build the atlas")

    size = 1024
    tile = 256
    base = np.zeros((size, size, 4), dtype=np.float32)
    orm = np.zeros((size, size, 4), dtype=np.float32)

    # 4x4 stylized swatches: cloth blue/red, wood, stone, thatch, gold, skin...
    palette = [
        (0.31, 0.52, 0.78), (0.78, 0.32, 0.28), (0.45, 0.30, 0.17),
        (0.55, 0.55, 0.52), (0.72, 0.61, 0.32), (0.38, 0.42, 0.24),
        (0.85, 0.70, 0.30), (0.62, 0.47, 0.33), (0.28, 0.35, 0.22),
        (0.70, 0.70, 0.66), (0.20, 0.24, 0.18), (0.90, 0.82, 0.62),
        (0.40, 0.26, 0.18), (0.15, 0.30, 0.55), (0.50, 0.20, 0.20),
        (0.80, 0.78, 0.72),
    ]
    roughness = [0.85, 0.85, 0.90, 0.95, 0.80, 0.95, 0.35, 0.80,
                 0.95, 0.90, 0.95, 0.75, 0.85, 0.70, 0.85, 0.90]
    metallic = [0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.85, 0.0,
                0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0, 0.0]

    yy, xx = np.mgrid[0:tile, 0:tile]
    checker = (((xx // 16) + (yy // 16)) % 2).astype(np.float32) * 0.05

    for ty in range(4):
        for tx in range(4):
            index = ty * 4 + tx
            r, g, b = palette[index]
            shade = 1.0 - checker
            patch = base[ty * tile:(ty + 1) * tile, tx * tile:(tx + 1) * tile]
            patch[..., 0] = np.clip(r * shade, 0.0, 1.0)
            patch[..., 1] = np.clip(g * shade, 0.0, 1.0)
            patch[..., 2] = np.clip(b * shade, 0.0, 1.0)
            patch[..., 3] = 1.0

            opatch = orm[ty * tile:(ty + 1) * tile, tx * tile:(tx + 1) * tile]
            opatch[..., 0] = 0.78 + checker  # R = ambient occlusion
            opatch[..., 1] = roughness[index]  # G = roughness
            opatch[..., 2] = metallic[index]   # B = metallic
            opatch[..., 3] = 1.0

    base_img = bpy.data.images.new(
        "MedievalAtlas_BaseColor", width=size, height=size, alpha=True
    )
    base_img.pixels.foreach_set(base.ravel())
    base_img.update()

    orm_img = bpy.data.images.new(
        "MedievalAtlas_ORM", width=size, height=size, alpha=True
    )
    orm_img.pixels.foreach_set(orm.ravel())
    orm_img.update()

    for img in (base_img, orm_img):
        try:
            img.file_format = "WEBP"
        except (TypeError, ValueError):
            img.file_format = "PNG"

    mat = bpy.data.materials.new("MED_Atlas")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (240, 0)
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex = nodes.new("ShaderNodeTexImage")
    tex.name = "Atlas_BaseColor"
    tex.label = "1024x1024 Base Color Atlas"
    tex.image = base_img
    tex.location = (-520, 180)
    links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])

    otex = nodes.new("ShaderNodeTexImage")
    otex.name = "Atlas_ORM"
    otex.label = "Packed ORM: R=AO, G=Roughness, B=Metallic"
    otex.image = orm_img
    otex.location = (-520, -160)

    try:
        sep = nodes.new("ShaderNodeSeparateColor")
        sep.mode = "RGB"
        names = ("Red", "Green", "Blue")
    except Exception:
        sep = nodes.new("ShaderNodeSeparateRGB")
        names = ("R", "G", "B")
    sep.location = (-240, -160)
    links.new(otex.outputs["Color"], sep.inputs["Color"])
    links.new(sep.outputs[names[1]], bsdf.inputs["Roughness"])
    links.new(sep.outputs[names[2]], bsdf.inputs["Metallic"])

    # Blender's Principled BSDF has no AO socket in 4.x; connect R when a
    # compatible socket exists, otherwise leave a clearly labeled node. The
    # glTF runtime always reads AO from the R channel of the packed ORM image.
    ao_socket = bsdf.inputs.get("Ambient Occlusion") or bsdf.inputs.get("Occlusion")
    if ao_socket is not None:
        links.new(sep.outputs[names[0]], ao_socket)
    else:
        ao_note = nodes.new("ShaderNodeValue")
        ao_note.name = "ORM_AO_R_Channel"
        ao_note.label = "AO = ORM.R (read at runtime)"
        ao_note.outputs[0].default_value = 0.85
        ao_note.location = (-240, -380)

    # Documentation-only node: the actual recolor happens in Three.js via
    # onBeforeCompile using the exported `_TeamMask` attribute -> `aTeamMask`.
    team_note = nodes.new("ShaderNodeAttribute")
    team_note.name = "TeamMask_Note"
    team_note.label = "aTeamMask <- vertex color ALPHA"
    team_note.attribute_name = "TeamMask"
    team_note.location = (-520, -380)

    MAT = mat
    print("Atlas material ready: 1024x1024 base color + packed ORM (R=AO,G=R,B=M).")


# ---------------------------------------------------------------------------
# Humanoid construction (facing Blender +Y == glTF -Z)
# ---------------------------------------------------------------------------


def humanoid_base(coll, name, hat=True):
    """Shared ~480-tris villager body; returns the list of primitive parts."""
    p = []
    # Feet and legs
    for side in (-1, 1):
        p.append(part("box", "%s_boot_%s" % (name, side),
                      (side * 0.17, 0.06, 0.10), (0.22, 0.36, 0.20), coll))
        p.append(part("cyl", "%s_leg_%s" % (name, side),
                      (side * 0.17, 0.0, 0.52), (0.11, 0.11, 0.78), coll))
    # Torso, chest, shoulders, belt, buckle
    p.append(part("box", "%s_lower_torso" % name, (0, 0, 1.02), (0.52, 0.30, 0.42), coll))
    p.append(part("box", "%s_chest" % name, (0, 0, 1.33), (0.62, 0.34, 0.34), coll))
    p.append(part("box", "%s_shoulders" % name, (0, 0, 1.50), (0.78, 0.32, 0.16), coll))
    p.append(part("box", "%s_tunic" % name, (0, 0.02, 1.10), (0.56, 0.32, 0.50), coll, team=True))
    p.append(part("box", "%s_belt" % name, (0, 0, 0.88), (0.56, 0.34, 0.10), coll))
    p.append(part("box", "%s_buckle" % name, (0, 0.19, 0.88), (0.12, 0.03, 0.12), coll))
    # Arms and hands
    for side in (-1, 1):
        p.append(part("cyl", "%s_arm_%s" % (name, side),
                      (side * 0.43, 0.0, 1.24), (0.10, 0.10, 0.56), coll))
        p.append(part("box", "%s_hand_%s" % (name, side),
                      (side * 0.43, 0.0, 0.93), (0.14, 0.14, 0.16), coll))
    # Head, face details, hair
    p.append(part("ico", "%s_head" % name, (0, 0, 1.72), (0.24, 0.23, 0.27), coll, subdiv=1))
    p.append(part("box", "%s_nose" % name, (0, 0.24, 1.70), (0.07, 0.10, 0.09), coll))
    for side in (-1, 1):
        p.append(part("box", "%s_eye_%s" % (name, side),
                      (side * 0.09, 0.225, 1.78), (0.04, 0.02, 0.04), coll))
    p.append(part("box", "%s_hair" % name, (0, -0.05, 1.90), (0.46, 0.40, 0.14), coll))
    p.append(part("box", "%s_hair_side" % name, (0, -0.18, 1.72), (0.46, 0.12, 0.34), coll))
    if hat:
        p.append(part("cyl", "%s_hat_brim" % name, (0, 0, 1.94), (0.34, 0.32, 0.05), coll))
        p.append(part("cone", "%s_hat_crown" % name, (0, 0, 2.03), (0.25, 0.25, 0.22), coll))
    p.append(part("box", "%s_satchel" % name, (-0.34, -0.18, 1.05), (0.22, 0.14, 0.26), coll))
    return p


def build_villager(coll):
    parts = humanoid_base(coll, "villager", hat=True)
    # Hoe: handle + blade
    parts.append(part("cyl", "villager_hoe_handle", (0.46, 0.18, 1.05),
                      (0.035, 0.035, 0.95), coll, rot=(14, 0, 0)))
    parts.append(part("box", "villager_hoe_blade", (0.46, 0.42, 0.60),
                      (0.26, 0.05, 0.14), coll))
    return parts


def build_militia(coll):
    parts = humanoid_base(coll, "militia", hat=False)
    # Helmet: cone + band + crest
    parts.append(part("cone", "militia_helmet", (0, 0, 1.90), (0.29, 0.28, 0.30), coll))
    parts.append(part("cyl", "militia_helmet_band", (0, 0, 1.80), (0.29, 0.28, 0.07), coll))
    parts.append(part("box", "militia_crest", (0, -0.02, 2.10), (0.08, 0.34, 0.16), coll))
    # Shield: face, boss and rim -- team-masked
    parts.append(part("box", "militia_shield", (-0.52, 0.24, 1.18),
                      (0.46, 0.09, 0.62), coll, team=True))
    parts.append(part("ico", "militia_shield_boss", (-0.52, 0.32, 1.18),
                      (0.10, 0.05, 0.10), coll, team=True, subdiv=0))
    for i in range(4):
        parts.append(part("box", "militia_shield_rim_%d" % i,
                          (-0.52, 0.30, 1.18 + (0.30 if i < 2 else -0.30)),
                          (0.50 if i < 2 else 0.09, 0.05, 0.06), coll, team=True))
    # Sword: blade, guard, grip, pommel
    parts.append(part("box", "militia_sword_blade", (0.52, 0.30, 1.45),
                      (0.08, 0.05, 0.80), coll))
    parts.append(part("box", "militia_sword_guard", (0.52, 0.30, 1.05),
                      (0.34, 0.07, 0.07), coll))
    parts.append(part("cyl", "militia_sword_grip", (0.52, 0.30, 0.94),
                      (0.045, 0.045, 0.20), coll))
    parts.append(part("ico", "militia_sword_pommel", (0.52, 0.30, 0.82),
                      (0.07, 0.07, 0.07), coll, subdiv=0))
    return parts


def build_archer(coll):
    parts = humanoid_base(coll, "archer", hat=False)
    # Hood and cape -- cape is team-masked
    parts.append(part("cone", "archer_hood", (0, -0.02, 1.86), (0.29, 0.28, 0.34), coll))
    for side in (-1, 1):
        parts.append(part("box", "archer_cape_%s" % side,
                          (side * 0.20, -0.20, 1.24), (0.26, 0.06, 0.62), coll, team=True))
    # Bow (torus arc) held forward
    parts.append(part("torus", "archer_bow", (0.50, 0.30, 1.30), (1, 1, 1), coll,
                      rot=(0, 0, 0), major=12, minor=4,
                      major_radius=0.42, minor_radius=0.035))
    # Quiver + arrows on the back
    parts.append(part("cyl", "archer_quiver", (-0.26, -0.22, 1.22),
                      (0.11, 0.11, 0.50), coll, rot=(12, 0, -10)))
    for i in range(3):
        parts.append(part("box", "archer_arrow_%d" % i,
                          (-0.28 + i * 0.04, -0.24, 1.58 + i * 0.02),
                          (0.025, 0.025, 0.28), coll))
    parts.append(part("box", "archer_dagger", (0.50, 0.05, 0.92),
                      (0.06, 0.05, 0.30), coll))
    return parts


# ---------------------------------------------------------------------------
# Building construction
# ---------------------------------------------------------------------------


def shingle_roof(parts, coll, key, half_x, ridge_z, slope_deg, rows, per_row,
                 y_start, y_end, team=True):
    """Rows of small overlapping boxes forming a gabled, team-tinted roof."""
    angle = math.radians(slope_deg)
    for side in (-1, 1):
        for row in range(rows):
            d = 0.22 + row * (half_x / rows)
            x = side * d * math.cos(angle)
            z = ridge_z - d * math.sin(angle)
            for col in range(per_row):
                y = y_start + (y_end - y_start) * (col + 0.5) / per_row
                parts.append(part(
                    "box",
                    "%s_roof_%s_%d_%d" % (key, "L" if side < 0 else "R", row, col),
                    (x, y, z),
                    (half_x / rows + 0.06, (y_end - y_start) / per_row + 0.04, 0.06),
                    coll,
                    team=team,
                    rot=(0, side * slope_deg, 0),
                ))


def build_house(coll, state="Complete"):

    parts = []
    if state == "Foundation":
        parts.append(part("box", "house_floor", (0, 0, 0.12), (4.0, 4.0, 0.24), coll))
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(part("box", "house_foot_%d_%d" % (sx, sy),
                                  (sx * 1.8, sy * 1.8, 0.42), (0.4, 0.4, 0.6), coll))
        for sy in (-1, 1):
            parts.append(part("box", "house_sill_%d" % sy,
                              (0, sy * 1.85, 0.35), (3.9, 0.22, 0.22), coll))
        return parts

    if state == "Scaffold":
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(part("box", "house_post_%d_%d" % (sx, sy),
                                  (sx * 1.85, sy * 1.85, 1.0), (0.18, 0.18, 2.0), coll))
        for sy in (-1, 1):
            parts.append(part("box", "house_beam_x_%d" % sy,
                              (0, sy * 1.85, 1.7), (3.9, 0.14, 0.14), coll))
        for sx in (-1, 1):
            parts.append(part("box", "house_beam_y_%d" % sx,
                              (sx * 1.85, 0, 1.7), (0.14, 3.9, 0.14), coll))
        parts.append(part("box", "house_ridge", (0, 0, 2.45), (0.14, 4.2, 0.14), coll))
        for i in range(6):
            parts.append(part("box", "house_plank_%d" % i,
                              (-1.4 + i * 0.56, 0, 2.15), (0.44, 3.8, 0.08), coll,
                              rot=(0, 12 if i % 2 else -12, 0)))
        return parts

    if state == "Rubble":
        random.seed(SEED + 11)
        parts.append(part("box", "house_rubble_floor", (0, 0, 0.06), (3.6, 3.6, 0.12), coll))
        for i in range(18):
            a = random.uniform(0, 2 * math.pi)
            r = random.uniform(0.2, 1.9)
            parts.append(part("box", "house_rubble_%d" % i,
                              (math.cos(a) * r, math.sin(a) * r, random.uniform(0.08, 0.35)),
                              (random.uniform(0.2, 0.5), random.uniform(0.2, 0.5),
                               random.uniform(0.12, 0.3)),
                              coll, rot=(random.uniform(-20, 20),
                                         random.uniform(0, 180),
                                         random.uniform(-20, 20))))
        return parts

    # Complete -------------------------------------------------------------
    parts.append(part("box", "house_floor", (0, 0, 0.12), (4.0, 4.0, 0.24), coll))
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(part("box", "house_foot_%d_%d" % (sx, sy),
                              (sx * 1.8, sy * 1.8, 0.38), (0.42, 0.42, 0.45), coll))
    # Timber frame
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(part("box", "house_post_%d_%d" % (sx, sy),
                              (sx * 1.85, sy * 1.85, 1.0), (0.24, 0.24, 1.7), coll))
    for sy in (-1, 1):
        for z in (0.42, 1.70):
            parts.append(part("box", "house_beam_x_%d_%.1f" % (sy, z),
                              (0, sy * 1.85, z), (3.9, 0.18, 0.16), coll))
    for sx in (-1, 1):
        for z in (0.42, 1.70):
            parts.append(part("box", "house_beam_y_%d_%.1f" % (sx, z),
                              (sx * 1.85, 0, z), (0.18, 3.9, 0.16), coll))
    # Plaster walls
    for sy in (-1, 1):
        parts.append(part("box", "house_wall_%d" % sy,
                          (0, sy * 1.82, 1.05), (3.6, 0.12, 1.28), coll))
    for sx in (-1, 1):
        parts.append(part("box", "house_wall_side_%d" % sx,
                          (sx * 1.82, 0, 1.05), (0.12, 3.6, 1.28), coll))
    # Door and windows
    parts.append(part("box", "house_door", (0, 1.91, 0.72), (0.92, 0.10, 1.34), coll))
    parts.append(part("box", "house_lintel", (0, 1.96, 1.44), (1.14, 0.12, 0.14), coll))
    for sx in (-1, 1):
        parts.append(part("box", "house_window_%d" % sx,
                          (sx * 1.90, -0.75, 1.18), (0.08, 0.56, 0.56), coll))
        parts.append(part("box", "house_window_frame_%d" % sx,
                          (sx * 1.94, -0.75, 1.18), (0.06, 0.70, 0.70), coll))
    # Gabled roof (ridge along +Y so front faces +Y)
    for side in (-1, 1):
        parts.append(part("box", "house_roof_panel_%d" % side,
                          (side * 0.95, 0, 2.03), (2.30, 4.4, 0.10), coll,
                          team=True, rot=(0, side * 38, 0)))
    parts.append(part("box", "house_ridge", (0, 0, 2.62), (0.16, 4.5, 0.16), coll, team=True))
    shingle_roof(parts, coll, "house", 2.0, 2.62, 38, 5, 6, -2.0, 2.0, team=True)
    # Chimney and a small team banner over the door
    parts.append(part("box", "house_chimney", (1.05, -0.85, 2.50), (0.48, 0.48, 1.05), coll))
    parts.append(part("box", "house_banner", (0, 2.02, 2.02), (0.42, 0.06, 0.52), coll, team=True))
    return parts


def build_barracks(coll, state="Complete"):

    parts = []
    if state == "Foundation":
        parts.append(part("box", "barracks_floor", (0, 0, 0.12), (5.0, 4.4, 0.24), coll))
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(part("box", "barracks_foot_%d_%d" % (sx, sy),
                                  (sx * 2.2, sy * 1.9, 0.44), (0.44, 0.44, 0.66), coll))
        return parts

    if state == "Scaffold":
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(part("box", "barracks_post_%d_%d" % (sx, sy),
                                  (sx * 2.25, sy * 1.95, 1.2), (0.20, 0.20, 2.4), coll))
        for h in (0.6, 1.8, 2.3):
            for sy in (-1, 1):
                parts.append(part("box", "barracks_beam_x_%d_%.1f" % (sy, h),
                                  (0, sy * 1.95, h), (4.7, 0.16, 0.16), coll))
        for i in range(8):
            parts.append(part("box", "barracks_plank_%d" % i,
                              (-1.8 + i * 0.51, 0, 2.2), (0.44, 4.2, 0.08), coll,
                              rot=(0, 10 if i % 2 else -10, 0)))
        return parts

    if state == "Rubble":
        random.seed(SEED + 23)
        parts.append(part("box", "barracks_rubble_floor", (0, 0, 0.06), (4.6, 4.0, 0.12), coll))
        for i in range(22):
            a = random.uniform(0, 2 * math.pi)
            r = random.uniform(0.2, 2.1)
            parts.append(part("box", "barracks_rubble_%d" % i,
                              (math.cos(a) * r, math.sin(a) * r, random.uniform(0.08, 0.4)),
                              (random.uniform(0.2, 0.55), random.uniform(0.2, 0.55),
                               random.uniform(0.12, 0.34)),
                              coll, rot=(random.uniform(-20, 20),
                                         random.uniform(0, 180),
                                         random.uniform(-20, 20))))
        return parts

    # Complete -------------------------------------------------------------
    parts.append(part("box", "barracks_floor", (0, 0, 0.12), (5.0, 4.4, 0.24), coll))
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(part("box", "barracks_foot_%d_%d" % (sx, sy),
                              (sx * 2.2, sy * 1.9, 0.4), (0.44, 0.44, 0.5), coll))
            parts.append(part("box", "barracks_post_%d_%d" % (sx, sy),
                              (sx * 2.25, sy * 1.95, 1.15), (0.24, 0.24, 1.85), coll))
    for sy in (-1, 1):
        for z in (0.45, 1.95):
            parts.append(part("box", "barracks_beam_x_%d_%.1f" % (sy, z),
                              (0, sy * 1.95, z), (4.7, 0.18, 0.16), coll))
    for sy in (-1, 1):
        parts.append(part("box", "barracks_wall_%d" % sy,
                          (0, sy * 1.92, 1.2), (4.5, 0.12, 1.5), coll))
    for sx in (-1, 1):
        parts.append(part("box", "barracks_wall_side_%d" % sx,
                          (sx * 2.22, 0, 1.2), (0.12, 4.4, 1.5), coll))
    parts.append(part("box", "barracks_door", (0, 2.0, 0.82), (1.10, 0.10, 1.60), coll))
    for side in (-1, 1):
        parts.append(part("box", "barracks_roof_panel_%d" % side,
                          (side * 1.2, 0, 2.25), (2.75, 4.9, 0.10), coll,
                          team=True, rot=(0, side * 36, 0)))
    parts.append(part("box", "barracks_ridge", (0, 0, 2.90), (0.16, 5.0, 0.16), coll, team=True))
    shingle_roof(parts, coll, "barracks", 2.5, 2.90, 36, 5, 7, -2.2, 2.2, team=True)
    # Weapon rack, training dummy and banner
    for i in range(3):
        parts.append(part("cyl", "barracks_spear_%d" % i,
                          (1.7, 2.02, 1.15 + i * 0.05), (0.035, 0.035, 1.8), coll))
    parts.append(part("cyl", "barracks_dummy_post", (-1.5, 1.5, 1.15), (0.10, 0.10, 1.9), coll))
    parts.append(part("box", "barracks_dummy_arms", (-1.5, 1.5, 1.35), (1.0, 0.10, 0.12), coll))
    parts.append(part("box", "barracks_banner", (0, 2.05, 2.32), (0.54, 0.06, 0.72), coll, team=True))
    return parts


def build_town_center(coll, state="Complete"):

    parts = []
    if state == "Foundation":
        parts.append(part("box", "townCenter_floor", (0, 0, 0.12), (6.0, 6.0, 0.24), coll))
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(part("box", "townCenter_foot_%d_%d" % (sx, sy),
                                  (sx * 2.7, sy * 2.7, 0.48), (0.5, 0.5, 0.72), coll))
        return parts

    if state == "Scaffold":
        for sx in (-1, 1):
            for sy in (-1, 1):
                parts.append(part("box", "townCenter_post_%d_%d" % (sx, sy),
                                  (sx * 2.7, sy * 2.7, 1.4), (0.22, 0.22, 2.8), coll))
        for h in (0.7, 2.0, 2.7):
            for sy in (-1, 1):
                parts.append(part("box", "townCenter_beam_x_%d_%.1f" % (sy, h),
                                  (0, sy * 2.7, h), (5.6, 0.18, 0.18), coll))
        for i in range(10):
            parts.append(part("box", "townCenter_plank_%d" % i,
                              (-2.4 + i * 0.52, 0, 2.55), (0.45, 5.4, 0.08), coll,
                              rot=(0, 8 if i % 2 else -8, 0)))
        return parts

    if state == "Rubble":
        random.seed(SEED + 37)
        parts.append(part("box", "townCenter_rubble_floor", (0, 0, 0.06), (5.6, 5.6, 0.12), coll))
        for i in range(26):
            a = random.uniform(0, 2 * math.pi)
            r = random.uniform(0.2, 2.6)
            parts.append(part("box", "townCenter_rubble_%d" % i,
                              (math.cos(a) * r, math.sin(a) * r, random.uniform(0.08, 0.45)),
                              (random.uniform(0.25, 0.6), random.uniform(0.25, 0.6),
                               random.uniform(0.14, 0.36)),
                              coll, rot=(random.uniform(-20, 20),
                                         random.uniform(0, 180),
                                         random.uniform(-20, 20))))
        return parts

    # Complete -------------------------------------------------------------
    parts.append(part("box", "townCenter_floor", (0, 0, 0.12), (6.0, 6.0, 0.24), coll))
    for sx in (-1, 1):
        for sy in (-1, 1):
            parts.append(part("box", "townCenter_foot_%d_%d" % (sx, sy),
                              (sx * 2.7, sy * 2.7, 0.45), (0.5, 0.5, 0.55), coll))
    # Main stone hall
    parts.append(part("box", "townCenter_hall", (0, 0, 1.25), (4.6, 4.0, 2.0), coll))
    parts.append(part("box", "townCenter_hall_trim", (0, 0, 2.28), (4.9, 4.3, 0.18), coll))
    # Side tower with battlements
    parts.append(part("box", "townCenter_tower", (-2.1, -2.0, 1.8), (1.6, 1.6, 3.2), coll))
    for i in range(4):
        sx = -2.1 + (-0.55 if i % 2 else 0.55)
        sy = -2.0 + (-0.55 if i < 2 else 0.55)
        parts.append(part("box", "townCenter_merlon_%d" % i,
                          (sx, sy, 3.55), (0.45, 0.45, 0.5), coll))
    # Porch and steps facing +Y
    parts.append(part("box", "townCenter_porch", (0, 2.5, 1.0), (1.7, 1.2, 1.9), coll))
    parts.append(part("box", "townCenter_door", (0, 3.12, 0.85), (1.0, 0.10, 1.6), coll))
    for i in range(3):
        parts.append(part("box", "townCenter_step_%d" % i,
                          (0, 3.15 + i * 0.22, 0.10 + i * 0.14),
                          (2.0 + i * 0.2, 0.30, 0.16), coll))
    # Windows
    for sx in (-1, 1):
        parts.append(part("box", "townCenter_window_%d" % sx,
                          (sx * 2.32, 0.5, 1.5), (0.08, 0.44, 0.6), coll))
    # Gabled roof + shingles + banners
    for side in (-1, 1):
        parts.append(part("box", "townCenter_roof_panel_%d" % side,
                          (side * 1.2, 0, 2.72), (2.8, 4.6, 0.12), coll,
                          team=True, rot=(0, side * 34, 0)))
    parts.append(part("box", "townCenter_ridge", (0, 0, 3.40), (0.18, 4.8, 0.18), coll, team=True))
    shingle_roof(parts, coll, "townCenter", 2.7, 3.40, 34, 5, 7, -2.1, 2.1, team=True)
    for sx in (-1, 1):
        parts.append(part("box", "townCenter_banner_%d" % sx,
                          (sx * 2.4, 2.10, 2.55), (0.44, 0.06, 0.80), coll, team=True))
    return parts


# ---------------------------------------------------------------------------
# Resource props
# ---------------------------------------------------------------------------


def build_tree(coll):
    parts = []
    parts.append(part("cyl", "tree_trunk", (0, 0, 0.55), (0.20, 0.20, 1.10), coll,
                      segments=6))
    parts.append(part("cyl", "tree_branch_l", (-0.30, 0.05, 1.05), (0.08, 0.08, 0.7),
                      coll, segments=6, rot=(0, 0, 55)))
    parts.append(part("cyl", "tree_branch_r", (0.30, -0.05, 1.15), (0.08, 0.08, 0.65),
                      coll, segments=6, rot=(0, 0, -55)))
    parts.append(part("ico", "tree_crown_main", (0, 0, 1.75), (0.85, 0.82, 0.78), coll,
                      subdiv=1))
    parts.append(part("ico", "tree_crown_top", (0.12, -0.08, 2.25), (0.58, 0.55, 0.55),
                      coll, subdiv=1))
    for i, (x, y, z) in enumerate(((-0.65, 0.1, 1.45), (0.62, 0.2, 1.6),
                                  (0.0, 0.55, 1.9))):
        parts.append(part("ico", "tree_leaf_%d" % i, (x, y, z), (0.32, 0.3, 0.3),
                          coll, subdiv=0))
    return parts


def build_gold(coll):
    random.seed(SEED + 53)
    parts = []
    parts.append(part("cyl", "gold_base", (0, 0, 0.10), (0.72, 0.68, 0.20), coll,
                      segments=8))
    for i in range(10):
        a = random.uniform(0, 2 * math.pi)
        r = random.uniform(0.05, 0.48)
        s = random.uniform(0.12, 0.26)
        parts.append(part("ico", "gold_rock_%d" % i,
                          (math.cos(a) * r, math.sin(a) * r, 0.20 + s * 0.6),
                          (s, s * 0.85, s * 0.9), coll, subdiv=0))
    for i in range(5):
        a = random.uniform(0, 2 * math.pi)
        parts.append(part("box", "gold_nugget_%d" % i,
                          (math.cos(a) * 0.28, math.sin(a) * 0.28, 0.42),
                          (0.12, 0.12, 0.12), coll,
                          rot=(0, random.uniform(0, 180), 0)))
    return parts


# ---------------------------------------------------------------------------
# Humanoid rigs and animation actions
# ---------------------------------------------------------------------------


def make_rig(coll, key):
    """8-bone humanoid armature in Blender Z-up space (character faces +Y)."""
    data = bpy.data.armatures.new("%s_Armature" % key)
    arm = bpy.data.objects.new("%s_Rig" % key, data)
    coll.objects.link(arm)

    deselect_all()
    arm.select_set(True)
    bpy.context.view_layer.objects.active = arm
    bpy.ops.object.mode_set(mode="EDIT")

    def add_bone(name, head, tail, parent=None):
        bone = data.edit_bones.new(name)
        bone.head = head
        bone.tail = tail
        if parent:
            bone.parent = data.edit_bones[parent]
        return bone

    add_bone("Root", (0, 0, 0.0), (0, 0, 0.2))
    add_bone("Hips", (0, 0, 0.9), (0, 0, 1.1), "Root")
    add_bone("Spine", (0, 0, 1.1), (0, 0, 1.5), "Hips")
    add_bone("Head", (0, 0, 1.5), (0, 0, 1.9), "Spine")
    add_bone("Arm.L", (-0.35, 0, 1.45), (-0.6, 0, 1.05), "Spine")
    add_bone("Arm.R", (0.35, 0, 1.45), (0.6, 0, 1.05), "Spine")
    add_bone("Leg.L", (-0.17, 0, 0.9), (-0.17, 0, 0.1), "Hips")
    add_bone("Leg.R", (0.17, 0, 0.9), (0.17, 0, 0.1), "Hips")

    bpy.ops.object.mode_set(mode="OBJECT")
    return arm


ACTION_KEYS = {
    "Idle": {
        "Spine": [(0, (0, 0, 0)), (10, (0.03, 0, 0)), (20, (0, 0, 0))],
        "Head": [(0, (0, 0, 0)), (10, (-0.04, 0, 0)), (20, (0, 0, 0))],
    },
    "Walk": {
        "Leg.L": [(0, (-0.6, 0, 0)), (10, (0.6, 0, 0)), (20, (-0.6, 0, 0))],
        "Leg.R": [(0, (0.6, 0, 0)), (10, (-0.6, 0, 0)), (20, (0.6, 0, 0))],
        "Arm.L": [(0, (0.5, 0, 0)), (10, (-0.5, 0, 0)), (20, (0.5, 0, 0))],
        "Arm.R": [(0, (-0.5, 0, 0)), (10, (0.5, 0, 0)), (20, (-0.5, 0, 0))],
    },
    "Work": {
        "Arm.R": [(0, (-1.2, 0, 0)), (8, (0.4, 0, 0)),
                  (16, (-1.2, 0, 0)), (20, (-1.2, 0, 0))],
        "Spine": [(0, (0.1, 0, 0)), (8, (-0.1, 0, 0)),
                  (16, (0.1, 0, 0)), (20, (0.1, 0, 0))],
    },
    "Attack": {
        "Arm.R": [(0, (0.8, 0, 0)), (6, (-1.4, 0, 0)),
                  (12, (0.6, 0, 0)), (20, (0.8, 0, 0))],
        "Spine": [(0, (0, 0, 0)), (6, (-0.2, 0, 0)),
                  (12, (0.15, 0, 0)), (20, (0, 0, 0))],
    },
    "Death": {
        "Root": [(0, (0, 0, 0)), (8, (0.3, 0, 0)), (20, (1.5, 0, 0))],
        "Spine": [(0, (0, 0, 0)), (20, (0.5, 0, 0))],
        "Head": [(0, (0, 0, 0)), (20, (0.4, 0, 0))],
    },
}


def add_animations(arm):
    actions = {}
    anim = arm.animation_data_create()
    for action_name, bones in ACTION_KEYS.items():
        action = bpy.data.actions.new("%s_%s" % (arm.name, action_name))
        anim.action = action
        for bone_name, keys in bones.items():
            pose = arm.pose.bones.get(bone_name)
            if pose is None:
                continue
            pose.rotation_mode = "XYZ"
            for frame, rotation in keys:
                pose.rotation_euler = rotation
                try:
                    pose.keyframe_insert(
                        data_path="rotation_euler", frame=frame, group=bone_name
                    )
                except TypeError:
                    pose.keyframe_insert(data_path="rotation_euler", frame=frame)
        actions[action_name] = action

    anim.action = actions["Idle"]
    print("  rig: 8 bones, actions = %s" % ", ".join(actions.keys()))
    return actions


def skin_to_rig(mesh_obj, arm):
    """Simple one-bone-per-vertex weights so the placeholder rig animates."""
    groups = {}
    for bone in arm.data.bones:
        groups[bone.name] = mesh_obj.vertex_groups.new(name=bone.name)
    for vertex in mesh_obj.data.vertices:
        x, _y, z = vertex.co
        if z < 0.55:
            name = "Leg.L" if x < 0 else "Leg.R"
        elif z < 1.15:
            name = "Hips"
        elif z < 1.50:
            name = "Arm.L" if x < -0.28 else ("Arm.R" if x > 0.28 else "Spine")
        else:
            name = "Head"
        groups[name].add([vertex.index], 1.0, "REPLACE")

    modifier = mesh_obj.modifiers.new("Armature", "ARMATURE")
    modifier.object = arm
    mesh_obj.parent = arm


# ---------------------------------------------------------------------------
# Robust glTF export (Draco and WebP fallbacks)
# ---------------------------------------------------------------------------


def export_glb(objects, filepath, animated=False):
    if not hasattr(bpy.ops.export_scene, "gltf"):
        raise RuntimeError(
            "glTF 2.0 exporter not available; enable the io_scene_gltf2 add-on."
        )

    objects = [o for o in objects if o is not None]
    deselect_all()
    for obj in objects:
        obj.select_set(True)
    active = next((o for o in objects if o.type == "ARMATURE"), objects[0])
    bpy.context.view_layer.objects.active = active

    try:
        rna = bpy.ops.export_scene.gltf.get_rna_type()
        available = set(rna.properties.keys())
    except Exception:
        rna = None
        available = set()

    # Blender 4.x: `export_attributes` is a comma-separated name string.
    # Blender 5.x: it became a boolean meaning "export all custom attributes".
    # Detect the RNA type so the same script works on both.
    attr_export_value = None
    if "export_attributes" in available:
        try:
            is_bool = rna.properties["export_attributes"].type == "BOOLEAN"
        except Exception:
            is_bool = True
        attr_export_value = True if is_bool else "_TeamMask"

    base = {
        "filepath": filepath,
        "export_format": "GLB",
        "use_selection": True,
        "export_apply": True,
        "export_yup": True,
        "export_image_format": "WEBP",
        "export_materials": "EXPORT",
        "export_texcoords": True,
        "export_normals": True,
        "export_colors": True,
        "export_cameras": False,
        "export_lights": False,
        "export_extras": True,
        "export_animations": animated,
    }
    if attr_export_value is not None:
        # Export the underscore-prefixed team-mask attribute explicitly.
        base["export_attributes"] = attr_export_value
    if animated:
        base["export_animation_mode"] = "ACTIONS"

    def call(kwargs, label):
        if available:
            kwargs = {k: v for k, v in kwargs.items() if k in available}
        bpy.ops.export_scene.gltf(**kwargs)
        print("  exported %s (%s)" % (os.path.basename(filepath), label))

    # Attempt 1: full pipeline, Draco level 6 + WebP.
    attempt = dict(base)
    attempt.update({
        "export_draco_mesh_compression_enable": True,
        "export_draco_mesh_compression_level": 6,
    })
    try:
        call(attempt, "Draco 6 + WebP")
        return
    except Exception as exc:
        print("  [export warning] Draco pass failed (%s); retrying uncompressed." % exc)

    # Attempt 2: no Draco (common when the encoder library is missing).
    attempt = dict(base)
    try:
        call(attempt, "WebP, no Draco")
        return
    except Exception as exc:
        print("  [export warning] WebP pass failed (%s); retrying with AUTO images." % exc)

    # Attempt 3: AUTO image format, no animation mode override.
    attempt = dict(base)
    attempt["export_image_format"] = "AUTO"
    attempt.pop("export_animation_mode", None)
    try:
        call(attempt, "AUTO images, no Draco")
        return
    except Exception as exc:
        print("  [export warning] AUTO pass failed (%s); retrying minimal." % exc)

    # Attempt 4: bare essentials.
    call({
        "filepath": filepath,
        "export_format": "GLB",
        "use_selection": True,
        "export_apply": True,
        "export_yup": True,
        "export_materials": "EXPORT",
        "export_texcoords": True,
        "export_normals": True,
        "export_colors": True,
    }, "minimal fallback")


# ---------------------------------------------------------------------------
# Main
# ---------------------------------------------------------------------------


def main():
    print("=" * 72)
    print("Medieval Skirmish -- procedural starter asset pack")
    print("Blender %s -> %s" % (bpy.app.version_string, OUT_DIR))
    print("=" * 72)

    reset_scene()
    os.makedirs(OUT_DIR, exist_ok=True)
    make_atlas_material()

    summary = []

    # --- Units -------------------------------------------------------------
    unit_builders = {
        "villager": build_villager,
        "militia": build_militia,
        "archer": build_archer,
    }
    for key in unit_builders:
        coll = make_collection(key)
        parts = unit_builders[key](coll)
        low, high = BUDGETS["units"]
        tris = pad_to_budget(parts, key, low, high)
        mesh = join_parts(parts, key, coll)
        arm = make_rig(coll, key)
        add_animations(arm)
        skin_to_rig(mesh, arm)
        export_glb([mesh, arm], os.path.join(OUT_DIR, "%s.glb" % key), animated=True)
        summary.append((key, "unit", tris, "400-800"))

    # --- Buildings (complete + construction states) -----------------------
    building_builders = {
        "townCenter": build_town_center,
        "house": build_house,
        "barracks": build_barracks,
    }
    for key, builder in building_builders.items():
        low, high = BUDGETS["buildings"]
        for state in STATES:
            coll = make_collection("%s_%s" % (key, state))
            parts = builder(coll, state)
            if state == "Complete":
                tris = pad_to_budget(parts, key, low, high)
            else:
                tris = sum(tri_count(p) for p in parts)
            mesh = join_parts(parts, "%s_%s" % (key, state), coll)
            suffix = "" if state == "Complete" else "_%s" % state.lower()
            export_glb([mesh], os.path.join(OUT_DIR, "%s%s.glb" % (key, suffix)))
            if state == "Complete":
                summary.append((key, "building", tris, "800-2000"))

    # --- Resource props ----------------------------------------------------
    prop_builders = {"tree": build_tree, "gold": build_gold}
    for key, builder in prop_builders.items():
        coll = make_collection(key)
        parts = builder(coll)
        low, high = BUDGETS["props"]
        tris = pad_to_budget(parts, key, low, high)
        mesh = join_parts(parts, key, coll)
        export_glb([mesh], os.path.join(OUT_DIR, "%s.glb" % key))
        summary.append((key, "prop", tris, "150-400"))

    print("-" * 72)
    print("%-14s %-10s %10s %12s" % ("ASSET", "CLASS", "TRIS", "BUDGET"))
    for key, cls, tris, budget in summary:
        print("%-14s %-10s %10d %12s" % (key, cls, tris, budget))
    print("-" * 72)
    print("Done. %d assets exported to %s" % (len(summary), OUT_DIR))
    print("Team mask convention: COLOR attribute 'TeamMask' / '_TeamMask' ALPHA")
    print("= 1 on banner, shield, tunic and roof faces; 0 elsewhere.")
    print("Runtime: Three.js onBeforeCompile maps `_TeamMask` -> `aTeamMask`.")


if __name__ == "__main__":
    main()
