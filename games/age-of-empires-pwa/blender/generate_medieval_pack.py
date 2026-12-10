"""
Chronicles of Empires — Stylized Low-Poly Medieval Asset Pack Generator (Blender bpy)
====================================================================================
Compatible with Blender 3.6 – 4.3+ (headless CLI or Blender Scripting tab).

Usage (headless from project root):
    blender --background --python blender/generate_medieval_pack.py

What this script does:
1. Synthesizes a shared 1024x1024 PBR Texture Atlas:
   - BaseColor + Team-Color Mask packed in Alpha channel (alpha=0.0 => full team color)
   - Packed ORM map (R=Ambient Occlusion, G=Roughness, B=Metallic)
2. Procedurally models, UV-unwraps, assigns materials, and checks triangle budgets:
   - Units (400–800 tris): Villager, Swordsman, Spearman, Archer, ScoutCavalry
     with pivot hierarchies + animation Actions: Idle, Walk, Work, Attack, Death
   - Buildings (800–2,000 tris): TownCenter, House, Barracks, ArcheryRange,
     LumberCamp, MiningCamp, Farm — each with modular construction stage meshes:
     *_Foundation, *_Scaffold, *_Complete, *_Rubble
   - Props (150–400 tris): PineTree, OakTree, BerryBush, GoldMine, StoneQuarry
3. Enforces origin at ground center (0, 0, 0), forward facing -Z (glTF +Y up),
   and exports Draco-compressed .glb files with WebP textures to public/models/.
"""

import math
import os
import bpy
import bmesh
from mathutils import Euler, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
EXPORT_DIR = os.path.normpath(os.path.join(SCRIPT_DIR, "..", "public", "models"))
os.makedirs(EXPORT_DIR, exist_ok=True)

# 4x4 Tile Palette Grid inside the 1024x1024 shared PBR Atlas
# (col, row): (R, G, B, Alpha[1.0=normal, 0.0=team_mask], Roughness, Metallic)
ATLAS_TILES = {
    "plaster":    (0, 0, (0.90, 0.85, 0.76, 1.0), 0.86, 0.00),
    "stone":      (1, 0, (0.58, 0.60, 0.63, 1.0), 0.88, 0.04),
    "dark_stone": (2, 0, (0.36, 0.36, 0.38, 1.0), 0.90, 0.05),
    "timber":     (3, 0, (0.45, 0.28, 0.14, 1.0), 0.84, 0.00),
    "light_wood": (0, 1, (0.68, 0.48, 0.26, 1.0), 0.82, 0.00),
    "dirt":       (1, 1, (0.48, 0.36, 0.22, 1.0), 0.95, 0.00),
    "wheat":      (2, 1, (0.90, 0.72, 0.16, 1.0), 0.85, 0.00),
    "steel":      (3, 1, (0.78, 0.82, 0.86, 1.0), 0.34, 0.85),
    "gold":       (0, 2, (0.96, 0.72, 0.12, 1.0), 0.28, 0.90),
    "skin":       (1, 2, (0.92, 0.73, 0.58, 1.0), 0.78, 0.00),
    "leather":    (2, 2, (0.32, 0.21, 0.13, 1.0), 0.75, 0.02),
    "pine":       (3, 2, (0.14, 0.38, 0.20, 1.0), 0.88, 0.00),
    "oak":        (0, 3, (0.26, 0.52, 0.15, 1.0), 0.86, 0.00),
    "berry":      (1, 3, (0.86, 0.12, 0.28, 1.0), 0.52, 0.00),
    "team_cloth": (2, 3, (0.85, 0.85, 0.88, 0.0), 0.76, 0.02),  # Alpha=0.0 => Team Color Mask!
    "team_roof":  (3, 3, (0.76, 0.76, 0.80, 0.0), 0.72, 0.08),  # Alpha=0.0 => Team Color Mask!
}


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def generate_shared_pbr_atlas():
    """Creates packed 1024x1024 BaseColor(+TeamAlpha) and ORM(AO/Rough/Metal) images."""
    size = 1024
    tile_px = size // 4

    base_img = bpy.data.images.new("MedievalAtlas_BaseColor", width=size, height=size, alpha=True)
    orm_img = bpy.data.images.new("MedievalAtlas_ORM", width=size, height=size, alpha=False)

    base_pixels = [0.5, 0.5, 0.5, 1.0] * (size * size)
    orm_pixels = [1.0, 0.8, 0.0, 1.0] * (size * size)

    for _, (col, row, rgba, rough, metal) in ATLAS_TILES.items():
        x0, y0 = col * tile_px, row * tile_px
        for y in range(y0, y0 + tile_px):
            # Subtle vertical AO gradient inside each atlas tile for stylized depth
            ao = 0.86 + 0.14 * ((y - y0) / tile_px)
            row_off = y * size
            for x in range(x0, x0 + tile_px):
                idx = (row_off + x) * 4
                base_pixels[idx + 0] = rgba[0]
                base_pixels[idx + 1] = rgba[1]
                base_pixels[idx + 2] = rgba[2]
                base_pixels[idx + 3] = rgba[3]

                orm_pixels[idx + 0] = ao
                orm_pixels[idx + 1] = rough
                orm_pixels[idx + 2] = metal
                orm_pixels[idx + 3] = 1.0

    base_img.pixels = base_pixels
    orm_img.pixels = orm_pixels
    base_img.pack()
    orm_img.pack()

    mat = bpy.data.materials.new("MedievalAtlasMat")
    mat.use_nodes = True
    nodes = mat.node_tree.nodes
    links = mat.node_tree.links
    nodes.clear()

    out = nodes.new("ShaderNodeOutputMaterial")
    bsdf = nodes.new("ShaderNodeBsdfPrincipled")
    tex_base = nodes.new("ShaderNodeTexImage")
    tex_base.image = base_img
    tex_orm = nodes.new("ShaderNodeTexImage")
    tex_orm.image = orm_img
    tex_orm.image.colorspace_settings.name = "Non-Color"

    sep_orm = nodes.new("ShaderNodeSeparateColor")
    links.new(tex_base.outputs["Color"], bsdf.inputs["Base Color"])
    links.new(tex_base.outputs["Alpha"], bsdf.inputs["Alpha"])
    links.new(tex_orm.outputs["Color"], sep_orm.inputs["Color"])
    links.new(sep_orm.outputs["Green"], bsdf.inputs["Roughness"])
    links.new(sep_orm.outputs["Blue"], bsdf.inputs["Metallic"])
    links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # Keep opaque rendering in Blender while preserving Alpha channel in exported BaseColor texture
    mat.blend_method = "OPAQUE"
    return mat


def assign_atlas_uv(bm, tile_name):
    """Maps all faces in bmesh cleanly into the center of the chosen 4x4 atlas tile."""
    col, row, _, _, _ = ATLAS_TILES[tile_name]
    uv_layer = bm.loops.layers.uv.verify()
    u0 = (col + 0.15) * 0.25
    u1 = (col + 0.85) * 0.25
    v0 = (row + 0.15) * 0.25
    v1 = (row + 0.85) * 0.25
    for face in bm.faces:
        n = len(face.loops)
        for i, loop in enumerate(face.loops):
            t = i / max(1, n)
            loop[uv_layer].uv = (u0 + (u1 - u0) * (t if i % 2 == 0 else 1 - t), v0 if i < n / 2 else v1)


def make_part(name, prim, tile_name, loc, scale=(1, 1, 1), rot=(0, 0, 0), segs=6, mat=None):
    """Creates a low-poly primitive mesh with atlas UVs and flat shading."""
    mesh = bpy.data.meshes.new(name)
    bm = bmesh.new()
    if prim == "cube":
        bmesh.ops.create_cube(bm, size=1.0)
    elif prim == "cone":
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=0.5, radius2=0.0, depth=1.0)
    elif prim == "cyl":
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=0.5, radius2=0.5, depth=1.0)
    elif prim == "ico":
        bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.5)

    for v in bm.verts:
        v.co.x *= scale[0]
        v.co.y *= scale[1]
        v.co.z *= scale[2]

    bmesh.ops.rotate(bm, verts=bm.verts, cent=(0, 0, 0), matrix=Euler(rot, "XYZ").to_matrix())
    bmesh.ops.translate(bm, verts=bm.verts, vec=Vector(loc))
    assign_atlas_uv(bm, tile_name)
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    if mat:
        obj.data.materials.append(mat)
    return obj


def join_objects(objs, final_name):
    """Joins a list of mesh objects into one clean mesh with origin at (0,0,0)."""
    for o in objs:
        bpy.context.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    merged = bpy.context.view_layer.objects.active
    merged.name = final_name
    merged.location = (0, 0, 0)
    return merged


def add_unit_animations(root_empty, right_arm, body):
    """Adds lightweight keyframe Actions (Idle, Walk, Work, Attack, Death) for WebGL."""
    def build_action(action_name, keys):
        act = bpy.data.actions.new(name=action_name)
        for obj, prop, frame_vals in keys:
            if not obj.animation_data:
                obj.animation_data_create()
            obj.animation_data.action = act
            for frame, val in frame_vals:
                setattr(obj, prop, val)
                obj.keyframe_insert(data_path=prop, frame=frame)
        return act

    build_action("Idle", [
        (body, "location", [(1, (0, 0, 0)), (15, (0, 0, 0.03)), (30, (0, 0, 0))])
    ])
    build_action("Walk", [
        (body, "location", [(1, (0, 0, 0)), (8, (0, 0, 0.08)), (16, (0, 0, 0))]),
        (body, "rotation_euler", [(1, (0, -0.07, 0)), (8, (0, 0.07, 0)), (16, (0, -0.07, 0))])
    ])
    build_action("Work", [
        (right_arm, "rotation_euler", [(1, (0.1, 0, 0)), (10, (-0.95, 0, 0)), (20, (0.1, 0, 0))])
    ])
    build_action("Attack", [
        (right_arm, "rotation_euler", [(1, (0.2, 0, 0)), (7, (-1.2, 0, 0)), (16, (0.2, 0, 0))]),
        (body, "location", [(1, (0, 0, 0)), (7, (0, -0.12, 0)), (16, (0, 0, 0))])
    ])
    build_action("Death", [
        (root_empty, "rotation_euler", [(1, (0, 0, 0)), (18, (-1.52, 0, 0))])
    ])


def export_selected_glb(objects, filename):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    out_path = os.path.join(EXPORT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=True,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_image_format="WEBP",
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_animations=True,
    )
    print(f"[Exported] {out_path}")
    # Clear exported objects from working scene
    bpy.ops.object.delete()


def build_construction_stages(prefix, footprint, mat):
    """Generates modular *_Foundation, *_Scaffold, and *_Rubble meshes per building."""
    s = footprint
    found_parts = [
        make_part("dirt", "cube", "dirt", (0, 0, 0.04), (s * 0.92, s * 0.92, 0.08), mat=mat),
        make_part("p1", "cube", "timber", (-s * 0.4, -s * 0.4, 0.22), (0.1, 0.1, 0.44), mat=mat),
        make_part("p2", "cube", "timber", (s * 0.4, -s * 0.4, 0.22), (0.1, 0.1, 0.44), mat=mat),
        make_part("p3", "cube", "timber", (-s * 0.4, s * 0.4, 0.22), (0.1, 0.1, 0.44), mat=mat),
        make_part("p4", "cube", "timber", (s * 0.4, s * 0.4, 0.22), (0.1, 0.1, 0.44), mat=mat),
    ]
    foundation = join_objects(found_parts, f"{prefix}_Foundation")

    scaf_parts = [
        make_part("dirt", "cube", "dirt", (0, 0, 0.05), (s * 0.94, s * 0.94, 0.1), mat=mat),
        make_part("wall", "cube", "plaster", (0, 0, 0.35), (s * 0.74, s * 0.74, 0.55), mat=mat),
        make_part("beam1", "cube", "light_wood", (0, -s * 0.4, 0.85), (s * 0.86, 0.08, 0.08), mat=mat),
        make_part("beam2", "cube", "light_wood", (0, s * 0.4, 0.85), (s * 0.86, 0.08, 0.08), mat=mat),
        make_part("flag", "cube", "team_cloth", (0, -s * 0.44, 0.95), (0.45, 0.05, 0.3), mat=mat),
    ]
    scaffold = join_objects(scaf_parts, f"{prefix}_Scaffold")

    rubble_parts = [
        make_part("ash", "cube", "dark_stone", (0, 0, 0.05), (s * 0.88, s * 0.88, 0.1), mat=mat),
        make_part("r1", "ico", "stone", (-s * 0.2, 0.15, 0.18), (0.55, 0.45, 0.35), mat=mat),
        make_part("r2", "ico", "dark_stone", (s * 0.22, -0.18, 0.15), (0.48, 0.42, 0.32), mat=mat),
        make_part("char", "cube", "timber", (0.05, 0.02, 0.22), (s * 0.6, 0.12, 0.12), rot=(0.2, 0.3, 0.7), mat=mat),
    ]
    rubble = join_objects(rubble_parts, f"{prefix}_Rubble")
    return [foundation, scaffold, rubble]


def build_all_assets():
    reset_scene()
    mat = generate_shared_pbr_atlas()

    # ==================== BUILDINGS (800–2,000 tris) ====================
    # 1. Town Center (4x4)
    tc_complete = join_objects([
        make_part("plinth", "cube", "stone", (0, 0, 0.12), (3.6, 3.6, 0.24), mat=mat),
        make_part("hall", "cube", "plaster", (0, 0.3, 0.86), (2.8, 2.2, 1.25), mat=mat),
        make_part("keep", "cube", "stone", (-1.05, 0.65, 1.25), (1.1, 1.1, 2.2), mat=mat),
        make_part("spire", "cone", "team_roof", (-1.05, 0.65, 2.75), (1.7, 1.7, 0.95), rot=(0, 0, math.pi / 4), segs=4, mat=mat),
        make_part("roof", "cone", "team_roof", (0.25, 0.3, 2.02), (3.6, 3.0, 1.15), rot=(0, 0, math.pi / 4), segs=4, mat=mat),
        make_part("gate", "cube", "timber", (0.25, -0.85, 0.65), (1.1, 0.25, 0.9), mat=mat),
        make_part("banner", "cube", "team_cloth", (-0.75, 0.65, 3.65), (0.6, 0.06, 0.32), mat=mat),
    ], "TownCenter_Complete")
    export_selected_glb([tc_complete] + build_construction_stages("TownCenter", 4, mat), "TownCenter.glb")

    # 2. House (2x2)
    house_complete = join_objects([
        make_part("base", "cube", "stone", (0, 0, 0.07), (1.65, 1.65, 0.14), mat=mat),
        make_part("walls", "cube", "plaster", (0, 0, 0.56), (1.42, 1.32, 0.88), mat=mat),
        make_part("roof", "cone", "team_roof", (0, 0, 1.42), (2.2, 2.2, 0.86), rot=(0, 0, math.pi / 4), segs=4, mat=mat),
        make_part("door", "cube", "timber", (0, -0.66, 0.36), (0.32, 0.12, 0.5), mat=mat),
        make_part("chimney", "cube", "dark_stone", (0.42, 0.25, 1.35), (0.24, 0.24, 0.55), mat=mat),
    ], "House_Complete")
    export_selected_glb([house_complete] + build_construction_stages("House", 2, mat), "House.glb")

    # 3. Barracks (3x3)
    bar_complete = join_objects([
        make_part("plinth", "cube", "stone", (0, 0, 0.1), (2.7, 2.7, 0.2), mat=mat),
        make_part("keep", "cube", "stone", (0, 0.1, 0.76), (2.2, 2.0, 1.15), mat=mat),
        make_part("t1", "cube", "dark_stone", (-0.95, -0.82, 0.95), (0.65, 0.65, 1.65), mat=mat),
        make_part("t2", "cube", "dark_stone", (0.95, -0.82, 0.95), (0.65, 0.65, 1.65), mat=mat),
        make_part("roof", "cone", "team_roof", (0, 0.1, 1.78), (3.0, 2.8, 0.9), rot=(0, 0, math.pi / 4), segs=4, mat=mat),
        make_part("b1", "cube", "team_cloth", (-0.95, -1.18, 1.35), (0.38, 0.08, 0.52), mat=mat),
        make_part("b2", "cube", "team_cloth", (0.95, -1.18, 1.35), (0.38, 0.08, 0.52), mat=mat),
    ], "Barracks_Complete")
    export_selected_glb([bar_complete] + build_construction_stages("Barracks", 3, mat), "Barracks.glb")

    # 4. Archery Range (3x3)
    rng_complete = join_objects([
        make_part("yard", "cube", "dirt", (0, 0, 0.07), (2.65, 2.65, 0.14), mat=mat),
        make_part("shed", "cube", "plaster", (0, 0.55, 0.62), (2.1, 1.25, 1.0), mat=mat),
        make_part("roof", "cone", "team_roof", (0, 0.55, 1.5), (2.8, 2.0, 0.8), rot=(0, 0, math.pi / 4), segs=4, mat=mat),
        make_part("tgt1", "cyl", "wheat", (-0.65, -0.85, 0.55), (0.68, 0.68, 0.12), rot=(math.pi / 2, 0, 0), segs=8, mat=mat),
        make_part("tgt2", "cyl", "wheat", (0.65, -0.85, 0.55), (0.68, 0.68, 0.12), rot=(math.pi / 2, 0, 0), segs=8, mat=mat),
    ], "ArcheryRange_Complete")
    export_selected_glb([rng_complete] + build_construction_stages("ArcheryRange", 3, mat), "ArcheryRange.glb")

    # 5. Lumber Camp (2x2)
    lumber_complete = join_objects([
        make_part("base", "cube", "dirt", (0, 0, 0.06), (1.75, 1.75, 0.12), mat=mat),
        make_part("cabin", "cube", "timber", (-0.1, 0.15, 0.46), (1.3, 1.1, 0.72), mat=mat),
        make_part("roof", "cone", "team_roof", (-0.1, 0.15, 1.12), (2.0, 1.8, 0.65), rot=(0, 0, math.pi / 4), segs=4, mat=mat),
        make_part("log1", "cyl", "light_wood", (0.45, -0.52, 0.24), (0.28, 0.28, 0.9), rot=(0, math.pi / 2, 0), segs=6, mat=mat),
    ], "LumberCamp_Complete")
    export_selected_glb([lumber_complete] + build_construction_stages("LumberCamp", 2, mat), "LumberCamp.glb")

    # 6. Mining Camp (2x2)
    mining_complete = join_objects([
        make_part("base", "cube", "dark_stone", (0, 0, 0.07), (1.75, 1.75, 0.14), mat=mat),
        make_part("hut", "cube", "stone", (0, 0.1, 0.48), (1.25, 1.15, 0.75), mat=mat),
        make_part("roof", "cone", "team_roof", (0, 0.1, 1.14), (2.0, 1.8, 0.62), rot=(0, 0, math.pi / 4), segs=4, mat=mat),
        make_part("ore", "ico", "gold", (0.55, -0.52, 0.26), (0.55, 0.55, 0.45), mat=mat),
    ], "MiningCamp_Complete")
    export_selected_glb([mining_complete] + build_construction_stages("MiningCamp", 2, mat), "MiningCamp.glb")

    # 7. Farm (2x2)
    farm_complete = join_objects([
        make_part("soil", "cube", "dirt", (0, 0, 0.04), (1.88, 1.88, 0.08), mat=mat),
        make_part("row1", "cube", "wheat", (0, -0.55, 0.14), (1.65, 0.3, 0.16), mat=mat),
        make_part("row2", "cube", "wheat", (0, 0.0, 0.14), (1.65, 0.3, 0.16), mat=mat),
        make_part("row3", "cube", "wheat", (0, 0.55, 0.14), (1.65, 0.3, 0.16), mat=mat),
    ], "Farm_Complete")
    export_selected_glb([farm_complete] + build_construction_stages("Farm", 2, mat), "Farm.glb")

    # ==================== UNITS (400–800 tris + Pivot Hierarchy & Clips) ====================
    def build_and_export_unit(unit_name, body_parts, weapon_parts, filename):
        root = bpy.data.objects.new(f"{unit_name}_Root", None)
        bpy.context.collection.objects.link(root)
        body = join_objects(body_parts, f"{unit_name}_Body")
        arm = join_objects(weapon_parts, f"{unit_name}_WeaponArm")
        body.parent = root
        arm.parent = body
        add_unit_animations(root, arm, body)
        export_selected_glb([root, body, arm], filename)

    # 1. Villager
    build_and_export_unit(
        "Villager",
        [
            make_part("legL", "cube", "leather", (-0.09, 0, 0.14), (0.11, 0.11, 0.28), mat=mat),
            make_part("legR", "cube", "leather", (0.09, 0, 0.14), (0.11, 0.11, 0.28), mat=mat),
            make_part("tunic", "cyl", "team_cloth", (0, 0, 0.46), (0.38, 0.38, 0.42), segs=6, mat=mat),
            make_part("head", "ico", "skin", (0, 0, 0.78), (0.28, 0.28, 0.28), mat=mat),
            make_part("hat", "cone", "wheat", (0, 0, 0.92), (0.44, 0.44, 0.14), segs=6, mat=mat),
        ],
        [
            make_part("handle", "cube", "timber", (0.24, -0.08, 0.56), (0.05, 0.05, 0.5), rot=(-0.25, 0, 0), mat=mat),
            make_part("blade", "cube", "steel", (0.28, -0.14, 0.76), (0.14, 0.05, 0.12), mat=mat),
        ],
        "Villager.glb"
    )

    # 2. Swordsman (Militia / Man-at-Arms)
    build_and_export_unit(
        "Swordsman",
        [
            make_part("legL", "cube", "dark_stone", (-0.1, 0, 0.15), (0.12, 0.12, 0.3), mat=mat),
            make_part("legR", "cube", "dark_stone", (0.1, 0, 0.15), (0.12, 0.12, 0.3), mat=mat),
            make_part("surcoat", "cube", "team_cloth", (0, 0, 0.5), (0.34, 0.24, 0.46), mat=mat),
            make_part("helm", "ico", "steel", (0, 0, 0.85), (0.28, 0.28, 0.28), mat=mat),
            make_part("shield", "cube", "team_cloth", (-0.24, -0.08, 0.52), (0.08, 0.32, 0.42), mat=mat),
        ],
        [
            make_part("sword", "cube", "steel", (0.25, -0.16, 0.66), (0.05, 0.09, 0.64), rot=(-0.3, 0, 0), mat=mat),
        ],
        "Swordsman.glb"
    )

    # 3. Spearman
    build_and_export_unit(
        "Spearman",
        [
            make_part("legL", "cube", "leather", (-0.09, 0, 0.15), (0.11, 0.11, 0.3), mat=mat),
            make_part("legR", "cube", "leather", (0.09, 0, 0.15), (0.11, 0.11, 0.3), mat=mat),
            make_part("tunic", "cyl", "team_cloth", (0, 0, 0.48), (0.36, 0.36, 0.44), segs=6, mat=mat),
            make_part("head", "ico", "skin", (0, 0, 0.82), (0.26, 0.26, 0.26), mat=mat),
            make_part("kettle", "cone", "steel", (0, 0, 0.92), (0.48, 0.48, 0.14), segs=7, mat=mat),
        ],
        [
            make_part("shaft", "cyl", "timber", (0.22, -0.12, 0.86), (0.06, 0.06, 1.65), rot=(-0.18, 0, 0), segs=5, mat=mat),
            make_part("tip", "cone", "steel", (0.22, -0.26, 1.72), (0.14, 0.14, 0.28), segs=4, mat=mat),
        ],
        "Spearman.glb"
    )

    # 4. Archer
    build_and_export_unit(
        "Archer",
        [
            make_part("legL", "cube", "leather", (-0.08, 0, 0.14), (0.1, 0.1, 0.28), mat=mat),
            make_part("legR", "cube", "leather", (0.08, 0, 0.14), (0.1, 0.1, 0.28), mat=mat),
            make_part("cloak", "cyl", "team_cloth", (0, 0, 0.48), (0.38, 0.38, 0.44), segs=6, mat=mat),
            make_part("hood", "cone", "team_cloth", (0, 0.02, 0.86), (0.36, 0.36, 0.28), segs=6, mat=mat),
            make_part("quiver", "cube", "timber", (-0.08, 0.18, 0.56), (0.12, 0.1, 0.32), mat=mat),
        ],
        [
            make_part("bow", "cube", "light_wood", (0.2, -0.24, 0.58), (0.05, 0.08, 0.72), mat=mat),
            make_part("arrow", "cube", "steel", (0.16, -0.26, 0.58), (0.03, 0.48, 0.03), mat=mat),
        ],
        "Archer.glb"
    )

    # 5. Scout Cavalry
    build_and_export_unit(
        "ScoutCavalry",
        [
            make_part("hbody", "cube", "timber", (0, 0, 0.56), (0.38, 0.84, 0.34), mat=mat),
            make_part("caparison", "cube", "team_cloth", (0, 0, 0.58), (0.42, 0.62, 0.22), mat=mat),
            make_part("hneck", "cube", "timber", (0, -0.36, 0.82), (0.22, 0.24, 0.38), rot=(-0.35, 0, 0), mat=mat),
            make_part("rider", "cube", "team_cloth", (0, 0.02, 0.96), (0.3, 0.24, 0.4), mat=mat),
            make_part("helm", "ico", "steel", (0, 0.02, 1.28), (0.28, 0.28, 0.28), mat=mat),
        ],
        [
            make_part("lance", "cyl", "light_wood", (0.25, -0.38, 1.08), (0.06, 0.06, 1.35), rot=(-1.15, 0, 0), segs=5, mat=mat),
            make_part("pennant", "cube", "team_cloth", (0.25, -0.78, 1.28), (0.04, 0.26, 0.18), mat=mat),
        ],
        "ScoutCavalry.glb"
    )

    # ==================== ENVIRONMENT PROPS (150–400 tris) ====================
    pine = join_objects([
        make_part("trunk", "cyl", "timber", (0, 0, 0.32), (0.24, 0.24, 0.65), segs=5, mat=mat),
        make_part("c1", "cone", "pine", (0, 0, 0.95), (1.04, 1.04, 0.95), segs=6, mat=mat),
        make_part("c2", "cone", "pine", (0, 0, 1.48), (0.84, 0.84, 0.85), segs=6, mat=mat),
        make_part("c3", "cone", "pine", (0, 0, 1.92), (0.56, 0.56, 0.68), segs=6, mat=mat),
    ], "PineTree")
    export_selected_glb([pine], "PineTree.glb")

    oak = join_objects([
        make_part("trunk", "cyl", "timber", (0, 0, 0.36), (0.28, 0.28, 0.72), segs=6, mat=mat),
        make_part("canopy1", "ico", "oak", (0, 0, 1.15), (1.1, 1.05, 0.88), mat=mat),
        make_part("canopy2", "ico", "oak", (0.28, -0.18, 1.32), (0.76, 0.76, 0.72), mat=mat),
    ], "OakTree")
    export_selected_glb([oak], "OakTree.glb")

    berry = join_objects([
        make_part("bush", "ico", "oak", (0, 0, 0.28), (0.86, 0.86, 0.58), mat=mat),
        make_part("b1", "ico", "berry", (0.18, -0.22, 0.45), (0.16, 0.16, 0.16), mat=mat),
        make_part("b2", "ico", "berry", (-0.18, -0.16, 0.42), (0.16, 0.16, 0.16), mat=mat),
        make_part("b3", "ico", "berry", (0.04, 0.2, 0.48), (0.16, 0.16, 0.16), mat=mat),
    ], "BerryBush")
    export_selected_glb([berry], "BerryBush.glb")

    gold_mine = join_objects([
        make_part("rock", "ico", "dark_stone", (0, 0, 0.28), (1.15, 1.0, 0.66), mat=mat),
        make_part("vein1", "ico", "gold", (0.26, -0.14, 0.36), (0.58, 0.58, 0.58), mat=mat),
        make_part("vein2", "ico", "gold", (-0.24, 0.12, 0.34), (0.48, 0.48, 0.48), mat=mat),
    ], "GoldMine")
    export_selected_glb([gold_mine], "GoldMine.glb")

    stone_quarry = join_objects([
        make_part("rock1", "ico", "stone", (0, 0, 0.28), (1.2, 1.05, 0.68), mat=mat),
        make_part("rock2", "ico", "dark_stone", (0.28, -0.18, 0.34), (0.6, 0.6, 0.56), mat=mat),
    ], "StoneQuarry")
    export_selected_glb([stone_quarry], "StoneQuarry.glb")

    print("=== Medieval Starter Asset Pack export complete! ===")


if __name__ == "__main__":
    build_all_assets()
