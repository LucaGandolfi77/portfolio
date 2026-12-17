"""
Seta e Silicio — Blender prop kit (headless).

    blender -b --factory-startup --python blender/build_kit.py   (npm run kit)

Builds blender/kit.raw.glb (packed by scripts/pack-kit.mjs into
public/models/kit-suzhou.glb). Every top-level object is one prop of
src/world/props.ts, modelled again in Blender with bevelled edges and more
parts, at the same origin/scale/footprint as the procedural version so the
hard-coded placements and obstacles in world.ts stay valid.

Shapes are written in the game's frame (x right, y up, z towards the viewer,
like props.ts) and converted to Blender vertices (x, -z, y) on merge, the
same convention as games/bucio/blender/build_kit.py. Materials keep the
names accent / accent_glow / wall / roof / stone / foliage so the runtime
(src/world/kit.ts) can retint them per chapter.

Deterministic: every run produces the same kit. Animated systems (water,
koi, rain, lantern river, maglev, sky) stay procedural in props.ts.
"""
import bpy
import bmesh
import math
import os
import random
from mathutils import Matrix, Vector

try:
    import numpy as np
except Exception:  # pragma: no cover - Blender bundles numpy
    np = None

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "kit.raw.glb")
TEX_DIR = os.path.join(HERE, "textures")
TAU = math.pi * 2
RNG = random.Random(7)


def lin(hexv):
    """sRGB hex to linear RGBA."""
    out = []
    for s in (16, 8, 0):
        c = ((hexv >> s) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)


# ------------------------------------------------------------ materials

def make_mat(name, hexv, rough=0.9, metal=0.0, emission=None, estr=0.0, alpha=1.0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = lin(hexv)
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = metal
    if alpha < 1.0:
        bsdf.inputs["Alpha"].default_value = alpha
        try:
            m.surface_render_method = "DITHERED"
        except Exception:
            pass
    if emission is not None:
        bsdf.inputs["Emission Color"].default_value = lin(emission)
        bsdf.inputs["Emission Strength"].default_value = estr
    return m


# Names accent/accent_glow/wall/roof/stone/foliage are retinted at runtime.
make_mat("accent", 0xB35A43, 0.85)
make_mat("accent_glow", 0xB94B3F, 0.4, emission=0xB94B3F, estr=1.6)
make_mat("wall", 0xE8DDC8, 0.95)
make_mat("roof", 0x3C4544, 0.72)
make_mat("stone", 0x8F8A7B, 0.95)
make_mat("foliage", 0x6F8F62, 0.9)
make_mat("foliage_dark", 0x526E4A, 0.95)
make_mat("stone_dark", 0x55584F, 0.95)
make_mat("wood", 0x5A4433, 0.9)
make_mat("wood_light", 0x8B5B3D, 0.85)
make_mat("wood_dark", 0x3A2E24, 0.9)
make_mat("paper", 0xF0DFB8, 0.9, emission=0xF0DFB8, estr=0.12)
make_mat("paper_white", 0xE9DFC7, 0.9)
make_mat("silk", 0xF4E6C8, 0.7, emission=0xF4E6C8, estr=0.08)
make_mat("gold", 0xD9A441, 0.5, metal=0.25)
make_mat("gold_glow", 0xF2C15E, 0.4, emission=0xF2C15E, estr=0.9)
make_mat("window_glow", 0xF2C15E, 0.4, emission=0xF2C15E, estr=0.9)
make_mat("window_cool", 0x9FD7DF, 0.4, emission=0x9FD7DF, estr=0.7)
make_mat("glass_dark", 0x2B3A44, 0.35, metal=0.2)
make_mat("glass", 0x8FC4C3, 0.2, metal=0.1, alpha=0.36)
make_mat("glass_lab", 0x9EDBD2, 0.15, metal=0.1, alpha=0.22)
make_mat("teal_glow", 0x73B7A8, 0.4, emission=0x73B7A8, estr=0.9)
make_mat("cyan_glow", 0x77D6C9, 0.35, emission=0x77D6C9, estr=1.4)
make_mat("clinic_wall", 0xE4EEEA, 0.9)
make_mat("frame_metal", 0x6F7B73, 0.5, metal=0.3)
make_mat("dark_metal", 0x252B30, 0.6, metal=0.3)
make_mat("bike_yellow", 0xE3C04F, 0.7)
make_mat("ink", 0x1E2A38, 0.6)
make_mat("trunk", 0x5D4938, 0.95)
make_mat("pot", 0x6B4B36, 0.9)
make_mat("soil", 0x33261C, 1.0)
make_mat("sky_a", 0x2D3C49, 0.85)
make_mat("sky_b", 0x3A4A56, 0.85)
make_mat("sky_c", 0x26343F, 0.85)
make_mat("rock", 0x777466, 0.95)
# Personaggi (Fase 2): cloth/cloth2/skin/hair/pants sono ritinteggiati per
# personaggio a runtime con la palette procedurale di characters.ts.
make_mat("skin", 0xE8C6A6, 0.7)
make_mat("hair", 0x191C20, 0.85)
make_mat("cloth", 0x2F6F6B, 0.85)
make_mat("cloth2", 0x397F78, 0.85)
make_mat("pants", 0x273B4A, 0.9)
make_mat("shoe_dark", 0x241C16, 0.7)
make_mat("eye_dark", 0x201715, 0.5)
make_mat("metal_light", 0xD7E2E6, 0.35, metal=0.45)
make_mat("metal_mid", 0xB9C8CE, 0.4, metal=0.4)
make_mat("joint_dark", 0x3B4B4E, 0.5, metal=0.4)
# v4: dettagli del volto (non ritinteggiati: restano naturali su tutte le pelli)
make_mat("eye_white", 0xDAD3C6, 0.42)
make_mat("iris", 0x2E211B, 0.32)
make_mat("lip", 0xB05C52, 0.58)


# ------------------------------------------------------------ surface detail (PBR)
# Mappe tileabili per famiglia di superficie, generate con numpy e salvate in
# blender/textures (poi impacchettate nel GLB, WebP via gltfpack). Una tile
# copre 1 metro (UV box in metri in Prop.build): il dettaglio è coerente fra
# prop di dimensioni diverse e il colore del materiale resta ritinteggiabile
# perché la mappa di dettaglio è in scala di grigi chiari e viene MOLTIPLICATA
# per il colore base (baseColorTexture + baseColorFactor in glTF).

TEX_SIZE = 256


def _periodic_noise(size, cx, cy, seed):
    """Rumore a griglia periodica (cx × cy celle) → tileabile su entrambi gli assi."""
    rng = np.random.default_rng(seed)
    grid = rng.random((cy, cx)).astype(np.float32)
    tx = np.arange(size, dtype=np.float32) / size * cx
    ty = np.arange(size, dtype=np.float32) / size * cy
    ix0 = np.floor(tx).astype(int) % cx
    iy0 = np.floor(ty).astype(int) % cy
    ix1 = (ix0 + 1) % cx
    iy1 = (iy0 + 1) % cy
    fx = tx - np.floor(tx)
    fy = ty - np.floor(ty)
    fx = fx * fx * (3 - 2 * fx)
    fy = fy * fy * (3 - 2 * fy)
    x0, x1 = ix0[None, :], ix1[None, :]
    y0, y1 = iy0[:, None], iy1[:, None]
    v00, v01 = grid[y0, x0], grid[y0, x1]
    v10, v11 = grid[y1, x0], grid[y1, x1]
    top = v00 * (1 - fx[None, :]) + v01 * fx[None, :]
    bot = v10 * (1 - fx[None, :]) + v11 * fx[None, :]
    return (top * (1 - fy[:, None]) + bot * fy[:, None]).astype(np.float32)


def _make_image(name, rgb, non_color):
    img = bpy.data.images.new(name, TEX_SIZE, TEX_SIZE, alpha=False)
    img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
    rgba = np.ones((TEX_SIZE, TEX_SIZE, 4), dtype=np.float32)
    if rgb.ndim == 2:
        rgb = np.repeat(rgb[..., None], 3, axis=2)
    rgba[..., :3] = np.clip(rgb, 0.0, 1.0)
    img.pixels.foreach_set(rgba.ravel())
    os.makedirs(TEX_DIR, exist_ok=True)
    path = os.path.join(TEX_DIR, name + '.png')
    img.filepath_raw = path
    img.file_format = 'PNG'
    img.save()
    img.pack()
    return img


def _normal_from_height(h, strength):
    dx = (np.roll(h, -1, axis=1) - np.roll(h, 1, axis=1)) * 0.5
    dy = (np.roll(h, -1, axis=0) - np.roll(h, 1, axis=0)) * 0.5
    n = np.stack([-dx * strength, -dy * strength, np.ones_like(h)], axis=-1)
    n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return n * 0.5 + 0.5


def _family_patterns(size=256):
    """(detail in 0..1, height, k_normal) per ogni famiglia di superficie."""
    u = np.linspace(0.0, 1.0, size, endpoint=False, dtype=np.float32)
    X, Y = np.meshgrid(u, u, indexing="xy")
    out = {}

    # intonaco: muffe leggere, macchie e colature verticali
    n = 0.5 * _periodic_noise(size, 4, 4, 11) + 0.3 * _periodic_noise(size, 10, 10, 12) + 0.2 * _periodic_noise(size, 26, 26, 13)
    streak = _periodic_noise(size, 14, 2, 14)
    detail = 0.87 + 0.11 * n - 0.06 * streak
    out["plaster"] = (detail, n, 2.6)

    # legno: venature lunghe (alta frequenza lungo x, bassa lungo y)
    warp = _periodic_noise(size, 3, 2, 21)
    grain = 0.5 + 0.5 * np.sin(TAU * (X * 18 + 0.55 * warp + 0.12 * _periodic_noise(size, 6, 2, 22)))
    grain = 0.65 * grain + 0.35 * _periodic_noise(size, 40, 3, 23)
    detail = 0.8 + 0.19 * grain
    out["wood"] = (detail, grain, 3.4)

    # pietra: conci a corsi sfalsati con giunti scuri e leggera usura
    def blocks(rows, cols, joint):
        row = np.floor(Y * rows).astype(int) % rows
        offs = (row % 2) * 0.5
        bx = (X * cols + offs) % cols
        col = np.floor(bx).astype(int) % cols
        fx = bx - np.floor(bx)
        fy = Y * rows - np.floor(Y * rows)
        edge_x = np.minimum(fx, 1 - fx)
        edge_y = np.minimum(fy, 1 - fy)
        d = np.minimum(edge_x, edge_y)
        face = np.clip((d - joint) / 0.045, 0.0, 1.0)
        face = face * face * (3 - 2 * face)
        rng = np.random.default_rng(31 + rows * 7 + cols)
        tone = rng.random((rows, cols)).astype(np.float32)
        tone_map = tone[row, col]
        return face, tone_map

    face, tone = blocks(4, 3, 0.035)
    noise = 0.55 * _periodic_noise(size, 22, 22, 33) + 0.45 * _periodic_noise(size, 8, 8, 34)
    detail = 0.72 + (0.14 + 0.13 * tone) * face + 0.06 * noise - 0.07 * (1 - face)
    height = 0.25 + 0.75 * face + 0.05 * noise * face
    out["stone"] = (detail, height, 5.0)

    # coppi: file di tegole curve (scanalature lungo Y) e corsi sfalsati
    ribs = 0.5 + 0.5 * np.cos(TAU * X * 8)
    course = (Y * 4) % 1.0
    band = np.clip(course / 0.16, 0.0, 1.0)
    band = band * band * (3 - 2 * band)
    noise = _periodic_noise(size, 24, 24, 41)
    detail = 0.78 + 0.19 * ribs - 0.06 * band + 0.05 * noise
    height = 0.62 * ribs + 0.28 * (1 - band) + 0.1 * noise
    out["roof"] = (detail, height, 6.0)

    # carta: fibre sottili e lievi aloni
    fibres = 0.45 * _periodic_noise(size, 48, 6, 51) + 0.35 * _periodic_noise(size, 6, 48, 52) + 0.2 * _periodic_noise(size, 16, 16, 53)
    detail = 0.9 + 0.09 * fibres
    out["paper"] = (detail, fibres, 1.6)

    # tessuto: trama a intreccio ortogonale fitta e discreta
    threads = 46.0
    wx = 0.5 + 0.5 * np.cos(TAU * X * threads)
    wy = 0.5 + 0.5 * np.cos(TAU * Y * threads)
    parity = (np.floor(X * threads) + np.floor(Y * threads)) % 2
    weave = np.where(parity == 0, wx, wy)
    detail = 0.9 + 0.08 * weave
    out["fabric"] = (detail, weave, 1.1)

    # lastre del terreno: lastre grandi con giunti, muschio e variazione
    gface, gtone = blocks(5, 3, 0.045)
    gnoise = 0.5 * _periodic_noise(size, 20, 20, 61) + 0.5 * _periodic_noise(size, 6, 6, 62)
    detail = 0.74 + (0.12 + 0.14 * gtone) * gface + 0.05 * gnoise
    height = 0.2 + 0.8 * gface + 0.05 * gnoise * gface
    out["ground"] = (detail, height, 4.5)
    return out


TEX_DETAIL = {}
TEX_NORMAL = {}
GROUND_IMAGES = {}


def build_texture_library():
    if np is None:
        return
    patterns = _family_patterns(TEX_SIZE)
    for family, (detail, height, k) in patterns.items():
        TEX_DETAIL[family] = _make_image(f"detail_{family}", detail, non_color=False)
        TEX_NORMAL[family] = _make_image(f"normal_{family}", _normal_from_height(height, k), non_color=True)
    # Copie per il terreno runtime (public/art): stesse mappe, fuori dal GLB.
    root = os.path.abspath(os.path.join(HERE, "..", "public", "art"))
    os.makedirs(root, exist_ok=True)
    detail, height, k = patterns["ground"]
    for suffix, data, non_color in (("detail", detail, False), ("normal", _normal_from_height(height, k), True)):
        img = bpy.data.images.new(f"ground_{suffix}", TEX_SIZE, TEX_SIZE, alpha=False)
        img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        rgba = np.ones((TEX_SIZE, TEX_SIZE, 4), dtype=np.float32)
        if data.ndim == 2:
            data = np.repeat(data[..., None], 3, axis=2)
        rgba[..., :3] = np.clip(data, 0.0, 1.0)
        img.pixels.foreach_set(rgba.ravel())
        for ext, fmt in (("webp", "WEBP"), ("png", "PNG")):
            try:
                path = os.path.join(root, f"ground-{suffix}.{ext}")
                img.filepath_raw = path
                img.file_format = fmt
                img.save()
                GROUND_IMAGES[suffix] = path
                break
            except Exception:
                continue
        bpy.data.images.remove(img)


build_texture_library()


def add_surface_detail(name, family, strength=0.4):
    """Collega al materiale la mappa di dettaglio (moltiplicata al colore base)
    e la normal map della famiglia, con UV in metri."""
    m = bpy.data.materials.get(name)
    if not m or not m.use_nodes or not TEX_DETAIL:
        return
    nt = m.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    if not bsdf:
        return
    base = tuple(bsdf.inputs["Base Color"].default_value)
    # ShaderNodeMix (non il vecchio MixRGB): l'exporter glTF lo riconosce e
    # scrive baseColorTexture + baseColorFactor, così il colore del materiale
    # viene ritinto a runtime e la texture resta solo dettaglio.
    mix = nt.nodes.new('ShaderNodeMix')
    mix.data_type = 'RGBA'
    mix.blend_type = 'MULTIPLY'
    mix.inputs[0].default_value = 1.0
    mix.inputs[6].default_value = base
    tex_c = nt.nodes.new('ShaderNodeTexImage')
    tex_c.image = TEX_DETAIL[family]
    tex_c.interpolation = 'Linear'
    nt.links.new(tex_c.outputs['Color'], mix.inputs[7])
    nt.links.new(mix.outputs[2], bsdf.inputs['Base Color'])
    tex_n = nt.nodes.new('ShaderNodeTexImage')
    tex_n.image = TEX_NORMAL[family]
    tex_n.interpolation = 'Linear'
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nm.inputs['Strength'].default_value = strength
    nt.links.new(tex_n.outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])


SURFACE_FAMILY = (
    ("wall", "plaster", 0.45), ("clinic_wall", "plaster", 0.32),
    ("roof", "roof", 0.85), ("stone", "stone", 0.8), ("stone_dark", "stone", 0.8),
    ("rock", "stone", 0.7), ("wood", "wood", 0.55), ("wood_dark", "wood", 0.55),
    ("wood_light", "wood", 0.5), ("trunk", "wood", 0.6), ("pot", "stone", 0.4),
    ("paper", "paper", 0.28), ("paper_white", "paper", 0.22),
    ("silk", "fabric", 0.2), ("accent", "fabric", 0.18), ("accent_glow", "fabric", 0.12),
    ("cloth", "fabric", 0.24), ("cloth2", "fabric", 0.24), ("pants", "fabric", 0.2),
    ("sky_a", "plaster", 0.25), ("sky_b", "plaster", 0.25), ("sky_c", "plaster", 0.25),
)
for _name, _family, _strength in SURFACE_FAMILY:
    add_surface_detail(_name, _family, _strength)


# ------------------------------------------------------------ primitives (game frame: x, y up, z front)

def lathe(profile, seg=12):
    bm = bmesh.new()
    rings = []
    for r, y in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((0, y, 0))] * seg)
        else:
            rings.append([bm.verts.new((r * math.cos(TAU * i / seg), y,
                                        r * math.sin(TAU * i / seg))) for i in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for i in range(seg):
            j = (i + 1) % seg
            vs = []
            for v in (a[i], a[j], b[j], b[i]):
                if v not in vs:
                    vs.append(v)
            if len(vs) >= 3:
                bm.faces.new(vs)
    if profile[0][0] > 1e-6:
        bm.faces.new(rings[0])
    if profile[-1][0] > 1e-6:
        bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def box(w, h, d):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    bmesh.ops.scale(bm, vec=(w, h, d), verts=bm.verts)
    return bm


def cyl(rt, rb, h, seg=12):
    return lathe([(rb, -h / 2), (rt, h / 2)], seg)


def cone(r, h, seg=12):
    return lathe([(r, -h / 2), (0.0, h / 2)], seg)


def sphere(r, seg=12, rings=8):
    prof = [(r * math.sin(math.pi * k / rings), -r * math.cos(math.pi * k / rings)) for k in range(rings + 1)]
    return lathe(prof, seg)


def ico(r, sub=2, jitter=0.0, seed=0):
    bm = bmesh.new()
    bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)
    if jitter > 0:
        rnd = random.Random(seed)
        for v in bm.verts:
            f = 1.0 + rnd.uniform(-jitter, jitter)
            v.co = v.co * f
    return bm


def torus(R, r, seg=20, sides=8):
    bm = bmesh.new()
    rings = []
    for i in range(seg):
        a = TAU * i / seg
        c = Vector((R * math.cos(a), 0, R * math.sin(a)))
        rings.append([bm.verts.new(c + Vector((r * math.cos(TAU * k / sides) * math.cos(a),
                                               r * math.sin(TAU * k / sides),
                                               r * math.cos(TAU * k / sides) * math.sin(a))))
                      for k in range(sides)])
    for i in range(seg):
        a, b = rings[i], rings[(i + 1) % seg]
        for k in range(sides):
            bm.faces.new((a[k], b[k], b[(k + 1) % sides], a[(k + 1) % sides]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _frames(path):
    pts = [Vector(p) for p in path]
    tans = []
    for i in range(len(pts)):
        a = pts[max(i - 1, 0)]
        b = pts[min(i + 1, len(pts) - 1)]
        d = b - a
        tans.append(d.normalized() if d.length > 1e-9 else Vector((0, 1, 0)))
    up = Vector((0, 1, 0)) if abs(tans[0].y) < 0.9 else Vector((1, 0, 0))
    n = tans[0].cross(up).normalized()
    frames = []
    for t in tans:
        n = (n - t * n.dot(t))
        if n.length < 1e-9:
            n = Vector((1, 0, 0)) - t * t.x
        n = n.normalized()
        frames.append((t, n, t.cross(n).normalized()))
    return pts, frames


def tube(path, radius, seg=8):
    pts, frames = _frames(path)
    bm = bmesh.new()
    rings = []
    for i, (p, (t, n, b)) in enumerate(zip(pts, frames)):
        rr = radius(i / (len(pts) - 1)) if callable(radius) else radius
        rings.append([bm.verts.new(p + (n * math.cos(TAU * k / seg) + b * math.sin(TAU * k / seg)) * rr)
                      for k in range(seg)])
    for a, b in zip(rings, rings[1:]):
        for k in range(seg):
            bm.faces.new((a[k], a[(k + 1) % seg], b[(k + 1) % seg], b[k]))
    bm.faces.new(rings[0])
    bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def _matrix(o):
    sx = o.get('sx', o.get('s', 1))
    sy = o.get('sy', o.get('s', 1))
    sz = o.get('sz', o.get('s', 1))
    S = Matrix.Diagonal((sx, sy, sz, 1))
    R = (Matrix.Rotation(o.get('rz', 0), 4, 'Z') @ Matrix.Rotation(o.get('ry', 0), 4, 'Y')
         @ Matrix.Rotation(o.get('rx', 0), 4, 'X'))
    T = Matrix.Translation((o.get('x', 0), o.get('y', 0), o.get('z', 0)))
    return T @ R @ S


def box_uvs(me, scale=1.0):
    """UV a proiezione box in metri: la normal map procedurale si ripete con
    la stessa densità su tutti i prop, indipendentemente dalla loro scala."""
    uv = me.uv_layers.new(name="UVMap")
    for poly in me.polygons:
        n = poly.normal
        axis = max(range(3), key=lambda i: abs(n[i]))
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            if axis == 0:
                u, v = co.y, co.z
            elif axis == 1:
                u, v = co.x, co.z
            else:
                u, v = co.x, co.y
            uv.data[li].uv = (u * scale, v * scale)
    return uv


# ------------------------------------------------------------ prop assembler

class Prop:
    """One prop: bmesh parts in the game frame merged into one mesh object
    named like the prop, with one material slot per material used."""

    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def add(self, src, mat, bevel=0.0, seg=1, angle=0.55, **o):
        bmesh.ops.transform(src, matrix=_matrix(o), verts=src.verts)
        if bevel > 0:
            edges = [e for e in src.edges if e.is_manifold and e.calc_face_angle(0) > angle]
            if edges:
                try:
                    bmesh.ops.bevel(src, geom=edges, offset=bevel, offset_type='OFFSET',
                                    segments=seg, profile=0.5, affect='EDGES', clamp_overlap=True)
                except Exception:
                    pass
        bmesh.ops.recalc_face_normals(src, faces=src.faces)
        if mat not in self.mats:
            self.mats.append(mat)
        slot = self.mats.index(mat)
        mapping = {}
        for f in src.faces:
            vs = []
            for v in f.verts:
                nv = mapping.get(v.index)
                if nv is None:
                    p = v.co
                    nv = self.bm.verts.new((p.x, -p.z, p.y))  # game frame -> Blender
                    mapping[v.index] = nv
                vs.append(nv)
            if len(set(vs)) >= 3:
                nf = self.bm.faces.new(vs)
                nf.material_index = slot
        src.free()
        return self

    def build(self):
        me = bpy.data.meshes.new(self.name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(bpy.data.materials[m])
        for p in me.polygons:
            p.use_smooth = True
        try:
            me.set_sharp_from_angle(angle=math.radians(38))
        except Exception:
            pass
        box_uvs(me)
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        return ob


# ------------------------------------------------------------ shared bits

def add_lantern(p, cx, cy, cz, s=1.0):
    """Hanging lantern (procedural createLantern at scale 1, richer profile)."""
    prof = [(0.001, -0.15), (0.12, -0.12), (0.19, -0.04), (0.20, 0.03), (0.14, 0.11), (0.001, 0.15)]
    p.add(lathe(prof, 12), "accent_glow", x=cx, y=cy, z=cz, sx=s, sy=s, sz=s)
    p.add(cyl(0.09 * s, 0.09 * s, 0.05 * s, 8), "gold", x=cx, y=cy + 0.16 * s, z=cz)
    p.add(cyl(0.11 * s, 0.13 * s, 0.04 * s, 8), "gold", x=cx, y=cy - 0.16 * s, z=cz)
    for dx in (-0.03, 0.0, 0.03):
        p.add(cyl(0.008 * s, 0.008 * s, 0.22 * s, 4), "gold",
              x=cx + dx * s, y=cy - 0.28 * s, z=cz)


def tiled_roof(p, cx, cy, cz, w, d, h, ribs=True, upturn=0.24):
    """Tetto a padiglione cinese v4: falde curve (concave verso il colmo),
    file di coppi lungo la pendenza, colmo con testate rialzate, gronda e
    angoli a 翘角. `cy` è la quota della gronda, `h` l'alzata del colmo;
    il colmo corre lungo x, le falde scendono verso ±z."""
    segs = 4
    for sz in (1, -1):
        pts = []
        for k in range(segs + 1):
            t = k / segs
            z = cz + sz * (d / 2) * t
            y = cy + h * (1 - t) ** 1.35
            pts.append((z, y))
        for k in range(segs):
            z0, y0 = pts[k]
            z1, y1 = pts[k + 1]
            dz = z1 - z0
            dy = y1 - y0
            length = math.hypot(dz, dy) * 1.06
            ang = math.atan2(-dy, abs(dz))
            p.add(box(w, 0.075, length), "roof", x=cx, y=(y0 + y1) / 2, z=(z0 + z1) / 2,
                  rx=sz * ang, bevel=0.015)
        # fascia di gronda
        p.add(box(w + 0.06, 0.085, 0.1), "roof", x=cx, y=cy - 0.02, z=cz + sz * (d / 2 + 0.02), bevel=0.015)
        # coppi lungo la pendenza
        if ribs:
            n = max(5, int(w / 0.38))
            for i in range(n):
                x = cx - w / 2 + 0.16 + i * (w - 0.32) / max(1, n - 1)
                path = []
                for k in range(segs + 1):
                    t = k / segs
                    path.append((x, cy + h * (1 - t) ** 1.35 + 0.045, cz + sz * (d / 2) * t))
                p.add(tube(path, 0.042, 4), "roof")
        # angoli rialzati (翘角)
        for sx in (-1, 1):
            ex = cx + sx * w / 2
            ez = cz + sz * d / 2
            p.add(tube([(ex, cy + 0.05, ez),
                        (ex + sx * 0.16, cy + 0.15, ez + sz * 0.1),
                        (ex + sx * 0.27, cy + 0.33, ez + sz * 0.15)], lambda t: 0.045 - 0.028 * t, 5), "roof")
            p.add(sphere(0.04, 8, 6), "roof", x=ex + sx * 0.275, y=cy + 0.345, z=ez + sz * 0.155)
    # colmo con testate rialzate e decorazioni
    ridge_y = cy + h
    p.add(tube([(cx - w / 2 - 0.24, ridge_y + 0.2, cz), (cx - w / 2, ridge_y + 0.07, cz),
                (cx, ridge_y + 0.1, cz), (cx + w / 2, ridge_y + 0.07, cz),
                (cx + w / 2 + 0.24, ridge_y + 0.2, cz)], 0.078, 6), "roof")
    for sx in (-1, 1):
        p.add(sphere(0.075, 10, 7), "roof", x=cx + sx * (w / 2 + 0.26), y=ridge_y + 0.25, z=cz)
        p.add(cone(0.055, 0.2, 5), "roof", x=cx + sx * (w / 2 + 0.3), y=ridge_y + 0.42, z=cz, rz=-sx * 0.35)
    for k in range(-2, 3):
        p.add(box(0.1, 0.12, 0.16), "roof", x=cx + k * (w / 3.4), y=ridge_y + 0.11, z=cz, bevel=0.015)
    # travetti di gronda su entrambi i lati
    for k in range(-3, 4):
        p.add(box(0.07, 0.07, 0.42), "wood_dark", x=cx + k * (w / 7.2), y=cy - 0.1, z=cz + d / 2 + 0.16, rx=0.12)
        p.add(box(0.07, 0.07, 0.42), "wood_dark", x=cx + k * (w / 7.2), y=cy - 0.1, z=cz - d / 2 - 0.16, rx=-0.12)


# ------------------------------------------------------------ builders (game frame)

def build_house():
    # nominal createHouse(5, 4.2, 3.4): front is +z
    p = Prop("house")
    W, D, H = 5.0, 4.2, 3.4
    # zoccolo in pietra a due pietre e muro in intonaco
    p.add(box(W + 0.36, 0.14, D + 0.36), "stone_dark", x=0, y=0.07, z=0, bevel=0.03)
    p.add(box(W + 0.22, 0.2, D + 0.22), "stone", x=0, y=0.23, z=0, bevel=0.03)
    p.add(box(W, H, D), "wall", x=0, y=H / 2 + 0.32, z=0, bevel=0.03)
    # pilastri d'angolo, travi orizzontali e cornice
    for sx in (-1, 1):
        for sz in (-1, 1):
            p.add(box(0.18, H, 0.18), "wood", x=sx * (W / 2 - 0.01), y=H / 2 + 0.32, z=sz * (D / 2 - 0.01), bevel=0.02)
            p.add(box(0.24, 0.1, 0.24), "stone", x=sx * (W / 2 - 0.01), y=0.36, z=sz * (D / 2 - 0.01), bevel=0.015)
    for sz in (-1, 1):
        p.add(box(W + 0.08, 0.14, 0.14), "wood", x=0, y=H + 0.22, z=sz * D / 2, bevel=0.02)
        p.add(box(W + 0.08, 0.08, 0.1), "wood_dark", x=0, y=H * 0.5 + 0.32, z=sz * (D / 2 + 0.02))
    for sx in (-1, 1):
        p.add(box(0.14, 0.14, D + 0.08), "wood", x=sx * W / 2, y=H + 0.22, z=0, bevel=0.02)
    # tetto a coppi
    tiled_roof(p, 0, H + 0.18, 0, W + 1.05, D + 1.0, 1.12)
    # finestra frontale sopra la porta, con reticolo completo e davanzale
    wy = 2.82
    wh = 0.84
    p.add(box(W * 0.44, wh, 0.05), "window_glow", x=0, y=wy, z=D / 2 + 0.04)
    for dx in (-W * 0.22, -W * 0.11, 0, W * 0.11, W * 0.22):
        p.add(box(0.055, wh, 0.05), "wood_dark", x=dx, y=wy, z=D / 2 + 0.075)
    for dy in (-wh * 0.25, wh * 0.25):
        p.add(box(W * 0.44, 0.05, 0.05), "wood_dark", x=0, y=wy + dy, z=D / 2 + 0.075)
    p.add(box(W * 0.5, 0.08, 0.18), "wood", x=0, y=wy - wh / 2 - 0.05, z=D / 2 + 0.1, bevel=0.02)
    p.add(box(0.1, wh + 0.16, 0.12), "wood", x=-W * 0.24, y=wy, z=D / 2 + 0.07)
    p.add(box(0.1, wh + 0.16, 0.12), "wood", x=W * 0.24, y=wy, z=D / 2 + 0.07)
    # porta a pannelli con borchie e soglia
    p.add(box(1.02, 2.05, 0.07), "wood", x=0, y=1.34, z=D / 2 + 0.03, bevel=0.02)
    p.add(box(0.84, 2.0, 0.06), "wood_dark", x=0, y=1.34, z=D / 2 + 0.075, bevel=0.02)
    for dy in (0.75, 1.75):
        p.add(box(0.36, 0.72, 0.03), "wood_dark", x=-0.22, y=dy, z=D / 2 + 0.11)
        p.add(box(0.36, 0.72, 0.03), "wood_dark", x=0.22, y=dy, z=D / 2 + 0.11)
    for dy in (0.5, 1.0, 1.55, 2.05):
        for dx in (-0.36, 0.36):
            p.add(sphere(0.022, 6, 5), "gold", x=dx, y=dy, z=D / 2 + 0.115)
    p.add(box(1.3, 0.12, 0.5), "stone", x=0, y=0.06, z=D / 2 + 0.34, bevel=0.025)
    p.add(box(1.12, 0.1, 0.34), "stone", x=0, y=0.16, z=D / 2 + 0.24, bevel=0.02)
    p.add(torus(0.055, 0.013, 12, 5), "gold", x=0.3, y=1.28, z=D / 2 + 0.13, rx=math.pi / 2)
    # finestre laterali con cornice e reticolo
    for sx in (-1, 1):
        x = sx * (W / 2 + 0.035)
        p.add(box(0.05, 0.95, 1.25), "window_glow", x=x, y=2.15, z=0.25)
        for dz in (-0.5, -0.2, 0.2, 0.5):
            p.add(box(0.06, 0.95, 0.05), "wood_dark", x=x + sx * 0.02, y=2.15, z=0.25 + dz)
        p.add(box(0.06, 0.05, 1.25), "wood_dark", x=x + sx * 0.02, y=2.15, z=0.25)
        p.add(box(0.1, 1.07, 0.1), "wood", x=x + sx * 0.01, y=2.15, z=0.25 - 0.66)
        p.add(box(0.1, 1.07, 0.1), "wood", x=x + sx * 0.01, y=2.15, z=0.25 + 0.66)
        p.add(box(0.14, 0.07, 1.45), "wood", x=x + sx * 0.03, y=1.63, z=0.25, bevel=0.01)
    # fascia dipinta e lanterna pensile vicino alla porta
    p.add(box(W * 0.28, 0.1, 0.05), "accent", x=W * 0.33, y=3.42, z=D / 2 + 0.05)
    p.add(tube([(1.7, H + 0.36, D / 2), (1.7, H + 0.36, D / 2 + 0.45), (1.7, H + 0.23, D / 2 + 0.45)], 0.025, 6), "wood_dark")
    add_lantern(p, 1.7, H + 0.12, D / 2 + 0.45, 0.34)
    return p.build()


def build_bridge():
    # origin at bridge centre; world.ts places the group at z=-9
    p = Prop("bridge")
    for i in range(9):
        z = -4 + i
        y = 0.4 + math.sin(i / 8 * math.pi) * 1.4
        slope = math.atan2(1.4 * math.pi / 8 * math.cos(i / 8 * math.pi), 1.0)
        p.add(box(3.8, 0.28, 1.05), "stone", x=0, y=y, z=z, rx=slope, bevel=0.04)
        for sx in (-1.85, 1.85):
            p.add(cyl(0.09, 0.09, 0.9, 6), "wood_dark", x=sx, y=y + 0.55, z=z)
            p.add(sphere(0.11, 8, 6), "gold", x=sx, y=y + 1.05, z=z)
    for sx in (-1.85, 1.85):
        pts = [(sx, 1.55 + math.sin(i / 8 * math.pi) * 1.4, -4 + i) for i in range(9)]
        p.add(tube(pts, 0.055, 6), "accent")
        pts2 = [(sx, 1.15 + math.sin(i / 8 * math.pi) * 1.4, -4 + i) for i in range(9)]
        p.add(tube(pts2, 0.035, 6), "accent")
        low = [(sx, 0.18 + math.sin(i / 8 * math.pi) * 1.4, -4 + i) for i in range(9)]
        p.add(tube(low, 0.09, 6), "stone_dark")
    # Dettaglio v3: giunti del ponte, balaustre a pilastrini, conci dell'arco.
    for i in range(9):
        z = -4 + i
        y = 0.4 + math.sin(i / 8 * math.pi) * 1.4
        p.add(box(3.62, 0.05, 0.07), "stone_dark", x=0, y=y - 0.16, z=z - 0.5, bevel=0.01)
        p.add(box(3.6, 0.14, 0.3), "stone", x=0, y=y - 0.24, z=z, bevel=0.02)
    for i in range(17):
        z = -4 + i * 0.5
        y = 0.4 + math.sin(max(0, min(8, i / 2)) / 8 * math.pi) * 1.4
        for sx in (-1.85, 1.85):
            p.add(box(0.055, 0.62, 0.055), "stone", x=sx, y=y + 0.32, z=z, bevel=0.008)
    for sx in (-1.85, 1.85):
        for z in (-4.4, 4.4):
            p.add(cyl(0.16, 0.18, 0.3, 8), "stone", x=sx, y=0.55, z=z)
            p.add(sphere(0.17, 10, 8), "stone", x=sx, y=0.78, z=z, sy=0.85)
    # v4: arco portante con conci, archivolto e pannelli tra i balaustri.
    for sx in (-1.62, 1.62):
        pts = []
        for i in range(13):
            t = i / 12
            z = -3.7 + t * 7.4
            y = 0.06 + math.sin(t * math.pi) * 1.36
            pts.append((sx, y, z))
        p.add(tube(pts, 0.16, 7), "stone_dark")
        for i in range(11):
            t = (i + 0.5) / 11
            z = -3.5 + t * 7.0
            y = 0.06 + math.sin(t * math.pi) * 1.36
            p.add(box(0.3, 0.34, 0.46), "stone", x=sx, y=y + 0.02, z=z, bevel=0.025)
        p.add(torus(0.14, 0.025, 14, 5), "gold", x=sx, y=1.58, z=0, ry=math.pi / 2)
    for i in range(16):
        z = -4 + i * 0.5 + 0.25
        y = 0.4 + math.sin((i + 0.5) / 2 / 8 * math.pi) * 1.4
        for sx in (-1.85, 1.85):
            p.add(box(0.035, 0.34, 0.4), "stone", x=sx, y=y + 0.56, z=z)
    return p.build()


def build_embankment():
    p = Prop("embankment")
    for zc in (-5.6, -12.4):
        p.add(box(58, 0.7, 1.2), "stone", x=0, y=0.15, z=zc, bevel=0.03)
        p.add(box(58, 0.35, 0.6), "stone_dark", x=0, y=0.55, z=zc, bevel=0.02)
        # sloped water face
        p.add(box(58, 0.9, 0.18), "stone_dark", x=0, y=0.05, z=zc + (0.85 if zc == -5.6 else -0.85),
                rx=(0.5 if zc == -5.6 else -0.5))
        for k in range(-9, 10):
            x = k * 2.9
            p.add(box(0.1, 0.72, 1.26), "stone_dark", x=x, y=0.2, z=zc)
            if k % 2 == 0:
                p.add(box(0.45, 0.55, 1.25), "stone", x=x + 1.45, y=0.75, z=zc, bevel=0.03)
                # anello d'ormeggio e muschio sulla pietra
                p.add(torus(0.09, 0.02, 10, 5), "gold", x=x + 1.45, y=0.52, z=zc + 0.66, rx=math.pi / 2)
                p.add(ico(0.12, 1, 0.2, seed=k + 60), "foliage_dark", x=x + 1.2, y=0.8, z=zc + 0.5, sy=0.5)
        # gradini verso l'acqua
        for k in range(3):
            p.add(box(1.4, 0.16, 0.4), "stone", x=4.6, y=0.42 - k * 0.14, z=zc + (0.7 + k * 0.38) * (1 if zc < -8 else -1), bevel=0.02)
        # v4: lastre di coronamento a filo del canale
        side = -1 if zc < -8 else 1
        for k in range(-15, 16):
            x = k * 1.82 + (0.12 if k % 2 else 0.0)
            p.add(box(1.76, 0.16, 0.86), "stone" if k % 3 else "stone_dark",
                  x=x, y=0.79, z=zc + side * 0.16)
            if k % 5 == 0:
                p.add(ico(0.1, 1, 0.25, seed=k + 90), "foliage_dark", x=x + 0.5, y=0.89,
                      z=zc + side * 0.42, sy=0.45)
    return p.build()


def build_stone_path():
    p = Prop("stonePath")
    # v4: massetto e lastre di pietra sfalsate con giunti e cordoli a blocchi.
    p.add(box(3.4, 0.035, 22), "stone_dark", x=0, y=0.017, z=2)
    rnd = random.Random(23)
    rows = 18
    for i in range(rows):
        step = 22.0 / rows
        z = -8.8 + (i + 0.5) * step
        for col in range(3):
            cx = (-1.1, 0.0, 1.1)[col]
            w = 1.05 + rnd.uniform(-0.035, 0.035)
            d = step - 0.055 + rnd.uniform(-0.02, 0.02)
            mat = "stone" if (i * 3 + col) % 7 else "stone_dark"
            p.add(box(w, 0.036 + rnd.uniform(0, 0.008), d), mat,
                  x=cx + rnd.uniform(-0.015, 0.015), y=0.032, z=z + rnd.uniform(-0.02, 0.02),
                  ry=rnd.uniform(-0.012, 0.012), bevel=0.012)
    for sx in (-1.76, 1.76):
        for k in range(18):
            step = 22.0 / 18
            p.add(box(0.27, 0.095, step - 0.045), "stone_dark",
                  x=sx, y=0.055, z=-8.8 + (k + 0.5) * step, bevel=0.015)
    rnd2 = random.Random(29)
    for i in range(14):
        z = -8.6 + i * 1.55
        for sx in (-1.98, 1.98):
            r = 0.09 + rnd2.uniform(0, 0.05)
            p.add(ico(r, 1, 0.15, seed=i * 3 + (1 if sx > 0 else 2)), "stone",
                  x=sx + rnd2.uniform(-0.05, 0.05), y=0.04, z=z, sy=0.55,
                  rx=rnd2.uniform(0, 3), rz=rnd2.uniform(0, 3))
    return p.build()


def build_skyline():
    p = Prop("skyline")
    cols = ["sky_a", "sky_b", "sky_c"]
    for i in range(15):
        x = -32 + i * 4.6
        h = 5 + ((i * 37) % 9)
        z = -27 - (i % 3) * 3
        col = cols[i % 3]
        w = 2.9
        # v4: torre con zoccolo, paramento a griglia, fasce di piano, pilastri,
        # arretramento del piano attico, parapetto e impianti sul tetto.
        p.add(box(w, h, 2.8), col, x=x, y=h / 2, z=z, bevel=0.05)
        p.add(box(w + 0.16, 0.28, 2.96), "stone_dark", x=x, y=0.14, z=z)
        floors = max(3, int(h / 1.45))
        for f in range(floors + 1):
            yy = 0.55 + f * (h - 0.9) / floors
            p.add(box(w + 0.07, 0.09, 0.08), "frame_metal", x=x, y=yy, z=z + 1.43)
            p.add(box(w + 0.07, 0.09, 0.08), "frame_metal", x=x, y=yy, z=z - 1.43)
        p.add(box(w - 0.46, h - 0.95, 0.04), "glass_dark", x=x, y=h / 2 + 0.3, z=z + 1.4)
        win_mat = "window_cool" if i % 2 else "window_glow"
        for row in range(floors):
            yy = 1.02 + row * (h - 1.24) / floors
            for col_i in range(3):
                wx = x - 0.85 + col_i * 0.85
                if (i * 7 + row * 3 + col_i) % 6 == 4:
                    continue
                wm = "window_glow" if (i + row + col_i) % 4 == 0 else win_mat
                p.add(box(0.46, 0.4, 0.04), wm, x=wx, y=yy, z=z + 1.44)
        for sx in (-1, 1):
            p.add(box(0.16, h, 0.16), "frame_metal", x=x + sx * (w / 2 - 0.03), y=h / 2, z=z + 1.4)
        top = h
        if i % 2 == 0:
            h2 = 1.1 + (i % 3) * 0.35
            p.add(box(w - 0.85, h2, 2.0), col, x=x, y=h + h2 / 2, z=z - 0.2, bevel=0.04)
            p.add(box(0.62, 0.26, 0.05), win_mat, x=x, y=h + h2 * 0.55, z=z + 0.81)
            top = h + h2
        p.add(box(w + 0.08, 0.16, 2.92), "frame_metal", x=x, y=top + 0.08, z=z)
        p.add(box(0.9, 0.5, 0.8), "stone_dark", x=x + 0.62, y=top + 0.4, z=z - 0.5, bevel=0.03)
        if i % 2 == 0:
            p.add(cyl(0.42, 0.42, 0.8, 10), "frame_metal", x=x - 0.55, y=top + 0.75, z=z - 0.6)
            p.add(cyl(0.46, 0.46, 0.08, 10), "frame_metal", x=x - 0.55, y=top + 1.19, z=z - 0.6)
        if i % 3 == 1:
            p.add(cyl(0.03, 0.05, 2.2, 5), "stone_dark", x=x - 0.8, y=top + 1.2, z=z)
            p.add(sphere(0.08, 6, 5), "accent_glow", x=x - 0.8, y=top + 2.35, z=z)
        if i % 3 == 2:
            p.add(box(2.2, 0.1, 0.9), "frame_metal", x=x, y=h * 0.62, z=z + 1.3, bevel=0.02)
            p.add(box(2.0, 0.5, 0.06), "cyan_glow", x=x, y=h * 0.62 + 0.35, z=z + 1.7)
            for k in range(5):
                p.add(box(0.04, 0.5, 0.05), "frame_metal", x=x - 0.8 + k * 0.4, y=h * 0.62 + 0.35, z=z + 1.74)
        if i % 4 == 0:
            # giardino pensile sul tetto
            p.add(box(1.2, 0.25, 1.6), "foliage_dark", x=x - 0.1, y=top + 0.3, z=z + 0.4, bevel=0.08)
            p.add(ico(0.36, 1, 0.25, seed=i), "foliage", x=x - 0.3, y=top + 0.55, z=z + 0.4, sy=0.7)
            p.add(ico(0.3, 1, 0.25, seed=i + 30), "foliage_dark", x=x + 0.3, y=top + 0.5, z=z + 0.7, sy=0.7)
    # passerelle sospese fra torri vicine
    for i in (2, 6, 10):
        x = -32 + i * 4.6
        p.add(box(4.6, 0.08, 0.5), "frame_metal", x=x + 2.3, y=3.2 + i * 0.3, z=-26 - (i % 3) * 3, bevel=0.02)
    return p.build()


def build_lantern():
    p = Prop("lantern")
    add_lantern(p, 0, 0, 0, 1.0)
    return p.build()


def build_lantern_post():
    p = Prop("lanternPost")
    p.add(box(0.4, 0.18, 0.4), "stone", x=0, y=0.09, z=0, bevel=0.03)
    p.add(cyl(0.055, 0.085, 2.3, 6), "wood_dark", x=0, y=1.25, z=0)
    p.add(box(0.78, 0.08, 0.08), "wood_dark", x=0.32, y=2.28, z=0, rz=0.06, bevel=0.01)
    p.add(tube([(0, 1.95, 0), (0.45, 2.18, 0)], 0.025, 5), "wood_dark")
    add_lantern(p, 0.62, 1.98, 0, 0.7)
    return p.build()


def build_bush():
    p = Prop("bush")
    prof = [(0.20, 0.0), (0.26, 0.03), (0.30, 0.22), (0.34, 0.32), (0.30, 0.36)]
    p.add(lathe(prof, 9), "pot", x=0, y=0, z=0)
    p.add(cyl(0.27, 0.27, 0.05, 9), "soil", x=0, y=0.36, z=0)
    p.add(ico(0.37, 2, 0.12, seed=5), "foliage", x=-0.13, y=0.62, z=0, sy=1.1)
    p.add(ico(0.31, 2, 0.12, seed=9), "foliage_dark", x=0.21, y=0.56, z=0.06, sy=0.95)
    p.add(ico(0.24, 2, 0.15, seed=13), "foliage", x=0.02, y=0.82, z=-0.1, sy=0.9)
    for i in range(5):
        a = i * 1.35
        p.add(ico(0.065, 1, 0.1, seed=20 + i), "accent" if i % 2 == 0 else "gold_glow",
              x=math.cos(a) * 0.32, y=0.72 + (i % 2) * 0.14, z=math.sin(a) * 0.3 + 0.1)
    return p.build()


def build_willow():
    p = Prop("willow")
    trunk_pts = [(0, -0.1, 0), (0.10, 1.1, 0.04), (-0.04, 2.25, -0.03)]
    p.add(tube(trunk_pts, lambda t: 0.24 - 0.12 * t, 7), "trunk")
    p.add(cyl(0.34, 0.44, 0.22, 7), "stone_dark", x=0, y=0.08, z=0)
    for i in range(7):
        a = i / 7 * TAU
        ex, ez = math.cos(a) * 1.4, math.sin(a) * 1.4
        mx, mz = math.cos(a) * 0.8, math.sin(a) * 0.8
        curve = []
        for k in range(6):
            t = k / 5
            bx = (1 - t) ** 2 * 0 + 2 * (1 - t) * t * mx + t * t * ex
            by = (1 - t) ** 2 * 2.3 + 2 * (1 - t) * t * 2.05 + t * t * 0.95
            bz = (1 - t) ** 2 * 0 + 2 * (1 - t) * t * mz + t * t * ez
            curve.append((bx, by, bz))
        p.add(tube(curve, lambda t: 0.03 * (1 - t) + 0.008, 5), "trunk")
        mat = "foliage" if i % 2 else "foliage_dark"
        p.add(ico(0.34, 1, 0.15, seed=30 + i), mat, x=ex, y=0.8, z=ez, sy=1.45, ry=a)
        p.add(ico(0.22, 1, 0.15, seed=40 + i), "foliage_dark" if i % 2 else "foliage",
              x=mx * 1.15, y=1.45, z=mz * 1.15, sy=1.3, ry=a + 0.5)
        # v3: fronde pendule che scendono dai rami (salice piangente).
        for j in range(3):
            t = 0.4 + j * 0.25
            bx = 2 * (1 - t) * t * mx + t * t * ex
            by = (1 - t) ** 2 * 2.3 + 2 * (1 - t) * t * 2.05 + t * t * 0.95
            bz = 2 * (1 - t) * t * mz + t * t * ez
            drop = 0.65 + j * 0.3
            p.add(tube([(bx, by, bz), (bx + 0.06, by - drop * 0.5, bz + 0.03),
                        (bx + 0.02, by - drop, bz + 0.07)], 0.012, 4), "trunk")
            p.add(ico(0.1, 1, 0.22, seed=60 + i * 3 + j), mat,
                  x=bx + 0.02, y=by - drop, z=bz + 0.07, sy=1.8)
    p.add(ico(1.15, 2, 0.07, seed=3), "foliage", x=0, y=2.8, z=0, sy=0.72)
    return p.build()


def build_tea_house():
    p = Prop("teaHouse")
    # piattaforma in legno su zoccolo di pietra, con scalini d'ingresso
    p.add(box(7.0, 0.14, 4.9), "stone_dark", x=0, y=0.07, z=0, bevel=0.03)
    p.add(box(6.6, 0.18, 4.3), "wood", x=0, y=0.17, z=0, bevel=0.03)
    p.add(box(7.0, 0.1, 4.7), "wood_dark", x=0, y=0.29, z=0, bevel=0.02)
    # colonne con basi in pietra e capitelli
    for sx in (-2.8, 2.8):
        for sz in (-1.6, 1.6):
            p.add(box(0.24, 0.12, 0.24), "stone", x=sx, y=0.3, z=sz, bevel=0.02)
            p.add(box(0.2, 2.86, 0.2), "wood", x=sx, y=1.79, z=sz, bevel=0.025)
            p.add(box(0.28, 0.12, 0.28), "wood_dark", x=sx, y=3.2, z=sz, bevel=0.02)
    # quinta posteriore e laterali in carta di riso con reticolo in legno
    p.add(box(5.4, 2.2, 0.06), "paper", x=0, y=1.86, z=-1.62)
    for dx in (-2.0, -1.0, 0, 1.0, 2.0):
        p.add(box(0.06, 2.2, 0.06), "wood_dark", x=dx, y=1.86, z=-1.57)
    for dy in (1.2, 1.86, 2.52):
        p.add(box(5.4, 0.06, 0.06), "wood_dark", x=0, y=dy, z=-1.57)
    for sx in (-2.82, 2.82):
        p.add(box(0.06, 2.2, 3.0), "paper", x=sx, y=1.86, z=0)
        for dz in (-1.2, -0.4, 0.4, 1.2):
            p.add(box(0.06, 2.2, 0.055), "wood_dark", x=sx + (0.05 if sx > 0 else -0.05), y=1.86, z=dz)
        for dy in (1.2, 1.86, 2.52):
            p.add(box(0.06, 0.055, 3.0), "wood_dark", x=sx + (0.05 if sx > 0 else -0.05), y=dy, z=0)
    # tetto a coppi con doppia falda e trave di colmo
    tiled_roof(p, 0, 3.3, 0, 8.15, 5.45, 1.35)
    # bancone, tovaglia di carta, sgabelli
    p.add(box(2.4, 0.8, 0.7), "wood", x=0, y=0.76, z=1.2, bevel=0.03)
    p.add(box(2.55, 0.07, 0.82), "wood_light", x=0, y=1.19, z=1.2, bevel=0.015)
    p.add(box(1.6, 0.045, 0.8), "paper_white", x=0, y=1.24, z=1.2)
    for sx in (-1.1, 1.1):
        p.add(cyl(0.22, 0.26, 0.45, 12), "wood_light", x=sx, y=0.52, z=1.95)
        p.add(cyl(0.25, 0.25, 0.06, 12), "accent", x=sx, y=0.76, z=1.95)
    # teiera, tazze, vassoio, vassoio di dolci
    p.add(sphere(0.14, 12, 8), "accent", x=-0.4, y=1.38, z=1.2, sy=0.8)
    p.add(tube([(-0.28, 1.4, 1.2), (-0.12, 1.52, 1.22)], 0.025, 5), "accent")
    p.add(torus(0.08, 0.015, 12, 5), "accent", x=-0.52, y=1.42, z=1.2, ry=math.pi / 2)
    p.add(sphere(0.035, 7, 5), "gold", x=-0.4, y=1.5, z=1.2)
    for k in range(3):
        p.add(cyl(0.05, 0.035, 0.07, 10), "paper_white", x=0.1 + k * 0.16, y=1.31, z=1.18)
    p.add(box(0.95, 0.035, 0.5), "wood_light", x=-0.15, y=1.28, z=1.2, bevel=0.01)
    for k in range(3):
        p.add(sphere(0.045, 8, 6), "paper_white" if k % 2 else "accent", x=0.36 + k * 0.11, y=1.31, z=1.26, sy=0.7)
    # ingressi: gradini, lanterne e insegna
    p.add(box(2.2, 0.14, 0.55), "stone", x=0, y=0.07, z=2.5, bevel=0.03)
    p.add(box(1.8, 0.13, 0.4), "stone", x=0, y=0.2, z=2.24, bevel=0.03)
    for x in (-2.2, 0, 2.2):
        p.add(tube([(x, 3.16, 2.02), (x, 3.16, 2.35)], 0.02, 5), "wood_dark")
        add_lantern(p, x, 2.82, 2.35, 0.7)
    p.add(box(0.5, 0.72, 0.04), "wood_dark", x=-2.35, y=2.55, z=2.12, bevel=0.01)
    p.add(box(0.4, 0.6, 0.03), "paper", x=-2.35, y=2.55, z=2.15)
    for k in range(4):
        p.add(box(0.26, 0.03, 0.02), "ink", x=-2.35, y=2.74 - k * 0.12, z=2.17)
    # lanterna interna e mensole con teiere
    add_lantern(p, 0.0, 2.75, 0.0, 0.55)
    for sx in (-1.7, 1.7):
        p.add(box(0.7, 0.05, 0.26), "wood", x=sx, y=1.9, z=-1.52)
        p.add(sphere(0.1, 10, 7), "accent" if sx < 0 else "silk", x=sx - 0.1, y=2.05, z=-1.5, sy=0.8)
        p.add(cyl(0.07, 0.05, 0.14, 8), "wood_light", x=sx + 0.18, y=2.03, z=-1.5)
    return p.build()


def build_calligraphy_table():
    p = Prop("calligraphyTable")
    p.add(box(2.4, 0.12, 1.1), "wood_light", x=0, y=0.82, z=0, bevel=0.03)
    for sx in (-0.95, 0.95):
        for sz in (-0.38, 0.38):
            p.add(box(0.11, 0.8, 0.11), "wood", x=sx, y=0.4, z=sz, bevel=0.02)
    p.add(box(2.1, 0.06, 0.85), "wood", x=0, y=0.22, z=0)
    p.add(box(1.6, 0.03, 0.7), "paper_white", x=-0.1, y=0.9, z=0, ry=0.06)
    p.add(box(0.28, 0.07, 0.2), "paper", x=-0.95, y=0.92, z=-0.25, ry=0.3)
    p.add(box(0.22, 0.06, 0.14), "ink", x=-0.45, y=0.93, z=0.22, bevel=0.01)
    p.add(tube([(0.18, 0.96, -0.05), (0.38, 1.02, 0.12), (0.58, 0.97, 0.26)], 0.025, 6), "wood_light")
    p.add(cone(0.03, 0.12, 6), "ink", x=0.16, y=0.95, z=-0.07, rz=0.9)
    # paper roll along back edge (axis x)
    p.add(cyl(0.055, 0.055, 1.5, 10), "paper_white", x=-0.2, y=0.95, z=-0.42, rz=math.pi / 2)
    for sx in (-0.55, 0.75):
        p.add(cyl(0.06, 0.08, 0.16, 8), "ink", x=sx, y=0.96, z=0.32)
    return p.build()


def build_clinic():
    p = Prop("clinic")
    p.add(box(4.7, 0.25, 3.7), "stone", x=0, y=0.12, z=0, bevel=0.04)
    p.add(box(4.4, 3.0, 3.4), "clinic_wall", x=0, y=1.65, z=0, bevel=0.05)
    p.add(box(4.7, 0.22, 3.7), "frame_metal", x=0, y=3.22, z=0, bevel=0.03)
    p.add(box(2.0, 1.4, 0.08), "glass", x=-0.8, y=1.45, z=1.73)
    p.add(box(0.95, 2.1, 0.08), "glass", x=1.35, y=1.3, z=1.73)
    p.add(box(2.2, 0.12, 0.35), "teal_glow", x=-0.4, y=2.55, z=1.78, bevel=0.02)
    p.add(box(0.8, 0.22, 0.07), "teal_glow", x=0, y=2.5, z=1.79)
    p.add(box(0.22, 0.8, 0.07), "teal_glow", x=0, y=2.5, z=1.79)
    p.add(box(4.5, 0.1, 0.7), "teal_glow", x=0, y=2.32, z=1.95, rx=0.18, bevel=0.02)
    p.add(box(1.3, 0.18, 0.6), "stone", x=0.6, y=0.09, z=2.05, bevel=0.03)
    for sx in (-1, 1):
        p.add(box(0.06, 0.9, 1.2), "glass", x=sx * 2.22, y=1.9, z=0.3)
        # v4: cornice del finestrone laterale
        for dz in (-0.55, 0.0, 0.55):
            p.add(box(0.07, 0.92, 0.045), "frame_metal", x=sx * 2.24, y=1.9, z=0.3 + dz)
        p.add(box(0.07, 0.045, 1.2), "frame_metal", x=sx * 2.24, y=1.9, z=0.3)
    # v4: telaio del vetro frontale, porta scorrevole, pensilina a colonne,
    # insegna luminosa e impianti sul tetto.
    for dx in (-1.6, -1.1, -0.6, -0.1):
        p.add(box(0.05, 1.4, 0.05), "frame_metal", x=dx, y=1.45, z=1.78)
    p.add(box(2.05, 0.055, 0.06), "frame_metal", x=-0.82, y=1.45, z=1.78)
    p.add(box(1.02, 0.055, 0.07), "frame_metal", x=1.35, y=2.02, z=1.78)
    p.add(box(0.06, 2.1, 0.07), "frame_metal", x=0.84, y=1.3, z=1.78)
    p.add(box(0.9, 1.95, 0.05), "glass", x=1.37, y=1.3, z=1.75)
    for sx in (-2.05, 2.05):
        p.add(cyl(0.045, 0.055, 1.55, 8), "frame_metal", x=sx, y=0.78, z=1.98)
        p.add(cyl(0.1, 0.12, 0.08, 8), "stone", x=sx, y=0.04, z=1.98)
    p.add(box(4.5, 0.09, 0.07), "frame_metal", x=0, y=1.6, z=1.98)
    p.add(box(0.18, 1.0, 0.14), "teal_glow", x=2.42, y=2.2, z=1.15, bevel=0.02)
    p.add(box(0.045, 0.7, 0.14), "clinic_wall", x=2.55, y=2.2, z=1.15)
    p.add(box(0.26, 0.04, 0.14), "clinic_wall", x=2.42, y=2.2, z=1.15)
    for k in range(3):
        p.add(box(0.7, 0.28, 0.55), "frame_metal", x=-1.2 + k * 1.2, y=3.46, z=-0.9, bevel=0.03)
    p.add(cyl(0.18, 0.2, 0.5, 8), "frame_metal", x=1.4, y=3.52, z=-0.6)
    p.add(box(2.4, 0.05, 0.05), "frame_metal", x=0, y=3.42, z=1.55)
    return p.build()


def build_lab_pavilion():
    p = Prop("labPavilion")
    p.add(box(8.2, 0.22, 6.2), "frame_metal", x=0, y=0.11, z=0, bevel=0.04)
    p.add(box(7.6, 0.06, 5.6), "cyan_glow", x=0, y=0.24, z=0)
    for sx in (-3.8, 3.8):
        for sz in (-2.8, 2.8):
            p.add(box(0.17, 3.6, 0.17), "frame_metal", x=sx, y=1.9, z=sz, bevel=0.02)
    p.add(box(8.1, 0.18, 6.1), "frame_metal", x=0, y=3.75, z=0, bevel=0.03)
    p.add(box(7.6, 0.08, 5.6), "glass_lab", x=0, y=3.62, z=0)
    p.add(box(7.6, 2.6, 0.05), "glass_lab", x=0, y=1.9, z=-2.82)
    for sx in (-3.82, 3.82):
        p.add(box(0.05, 2.6, 5.6), "glass_lab", x=sx, y=1.9, z=0)
    for x in (-2.5, 0, 2.5):
        p.add(torus(0.7, 0.03, 24, 6), "cyan_glow", x=x, y=2.2, z=0)
        p.add(cyl(0.015, 0.015, 1.9, 5), "cyan_glow", x=x, y=1.2, z=0)
    p.add(cyl(0.3, 0.42, 1.1, 10), "frame_metal", x=0, y=0.75, z=0)
    p.add(ico(0.26, 1, 0.08, seed=4), "gold_glow", x=0, y=1.55, z=0)
    p.add(torus(1.1, 0.035, 28, 6), "cyan_glow", x=0, y=0.3, z=0)
    # v4: nervature e lucernario del tetto, basamenti colonne, consolle
    # interne con schermi, canaline e pannelli laterali.
    for k in range(7):
        x = -3.3 + k * 1.1
        p.add(box(0.07, 0.09, 6.0), "frame_metal", x=x, y=3.87, z=0)
    p.add(box(2.6, 0.06, 1.4), "cyan_glow", x=0, y=3.92, z=0)
    for sx in (-3.8, 3.8):
        for sz in (-2.8, 2.8):
            p.add(box(0.36, 0.08, 0.36), "stone_dark", x=sx, y=0.26, z=sz)
            p.add(box(0.05, 2.8, 0.05), "cyan_glow", x=sx - (0.1 if sx > 0 else -0.1), y=1.9, z=sz)
    for sx in (-2.0, 2.0):
        p.add(box(1.4, 0.68, 0.55), "frame_metal", x=sx, y=0.6, z=-1.45, bevel=0.04)
        p.add(box(1.1, 0.42, 0.04), "cyan_glow", x=sx, y=0.74, z=-1.16, rx=-0.25)
        p.add(box(0.08, 0.1, 0.4), "dark_metal", x=sx - 0.5, y=0.56, z=-1.45)
    for sx in (-3.9, 3.9):
        p.add(box(0.07, 0.12, 4.6), "frame_metal", x=sx, y=3.1, z=0)
        p.add(box(0.05, 0.06, 4.8), "teal_glow", x=sx, y=2.95, z=0)
    add_lantern(p, 0.0, 2.9, 2.2, 0.5)
    return p.build()


def build_loom():
    p = Prop("loom")
    for sx in (-1.1, 1.1):
        p.add(box(0.13, 1.85, 0.13), "wood", x=sx, y=0.92, z=-0.45, bevel=0.02)
        p.add(box(0.13, 1.85, 0.13), "wood", x=sx, y=0.92, z=0.45, bevel=0.02)
        p.add(box(0.12, 0.12, 1.05), "wood", x=sx, y=1.78, z=0)
        p.add(box(0.12, 0.12, 1.05), "wood", x=sx, y=0.28, z=0)
    p.add(cyl(0.055, 0.055, 2.3, 8), "wood_light", x=0, y=1.78, z=0, rz=math.pi / 2)
    p.add(cyl(0.055, 0.055, 2.3, 8), "wood_light", x=0, y=0.28, z=0, rz=math.pi / 2)
    # warp threads
    for i in range(13):
        x = -1.0 + i * (2.0 / 12)
        p.add(cyl(0.012, 0.012, 1.45, 4), "paper_white", x=x, y=1.03, z=0)
    # woven silk lower half with accent stripe
    p.add(box(2.0, 0.62, 0.035), "silk", x=0, y=0.62, z=0.05)
    p.add(box(2.0, 0.09, 0.04), "accent", x=0, y=0.82, z=0.06)
    p.add(box(2.2, 0.1, 0.9), "wood", x=0, y=0.12, z=0.25, bevel=0.02)
    p.add(box(1.8, 0.5, 0.35), "wood_light", x=0, y=0.42, z=0.72, bevel=0.03)
    # shuttle
    p.add(box(0.42, 0.05, 0.09), "wood_dark", x=0.7, y=1.02, z=0.12, ry=0.3, bevel=0.02)
    return p.build()


def build_delivery_bike():
    # length along x, like the procedural bike
    p = Prop("deliveryBike")
    rear, front = (-0.55, 0.24, 0), (0.55, 0.24, 0)
    seat, head, crank = (-0.32, 0.78, 0), (0.42, 0.82, 0), (0.0, 0.32, 0)
    for hub in (rear, front):
        p.add(torus(0.22, 0.04, 18, 6), "dark_metal", x=hub[0], y=hub[1], z=hub[2], rz=math.pi / 2)
        p.add(sphere(0.055, 8, 6), "gold", x=hub[0], y=hub[1], z=hub[2])
        for k in range(3):
            a = k * TAU / 3 + hub[0]
            rim = (hub[0], hub[1] + 0.2 * math.cos(a), hub[2] + 0.2 * math.sin(a))
            p.add(tube([hub, rim], 0.012, 5), "dark_metal")
    p.add(tube([rear, seat], 0.03, 6), "bike_yellow")
    p.add(tube([seat, head], 0.03, 6), "bike_yellow")
    p.add(tube([head, front], 0.028, 6), "bike_yellow")
    p.add(tube([head, crank], 0.032, 6), "bike_yellow")
    p.add(tube([crank, rear], 0.028, 6), "bike_yellow")
    p.add(tube([(head[0] - 0.05, 0.95, -0.22), (head[0] - 0.05, 0.95, 0.22)], 0.022, 6), "dark_metal")
    p.add(box(0.34, 0.08, 0.2), "dark_metal", x=seat[0], y=seat[1] + 0.08, z=0, bevel=0.02)
    p.add(box(0.55, 0.5, 0.45), "bike_yellow", x=0.52, y=0.78, z=0, bevel=0.04)
    p.add(box(0.58, 0.08, 0.48), "dark_metal", x=0.52, y=1.06, z=0, bevel=0.02)
    p.add(torus(0.11, 0.02, 14, 5), "dark_metal", x=crank[0], y=crank[1], z=0.1, rx=0)
    return p.build()


def build_rocks():
    p = Prop("rocks")
    rnd = random.Random(11)
    for i in range(9):
        x = rnd.uniform(-8, 8)
        z = rnd.uniform(-9, 9)
        r = 0.3 + (i % 4) * 0.08
        p.add(ico(r, 1, 0.18, seed=50 + i), "rock",
              x=x, y=0.1, z=z, sy=0.7, rx=rnd.uniform(0, 3), ry=rnd.uniform(0, 3), rz=rnd.uniform(0, 3))
    return p.build()


def build_sampan():
    # Barca sul canale, prua verso +x, lunghezza ~3.6 come la procedurale.
    p = Prop("sampan")
    hull_pts = [(-1.7, 0.32, 0), (-1.2, 0.18, 0.42), (-0.4, 0.10, 0.52), (0.5, 0.10, 0.5), (1.3, 0.16, 0.34), (1.8, 0.34, 0)]
    for side_z in (1, -1):
        path = [(x, y, z * side_z) for x, y, z in hull_pts]
        p.add(tube(path, 0.05, 5), "wood_dark")
    for k in range(7):
        t = k / 6
        x = -1.7 + t * 3.5
        hw = 0.42 * math.sin(math.pi * min(1.0, max(0.05, t * 1.15)))
        p.add(box(0.42, 0.06, hw * 2), "wood", x=x, y=0.34, z=0, bevel=0.02)
    p.add(box(1.4, 0.4, 0.9), "paper", x=-0.35, y=0.6, z=0, bevel=0.04)
    p.add(lathe([(0.55, 0.0), (0.62, 0.12), (0.2, 0.3), (0.0, 0.32)], 10), "roof", x=-0.35, y=0.8, z=0)
    p.add(cyl(0.015, 0.015, 1.6, 5), "wood_dark", x=1.35, y=0.5, z=-0.3, rz=0.5)
    p.add(box(0.5, 0.03, 0.18), "wood_dark", x=2.1, y=0.16, z=-0.3, rz=0.35)
    add_lantern(p, 1.35, 1.35, -0.28, 0.4)
    p.add(ico(0.3, 1, 0.12, seed=77), "foliage", x=-0.3, y=0.42, z=0.35, sy=0.5)
    # Dettaglio v3: centine della copertura, ceste di carico, pertica, corde.
    for k in range(4):
        p.add(torus(0.62, 0.022, 16, 5), "wood_light", x=-0.35, y=0.82, z=0, ry=k * 0.35, rx=math.pi / 2)
    p.add(box(0.5, 0.34, 0.4), "wood_light", x=0.55, y=0.5, z=0.16, bevel=0.03, ry=0.2)
    p.add(cyl(0.16, 0.12, 0.22, 8), "wood_light", x=0.55, y=0.78, z=0.16)
    p.add(cyl(0.02, 0.02, 2.2, 5), "wood_dark", x=0.9, y=0.7, z=-0.4, rz=1.0)
    p.add(tube([(-1.2, 0.42, 0.3), (-0.2, 0.38, 0.5), (0.6, 0.4, 0.45)], 0.012, 4), "paper_white")
    p.add(tube([(-1.2, 0.42, -0.3), (-0.2, 0.38, -0.5), (0.6, 0.4, -0.45)], 0.012, 4), "paper_white")
    p.add(ico(0.16, 1, 0.2, seed=78), "foliage_dark", x=-0.9, y=0.44, z=-0.3, sy=0.5)
    return p.build()


# ------------------------------------------------------------ nuovi prop di scena (v3)

def build_stone_lantern():
    p = Prop("stoneLantern")
    p.add(box(0.5, 0.14, 0.5), "stone", y=0.07, bevel=0.03)
    p.add(cyl(0.14, 0.2, 0.16, 8), "stone", y=0.2)
    p.add(cyl(0.07, 0.09, 0.7, 8), "stone", y=0.6)
    p.add(cyl(0.22, 0.16, 0.08, 8), "stone", y=0.98)
    p.add(box(0.32, 0.26, 0.32), "stone", y=1.15, bevel=0.02)
    p.add(box(0.22, 0.18, 0.22), "window_glow", y=1.15)
    p.add(lathe([(0.34, 0.0), (0.26, 0.1), (0.05, 0.2), (0.0, 0.22)], 8), "stone", y=1.3)
    p.add(sphere(0.06, 8, 6), "stone", y=1.55)
    p.add(cone(0.045, 0.12, 6), "stone", y=1.64)
    p.add(ico(0.1, 1, 0.2, seed=51), "foliage_dark", x=0.18, y=0.08, z=0.18, sy=0.5)
    return p.build()


def build_garden_wall():
    p = Prop("gardenWall")
    p.add(box(7.6, 0.22, 0.5), "stone", y=0.11, bevel=0.02)
    p.add(box(7.4, 2.2, 0.32), "wall", y=1.32, bevel=0.02)
    # cappello di tegole
    p.add(box(7.8, 0.12, 0.55), "roof", y=2.5, bevel=0.02)
    p.add(box(7.6, 0.1, 0.4), "roof", y=2.62, bevel=0.02)
    p.add(cyl(0.06, 0.06, 7.7, 5), "roof", y=2.7, rz=math.pi / 2)
    for ix in range(-3, 4):
        for sz in (-1, 1):
            p.add(cyl(0.05, 0.05, 0.5, 5), "roof", x=ix * 1.1, y=2.6, z=sz * 0.2, rx=math.pi / 2)
    # finestra reticolata con carta dietro
    p.add(box(1.3, 0.9, 0.05), "paper", x=-1.9, y=1.5, z=0.17)
    for k in range(-2, 3):
        p.add(box(0.05, 0.9, 0.06), "wood_dark", x=-1.9 + k * 0.28, y=1.5, z=0.18)
    p.add(box(1.3, 0.05, 0.06), "wood_dark", x=-1.9, y=1.5, z=0.18)
    p.add(box(1.4, 0.07, 0.1), "wood", x=-1.9, y=1.02, z=0.18, bevel=0.01)
    # porta lunare (apertura scura + cornice)
    p.add(cyl(0.62, 0.62, 0.06, 20), "ink", x=2.1, y=1.3, z=0.12, rx=math.pi / 2)
    p.add(torus(0.64, 0.06, 20, 6), "stone_dark", x=2.1, y=1.3, z=0.16, rx=math.pi / 2)
    p.add(box(1.1, 0.12, 0.1), "stone", x=2.1, y=0.62, z=0.3, bevel=0.02)
    p.add(ico(0.16, 1, 0.2, seed=52), "foliage_dark", x=3.2, y=2.3, z=0.1, sy=0.6)
    return p.build()


def build_bamboo():
    p = Prop("bamboo")
    rnd = random.Random(13)
    for i in range(6):
        a = i / 6 * TAU
        bx = math.cos(a) * (0.2 + rnd.uniform(0, 0.5))
        bz = math.sin(a) * (0.2 + rnd.uniform(0, 0.5))
        h = 3.4 + rnd.uniform(0, 1.8)
        lean = (rnd.uniform(-0.35, 0.35), rnd.uniform(-0.2, 0.2))
        nseg = 6
        for s in range(nseg):
            y0 = h * s / nseg
            x0 = bx + lean[0] * (s / nseg) ** 1.5
            z0 = bz + lean[1] * (s / nseg) ** 1.5
            p.add(cyl(0.045 - s * 0.004, 0.055 - s * 0.004, h / nseg - 0.03, 6), "foliage",
                  x=x0, y=y0 + h / nseg / 2, z=z0)
            p.add(torus(0.05, 0.012, 8, 4), "foliage_dark", x=x0, y=y0 + h / nseg, z=z0)
        for k in range(5):
            yy = h * (0.5 + 0.12 * k)
            ang = rnd.uniform(0, TAU)
            p.add(ico(0.28, 1, 0.25, seed=i * 7 + k), "foliage" if k % 2 else "foliage_dark",
                  x=bx + lean[0] + math.cos(ang) * 0.35, y=yy, z=bz + lean[1] + math.sin(ang) * 0.35,
                  sx=1.5, sy=0.35, sz=0.7, ry=ang)
    p.add(ico(0.5, 1, 0.15, seed=99), "foliage_dark", y=0.12, sy=0.4)
    return p.build()


def build_lotus():
    p = Prop("lotus")
    rnd = random.Random(17)
    for i in range(7):
        r = 0.25 + rnd.uniform(0, 0.2)
        x, z = rnd.uniform(-1.1, 1.1), rnd.uniform(-1.1, 1.1)
        p.add(cyl(r, r * 1.02, 0.02, 9), "foliage" if i % 2 else "foliage_dark",
              x=x, y=0.16, z=z, ry=rnd.uniform(0, 3), bevel=0.008)
    for i in range(3):
        a = i / 3 * TAU + 0.4
        x, z = math.cos(a) * 0.7, math.sin(a) * 0.7
        p.add(cyl(0.02, 0.02, 0.5, 4), "foliage_dark", x=x, y=0.4, z=z)
        for k in range(5):
            ang = k / 5 * TAU
            p.add(ico(0.09, 1, 0.2, seed=80 + i * 5 + k), "accent",
                  x=x + math.cos(ang) * 0.08, y=0.65, z=z + math.sin(ang) * 0.08, sy=1.4)
        p.add(ico(0.05, 1), "gold_glow", x=x, y=0.68, z=z)
        p.add(cyl(0.05, 0.07, 0.05, 6), "foliage_dark", x=x, y=0.62, z=z)
    return p.build()


def build_banner():
    p = Prop("banner")
    p.add(box(0.4, 0.16, 0.4), "stone", y=0.08, bevel=0.02)
    p.add(cyl(0.05, 0.07, 3.2, 6), "wood_dark", y=1.68)
    p.add(box(0.9, 0.06, 0.06), "wood_dark", x=0.42, y=3.2, rz=0.04, bevel=0.01)
    p.add(box(0.62, 1.9, 0.03), "accent", x=0.62, y=2.2, bevel=0.01)
    p.add(box(0.62, 0.06, 0.05), "gold", x=0.62, y=3.14)
    p.add(box(0.5, 0.5, 0.04), "paper_white", x=0.62, y=2.4, z=0.03)
    p.add(torus(0.08, 0.012, 10, 5), "gold", x=0.62, y=1.24, z=0.0, rx=math.pi / 2)
    for k in range(3):
        px = 0.56 + k * 0.06
        p.add(tube([(px, 1.22, 0), (px, 1.05, 0.02), (px, 0.95, 0)], 0.008, 4), "accent")
    return p.build()


def build_pagoda():
    p = Prop("pagoda")
    p.add(box(2.6, 0.3, 2.6), "stone", y=0.15, bevel=0.03)
    for tier in range(5):
        y = 0.3 + tier * 1.5
        s = 1.0 - tier * 0.14
        p.add(box(1.6 * s, 1.0, 1.6 * s), "wall", y=y + 0.5, bevel=0.02)
        p.add(box(0.5 * s, 0.7 * s, 0.06), "window_glow", x=0, y=y + 0.55, z=0.82 * s)
        p.add(lathe([(1.5 * s, 0.0), (1.1 * s, 0.22), (0.35 * s, 0.45), (0.0, 0.5)], 4),
              "roof", y=y + 1.0, ry=math.pi / 4)
        for sx in (-1, 1):
            for sz in (-1, 1):
                p.add(cone(0.05, 0.3, 4), "roof", x=sx * 1.3 * s, y=y + 1.18, z=sz * 1.3 * s,
                      rz=sx * 1.0, rx=-sz * 0.6)
        for sx in (-1, 1):
            p.add(cyl(0.02, 0.02, 0.5, 4), "gold", x=sx * 1.55 * s, y=y + 1.05, z=0, rz=math.pi / 2)
    p.add(cyl(0.02, 0.06, 1.2, 6), "gold", y=8.0)
    for k in range(3):
        p.add(sphere(0.07, 8, 6), "gold", y=8.2 + k * 0.18)
    return p.build()


def build_grass_tufts():
    # Scatter deterministico sulle rive: niente sentiero, stagno koi, spawn.
    p = Prop("grassTufts")
    rnd = random.Random(31)
    placed = 0
    attempts = 0
    while placed < 150 and attempts < 3000:
        attempts += 1
        x = rnd.uniform(-24, 24)
        z = rnd.uniform(-4.8, 11.5)
        if abs(x) < 2.4:
            continue
        if math.hypot(x, z - 1) < 1.8:
            continue
        if math.hypot(x, z) < 3.4:
            continue
        for b in range(3):
            h = rnd.uniform(0.16, 0.3)
            p.add(cone(0.032, h, 5), "foliage" if (placed + b) % 2 else "foliage_dark",
                  x=x + rnd.uniform(-0.05, 0.05), y=h / 2, z=z + rnd.uniform(-0.05, 0.05),
                  rx=rnd.uniform(-0.25, 0.25), rz=rnd.uniform(-0.25, 0.25))
        if placed % 9 == 0:
            p.add(ico(0.035, 1, 0.1, seed=placed), "accent" if placed % 18 == 0 else "gold_glow",
                  x=x, y=0.3, z=z)
        placed += 1
    return p.build()


def build_lily_pads():
    p = Prop("lilyPads")
    rnd = random.Random(41)
    spots = []
    attempts = 0
    while len(spots) < 14 and attempts < 500:
        attempts += 1
        x = rnd.uniform(-20, 20)
        z = rnd.uniform(-11.4, -6.8)
        if abs(x) < 2.4:
            continue
        if any(math.hypot(x - sx, z - sz) < 1.1 for sx, sz in spots):
            continue
        spots.append((x, z))
    for i, (x, z) in enumerate(spots):
        r = rnd.uniform(0.18, 0.34)
        p.add(cyl(r, r * 1.05, 0.025, 9), "foliage" if i % 2 else "foliage_dark",
              x=x, y=0.16, z=z, ry=rnd.uniform(0, 3), bevel=0.008)
        if i % 5 == 2:
            p.add(ico(0.07, 1, 0.1, seed=70 + i), "accent", x=x, y=0.23, z=z, sy=0.8)
    return p.build()


# ------------------------------------------------------------ characters (segmented parts)
# One node per rig part: char-<id>-torso/-head/-arm/-leg. Origins match the
# rig pivots in characters.ts (head group at y1.46, arms at (±0.3,1.26,0),
# legs at (±0.12,0.78,0)); geometry is written relative to those pivots.

CHAR_IDS = ["mei", "nainai", "hao7", "chen", "feng", "shen", "zhou"]


def hair_lock(p, pts, r0=0.042, r1=0.014, side_seg=6, mat="hair"):
    """Ciocca di capelli affusolata lungo una curva."""
    p.add(tube(pts, lambda t: r0 * (1 - t) + r1 * t, side_seg), mat)


def add_hand(p, x, y, z, side=1, s=1.0, mat_name="skin"):
    """Mano v4: palmo, quattro dita leggermente ricurve e pollice."""
    p.add(sphere(0.05 * s, 10, 7), mat_name, x=x, y=y, z=z, sx=0.78, sy=1.05, sz=0.46)
    for k in range(4):
        fx = x + (k - 1.5) * 0.021 * s
        length = (0.082 - abs(k - 1.35) * 0.011) * s
        p.add(tube([(fx, y + 0.03 * s, z + 0.004 * s),
                    (fx + 0.003 * side * s, y + 0.03 * s - length * 0.6, z + 0.014 * s),
                    (fx + 0.002 * side * s, y + 0.03 * s - length, z + 0.026 * s)], 0.0082 * s, 5), mat_name)
    p.add(tube([(x + 0.03 * s * side, y - 0.002 * s, z + 0.022 * s),
                (x + 0.042 * s * side, y + 0.028 * s, z + 0.048 * s),
                (x + 0.036 * s * side, y + 0.058 * s, z + 0.054 * s)], 0.0102 * s, 5), mat_name)


def add_face_v4(p, cid, jaw=1.0):
    """Volto scolpito: cranio con mascella, orecchie, occhi con iride e
    palpebra, sopracciglia, naso a dorso, labbra. Stessi ingombri di prima."""
    # collo
    p.add(cyl(0.082, 0.1, 0.2, 12), "skin", x=0, y=-0.1, z=-0.01)
    # cranio/mascella (lathe rastremato, leggermente più stretto sul davanti)
    prof = [(0.0, -0.165), (0.058, -0.158), (0.098, -0.132), (0.124 * jaw, -0.092),
            (0.144 * jaw, -0.035), (0.158, 0.03), (0.168, 0.09), (0.164, 0.15),
            (0.14, 0.208), (0.094, 0.252), (0.045, 0.27), (0.0, 0.274)]
    p.add(lathe(prof, 18), "skin", x=0, y=0, z=0, sz=0.92)
    for sx in (-1, 1):
        # orecchie
        p.add(sphere(0.05, 10, 7), "skin", x=sx * 0.168, y=0.025, z=-0.012, sx=0.34, sy=1.0, sz=0.68)
        p.add(sphere(0.024, 8, 6), "skin", x=sx * 0.182, y=0.028, z=0.0, sx=0.4, sy=1.1, sz=0.6)
        # occhio: sclera, iride, luce, palpebra superiore e sopracciglio
        p.add(sphere(0.033, 12, 8), "eye_white", x=sx * 0.062, y=0.05, z=0.142, sx=1.02, sy=0.72, sz=0.42)
        p.add(sphere(0.0175, 10, 7), "iris", x=sx * 0.062, y=0.05, z=0.16, sx=1.0, sy=1.0, sz=0.45)
        p.add(sphere(0.005, 6, 5), "eye_white", x=sx * 0.056, y=0.057, z=0.168)
        p.add(tube([(sx * 0.026, 0.076, 0.151), (sx * 0.064, 0.09, 0.156), (sx * 0.1, 0.07, 0.141)], 0.0065, 5), "hair")
        p.add(tube([(sx * 0.024, 0.108, 0.156), (sx * 0.064, 0.119, 0.158), (sx * 0.104, 0.108, 0.144)],
                   lambda t: 0.0085 * (1 - t * 0.55), 5), "hair")
    # naso: dorso, punta e narici
    p.add(tube([(0, 0.07, 0.152), (0, 0.02, 0.176), (0, -0.018, 0.183), (0, -0.034, 0.164)],
               lambda t: 0.013 + 0.012 * math.sin(t * math.pi * 0.85), 7), "skin")
    for sx in (-1, 1):
        p.add(sphere(0.014, 7, 5), "skin", x=sx * 0.019, y=-0.034, z=0.162, sx=0.85, sy=0.7, sz=0.75)
        # zigomi morbidi
        p.add(sphere(0.045, 10, 7), "skin", x=sx * 0.088, y=-0.005, z=0.108, sx=0.7, sy=0.65, sz=0.42)
    # labbra
    p.add(tube([(-0.04, -0.074, 0.15), (-0.018, -0.066, 0.164), (0, -0.07, 0.167),
                (0.018, -0.066, 0.164), (0.04, -0.074, 0.15)], 0.0085, 6), "lip")
    p.add(tube([(-0.03, -0.086, 0.154), (0, -0.092, 0.164), (0.03, -0.086, 0.154)],
               lambda t: 0.009 + 0.004 * math.sin(t * math.pi), 6), "lip")


def _char_head(cid):
    def build():
        p = Prop(f"char-{cid}-head")
        if cid == "hao7":
            # Testa robot v4: calotta metallica con giunzioni, dischi orecchie,
            # pannello mento, antenne e branchie laterali; il visore è il nodo
            # a parte char-hao7-visor (pulsato a runtime).
            p.add(sphere(0.19, 18, 12), "metal_light", x=0, y=0.08, z=0, sx=0.96, sy=1.06, sz=0.94)
            p.add(torus(0.142, 0.016, 20, 6), "metal_mid", x=0, y=0.055, z=-0.01, rx=math.pi / 2, sx=1.0, sz=0.94)
            p.add(torus(0.075, 0.012, 18, 5), "joint_dark", x=0, y=0.16, z=-0.05, rx=math.pi / 2)
            p.add(box(0.14, 0.05, 0.06), "metal_mid", x=0, y=-0.085, z=0.155, bevel=0.015)
            p.add(box(0.06, 0.012, 0.02), "cyan_glow", x=0, y=-0.086, z=0.19)
            p.add(cyl(0.05, 0.06, 0.12, 10), "joint_dark", x=0, y=-0.13, z=-0.01)
            for sx in (-1, 1):
                p.add(cyl(0.075, 0.075, 0.055, 14), "metal_mid", x=sx * 0.19, y=0.055, z=0, rz=math.pi / 2)
                p.add(cyl(0.045, 0.045, 0.064, 12), "metal_light", x=sx * 0.196, y=0.055, z=0, rz=math.pi / 2)
                p.add(cyl(0.022, 0.022, 0.07, 10), "cyan_glow", x=sx * 0.2, y=0.055, z=0, rz=math.pi / 2)
                for k in range(3):
                    p.add(box(0.02, 0.055, 0.03), "joint_dark", x=sx * 0.172, y=0.02 - k * 0.03, z=-0.09, rz=sx * 0.2)
            p.add(cyl(0.011, 0.013, 0.3, 6), "metal_mid", x=0, y=0.38, z=-0.02)
            p.add(sphere(0.038, 10, 7), "gold_glow", x=0, y=0.54, z=-0.02)
            p.add(torus(0.028, 0.007, 12, 5), "metal_mid", x=0, y=0.47, z=-0.02, rx=math.pi / 2)
            return p.build()

        add_face_v4(p, cid, jaw={"chen": 1.04, "nainai": 0.95}.get(cid, 1.0))
        # calotta di capelli con ciocche laterali e frangia (v4)
        p.add(sphere(0.2, 18, 10), "hair", x=0, y=0.165, z=-0.052, sx=0.99, sy=1.0, sz=0.98)
        for sx in (-1, 1):
            hair_lock(p, [(sx * 0.165, 0.17, 0.02), (sx * 0.185, 0.06, 0.035), (sx * 0.175, -0.05, 0.025)],
                      0.04, 0.014)
            hair_lock(p, [(sx * 0.14, 0.24, 0.04), (sx * 0.15, 0.12, 0.09), (sx * 0.14, 0.02, 0.085)],
                      0.036, 0.012)
        if cid == "mei":
            # frangia divisa, ciocche che incorniciano il viso, forcina e coda
            hair_lock(p, [(0.05, 0.27, 0.1), (0.1, 0.2, 0.14), (0.135, 0.11, 0.115)], 0.042, 0.012)
            hair_lock(p, [(-0.04, 0.27, 0.105), (-0.09, 0.205, 0.145), (-0.135, 0.12, 0.115)], 0.04, 0.012)
            hair_lock(p, [(0.01, 0.275, 0.12), (0.03, 0.21, 0.158), (0.045, 0.15, 0.148)], 0.03, 0.01)
            hair_lock(p, [(-0.02, 0.275, 0.12), (-0.045, 0.22, 0.155), (-0.075, 0.16, 0.14)], 0.03, 0.01)
            # La coda è un nodo a parte (char-mei-ponytail), animata a runtime.
            p.add(sphere(0.05, 10, 7), "gold", x=0.03, y=0.29, z=-0.145)
            p.add(torus(0.034, 0.012, 12, 5), "gold", x=0.03, y=0.272, z=-0.13, rx=math.pi / 2)
            p.add(box(0.12, 0.028, 0.035), "gold_glow", x=0.045, y=0.2, z=0.128, rz=0.35)
        elif cid == "nainai":
            # capelli grigi raccolti, ciuffi davanti alle orecchie, chignon e spillone
            p.add(sphere(0.112, 14, 9), "hair", x=0.01, y=0.295, z=-0.095, sx=1.0, sy=0.82, sz=1.0)
            p.add(torus(0.07, 0.022, 14, 6), "hair", x=0.01, y=0.285, z=-0.095, rx=0.45)
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.11, 0.26, 0.05), (sx * 0.155, 0.14, 0.07), (sx * 0.14, 0.02, 0.06)], 0.035, 0.012)
            hair_lock(p, [(0.0, 0.275, 0.1), (0.055, 0.235, 0.135), (0.1, 0.17, 0.12)], 0.032, 0.011)
            p.add(cyl(0.011, 0.011, 0.32, 6), "gold", x=0.12, y=0.27, z=-0.07, rz=0.7)
            p.add(sphere(0.024, 8, 6), "gold_glow", x=0.235, y=0.325, z=-0.07)
        elif cid == "chen":
            # barba folta a strati, baffi e capelli lunghi raccolti
            for k in range(5):
                sx = (k - 2) / 2
                hair_lock(p, [(sx * 0.085, -0.05, 0.1), (sx * 0.075, -0.115, 0.125), (sx * 0.045, -0.19, 0.115)],
                          0.036, 0.014)
            hair_lock(p, [(0.0, -0.065, 0.145), (0.0, -0.15, 0.14), (0.0, -0.235, 0.105)], 0.045, 0.016)
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.012, -0.058, 0.157), (sx * 0.04, -0.068, 0.15), (sx * 0.066, -0.09, 0.132)], 0.012, 0.006)
                hair_lock(p, [(sx * 0.14, 0.24, 0.02), (sx * 0.175, 0.1, 0.03), (sx * 0.17, -0.08, 0.02)], 0.038, 0.014)
            p.add(sphere(0.075, 12, 8), "hair", x=0, y=0.3, z=-0.1, sy=0.85)
        elif cid == "shen":
            # capelli bianchi pettinati indietro con nuca raccolta
            hair_lock(p, [(0.0, 0.28, 0.09), (0.0, 0.25, 0.14), (0.0, 0.21, 0.155)], 0.034, 0.014)
            for sx in (-1, 1):
                hair_lock(p, [(sx * 0.07, 0.27, 0.08), (sx * 0.12, 0.22, 0.12), (sx * 0.15, 0.14, 0.1)], 0.036, 0.012)
                hair_lock(p, [(sx * 0.16, 0.17, 0.0), (sx * 0.185, 0.07, -0.01), (sx * 0.16, -0.03, -0.01)], 0.038, 0.013)
            p.add(sphere(0.09, 12, 8), "hair", x=0, y=0.3, z=-0.1, sx=1.0, sy=0.8, sz=0.9)
            p.add(torus(0.05, 0.014, 12, 5), "joint_dark", x=0, y=0.3, z=-0.1, rx=0.5)
        elif cid == "zhou":
            # capelli corti ordinati, occhiali con ponticello e stanghette
            for k in range(3):
                hair_lock(p, [(0.03 * (k - 1), 0.285, 0.105), (0.05 * (k - 1), 0.24, 0.15), (0.06 * (k - 1), 0.185, 0.152)],
                          0.032, 0.012)
            for sx in (-1, 1):
                p.add(torus(0.05, 0.008, 16, 5), "joint_dark", x=sx * 0.064, y=0.05, z=0.185, rx=math.pi / 2, sx=1.05)
                p.add(tube([(sx * 0.112, 0.055, 0.18), (sx * 0.165, 0.06, 0.13), (sx * 0.18, 0.055, 0.02)], 0.006, 4), "joint_dark")
            p.add(tube([(-0.022, 0.062, 0.188), (0, 0.068, 0.192), (0.022, 0.062, 0.188)], 0.006, 4), "joint_dark")
        elif cid == "feng":
            # ciuffi corti scompigliati e fascia luminosa
            for k in range(5):
                a = (k - 2) * 0.42
                hair_lock(p, [(math.sin(a) * 0.08, 0.285, 0.06 - abs(a) * 0.03),
                              (math.sin(a) * 0.13, 0.31, 0.1 - abs(a) * 0.04),
                              (math.sin(a) * 0.16, 0.29, 0.12 - abs(a) * 0.05)], 0.034, 0.01)
            p.add(box(0.25, 0.045, 0.035), "cyan_glow", x=0, y=0.165, z=0.168, rz=0.06)
            p.add(box(0.16, 0.02, 0.04), "joint_dark", x=0, y=0.165, z=0.18, rz=0.06)
        return p.build()
    return build


def _char_torso(cid):
    def build():
        p = Prop(f"char-{cid}-torso")
        p.add(cyl(0.24, 0.32, 0.62, 12), "cloth", x=0, y=1.05, z=0)
        p.add(box(0.48, 0.52, 0.29), "cloth2", x=0, y=1.09, z=0, bevel=0.05)
        p.add(sphere(0.27, 12, 8), "cloth2", x=0, y=1.27, z=0, sx=1.15, sy=0.55, sz=0.85)
        p.add(torus(0.13, 0.035, 14, 6), "cloth2", x=0, y=1.38, z=0)
        p.add(cyl(0.30, 0.33, 0.09, 12), "pants", x=0, y=0.78, z=0)
        # v3: colletto 交领 incrociato, cintura annodata con nappe, orlo ricamato.
        for sx, rz in ((-1, 0.55), (1, -0.55)):
            p.add(box(0.22, 0.028, 0.05), "cloth2", x=sx * 0.08, y=1.33, z=0.135, rz=rz, bevel=0.005)
            p.add(box(0.18, 0.02, 0.04), "gold", x=sx * 0.1, y=1.36, z=0.14, rz=rz)
        p.add(box(0.12, 0.06, 0.05), "accent", x=0.05, y=1.02, z=0.165, bevel=0.01)
        p.add(tube([(0.05, 1.0, 0.165), (0.1, 0.84, 0.18), (0.05, 0.68, 0.16)], 0.011, 4), "accent")
        p.add(cyl(0.315, 0.335, 0.05, 12), "accent", x=0, y=0.74, z=0)
        if cid in ("mei", "nainai", "shen", "zhou"):
            p.add(lathe([(0.36, 0.60), (0.40, 0.76), (0.34, 0.94)], 12), "cloth2", x=0, y=0, z=0)
        if cid == "mei":
            p.add(tube([(-0.18, 1.32, 0.15), (0.16, 0.88, 0.17)], 0.028, 6), "pants")
            p.add(box(0.16, 0.2, 0.08), "pants", x=0.24, y=0.88, z=0.1, bevel=0.02)
        elif cid == "nainai":
            p.add(lathe([(0.31, 1.02), (0.39, 1.20), (0.35, 1.34)], 12), "cloth", x=0, y=0, z=0)
            p.add(sphere(0.05, 8, 6), "gold", x=0, y=1.12, z=0.24)
        elif cid == "hao7":
            p.add(box(0.38, 0.24, 0.26), "metal_mid", x=0, y=1.20, z=0.02, bevel=0.03)
            p.add(torus(0.12, 0.025, 16, 6), "cyan_glow", x=0, y=1.16, z=0.19, rx=math.pi / 2)
            for wy in (0.84, 0.94):
                p.add(cyl(0.29, 0.29, 0.05, 12), "metal_mid", x=0, y=wy, z=0)
            p.add(cyl(0.09, 0.11, 0.14, 10), "joint_dark", x=0, y=1.36, z=0)
            for sx in (-1, 1):
                p.add(cyl(0.09, 0.09, 0.06, 10), "metal_mid", x=sx * 0.29, y=1.27, z=0, rz=math.pi / 2)
        elif cid == "chen":
            p.add(box(0.4, 0.55, 0.05), "cloth2", x=0, y=0.95, z=0.16, bevel=0.02)
            p.add(box(0.18, 0.24, 0.1), "wood_light", x=0.3, y=0.85, z=0.06, ry=0.2, bevel=0.02)
            p.add(cyl(0.045, 0.045, 0.4, 8), "wood_light", x=-0.28, y=1.05, z=0.08, rz=0.5)
        elif cid == "feng":
            p.add(box(0.34, 0.18, 0.12), "pants", x=0, y=1.18, z=0.19, bevel=0.02)
            p.add(box(0.12, 0.05, 0.03), "cyan_glow", x=0, y=1.18, z=0.26)
            p.add(tube([(-0.2, 1.32, 0.16), (0.14, 0.86, 0.18)], 0.025, 6), "pants")
            p.add(box(0.3, 0.34, 0.12), "pants", x=-0.31, y=0.88, z=0.04, ry=0.15, bevel=0.03)
        elif cid == "shen":
            p.add(box(0.18, 0.26, 0.03), "teal_glow", x=0, y=1.10, z=0.17)
        elif cid == "zhou":
            p.add(box(0.16, 0.34, 0.03), "window_cool", x=0, y=1.10, z=0.17)
        # v4: giacca incrociata a doppio strato, pieghe della gonna e nodo dietro.
        if cid != "hao7":
            for sx, rz in ((-1, 0.62), (1, -0.62)):
                p.add(box(0.17, 0.44, 0.045), "cloth", x=sx * 0.13, y=1.13, z=0.142,
                      rz=rz, bevel=0.008)
            p.add(cyl(0.305, 0.325, 0.07, 14), "cloth", x=0, y=0.985, z=0)
            p.add(torus(0.07, 0.024, 12, 5), "accent", x=0, y=0.99, z=-0.31, rx=math.pi / 2)
            for sx in (-1, 1):
                p.add(tube([(sx * 0.03, 0.95, -0.33), (sx * 0.06, 0.82, -0.35), (sx * 0.04, 0.7, -0.32)],
                           0.015, 5), "accent")
        if cid in ("mei", "nainai", "shen", "zhou"):
            for k in range(10):
                a = k / 10 * TAU
                if abs(math.sin(a)) < 0.25 and math.cos(a) < 0:
                    continue
                px, pz = math.cos(a) * 0.36, math.sin(a) * 0.36
                p.add(tube([(math.cos(a) * 0.33, 0.9, math.sin(a) * 0.33), (px, 0.76, pz),
                            (math.cos(a) * 0.355, 0.61, math.sin(a) * 0.355)], 0.0085, 4), "cloth2")
        if cid == "hao7":
            for wy in (0.66, 0.73, 0.8):
                p.add(cyl(0.235, 0.25, 0.045, 14), "joint_dark", x=0, y=wy, z=0)
            p.add(box(0.3, 0.2, 0.08), "metal_light", x=0, y=1.27, z=-0.19, bevel=0.03)
            for sx in (-1, 1):
                p.add(box(0.025, 0.34, 0.02), "cyan_glow", x=sx * 0.22, y=1.13, z=0.15)
                p.add(cyl(0.05, 0.05, 0.09, 10), "metal_light", x=sx * 0.27, y=1.0, z=0.06, rz=math.pi / 2)
        if cid == "shen":
            for sx in (-1, 1):
                p.add(box(0.05, 0.34, 0.035), "cloth2", x=sx * 0.13, y=1.13, z=0.155, rz=-sx * 0.35, bevel=0.008)
            p.add(box(0.04, 0.12, 0.02), "joint_dark", x=0.17, y=1.12, z=0.168)
            p.add(sphere(0.022, 8, 6), "gold", x=0.17, y=1.2, z=0.172)
        if cid == "zhou":
            p.add(box(0.03, 0.42, 0.025), "gold", x=0, y=1.1, z=0.169)
            p.add(box(0.18, 0.07, 0.03), "joint_dark", x=0.15, y=0.95, z=0.165, bevel=0.008)
        return p.build()
    return build


def _char_arm(cid):
    def build():
        p = Prop(f"char-{cid}-arm")
        if cid == "hao7":
            p.add(sphere(0.088, 14, 10), "metal_mid", x=0, y=-0.015, z=0)
            p.add(cyl(0.078, 0.062, 0.34, 14), "metal_light", x=0, y=-0.2, z=0)
            p.add(torus(0.07, 0.014, 14, 6), "joint_dark", x=0, y=-0.16, z=0)
            p.add(sphere(0.068, 12, 9), "joint_dark", x=0, y=-0.4, z=0)
            p.add(cyl(0.056, 0.05, 0.24, 12), "metal_mid", x=0, y=-0.5, z=0)
            p.add(torus(0.052, 0.012, 12, 5), "cyan_glow", x=0, y=-0.42, z=0)
            p.add(cyl(0.05, 0.055, 0.045, 12), "joint_dark", x=0, y=-0.63, z=0)
            add_hand(p, 0, -0.645, 0, s=0.9, mat_name="metal_mid")
            return p.build()
        p.add(sphere(0.096, 14, 10), "cloth", x=0, y=-0.02, z=0, sy=0.9)
        p.add(cyl(0.09, 0.07, 0.36, 14), "cloth", x=0, y=-0.2, z=0)
        # pieghe della manica e gomito
        p.add(torus(0.082, 0.015, 14, 5), "cloth", x=0.006, y=-0.17, z=0, rz=0.12)
        p.add(sphere(0.072, 12, 9), "cloth", x=0, y=-0.39, z=0)
        p.add(cyl(0.066, 0.054, 0.2, 12), "cloth", x=0, y=-0.48, z=0)
        p.add(torus(0.06, 0.017, 14, 6), "cloth2", x=0, y=-0.575, z=0)
        p.add(torus(0.066, 0.016, 14, 6), "cloth2", x=0, y=-0.4, z=0)
        p.add(cyl(0.046, 0.052, 0.11, 12), "skin", x=0, y=-0.62, z=0)
        add_hand(p, 0, -0.675, 0.004, s=0.92, mat_name="skin")
        if cid == "mei":
            p.add(box(0.085, 0.025, 0.03), "cloth2", x=0, y=-0.56, z=0.065, rz=0.1)
            p.add(sphere(0.018, 7, 5), "gold", x=0, y=-0.545, z=0.07)
        elif cid == "feng":
            p.add(cyl(0.062, 0.06, 0.03, 12), "cyan_glow", x=0, y=-0.59, z=0)
        elif cid == "shen":
            p.add(box(0.03, 0.16, 0.02), "joint_dark", x=0.055, y=-0.36, z=0.04, ry=0.3)
            p.add(sphere(0.014, 6, 5), "gold", x=0.07, y=-0.43, z=0.045)
        elif cid == "nainai":
            p.add(torus(0.062, 0.011, 12, 5), "gold", x=0, y=-0.565, z=0)
        elif cid == "zhou":
            p.add(torus(0.058, 0.01, 12, 5), "cyan_glow", x=0, y=-0.57, z=0)
        return p.build()
    return build


def _char_leg(cid):
    def build():
        p = Prop(f"char-{cid}-leg")
        if cid == "hao7":
            p.add(sphere(0.092, 14, 10), "metal_mid", x=0, y=-0.015, z=0)
            p.add(cyl(0.084, 0.068, 0.34, 14), "metal_light", x=0, y=-0.185, z=0)
            p.add(torus(0.074, 0.014, 14, 6), "joint_dark", x=0, y=-0.13, z=0)
            p.add(sphere(0.072, 12, 9), "joint_dark", x=0, y=-0.375, z=0)
            p.add(cyl(0.062, 0.056, 0.3, 12), "metal_mid", x=0, y=-0.535, z=0)
            p.add(torus(0.06, 0.014, 14, 6), "cyan_glow", x=0, y=-0.44, z=0)
            p.add(box(0.14, 0.09, 0.28), "metal_light", x=0, y=-0.72, z=0.045, bevel=0.03)
            p.add(sphere(0.07, 12, 8), "metal_light", x=0, y=-0.725, z=0.15, sx=0.95, sy=0.62, sz=0.9)
            p.add(box(0.15, 0.035, 0.31), "joint_dark", x=0, y=-0.777, z=0.05, bevel=0.01)
            p.add(box(0.1, 0.025, 0.03), "cyan_glow", x=0, y=-0.705, z=0.185)
            p.add(box(0.11, 0.07, 0.04), "metal_mid", x=0, y=-0.72, z=-0.095)
            return p.build()
        p.add(cyl(0.10, 0.075, 0.66, 14), "pants", x=0, y=-0.33, z=0)
        # pieghe dei pantaloni, ginocchio e risvolto
        p.add(torus(0.09, 0.014, 14, 5), "pants", x=0.004, y=-0.2, z=0.01, rx=0.1)
        p.add(sphere(0.076, 12, 9), "pants", x=0, y=-0.36, z=0.015, sy=0.9)
        p.add(torus(0.074, 0.014, 14, 5), "pants", x=-0.003, y=-0.52, z=0.01, rx=-0.08)
        p.add(torus(0.08, 0.018, 14, 5), "pants", x=0, y=-0.63, z=0)
        p.add(cyl(0.045, 0.05, 0.09, 12), "skin", x=0, y=-0.68, z=0)
        # scarpa: tomaia, punta arrotondata, tallone, suola e stringhe
        p.add(box(0.125, 0.08, 0.21), "shoe_dark", x=0, y=-0.725, z=0.03, bevel=0.03)
        p.add(sphere(0.062, 12, 8), "shoe_dark", x=0, y=-0.735, z=0.145, sx=0.98, sy=0.68, sz=1.0)
        p.add(box(0.115, 0.075, 0.08), "shoe_dark", x=0, y=-0.725, z=-0.075, bevel=0.025)
        p.add(box(0.14, 0.032, 0.31), "eye_dark", x=0, y=-0.778, z=0.035, bevel=0.01)
        for k in range(3):
            p.add(box(0.075, 0.012, 0.016), "cloth2" if cid == "feng" else "gold",
                  x=0, y=-0.685 - k * 0.018, z=0.06 + k * 0.05)
        return p.build()
    return build


def build_mei_ponytail():
    p = Prop("char-mei-ponytail")
    # coda a più ciocche con elastico dorato e nappe (nodo animato a runtime)
    p.add(tube([(0.03, 0.0, -0.16), (0.085, -0.16, -0.255), (0.12, -0.36, -0.265), (0.125, -0.56, -0.215)],
               lambda t: 0.07 * (1 - t) + 0.022, 9), "hair")
    p.add(tube([(-0.032, 0.01, -0.17), (-0.02, -0.2, -0.29), (0.02, -0.42, -0.3), (0.04, -0.55, -0.25)],
               lambda t: 0.036 * (1 - t) + 0.012, 7), "hair")
    p.add(tube([(0.09, 0.01, -0.15), (0.14, -0.16, -0.21), (0.17, -0.34, -0.2), (0.16, -0.46, -0.17)],
               lambda t: 0.032 * (1 - t) + 0.012, 7), "hair")
    p.add(torus(0.045, 0.015, 14, 6), "gold", x=0.03, y=0.01, z=-0.155, rx=0.35)
    p.add(sphere(0.05, 10, 7), "gold", x=0.03, y=0.005, z=-0.155)
    p.add(tube([(0.03, -0.03, -0.18), (0.055, -0.14, -0.24), (0.05, -0.24, -0.25)], 0.01, 4), "accent")
    return p.build()


def build_hao7_visor():
    p = Prop("char-hao7-visor")
    # Visore curvo a tre pannelli con emettitori laterali (pulsato a runtime).
    p.add(box(0.17, 0.095, 0.055), "cyan_glow", x=0, y=0.105, z=0.175, bevel=0.02)
    for sx in (-1, 1):
        p.add(box(0.075, 0.085, 0.055), "cyan_glow", x=sx * 0.108, y=0.103, z=0.158, ry=-sx * 0.42, bevel=0.02)
        p.add(box(0.06, 0.02, 0.03), "metal_light", x=sx * 0.115, y=0.16, z=0.135, ry=-sx * 0.42)
        p.add(box(0.02, 0.05, 0.035), "metal_mid", x=sx * 0.165, y=0.1, z=0.11, ry=-sx * 0.5)
    p.add(box(0.3, 0.022, 0.04), "metal_light", x=0, y=0.062, z=0.17, bevel=0.008)
    p.add(box(0.12, 0.02, 0.03), "cyan_glow", x=0, y=-0.052, z=0.18)
    return p.build()


def build_chen_exo():
    p = Prop("char-chen-exo")
    # esoscheletro del braccio destro: fasce, giunti e attuatore dorato
    p.add(torus(0.11, 0.026, 18, 6), "gold", x=0, y=-0.2, z=0)
    p.add(torus(0.085, 0.018, 16, 5), "gold", x=0, y=-0.34, z=0)
    p.add(tube([(0.105, -0.05, 0.02), (0.115, -0.2, 0.05), (0.105, -0.35, 0.02)], 0.02, 6), "gold")
    p.add(sphere(0.034, 10, 7), "joint_dark", x=0.115, y=-0.2, z=0.05)
    p.add(sphere(0.026, 8, 6), "gold_glow", x=0.115, y=-0.2, z=0.07)
    p.add(tube([(0.0, -0.3, -0.085), (0.0, -0.08, -0.085)], 0.014, 5), "joint_dark")
    return p.build()


def _char_builders():
    out = []
    for cid in CHAR_IDS:
        out += [_char_torso(cid), _char_head(cid), _char_arm(cid), _char_leg(cid)]
    out += [build_chen_exo, build_mei_ponytail, build_hao7_visor]
    return out


BUILDERS = [
    build_embankment, build_stone_path, build_bridge, build_skyline,
    build_house, build_willow, build_lantern, build_lantern_post, build_bush,
    build_tea_house, build_calligraphy_table, build_clinic, build_lab_pavilion,
    build_loom, build_delivery_bike, build_rocks, build_grass_tufts, build_lily_pads,
    build_sampan, build_stone_lantern, build_garden_wall, build_bamboo,
    build_lotus, build_banner, build_pagoda,
] + _char_builders()


def bake_ao(ob, ground=True):
    """AO in Cycles (target VERTEX_COLORS) dentro l'attributo 'Col' di shade
    grigio 0.45..1, come games/bucio: i materiali restano, il colore è
    moltiplicato dai vertici a runtime. Gli altri oggetti sono nascosti."""
    sc = bpy.context.scene
    me = ob.data
    if 'Col' in me.color_attributes:
        return
    attr = me.color_attributes.new('AO', 'BYTE_COLOR', 'POINT')
    me.color_attributes.active_color = attr
    bake_mat = bpy.data.materials.get('bake') or bpy.data.materials.new('bake')
    bake_mat.use_nodes = True
    me.materials.append(bake_mat)
    bake_slot = len(me.materials) - 1
    for o in sc.objects:
        o.hide_render = not (o is ob or (ground and o.name == '__ground'))
        o.select_set(o is ob)
    bpy.context.view_layer.objects.active = ob
    diag = ob.dimensions.length if ob.dimensions.length > 0 else 1.0
    sc.world.light_settings.distance = min(max(diag * 0.3, 0.3), 2.5)
    try:
        bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        shades = [0.45 + 0.55 * attr.data[i].color[0] for i in range(len(me.vertices))]
    except Exception as e:
        print(f"[seta-kit] AO bake fallita per {ob.name}: {e}")
        shades = [1.0] * len(me.vertices)
    out = me.color_attributes.new('Col', 'FLOAT_COLOR', 'POINT')
    for i, k in enumerate(shades):
        out.data[i].color = (k, k, k, 1.0)
    me.color_attributes.remove(attr)
    me.color_attributes.active_color = out
    try:
        me.color_attributes.render_color_index = me.color_attributes.active_color_index
    except Exception:
        pass
    try:
        me.materials.pop(index=bake_slot)
    except Exception:
        pass


def main():
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.object.delete()
    sc = bpy.context.scene
    sc.render.engine = 'CYCLES'
    sc.cycles.device = 'CPU'
    sc.cycles.samples = 32
    sc.cycles.use_denoising = False
    if not sc.world:
        sc.world = bpy.data.worlds.new('w')
    # Piano di terra per l'AO di contatto (Blender: z=0 è y=0 del gioco).
    gm = bpy.data.meshes.new('__ground')
    gb = bmesh.new()
    bmesh.ops.create_grid(gb, x_segments=1, y_segments=1, size=90)
    gb.to_mesh(gm)
    gb.free()
    ground = bpy.data.objects.new('__ground', gm)
    sc.collection.objects.link(ground)
    ground.location.z = -0.02
    gm.materials.append(bpy.data.materials.new('g'))

    obs = []
    for builder in BUILDERS:
        ob = builder()
        obs.append(ob)
        bake_ao(ob, ground=not ob.name.startswith('char-'))
    print(f"[seta-kit] baked AO for {len(obs)} objects", flush=True)
    bpy.data.objects.remove(ground)
    for o in sc.objects:
        o.hide_render = False
        o.select_set(o in obs)
    bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True,
                              export_apply=True, export_cameras=False, export_lights=False,
                              export_normals=True, export_texcoords=True,
                              export_vertex_color='NAME', export_vertex_color_name='Col',
                              export_all_vertex_colors=False)
    total = sum(len(o.data.polygons) for o in obs)
    print(f"[seta-kit] wrote {OUT} ({len(obs)} objects, {total} polygons, {os.path.getsize(OUT)} bytes)")


if __name__ == "__main__":
    main()

