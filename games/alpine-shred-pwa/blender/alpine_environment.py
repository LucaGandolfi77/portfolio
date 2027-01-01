"""Snow and rock tiles, mountain panorama, snowy pine and granite boulder."""

import bpy
import numpy as np

from alpine_lib import *  # noqa: F401,F403


# ───────────────────────── tiling surfaces ─────────────────────────

def build_surface_tiles():
    """snow_detail: RG normal, B height (1024). rock_detail: RG normal, B albedo (512)."""
    n = 1024
    yy, xx = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    warp = periodic_noise(n, 2, 8, 1.2, 1) * 16
    ripple_src = periodic_noise(n, 9, 40, 0.9, 2, aspect=2.4)  # wind ripples, long across the slope
    ripple = ripple_src[(yy + warp.astype(int)) % n, xx]
    lumps = periodic_noise(n, 3, 22, 1.5, 3)
    grain = periodic_noise(n, 90, 420, 0.25, 4)
    h = 0.50 * np.tanh(ripple * 0.7) + 0.62 * lumps + 0.10 * grain
    nrm = height_to_normal(h, 5.5)
    hh = np.clip(0.5 + h * 0.19, 0, 1)
    save_texture("snow_detail", np.stack([nrm[..., 0] * 0.5 + 0.5, nrm[..., 1] * 0.5 + 0.5, hh], -1), quality=70)

    n = 512
    yy, xx = np.meshgrid(np.arange(n), np.arange(n), indexing="ij")
    base = periodic_noise(n, 2, 30, 1.25, 11)
    strata = periodic_noise(n, 5, 60, 0.9, 12, aspect=3.2)
    strata = strata[(yy + (base * 9).astype(int)) % n, xx]
    crack = -np.exp(-np.abs(periodic_noise(n, 3, 26, 1.1, 13)) * 9)
    fine = periodic_noise(n, 40, 200, 0.5, 14)
    h = 0.7 * base + 0.55 * strata + 0.9 * crack + 0.16 * fine
    nrm = height_to_normal(h, 2.4)
    alb = np.clip(0.62 + 0.13 * strata + 0.10 * base + 0.40 * crack + 0.06 * fine, 0.05, 1)
    save_texture("rock_detail", np.stack([nrm[..., 0] * 0.5 + 0.5, nrm[..., 1] * 0.5 + 0.5, alb], -1), quality=74)


# ───────────────────────── mountain panorama ─────────────────────────

def _bilinear(grid, x, y):
    n = grid.shape[0]
    x, y = np.clip(x, 0, n - 1.001), np.clip(y, 0, n - 1.001)
    i, j = x.astype(int), y.astype(int)
    fx, fy = x - i, y - j
    return (grid[j, i] * (1 - fx) + grid[j, i + 1] * fx) * (1 - fy) + (grid[j + 1, i] * (1 - fx) + grid[j + 1, i + 1] * fx) * fy


def _blur(h, k=1):
    for _ in range(k):
        for ax_ in (0, 1):
            h = 0.25 * np.roll(h, 1, ax_) + 0.5 * h + 0.25 * np.roll(h, -1, ax_)
    return h


def _erode(h, drops, steps, seed):
    """Vectorised droplet erosion: carves gullies and spurs, fills the valley floors."""
    rng = np.random.default_rng(seed)
    n = h.shape[0]
    batches = 24
    for _ in range(batches):
        m = drops // batches
        x, y = rng.uniform(2, n - 3, m), rng.uniform(2, n - 3, m)
        dx, dy = np.zeros(m), np.zeros(m)
        speed, water, load = np.ones(m), np.ones(m), np.zeros(m)
        alive = np.ones(m, bool)
        gy, gx = np.gradient(h)
        delta = np.zeros_like(h)
        for _ in range(steps):
            sx, sy = _bilinear(gx, x, y), _bilinear(gy, x, y)
            dx = dx * 0.25 - sx * 0.75
            dy = dy * 0.25 - sy * 0.75
            ln = np.hypot(dx, dy) + 1e-9
            dx, dy = dx / ln, dy / ln
            x2, y2 = x + dx, y + dy
            alive &= (x2 > 1) & (y2 > 1) & (x2 < n - 3) & (y2 < n - 3)
            dh = _bilinear(h, x2, y2) - _bilinear(h, x, y)
            cap = np.maximum(-dh, 0.02) * speed * water * 2.6
            drop = np.where((dh > 0) | (load > cap), np.where(dh > 0, np.minimum(dh, load), (load - cap) * 0.16), 0)
            dig = np.where((dh <= 0) & (load <= cap), np.minimum((cap - load) * 0.16, -dh), 0)
            ch = (drop - dig) * alive
            load = load - ch
            np.add.at(delta, (np.clip(np.round(y).astype(int), 0, n - 1), np.clip(np.round(x).astype(int), 0, n - 1)), ch)
            speed = np.sqrt(np.maximum(speed * speed - dh * 1.2, 0.05))
            speed = np.minimum(speed, 4)
            water *= 0.975
            x, y = np.where(alive, x2, x), np.where(alive, y2, y)
        h = h + np.clip(0.55 * delta + 0.45 * _blur(delta, 2), -3.0, 2.0)
    return h


def _mountain_field(n, extent, r0, r1):
    ax_ = np.linspace(-extent, extent, n)
    X, Y = np.meshgrid(ax_, ax_)
    P = np.stack([X, Y, np.zeros_like(X)], -1)
    R = np.hypot(X, Y)
    t = (R - r0) / (r1 - r0)
    warp = np.stack([noise3(P, 0.006, 3), noise3(P, 0.006, 4), np.zeros_like(X)], -1) * 30
    Q = P + warp
    peaks = 1 - np.abs(noise3(Q, 0.0062, 21)) * 1.55          # long connected crests
    peaks = np.maximum(peaks, 0) ** 1.5
    spurs = 1 - np.abs(noise3(Q, 0.0165, 22)) * 1.5
    rough = fbm3(Q, 0.035, 4, 23)
    H = -205 + smoothstep(-0.05, 0.80, t) * 138
    amp = lerp(26, 150, smoothstep(0.10, 0.72, t))
    H += amp * (0.66 * peaks + 0.24 * spurs * (0.4 + 0.6 * peaks) + 0.10 * rough) - amp * 0.18
    H *= 1.0
    return _erode(H, 420000, 64, 2)


def build_mountains():
    """
    360 degree range around the camera. The high-poly is the full polar height
    field (4096 x 512 samples); its relief goes to one normal map, the game mesh is
    a decimated copy. R,G = world normal x,z; B = cover (0 forest, .5 rock, 1 snow).
    """
    clear_scene()
    na, nr = 4096, 512
    r0, r1 = 205.0, 452.0
    a = np.arange(na + 1) / na * 2 * np.pi
    v = np.linspace(0, 1, nr)
    r = lerp(r0, r1, v ** 1.15)
    A, R = np.meshgrid(a, r)  # (nr, na+1)
    X, Y = np.sin(A) * R, np.cos(A) * R
    P = np.stack([X, Y, np.zeros_like(X)], -1)
    n, extent = 1024, 470.0
    field = _mountain_field(n, extent, r0, r1)
    H = _bilinear(field, (X + extent) / (2 * extent) * (n - 1), (Y + extent) / (2 * extent) * (n - 1))
    H += fbm3(P, 0.16, 3, 77) * 0.9
    H[:, -1] = H[:, 0]

    co = np.stack([X, Y, H], -1)
    du = np.empty_like(co)
    du[:, 1:-1] = co[:, 2:] - co[:, :-2]
    du[:, 0] = du[:, -1] = co[:, 1] - co[:, -2]
    dv = np.gradient(co, axis=0)
    N = np.cross(du, dv)
    N *= np.sign(N[..., 2:3])
    N /= np.linalg.norm(N, axis=-1, keepdims=True)

    patch = fbm3(P, 0.035, 4, 31)
    steep = N[..., 2] + patch * 0.10
    alt = H + patch * 22
    snow = smoothstep(0.50, 0.68, steep) * smoothstep(-92, -48, alt)
    forest = (1 - smoothstep(-98, -66, alt)) * smoothstep(0.34, 0.5, steep)
    clear = smoothstep(0.28, 0.5, noise3(P, 0.06, 41)) * 0.9
    forest = forest * (1 - clear)
    cover = np.clip(0.5 + 0.5 * np.maximum(snow, clear * (1 - smoothstep(-98, -66, alt))) - 0.5 * forest, 0, 1)
    cover += (fbm3(P, 0.5, 2, 51) * 0.10) * (cover < 0.45)

    # Blender (x, y, z) -> game (x, z, -y)
    gx, gz = N[..., 0], -N[..., 1]
    tex = np.stack([gx, gz, cover], -1)[:, :-1]
    # polar rows -> 1024 texture rows
    rows = np.linspace(0, nr - 1, 1024)
    i0 = np.minimum(rows.astype(int), nr - 2)
    fr = (rows - i0)[:, None, None]
    tex = tex[i0] * (1 - fr) + tex[i0 + 1] * fr
    tex[..., :2] = tex[..., :2] * 0.5 + 0.5
    save_texture("mountain_relief", tex, quality=48)

    # High-poly for ambient occlusion (every 4th / 3rd sample), then decimate
    sa, sr = 4, 4
    sub = co[::sr, ::sa]
    hr, ha = sub.shape[:2]
    idx = np.arange(hr * ha).reshape(hr, ha)
    faces = np.stack([idx[:-1, :-1], idx[:-1, 1:], idx[1:, 1:], idx[1:, :-1]], -1).reshape(-1, 4)
    obj = mesh_object("Env_Mountains", sub.reshape(-1, 3), faces)
    uu, vv = np.meshgrid(np.linspace(0, 1, ha), v[::sr])
    set_uv(obj, np.stack([uu, vv], -1).reshape(-1, 2))
    at = obj.data.color_attributes.new("Col", "FLOAT_COLOR", "POINT")
    obj.data.color_attributes.active_color = at
    scene = bpy.context.scene
    scene.cycles.samples = 48
    scene.world.light_settings.distance = 90
    obj.data.materials.append(named_material("MOUNTAIN"))
    select_only([obj])
    bpy.ops.object.bake(type="AO", target="VERTEX_COLORS")
    decimate_to(obj, 15000)
    export_glb("mountains.glb", [obj])


# ───────────────────────────── pine ─────────────────────────────

def _branch_sources():
    """One snow-laden conifer branch, base at y=0, tip at y=1, seen from +Z."""
    rng = np.random.default_rng(5)
    segs = [((0, 0.0, 0), (0, 0.97, 0), 0.016, 0.006)]
    for i in range(23):
        y = 0.03 + i * 0.040
        reach = 0.44 * (1 - y) ** 0.62 * (0.82 + 0.36 * rng.random()) + 0.05
        for s in (-1, 1):
            yy = y + rng.uniform(-0.012, 0.012)
            tip = (s * reach, yy + reach * 0.62, rng.uniform(-0.02, 0.01))
            segs.append(((0, yy, 0), tip, 0.008, 0.003))
            for k in (0.35, 0.58, 0.8):
                b = np.array((0, yy, 0)) * (1 - k) + np.array(tip) * k
                ln = reach * 0.34 * (1.1 - k)
                for d in (-1, 1):
                    ang = np.arctan2(0.62, s) + d * 0.72
                    segs.append((tuple(b), (b[0] + np.cos(ang) * ln, b[1] + np.sin(ang) * ln, b[2]), 0.005, 0.002))
    verts, faces, cols = [], [], []

    def blade(a, b, w, ca, cb):
        a, b = np.array(a), np.array(b)
        d = b - a
        side = np.cross(d, [0, 0, 1.0])
        side /= np.linalg.norm(side) + 1e-9
        k = len(verts)
        m = a + d * 0.45
        verts.extend([a - side * w * 0.5, a + side * w * 0.5, m + side * w, b, m - side * w, m + np.array([0, 0, w * 0.8])])
        faces.extend([(k, k + 1, k + 5), (k + 1, k + 2, k + 5), (k + 2, k + 3, k + 5), (k + 3, k + 4, k + 5), (k + 4, k, k + 5)])
        cols.extend([ca, ca, ca, cb, ca, lerp(ca, cb, 0.5)])

    bark = srgb_to_linear([0.30, 0.20, 0.14])
    for a, b, ra, rb in segs:
        a, b = np.array(a, float), np.array(b, float)
        blade(a, b, ra, bark, bark)
        ln = np.linalg.norm(b - a)
        d = (b - a) / ln
        for j in range(max(4, int(ln / 0.0036))):
            t = rng.random()
            p = a + (b - a) * t
            ang = rng.choice([-1, 1]) * rng.uniform(0.45, 1.0)
            dirn = np.array([d[0] * np.cos(ang) - d[1] * np.sin(ang), d[0] * np.sin(ang) + d[1] * np.cos(ang), rng.uniform(-0.25, 0.55)])
            tone = rng.random()
            c0 = srgb_to_linear(lerp(np.array([0.07, 0.19, 0.15]), np.array([0.12, 0.29, 0.21]), tone))
            c1 = srgb_to_linear(lerp(np.array([0.17, 0.40, 0.29]), np.array([0.30, 0.52, 0.36]), tone))
            blade(p, p + dirn * rng.uniform(0.032, 0.056), 0.0036, c0, c1)
    needles = mesh_object("needles", verts, faces, smooth=False)
    set_attr(needles, "albedo", np.array(cols))
    set_attr(needles, "orm", [1, 0.78, 0])

    blobs = []
    for a, b, *_ in segs:
        a, b = np.array(a, float), np.array(b, float)
        ln = np.linalg.norm(b - a)
        for t in np.arange(0.12, 1.0, 0.042 / max(ln, 0.05)):
            p = a + (b - a) * t
            if noise3(np.array([p]), 6.0, 9)[0] + rng.uniform(-0.25, 0.25) < 0.06:
                continue
            blobs.append((p[0], p[1], 0.020, rng.uniform(0.008, 0.0165) * (1.2 - 0.5 * abs(p[0]))))
    blobs = np.array(blobs)

    def snow(g):
        d = np.full(g.shape[:-1], 1.0)
        for x, y, z, r in blobs:
            lo = np.array([x, y, z]) - 0.09
            sl = []
            for ax_ in range(3):
                line = g[(slice(None), 0, 0, 0) if ax_ == 0 else (0, slice(None), 0, 1) if ax_ == 1 else (0, 0, slice(None), 2)]
                i = np.searchsorted(line, [lo[ax_], lo[ax_] + 0.18])
                sl.append(slice(*i))
            sub = g[tuple(sl)]
            if sub.size == 0:
                continue
            e = np.sqrt((sub[..., 0] - x) ** 2 + (sub[..., 1] - y) ** 2 + ((sub[..., 2] - z) * 1.25) ** 2) - r
            d[tuple(sl)] = smin(d[tuple(sl)], e, 0.008)
        return d

    v, q = surface_nets(snow, (-0.56, -0.03, -0.03), (0.56, 1.05, 0.085), 0.0044)
    so = mesh_object("snow", v, q)
    co = get_co(so)
    set_co(so, co + get_normals(so) * (fbm3(co, 34, 3, 2) * 0.0035)[:, None])
    set_attr(so, "albedo", srgb_to_linear([0.93, 0.96, 1.0]))
    set_attr(so, "orm", [1, 0.62, 0])
    return [needles, so]


def build_pine():
    clear_scene()
    highs = _branch_sources()
    # Target card: x in [-.5, .5], y in [0, 1] -> u 0..1, v 0.125..1 (bark uses v < 0.11)
    low = mesh_object("card", [(-0.5, 0, 0), (0.5, 0, 0), (0.5, 1, 0), (-0.5, 1, 0)], [(0, 1, 2, 3)], smooth=False)
    set_uv(low, [(0, 0.125), (1, 0.125), (1, 1), (0, 1)])
    size = 1024
    kw = dict(extrusion=0.11, margin=0)
    alb = bake(low, highs, size, size, "EMIT", "albedo", samples=12, **kw)
    orm = bake(low, highs, size, size, "EMIT", "orm", samples=4, **kw)
    nrm = bake(low, highs, size, size, "NORMAL", samples=8, **kw)
    ao = bake(low, highs, size, size, "AO", samples=48, ao_distance=0.09, **kw)
    # Every source is an opaque emitter with luminance > 0: roughness > 0 means "hit"
    alpha = np.clip(orm[..., 1] / 0.6, 0, 1)
    hit = alpha > 0.5
    rgb, nn = alb[..., :3].copy(), nrm[..., :3].copy()
    occ, rough = ao[..., 0].copy(), orm[..., 1].copy()
    # Bleed colours outwards so mipmaps never pull black into the silhouette
    known = hit.copy()
    for _ in range(40):
        acc = np.zeros(known.shape)
        cols = [np.zeros_like(rgb), np.zeros_like(nn), np.zeros_like(occ), np.zeros_like(rough)]
        for s, ax_ in ((1, 0), (-1, 0), (1, 1), (-1, 1)):
            k = np.roll(known, s, ax_)
            acc += k
            for c, src in zip(cols, (rgb, nn, occ, rough)):
                c += np.roll(src, s, ax_) * (k[..., None] if src.ndim == 3 else k)
        grow = ~known & (acc > 0)
        for c, src in zip(cols, (rgb, nn, occ, rough)):
            src[grow] = (c[grow] / (acc[grow][:, None] if src.ndim == 3 else acc[grow]))
        known |= grow
    rgb[~known] = rgb[hit].mean(0)
    nn[~known] = (0.5, 0.5, 1)
    occ[~known], rough[~known] = 0.7, 0.7
    # Albedo carries a light share of the cavity term so distant mips keep depth
    rgb *= (0.62 + 0.38 * occ)[..., None]
    # bark strip
    bh = 112
    bark = periodic_noise(size, 6, 120, 0.8, 61, aspect=3.0)[:bh]
    bn = height_to_normal(periodic_noise(size, 6, 120, 0.8, 61, aspect=3.0), 2.6)[:bh]
    rgb[:bh] = srgb_to_linear([0.34, 0.24, 0.18]) * np.clip(0.8 + 0.28 * bark, 0.25, 1.6)[..., None]
    nn[:bh] = bn * 0.5 + 0.5
    occ[:bh], rough[:bh], alpha[:bh + 8] = np.clip(0.85 + 0.15 * bark, 0.3, 1), 0.92, 1.0
    save_texture("pine_albedo", rgb, alpha=alpha, quality=86, srgb=True)
    # Normal xy + AO in blue: z is rebuilt in the shader
    save_texture("pine_relief", np.stack([nn[..., 0], nn[..., 1], occ], -1), quality=72)

    clear_scene()
    lods = []
    for lod, (tiers, seg, trunk) in enumerate(((15, 3, 7), (6, 2, 5))):
        rng = np.random.default_rng(12)
        V, F, UV, C, NRM = [], [], [], [], []

        def add(vs, fs, uvs, cs, ns):
            k = len(V)
            V.extend(vs); UV.extend(uvs); C.extend(cs); NRM.extend(ns)
            F.extend([tuple(k + i for i in f) for f in fs])

        # trunk
        vs, uvs, fs, ns = [], [], [], []
        for iz, (z, rad) in enumerate(((0, 0.30), (0.5, 0.21), (3.2, 0.12), (7.2, 0.02))):
            for i in range(trunk + 1):
                an = i / trunk * 2 * np.pi
                vs.append((np.cos(an) * rad, np.sin(an) * rad, z))
                ns.append((np.cos(an), np.sin(an), 0))
                uvs.append((i / trunk * 0.5 + z * 0.1, 0.005 + 0.09 * (iz % 2)))
        for iz in range(3):
            for i in range(trunk):
                q = iz * (trunk + 1) + i
                fs.append((q, q + 1, q + trunk + 2, q + trunk + 1))
        add(vs, fs, uvs, [(0.62 if v[2] < 0.6 else 0.30,) * 3 for v in vs], ns)
        # whorls of drooping branches
        for ti in range(tiers):
            t = ti / (tiers - 1)
            z = lerp(1.25, 6.75, t ** 0.94)
            rad = lerp(2.28, 0.52, t ** 0.90) * (1 if lod == 0 else 1.06)
            n = int(round(lerp(9, 5, t))) if lod == 0 else (5 if t < 0.7 else 4)
            for i in range(n):
                an = (i + 0.5 * (ti % 2)) / n * 2 * np.pi + rng.uniform(-0.16, 0.16)
                ln = rad * rng.uniform(0.88, 1.08)
                wd = ln * lerp(0.47, 0.62, t) * (1 if lod == 0 else 1.34)
                lift = rng.uniform(-0.08, 0.10) + lerp(0.02, 0.42, t)
                droop = lerp(0.44, 0.50, t) * ln
                ca, sa = np.cos(an), np.sin(an)
                vs, uvs, cs, ns, fs = [], [], [], [], []
                for iy in range(seg + 1):
                    s = iy / seg
                    for ix, sx in enumerate((-1, 0, 1)):
                        along = 0.04 + s * ln
                        across = sx * wd
                        zz = z + lift * along - droop * s * s - abs(sx) * wd * 0.36
                        vs.append((ca * along - sa * across, sa * along + ca * across, zz))
                        uvs.append((0.5 + sx * 0.5, 0.125 + 0.875 * s))
                        depth = np.clip(along / 1.9, 0, 1)
                        occl = lerp(0.34, 1.0, depth ** 0.8) * lerp(0.80, 1.0, t)
                        cs.append((occl,) * 3)
                        # soft "volume" normals: outward from the crown axis, biased up
                        nv = np.array([ca * (0.35 + s) - sa * sx * 0.5, sa * (0.35 + s) + ca * sx * 0.5, 1.15])
                        ns.append(nv / np.linalg.norm(nv))
                for iy in range(seg):
                    for ix in range(2):
                        q = iy * 3 + ix
                        fs.append((q, q + 3, q + 4, q + 1))
                add(vs, fs, uvs, cs, ns)
        # leader: two crossed upright sprays
        for an in (0.3, 0.3 + np.pi / 2) if lod == 0 else (0.3,):
            d = np.array([np.cos(an), np.sin(an), 0]) * 0.34
            base, top = np.array([0, 0, 6.55]), np.array([0, 0, 7.75])
            add([base - d, base + d, top + d, top - d], [(0, 1, 2, 3)], [(0, 0.125), (1, 0.125), (1, 1), (0, 1)],
                [(1, 1, 1)] * 4, [(0, 0, 1)] * 4)
        o = mesh_object(f"Prop_PineTree_LOD{lod}", V, F)
        set_uv(o, UV)
        set_vertex_color(o, np.array(C))
        o.data.normals_split_custom_set_from_vertices([tuple(x) for x in NRM])
        apply_modifier(o, "TRIANGULATE", keep_custom_normals=True)
        set_material(o, "PINE")
        lods.append(o)
    export_glb("pine_tree.glb", lods)


# ───────────────────────────── boulder ─────────────────────────────

def build_boulder():
    clear_scene()
    rng = np.random.default_rng(42)
    planes = []
    for _ in range(26):
        d = rng.normal(size=3)
        d[2] = d[2] * 0.8
        d /= np.linalg.norm(d)
        planes.append((d, rng.uniform(0.80, 1.02)))

    def rock(p):
        def lump(c, r, rot, use):
            q = (p - np.array(c)) / np.array(r)
            d = np.linalg.norm(q, axis=-1) - 1.06
            for n_, o_ in use:
                n2 = np.array([n_[0] * np.cos(rot) - n_[1] * np.sin(rot), n_[0] * np.sin(rot) + n_[1] * np.cos(rot), n_[2]])
                d = smax(d, q @ n2 - o_, 0.05)
            return d * min(r)
        d = lump((0, 0, 0.72), (1.72, 1.40, 1.16), 0.0, planes)
        d = smin(d, lump((1.12, 0.50, 0.32), (0.92, 0.80, 0.72), 1.3, planes[:16]), 0.04)
        d = smin(d, lump((-1.00, -0.62, 0.26), (0.84, 0.92, 0.62), 2.6, planes[6:20]), 0.04)
        return d

    def cap(p):
        # snow: the rock pushed upwards, kept where it stays above the stone
        up = rock(p - np.array([0, 0, 0.17]))
        lim = 0.62 + 0.20 * noise3(p * [1, 1, 0], 1.4, 5)
        return smax(smax(up, -(rock(p) - 0.0) - 0.05, 0.05), lim - p[..., 2], 0.10)

    lo, hi = (-2.2, -1.9, -0.25), (2.3, 1.7, 2.15)
    v, q = surface_nets(rock, lo, hi, 0.028)
    hr = mesh_object("rock_hi", v, q)
    co = get_co(hr)
    n = get_normals(hr)
    strata = np.sin(co[:, 2] * 15 + noise3(co, 1.6, 3) * 4.5)
    d = fbm3(co, 1.9, 5, 7, 0.55) * 0.055 + np.sign(strata) * np.abs(strata) ** 0.5 * 0.014
    crack = np.exp(-np.abs(noise3(co, 1.5, 19)) * 26)
    set_co(hr, co + n * (d - crack * 0.055)[:, None])
    tone = np.clip(0.55 + 0.5 * fbm3(co, 2.6, 4, 23), 0, 1)[:, None]
    warm = smoothstep(0.1, 0.5, noise3(co, 0.9, 29))[:, None]
    alb = lerp(srgb_to_linear([0.31, 0.35, 0.42]), srgb_to_linear([0.55, 0.58, 0.63]), tone)
    alb = lerp(alb, srgb_to_linear([0.50, 0.46, 0.43]), warm * 0.45) * (1 - crack * 0.55)[:, None]
    dust = smoothstep(0.62, 0.9, get_normals(hr)[:, 2] + 0.25 * noise3(co, 5, 31))[:, None]
    set_attr(hr, "albedo", lerp(alb, srgb_to_linear([0.90, 0.94, 0.99]), dust))
    set_attr(hr, "orm", np.concatenate([np.ones_like(tone), 0.86 - 0.14 * tone, np.zeros_like(tone)], 1))

    v, q = surface_nets(cap, lo, (2.3, 1.7, 2.4), 0.034)
    hs = mesh_object("snow_hi", v, q)
    co = get_co(hs)
    set_co(hs, co + get_normals(hs) * (fbm3(co, 3.5, 3, 41) * 0.018)[:, None])
    set_attr(hs, "albedo", srgb_to_linear([0.93, 0.96, 1.0]))
    set_attr(hs, "orm", [1, 0.66, 0])

    def both(p):
        return smin(rock(p), cap(p), 0.03)

    v, q = surface_nets(both, lo, (2.3, 1.7, 2.4), 0.075)
    low = mesh_object("Prop_AlpineBoulder", v, q)
    decimate_to(low, 620)
    smart_uv(low, angle=1.2, margin=0.008)
    highs = [hr, hs]
    size = 1024
    kw = dict(extrusion=0.16)
    alb = bake(low, highs, size, size, "EMIT", "albedo", samples=8, **kw)[..., :3]
    orm = bake(low, highs, size, size, "EMIT", "orm", samples=4, **kw)
    nrm = bake(low, highs, size, size, "NORMAL", samples=8, **kw)
    ao = bake(low, highs, size, size, "AO", samples=48, ao_distance=0.8, **kw)[..., 0]
    save_texture("rock_albedo", alb, quality=86, srgb=True)
    save_texture("rock_normal", nrm[..., :3], quality=86)
    save_texture("rock_orm", np.stack([ao, orm[..., 1], orm[..., 2]], -1)[::2, ::2], quality=80)
    bpy.data.objects.remove(hr)
    bpy.data.objects.remove(hs)
    set_vertex_color(low, (1, 1, 1))
    set_material(low, "ROCK")
    export_glb("alpine_boulder.glb", [low])
