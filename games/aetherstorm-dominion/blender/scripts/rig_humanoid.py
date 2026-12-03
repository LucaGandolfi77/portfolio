import bpy
import math
from mathutils import Vector, Euler


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def get_or_create_material(name, rgba, metallic=0.2, roughness=0.55, emission_rgba=None, emission_strength=0.0):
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


def create_faction_materials(palette):
    """Creates the 5 standard Army Painter PBR materials."""
    return {
        "primary": get_or_create_material(
            "MAT_Primary", palette["primary"], metallic=0.32, roughness=0.42
        ),
        "secondary": get_or_create_material(
            "MAT_Secondary", palette["secondary"], metallic=0.22, roughness=0.5
        ),
        "trim": get_or_create_material(
            "MAT_Trim", palette["trim"], metallic=0.82, roughness=0.28
        ),
        "emissive": get_or_create_material(
            "MAT_Emissive",
            palette["emissive"],
            metallic=0.1,
            roughness=0.2,
            emission_rgba=palette["emissive"],
            emission_strength=2.6,
        ),
        "steel": get_or_create_material(
            "MAT_DarkSteel", (0.14, 0.16, 0.2, 1.0), metallic=0.75, roughness=0.38
        ),
    }


def create_humanoid_armature(name="Rig_Humanoid_v1", scale=1.0):
    arm_data = bpy.data.armatures.new(name + "_Data")
    arm_obj = bpy.data.objects.new(name, arm_data)
    bpy.context.collection.objects.link(arm_obj)
    bpy.context.view_layer.objects.active = arm_obj
    bpy.ops.object.mode_set(mode="EDIT")

    eb = arm_data.edit_bones

    def add_bone(bname, head, tail, parent=None, connect=False):
        b = eb.new(bname)
        b.head = Vector(head) * scale
        b.tail = Vector(tail) * scale
        if parent:
            b.parent = parent
            b.use_connect = connect
        return b

    root = add_bone("Root", (0, 0, 0), (0, 0.2, 0))
    pelvis = add_bone("Pelvis", (0, 0, 0.88), (0, 0, 1.02), root)
    spine = add_bone("Spine", (0, 0, 1.02), (0, 0, 1.24), pelvis, True)
    chest = add_bone("Chest", (0, 0, 1.24), (0, 0, 1.50), spine, True)
    add_bone("Head", (0, 0, 1.50), (0, 0, 1.76), chest, True)

    for side, s in (("L", -1.0), ("R", 1.0)):
        sh = add_bone(f"Shoulder_{side}", (s * 0.14, 0, 1.42), (s * 0.28, 0, 1.42), chest)
        ua = add_bone(f"UpperArm_{side}", (s * 0.28, 0, 1.42), (s * 0.34, 0, 1.14), sh, True)
        fa = add_bone(f"Forearm_{side}", (s * 0.34, 0, 1.14), (s * 0.34, -0.14, 0.92), ua, True)
        add_bone(f"Hand_{side}", (s * 0.34, -0.14, 0.92), (s * 0.34, -0.24, 0.86), fa, True)

        th = add_bone(f"Thigh_{side}", (s * 0.13, 0, 0.88), (s * 0.14, 0, 0.48), pelvis)
        shn = add_bone(f"Shin_{side}", (s * 0.14, 0, 0.48), (s * 0.14, 0, 0.10), th, True)
        add_bone(f"Foot_{side}", (s * 0.14, 0, 0.10), (s * 0.14, -0.18, 0.02), shn, True)

    bpy.ops.object.mode_set(mode="OBJECT")

    # Standardized sockets for runtime wargear & weapon swaps
    sockets = [
        ("Socket_WeaponR", "Hand_R", (0, 0.06, 0)),
        ("Socket_WeaponL", "Hand_L", (0, 0.06, 0)),
        ("Socket_Back", "Chest", (0, 0.16 * scale, 0.12 * scale)),
        ("Socket_Head", "Head", (0, 0, 0.18 * scale)),
        ("Socket_Aura", "Root", (0, 0, 0.02)),
    ]
    for sname, bone_name, offset in sockets:
        emp = bpy.data.objects.new(sname, None)
        emp.empty_display_size = 0.12
        bpy.context.collection.objects.link(emp)
        emp.parent = arm_obj
        emp.parent_type = "BONE"
        emp.parent_bone = bone_name
        emp.location = offset

    return arm_obj


def add_part_box(name, loc, size, mat, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    obj.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    obj.data.materials.append(mat)
    return obj


def add_part_cyl(name, loc, radius, depth, mat, rot=(0, 0, 0), verts=10):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    obj.data.materials.append(mat)
    return obj


def add_part_cone(name, loc, r1, r2, depth, mat, rot=(0, 0, 0), verts=8):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    obj = bpy.context.active_object
    obj.name = name
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=False)
    obj.data.materials.append(mat)
    return obj


def bind_parts_to_armature(arm_obj, bone_part_pairs, mesh_name="Mesh_Unit"):
    """
    Each entry in bone_part_pairs is (obj, bone_name).
    Assigns full weight to that bone, joins into one clean SkinnedMesh, and parents to armature.
    """
    objs = []
    for obj, bone_name in bone_part_pairs:
        vg = obj.vertex_groups.new(name=bone_name)
        vg.add(list(range(len(obj.data.vertices))), 1.0, "REPLACE")
        objs.append(obj)

    bpy.ops.object.select_all(action="DESELECT")
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objs[0]
    bpy.ops.object.join()
    joined = bpy.context.active_object
    joined.name = mesh_name
    joined.parent = arm_obj
    mod = joined.modifiers.new(name="Armature", type="ARMATURE")
    mod.object = arm_obj
    return joined
