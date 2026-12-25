"""Builds the six beach-volley athletes of Spike Sands: one shared 18-bone armature, six skinned low-poly bodies
(Athlete_Kai, _Noa, _Rina, _Teo, _Lulu, _Marlo) and 17 animations, exported to models/players.glb.

Every body has two materials: 'Skin' (colours baked into the vertices) and 'Kit' (the tank top and shorts in white,
so the game tints them with the team colour). Game coordinates: x right, y up, z towards the camera; athletes look towards -z.
Clips are in place at 30 fps (the game moves the root on the sand). For every clip that touches the ball the script
evaluates the pose at the contact frame and stores where the ball is met (height, forward and side offsets from the feet)
in the rig's `contacts` extra, so the game can place the athlete and start the clip exactly in time with the physics."""
import sys, os, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from common import *
from mathutils import Euler

reset()
V = Vector
SKIN_M = mat('Skin', '#ffffff', 0.8)
KIT_M = mat('Kit', '#ffffff', 0.7)
col = hexrgb
flat = lambda h: (lambda p: col(h))
def shade(h_bottom, h_top, y0, y1):
    cb, ct = col(h_bottom), col(h_top)
    def f(p):
        t = max(0.0, min(1.0, (p.y - y0) / (y1 - y0))); return tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(4))
    return f
KIT_SHADE = shade('#c8c8c8', '#ffffff', 0.7, 1.5)          # the kit stays near-white: the material colour is the team colour

# ------------------------------------------------------------------ skeleton (game coordinates: head, tail, parent); about 1.86 m tall
BONES = {
    'root': ((0, 0, 0), (0, 0.1, 0), None),
    'hips': ((0, 0.98, 0), (0, 1.1, 0), 'root'),
    'spine': ((0, 1.1, 0), (0, 1.32, 0), 'hips'),
    'chest': ((0, 1.32, 0), (0, 1.52, 0), 'spine'),
    'neck': ((0, 1.52, 0), (0, 1.62, 0), 'chest'),
    'head': ((0, 1.62, 0), (0, 1.86, 0), 'neck'),
}
for side, sx in (('L', -1), ('R', 1)):
    BONES[f'arm_u_{side}'] = ((sx * 0.21, 1.48, 0), (sx * 0.24, 1.18, 0), 'chest')
    BONES[f'arm_l_{side}'] = ((sx * 0.24, 1.18, 0), (sx * 0.25, 0.92, 0), f'arm_u_{side}')
    BONES[f'hand_{side}'] = ((sx * 0.25, 0.92, 0), (sx * 0.25, 0.82, 0), f'arm_l_{side}')
    BONES[f'leg_u_{side}'] = ((sx * 0.11, 0.96, 0), (sx * 0.11, 0.52, 0), 'hips')
    BONES[f'leg_l_{side}'] = ((sx * 0.11, 0.52, 0), (sx * 0.11, 0.08, 0), f'leg_u_{side}')
    BONES[f'foot_{side}'] = ((sx * 0.11, 0.08, 0), (sx * 0.11, 0.0, -0.16), f'leg_l_{side}')
GROUPS = list(BONES.keys())

def gcoord(co): return V((co.x, co.z, -co.y))
def lerp_rows(rows, y):
    """Interpolates a table of rows [y, a, b, ...] sorted by y."""
    if y <= rows[0][0]: return rows[0][1:]
    for p, q in zip(rows, rows[1:]):
        if y <= q[0]:
            t = (y - p[0]) / (q[0] - p[0]); t = t * t * (3 - 2 * t) * 0.4 + t * 0.6
            return tuple(p[i] + (q[i] - p[i]) * t for i in range(1, len(p)))
    return rows[-1][1:]
def chain(*stops):
    """Smooth skin weights along the height: stops = (y, bone) from low to high; each joint blends over `w` metres."""
    def f(p):
        y = p.y
        for (y0, b0), (y1, b1) in zip(stops, stops[1:]):
            if y <= y0: return {b0: 1.0}
            if y < y1:
                t = (y - y0) / (y1 - y0); t = t * t * (3 - 2 * t); return {b0: 1 - t, b1: t}
        return {stops[-1][1]: 1.0}
    return f
rigid = lambda b: (lambda p: {b: 1.0})

class MB:
    """One body: a single bmesh of lofted shells. wf(point) gives the bone weights, cf(point) the colour of a face corner, slot 0 = skin (and trims), 1 = kit."""
    def __init__(s, name):
        s.name = name; s.bm = bmesh.new(); s.dl = s.bm.verts.layers.deform.verify(); s.cl = color_layer(s.bm)
    def grid(s, rows, wf, cf, kit=False, cap=(False, False), face_color=False, closed=True):
        """rows: rings of game-space points, all of the same length. Neighbouring rings are joined; cap closes the first / last ring."""
        W = lambda p: {GROUPS.index(b): w for b, w in (wf(p) if callable(wf) else {wf: 1.0}).items() if w > 0.001}
        vr = []
        for row in rows:
            r = []
            for p in row:
                v = s.bm.verts.new(G(*p))
                for i, w in W(V(p)).items(): v[s.dl][i] = w
                r.append(v)
            vr.append(r)
        fs = []; n = len(rows[0])
        for a, b in zip(vr, vr[1:]):
            for i in range(n if closed else n - 1):
                j = (i + 1) % n; fs.append(s.bm.faces.new((a[i], a[j], b[j], b[i])))
        for flag, r, order in ((cap[0], vr[0], -1), (cap[1], vr[-1], 1)):
            if not flag: continue
            c = sum((v.co for v in r), V((0, 0, 0))) / n; cv = s.bm.verts.new(c)
            for i, w in W(gcoord(c)).items(): cv[s.dl][i] = w
            for i in range(n):
                q = (r[i], r[(i + 1) % n], cv); fs.append(s.bm.faces.new(q if order > 0 else q[::-1]))
        for f in fs:
            f.material_index = 1 if kit else 0; fc = cf(gcoord(f.calc_center_median())) if face_color else None
            for l in f.loops: l[s.cl] = fc or cf(gcoord(l.vert.co))
        return fs
    def tube(s, rows, wf, cf, seg=12, kit=False, cap=(True, True), axis='y', power=2.0, face_color=False, grow=0.0):
        """rows along y: (y, cx, cz, rx, r_front, r_back); along z: (z, cx, cy, rx, r_up, r_down). power > 2 makes a squarer section."""
        out = []
        for h, cx, co, rx, ra, rb in rows:
            ring = []
            for i in range(seg):
                a = math.tau * i / seg; c, d = math.cos(a), math.sin(a); e = 2 / power
                u = math.copysign(abs(c) ** e, c) * (rx + grow); w = math.copysign(abs(d) ** e, d); w *= (ra if d > 0 else rb) + grow
                ring.append((cx + u, h, co - w) if axis == 'y' else (cx + u, co + w, h))
            out.append(ring)
        return s.grid(out, wf, cf, kit, cap, face_color)
    def blob(s, c, r, bone, cf, seg=(10, 6), kit=False, tilt=0.0):
        """An ellipsoid; tilt turns it round the z axis (eyebrows, leaves of hair)."""
        rows = []
        for j in range(1, seg[1]):
            t = math.pi * j / seg[1]; y, k = -math.cos(t), math.sin(t); ring = []
            for i in range(seg[0]):
                a = math.tau * i / seg[0]; x0, y0, z0 = math.cos(a) * k * r[0], y * r[1], -math.sin(a) * k * r[2]
                ring.append((c[0] + x0 * math.cos(tilt) - y0 * math.sin(tilt), c[1] + x0 * math.sin(tilt) + y0 * math.cos(tilt), c[2] + z0))
            rows.append(ring)
        return s.grid(rows, bone, cf, kit, (True, True))
    def limb(s, p0, p1, r0, r1, bone, cf, seg=6, kit=False):
        """A rounded stick between two points (fingers, ponytails)."""
        a, b = V(p0), V(p1); d = b - a; q = d.to_track_quat('Z', 'Y'); rows = []
        for t, k in ((-0.02, 0.45), (0.06, 0.9), (0.5, 1.0), (0.92, 0.92), (1.02, 0.45)):
            r = (r0 + (r1 - r0) * max(0, min(1, t))) * k
            rows.append([tuple(a + d * t + q @ V((math.cos(math.tau * i / seg) * r, math.sin(math.tau * i / seg) * r, 0))) for i in range(seg)])
        return s.grid(rows, bone, cf, kit, (True, True))
    def finish(s, extras):
        bmesh.ops.recalc_face_normals(s.bm, faces=s.bm.faces)
        o = make(s.name, s.bm, SKIN_M, (0, 0, 0), extras=extras, smooth=True)
        o.data.materials.append(KIT_M)
        return o

# ------------------------------------------------------------------ the six athletes (original characters)
ATHLETES = [
    # name, skin, hair, hair style, build (width), cut (m / w), eyes, accent (caps, visors, wristbands)
    ('Kai', '#c98b5e', '#2a1a12', 'short', 1.0, 'm', '#4a2c18', '#ffffff'),
    ('Noa', '#f0c8a0', '#f0c860', 'bun', 0.92, 'w', '#2f7ab8', '#ffffff'),
    ('Rina', '#9a6644', '#2b1a12', 'curly', 0.95, 'w', '#3a2214', '#ffd23c'),
    ('Teo', '#eabf98', '#6a4224', 'cap', 1.1, 'm', '#3f7a52', '#e23c3c'),
    ('Lulu', '#ffd9b8', '#d9562f', 'pony', 0.9, 'w', '#3f8a4a', '#7be0d0'),
    ('Marlo', '#74492f', '#17100c', 'visor', 1.12, 'm', '#24160e', '#f7f7f7'),
]
# body profiles, bottom to top: y, half width, depth in front, depth behind
TORSO = {
    'm': [(0.84, 0.12, 0.085, 0.10), (0.92, 0.158, 0.10, 0.122), (1.0, 0.155, 0.10, 0.108), (1.1, 0.14, 0.096, 0.092), (1.2, 0.153, 0.104, 0.098), (1.3, 0.176, 0.118, 0.112),
          (1.39, 0.193, 0.126, 0.118), (1.44, 0.198, 0.112, 0.11), (1.485, 0.188, 0.088, 0.092), (1.515, 0.150, 0.07, 0.078), (1.545, 0.098, 0.058, 0.066), (1.57, 0.06, 0.05, 0.056)],
    'w': [(0.84, 0.125, 0.085, 0.105), (0.92, 0.172, 0.10, 0.13), (1.0, 0.158, 0.096, 0.112), (1.1, 0.126, 0.086, 0.084), (1.2, 0.134, 0.09, 0.088), (1.3, 0.156, 0.118, 0.10),
          (1.37, 0.170, 0.134, 0.106), (1.44, 0.178, 0.104, 0.10), (1.485, 0.172, 0.08, 0.084), (1.515, 0.136, 0.064, 0.07), (1.545, 0.084, 0.052, 0.058), (1.57, 0.05, 0.044, 0.05)],
}
LEG = [(0.07, 0.034, 0.036, 0.040), (0.12, 0.034, 0.034, 0.037), (0.2, 0.040, 0.037, 0.046), (0.3, 0.052, 0.043, 0.065), (0.38, 0.056, 0.046, 0.069), (0.46, 0.050, 0.050, 0.052),
       (0.52, 0.055, 0.062, 0.049), (0.58, 0.058, 0.063, 0.055), (0.68, 0.071, 0.075, 0.068), (0.8, 0.083, 0.086, 0.084), (0.9, 0.088, 0.088, 0.096), (0.97, 0.08, 0.08, 0.09)]
ARM = [(0.915, 0.0205, 0.026, 0.026), (0.96, 0.026, 0.028, 0.028), (1.04, 0.036, 0.037, 0.037), (1.11, 0.043, 0.043, 0.041), (1.17, 0.040, 0.040, 0.042), (1.24, 0.043, 0.049, 0.047),
       (1.32, 0.049, 0.056, 0.053), (1.4, 0.056, 0.062, 0.062), (1.45, 0.060, 0.065, 0.065), (1.485, 0.054, 0.058, 0.058), (1.508, 0.036, 0.040, 0.040), (1.516, 0.014, 0.016, 0.016)]
HEAD = [(1.6, 0.022, 0.082, -0.03), (1.615, 0.046, 0.094, 0.0), (1.645, 0.069, 0.1, 0.045), (1.68, 0.085, 0.103, 0.08), (1.72, 0.096, 0.107, 0.106), (1.76, 0.102, 0.11, 0.121),
        (1.8, 0.102, 0.108, 0.124), (1.84, 0.092, 0.096, 0.111), (1.868, 0.072, 0.075, 0.088), (1.885, 0.049, 0.051, 0.061), (1.895, 0.025, 0.026, 0.032), (1.899, 0.003, 0.003, 0.004)]
def head_pt(y, a, grow=0.0):
    rx, rf, rb = lerp_rows(HEAD, y); c, d = math.cos(a), math.sin(a)
    mid = (rf - rb) / 2; r = (rf + rb) / 2                                    # the chin rows sit entirely in front of the neck
    return (c * (rx + grow), y, -(mid + d * (r + grow)))

def athlete(name, skin, hair, style, b, cut, eyes, accent):
    m = MB('Athlete_' + name); H = col(hair); A = col(accent); WHITE = (1, 1, 1, 1)
    sk = col(skin); mul = lambda c, k: (c[0] * k, c[1] * k, c[2] * k, 1)
    warm = lambda c, k: (min(1, c[0] * (1 + 0.10 * k)), c[1] * (1 - 0.16 * k), c[2] * (1 - 0.22 * k), 1)
    S = lambda p: mul(sk, 0.80 + 0.20 * max(0, min(1, (p.y - 0.1) / 1.2)))         # a touch of baked shade towards the feet
    def leg_skin(p): return warm(S(p), 1.0) if 0.49 < p.y < 0.56 and p.z < 0 else S(p)
    def kit_c(p):                                                              # kit in near-white: darker side panels, a soft fold shade towards the hem
        k = 0.86 + 0.14 * max(0, min(1, (p.y - 0.7) / 0.7)); return (k, k, k, 1)
    def panel(p): return mul(kit_c(p), 0.62) if abs(math.cos(math.atan2(p.z * 1.5, p.x))) > 0.93 and p.y < 1.43 else kit_c(p)
    torso_w = chain((1.02, 'hips'), (1.16, 'spine'), (1.26, 'spine'), (1.38, 'chest'))
    body = lambda y: lerp_rows(TORSO[cut], y)
    def trunk(y0, y1, n, grow):
        rows = []
        for i in range(n + 1):
            y = y0 + (y1 - y0) * i / n; rx, rf, rb = body(y); rows.append((y, 0, 0, rx * b, rf * (0.5 + b / 2), rb * (0.5 + b / 2)))
        return rows
    # ---- trunk (skin) and neck
    m.tube(trunk(1.0, 1.57, 12, 0), torso_w, S, 18, cap=(False, False), power=2.25)
    nk = 0.052 if cut == 'm' else 0.042
    m.tube([(1.49, 0, 0.012, nk * 1.7, nk * 1.25, nk * 1.3), (1.54, 0, 0.008, nk * 1.15, nk * 1.05, nk * 1.15), (1.6, 0, -0.002, nk, nk, nk * 1.05), (1.68, 0, -0.004, nk, nk, nk)],
           chain((1.5, 'chest'), (1.56, 'neck'), (1.6, 'neck'), (1.66, 'head')), S, 12, cap=(False, False))
    # ---- top: a tank for the men, a sports top for the women, with white trims
    y0 = 0.965 if cut == 'm' else 1.225; hem = 0.018 if cut == 'm' else 0.006; NECK = 1.532
    rows = trunk(y0, NECK, 14 if cut == 'm' else 10, 0); m.tube([(r[0], 0, 0, r[3] + hem * (1 - i / len(rows)), r[4] + hem * (1 - i / len(rows)), r[5] + hem * (1 - i / len(rows))) for i, r in enumerate(rows)],
           torso_w, panel, 24, kit=True, cap=(False, False), power=2.25, face_color=True, grow=0.008)
    for yy, g0 in ((NECK - 0.004, 0.011), (y0 + 0.012, 0.011 + hem)): m.tube(trunk(yy - 0.007, yy + 0.009, 1, 0), torso_w, lambda p: WHITE, 24, cap=(False, False), power=2.25, grow=g0)
    # ---- shorts: a waistband over the hips and two legs
    hipw = chain((0.9, 'hips'), (1.1, 'hips'), (1.2, 'spine'))
    m.tube(trunk(0.85, 1.03, 4, 0), hipw, kit_c, 20, kit=True, cap=(True, False), power=2.2, grow=0.014)
    if cut == 'w': m.tube(trunk(1.005, 1.035, 1, 0), hipw, lambda p: WHITE, 20, cap=(False, False), power=2.2, grow=0.018)
    end = 0.64 if cut == 'm' else 0.8; loose = 0.026 if cut == 'm' else 0.008
    for side, sx in (('L', -1), ('R', 1)):
        lw = chain((0.49, f'leg_l_{side}'), (0.57, f'leg_u_{side}'), (0.88, f'leg_u_{side}'), (1.0, 'hips'))
        cx = sx * 0.105; thick = 0.5 + b / 2
        def rows_leg(a0, a1, n, g0=0.0, g1=0.0):
            out = []
            for i in range(n + 1):
                t = i / n; y = a0 + (a1 - a0) * t; rx, rf, rb = lerp_rows(LEG, y); g = g0 + (g1 - g0) * t; out.append((y, cx, 0.004, rx * thick + g, rf * thick + g, rb * thick + g))
            return out
        m.tube(rows_leg(0.07, 0.95, 20), lw, leg_skin, 14, cap=(True, False))
        m.tube(rows_leg(end, 0.96, 6, loose, 0.012), lw, lambda p: mul(kit_c(p), 0.62) if abs(p.x) > 0.105 + 0.05 * b else kit_c(p), 16, kit=True, cap=(False, True), face_color=True)
        m.tube(rows_leg(end - 0.004, end + 0.014, 1, loose + 0.003, loose + 0.003), lw, lambda p: WHITE, 16, cap=(False, False))
        # bare foot with a hint of toes
        fw = rigid(f'foot_{side}'); fx = sx * 0.112
        m.tube([(0.062, fx, 0.034, 0.016, 0.016, 0.016), (0.05, fx, 0.036, 0.031, 0.034, 0.03), (0.02, fx, 0.044, 0.036, 0.05, 0.038), (-0.02, fx, 0.044, 0.036, 0.042, 0.04), (-0.07, fx + sx * 0.003, 0.034, 0.042, 0.028, 0.032), (-0.115, fx + sx * 0.005, 0.024, 0.047, 0.02, 0.022)][::-1],
               fw, S, 10, axis='z')
        for q in range(5): m.blob((fx - sx * (0.034 - q * 0.0175), 0.02 - q * 0.001, -0.13 + q * q * 0.0022), (0.0125 - q * 0.0012, 0.013, 0.022 - q * 0.002), f'foot_{side}', S, (6, 4))
        # ---- arm, wrist and a real hand (palm, four fingers, thumb)
        aw = chain((0.905, f'hand_{side}'), (0.945, f'arm_l_{side}'), (1.13, f'arm_l_{side}'), (1.23, f'arm_u_{side}'), (1.45, f'arm_u_{side}'), (1.56, 'chest'))
        ab = (0.35 + 0.65 * b) * (1.0 if cut == 'm' else 0.88); rows = []
        for y, rx, rf, rb in ARM: rows.append((y, sx * (0.25 - 0.044 * max(0, (y - 1.18) / 0.3) if y > 1.18 else 0.25 - 0.01 * (y - 0.92) / 0.26), 0, rx * ab, rf * ab, rb * ab))
        m.tube(rows, aw, S, 12)
        hx = sx * 0.25; palm = lambda p: warm(S(p), 0.5) if p.x * sx < 0.25 else S(p)
        m.tube([(0.835, hx, -0.002, 0.012, 0.036, 0.034), (0.85, hx, -0.002, 0.0155, 0.042, 0.038), (0.88, hx, -0.001, 0.0175, 0.04, 0.035), (0.905, hx, 0, 0.019, 0.029, 0.028), (0.92, hx, 0, 0.0195, 0.025, 0.025)], f'hand_{side}', palm, 10)
        for q in range(4):
            z = -0.030 + q * 0.0195; ln = (0.062, 0.071, 0.066, 0.052)[q]; m.limb((hx, 0.845, z), (hx - sx * 0.008, 0.845 - ln, z * 1.12), 0.0105, 0.0085, f'hand_{side}', S, 6)
        m.limb((hx - sx * 0.004, 0.885, -0.030), (hx - sx * 0.012, 0.835, -0.066), 0.0125, 0.009, f'hand_{side}', S, 6)
        if style in ('short', 'cap', 'visor', 'pony') and side == 'R' or style == 'curly': m.tube([(y, hx, 0, 0.034 * ab, 0.037 * ab, 0.037 * ab) for y in (0.935, 0.975)], f'arm_l_{side}', lambda p: A, 12, cap=(False, False))
    # ---- head
    rh = 'head'; SEG = 20
    face = lambda p: warm(sk, 0.9) if abs(abs(p.x) - 0.058) < 0.022 and 1.695 < p.y < 1.73 and p.z < -0.05 else (mul(sk, 0.86) if p.y < 1.625 else sk)
    ys = [1.6, 1.612, 1.63, 1.655, 1.685, 1.71, 1.735, 1.76, 1.785, 1.81, 1.84, 1.865, 1.885, 1.895]
    m.grid([[head_pt(y, math.tau * i / SEG) for i in range(SEG)] for y in ys], rh, face, cap=(True, True))
    W_ = lambda c: (lambda p: c)
    lips = warm(mul(sk, 0.72), 1.6); brow = mul(H, 0.8) if style != 'bun' else col('#b08a3c')
    for sx in (-1, 1):
        m.blob((sx * 0.0385, 1.752, -0.0985), (0.0195, 0.0145, 0.0105), rh, W_(col('#fbfaf6')), (10, 6))
        m.blob((sx * 0.0375, 1.752, -0.1055), (0.0105, 0.0118, 0.0052), rh, W_(col(eyes)), (8, 5))
        m.blob((sx * 0.0375, 1.752, -0.1090), (0.0056, 0.0065, 0.0028), rh, W_(col('#0c0806')), (6, 4))
        m.blob((sx * 0.0345, 1.7565, -0.1112), (0.0022, 0.0024, 0.0012), rh, W_(WHITE), (5, 3))
        m.blob((sx * 0.0385, 1.7675, -0.1015), (0.0215, 0.0042, 0.0085), rh, W_(mul(H, 0.4) if cut == 'w' else mul(sk, 0.62)), (8, 4), tilt=sx * 0.06)     # upper lid
        m.blob((sx * 0.041, 1.785, -0.1005), (0.0235, 0.0052 if cut == 'm' else 0.0036, 0.0085), rh, W_(brow), (8, 4), tilt=sx * 0.03)
        m.blob((sx * 0.102, 1.742, 0.010), (0.013, 0.028, 0.02), rh, W_(warm(sk, 0.8)), (8, 5)); m.blob((sx * 0.106, 1.742, 0.005), (0.009, 0.016, 0.01), rh, W_(mul(warm(sk, 1), 0.75)), (6, 4))
    m.blob((0, 1.737, -0.107), (0.0105, 0.026, 0.013), rh, W_(sk), (8, 6)); m.blob((0, 1.717, -0.1125), (0.0155, 0.0105, 0.0145), rh, W_(warm(sk, 0.45)), (8, 5))
    m.blob((0, 1.679, -0.0985), (0.0255, 0.0052, 0.008), rh, W_(mul(lips, 0.55)), (10, 4)); m.blob((0, 1.673, -0.0985), (0.0195, 0.0058, 0.0078), rh, W_(lips), (8, 4))
    for sx in (-1, 1): m.blob((sx * 0.0245, 1.6815, -0.095), (0.0055, 0.0036, 0.006), rh, W_(mul(lips, 0.55)), (6, 4), tilt=sx * 0.6)    # the corners go up: a hint of a smile
    # ---- hair: a shell that starts exactly at the hairline, so its edge is clean
    rnd = random.Random(len(name) * 7 + ord(name[0]))
    def shell(line, thick, color, rows=9, seg=26, lump=0.0, top=1.8975):
        L = [[rnd.uniform(-1, 1) for _ in range(seg)] for _ in range(rows + 1)]; out = []
        for j in range(rows + 1):
            t = j / rows; k = math.sin(t * math.pi / 2); ring = []                       # rows gather towards the crown, which stays round
            for i in range(seg):
                a = math.tau * i / seg; y = line(a) + (top - line(a)) * k; g = (thick * (0.35 + 0.65 * min(1, t * 4)) + lump * L[j][i] * min(1, t * 3)) * (1 - t ** 5 * 0.55)
                p = head_pt(y, a, g); ring.append((p[0], y + thick * k + (lump * 0.6 * L[j][i] if t > 0.2 else 0), p[2]))
            out.append(ring)
        c0 = mul(color, 0.72); shade_ = lambda p: tuple(c0[i] + (min(1, color[i] * 1.12) - c0[i]) * max(0, min(1, (p.y - 1.72) / 0.17)) for i in range(3)) + (1,)
        m.grid(out, rh, shade_, cap=(False, True), face_color=lump > 0)
    front = lambda a: max(0.0, math.sin(a)); back = lambda a: max(0.0, -math.sin(a))
    hairline = lambda hi, side_, lo: (lambda a: side_ + (hi - side_) * front(a) ** 0.7 - (side_ - lo) * back(a) ** 0.6)
    if style == 'short':
        shell(hairline(1.822, 1.762, 1.665), 0.016, H, lump=0.005)
        for q in range(9): a = math.pi * (0.2 + 0.6 * q / 8); p = head_pt(1.86, a, 0.012); m.limb((p[0] * 0.8, 1.868, p[2] * 0.75), (p[0] * 1.08 + 0.014, 1.884 + rnd.uniform(0, 0.012), p[2] * 1.16 - 0.012), 0.021, 0.008, rh, W_(mul(H, 1.15)), 5)   # a swept fringe
    if style == 'bun':
        shell(hairline(1.828, 1.77, 1.668), 0.013, H, lump=0.0015)
        m.blob((0, 1.9, 0.075), (0.05, 0.046, 0.05), rh, lambda p: mul(H, 0.8 + 0.25 * (p.y - 1.85) / 0.09), (12, 8)); m.tube([(1.862, 0, 0.066, 0.036, 0.036, 0.036), (1.876, 0, 0.068, 0.036, 0.036, 0.036)], rh, W_(A), 12, cap=(False, False))
        for sx in (-1, 1): m.limb((sx * 0.094, 1.80, -0.052), (sx * 0.101, 1.70, -0.058), 0.009, 0.004, rh, W_(H), 5)
    if style == 'curly':
        shell(hairline(1.83, 1.765, 1.655), 0.034, H, rows=9, seg=26, lump=0.012)
        for q in range(46):
            a = rnd.uniform(0, math.tau); y = rnd.uniform(1.76, 1.90) if math.sin(a) < 0.35 else rnd.uniform(1.855, 1.905); p = head_pt(min(y, 1.872), a, 0.040); r = rnd.uniform(0.017, 0.028)
            m.blob((p[0], y + 0.012, p[2]), (r, r, r), rh, W_(mul(H, rnd.uniform(0.85, 1.5))), (7, 5))
        band = [(1.832, 0.0), (1.852, 0.0)]; m.grid([[(lambda p: (p[0], y + 0.012 * -math.sin(a_), p[2]))(head_pt(y, a_, 0.043)) for a_ in [math.tau * i / 24 for i in range(24)]] for y, _ in band], rh, W_(A), cap=(False, False))
    if style == 'pony':
        shell(hairline(1.826, 1.765, 1.668), 0.014, H, lump=0.002)
        m.blob((0, 1.835, 0.125), (0.026, 0.026, 0.022), rh, W_(A), (8, 6))
        pts = [(0, 1.845, 0.14), (0, 1.80, 0.195), (0, 1.70, 0.205), (0, 1.60, 0.185), (0.01, 1.53, 0.2)]; rr = [0.024, 0.036, 0.034, 0.024, 0.006]
        for (p, r0), (q, r1) in zip(zip(pts, rr), zip(pts[1:], rr[1:])): m.limb(p, q, r0, r1, rh, W_(H), 8)
        for sx in (-1, 1): m.limb((sx * 0.092, 1.81, -0.056), (sx * 0.104, 1.715, -0.052), 0.012, 0.004, rh, W_(H), 5)
    if style == 'cap':
        shell(hairline(1.775, 1.745, 1.665), 0.011, H)
        shell(lambda a: 1.808 + 0.012 * math.sin(a), 0.024, A, rows=7, seg=24)
        brim = []
        for j in range(4):
            t = j / 3; brim.append([(math.cos(a) * (0.112 + 0.004 * t), 1.822 - 0.022 * t * t - 0.010 * abs(math.cos(a)), -(0.055 + (0.085 + 0.095 * t) * math.sin(a))) for a in [math.pi * (0.06 + 0.88 * i / 12) for i in range(13)]])
        m.grid(brim, rh, W_(mul(A, 0.8)), closed=False); m.grid([[(x, y - 0.007, z) for x, y, z in r] for r in brim[::-1]], rh, W_(mul(A, 0.5)), closed=False); m.blob((0, 1.922, 0), (0.012, 0.007, 0.012), rh, W_(WHITE), (6, 4))
        # a short beard follows the jaw
        jaw = [[head_pt(y, a, 0.004) for a in [math.pi * (-0.02 + 1.04 * i / 14) for i in range(15)]] for y in (1.6, 1.612, 1.63, 1.65, 1.664)]; m.grid(jaw, rh, W_(mul(H, 1.15)), closed=False)
    if style == 'visor':
        shell(hairline(1.825, 1.765, 1.675), 0.008, H, lump=0.0015)
        m.grid([[(lambda p: (p[0], y, p[2]))(head_pt(y, math.tau * i / 24, 0.017)) for i in range(24)] for y in (1.798, 1.826)], rh, W_(A), cap=(False, False))
        brim = []
        for j in range(4):
            t = j / 3; brim.append([(math.cos(a) * (0.116 + 0.008 * t), 1.803 - 0.016 * t * t - 0.012 * abs(math.cos(a)), -(0.055 + (0.075 + 0.098 * t) * math.sin(a))) for a in [math.pi * (0.06 + 0.88 * i / 12) for i in range(13)]])
        m.grid(brim, rh, W_(A), closed=False); m.grid([[(x, y - 0.007, z) for x, y, z in r] for r in brim[::-1]], rh, W_(col('#2f8fe0')), closed=False)
        goatee = [[head_pt(y, a, 0.004) for a in [math.pi * (0.36 + 0.28 * i / 6) for i in range(7)]] for y in (1.6, 1.612, 1.63, 1.652)]; m.grid(goatee, rh, W_(H), closed=False)
    for v in m.bm.verts:                                                       # a slightly larger head reads better from the broadcast camera
        if v[m.dl].get(GROUPS.index('head'), 0) > 0.99: q = gcoord(v.co); v.co = V(G(q.x * 1.12, 1.62 + (q.y - 1.62) * 1.07, q.z * 1.07))
    return m.finish({'role': 'athlete', 'athlete': name.lower()})

bodies = [athlete(*a) for a in ATHLETES]

# ------------------------------------------------------------------ armature
arm_data = bpy.data.armatures.new('AthleteRig'); rig = bpy.data.objects.new('Athlete', arm_data)
bpy.context.scene.collection.objects.link(rig); bpy.context.view_layer.objects.active = rig; rig.select_set(True)
bpy.ops.object.mode_set(mode='EDIT'); eb = {}
for name, (h, t, parent) in BONES.items():
    b = arm_data.edit_bones.new(name); b.head = V(G(*h)); b.tail = V(G(*t))
    if (b.tail - b.head).length < 0.01: b.tail = b.head + V((0, 0, 0.05))
    eb[name] = b
for name, (h, t, parent) in BONES.items():
    if parent: eb[name].parent = eb[parent]
bpy.ops.object.mode_set(mode='OBJECT')
for o in bodies:
    for g in GROUPS: o.vertex_groups.new(name=g)
    mod = o.modifiers.new('Armature', 'ARMATURE'); mod.object = rig; o.parent = rig; o.location = (0, 0, 0)

# ------------------------------------------------------------------ posing helpers
bpy.context.view_layer.objects.active = rig; bpy.ops.object.mode_set(mode='POSE')
PB = rig.pose.bones
for pb in PB: pb.rotation_mode = 'QUATERNION'
REST = {n: arm_data.bones[n].matrix_local.to_3x3() for n in BONES}
def pose(name, rx=0.0, ry=0.0, rz=0.0, move=None):
    """Rotation about the rig's WORLD axes at rest (Blender: x right, y forward = game -z, z up), relative to the parent.
    +rx swings a hanging limb forward (pi = straight up); -rx leans an upright bone forward; -ry raises the RIGHT arm sideways
    (+ry the left one); `move` shifts the root in Blender world space (y forward, z up)."""
    M = REST[name]; R = Euler((rx, ry, rz), 'XYZ').to_matrix()
    PB[name].rotation_quaternion = (M.inverted() @ R @ M).to_quaternion()
    if move is not None: PB[name].location = M.inverted() @ V(move)
TAU, PI = 2 * math.pi, math.pi
SHIN = 0.44
def ease(t): t = max(0.0, min(1.0, t)); return t * t * (3 - 2 * t)
def seg(t, a, b): return ease((t - a) / (b - a)) if b > a else float(t >= a)
def mix(a, b, k): return a + (b - a) * k
def legs(a, b, spread=0.12, side=None, fwd=0.0):
    """Both legs: hip flexion a, knee bend b (shin = a - b), feet kept flat; returns how much the hips drop."""
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'leg_u_{s}', rx=a, ry=sx * spread); pose(f'leg_l_{s}', rx=-b); pose(f'foot_{s}', rx=b - a)
    return SHIN * 2 - SHIN * (math.cos(a) + math.cos(a - b))
def ready(k=1.0, bounce=0.0):
    """The volleyball ready stance: knees bent, chest forward, arms loose in front."""
    drop = legs(0.45 * k, 0.8 * k, 0.16)
    pose('root', move=(0, 0, -drop - bounce)); pose('spine', rx=-0.22 * k); pose('chest', rx=-0.08 * k); pose('head', rx=0.25 * k)
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=0.55 * k, ry=sx * 0.12, rz=-sx * 0.1); pose(f'arm_l_{s}', rx=0.75 * k); pose(f'hand_{s}')
    return drop
def jump(t, t0, t1, h):
    """A jump arc between t0 (take-off) and t1 (landing)."""
    if t <= t0 or t >= t1: return 0.0
    return h * math.sin(PI * (t - t0) / (t1 - t0))

CLIPS = {}
def clip(name, frames, loop=True, contact=None, point='hands'):
    def deco(fn): CLIPS[name] = dict(frames=frames, loop=loop, fn=fn, contact=contact, point=point); return fn
    return deco

# ------------------------------------------------------------------ the 17 clips
@clip('idle_ready', 40)
def _(t):
    ready(1.0, 0.015 * (1 + math.sin(TAU * t))); pose('arm_u_L', rx=0.55 + 0.05 * math.sin(TAU * t), ry=0.12, rz=-0.1)

@clip('run', 20)
def _(t):
    for s, ph in (('L', 0.0), ('R', 0.5)):
        a = TAU * ((t + ph) % 1.0)
        pose(f'leg_u_{s}', rx=0.75 * math.sin(a) + 0.15); pose(f'leg_l_{s}', rx=-1.1 * max(0.0, math.cos(a)) ** 1.3 - 0.2); pose(f'foot_{s}', rx=0.2 * math.sin(a))
        pose(f'arm_u_{s}', rx=-0.7 * math.sin(a)); pose(f'arm_l_{s}', rx=1.3)
    pose('root', move=(0, 0, -0.05 + 0.05 * abs(math.sin(TAU * t)))); pose('spine', rx=-0.25, rz=0.08 * math.sin(TAU * t)); pose('head', rx=0.2)

def shuffle(t, d):
    k = math.sin(TAU * t); drop = legs(0.4, 0.75, 0.0)
    pose('root', move=(0, 0, -drop - 0.03 * abs(k)))
    pose('leg_u_L', rx=0.4, ry=0.18 + 0.22 * max(0, d * k)); pose('leg_u_R', rx=0.4, ry=-0.18 - 0.22 * max(0, -d * k))
    pose('spine', rx=-0.22, rz=0.05 * d); pose('head', rx=0.25, rz=-0.1 * d)
    for s, sx in (('L', 1), ('R', -1)): pose(f'arm_u_{s}', rx=0.55, ry=sx * 0.12); pose(f'arm_l_{s}', rx=0.75)
@clip('shuffle_l', 20)
def _(t): shuffle(t, -1)
@clip('shuffle_r', 20)
def _(t): shuffle(t, 1)

def platform(k, lift=0.0):
    """Forearms joined in front (the bump / dig platform)."""
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=mix(0.55, 0.95 + lift, k), ry=sx * mix(0.12, 0.0, k), rz=mix(-sx * 0.1, -sx * 0.32, k))
        pose(f'arm_l_{s}', rx=mix(0.75, 0.0, k), rz=mix(0, sx * 0.12, k)); pose(f'hand_{s}', rx=mix(0, -0.3, k))
@clip('dig', 24, False, contact=0.45)
def _(t):
    k = seg(t, 0.0, 0.35); up = seg(t, 0.45, 0.8)
    a, b = mix(0.45, 0.85, k) - 0.35 * up, mix(0.8, 1.3, k) - 0.6 * up
    drop = legs(a, b, 0.2); pose('root', move=(0, 0, -drop))
    pose('spine', rx=-mix(0.22, 0.42, k) + 0.15 * up); pose('chest', rx=-0.05); pose('head', rx=0.35)
    platform(k, 0.25 * up)

@clip('dive', 30, False, contact=0.38)
def _(t):
    k = seg(t, 0.0, 0.38); f = seg(t, 0.38, 0.75)
    pose('root', move=(0, 0.75 * seg(t, 0.05, 0.6), -0.1 - 0.62 * seg(t, 0.25, 0.7)))
    pose('hips', rx=-1.15 * seg(t, 0.15, 0.6))
    pose('spine', rx=-0.3 * k); pose('head', rx=0.9 * k)
    pose('leg_u_L', rx=mix(0.6, -0.15, k), ry=0.1); pose('leg_l_L', rx=-mix(1.0, 0.3, k))
    pose('leg_u_R', rx=mix(0.3, -0.35, k), ry=-0.1); pose('leg_l_R', rx=-mix(0.6, 0.6, k))
    pose('arm_u_R', rx=mix(0.5, 1.75, k) - 0.2 * f, ry=-0.1); pose('arm_l_R', rx=0.05); pose('hand_R', rx=-0.5 * k)
    pose('arm_u_L', rx=mix(0.5, 1.3, k), ry=0.4 * k); pose('arm_l_L', rx=0.4)

def hands_up(k, ext):
    """Setting hands: a window above the forehead; ext 0 = elbows bent (ball on the fingers), 1 = arms pushed out."""
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=mix(0.55, mix(2.25, 2.7, ext), k), ry=sx * mix(0.12, 0.45 - 0.25 * ext, k), rz=mix(-sx * 0.1, sx * 0.1, k))
        pose(f'arm_l_{s}', rx=mix(0.75, mix(0.95, 0.15, ext), k), rz=-sx * 0.25 * k); pose(f'hand_{s}', rx=mix(0, 0.6 - 0.3 * ext, k))
@clip('set', 24, False, contact=0.5)
def _(t):
    k = seg(t, 0.0, 0.35); ext = seg(t, 0.45, 0.7); drop = legs(mix(0.45, 0.35, k) - 0.3 * ext, mix(0.8, 0.65, k) - 0.55 * ext, 0.14)
    pose('root', move=(0, 0, -drop)); pose('spine', rx=-0.1 + 0.08 * k); pose('head', rx=-0.35 * k)
    hands_up(k, ext)
@clip('jump_set', 30, False, contact=0.5)
def _(t):
    k = seg(t, 0.0, 0.3); ext = seg(t, 0.45, 0.65); h = jump(t, 0.25, 0.8, 0.38); land = seg(t, 0.78, 0.9) * (1 - seg(t, 0.9, 1.0))
    crouch = seg(t, 0.05, 0.22) * (1 - seg(t, 0.22, 0.3)) + land
    drop = legs(0.15 + 0.5 * crouch, 0.25 + 0.9 * crouch, 0.12); pose('root', move=(0, 0, -drop + h))
    pose('spine', rx=-0.05); pose('head', rx=-0.35 * k); hands_up(k, ext)

@clip('spike_approach', 24, False)
def _(t):
    for s, ph in (('L', 0.0), ('R', 0.5)):
        a = TAU * ((t * 1.0 + ph) % 1.0)
        pose(f'leg_u_{s}', rx=0.6 * math.sin(a) + 0.2); pose(f'leg_l_{s}', rx=-0.9 * max(0.0, math.cos(a)) ** 1.3 - 0.2)
    back = seg(t, 0.5, 1.0)
    for s in 'LR': pose(f'arm_u_{s}', rx=mix(0.3, -0.9, back)); pose(f'arm_l_{s}', rx=0.3)
    pose('spine', rx=-0.3 - 0.2 * back); pose('head', rx=0.3); pose('root', move=(0, 0, -0.06 - 0.1 * back))

def attack(t, soft=False):
    """Jump and hit with the right hand at t = 0.45 (contact)."""
    load = seg(t, 0.0, 0.2) * (1 - seg(t, 0.2, 0.3)); land = seg(t, 0.78, 0.88) * (1 - seg(t, 0.9, 1.0))
    h = jump(t, 0.25, 0.82, 0.85); c = 0.45
    drop = legs(0.2 + 0.75 * (load + land), 0.3 + 1.2 * (load + land), 0.12)
    pose('root', move=(0, 0, -drop + h))
    swing_back = seg(t, 0.0, 0.2) * (1 - seg(t, 0.2, 0.32))
    cock = seg(t, 0.25, 0.38); hit = seg(t, 0.38, c); thru = seg(t, c, 0.7); rest = seg(t, 0.8, 1.0)
    pose('spine', rx=-0.35 * load + 0.3 * cock * (1 - hit) - 0.15 * hit * (1 - rest))
    pose('head', rx=-0.35 * seg(t, 0.25, 0.4) * (1 - seg(t, 0.6, 0.8)))
    # left arm: points up at the ball, then pulls down
    pose('arm_u_L', rx=mix(mix(-0.9 * swing_back, 2.6, cock), 0.6, thru), ry=0.15); pose('arm_l_L', rx=0.3)
    # right (hitting) arm: cocked back with a bent elbow, then whips forward straight
    if soft: up, bend, follow = mix(3.2, 2.6, hit), mix(1.0, 0.25, hit), 1.3
    else: up, bend, follow = mix(3.55, 2.6, hit), mix(1.5, 0.0, hit), 0.4
    ux = mix(mix(-0.9 * swing_back, up, cock), mix(up, follow, rest * 0.4 + 0.6), thru)
    pose('arm_u_R', rx=ux, ry=-0.25 * cock * (1 - thru)); pose('arm_l_R', rx=mix(bend * cock, 0.3, thru)); pose('hand_R', rx=mix(-0.2, 0.6 if not soft else 0.1, hit))
@clip('spike', 30, False, contact=0.45, point='hand_R')
def _(t): attack(t)
@clip('shot', 30, False, contact=0.45, point='hand_R')
def _(t): attack(t, soft=True)

@clip('block', 30, False, contact=0.45)
def _(t):
    load = seg(t, 0.0, 0.18) * (1 - seg(t, 0.18, 0.26)); land = seg(t, 0.78, 0.88) * (1 - seg(t, 0.9, 1.0))
    h = jump(t, 0.22, 0.82, 0.65); drop = legs(0.2 + 0.6 * (load + land), 0.3 + 1.0 * (load + land), 0.14)
    pose('root', move=(0, 0, -drop + h)); up = seg(t, 0.12, 0.38) * (1 - seg(t, 0.75, 1.0)); press = seg(t, 0.35, 0.5) * (1 - seg(t, 0.6, 0.8))
    for s, sx in (('L', 1), ('R', -1)):
        pose(f'arm_u_{s}', rx=mix(0.8, 3.05 - 0.3 * press, up), ry=sx * 0.08); pose(f'arm_l_{s}', rx=0.05); pose(f'hand_{s}', rx=-0.3 * press)
    pose('spine', rx=-0.12 * press); pose('head', rx=0.1)

@clip('serve_float', 36, False, contact=0.55, point='hand_R')
def _(t):
    toss = seg(t, 0.05, 0.28) * (1 - seg(t, 0.5, 0.75)); cock = seg(t, 0.2, 0.42); hit = seg(t, 0.42, 0.55); thru = seg(t, 0.55, 0.8)
    drop = legs(0.15, 0.25, 0.12); pose('root', move=(0, 0.05 * hit, -drop))
    pose('leg_u_L', rx=0.35, ry=0.1); pose('spine', rx=0.1 * cock - 0.15 * thru); pose('head', rx=-0.25 * toss)
    pose('arm_u_L', rx=mix(0.4, 2.7, toss), ry=0.1); pose('arm_l_L', rx=0.1)
    pose('arm_u_R', rx=mix(mix(0.3, 3.4, cock), 2.85, hit) - 0.6 * thru, ry=-0.3 * cock * (1 - hit)); pose('arm_l_R', rx=mix(1.4 * cock, 0.0, hit)); pose('hand_R', rx=-0.2)
@clip('serve_jump', 40, False, contact=0.55, point='hand_R')
def _(t):
    toss = seg(t, 0.0, 0.18) * (1 - seg(t, 0.2, 0.32))
    for s, ph in (('L', 0.0), ('R', 0.5)):
        st = seg(t, 0.15, 0.32); a = TAU * ((t * 2 + ph) % 1.0)
        pose(f'leg_u_{s}', rx=0.5 * math.sin(a) * st * (1 - seg(t, 0.32, 0.36)) + 0.2); pose(f'leg_l_{s}', rx=-0.4)
    attack(t - 0.1 if t > 0.35 else 0.12 + t * 0.37)
    if t < 0.35: pose('arm_u_R', rx=mix(0.3, 2.2, toss)); pose('arm_l_R', rx=0.2)

@clip('celebrate', 40)
def _(t):
    h = 0.25 * abs(math.sin(TAU * t)); drop = legs(0.25, 0.4, 0.14); pose('root', move=(0, 0, -drop + h))
    for s, sx, ph in (('L', 1, 0.0), ('R', -1, 0.5)):
        pose(f'arm_u_{s}', rx=2.9 + 0.15 * math.sin(TAU * t + ph * TAU), ry=sx * 0.35); pose(f'arm_l_{s}', rx=0.4)
    pose('head', rx=-0.3); pose('spine', rx=0.1)
@clip('dejected', 40)
def _(t):
    drop = legs(0.1, 0.15, 0.1); pose('root', move=(0, 0, -drop)); s = math.sin(TAU * t)
    pose('spine', rx=-0.25); pose('chest', rx=-0.1); pose('head', rx=0.55 + 0.05 * s, rz=0.12 * s)
    for side, sx in (('L', 1), ('R', -1)): pose(f'arm_u_{side}', rx=-0.1, ry=sx * 0.55, rz=sx * 0.6); pose(f'arm_l_{side}', rx=1.6)
@clip('wave', 40)
def _(t):
    drop = legs(0.05, 0.08, 0.1); pose('root', move=(0, 0, -drop))
    pose('arm_u_R', ry=-2.6 + 0.15 * math.sin(TAU * t * 2)); pose('arm_l_R', ry=-0.35 * math.sin(TAU * t * 2) - 0.1)
    pose('head', rz=0.15, rx=0.05); pose('arm_u_L', rx=0.1, ry=0.1)

# ------------------------------------------------------------------ bake the clips and measure the contact points
def clear():
    for pb in PB: pb.rotation_quaternion = (1, 0, 0, 0); pb.location = (0, 0, 0)
def world_tail(bone): return gcoord(rig.matrix_world @ PB[bone].tail)
contacts = {}
for name, c in CLIPS.items():
    frames, loop = c['frames'], c['loop']
    act = bpy.data.actions.new(name)
    if rig.animation_data is None: rig.animation_data_create()
    rig.animation_data.action = act
    for f in range(frames + (1 if loop else 0)):
        t = (f % frames) / frames if loop else (f / max(1, frames - 1))
        clear(); c['fn'](t)
        for pb in PB:
            pb.keyframe_insert('rotation_quaternion', frame=f + 1)
            if pb.name == 'root': pb.keyframe_insert('location', frame=f + 1)
    act.use_fake_user = True
    if c['contact'] is not None:
        fr = 1 + c['contact'] * (frames - 1); bpy.context.scene.frame_set(int(fr), subframe=fr - int(fr))   # evaluate the baked action itself
        if c['point'] == 'hands': p = (world_tail('hand_L') + world_tail('hand_R')) / 2
        else: p = world_tail(c['point'])
        contacts[name] = {'t': round(c['contact'] * (frames - 1) / 30, 4), 'y': round(p.y, 3), 'f': round(-p.z, 3), 'x': round(p.x, 3)}
bpy.ops.object.mode_set(mode='OBJECT')
rig.animation_data.action = bpy.data.actions['idle_ready']
clear()
rig['role'] = 'athletes'; rig['clips'] = ','.join(CLIPS.keys()); rig['contacts'] = json.dumps(contacts)
rig['athletes'] = ','.join(a[0].lower() for a in ATHLETES)
print('contacts', json.dumps(contacts))

out = opt('--out', os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models', 'players.glb'))
os.makedirs(os.path.dirname(os.path.abspath(out)), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=out, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
    export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_range=False, export_optimize_animation_size=False,
    export_skins=True, export_def_bones=False, export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
print('exported', out, os.path.getsize(out), 'bytes,', tri_count(), 'triangles,', len(CLIPS), 'clips')
