"""Trim sheet and snow-park hardware: rounded bevels, baked vertex occlusion."""

import bpy
import bmesh
import numpy as np
from mathutils import Euler, Matrix

from alpine_lib import *  # noqa: F401,F403

# Horizontal strips of the 1024 trim sheet: they tile along U. (v0, v1, metres per U tile)
STRIPS = {
    "steel": (0.000, 0.110, 1.6),
    "paint": (0.125, 0.235, 1.6),       # white paint, tinted by vertex colour
    "dark": (0.250, 0.360, 1.6),        # bolted polymer panel
    "wood": (0.375, 0.485, 2.0),
    "fabric": (0.500, 0.610, 1.0),      # coated textile, tinted by vertex colour
    "deck": (0.625, 0.735, 2.4),        # slick HDPE with slide marks, tinted
    "banner": (0.750, 0.985, 8.0),      # printed graphics
}
ORANGE = srgb_to_linear([1.0, 0.42, 0.10])
CYAN = srgb_to_linear([0.02, 0.78, 0.94])
WHITE = np.array([1.0, 1.0, 1.0])
SNOW = np.array([0.99, 1.0, 1.0])


def build_trim_sheet():
    clear_scene()
    n = 1024
    alb = np.ones((n, n, 3)) * 0.5
    hgt = np.zeros((n, n))
    rough = np.ones((n, n)) * 0.6
    metal = np.zeros((n, n))
    u = np.arange(n) / n
    fine = periodic_noise(n, 60, 400, 0.3, 1)
    blot = periodic_noise(n, 2, 24, 1.2, 2)
    scratch = periodic_noise(n, 2, 300, 0.35, 3, aspect=9.0)
    scr = np.clip((scratch - 1.7) * 1.4, 0, 1)

    def rows(name):
        a, b, _ = STRIPS[name]
        i0, i1 = int(a * n), int(b * n)
        pad = 7
        s = slice(max(0, i0 - pad), min(n, i1 + pad))
        v = np.clip((np.arange(n)[s] - i0) / (i1 - i0), 0, 1)
        return s, v[:, None], np.broadcast_to(u[None, :], (len(v), n))

    def dots(uu, v, nu, rows_v, aspect, rad):
        d = np.full(uu.shape, 9.0)
        for rv in rows_v:
            du = (np.abs((uu * nu) % 1 - 0.5)) / nu * aspect
            d = np.minimum(d, np.hypot(du, v - rv))
        return 1 - smoothstep(rad * 0.75, rad, d), d

    s, v, uu = rows("steel")
    alb[s] = srgb_to_linear([0.78, 0.82, 0.86]) * (0.92 + 0.07 * scratch[s] + 0.05 * blot[s])[..., None]
    rough[s] = 0.30 + 0.06 * scratch[s] + 0.10 * scr[s]
    metal[s] = 1
    hgt[s] = scratch[s] * 0.12 - scr[s] * 0.5

    s, v, uu = rows("paint")
    edge = np.exp(-np.minimum(v, 1 - v) * 22)
    chip = smoothstep(0.55, 0.75, 0.42 * blot[s] + 0.28 * fine[s] + 0.55 * edge - 0.28)
    alb[s] = lerp(np.ones(3) * 0.90 * (1 - 0.05 * np.clip(blot[s], 0, 2))[..., None], srgb_to_linear([0.45, 0.46, 0.48]), chip[..., None])
    rough[s] = lerp(0.36 + 0.04 * fine[s] + 0.25 * scr[s], 0.5, chip)
    metal[s] = chip * 0.8
    hgt[s] = fine[s] * 0.08 - chip * 0.8 - scr[s] * 0.35

    s, v, uu = rows("dark")
    bolt, bd = dots(uu, v, 12, (0.14, 0.86), 1 / 0.11, 0.055)
    seam = np.exp(-((((uu * 3) % 1) - 0.5) / 0.006) ** 2)
    alb[s] = lerp(srgb_to_linear([0.15, 0.18, 0.23]) * (1 + 0.16 * blot[s] + 0.10 * fine[s])[..., None], srgb_to_linear([0.66, 0.70, 0.74]), bolt[..., None]) * (1 - 0.6 * seam)[..., None]
    rough[s] = lerp(0.62 + 0.05 * fine[s], 0.32, bolt)
    metal[s] = bolt
    hgt[s] = fine[s] * 0.16 + bolt * 2.2 - seam * 2.5

    s, v, uu = rows("wood")
    grain = periodic_noise(n, 3, 260, 0.6, 8, aspect=11.0)
    plank = np.floor(v * 3)
    gap = np.exp(-((((v * 3) % 1) - 0.5) ** 2 - 0.25) ** 2 * 900)
    alb[s] = srgb_to_linear([0.60, 0.44, 0.29]) * (1 + 0.15 * grain[s] + 0.10 * np.sin(plank * 5.1))[..., None] * (1 - 0.75 * gap)[..., None]
    rough[s] = 0.74 - 0.05 * grain[s]
    hgt[s] = grain[s] * 0.35 - gap * 3.0

    s, v, uu = rows("fabric")
    weave = np.sin(uu * n * np.pi / 2.0) * np.sin(np.arange(n)[s][:, None] * np.pi / 2.0)
    alb[s] = np.ones(3) * (0.90 + 0.03 * blot[s])[..., None]
    rough[s] = 0.72
    hgt[s] = weave * 0.10 + blot[s] * 0.9

    s, v, uu = rows("deck")
    slide = np.clip(periodic_noise(n, 1, 200, 0.5, 9, aspect=18.0)[s], -2, 2.5)
    alb[s] = np.ones(3) * (0.88 + 0.06 * slide)[..., None]
    rough[s] = 0.28 + 0.07 * np.abs(slide)
    hgt[s] = slide * 0.22

    # Printed banner: text objects rasterised with a Cycles bake
    a, b, _ = STRIPS["banner"]
    i0, i1 = int(a * n), int(b * n)
    hh, ww = i1 - i0, n * 2
    plate = mesh_object("plate", [(0, 0, 0), (8, 0, 0), (8, 1.9, 0), (0, 1.9, 0)], [(0, 1, 2, 3)], smooth=False)
    set_uv(plate, [(0, 0), (1, 0), (1, 1), (0, 1)])
    highs = []
    for text, x, size in (("ALPINE SHRED", 2.55, 0.66), ("FINISH", 6.15, 0.86)):
        cu = bpy.data.curves.new("t", "FONT")
        cu.body, cu.size, cu.align_x, cu.align_y, cu.offset = text, size, "CENTER", "CENTER", 0.022
        cu.extrude = 0.01
        t = link(bpy.data.objects.new("t", cu))
        t.location = (x, 0.95, 0.03)
        select_only([t])
        bpy.ops.object.convert(target="MESH")
        t = bpy.context.view_layer.objects.active
        set_attr(t, "albedo", [1, 1, 1])
        highs.append(t)
    mask = bake(plate, highs, ww, hh, "EMIT", "albedo", extrusion=0.1, samples=16, margin=0)[..., 0].reshape(hh, n, 2).mean(-1)
    v = (np.arange(hh) / hh)[:, None]
    uu = np.broadcast_to(u, (hh, n))
    base = np.ones((hh, n, 3)) * srgb_to_linear([0.07, 0.11, 0.19])
    # ridge line silhouette behind the lettering, chequered ends
    ridge = 0.24 + 0.13 * np.abs(((uu * 7) % 1) * 2 - 1) + 0.09 * np.abs(((uu * 17 + 0.3) % 1) * 2 - 1)
    base = np.where((v < ridge)[..., None], srgb_to_linear([0.10, 0.19, 0.31]), base)
    base = np.where((v < 0.07)[..., None], ORANGE, base)
    base = np.where((v > 0.93)[..., None], CYAN, base)
    chk = ((np.floor(uu * 64) + np.floor(v * 1.9 * 8)) % 2) > 0
    inchk = (uu < 0.0625) | (uu > 0.9375) | ((uu > 0.5625) & (uu < 0.625))
    base = np.where(inchk[..., None], np.where(chk[..., None], 0.92, 0.03), base)
    base = lerp(base, np.ones(3) * 0.95, mask[..., None])
    alb[i0:i1] = base
    alb[i1:] = base[-1]
    alb[i0 - 7:i0] = base[0]
    rough[i0:], metal[i0:] = 0.55, 0
    hgt[i0:] = blot[i0:] * 0.5

    nrm = height_to_normal(hgt, 1.5) * 0.5 + 0.5
    cav = np.clip(1 + (hgt - _wide(hgt)) * 0.22, 0.35, 1)
    save_texture("trim_albedo", np.clip(alb, 0, 1), quality=88, srgb=True)
    save_texture("trim_normal", nrm, quality=84)
    save_texture("trim_orm", np.stack([cav, np.clip(rough, 0.05, 1), np.clip(metal, 0, 1)], -1)[::2, ::2], quality=82)


def _wide(h):
    for _ in range(8):
        for ax_ in (0, 1):
            h = 0.25 * np.roll(h, 1, ax_) + 0.5 * h + 0.25 * np.roll(h, -1, ax_)
    return h


# ───────────────────────── modelling kit ─────────────────────────

class Kit:
    """Collects bevelled primitives that share the trim sheet."""

    def __init__(self):
        self.objs = []

    def _finish(self, bm, strip, color, mat, axis, scale=1.0, fit=True):
        bm.transform(mat)
        bm.normal_update()
        v0, v1, tile = STRIPS[strip]
        uvl = bm.loops.layers.uv.verify()
        inv = mat.inverted_safe()
        for f in bm.faces:
            nl = (inv.to_3x3() @ f.normal)
            k = max(range(3), key=lambda i: abs(nl[i]))
            axes = [i for i in range(3) if i != k]
            long_ax = axis if axis in axes else axes[0]
            short = [i for i in axes if i != long_ax][0]
            for lp in f.loops:
                p = inv @ lp.vert.co
                lo, hi = self._bounds[short]
                t = (p[short] - lo) / max(1e-6, hi - lo) if fit else 0.5
                lp[uvl].uv = (p[long_ax] / tile * scale, v0 + (v1 - v0) * (0.04 + 0.92 * min(1, max(0, t))))
        me = bpy.data.meshes.new("part")
        bm.to_mesh(me)
        bm.free()
        o = link(bpy.data.objects.new("part", me))
        me.polygons.foreach_set("use_smooth", [True] * len(me.polygons))
        set_vertex_color(o, color)
        # Weighted normals keep the flats flat and let only the bevels catch light
        apply_modifier(o, "WEIGHTED_NORMAL", keep_sharp=True, weight=80)
        self.objs.append(o)
        return o

    def _measure(self, bm):
        co = np.array([v.co for v in bm.verts])
        self._bounds = list(zip(co.min(0), co.max(0)))

    def box(self, size, at, strip, color=WHITE, rot=(0, 0, 0), bevel=0.03, segs=2, axis=None, uv=1.0):
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((*size, 1)))
        if bevel:
            bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.45), segments=segs, profile=0.5, affect="EDGES")
        self._measure(bm)
        mat = Matrix.Translation(at) @ Euler(rot).to_matrix().to_4x4()
        return self._finish(bm, strip, color, mat, int(np.argmax(size)) if axis is None else axis, uv)

    def tube(self, path, radius, strip, color=WHITE, sides=10, caps=True):
        """Swept round profile with rounded caps; U follows the length."""
        path = np.array(path, float)
        radius = np.broadcast_to(np.asarray(radius, float), (len(path),)).copy()
        if caps:
            d0, d1 = path[0] - path[1], path[-1] - path[-2]
            d0, d1 = d0 / np.linalg.norm(d0), d1 / np.linalg.norm(d1)
            path = np.concatenate([[path[0] + d0 * radius[0] * 0.5], path, [path[-1] + d1 * radius[-1] * 0.5]])
            radius = np.concatenate([[radius[0] * 0.55], radius, [radius[-1] * 0.55]])
        v0, v1, tile = STRIPS[strip]
        tan = np.gradient(path, axis=0)
        tan /= np.linalg.norm(tan, axis=1, keepdims=True)
        ref = np.array([1.0, 0, 0]) if abs(tan[0][0]) < 0.9 else np.array([0, 0, 1.0])
        dist = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(path, axis=0), axis=1))])
        V, UV, F = [], [], []
        for p, t, r, d in zip(path, tan, radius, dist):
            a = ref - t * (ref @ t)
            a /= np.linalg.norm(a)
            b = np.cross(t, a)
            for i in range(sides + 1):
                an = i / sides * 2 * np.pi
                V.append(p + (a * np.cos(an) + b * np.sin(an)) * r)
                UV.append((d / tile, lerp(v0, v1, 0.04 + 0.92 * (0.5 - 0.5 * np.cos(an)))))
        m = sides + 1
        for j in range(len(path) - 1):
            for i in range(sides):
                F.append((j * m + i, j * m + i + 1, (j + 1) * m + i + 1, (j + 1) * m + i))
        k = len(V)
        for end, j in ((0, 0), (1, len(path) - 1)):
            V.append(path[j]); UV.append(UV[j * m])
            for i in range(sides):
                tri = (j * m + i + 1, j * m + i, k + end) if end == 0 else (j * m + i, j * m + i + 1, k + end)
                F.append(tri)
        o = mesh_object("tube", V, F)
        set_uv(o, UV)
        set_vertex_color(o, color)
        self.objs.append(o)
        return o

    def build(self, name, ao_distance=0.6, strength=0.75):
        o = join(self.objs, name)
        # Occlusion per vertex: contact depth without unique UVs
        tint = np.empty(len(o.data.vertices) * 4)
        o.data.color_attributes.active_color.data.foreach_get("color", tint)
        tint = tint.reshape(-1, 4)[:, :3]
        sc = bpy.context.scene
        sc.cycles.samples = 48
        sc.world.light_settings.distance = ao_distance
        o.data.materials.clear()
        o.data.materials.append(named_material("TRIM"))
        select_only([o])
        bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
        ao = np.empty(len(o.data.vertices) * 4)
        o.data.color_attributes.active_color.data.foreach_get("color", ao)
        ao = ao.reshape(-1, 4)[:, :1]
        set_vertex_color(o, tint * (1 - strength * (1 - np.clip(ao, 0, 1))))
        apply_modifier(o, "TRIANGULATE", keep_custom_normals=True)
        return o


def snow_surface(name, xs, ys, height, color):
    """Grid of sculpted snow. Uses the game's own snow shader through the SNOW material."""
    X, Y = np.meshgrid(xs, ys)
    Z = height(X, Y)
    ny, nx = X.shape
    idx = np.arange(ny * nx).reshape(ny, nx)
    F = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    o = mesh_object(name, np.stack([X, Y, Z], -1).reshape(-1, 3), F)
    set_vertex_color(o, color(X, Y, Z).reshape(-1, 3))
    apply_modifier(o, "TRIANGULATE")
    set_material(o, "SNOW")
    return o


def side_profile(half, flare=1.35):
    """Across-slope samples: flat ride surface, rounded shoulder, flared bank."""
    inner = np.array([0, 0.34, 0.68, 0.9, 0.945, 0.965, 1.0]) * half
    outer = half + np.array([0.10, 0.28, 0.55, 0.85, 1.12, flare])
    pos = np.concatenate([inner, outer])
    return np.concatenate([-pos[:0:-1], pos])


def bank(X, half, flare=1.35):
    """1 on the ride surface, rounded off to 0 at the foot of the bank."""
    t = np.clip((np.abs(X) - half * 0.985) / flare, 0, 1)
    return np.where(np.abs(X) <= half * 0.985, 1.0, 1 - smoothstep(0, 1, t ** 0.85))


def dye(base, mask, color):
    return lerp(base, color, np.clip(mask, 0, 1)[..., None])


SINK = 0.06


def build_kicker():
    """Ride surface equals MountainTerrain.evaluateKicker: h = 3.2 * u^1.85."""
    clear_scene()
    half, length, top = 3.7, 11.2, 3.2
    y = np.concatenate([np.linspace(0, 0.84, 13), [0.868, 0.872, 0.895, 0.899, 0.93, 0.934, 0.965, 0.985, 0.994, 1.0]]) * length - length / 2
    back = length / 2 + np.array([0.05, 0.20, 0.45, 0.8, 1.25, 1.75])
    ys = np.concatenate([[-length / 2 - 0.7], y, back])

    def height(X, Y):
        u = np.clip((Y + length / 2) / length, 0, 1)
        h = top * u ** 1.85
        fall = np.clip((Y - length / 2) / 1.75, 0, 1)
        h = h * (1 - smoothstep(0.0, 1.0, fall ** 0.8))
        h = h * bank(X, half)
        return h + 0.03 - np.where((Y < -length / 2 - 0.1) | (fall > 0.99) | (np.abs(X) > half + 1.3), SINK + 0.35, 0)

    def color(X, Y, Z):
        u = (Y + length / 2) / length
        on = (np.abs(X) < half * 0.97) & (u <= 1.0)
        c = np.ones(X.shape + (3,)) * SNOW
        side = (np.abs(X) > half) | (u > 1.001)
        c = np.where(side[..., None], c * [0.88, 0.94, 1.0], c)
        c = dye(c, on & (u > 0.933), ORANGE)
        c = dye(c, on & (u > 0.871) & (u < 0.896), CYAN)
        c = dye(c, on & (np.abs(X) > half * 0.93) & (u > 0.10) & (u < 0.869), ORANGE)
        return c

    snow = snow_surface("Park_BigAirKicker", side_profile(half), ys, height, color)
    k = Kit()
    for sx in (-1, 1):
        x = sx * (half + 0.32)
        yy = length * 0.455
        k.tube([(x, yy, 1.9), (x, yy, 3.4), (x, yy, 4.9)], [0.07, 0.065, 0.055], "paint", ORANGE, sides=8)
        k.box((0.05, 0.62, 0.95), (x, yy - 0.38, 4.35), "fabric", CYAN, bevel=0.02, segs=1, axis=2)
        k.tube([(x, yy, 3.02), (x, yy, 3.16)], 0.10, "dark", sides=8)
    hard = k.build("Park_BigAirKicker_Flags")
    export_glb("kicker_big_air.glb", [snow, hard])


def build_tabletop():
    """Ride surface equals evaluateKicker('tabletop'): ramp t^1.45, deck, straight landing."""
    clear_scene()
    half, length, top = 3.9, 19.0, 2.6
    u = np.concatenate([np.linspace(0, 0.27, 8), [0.296, 0.298, 0.312, 0.314, 0.332, 0.342, 0.352], np.linspace(0.38, 0.62, 5),
                        [0.645, 0.655, 0.665, 0.676, 0.678, 0.70], np.linspace(0.75, 1.0, 6)])
    ys = np.concatenate([[-length / 2 - 0.7], u * length - length / 2, [length / 2 + 0.7]])

    def height(X, Y):
        t = np.clip((Y + length / 2) / length, 0, 1)
        h = np.where(t < 0.34, np.clip(t / 0.34, 0, 1) ** 1.45, np.where(t < 0.66, 1.0, 1 - (t - 0.66) / 0.34)) * top
        return h * bank(X, half) + 0.03 - np.where((np.abs(Y) > length / 2 + 0.1) | (np.abs(X) > half + 1.3), SINK + 0.35, 0)

    def color(X, Y, Z):
        t = (Y + length / 2) / length
        on = np.abs(X) < half * 0.97
        c = np.ones(X.shape + (3,)) * SNOW
        c = np.where((np.abs(X) > half)[..., None], c * [0.88, 0.94, 1.0], c)
        c = dye(c, on & (t > 0.313) & (t < 0.35), ORANGE)
        c = dye(c, on & (t > 0.297) & (t < 0.3125), CYAN)
        c = dye(c, on & (t > 0.654) & (t < 0.677), CYAN)
        c = dye(c, on & (np.abs(X) > half * 0.93) & (t > 0.05) & (t < 0.95), ORANGE)
        return c

    snow = snow_surface("Park_Tabletop", side_profile(half), ys, height, color)
    k = Kit()
    for sx in (-1, 1):
        for y in (-3.05, 0.0, 3.05):
            x = sx * (half + 0.30)
            k.tube([(x, y, 1.7), (x, y, 2.8), (x, y, 3.65)], [0.085, 0.08, 0.07], "paint", ORANGE, sides=8)
            k.tube([(x, y, 3.28), (x, y, 3.46)], 0.088, "fabric", CYAN, sides=8, caps=False)
    hard = k.build("Park_Tabletop_Bollards")
    export_glb("tabletop.glb", [snow, hard])


RAIL_LEN = 17.5


def build_rail():
    """Top of the bar at 1.08 m (RailSplineData.heightAboveSnow), 17.5 m long."""
    clear_scene()
    k = Kit()
    z, h = 0.965, RAIL_LEN / 2
    ys = np.linspace(-h + 0.35, h - 0.35, 22)
    path = [(0, -h - 0.05, 0.60), (0, -h + 0.04, 0.80), (0, -h + 0.16, 0.925)] + [(0, y, z) for y in ys]
    path += [(0, h - 0.16, 0.925), (0, h - 0.04, 0.80), (0, h + 0.05, 0.60)]
    k.tube(path, 0.112, "deck", CYAN, sides=12)
    k.tube([(0, y, z + 0.082) for y in np.linspace(-h + 0.5, h - 0.5, 20)], 0.045, "steel", sides=6)
    for y in (-7.4, -3.7, 0.0, 3.7, 7.4):
        k.tube([(0, y, -0.25), (0, y, 0.45), (0, y, 0.90)], 0.066, "paint", ORANGE, sides=8)
        k.box((0.30, 0.34, 0.05), (0, y, 0.865), "dark", bevel=0.018, segs=1)
        for s in (-1, 1):
            k.tube([(s * 0.52, y, -0.15), (0, y, 0.52)], 0.034, "steel", sides=6)
        k.box((1.30, 0.34, 0.07), (0, y, 0.03), "dark", bevel=0.025, segs=1)
    export_glb("grind_rail.glb", [k.build("Park_GrindRail")])


def build_funbox():
    """Deck at 1.02 m over the full 17.5 m grind length, snow run-ups outside it."""
    clear_scene()
    k = Kit()
    h = RAIL_LEN / 2
    n = 7
    seg = RAIL_LEN / n
    for i in range(n):
        y = -h + seg * (i + 0.5)
        k.box((2.20, seg - 0.02, 1.10), (0, y, 0.40), "wood" if i % 2 else "dark", bevel=0.03, segs=1, axis=1)
        k.box((2.06, seg - 0.012, 0.07), (0, y, 0.975), "deck", CYAN if i not in (0, n - 1) else ORANGE, bevel=0.015, segs=1, axis=1)
        for sx in (-1, 1):
            k.box((0.09, 0.14, 0.98), (sx * 1.12, y - seg / 2, 0.42), "paint", ORANGE, bevel=0.02, segs=1)
    for sx in (-1, 1):
        k.tube([(sx * 1.08, y, 0.975) for y in np.linspace(-h, h, 15)], 0.055, "steel", sides=8)
    hard = k.build("Park_Funbox")

    half, run = 1.35, 2.5
    ys = np.concatenate([np.linspace(-h - run, -h + 0.05, 9), [-h + 0.3, h - 0.3], np.linspace(h - 0.05, h + run, 9)])

    def height(X, Y):
        d = np.clip((np.abs(Y) - h) / run, 0, 1)
        z = 0.97 * (1 - smoothstep(0, 1, d)) * bank(X, half, 1.0)
        z = np.where(np.abs(Y) < h - 0.1, -0.5, z)
        return z - np.where((d > 0.99) | (np.abs(X) > half + 0.95), 0.35, 0)

    snow = snow_surface("Park_Funbox_Banks", np.concatenate([-(half + np.array([1.0, .7, .4, .15])), [-half * .96, -half * .5, 0, half * .5, half * .96], half + np.array([.15, .4, .7, 1.0])]),
                        ys, height, lambda X, Y, Z: np.ones(X.shape + (3,)) * SNOW)
    export_glb("funbox.glb", [hard, snow])


def build_finish_arch():
    """Inflatable finish arch: pressure-tube legs with seams, printed beam, floodlights."""
    clear_scene()
    k = Kit()
    span, height = 8.0, 7.5
    for sx in (-1, 1):
        zs = np.linspace(-0.4, height - 0.2, 12)
        rad = [0.72 if i % 2 else 0.66 for i in range(len(zs))]
        k.tube([(sx * span, 0, z) for z in zs[:5]], rad[:5], "fabric", ORANGE, sides=14, caps=False)
        k.tube([(sx * span, 0, z) for z in zs[4:8]], rad[4:8], "fabric", WHITE, sides=14, caps=False)
        k.tube([(sx * span, 0, z) for z in zs[7:]], rad[7:], "fabric", CYAN, sides=14)
        k.box((2.0, 2.0, 0.55), (sx * span, 0, 0.15), "dark", bevel=0.14, segs=2)
        for sy in (-1, 1):
            k.tube([(sx * (span + 0.4), sy * 0.3, 5.9), (sx * (span + 2.6), sy * 2.2, 0.0)], 0.022, "steel", sides=5)
    k.box((2 * span + 1.5, 1.15, 1.9), (0, 0, height + 0.45), "dark", bevel=0.30, segs=3)
    for s in (-1, 1):
        # printed panel: U spans the strip once, readable from both sides
        v0, v1, _ = STRIPS["banner"]
        w, zc, hh, y = 7.55, height + 0.45, 0.78, s * 0.60
        V = [(w * s, y, zc - hh), (-w * s, y, zc - hh), (-w * s, y, zc + hh), (w * s, y, zc + hh)]
        o = mesh_object("banner", V, [(0, 1, 2, 3)], smooth=False)
        set_uv(o, [(0, v0), (1, v0), (1, v1), (0, v1)])
        set_vertex_color(o, WHITE)
        k.objs.append(o)
    lamps = Kit()
    for x in (-5.4, -1.8, 1.8, 5.4):
        k.box((0.10, 0.10, 0.5), (x, 0, height + 1.55), "steel", bevel=0.02, segs=1)
        for s in (-1, 1):
            k.box((0.92, 0.26, 0.52), (x, s * 0.20, height + 1.98), "dark", rot=(s * 0.45, 0, 0), bevel=0.07)
            lamps.box((0.78, 0.05, 0.40), (x, s * 0.335, height + 1.915), "fabric", WHITE, rot=(s * 0.45, 0, 0), bevel=0.015, segs=1)
    lamp = join(lamps.objs, "Park_FinishArch_Lamps")
    set_material(lamp, "LAMP")
    export_glb("finish_arch.glb", [k.build("Park_FinishArch", ao_distance=1.2), lamp])


def build_gate():
    """White fabric and poles: the game multiplies them by the red / blue gate colour."""
    clear_scene()
    k = Kit()
    for sx in (-0.38, 0.38):
        k.tube([(sx, 0, -0.2), (sx, 0, 0.9), (sx, 0, 2.28)], [0.036, 0.034, 0.028], "paint", sides=8)
        k.tube([(sx, 0, -0.05), (sx, 0, 0.16)], [0.075, 0.05], "fabric", WHITE * 0.25, sides=8)
    v0, v1, _ = STRIPS["fabric"]
    nx, nz = 9, 5
    V, UV, F, C = [], [], [], []
    for j in range(nz):
        for i in range(nx):
            t, r = i / (nx - 1), j / (nz - 1)
            V.append((-0.36 + 0.72 * t, 0.055 * np.sin(t * 2 * np.pi + r * 1.4) * (0.35 + np.sin(np.pi * t)), 1.38 + r * 0.80 + 0.03 * np.cos(t * 2 * np.pi)))
            UV.append((t * 0.7, lerp(v0, v1, 0.05 + 0.9 * r)))
            C.append(WHITE)
    for j in range(nz - 1):
        for i in range(nx - 1):
            q = j * nx + i
            F.append((q, q + 1, q + nx + 1, q + nx))
    o = mesh_object("flag", V, F)
    set_uv(o, UV)
    set_vertex_color(o, np.array(C))
    k.objs.append(o)
    export_glb("slalom_gate.glb", [k.build("Prop_SlalomGate", strength=0.4)])


def build_piste_marker():
    """Piste edge pole with reflective bands."""
    clear_scene()
    k = Kit()
    k.tube([(0, 0, -0.25), (0, 0, 0.9), (0, 0, 1.62)], [0.055, 0.050, 0.044], "paint", ORANGE, sides=8)
    k.tube([(0, 0, 1.34), (0, 0, 1.56)], 0.062, "fabric", CYAN * 1.3, sides=8)
    k.tube([(0, 0, 1.02), (0, 0, 1.12)], 0.058, "fabric", WHITE, sides=8, caps=False)
    export_glb("piste_marker.glb", [k.build("Prop_PisteMarker", strength=0.3)])


def build_park_features():
    build_kicker()
    build_tabletop()
    build_rail()
    build_funbox()
    build_finish_arch()
    build_gate()
    build_piste_marker()
