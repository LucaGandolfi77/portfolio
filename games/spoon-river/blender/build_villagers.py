"""Builds the three original townspeople met on Oak Hill (they are not characters of the book).

Exports (each rigged on 9 bones, clips: idle, talk):
  - sexton.glb : Tobias Crane, the old custodian, leaning on his rake
  - widow.glb  : Mrs. Wren, in mourning black, with a basket of asters
  - boy.glb    : Pip, the ferryman's boy, with a flat cap and a kite

They are tailored on the same body, head and hands as the lantern-bearer (build_walker.py), with their own
cloth, faces and belongings.
"""
import math
import os
import sys

from mathutils import Matrix, Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_walker as W  # noqa: E402
from build_walker import HC, chest, clamp, gauss, head_point, mix, shade, smooth, spread, torso_weight  # noqa: E402
from common import TAU, action, armature, compact, export, out_dir, reset, rot  # noqa: E402
from kit import finish_person  # noqa: E402

GRIP = Vector((-0.26, -0.085, 0.745))        # inside the right fist
BONES = [
    ("root", (0, 0, 0), (0, 0, 0.2), None),
    ("hips", (0, 0, 0.84), (0, 0, 1.02), "root"),
    ("spine", (0, 0, 1.02), (0, 0, 1.38), "hips"),
    ("head", (0, 0, 1.40), (0, 0, 1.68), "spine"),
    ("arm.L", (0.185, 0, 1.31), (0.235, 0.005, 1.05), "spine"),
    ("forearm.L", (0.235, 0.005, 1.05), (0.26, -0.05, 0.80), "arm.L"),
    ("arm.R", (-0.185, 0, 1.31), (-0.235, 0.005, 1.05), "spine"),
    ("forearm.R", (-0.235, 0.005, 1.05), (-0.26, -0.08, 0.80), "arm.R"),
    ("prop", tuple(GRIP), tuple(GRIP - Vector((0, 0, 0.28))), "forearm.R"),
]


class Neighbour(W.Sculpt):
    """They stand where they are met: no bones in the legs."""
    ALIAS = {**{f"{b}.{s}": "hips" for b in ("leg", "shin", "foot") for s in "LR"}, "lantern": "prop", "scarf": "spine"}

    def grid(self, rows, colour, weight, **kw):
        names = lambda w: self.merge({w: 1.0} if isinstance(w, str) else w)
        super().grid(rows, colour, (lambda i, j, q: names(weight(i, j, q))) if callable(weight) else names(weight), **kw)

    def merge(self, w):
        out = {}
        for b, k in w.items():
            b = self.ALIAS.get(b, b)
            out[b] = out.get(b, 0) + k
        return out


def person(name, colours, face):
    """A fresh scene, with the tailor's shelf and the face set for this neighbour."""
    reset()
    for k, v in colours.items():
        setattr(W, k, v)
    W.FACE.update({"jaw": 1.0, "nose": 1.0, "cheek": 1.0, "chin": 1.0, "age": 0.0, "lips": 1.0, **face})
    return armature(name + "_rig", BONES), Neighbour(name, default_mat="cloth")


def wearing(p, look):
    p.look = p.default_mat = look


def skirts(p, profile, c_out, lining, seg=52, rows=12, off=0.0, fold=1.0, hem=None):
    """Cloth hanging from the waist along (z, rx, ry, cy) rows, turned in at the hem."""
    ang = [TAU * j / seg - math.pi for j in range(seg)]
    top, low = profile[0][0], profile[-1][0]

    def at(a, z, o=0.0):
        rx, ry, cy = W.at_z(profile, z)
        t = smooth(top - 0.05, low, z)
        return W.ellipse(rx, ry, cy, a, z, off + o + fold * 0.013 * t * W.folds(a, 0.40), 2.1)

    zs = [top + (low - top) * i / (rows - 1) for i in range(rows)]
    p.grid([[at(a, z) for a in ang] for z in zs], lambda i, j, q: c_out(ang[j], q), "hips")
    lip = low + 0.001
    p.grid([[at(a, lip) for a in ang], [at(a, lip - 0.006, -0.004) for a in ang], [at(a, lip, -0.010) for a in ang]], hem or lining, "hips", flip=True)
    p.grid([[at(a, z, -0.011) for a in ang] for z in (low + 0.16, low + 0.08, lip)],
           lambda i, j, q: shade(lining, 0.4 + 0.3 * i), "hips", flip=False)
    return at


def bodice(p, colour, off=0.0, top=True):
    ang = spread(44, 0.25)
    z0, z1 = W.TORSO[0][0], W.TORSO[-1][0]
    p.grid([[chest(a, z0 + (z1 - z0) * i / 17, off) for a in ang] for i in range(18)], lambda i, j, q: colour(ang[j], q),
           lambda i, j, q: torso_weight(q), cap1=top)


def strip(p, a0, a1, z0, z1, off, colour, nu=8, nv=8, mat=None, round_=0.008, bone=None):
    """A cloth or leather panel lying on the chest; a0/a1/off may depend on the height t."""
    f = lambda v, t: v(t) if callable(v) else v
    rows = []
    for i in range(nv + 1):
        t = i / nv
        z = z0 + (z1 - z0) * t
        edge_z = 0 if 0 < i < nv else 1
        rows.append([chest(f(a0, t) + (f(a1, t) - f(a0, t)) * j / nu, z, f(off, t) + round_ * (1 - edge_z) * (0 < j < nu)) for j in range(nu + 1)])
    p.grid(rows, colour, bone or (lambda i, j, q: torso_weight(q)), mat=mat, closed=False)


def button(p, pos, normal, r, colour, bone, mat="metal"):
    m = Vector(normal).to_track_quat("Z", "Y").to_matrix().to_4x4()
    p.dome(pos, (r, r, r * 0.55), colour, seg=10, rings=6, r=m, mat=mat, bone=bone)


def collar(p, colour, wide=1.0, tall=1.0, gap=0.5):
    rows = []
    for z, o in ((1.345, 0.004), (1.375, 0.020), (1.398 + 0.012 * tall, 0.030), (1.402 + 0.012 * tall, 0.024), (1.375, 0.012)):
        rows.append([W.ellipse(0.076 + o * wide, 0.068 + o * 0.8 * wide, 0.014, gap + (TAU - 2 * gap) * j / 32, z - 0.022 * gauss(j, 0, 4) - 0.022 * gauss(j, 32, 4)) for j in range(33)])
    p.grid(rows, colour, {"spine": 0.85, "head": 0.15}, closed=False)


def lock(p, pts, r, colour, flat=0.55, seg=6, sub=3, bone="head"):
    """A tapering lock of hair through the given points."""
    n = len(pts)
    p.sweep([tuple(q) for q in pts], [r * (0.5 if i == 0 else 1.0 if i < n - 1 else 0.08) for i in range(n)], colour, bone, seg=seg, sub=sub, flat=flat)


def clips(rig, lean, right, left, out=0.06):
    """idle: breathing and a slow look around; talk: nods and an open left hand."""
    ru, rf, rp = right
    lu, lf = left
    still = lambda n: {"arm.R": [(0, (ru, 0, out)), (n, (ru, 0, out))], "forearm.R": [(0, (rf, 0, 0)), (n, (rf, 0, 0))]}
    action(rig, "idle", 96, {
        "spine": [(0, (lean, 0, 0)), (48, (lean + 0.03, 0, 0.02)), (96, (lean, 0, 0))],
        "head": [(0, (0.04, 0, 0)), (30, (0.02, 0.22, 0.03)), (52, (0.05, 0.15, 0.02)), (74, (0.03, -0.20, -0.03)), (96, (0.04, 0, 0))],
        "arm.L": [(0, (lu, 0, -0.06)), (48, (lu - 0.03, 0, -0.08)), (96, (lu, 0, -0.06))],
        "forearm.L": [(0, (lf, 0, 0)), (48, (lf - 0.04, 0, 0)), (96, (lf, 0, 0))],
        **still(96),
        "prop": [(0, (rp, 0, 0)), (48, (rp - 0.03, 0, -0.02)), (96, (rp, 0, 0))],
    }, loc={"hips": [(0, (0, 0, 0)), (48, (0, -0.004, 0)), (96, (0, 0, 0))]})
    action(rig, "talk", 72, {
        "spine": [(0, (lean, 0, 0)), (24, (lean + 0.05, -0.04, 0)), (48, (lean + 0.02, 0.04, 0)), (72, (lean, 0, 0))],
        "head": [(0, (0.02, 0, 0)), (12, (0.12, 0.05, 0)), (24, (0.0, -0.04, 0)), (40, (0.10, 0.08, 0)), (56, (0.0, -0.06, 0)), (72, (0.02, 0, 0))],
        "arm.L": [(0, (-0.30, 0, -0.10)), (18, (-0.50, 0, -0.20)), (40, (-0.40, 0, -0.14)), (56, (-0.55, 0, -0.24)), (72, (-0.30, 0, -0.10))],
        "forearm.L": [(0, (-0.85, 0, 0)), (18, (-1.10, 0, -0.2)), (40, (-0.90, 0, 0)), (56, (-1.15, 0, -0.2)), (72, (-0.85, 0, 0))],
        **still(72),
        "prop": [(0, (rp, 0, 0)), (24, (rp - 0.05, 0, 0)), (48, (rp - 0.02, 0, 0)), (72, (rp, 0, 0))],
    })


def finish(rig, p, name):
    obj = p.build(parent=rig)
    finish_person(obj, name, 1024, keep=0.6)
    return rig


# --- Tobias Crane ----------------------------------------------------------

def build_sexton():
    white, grey = "e6e2d8", "b9b3a6"
    rig, p = person("sexton", dict(
        COAT="6b5740", COAT_DK="463826", COAT_HI="86704f", LINING="4a3c2c", SHIRT="cfc4ac", PANTS="48423a", BOOT="4f3524", BOOT_DK="2e1f15",
        LEATHER="8a5c36", LEATHER_DK="59391f", SKIN="dfb394", BLUSH="cf7f64", SKIN_DK="a87557", HAIR=grey, HAIR_HI=white,
    ), dict(jaw=1.15, nose=1.32, cheek=1.25, age=1.0, lips=0.7))
    W.build_legs(p)
    cloth = lambda a, q: shade(mix(W.COAT, W.COAT_HI, 0.45 + 0.45 * W.folds(a, 0.5)), 1 - 0.2 * smooth(0.90, 0.99, q.z))
    skirts(p, [(1.0, 0.150, 0.114, 0.004), (0.90, 0.168, 0.132, 0.006), (0.78, 0.190, 0.158, 0.010), (0.655, 0.208, 0.176, 0.014)], cloth, W.LINING, hem=W.COAT_DK)
    bodice(p, lambda a, q: shade(mix(W.COAT, W.COAT_HI, 0.35 + 0.5 * smooth(1.18, 1.34, q.z)), 1 - 0.3 * gauss(abs(q.x), 0.18, 0.035) * smooth(1.27, 1.16, q.z)))
    # open neck, collarless shirt, braces of the apron
    strip(p, lambda t: -0.03 - 0.30 * t, lambda t: 0.03 + 0.30 * t, 1.20, 1.378, 0.001, lambda i, j, q: shade(W.SHIRT, 0.9 + 0.1 * (j % 2)), nv=12, round_=0.004)
    for z in (1.245, 1.285):
        button(p, chest(0, z, 0.006), (0, -1, 0), 0.0065, "8a7c62", "spine", "wood")
    collar(p, lambda i, j, q: mix(W.COAT_DK, W.COAT_HI, (0.5, 0.8, 0.9, 0.4, 0.1)[i]), wide=1.25, gap=0.42)
    W.build_sleeves(p, gloves=False, notebook=False, pole=True)

    # the leather apron: bib, waist ties, a front that hangs over the thighs, a pocket with shears
    worn = lambda i, j, q: shade(mix(W.LEATHER_DK, W.LEATHER, 0.55 + 0.45 * math.sin(q.x * 31 + q.z * 17)), 1.05 - 0.3 * gauss(q.z, 0.99, 0.02))
    wearing(p, "leather")
    strip(p, -0.62, 0.62, 0.985, 1.225, 0.007, worn, nu=12, nv=10)
    for s in (1, -1):
        strip(p, lambda t, s=s: s * (0.50 + 0.26 * t) - 0.055, lambda t, s=s: s * (0.50 + 0.26 * t) + 0.055, 1.215, 1.372, 0.006, W.LEATHER_DK, nu=3, nv=8, round_=0.005)
    strip(p, -math.pi, math.pi, 0.972, 1.002, 0.008, W.LEATHER_DK, nu=44, nv=3, round_=0.006)
    front = [(1.0, 0.160, 0.124, 0.004), (0.90, 0.180, 0.146, 0.006), (0.78, 0.203, 0.173, 0.010), (0.60, 0.222, 0.196, 0.014), (0.47, 0.226, 0.204, 0.016)]
    rows = []
    for i in range(13):
        z = 1.0 - 0.53 * i / 12
        rx, ry, cy = W.at_z(front, z)
        rows.append([W.ellipse(rx, ry, cy, -0.98 + 1.96 * j / 16, z, 0.006 * (0 < j < 16) + 0.004 * math.sin(j * 1.1) * smooth(0.9, 0.5, z), 2.1) for j in range(17)])
    p.grid(rows, worn, "hips", closed=False)
    p.grid([[q + Vector((0, 0.012, 0)) for q in r] for r in rows[3:]], shade(W.LEATHER_DK, 0.7), "hips", closed=False, flip=True)
    pocket = [[W.ellipse(*W.at_z(front, z), a, z, 0.016 * (0 < j < 6) * (0 < i < 5) + 0.006, 2.1) for j, a in enumerate([0.18 + 0.10 * k for k in range(7)])] for i, z in enumerate([0.86 - 0.027 * k for k in range(6)])]
    p.grid(pocket, lambda i, j, q: W.LEATHER_DK if i in (0, 5) or j in (0, 6) else W.LEATHER, "hips", closed=False)
    top = W.ellipse(*W.at_z(front, 0.86), 0.42, 0.86, 0.012, 2.1)
    for s in (1, -1):
        p.sweep([tuple(top + Vector(v)) for v in ((0, 0, -0.01), (s * 0.010, -0.004, 0.030), (s * 0.026, -0.006, 0.058), (s * 0.014, -0.004, 0.084), (0.002 * s, 0, 0.060))],
                [0.004] * 5, "55504c", "hips", seg=6, sub=3, mat="metal")

    wearing(p, "skin")
    W.build_head(p)
    # years: crow's feet and lines across the brow
    for s in (1, -1):
        for k in range(3):
            pts = [head_point(s * (0.72 + 0.10 * t), 0.06 - 0.05 * k + (0.05 - 0.05 * k) * t, 0.0008) for t in (0, 0.5, 1)]
            p.sweep([tuple(q) for q in pts], [0.0006, 0.0013, 0.0005], W.SKIN_DK, "head", seg=5, sub=2)
    wearing(p, "hair")
    strand = lambda t, a, q: mix(W.HAIR, W.HAIR_HI, 0.45 + 0.5 * math.sin(a * 2 + t * 5))
    # thin hair round the back, side whiskers
    ang = [TAU * j / 48 for j in range(48)]
    line = lambda a: 0.30 - 0.60 * smooth(1.05, 1.5, abs((a + math.pi) % TAU - math.pi)) - 0.45 * smooth(1.75, 2.3, abs((a + math.pi) % TAU - math.pi))
    p.grid([[head_point(a, line(a) + (1.4 - line(a)) * i / 6, 0.003 + (0.008 + 0.004 * math.sin(a * 23)) * smooth(0, 1, i)) for a in ang] for i in range(7)],
           lambda i, j, q: mix(W.HAIR, W.HAIR_HI, 0.5 + 0.5 * math.sin(ang[j] * 23)), "head", cap1=True)
    for s in (1, -1):
        for k in range(7):
            a = s * (1.20 + 0.27 * k)
            lock(p, [head_point(a, 0.10, 0.010), head_point(a, -0.28, 0.016), head_point(a + s * 0.06 * math.sin(k * 2), -0.66 - 0.06 * (k % 2), 0.014)], 0.017, strand)
    # full beard: a soft mass first, then curling locks over it
    def beard(a, t):
        e = -0.36 - 0.78 * t
        edge = smooth(0.95, 1.25, abs(a))
        q = head_point(a, e + 0.42 * edge * (1 - t), 0.004 + (0.022 + 0.020 * math.sin(math.pi * min(1, t * 0.9 + 0.1))) * (1 - 0.6 * edge))
        q.z -= 0.055 * t * (1 - edge) * (1 - 0.3 * abs(a))
        q.y += 0.018 * t
        return q
    p.grid([[beard(-1.25 + 2.5 * j / 26, i / 8) for j in range(27)] for i in range(9)],
           lambda i, j, q: shade(mix(W.HAIR, W.HAIR_HI, 0.5 + 0.5 * math.sin(j * 1.9 + i)), 0.86 + 0.14 * i / 8), "head", closed=False)
    for k in range(15):
        a = -1.06 + 2.12 * k / 14
        pts = [beard(a, 0.22 + 0.06 * (k % 3)) + Vector((0, -0.003, 0)), beard(a * 0.95, 0.62) + Vector((0.006 * math.sin(k * 2.3), -0.006, -0.006)),
               beard(a * 0.72, 1.0) + Vector((0.008 * math.cos(k * 1.7), -0.004, -0.030 - 0.012 * (k % 2)))]
        lock(p, pts, 0.0165, strand, flat=0.7)
    for s in (1, -1):        # moustache, bushy brows
        for k in range(3):
            lock(p, [head_point(s * 0.04, -0.37 - 0.02 * k, 0.010), head_point(s * 0.24, -0.43 - 0.03 * k, 0.014), head_point(s * (0.42 + 0.03 * k), -0.60 - 0.04 * k, 0.010)], 0.0095, strand, flat=0.8)
            lock(p, [head_point(s * (0.16 + 0.15 * k), 0.235, 0.006), head_point(s * (0.27 + 0.14 * k), 0.275, 0.012), head_point(s * (0.40 + 0.14 * k), 0.255 - 0.03 * k, 0.006)], 0.0075, strand)

    # battered straw hat, darkened by thirty autumns
    wearing(p, "cloth")
    tilt = Matrix.Translation(HC + Vector((0, 0.010, 0.066))) @ rot(-0.09, 0.03, 0)
    straw, band = "a98c58", "4b3a2a"
    ring = lambda k, z, a, r=(0.116, 0.130): tilt @ Vector((math.sin(a) * r[0] * k, -math.cos(a) * r[1] * k, z))
    hat = [TAU * j / 48 for j in range(48)]
    wave = lambda a, t: t * t * (0.012 * math.sin(a * 3 + 0.7) - 0.018 * math.cos(a) ** 2 + 0.006 * math.sin(a * 7))
    plait = lambda i, j, q: shade(straw, 0.78 + 0.22 * (i % 2) + 0.10 * math.sin(j * 2.1))
    brim = [(1.0 + 0.95 * t, t) for t in (0, 0.2, 0.4, 0.6, 0.8, 0.97)]
    p.grid([[ring(k, 0.004 + wave(a, t), a) for a in hat] for k, t in brim] + [[ring(1.97, wave(a, 1.0), a) for a in hat]] +
           [[ring(k, -0.005 + wave(a, t), a) for a in hat] for k, t in brim[::-1]], lambda i, j, q: shade(plait(i, j, q), 1 if i < 6 else 0.62), "head", flip=True)
    crown = [(1.0, 0.0), (1.0, 0.03), (0.98, 0.06), (0.94, 0.09), (0.84, 0.113), (0.62, 0.124), (0.32, 0.118)]
    p.grid([[ring(k, z - 0.016 * smooth(0.05, 0.12, z) * gauss(math.sin(a), 0.5, 0.5), a) for a in hat] for k, z in crown], plait, "head", cap1=True)
    p.grid([[ring(k, z, a) for a in hat] for k, z in ((1.0, 0.003), (1.03, 0.006), (1.025, 0.030), (0.99, 0.033))], band, "head")

    # the rake: ash shaft, worn bright where the hands go
    wearing(p, "wood")
    x, y, z = GRIP
    p.sweep([(x, y, z - 1.085), (x + 0.004, y, z - 0.5), (x, y, z), (x - 0.003, y, z + 0.32), (x, y, z + 0.60)], [0.0135, 0.015, 0.0145, 0.0145, 0.0155],
            lambda t, a, q: mix("6f5233", "b08a58", 0.3 + 0.6 * gauss(q.z, z, 0.16) + 0.12 * math.sin(a * 3 + t * 9)), "prop", seg=10, sub=3)
    p.box((x, y, z + 0.60), (0.44, 0.032, 0.040), "6b4d2e", bevel=0.007, mat="wood", bone="prop")
    for s in (1, -1):
        p.sweep([(x, y, z + 0.40), (x + s * 0.07, y, z + 0.50), (x + s * 0.13, y, z + 0.59)], [0.006] * 3, "5b4026", "prop", seg=6, sub=2)
    for k in range(9):
        tx = x - 0.196 + k * 0.049
        p.sweep([(tx, y, z + 0.60), (tx, y - 0.045, z + 0.602), (tx + 0.002, y - 0.090, z + 0.590)], [0.0075, 0.0070, 0.0035], "8a6a44", "prop", seg=6, sub=1)
    finish(rig, p, "sexton")
    clips(rig, 0.07, (-0.35, -1.02, 1.30), (0.02, -0.25), 0.10)
    export("sexton.glb", animations=True)
    compact(os.path.join(out_dir(), "sexton.glb"))


# --- Mrs. Wren -------------------------------------------------------------

def build_widow():
    black, jet, lace = "35303f", "1e1b26", "857a98"
    rig, p = person("widow", dict(
        COAT=black, COAT_DK=jet, COAT_HI="4b4459", LINING="241f2c", SHIRT="cfc6d6", BRASS="3a3644", SKIN="f0d2bd", BLUSH="dd9a8c", SKIN_DK="c79a84",
        HAIR="6e5d54", HAIR_HI="a3958b", LEATHER="2a2630", LEATHER_DK="1b1820", BOOT="26222b", BOOT_DK="16141a", SOLE="0f0d12", PANTS="1b1820",
    ), dict(jaw=0.72, nose=0.84, cheek=1.05, chin=0.8, age=0.45, lips=1.15))
    W.build_legs(p)          # only the tips of the boots show
    torso = W.TORSO
    W.TORSO = [(z, rx * k, ry * k, cy) for (z, rx, ry, cy), k in zip(torso, (0.98, 0.90, 0.88, 0.90, 0.92, 0.93, 0.94, 0.95, 0.94))]
    cloth = lambda a, q: shade(mix(W.COAT, W.COAT_HI, 0.45 + 0.5 * W.folds(a, 0.45)), 1.05 - 0.25 * smooth(0.9, 1.0, q.z))
    bell = [(1.01, 0.140, 0.106, 0.004), (0.93, 0.166, 0.132, 0.008), (0.80, 0.196, 0.168, 0.018), (0.55, 0.238, 0.218, 0.032), (0.28, 0.286, 0.270, 0.044), (0.03, 0.335, 0.322, 0.052)]
    hang = skirts(p, bell, lambda a, q: mix(cloth(a, q), jet, 0.8 * (gauss(q.z, 0.15, 0.008) + gauss(q.z, 0.19, 0.006))), W.LINING, seg=60, rows=18, fold=1.7, hem=jet)
    # crape flounce above the hem
    ang = [TAU * j / 60 - math.pi for j in range(60)]
    p.grid([[hang(a, z, o + 0.005 * math.sin(a * 30)) for a in ang] for z, o in ((0.36, 0.0), (0.35, 0.010), (0.30, 0.016), (0.245, 0.022), (0.24, 0.006))],
           lambda i, j, q: shade(jet, 1.0 + 0.5 * (j % 2)), "hips")
    bodice(p, lambda a, q: shade(mix(W.COAT, W.COAT_HI, 0.3 + 0.5 * smooth(1.18, 1.34, q.z)), 1 - 0.28 * gauss(abs(a), 0.55, 0.05) * smooth(1.25, 1.1, q.z)))
    strip(p, -math.pi, math.pi, 0.985, 1.015, 0.004, jet, nu=44, nv=3, round_=0.006)
    for k in range(8):
        button(p, chest(0, 1.045 + k * 0.040, 0.002), (0, -1, 0.05), 0.0068, "4b4658", "spine")
    # high lace collar with a silver brooch
    ca = [TAU * j / 40 for j in range(40)]
    p.grid([[W.ellipse(0.060 + o, 0.060 + o, 0.014, a, z + 0.004 * math.sin(a * 20) * (i == 3)) for a in ca] for i, (z, o) in enumerate(((1.362, 0.014), (1.385, 0.006), (1.415, 0.002), (1.432, 0.007), (1.415, -0.002)))],
           lambda i, j, q: mix(lace, "e9e2f0", 0.5 * (j % 2) + 0.25 * (i == 3)), {"spine": 0.7, "head": 0.3})
    p.ball((0, -0.066, 1.385), (0.013, 0.006, 0.017), "c9ced8", seg=12, rings=8, mat="metal", bone="spine")
    p.ball((0, -0.072, 1.385), (0.007, 0.004, 0.010), "7a5f9c", seg=10, rings=6, mat="leather", bone="spine")
    W.build_sleeves(p, gloves=True, notebook=False)

    # knitted shawl over the shoulders, crossed on the breast, fringed
    def shawl(a, t):
        f = abs(a) / math.pi
        low = 1.06 + 0.10 * gauss(a, 0, 0.5) + 0.05 * gauss(f, 0.5, 0.18) - 0.10 * smooth(0.75, 1.0, f)
        z = 1.385 - (1.385 - low) * t
        rx, ry, cy = W.at_z(W.TORSO, min(1.39, z))
        wide = 0.060 * smooth(0.10, 0.55, t) * gauss(f, 0.5, 0.26) + 0.018
        r = W.ellipse(max(rx, 0.17 * smooth(0, 0.4, t)), max(ry, 0.115 * smooth(0, 0.4, t)), cy, a, z, wide + 0.006 * math.sin(a * 9 + t * 3) * t)
        return r
    sa = [-math.pi + TAU * j / 56 for j in range(56)]
    knit = lambda i, j, q: shade(mix("4a4157", "6a5f7c", 0.5 + 0.5 * math.sin(j * 3.14159 + i * 1.5)), 0.85 + 0.25 * i / 9)
    w_shawl = lambda i, j, q: {"spine": 1.0} if abs(q.x) < 0.14 else {"spine": 0.72, "arm.L" if q.x > 0 else "arm.R": 0.28}
    p.grid([[shawl(a, i / 9) for a in sa] for i in range(10)], knit, w_shawl)
    p.grid([[shawl(a, 1 - 0.22 * i) - Vector((math.sin(a), -math.cos(a), 0)) * 0.010 for a in sa] for i in range(3)], shade("4a4157", 0.5), w_shawl, flip=False)
    for j in range(0, 56):
        q = shawl(sa[j], 1.0)
        p.sweep([tuple(q), tuple(q + Vector((0.002 * math.sin(j), 0, -0.020))), tuple(q + Vector((0.004 * math.sin(j * 2.1), 0, -0.042)))], [0.0034, 0.0030, 0.0016], "7d7190", w_shawl(0, 0, q), seg=4, sub=1)

    wearing(p, "skin")
    W.build_head(p)
    wearing(p, "hair")
    # parted in the middle and drawn back into a low knot
    strand = lambda t, a, q: mix(W.HAIR, W.HAIR_HI, 0.35 + 0.4 * math.sin(a * 3 + t * 3) + 0.25 * gauss(q.x, 0.07, 0.03))
    ha = [TAU * j / 60 for j in range(60)]
    line = lambda a: 0.58 - 0.16 * gauss(a % TAU, math.pi, 9) - 0.50 * smooth(0.55, 1.25, abs((a + math.pi) % TAU - math.pi)) - 0.62 * smooth(1.45, 2.1, abs((a + math.pi) % TAU - math.pi))
    p.grid([[head_point(a, line(a) + (1.5 - line(a)) * i / 9, 0.003 + (0.013 - 0.009 * gauss(math.sin(a), 0, 0.05) * (math.cos(a) > 0) + 0.0025 * math.sin(i * 2.6 + 3 * abs(math.sin(a)))) * smooth(0, 1.2, i)) for a in ha] for i in range(10)],
           lambda i, j, q: mix(W.HAIR, W.HAIR_HI, 0.4 + 0.5 * math.sin(i * 2.6 + 3 * abs(math.sin(ha[j])))), "head", cap1=True)
    for s in (1, -1):
        for k in range(3):
            lock(p, [head_point(s * (0.50 + 0.2 * k), 0.42 - 0.10 * k, 0.010), head_point(s * (1.15 + 0.1 * k), 0.12 - 0.12 * k, 0.020), head_point(s * (1.9 + 0.1 * k), -0.14 - 0.10 * k, 0.018), head_point(s * 2.9, -0.34, 0.016)], 0.019, strand, flat=0.5)
    knot = HC + Vector((0, 0.128, -0.050))
    for k in range(5):
        a0 = TAU * k / 5
        pts = [knot + Vector((math.cos(a0 + t * 2.6) * 0.036 * (1 - 0.35 * t), 0.018 * math.sin(t * 3) + 0.012 * t, math.sin(a0 + t * 2.6) * 0.036 * (1 - 0.35 * t))) for t in (0, 0.33, 0.66, 1)]
        p.sweep([tuple(q) for q in pts], [0.017, 0.021, 0.019, 0.008], strand, "head", seg=8, sub=3)
    p.ball(knot, (0.034, 0.024, 0.034), W.HAIR, seg=12, rings=8, mat="hair", bone="head")

    # small mourning bonnet, violet ribbon, short veil falling behind
    wearing(p, "cloth")
    def bonnet(a, t):
        side = abs((a + math.pi) % TAU - math.pi)
        e0 = 0.80 - 0.62 * smooth(0.5, 1.5, side) - 0.30 * smooth(1.6, 2.6, side)
        return head_point(a, e0 + (1.5 - e0) * t, 0.024 + 0.022 * math.sin(math.pi * min(1, t * 1.1)) + 0.012 * gauss(t, 0, 0.12))
    p.grid([[bonnet(a, i / 7) for a in ha] for i in range(8)], lambda i, j, q: shade(mix(jet, W.COAT_HI, 0.3 + 0.35 * math.sin(j * 1.05)), 1.25 if i == 0 else 1.0), "head", cap1=True)
    p.grid([[bonnet(a, t) + (bonnet(a, t) - HC).normalized() * o for a in ha] for t, o in ((0.10, 0.0), (0.12, 0.007), (0.22, 0.007), (0.24, 0.0))],
           lambda i, j, q: shade("8a6fae", 0.8 + 0.3 * (i in (1, 2))), "head")
    bow = bonnet(0.85, 0.16)
    for s in (1, -1):
        p.sweep([tuple(bow), tuple(bow + Vector((0.014, -0.012, s * 0.020))), tuple(bow + Vector((0.020, -0.010, s * 0.038))), tuple(bow + Vector((0.012, -0.004, s * 0.022)))], [0.006, 0.012, 0.012, 0.005], "9a80bd", "head", seg=8, sub=3, flat=0.35, side=(1, 0, 0))
    p.ball(bow + Vector((0.010, -0.008, 0)), 0.009, "7d629f", seg=8, rings=6, bone="head")
    veil = []
    for i in range(9):
        t = i / 8
        z = HC.z + 0.095 - 0.36 * t
        veil.append([Vector((math.sin(a) * (0.085 + 0.055 * t), 0.060 + 0.092 * math.cos(a) * (1 + 0.3 * t) + 0.040 * t + 0.006 * math.sin(a * 9) * t, z - 0.03 * (1 - math.cos(a)) * (1 - t))) for a in [-1.25 + 2.5 * j / 16 for j in range(17)]])
    c_veil = lambda i, j, q: shade(mix(jet, "4d4560", 0.5 + 0.5 * math.sin(j * 1.3)), 1.5 if i == 8 else 1)
    w_veil = lambda i, j, q: {"head": 1 - 0.8 * smooth(2, 8, i), "spine": 0.8 * smooth(2, 8, i) + 1e-3}
    p.grid(veil, c_veil, w_veil, closed=False, flip=False)
    p.grid([[q - Vector((0, 0.004, 0)) for q in r] for r in veil], jet, w_veil, closed=False, flip=True)

    # wicker basket of asters hanging from her hand
    wearing(p, "wood")
    c = GRIP + Vector((0, -0.028, -0.245))
    ba = [TAU * j / 40 for j in range(40)]
    weave = lambda i, j, q: shade(mix("7d5a32", "c39c62", 0.5 + 0.5 * math.sin(j * math.pi / 2 + (i % 2) * math.pi)), 0.75 + 0.3 * i / 9)
    p.grid([[c + Vector((math.cos(a) * r * (1 + 0.02 * math.sin(j * math.pi / 2 + (i % 2) * math.pi)) * 1.12, math.sin(a) * r * 0.86, z)) for j, a in enumerate(ba)]
            for i, (r, z) in enumerate([(0.085 + 0.040 * smooth(0, 1, k / 9), -0.075 + 0.120 * k / 9) for k in range(10)])], weave, "prop", cap0=True)
    for k, (r, z) in enumerate(((0.126, 0.046), (0.087, -0.074))):
        pts = [tuple(c + Vector((math.cos(a) * r * 1.12, math.sin(a) * r * 0.86, z))) for a in [TAU * j / 16 for j in range(17)]]
        p.sweep(pts, [0.0085] * 17, lambda t, a, q: mix("8a6538", "c8a26a", 0.5 + 0.5 * math.sin(t * 150 + a * 2)), "prop", seg=8, sub=2, caps=False)
    arc = [tuple(c + Vector((math.cos(a) * 0.140, 0, 0.040 + math.sin(a) * 0.205))) for a in [math.pi * k / 10 for k in range(11)]]
    p.sweep(arc, [0.0075] * 11, lambda t, a, q: mix("7d5a32", "b98f56", 0.5 + 0.5 * math.sin(t * 90 + a)), "prop", seg=7, sub=2)
    wearing(p, "cloth")
    p.ball(c + Vector((0, 0, 0.025)), (0.120, 0.092, 0.030), "40562f", seg=14, rings=6, bone="prop")
    tints = ("b79be0", "ece6f6", "d98bb0", "9a86d8")
    for k in range(13):
        a, r = k * 2.4, 0.028 * math.sqrt(k + 0.3)
        f = c + Vector((math.cos(a) * r * 1.15, math.sin(a) * r * 0.9, 0.072 + 0.018 * math.sin(k * 1.9) - 0.20 * r))
        lean = rot(0.9 * math.sin(a) * r / 0.1, 0.9 * math.cos(a) * r / 0.1, k)
        star = [[f + (lean @ Vector((math.cos(b) * rr * (1 if j % 2 else 0.62), math.sin(b) * rr * (1 if j % 2 else 0.62), zz))) for j, b in enumerate([TAU * n / 18 for n in range(18)])] for rr, zz in ((0.030, 0.0), (0.018, 0.006), (0.008, 0.007))]
        p.grid(star, lambda i, j, q, k=k: shade(tints[k % 4], 0.8 + 0.2 * i), "prop", flip=False)
        p.ball(f + (lean @ Vector((0, 0, 0.008))), (0.0095, 0.0095, 0.006), "e9b93f", seg=8, rings=5, bone="prop")
    W.TORSO = torso
    finish(rig, p, "widow")
    clips(rig, 0.05, (-0.30, -0.75, 1.00), (-0.10, -0.70), 0.20)
    export("widow.glb", animations=True)
    compact(os.path.join(out_dir(), "widow.glb"))


# --- Pip -------------------------------------------------------------------

def build_boy():
    rig, p = person("boy", dict(
        COAT="5b7a8a", COAT_DK="3a515e", COAT_HI="7396a6", LINING="3a4a52", SHIRT="e8dcc0", PANTS="6b5842", BOOT="5a3d28", BOOT_DK="36241a", SOLE="1f1712",
        LEATHER="7a5232", LEATHER_DK="4f331e", BRASS="c9a050", SKIN="f4d2b2", BLUSH="ea9a80", SKIN_DK="cb9874", HAIR="9c5526", HAIR_HI="d18a48",
    ), dict(jaw=0.95, nose=0.66, cheek=1.35, chin=0.7, lips=0.95))
    W.build_legs(p)
    # wool stockings and breeches gathered under the knee
    for s in (1, -1):
        sock = lambda t, a, q: shade(mix("8c8f86", "b9bcae", 0.5 + 0.5 * math.sin(a * 11)), 0.9 + 0.1 * math.sin(t * 60))
        p.sweep([(s * 0.09, -0.006, 0.50), (s * 0.09, 0.006, 0.36), (s * 0.09, 0.012, 0.262), (s * 0.09, 0.012, 0.235)], [0.062, 0.068, 0.072, 0.066], sock, "hips", seg=22, sub=3)
        baggy = lambda t, a: 0.05 * math.sin(a * 5 + 1) * math.sin(math.pi * t) + 0.03 * math.sin(t * 20) * smooth(0.6, 0.9, t)
        p.sweep([(s * 0.078, 0.004, 0.90), (s * 0.088, 0.002, 0.72), (s * 0.094, -0.004, 0.56), (s * 0.092, -0.006, 0.47), (s * 0.090, -0.006, 0.440)], [0.082, 0.096, 0.104, 0.090, 0.070],
                lambda t, a, q: shade(mix(W.PANTS, "84704f", 0.5 + 0.35 * math.sin(a * 5)), 0.92 + 0.10 * math.sin(a * 2)), "hips", seg=20, sub=4, wave=baggy)
        p.sweep([(s * 0.090, -0.006, 0.452), (s * 0.090, -0.006, 0.430)], [0.074, 0.073], "4c3d2c", "hips", seg=18, sub=1)
        button(p, (s * 0.164, -0.006, 0.441), (s, 0, 0), 0.008, W.BRASS, "hips")
    cloth = lambda a, q: shade(mix(W.COAT, W.COAT_HI, 0.45 + 0.4 * W.folds(a, 0.6)), 1 - 0.2 * smooth(0.92, 0.99, q.z))
    skirts(p, [(1.0, 0.152, 0.116, 0.004), (0.93, 0.165, 0.129, 0.005), (0.86, 0.178, 0.143, 0.007), (0.795, 0.184, 0.150, 0.009)], cloth, W.LINING, rows=8, fold=0.6, hem=W.COAT_DK)
    bodice(p, lambda a, q: shade(mix(W.COAT, W.COAT_HI, 0.35 + 0.5 * smooth(1.18, 1.34, q.z)), 1 - 0.3 * gauss(abs(q.x), 0.18, 0.035) * smooth(1.27, 1.16, q.z)))
    # jacket left open on a striped shirt and braces
    strip(p, lambda t: -0.13 - 0.34 * t, lambda t: 0.13 + 0.34 * t, 0.955, 1.375, 0.002, lambda i, j, q: W.SHIRT if j % 2 else "b9574a", nu=14, nv=18, round_=0.004)
    wearing(p, "leather")
    for s in (1, -1):
        strip(p, lambda t, s=s: s * (0.10 + 0.20 * t) - 0.035, lambda t, s=s: s * (0.10 + 0.20 * t) + 0.035, 0.96, 1.36, 0.006, "6b4a2a", nu=3, nv=12, round_=0.004)
        button(p, chest(s * 0.10, 0.975, 0.013), (0, -1, 0), 0.0085, W.BRASS, "spine")
    wearing(p, "cloth")
    for s in (1, -1):
        edge = lambda t, s=s: s * (0.13 + 0.36 * t)
        strip(p, (lambda t, e=edge: e(t) - 0.02) if s > 0 else (lambda t, e=edge: e(t) - 0.13 - 0.22 * smooth(0.5, 0.9, t)),
              (lambda t, e=edge: e(t) + 0.13 + 0.22 * smooth(0.5, 0.9, t)) if s > 0 else (lambda t, e=edge: e(t) + 0.02), 0.96, 1.355, 0.006,
              lambda i, j, q: mix(W.COAT_DK, W.COAT_HI, 0.3 + 0.6 * (0 < j < 6)), nu=6, nv=18, round_=0.007)
        for z in (1.02, 1.09, 1.16):
            button(p, chest(s * (0.25 + 0.9 * (z - 1.0)), z, 0.008), (s * 0.3, -1, 0), 0.010, "4a3a2a", "spine", "wood")
    collar(p, lambda i, j, q: mix(W.COAT_DK, W.COAT_HI, (0.5, 0.8, 0.9, 0.4, 0.1)[i]), wide=1.2, tall=0.6, gap=0.5)
    W.build_sleeves(p, gloves=False, notebook=False)
    # red neckerchief, knotted
    red = lambda t, a, q: shade(mix("a93530", "d4564a", 0.5 + 0.5 * math.sin(a * 2 + t * 30)), 0.95)
    pts = [(math.sin(a) * 0.086, 0.008 - math.cos(a) * 0.082, 1.388 - 0.012 * math.cos(a)) for a in [TAU * i / 12 + 0.02 for i in range(13)]]
    p.sweep(pts, [0.026] * 13, red, {"spine": 0.8, "head": 0.2}, seg=10, sub=3, caps=False, wave=lambda t, a: 0.10 * math.sin(a * 4 + t * 25))
    p.ball((0.0, -0.090, 1.368), (0.020, 0.016, 0.017), "b23a32", seg=12, rings=8, bone="spine")
    for s, dz in ((1, 0.115), (-1, 0.095)):
        p.sweep([(s * 0.006, -0.094, 1.362), (s * 0.020, -0.116, 1.335), (s * 0.034, -0.132, 1.362 - dz * 0.8), (s * 0.040, -0.138, 1.362 - dz)], [0.010, 0.022, 0.026, 0.004], red, "spine", seg=8, sub=3, flat=0.28, side=(1, 0, 0))

    first = len(p.bm.verts)
    wearing(p, "skin")
    W.build_head(p)
    for s in (1, -1):        # freckles
        for k in range(7):
            q = head_point(s * (0.30 + 0.075 * k), -0.18 - 0.07 * (k * 5 % 4) / 2, 0.0004)
            p.ball(q, (0.0026, 0.0014, 0.0024), "c98a5e", seg=5, rings=3, bone="head")
    wearing(p, "hair")
    W.build_hair(p)
    wearing(p, "cloth")
    # eight-panel cap with a stitched peak and a button on top
    tilt = Matrix.Translation(HC + Vector((0, 0.006, 0.066))) @ rot(-0.12, 0.06, 0.10)
    ca = [TAU * j / 48 for j in range(48)]
    tweed = lambda i, j, q: shade(mix("75664c", "9a8862", 0.5 + 0.5 * math.sin(j * 2.4) * math.cos(i * 1.7)), 0.72 if j % 6 == 0 else 1.0)
    cap = [(1.0, 0.0), (1.04, 0.012), (1.24, 0.030), (1.34, 0.050), (1.30, 0.070), (1.08, 0.088), (0.72, 0.098), (0.34, 0.103), (0.06, 0.104)]
    p.grid([[tilt @ Vector((math.sin(a) * 0.116 * k * (1 + 0.012 * math.cos(a * 8)), -math.cos(a) * 0.128 * k * (1 + 0.012 * math.cos(a * 8)) - 0.010 * smooth(0, 0.05, z), z - 0.016 * smooth(0.02, 0.09, z) * math.cos(a))) for a in ca] for k, z in cap],
           tweed, "head", cap1=True)
    p.ball(tilt @ Vector((0, -0.010, 0.106)), (0.010, 0.010, 0.006), "6a5a40", seg=10, rings=6, bone="head")
    peak = []
    for t, dz in ((0.0, 0.006), (0.5, 0.006), (1.0, 0.002), (1.02, -0.003), (0.5, -0.004), (0.0, -0.004)):
        peak.append([tilt @ Vector((math.sin(a) * (0.118 + 0.010 * t), -math.cos(a) * (0.128 + 0.072 * t * math.cos(a * 0.9)), 0.008 + dz - 0.026 * t + 0.012 * math.sin(a) ** 2)) for a in [-1.15 + 2.3 * j / 20 for j in range(21)]])
    p.grid(peak, lambda i, j, q: shade("75664c", (0.9, 1.05, 0.9, 0.7, 0.55, 0.55)[i]), "head", closed=False, flip=False)
    # a child's head is large for his shoulders
    p.bm.verts.ensure_lookup_table()
    neck = Vector((0, 0.008, 1.415))
    for v in list(p.bm.verts)[first:]:
        v.co = neck + (v.co - neck) * 1.15

    # brown-paper kite: bowed sail on crossed sticks, rag tail
    c = GRIP + Vector((-0.012, -0.030, -0.120))
    wearing(p, "cloth")
    def sail(u, v, o):
        x = (u - v) * 0.185
        z = 0.035 + (1 - u) * (1 - v) * 0.165 - u * v * 0.335
        return c + Vector((x, 0.055 * (abs(x) / 0.185) ** 2 + o, z))
    for o in (0.0, 0.004):
        rows = [[sail(i / 10, j / 10, o) for j in range(11)] for i in range(11)]
        face = (rows[1][0] - rows[0][0]).cross(rows[0][1] - rows[0][0]).y
        p.grid(rows, lambda i, j, q: shade(mix("c69f62", "e8cd94", 0.5 + 0.35 * math.sin(i * 0.9) * math.cos(j * 0.8)), 0.72 if i in (0, 10) or j in (0, 10) else 1.0), "prop",
               closed=False, flip=(face > 0) if o == 0 else (face < 0))
    wearing(p, "wood")
    p.sweep([tuple(c + Vector((0, -0.005, 0.205))), tuple(c + Vector((0, -0.005, -0.305)))], [0.0048, 0.0048], "7d5a34", "prop", seg=6, sub=2)
    p.sweep([tuple(c + Vector((x, 0.055 * (abs(x) / 0.185) ** 2 - 0.006, 0.035))) for x in (-0.19, -0.1, 0, 0.1, 0.19)], [0.0045] * 5, "7d5a34", "prop", seg=6, sub=2)
    wearing(p, "cloth")
    tail = [c + Vector((0.030 * math.sin(k * 0.9), 0.012 * math.cos(k), -0.300 - 0.045 * k)) for k in range(7)]
    p.sweep([tuple(q) for q in tail], [0.0022] * 7, "d8c9a4", "prop", seg=5, sub=2)
    for k in range(1, 7):
        for s in (1, -1):
            p.sweep([tuple(tail[k]), tuple(tail[k] + Vector((s * 0.022, -0.004, 0.010))), tuple(tail[k] + Vector((s * 0.040, 0, 0.002 - 0.006 * s)))], [0.004, 0.013, 0.009], ("b23a32", "4f6b7a", "e0c070")[k % 3], "prop", seg=6, sub=2, flat=0.3, side=(0, 0, 1))
    finish(rig, p, "boy")
    clips(rig, 0.02, (-0.16, -0.50, 0.62), (0.05, -0.20), 0.16)
    export("boy.glb", animations=True)
    compact(os.path.join(out_dir(), "boy.glb"))


if __name__ == "__main__":
    names = sys.argv[sys.argv.index("--") + 2:]
    for fn in (build_sexton, build_widow, build_boy):
        if not names or fn.__name__[6:] in names:
            fn()
