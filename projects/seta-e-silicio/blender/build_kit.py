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
import sys
from mathutils import Matrix, Vector

try:
    import numpy as np
except Exception:  # pragma: no cover - Blender bundles numpy
    np = None

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, "kit.raw.glb")
TEX_DIR = os.path.join(HERE, "textures")

# Libreria condivisa (materiali, texture, primitive, Prop, bake AO).
SHARED_BLENDER = os.path.abspath(os.path.join(HERE, "..", "..", "_shared", "narrative", "blender"))
if SHARED_BLENDER not in sys.path:
    sys.path.insert(0, SHARED_BLENDER)
import kitlib as _kitlib  # noqa: E402
from kitlib import (  # noqa: E402
    Prop,
    TEX_DETAIL,
    TEX_NORMAL,
    _frames,
    _make_image,
    _matrix,
    _normal_from_height,
    _periodic_noise,
    add_surface_detail,
    bake_ao,
    box,
    box_uvs,
    cone,
    cyl,
    ico,
    lathe,
    lin,
    make_mat,
    sphere,
    torus,
    tube,
)
TAU = math.pi * 2
RNG = random.Random(7)


# ------------------------------------------------------------ materials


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
make_mat("stone_mid", 0x8B8676, 0.95)
make_mat("slab", 0xB5A88A, 0.95)
make_mat("slab_dark", 0x9C917A, 0.95)
make_mat("lime_wall", 0xFFF7E8, 0.95)
make_mat("celadon", 0xBFD8CC, 0.22)
make_mat("bamboo_wood", 0xC9A56A, 0.6)
make_mat("sepia", 0x6E5138, 0.8)


# ------------------------------------------------------------ surface detail (PBR)
# Mappe tileabili per famiglia di superficie, generate con numpy e salvate in
# blender/textures (poi impacchettate nel GLB, WebP via gltfpack). Una tile
# copre 1 metro (UV box in metri in Prop.build): il dettaglio è coerente fra
# prop di dimensioni diverse e il colore del materiale resta ritinteggiabile
# perché la mappa di dettaglio è in scala di grigi chiari e viene MOLTIPLICATA
# per il colore base (baseColorTexture + baseColorFactor in glTF).

TEX_SIZE = 256
_kitlib.configure(TEX_DIR, TEX_SIZE)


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
    detail = 0.80 + (0.08 + 0.09 * tone) * face + 0.07 * noise - 0.05 * (1 - face)
    height = 0.25 + 0.75 * face + 0.05 * noise * face
    out["stone"] = (detail, height, 3.2)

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

    # terreno: lastre irregolari a corsi (una tile copre circa 5 m), giunti
    # stretti e chiari, toni vicini fra loro: deve restare sfondo.
    rng = np.random.default_rng(5)
    rows = np.cumsum(rng.uniform(0.7, 1.3, 9)); rows = np.concatenate([[0], rows / rows[-1]])
    wob = 0.006 * (_periodic_noise(size, 7, 7, 63) - 0.5)
    yy, xx = (Y + wob) % 1.0, (X + 0.006 * (_periodic_noise(size, 7, 7, 64) - 0.5)) % 1.0
    r = np.clip(np.searchsorted(rows, yy, side="right") - 1, 0, 8)
    dist = np.full((size, size), 1.0, dtype=np.float32)
    gtone = np.zeros((size, size), dtype=np.float32)
    for k in range(9):
        cols = np.cumsum(rng.uniform(0.6, 1.5, 6)); cols = np.concatenate([[0], cols / cols[-1]])
        shift, tones = rng.random(), rng.random(6)
        x = (xx + shift) % 1.0
        c = np.clip(np.searchsorted(cols, x, side="right") - 1, 0, 5)
        d = np.minimum(np.minimum(x - cols[c], cols[c + 1] - x), np.minimum(yy - rows[k], rows[k + 1] - yy))
        dist = np.where(r == k, d, dist)
        gtone = np.where(r == k, tones[c], gtone)
    gface = np.clip((dist - 0.0016) / 0.0065, 0.0, 1.0)
    gface = gface * gface * (3 - 2 * gface)
    gnoise = 0.45 * _periodic_noise(size, 40, 40, 61) + 0.35 * _periodic_noise(size, 14, 14, 62) + 0.2 * _periodic_noise(size, 5, 5, 65)
    detail = 0.76 + 0.115 * gface + 0.07 * gtone * gface + 0.085 * gnoise
    height = 0.35 + 0.65 * gface + 0.14 * gnoise * gface
    out["ground"] = (detail, height, 2.6)
    return out


GROUND_IMAGES = {}
GROUND_SIZE = 512


def build_texture_library():
    if np is None:
        return
    patterns = _family_patterns(TEX_SIZE)
    ground = _family_patterns(GROUND_SIZE)["ground"]
    for family, (detail, height, k) in patterns.items():
        TEX_DETAIL[family] = _make_image(f"detail_{family}", detail, non_color=False)
        TEX_NORMAL[family] = _make_image(f"normal_{family}", _normal_from_height(height, k), non_color=True)
    # Copie per il terreno runtime (public/art): stesse mappe, fuori dal GLB.
    root = os.path.abspath(os.path.join(HERE, "..", "public", "art"))
    os.makedirs(root, exist_ok=True)
    detail, height, k = ground
    for suffix, data, non_color in (("detail", detail, False), ("normal", _normal_from_height(height, k), True)):
        img = bpy.data.images.new(f"ground_{suffix}", GROUND_SIZE, GROUND_SIZE, alpha=False)
        img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
        rgba = np.ones((GROUND_SIZE, GROUND_SIZE, 4), dtype=np.float32)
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


SURFACE_FAMILY = (
    ("wall", "plaster", 0.45), ("lime_wall", "plaster", 0.4), ("slab", "plaster", 0.7), ("slab_dark", "plaster", 0.7), ("clinic_wall", "plaster", 0.32),
    ("roof", "roof", 0.85), ("stone", "stone", 0.8), ("stone_dark", "stone", 0.8),
    ("rock", "stone", 0.7), ("wood", "wood", 0.55), ("wood_dark", "wood", 0.55),
    ("wood_light", "wood", 0.5), ("trunk", "wood", 0.6), ("pot", "stone", 0.4),
    ("paper", "paper", 0.28), ("paper_white", "paper", 0.22),
    ("silk", "fabric", 0.2), ("accent", "fabric", 0.18), ("accent_glow", "fabric", 0.12),
    ("stone_mid", "stone", 0.7),
    ("sky_a", "plaster", 0.25), ("sky_b", "plaster", 0.25), ("sky_c", "plaster", 0.25),
)
for _name, _family, _strength in SURFACE_FAMILY:
    add_surface_detail(_name, _family, _strength)


# ------------------------------------------------------------ primitives (game frame: x, y up, z front)


# ------------------------------------------------------------ prop assembler


# ------------------------------------------------------------ shared bits

def add_lantern(p, cx, cy, cz, s=1.0):
    """Hanging lantern (procedural createLantern at scale 1, richer profile)."""
    prof = [(0.001, -0.15), (0.10, -0.14), (0.165, -0.09), (0.198, -0.02), (0.198, 0.03), (0.165, 0.095), (0.10, 0.14), (0.001, 0.15)]
    p.add(lathe(prof, 24), "accent_glow", x=cx, y=cy, z=cz, sx=s, sy=s, sz=s)
    p.add(cyl(0.09 * s, 0.09 * s, 0.05 * s, 16), "gold", x=cx, y=cy + 0.16 * s, z=cz)
    p.add(cyl(0.11 * s, 0.13 * s, 0.04 * s, 16), "gold", x=cx, y=cy - 0.16 * s, z=cz)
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
        p.add(box(0.1, 0.12, 0.16), "roof", x=cx + k * (w / 4.4), y=ridge_y + 0.11, z=cz, bevel=0.015)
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
        p.add(tube(low, 0.09, 6), "stone_mid")
    # Dettaglio v3: giunti del ponte, balaustre a pilastrini, conci dell'arco.
    for i in range(9):
        z = -4 + i
        y = 0.4 + math.sin(i / 8 * math.pi) * 1.4
        p.add(box(3.62, 0.05, 0.07), "stone_mid", x=0, y=y - 0.16, z=z - 0.5, bevel=0.01)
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
        p.add(tube(pts, 0.16, 7), "stone_mid")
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
        p.add(box(58, 0.35, 0.6), "stone_mid", x=0, y=0.55, z=zc, bevel=0.02)
        # sloped water face
        p.add(box(58, 0.9, 0.18), "stone_mid", x=0, y=0.05, z=zc + (0.85 if zc == -5.6 else -0.85),
                rx=(0.5 if zc == -5.6 else -0.5))
        for k in range(-9, 10):
            x = k * 2.9
            p.add(box(0.1, 0.72, 1.26), "stone_mid", x=x, y=0.2, z=zc)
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
            p.add(box(1.76, 0.16, 0.86), "stone" if k % 3 else "stone_mid",
                  x=x, y=0.79, z=zc + side * 0.16)
            if k % 5 == 0:
                p.add(ico(0.1, 1, 0.25, seed=k + 90), "foliage_dark", x=x + 0.5, y=0.89,
                      z=zc + side * 0.42, sy=0.45)
    return p.build()


def build_stone_path():
    p = Prop("stonePath")
    # v4: massetto e lastre di pietra sfalsate con giunti e cordoli a blocchi.
    p.add(box(3.4, 0.035, 22), "stone_mid", x=0, y=0.017, z=2)
    rnd = random.Random(23)
    rows = 18
    for i in range(rows):
        step = 22.0 / rows
        z = -8.8 + (i + 0.5) * step
        for col in range(3):
            cx = (-1.1, 0.0, 1.1)[col]
            w = 1.05 + rnd.uniform(-0.035, 0.035)
            d = step - 0.055 + rnd.uniform(-0.02, 0.02)
            mat = "slab" if (i * 3 + col) % 4 else "slab_dark"
            p.add(box(w, 0.036 + rnd.uniform(0, 0.008), d), mat,
                  x=cx + rnd.uniform(-0.015, 0.015), y=0.032, z=z + rnd.uniform(-0.02, 0.02),
                  ry=rnd.uniform(-0.012, 0.012), bevel=0.018, seg=2)
    for sx in (-1.76, 1.76):
        for k in range(18):
            step = 22.0 / 18
            p.add(box(0.27, 0.095, step - 0.045), "stone_mid",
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
    p.add(cyl(0.05, 0.075, 2.45, 16), "wood_dark", x=0, y=1.32, z=0)
    p.add(box(0.78, 0.08, 0.08), "wood_dark", x=0.32, y=2.42, z=0, rz=0.06, bevel=0.01)
    p.add(tube([(0, 2.08, 0), (0.45, 2.32, 0)], 0.025, 5), "wood_dark")
    add_lantern(p, 0.62, 2.12, 0, 0.7)
    return p.build()


def leaf(p, at, along, side, length, width, mat):
    """Foglia a losanga, due triangoli."""
    a, d, w = Vector(at), Vector(along).normalized(), Vector(side).normalized()
    bm = bmesh.new()
    vs = [bm.verts.new(v) for v in (a, a + d * length * 0.45 + w * width / 2, a + d * length, a + d * length * 0.45 - w * width / 2)]
    bm.faces.new(vs)
    p.add(bm, mat)


def soft_foliage(ob, centres, mats=("foliage", "foliage_dark")):
    """Normali della chioma come se fosse un volume tondo: ombre morbide, niente sfaccettature."""
    me = ob.data
    ids = {i for i, m in enumerate(me.materials) if m and m.name.split(".")[0] in mats}
    normals = [Vector(n.vector) for n in me.corner_normals]
    cs = [Vector((x, -z, y)) for x, y, z in centres]
    for poly in me.polygons:
        poly.use_smooth = True
        if poly.material_index not in ids:
            continue
        for li in poly.loop_indices:
            co = me.vertices[me.loops[li].vertex_index].co
            c = min(cs, key=lambda q: (co - q).length)
            n = (co - c)
            n.z += 0.35 * max(n.length, 0.05)
            normals[li] = n.normalized()
    me.normals_split_custom_set(normals)
    return ob


def leafy(p, rnd, c, r, count, size, sy=1.0, mats=("foliage", "foliage_dark")):
    """Palla di foglie: un nucleo liscio e foglie che sporgono."""
    p.add(ico(r * 0.86, 2, 0.05, seed=rnd.randint(0, 999)), mats[1], x=c[0], y=c[1], z=c[2], sy=sy)
    for k in range(count):
        y = 1 - 2 * (k + 0.5) / count
        a = k * 2.39996 + rnd.uniform(-0.2, 0.2)
        q = math.sqrt(1 - y * y)
        n = Vector((math.cos(a) * q, y, math.sin(a) * q))
        up = Vector((0, 1, 0)) - n * n.y
        up = up.normalized() if up.length > 1e-3 else Vector((1, 0, 0))
        t = up.cross(n)
        ang = rnd.uniform(-0.9, 0.9)
        d = up * math.cos(ang) + t * math.sin(ang) + n * rnd.uniform(0.25, 0.7)
        at = Vector(c) + Vector((n.x * r * 0.8, n.y * r * 0.8 * sy, n.z * r * 0.8))
        leaf(p, at, d, d.cross(n), size * rnd.uniform(0.8, 1.25), size * 0.46, mats[0] if rnd.random() < 0.68 else mats[1])


def build_bush():
    p = Prop("bush")
    rnd = random.Random(17)
    p.add(lathe([(0.001, 0.0), (0.21, 0.0), (0.225, 0.03), (0.285, 0.2), (0.33, 0.33), (0.35, 0.345), (0.35, 0.385), (0.315, 0.39), (0.30, 0.34)], 28), "pot")
    p.add(cyl(0.3, 0.3, 0.03, 24), "soil", y=0.345)
    cs = [(-0.14, 0.66, 0.02, 0.33), (0.2, 0.6, 0.06, 0.28), (0.02, 0.86, -0.08, 0.25)]
    for x, y, z, r in cs:
        leafy(p, rnd, (x, y, z), r, 90, 0.15)
    for i in range(11):                          # camelie
        x, y, z, r = cs[i % 3]
        a, b = i * 2.4, 0.15 + (i % 4) * 0.25
        n = Vector((math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b)))
        c = Vector((x, y, z)) + n * r * 1.02
        for k in range(5):
            t = k / 5 * TAU
            s1 = n.cross(Vector((0.3, 1, 0.1))).normalized()
            s2 = n.cross(s1)
            q = c + (s1 * math.cos(t) + s2 * math.sin(t)) * 0.03
            p.add(sphere(0.028, 8, 5), "accent", x=q.x, y=q.y, z=q.z)
        p.add(sphere(0.016, 6, 4), "gold", x=c.x + n.x * 0.024, y=c.y + n.y * 0.024, z=c.z + n.z * 0.024)
    return soft_foliage(p.build(), [c[:3] for c in cs])


def build_willow():
    """Salice piangente: tronco nodoso, rami ad arco e fronde che pendono sopra le teste."""
    p = Prop("willow")
    rnd = random.Random(41)
    p.add(tube([(0, -0.1, 0), (0.05, 0.5, 0.02), (0.13, 1.2, 0.05), (0.03, 1.95, 0.0), (-0.06, 2.7, -0.03), (-0.02, 3.3, 0)],
               lambda t: 0.27 - 0.19 * t + 0.14 * max(0, 0.12 - t) / 0.12, 14), "trunk")
    for i in range(5):                           # radici
        a = i / 5 * TAU + 0.3
        p.add(tube([(math.cos(a) * 0.12, 0.3, math.sin(a) * 0.12), (math.cos(a) * 0.29, 0.07, math.sin(a) * 0.29),
                    (math.cos(a) * 0.42, -0.03, math.sin(a) * 0.42)], lambda t: 0.09 - 0.05 * t, 8), "trunk")
    for i in range(7):                           # rami ad arco
        a = i / 7 * TAU
        c, s = math.cos(a), math.sin(a)
        p.add(tube([(0, 2.5 + 0.1 * (i % 3), 0), (c * 0.45, 3.25, s * 0.45), (c * 1.0, 3.62, s * 1.0), (c * 1.45, 3.45, s * 1.45)],
                   lambda t: 0.075 - 0.058 * t, 8), "trunk")
    p.add(ico(1.0, 3, 0.04, seed=3), "foliage_dark", y=3.55, sx=1.28, sy=0.62, sz=1.28)
    n = 92
    for i in range(n):
        a = i * 2.39996
        r = 1.78 * math.sqrt((i + 0.6) / n)
        r = max(r, 0.35)
        c, s = math.cos(a), math.sin(a)
        top = 4.22 - 0.5 * (r / 1.78) ** 2
        low = 2.34 + rnd.uniform(0, 0.55) + (0.75 if r < 0.9 else 0)
        mat = "foliage" if rnd.random() < 0.62 else "foliage_dark"
        steps = 10 if r > 0.9 else 6
        prev = Vector((c * r * 0.8, top, s * r * 0.8))
        for k in range(1, steps + 1):
            t = k / steps
            rr = r * (0.8 + 0.26 * math.sin(min(1, t * 1.6) * math.pi / 2))
            q = Vector((c * rr + 0.03 * math.sin(k + i), top + (low - top) * t ** 1.25, s * rr + 0.03 * math.cos(k * 1.3 + i)))
            d = (q - prev).normalized()
            tang = Vector((-s, 0, c))
            sway = tang * (0.55 if k % 2 else -0.55) + Vector((c, 0, s)) * 0.28
            leaf(p, prev, d + sway * 0.55, d.cross(Vector((c, 0.2, s))), 0.27, 0.082, mat)
            prev = q
    return soft_foliage(p.build(), [(0, 3.1, 0)])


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
    for ix in range(6):
        for iz in range(4):
            p.add(box(1.22, 0.05, 1.34), "clinic_wall" if (ix + iz) % 2 else "stone", x=-3.15 + ix * 1.26, y=0.24, z=-2.07 + iz * 1.38, bevel=0.012)
    for sz in (-2.8, 2.8):
        p.add(box(7.5, 0.03, 0.05), "cyan_glow", x=0, y=0.25, z=sz)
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
    p.add(lathe([(0.001, 0.0), (0.46, 0.0), (0.47, 0.06), (0.3, 0.16), (0.22, 0.6), (0.3, 0.98), (0.32, 1.04), (0.001, 1.06)], 32), "clinic_wall", y=0.26)
    p.add(sphere(0.2, 28, 18), "gold_glow", x=0, y=1.62, z=0)
    p.add(torus(1.1, 0.02, 40, 8), "cyan_glow", x=0, y=0.28, z=0)
    # v4: nervature e lucernario del tetto, basamenti colonne, consolle
    # interne con schermi, canaline e pannelli laterali.
    for k in range(7):
        x = -3.3 + k * 1.1
        p.add(box(0.07, 0.09, 6.0), "frame_metal", x=x, y=3.87, z=0)
    p.add(box(2.6, 0.06, 1.4), "glass_lab", x=0, y=3.92, z=0)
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
    p.add(lathe([(0.001, 0.0), (0.3, 0.0), (0.31, 0.08), (0.27, 0.13), (0.19, 0.17), (0.14, 0.24), (0.095, 0.36), (0.085, 0.62), (0.1, 0.84),
                 (0.17, 0.92), (0.25, 0.97), (0.255, 1.02), (0.001, 1.03)], 28), "stone_mid")
    for k in range(4):                            # camera della fiamma, quattro colonnine
        a = k / 4 * TAU + TAU / 8
        p.add(cyl(0.03, 0.03, 0.25, 10), "stone_mid", x=math.cos(a) * 0.165, y=1.145, z=math.sin(a) * 0.165)
    p.add(lathe([(0.001, -0.1), (0.08, -0.09), (0.115, 0.0), (0.08, 0.09), (0.001, 0.1)], 18), "window_glow", y=1.145)
    p.add(lathe([(0.001, 0.0), (0.36, 0.0), (0.37, 0.025), (0.3, 0.075), (0.16, 0.16), (0.06, 0.225), (0.001, 0.235)], 32), "stone_mid", y=1.265)
    p.add(lathe([(0.001, 0.0), (0.05, 0.0), (0.062, 0.05), (0.04, 0.1), (0.01, 0.17), (0.001, 0.175)], 16), "stone_mid", y=1.49)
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
    tops = []
    for i in range(7):
        a = i / 7 * TAU
        r0 = 0.12 + rnd.uniform(0, 0.42)
        bx, bz = math.cos(a) * r0, math.sin(a) * r0
        h = 3.3 + rnd.uniform(0, 1.5)
        lx, lz = math.cos(a) * rnd.uniform(0.05, 0.32), math.sin(a) * rnd.uniform(0.05, 0.32)
        at = lambda t: (bx + lx * t ** 2, h * t, bz + lz * t ** 2)
        p.add(tube([at(k / 6) for k in range(7)], lambda t: 0.042 - 0.024 * t, 9), "foliage")
        for k in range(1, 9):
            x, y, z = at(k / 9)
            p.add(torus(0.043 - 0.022 * k / 9, 0.007, 10, 5), "foliage_dark", x=x, y=y, z=z)
        for k in range(26):
            t = 0.42 + 0.58 * k / 25
            c = Vector(at(t))
            an = rnd.uniform(0, TAU)
            d = Vector((math.cos(an), rnd.uniform(-0.75, 0.05), math.sin(an)))
            q = c + d * rnd.uniform(0.02, 0.16)
            leaf(p, q, d, d.cross(Vector((0, 1, 0))), rnd.uniform(0.26, 0.42), 0.062, "foliage" if k % 3 else "foliage_dark")
        tops.append(at(0.72))
    return soft_foliage(p.build(), tops)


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
    """Ciuffi d'erba nelle fughe: lame curve, qualche fiorellino di campo."""
    p = Prop("grassTufts")
    rnd = random.Random(31)
    placed = 0
    centres = []
    while placed < 120:
        x, z = rnd.uniform(-22, 22), rnd.uniform(-4.0, 13.5)
        # liberi il sentiero e lo stagno del giardino
        if abs(x) < 2.3 or math.hypot(x - 6.0, z + 0.5) < 3.4:
            continue
        for b in range(6):
            a = b / 6 * TAU + rnd.uniform(-0.4, 0.4)
            out = Vector((math.cos(a), 0, math.sin(a)))
            side = Vector((-out.z, 0, out.x))
            h, w = rnd.uniform(0.09, 0.2), rnd.uniform(0.012, 0.019)
            base = Vector((x, -0.01, z)) + out * 0.015
            mid, tip = base + out * h * 0.28 + Vector((0, h * 0.62, 0)), base + out * h * 0.8 + Vector((0, h, 0))
            bm = bmesh.new()
            v = [bm.verts.new(q) for q in (base - side * w, base + side * w, mid + side * w * 0.8, mid - side * w * 0.8, tip)]
            bm.faces.new((v[0], v[1], v[2], v[3]))
            bm.faces.new((v[3], v[2], v[4]))
            p.add(bm, "foliage" if (placed + b) % 3 else "foliage_dark")
        if placed % 8 == 0:
            for k in range(5):
                a = k / 5 * TAU
                p.add(sphere(0.016, 6, 4), "paper_white", x=x + math.cos(a) * 0.019, y=0.2, z=z + math.sin(a) * 0.019, sy=0.5)
            p.add(sphere(0.011, 6, 4), "gold", x=x, y=0.206, z=z)
        centres.append((x, -0.5, z))
        placed += 1
    return soft_foliage(p.build(), centres)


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


# ------------------------------------------------------------ oggetti di scena (v5)

def tile_cap(p, length, y, w, axis):
    """Cappello di coppi sopra un muro, lungo x o z."""
    turn = {"ry": math.pi / 2} if axis == "z" else {}
    for side in (-1, 1):
        for k in range(int(length / 0.21)):
            u = -length / 2 + 0.105 + k * 0.21
            a = (u, y + 0.2, side * 0.05), (u, y + 0.12, side * w * 0.55), (u, y + 0.03, side * w)
            path = [(q[2], q[1], q[0]) for q in a] if axis == "z" else list(a)
            p.add(tube(path, 0.052, 7), "roof")
    p.add(box(length, 0.1, w * 1.7), "roof", y=y + 0.03, bevel=0.02, **turn)
    ends = [(-length / 2 - 0.05, y + 0.3, 0), (-length / 2 + 0.3, y + 0.22, 0), (length / 2 - 0.3, y + 0.22, 0), (length / 2 + 0.05, y + 0.3, 0)]
    p.add(tube([(z, yy, x) for x, yy, z in ends] if axis == "z" else ends, 0.062, 10), "roof")


def build_wall_side():
    """Muro del cortile, bianco e grigio come nelle case di Suzhou, con finestre traforate."""
    p = Prop("wallSide")
    p.add(box(0.44, 0.36, 13), "stone_mid", y=0.18, bevel=0.03)
    p.add(box(0.34, 2.0, 12.96), "lime_wall", y=1.3)
    tile_cap(p, 13.0, 2.28, 0.25, "z")
    for z in (-4.2, 0.0, 4.2):                    # finestre a fiore, sulle due facce
        for sx in (-1, 1):
            x = sx * 0.172
            p.add(cyl(0.5, 0.5, 0.012, 40), "sepia", x=x, y=1.42, z=z, rz=math.pi / 2)
            p.add(torus(0.51, 0.042, 40, 8), "stone_mid", x=x + sx * 0.012, y=1.42, z=z, rz=math.pi / 2)
            for k in range(6):
                a = k / 6 * TAU
                p.add(torus(0.17, 0.014, 20, 6), "stone", x=x + sx * 0.016, y=1.42 + math.sin(a) * 0.26, z=z + math.cos(a) * 0.26, rz=math.pi / 2)
            p.add(torus(0.15, 0.016, 20, 6), "stone", x=x + sx * 0.018, y=1.42, z=z, rz=math.pi / 2)
    return p.build()


def build_parapet():
    p = Prop("parapet")
    p.add(box(17, 0.16, 0.4), "stone_mid", y=0.08, bevel=0.02)
    p.add(box(16.9, 0.46, 0.28), "lime_wall", y=0.38)
    p.add(box(17, 0.09, 0.44), "stone_mid", y=0.655, bevel=0.03)
    for k in range(9):
        x = -8 + k * 2
        p.add(box(0.3, 0.76, 0.42), "stone_mid", x=x, y=0.38, bevel=0.03)
        p.add(lathe([(0.001, 0.0), (0.12, 0.0), (0.13, 0.03), (0.07, 0.07), (0.1, 0.12), (0.075, 0.18), (0.001, 0.2)], 16), "stone_mid", x=x, y=0.76)
    return p.build()


def build_tea_table():
    p = Prop("teaTable")
    p.add(lathe([(0.001, 0.0), (0.3, 0.0), (0.31, 0.04), (0.2, 0.09), (0.09, 0.16), (0.07, 0.36), (0.1, 0.52), (0.2, 0.63), (0.001, 0.64)], 28), "wood")
    p.add(lathe([(0.001, 0.0), (0.54, 0.0), (0.58, 0.03), (0.585, 0.055), (0.56, 0.075), (0.001, 0.078)], 40), "wood_light", y=0.64)
    for x, z in ((-0.98, 0.1), (0.98, -0.1)):     # sgabelli a tamburo
        p.add(lathe([(0.001, 0.0), (0.15, 0.0), (0.165, 0.03), (0.21, 0.14), (0.222, 0.24), (0.21, 0.33), (0.17, 0.42), (0.155, 0.44), (0.001, 0.445)], 32), "celadon", x=x, z=z)
        for y in (0.075, 0.375):
            for k in range(14):
                a = k / 14 * TAU
                p.add(sphere(0.011, 6, 4), "gold", x=x + math.cos(a) * 0.19, y=y, z=z + math.sin(a) * 0.19)
    y = 0.718
    p.add(lathe([(0.001, 0.0), (0.2, 0.0), (0.21, 0.02), (0.195, 0.022), (0.001, 0.012)], 32), "wood_dark", x=0.06, y=y, z=-0.06, sx=1.2)
    pot = dict(x=0.1, y=y + 0.014, z=-0.08)
    p.add(lathe([(0.001, 0.0), (0.055, 0.0), (0.092, 0.05), (0.09, 0.095), (0.045, 0.13), (0.001, 0.135)], 28), "celadon", **pot)
    p.add(sphere(0.014, 10, 7), "celadon", x=0.1, y=y + 0.158, z=-0.08)
    p.add(tube([(0.17, y + 0.06, -0.08), (0.215, y + 0.085, -0.08), (0.235, y + 0.13, -0.08)], lambda t: 0.018 - 0.009 * t, 10), "celadon")
    p.add(tube([(0.06, y + 0.14, -0.08), (0.05, y + 0.215, -0.08), (0.1, y + 0.245, -0.08), (0.15, y + 0.215, -0.08), (0.14, y + 0.14, -0.08)], 0.007, 7), "bamboo_wood")
    for x, z in ((-0.3, 0.12), (0.34, 0.16), (-0.07, 0.06)):
        p.add(lathe([(0.001, 0.0), (0.02, 0.0), (0.024, 0.012), (0.043, 0.05), (0.039, 0.05), (0.022, 0.02), (0.001, 0.018)], 20), "celadon", x=x, y=y, z=z)
        p.add(cyl(0.034, 0.034, 0.002, 16), "sepia", x=x, y=y + 0.036, z=z)
    return p.build()


def build_photo():
    """Fotografia di famiglia sul cavalletto: due donne accanto a un telaio."""
    p = Prop("photo")
    for sx in (-1, 1):
        p.add(tube([(sx * 0.42, 0, 0.14), (sx * 0.3, 1.0, 0.03), (sx * 0.2, 1.86, -0.06)], 0.024, 8), "wood")
    p.add(tube([(0, 0, -0.18), (0, 1.0, -0.12), (0, 1.8, -0.08)], 0.022, 8), "wood")
    p.add(box(0.98, 0.045, 0.12), "wood", y=0.96, z=0.07, bevel=0.01)
    tilt = dict(rx=-0.09)
    p.add(box(1.12, 0.82, 0.04), "wood_dark", y=1.4, z=0.03, bevel=0.014, **tilt)
    p.add(box(1.0, 0.7, 0.02), "paper_white", y=1.4, z=0.047, **tilt)
    p.add(box(0.8, 0.52, 0.012), "silk", y=1.4, z=0.058, **tilt)

    def ink(shape, x, y, sx, sy, mat="sepia"):
        p.add(shape, mat, x=x, y=1.4 + y, z=0.062 - y * 0.09, sx=sx, sy=sy, sz=0.05)
    # Nainai giovane, un uomo sul ponte, l'acqua alta fino alle pietre
    p.add(tube([(-0.36 + 0.72 * k / 10, 1.4 - 0.13 + 0.12 * math.sin(k / 10 * math.pi), 0.078) for k in range(11)], 0.016, 7), "sepia")
    ink(box(0.78, 0.09, 0.1), 0, -0.21, 1, 1, "celadon")
    for k in range(4):
        ink(box(0.13, 0.008, 0.14), -0.27 + k * 0.18, -0.19 - (k % 2) * 0.03, 1, 1, "paper_white")
    for x, y, s in ((-0.08, 0.0, 1.0), (0.09, 0.012, 1.1)):
        ink(sphere(0.03, 14, 10), x, 0.155 + y, 0.9 * s, 1.05 * s)
        ink(sphere(0.055, 16, 10), x, 0.05 + y, 0.75 * s, 1.5 * s)
    ink(sphere(0.055, 16, 10), -0.08, 0.05, 0.8, 1.5, "accent")
    return p.build()


def build_terminal():
    p = Prop("terminal")
    p.add(lathe([(0.001, 0.0), (0.6, 0.0), (0.62, 0.05), (0.56, 0.1), (0.3, 0.17), (0.2, 0.34), (0.19, 0.62), (0.3, 0.82), (0.42, 0.9), (0.43, 0.96), (0.38, 0.985), (0.001, 0.975)], 36), "stone")
    p.add(torus(0.33, 0.014, 40, 8), "cyan_glow", y=0.985)
    p.add(torus(0.5, 0.012, 44, 8), "cyan_glow", y=0.112)
    for k in range(3):                            # anelli della voce registrata
        p.add(torus(0.3 - k * 0.075, 0.012, 40, 8), "cyan_glow", y=1.38, rx=math.pi / 2 + (k - 1) * 0.45, ry=k * 0.7)
    p.add(sphere(0.05, 16, 11), "gold_glow", y=1.38)
    return p.build()


def build_umbrella():
    p = Prop("umbrella")
    p.add(tube([(0, -0.12, 0), (0, 0.8, 0)], 0.0105, 10), "bamboo_wood")
    ribs = 24
    prof = [(0.012, 0.8), (0.12, 0.765), (0.26, 0.705), (0.39, 0.635), (0.5, 0.56)]
    p.add(lathe(prof, ribs * 2), "accent")
    for k in range(ribs):
        a = k / ribs * TAU
        p.add(tube([(math.cos(a) * r, y - 0.006, math.sin(a) * r) for r, y in prof], 0.0042, 4), "bamboo_wood")
        p.add(tube([(math.cos(a) * 0.014, 0.52, math.sin(a) * 0.014), (math.cos(a) * 0.25, 0.7, math.sin(a) * 0.25)], 0.003, 4), "bamboo_wood")
    p.add(torus(0.36, 0.004, 48, 5), "paper_white", y=0.656)
    p.add(torus(0.44, 0.005, 48, 5), "paper_white", y=0.611)
    p.add(lathe([(0.001, 0.86), (0.012, 0.85), (0.026, 0.8), (0.03, 0.785), (0.001, 0.78)], 14), "sepia")
    return p.build()


def build_umbrella_closed():
    p = Prop("umbrellaClosed")
    p.add(tube([(0, -0.12, 0), (0, 0.8, 0)], 0.0105, 10), "bamboo_wood")
    seg = 32
    rows = [(0.016, 0.8), (0.03, 0.7), (0.036, 0.5), (0.044, 0.3), (0.05, 0.22)]
    p.add(lathe(rows, seg), "accent")
    p.add(torus(0.047, 0.005, 24, 6), "paper_white", y=0.27)
    p.add(torus(0.036, 0.006, 24, 6), "gold", y=0.5)
    p.add(lathe([(0.001, 0.86), (0.012, 0.85), (0.026, 0.8), (0.03, 0.785), (0.001, 0.78)], 14), "sepia")
    return p.build()


def build_lantern_pole():
    """Palo da festa: regge i fili di lanterne del quinto capitolo."""
    p = Prop("lanternPole")
    p.add(lathe([(0.001, 0.0), (0.2, 0.0), (0.21, 0.07), (0.13, 0.15), (0.001, 0.16)], 24), "stone_mid")
    p.add(cyl(0.034, 0.05, 3.35, 14), "wood_dark", y=1.72)
    p.add(sphere(0.055, 14, 10), "gold", y=3.43)
    p.add(torus(0.05, 0.012, 18, 6), "accent", y=3.2)
    return p.build()


BUILDERS = [
    build_embankment, build_stone_path, build_bridge, build_skyline,
    build_house, build_willow, build_lantern, build_lantern_post, build_bush,
    build_tea_house, build_calligraphy_table, build_clinic, build_lab_pavilion,
    build_loom, build_delivery_bike, build_rocks, build_grass_tufts, build_lily_pads,
    build_sampan, build_stone_lantern, build_garden_wall, build_bamboo,
    build_lotus, build_banner, build_pagoda,
    build_wall_side, build_parapet, build_tea_table, build_photo, build_terminal,
    build_umbrella, build_umbrella_closed, build_lantern_pole,
]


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
        bake_ao(ob, ground=not ob.name.startswith('umbrella'), log_name="seta")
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

