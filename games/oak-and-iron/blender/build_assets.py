#!/usr/bin/env python3
"""
OAK & IRON - Blender asset bakery.

Builds a stylized low-poly medieval pack and exports one .glb per asset into
public/models/. Every mesh carries a CORNER color attribute "Col":

    RGB = albedo
    A   = team-color mask (1 = tint with the owner's color in Three.js)

Origins are at ground centre, the footprint is centred on (0, 0), and units
face +Y in Blender (which becomes -Z in glTF, the Three.js forward).

No scene reset: assets are built in a dedicated collection, exported with
use_selection, then removed. The person's scene, camera and settings are kept.

Usage (inside Blender):
    exec(open("games/oak-and-iron/blender/build_assets.py").read())
    main()               # all assets
    main(["villager"])   # one asset
"""

import math
import os
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "games", "oak-and-iron", "public", "models")
COL = None
MAT = None


# ───────────────────────── scene plumbing ─────────────────────────

def setup():
    global COL, MAT
    COL = bpy.data.collections.get("OAKIRON_ASSETS")
    if COL is None:
        COL = bpy.data.collections.new("OAKIRON_ASSETS")
        bpy.context.scene.collection.children.link(COL)
    for ob in list(COL.objects):
        bpy.data.objects.remove(ob, do_unlink=True)
    MAT = bpy.data.materials.get("OAKIRON_VCOL")
    if MAT is None:
        MAT = bpy.data.materials.new("OAKIRON_VCOL")
        MAT.use_nodes = True
        nt = MAT.node_tree
        bsdf = next(n for n in nt.nodes if n.type == "BSDF_PRINCIPLED")
        vcol = nt.nodes.new("ShaderNodeVertexColor")
        vcol.layer_name = "Col"
        nt.links.new(vcol.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = 0.82
        bsdf.inputs["Metallic"].default_value = 0.0


def srgb(hexcolor):
    h = hexcolor.lstrip("#")
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple((v / 12.92 if v <= 0.04045 else ((v + 0.055) / 1.055) ** 2.4) for v in c)


def paint(obj, color, team=False):
    me = obj.data
    if not me.color_attributes.get("Col"):
        me.color_attributes.new(name="Col", type="FLOAT_COLOR", domain="CORNER")
    layer = me.color_attributes["Col"]
    r, g, b = srgb(color)
    a = 1.0 if team else 0.0
    for i in range(len(layer.data)):
        layer.data[i].color = (r, g, b, a)


def finish(name, objects, origin_z=0.0):
    """Join, set the origin at ground centre, select and export one GLB."""
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    obj = bpy.context.view_layer.objects.active
    obj.name = name
    obj.data.name = name
    # origin at (0,0,origin_z) in world space
    bpy.context.scene.cursor.location = Vector((0, 0, origin_z))
    bpy.ops.object.origin_set(type="ORIGIN_CURSOR")
    obj.location = (0, 0, 0)
    path = os.path.join(OUT, name + ".glb")
    os.makedirs(OUT, exist_ok=True)
    props = bpy.ops.export_scene.gltf.get_rna_type().properties.keys()
    desired = dict(
        filepath=path, export_format="GLB", use_selection=True, export_apply=True,
        export_yup=True, export_animations=False, export_skins=False, export_morph=False,
        export_cameras=False, export_lights=False, export_extras=False,
        export_materials="EXPORT", export_image_format="NONE", export_texcoords=True,
        export_normals=True, export_tangents=False, export_colors=True,
        export_vertex_color="ACTIVE", export_all_vertex_colors=False
    )
    kwargs = {k: v for k, v in desired.items() if k in props or k == "filepath"}
    bpy.ops.export_scene.gltf(**kwargs)
    print("exported", path)
    bpy.data.objects.remove(obj, do_unlink=True)


# ───────────────────────── primitives ─────────────────────────

def _attach(obj, color, team):
    COL.objects.link(obj)
    obj.data.materials.append(MAT)
    paint(obj, color, team)
    return obj


def cube(loc, scale, color, team=False, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=2.0)
    mtx = Matrix.Translation(loc)
    if rot is not None:
        mtx = mtx @ rot
    bmesh.ops.transform(bm, matrix=mtx @ Matrix.Diagonal((*scale, 1.0)), verts=bm.verts)
    me = bpy.data.meshes.new("cube")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = False
    return _attach(bpy.data.objects.new("cube", me), color, team)


def ico(loc, scale, color, team=False, sub=1, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=1.0)
    s = (scale, scale, scale) if isinstance(scale, (int, float)) else scale
    mtx = Matrix.Translation(loc)
    if rot is not None:
        mtx = mtx @ rot
    bmesh.ops.transform(bm, matrix=mtx @ Matrix.Diagonal((*s, 1.0)), verts=bm.verts)
    me = bpy.data.meshes.new("ico")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return _attach(bpy.data.objects.new("ico", me), color, team)


def cyl(loc, r1, r2, depth, color, team=False, seg=8, rot=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=depth)
    mtx = Matrix.Translation(loc)
    if rot is not None:
        mtx = mtx @ rot
    bmesh.ops.transform(bm, matrix=mtx, verts=bm.verts)
    me = bpy.data.meshes.new("cyl")
    bm.to_mesh(me)
    bm.free()
    for p in me.polygons:
        p.use_smooth = True
    return _attach(bpy.data.objects.new("cyl", me), color, team)


def cone(loc, r, depth, color, team=False, seg=8, rot=None):
    return cyl(loc, r, 0.0, depth, color, team, seg, rot)


# ───────────────────────── units ─────────────────────────

def humanoid(tunic, team=True, skin="#c89070", hood=None, cloak=None, helmet=None,
             shield=None, weapon=None, height=1.0):
    parts = []
    h = height
    # legs
    for s in (-1, 1):
        parts.append(cube((s * 0.09, 0, 0.24 * h), (0.055, 0.06, 0.24 * h), "#2b2622"))
        parts.append(cube((s * 0.09, 0.02, 0.03), (0.06, 0.1, 0.03), "#1a1714"))
    # torso
    parts.append(cube((0, 0, 0.66 * h), (0.14, 0.1, 0.2 * h), tunic, team))
    parts.append(cube((0, 0, 0.52 * h), (0.15, 0.11, 0.04), "#3a2a1a"))
    # arms
    for s in (-1, 1):
        parts.append(cube((s * 0.19, 0, 0.66 * h), (0.045, 0.045, 0.17 * h), tunic, team))
        parts.append(ico((s * 0.19, 0, 0.48 * h), 0.045, skin, sub=1))
    # head
    parts.append(ico((0, 0, 0.95 * h), (0.09, 0.09, 0.1), skin, sub=2))
    if hood:
        parts.append(ico((0, -0.01, 1.0 * h), (0.12, 0.12, 0.09), hood, team, sub=2))
        parts.append(cone((0, -0.02, 1.1 * h), 0.09, 0.12, hood, team, seg=7))
    if helmet:
        parts.append(ico((0, 0, 1.02 * h), (0.105, 0.105, 0.075), helmet, sub=2))
        parts.append(cube((0, -0.1, 0.98 * h), (0.05, 0.02, 0.02), "#1a1714"))
    if cloak:
        parts.append(cube((0, 0.09, 0.62 * h), (0.16, 0.02, 0.26 * h), cloak, team))
    if shield:
        parts.append(cyl((0.24, -0.02, 0.64 * h), 0.14, 0.14, 0.035, shield, team, seg=8,
                         rot=Matrix.Rotation(math.radians(90), 4, "Y")))
        parts.append(ico((0.24, -0.05, 0.64 * h), 0.035, "#c9ae70", sub=1))
    if weapon == "sword":
        parts.append(cube((0.27, -0.05, 0.72 * h), (0.012, 0.012, 0.3), "#c8d0d8"))
        parts.append(cube((0.27, -0.05, 0.45 * h), (0.05, 0.02, 0.02), "#c9ae70"))
    if weapon == "spear":
        parts.append(cyl((0.26, -0.04, 0.8 * h), 0.012, 0.012, 1.1, "#6a4a2a", seg=5))
        parts.append(cone((0.26, -0.04, 1.38 * h), 0.035, 0.14, "#c8d0d8", seg=5))
    if weapon == "hoe":
        parts.append(cyl((0.27, -0.04, 0.55 * h), 0.012, 0.012, 0.55, "#6a4a2a", seg=5))
        parts.append(cube((0.27, -0.1, 0.3 * h), (0.06, 0.02, 0.02), "#7a746a"))
    return parts


def villager():
    return humanoid("#6a7a4a", hood="#5a4a32", weapon="hoe")


def swordsman():
    return humanoid("#4a5a72", helmet="#8a8a92", shield="#7a2a2a", weapon="sword")


def archer():
    parts = humanoid("#5a4a32", hood="#3a4a32")
    parts.append(cyl((-0.22, -0.02, 0.66), 0.02, 0.02, 0.42, "#6a4a2a", seg=5,
                     rot=Matrix.Rotation(math.radians(20), 4, "Y")))
    parts.append(cyl((-0.22, -0.02, 0.66), 0.11, 0.11, 0.012, "#c9ae70", seg=6,
                     rot=Matrix.Rotation(math.radians(20), 4, "X")))
    parts.append(cube((0.12, 0.1, 0.7), (0.05, 0.05, 0.16), "#4a3020"))
    return parts


def spearman():
    return humanoid("#5a6a4a", helmet="#a08a6a", weapon="spear")


def scout():
    parts = []
    horse = "#3a2618"
    for s in (-1, 1):
        for x in (-0.28, 0.28):
            parts.append(cube((x, s * 0.12, 0.3), (0.045, 0.045, 0.3), "#2a1c12"))
    parts.append(ico((0, 0, 0.62), (0.36, 0.16, 0.16), horse, sub=2))
    parts.append(ico((0.34, 0, 0.82), (0.1, 0.09, 0.16), horse, sub=2))
    parts.append(ico((0.46, 0, 0.92), (0.13, 0.07, 0.07), horse, sub=2))
    parts.append(cone((0.36, 0.04, 1.0), 0.03, 0.1, "#2a1c12", seg=5))
    parts.append(cone((0.36, -0.04, 1.0), 0.03, 0.1, "#2a1c12", seg=5))
    parts.append(cyl((-0.42, 0, 0.7), 0.06, 0.01, 0.42, "#1a120c", seg=5,
                     rot=Matrix.Rotation(math.radians(50), 4, "Y")))
    # rider
    rider = humanoid("#6a3a2a", skin="#c89070", helmet="#8a8a92", weapon="sword", height=0.62)
    for ob in rider:
        ob.location.z += 0.72
    parts.extend(rider)
    return parts


# ───────────────────────── buildings ─────────────────────────

def towncenter():
    parts = []
    # plinth
    parts.append(cube((0, 0, 0.08), (1.0, 1.0, 0.08), "#5a5248"))
    # stone base
    parts.append(cube((0, 0, 0.35), (0.82, 0.82, 0.25), "#7a7268"))
    parts.append(cube((0, 0, 0.66), (0.72, 0.72, 0.12), "#8a8278"))
    # timber frame
    for x in (-0.5, 0.5):
        for y in (-0.5, 0.5):
            parts.append(cube((x, y, 0.55), (0.05, 0.05, 0.3), "#3a2a1a"))
    # main hall
    parts.append(cube((0, 0, 0.95), (0.6, 0.55, 0.22), "#c9b48a"))
    parts.append(cube((0, 0, 1.2), (0.62, 0.58, 0.04), "#8a5a32"))
    # roof
    parts.append(cone((0, 0, 1.5), 0.95, 0.55, "#6a3a2a", True, seg=4,
                      rot=Matrix.Rotation(math.radians(45), 4, "Z")))
    # tower
    parts.append(cube((-0.62, 0.55, 0.9), (0.22, 0.22, 0.7), "#8a8278"))
    parts.append(cone((-0.62, 0.55, 1.75), 0.3, 0.6, "#7a2a2a", True, seg=4,
                      rot=Matrix.Rotation(math.radians(45), 4, "Z")))
    # banner
    parts.append(cube((0.55, -0.6, 0.8), (0.02, 0.02, 0.5), "#3a2a1a"))
    parts.append(cube((0.55, -0.62, 1.0), (0.06, 0.01, 0.18), "#7a2a2a", True))
    # door + windows
    parts.append(cube((0, -0.56, 0.45), (0.12, 0.03, 0.18), "#3a2414"))
    for x in (-0.3, 0.3):
        parts.append(cube((x, -0.56, 0.95), (0.07, 0.02, 0.08), "#f0c869", True))
    return parts


def house():
    parts = []
    parts.append(cube((0, 0, 0.3), (0.7, 0.6, 0.3), "#d8c8a8"))
    for x in (-0.6, 0.6):
        parts.append(cube((x, 0, 0.3), (0.04, 0.04, 0.32), "#3a2a1a"))
    parts.append(cone((0, 0, 0.72), 0.9, 0.5, "#7a5a32", seg=4,
                      rot=Matrix.Rotation(math.radians(45), 4, "Z")))
    parts.append(cube((0, -0.61, 0.2), (0.1, 0.02, 0.16), "#3a2414"))
    parts.append(cube((0.3, -0.61, 0.36), (0.06, 0.01, 0.06), "#f0c869", True))
    parts.append(cube((-0.42, 0.4, 0.55), (0.06, 0.06, 0.2), "#5a5248"))
    return parts


def barracks():
    parts = []
    parts.append(cube((0, 0, 0.35), (1.1, 0.7, 0.35), "#8a7a62"))
    parts.append(cube((0, 0, 0.7), (1.0, 0.6, 0.12), "#a08a6a"))
    parts.append(cone((0, 0, 1.0), 1.25, 0.4, "#5a3a2a", True, seg=4,
                      rot=Matrix.Rotation(math.radians(45), 4, "Z")))
    for x in (-0.8, 0.8):
        parts.append(cube((x, 0, 0.4), (0.05, 0.05, 0.42), "#3a2a1a"))
    # weapon rack
    parts.append(cube((0.7, -0.62, 0.5), (0.2, 0.02, 0.02), "#4a3020"))
    for i in range(3):
        parts.append(cyl((0.55 + i * 0.14, -0.6, 0.6), 0.012, 0.012, 0.6, "#7a746a", seg=5))
    # banner + door
    parts.append(cube((-0.7, -0.66, 0.85), (0.02, 0.02, 0.4), "#3a2a1a"))
    parts.append(cube((-0.7, -0.68, 1.02), (0.07, 0.01, 0.16), "#7a2a2a", True))
    parts.append(cube((0, -0.71, 0.28), (0.16, 0.02, 0.22), "#3a2414"))
    return parts


def archery():
    parts = []
    parts.append(cube((0, 0, 0.2), (0.9, 0.6, 0.2), "#6a5a42"))
    for x in (-0.7, 0.7):
        for y in (-0.45, 0.45):
            parts.append(cube((x, y, 0.55), (0.05, 0.05, 0.35), "#3a2a1a"))
    parts.append(cone((0, 0, 0.9), 1.0, 0.35, "#4a5a3a", True, seg=4,
                      rot=Matrix.Rotation(math.radians(45), 4, "Z")))
    # target
    parts.append(cyl((0, 0.3, 0.45), 0.28, 0.28, 0.05, "#d8c8a8", seg=12,
                     rot=Matrix.Rotation(math.radians(90), 4, "X")))
    parts.append(cyl((0, 0.33, 0.45), 0.18, 0.18, 0.05, "#a83232", seg=12,
                     rot=Matrix.Rotation(math.radians(90), 4, "X")))
    parts.append(cyl((0, 0.36, 0.45), 0.07, 0.07, 0.05, "#f0c869", seg=10,
                     rot=Matrix.Rotation(math.radians(90), 4, "X")))
    return parts


def lumbercamp():
    parts = []
    parts.append(cube((0, 0, 0.15), (0.7, 0.55, 0.15), "#5a4a32"))
    parts.append(cone((0, 0, 0.6), 0.85, 0.35, "#4a3a22", seg=4,
                      rot=Matrix.Rotation(math.radians(45), 4, "Z")))
    for x in (-0.5, 0.5):
        parts.append(cube((x, 0, 0.3), (0.04, 0.04, 0.25), "#2a1c12"))
    # log pile
    for i in range(3):
        parts.append(cyl((-0.2 + i * 0.2, 0.35, 0.2), 0.08, 0.08, 0.5, "#6a4a2a", seg=6,
                         rot=Matrix.Rotation(math.radians(90), 4, "Y")))
    parts.append(cube((0.55, -0.2, 0.25), (0.02, 0.02, 0.2), "#8a8278"))
    parts.append(cube((0.55, -0.22, 0.42), (0.08, 0.02, 0.06), "#a8a8a8"))
    return parts


def farm():
    parts = []
    parts.append(cube((0, 0, 0.04), (0.95, 0.95, 0.04), "#4a3a1e"))
    for i in range(5):
        parts.append(cube((-0.7 + i * 0.35, 0, 0.08), (0.05, 0.9, 0.05), "#6a5a2a"))
    for i in range(4):
        for j in range(4):
            parts.append(ico((-0.6 + i * 0.4, -0.6 + j * 0.4, 0.16), (0.06, 0.06, 0.1), "#8a9a4a", sub=1))
    # scarecrow
    parts.append(cube((0.65, 0.65, 0.35), (0.02, 0.02, 0.35), "#4a3020"))
    parts.append(cube((0.65, 0.65, 0.55), (0.18, 0.02, 0.02), "#4a3020"))
    parts.append(ico((0.65, 0.65, 0.68), (0.08, 0.08, 0.08), "#c9b48a", sub=1))
    return parts


def wall():
    parts = []
    for i in range(3):
        parts.append(cyl((-0.3 + i * 0.3, 0, 0.4), 0.07, 0.06, 0.8, "#6a4a2a", seg=6))
        parts.append(cone((-0.3 + i * 0.3, 0, 0.85), 0.07, 0.15, "#6a4a2a", seg=6))
    parts.append(cube((0, 0, 0.3), (0.45, 0.05, 0.05), "#4a3020"))
    return parts


# ───────────────────────── environment ─────────────────────────

def tree():
    parts = []
    parts.append(cyl((0, 0, 0.5), 0.12, 0.09, 1.0, "#3a2a1a", seg=6))
    for i, (z, r) in enumerate(((1.0, 0.7), (1.45, 0.55), (1.85, 0.38))):
        parts.append(cone((0, 0, z), r, 0.7, ["#1d3a24", "#24482c", "#2c5634"][i], seg=7))
    return parts


def oak():
    parts = []
    parts.append(cyl((0, 0, 0.7), 0.15, 0.11, 1.4, "#3a2a1a", seg=6))
    parts.append(ico((0, 0, 1.6), (0.7, 0.7, 0.55), "#2a4a2a", sub=2))
    parts.append(ico((0.4, 0.2, 1.9), (0.45, 0.45, 0.4), "#345a34", sub=2))
    parts.append(ico((-0.4, -0.15, 1.85), (0.4, 0.4, 0.35), "#24402a", sub=2))
    return parts


def berry():
    parts = []
    parts.append(ico((0, 0, 0.4), (0.4, 0.4, 0.32), "#2a4a2a", sub=2))
    parts.append(ico((0.3, 0.1, 0.5), (0.22, 0.22, 0.18), "#345a34", sub=1))
    parts.append(ico((-0.25, -0.1, 0.45), (0.2, 0.2, 0.16), "#2a4a2a", sub=1))
    for i in range(9):
        a = i / 9 * math.tau
        parts.append(ico((math.cos(a) * 0.32, math.sin(a) * 0.32, 0.5 + (i % 3) * 0.06), 0.04, "#a83232", sub=1))
    return parts


def goldmine():
    parts = []
    parts.append(ico((0, 0, 0.35), (0.6, 0.5, 0.35), "#6a645c", sub=2))
    parts.append(ico((0.3, 0.2, 0.55), (0.25, 0.22, 0.2), "#7a746a", sub=1))
    for i in range(7):
        a = i / 7 * math.tau
        parts.append(ico((math.cos(a) * 0.4, math.sin(a) * 0.35, 0.45 + (i % 2) * 0.12), (0.08, 0.06, 0.06),
                         "#e0b040", sub=1))
    parts.append(cube((0.55, -0.25, 0.15), (0.14, 0.1, 0.08), "#4a3020"))
    return parts


def stonequarry():
    parts = []
    parts.append(ico((0, 0, 0.3), (0.55, 0.45, 0.3), "#7a746a", sub=2))
    parts.append(ico((-0.35, 0.2, 0.5), (0.25, 0.22, 0.2), "#8a8278", sub=1))
    for i in range(3):
        parts.append(cube((0.25 + (i % 2) * 0.25, -0.2 + i * 0.18, 0.1), (0.14, 0.12, 0.1), "#a09a90"))
    return parts


# ───────────────────────── targets & main ─────────────────────────

TARGETS = {
    "villager": villager,
    "swordsman": swordsman,
    "archer": archer,
    "spearman": spearman,
    "scout": scout,
    "towncenter": towncenter,
    "house": house,
    "barracks": barracks,
    "archery": archery,
    "lumbercamp": lumbercamp,
    "farm": farm,
    "wall": wall,
    "tree": tree,
    "oak": oak,
    "berry": berry,
    "goldmine": goldmine,
    "stonequarry": stonequarry
}


def main(args=None):
    args = list(args or [])
    names = list(TARGETS) if not args or args[0] == "all" else args
    scene = bpy.context.scene
    snap = {
        "cursor": scene.cursor.location.copy(),
        "active": bpy.context.view_layer.objects.active,
        "selected": list(bpy.context.selected_objects)
    }
    setup()
    try:
        for name in names:
            parts = TARGETS[name]()
            finish(name, parts)
    finally:
        setup()
        scene.cursor.location = snap["cursor"]
        bpy.ops.object.select_all(action="DESELECT")
        for ob in snap["selected"]:
            try:
                ob.select_set(True)
            except ReferenceError:
                pass
        try:
            bpy.context.view_layer.objects.active = snap["active"]
        except ReferenceError:
            pass


if __name__ == "__main__":
    argv = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else sys.argv[1:]
    main(argv)
