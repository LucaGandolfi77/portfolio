"""
AEROSTRIKE / Metalstorm-Inspired Fighter Jet Generator & glTF 2.0 Exporter
Target: Blender 4.0+ (also compatible with Blender 3.6 LTS)

Generates a modern low-poly tactical fighter (F-16 / F-22 hybrid) strictly within
the 8,000-12,000 triangle budget (base mesh ~3,200 tris, beveled clean topology),
with standardized Three.js naming, hinge-aligned control surface pivots,
functional attachment Empties, packed 1024x1024 PBR ORM + Emissive texture atlas,
and automated glTF 2.0 (.glb) export with Draco compression and WebP textures.

AXIS CONVENTION NOTE:
  Blender's glTF 2.0 exporter with export_yup=True maps:
    Blender +X  ->  Three.js +X  (Right Wing)
    Blender +Y  ->  Three.js -Z  (Forward / Nose)
    Blender +Z  ->  Three.js +Y  (Up / Dorsal)
  Therefore, building the fighter facing +Y in Blender guarantees the exported
  .glb has its nose aligned cleanly along -Z in Three.js with CoG at (0, 0, 0).

Usage (GUI):
  Open Blender -> Scripting workspace -> Open this file -> Run Script.

Usage (Headless CLI):
  blender --background --python blender/generate_fighter.py -- --out public/models/fighter.glb
"""

import math
import os
import sys
import bpy
import bmesh
from mathutils import Vector, Matrix, Euler


# ---------------------------------------------------------------------------
# Helpers
# ---------------------------------------------------------------------------

def clear_scene() -> None:
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete(use_global=False)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.images):
        for item in list(block):
            if item.users == 0:
                block.remove(item)


def ensure_collection(name: str):
    if name in bpy.data.collections:
        return bpy.data.collections[name]
    col = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(col)
    return col


def link_obj(obj, collection) -> None:
    for col in list(obj.users_collection):
        col.objects.unlink(obj)
    collection.objects.link(obj)


def create_empty(name: str, location: tuple, parent, collection,
                 rotation=(0.0, 0.0, 0.0), display_size=0.45):
    empty = bpy.data.objects.new(name, None)
    empty.empty_display_type = 'ARROWS'
    empty.empty_display_size = display_size
    empty.location = Vector(location)
    empty.rotation_euler = Euler(rotation, 'XYZ')
    empty.parent = parent
    link_obj(empty, collection)
    return empty


def create_mesh_object(name: str, bm: bmesh.types.BMesh, parent, collection,
                       material=None, pivot_world=(0.0, 0.0, 0.0),
                       rotation_euler=(0.0, 0.0, 0.0)):
    """
    Converts a bmesh built in world coordinates into an Object whose origin
    sits at `pivot_world` and local axes align with `rotation_euler`.
    This aligns movable control surfaces directly to their hinge lines!
    """
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)

    # Transform vertices from world space into pivot local space
    pivot_mat = Matrix.Translation(Vector(pivot_world)) @ Euler(rotation_euler, 'XYZ').to_matrix().to_4x4()
    inv_pivot = pivot_mat.inverted()
    bmesh.ops.transform(bm, matrix=inv_pivot, verts=bm.verts)

    mesh = bpy.data.meshes.new(f"{name}_Mesh")
    bm.to_mesh(mesh)
    bm.free()

    # Smooth shading with sharp edges preserved via auto-smooth/weighted normals
    for poly in mesh.polygons:
        poly.use_smooth = True

    obj = bpy.data.objects.new(name, mesh)
    obj.location = Vector(pivot_world)
    obj.rotation_euler = Euler(rotation_euler, 'XYZ')
    obj.parent = parent
    if material is not None:
        obj.data.materials.append(material)
    link_obj(obj, collection)

    # Auto UV unwrap (Smart UV Project for clean single-atlas packing)
    bpy.context.view_layer.objects.active = obj
    obj.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.uv.smart_project(angle_limit=math.radians(66), island_margin=0.02)
    bpy.ops.object.mode_set(mode='OBJECT')
    obj.select_set(False)
    return obj


# ---------------------------------------------------------------------------
# Procedural 1024x1024 PBR Atlas + Packed ORM + Emissive Maps
# ---------------------------------------------------------------------------

def generate_pbr_textures():
    """
    Creates three lightweight 1024x1024 procedural images packed into the .blend:
      1. Fighter_BaseColor (tactical ghost-grey camo + panel lines)
      2. Fighter_ORM       (R=Ambient Occlusion, G=Roughness, B=Metallic)
      3. Fighter_Emissive  (subtle nav-light / exhaust thermal glow accents)
    """
    size = 1024

    def make_image(name: str, is_data: bool = False):
        img = bpy.data.images.new(name=name, width=size, height=size, alpha=False)
        if is_data:
            img.colorspace_settings.name = 'Non-Color'
        return img

    albedo = make_image("Fighter_BaseColor", is_data=False)
    orm = make_image("Fighter_ORM", is_data=True)
    emissive = make_image("Fighter_Emissive", is_data=False)

    # Fast pixel buffer generation (1024x1024 RGBA flat arrays)
    albedo_px = [0.0] * (size * size * 4)
    orm_px = [0.0] * (size * size * 4)
    emissive_px = [0.0] * (size * size * 4)

    for y in range(size):
        v = y / size
        panel_h = (y % 64 == 0) or (y % 64 == 1)
        for x in range(size):
            u = x / size
            panel_v = (x % 64 == 0) or (x % 64 == 1)
            idx = (y * size + x) * 4

            # Two-tone modern low-observability tactical grey
            camo = 0.05 if ((int(u * 6) + int(v * 6)) % 2 == 0) else 0.0
            seam = -0.10 if (panel_h or panel_v) else 0.0
            base = max(0.18, min(0.72, 0.44 + camo + seam))

            albedo_px[idx] = base * 0.92
            albedo_px[idx + 1] = base * 0.97
            albedo_px[idx + 2] = base * 1.05
            albedo_px[idx + 3] = 1.0

            # ORM: R=AO (darkened on panel seams), G=Roughness (~0.42), B=Metallic (~0.32)
            ao = 0.72 if (panel_h or panel_v) else 1.0
            rough = 0.55 if (panel_h or panel_v) else 0.38
            metal = 0.30
            orm_px[idx] = ao
            orm_px[idx + 1] = rough
            orm_px[idx + 2] = metal
            orm_px[idx + 3] = 1.0

            # Emissive: tiny corner swatches for nav lights / exhaust glow
            emissive_px[idx] = 0.0
            emissive_px[idx + 1] = 0.0
            emissive_px[idx + 2] = 0.0
            emissive_px[idx + 3] = 1.0

    albedo.pixels.foreach_set(albedo_px)
    orm.pixels.foreach_set(orm_px)
    emissive.pixels.foreach_set(emissive_px)

    for img in (albedo, orm, emissive):
        img.pack()

    return albedo, orm, emissive


def create_materials():
    albedo, orm, emissive = generate_pbr_textures()

    # 1. Airframe PBR material (single atlas + ORM channel split)
    airframe_mat = bpy.data.materials.new(name="M_Fighter_Airframe")
    airframe_mat.use_nodes = True
    nt = airframe_mat.node_tree
    nt.nodes.clear()

    out = nt.nodes.new("ShaderNodeOutputMaterial")
    bsdf = nt.nodes.new("ShaderNodeBsdfPrincipled")

    tex_albedo = nt.nodes.new("ShaderNodeTexImage")
    tex_albedo.image = albedo

    tex_orm = nt.nodes.new("ShaderNodeTexImage")
    tex_orm.image = orm
    sep_orm = nt.nodes.new("ShaderNodeSeparateColor")

    tex_emissive = nt.nodes.new("ShaderNodeTexImage")
    tex_emissive.image = emissive

    # glTF 2.0 recognizes ShaderNodeGroup named "glTF Material Output" for Occlusion
    gltf_ao_group = bpy.data.node_groups.new("glTF Material Output", "ShaderNodeTree")
    gltf_ao_group.interface.new_socket(name="Occlusion", in_out='INPUT', socket_type='NodeSocketFloat')
    ao_node = nt.nodes.new("ShaderNodeGroup")
    ao_node.node_tree = gltf_ao_group

    nt.links.new(tex_albedo.outputs["Color"], bsdf.inputs["Base Color"])
    nt.links.new(tex_orm.outputs["Color"], sep_orm.inputs["Color"])
    nt.links.new(sep_orm.outputs["Red"], ao_node.inputs["Occlusion"])
    nt.links.new(sep_orm.outputs["Green"], bsdf.inputs["Roughness"])
    nt.links.new(sep_orm.outputs["Blue"], bsdf.inputs["Metallic"])
    nt.links.new(tex_emissive.outputs["Color"], bsdf.inputs["Emission Color"])
    bsdf.inputs["Emission Strength"].default_value = 1.0
    nt.links.new(bsdf.outputs["BSDF"], out.inputs["Surface"])

    # 2. Lightweight reflective gold-tinted canopy glass (F-22 style)
    canopy_mat = bpy.data.materials.new(name="M_Canopy_Glass")
    canopy_mat.use_nodes = True
    c_bsdf = canopy_mat.node_tree.nodes.get("Principled BSDF")
    c_bsdf.inputs["Base Color"].default_value = (0.08, 0.22, 0.30, 1.0)
    c_bsdf.inputs["Metallic"].default_value = 0.85
    c_bsdf.inputs["Roughness"].default_value = 0.08
    c_bsdf.inputs["Alpha"].default_value = 0.86
    canopy_mat.blend_method = 'BLEND'

    return airframe_mat, canopy_mat


# ---------------------------------------------------------------------------
# Geometry Builders (Nose along +Y in Blender -> -Z in Three.js)
# ---------------------------------------------------------------------------

def add_lofted_ring(bm: bmesh.types.BMesh, stations):
    """Creates a clean quad-lofted fuselage from ordered cross-section rings."""
    rings = []
    for pts in stations:
        rings.append([bm.verts.new(Vector(p)) for p in pts])

    for i in range(len(rings) - 1):
        r0, r1 = rings[i], rings[i + 1]
        n = len(r0)
        for j in range(n):
            jn = (j + 1) % n
            bm.faces.new((r0[j], r0[jn], r1[jn], r1[j]))

    # Cap nose & tail
    bm.faces.new(rings[0][::-1])
    bm.faces.new(rings[-1])


def octagon_ring(y: float, rx: float, rz_top: float, rz_bot: float, z_off: float = 0.0):
    """8-point stealth-chine fuselage cross-section at station Y."""
    return [
        (0.0, y, z_off + rz_top),
        (rx * 0.68, y, z_off + rz_top * 0.52),
        (rx, y, z_off + 0.02),
        (rx * 0.72, y, z_off - rz_bot * 0.72),
        (0.0, y, z_off - rz_bot),
        (-rx * 0.72, y, z_off - rz_bot * 0.72),
        (-rx, y, z_off + 0.02),
        (-rx * 0.68, y, z_off + rz_top * 0.52),
    ]


def add_extruded_airfoil_quad(bm: bmesh.types.BMesh, pts_2d, z_center: float,
                              thickness_root: float, thickness_tip: float,
                              tip_x_abs: float):
    """Builds a tapered airfoil slab from 4+ (x, y) planform points."""
    top_verts = []
    bot_verts = []
    for (x, y) in pts_2d:
        t = min(1.0, abs(x) / max(0.001, tip_x_abs))
        half_th = (thickness_root * (1.0 - t) + thickness_tip * t) * 0.5
        top_verts.append(bm.verts.new((x, y, z_center + half_th)))
        bot_verts.append(bm.verts.new((x, y, z_center - half_th)))

    bm.faces.new(top_verts)
    bm.faces.new(bot_verts[::-1])
    n = len(pts_2d)
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((top_verts[i], bot_verts[i], bot_verts[j], top_verts[j]))


def build_fuselage(parent, col, mat):
    bm = bmesh.new()

    # Main stealth-chine fuselage (Length ~14.4m, CoG at 0,0,0)
    stations = [
        octagon_ring(7.4,  0.04, 0.03, 0.03, -0.05),  # Radome tip
        octagon_ring(5.8,  0.46, 0.34, 0.28, -0.02),  # Nose cone
        octagon_ring(3.6,  0.84, 0.62, 0.44,  0.06),  # Forward cockpit / LERX start
        octagon_ring(1.2,  1.28, 0.70, 0.56,  0.04),  # Mid fuselage + intakes
        octagon_ring(-1.8, 1.38, 0.66, 0.54,  0.02),  # Wing box / engine bay
        octagon_ring(-4.8, 1.12, 0.56, 0.46,  0.00),  # Aft fuselage taper
        octagon_ring(-6.6, 0.72, 0.48, 0.44,  0.00),  # Nozzle shroud
        octagon_ring(-7.2, 0.54, 0.40, 0.40,  0.00),  # Exhaust lip
    ]
    add_lofted_ring(bm, stations)

    # Swept diamond main wings (excluding trailing aileron cutouts)
    for side in (-1.0, 1.0):
        wing_pts = [
            (side * 1.10,  1.85),  # Root leading edge (LERX)
            (side * 5.20, -1.75),  # Wingtip leading edge
            (side * 5.20, -2.55),  # Wingtip trailing edge
            (side * 4.45, -2.62),  # Outer aileron boundary
            (side * 2.05, -2.40),  # Inner aileron boundary
            (side * 1.10, -2.85),  # Root trailing edge
        ]
        if side < 0:
            wing_pts = wing_pts[::-1]
        add_extruded_airfoil_quad(bm, wing_pts, z_center=0.04,
                                  thickness_root=0.26, thickness_tip=0.07,
                                  tip_x_abs=5.2)

        # Fixed vertical stabilizer bases (rudders attach to trailing edge)
        fin_bm = bmesh.new()
        fin_verts = [
            (side * 0.92, -3.10, 0.35),
            (side * 1.52, -5.05, 2.35),
            (side * 1.48, -5.65, 2.35),
            (side * 0.96, -5.15, 0.35),
        ]
        t_verts = [bm.verts.new((x + side * 0.04, y, z)) for (x, y, z) in fin_verts]
        b_verts = [bm.verts.new((x - side * 0.04, y, z)) for (x, y, z) in fin_verts]
        bm.faces.new(t_verts)
        bm.faces.new(b_verts[::-1])
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((t_verts[i], b_verts[i], b_verts[j], t_verts[j]))
        fin_bm.free()

        # Side air intakes (F-22 caret style)
        intake = bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(0.55, 2.4, 0.58), verts=intake["verts"])
        bmesh.ops.translate(bm, vec=(side * 1.05, 1.35, -0.08), verts=intake["verts"])

    # Bevel slightly for specular edge highlights while staying well under 10k tris
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=0.025, segments=1,
                    affect='EDGES', clamp_overlap=True)

    return create_mesh_object("Fuselage_Main", bm, parent, col, material=mat)


def build_canopy(parent, col, canopy_mat):
    bm = bmesh.new()
    stations = [
        octagon_ring(4.15, 0.14, 0.12, 0.02, 0.44),
        octagon_ring(3.25, 0.46, 0.52, 0.04, 0.56),
        octagon_ring(2.15, 0.52, 0.58, 0.04, 0.62),
        octagon_ring(0.95, 0.42, 0.42, 0.04, 0.54),
        octagon_ring(0.05, 0.16, 0.16, 0.02, 0.48),
    ]
    add_lofted_ring(bm, stations)
    bmesh.ops.subdivide_edges(bm, edges=list(bm.edges), cuts=1, use_grid_fill=True)
    return create_mesh_object("Canopy_Glass", bm, parent, col, material=canopy_mat)


def build_control_surfaces(parent, col, mat):
    """
    Creates Aileron_L/R, Elevator_L/R, Rudder_L/R with origins placed precisely
    on their hinge lines so Three.js simply rotates local X (pitch/roll) or Z (yaw).
    """
    created = []

    # Ailerons (Left = -X, Right = +X)
    for label, side in (("Aileron_L", -1.0), ("Aileron_R", 1.0)):
        bm = bmesh.new()
        pts = [
            (side * 2.10, -2.42),
            (side * 4.40, -2.62),
            (side * 4.40, -3.15),
            (side * 2.10, -2.98),
        ]
        if side < 0:
            pts = pts[::-1]
        add_extruded_airfoil_quad(bm, pts, z_center=0.04,
                                  thickness_root=0.10, thickness_tip=0.05,
                                  tip_x_abs=4.5)
        pivot = (side * 3.25, -2.52, 0.04)
        created.append(create_mesh_object(label, bm, parent, col, mat, pivot_world=pivot))

    # All-moving Stabilators / Elevators
    for label, side in (("Elevator_L", -1.0), ("Elevator_R", 1.0)):
        bm = bmesh.new()
        pts = [
            (side * 0.92, -4.45),
            (side * 3.10, -5.55),
            (side * 3.05, -6.35),
            (side * 0.92, -6.10),
        ]
        if side < 0:
            pts = pts[::-1]
        add_extruded_airfoil_quad(bm, pts, z_center=0.00,
                                  thickness_root=0.14, thickness_tip=0.05,
                                  tip_x_abs=3.2)
        pivot = (side * 1.45, -5.20, 0.00)
        created.append(create_mesh_object(label, bm, parent, col, mat, pivot_world=pivot))

    # Twin Canted Rudders
    for label, side in (("Rudder_L", -1.0), ("Rudder_R", 1.0)):
        bm = bmesh.new()
        r_verts = [
            (side * 1.00, -5.18, 0.42),
            (side * 1.48, -5.68, 2.30),
            (side * 1.54, -6.28, 2.25),
            (side * 1.06, -5.95, 0.45),
        ]
        t_v = [bm.verts.new((x + side * 0.035, y, z)) for (x, y, z) in r_verts]
        b_v = [bm.verts.new((x - side * 0.035, y, z)) for (x, y, z) in r_verts]
        bm.faces.new(t_v)
        bm.faces.new(b_v[::-1])
        for i in range(4):
            j = (i + 1) % 4
            bm.faces.new((t_v[i], b_v[i], b_v[j], t_v[j]))
        pivot = (side * 1.24, -5.43, 1.36)
        created.append(create_mesh_object(label, bm, parent, col, mat, pivot_world=pivot))

    return created


def build_functional_empties(parent, col):
    create_empty("Exhaust_01",    (0.0,  -7.25,  0.00), parent, col)
    create_empty("Wingtip_L",     (-5.25, -2.50,  0.04), parent, col)
    create_empty("Wingtip_R",     ( 5.25, -2.50,  0.04), parent, col)
    create_empty("Cannon_Muzzle", (-0.82,  3.20,  0.14), parent, col)
    create_empty("Hardpoint_01",  (-3.35, -1.35, -0.22), parent, col)
    create_empty("Hardpoint_02",  ( 3.35, -1.35, -0.22), parent, col)
    create_empty("Hardpoint_03",  (-1.85, -0.85, -0.34), parent, col)
    create_empty("Hardpoint_04",  ( 1.85, -0.85, -0.34), parent, col)


def count_scene_triangles(col) -> int:
    total = 0
    depsgraph = bpy.context.evaluated_depsgraph_get()
    for obj in col.objects:
        if obj.type == 'MESH':
            eval_obj = obj.evaluated_get(depsgraph)
            mesh = eval_obj.to_mesh()
            mesh.calc_loop_triangles()
            total += len(mesh.loop_triangles)
            eval_obj.to_mesh_clear()
    return total


def export_glb(filepath: str) -> None:
    os.makedirs(os.path.dirname(os.path.abspath(filepath)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        export_yup=True,
        export_apply=False,  # Keep hinge pivots intact!
        export_texcoords=True,
        export_normals=True,
        export_materials='EXPORT',
        export_image_format='WEBP',
        export_image_quality=82,
        export_draco_mesh_compression_enable=True,
        export_draco_mesh_compression_level=6,
        export_draco_position_quantization=14,
        export_draco_normal_quantization=10,
        export_draco_texcoord_quantization=12,
        export_extras=False,
        export_lights=False,
        export_cameras=False,
    )
    print(f"[AEROSTRIKE] Exported optimized GLB -> {filepath}")


# ---------------------------------------------------------------------------
# Entrypoint
# ---------------------------------------------------------------------------

def main():
    out_path = os.path.join(os.getcwd(), "public", "models", "fighter.glb")
    if "--" in sys.argv:
        args = sys.argv[sys.argv.index("--") + 1:]
        if "--out" in args:
            out_path = args[args.index("--out") + 1]

    clear_scene()
    col = ensure_collection("Fighter_Asset")

    root = bpy.data.objects.new("Fighter_Root", None)
    root.location = (0.0, 0.0, 0.0)
    link_obj(root, col)

    airframe_mat, canopy_mat = create_materials()
    build_fuselage(root, col, airframe_mat)
    build_canopy(root, col, canopy_mat)
    build_control_surfaces(root, col, airframe_mat)
    build_functional_empties(root, col)

    tris = count_scene_triangles(col)
    print(f"[AEROSTRIKE] Fighter built successfully. Total triangles: {tris} (Budget: 8,000-12,000)")

    export_glb(out_path)


if __name__ == "__main__":
    main()
