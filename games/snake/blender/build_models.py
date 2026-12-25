"""Snake Cozy — Giardino di Luce: modelli low-poly riproducibili in Blender.

Esegui dalla cartella del gioco:
    blender --background --factory-startup --python blender/build_models.py

Scrive un unico GLB con i nodi usati da js/render3d.js:
  SnakeHead, Strawberry, Apple, Acorn, HoneyDrop, Rock, Stump,
  Mushroom, FlowerPink, FlowerCream, GrassTuft, Bush, Tree, Lantern, Chaser

Tutti i pezzi nascono da primitive con colori pastello fissi: nessuna texture,
nessun asset esterno. Le facce sono in coordinate Blender (Z in alto, -Y avanti);
l'export Y-up converte -Y in +Z, quindi in Three.js la testa guarda verso +Z.
"""
import bpy
import math
import os
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'assets', 'models', 'garden_kit.glb'))
os.makedirs(os.path.dirname(OUT), exist_ok=True)

TAU = math.pi * 2

# Azzera la scena PRIMA di creare i materiali (altrimenti il reset li invalida).
bpy.ops.wm.read_factory_settings(use_empty=True)


def srgb(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def rgb(hex_color):
    h = hex_color.lstrip('#')
    return tuple(srgb(int(h[i:i + 2], 16) / 255.0) for i in (0, 2, 4))


_mats = {}


def mat(name, color, rough=0.72, metal=0.0, emit=0.0, coat=0.0, coat_rough=0.12):
    """Crea (o riusa) un materiale Principled con nome stabile nel GLB."""
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    if bsdf is None:
        bsdf = next(n for n in m.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    c = rgb(color)
    bsdf.inputs['Base Color'].default_value = (*c, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit > 0:
        bsdf.inputs['Emission Color'].default_value = (*c, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emit
    if coat > 0 and 'Coat Weight' in bsdf.inputs:
        bsdf.inputs['Coat Weight'].default_value = coat
        bsdf.inputs['Coat Roughness'].default_value = coat_rough
    _mats[name] = m
    return m


# ------------------------------------------------------------------ helpers
PARTS = []


def _take(obj, material, smooth):
    if obj.data.materials:
        obj.data.materials.clear()
    obj.data.materials.append(material)
    for p in obj.data.polygons:
        p.use_smooth = smooth
    PARTS.append(obj)
    return obj


def sphere(material, loc, radius=1.0, scale=(1, 1, 1), rot=(0, 0, 0), seg=24, rings=14, smooth=True):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=rings, radius=radius, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return _take(o, material, smooth)


def ico(material, loc, radius=1.0, scale=(1, 1, 1), rot=(0, 0, 0), sub=2, smooth=False):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=radius, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return _take(o, material, smooth)


def cyl(material, loc, radius=1.0, depth=1.0, rot=(0, 0, 0), verts=20, smooth=True, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cylinder_add(vertices=verts, radius=radius, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return _take(o, material, smooth)


def cone(material, loc, r1=1.0, r2=0.0, depth=1.0, rot=(0, 0, 0), verts=16, smooth=True, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_cone_add(vertices=verts, radius1=r1, radius2=r2, depth=depth, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return _take(o, material, smooth)


def torus(material, loc, major=1.0, minor=0.1, rot=(0, 0, 0), major_seg=24, minor_seg=8, smooth=True, scale=(1, 1, 1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=major_seg,
                                     minor_segments=minor_seg, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = scale
    return _take(o, material, smooth)


def box(material, loc, size=(1, 1, 1), rot=(0, 0, 0), bevel=0.0, smooth=False):
    bpy.ops.mesh.primitive_cube_add(size=1.0, location=loc, rotation=rot)
    o = bpy.context.active_object
    o.scale = size
    if bevel > 0:
        bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
        mod = o.modifiers.new('Bevel', 'BEVEL')
        mod.width = bevel
        mod.segments = 2
        mod.limit_method = 'ANGLE'
        bpy.ops.object.modifier_apply(modifier=mod.name)
    return _take(o, material, smooth)


def finish(name):
    """Unisce i pezzi in un solo oggetto con origine a (0,0,0) e materiali multipli."""
    global PARTS
    mesh = bpy.data.meshes.new(name + 'Mesh')
    base = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(base)
    if PARTS:
        bpy.ops.object.select_all(action='DESELECT')
        for o in PARTS:
            o.select_set(True)
        base.select_set(True)
        bpy.context.view_layer.objects.active = base
        bpy.ops.object.join()
    base.name = name
    base.data.name = name
    PARTS = []
    return base


# ------------------------------------------------------------------ palette
m_skin_head = mat('SnakeHead', '#b4e0bf', rough=0.5, coat=0.25)
m_cheek = mat('SnakeCheek', '#ff9aa1', rough=0.8)
m_eye_white = mat('EyeWhite', '#fffdf8', rough=0.22, coat=0.5)
m_eye_pupil = mat('EyePupil', '#2c211b', rough=0.18, coat=0.5)
m_shine = mat('EyeShine', '#ffffff', rough=0.1, emit=0.4)
m_tongue = mat('Tongue', '#f0717e', rough=0.6)
m_sprout = mat('Sprout', '#6fb469', rough=0.75)
m_sprout_l = mat('SproutLight', '#9bd489', rough=0.75)

m_berry = mat('Berry', '#f05f6f', rough=0.32, coat=0.55)
m_berry_dark = mat('BerryDark', '#d94a5c', rough=0.4, coat=0.35)
m_apple = mat('Apple', '#e74f5c', rough=0.3, coat=0.5)
m_apple_l = mat('AppleLight', '#f27a83', rough=0.35, coat=0.35)
m_honey = mat('Honey', '#f7b53c', rough=0.15, coat=0.8, emit=0.65)
m_honey_l = mat('HoneyLight', '#ffe39a', rough=0.2, emit=0.35)

m_leaf = mat('Leaf', '#63a85d', rough=0.82)
m_leaf_l = mat('LeafLight', '#8bc978', rough=0.82)
m_leaf_d = mat('LeafDark', '#4b8b4e', rough=0.85)
m_stem = mat('Stem', '#6e9a54', rough=0.82)
m_seed = mat('Seed', '#ffe9b2', rough=0.6)
m_stem_wood = mat('Twig', '#7a5230', rough=0.8)

m_acorn = mat('Acorn', '#cf9455', rough=0.45, coat=0.25)
m_acorn_cap = mat('AcornCap', '#85562f', rough=0.75)

m_stone = mat('Stone', '#a8a29b', rough=0.88)
m_stone_d = mat('StoneDark', '#8a857f', rough=0.88)
m_moss = mat('Moss', '#78a866', rough=0.9)
m_moss_l = mat('MossLight', '#93c17b', rough=0.9)
m_wood = mat('Wood', '#986a46', rough=0.82)
m_wood_d = mat('WoodDark', '#6d4a30', rough=0.82)
m_wood_cut = mat('WoodCut', '#dcb483', rough=0.78)
m_wood_ring = mat('WoodRing', '#b8895b', rough=0.8)

m_cream = mat('Cream', '#f5ecd9', rough=0.7)
m_cap_red = mat('CapRed', '#e45760', rough=0.35, coat=0.4)
m_cap_dot = mat('CapDot', '#fff4e3', rough=0.6)

m_petal_pink = mat('PetalPink', '#f7a6c2', rough=0.7)
m_petal_cream = mat('PetalCream', '#fff2d5', rough=0.7)
m_petal_lilac = mat('PetalLilac', '#c9b4f0', rough=0.7)
m_pollen = mat('Pollen', '#f6c944', rough=0.55)

m_wisp = mat('Wisp', '#9b7bd4', rough=0.35, coat=0.3, emit=0.18)
m_wisp_d = mat('WispDark', '#7458ad', rough=0.45, emit=0.1)
m_wisp_cheek = mat('WispCheek', '#ff9fc4', rough=0.8)

m_metal = mat('LanternMetal', '#5d554b', rough=0.45, metal=0.55)
m_glass = mat('GlassWarm', '#ffd77e', rough=0.2, emit=3.2)


# ------------------------------------------------------------------ SnakeHead
def build_snake_head():
    # testa e muso
    sphere(m_skin_head, (0, 0, 0), 0.5, scale=(0.96, 1.04, 0.80), seg=32, rings=20)
    sphere(m_skin_head, (0, -0.27, -0.09), 0.37, scale=(1.0, 0.86, 0.72), seg=28, rings=18)

    # occhi grandi e lucidi
    for sx in (-1, 1):
        sphere(m_eye_white, (sx * 0.20, -0.405, 0.175), 0.142, scale=(0.98, 0.92, 1.08), seg=24, rings=16)
        sphere(m_eye_pupil, (sx * 0.205, -0.522, 0.168), 0.083, scale=(1.0, 0.86, 1.05), seg=20, rings=12)
        sphere(m_shine, (sx * 0.205 - 0.025, -0.585, 0.212), 0.027, seg=10, rings=8)
        sphere(m_shine, (sx * 0.205 + 0.028, -0.578, 0.135), 0.014, seg=8, rings=6)

    # guance
    for sx in (-1, 1):
        sphere(m_cheek, (sx * 0.355, -0.235, -0.075), 0.105, scale=(0.82, 0.4, 0.68), rot=(0, 0, sx * 0.25), seg=16, rings=10)

    # narici e bocca
    for sx in (-1, 1):
        sphere(m_eye_pupil, (sx * 0.068, -0.588, 0.0), 0.019, seg=8, rings=6)
    sphere(m_eye_pupil, (0, -0.612, -0.145), 0.03, scale=(1.4, 0.5, 0.5), seg=10, rings=6)
    for sx in (-1, 1):
        sphere(m_eye_pupil, (sx * 0.085, -0.60, -0.135), 0.023, scale=(1.2, 0.5, 0.5), seg=10, rings=6)
    # linguetta a forchetta, appena visibile
    sphere(m_tongue, (0, -0.60, -0.20), 0.052, scale=(0.55, 0.85, 0.36), seg=12, rings=8)
    for sx in (-1, 1):
        sphere(m_tongue, (sx * 0.028, -0.635, -0.215), 0.026, scale=(0.55, 0.95, 0.3), rot=(0, 0, sx * 0.35), seg=8, rings=6)

    # germoglio sulla testa
    cyl(m_sprout, (0, -0.02, 0.53), 0.022, 0.16, rot=(0.15, 0, 0), verts=10)
    sphere(m_sprout, (-0.105, -0.045, 0.60), 0.115, scale=(0.95, 0.44, 0.2), rot=(0.1, 0.35, 0.35), seg=14, rings=8)
    sphere(m_sprout_l, (0.105, -0.045, 0.60), 0.115, scale=(0.95, 0.44, 0.2), rot=(0.1, -0.35, -0.35), seg=14, rings=8)

    return finish('SnakeHead')


# ------------------------------------------------------------------ fruits
def build_strawberry():
    # corpo a goccia: sfera + punta inferiore
    sphere(m_berry, (0, 0, 0.255), 0.235, scale=(0.92, 0.92, 1.02), seg=26, rings=18)
    cone(m_berry, (0, 0, 0.115), 0.205, 0.03, 0.20, verts=22, smooth=True, scale=(1, 1, 1))
    cone(m_berry_dark, (0, 0, 0.07), 0.085, 0.008, 0.075, verts=16)
    # semini
    seeds = [
        (0, -0.218, 0.21), (-0.13, -0.185, 0.29), (0.13, -0.185, 0.29),
        (-0.185, -0.125, 0.16), (0.185, -0.125, 0.16),
        (-0.10, -0.145, 0.38), (0.10, -0.145, 0.38), (0, -0.10, 0.44),
        (-0.20, -0.02, 0.27), (0.20, -0.02, 0.27),
        (-0.12, 0.17, 0.28), (0.13, 0.16, 0.24), (0, 0.21, 0.19),
    ]
    for p in seeds:
        sphere(m_seed, p, 0.017, scale=(0.75, 0.5, 1.25), seg=8, rings=6)
    # calice
    for i in range(5):
        a = i / 5 * TAU + 0.2
        sphere(m_leaf, (math.cos(a) * 0.135, math.sin(a) * 0.135, 0.405), 0.115,
               scale=(0.95, 0.46, 0.22), rot=(0.12, 0.25 * math.cos(a), a), seg=12, rings=8)
    cyl(m_stem, (0, 0, 0.455), 0.02, 0.11, verts=8)
    return finish('Strawberry')


def build_apple():
    sphere(m_apple, (0, 0, 0.245), 0.25, scale=(1.0, 1.0, 0.92), seg=28, rings=18)
    # lobo superiore e fossetta
    sphere(m_apple_l, (0, 0, 0.31), 0.185, scale=(0.95, 0.95, 0.62), seg=22, rings=12)
    sphere(m_apple, (0, 0, 0.435), 0.085, scale=(1.0, 1.0, 0.32), seg=14, rings=8)
    sphere(m_apple_l, (-0.10, -0.155, 0.33), 0.085, scale=(0.55, 0.45, 0.62), rot=(0.3, 0.2, 0.4), seg=14, rings=8)
    cyl(m_stem_wood, (0.01, 0, 0.505), 0.024, 0.16, rot=(0.12, 0.1, 0), verts=10)
    sphere(m_leaf, (0.12, -0.01, 0.525), 0.115, scale=(0.95, 0.44, 0.22), rot=(0.15, -0.3, 0.5), seg=14, rings=8)
    sphere(m_leaf_l, (0.135, -0.02, 0.53), 0.075, scale=(0.8, 0.4, 0.18), rot=(0.15, -0.3, 0.5), seg=12, rings=6)
    return finish('Apple')


def build_acorn():
    sphere(m_acorn, (0, 0, 0.21), 0.225, scale=(0.93, 0.93, 1.03), seg=24, rings=16)
    cone(m_acorn, (0, 0, 0.085), 0.14, 0.035, 0.11, verts=18)
    # cappuccio
    sphere(m_acorn_cap, (0, 0, 0.355), 0.245, scale=(1.0, 1.0, 0.55), seg=24, rings=12)
    torus(m_acorn_cap, (0, 0, 0.335), 0.232, 0.028, major_seg=24, minor_seg=8)
    cyl(m_acorn_cap, (0.015, 0, 0.51), 0.03, 0.11, rot=(0.18, 0.12, 0), verts=10)
    for i in range(8):
        a = i / 8 * TAU
        sphere(m_acorn_cap, (math.cos(a) * 0.16, math.sin(a) * 0.16, 0.41), 0.018, scale=(1, 1, 0.7), seg=6, rings=4)
    return finish('Acorn')


def build_honey_drop():
    sphere(m_honey, (0, 0, 0.25), 0.235, scale=(0.94, 0.94, 1.0), seg=26, rings=16)
    cone(m_honey, (0, 0, 0.50), 0.205, 0.008, 0.31, verts=22)
    sphere(m_honey_l, (-0.085, -0.165, 0.30), 0.075, scale=(0.6, 0.45, 0.85), rot=(0.25, 0.2, 0.3), seg=12, rings=8)
    sphere(m_honey_l, (0.10, -0.15, 0.20), 0.032, scale=(0.7, 0.5, 0.8), seg=8, rings=6)
    torus(m_honey, (0, 0, 0.04), 0.16, 0.018, major_seg=20, minor_seg=6)
    return finish('HoneyDrop')


# ------------------------------------------------------------------ obstacles
def build_rock():
    ico(m_stone, (0, 0, 0.24), 0.42, scale=(1.06, 0.95, 0.64), rot=(0.1, 0.2, 0.35), sub=1)
    ico(m_stone_d, (0.27, 0.12, 0.17), 0.21, scale=(1.0, 0.9, 0.72), rot=(0.3, 0, 0.8), sub=1)
    ico(m_stone, (-0.29, -0.10, 0.14), 0.18, scale=(1.0, 0.85, 0.7), rot=(0, 0.4, 0.2), sub=1)
    # muschio sul dorso
    sphere(m_moss, (-0.06, -0.03, 0.455), 0.32, scale=(1.05, 0.9, 0.26), rot=(0, 0, 0.3), seg=18, rings=10)
    sphere(m_moss_l, (-0.18, 0.08, 0.49), 0.15, scale=(1.0, 0.85, 0.24), seg=14, rings=8)
    return finish('Rock')


def build_stump():
    cyl(m_wood, (0, 0, 0.21), 0.36, 0.42, verts=22, smooth=True)
    cyl(m_wood_d, (0, 0, 0.06), 0.40, 0.12, verts=22, smooth=True)
    cyl(m_wood_cut, (0, 0, 0.425), 0.33, 0.03, verts=22, smooth=True)
    for r in (0.22, 0.13, 0.05):
        torus(m_wood_ring, (0, 0, 0.442), r, 0.011, major_seg=22, minor_seg=5)
    # radici
    for i in range(5):
        a = i / 5 * TAU + 0.25
        sphere(m_wood_d, (math.cos(a) * 0.40, math.sin(a) * 0.40, 0.07), 0.16,
               scale=(1.15, 0.5, 0.45), rot=(0, 0.1, a), seg=12, rings=8)
    # muschio laterale e fungo mini
    sphere(m_moss, (-0.27, 0.16, 0.30), 0.17, scale=(0.65, 0.9, 0.55), rot=(0, 0, 0.4), seg=14, rings=8)
    sphere(m_moss_l, (-0.32, 0.1, 0.36), 0.085, scale=(0.7, 0.9, 0.4), seg=10, rings=6)
    return finish('Stump')


# ------------------------------------------------------------------ props
def build_mushroom():
    cyl(m_cream, (0, 0, 0.12), 0.075, 0.24, verts=14, smooth=True, scale=(0.92, 0.92, 1.0))
    sphere(m_cream, (0, 0, 0.225), 0.15, scale=(1, 1, 0.25), seg=16, rings=8)
    sphere(m_cap_red, (0, 0, 0.265), 0.215, scale=(1.0, 1.0, 0.62), seg=22, rings=12)
    for x, y, z, r in [(-0.11, -0.125, 0.315, 0.04), (0.12, -0.10, 0.30, 0.032), (0.0, -0.17, 0.27, 0.027),
                       (0.05, 0.155, 0.32, 0.042), (-0.135, 0.075, 0.31, 0.034), (0.16, 0.05, 0.26, 0.026)]:
        sphere(m_cap_dot, (x, y, z), r, scale=(1, 1, 0.55), seg=10, rings=6)
    return finish('Mushroom')


def build_flower(name, petal_mat, center_mat):
    cyl(m_stem, (0, 0, 0.16), 0.018, 0.32, verts=8)
    for sx, sz in ((-1, 0.2), (1, 0.26)):
        sphere(m_leaf, (sx * 0.085, 0, sz), 0.095, scale=(0.9, 0.38, 0.18), rot=(0.15, sx * 0.45, 0.3 * sx), seg=12, rings=6)
    for i in range(5):
        a = i / 5 * TAU + 0.3
        sphere(petal_mat, (math.cos(a) * 0.085, math.sin(a) * 0.085, 0.325), 0.085,
               scale=(1.05, 0.62, 0.2), rot=(0.15 * math.sin(a), -0.15 * math.cos(a), a), seg=14, rings=8)
    sphere(center_mat, (0, 0, 0.35), 0.062, scale=(1, 1, 0.62), seg=12, rings=8)
    return finish(name)


def build_grass_tuft():
    blades = [(-0.09, 0.02, 0.10, 0.075, 0.30, 0.25, -0.2),
              (0.0, -0.02, 0.11, 0.085, 0.36, 0.05, 0.05),
              (0.10, 0.03, 0.09, 0.07, 0.28, -0.3, 0.2),
              (0.03, 0.08, 0.08, 0.06, 0.24, 0.1, 0.45),
              (-0.06, -0.07, 0.075, 0.06, 0.22, 0.35, -0.35)]
    for i, (x, y, z, r, h, rx, ry) in enumerate(blades):
        m = m_leaf if i % 2 else m_leaf_l
        cone(m, (x, y, z), r, 0.006, h, rot=(rx, ry, 0), verts=8, smooth=True)
    return finish('GrassTuft')


def build_bush():
    sphere(m_leaf_d, (0, 0, 0.36), 0.42, scale=(1.08, 0.95, 0.9), seg=20, rings=12)
    sphere(m_leaf, (-0.33, 0.06, 0.3), 0.32, scale=(1, 0.95, 0.9), seg=18, rings=10)
    sphere(m_leaf_l, (0.32, -0.02, 0.31), 0.34, scale=(1, 0.95, 0.88), seg=18, rings=10)
    sphere(m_leaf, (0.08, 0.25, 0.44), 0.34, scale=(1.04, 0.92, 0.86), seg=18, rings=10)
    sphere(m_leaf_l, (-0.12, -0.18, 0.5), 0.27, scale=(1.0, 0.9, 0.82), seg=16, rings=10)
    for x, y, z in [(-0.26, -0.26, 0.55), (0.24, 0.22, 0.6), (0.36, -0.2, 0.42), (-0.08, 0.33, 0.64)]:
        sphere(m_berry, (x, y, z), 0.055, seg=10, rings=8)
    return finish('Bush')


def build_tree():
    cyl(m_wood, (0, 0, 0.42), 0.16, 0.86, verts=14, smooth=True)
    cyl(m_wood_d, (0, 0, 0.08), 0.24, 0.16, verts=14, smooth=True)
    sphere(m_wood, (0, 0, 0.52), 0.185, scale=(1, 1, 0.55), seg=14, rings=8)
    sphere(m_leaf_d, (0, 0, 1.18), 0.64, scale=(1.0, 0.96, 0.88), seg=24, rings=14)
    sphere(m_leaf, (-0.42, 0.10, 1.04), 0.46, scale=(1.0, 0.95, 0.86), seg=20, rings=12)
    sphere(m_leaf, (0.44, -0.05, 1.06), 0.48, scale=(1.0, 0.92, 0.84), seg=20, rings=12)
    sphere(m_leaf_l, (0.04, -0.06, 1.55), 0.44, scale=(1.02, 0.95, 0.82), seg=20, rings=12)
    sphere(m_leaf_l, (-0.18, -0.28, 1.28), 0.34, scale=(1.0, 0.8, 0.82), seg=16, rings=10)
    for x, y, z in [(-0.45, -0.28, 1.35), (0.5, -0.2, 1.30), (0.12, -0.5, 1.08), (-0.15, 0.2, 1.72)]:
        sphere(m_berry, (x, y, z), 0.07, seg=10, rings=8)
    return finish('Tree')


def build_lantern():
    cyl(m_stone_d, (0, 0, 0.07), 0.19, 0.14, verts=12, smooth=False)
    cyl(m_wood, (0, 0, 0.7), 0.055, 1.16, verts=12, smooth=True)
    sphere(m_wood_d, (0, 0, 0.22), 0.11, scale=(1, 1, 0.5), seg=12, rings=8)
    box(m_wood, (0.15, 0, 1.22), (0.40, 0.07, 0.07), bevel=0.02)
    # lanterna appesa
    cyl(m_metal, (0.31, 0, 1.19), 0.02, 0.10, verts=8)
    cyl(m_metal, (0.31, 0, 1.13), 0.15, 0.035, verts=14, smooth=True)
    sphere(m_glass, (0.31, 0, 1.0), 0.15, scale=(0.9, 0.9, 1.0), seg=18, rings=12)
    cyl(m_metal, (0.31, 0, 0.865), 0.13, 0.035, verts=14, smooth=True)
    for i in range(4):
        a = i / 4 * TAU + 0.4
        cyl(m_metal, (0.31 + math.cos(a) * 0.14, math.sin(a) * 0.14, 1.0), 0.012, 0.27, verts=6)
    cone(m_metal, (0.31, 0, 1.175), 0.15, 0.03, 0.09, verts=14)
    cone(m_wood_d, (0, 0, 1.35), 0.09, 0.01, 0.16, verts=10)
    return finish('Lantern')


def build_chaser():
    # spiritello viola: corpo a goccia, codina e occhi cattivi
    sphere(m_wisp, (0, 0, 0.48), 0.33, scale=(1.0, 0.96, 0.98), seg=22, rings=14)
    sphere(m_wisp, (0, 0.06, 0.24), 0.25, scale=(0.9, 0.85, 0.95), seg=18, rings=12)
    sphere(m_wisp_d, (0, 0.12, 0.08), 0.16, scale=(0.85, 0.8, 0.75), seg=16, rings=10)
    sphere(m_wisp_d, (0.04, 0.2, -0.02), 0.085, scale=(0.8, 0.8, 0.9), seg=12, rings=8)
    # corna
    for sx, r in ((-1, 0.28), (1, -0.28)):
        cone(m_wisp_d, (sx * 0.2, -0.04, 0.8), 0.085, 0.008, 0.25, rot=(0.1, r, 0), verts=10)
    # occhi
    for sx in (-1, 1):
        sphere(m_eye_white, (sx * 0.135, -0.262, 0.54), 0.095, scale=(1, 0.72, 1.08), seg=16, rings=10)
        sphere(m_eye_pupil, (sx * 0.128, -0.335, 0.53), 0.048, scale=(1, 0.8, 1.1), seg=12, rings=8)
        sphere(m_shine, (sx * 0.128 - 0.016, -0.372, 0.556), 0.017, seg=8, rings=6)
        # sopracciglia aggressive
        sphere(m_wisp_d, (sx * 0.135, -0.325, 0.645), 0.065, scale=(1.3, 0.42, 0.3), rot=(0.15, 0, sx * 0.55), seg=10, rings=6)
        sphere(m_wisp_cheek, (sx * 0.245, -0.205, 0.44), 0.07, scale=(0.8, 0.4, 0.62), seg=10, rings=6)
    # bocca piccola
    sphere(m_eye_pupil, (0, -0.33, 0.40), 0.035, scale=(1.5, 0.5, 0.7), seg=10, rings=6)
    return finish('Chaser')


# ------------------------------------------------------------------ run
def main():
    builders = [
        build_snake_head, build_strawberry, build_apple, build_acorn, build_honey_drop,
        build_rock, build_stump, build_mushroom,
        lambda: build_flower('FlowerPink', m_petal_pink, m_pollen),
        lambda: build_flower('FlowerCream', m_petal_cream, m_pollen),
        lambda: build_flower('FlowerLilac', m_petal_lilac, m_pollen),
        build_grass_tuft, build_bush, build_tree, build_lantern, build_chaser,
    ]
    for build in builders:
        build()

    tris = 0
    names = []
    for obj in bpy.data.objects:
        if obj.type == 'MESH':
            tris += sum(len(p.vertices) - 2 for p in obj.data.polygons)
            names.append(obj.name)

    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(
        filepath=OUT, export_format='GLB', use_selection=True,
        export_yup=True, export_apply=True, export_texcoords=False, export_normals=True,
    )
    print('GARDEN KIT:', len(names), 'nodi,', tris, 'triangoli,', os.path.getsize(OUT) // 1024, 'KB')
    print('  nodi:', ', '.join(sorted(names)))


main()
