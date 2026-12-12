"""
Shared Blender 5.3 utilities for building photo-accurate, PBR-textured
architectural models of Fidenza (BORGO SAN DONNINO — La Passeggiata).

Coordinate convention (so glTF export_yup=True maps 1:1 to Three.js):
  Blender +X  -> Three.js +X (East)
  Blender +Y  -> Three.js -Z (North)
  Blender -Y  -> Three.js +Z (South)
  Blender +Z  -> Three.js +Y (Up)
"""
import math
import os
import bpy
import bmesh
import numpy as np
from mathutils import Matrix, Vector


def reset_scene():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    # Ensure default scene & collection exist
    scene = bpy.context.scene
    scene.unit_settings.system = 'METRIC'
    scene.unit_settings.scale_length = 1.0


def _make_image(name, width, height, rgba_u8):
    if name in bpy.data.images:
        bpy.data.images.remove(bpy.data.images[name])
    img = bpy.data.images.new(name=name, width=width, height=height, alpha=False)
    # Blender expects float32 RGBA in 0..1, bottom-to-top
    arr = np.empty((height, width, 4), dtype=np.float32)
    arr[..., :3] = rgba_u8[..., :3].astype(np.float32) / 255.0
    arr[..., 3] = 1.0
    img.pixels.foreach_set(arr.ravel())
    img.pack()
    return img


def _noise_grid(h, w, seed=1):
    rng = np.random.default_rng(seed)
    return rng.random((h, w), dtype=np.float32)


def make_brick_texture(name, base_rgb, mortar_rgb, rows=16, cols=8, seed=42, size=256):
    rng = np.random.default_rng(seed)
    img = np.zeros((size, size, 3), dtype=np.float32)
    img[:, :] = np.array(mortar_rgb, dtype=np.float32)
    rh = size / rows
    cw = size / cols
    mortar_px = max(1, int(size / 140))
    for r in range(rows):
        y0 = int(r * rh) + mortar_px
        y1 = int((r + 1) * rh)
        offset = 0.5 if (r % 2 == 1) else 0.0
        for c in range(-1, cols + 1):
            x0 = int((c + offset) * cw) + mortar_px
            x1 = int((c + 1 + offset) * cw)
            tone = rng.uniform(-18.0, 18.0)
            warm = rng.uniform(-8.0, 10.0)
            col = np.clip(
                np.array(base_rgb, dtype=np.float32) + np.array([tone + warm, tone, tone - warm * 0.4]),
                18,
                245,
            )
            cx0, cx1 = max(0, x0), min(size, x1)
            cy0, cy1 = max(0, y0), min(size, y1)
            if cx1 > cx0 and cy1 > cy0:
                img[cy0:cy1, cx0:cx1] = col
    # Subtle grain
    grain = (rng.random((size, size, 1), dtype=np.float32) - 0.5) * 14.0
    img = np.clip(img + grain, 0, 255).astype(np.uint8)
    return _make_image(name, size, size, img)


def make_stone_texture(name, base_rgb, joint_rgb, rows=10, cols=5, seed=7, size=256):
    rng = np.random.default_rng(seed)
    img = np.zeros((size, size, 3), dtype=np.float32)
    img[:, :] = np.array(joint_rgb, dtype=np.float32)
    rh = size / rows
    cw = size / cols
    m = max(1, int(size / 160))
    for r in range(rows):
        y0 = int(r * rh) + m
        y1 = int((r + 1) * rh)
        off = 0.5 if r % 2 else 0.0
        for c in range(-1, cols + 1):
            x0 = max(0, int((c + off) * cw) + m)
            x1 = min(size, int((c + 1 + off) * cw))
            y0c, y1c = max(0, y0), min(size, y1)
            if x1 > x0 and y1c > y0c:
                delta = rng.uniform(-11.0, 11.0)
                img[y0c:y1c, x0:x1] = np.clip(np.array(base_rgb) + delta, 20, 250)
    grain = (rng.random((size, size, 1), dtype=np.float32) - 0.5) * 10.0
    img = np.clip(img + grain, 0, 255).astype(np.uint8)
    return _make_image(name, size, size, img)


def make_terracotta_roof_texture(name, base_rgb=(176, 94, 62), seed=19, size=256):
    rng = np.random.default_rng(seed)
    yy, xx = np.mgrid[0:size, 0:size]
    # Fluted Mediterranean coppi tiles along X, overlapping courses along Y
    flute = np.sin(xx / size * 2.0 * math.pi * 16.0) * 18.0
    course = ((yy % 24) < 3).astype(np.float32) * -28.0
    tile_id_x = (xx // 16).astype(np.int32)
    tile_id_y = (yy // 24).astype(np.int32)
    tile_var = rng.uniform(-16.0, 16.0, size=(16, 16))
    var = tile_var[tile_id_y % 16, tile_id_x % 16]
    img = np.zeros((size, size, 3), dtype=np.float32)
    for ch in range(3):
        img[..., ch] = base_rgb[ch] + flute + course + var * (1.0 if ch == 0 else 0.75)
    grain = (rng.random((size, size, 1), dtype=np.float32) - 0.5) * 10.0
    img = np.clip(img + grain, 20, 245).astype(np.uint8)
    return _make_image(name, size, size, img)


def make_stucco_texture(name, base_rgb, seed=11, size=128):
    rng = np.random.default_rng(seed)
    img = np.zeros((size, size, 3), dtype=np.float32)
    img[:, :] = np.array(base_rgb, dtype=np.float32)
    yy, xx = np.mgrid[0:size, 0:size]
    mottle = (
        np.sin(xx * 0.14 + seed) * np.cos(yy * 0.11 - seed) * 6.0
        + np.sin((xx + yy) * 0.07) * 4.0
    )
    grain = (rng.random((size, size, 1), dtype=np.float32) - 0.5) * 9.0
    img = np.clip(img + mottle[..., None] + grain, 15, 250).astype(np.uint8)
    return _make_image(name, size, size, img)


def make_clock_texture(name="ClockDialTex", size=256):
    img = np.full((size, size, 3), (242, 236, 220), dtype=np.uint8)
    cy = cx = size / 2.0
    r_outer = size * 0.46
    r_inner = size * 0.41
    yy, xx = np.mgrid[0:size, 0:size]
    dist = np.hypot(xx - cx, yy - cy)
    # Dark outer rim & inner ring
    ring = (dist >= r_inner) & (dist <= r_outer)
    img[ring] = (46, 40, 34)
    img[dist > r_outer] = (140, 128, 108)
    # 12 hour markers (thick bars at 12, 3, 6, 9)
    for h in range(12):
        ang = math.radians(h * 30.0)
        dx, dy = math.sin(ang), math.cos(ang)
        thick = 4.5 if h % 3 == 0 else 2.6
        r0 = size * (0.29 if h % 3 == 0 else 0.32)
        r1 = size * 0.39
        for t in np.linspace(r0, r1, 24):
            px, py = int(cx + dx * t), int(cy + dy * t)
            x0, x1 = max(0, int(px - thick)), min(size, int(px + thick + 1))
            y0, y1 = max(0, int(py - thick)), min(size, int(py + thick + 1))
            img[y0:y1, x0:x1] = (34, 30, 26)
    # Hands set to golden hour (~17:40 -> hour hand ~170deg, minute hand ~240deg)
    for ang_deg, length, thick in [(170, 0.23, 3.6), (240, 0.33, 2.4)]:
        ang = math.radians(ang_deg)
        dx, dy = math.sin(ang), math.cos(ang)
        for t in np.linspace(-size * 0.04, size * length, 48):
            px, py = int(cx + dx * t), int(cy + dy * t)
            x0, x1 = max(0, int(px - thick)), min(size, int(px + thick + 1))
            y0, y1 = max(0, int(py - thick)), min(size, int(py + thick + 1))
            img[y0:y1, x0:x1] = (28, 25, 22)
    img[dist < size * 0.035] = (176, 134, 62)
    return _make_image(name, size, size, img)


def make_striped_awning_texture(name, col_a, col_b, stripes=10, size=128):
    img = np.zeros((size, size, 3), dtype=np.uint8)
    sw = size / stripes
    for x in range(size):
        idx = int(x / sw) % 2
        img[:, x] = col_a if idx == 0 else col_b
    return _make_image(name, size, size, img)


def make_pbr_mat(name, color, roughness=0.85, metallic=0.0, image=None, emission=None, emission_strength=0.0):
    if name in bpy.data.materials:
        return bpy.data.materials[name]
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes.get("Principled BSDF")
    bsdf.inputs["Roughness"].default_value = roughness
    bsdf.inputs["Metallic"].default_value = metallic
    if image is not None:
        tex = nt.nodes.new("ShaderNodeTexImage")
        tex.image = image
        nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    else:
        bsdf.inputs["Base Color"].default_value = (color[0], color[1], color[2], 1.0)
    if emission is not None and emission_strength > 0.0:
        bsdf.inputs["Emission Color"].default_value = (emission[0], emission[1], emission[2], 1.0)
        bsdf.inputs["Emission Strength"].default_value = emission_strength
    return mat


def hex_to_linear(h):
    r = ((h >> 16) & 255) / 255.0
    g = ((h >> 8) & 255) / 255.0
    b = (h & 255) / 255.0
    def to_lin(c):
        return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
    return (to_lin(r), to_lin(g), to_lin(b))


def build_palette():
    """Creates shared realistic Fidenza architectural PBR materials."""
    return {
        # Brickwork (Palazzo Comunale, Duomo upper gable, Porta San Donnino, Gran Madre sides)
        "brick_red": make_pbr_mat(
            "BrickRed", (0.5, 0.25, 0.16), roughness=0.88,
            image=make_brick_texture("BrickRedTex", (170, 96, 66), (204, 188, 162), rows=18, cols=9, seed=1)
        ),
        "brick_tan": make_pbr_mat(
            "BrickTan", (0.58, 0.45, 0.30), roughness=0.90,
            image=make_brick_texture("BrickTanTex", (184, 148, 106), (208, 194, 168), rows=18, cols=9, seed=2)
        ),
        "brick_warm": make_pbr_mat(
            "BrickWarm", (0.55, 0.35, 0.23), roughness=0.88,
            image=make_brick_texture("BrickWarmTex", (178, 122, 84), (206, 192, 168), rows=16, cols=8, seed=3)
        ),
        # Romanesque & Neoclassical Stonework
        "sandstone": make_pbr_mat(
            "Sandstone", (0.76, 0.69, 0.56), roughness=0.84,
            image=make_stone_texture("SandstoneTex", (222, 206, 178), (168, 154, 130), rows=12, cols=6, seed=4)
        ),
        "stone_cream": make_pbr_mat(
            "StoneCream", (0.85, 0.81, 0.72), roughness=0.78,
            image=make_stone_texture("StoneCreamTex", (236, 228, 210), (192, 184, 168), rows=10, cols=5, seed=5)
        ),
        "stone_grey": make_pbr_mat(
            "StoneGrey", (0.68, 0.66, 0.62), roughness=0.82,
            image=make_stone_texture("StoneGreyTex", (196, 192, 184), (150, 146, 138), rows=10, cols=5, seed=6)
        ),
        "stone_dark": make_pbr_mat(
            "StoneDark", (0.45, 0.42, 0.38), roughness=0.86,
            image=make_stone_texture("StoneDarkTex", (150, 142, 130), (112, 106, 98), rows=8, cols=4, seed=7)
        ),
        "verona_marble": make_pbr_mat("VeronaMarble", hex_to_linear(0xb35d49), roughness=0.45),
        # Stucco walls (Teatro salmon, Stazione Giallo Parma, Gran Madre ivory, vault plaster)
        "giallo_parma": make_pbr_mat(
            "GialloParma", (0.78, 0.58, 0.18), roughness=0.82,
            image=make_stucco_texture("GialloParmaTex", (222, 178, 78), seed=12)
        ),
        "teatro_salmon": make_pbr_mat(
            "TeatroSalmon", (0.68, 0.40, 0.25), roughness=0.84,
            image=make_stucco_texture("TeatroSalmonTex", (206, 138, 96), seed=13)
        ),
        "baroque_ivory": make_pbr_mat(
            "BaroqueIvory", (0.82, 0.76, 0.64), roughness=0.82,
            image=make_stucco_texture("BaroqueIvoryTex", (232, 220, 194), seed=14)
        ),
        "ochre_wall": make_pbr_mat(
            "OchreWall", (0.75, 0.57, 0.34), roughness=0.85,
            image=make_stucco_texture("OchreWallTex", (214, 174, 118), seed=15)
        ),
        "plaster_white": make_pbr_mat("PlasterWhite", hex_to_linear(0xf2ead9), roughness=0.85),
        # Roofs
        "roof_terracotta": make_pbr_mat(
            "RoofTerracotta", (0.52, 0.22, 0.12), roughness=0.84,
            image=make_terracotta_roof_texture("RoofTerracottaTex", (174, 92, 62), seed=21)
        ),
        "roof_slate": make_pbr_mat("RoofSlate", hex_to_linear(0x5f6466), roughness=0.72),
        # Metals, timber, glass, accents
        "wood_dark": make_pbr_mat("WoodDark", hex_to_linear(0x4a3322), roughness=0.76),
        "wood_warm": make_pbr_mat("WoodWarm", hex_to_linear(0x7c5434), roughness=0.68),
        "iron": make_pbr_mat("Iron", hex_to_linear(0x2d2c2b), roughness=0.45, metallic=0.82),
        "bronze": make_pbr_mat("Bronze", hex_to_linear(0x7d6238), roughness=0.38, metallic=0.86),
        "gold": make_pbr_mat("Gold", hex_to_linear(0xd8a846), roughness=0.28, metallic=0.92),
        "brass": make_pbr_mat("Brass", hex_to_linear(0xcfa048), roughness=0.25, metallic=0.90),
        "glass_dark": make_pbr_mat("GlassDark", hex_to_linear(0x233138), roughness=0.14, metallic=0.25),
        "glass_blue": make_pbr_mat("GlassBlue", hex_to_linear(0x7ca7b8), roughness=0.15, metallic=0.18),
        "glass_warm": make_pbr_mat(
            "GlassWarm", hex_to_linear(0xf2d298), roughness=0.25,
            emission=hex_to_linear(0xffc97a), emission_strength=0.65
        ),
        "velvet_red": make_pbr_mat("VelvetRed", hex_to_linear(0x8e2b2b), roughness=0.92),
        "clock_dial": make_pbr_mat("ClockDial", (0.95, 0.92, 0.85), roughness=0.5, image=make_clock_texture()),
        "awning_red": make_pbr_mat(
            "AwningRed", (0.7, 0.2, 0.15), roughness=0.88,
            image=make_striped_awning_texture("AwningRedTex", (176, 56, 48), (242, 232, 212), stripes=12)
        ),
        "awning_green": make_pbr_mat(
            "AwningGreen", (0.2, 0.4, 0.25), roughness=0.88,
            image=make_striped_awning_texture("AwningGreenTex", (58, 102, 74), (242, 232, 212), stripes=12)
        ),
        "awning_ochre": make_pbr_mat(
            "AwningOchre", (0.75, 0.55, 0.2), roughness=0.88,
            image=make_striped_awning_texture("AwningOchreTex", (196, 138, 56), (246, 238, 220), stripes=12)
        ),
        "ceramic_white": make_pbr_mat("CeramicWhite", hex_to_linear(0xf6f2e8), roughness=0.22),
        "car_paint": make_pbr_mat("CarPaint", hex_to_linear(0xc9553d), roughness=0.26, metallic=0.25),
        "chrome": make_pbr_mat("Chrome", hex_to_linear(0xd8d6d0), roughness=0.18, metallic=0.95),
        "rubber": make_pbr_mat("Rubber", hex_to_linear(0x262524), roughness=0.88),
        "pastry_gold": make_pbr_mat("PastryGold", hex_to_linear(0xd99b44), roughness=0.65),
        "pastry_pink": make_pbr_mat("PastryPink", hex_to_linear(0xd97d8a), roughness=0.55),
        "pastry_choc": make_pbr_mat("PastryChoc", hex_to_linear(0x4d2d1e), roughness=0.50),
        "shrub_green": make_pbr_mat("ShrubGreen", hex_to_linear(0x4e6b3a), roughness=0.90),
    }


class MeshBuilder:
    """Collects geometry per material and builds clean UV-mapped Blender meshes."""

    def __init__(self, palette, uv_scale=0.25):
        self.palette = palette
        self.uv_scale = uv_scale
        self.bms = {}  # mat_key -> bmesh

    def bm(self, mat_key):
        if mat_key not in self.bms:
            self.bms[mat_key] = bmesh.new()
        return self.bms[mat_key]

    def box(self, mat_key, sx, sy, sz, x=0.0, y=0.0, z=0.0, rx=0.0, ry=0.0, rz=0.0):
        """Box centered at (x, y, z) in Blender coords (Z up)."""
        bm = self.bm(mat_key)
        mat = (
            Matrix.Translation((x, y, z))
            @ Matrix.Rotation(rz, 4, 'Z')
            @ Matrix.Rotation(ry, 4, 'Y')
            @ Matrix.Rotation(rx, 4, 'X')
            @ Matrix.Diagonal((sx, sy, sz, 1.0))
        )
        bmesh.ops.create_cube(bm, size=1.0, matrix=mat)

    def box_base(self, mat_key, sx, sy, sz, x=0.0, y=0.0, z0=0.0, rz=0.0):
        """Box whose bottom sits at z=z0."""
        self.box(mat_key, sx, sy, sz, x, y, z0 + sz * 0.5, rz=rz)

    def cyl(self, mat_key, r1, r2, depth, segs=12, x=0.0, y=0.0, z=0.0, rx=0.0, ry=0.0, rz=0.0):
        bm = self.bm(mat_key)
        mat = (
            Matrix.Translation((x, y, z))
            @ Matrix.Rotation(rz, 4, 'Z')
            @ Matrix.Rotation(ry, 4, 'Y')
            @ Matrix.Rotation(rx, 4, 'X')
        )
        bmesh.ops.create_cone(
            bm,
            cap_ends=True,
            cap_tris=False,
            segments=segs,
            radius1=r1,
            radius2=r2,
            depth=depth,
            matrix=mat,
        )

    def sphere(self, mat_key, radius, x=0.0, y=0.0, z=0.0, sx=1.0, sy=1.0, sz=1.0, u=12, v=8):
        bm = self.bm(mat_key)
        mat = Matrix.Translation((x, y, z)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.create_uvsphere(bm, u_segments=u, v_segments=v, radius=radius, matrix=mat)

    def dome_hemi(self, mat_key, radius, x=0.0, y=0.0, z0=0.0, u=16, v=8, sz=1.0):
        bm = self.bm(mat_key)
        rings = []
        for iv in range(v + 1):
            phi = (iv / v) * (math.pi * 0.5)
            r = math.cos(phi) * radius
            zz = z0 + math.sin(phi) * radius * sz
            ring = []
            for iu in range(u):
                th = (iu / u) * math.pi * 2.0
                ring.append(bm.verts.new((x + math.cos(th) * r, y + math.sin(th) * r, zz)))
            rings.append(ring)
        for iv in range(v):
            for iu in range(u):
                iu2 = (iu + 1) % u
                try:
                    bm.faces.new((rings[iv][iu], rings[iv][iu2], rings[iv + 1][iu2], rings[iv + 1][iu]))
                except ValueError:
                    pass

    def prism_gable(self, mat_key, span_x, len_y, rise_z, x=0.0, y=0.0, z0=0.0, rz=0.0):
        """Triangular gable prism running along Y (ridge along Y), base at z0."""
        bm = self.bm(mat_key)
        hx = span_x * 0.5
        hy = len_y * 0.5
        rot = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(rz, 4, 'Z')
        pts = [
            (-hx, -hy, 0.0), (hx, -hy, 0.0), (0.0, -hy, rise_z),
            (-hx,  hy, 0.0), (hx,  hy, 0.0), (0.0,  hy, rise_z),
        ]
        vs = [bm.verts.new(rot @ Vector(p)) for p in pts]
        bm.faces.new((vs[0], vs[1], vs[2]))
        bm.faces.new((vs[4], vs[3], vs[5]))
        bm.faces.new((vs[0], vs[3], vs[4], vs[1]))
        bm.faces.new((vs[1], vs[4], vs[5], vs[2]))
        bm.faces.new((vs[3], vs[0], vs[2], vs[5]))

    def hip_roof(self, mat_key, sx, sy, rise_z, ridge_ratio=0.55, x=0.0, y=0.0, z0=0.0, rz=0.0):
        """4-sloped terracotta hip roof with base at z0."""
        bm = self.bm(mat_key)
        hx, hy = sx * 0.5, sy * 0.5
        rx = hx * ridge_ratio if sx >= sy else 0.0
        ry = hy * ridge_ratio if sy > sx else 0.0
        rot = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(rz, 4, 'Z')
        b0 = bm.verts.new(rot @ Vector((-hx, -hy, 0)))
        b1 = bm.verts.new(rot @ Vector(( hx, -hy, 0)))
        b2 = bm.verts.new(rot @ Vector(( hx,  hy, 0)))
        b3 = bm.verts.new(rot @ Vector((-hx,  hy, 0)))
        if sx >= sy:
            t0 = bm.verts.new(rot @ Vector((-rx, 0, rise_z)))
            t1 = bm.verts.new(rot @ Vector(( rx, 0, rise_z)))
            bm.faces.new((b0, b1, t1, t0))
            bm.faces.new((b2, b3, t0, t1))
            bm.faces.new((b1, b2, t1))
            bm.faces.new((b3, b0, t0))
        else:
            t0 = bm.verts.new(rot @ Vector((0, -ry, rise_z)))
            t1 = bm.verts.new(rot @ Vector((0,  ry, rise_z)))
            bm.faces.new((b0, b1, t0))
            bm.faces.new((b2, b3, t1))
            bm.faces.new((b1, b2, t1, t0))
            bm.faces.new((b3, b0, t0, t1))
        bm.faces.new((b3, b2, b1, b0))

    def gable_roof_shell(self, mat_key, span_x, len_y, rise_z, thick=0.22, x=0.0, y=0.0, z0=0.0, rz=0.0):
        """Two sloped roof slabs meeting at a ridge along Y."""
        half_x = span_x * 0.5
        slope_len = math.hypot(half_x, rise_z)
        ang = math.atan2(rise_z, half_x)
        rot_z = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(rz, 4, 'Z')
        for side in (-1, 1):
            local = (
                Matrix.Translation((side * half_x * 0.5, 0.0, rise_z * 0.5 + thick * 0.45))
                @ Matrix.Rotation(side * ang, 4, 'Y')
                @ Matrix.Diagonal((slope_len + 0.18, len_y, thick, 1.0))
            )
            bmesh.ops.create_cube(self.bm(mat_key), size=1.0, matrix=rot_z @ local)

    def arch_ring(
        self,
        mat_key,
        radius_in,
        radius_out,
        depth,
        x=0.0,
        y=0.0,
        z=0.0,
        pointed=False,
        segs=12,
        rz=0.0,
    ):
        """Semicircular or pointed Gothic archivolt facing -Y (front in Blender = +Z in Three.js)."""
        bm = self.bm(mat_key)
        rot = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')
        hy = depth * 0.5
        pts_in = []
        pts_out = []
        for i in range(segs + 1):
            t = i / segs
            ang = math.pi * t
            if pointed:
                # Pointed ogival profile: lift apex by 32%
                c = math.cos(ang)
                s = math.sin(ang)
                lift = 1.0 + 0.34 * (s ** 1.6)
                pts_in.append((c * radius_in, s * radius_in * lift))
                pts_out.append((c * radius_out, s * radius_out * lift))
            else:
                pts_in.append((math.cos(ang) * radius_in, math.sin(ang) * radius_in))
                pts_out.append((math.cos(ang) * radius_out, math.sin(ang) * radius_out))
        for i in range(segs):
            a0, a1 = pts_in[i], pts_in[i + 1]
            b0, b1 = pts_out[i], pts_out[i + 1]
            f_in0 = bm.verts.new(rot @ Vector((a0[0], -hy, a0[1])))
            f_in1 = bm.verts.new(rot @ Vector((a1[0], -hy, a1[1])))
            f_out1 = bm.verts.new(rot @ Vector((b1[0], -hy, b1[1])))
            f_out0 = bm.verts.new(rot @ Vector((b0[0], -hy, b0[1])))
            k_in0 = bm.verts.new(rot @ Vector((a0[0],  hy, a0[1])))
            k_in1 = bm.verts.new(rot @ Vector((a1[0],  hy, a1[1])))
            k_out1 = bm.verts.new(rot @ Vector((b1[0],  hy, b1[1])))
            k_out0 = bm.verts.new(rot @ Vector((b0[0],  hy, b0[1])))
            bm.faces.new((f_in0, f_out0, f_out1, f_in1))
            bm.faces.new((k_in1, k_out1, k_out0, k_in0))
            bm.faces.new((f_out0, k_out0, k_out1, f_out1))
            bm.faces.new((k_in0, f_in0, f_in1, k_in1))

    def arch_spandrel(
        self,
        mat_key,
        bay_w,
        radius_in,
        top_h,
        depth,
        x=0.0,
        y=0.0,
        z=0.0,
        pointed=False,
        segs=10,
        rz=0.0,
    ):
        """Solid masonry spandrel filling the wall above an arch opening up to z+top_h."""
        bm = self.bm(mat_key)
        rot = Matrix.Translation((x, y, z)) @ Matrix.Rotation(rz, 4, 'Z')
        hy = depth * 0.5
        hw = bay_w * 0.5
        pts = []
        for i in range(segs + 1):
            t = i / segs
            ang = math.pi * t
            c, s = math.cos(ang), math.sin(ang)
            lift = (1.0 + 0.34 * (s ** 1.6)) if pointed else 1.0
            pts.append((c * radius_in, s * radius_in * lift))
        # Build non-overlapping vertical strips from arch curve up to top_h
        for i in range(segs):
            ax, az = pts[i]
            bx, bz = pts[i + 1]
            v0 = bm.verts.new(rot @ Vector((ax, -hy, az)))
            v1 = bm.verts.new(rot @ Vector((bx, -hy, bz)))
            v2 = bm.verts.new(rot @ Vector((bx, -hy, top_h)))
            v3 = bm.verts.new(rot @ Vector((ax, -hy, top_h)))
            w0 = bm.verts.new(rot @ Vector((ax, hy, az)))
            w1 = bm.verts.new(rot @ Vector((bx, hy, bz)))
            w2 = bm.verts.new(rot @ Vector((bx, hy, top_h)))
            w3 = bm.verts.new(rot @ Vector((ax, hy, top_h)))
            bm.faces.new((v0, v3, v2, v1))
            bm.faces.new((w1, w2, w3, w0))
            bm.faces.new((w0, v0, v1, w1))
            bm.faces.new((v3, w3, w2, v2))
        # Fill the pier-shoulder strips cleanly outside radius_in..hw (non-overlapping!)
        shoulder = hw - radius_in
        if shoulder > 0.02:
            for side in (-1, 1):
                cx = side * (radius_in + shoulder * 0.5)
                m = rot @ Matrix.Translation((cx, 0.0, top_h * 0.5)) @ Matrix.Diagonal((shoulder, depth, top_h, 1.0))
                bmesh.ops.create_cube(bm, size=1.0, matrix=m)

    def column(self, mat_key, cap_mat, radius, height, x=0.0, y=0.0, z0=0.0, segs=10):
        self.box_base(cap_mat, radius * 2.8, radius * 2.8, height * 0.08, x, y, z0)
        self.cyl(mat_key, radius * 1.04, radius * 0.92, height * 0.84, segs, x, y, z0 + height * 0.50)
        self.box_base(cap_mat, radius * 2.9, radius * 2.9, height * 0.08, x, y, z0 + height * 0.92)

    def merlon_row(self, mat_key, length, count, x=0.0, y=0.0, z0=0.0, height=1.25, depth=0.45, swallowtail=True, rz=0.0):
        """Ghibelline swallowtail (a coda di rondine) or Guelph square crenellations along local X."""
        rot = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(rz, 4, 'Z')
        step = length / max(1, count)
        mw = step * 0.62
        for i in range(count):
            lx = -length * 0.5 + (i + 0.5) * step
            if swallowtail:
                # Base stem + two notched horns forming the classic Ghibelline V-notch
                for dx, dw, dz0, dh in [
                    (0.0, mw, 0.0, height * 0.55),
                    (-mw * 0.28, mw * 0.42, height * 0.55, height * 0.45),
                    ( mw * 0.28, mw * 0.42, height * 0.55, height * 0.45),
                ]:
                    m = rot @ Matrix.Translation((lx + dx, 0.0, dz0 + dh * 0.5)) @ Matrix.Diagonal((dw, depth, dh, 1.0))
                    bmesh.ops.create_cube(self.bm(mat_key), size=1.0, matrix=m)
            else:
                m = rot @ Matrix.Translation((lx, 0.0, height * 0.5)) @ Matrix.Diagonal((mw, depth, height, 1.0))
                bmesh.ops.create_cube(self.bm(mat_key), size=1.0, matrix=m)

    def bifora(self, frame_mat, stone_mat, glass_mat, width, height, x, y, z0, rz=0.0):
        """Gothic paired lancet window (bifora) facing -Y with central stone colonnette & oculus."""
        rot = Matrix.Translation((x, y, z0)) @ Matrix.Rotation(rz, 4, 'Z')
        # Deep dark glass backing
        m = rot @ Matrix.Translation((0, 0.12, height * 0.5)) @ Matrix.Diagonal((width * 0.88, 0.14, height * 0.88, 1.0))
        bmesh.ops.create_cube(self.bm(glass_mat), size=1.0, matrix=m)
        # Outer stone sill & brick jambs
        for lx, ly, lz, sx, sy, sz, mk in [
            (0.0, -0.10, -0.06, width + 0.35, 0.36, 0.16, stone_mat),
            (-width * 0.48, -0.04, height * 0.36, 0.22, 0.28, height * 0.72, frame_mat),
            ( width * 0.48, -0.04, height * 0.36, 0.22, 0.28, height * 0.72, frame_mat),
        ]:
            mm = rot @ Matrix.Translation((lx, ly, lz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
            bmesh.ops.create_cube(self.bm(mk), size=1.0, matrix=mm)
        # Outer round brick archivolt
        self.arch_ring(frame_mat, width * 0.44, width * 0.58, 0.30, x, y, z0 + height * 0.62, pointed=False, segs=10, rz=rz)
        # Central slender marble colonnette + twin inner arches + stone oculus ring
        col_pos = rot @ Vector((0, -0.05, height * 0.34))
        self.cyl(stone_mat, 0.07, 0.065, height * 0.58, 8, col_pos.x, col_pos.y, col_pos.z)
        for side in (-1, 1):
            p = rot @ Vector((side * width * 0.22, -0.02, height * 0.54))
            self.arch_ring(stone_mat, width * 0.17, width * 0.23, 0.20, p.x, p.y, p.z, pointed=True, segs=8, rz=rz)
        oc_pos = rot @ Vector((0, -0.04, height * 0.82))
        self.cyl(stone_mat, width * 0.15, width * 0.15, 0.22, 10, oc_pos.x, oc_pos.y, oc_pos.z, rx=math.pi * 0.5, rz=rz)

    def build_objects(self, prefix, parent=None, uv_overrides=None):
        """Converts all material bmeshes into UV-projected Blender objects."""
        uv_overrides = uv_overrides or {}
        objs = []
        for mat_key, bm in self.bms.items():
            bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
            uv_layer = bm.loops.layers.uv.verify()
            scale = uv_overrides.get(mat_key, self.uv_scale)
            if mat_key == "clock_dial":
                # Planar fit UV 0..1 on clock dial face
                xs = [v.co.x for v in bm.verts]
                zs = [v.co.z for v in bm.verts]
                min_x, max_x = min(xs), max(xs)
                min_z, max_z = min(zs), max(zs)
                dx = max(1e-4, max_x - min_x)
                dz = max(1e-4, max_z - min_z)
                for f in bm.faces:
                    for loop in f.loops:
                        co = loop.vert.co
                        loop[uv_layer].uv = ((co.x - min_x) / dx, (co.z - min_z) / dz)
            else:
                # Box UV projection in meters so brick/stone/tile textures never stretch
                for f in bm.faces:
                    n = f.normal
                    ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
                    for loop in f.loops:
                        co = loop.vert.co
                        if az >= ax and az >= ay:
                            u, v = co.x * scale, co.y * scale
                        elif ax >= ay:
                            u, v = co.y * scale, co.z * scale
                        else:
                            u, v = co.x * scale, co.z * scale
                        loop[uv_layer].uv = (u, v)

            mesh = bpy.data.meshes.new(f"{prefix}_{mat_key}")
            bm.to_mesh(mesh)
            bm.free()
            mesh.materials.append(self.palette[mat_key])
            obj = bpy.data.objects.new(f"{prefix}_{mat_key}", mesh)
            bpy.context.collection.objects.link(obj)
            if parent is not None:
                obj.parent = parent
            objs.append(obj)
        self.bms.clear()
        return objs


def export_glb(filepath):
    os.makedirs(os.path.dirname(filepath), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=filepath,
        export_format='GLB',
        export_yup=True,
        export_apply=True,
        export_image_format='JPEG',
        export_image_quality=82,
        export_materials='EXPORT',
    )
    kb = os.path.getsize(filepath) / 1024.0
    print(f"Exported {filepath} ({kb:.1f} KB)")
