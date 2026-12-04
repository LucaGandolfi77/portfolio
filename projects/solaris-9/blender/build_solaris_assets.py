"""
Headless Blender generator for SOLARIS-9: The Last Gardener.
Produces public/models/solaris_cast.glb containing all 5 articulated cast groups:
  - Bramble7 (with 8 named sub-assemblies for Exploded Cutaway)
  - Pip
  - Sentinel0
  - AetherManta
  - SeedCore
Run: blender --background --factory-startup --python blender/build_solaris_assets.py
"""
import math
import os
import bpy

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
ROOT_DIR = os.path.abspath(os.path.join(SCRIPT_DIR, ".."))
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
            if hasattr(mat, "blend_method"):
                mat.blend_method = "BLEND"
        if emission_rgba and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = emission_rgba
            bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def make_empty(name, parent=None, location=(0, 0, 0)):
    empty = bpy.data.objects.new(name, None)
    empty.location = location
    bpy.context.collection.objects.link(empty)
    if parent:
        empty.parent = parent
    return empty


def add_mesh(prim_fn, name, parent, mat, **kwargs):
    prim_fn(**kwargs)
    obj = bpy.context.active_object
    obj.name = name
    obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def build_bramble7(root):
    brass = make_mat("MAT_Brass", (0.84, 0.58, 0.24, 1.0), metallic=0.88, roughness=0.28)
    porcelain = make_mat("MAT_Porcelain", (0.91, 0.89, 0.84, 1.0), metallic=0.05, roughness=0.22)
    dark_metal = make_mat("MAT_DarkSteel", (0.14, 0.16, 0.20, 1.0), metallic=0.8, roughness=0.42)
    glass = make_mat("MAT_TerrariumGlass", (0.55, 0.95, 0.88, 1.0), metallic=0.05, roughness=0.08, alpha=0.45)
    flora = make_mat(
        "MAT_FloraGlow",
        (0.08, 0.91, 0.71, 1.0),
        metallic=0.0,
        roughness=0.2,
        emission_rgba=(0.08, 0.91, 0.71, 1.0),
        emission_strength=2.4,
    )

    # 1. TreadBase
    treads = make_empty("TreadBase", root)
    for sx in (-0.36, 0.36):
        add_mesh(
            bpy.ops.mesh.primitive_cube_add,
            f"Tread_{sx}",
            treads,
            dark_metal,
            size=1.0,
            location=(sx, 0.0, 0.18),
        )
        bpy.context.active_object.scale = (0.20, 0.68, 0.28)
        bpy.ops.object.transform_apply(scale=True)

    # 2. ChassisHull
    hull = make_empty("ChassisHull", root)
    add_mesh(bpy.ops.mesh.primitive_cylinder_add, "PorcelainBody", hull, porcelain, vertices=24, radius=0.42, depth=0.62, location=(0, 0, 0.62))
    add_mesh(bpy.ops.mesh.primitive_torus_add, "BrassWaistRing", hull, brass, major_radius=0.43, minor_radius=0.04, location=(0, 0, 0.34))

    # 3. TerrariumCore
    terr = make_empty("TerrariumCore", root)
    add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "TerrariumDome", terr, glass, segments=20, ring_count=12, radius=0.26, location=(0, 0.15, 0.88))
    add_mesh(bpy.ops.mesh.primitive_cone_add, "TerrariumSprout", terr, flora, vertices=8, radius1=0.07, depth=0.20, location=(0, 0.15, 0.88))

    # 4. HeadUnit
    head = make_empty("HeadUnit", root)
    add_mesh(bpy.ops.mesh.primitive_cube_add, "CameraHead", head, brass, size=1.0, location=(0, 0.16, 1.24))
    bpy.context.active_object.scale = (0.48, 0.26, 0.24)
    bpy.ops.object.transform_apply(scale=True)
    for ex in (-0.13, 0.13):
        add_mesh(
            bpy.ops.mesh.primitive_cylinder_add,
            f"EyeLens_{ex}",
            head,
            flora,
            vertices=16,
            radius=0.075,
            depth=0.08,
            location=(ex, 0.30, 1.24),
            rotation=(math.pi / 2, 0, 0),
        )

    # 5. SolarLeaf
    leaf = make_empty("SolarLeaf", root)
    add_mesh(
        bpy.ops.mesh.primitive_cube_add,
        "SolarLeafPanel",
        leaf,
        brass,
        size=1.0,
        location=(0, -0.22, 1.44),
        rotation=(-0.45, 0, 0),
    )
    bpy.context.active_object.scale = (0.46, 0.32, 0.03)
    bpy.ops.object.transform_apply(scale=True)

    # 6. MemoryCylinder
    mem = make_empty("MemoryCylinder", root)
    add_mesh(bpy.ops.mesh.primitive_cylinder_add, "MemReel", mem, brass, vertices=16, radius=0.11, depth=0.32, location=(-0.28, -0.22, 0.82))

    # 7. WateringArm
    w_arm = make_empty("WateringArm", root)
    add_mesh(
        bpy.ops.mesh.primitive_cylinder_add,
        "WateringNozzle",
        w_arm,
        brass,
        vertices=12,
        radius=0.05,
        depth=0.48,
        location=(0.56, 0.12, 0.80),
        rotation=(0.3, 0, -0.9),
    )

    # 8. PruningArm
    p_arm = make_empty("PruningArm", root)
    add_mesh(
        bpy.ops.mesh.primitive_cylinder_add,
        "PruningArmShaft",
        p_arm,
        dark_metal,
        vertices=12,
        radius=0.045,
        depth=0.45,
        location=(-0.56, 0.12, 0.80),
        rotation=(0.3, 0, 0.9),
    )


def build_pip(root):
    glass_flora = make_mat(
        "MAT_PipGlass",
        (0.08, 0.91, 0.71, 1.0),
        metallic=0.08,
        roughness=0.12,
        emission_rgba=(0.08, 0.91, 0.71, 1.0),
        emission_strength=1.4,
        alpha=0.82,
    )
    core_mat = make_mat(
        "MAT_PipHeart",
        (0.98, 0.96, 0.75, 1.0),
        metallic=0.0,
        roughness=0.1,
        emission_rgba=(0.6, 1.0, 0.88, 1.0),
        emission_strength=3.2,
    )

    bulb = make_empty("GlassBulb", root)
    add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "PipBulb", bulb, glass_flora, segments=24, ring_count=16, radius=0.32, location=(0, 0, 0.85))
    heart = make_empty("SporeHeart", root)
    add_mesh(bpy.ops.mesh.primitive_ico_sphere_add, "PipCore", heart, core_mat, subdivisions=2, radius=0.14, location=(0, 0, 0.85))

    fins = make_empty("PetalFins", root)
    for i in range(4):
        ang = (i / 4.0) * math.pi * 2.0
        add_mesh(
            bpy.ops.mesh.primitive_cone_add,
            f"Petal_{i}",
            fins,
            glass_flora,
            vertices=8,
            radius1=0.12,
            depth=0.46,
            location=(math.cos(ang) * 0.34, math.sin(ang) * 0.34, 0.78),
            rotation=(0.55 * math.sin(ang), -0.55 * math.cos(ang), ang),
        )


def build_sentinel0(root):
    obsidian = make_mat("MAT_Obsidian", (0.07, 0.08, 0.12, 1.0), metallic=0.75, roughness=0.25)
    gold = make_mat("MAT_SentinelGold", (0.88, 0.68, 0.25, 1.0), metallic=0.92, roughness=0.22)
    crimson = make_mat(
        "MAT_CrimsonCore",
        (1.0, 0.25, 0.40, 1.0),
        metallic=0.1,
        roughness=0.15,
        emission_rgba=(1.0, 0.18, 0.36, 1.0),
        emission_strength=4.0,
    )

    outer = make_empty("OuterGyro", root)
    add_mesh(bpy.ops.mesh.primitive_torus_add, "OuterRing", outer, obsidian, major_radius=0.82, minor_radius=0.055, location=(0, 0, 1.0))

    inner = make_empty("InnerGyro", root)
    add_mesh(
        bpy.ops.mesh.primitive_torus_add,
        "InnerRing",
        inner,
        gold,
        major_radius=0.58,
        minor_radius=0.038,
        location=(0, 0, 1.0),
        rotation=(0.6, 0.4, 0),
    )

    core = make_empty("CrimsonCore", root)
    add_mesh(bpy.ops.mesh.primitive_uv_sphere_add, "OpticalIris", core, crimson, segments=20, ring_count=12, radius=0.22, location=(0, 0, 1.0))


def build_aether_manta(root):
    manta_mat = make_mat(
        "MAT_MantaWing",
        (0.55, 0.42, 1.0, 1.0),
        metallic=0.15,
        roughness=0.18,
        emission_rgba=(0.35, 0.25, 0.85, 1.0),
        emission_strength=1.6,
        alpha=0.85,
    )
    wings = make_empty("WingMembrane", root)
    add_mesh(bpy.ops.mesh.primitive_cone_add, "MantaBody", wings, manta_mat, vertices=6, radius1=0.85, depth=0.16, location=(0, 0, 0.95))
    bpy.context.active_object.scale = (1.35, 0.75, 1.0)
    bpy.ops.object.transform_apply(scale=True)

    tail = make_empty("FilamentTail", root)
    add_mesh(
        bpy.ops.mesh.primitive_cone_add,
        "MantaTail",
        tail,
        manta_mat,
        vertices=8,
        radius1=0.06,
        depth=1.1,
        location=(0, -0.75, 0.92),
        rotation=(math.pi / 2, 0, 0),
    )


def build_seed_core(root):
    crystal = make_mat(
        "MAT_SeedCrystal",
        (0.22, 0.75, 0.98, 1.0),
        metallic=0.1,
        roughness=0.06,
        emission_rgba=(0.12, 0.88, 0.72, 1.0),
        emission_strength=2.2,
        alpha=0.88,
    )
    brass = make_mat("MAT_Brass", (0.84, 0.58, 0.24, 1.0), metallic=0.88, roughness=0.28)

    heart = make_empty("CrystalHeart", root)
    add_mesh(bpy.ops.mesh.primitive_ico_sphere_add, "IcoCrystal", heart, crystal, subdivisions=1, radius=0.38, location=(0, 0, 1.0))

    ring = make_empty("ContainmentRing", root)
    add_mesh(bpy.ops.mesh.primitive_torus_add, "SeedRing", ring, brass, major_radius=0.62, minor_radius=0.03, location=(0, 0, 1.0), rotation=(0.45, 0.2, 0))


def main():
    reset_scene()
    os.makedirs(GLB_DIR, exist_ok=True)

    bramble = make_empty("Bramble7")
    build_bramble7(bramble)

    pip = make_empty("Pip")
    build_pip(pip)

    sentinel = make_empty("Sentinel0")
    build_sentinel0(sentinel)

    manta = make_empty("AetherManta")
    build_aether_manta(manta)

    seed = make_empty("SeedCore")
    build_seed_core(seed)

    out_path = os.path.join(GLB_DIR, "solaris_cast.glb")
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format="GLB",
        export_yup=True,
    )
    print(f"[blender] exported {out_path}")


if __name__ == "__main__":
    main()
