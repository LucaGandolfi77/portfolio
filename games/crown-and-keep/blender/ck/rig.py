"""Pose solver shared by every Crown & Keep character.

Works in game space: +Y up, characters face +Z, their left hand is +X. A clip is a list of
key poses over a few readable channels (pelvis, spine, feet, tool); this module interpolates the
channels, solves the limbs with two-bone IK and returns one rotation + position per bone.
"""
import math
import numpy as np

D = math.pi / 180.0


def v(*a):
    return np.array(a, dtype=float)


def norm(a):
    n = np.linalg.norm(a)
    return a / n if n > 1e-9 else a * 0.0


def rx(d):
    c, s = math.cos(d * D), math.sin(d * D)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], float)


def ry(d):
    c, s = math.cos(d * D), math.sin(d * D)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], float)


def rz(d):
    c, s = math.cos(d * D), math.sin(d * D)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], float)


def euler(p, y, r):
    """yaw, then pitch (+ leans forward), then roll (+ leans to the character's right)."""
    return ry(y) @ rx(p) @ rz(r)


def quat(m):
    t = m[0, 0] + m[1, 1] + m[2, 2]
    if t > 0:
        s = math.sqrt(t + 1.0) * 2
        q = (m[2, 1] - m[1, 2]) / s, (m[0, 2] - m[2, 0]) / s, (m[1, 0] - m[0, 1]) / s, s / 4
    elif m[0, 0] > m[1, 1] and m[0, 0] > m[2, 2]:
        s = math.sqrt(1.0 + m[0, 0] - m[1, 1] - m[2, 2]) * 2
        q = s / 4, (m[0, 1] + m[1, 0]) / s, (m[0, 2] + m[2, 0]) / s, (m[2, 1] - m[1, 2]) / s
    elif m[1, 1] > m[2, 2]:
        s = math.sqrt(1.0 + m[1, 1] - m[0, 0] - m[2, 2]) * 2
        q = (m[0, 1] + m[1, 0]) / s, s / 4, (m[1, 2] + m[2, 1]) / s, (m[0, 2] - m[2, 0]) / s
    else:
        s = math.sqrt(1.0 + m[2, 2] - m[0, 0] - m[1, 1]) * 2
        q = (m[0, 2] + m[2, 0]) / s, (m[1, 2] + m[2, 1]) / s, s / 4, (m[1, 0] - m[0, 1]) / s
    q = np.array(q)
    return q / np.linalg.norm(q)


def limb_basis(direction, front):
    """Bone frame whose -Y runs along `direction` and whose +Z stays near `front`."""
    y = -norm(direction)
    z = front - y * float(np.dot(front, y))
    if np.linalg.norm(z) < 1e-5:
        z = v(0, 0, 1) - y * y[2]
        if np.linalg.norm(z) < 1e-5:
            z = v(1, 0, 0)
    z = norm(z)
    x = np.cross(y, z)
    return np.column_stack([x, y, z])


def ik(root, target, l1, l2, pole):
    """Two-bone IK. Returns the middle joint and the (reach-clamped) end."""
    d = target - root
    dist = np.linalg.norm(d)
    reach = (l1 + l2) * 0.9985
    if dist > reach:
        target = root + d / dist * reach
        d = target - root
        dist = reach
    dist = max(dist, abs(l1 - l2) + 1e-3)
    axis = norm(d)
    a = (l1 * l1 - l2 * l2 + dist * dist) / (2 * dist)
    h = math.sqrt(max(0.0, l1 * l1 - a * a))
    side = pole - axis * float(np.dot(pole, axis))
    if np.linalg.norm(side) < 1e-5:
        side = v(0, 0, 1) - axis * axis[2]
    return root + axis * a + norm(side) * h, target


def tool_basis(elev, yaw, roll=0.0):
    """+Y runs along the handle. elev 90 = straight up with the blade facing forward, 0 = level, blade down."""
    e, w = elev * D, yaw * D
    y = v(math.sin(w) * math.cos(e), math.sin(e), math.cos(w) * math.cos(e))
    z = v(math.sin(w) * math.sin(e), -math.cos(e), math.cos(w) * math.sin(e))
    m = np.column_stack([np.cross(y, z), y, z])
    return m @ ry(roll)


# ───────────────────────────── key-pose interpolation ─────────────────────────────

EASES = {
    'lin': lambda t: t,
    'in': lambda t: t * t,
    'in3': lambda t: t ** 3,
    'out': lambda t: 1 - (1 - t) ** 2,
    'out3': lambda t: 1 - (1 - t) ** 3,
    's': lambda t: t * t * (3 - 2 * t),
    'hold': lambda t: 0.0,
}


def sample(keys, t, loop, default):
    """keys: [(time 0..1, value, ease or None)] for one channel. None = Catmull-Rom."""
    if not keys:
        return default
    n = len(keys)
    if n == 1:
        return keys[0][1]
    if loop:
        base = list(keys)
        keys = ([(k[0] - 1, *k[1:]) for k in base if k[0] - 1 < base[0][0] - 1e-6] + base
                + [(k[0] + 1, *k[1:]) for k in base if k[0] + 1 > base[-1][0] + 1e-6])
    if t <= keys[0][0]:
        return keys[0][1]
    for i in range(len(keys) - 1):
        t0, a, ease = keys[i]
        t1, b, _ = keys[i + 1]
        if t0 <= t <= t1:
            if t1 - t0 < 1e-9:
                return b
            u = (t - t0) / (t1 - t0)
            if ease:
                return a + (b - a) * EASES[ease](u)
            ta = (b - keys[i - 1][1]) / (t1 - keys[i - 1][0]) if i > 0 and t1 > keys[i - 1][0] else 0.0
            tb = (keys[i + 2][1] - a) / (keys[i + 2][0] - t0) if i + 2 < len(keys) and keys[i + 2][0] > t0 else 0.0
            # A key that is a local extreme gets a flat tangent: no overshoot past an authored pose.
            if i > 0 and (a - keys[i - 1][1]) * (b - a) <= 0:
                ta = 0.0
            if i + 2 < len(keys) and (b - a) * (keys[i + 2][1] - b) <= 0:
                tb = 0.0
            dt = t1 - t0
            u2, u3 = u * u, u * u * u
            return (2 * u3 - 3 * u2 + 1) * a + (u3 - 2 * u2 + u) * dt * ta + (-2 * u3 + 3 * u2) * b + (u3 - u2) * dt * tb
    return keys[-1][1]


class Track:
    """Channel tracks built from sparse key poses."""

    def __init__(self, keys, loop, defaults):
        self.loop = loop
        self.defaults = defaults
        self.channels = {}
        for key in keys:
            t, pose = key[0], key[1]
            ease = key[2] if len(key) > 2 else None
            for name, value in pose.items():
                self.channels.setdefault(name, []).append((t, float(value), ease))

    def at(self, t):
        out = dict(self.defaults)
        for name, keys in self.channels.items():
            out[name] = sample(keys, t, self.loop, self.defaults.get(name, 0.0))
        return out


# ───────────────────────────── humanoid ─────────────────────────────

HUMAN_BONES = ['pelvis', 'spine', 'chest', 'head', 'uarmL', 'farmL', 'handL', 'uarmR', 'farmR', 'handR',
               'thighL', 'shinL', 'footL', 'thighR', 'shinR', 'footR', 'cape1', 'cape2',
               'toolR', 'toolL', 'nock', 'load', 'arrow']
HB = {n: i for i, n in enumerate(HUMAN_BONES)}

HIP_Y, KNEE_Y, ANKLE_Y = 0.90, 0.49, 0.09
SHO_X, SHO_Y = 0.205, 1.385
UARM, FARM, HAND = 0.275, 0.255, 0.075
THIGH, SHIN = HIP_Y - KNEE_Y, KNEE_Y - ANKLE_Y
BALL = 0.13  # ankle to ball of the foot, forward

REST = {
    'pelvis': v(0, 0.94, 0), 'spine': v(0, 1.04, 0), 'chest': v(0, 1.20, 0), 'head': v(0, 1.47, 0.0),
    'uarmL': v(SHO_X, SHO_Y, 0), 'farmL': v(SHO_X, SHO_Y - UARM, 0), 'handL': v(SHO_X, SHO_Y - UARM - FARM, 0),
    'uarmR': v(-SHO_X, SHO_Y, 0), 'farmR': v(-SHO_X, SHO_Y - UARM, 0), 'handR': v(-SHO_X, SHO_Y - UARM - FARM, 0),
    'thighL': v(0.10, HIP_Y, 0), 'shinL': v(0.10, KNEE_Y, 0), 'footL': v(0.10, ANKLE_Y, 0),
    'thighR': v(-0.10, HIP_Y, 0), 'shinR': v(-0.10, KNEE_Y, 0), 'footR': v(-0.10, ANKLE_Y, 0),
    'cape1': v(0, 1.42, -0.13), 'cape2': v(0, 1.02, -0.17),
    'toolR': v(0, 0, 0), 'toolL': v(0, 0, 0), 'nock': v(0, 0, 0), 'load': v(0, 0, 0), 'arrow': v(0, 0, 0),
}

DEFAULTS = dict(
    px=0, py=0, pz=0, prx=0, pry=0, prz=0, sx=2, sy=0, sz=0, cx=2, cy=0, cz=0, hx=0, hy=0, hz=0,
    # feet: offset of the ball of the foot from rest, pitch (+ heel up), yaw (+ outwards), knee outwards
    lfx=0.02, lfy=0, lfz=0.03, lfp=0, lfw=9, lko=0.12, rfx=0.02, rfy=0, rfz=-0.03, rfp=0, rfw=9, rko=0.12,
    # arms in forward kinematics: swing forward, out, elbow flex, twist inwards
    las=2, lao=9, lae=16, lat=0, ras=2, rao=9, rae=16, rat=0,
    lik=0, rik=0,             # 1 = the hand follows its target
    lx=0.25, ly=0.0, lz=0.3,  # left hand target, chest space
    lpo=0.5, rpo=0.5,         # elbow pole: outwards share
    lpu=-0.5, rpu=-0.5,       # elbow pole: up share
    # right-hand tool, chest space (origin at the chest joint)
    tx=-0.22, ty=-0.15, tz=0.30, te=60, tw=0, tr=0, two=0, grip=0.45, hold=1,
    # left-hand item (shield / bow), chest space orientation
    ue=90, uw=0, ur=0,
    nock=0,        # 1 = the right hand holds the string/arrow
    arrow=0,       # arrow visible
    load=1, lodx=0, lody=0, lodz=0, lode=90, lodw=0, lodr=0,  # carried load, chest space
    wind=0, capes=0,
    msp=0,         # 1 = tool and hand targets keep facing the model's front instead of turning with the chest
)


def solve_human(c, root=None, stirrups=None):
    """Channels -> {bone: (R, joint position, scale)} in model space."""
    out = {}
    base_r = np.eye(3) if root is None else root[0]
    base_p = v(0, 0, 0) if root is None else root[1]
    pr = base_r @ euler(c['prx'], c['pry'], c['prz'])
    if root is None:
        pp = REST['pelvis'] + v(c['px'], c['py'], c['pz'])
    else:
        pp = base_p + base_r @ v(c['px'], c['py'], c['pz'])
    out['pelvis'] = (pr, pp, 1)
    sr = pr @ euler(c['sx'], c['sy'], c['sz'])
    sp = pp + pr @ (REST['spine'] - REST['pelvis'])
    out['spine'] = (sr, sp, 1)
    cr = sr @ euler(c['cx'], c['cy'], c['cz'])
    cp = sp + sr @ (REST['chest'] - REST['spine'])
    out['chest'] = (cr, cp, 1)
    # The head keeps a level gaze: it cancels part of the torso rotation, then adds its own.
    level = base_r @ ry(0.35 * (c['pry'] + c['sy'] + c['cy']))
    blend = cr * 0.35 + level * 0.65
    u, _, vt = np.linalg.svd(blend)
    hr = (u @ vt) @ euler(c['hx'], c['hy'], c['hz'])
    hp = cp + cr @ (REST['head'] - REST['chest'])
    out['head'] = (hr, hp, 1)

    space_r, space_p = cr, cp
    if c['msp'] > 0.001:
        u, _, vt = np.linalg.svd(cr * (1 - c['msp']) + base_r * c['msp'])
        space_r = u @ vt
    tool_r = space_r @ tool_basis(c['te'], c['tw'], c['tr'])
    tool_p = space_p + space_r @ v(c['tx'], c['ty'], c['tz'])
    hands = {}
    for s, sign in (('L', 1), ('R', -1)):
        k = s.lower()
        shoulder = cp + cr @ (REST['uarm' + s] - REST['chest'])
        swing, outward, flex, twist = c[k + 'as'], c[k + 'ao'], c[k + 'ae'], c[k + 'at']
        up_r = cr @ rx(-swing) @ rz(sign * outward) @ ry(-sign * twist)
        elbow = shoulder + up_r @ v(0, -UARM, 0)
        fr = up_r @ rx(-flex)
        wrist = elbow + fr @ v(0, -FARM, 0)
        w = c[k + 'ik']
        if w > 0.001:
            if s == 'R':
                target = tool_p
            elif c['two'] > 0.5:
                target = tool_p + tool_r @ v(0, c['grip'], 0)
            else:
                target = space_p + space_r @ v(c['lx'], c['ly'], c['lz'])
            # the fist sits past the wrist: aim the wrist a little short of the target
            aim = norm(target - shoulder)
            wt = target - aim * HAND
            pole = cr @ norm(v(sign * c[k + 'po'], c[k + 'pu'], -0.55))
            e2, w2 = ik(shoulder, wt, UARM, FARM, pole)
            if w >= 0.999:
                elbow, wrist = e2, w2
            else:
                wrist = wrist * (1 - w) + w2 * w
                pole_fk = norm(elbow - (shoulder + wrist) / 2)
                elbow, wrist = ik(shoulder, wrist, UARM, FARM, pole_fk * (1 - w) + pole * w)
            front = -(pole if w > 0.5 else -(cr @ v(0, 0, 1)))
            up_r = limb_basis(elbow - shoulder, front)
            fr = limb_basis(wrist - elbow, front)
            hd = norm(target - wrist) if w > 0.6 else norm(wrist - elbow)
            hnd = limb_basis(hd * 0.55 + norm(wrist - elbow) * 0.45, front)
        else:
            hnd = fr @ rx(-8)
        out['uarm' + s] = (up_r, shoulder, 1)
        out['farm' + s] = (fr, elbow, 1)
        out['hand' + s] = (hnd, wrist, 1)
        hands[s] = wrist + hnd @ v(0, -HAND, 0)

    if stirrups is None:
        for s, sign in (('L', 1), ('R', -1)):
            k = s.lower()
            hip = pp + pr @ (REST['thigh' + s] - REST['pelvis'])
            pitch, yaw = c[k + 'fp'], sign * c[k + 'fw']
            fr = ry(yaw) @ rx(pitch)
            ball = v(sign * (0.10 + c[k + 'fx']), 0.0 + c[k + 'fy'], BALL + c[k + 'fz'])
            if pitch >= 0:
                ankle = ball + fr @ v(0, ANKLE_Y, -BALL)
            else:  # toes up: pivot on the heel
                heel = ball + ry(yaw) @ v(0, 0, -BALL - 0.06)
                ankle = heel + fr @ v(0, ANKLE_Y, 0.06)
            pole = ry(yaw * 0.8) @ norm(v(sign * c[k + 'ko'], 0.0, 1.0))
            knee, ankle = ik(hip, ankle, THIGH, SHIN, pole)
            out['thigh' + s] = (limb_basis(knee - hip, pole), hip, 1)
            out['shin' + s] = (limb_basis(ankle - knee, pole), knee, 1)
            out['foot' + s] = (fr, ankle, 1)
    else:
        for s, sign in (('L', 1), ('R', -1)):
            hip = pp + pr @ (REST['thigh' + s] - REST['pelvis'])
            ankle, pole, fr = stirrups[s]
            knee, ankle = ik(hip, ankle, THIGH, SHIN, pole)
            out['thigh' + s] = (limb_basis(knee - hip, pole), hip, 1)
            out['shin' + s] = (limb_basis(ankle - knee, pole), knee, 1)
            out['foot' + s] = (fr, ankle, 1)

    # Cape: hangs from the shoulders, near vertical, pushed back by speed.
    cape_p = cp + cr @ (REST['cape1'] - REST['chest'])
    torso_pitch = math.atan2(cr[2, 1], cr[1, 1]) / D
    a1 = max(torso_pitch * 0.55 - 4, -10) + c['wind'] * 0.9 + 4 + c['capes'] * 4
    yaw_c = math.atan2(cr[0, 2], cr[2, 2]) / D
    c1 = ry(yaw_c) @ rx(a1) @ rz(0.6 * c['cz'])
    out['cape1'] = (c1, cape_p, 1)
    a2 = max(torso_pitch * 0.2, -6) + c['wind'] * 1.35 + 6 - c['capes'] * 7
    c2 = ry(yaw_c) @ rx(a2)
    out['cape2'] = (c2, cape_p + c1 @ (REST['cape2'] - REST['cape1']), 1)

    # Tools
    if c['rik'] > 0.5 and c['nock'] < 0.5:
        tp = hands['R']
        out['toolR'] = (tool_r, tp, c['hold'])
    else:
        fr = out['handR'][0]
        out['toolR'] = (fr @ tool_basis(c['te'] - 90 if c['nock'] < 0.5 else 0, c['tw'], c['tr']), hands['R'], c['hold'])
    item_r = space_r @ tool_basis(c['ue'], c['uw'], c['ur'])
    out['toolL'] = (item_r, hands['L'], 1)
    rest_nock = hands['L'] + item_r @ v(0, 0, -0.19)
    if c['nock'] > 0.001:
        np_ = rest_nock * (1 - c['nock']) + hands['R'] * c['nock']
        aim = norm(hands['L'] + item_r @ v(0, 0.03, 0) - np_)
        out['nock'] = (np.column_stack([np.cross(item_r[:, 1], aim), np.cross(aim, np.cross(item_r[:, 1], aim)), aim]), np_, 1)
    else:
        out['nock'] = (item_r, rest_nock, 1)
    out['arrow'] = (out['nock'][0], out['nock'][1], max(0.0, min(1.0, c['arrow'])))
    load_r = cr @ tool_basis(c['lode'], c['lodw'], c['lodr'])
    out['load'] = (load_r, cp + cr @ v(c['lodx'], c['lody'], c['lodz']), max(0.0, c['load']))
    return out


def gait(phase, stride, duty, lift, toe=26, heel=16):
    """Ball-of-foot offset (z, y, pitch) for one foot. The planted part moves at exactly -stride per cycle."""
    phase %= 1.0
    half = stride * duty / 2
    if phase < duty:
        u = phase / duty
        z = half - stride * phase
        pitch = 0.0
        if u < 0.16:
            pitch = -heel * (1 - u / 0.16)
        elif u > 0.62:
            pitch = toe * ((u - 0.62) / 0.38) ** 1.6
        return z, 0.0, pitch
    u = (phase - duty) / (1 - duty)
    e = u * u * (3 - 2 * u)
    # leave and meet the ground with roughly matching speed
    z = -half + 2 * half * e - stride * 0.05 * math.sin(2 * math.pi * u)
    y = lift * math.sin(math.pi * u) ** 1.2 * (1.0 - 0.25 * u)
    pitch = toe * (1 - u) ** 1.5 * (1.4 if u < 0.5 else 1.4 * (1 - (u - 0.5) * 2) ** 0.5 if u < 1 else 0) - heel * max(0, (u - 0.55) / 0.45) ** 1.5
    return z, y, pitch


def bake(solved, bones, rest):
    """-> [(quat xyzw, joint position, scale)] skinning transforms: p' = R*((p - rest)*s) + joint."""
    return [(quat(solved[n][0]), solved[n][1], solved[n][2]) for n in bones]
