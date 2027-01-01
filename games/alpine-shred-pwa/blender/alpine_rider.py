"""
Rider: one skinned body mesh plus snowboard, skis and poles on one 1024 atlas.

High-poly garments come from smooth-blended distance fields with quilting, folds
and seams; colour, kit mask, roughness, relief and occlusion are baked to the light
mesh. Kit colours stay live: R/G/B of rider_mask select jacket / accent / pants
(on gear: R board, G accent).
"""

import math

import bpy
import numpy as np
from mathutils import Euler, Vector

from alpine_lib import *  # noqa: F401,F403

J = {
    "hip": (0.098, 0.0, 0.90), "knee": (0.118, 0.025, 0.50), "ankle": (0.125, 0.0, 0.13),
    "shoulder": (0.185, -0.005, 1.415), "elbow": (0.345, -0.015, 1.170), "wrist": (0.490, 0.045, 0.955),
}
BONES = [  # name, head, tail, parent
    ("Root_Contact", (0, 0, 0), (0, 0, 0.25), None),
    ("Pelvis", (0, 0, 0.90), (0, 0, 1.02), "Root_Contact"),
    ("Torso", (0, 0, 1.02), (0, 0, 1.46), "Pelvis"),
    ("Head", (0, 0, 1.52), (0, 0, 1.80), "Torso"),
    ("Snowboard_Attach", (0, 0, 0.02), (0, 0.35, 0.02), "Root_Contact"),
]
for _s, _n in ((-1, "L"), (1, "R")):
    def _m(k, s=_s):
        return (J[k][0] * s, J[k][1], J[k][2])
    BONES += [
        (f"Arm_{_n}", _m("shoulder"), _m("elbow"), "Torso"),
        (f"Forearm_{_n}", _m("elbow"), _m("wrist"), f"Arm_{_n}"),
        (f"Leg_{_n}", _m("hip"), _m("knee"), "Pelvis"),
        (f"Shin_{_n}", _m("knee"), _m("ankle"), f"Leg_{_n}"),
        (f"Foot_{_n}", _m("ankle"), (_s * 0.125, 0.14, 0.05), f"Shin_{_n}"),
        (f"Ski_{_n}_Attach", (_s * 0.16, 0, 0.02), (_s * 0.16, 0.35, 0.02), "Root_Contact"),
        (f"Pole_{_n}", _m("wrist"), (_s * 0.49, 0.045, 0.25), f"Forearm_{_n}"),
    ]

DARK = srgb_to_linear([0.10, 0.12, 0.16])
CHAR = srgb_to_linear([0.20, 0.23, 0.28])
STEEL = srgb_to_linear([0.78, 0.82, 0.87])
W = np.ones(3)


def sides(fn):
    """Mirror a right-hand-side field."""
    def both(p):
        q = p.copy()
        q[..., 0] = np.abs(q[..., 0])
        return fn(q)
    return both


# ───────────────────────── garment fields ─────────────────────────

def f_pants(p):
    d = sd_ellipsoid(p, (0, -0.012, 0.925), (0.178, 0.137, 0.125))

    def leg(q):
        a = sd_capsule(q, (0.092, -0.005, 0.89), J["knee"], 0.108, 0.088)
        b = sd_capsule(q, J["knee"], (0.125, -0.008, 0.20), 0.088, 0.098)
        cuff = smax(sd_capsule(q, (0.125, 0.0, 0.26), (0.125, 0.008, 0.10), 0.099, 0.108), 0.125 - q[..., 2], 0.012)
        pocket = sd_box(q, (0.200, -0.005, 0.66), (0.018, 0.058, 0.070), 0.014)
        return smin(smin(smin(a, b, 0.03), cuff, 0.03), pocket, 0.018)
    return smin(d, sides(leg)(p), 0.045)


def f_jacket(p):
    d = sd_ellipsoid(p, (0, -0.005, 1.325), (0.196, 0.142, 0.165))
    d = smin(d, sd_ellipsoid(p, (0, 0.0, 1.12), (0.180, 0.140, 0.165)), 0.06)
    d = smin(d, sd_ellipsoid(p, (0, 0.0, 0.985), (0.192, 0.150, 0.075)), 0.04)

    def arm(q):
        s = sd_ellipsoid(q, (0.165, -0.005, 1.415), (0.088, 0.086, 0.080))
        a = sd_capsule(q, J["shoulder"], J["elbow"], 0.076, 0.068)
        b = sd_capsule(q, J["elbow"], J["wrist"], 0.068, 0.056)
        return smin(smin(s, a, 0.04), b, 0.025)
    d = smin(d, sides(arm)(p), 0.045)
    # stand-up collar and hood bunched on the neck
    col = np.abs(sd_capsule(p, (0, 0.0, 1.44), (0, 0.008, 1.545), 0.086, 0.078)) - 0.012
    col = smax(col, p[..., 2] - 1.56, 0.01)
    d = smin(d, col, 0.03)
    hood = smin(sd_ellipsoid(p, (0, -0.118, 1.485), (0.118, 0.060, 0.062)), sides(lambda q: sd_ellipsoid(q, (0.088, -0.045, 1.487), (0.052, 0.085, 0.040)))(p), 0.04)
    return smin(d, hood, 0.02)


def f_glove(q):
    d = sd_capsule(q, (0.480, 0.040, 0.970), (0.512, 0.055, 0.915), 0.058, 0.047)
    palm = sd_ellipsoid(q, (0.532, 0.068, 0.865), (0.043, 0.050, 0.064))
    thumb = sd_capsule(q, (0.515, 0.095, 0.885), (0.515, 0.125, 0.845), 0.021, 0.017)
    return smin(smin(d, palm, 0.022), thumb, 0.014)


def f_boot(q):
    sole = sd_box(q, (0.125, 0.030, 0.024), (0.056, 0.152, 0.026), 0.020)
    foot = sd_capsule(q, (0.125, -0.055, 0.078), (0.125, 0.115, 0.062), 0.063, 0.050)
    shaft = sd_capsule(q, (0.125, -0.030, 0.10), (0.125, -0.012, 0.26), 0.068, 0.076)
    return smin(smin(foot, shaft, 0.045), sole, 0.008)


def f_head(p):
    face = sd_ellipsoid(p, (0, 0.022, 1.655), (0.078, 0.092, 0.110))
    neck = sd_capsule(p, (0, 0.002, 1.47), (0, 0.020, 1.595), 0.072, 0.080)
    return smin(face, neck, 0.03)


def f_helmet(p):
    shell = sd_ellipsoid(p, (0, -0.006, 1.700), (0.122, 0.146, 0.122))
    shell = smin(shell, sd_ellipsoid(p, (0, -0.050, 1.655), (0.116, 0.098, 0.088)), 0.03)
    brim = sd_ellipsoid(p, (0, 0.118, 1.742), (0.082, 0.044, 0.014))
    shell = smin(shell, brim, 0.016)
    opening = sd_box(p, (0, 0.145, 1.625), (0.128, 0.115, 0.098), 0.045)
    shell = smax(shell, -opening, 0.012)
    shell = smax(shell, 1.592 - p[..., 2], 0.012)
    ear = sides(lambda q: sd_ellipsoid(q, (0.108, 0.005, 1.628), (0.026, 0.048, 0.056)))(p)
    return smin(shell, ear, 0.014)


def f_goggles(p):
    wrap = sd_ellipsoid(p, (0, 0.030, 1.672), (0.112, 0.100, 0.085))
    wrap = smax(wrap, np.abs(p[..., 2] - 1.676) - 0.042, 0.022)
    wrap = smax(wrap, 0.050 - p[..., 1], 0.012)
    nose = sd_ellipsoid(p, (0, 0.140, 1.628), (0.022, 0.030, 0.020))
    wrap = smax(wrap, -nose, 0.012)
    band = np.abs(sd_ellipsoid(p, (0, -0.006, 1.700), (0.122, 0.146, 0.122))) - 0.0075
    band = smax(band, np.abs(p[..., 2] - 1.682 - 0.10 * np.maximum(0, -p[..., 1] - 0.02)) - 0.017, 0.004)
    band = smax(band, p[..., 1] - 0.075, 0.01)
    return smin(wrap, band, 0.008)


def f_pack(p):
    d = sd_box(p, (0, -0.205, 1.245), (0.128, 0.066, 0.185), 0.050)
    d = smin(d, sd_box(p, (0, -0.268, 1.185), (0.092, 0.030, 0.095), 0.026), 0.014)
    roll = sd_capsule(p, (-0.118, -0.205, 1.055), (0.118, -0.205, 1.055), 0.040)
    d = smin(d, roll, 0.010)
    strap = sides(lambda q: smax(np.abs(f_jacket(q)) - 0.011, np.abs(q[..., 0] - 0.098 - 0.02 * (q[..., 2] - 1.3)) - 0.021, 0.005))(p)
    strap = smax(strap, 1.13 - p[..., 2], 0.01)
    belt = smax(np.abs(f_jacket(p)) - 0.010, np.abs(p[..., 2] - 1.085) - 0.016, 0.005)
    return smin(smin(d, strap, 0.008), smax(belt, np.abs(p[..., 0]) - 0.19, 0.01), 0.006)


# ───────────────── high-poly relief, colour, kit mask ─────────────────

def along_arm(p):
    q = p.copy()
    q[:, 0] = np.abs(q[:, 0])
    a, b, c = (np.array(J[k]) for k in ("shoulder", "elbow", "wrist"))
    l1, l2 = np.linalg.norm(b - a), np.linalg.norm(c - b)
    t1 = np.clip((q - a) @ (b - a) / l1, 0, l1)
    t2 = np.clip((q - b) @ (c - b) / l2, 0, l2)
    return np.where(t2 > 0, l1 + t2, t1), smoothstep(0.155, 0.215, q[:, 0] - 0.45 * np.clip(1.36 - q[:, 2], 0, 0.25))


def paint(name, p, n):
    """-> displacement, albedo (linear), mask, (rough, metal)"""
    k = len(p)
    ax_, y, z = np.abs(p[:, 0]), p[:, 1], p[:, 2]
    disp = np.zeros(k)
    alb = np.tile(W * 0.92, (k, 1))
    mask = np.zeros((k, 3))
    rough, metal = np.full(k, 0.6), np.zeros(k)

    def put(sel, color=None, m=None, r=None, mt=None):
        sel = np.clip(np.asarray(sel, float), 0, 1)
        if color is not None:
            alb[:] = lerp(alb, np.asarray(color), sel[:, None])
        if m is not None:
            mask[:] = lerp(mask, np.array(m, float), sel[:, None])
        if r is not None:
            rough[:] = lerp(rough, r, sel)
        if mt is not None:
            metal[:] = lerp(metal, mt, sel)

    folds = fbm3(p * [1, 1, 0.55], 14, 3, 5)
    if name == "jacket":
        s_arm, w_arm = along_arm(p)
        puff_t = np.abs(np.sin(np.pi * (z - 0.955) / 0.078)) ** 0.55
        puff_a = np.abs(np.sin(np.pi * s_arm / 0.074)) ** 0.55
        puff = lerp(puff_t, puff_a, w_arm)
        hood = smoothstep(1.455, 1.48, z) * (ax_ < 0.17)
        puff = lerp(puff, 0.7, hood)
        disp += (puff - 0.6) * 0.0105 + folds * 0.0042 * (0.5 + puff)
        put(np.ones(k), W * 0.95, (1, 0, 0), 0.50)
        alb *= (0.82 + 0.18 * puff)[:, None]
        chest = smoothstep(1.262, 1.268, z) * (1 - smoothstep(1.340, 1.346, z)) * (1 - w_arm)
        put(chest, None, (0, 1, 0))
        cuff = w_arm * smoothstep(0.36, 0.366, s_arm) * (1 - smoothstep(0.445, 0.450, s_arm))
        put(cuff, None, (0, 1, 0))
        put(smoothstep(1.512, 1.518, z), DARK * 1.6, (0, 0, 0))
        zipper = (ax_ < 0.008) & (y > 0.03) & (z < 1.52)
        put(zipper, DARK, (0, 0, 0), 0.4)
        disp[zipper] -= 0.004
        hem = 1 - smoothstep(0.945, 0.951, z)
        put(hem, DARK * 1.5, (0, 0, 0), 0.8)
        for zc in (1.145,):  # hand pockets
            pk = (np.abs((ax_ - 0.105) + (z - zc) * 0.35) < 0.0045) & (np.abs(z - zc) < 0.055) & (y > 0.04)
            put(pk, DARK, (0, 0, 0))
    elif name == "pants":
        knee = np.exp(-((z - 0.50) / 0.055) ** 2)
        crease = np.abs(np.sin(z * 92 + folds * 2.6)) ** 2
        stack = np.exp(-((z - 0.20) / 0.07) ** 2) * np.abs(np.sin(z * 74 + folds * 1.5))
        disp += folds * 0.0095 + knee * (crease - 0.5) * 0.008 * (y < 0.02) + stack * 0.008
        put(np.ones(k), W * 0.94, (0, 0, 1), 0.74)
        alb *= np.clip(0.95 + folds * 0.10, 0.7, 1.05)[:, None]
        side = (ax_ > 0.135) & (np.abs(y + 0.005) < 0.013) & (z < 0.86)
        put(side, None, (0, 1, 0))
        flap = (ax_ > 0.185) & (np.abs(z - 0.70) < 0.004) & (np.abs(y) < 0.06)
        disp[flap] -= 0.004
        put((z < 0.145), DARK * 1.4, (0, 0, 0), 0.8)
        pad = smoothstep(0.045, 0.06, y) * np.exp(-((z - 0.49) / 0.075) ** 4)
        put(pad > 0.5, W * 0.55, None, 0.85)
    elif name == "glove":
        disp += fbm3(p, 30, 2, 6) * 0.0025
        put(np.ones(k), CHAR, None, 0.68)
        put(z > 0.925, None, (0, 1, 0)); put(z > 0.925, W * 0.9)
        put(np.abs(z - 0.925) < 0.006, DARK)
    elif name == "boot":
        disp += fbm3(p, 20, 2, 6) * 0.0018
        put(np.ones(k), CHAR * 1.15, None, 0.55)
        put(z < 0.045, DARK * 0.8, None, 0.85)
        disp -= (np.abs(z - 0.046) < 0.004) * 0.003
        lace = (y > 0.0) & (z > 0.085) & (ax_ - 0.125 < 0.03) & (ax_ - 0.125 > -0.03) & (np.sin((z + y * 0.5) * 210) > 0.25)
        put(lace, W * 0.75, None, 0.7)
        put((np.abs(z - 0.205) < 0.014) | ((y < -0.06) & (z > 0.06) & (z < 0.10)), W * 0.9, (0, 1, 0))
    elif name == "head":
        put(np.ones(k), srgb_to_linear([0.86, 0.66, 0.54]), None, 0.6)
        buff = z < 1.642 - 0.10 * np.maximum(0, -y)
        fold = np.abs(np.sin(z * 120 + 14 * y * y + noise3(p, 9, 2)))
        disp += np.where(buff, (fold - 0.5) * 0.0035 + 0.004, 0)
        put(buff, W * 0.8, (0, 1, 0), 0.82)
        alb *= np.where(buff, 0.55 + 0.35 * fold, 1)[:, None]
    elif name == "helmet":
        put(np.ones(k), srgb_to_linear([0.16, 0.19, 0.25]), None, 0.26)
        vent = (np.abs(ax_ - 0.045) < 0.011) & (np.abs(y + 0.02) < 0.055) & (z > 1.77)
        vent |= (ax_ < 0.011) & (np.abs(y + 0.03) < 0.05) & (z > 1.77)
        disp[vent] -= 0.010
        put(vent, DARK * 0.3, None, 0.9)
        stripe = (np.abs(ax_ - 0.072) < 0.006) & (z > 1.715)
        put(stripe, W * 0.9, (0, 1, 0))
        put((ax_ > 0.100) & (z < 1.675), DARK, None, 0.75)
    elif name == "goggles":
        lens = (y > 0.066) & (np.abs(z - 1.677) < 0.0315) & (ax_ < 0.088)
        put(np.ones(k), DARK * 0.9, None, 0.5)
        disp[~lens] += 0.003
        g = smoothstep(1.645, 1.71, z)
        alb[lens] = lerp(srgb_to_linear([0.10, 0.55, 0.85]), srgb_to_linear([1.0, 0.50, 0.16]), g[:, None])[lens]
        rough[lens], metal[lens] = 0.07, 0.90
        band = (y < 0.05)
        put(band, W * 0.9, (0, 1, 0), 0.75, 0)
        put(band & (np.abs(np.sin(y * 40 + p[:, 0] * 40)) < 0.25), DARK, (0, 0, 0))
    elif name == "pack":
        disp += fbm3(p, 16, 3, 9) * 0.0045
        put(np.ones(k), srgb_to_linear([0.15, 0.18, 0.24]), None, 0.72)
        seam = (np.abs(np.abs(p[:, 0]) - 0.092) < 0.0035) & (y < -0.2)
        put(seam, DARK * 0.5)
        flap = (np.abs(z - 1.352) < 0.006) & (y < -0.16)
        disp[flap] -= 0.005
        put((np.abs(z - 1.30) < 0.010) & (y < -0.16), W * 0.9, (0, 1, 0))
        put((np.abs(z - 1.195) < 0.006) & (y < -0.28), W * 0.85, (0, 1, 0))
        put((z < 1.096) & (y < -0.15), W * 0.8, (0, 1, 0))
        put((y > 0.05) & (np.abs(z - 1.31) < 0.012), STEEL, None, 0.35, 0.8)
    return disp, alb, mask, rough, metal


def weights(name, p):
    """Skin weights by anatomy: {bone: (N,)}"""
    k = len(p)
    x, z = p[:, 0], p[:, 2]
    right = smoothstep(-0.018, 0.018, x)
    out = {}

    def both(base, w):
        out[f"{base}_R"] = out.get(f"{base}_R", 0) + w * right
        out[f"{base}_L"] = out.get(f"{base}_L", 0) + w * (1 - right)
    if name == "pants":
        leg = 1 - smoothstep(0.83, 0.965, z + 0.25 * (0.12 - np.abs(x)).clip(0))
        shin = 1 - smoothstep(0.445, 0.560, z)
        foot = (1 - smoothstep(0.10, 0.19, z)) * 0.5
        out["Pelvis"] = 1 - leg
        both("Leg", leg * (1 - shin))
        both("Shin", leg * shin * (1 - foot))
        both("Foot", leg * shin * foot)
    elif name in ("jacket",):
        s, w = along_arm(p)
        arm = w * smoothstep(0.0, 0.10, s + 0.05 * w)
        fore = smoothstep(0.235, 0.345, s)
        hip = 1 - smoothstep(0.95, 1.10, z)
        neck = smoothstep(1.50, 1.58, z) * 0.45 * (np.abs(x) < 0.12)
        body = 1 - arm
        out["Pelvis"] = body * hip
        out["Head"] = body * (1 - hip) * neck
        out["Torso"] = body * (1 - hip) * (1 - neck)
        both("Arm", arm * (1 - fore))
        both("Forearm", arm * fore)
    elif name == "pack":
        out["Torso"] = np.ones(k)
    elif name == "glove":
        both("Forearm", np.ones(k))
    elif name == "boot":
        sh = smoothstep(0.13, 0.24, z)
        both("Foot", 1 - sh)
        both("Shin", sh)
    elif name == "head":
        h = smoothstep(1.49, 1.58, z)
        out["Head"], out["Torso"] = h, 1 - h
    else:
        out["Head"] = np.ones(k)
    return out


def garment(name, fn, lo, hi, voxel, low_voxel, tris):
    v, q = surface_nets(fn, lo, hi, voxel)
    high = mesh_object(f"hi_{name}", v, q)
    apply_modifier(high, "SMOOTH", factor=0.5, iterations=3)
    p, n = get_co(high), get_normals(high)
    disp, alb, mask, rough, metal = paint(name, p, n)
    set_co(high, p + n * disp[:, None])
    set_attr(high, "albedo", alb)
    set_attr(high, "mask", mask)
    set_attr(high, "orm", np.stack([np.ones(len(p)), rough, metal], -1))
    v, q = surface_nets(fn, lo, hi, low_voxel)
    low = mesh_object(f"lo_{name}", v, q)
    apply_modifier(low, "SMOOTH", factor=0.5, iterations=1)
    decimate_to(low, tris)
    for bone, w in weights(name, get_co(low)).items():
        g = low.vertex_groups.new(name=bone)
        for i in np.nonzero(w > 0.004)[0]:
            g.add([int(i)], float(w[i]), "REPLACE")
    return high, low


# ───────────────────────────── gear ─────────────────────────────

def plank(length, half_w, waist, tip, rise, thick, ny, nx):
    """Twin-tip board: sidecut outline, rocker tips, rounded ABS edge. Grid (rings)."""
    L = length / 2
    t = np.linspace(-1, 1, ny)
    t = np.sign(t) * (1 - (1 - np.abs(t)) ** 1.25)
    V, info = [], []
    for s in t:
        y = s * L
        a = abs(y)
        inner = L - tip
        w = half_w - waist * (1 - min(1, a / inner) ** 2)
        if a > inner:
            e = (a - inner) / tip
            w = half_w * math.sqrt(max(0.0, 1 - e ** 2.3)) + 0.002
        zb = rise * max(0, (a - inner * 0.86) / (L - inner * 0.86)) ** 2.0
        for ring in range(2 * nx):
            top = ring < nx
            i = ring if top else 2 * nx - 1 - ring
            c = i / (nx - 1) * 2 - 1
            c = np.sign(c) * (1 - (1 - abs(c)) ** 1.6)
            edge = 0.5 - 0.5 * min(1, (1 - abs(c)) * w / 0.008) ** 0.5
            zz = zb + (thick * (1 - edge) if top else thick * edge)
            V.append((c * w, y, zz))
            info.append((c, s, 1.0 if top else 0.0))
    F = []
    m = 2 * nx
    for j in range(ny - 1):
        for i in range(m):
            F.append((j * m + i, j * m + (i + 1) % m, (j + 1) * m + (i + 1) % m, (j + 1) * m + i))
    F.append(tuple(range(m - 1, -1, -1)))
    F.append(tuple((ny - 1) * m + i for i in range(m)))
    return np.array(V), F, np.array(info)


def board_paint(obj, info, scale_x, ski):
    p = get_co(obj)
    c, s, top = info.T
    k = len(p)
    alb, mask = np.tile(W * 0.94, (k, 1)), np.tile([1.0, 0, 0], (k, 1))
    rough, metal = np.full(k, 0.22), np.zeros(k)

    def put(sel, color=None, m=None, r=None, mt=None):
        if color is not None:
            alb[sel] = color
        if m is not None:
            mask[sel] = m
        if r is not None:
            rough[sel] = r
        if mt is not None:
            metal[sel] = mt
    x, y = p[:, 0], p[:, 1]
    L = np.abs(y).max()
    chev = np.abs(y) - np.abs(x) * (1.0 if not ski else 2.0)
    put(chev > L * 0.66, None, (0, 1, 0))
    put((chev > L * 0.60) & (chev < L * 0.635), W * 0.95, (0, 0, 0))
    # mountain silhouette along the deck
    ridge = scale_x * (0.10 + 0.55 * np.abs(((y * (3.1 if not ski else 2.2) + 9.3) % 1) * 2 - 1) * (0.6 + 0.4 * np.sin(y * 7)))
    put((x > scale_x * 0.35 - ridge) & (chev < L * 0.58) & (top > 0), W * 0.10, (0, 0, 0))
    put(np.abs(x - (scale_x * 0.35 - ridge)) < scale_x * 0.045, W * 0.95, (0, 0, 0))
    put(top < 0.5, DARK * 1.3, (0, 0, 0), 0.18)
    put((top < 0.5) & (chev > L * 0.45) & (chev < L * 0.62), None, (0, 1, 0))
    put(np.abs(c) > 0.985, STEEL, (0, 0, 0), 0.25, 0.9)
    set_attr(obj, "albedo", alb)
    set_attr(obj, "mask", mask)
    set_attr(obj, "orm", np.stack([np.ones(k), rough, metal], -1))


def make_plank(name, args, ski, dz=0.0, dx=0.0):
    V, F, info = plank(*args, 420 if not ski else 420, 64 if not ski else 30)
    hi = mesh_object(f"hi_{name}", V, F)
    board_paint(hi, info, args[1], ski)
    V, F, _ = plank(*args, 21 if not ski else 19, 5 if not ski else 4)
    lo = mesh_object(f"lo_{name}", V, F)
    apply_modifier(lo, "TRIANGULATE")
    for o in (hi, lo):
        set_co(o, get_co(o) + [dx, 0, dz])
    return hi, lo


def f_binding(p):
    """Snowboard binding around the boot: disc, heel cup, highback, two straps."""
    base = sd_box(p, (0, 0.01, 0.014), (0.060, 0.135, 0.012), 0.008)
    wall = sd_box(p, (0, -0.02, 0.055), (0.078, 0.115, 0.050), 0.022)
    wall = smax(wall, -sd_box(p, (0, 0.03, 0.075), (0.066, 0.145, 0.072), 0.020), 0.006)
    back = np.abs(sd_capsule(p, (0, -0.028, 0.03), (0, -0.040, 0.30), 0.088, 0.088)) - 0.006
    back = smax(smax(back, p[..., 1] + 0.072, 0.01), p[..., 2] - 0.285 + np.abs(p[..., 0]) * 0.5, 0.012)
    back = smax(back, 0.03 - p[..., 2], 0.01)
    boot = f_boot(p + np.array([0.125, 0, 0]))
    strap = smax(np.abs(boot) - 0.011, np.abs((p[..., 1] - 0.035) * 0.72 + (p[..., 2] - 0.118) * -0.70) - 0.017, 0.005)
    toe = smax(np.abs(boot) - 0.010, np.abs(p[..., 1] - 0.118) - 0.014, 0.005)
    st = smax(smin(strap, toe, 0.004), 0.03 - p[..., 2], 0.006)
    return smin(smin(smin(base, wall, 0.006), back, 0.010), st, 0.004)


def f_ski_binding(p):
    d = sd_box(p, (0, 0.0, 0.012), (0.036, 0.19, 0.013), 0.007)
    d = smin(d, sd_box(p, (0, 0.168, 0.040), (0.034, 0.030, 0.032), 0.012), 0.008)
    return smin(d, sd_box(p, (0, -0.158, 0.046), (0.032, 0.036, 0.040), 0.012), 0.008)


def rigid_part(name, fn, lo, hi, voxel, low_voxel, tris, color_fn):
    v, q = surface_nets(fn, lo, hi, voxel)
    high = mesh_object(f"hi_{name}", v, q)
    apply_modifier(high, "SMOOTH", factor=0.4, iterations=2)
    alb, mask, rough, metal = color_fn(get_co(high))
    set_attr(high, "albedo", alb)
    set_attr(high, "mask", mask)
    set_attr(high, "orm", np.stack([np.ones(len(alb)), rough, metal], -1))
    v, q = surface_nets(fn, lo, hi, low_voxel)
    low = mesh_object(f"lo_{name}", v, q)
    decimate_to(low, tris)
    return high, low


def binding_color(p):
    k = len(p)
    strap = (p[:, 1] > -0.02) & (p[:, 2] > 0.06)
    alb = np.where(strap[:, None], W * 0.9, DARK * 1.4)
    mask = np.where(strap[:, None], [0, 1.0, 0], [0, 0, 0.0])
    back = (p[:, 1] < -0.09) & (p[:, 2] > 0.10)
    alb[back], mask[back] = W * 0.9, (0, 1, 0)
    return alb, mask, np.full(k, 0.42), np.zeros(k)


def ski_binding_color(p):
    k = len(p)
    hi = p[:, 2] > 0.052
    return np.where(hi[:, None], W * 0.9, DARK * 1.5), np.where(hi[:, None], [0, 1.0, 0], [0, 0, 0.0]), np.full(k, 0.38), np.zeros(k)


def pole_color(p):
    k = len(p)
    alb, mask = np.tile(STEEL, (k, 1)), np.zeros((k, 3))
    rough, metal = np.full(k, 0.28), np.full(k, 0.9)
    z = p[:, 2]
    grip = z > -0.07
    alb[grip], rough[grip], metal[grip] = DARK * 1.3, 0.8, 0
    bas = (z < -0.80) & (np.hypot(p[:, 0], p[:, 1]) > 0.012)
    band = (np.abs(z + 0.20) < 0.06)
    for s in (bas, band):
        alb[s], mask[s], rough[s], metal[s] = W * 0.9, (0, 1, 0), 0.45, 0
    return alb, mask, rough, metal


def f_pole(p):
    d = sd_capsule(p, (0, 0, -0.06), (0, 0, -0.91), 0.0095, 0.0070)
    d = smin(d, sd_capsule(p, (0, 0, 0.055), (0, 0, -0.075), 0.0175, 0.0155), 0.006)
    basket = np.maximum(np.hypot(p[..., 0], p[..., 1]) - 0.046, np.abs(p[..., 2] + 0.845) - 0.007) - 0.002
    return smin(d, basket, 0.008)


# ───────────────────────────── build ─────────────────────────────

CLIPS = {
    "Idle_Ride": {"Torso": (0.12, 0, 0), "Arm_L": (0, 0, 0.18), "Arm_R": (0, 0, -0.18)},
    "Carve_Left": {"Pelvis": (0, -0.25, 0.18), "Torso": (0.15, -0.22, 0.14), "Arm_L": (0.2, 0, 0.45), "Arm_R": (-0.2, 0, -0.55)},
    "Carve_Right": {"Pelvis": (0, 0.25, -0.18), "Torso": (0.15, 0.22, -0.14), "Arm_L": (-0.2, 0, 0.55), "Arm_R": (0.2, 0, -0.45)},
    "Tuck_Speed": {"Pelvis": (0.28, 0, 0), "Torso": (0.68, 0, 0), "Head": (-0.42, 0, 0), "Arm_L": (0.65, 0, -0.35), "Arm_R": (0.65, 0, 0.35)},
    "Crouch_Charge": {"Pelvis": (0.22, 0, 0), "Torso": (0.45, 0, 0), "Arm_L": (0.35, 0, 0.3), "Arm_R": (0.35, 0, -0.3)},
    "Grab_Indy": {"Pelvis": (0.35, 0, 0.25), "Torso": (0.58, 0.18, 0), "Arm_R": (1.05, -0.35, 0.25), "Arm_L": (-0.35, 0, 0.85)},
    "Grab_Method": {"Pelvis": (-0.22, 0.38, -0.28), "Torso": (0.32, 0.32, 0.24), "Arm_L": (0.95, 0.35, -0.2), "Arm_R": (-0.45, 0, -0.95)},
    "Grab_Tail": {"Pelvis": (0.28, -0.28, -0.35), "Torso": (0.48, -0.25, -0.2), "Arm_R": (1.15, 0.25, -0.35), "Arm_L": (0.25, 0, 0.90)},
    "Grind_Balance": {"Pelvis": (0.05, 0, 0.52), "Torso": (0.08, 0, -0.24), "Arm_L": (0, 0, 1.12), "Arm_R": (0, 0, -1.12)},
    "Land_Compress": {"Pelvis": (0.32, 0, 0), "Torso": (0.52, 0, 0), "Arm_L": (0.42, 0, 0.45), "Arm_R": (0.42, 0, -0.45)},
    "Wipeout": {"Pelvis": (0.85, 0.55, 0.40), "Torso": (0.45, -0.60, 0.30), "Arm_L": (1.20, 0.40, 0.90), "Arm_R": (-0.80, -0.50, -0.90)},
}


def build_rider():
    clear_scene()
    parts = [
        ("pants", f_pants, (-0.27, -0.20, 0.08), (0.27, 0.20, 1.08), 0.0062, 0.021, 1150),
        ("jacket", f_jacket, (-0.60, -0.22, 0.88), (0.60, 0.21, 1.60), 0.0058, 0.020, 1750),
        ("glove", sides(f_glove), (-0.62, -0.05, 0.76), (0.62, 0.17, 1.06), 0.0046, 0.014, 420),
        ("boot", sides(f_boot), (-0.24, -0.17, -0.02), (0.24, 0.22, 0.36), 0.0048, 0.016, 560),
        ("head", f_head, (-0.12, -0.12, 1.42), (0.12, 0.15, 1.80), 0.0046, 0.016, 300),
        ("helmet", f_helmet, (-0.16, -0.18, 1.56), (0.16, 0.19, 1.86), 0.0042, 0.014, 620),
        ("goggles", f_goggles, (-0.16, -0.18, 1.58), (0.16, 0.17, 1.80), 0.0034, 0.009, 520),
        ("pack", f_pack, (-0.22, -0.33, 0.98), (0.22, 0.19, 1.56), 0.0054, 0.013, 760),
    ]
    highs, body = [], []
    for spec in parts:
        h, lo = garment(*spec)
        highs.append(h)
        body.append(lo)
    body = join(body, "Mesh_Body")

    gear_low = {}

    def park_gear(objs, offset):
        for o in objs:
            set_co(o, get_co(o) + offset)

    # Gear is baked away from the body so nothing occludes anything else
    bh, bl = make_plank("board", (1.56, 0.148, 0.016, 0.20, 0.085, 0.020), False)
    off = np.array([3.0, 0, 0])
    pieces_h, pieces_l = [bh], [bl]
    for y in (0.27, -0.27):
        h, lo = rigid_part("bind", f_binding, (-0.11, -0.16, -0.01), (0.11, 0.18, 0.32), 0.0042, 0.013, 420, binding_color)
        for o in (h, lo):  # toes towards the +X edge (toe side), slightly ducked
            c = get_co(o)
            a = -math.pi / 2 + (0.20 if y > 0 else -0.12)
            r = np.array([[math.cos(a), -math.sin(a)], [math.sin(a), math.cos(a)]])
            c[:, :2] = c[:, :2] @ r.T
            set_co(o, c + [0, y, 0.020])
        pieces_h.append(h); pieces_l.append(lo)
    park_gear(pieces_h + pieces_l, off)
    highs += pieces_h
    gear_low["Gear_Snowboard"] = (join(pieces_l, "Gear_Snowboard"), off, "Snowboard_Attach")

    for s, n in ((-1, "L"), (1, "R")):
        h1, l1 = make_plank(f"ski{n}", (1.70, 0.056, 0.012, 0.17, 0.095, 0.016), True)
        h2, l2 = rigid_part("skib", f_ski_binding, (-0.05, -0.22, -0.01), (0.05, 0.22, 0.10), 0.0042, 0.011, 200, ski_binding_color)
        park_gear([h2, l2], np.array([0, 0, 0.014]))
        off = np.array([4.5 + s * 0.5, 0, 0])
        park_gear([h1, l1, h2, l2], off)
        highs += [h1, h2]
        gear_low[f"Gear_Ski_{n}"] = (join([l1, l2], f"Gear_Ski_{n}"), off - [s * 0.16, 0, 0], f"Ski_{n}_Attach")
        h, lo = rigid_part(f"pole{n}", f_pole, (-0.06, -0.06, -0.94), (0.06, 0.06, 0.09), 0.0036, 0.0036, 190, pole_color)
        off = np.array([6.0 + s * 0.4, 0, 1.0])
        park_gear([h, lo], off)
        highs.append(h)
        w = np.array([s * 0.528, 0.066, 0.872])
        lo.name = f"Gear_Pole_{n}"
        gear_low[f"Gear_Pole_{n}"] = (lo, off - w, f"Pole_{n}")

    # One atlas for everything: join, unwrap with even density, bake, split again
    lows = [body] + [g[0] for g in gear_low.values()]
    for i, o in enumerate(lows):
        at = o.data.attributes.new("part", "INT", "FACE")
        at.data.foreach_set("value", [i] * len(o.data.polygons))
    names = [o.name for o in lows]
    atlas = join(lows, "atlas")
    atlas.data.polygons.foreach_set("use_smooth", [True] * len(atlas.data.polygons))
    smart_uv(atlas, angle=1.12, margin=0.0035)
    size = 1024
    kw = dict(extrusion=0.018, margin=6)
    alb = bake(atlas, highs, size, size, "EMIT", "albedo", samples=6, **kw)[..., :3]
    msk = bake(atlas, highs, size, size, "EMIT", "mask", samples=6, **kw)[..., :3]
    orm = bake(atlas, highs, size, size, "EMIT", "orm", samples=4, **kw)
    nrm = bake(atlas, highs, size, size, "NORMAL", samples=6, **kw)[..., :3]
    ao = bake(atlas, highs, size, size, "AO", samples=40, ao_distance=0.22, **kw)[..., 0]
    save_texture("rider_albedo", alb, quality=88, srgb=True)
    save_texture("rider_normal", nrm, quality=86)
    save_texture("rider_orm", np.stack([ao, orm[..., 1], orm[..., 2]], -1), quality=82)
    save_texture("rider_mask", msk.reshape(512, 2, 512, 2, 3).mean((1, 3)), quality=92)
    for h in highs:
        bpy.data.objects.remove(h)

    select_only([atlas])
    for i, n in enumerate(names[1:], 1):
        select_only([atlas])
        sel = np.empty(len(atlas.data.polygons), dtype=np.int32)
        atlas.data.attributes["part"].data.foreach_get("value", sel)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.select_all(action="DESELECT")
        bpy.ops.object.mode_set(mode="OBJECT")
        atlas.data.polygons.foreach_set("select", sel == i)
        bpy.ops.object.mode_set(mode="EDIT")
        bpy.ops.mesh.separate(type="SELECTED")
        bpy.ops.object.mode_set(mode="OBJECT")
        part = [o for o in bpy.context.selected_objects if o != atlas][0]
        part.name = part.data.name = n
    body = atlas
    body.name = body.data.name = "Mesh_Body"

    arm = bpy.data.armatures.new("RiderRig")
    rig = link(bpy.data.objects.new("Rider_Rig", arm))
    select_only([rig])
    bpy.ops.object.mode_set(mode="EDIT")
    for n, head, tail, parent in BONES:
        b = arm.edit_bones.new(n)
        b.head, b.tail = Vector(head), Vector(tail)
        if parent:
            b.parent = arm.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    out = [rig, body]
    body.parent = rig
    m = body.modifiers.new("Armature", "ARMATURE")
    m.object = rig
    for n in names[1:]:
        o = bpy.data.objects[n]
        _, off, bone = gear_low[n]
        o.vertex_groups.clear()
        g = o.vertex_groups.new(name=bone)
        g.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
        set_co(o, get_co(o) - off)
        o.parent = rig
        o.modifiers.new("Armature", "ARMATURE").object = rig
        out.append(o)
    for o in out[1:]:
        for a in [a.name for a in o.data.attributes if a.name in ("part", "albedo", "orm", "mask")]:
            o.data.attributes.remove(o.data.attributes[a])
        set_material(o, "RIDER" if o is body else "GEAR")

    rig.animation_data_create()
    for clip, pose in CLIPS.items():
        act = bpy.data.actions.new(clip)
        rig.animation_data.action = act
        for bone in ("Pelvis", "Torso", "Head", "Arm_L", "Arm_R"):
            pb = rig.pose.bones[bone]
            pb.rotation_mode = "XYZ"
            pb.rotation_euler = Euler(pose.get(bone, (0, 0, 0)))
            pb.keyframe_insert("rotation_euler", frame=1)
            pb.keyframe_insert("rotation_euler", frame=20)
        tr = rig.animation_data.nla_tracks.new()
        tr.name = clip
        tr.strips.new(clip, 1, act)
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.rotation_euler = (0, 0, 0)
    export_glb("rider.glb", out, animations=True)
