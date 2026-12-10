"""
ALPINE SHRED — Procedural Blender 4.x/5.x Low-Poly Asset Pipeline (bpy)
=======================================================================
Run headless from the project root:
    blender --background --python blender/generate_alpine_assets.py

Outputs:
  - public/textures/alpine_atlas_albedo.png (1024x1024 shared stylized palette)
  - public/textures/alpine_atlas_orm.png    (1024x1024 packed R=AO, G=Rough, B=Metal)
  - public/models/rider.glb               (2,000-3,500 tris, 10-bone rig + 11 clips + dual gear)
  - public/models/kicker_big_air.glb      (200-800 tris)
  - public/models/tabletop.glb            (200-800 tris)
  - public/models/grind_rail.glb          (200-800 tris)
  - public/models/funbox.glb              (200-800 tris)
  - public/models/finish_arch.glb         (200-800 tris)
  - public/models/pine_tree.glb           (150-500 tris)
  - public/models/alpine_boulder.glb      (150-500 tris)
  - public/models/slalom_gate.glb         (150-500 tris)

Coordinate Convention:
  - Origin at exact center of ground contact (0, 0, 0).
  - Assets face +Y in Blender so glTF Y-up export maps forward to -Z in Three.js.
"""

import math
import os
import random
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
MODELS_DIR = os.path.join(PROJECT_ROOT, "public", "models")
TEXTURES_DIR = os.path.join(PROJECT_ROOT, "public", "textures")

os.makedirs(MODELS_DIR, exist_ok=True)
os.makedirs(TEXTURES_DIR, exist_ok=True)

# 4x4 Shared PBR Atlas Swatches: (name, (R,G,B), (AO, Roughness, Metallic))
PALETTE = [
    ("snow_bright",    (0.94, 0.98, 1.00), (1.00, 0.84, 0.00)),  # 0
    ("snow_shadow",    (0.72, 0.86, 0.97), (0.94, 0.80, 0.00)),  # 1
    ("jacket_orange",  (1.00, 0.36, 0.12), (0.96, 0.52, 0.04)),  # 2
    ("pants_navy",     (0.09, 0.17, 0.29), (0.92, 0.72, 0.00)),  # 3
    ("helmet_dark",    (0.11, 0.15, 0.21), (0.95, 0.36, 0.18)),  # 4
    ("goggles_cyan",   (0.02, 0.90, 1.00), (1.00, 0.12, 0.86)),  # 5
    ("board_deck",     (0.00, 0.84, 0.98), (0.98, 0.24, 0.20)),  # 6
    ("metal_steel",    (0.83, 0.89, 0.94), (0.96, 0.22, 0.92)),  # 7
    ("pine_green",     (0.10, 0.30, 0.22), (0.86, 0.88, 0.00)),  # 8
    ("bark_brown",     (0.35, 0.22, 0.15), (0.84, 0.92, 0.00)),  # 9
    ("rock_slate",     (0.31, 0.37, 0.45), (0.86, 0.88, 0.04)),  # 10
    ("park_orange",    (1.00, 0.44, 0.10), (0.98, 0.38, 0.08)),  # 11
    ("park_cyan",      (0.00, 0.85, 1.00), (0.98, 0.34, 0.15)),  # 12
    ("flag_red",       (1.00, 0.18, 0.30), (0.95, 0.65, 0.00)),  # 13
    ("flag_blue",      (0.12, 0.48, 1.00), (0.95, 0.65, 0.00)),  # 14
    ("glove_accent",   (0.96, 0.78, 0.62), (0.94, 0.64, 0.00)),  # 15
]

SWATCH = {entry[0]: idx for idx, entry in enumerate(PALETTE)}


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def generate_shared_atlas_textures(size=1024):
    """Create 1024x1024 Albedo + packed ORM PNG textures without external libraries."""
    albedo_path = os.path.join(TEXTURES_DIR, "alpine_atlas_albedo.png")
    orm_path = os.path.join(TEXTURES_DIR, "alpine_atlas_orm.png")

    grid = 4
    cell = size // grid

    albedo_img = bpy.data.images.new("AlpineAtlasAlbedo", width=size, height=size, alpha=False)
    orm_img = bpy.data.images.new("AlpineAtlasORM", width=size, height=size, alpha=False)

    albedo_px = [0.0] * (size * size * 4)
    orm_px = [0.0] * (size * size * 4)

    for idx, (_name, rgb, orm) in enumerate(PALETTE):
        cx = idx % grid
        cy = idx // grid
        x0, x1 = cx * cell, (cx + 1) * cell
        y0, y1 = cy * cell, (cy + 1) * cell
        for y in range(y0, y1):
            # Subtle vertical gradient per swatch for stylized low-poly richness
            v_grad = 0.94 + 0.10 * ((y - y0) / float(cell))
            row_base = y * size * 4
            for x in range(x0, x1):
                i = row_base + x * 4
                albedo_px[i] = min(1.0, rgb[0] * v_grad)
                albedo_px[i + 1] = min(1.0, rgb[1] * v_grad)
                albedo_px[i + 2] = min(1.0, rgb[2] * v_grad)
                albedo_px[i + 3] = 1.0

                orm_px[i] = orm[0]
                orm_px[i + 1] = orm[1]
                orm_px[i + 2] = orm[2]
                orm_px[i + 3] = 1.0

    albedo_img.pixels.foreach_set(albedo_px)
    orm_img.pixels.foreach_set(orm_px)

    albedo_img.filepath_raw = albedo_path
    albedo_img.file_format = "PNG"
    albedo_img.save()

    orm_img.filepath_raw = orm_path
    orm_img.file_format = "PNG"
    orm_img.save()
    return albedo_path, orm_path


def create_shared_material(albedo_path, orm_path):
    """Build single shared PBR material with packed ORM + glTF Occlusion hookup."""
    mat = bpy.data.materials.new(name="MAT_AlpineAtlas")
    mat.use_nodes = True
    nt = mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    out.location = (520, 0)

    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")
    bsdf.location = (200, 0)
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    tex_albedo = nt.nodes.new("ShaderNodeTexImage")
    tex_albedo.location = (-360, 220)
    img_albedo = bpy.data.images.load(albedo_path, check_existing=True)
    img_albedo.colorspace_settings.name = "sRGB"
    tex_albedo.image = img_albedo
    tex_albedo.interpolation = "Closest"

    tex_orm = nt.nodes.new("ShaderNodeTexImage")
    tex_orm.location = (-360, -140)
    img_orm = bpy.data.images.load(orm_path, check_existing=True)
    img_orm.colorspace_settings.name = "Non-Color"
    tex_orm.image = img_orm
    tex_orm.interpolation = "Closest"

    sep = nt.nodes.new("ShaderNodeSeparateColor")
    sep.location = (-80, -140)
    nt.links.new(tex_orm.outputs["Color"], sep.inputs["Color"])

    nt.links.new(tex_albedo.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(sep.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep.outputs["Blue"], bsdf.inputs["Metallic"])

    # Standard glTF 2.0 Occlusion node group so R channel packs as ORM occlusion
    ng = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    if hasattr(ng, "interface"):
        ng.interface.new_socket(name="Occlusion", in_out="INPUT", socket_type="NodeSocketFloat")
    gltf_node = nt.nodes.new("ShaderNodeGroup")
    gltf_node.node_tree = ng
    gltf_node.location = (200, -320)
    nt.links.new(sep.outputs["Red"], gltf_node.inputs["Occlusion"])

    return mat


def assign_swatch_uv(bm, faces, swatch_name):
    """Map faces strictly into the safe center of the chosen 4x4 atlas cell."""
    idx = SWATCH[swatch_name]
    cx = idx % 4
    cy = idx // 4
    u0 = (cx + 0.15) / 4.0
    u1 = (cx + 0.85) / 4.0
    v0 = (cy + 0.15) / 4.0
    v1 = (cy + 0.85) / 4.0
    uv_layer = bm.loops.layers.uv.verify()
    for f in faces:
        n = len(f.loops)
        for i, loop in enumerate(f.loops):
            ang = (i / float(max(n, 1))) * math.tau
            u = 0.5 * (u0 + u1) + 0.35 * (u1 - u0) * math.cos(ang)
            v = 0.5 * (v0 + v1) + 0.35 * (v1 - v0) * math.sin(ang)
            loop[uv_layer].uv = (u, v)


def add_box(bm, size, center, swatch_name, rot=(0.0, 0.0, 0.0), bevel=0.0):
    prev = set(bm.faces)
    mat = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4() @ Matrix.Diagonal((*size, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)
    new_faces = [f for f in bm.faces if f not in prev]
    if bevel > 0.0:
        edges = list({e for f in new_faces for e in f.edges})
        bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect="EDGES", clamp_overlap=True)
        new_faces = [f for f in bm.faces if f.is_valid and f not in prev]
    assign_swatch_uv(bm, new_faces, swatch_name)
    return new_faces


def add_cone(bm, segments, r1, r2, depth, center, swatch_name, rot=(0.0, 0.0, 0.0)):
    prev = set(bm.faces)
    mat = Matrix.Translation(center) @ Euler(rot, "XYZ").to_matrix().to_4x4()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segments,
        radius1=r1,
        radius2=r2,
        depth=depth,
        matrix=mat,
    )
    new_faces = [f for f in bm.faces if f not in prev]
    assign_swatch_uv(bm, new_faces, swatch_name)
    return new_faces


def add_icosphere(bm, subdivisions, radius, center, swatch_name, scale=(1.0, 1.0, 1.0)):
    prev = set(bm.faces)
    mat = Matrix.Translation(center) @ Matrix.Diagonal((*scale, 1.0))
    bmesh.ops.create_icosphere(bm, subdivisions=subdivisions, radius=radius, matrix=mat)
    new_faces = [f for f in bm.faces if f not in prev]
    assign_swatch_uv(bm, new_faces, swatch_name)
    return new_faces


def finalize_mesh(name, bm, material, flat_shading=True):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    bmesh.ops.triangulate(bm, faces=bm.faces)
    mesh = bpy.data.meshes.new(name)
    bm.to_mesh(mesh)
    bm.free()
    if flat_shading:
        for poly in mesh.polygons:
            poly.use_smooth = False
    mesh.materials.append(material)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.scene.collection.objects.link(obj)
    return obj


def count_tris(objects):
    total = 0
    for obj in objects:
        if obj.type == "MESH":
            for poly in obj.data.polygons:
                total += max(1, len(poly.vertices) - 2)
    return total


def export_glb(filename, objects, min_tris, max_tris):
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]

    tris = count_tris(objects)
    status = "OK" if (min_tris <= tris <= max_tris) else f"OUT_OF_BUDGET({min_tris}-{max_tris})"
    out_path = os.path.join(MODELS_DIR, filename)

    export_kwargs = dict(
        filepath=out_path,
        export_format="GLB",
        use_selection=True,
        export_yup=True,
        export_apply=False,
        export_texcoords=True,
        export_normals=True,
        export_materials="EXPORT",
        export_animations=True,
        export_nla_strips=True,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
    )

    # Prefer WebP textures inside GLB when supported by Blender version
    try:
        bpy.ops.export_scene.gltf(**export_kwargs, export_image_format="WEBP")
    except Exception:
        bpy.ops.export_scene.gltf(**export_kwargs, export_image_format="AUTO")

    kb = os.path.getsize(out_path) / 1024.0
    print(f"[EXPORT] {filename:22s} | tris={tris:4d} ({status}) | size={kb:6.1f} KB")
    return tris


def make_part_mesh(name, bm, material, armature_obj, bone_name):
    obj = finalize_mesh(name, bm, material, flat_shading=True)
    obj.parent = armature_obj
    obj.parent_type = "BONE"
    obj.parent_bone = bone_name
    # Compensate Blender's bone-tail parenting offset so part origin sits at bone head
    bone = armature_obj.data.bones[bone_name]
    obj.matrix_parent_inverse = Matrix.Translation((0.0, -bone.length, 0.0))
    return obj


def build_rider_asset(albedo_path, orm_path):
    """
    Build stylized rider with 10-bone armature, swappable snowboard + twin-tip skis + poles,
    and 11 keyframed animation clips. Target: 2,000 - 3,500 tris.
    """
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    arm_data = bpy.data.armatures.new("RiderRig")
    arm_obj = bpy.data.objects.new("Rider_Rig", arm_data)
    bpy.context.scene.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    def add_bone(name, head, tail, parent_name=None):
        b = arm_data.edit_bones.new(name)
        b.head = Vector(head)
        b.tail = Vector(tail)
        if parent_name:
            b.parent = arm_data.edit_bones[parent_name]
        return b

    # 10 core structural + attachment bones
    add_bone("Root_Contact",     (0.00, 0.00, 0.00), (0.00, 0.00, 0.25), None)
    add_bone("Pelvis",           (0.00, 0.00, 0.84), (0.00, 0.00, 1.00), "Root_Contact")
    add_bone("Torso",            (0.00, 0.00, 1.00), (0.00, 0.00, 1.46), "Pelvis")
    add_bone("Head",             (0.00, 0.00, 1.48), (0.00, 0.00, 1.76), "Torso")
    add_bone("Arm_L",            (-0.24, 0.00, 1.40), (-0.42, 0.08, 0.96), "Torso")
    add_bone("Arm_R",            (0.24, 0.00, 1.40), (0.42, 0.08, 0.96), "Torso")
    add_bone("Leg_L",            (-0.14, 0.00, 0.84), (-0.15, 0.00, 0.14), "Pelvis")
    add_bone("Leg_R",            (0.14, 0.00, 0.84), (0.15, 0.00, 0.14), "Pelvis")
    add_bone("Snowboard_Attach", (0.00, 0.00, 0.02), (0.00, 0.35, 0.02), "Root_Contact")
    add_bone("Ski_L_Attach",     (-0.16, 0.00, 0.02), (-0.16, 0.35, 0.02), "Root_Contact")
    add_bone("Ski_R_Attach",     (0.16, 0.00, 0.02), (0.16, 0.35, 0.02), "Root_Contact")
    add_bone("Pole_L",           (-0.42, 0.08, 0.96), (-0.45, -0.10, 0.25), "Arm_L")
    add_bone("Pole_R",           (0.42, 0.08, 0.96), (0.45, -0.10, 0.25), "Arm_R")

    bpy.ops.object.mode_set(mode="OBJECT")

    created = [arm_obj]

    # Pelvis (snow pants hip block)
    bm = bmesh.new()
    add_box(bm, (0.36, 0.24, 0.20), (0.0, 0.0, 0.08), "pants_navy", bevel=0.03)
    add_box(bm, (0.38, 0.26, 0.05), (0.0, 0.0, 0.16), "park_orange", bevel=0.01)
    created.append(make_part_mesh("Mesh_Pelvis", bm, material, arm_obj, "Pelvis"))

    # Torso (faceted alpine puffy jacket + collar + backpack)
    bm = bmesh.new()
    add_box(bm, (0.42, 0.27, 0.46), (0.0, 0.0, 0.22), "jacket_orange", bevel=0.045)
    add_box(bm, (0.44, 0.29, 0.10), (0.0, 0.0, 0.34), "park_cyan", bevel=0.02)
    add_box(bm, (0.44, 0.29, 0.07), (0.0, 0.0, 0.08), "snow_bright", bevel=0.015)
    add_cone(bm, 12, 0.13, 0.11, 0.11, (0.0, 0.0, 0.46), "helmet_dark")
    # Stylized freeride backpack + avalanche shovel accent + jacket hood
    add_box(bm, (0.28, 0.14, 0.34), (0.0, -0.18, 0.24), "helmet_dark", bevel=0.03)
    add_box(bm, (0.22, 0.05, 0.08), (0.0, -0.25, 0.30), "park_orange", bevel=0.01)
    add_box(bm, (0.26, 0.12, 0.12), (0.0, -0.14, 0.44), "jacket_orange", bevel=0.025)
    add_box(bm, (0.12, 0.04, 0.12), (-0.11, 0.14, 0.20), "helmet_dark", bevel=0.01)
    add_box(bm, (0.12, 0.04, 0.12), (0.11, 0.14, 0.20), "helmet_dark", bevel=0.01)
    created.append(make_part_mesh("Mesh_Torso", bm, material, arm_obj, "Torso"))

    # Head (helmet + curved reflective cyan goggles + ear pads + chin strap)
    bm = bmesh.new()
    add_icosphere(bm, 2, 0.148, (0.0, 0.0, 0.145), "helmet_dark", scale=(1.0, 1.06, 1.0))
    add_box(bm, (0.23, 0.10, 0.085), (0.0, 0.105, 0.145), "goggles_cyan", bevel=0.022)
    add_box(bm, (0.25, 0.04, 0.045), (0.0, 0.0, 0.145), "park_orange", bevel=0.01)
    add_icosphere(bm, 1, 0.048, (-0.14, 0.0, 0.10), "helmet_dark")
    add_icosphere(bm, 1, 0.048, (0.14, 0.0, 0.10), "helmet_dark")
    add_icosphere(bm, 1, 0.11, (0.0, 0.02, 0.06), "glove_accent", scale=(0.95, 0.95, 0.72))
    created.append(make_part_mesh("Mesh_Head", bm, material, arm_obj, "Head"))

    # Arms (left and right with shoulder pads, forearm sleeves, gloves)
    for side, sign in (("L", -1.0), ("R", 1.0)):
        bm = bmesh.new()
        add_icosphere(bm, 1, 0.085, (0.0, 0.0, 0.0), "jacket_orange")
        add_cone(bm, 10, 0.072, 0.062, 0.24, (sign * 0.05, 0.02, -0.12), "jacket_orange", rot=(0.15, -sign * 0.35, 0.0))
        add_cone(bm, 10, 0.060, 0.050, 0.22, (sign * 0.13, 0.07, -0.32), "pants_navy", rot=(0.35, -sign * 0.28, 0.0))
        add_icosphere(bm, 1, 0.062, (sign * 0.17, 0.10, -0.43), "helmet_dark", scale=(0.9, 1.15, 0.95))
        created.append(make_part_mesh(f"Mesh_Arm_{side}", bm, material, arm_obj, f"Arm_{side}"))

    # Legs (snow pants + articulated knee guard + snowboard/ski boot)
    for side in ("L", "R"):
        bm = bmesh.new()
        add_cone(bm, 10, 0.105, 0.092, 0.36, (0.0, 0.0, -0.18), "pants_navy")
        add_icosphere(bm, 1, 0.092, (0.0, 0.03, -0.35), "helmet_dark", scale=(0.95, 1.0, 0.85))
        add_cone(bm, 10, 0.092, 0.082, 0.32, (0.0, 0.0, -0.52), "pants_navy")
        add_box(bm, (0.12, 0.26, 0.13), (0.0, 0.04, -0.71), "helmet_dark", bevel=0.025)
        add_box(bm, (0.125, 0.12, 0.05), (0.0, 0.03, -0.66), "park_orange", bevel=0.01)
        created.append(make_part_mesh(f"Mesh_Leg_{side}", bm, material, arm_obj, f"Leg_{side}"))

    # Snowboard gear mesh (curved nose & tail twin-tip deck + bindings)
    bm = bmesh.new()
    add_box(bm, (0.30, 1.28, 0.028), (0.0, 0.0, 0.014), "board_deck", bevel=0.01)
    add_box(bm, (0.28, 0.24, 0.024), (0.0, 0.72, 0.046), "park_orange", rot=(0.28, 0.0, 0.0), bevel=0.008)
    add_box(bm, (0.28, 0.24, 0.024), (0.0, -0.72, 0.046), "park_orange", rot=(-0.28, 0.0, 0.0), bevel=0.008)
    # Snowboard bindings with highbacks & straps
    add_box(bm, (0.20, 0.14, 0.07), (0.0, 0.24, 0.055), "helmet_dark", bevel=0.012)
    add_box(bm, (0.20, 0.14, 0.07), (0.0, -0.24, 0.055), "helmet_dark", bevel=0.012)
    add_box(bm, (0.18, 0.04, 0.16), (-0.09, 0.24, 0.12), "park_cyan", bevel=0.008)
    add_box(bm, (0.18, 0.04, 0.16), (-0.09, -0.24, 0.12), "park_cyan", bevel=0.008)
    created.append(make_part_mesh("Gear_Snowboard", bm, material, arm_obj, "Snowboard_Attach"))

    # Twin-Tip Skis (left & right with curved twin tips + bindings)
    for side in ("L", "R"):
        bm = bmesh.new()
        add_box(bm, (0.115, 1.46, 0.022), (0.0, 0.0, 0.012), "park_cyan", bevel=0.007)
        add_box(bm, (0.105, 0.22, 0.020), (0.0, 0.80, 0.044), "park_orange", rot=(0.30, 0.0, 0.0), bevel=0.006)
        add_box(bm, (0.105, 0.18, 0.020), (0.0, -0.78, 0.038), "park_orange", rot=(-0.26, 0.0, 0.0), bevel=0.006)
        add_box(bm, (0.09, 0.24, 0.055), (0.0, 0.0, 0.042), "helmet_dark", bevel=0.008)
        created.append(make_part_mesh(f"Gear_Ski_{side}", bm, material, arm_obj, f"Ski_{side}_Attach"))

    # Ski Poles (left & right)
    for side in ("L", "R"):
        bm = bmesh.new()
        add_cone(bm, 8, 0.012, 0.010, 1.05, (0.0, 0.0, -0.48), "metal_steel")
        add_cone(bm, 8, 0.022, 0.020, 0.12, (0.0, 0.0, 0.02), "helmet_dark")
        add_cone(bm, 10, 0.048, 0.048, 0.014, (0.0, 0.0, -0.92), "park_orange")
        created.append(make_part_mesh(f"Gear_Pole_{side}", bm, material, arm_obj, f"Pole_{side}"))

    # Bake 11 stylized key pose clips onto NLA tracks
    clips = {
        "Idle_Ride":     {"Pelvis": (0.0, 0.0, 0.0), "Torso": (0.12, 0.0, 0.0), "Arm_L": (0.0, 0.0, 0.18), "Arm_R": (0.0, 0.0, -0.18)},
        "Carve_Left":    {"Pelvis": (0.0, -0.25, 0.18), "Torso": (0.15, -0.22, 0.14), "Arm_L": (0.2, 0.0, 0.45), "Arm_R": (-0.2, 0.0, -0.55)},
        "Carve_Right":   {"Pelvis": (0.0, 0.25, -0.18), "Torso": (0.15, 0.22, -0.14), "Arm_L": (-0.2, 0.0, 0.55), "Arm_R": (0.2, 0.0, -0.45)},
        "Tuck_Speed":    {"Pelvis": (0.28, 0.0, 0.0), "Torso": (0.68, 0.0, 0.0), "Head": (-0.42, 0.0, 0.0), "Arm_L": (0.65, 0.0, -0.35), "Arm_R": (0.65, 0.0, 0.35)},
        "Crouch_Charge": {"Pelvis": (0.22, 0.0, 0.0), "Torso": (0.45, 0.0, 0.0), "Arm_L": (0.35, 0.0, 0.3), "Arm_R": (0.35, 0.0, -0.3)},
        "Grab_Indy":     {"Pelvis": (0.35, 0.0, 0.25), "Torso": (0.58, 0.18, 0.0), "Arm_R": (1.05, -0.35, 0.25), "Arm_L": (-0.35, 0.0, 0.85)},
        "Grab_Method":   {"Pelvis": (-0.22, 0.38, -0.28), "Torso": (0.32, 0.32, 0.24), "Arm_L": (0.95, 0.35, -0.2), "Arm_R": (-0.45, 0.0, -0.95)},
        "Grab_Tail":     {"Pelvis": (0.28, -0.28, -0.35), "Torso": (0.48, -0.25, -0.2), "Arm_R": (1.15, 0.25, -0.35), "Arm_L": (0.25, 0.0, 0.90)},
        "Grind_Balance": {"Pelvis": (0.05, 0.0, 0.52), "Torso": (0.08, 0.0, -0.24), "Arm_L": (0.0, 0.0, 1.12), "Arm_R": (0.0, 0.0, -1.12)},
        "Land_Compress": {"Pelvis": (0.32, 0.0, 0.0), "Torso": (0.52, 0.0, 0.0), "Arm_L": (0.42, 0.0, 0.45), "Arm_R": (0.42, 0.0, -0.45)},
        "Wipeout":       {"Pelvis": (0.85, 0.55, 0.40), "Torso": (0.45, -0.60, 0.30), "Arm_L": (1.20, 0.40, 0.90), "Arm_R": (-0.80, -0.50, -0.90)},
    }

    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="POSE")
    arm_obj.animation_data_create()

    for clip_name, pose_map in clips.items():
        action = bpy.data.actions.new(name=clip_name)
        arm_obj.animation_data.action = action
        for pb in arm_obj.pose.bones:
            pb.rotation_mode = "XYZ"
            pb.rotation_euler = Euler(pose_map.get(pb.name, (0.0, 0.0, 0.0)), "XYZ")
            pb.keyframe_insert(data_path="rotation_euler", frame=1)
            pb.keyframe_insert(data_path="rotation_euler", frame=20)
        track = arm_obj.animation_data.nla_tracks.new()
        track.name = clip_name
        track.strips.new(clip_name, start=1, action=action)

    arm_obj.animation_data.action = None
    bpy.ops.object.mode_set(mode="OBJECT")

    export_glb("rider.glb", created, 2000, 3500)


def build_kicker_big_air(albedo_path, orm_path):
    """Sculpted curved big-air snow kicker with high-vis launch lip (200-800 tris)."""
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    bm = bmesh.new()
    width = 7.2
    length = 11.0
    max_h = 3.2
    segs_y = 10
    segs_x = 4

    verts_top = []
    verts_bot = []
    for iy in range(segs_y + 1):
        t = iy / float(segs_y)
        y = (t - 0.5) * length
        # Smooth upward transition curve peaking at +Y lip
        h = max_h * (t ** 1.85)
        row_t = []
        row_b = []
        for ix in range(segs_x + 1):
            u = (ix / float(segs_x)) - 0.5
            x = u * width
            # Bevel side shoulders downward slightly
            shoulder = 1.0 - 0.14 * (abs(u) * 2.0) ** 3
            row_t.append(bm.verts.new((x, y, max(0.02, h * shoulder))))
            row_b.append(bm.verts.new((x * 1.12, y, 0.0)))
        verts_top.append(row_t)
        verts_bot.append(row_b)

    for iy in range(segs_y):
        for ix in range(segs_x):
            f = bm.faces.new((verts_top[iy][ix], verts_top[iy][ix + 1], verts_top[iy + 1][ix + 1], verts_top[iy + 1][ix]))
            swatch = "park_orange" if iy == segs_y - 1 else ("park_cyan" if iy == segs_y - 2 else "snow_bright")
            assign_swatch_uv(bm, [f], swatch)

    # Left & right side walls + back lip wall
    for iy in range(segs_y):
        fl = bm.faces.new((verts_bot[iy][0], verts_top[iy][0], verts_top[iy + 1][0], verts_bot[iy + 1][0]))
        fr = bm.faces.new((verts_top[iy][segs_x], verts_bot[iy][segs_x], verts_bot[iy + 1][segs_x], verts_top[iy + 1][segs_x]))
        assign_swatch_uv(bm, [fl, fr], "snow_shadow")
    for ix in range(segs_x):
        fb = bm.faces.new((verts_top[segs_y][ix], verts_top[segs_y][ix + 1], verts_bot[segs_y][ix + 1], verts_bot[segs_y][ix]))
        assign_swatch_uv(bm, [fb], "snow_shadow")

    # Side marker poles at launch lip
    for sx in (-width * 0.52, width * 0.52):
        add_cone(bm, 8, 0.12, 0.10, 1.8, (sx, length * 0.45, max_h * 0.9 + 0.8), "park_orange")
        add_box(bm, (0.35, 0.08, 0.35), (sx, length * 0.45, max_h * 0.9 + 1.55), "park_cyan")

    obj = finalize_mesh("Park_BigAirKicker", bm, material)
    export_glb("kicker_big_air.glb", [obj], 200, 800)


def build_tabletop(albedo_path, orm_path):
    """Snow park tabletop: launch ramp + flat deck + downslope landing (200-800 tris)."""
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    bm = bmesh.new()
    width = 7.6
    profile = [
        (-9.0, 0.02, "snow_bright"),
        (-6.0, 1.05, "snow_bright"),
        (-3.5, 2.35, "park_cyan"),
        (-2.8, 2.55, "park_orange"),
        (2.8, 2.55, "snow_bright"),
        (3.5, 2.35, "park_cyan"),
        (6.8, 0.95, "snow_bright"),
        (10.0, 0.02, "snow_bright"),
    ]
    segs_x = 4
    rows_t, rows_b = [], []
    for y, h, _sw in profile:
        rt, rb = [], []
        for ix in range(segs_x + 1):
            u = ix / float(segs_x) - 0.5
            rt.append(bm.verts.new((u * width, y, h)))
            rb.append(bm.verts.new((u * width * 1.15, y, 0.0)))
        rows_t.append(rt)
        rows_b.append(rb)

    for iy in range(len(profile) - 1):
        sw = profile[iy][2]
        for ix in range(segs_x):
            f = bm.faces.new((rows_t[iy][ix], rows_t[iy][ix + 1], rows_t[iy + 1][ix + 1], rows_t[iy + 1][ix]))
            assign_swatch_uv(bm, [f], sw)
        fl = bm.faces.new((rows_b[iy][0], rows_t[iy][0], rows_t[iy + 1][0], rows_b[iy + 1][0]))
        fr = bm.faces.new((rows_t[iy][segs_x], rows_b[iy][segs_x], rows_b[iy + 1][segs_x], rows_t[iy + 1][segs_x]))
        assign_swatch_uv(bm, [fl, fr], "snow_shadow")

    # Side guide bollards along tabletop deck
    for sx in (-width * 0.5, width * 0.5):
        for sy in (-2.8, 0.0, 2.8):
            add_cone(bm, 8, 0.11, 0.09, 1.1, (sx, sy, 3.05), "park_orange")

    obj = finalize_mesh("Park_Tabletop", bm, material)
    export_glb("tabletop.glb", [obj], 200, 800)


def build_grind_rail(albedo_path, orm_path):
    """High-visibility cylindrical steel park grind rail with support stanchions (200-800 tris)."""
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    bm = bmesh.new()
    length = 16.0
    rail_h = 1.05
    # Main horizontal sliding bar (rotated along +Y)
    add_cone(bm, 14, 0.11, 0.11, length, (0.0, 0.0, rail_h), "park_cyan", rot=(math.pi * 0.5, 0.0, 0.0))
    # Top steel edge strip
    add_box(bm, (0.09, length * 0.98, 0.04), (0.0, 0.0, rail_h + 0.10), "metal_steel", bevel=0.01)
    # Rounded end caps
    add_icosphere(bm, 1, 0.12, (0.0, -length * 0.5, rail_h), "park_orange")
    add_icosphere(bm, 1, 0.12, (0.0, length * 0.5, rail_h), "park_orange")
    # 5 vertical stanchions + base anchor plates
    for y in (-6.8, -3.4, 0.0, 3.4, 6.8):
        add_cone(bm, 10, 0.075, 0.075, rail_h, (0.0, y, rail_h * 0.5), "park_orange")
        add_box(bm, (0.56, 0.28, 0.06), (0.0, y, 0.03), "helmet_dark", bevel=0.01)

    obj = finalize_mesh("Park_GrindRail", bm, material)
    export_glb("grind_rail.glb", [obj], 200, 800)


def build_funbox(albedo_path, orm_path):
    """Snow park funbox with entry/exit snow banks and neon top slide deck (200-800 tris)."""
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    bm = bmesh.new()
    # Central box body
    add_box(bm, (2.4, 8.2, 0.95), (0.0, 0.0, 0.475), "helmet_dark", bevel=0.04)
    # Top slick grind surface
    add_box(bm, (2.2, 8.0, 0.08), (0.0, 0.0, 0.98), "park_cyan", bevel=0.02)
    # Side steel coping rails
    for sx in (-1.15, 1.15):
        add_cone(bm, 10, 0.06, 0.06, 8.2, (sx, 0.0, 1.00), "metal_steel", rot=(math.pi * 0.5, 0.0, 0.0))
    # Entry & exit snow transitions
    for sign in (-1.0, 1.0):
        add_box(bm, (2.6, 2.8, 0.65), (0.0, sign * 5.2, 0.30), "snow_bright", rot=(-sign * 0.34, 0.0, 0.0), bevel=0.05)
        add_box(bm, (2.65, 0.24, 0.10), (0.0, sign * 4.1, 0.96), "park_orange")

    obj = finalize_mesh("Park_Funbox", bm, material)
    export_glb("funbox.glb", [obj], 200, 800)


def build_finish_arch(albedo_path, orm_path):
    """Alpine Finish Arch spanning the piste with banners and floodlights (200-800 tris)."""
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    bm = bmesh.new()
    span = 16.0
    height = 7.4
    # Left & right pillars with weighted bases
    for sx in (-span * 0.5, span * 0.5):
        add_box(bm, (1.4, 1.4, 0.7), (sx, 0.0, 0.35), "helmet_dark", bevel=0.08)
        add_box(bm, (0.95, 0.95, height), (sx, 0.0, height * 0.5), "park_orange", bevel=0.08)
        add_box(bm, (1.02, 1.02, 0.8), (sx, 0.0, height * 0.35), "snow_bright", bevel=0.04)
        add_box(bm, (1.02, 1.02, 0.8), (sx, 0.0, height * 0.70), "park_cyan", bevel=0.04)
    # Overhead truss banner beam
    add_box(bm, (span + 1.4, 1.1, 1.5), (0.0, 0.0, height + 0.4), "helmet_dark", bevel=0.10)
    add_box(bm, (span - 0.8, 1.18, 0.95), (0.0, 0.0, height + 0.4), "park_cyan", bevel=0.05)
    # Checkered center emblem + 4 floodlight housings
    for ix in (-5.0, -1.8, 1.8, 5.0):
        add_box(bm, (0.75, 0.55, 0.42), (ix, 0.0, height + 1.35), "metal_steel", bevel=0.04)
        add_box(bm, (0.62, 0.10, 0.30), (ix, -0.28, height + 1.35), "snow_bright")

    obj = finalize_mesh("Park_FinishArch", bm, material)
    export_glb("finish_arch.glb", [obj], 200, 800)


def build_pine_tree(albedo_path, orm_path):
    """Snow-laden stylized low-poly evergreen pine tree (150-500 tris)."""
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    bm = bmesh.new()
    # Trunk
    add_cone(bm, 8, 0.34, 0.16, 2.6, (0.0, 0.0, 1.3), "bark_brown")
    # 4 layered evergreen tiers + crisp snow caps on top
    tiers = [
        (2.4, 2.25, 0.25, 2.5),
        (4.1, 1.82, 0.20, 2.2),
        (5.6, 1.36, 0.14, 1.9),
        (6.9, 0.88, 0.03, 1.6),
    ]
    for z_mid, r_bot, r_top, depth in tiers:
        add_cone(bm, 9, r_bot, r_top, depth, (0.0, 0.0, z_mid), "pine_green")
        add_cone(bm, 9, r_bot * 0.88, max(0.02, r_top * 0.85), depth * 0.42, (0.0, 0.0, z_mid + depth * 0.28), "snow_bright")

    obj = finalize_mesh("Prop_PineTree", bm, material)
    export_glb("pine_tree.glb", [obj], 150, 500)


def build_alpine_boulder(albedo_path, orm_path):
    """Faceted granite alpine boulder outcrop with snow-dusted top facets (150-500 tris)."""
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    bm = bmesh.new()
    rng = random.Random(42)
    add_icosphere(bm, 2, 1.45, (0.0, 0.0, 0.72), "rock_slate", scale=(1.25, 1.05, 0.78))
    add_icosphere(bm, 2, 0.85, (1.05, 0.45, 0.42), "rock_slate", scale=(1.1, 0.9, 0.72))
    add_icosphere(bm, 2, 0.72, (-0.95, -0.55, 0.36), "rock_slate", scale=(1.0, 1.15, 0.68))
    for v in bm.verts:
        n = 0.86 + 0.28 * rng.random()
        v.co.x *= n
        v.co.y *= n
        v.co.z = max(0.0, v.co.z * (0.86 + 0.26 * rng.random()))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    snow_faces = [f for f in bm.faces if f.normal.z > 0.50 and f.calc_center_median().z > 0.48]
    assign_swatch_uv(bm, snow_faces, "snow_bright")

    obj = finalize_mesh("Prop_AlpineBoulder", bm, material)
    export_glb("alpine_boulder.glb", [obj], 150, 500)


def build_slalom_gate(albedo_path, orm_path):
    """Dual-pole slalom racing gate with stylized fluttering flag (150-500 tris)."""
    clear_scene()
    material = create_shared_material(albedo_path, orm_path)
    bm = bmesh.new()
    # Two hinged slalom poles
    for sx in (-0.38, 0.38):
        add_cone(bm, 10, 0.048, 0.044, 2.25, (sx, 0.0, 1.125), "flag_red")
        add_cone(bm, 10, 0.08, 0.06, 0.16, (sx, 0.0, 0.08), "helmet_dark")
    # Rippled banner stretched between poles
    cols = 4
    rows = 3
    verts = []
    for r in range(rows + 1):
        row = []
        z = 1.42 + (r / float(rows)) * 0.76
        for c in range(cols + 1):
            t = c / float(cols)
            x = -0.36 + t * 0.72
            y = 0.06 * math.sin(t * math.pi * 2.0 + r * 0.4)
            row.append(bm.verts.new((x, y, z)))
        verts.append(row)
    for r in range(rows):
        for c in range(cols):
            f = bm.faces.new((verts[r][c], verts[r][c + 1], verts[r + 1][c + 1], verts[r + 1][c]))
            assign_swatch_uv(bm, [f], "flag_red" if (r + c) % 2 == 0 else "snow_bright")

    obj = finalize_mesh("Prop_SlalomGate", bm, material)
    export_glb("slalom_gate.glb", [obj], 150, 500)


def main():
    print("=== ALPINE SHRED — Generating Shared Atlas & Exporting GLB Pack ===")
    albedo_path, orm_path = generate_shared_atlas_textures(1024)

    build_rider_asset(albedo_path, orm_path)
    build_kicker_big_air(albedo_path, orm_path)
    build_tabletop(albedo_path, orm_path)
    build_grind_rail(albedo_path, orm_path)
    build_funbox(albedo_path, orm_path)
    build_finish_arch(albedo_path, orm_path)
    build_pine_tree(albedo_path, orm_path)
    build_alpine_boulder(albedo_path, orm_path)
    build_slalom_gate(albedo_path, orm_path)
    print("=== Asset Export Complete ===")


if __name__ == "__main__":
    main()
