"""
Generate stylized 3D environment models and the Tower of Tolls (.glb) for
Echoes of the Last Dawn (L'Ultimo Rintocco) using Blender 5.3+.

Usage:
  blender --background --python generate_environments.py
"""

import bpy
import bmesh
import math
import os
from mathutils import Vector, Euler

OUT_DIR = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "assets", "models", "env"))
os.makedirs(OUT_DIR, exist_ok=True)


def clear_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def hex_rgb(h):
    return (
        ((h >> 16) & 0xFF) / 255.0,
        ((h >> 8) & 0xFF) / 255.0,
        (h & 0xFF) / 255.0,
    )


def make_mat(name, color, roughness=0.85, metallic=0.05, emission=None, emission_strength=0.0):
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (*color, 1.0)
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if emission is not None and emission_strength > 0:
        bsdf.inputs["Emission Color"].default_value = (*emission, 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def add_mesh(bm_fn, name, mat, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), parent=None):
    mesh = bpy.data.meshes.new(name + "_mesh")
    bm = bmesh.new()
    bm_fn(bm)
    bm.normal_update()
    bm.to_mesh(mesh)
    bm.free()

    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.location = Vector(loc)
    obj.rotation_euler = Euler(rot)
    obj.scale = Vector(scale)
    if mat:
        obj.data.materials.append(mat)
    if parent:
        obj.parent = parent
    return obj


def bm_box(sx, sy, sz, bevel=0.02):
    def fn(bm):
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)
        if bevel > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES')
    return fn


def bm_cyl(r1, r2, h, segs=10):
    def fn(bm):
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=r1, radius2=r2, depth=h
        )
    return fn


def bm_ico(radius, subdiv=1):
    def fn(bm):
        bmesh.ops.create_icosphere(bm, subdivisions=subdiv, radius=radius)
    return fn


def bm_sphere(rx, ry, rz, segs=10, rings=8):
    def fn(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
        bmesh.ops.scale(bm, vec=(rx, ry, rz), verts=bm.verts)
    return fn


def export_glb(filename, animate=False):
    out_path = os.path.join(OUT_DIR, filename)
    bpy.ops.export_scene.gltf(
        filepath=out_path,
        export_format='GLB',
        export_animations=animate,
        export_nla_strips=animate,
        export_yup=True,
    )
    print(f"Exported {out_path}")


def build_tower():
    clear_scene()
    stone = make_mat("TowerStone", hex_rgb(0x1b2030), roughness=0.92)
    trim = make_mat("TowerTrim", hex_rgb(0x2a3147), roughness=0.8)
    slate = make_mat("TowerSlate", hex_rgb(0x141724), roughness=0.85)
    gold = make_mat("TowerGold", hex_rgb(0xd4af5a), roughness=0.3, metallic=0.85)
    glow = make_mat("TowerGlow", hex_rgb(0xffd98a), roughness=0.2, emission=hex_rgb(0xffb24d), emission_strength=2.2)

    # Base plinth & main shaft
    add_mesh(bm_cyl(2.2, 1.85, 1.2, 10), "BasePlinth", trim, loc=(0, 0, 0.6))
    add_mesh(bm_cyl(1.75, 1.35, 6.2, 10), "TowerShaft", stone, loc=(0, 0, 4.3))

    # 4 buttresses around base
    for i in range(4):
        a = i * (math.pi / 2) + math.pi / 4
        bx, by = math.cos(a) * 1.65, math.sin(a) * 1.65
        add_mesh(bm_box(0.45, 0.75, 3.6, 0.03), f"Buttress_{i}", trim, loc=(bx, by, 1.8), rot=(0, 0, a))

    # Belfry gallery ring & 4 pillars
    add_mesh(bm_cyl(1.65, 1.65, 0.35, 10), "BelfryFloor", trim, loc=(0, 0, 7.5))
    for i in range(4):
        a = i * (math.pi / 2) + math.pi / 4
        px, py = math.cos(a) * 1.15, math.sin(a) * 1.15
        add_mesh(bm_cyl(0.18, 0.16, 2.0, 8), f"BelfryPillar_{i}", trim, loc=(px, py, 8.6))

    # Spire & finial
    add_mesh(bm_cyl(1.70, 0.05, 3.4, 10), "Spire", slate, loc=(0, 0, 11.2))
    add_mesh(bm_cyl(0.05, 0.02, 0.9, 6), "Finial", gold, loc=(0, 0, 13.1))
    add_mesh(bm_sphere(0.12, 0.12, 0.12, 8, 6), "FinialOrb", gold, loc=(0, 0, 13.6))

    # Glowing lancet windows
    for z_h, sc in [(3.8, 1.0), (5.5, 0.85)]:
        add_mesh(bm_box(0.42 * sc, 0.12, 0.95 * sc, 0.02), f"Win_{z_h}", glow, loc=(0, -1.52, z_h))

    # Swinging Bronze Bell inside Belfry
    bell = add_mesh(bm_cyl(0.62, 0.25, 1.1, 12), "TowerBell", gold, loc=(0, 0, 8.45))
    bell.animation_data_create()
    act = bpy.data.actions.new("BellSway")
    bell.animation_data.action = act
    for f, ang in [(1, -8), (25, 8), (49, -8)]:
        bell.rotation_euler = Euler((math.radians(ang), 0, 0), 'XYZ')
        bell.keyframe_insert(data_path="rotation_euler", frame=f)
    track = bell.animation_data.nla_tracks.new()
    track.name = "Idle"
    track.strips.new("Idle", 1, act)
    bell.animation_data.action = None

    export_glb("tower.glb", animate=True)


def build_pillar():
    clear_scene()
    stone = make_mat("Stone", hex_rgb(0x23283a), roughness=0.9)
    gold = make_mat("Gold", hex_rgb(0xd4c48a), roughness=0.35, metallic=0.8)
    add_mesh(bm_box(0.95, 0.95, 0.24, 0.02), "Plinth", stone, loc=(0, 0, 0.12))
    add_mesh(bm_cyl(0.36, 0.28, 2.5, 8), "Column", stone, loc=(0, 0, 1.48))
    add_mesh(bm_cyl(0.30, 0.44, 0.26, 8), "Capital", stone, loc=(0, 0, 2.85))
    add_mesh(bm_cyl(0.35, 0.35, 0.08, 8), "RuneBand", gold, loc=(0, 0, 2.65))
    export_glb("prop_pillar.glb")


def build_arch():
    clear_scene()
    stone = make_mat("ArchStone", hex_rgb(0x212433), roughness=0.92)
    trim = make_mat("ArchTrim", hex_rgb(0x2e334a), roughness=0.85)
    add_mesh(bm_box(0.55, 0.55, 2.8, 0.03), "PillarL", stone, loc=(-1.25, 0, 1.4))
    add_mesh(bm_box(0.55, 0.55, 2.8, 0.03), "PillarR", stone, loc=(1.25, 0, 1.4))
    add_mesh(bm_box(3.2, 0.62, 0.45, 0.04), "Lintel", trim, loc=(0, 0, 2.95))
    add_mesh(bm_box(0.55, 0.72, 0.55, 0.03), "Keystone", trim, loc=(0, 0, 3.15))
    export_glb("prop_arch.glb")


def build_tree_dead():
    clear_scene()
    bark = make_mat("Bark", hex_rgb(0x252030), roughness=0.95)
    leaf = make_mat("DeadLeaf", hex_rgb(0x2b324a), roughness=0.9)
    add_mesh(bm_cyl(0.24, 0.14, 1.9, 7), "Trunk", bark, loc=(0, 0, 0.95))
    add_mesh(bm_cyl(0.11, 0.05, 1.2, 6), "BranchL", bark, loc=(-0.38, 0, 1.95), rot=(0, math.radians(-35), 0))
    add_mesh(bm_cyl(0.10, 0.04, 1.1, 6), "BranchR", bark, loc=(0.35, 0.1, 2.10), rot=(math.radians(15), math.radians(32), 0))
    add_mesh(bm_ico(0.65, 1), "Canopy1", leaf, loc=(-0.55, 0, 2.45), scale=(1.1, 0.9, 0.7))
    add_mesh(bm_ico(0.55, 1), "Canopy2", leaf, loc=(0.45, 0.1, 2.55), scale=(1.0, 0.9, 0.7))
    export_glb("prop_tree_dead.glb")


def build_pine_snow():
    clear_scene()
    bark = make_mat("PineBark", hex_rgb(0x28212b), roughness=0.95)
    pine = make_mat("PineLeaf", hex_rgb(0x1c2538), roughness=0.9)
    snow = make_mat("SnowCap", hex_rgb(0xc8d4eb), roughness=0.8)
    add_mesh(bm_cyl(0.18, 0.10, 1.3, 7), "Trunk", bark, loc=(0, 0, 0.65))
    for i, (z, r, h) in enumerate([(1.7, 0.95, 1.3), (2.5, 0.75, 1.15), (3.2, 0.52, 0.95)]):
        add_mesh(bm_cyl(r, 0.04, h, 8), f"Tier_{i}", pine, loc=(0, 0, z))
        add_mesh(bm_cyl(r * 0.72, 0.03, h * 0.35, 8), f"Snow_{i}", snow, loc=(0, 0, z + h * 0.25))
    export_glb("prop_pine_snow.glb")


def build_rock():
    clear_scene()
    rock = make_mat("Basalt", hex_rgb(0x1b1e2c), roughness=0.95)
    add_mesh(bm_ico(0.85, 1), "RockMain", rock, loc=(0, 0.45, 0), scale=(1.15, 0.95, 0.85))
    add_mesh(bm_ico(0.52, 1), "RockSide", rock, loc=(0.65, 0.25, 0.25), scale=(1.0, 0.8, 0.7))
    export_glb("prop_rock.glb")


def build_candelabra():
    clear_scene()
    iron = make_mat("WroughtIron", hex_rgb(0x1c1e26), roughness=0.5, metallic=0.8)
    wax = make_mat("Wax", hex_rgb(0xd9c7a8), roughness=0.85)
    flame = make_mat("Flame", hex_rgb(0xffd98a), roughness=0.2, emission=hex_rgb(0xffa834), emission_strength=2.8)
    add_mesh(bm_cyl(0.18, 0.06, 0.12, 8), "Base", iron, loc=(0, 0, 0.06))
    add_mesh(bm_cyl(0.04, 0.03, 0.85, 8), "Stem", iron, loc=(0, 0, 0.48))
    add_mesh(bm_box(0.42, 0.04, 0.04, 0.005), "Crossbar", iron, loc=(0, 0, 0.88))
    for cx in (-0.18, 0.0, 0.18):
        add_mesh(bm_cyl(0.035, 0.032, 0.18, 8), f"Candle_{cx}", wax, loc=(cx, 0, 0.98))
        add_mesh(bm_sphere(0.028, 0.028, 0.05, 8, 6), f"Flame_{cx}", flame, loc=(cx, 0, 1.12))
    export_glb("prop_candelabra.glb")


def build_easel():
    clear_scene()
    wood = make_mat("EaselWood", hex_rgb(0x3a2a24), roughness=0.75)
    gold = make_mat("FrameGold", hex_rgb(0xd4af5a), roughness=0.35, metallic=0.8)
    canvas = make_mat("Canvas", hex_rgb(0x4a3a63), roughness=0.85)
    add_mesh(bm_box(0.06, 0.06, 1.65, 0.005), "LegL", wood, loc=(-0.38, 0, 0.80), rot=(math.radians(8), math.radians(-8), 0))
    add_mesh(bm_box(0.06, 0.06, 1.65, 0.005), "LegR", wood, loc=(0.38, 0, 0.80), rot=(math.radians(8), math.radians(8), 0))
    add_mesh(bm_box(0.06, 0.06, 1.65, 0.005), "LegBack", wood, loc=(0, 0.35, 0.78), rot=(math.radians(-16), 0, 0))
    add_mesh(bm_box(0.92, 0.08, 1.18, 0.01), "Frame", gold, loc=(0, -0.05, 1.25), rot=(math.radians(8), 0, 0))
    add_mesh(bm_box(0.80, 0.09, 1.04, 0.005), "Painting", canvas, loc=(0, -0.055, 1.25), rot=(math.radians(8), 0, 0))
    export_glb("prop_easel.glb")


def build_memorial():
    clear_scene()
    stone = make_mat("SteleStone", hex_rgb(0x252a3c), roughness=0.88)
    gold = make_mat("NamePlate", hex_rgb(0xd4af5a), roughness=0.3, metallic=0.85)
    add_mesh(bm_box(0.75, 0.42, 0.20, 0.02), "SteleBase", stone, loc=(0, 0, 0.10))
    add_mesh(bm_box(0.55, 0.24, 1.05, 0.03), "SteleSlab", stone, loc=(0, 0, 0.68))
    add_mesh(bm_box(0.38, 0.26, 0.18, 0.005), "Plaque", gold, loc=(0, 0, 0.82))
    export_glb("prop_memorial.glb")


def build_summit_bell():
    clear_scene()
    stone = make_mat("AltarStone", hex_rgb(0x23283a), roughness=0.85)
    gold = make_mat("SummitGold", hex_rgb(0xd4af5a), roughness=0.25, metallic=0.9)
    glow = make_mat("SummitCore", hex_rgb(0xf2d389), roughness=0.15, emission=hex_rgb(0xf2d389), emission_strength=2.6)
    add_mesh(bm_cyl(1.6, 1.3, 0.45, 12), "AltarBase", stone, loc=(0, 0, 0.22))
    add_mesh(bm_box(0.32, 0.32, 3.6, 0.02), "ArchL", stone, loc=(-1.3, 0, 2.0))
    add_mesh(bm_box(0.32, 0.32, 3.6, 0.02), "ArchR", stone, loc=(1.3, 0, 2.0))
    add_mesh(bm_box(3.1, 0.40, 0.38, 0.03), "Beam", gold, loc=(0, 0, 3.8))
    bell = add_mesh(bm_cyl(0.95, 0.38, 1.6, 14), "GreatBell", gold, loc=(0, 0, 2.8))
    add_mesh(bm_sphere(0.24, 0.24, 0.24, 10, 8), "Striker", glow, loc=(0, 0, 1.95), parent=bell)

    bell.animation_data_create()
    act = bpy.data.actions.new("GreatBellSway")
    bell.animation_data.action = act
    for f, ang in [(1, -6), (30, 6), (60, -6)]:
        bell.rotation_euler = Euler((math.radians(ang), 0, 0), 'XYZ')
        bell.keyframe_insert(data_path="rotation_euler", frame=f)
    track = bell.animation_data.nla_tracks.new()
    track.name = "Idle"
    track.strips.new("Idle", 1, act)
    bell.animation_data.action = None

    export_glb("prop_summit_bell.glb", animate=True)


if __name__ == "__main__":
    build_tower()
    build_pillar()
    build_arch()
    build_tree_dead()
    build_pine_snow()
    build_rock()
    build_candelabra()
    build_easel()
    build_memorial()
    build_summit_bell()
    print("ALL_ENVIRONMENTS_DONE")
