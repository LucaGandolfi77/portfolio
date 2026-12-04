import os
import math
import bpy
import bmesh
from mathutils import Vector

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
BLEND_DIR = os.path.join(ROOT_DIR, "blender", "src")
GLB_DIR = os.path.join(ROOT_DIR, "public", "models")


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_mat(name, rgba, metallic=0.1, roughness=0.5, emission_rgba=None, emission_strength=0.0, alpha=1.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = rgba
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if alpha < 1.0 and "Alpha" in bsdf.inputs:
            bsdf.inputs["Alpha"].default_value = alpha
            mat.blend_method = "BLEND"
        if emission_rgba and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission_rgba
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def save_and_export(name):
    os.makedirs(BLEND_DIR, exist_ok=True)
    os.makedirs(GLB_DIR, exist_ok=True)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(BLEND_DIR, f"{name}.blend"))
    bpy.ops.export_scene.gltf(
        filepath=os.path.join(GLB_DIR, f"{name}.glb"),
        export_format="GLB",
        export_yup=True,
    )
    print(f"[blender] exported {name}.glb")


def build_altar_table():
    reset_scene()
    velvet = make_mat("MAT_Velvet", (0.11, 0.05, 0.20, 1.0), metallic=0.04, roughness=0.88)
    wood = make_mat("MAT_ObsidianWood", (0.07, 0.05, 0.10, 1.0), metallic=0.18, roughness=0.45)
    gold = make_mat("MAT_BrassGold", (0.85, 0.66, 0.24, 1.0), metallic=0.88, roughness=0.26)
    glow = make_mat("MAT_RuneGlow", (0.95, 0.78, 0.36, 1.0), metallic=0.2, roughness=0.2, emission_rgba=(0.95, 0.78, 0.36, 1.0), emission_strength=2.2)

    # Octagonal altar slab
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=3.4, depth=0.28, location=(0, 0, -0.14))
    slab = bpy.context.active_object
    slab.name = "AltarSlab"
    slab.data.materials.append(wood)

    # Velvet inlay surface
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=3.08, depth=0.04, location=(0, 0, 0.01))
    cloth = bpy.context.active_object
    cloth.name = "AltarVelvet"
    cloth.data.materials.append(velvet)

    # Brass zodiac outer & inner rings
    for r_maj, r_min, nm, mat in [
        (3.16, 0.06, "AltarTrimOuter", gold),
        (2.45, 0.024, "ZodiacRingOuter", gold),
        (1.65, 0.018, "ZodiacRingInner", glow),
    ]:
        bpy.ops.mesh.primitive_torus_add(
            major_radius=r_maj, minor_radius=r_min, major_segments=48, minor_segments=10, location=(0, 0, 0.035)
        )
        t = bpy.context.active_object
        t.name = nm
        t.data.materials.append(mat)

    # 12 zodiac radial tick marks around the brass ring
    for i in range(12):
        ang = (i / 12.0) * math.pi * 2.0
        bpy.ops.mesh.primitive_cube_add(
            size=1.0,
            location=(math.cos(ang) * 2.05, math.sin(ang) * 2.05, 0.035),
            rotation=(0, 0, ang),
        )
        tick = bpy.context.active_object
        tick.scale = (0.76, 0.025, 0.015)
        bpy.ops.object.transform_apply(scale=True)
        tick.data.materials.append(gold)

    # Carved pedestal base
    bpy.ops.mesh.primitive_cylinder_add(vertices=8, radius=1.25, depth=1.6, location=(0, 0, -1.05))
    bpy.context.active_object.data.materials.append(wood)

    save_and_export("altar_table")


def build_crystal_ball():
    reset_scene()
    gold = make_mat("MAT_BrassGold", (0.86, 0.67, 0.25, 1.0), metallic=0.9, roughness=0.24)
    crystal = make_mat(
        "MAT_CrystalOrb",
        (0.56, 0.42, 0.96, 1.0),
        metallic=0.12,
        roughness=0.06,
        emission_rgba=(0.45, 0.30, 0.95, 1.0),
        emission_strength=1.4,
        alpha=0.86,
    )
    core = make_mat(
        "MAT_CrystalCore",
        (0.85, 0.72, 1.0, 1.0),
        metallic=0.0,
        roughness=0.1,
        emission_rgba=(0.68, 0.48, 1.0, 1.0),
        emission_strength=3.6,
    )

    # Ornate pedestal base
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.42, depth=0.12, location=(0, 0, 0.06))
    bpy.context.active_object.data.materials.append(gold)
    bpy.ops.mesh.primitive_cone_add(vertices=16, radius1=0.34, radius2=0.22, depth=0.22, location=(0, 0, 0.22))
    bpy.context.active_object.data.materials.append(gold)

    # 3 sculpted brass claws cradling the orb
    for i in range(3):
        ang = (i / 3.0) * math.pi * 2.0
        bpy.ops.mesh.primitive_cone_add(
            vertices=6,
            radius1=0.07,
            radius2=0.02,
            depth=0.45,
            location=(math.cos(ang) * 0.28, math.sin(ang) * 0.28, 0.44),
            rotation=(0.35 * math.sin(ang), -0.35 * math.cos(ang), ang),
        )
        bpy.context.active_object.data.materials.append(gold)

    # Glowing inner nebula core + crystal sphere
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.16, location=(0, 0, 0.68))
    bpy.context.active_object.name = "OrbCore"
    bpy.context.active_object.data.materials.append(core)

    bpy.ops.mesh.primitive_uv_sphere_add(segments=28, ring_count=18, radius=0.42, location=(0, 0, 0.68))
    orb = bpy.context.active_object
    orb.name = "CrystalOrb"
    bpy.ops.object.shade_smooth()
    orb.data.materials.append(crystal)

    save_and_export("crystal_ball")


def build_candle_cluster():
    reset_scene()
    gold = make_mat("MAT_BrassGold", (0.85, 0.65, 0.22, 1.0), metallic=0.88, roughness=0.28)
    wax = make_mat("MAT_IvoryWax", (0.94, 0.89, 0.78, 1.0), metallic=0.0, roughness=0.68)
    flame = make_mat(
        "MAT_Flame",
        (1.0, 0.72, 0.22, 1.0),
        metallic=0.0,
        roughness=0.1,
        emission_rgba=(1.0, 0.66, 0.16, 1.0),
        emission_strength=5.5,
    )

    # Brass tray
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.46, depth=0.06, location=(0, 0, 0.03))
    bpy.context.active_object.data.materials.append(gold)

    candles = [
        (0.0, 0.0, 0.12, 0.68),
        (-0.22, 0.14, 0.095, 0.46),
        (0.20, 0.16, 0.085, 0.34),
    ]
    for idx, (cx, cy, rad, h) in enumerate(candles):
        bpy.ops.mesh.primitive_cylinder_add(vertices=14, radius=rad, depth=h, location=(cx, cy, 0.06 + h / 2.0))
        bpy.context.active_object.name = f"CandleWax_{idx}"
        bpy.context.active_object.data.materials.append(wax)

        bpy.ops.mesh.primitive_cone_add(
            vertices=10, radius1=rad * 0.42, radius2=0.005, depth=0.16, location=(cx, cy, 0.06 + h + 0.09)
        )
        fl = bpy.context.active_object
        fl.name = f"CandleFlame_{idx}"
        fl.data.materials.append(flame)

    save_and_export("candle_cluster")


def build_moon_astrolabe():
    reset_scene()
    gold = make_mat("MAT_BrassGold", (0.88, 0.70, 0.28, 1.0), metallic=0.92, roughness=0.22)
    moon = make_mat(
        "MAT_MoonSphere",
        (0.92, 0.94, 1.0, 1.0),
        metallic=0.08,
        roughness=0.55,
        emission_rgba=(0.72, 0.80, 1.0, 1.0),
        emission_strength=1.5,
    )

    # Outer gimbal rings
    bpy.ops.mesh.primitive_torus_add(major_radius=0.88, minor_radius=0.03, major_segments=40, minor_segments=10, location=(0, 0, 0))
    bpy.context.active_object.name = "RingOuter"
    bpy.context.active_object.data.materials.append(gold)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.68, minor_radius=0.025, major_segments=36, minor_segments=10, location=(0, 0, 0), rotation=(math.pi / 2, 0.4, 0)
    )
    bpy.context.active_object.name = "RingInner"
    bpy.context.active_object.data.materials.append(gold)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.52, minor_radius=0.02, major_segments=32, minor_segments=10, location=(0, 0, 0), rotation=(0.6, math.pi / 2, 0.4)
    )
    bpy.context.active_object.name = "RingMeridian"
    bpy.context.active_object.data.materials.append(gold)

    # Lunar sphere at center
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24, ring_count=16, radius=0.28, location=(0, 0, 0))
    m = bpy.context.active_object
    m.name = "MoonSphere"
    bpy.ops.object.shade_smooth()
    m.data.materials.append(moon)

    save_and_export("moon_astrolabe")


def build_tarot_card_mesh():
    """
    Precision beveled 3D Tarot card with 3 distinct material slots:
    - MAT_CardFront (clean 0..1 planar UVs on +Z / front face)
    - MAT_CardBack (clean 0..1 planar UVs on -Z / back face)
    - MAT_CardEdge (gilded metallic gold foil edges)
    """
    reset_scene()
    m_edge = make_mat("MAT_CardEdge", (0.90, 0.72, 0.25, 1.0), metallic=0.95, roughness=0.22)
    m_front = make_mat("MAT_CardFront", (0.96, 0.93, 0.86, 1.0), metallic=0.14, roughness=0.35)
    m_back = make_mat("MAT_CardBack", (0.28, 0.14, 0.44, 1.0), metallic=0.28, roughness=0.38)

    w = 0.70
    h = 1.20
    t = 0.022

    mesh = bpy.data.meshes.new("TarotCardMesh")
    obj = bpy.data.objects.new("TarotCard", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(m_edge)   # slot 0
    obj.data.materials.append(m_front)  # slot 1
    obj.data.materials.append(m_back)   # slot 2

    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co.x *= w
        v.co.y *= h
        v.co.z *= t

    # Bevel vertical edges for authentic rounded Tarot corners
    vert_edges = [e for e in bm.edges if abs(e.verts[0].co.z - e.verts[1].co.z) > t * 0.5]
    bmesh.ops.bevel(bm, geom=vert_edges, offset=0.055, segments=4, affect="EDGES", clamp_overlap=True)

    uv_layer = bm.loops.layers.uv.new("UVMap")
    for f in bm.faces:
        if f.normal.z > 0.8:
            f.material_index = 1  # Front
            for loop in f.loops:
                u = (loop.vert.co.x / w) + 0.5
                v = (loop.vert.co.y / h) + 0.5
                loop[uv_layer].uv = (u, v)
        elif f.normal.z < -0.8:
            f.material_index = 2  # Back
            for loop in f.loops:
                u = 0.5 - (loop.vert.co.x / w)
                v = (loop.vert.co.y / h) + 0.5
                loop[uv_layer].uv = (u, v)
        else:
            f.material_index = 0  # Gilded Gold Edge
            for loop in f.loops:
                loop[uv_layer].uv = (0.5, 0.5)

    bm.to_mesh(mesh)
    bm.free()

    save_and_export("tarot_card")


def main():
    build_altar_table()
    build_crystal_ball()
    build_candle_cluster()
    build_moon_astrolabe()
    build_tarot_card_mesh()
    print("ALL BLENDER TAROT SANCTUARY ASSETS EXPORTED!")


if __name__ == "__main__":
    main()
