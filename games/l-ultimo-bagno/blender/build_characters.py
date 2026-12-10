"""Blender 5.3 procedural 3D character & animal kit for L'ULTIMO BAGNO.

Generates modular, sculpted art-house low-poly GLB parts for characters and
animals. Materials use semantic names (`mat_skin`, `mat_top`, `mat_shirt`,
`mat_accent`, `mat_pants`, `mat_shoes`, `mat_dark`) so Three.js can tint each
instance to match Arturo, Gino, Shepherd, Bride, Groom, Director, etc., while
keeping the full procedural animation rig (walk, run, shiver, cry, lip-sync).

Usage:
  blender -b --factory-startup --python blender/build_characters.py -- public/assets/models
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Vector


def out_dir():
    if "--" in sys.argv:
        return sys.argv[sys.argv.index("--") + 1]
    return "public/assets/models"


_mats = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24
    _mats.clear()


def G(x, y, z):
    """Map Three.js Y-up (x, y, z) -> Blender Z-up (x, -z, y)."""
    return (x, -z, y)


def hexrgb(h, a=1.0):
    h = h.lstrip("#")
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return tuple(lin(int(h[i : i + 2], 16) / 255.0) for i in (0, 2, 4)) + (a,)


def mat(name, color="#cccccc", rough=0.82, metal=0.05):
    if name in _mats:
        return _mats[name]
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes["Principled BSDF"]
    b.inputs["Base Color"].default_value = hexrgb(color) if isinstance(color, str) else color
    b.inputs["Roughness"].default_value = rough
    b.inputs["Metallic"].default_value = metal
    _mats[name] = m
    return m


def make_mesh(name, bm, material=None, loc=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1), smooth=True):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        for p in me.polygons:
            p.use_smooth = True
    obj = bpy.data.objects.new(name, me)
    bpy.context.collection.objects.link(obj)
    obj.location = G(*loc)
    obj.rotation_euler = Euler((rot[0], -rot[2], rot[1]), "XYZ")
    obj.scale = (scale[0], scale[2], scale[1])
    if material:
        obj.data.materials.append(material)
    return obj


def bm_sphere(rx=1.0, ry=1.0, rz=1.0, segs=16, rings=10):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=segs, v_segments=rings, radius=1.0)
    bmesh.ops.scale(bm, vec=(rx, rz, ry), verts=bm.verts)
    return bm


def bm_box(wx, hy, dz, bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(wx, dz, hy), verts=bm.verts)
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=2, affect="EDGES")
    return bm


def bm_cyl(r_top, r_bot, height, segs=14):
    bm = bmesh.new()
    bmesh.ops.create_cone(
        bm,
        cap_ends=True,
        cap_tris=False,
        segments=segs,
        radius1=r_bot,
        radius2=r_top,
        depth=height,
    )
    return bm


def bm_loft(rings_data, segs=14, cap_bottom=True, cap_top=True):
    """Loft a sculpted cross-section from list of (y, rx, rz, z_offset) in Three.js Y-up."""
    bm = bmesh.new()
    rings = []
    for y, rx, rz, zoff in rings_data:
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            x = math.cos(a) * rx
            z = math.sin(a) * rz + zoff
            ring.append(bm.verts.new(G(x, y, z)))
        rings.append(ring)
    for i in range(len(rings) - 1):
        r1, r2 = rings[i], rings[i + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r1[s], r1[ns], r2[ns], r2[s]))
    if cap_bottom:
        bm.faces.new(list(reversed(rings[0])))
    if cap_top:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def tri_count():
    n = 0
    for o in bpy.context.scene.objects:
        if o.type != "MESH":
            continue
        for p in o.data.polygons:
            n += max(1, len(p.vertices) - 2)
    return n


def export_glb(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path,
        export_format="GLB",
        export_extras=True,
        export_yup=True,
        export_apply=True,
        export_animations=False,
        export_skins=False,
        export_cameras=False,
        export_lights=False,
    )
    print(f"[blender-char] exported {os.path.basename(path)} ({os.path.getsize(path)} B, {tri_count()} tris)")


# ---------------------------------------------------------------------------
# 1. Sculpted Stylized Human Head (centered at 0,0,0, ~0.23 radius)
# ---------------------------------------------------------------------------
def build_char_head(target):
    reset()
    skin = mat("mat_skin", "#d4a37d", rough=0.85, metal=0.0)

    # Sculpted cranium + tapered jaw/chin (faces +Z in Three.js)
    # Kept cleanly inside the hair/hat shell to prevent any scalp z-fighting
    bm = bm_loft(
        [
            (-0.215, 0.082, 0.092, 0.028),  # chin tip
            (-0.145, 0.142, 0.155, 0.024),  # lower jaw
            (-0.055, 0.185, 0.202, 0.014),  # cheeks
            (0.03, 0.202, 0.210, 0.0),      # brow / temples
            (0.115, 0.184, 0.192, -0.008),  # forehead (cleanly inside hair/hats)
            (0.185, 0.138, 0.145, -0.012),  # upper crown
            (0.212, 0.062, 0.066, -0.01),   # crown top
        ],
        segs=16,
    )
    make_mesh("head_sculpt", bm, skin, smooth=True)

    # Sculpted ears
    for s in (-1, 1):
        make_mesh(
            f"ear_{s}",
            bm_sphere(0.032, 0.055, 0.042, 8, 6),
            skin,
            loc=(s * 0.215, 0.01, -0.01),
            rot=(0, s * 0.22, 0),
            smooth=True,
        )

    # Sculpted nose bridge (replaces raw cone)
    nose_bm = bm_loft(
        [
            (-0.035, 0.028, 0.032, 0.0),
            (-0.01, 0.022, 0.036, 0.008),
            (0.04, 0.015, 0.018, -0.005),
        ],
        segs=8,
    )
    make_mesh("nose_sculpt", nose_bm, skin, loc=(0, 0.015, 0.215), smooth=True)

    export_glb(target)


# ---------------------------------------------------------------------------
# 1b. Sculpted Hair Models (anatomical hairline: high forehead, clear eyes!)
# ---------------------------------------------------------------------------
def _bm_sculpted_hair(back_drop=-0.08, crown_lift=0.238, segs=20, rings=7):
    """Build a contoured hair shell whose front hairline stays high above the
    eyebrows (y >= 0.135 at +Z) while wrapping cleanly around temples & nape."""
    bm = bmesh.new()
    # Profile of head outer radius + ~0.018 hair thickness
    ring_verts = []
    for r_idx in range(rings):
        t = r_idx / (rings - 1)  # 0 = hairline bottom edge, 1 = near top crown
        ring = []
        for s in range(segs):
            a = 2.0 * math.pi * s / segs
            cx, cz = math.cos(a), math.sin(a)  # cz = +1 is front (+Z), -1 is back (-Z)
            # Anatomical hairline height at t = 0:
            # Front (+Z): y = 0.138 (well above brows at 0.082 & eyes at 0.030)
            # Sides (X):  y = 0.045 (just above ears)
            # Back (-Z):  y = back_drop (-0.08 nape)
            front_w = max(0.0, cz)
            back_w = max(0.0, -cz)
            y_bot = 0.045 + front_w * 0.095 + back_w * (back_drop - 0.045)
            # Subtle natural side-part wave on the forehead
            if cz > 0.3:
                y_bot += 0.014 * math.sin(cx * 3.0 + 0.6) * front_w

            y = y_bot + (crown_lift - y_bot) * (t ** 0.82)
            # Radial envelope matching char_head.glb + hair volume (~0.022)
            # Smooth dome curve peaking around y = 0.04..0.11 and closing at crown_lift
            u = max(-1.0, min(1.0, (y - 0.03) / (crown_lift - 0.03)))
            rad_factor = math.sqrt(max(0.02, 1.0 - max(0.0, u) ** 2.1))
            if y < 0.03:
                # Taper gently toward nape below ear level
                rad_factor *= max(0.72, 1.0 + (y - 0.03) * 1.4)

            rx = 0.222 * rad_factor
            rz = 0.228 * rad_factor
            # Slightly fuller volume at top/back, sleeker at front hairline
            z_shift = -0.012 - (1.0 - t) * 0.004
            x = cx * rx
            z = cz * rz + z_shift
            ring.append(bm.verts.new(G(x, y, z)))
        ring_verts.append(ring)

    for r_idx in range(rings - 1):
        r1, r2 = ring_verts[r_idx], ring_verts[r_idx + 1]
        for s in range(segs):
            ns = (s + 1) % segs
            bm.faces.new((r1[s], r1[ns], r2[ns], r2[s]))

    # Cap top crown cleanly
    top_center = bm.verts.new(G(0.0, crown_lift + 0.008, -0.012))
    top_ring = ring_verts[-1]
    for s in range(segs):
        ns = (s + 1) % segs
        bm.faces.new((top_ring[s], top_ring[ns], top_center))

    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def build_hair_short(target):
    reset()
    hair = mat("mat_hair", "#2b2420", rough=0.92, metal=0.0)
    make_mesh("hair_cap", _bm_sculpted_hair(back_drop=-0.075, crown_lift=0.242), hair, smooth=True)
    # Subtle sculpted sideburns just in front of ears (never near eyes)
    for s in (-1, 1):
        make_mesh(
            f"sideburn_{s}",
            bm_box(0.028, 0.075, 0.042, bevel=0.008),
            hair,
            loc=(s * 0.205, 0.025, 0.055),
            smooth=True,
        )
    export_glb(target)


def build_hair_bun(target):
    reset()
    hair = mat("mat_hair", "#2e2620", rough=0.90, metal=0.0)
    make_mesh("hair_cap", _bm_sculpted_hair(back_drop=-0.055, crown_lift=0.238), hair, smooth=True)
    make_mesh("hair_bun", bm_sphere(0.088, 0.082, 0.088, 12, 8), hair, loc=(0, 0.115, -0.235), smooth=True)
    export_glb(target)


def build_hair_long(target):
    reset()
    hair = mat("mat_hair", "#3a2e25", rough=0.92, metal=0.0)
    make_mesh("hair_cap", _bm_sculpted_hair(back_drop=-0.11, crown_lift=0.240), hair, smooth=True)
    # Flowing sculpted back hair volume behind shoulders/ears (clear of face)
    make_mesh("hair_back", bm_sphere(0.185, 0.22, 0.115, 12, 8), hair, loc=(0, -0.10, -0.155), smooth=True)
    for s in (-1, 1):
        make_mesh(
            f"hair_lock_{s}",
            bm_sphere(0.055, 0.18, 0.065, 8, 6),
            hair,
            loc=(s * 0.175, -0.075, -0.065),
            smooth=True,
        )
    export_glb(target)


# ---------------------------------------------------------------------------
# 2. Tailored Jacket Torso (y=0 at pelvis -> y=0.62 at neck)
# ---------------------------------------------------------------------------
def build_char_torso_jacket(target):
    reset()
    top = mat("mat_top", "#6c5541", rough=0.84, metal=0.0)
    shirt = mat("mat_shirt", "#e8dfcd", rough=0.88, metal=0.0)
    accent = mat("mat_accent", "#7b312b", rough=0.76, metal=0.05)
    dark = mat("mat_dark", "#1e1e20", rough=0.65, metal=0.2)

    # Sculpted jacket torso with tailored waist and broad shoulders
    torso_bm = bm_loft(
        [
            (-0.04, 0.225, 0.145, 0.0),
            (0.12, 0.205, 0.135, 0.0),
            (0.32, 0.23, 0.148, 0.0),
            (0.50, 0.265, 0.155, 0.0),
            (0.60, 0.245, 0.14, 0.0),
            (0.63, 0.12, 0.10, 0.0),
        ],
        segs=16,
    )
    make_mesh("jacket_body", torso_bm, top, smooth=True)

    # Crisp shirt V-front
    make_mesh("shirt_v", bm_box(0.14, 0.26, 0.05, bevel=0.01), shirt, loc=(0, 0.48, 0.128))

    # Sculpted jacket lapels
    for s in (-1, 1):
        make_mesh(
            f"lapel_{s}",
            bm_box(0.068, 0.26, 0.035, bevel=0.008),
            top,
            loc=(s * 0.088, 0.46, 0.142),
            rot=(0, -s * 0.18, s * 0.16),
            smooth=False,
        )
    # Collar wrap around neck
    make_mesh("collar", bm_cyl(0.115, 0.135, 0.085, 14), top, loc=(0, 0.615, -0.01), smooth=True)

    # Subtle buttons & chest pocket hankie
    for by in (0.15, 0.26):
        make_mesh(f"btn_{by}", bm_sphere(0.015, 0.015, 0.01, 6, 4), dark, loc=(0.015, by, 0.152))
    make_mesh("pocket_accent", bm_box(0.055, 0.025, 0.018, bevel=0.004), accent, loc=(0.125, 0.42, 0.152))

    export_glb(target)


# ---------------------------------------------------------------------------
# 3. Long Beckettian Trenchcoat / Overcoat Torso (for Gino, Shepherd)
# ---------------------------------------------------------------------------
def build_char_torso_coat(target):
    reset()
    top = mat("mat_top", "#5d6064", rough=0.88, metal=0.0)
    shirt = mat("mat_shirt", "#d8d0c0", rough=0.88, metal=0.0)
    accent = mat("mat_accent", "#35383c", rough=0.78, metal=0.1)

    # Sculpted trenchcoat flaring down below pelvis
    coat_bm = bm_loft(
        [
            (-0.34, 0.275, 0.185, -0.01),  # flared hem
            (-0.12, 0.235, 0.158, 0.0),    # hips
            (0.12, 0.205, 0.138, 0.0),     # belted waist
            (0.34, 0.232, 0.148, 0.0),     # chest
            (0.54, 0.258, 0.152, 0.0),     # shoulders
            (0.62, 0.125, 0.105, 0.0),     # neck base
        ],
        segs=16,
    )
    make_mesh("coat_body", coat_bm, top, smooth=True)

    # Belt around waist
    belt_bm = bm_loft(
        [
            (0.09, 0.214, 0.146, 0.0),
            (0.15, 0.214, 0.146, 0.0),
        ],
        segs=16,
    )
    make_mesh("coat_belt", belt_bm, accent, smooth=True)
    make_mesh("belt_buckle", bm_box(0.055, 0.065, 0.025, bevel=0.005), accent, loc=(0, 0.12, 0.152))

    # Upturned Beckettian collar + scarf/shirt peek
    make_mesh("coat_collar", bm_cyl(0.135, 0.145, 0.11, 14), accent, loc=(0, 0.62, -0.012), smooth=True)
    make_mesh("shirt_peek", bm_box(0.11, 0.18, 0.04, bevel=0.008), shirt, loc=(0, 0.51, 0.13))

    # Wide lapels
    for s in (-1, 1):
        make_mesh(
            f"coat_lapel_{s}",
            bm_box(0.075, 0.28, 0.036, bevel=0.008),
            top,
            loc=(s * 0.088, 0.45, 0.145),
            rot=(0, -s * 0.16, s * 0.15),
            smooth=False,
        )

    export_glb(target)


# ---------------------------------------------------------------------------
# 4. Bridal / Flowing Dress Torso (for Bride)
# ---------------------------------------------------------------------------
def build_char_torso_dress(target):
    reset()
    top = mat("mat_top", "#f0e9dc", rough=0.84, metal=0.0)
    accent = mat("mat_accent", "#e6ddcd", rough=0.78, metal=0.05)

    dress_bm = bm_loft(
        [
            (-0.62, 0.36, 0.32, 0.0),   # floor-sweeping bell skirt
            (-0.32, 0.28, 0.24, 0.0),
            (-0.04, 0.19, 0.16, 0.0),   # waist
            (0.16, 0.155, 0.125, 0.0),  # narrow bodice waist
            (0.42, 0.195, 0.14, 0.0),   # bust
            (0.56, 0.21, 0.13, 0.0),    # shoulders
            (0.61, 0.10, 0.09, 0.0),
        ],
        segs=18,
    )
    make_mesh("dress_body", dress_bm, top, smooth=True)
    sash_bm = bm_loft([(0.12, 0.165, 0.135, 0.0), (0.19, 0.165, 0.135, 0.0)], segs=18)
    make_mesh("dress_sash", sash_bm, accent, smooth=True)

    export_glb(target)


# ---------------------------------------------------------------------------
# 5. Sculpted Hats: Fedora (brim), Flat Cap (cap), Director Beret (beret)
# ---------------------------------------------------------------------------
def build_hat_fedora(target):
    reset()
    accent = mat("mat_accent", "#35383c", rough=0.88, metal=0.0)
    band = mat("mat_dark", "#1a1b1e", rough=0.75, metal=0.05)

    # Curved fedora brim
    brim_bm = bm_loft(
        [
            (0.195, 0.345, 0.375, 0.01),
            (0.215, 0.34, 0.37, 0.01),
            (0.222, 0.222, 0.24, 0.0),
        ],
        segs=18,
    )
    make_mesh("fedora_brim", brim_bm, accent, smooth=True)
    # Ribbon band
    make_mesh("fedora_band", bm_cyl(0.222, 0.228, 0.045, 16), band, loc=(0, 0.245, 0), smooth=True)
    # Tapered pinched crown
    crown_bm = bm_loft(
        [
            (0.22, 0.226, 0.242, 0.0),
            (0.31, 0.195, 0.22, -0.005),
            (0.365, 0.148, 0.178, -0.008),
            (0.355, 0.065, 0.115, -0.008),  # center crease indent
        ],
        segs=16,
    )
    make_mesh("fedora_crown", crown_bm, accent, smooth=True)
    export_glb(target)


def build_hat_cap(target):
    reset()
    accent = mat("mat_accent", "#343a3f", rough=0.88, metal=0.0)
    crown_bm = bm_loft(
        [
            (0.17, 0.218, 0.23, 0.0),
            (0.23, 0.228, 0.245, 0.01),
            (0.275, 0.165, 0.19, 0.005),
            (0.295, 0.06, 0.07, 0.0),
        ],
        segs=16,
    )
    make_mesh("cap_crown", crown_bm, accent, smooth=True)
    make_mesh("cap_visor", bm_sphere(0.17, 0.024, 0.15, 12, 6), accent, loc=(0, 0.175, 0.18), rot=(0.12, 0, 0), smooth=True)
    export_glb(target)


def build_hat_beret(target):
    reset()
    accent = mat("mat_accent", "#20252b", rough=0.92, metal=0.0)
    beret_bm = bm_loft(
        [
            (0.17, 0.21, 0.22, 0.0),
            (0.215, 0.265, 0.275, 0.0),
            (0.255, 0.24, 0.25, 0.0),
            (0.275, 0.10, 0.10, 0.0),
        ],
        segs=16,
    )
    make_mesh("beret_body", beret_bm, accent, loc=(0.025, 0.0, -0.01), rot=(0, 0, -0.14), smooth=True)
    make_mesh("beret_stem", bm_cyl(0.012, 0.016, 0.04, 6), accent, loc=(0.045, 0.285, -0.01))
    export_glb(target)


# ---------------------------------------------------------------------------
# 6. Sculpted Leather Derby Shoe (centered at ankle y=0, extends to +Z)
# ---------------------------------------------------------------------------
def build_char_shoe(target):
    reset()
    shoes = mat("mat_shoes", "#1c1a18", rough=0.58, metal=0.08)
    sole = mat("mat_dark", "#101010", rough=0.85, metal=0.0)

    # Sculpted upper vamp + rounded toe
    make_mesh("shoe_upper", bm_sphere(0.068, 0.048, 0.135, 12, 8), shoes, loc=(0, -0.02, 0.065), smooth=True)
    make_mesh("shoe_ankle", bm_cyl(0.052, 0.062, 0.06, 10), shoes, loc=(0, 0.005, -0.01), smooth=True)
    # Sole + distinct heel
    make_mesh("shoe_sole", bm_box(0.135, 0.022, 0.27, bevel=0.008), sole, loc=(0, -0.062, 0.065))
    make_mesh("shoe_heel", bm_box(0.125, 0.032, 0.085, bevel=0.006), sole, loc=(0, -0.072, -0.025))
    export_glb(target)


# ---------------------------------------------------------------------------
# 7. Sculpted Woolly Italian Sheep (body + head, legs remain animated)
# ---------------------------------------------------------------------------
def build_sheep_body(target):
    reset()
    wool = mat("sheep_wool", "#dfd9cc", rough=0.96, metal=0.0)
    wool_hi = mat("sheep_wool_hi", "#ede8dc", rough=0.95, metal=0.0)
    face = mat("sheep_face", "#2a2723", rough=0.84, metal=0.0)
    eye = mat("sheep_eye", "#101012", rough=0.3, metal=0.1)

    # Fluffy sculpted fleece clusters
    make_mesh("wool_core", bm_sphere(0.28, 0.26, 0.42, 14, 10), wool, loc=(0, 0.47, 0.0), smooth=True)
    puffs = [
        ((0.15, 0.52, 0.16), 0.17, wool_hi),
        ((-0.16, 0.50, 0.12), 0.16, wool_hi),
        ((0.14, 0.50, -0.18), 0.17, wool),
        ((-0.14, 0.52, -0.16), 0.16, wool_hi),
        ((0.0, 0.60, 0.02), 0.19, wool_hi),
        ((0.0, 0.48, -0.34), 0.15, wool),
        ((0.0, 0.54, 0.28), 0.16, wool_hi),
    ]
    for idx, (pos, r, m) in enumerate(puffs):
        make_mesh(f"puff_{idx}", bm_sphere(r, r * 0.9, r * 1.05, 10, 8), m, loc=pos, smooth=True)

    # Sculpted dark head + droopy ears + eyes
    make_mesh("sheep_head", bm_sphere(0.11, 0.115, 0.155, 12, 8), face, loc=(0, 0.56, 0.46), rot=(0.18, 0, 0), smooth=True)
    make_mesh("wool_crown", bm_sphere(0.095, 0.07, 0.095, 8, 6), wool_hi, loc=(0, 0.65, 0.42), smooth=True)
    for s in (-1, 1):
        make_mesh(
            f"sheep_ear_{s}",
            bm_sphere(0.035, 0.065, 0.025, 8, 6),
            face,
            loc=(s * 0.125, 0.57, 0.42),
            rot=(0.1, 0, s * 0.85),
            smooth=True,
        )
        make_mesh(f"sheep_eye_{s}", bm_sphere(0.018, 0.018, 0.014, 6, 4), eye, loc=(s * 0.062, 0.585, 0.555))

    export_glb(target)


# ---------------------------------------------------------------------------
# 8. Sculpted Alley Dog Body (torso + chest + collar; head/legs/tail animated)
# ---------------------------------------------------------------------------
def build_dog_body(target):
    reset()
    fur = mat("dog_fur", "#564334", rough=0.88, metal=0.0)
    fur_light = mat("dog_chest", "#6e5846", rough=0.88, metal=0.0)
    collar = mat("dog_collar", "#8a3228", rough=0.65, metal=0.1)
    tag = mat("dog_tag", "#d4ae5e", rough=0.32, metal=0.85)

    # Sculpted canine torso
    make_mesh("dog_ribcage", bm_sphere(0.20, 0.21, 0.34, 14, 10), fur, loc=(0, 0.44, 0.02), smooth=True)
    make_mesh("dog_chest", bm_sphere(0.18, 0.19, 0.21, 12, 8), fur_light, loc=(0, 0.46, 0.25), smooth=True)
    make_mesh("dog_haunch", bm_sphere(0.175, 0.185, 0.20, 12, 8), fur, loc=(0, 0.43, -0.24), smooth=True)
    make_mesh("dog_neck", bm_cyl(0.11, 0.145, 0.18, 12), fur, loc=(0, 0.54, 0.34), rot=(0.42, 0, 0), smooth=True)
    # Leather collar + brass tag
    make_mesh("dog_collar", bm_cyl(0.128, 0.132, 0.045, 14), collar, loc=(0, 0.55, 0.35), rot=(0.42, 0, 0), smooth=True)
    make_mesh("dog_tag", bm_cyl(0.024, 0.024, 0.008, 10), tag, loc=(0, 0.47, 0.45), rot=(math.pi / 2, 0, 0))

    export_glb(target)


def main():
    dest = out_dir()
    os.makedirs(dest, exist_ok=True)
    builders = [
        ("char_head.glb", build_char_head),
        ("char_hair_short.glb", build_hair_short),
        ("char_hair_bun.glb", build_hair_bun),
        ("char_hair_long.glb", build_hair_long),
        ("char_torso_jacket.glb", build_char_torso_jacket),
        ("char_torso_coat.glb", build_char_torso_coat),
        ("char_torso_dress.glb", build_char_torso_dress),
        ("char_hat_fedora.glb", build_hat_fedora),
        ("char_hat_cap.glb", build_hat_cap),
        ("char_hat_beret.glb", build_hat_beret),
        ("char_shoe.glb", build_char_shoe),
        ("sheep_body.glb", build_sheep_body),
        ("dog_body.glb", build_dog_body),
    ]
    for filename, fn in builders:
        fn(os.path.join(dest, filename))
    print(f"[blender-char] built {len(builders)} character/animal GLB models in {dest}")


if __name__ == "__main__":
    main()
