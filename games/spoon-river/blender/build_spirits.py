"""Builds the spirits who wait beside the graves nobody has read yet.

Exports (each rigged on 9 bones, clips: hover, rise):
  - spirit_woman.glb : long veil and gown, hands gathered at the breast
  - spirit_man.glb   : frock coat and waistcoat, head bowed
  - spirit.glb       : a hooded shade, for graves that hold no single name

They are cut on the same body as the living (build_walker.py), with closed eyes. Colour is only light and
shadow: the game draws them as pale light and lets them dissolve towards the ground.
"""
import math
import os
import sys

import bpy
from mathutils import Euler, Vector

sys.path.insert(0, os.path.dirname(__file__))
import build_walker as W  # noqa: E402
from build_villagers import Neighbour, bodice, collar, lock, strip  # noqa: E402
from build_walker import HC, chest, gauss, head_point, mix, shade, smooth  # noqa: E402
from common import MAT_INDEX, TAU, action, armature, compact, export, out_dir, reset, rgb, rot  # noqa: E402

BONES = [
    ("root", (0, 0, 0), (0, 0, 0.2), None),
    ("core", (0, 0, 0.84), (0, 0, 1.02), "root"),
    ("halo", (0, 0.02, 0.80), (0, 0.10, 0.30), "core"),          # the hem and the veil, trailing behind
    ("spine", (0, 0, 1.02), (0, 0, 1.38), "core"),
    ("head", (0, 0, 1.40), (0, 0, 1.68), "spine"),
    ("arm.L", (0.185, 0, 1.31), (0.235, 0.005, 1.05), "spine"),
    ("forearm.L", (0.235, 0.005, 1.05), (0.26, -0.05, 0.80), "arm.L"),
    ("arm.R", (-0.185, 0, 1.31), (-0.235, 0.005, 1.05), "spine"),
    ("forearm.R", (-0.235, 0.005, 1.05), (-0.26, -0.05, 0.80), "arm.R"),
]
LID_LINE = "2b1a14"          # build_head paints the edge of an open eye with it


class Shade(Neighbour):
    ALIAS = {**Neighbour.ALIAS, **{f"{b}.{s}": "core" for b in ("leg", "shin", "foot") for s in "LR"}, "hips": "core"}

    def sweep(self, path, radius, colour, weight, **kw):
        if colour != LID_LINE:
            super().sweep(path, radius, colour, weight, **kw)


def light(c):
    """Any dye becomes a tone of moonlight, with a breath of the old colour left in it."""
    r, g, b = c[:3]
    l = max(0.0, 0.30 * r + 0.55 * g + 0.15 * b) ** 1.15
    pale = mix("1d3357", "eef5ff", l)
    return (*[0.88 * p + 0.12 * q for p, q in zip(pale, (r, g, b))], 1.0)


def start(name, face, **colours):
    reset()
    for k, v in {"SKIN": "f2e6dc", "BLUSH": "e2cabf", "SKIN_DK": "a89a98", **colours}.items():
        setattr(W, k, v)
    W.FACE.update({"jaw": 1.0, "nose": 1.0, "cheek": 1.0, "chin": 1.0, "age": 0.0, "lips": 1.0, **face})
    return armature(name + "_rig", BONES), Shade(name, default_mat="cloth"), Shade(name + "_head", default_mat="cloth")


def sleeping_head(p):
    W.build_head(p)
    for s in (1, -1):
        ec = HC + Vector((s * 0.0395, -0.0895, 0.0035))
        look = rot(0, 0, s * 0.20)
        p.ball(ec, (0.0225, 0.0158, 0.0195), W.shade_hex(W.SKIN, 0.93), seg=16, rings=10, r=look, bone="head")
        pts = [ec + look @ Vector((u * 0.0205, -0.0158 + 0.0085 * u * u, -0.0070 + 0.0065 * u * u)) for u in (-1, -0.6, 0, 0.6, 1)]
        p.sweep([tuple(q) for q in pts], [0.0007, 0.0019, 0.0024, 0.0019, 0.0007], "3a2c2c", "head", seg=5, sub=2)


def sleeves(p):
    """Both arms from the left one: its hand is open, while the walker's right hand is closed round a lantern."""
    cut = Shade("sleeves", default_mat="cloth")
    W.build_sleeves(cut, gloves=False, notebook=False)
    names = {i: cut.groups[i] for i in range(len(cut.groups))}
    left = [f for f in cut.bm.faces if f.calc_center_median().x > 0]
    for s in (1, -1):
        new = {}
        for v in {v for f in left for v in f.verts}:
            new[v] = p.bm.verts.new((v.co.x * s, v.co.y, v.co.z))
            for g, k in v[cut.deform].items():
                new[v][p.deform][p._group(names[g] if s > 0 else names[g].replace(".L", ".R"))] = k
        for f in left:
            loops = list(f.loops)[::s]
            nf = p.bm.faces.new([new[l.vert] for l in loops])
            nf.smooth = f.smooth
            for a, b in zip(nf.loops, loops):
                a[p.col] = b[cut.col]
    cut.bm.free()


def reach(rig, side, hand, tip, palm):
    """Arm and forearm rotations that bring the open hand to a place, its fingers and palm turned as asked."""
    s = 1 if side == "L" else -1
    arm, fore = (rig.data.bones[f"{n}.{side}"].matrix_local for n in ("arm", "forearm"))
    at = [arm.inverted() @ fore, fore.inverted()]
    h0, t0, n0 = Vector((s * 0.263, -0.060, 0.750)), Vector((s * 0.245, -0.072, 0.665)), Vector((-s, 0, 0))
    hand, tip, palm = Vector(hand), Vector(tip), Vector(palm).normalized()

    def cost(v):
        m = arm @ Euler(v[:3]).to_matrix().to_4x4() @ at[0] @ Euler(v[3:]).to_matrix().to_4x4() @ at[1]
        elbow = m @ Vector((s * 0.235, 0.005, 1.05))
        return ((m @ h0 - hand).length_squared * 60 + (m @ t0 - tip).length_squared * 25 + (1 - (m.to_3x3() @ n0).dot(palm)) * 0.06
                + 0.004 * (v[4] ** 2 + v[5] ** 2) + 2 * max(0, 0.215 - s * elbow.x) ** 2 + 2 * max(0, elbow.z - 1.10) ** 2)

    best = None
    for x0 in (-0.9, -1.6):
        for y0 in (-0.8, 0.0, 0.8):
            v, step = [-0.3, y0, 0.0, x0, 0.0, 0.0], 0.4
            c = cost(v)
            while step > 0.002:
                moved = False
                for i in range(6):
                    for d in (step, -step):
                        u = v[:]
                        u[i] += d
                        k = cost(u)
                        if k < c:
                            v, c, moved = u, k, True
                if not moved:
                    step *= 0.6
            if best is None or c < best[0]:
                best = (c, v)
    print("SPIRIT reach", side, round(best[0], 4), [round(x, 2) for x in best[1]])
    return tuple(best[1][:3]), tuple(best[1][3:])


def offering(rig):
    """Arms held out to whoever reads, palms up."""
    return [reach(rig, n, (s * 0.330, -0.290, 1.060), (s * 0.385, -0.360, 1.085), (-s * 0.3, -0.2, 0.9)) for n, s in (("L", 1), ("R", -1))]


def hanging(p, profile, colour, seg=48, rows=20, fold=1.0, ragged=0.10, lean=0.20, arc=None):
    """Cloth along (z, rx, ry, cy) rows that drifts backwards and frays into tongues at the hem."""
    ang = [TAU * j / seg - math.pi for j in range(seg)] if arc is None else [arc * (2 * j / (seg - 1) - 1) + math.pi for j in range(seg)]
    top, low = profile[0][0], profile[-1][0]
    grid = []
    for i in range(rows):
        t = i / (rows - 1)
        z = top + (low - top) * t
        rx, ry, cy = W.at_z(profile, z)
        line = []
        for a in ang:
            q = W.ellipse(rx, ry, cy, a, z, fold * smooth(0.05, 0.9, t) * (0.020 * W.folds(a, 0.40) + 0.012 * math.sin(a * 5 + t * 4)), 2.1)
            q.y += lean * smooth(0.25, 1.0, t) ** 1.6
            q.x += 0.05 * math.sin(t * 4.2) * t * t
            q.z -= ragged * t * t * (0.5 + 0.5 * math.sin(a * 6 + 1.3 * math.sin(a * 2))) * 1.6
            line.append(q)
        grid.append(line)
    weight = lambda i, j, q: {"core": 1 - 0.85 * smooth(0.80, 0.25, q.z), "halo": 0.85 * smooth(0.80, 0.25, q.z) + 1e-3}
    p.grid(grid, lambda i, j, q: colour(ang[j], q), weight, closed=arc is None)
    return grid


def ribbons(p, spots, colour):
    """Loose strips of light that come away from the cloth."""
    for x, y, z, l, w, ph in spots:
        pts = [(x + 0.07 * math.sin(ph + 3.2 * t) * (0.3 + t), y + 0.10 * t + 0.05 * math.cos(ph + 2.5 * t) * t, z - l * t) for t in (0, 0.25, 0.5, 0.75, 1)]
        p.sweep(pts, [w * 0.3, w, w * 1.1, w * 0.7, 0.001], colour, "halo", seg=6, sub=3, flat=0.16)


def finish(rig, body, head, name, keep):
    """One mesh, light enough for ten of them: the face keeps more of its triangles than the cloth."""
    parts = []
    for p, k in ((body, keep[0]), (head, keep[1])):
        for f in p.bm.faces:
            f.material_index = MAT_INDEX["glow"]
            for loop in f.loops:
                loop[p.col] = light(loop[p.col])
        obj = p.build(parent=rig)
        bpy.ops.object.select_all(action="DESELECT")
        bpy.context.view_layer.objects.active = obj
        obj.select_set(True)
        mod = obj.modifiers.new("light", "DECIMATE")
        mod.ratio = k
        bpy.ops.object.modifier_move_to_index(modifier="light", index=0)
        bpy.ops.object.modifier_apply(modifier="light")
        parts.append(obj)
    for o in parts:
        o.select_set(True)
    bpy.context.view_layer.objects.active = parts[0]
    bpy.ops.object.join()
    parts[0].name = name
    print("SPIRIT", name, sum(len(f.vertices) - 2 for f in parts[0].data.polygons), "tris")


def clips(rig, name, left, right, bow, opened=None):
    """hover: a slow breath, the hem swaying behind. rise: the spirit lifts its face and opens its arms, heard at last."""
    (lu, lf), (ru, rf) = left, right
    hold = lambda pose, n, d=0.03: [(0, pose), (n // 2, (pose[0] - d, pose[1], pose[2])), (n, pose)]
    add = lambda a, b: tuple(x + y for x, y in zip(a, b))
    action(rig, "hover", 120, {
        "core": [(0, (0.02, 0, 0.015)), (60, (0.05, 0, -0.015)), (120, (0.02, 0, 0.015))],
        "halo": [(0, (0.05, 0, 0.07)), (30, (-0.05, 0, 0.02)), (60, (0.05, 0, -0.07)), (90, (-0.05, 0, -0.02)), (120, (0.05, 0, 0.07))],
        "spine": hold((0.05, 0, 0), 120),
        "head": [(0, (bow, 0, 0)), (40, (bow - 0.05, 0.10, 0.03)), (80, (bow + 0.02, -0.10, -0.03)), (120, (bow, 0, 0))],
        "arm.L": hold(lu, 120), "forearm.L": hold(lf, 120, 0.05), "arm.R": hold(ru, 120), "forearm.R": hold(rf, 120, 0.05),
    }, loc={"core": [(0, (0, 0, 0)), (60, (0, 0.045, 0)), (120, (0, 0, 0))]})
    (ou, of), (pu, pf) = opened or (left, right)
    wide = lambda pose, far: [(0, pose), (22, far), (42, far), (66, pose)]
    action(rig, "rise", 66, {
        "core": [(0, (0.02, 0, 0)), (24, (-0.05, 0, 0)), (66, (0.02, 0, 0))],
        "halo": [(0, (0.05, 0, 0)), (20, (0.22, 0, 0.05)), (44, (-0.06, 0, -0.05)), (66, (0.05, 0, 0))],
        "spine": [(0, (0.05, 0, 0)), (24, (-0.10, 0, 0)), (44, (-0.08, 0, 0)), (66, (0.05, 0, 0))],
        "head": [(0, (bow, 0, 0)), (24, (-0.22, 0, 0)), (44, (-0.18, 0, 0)), (66, (bow, 0, 0))],
        "arm.L": wide(lu, ou), "forearm.L": wide(lf, of), "arm.R": wide(ru, pu), "forearm.R": wide(rf, pf),
    }, loc={"core": [(0, (0, 0, 0)), (26, (0, 0.20, 0)), (44, (0, 0.18, 0)), (66, (0, 0, 0))]})
    export(name + ".glb", animations=True)
    compact(os.path.join(out_dir(), name + ".glb"))


def build_woman():
    rig, p, h = start("spirit_woman", dict(jaw=0.74, nose=0.82, cheek=1.05, chin=0.8, lips=1.2),
                      COAT="aeb4c4", COAT_DK="6f7690", COAT_HI="dfe4f0", HAIR="6d6a78", HAIR_HI="b9b8c6", SHIRT="e8ecf6", BRASS="dfe4f0")
    torso = W.TORSO
    W.TORSO = [(z, rx * k, ry * k, cy) for (z, rx, ry, cy), k in zip(torso, (0.94, 0.88, 0.86, 0.89, 0.91, 0.92, 0.93, 0.94, 0.94))]
    cloth = lambda a, q: shade(mix(W.COAT_DK, W.COAT_HI, 0.55 + 0.45 * W.folds(a, 0.45)), 1.0)
    hanging(p, [(1.01, 0.136, 0.102, 0.004), (0.92, 0.165, 0.132, 0.008), (0.75, 0.205, 0.178, 0.020), (0.50, 0.250, 0.225, 0.030), (0.25, 0.265, 0.240, 0.040), (0.02, 0.230, 0.200, 0.050)], cloth, fold=1.5)
    bodice(p, lambda a, q: shade(mix(W.COAT, W.COAT_HI, 0.3 + 0.5 * smooth(1.15, 1.34, q.z)), 1 - 0.35 * gauss(abs(a), 0.55, 0.05) * smooth(1.25, 1.1, q.z)))
    strip(p, -math.pi, math.pi, 0.985, 1.020, 0.004, W.COAT_DK, nu=44, nv=3, round_=0.007)
    for k in range(6):       # a row of small pleats down the front
        strip(p, -0.20 + 0.066 * k, -0.155 + 0.066 * k, 1.03, 1.35, 0.002, W.SHIRT, nu=2, nv=6, round_=0.004)
    ca = [TAU * j / 30 for j in range(30)]
    p.grid([[W.ellipse(0.060 + o, 0.060 + o, 0.014, a, z) for a in ca] for z, o in ((1.362, 0.014), (1.390, 0.004), (1.428, 0.003), (1.436, 0.009), (1.420, -0.002))], W.SHIRT, {"spine": 0.7, "head": 0.3})
    sleeves(p)
    sleeping_head(h)
    # hair parted in the middle, drawn back over the ears
    ha = [TAU * j / 48 for j in range(48)]
    side = lambda a: abs((a + math.pi) % TAU - math.pi)
    line = lambda a: 0.56 - 0.50 * smooth(0.55, 1.25, side(a)) - 0.62 * smooth(1.45, 2.1, side(a))
    h.grid([[head_point(a, line(a) + (1.5 - line(a)) * i / 8, 0.004 + 0.016 * smooth(0, 1.2, i) + 0.003 * math.sin(i * 2.6 + 3 * abs(math.sin(a)))) for a in ha] for i in range(9)],
           lambda i, j, q: mix(W.HAIR, W.HAIR_HI, 0.45 + 0.5 * math.sin(i * 2.6 + 3 * abs(math.sin(ha[j])))), "head", cap1=True)
    strand = lambda t, a, q: mix(W.HAIR, W.HAIR_HI, 0.4 + 0.45 * math.sin(a * 3 + t * 3))
    for s in (1, -1):
        for k in range(3):
            lock(h, [head_point(s * (0.62 + 0.2 * k), 0.66 - 0.10 * k, 0.006), head_point(s * (1.15 + 0.1 * k), 0.12 - 0.14 * k, 0.022), head_point(s * (1.9 + 0.1 * k), -0.18 - 0.12 * k, 0.020), head_point(s * 2.8, -0.40, 0.016)], 0.020, strand, flat=0.5)
    # the veil: from the crown over the shoulders, and away behind her
    rows, n = 22, 31
    veil = []
    for i in range(rows):
        t = i / (rows - 1)
        row = []
        for j in range(n):
            u = 2 * j / (n - 1) - 1
            a = math.pi + u * (1.95 - 0.35 * smooth(0.25, 0.6, t))       # angle round the head, open in front
            if t < 0.28:
                e = 1.45 - 1.75 * (t / 0.28) * (0.72 + 0.28 * abs(u) ** 2)
                q = head_point(a, e, 0.034 + 0.010 * math.sin(a * 7) * t)
            else:
                k = (t - 0.28) / 0.72
                top = head_point(a, 1.45 - 1.75 * (0.72 + 0.28 * abs(u) ** 2), 0.034 + 0.003 * math.sin(a * 7))
                z = top.z - 1.02 * k
                wide = smooth(0, 0.22, k)
                q = Vector((math.sin(a) * (0.118 + 0.135 * wide + 0.03 * k), 0.012 - math.cos(a) * (0.128 + 0.060 * wide + 0.05 * k), z))
                q.y += 0.30 * k ** 2
                q += Vector((math.sin(a), -math.cos(a), 0)) * 0.018 * math.sin(a * 8 + k * 2) * wide
                q.z -= 0.12 * k * k * (0.5 + 0.5 * math.sin(u * 11))
                q = top.lerp(q, smooth(0, 0.14, k))
            row.append(q)
        veil.append(row)
    w_veil = lambda i, j, q: {"head": 1 - smooth(1.48, 1.34, q.z), "spine": smooth(1.48, 1.34, q.z) * (1 - 0.8 * smooth(1.15, 0.6, q.z)) + 1e-3, "halo": 0.8 * smooth(1.15, 0.6, q.z)}
    c_veil = lambda i, j, q: shade(mix("8d97b4", "f4f7ff", 0.55 + 0.45 * math.sin(j * 1.25)), 1.1 if j in (0, n - 1) or i == 0 else 0.92)
    p.grid(veil, c_veil, w_veil, closed=False, flip=False)
    ribbons(p, [(-0.16, 0.10, 0.62, 0.62, 0.030, 0.0), (0.18, 0.12, 0.56, 0.60, 0.026, 2.0), (0.02, 0.24, 0.60, 0.72, 0.030, 4.0)], "c9d4ee")
    W.TORSO = torso
    finish(rig, p, h, "spirit_woman", (0.19, 0.27))
    clips(rig, "spirit_woman", *(reach(rig, n, (s * 0.030, -0.215, 1.130), (s * 0.010, -0.235, 1.215), (-s, 0.0, 0.0)) for n, s in (("L", 1), ("R", -1))), 0.16, offering(rig))


def build_man():
    rig, p, h = start("spirit_man", dict(jaw=1.12, nose=1.15, cheek=1.0, age=0.8, lips=0.8),
                      COAT="7f879c", COAT_DK="474e66", COAT_HI="b4bccf", HAIR="a9adba", HAIR_HI="eef1f8", SHIRT="f2f5fb", BRASS="eef1f8", PANTS="5d6479", BOOT="3c4258", BOOT_DK="2c3146", SOLE="2c3146", VEST="a4abbd", TIE="434a60")
    cloth = lambda a, q: shade(mix(W.COAT_DK, W.COAT_HI, 0.55 + 0.45 * W.folds(a, 0.45) - 0.5 * gauss(a, 0, 0.07)), 1.0)
    hanging(p, [(1.01, 0.150, 0.114, 0.004), (0.92, 0.168, 0.132, 0.006), (0.75, 0.190, 0.160, 0.012), (0.56, 0.224, 0.196, 0.020), (0.40, 0.236, 0.208, 0.026)], cloth, rows=14, fold=1.1, ragged=0.05, lean=0.05)
    W.build_legs(p)
    bodice(p, lambda a, q: shade(mix(W.COAT_DK, W.COAT_HI, 0.45 + 0.4 * smooth(1.15, 1.34, q.z)), 1 - 0.35 * gauss(abs(q.x), 0.18, 0.035) * smooth(1.27, 1.16, q.z)))
    strip(p, lambda t: -0.10 - 0.36 * t, lambda t: 0.10 + 0.36 * t, 0.985, 1.375, 0.002, lambda i, j, q: mix(W.VEST, W.SHIRT, smooth(1.22, 1.23, q.z)), nu=12, nv=20, round_=0.004)
    strip(p, lambda t: -0.05 - 0.05 * t, lambda t: 0.05 + 0.05 * t, 1.19, 1.35, 0.009, W.TIE, nu=4, nv=6)
    for k in range(4):
        p.ball(chest(0.0, 1.03 + 0.045 * k, 0.010), 0.008, W.SHIRT, seg=8, rings=5, bone="spine")
    for s in (1, -1):        # broad lapels
        edge = lambda t, s=s: s * (0.10 + 0.38 * t)
        wide = lambda t: 0.10 + 0.34 * smooth(0.0, 0.62, t) - 0.16 * smooth(0.64, 0.70, t) * (1 - smooth(0.74, 0.9, t))
        strip(p, (lambda t, e=edge: e(t) - 0.02) if s > 0 else (lambda t, e=edge: e(t) - wide(t)), (lambda t, e=edge: e(t) + wide(t)) if s > 0 else (lambda t, e=edge: e(t) + 0.02),
              1.02, 1.360, 0.008, lambda i, j, q: mix(W.COAT_DK, W.COAT_HI, 0.2 + 0.8 * (0 < j < 6)), nu=6, nv=18, round_=0.008)
    collar(p, lambda i, j, q: mix(W.COAT_DK, W.COAT_HI, (0.5, 0.8, 1.0, 0.4, 0.1)[i]), wide=1.2, gap=0.46)
    sleeves(p)
    sleeping_head(h)
    strand = lambda t, a, q: mix(W.HAIR, W.HAIR_HI, 0.45 + 0.5 * math.sin(a * 2 + t * 5))
    ang = [TAU * j / 46 for j in range(46)]
    side = lambda a: abs((a + math.pi) % TAU - math.pi)
    line = lambda a: 0.50 - 0.62 * smooth(1.00, 1.45, side(a)) - 0.45 * smooth(1.75, 2.3, side(a))
    h.grid([[head_point(a, line(a) + (1.45 - line(a)) * i / 7, 0.004 + (0.013 + 0.005 * math.sin(a * 17 + i)) * smooth(0, 1.2, i)) for a in ang] for i in range(8)],
           lambda i, j, q: mix(W.HAIR, W.HAIR_HI, 0.5 + 0.5 * math.sin(ang[j] * 17 + i)), "head", cap1=True)
    for k, (a0, a1) in enumerate(((0.45, -0.10), (0.48, -0.42), (0.52, -0.75), (0.55, 0.85))):      # combed over from a side parting
        lock(h, [head_point(a0, 0.72, 0.012), head_point((a0 + a1) / 2, 0.66 - 0.04 * k, 0.028), head_point(a1, 0.44 - 0.05 * k, 0.012)], 0.020, strand)
    for s in (1, -1):        # side whiskers, a full moustache, heavy brows
        for k in range(4):
            a = s * (1.02 + 0.13 * k)
            lock(h, [head_point(a, 0.06, 0.006), head_point(a, -0.26, 0.012), head_point(a - s * 0.05, -0.56 + 0.05 * k, 0.008)], 0.013, strand)
        for k in range(3):
            lock(h, [head_point(s * 0.03, -0.36 - 0.02 * k, 0.010), head_point(s * 0.24, -0.42 - 0.03 * k, 0.016), head_point(s * (0.46 + 0.03 * k), -0.57 - 0.03 * k, 0.009)], 0.0105, strand, flat=0.8)
        lock(h, [head_point(s * 0.15, 0.235, 0.005), head_point(s * 0.38, 0.285, 0.011), head_point(s * 0.66, 0.23, 0.004)], 0.0085, strand)
    ribbons(p, [(-0.14, 0.10, 0.60, 0.60, 0.028, 0.6), (0.16, 0.10, 0.52, 0.62, 0.026, 2.6), (0.00, 0.18, 0.62, 0.74, 0.030, 4.6)], "b6c2dd")
    finish(rig, p, h, "spirit_man", (0.17, 0.25))
    clips(rig, "spirit_man", ((-0.06, 0, 0.05), (-0.22, 0, 0)), reach(rig, "R", (0.000, -0.190, 1.195), (0.085, -0.185, 1.225), (0, 1, 0)), 0.24, offering(rig))


def build_shade():
    rig, p, h = start("spirit", dict(jaw=0.9, nose=0.95, lips=1.0), COAT="98a0b6", COAT_DK="565e78", COAT_HI="d3daea", SKIN="bcb7be", BLUSH="b0a6ac", SKIN_DK="777482")
    cloth = lambda a, q: mix(W.COAT_DK, W.COAT_HI, 0.55 + 0.45 * W.folds(a, 0.45) + 0.2 * smooth(1.2, 1.4, q.z))
    cloak = [(1.425, 0.090, 0.084, 0.014), (1.385, 0.135, 0.100, 0.012), (1.330, 0.200, 0.128, 0.008), (1.230, 0.226, 0.150, 0.006), (1.000, 0.226, 0.168, 0.010),
             (0.750, 0.246, 0.200, 0.020), (0.450, 0.276, 0.236, 0.034), (0.020, 0.225, 0.200, 0.060)]
    hanging(p, cloak, cloth, rows=26, fold=1.5, ragged=0.12, lean=0.24)
    for s in (1, -1):        # wide sleeves, the hands hidden in each other
        p.sweep([(s * 0.185, 0.0, 1.300), (s * 0.232, -0.030, 1.170), (s * 0.220, -0.110, 1.060), (s * 0.110, -0.205, 1.020), (s * 0.012, -0.226, 1.015)], [0.040, 0.066, 0.074, 0.076, 0.082],
                lambda t, a, q: mix(W.COAT_DK, W.COAT_HI, 0.5 + 0.35 * math.sin(a * 3 + t * 9) - 0.5 * smooth(0.94, 1.0, t)), "spine", seg=16, sub=5, wave=lambda t, a: 0.07 * math.sin(a * 3 + t * 12) * t)
    sleeping_head(h)
    # the hood: a deep opening round the face, drawn to a soft point behind
    ring = [TAU * j / 40 for j in range(40)]
    prof = [(-0.118, 0.100, 0.145, 0.000), (-0.138, 0.112, 0.160, 0.004), (-0.128, 0.126, 0.172, 0.006), (-0.070, 0.136, 0.178, 0.006), (0.000, 0.140, 0.176, 0.004), (0.070, 0.128, 0.160, -0.004),
            (0.125, 0.098, 0.126, -0.020), (0.165, 0.055, 0.075, -0.050), (0.185, 0.012, 0.020, -0.080)]
    def hood(i, b):
        y, rx, rz, dz = prof[i]
        up = math.cos(b)
        q = HC + Vector((math.sin(b) * rx, y + 0.010 - 0.020 * max(0, up) * (i < 3), up * rz + dz))
        if up < 0:           # the lower edge falls to the collar
            q.z = HC.z + dz + up * rz * 1.06
            q.x *= 1 + 0.10 * -up
        return q + Vector((math.sin(b), 0, up)) * 0.005 * math.sin(b * 7 + i * 0.8)
    h.grid([[hood(i, b) for b in ring] for i in range(len(prof))], lambda i, j, q: shade(mix(W.COAT_DK, W.COAT_HI, 0.55 + 0.35 * math.sin(ring[j] * 7 + i * 0.8)), 1.15 if i < 2 else 1.0),
           lambda i, j, q: {"head": 1 - 0.6 * smooth(1.46, 1.38, q.z), "spine": 0.6 * smooth(1.46, 1.38, q.z) + 1e-3}, cap1=True)
    h.grid([[HC + (hood(i, b) - HC) * 0.94 for b in ring] for i in range(5)], lambda i, j, q: mix(W.COAT_HI, "20273a", smooth(0, 2.5, i)), "head", flip=None)
    ribbons(p, [(-0.18, 0.12, 0.60, 0.64, 0.032, 0.3), (0.20, 0.12, 0.54, 0.62, 0.028, 2.3), (0.02, 0.26, 0.58, 0.74, 0.032, 4.3)], "b6c2dd")
    finish(rig, p, h, "spirit", (0.36, 0.28))
    still = ((0, 0, 0), (0, 0, 0))
    clips(rig, "spirit", still, still, 0.20)


if __name__ == "__main__":
    wanted = [a for a in sys.argv[sys.argv.index("--") + 2:]] if "--" in sys.argv else []
    for name, build in (("woman", build_woman), ("man", build_man), ("shade", build_shade)):
        if not wanted or name in wanted:
            build()
