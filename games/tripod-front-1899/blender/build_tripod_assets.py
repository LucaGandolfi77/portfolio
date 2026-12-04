import os
import math
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
GLB_DIR = os.path.join(ROOT_DIR, "public", "models")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, metallic=0.2, roughness=0.45, emission_rgba=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission_rgba and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission_rgba
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def join_objects(objs, name):
    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = name
    return joined


def build_kit():
    reset_scene()
    brass = make_mat("MAT_Brass", (0.83, 0.60, 0.22, 1.0), metallic=0.88, roughness=0.26)
    iron = make_mat("MAT_Iron", (0.20, 0.22, 0.25, 1.0), metallic=0.75, roughness=0.42)
    bronze = make_mat("MAT_MartianBronze", (0.58, 0.22, 0.16, 1.0), metallic=0.82, roughness=0.28)
    stone = make_mat("MAT_Stone", (0.36, 0.34, 0.31, 1.0), metallic=0.05, roughness=0.85)
    glow_blue = make_mat(
        "MAT_AetherBlue", (0.25, 0.72, 0.98, 1.0), metallic=0.1, roughness=0.2,
        emission_rgba=(0.25, 0.72, 0.98, 1.0), emission_strength=2.4
    )
    glow_red = make_mat(
        "MAT_HeatCrimson", (0.98, 0.32, 0.12, 1.0), metallic=0.1, roughness=0.2,
        emission_rgba=(0.98, 0.32, 0.12, 1.0), emission_strength=2.8
    )

    # 1. Tripod Hood (at x=0)
    parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.52, location=(0, 0, 0.1))
    hood = bpy.context.active_object
    hood.scale = (1.1, 1.1, 0.78)
    bpy.ops.object.transform_apply(scale=True)
    hood.data.materials.append(bronze)
    parts.append(hood)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.18, depth=0.22, location=(0, -0.45, 0.1), rotation=(math.pi * 0.5, 0, 0))
    eye = bpy.context.active_object
    eye.data.materials.append(glow_red)
    parts.append(eye)

    bpy.ops.mesh.primitive_torus_add(major_radius=0.52, minor_radius=0.06, major_segments=18, minor_segments=8, location=(0, 0, -0.08))
    collar = bpy.context.active_object
    collar.data.materials.append(brass)
    parts.append(collar)
    tripod_hood = join_objects(parts, "Tripod_Hood")
    tripod_hood.location = (0, 0, 0)

    # 2. Landship Mk-IV (at x=4)
    parts = []
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(4, 0, 0.3))
    hull = bpy.context.active_object
    hull.scale = (0.95, 1.4, 0.52)
    bpy.ops.object.transform_apply(scale=True)
    hull.data.materials.append(iron)
    parts.append(hull)

    bpy.ops.mesh.primitive_cylinder_add(vertices=12, radius=0.28, depth=0.35, location=(4, 0, 0.68))
    turret = bpy.context.active_object
    turret.data.materials.append(brass)
    parts.append(turret)

    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.06, depth=0.75, location=(4, -0.45, 0.7), rotation=(math.pi * 0.5, 0, 0))
    barrel = bpy.context.active_object
    barrel.data.materials.append(brass)
    parts.append(barrel)
    join_objects(parts, "Landship_Mk4")

    # 3. Zeppelin Gunboat (at x=8)
    parts = []
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, radius=0.45, location=(8, 0, 0.5))
    envelope = bpy.context.active_object
    envelope.scale = (0.75, 1.65, 0.72)
    bpy.ops.object.transform_apply(scale=True)
    envelope.data.materials.append(brass)
    parts.append(envelope)

    bpy.ops.mesh.primitive_cube_add(size=0.4, location=(8, 0, 0.08))
    gondola = bpy.context.active_object
    gondola.scale = (0.55, 1.4, 0.45)
    bpy.ops.object.transform_apply(scale=True)
    gondola.data.materials.append(iron)
    parts.append(gondola)
    join_objects(parts, "Zeppelin_Gunboat")

    # 4. Coalition Bastion (at x=12)
    parts = []
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.9, depth=1.1, location=(12, 0, 0.55))
    base = bpy.context.active_object
    base.data.materials.append(stone)
    parts.append(base)

    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=0.55, depth=0.45, location=(12, 0, 1.25))
    cap = bpy.context.active_object
    cap.data.materials.append(brass)
    parts.append(cap)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.22, location=(12, 0, 1.55))
    orb = bpy.context.active_object
    orb.data.materials.append(glow_blue)
    parts.append(orb)
    join_objects(parts, "Bastion_Coalition")

    # 5. Martian Bastion (at x=16)
    parts = []
    bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.95, radius2=0.32, depth=1.5, location=(16, 0, 0.75))
    spire = bpy.context.active_object
    spire.data.materials.append(bronze)
    parts.append(spire)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=8, radius=0.24, location=(16, 0, 1.62))
    eye_orb = bpy.context.active_object
    eye_orb.data.materials.append(glow_red)
    parts.append(eye_orb)
    join_objects(parts, "Bastion_Martian")

    # 6. Bridge Span (at x=20)
    parts = []
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(20, 0, 0.1))
    deck = bpy.context.active_object
    deck.scale = (2.4, 3.0, 0.22)
    bpy.ops.object.transform_apply(scale=True)
    deck.data.materials.append(stone)
    parts.append(deck)

    for sx in (-1.12, 1.12):
        bpy.ops.mesh.primitive_cube_add(size=1.0, location=(20 + sx, 0, 0.35))
        rail = bpy.context.active_object
        rail.scale = (0.14, 3.0, 0.32)
        bpy.ops.object.transform_apply(scale=True)
        rail.data.materials.append(iron)
        parts.append(rail)
    join_objects(parts, "Bridge_Span")

    os.makedirs(GLB_DIR, exist_ok=True)
    out_path = os.path.join(GLB_DIR, "tripod_kit.glb")
    bpy.ops.export_scene.gltf(filepath=out_path, export_format="GLB", export_yup=True)
    print(f"[blender] exported {out_path}")


if __name__ == "__main__":
    build_kit()
