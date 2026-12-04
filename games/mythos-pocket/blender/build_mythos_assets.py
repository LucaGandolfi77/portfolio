"""Headless Blender asset builder for Mythos Pocket 3D.
Generates public/models/mythos_pack.glb with:
- PackPouch (beveled foil booster pouch + top crimp strip)
- SurgeOrb (faceted icosahedral crystal orb with brass rings)
- CardFrame (rounded beveled card slab)
- Relic_Olympus (stylized lightning bolt)
- Relic_Asgard (stylized rune hammer)
- Relic_Duat (stylized solar ankh)
- Relic_Jade (stylized lotus crown)
"""
import math
import os
import bpy
import bmesh

OUT_PATH = os.path.abspath(
    os.path.join(os.path.dirname(__file__), "..", "public", "models", "mythos_pack.glb")
)
os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def make_material(name, color, metallic=0.5, roughness=0.3, emission=None):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*color, 1.0)
        bsdf.inputs["Metallic"].default_value = metallic
        bsdf.inputs["Roughness"].default_value = roughness
        if emission and "Emission Color" in bsdf.inputs:
            bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
            bsdf.inputs["Emission Strength"].default_value = 1.2
    return mat


def build_pack_pouch(mat_foil, mat_gold):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(1.2, 0.18, 1.85), verts=bm.verts)
    bmesh.ops.subdivide_edges(bm, edges=bm.edges[:], cuts=3, use_grid_fill=True)
    for v in bm.verts:
        # Pillow bulge in center, pinched at top/bottom
        z_norm = abs(v.co.z) / 0.925
        pinch = max(0.2, 1.0 - z_norm * z_norm)
        v.co.y *= (0.45 + 0.9 * pinch)
    mesh = bpy.data.meshes.new("PackPouchMesh")
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new("PackPouch", mesh)
    bpy.context.collection.objects.link(obj)
    obj.data.materials.append(mat_foil)

    # Top tear strip
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0, 0, 0.96))
    strip = bpy.context.active_object
    strip.name = "PackTearStrip"
    strip.scale = (1.22, 0.06, 0.18)
    bpy.ops.object.transform_apply(scale=True)
    strip.data.materials.append(mat_gold)
    strip.parent = obj
    return obj


def build_surge_orb(mat_orb, mat_gold):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2, radius=0.45, location=(3.0, 0, 0))
    orb = bpy.context.active_object
    orb.name = "SurgeOrb"
    orb.data.materials.append(mat_orb)

    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.56, minor_radius=0.04, major_segments=24, minor_segments=8, location=(3.0, 0, 0)
    )
    ring = bpy.context.active_object
    ring.name = "SurgeOrbRing"
    ring.rotation_euler = (math.radians(65), math.radians(20), 0)
    ring.data.materials.append(mat_gold)
    ring.parent = orb
    return orb


def build_card_frame(mat_gold):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(-3.0, 0, 0))
    card = bpy.context.active_object
    card.name = "CardFrame"
    card.scale = (1.3, 0.04, 1.82)
    bpy.ops.object.transform_apply(scale=True)
    card.data.materials.append(mat_gold)
    return card


def build_relics(mat_gold, mat_cyan, mat_jade):
    # Olympus Bolt
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.25, depth=0.9, location=(-1.5, 0, -2.5))
    bolt = bpy.context.active_object
    bolt.name = "Relic_Olympus"
    bolt.data.materials.append(mat_gold)

    # Asgard Hammer
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=(0.0, 0, -2.5))
    hammer = bpy.context.active_object
    hammer.name = "Relic_Asgard"
    hammer.scale = (0.55, 0.3, 0.32)
    bpy.ops.object.transform_apply(scale=True)
    hammer.data.materials.append(mat_cyan)

    # Duat Ankh Ring
    bpy.ops.mesh.primitive_torus_add(
        major_radius=0.25, minor_radius=0.06, major_segments=18, minor_segments=8, location=(1.5, 0, -2.5)
    )
    ankh = bpy.context.active_object
    ankh.name = "Relic_Duat"
    ankh.rotation_euler = (math.radians(90), 0, 0)
    ankh.data.materials.append(mat_gold)

    # Jade Lotus Octahedron
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=1, radius=0.35, location=(3.0, 0, -2.5))
    lotus = bpy.context.active_object
    lotus.name = "Relic_Jade"
    lotus.data.materials.append(mat_jade)


def main():
    clear_scene()
    mat_foil = make_material("PackFoilMat", (0.14, 0.22, 0.48), metallic=0.85, roughness=0.22)
    mat_gold = make_material("MythosGoldMat", (0.94, 0.72, 0.28), metallic=0.92, roughness=0.18, emission=(0.4, 0.28, 0.05))
    mat_orb = make_material("SurgeOrbMat", (0.55, 0.25, 0.95), metallic=0.2, roughness=0.1, emission=(0.35, 0.15, 0.85))
    mat_cyan = make_material("AsgardCyanMat", (0.2, 0.78, 0.92), metallic=0.75, roughness=0.25)
    mat_jade = make_material("CelestialJadeMat", (0.1, 0.72, 0.48), metallic=0.4, roughness=0.2)

    build_pack_pouch(mat_foil, mat_gold)
    build_surge_orb(mat_orb, mat_gold)
    build_card_frame(mat_gold)
    build_relics(mat_gold, mat_cyan, mat_jade)

    bpy.ops.export_scene.gltf(
        filepath=OUT_PATH,
        export_format="GLB",
        use_selection=False,
        export_materials="EXPORT",
    )
    print("Exported Mythos Pocket 3D GLB to", OUT_PATH)


if __name__ == "__main__":
    main()
