"""One parametric, skinned 1960s person. Two meshes: `body` (clothes, limbs) and `face` (head, hair, morphs).
Same skeleton and rest pose for everybody, so every animation clip works on every character."""
from lib import *

BONES = {  # name: (parent, head, tail)
    'hips': (None, (0, 0, .93), (0, 0, 1.03)), 'spine': ('hips', (0, 0, 1.03), (0, 0, 1.18)), 'chest': ('spine', (0, 0, 1.18), (0, 0, 1.42)),
    'neck': ('chest', (0, 0, 1.42), (0, 0, 1.49)), 'head': ('neck', (0, 0, 1.49), (0, 0, 1.78)),
}
AD = Vector((.2, 0, -.98)).normalized()
SH = Vector((.178, .005, 1.375)); EL = SH + AD * .272; WR = EL + AD * .245; HE = WR + AD * .1
for s, S in ((1, 'L'), (-1, 'R')):
    fx = lambda v, s=s: (v.x * s, v.y, v.z)
    BONES['arm' + S] = ('chest', fx(SH), fx(EL)); BONES['fore' + S] = ('arm' + S, fx(EL), fx(WR)); BONES['hand' + S] = ('fore' + S, fx(WR), fx(HE))
    BONES['thigh' + S] = ('hips', (.088 * s, 0, .9), (.092 * s, -.005, .49)); BONES['shin' + S] = ('thigh' + S, (.092 * s, -.005, .49), (.094 * s, .012, .09)); BONES['foot' + S] = ('shin' + S, (.094 * s, .012, .09), (.1 * s, -.12, .03))
HC = Vector((0, -.012, 1.622)); HS = 1.17          # head centre and stylisation scale
for s, S in ((1, 'L'), (-1, 'R')): BONES['eye' + S] = ('head', (.0365 * HS * s, HC.y - .088 * HS, HC.z + .008 * HS), (.0365 * HS * s, HC.y - .14 * HS, HC.z + .008 * HS))
MORPHS = ('blink', 'open', 'smile', 'sad', 'browUp', 'browDown')
SKIN = {'a': '#f0c3a0', 'b': '#dfa57c', 'c': '#c98c62', 'd': '#9d6743', 'f': '#f7d6bd'}

def armature():
    a = bpy.data.armatures.new('rig'); o = bpy.data.objects.new('rig', a); bpy.context.scene.collection.objects.link(o)
    bpy.context.view_layer.objects.active = o; bpy.ops.object.mode_set(mode='EDIT')
    for n, (p, h, t) in BONES.items():
        b = a.edit_bones.new(n); b.head = h; b.tail = t; b.roll = 0
        if p: b.parent = a.edit_bones[p]
    bpy.ops.object.mode_set(mode='OBJECT'); return o

def lerp_knots(K, z):
    if z <= K[0][0]: return K[0][1:]
    for a, b in zip(K, K[1:]):
        if z <= b[0]:
            t = (z - a[0]) / (b[0] - a[0]); t = t * t * (3 - 2 * t) * .5 + t * .5
            return tuple(x + (y - x) * t for x, y in zip(a[1:], b[1:]))
    return K[-1][1:]

MALE = [(.80, .150, .105, 0), (.90, .158, .115, .004), (1.0, .150, .108, 0), (1.1, .152, .108, -.004), (1.22, .178, .120, -.006), (1.31, .188, .117, -.003), (1.355, .176, .107, .002), (1.39, .150, .093, .005), (1.42, .112, .079, .006), (1.445, .076, .068, .006), (1.47, .056, .058, .004)]
FEMALE = [(.80, .158, .112, .004), (.90, .166, .124, .008), (1.0, .138, .106, .002), (1.08, .114, .088, 0), (1.17, .132, .1, -.008), (1.23, .15, .122, -.016), (1.30, .157, .106, -.004), (1.35, .15, .094, .002), (1.385, .126, .081, .005), (1.415, .092, .068, .006), (1.442, .06, .056, .006), (1.47, .045, .047, .004)]

def person(P):
    """P is a dict of looks (see people.py). Returns [objects]."""
    fem = P.get('f', False); W = P.get('w', 1.0); belly = P.get('belly', 0.0); K = FEMALE if fem else MALE
    skin = rgb(P['skin'] if P['skin'].startswith('#') else SKIN[P['skin']])
    B = Geo(); F = Geo(MORPHS); N = 2.5

    def prof(z, off=0.0, flare=0.0):
        w, d, cy = lerp_knots(K, z); k = 1 + (W - 1) * smooth(1.46, 1.36, z)
        b = belly * math.exp(-((z - 1.05) / .12) ** 2)
        return w * k + off + flare + b * .35, d * k + off + flare + b * .5, cy - b * .5
    def front(x, z, off=0.0, base=0.0, flare=0.0):
        w, d, cy = prof(z, base, flare); t = min(.985, abs(x) / w)
        y = cy - d * (1 - t ** N) ** (1 / N)
        n = Vector((math.copysign(t ** (N - 1) / w, x), -((1 - t ** N) ** (1 / N)) ** (N - 1) / d, 0)).normalized()
        return Vector((x, y, z)) + n * off
    def tw(z, x=0):
        h = smooth(1.03, .95, z); c = smooth(1.08, 1.24, z); s = max(0, 1 - h - c); w = {'hips': h, 'spine': s, 'chest': c}
        nk = smooth(1.43, 1.47, z)
        if nk: w = {'chest': 1 - nk, 'neck': nk}
        if z < .93:
            t = smooth(.93, .7, z) * .85; side = smooth(-.07, .07, x)
            w = {'hips': 1 - t, 'thighL': t * side, 'thighR': t * (1 - side)}
        return {k: v for k, v in w.items() if v > 0}
    def shell(z0, z1, off, col, nz=14, flare=lambda z: 0, seg=28, wfn=None, gap=None, geo=None):
        """Garment wrapped round the torso. gap(z) = half-angle left open at the front."""
        rows = []
        for i in range(nz + 1):
            z = z0 + (z1 - z0) * i / nz; w, d, cy = prof(z, off, flare(z)); g = gap(z) if gap else 0; row = []
            for k in range(seg + (1 if gap else 0)):
                a = -math.pi / 2 + g + (2 * math.pi - 2 * g) * k / seg
                ca, sa = math.cos(a), math.sin(a); e = 2 / N
                row.append((w * math.copysign(abs(ca) ** e, ca), cy + d * math.copysign(abs(sa) ** e, sa), z))
            rows.append(row)
        return (geo or B).grid(rows, col, wfn or (lambda r, k, p: tw(p[2], p[0])), wrap=not gap)
    def patch(xz, off, col, base, flare=lambda z: 0, geo=None):
        """xz: rows of (x, z) laid over the chest."""
        return B.grid([[front(x, z, off, base, flare(z)) for x, z in r] for r in xz], col, lambda r, k, p: tw(p[2], p[0]))

    def hips():
        rows = []
        for i in range(6):
            row = []
            for k in range(28):
                a = -math.pi / 2 + 2 * math.pi * k / 28; ca, sa = math.cos(a), math.sin(a); z = (.815 + .085 * abs(ca) ** .8) * (1 - i / 5) + .985 * i / 5; w, d, cy = prof(z, .006); e = 2 / N
                row.append((w * math.copysign(abs(ca) ** e, ca), cy + d * math.copysign(abs(sa) ** e, sa) * (.86 if i == 0 else 1), z))
            rows.append(row)
        B.grid(rows, bc, lambda r, k, p: tw(p[2], p[0]), wrap=True)
    top, tc = P['top']; bot, bc = P.get('bottom', ('trousers', '#333')); shirt = P.get('shirt', '#e9e4d8'); off = 0.004
    dress = bot in ('skirt', 'dress')
    # --- torso ---------------------------------------------------------------------------------
    jacket = top in ('suit', 'coat', 'lab', 'cardigan', 'leather', 'blouson', 'uniform')
    if jacket:
        off = {'coat': .022, 'lab': .018, 'cardigan': .014, 'blouson': .02, 'leather': .018}.get(top, .015)
        z0 = {'suit': .80, 'uniform': .82, 'coat': .47, 'lab': .5, 'cardigan': .84, 'leather': .9, 'blouson': .94}[top]
        fl = (lambda z: smooth(.98, .45, z) * (.05 if not fem else .075)) if z0 < .7 else (lambda z: smooth(.95, .8, z) * .008 + (-.006 if top == 'blouson' and z < .96 else 0))
        shell(z0, 1.43, off, tc, nz=20 if z0 < .7 else 14, flare=fl)
        shell(z0 + .003, z0 + .05, off - .012, mix(tc, '#000000', .6), nz=1, flare=fl)
        v0 = {'suit': 1.13, 'uniform': 1.3, 'coat': 1.2, 'lab': 1.2, 'cardigan': 1.12, 'leather': 1.16, 'blouson': 1.2}[top]; hw = .062
        ins = P.get('inner', shirt)
        rows = [[((-1 + 2 * k / 6) * (hw * ((z - v0) / (1.425 - v0)) ** .8 + .001), z) for k in range(7)] for z in [v0 + (1.425 - v0) * i / 7 for i in range(8)]]
        patch(rows, .003, ins, off)
        lw = {'suit': .04, 'coat': .055, 'lab': .036, 'uniform': .03, 'cardigan': .014, 'leather': .045, 'blouson': .03}[top]; lc = mix(tc, '#ffffff' if P.get('lightlapel') else '#000000', .12)
        for s in (1, -1):
            rows = []
            for i in range(8):
                t = i / 7; z = v0 + (1.42 - v0) * t; xi = hw * t ** .8; o = lw * math.sin(min(1, t * 1.25 + .1) * math.pi) ** .6 + .006
                rows.append([(s * xi, z), (s * (xi + o), z - .008)])
            B.grid([[front(x, z, .008 if k == 0 else .005, off) for k, (x, z) in enumerate(r)] for r in rows], lc, lambda r, k, p: tw(p[2], p[0]), flip=s < 0)
        # front edge and buttons
        zb = max(z0, .5)
        patch([[(-.004, z), (.004, z)] for z in [zb + .01 + (v0 - zb - .01) * i / 8 for i in range(9)]], .002, mix(tc, '#000000', .45), off, fl)
        for z in ([v0 - .02, v0 - .12] if top != 'uniform' else [1.26, 1.18, 1.1, 1.02]) + ([v0 - .22, v0 - .34] if z0 < .7 else []):
            B.ball(front(.018 if top != 'uniform' else 0, z, .004, off, fl(z)), (.009, .005, .009), P.get('button', mix(tc, '#000000', .55)), tw(z), 8, 4)
        for s in (1, -1):   # pocket flaps
            if top in ('suit', 'coat', 'lab', 'uniform', 'cardigan'):
                z = 1.0 if top != 'cardigan' else .95
                patch([[(s * .06, z), (s * .115, z + .004)][::s], [(s * .06, z + .02), (s * .115, z + .024)][::s]], .004, mix(tc, '#000000', .22), off, fl)
        if P.get('hanky'): patch([[(.07, 1.27), (.1, 1.272)], [(.072, 1.295), (.098, 1.29)]], .005, P['hanky'], off)
    elif top in ('shirt', 'worker', 'turtle', 'blouse', 'dress', 'tunic', 'vest', 'undershirt'):
        off = .008 if top != 'turtle' else .006
        zt = {'undershirt': 1.36, 'dress': 1.385}.get(top, 1.435)
        shell(.83 if top in ('worker', 'tunic', 'dress') else .92, zt, off, tc, nz=14)
        if top in ('undershirt', 'dress'): shell(zt - .004, 1.47, .001, skin, nz=6)
        if top in ('shirt', 'worker', 'blouse', 'vest'):
            patch([[(-.009, z), (.009, z)] for z in [.96 + .45 * i / 8 for i in range(9)]], .002, mix(tc, '#000000', .14), off)
            for z in (1.0, 1.08, 1.16, 1.24, 1.32): B.ball(front(0, z, .004, off), (.006, .003, .006), P.get('button', '#efe8da'), tw(z), 6, 3)
        if top == 'vest':
            vc = P.get('vest', '#3a2f28'); shell(.94, 1.4, .017, vc, nz=10, gap=lambda z: .1 + smooth(1.12, 1.38, z) * .5)
        if top == 'worker':
            for s in (1, -1): patch([[(s * .05, 1.21), (s * .11, 1.21)][::s], [(s * .05, 1.27), (s * .11, 1.27)][::s]], .004, mix(tc, '#000000', .18), off)
    # collar, tie, scarf
    if top in ('suit', 'coat', 'uniform', 'shirt', 'worker', 'vest', 'lab', 'leather', 'blouson') and not P.get('nocollar'):
        cc = {'shirt': tc, 'worker': tc, 'vest': tc}.get(top, shirt); nk = [(.066 if not fem else .056, .064 if not fem else .055)] * 2
        B.tube([(0, .002, 1.42), (0, .012, 1.468)], [(nk[0][0] + .006, nk[0][1] + .008), nk[1]], cc, lambda r, k, p: {'chest': .6, 'neck': .4}, seg=16, cap=(False, False))
        for s in (1, -1):
            B.grid([[front(s * .008, 1.432, .012, off), front(s * .05, 1.452, .006, off)], [front(s * .036, 1.375, .014, off), front(s * .066, 1.415, .01, off)]], mix(cc, '#000000', .05), {'chest': 1}, flip=s > 0)
    if P.get('tie'):
        t = P['tie']; patch([[(-hw_, z), (hw_, z)] for z, hw_ in ((1.14, .004), (1.18, .022), (1.38, .014), (1.4, .011))] if P.get('tielong', True) else [], .007, t, off)
        B.ball(front(0, 1.415, .009, off), (.016, .01, .015), mix(t, '#000000', .15), {'chest': 1}, 8, 6)
    if P.get('bowtie'):
        for s in (1, -1): B.ball(front(s * .022, 1.425, .012, off), (.024, .009, .015), P['bowtie'], {'chest': 1}, 8, 6)
    if P.get('scarf'):
        B.tube([(0, .002, 1.412), (0, .004, 1.44), (0, .006, 1.468)], [(.088, .088), (.094, .094), (.076, .078)], P['scarf'], {'chest': .6, 'neck': .4}, seg=18, cap=(False, False))
        patch([[(-.03, z), (.012, z)] for z in (1.24, 1.3, 1.36, 1.42)], .016, mix(P['scarf'], '#000000', .1), off)
    if P.get('beads'):
        for i in range(15):
            a = -math.pi * i / 14; x = .068 * math.cos(a); z = 1.425 + .062 * math.sin(a); B.ball(front(x, z, .008, off), .0085, P['beads'], tw(z), 8, 5)
    if top == 'turtle': B.tube([(0, .004, 1.43), (0, .003, 1.46), (0, .003, 1.487)], [(.078, .076), (.069, .069), (.064, .065)] if not fem else [(.066, .064), (.057, .057), (.052, .053)], mix(tc, '#000000', .06), {'chest': .4, 'neck': .6}, seg=16, cap=(False, False))
    if top == 'tunic' or P.get('armor'):   # ancient Rome costume
        ac = P.get('armor', '#b98a3d'); rows = []
        for i in range(19):
            z = .99 + .415 * i / 18; row = []
            for k in range(40):
                a = -math.pi / 2 + 2 * math.pi * k / 40; w, d, cy = prof(z, .02); e = 2 / N; ca, sa = math.cos(a), math.sin(a); x = w * math.copysign(abs(ca) ** e, ca)
                b = 0
                if sa < 0:
                    b = .022 * math.exp(-((abs(x) - .072) / .05) ** 2 - ((z - 1.265) / .05) ** 2) + .009 * sum(math.exp(-((abs(x) - .03) / .024) ** 2 - ((z - q) / .02) ** 2) for q in (1.17, 1.115, 1.06)) - .006 * math.exp(-(x / .008) ** 2) * (z < 1.3)
                row.append((x, cy + d * math.copysign(abs(sa) ** e, sa) - b, z))
            rows.append(row)
        B.grid(rows, lambda r, k, p: mix(ac, '#5a3a10', .55 if r in (0, 1, 18) else 0), lambda r, k, p: tw(p[2], p[0]), wrap=True)
        for i in range(18):
            a = 2 * math.pi * i / 18; w, d, cy = prof(.98, .024); p = Vector((w * math.cos(a), cy + d * math.sin(a), .0)); q = Vector((-math.sin(a), math.cos(a), 0)) * .024
            B.grid([[p * 1.24 + Vector((0, 0, .69)) - q, p * 1.24 + Vector((0, 0, .69)) + q], [p + Vector((0, 0, .98)) - q * .9, p + Vector((0, 0, .98)) + q * .9]], mix('#7a2c1f', '#000000', .18 * (i % 2)), lambda r, k, pp: tw(pp[2], pp[0]))
        cape = P.get('cape')
        if cape:
            rows = []
            for i in range(10):
                t = i / 9; z = 1.4 - t * .95; row = []
                for k in range(13):
                    u = -1 + k / 6; row.append(((.17 + .09 * t) * u, .1 + .06 * t + .035 * math.cos(u * 9) * t + .02 * (1 - u * u), z))
                rows.append(row)
            B.grid(rows, cape, lambda r, k, p: tw(max(p[2], .7), p[0]) if r else {'chest': 1}); B.grid([[Vector(p) + Vector((0, .006, 0)) for p in r] for r in rows], mix(cape, '#000000', .3), lambda r, k, p: tw(max(p[2], .7), p[0]) if r else {'chest': 1}, flip=True)
    if P.get('apron'):
        a = P['apron']; patch([[(-hw_ + 2 * hw_ * k / 6, z) for k in range(7)] for z, hw_ in ((.62, .15), (.75, .15), (.9, .145), (1.0, .13), (1.02, .085), (1.28, .07))], .008, a, off + .006, lambda z: smooth(.98, .5, z) * .06)
    if P.get('tape'):   # tailor's measuring tape
        for s in (1, -1): patch([[(s * .05 - .009, z), (s * .05 + .009, z)] for z in [1.0 + .42 * i / 6 for i in range(7)]], .006, '#e8c64a', off + .004)
    if P.get('badge'): B.ball(front(.085, 1.28, .006, off), (.014, .005, .016), '#d9b24a', {'chest': 1}, 8, 5)
    if P.get('braces'):
        for s in (1, -1): patch([[(s * .062 - .01, z), (s * .062 + .01, z)] for z in [.98 + .42 * i / 6 for i in range(7)]], .004, P['braces'], off)
    # neck
    nr = (.058, .062) if not fem else (.047, .051); nr = (nr[0] * (1 + (W - 1) * .6), nr[1] * (1 + (W - 1) * .6))
    B.tube([(0, .006, 1.4), (0, .004, 1.45), (0, .002, 1.56)], [nr, nr, nr], skin, lambda r, k, p: [{'chest': 1}, {'neck': 1}, {'head': 1}][r], seg=14, cap=(False, False))
    # --- legs ----------------------------------------------------------------------------------
    for s, S in ((1, 'L'), (-1, 'R')):
        H, Kn, An = Vector((.088 * s, 0, .9)), Vector((.092 * s, -.005, .49)), Vector((.094 * s, .012, .09))
        bare = dress or bot in ('roman', 'shorts'); lc = P.get('stockings', skin) if bare else bc
        if bot == 'roman': lc = skin
        pts = [Vector((.084 * s, .004, .93)), H - Vector((0, 0, .09)), H.lerp(Kn, .6), Kn, Kn.lerp(An, .3), Kn.lerp(An, .7), An]
        r = [(.092, .108), (.086, .098), (.07, .078), (.058, .062), (.055, .064), (.042, .046), (.036, .04)] if bare else [(.076, .106), (.082, .102), (.078, .086), (.07, .076), (.068, .074), (.066, .072), (.066, .074)]
        if fem and not bare: r = [(a * .94, b * .96) for a, b in r]
        r = [(a * (1 + (W - 1) * .6), b * (1 + (W - 1) * .6)) for a, b in r]
        lw_ = [{'hips': .8, 'thigh' + S: .2}, {'hips': .15, 'thigh' + S: .85}, {'thigh' + S: 1}, {'thigh' + S: .5, 'shin' + S: .5}, {'shin' + S: 1}, {'shin' + S: 1}, {'shin' + S: 1}]
        B.tube(pts, r, lambda rr, k, p, lc=lc, bare=bare: mix(lc, '#000000', .1 if (not bare and k in (3, 9) and False) else 0), lambda rr, k, p, lw_=lw_: lw_[rr], seg=12, cap=(False, True))
        # shoes
        sc = P.get('shoes', '#1c1714'); heel = P.get('heels', 0); fw = {'foot' + S: 1}; A = An
        if bot == 'roman':
            B.tube([A + Vector((0, .02, .1)), A + Vector((0, .01, -.04)), A + Vector((.002 * s, -.06, -.06)), A + Vector((.006 * s, -.14, -.072))], [(.045, .047), (.042, .05), (.042, .026), (.034, .016)], '#6b4425', fw, seg=10, up=(0, 0, 1))
        elif P.get('boots'):
            B.tube([(A.x, A.y, .36), (A.x, A.y, .2), (A.x, A.y, .08)], [(.06, .066), (.06, .064), (.05, .058)], P['boots'], lambda rr, k, p: {'shin' + S: 1} if rr < 2 else fw, seg=12, cap=(True, False)); sc = P['boots']
        if bot != 'roman':
            zz = heel
            B.tube([(A.x, .062, .05 + zz), (A.x, .03, .06 + zz), (A.x, -.04, .052 + zz * .6), (A.x + .004 * s, -.11, .034), (A.x + .004 * s, -.16, .026), (A.x + .003 * s, -.185, .02)], [(.03, .03), (.04, .045 if not fem else .034), (.044, .042 if not fem else .03), (.047, .031 if not fem else .024), (.038, .024), (.014, .012)], sc, fw, seg=10, up=(0, 0, 1))
            if not fem: B.tube([(A.x, .07, .012), (A.x, -.04, .012), (A.x + .004 * s, -.12, .01), (A.x + .003 * s, -.19, .01)], [(.034, .012), (.044, .012), (.05, .01), (.02, .01)], mix(sc, '#000000', .6), fw, seg=8, up=(0, 0, 1), pw=4)
            elif heel: B.tube([(A.x, .055, .06 + zz), (A.x, .06, .0)], [.022, .009], sc, fw, seg=7)
        if P.get('spats'): pass
    if not dress and bot != 'roman': hips(); shell(.968, 1.0, .013, P.get('belt', '#2a1c12'), nz=1, seg=24)
    if dress:
        z0 = P.get('hem', .5); full = P.get('full', .05); shell(z0, .99, .012, (lambda r, k, p: mix(bc, '#000000', .12 * (k % 2))) if full > .08 else bc, nz=9, flare=lambda z: smooth(1.0, z0, z) * full + smooth(1.0, .92, z) * .004, seg=28)
        shell(z0, z0 + .03, .004, mix(bc, '#000000', .6), nz=1, flare=lambda z: full, seg=28)
        if P.get('belt'): shell(1.0, 1.03, .014, P['belt'], nz=1)
    if bot == 'roman': shell(.64, .99, .008, P.get('tunic', '#c9bfa8'), nz=6, flare=lambda z: smooth(1.0, .6, z) * .022)
    # --- arms ----------------------------------------------------------------------------------
    sl = P.get('sleeve', 'long' if top not in ('undershirt', 'tunic', 'dress') else 'none'); ac = tc if top != 'vest' else P.get('shirt', tc)
    if top == 'vest': ac = tc
    if top == 'tunic': ac = P.get('tunic', '#c9bfa8')
    thick = {'coat': 1.22, 'lab': 1.15, 'suit': 1.12, 'uniform': 1.12, 'blouson': 1.25, 'leather': 1.15, 'cardigan': 1.1}.get(top, 1.0) * (1 + (W - 1) * .7) * (.86 if fem else 1)
    for s, S in ((1, 'L'), (-1, 'R')):
        fx = lambda v: Vector((v.x * s, v.y, v.z)); sh, el, wr, he = fx(SH), fx(EL), fx(WR), fx(HE); d = (el - sh).normalized()
        inn = Vector((-s, 0, 0))
        def tb(t): return sh + d * t
        L = .272 + .245
        def aw(t):
            c = smooth(.05, -.045, t); f = smooth(.225, .32, t); return {k: v for k, v in {'chest': c, 'arm' + S: max(0, 1 - c - f), 'fore' + S: f}.items() if v > 0}
        ts = [-.055, -.035, 0, .05, .14, .23, .272, .32, .4, .49, .512]; rr = [.04, .05, .056, .056, .052, .049, .048, .046, .042, .033, .027]
        LEAD = {-.055: Vector((-.075 * s, 0, -.012)), -.035: Vector((-.036 * s, 0, -.004)), 0: Vector((-.008 * s, 0, -.016))}   # the cap of the shoulder runs sideways, then down
        def tb(t): return sh + LEAD[t] if t in LEAD else sh + d * t
        end = {'long': .498, 'roll': .3, 'short': .15, 'none': 0}[sl]
        # skin arm, only where it shows
        if sl != 'long':
            t2 = [t for t in ts if t >= end - .06]; B.tube([tb(t) for t in t2], [r * .86 * (1 + (W - 1) * .7) * (.86 if fem else 1) for t, r in zip(ts, rr) if t in t2], skin, lambda r, k, p, t2=t2: aw(t2[r]), seg=10, cap=(True, True))
        if sl != 'none':
            t2 = [t for t in ts if t < end] + [end]; r2 = [float(np.interp(t, ts[:-1] + [.52], rr[:-1] + [.036])) * thick for t in t2]
            B.tube([tb(t) for t in t2], r2, ac, lambda r, k, p, t2=t2: aw(t2[r]), seg=12, cap=(True, True))
            if sl in ('roll', 'short') : B.tube([tb(end - .022), tb(end + .004)], [r2[-1] + .006] * 2, mix(ac, '#000000', .1), aw(end), seg=12)
            elif jacket and top != 'cardigan': B.tube([tb(.49), tb(.51)], [.036 * (.88 if fem else 1)] * 2, shirt, aw(.5), seg=10)
        # hand: palm, four fingers, thumb, gently curled
        hb = {'hand' + S: 1}; sc_ = .9 if fem else 1.05; dn = (he - wr).normalized(); fr = Vector((0, -1, 0)); out = fx(Vector((1, 0, 0))); hc = P.get('gloves', skin)
        out = (out - dn * out.dot(dn)).normalized()
        B.tube([wr - dn * .012, wr + dn * .012, wr + dn * .045 * sc_, wr + dn * .082 * sc_], [(.021, .026), (.021, .031), (.017, .04), (.014, .038)], hc, lambda r, k, p: {'fore' + S: .5, 'hand' + S: .5} if r == 0 else hb, seg=10, up=fr)
        for i, (off_, ln) in enumerate(((.029, .05), (.01, .057), (-.01, .054), (-.028, .042))):
            b = wr + dn * .078 * sc_ + fr * off_ * sc_; m1 = b + dn * ln * .5 * sc_ - out * .004; m2 = b + dn * ln * sc_ - out * .016
            B.tube([b, m1, m2], [.0092 * sc_, .0086 * sc_, .0066 * sc_], hc, hb, seg=6)
        b = wr + dn * .026 * sc_ + fr * .026; B.tube([b, b + dn * .024 + fr * .02 - out * .006, b + dn * .05 + fr * .024 - out * .014], [.0125 * sc_, .0105 * sc_, .0078 * sc_], hc, hb, seg=6)
        if P.get('watch') and s > 0: B.tube([wr - dn * .022, wr - dn * .004], [.029, .029], '#c9a24a', {'fore' + S: 1}, seg=10)
        if P.get('armband') and s > 0: B.tube([tb(.1), tb(.15)], [.056 * thick] * 2, P['armband'], aw(.12), seg=12)

    head(F, P, skin, fem)
    arm = armature(); objs = []
    body = B.mesh('body', ao=P.get('ao', 26), ao_dist=.13); face = F.mesh('face', ao=P.get('ao', 26), ao_dist=.09)
    for o in (body, face):
        o.data.materials.append(vc_material()); o.parent = arm; m = o.modifiers.new('arm', 'ARMATURE'); m.object = arm; objs.append(o)
    print(P.get('id'), 'verts', len(B.v), len(F.v), 'tris', sum(len(f) - 2 for f in B.f), sum(len(f) - 2 for f in F.f))
    return arm, body, face

# ------------------------------------------------------------------------------------------------
def head(F, P, skin, fem):
    hw = {'head': 1}; jaw = P.get('jaw', .8 if fem else 1.0); fat = P.get('fat', 0.0); chin = P.get('chin', 0.0); long = P.get('long', 1.0)
    G = lambda x, s: math.exp(-(x / s) ** 2)
    def surf(u, v, th=0.0):
        """u: azimuth, 0 = front, + = character's left; v: elevation. Point on the skull, pushed out by th."""
        cu, su, cv, sv = math.cos(u), math.sin(u), math.cos(v), math.sin(v)
        x, y, z = .1 * su * cv, -.118 * cu * cv, .138 * sv * (long if sv < 0 else 1)
        lo = smooth(.0, -.95, sv); fr = max(0, cu)
        x *= 1 - lo * (.36 - .16 * (jaw - .8) / .2 * 1.0 - fat * .3) * (.45 + .55 * fr)
        y = y * (1 - lo * .1 * fr) - lo * fr * .004 + lo * max(0, -cu) * -.02
        z -= 0
        c = G(u, .45) * G(sv + .86, .2); y -= c * (.012 + chin); z -= c * .003                                       # chin
        x += math.copysign(1, su) * (.004 + fat * .012) * G(abs(u) - .85, .4) * G(sv + .16, .25)                      # cheekbones
        y -= (.005 + fat * .006) * G(abs(u) - .55, .3) * G(sv + .22, .2)
        ey = G(abs(x) - .037, .024) * G(z - .007, .02) * (cu > 0); y += .014 * ey                                     # eye sockets
        y -= .0045 * G(z - .034, .012) * G(abs(x) - .03, .035) * (cu > 0) * (1.0 if not fem else .3)                  # brow ridge
        y += .006 * G(x, .03) * G(z - .018, .012) * (cu > 0)
        n = Vector((x / .1 ** 2, y / .118 ** 2, z / .138 ** 2)).normalized()
        return HC + (Vector((x, y, z)) + n * th) * HS
    # skull: denser at the front
    us = [-math.pi + 2 * math.pi * k / 40 for k in range(40)]; us = [u - .42 * math.sin(u) for u in us]
    vs = [math.pi / 2 * math.sin(math.pi / 2 * t) if False else math.pi / 2 * t for t in np.linspace(1, -1, 31)]
    stub = P.get('stubble', 0); blush = P.get('blush', .22 if fem else .1); sh = rgb(P.get('stubblec', '#5a4a44'))
    def fcol(r, k, p):
        q = (Vector(p) - HC) / HS; c = skin
        if q.y < .02:
            c = mix(c, '#d9685a', blush * G(abs(q.x) - .052, .022) * G(q.z + .026, .02) * (q.y < 0))
            c = mix(c, '#d9685a', .16 * G(q.x, .02) * G(q.z + .02, .02))
            if stub: c = mix(c, sh, stub * smooth(-.03, -.06, q.z) * smooth(.02, -.02, q.y))
            c = mix(c, '#8a4a3a', .2 * G(abs(q.x) - .037, .02) * G(q.z - .004, .018))
        return c
    F.grid([[surf(u, v) for u in us] for v in vs], fcol, hw, wrap=True)
    bvh = BVHTree.FromPolygons(F.v, F.f)
    def on(x, z, o=0.0):
        """Point on the front of the face at head-local (x, z)."""
        r = bvh.ray_cast(HC + Vector((x * HS, -.5, z * HS)), Vector((0, 1, 0)))
        if r[0] is None: return HC + Vector((x, 0, z)) * HS
        n = r[1] if r[1].y < 0 else -r[1]; return r[0] + n * o * HS
    # ears
    for s in (1, -1):
        c = HC + Vector((.0975 * s, .008, -.004)) * HS; R = Matrix.Rotation(-.35 * s, 3, 'Z') @ Matrix.Rotation(.2, 3, 'X')
        F.ball(c, (.0095 * HS, .0185 * HS, .03 * HS), skin, hw, 10, 8, R); F.ball(c + Vector((.007 * s, -.003, .002)), (.006 * HS, .011 * HS, .019 * HS), mix(skin, '#8a3a2a', .35), hw, 8, 6, R)
        if P.get('earrings'): F.ball(c + Vector((.004 * s, -.004, -.042)), .0085, P['earrings'], hw, 8, 6)
    # nose
    ns = P.get('nose', 1.0); nb = P.get('nosew', 1.0); top_, tip = on(0, .012, -.004), on(0, -.03, 0)
    out = Vector((0, -1, 0)); tipp = tip + out * .021 * HS * ns
    pts = [top_, top_.lerp(tipp, .35) + out * .003 * P.get('hook', 1), top_.lerp(tipp, .72) + out * .0035 * P.get('hook', 1), tipp, tip + out * .012 * HS + Vector((0, 0, -.011 * HS)), tip + Vector((0, 0, -.014 * HS))]
    F.tube(pts, [(.007 * HS, .008 * HS), (.0085 * HS * nb, .011 * HS), (.0105 * HS * nb, .012 * HS), (.0125 * HS * nb, .011 * HS), (.011 * HS * nb, .008 * HS), (.009 * HS, .004 * HS)], lambda r, k, p: mix(skin, '#c8604a', .06 * r), hw, seg=10, up=(0, -1, 0), cap=(False, True))
    for s in (1, -1): F.ball(tip + Vector((.0105 * s * nb, -.0045, -.004)) * HS, (.0075 * HS, .0085 * HS, .007 * HS), mix(skin, '#c8604a', .14), hw, 8, 6)
    # eyes
    er = .0208 * HS * (1.06 if fem else 1); lidc = P.get('lid', mix(skin, '#8a4a3a', .16))
    for s, S in ((1, 'L'), (-1, 'R')):
        c = Vector(BONES['eye' + S][1]); c = Vector((c.x, on(.0365 * s, .008).y + er * .42, c.z)); ew = {'eye' + S: 1}; iris = P.get('eye', '#4a3524'); rows = []; cols = []
        for a, col in ((0, '#080606'), (.27, '#080606'), (.28, mix(iris, '#ffffff', .22)), (.56, iris), (.61, mix(iris, '#000000', .65)), (.64, '#f3eee6'), (.85, '#f3eee6'), (1.25, '#dcd2c8'), (1.6, '#c9b8ac')):
            rows.append([c + er * Vector((math.sin(a) * math.cos(t), -math.cos(a), math.sin(a) * math.sin(t))) for t in [2 * math.pi * k / 16 for k in range(16)]]); cols.append(col)
        ids = F.grid(rows, lambda r, k, p: cols[r], ew, wrap=True, flip=False); [F.noao.update(r) for r in ids]
        ids = F.ball(c + er * Vector((.2 * s + .06, -.985, .26)), (er * .1, er * .04, er * .1), '#ffffff', ew, 6, 4); [F.noao.update(r) for r in ids]
        def lid(b0, b1, bc, R, col, edge=None, n=5):
            rows, dl = [], []
            for i in range(n + 1):
                t = i / n; row, dr = [], []
                for k in range(11):
                    al = math.radians(-82 + 164 * k / 10) ; m = math.cos(al) ** .35
                    pt = lambda b: c + R * Vector((math.sin(al), -math.cos(al) * math.cos(b), math.cos(al) * math.sin(b)))
                    bt = math.radians(b0 + (b1 * m + (-4) * (1 - m) - b0) * t); bb = math.radians(b0 + (bc * m + (-4) * (1 - m) - b0) * t)
                    row.append(pt(bt)); dr.append(pt(bb) - pt(bt))
                rows.append(row); dl.append(dr)
            ids = F.grid(rows, (lambda r, k, p: edge if edge and r == n else col), hw, flip=b0 < 0)
            for r in range(n + 1):
                for k in range(11): F.morph('blink', ids[r][k], dl[r][k]); 
        lz = P.get('lidrest', 27); lid(118, lz, -18, er * 1.075, lidc, '#1a1210' if fem else mix(lidc, '#2a1a14', .6)); lid(-110, -33, -20, er * 1.06, mix(skin, '#8a4a3a', .12), mix(skin, '#5a2a20', .45), 3)
        if fem:   # lash wing
            pts = []
            for k in range(6):
                al = math.radians(18 + 13 * k) * s; m = max(.05, math.cos(al)) ** .35; b = math.radians(lz * m - 4 * (1 - m)); q = Vector((math.sin(al), -math.cos(al) * math.cos(b), math.cos(al) * math.sin(b))); pts.append((c + q * er * 1.09, c + q * er * (1.1 + .06 * k) + Vector((.0012 * k * s, 0, .0012 * k))))
            ids = F.grid([[a for a, _ in pts], [b for _, b in pts]], '#15100e', hw, flip=s > 0); ids2 = F.grid([[a for a, _ in pts], [b for _, b in pts]], '#15100e', hw, flip=s < 0)
            for g in (ids, ids2):
                for r in g:
                    for i in r: F.morph('blink', i, (0, .004, -er * .85))
        # brow
        bt = P.get('browt', .0042 if fem else .0072); ba = P.get('brow', .0045 if fem else .001); bz = .038 if not fem else .043; hc = P.get('browc', P.get('haird', P['hair'][1])); up_, dn_ = [], []
        for k in range(8):
            t = k / 7; x = .014 + .046 * t; z = bz + ba * 2.4 * math.sin(t * math.pi * .8) - .006 * t * t; h = bt * (.55 + .45 * math.sin(math.pi * min(1, t * .7 + .25))) * (1 - .55 * t * t)
            up_.append(on(x * s, z + h, .0035)); dn_.append(on(x * s, z - h, .0015))
        mid = [(a + b) / 2 + Vector((0, -.0035, 0)) for a, b in zip(up_, dn_)]
        ids = F.grid([up_, mid, dn_], hc, hw, flip=s < 0)
        for r in range(3):
            for k in range(8):
                t = k / 7; F.morph('browUp', ids[r][k], (0, -.001, (.0105 - .003 * t) * HS)); F.morph('browDown', ids[r][k], (-.003 * s * (1 - t), -.002, (-.0095 * (1 - t) + .003 * t) * HS)); F.morph('sad', ids[r][k], (0, -.001, (.0085 * (1 - t) - .004 * t) * HS))
    # mouth
    mz = -.062 * long; mw = P.get('mouthw', .027 if fem else .03); lipc = P.get('lips', '#b3473f' if fem else mix(skin, '#8a3a30', .42)); full = P.get('lipf', 1.25 if fem else .85)
    prof_ = [(.0072, .0, 0), (.0042, .0048, 0), (.0004, .0035, 0), (-.0004, .0035, 1), (-.0055, .0052, 1), (-.0098, 0, 1)]; rows = []; n = 13
    for dz, o, _ in prof_:
        row = []
        for k in range(n):
            t = -1 + 2 * k / (n - 1); e = (1 - t * t) ** .7; bow = (.0014 * (1 - abs(abs(t) - .3) * 2) if dz > .003 else 0) * full
            row.append(on(t * mw, mz + dz * e * full + bow * e + .001 * t * t, o * e + .0008))
        rows.append(row)
    ids = F.grid(rows, lambda r, k, p: mix(lipc, '#3a1010', (.4 if r in (2, 3) else .08) if r < 4 else 0), hw)
    ins = F.grid([[Vector(p) + Vector((0, .0035, 0)) for p in rows[2]], [Vector(p) + Vector((0, .0045, 0)) for p in rows[3]]], '#2a0c0c', hw)
    teeth = F.grid([[Vector(p) + Vector((0, .0025, .0006)) for p in rows[2][3:-3]], [Vector(p) + Vector((0, .0025, -.0002)) for p in rows[2][3:-3]]], '#efe6d8', hw)
    for k in range(len(teeth[1])): F.morph('open', teeth[1][k], (0, 0, -.0042 * HS))
    def mm(i, k, low):
        t = -1 + 2 * k / (n - 1); e = 1 - t * t; a = abs(t)
        F.morph('open', i, (-.004 * t * HS, .002 if low else 0, (-.0165 * e if low else .0022 * e) * HS))
        F.morph('smile', i, (.0068 * t * a * HS, .004 * a * a, (.0098 * a ** 2.2 - .0025 * e) * HS)); F.morph('sad', i, (-.001 * t, 0, (-.0072 * a ** 2 + .0015 * e) * HS))
    for g in (ids, ins, teeth):
        for r in g: F.noao.update(r)
    for r in range(6):
        for k in range(n): mm(ids[r][k], k, prof_[r][2])
    for r in range(2):
        for k in range(n): mm(ins[r][k], k, r)
    # facial hair
    hd, hc = P['hair']; mc = P.get('beardc', hc)
    if P.get('moustache'):
        th = {'thin': .0032, 'big': .009, 'mid': .006}[P['moustache']]; wd = {'thin': .024, 'big': .038, 'mid': .028}[P['moustache']]; dr = .012 if P['moustache'] == 'big' else .004
        rows = [[on(wd * t, mz + .0165 + s_ * th * (1 - t * t * .55) - dr * t * t, o) for t in np.linspace(-1, 1, 11)] for s_, o in ((1, .001), (.2, .007), (-1, .003))]
        g = F.grid(rows, lambda r, k, p: mix(mc, '#000000', .12 * (k % 2)), hw)
        for r in g:
            for k, i in enumerate(r): F.morph('smile', i, (0, 0, .004 * abs(-1 + k / 5) * HS))
    if P.get('beard'):
        full_ = P['beard'] == 'full'; rows = []
        for i in range(9):
            v = math.radians(-8 - 78 * i / 8); row = []
            for k in range(21):
                u = math.radians(-98 + 196 * k / 20); q = surf(u, v); lx = (q - HC) / HS
                hole = G(lx.x, .03) * G(lx.z - mz + .002, .013); edge = smooth(0, .18, 1 - abs(-1 + k / 10)) * smooth(0, .1, i / 8)
                th = (.016 if full_ else .006) * edge * (1 - hole * 1.4) - .003 * (1 - edge) - (.006 if hole > .45 else 0) - (.02 * smooth(-.03, -.012, lx.z) * smooth(.055, .03, abs(lx.x)))
                row.append(surf(u, v, th))
            rows.append(row)
        F.grid(rows, lambda r, k, p: mix(mc, '#000000', .1 * ((r + k) % 2)), hw)
    if P.get('mole'): F.ball(on(*P['mole'], .001), .0028, '#3a1f18', hw, 6, 4)
    glasses(F, P, on, hw); hair(F, P, surf, hw, G); hats(F, P, surf, hw)

def glasses(F, P, on, hw):
    g = P.get('glasses')
    if not g: return
    st, fc, lens = (g + (None,))[:3]; ex, ez, y = .038 * HS, HC.z + .004 * HS, on(.0365, .008).y - .017
    sx, sz, pw, th = {'square': (.029, .02, 4, .0032), 'round': (.024, .024, 2, .0018), 'cat': (.03, .018, 3, .003), 'half': (.024, .013, 2.6, .0018), 'big': (.033, .025, 3.2, .0038)}[st]
    for s in (1, -1):
        rows, ring = [], []
        for k in range(20):
            a = 2 * math.pi * k / 20; ca, sa = math.cos(a), math.sin(a); e = 2 / pw; x = math.copysign(abs(ca) ** e, ca) * sx * HS; z = math.copysign(abs(sa) ** e, sa) * sz * HS
            if st == 'cat' and sa > 0: z += .009 * max(0, ca * s) ** 2; 
            if st == 'half': z -= .012
            ring.append(Vector((ex * s + x, y + .012 * (x * s / (sx * HS) + .2) ** 2 * .7, ez + z)))
        t = th * HS
        for k in range(20):
            p, q = ring[k], ring[k - 1]; c = Vector((ex * s, p.y, ez)); o = (p - c); o.y = 0; o.normalize(); rows.append([p + o * t, p + Vector((0, -t, 0)), p - o * t * .7, p + Vector((0, t, 0))])
        F.grid(rows + [rows[0]], fc, hw, wrap=True)
        if lens:
            i0 = [F.vert(p + Vector((0, -.0008, 0)), mix(lens, '#ffffff', .25 * smooth(ez - .02, ez + .02, p.z)), hw) for p in ring]; F.fan(i0, sum(ring, Vector()) / 20 + Vector((0, -.004, 0)), lens, hw)
        e_ = Vector((ex * s + sx * HS * s, ring[0].y + .004, ez + .004)); F.tube([e_, Vector((.108 * HS * s, HC.y - .02, ez + .006)), Vector((.107 * HS * s, HC.y + .03, ez - .004))], [t, t, t * .8], fc, hw, seg=6)
    F.tube([(-ex + sx * HS * .92, y + .001, ez + .003), (0, y - .003, ez + .006), (ex - sx * HS * .92, y + .001, ez + .003)], [th * HS] * 3, fc, hw, seg=6)

def hair(F, P, surf, hw, G):
    st, hc = P['hair']; D = math.radians; hi = mix(hc, '#ffffff', .16); lo = mix(hc, '#000000', .3)
    if st == 'none': return
    # hairline elevation by |azimuth| in degrees
    lines = {
        'short': [(0, 50), (28, 50), (48, 40), (62, 22), (76, 6), (84, -8), (94, 4), (112, -6), (140, -26), (180, -32)],
        'bald': [(0, 90), (40, 88), (58, 62), (66, 28), (76, 8), (84, -8), (94, 4), (112, -8), (140, -28), (180, -32)],
        'reced': [(0, 62), (22, 62), (40, 70), (56, 44), (66, 24), (78, 6), (84, -8), (94, 4), (112, -6), (140, -26), (180, -32)],
        'hang': [(0, 46), (24, 44), (44, 32), (58, 14), (68, -4), (80, -20), (100, -30), (130, -36), (180, -38)],
        'up': [(0, 48), (30, 46), (50, 32), (66, 14), (80, 4), (92, 8), (112, -8), (140, -26), (180, -34)],
    }
    kind = {'slick': 'short', 'side': 'short', 'curly': 'short', 'quiff': 'short', 'buzz': 'short', 'messy': 'short', 'bald': 'bald', 'reced': 'reced', 'bob': 'hang', 'flip': 'hang', 'long': 'hang', 'beehive': 'up', 'bun': 'up', 'pony': 'up', 'crop': 'up'}[st]
    L = lines[kind]; side = P.get('part', 1)
    def line(u):
        a = abs(math.degrees(u)); return D(float(np.interp(a, [x for x, _ in L], [y for _, y in L])))
    def th(u, v, t):
        a = math.degrees(u); ed = smooth(1.0, .86, t) if st not in ('bob', 'flip', 'long') else 1; top = max(0, math.sin(v)); fr = G(a, 55)
        if st == 'buzz': h = .005
        elif st == 'slick': h = .011 + .006 * top + .008 * G(a, 40) * G(math.degrees(v) - 62, 20)
        elif st == 'side': h = .013 + .012 * top * (1 + .5 * math.sin(D(a) * side)) + .01 * G(a - 20 * side, 40) * G(math.degrees(v) - 60, 20) - .012 * G(a + 34 * side, 5) * top
        elif st == 'quiff': h = .012 + .012 * top + .034 * G(a, 38) * G(math.degrees(v) - 62, 18)
        elif st in ('curly', 'messy'): h = .018 + .014 * top + (.007 if st == 'curly' else .006) * math.sin(u * 11 + v * 5) * math.sin(v * 13 + u * 3)
        elif st in ('bald', 'reced'): h = .009 + (.002 * top)
        elif st == 'beehive': h = .018 + .085 * smooth(.3, 1, top) * (1 - .25 * fr) + .02 * G(abs(a) - 100, 60)
        elif st in ('bun', 'pony'): h = .012 + .012 * top
        elif st == 'crop': h = .017 + .016 * top + .006 * math.sin(u * 9 + v * 4)
        elif st in ('bob', 'flip', 'long'): h = .02 + .026 * top + .006 * G(abs(a) - 90, 50)
        else: h = .013
        return h * ed + .0015 + (.0016 * math.sin(u * 26 + math.sin(v * 3) * 2) if st not in ('buzz',) else 0) * ed
    n = 44; us = [-math.pi + 2 * math.pi * k / n for k in range(n)]; R = 11; rows = []
    hang = {'bob': .1, 'flip': .125, 'long': .2}.get(st, 0)
    for i in range(R + 1):
        t = i / R; row = []
        for u in us:
            v = math.pi / 2 + (line(u) - math.pi / 2) * t; row.append(surf(u, v, th(u, v, t)))
        rows.append(row)
    col = lambda r, k, p: mix(hc, '#000000', .16) if k % 3 == 0 else (mix(hc, '#ffffff', .07) if k % 3 == 1 else hc)
    if not hang:
        inner = [surf(u, line(u), -.004) for u in us]; rows.append(inner)
    F.grid(rows, col, hw, wrap=True, flip=True)
    if hang:   # hair falling past the jaw, open at the front
        ks = [k for k, u in enumerate(us) if abs(math.degrees(u)) > 50]; ks = [k for k in ks if us[k] > 0] + [k for k in ks if us[k] <= 0]
        e = [Vector(rows[-1][k]) for k in ks]; r2 = []
        for i in range(8):
            t = i / 7; row = []
            for j, p in enumerate(e):
                u = us[ks[j]]; o = Vector((math.sin(u), -math.cos(u), 0)); edge = min(j, len(e) - 1 - j)
                fl = (.045 * smooth(.6, 1, t) if st == 'flip' else -.03 * smooth(.55, 1, t) if st == 'bob' else .012 * t) * smooth(0, 3, edge + 1)
                row.append(p + o * (fl + .012 * math.sin(t * math.pi) * HS) + Vector((0, .008 * t, -hang * t * HS * (1 if edge > 1 else .85) + (.03 * smooth(.75, 1, t) if st == 'flip' else 0))))
            r2.append(row)
        F.grid(r2, col, hw, flip=True); F.grid([[Vector(p) * 1 + (HC - Vector(p)).normalized() * .012 for p in r] for r in r2], lo, hw)
    if st == 'bun': F.ball(surf(math.pi, D(38), .05), (.05, .045, .045), col, hw, 14, 10)
    if st == 'beehive':
        F.tube([surf(D(a), D(47 - abs(a) * .28), .016) for a in range(-64, 65, 16)], [.011] * 9, P.get('band', mix(hc, '#000000', .1)), hw, seg=8)
    if st == 'pony':
        a = surf(math.pi, D(30), .015); F.tube([a, a + Vector((0, .05, .0)), a + Vector((0, .075, -.07)), a + Vector((0, .06, -.17)), a + Vector((0, .05, -.22))], [.016, .03, .034, .022, .004], col, hw, seg=10); F.ball(a + Vector((0, .008, 0)), .02, P.get('band', '#b3392e'), hw, 8, 6)

def hats(F, P, surf, hw):
    h = P.get('hat')
    if not h: return
    st, c = h; D = math.radians; dk = mix(c, '#000000', .35)
    if st == 'coppola':
        F.grid([[surf(2 * math.pi * k / 24 - math.pi, D(v), t) for k in range(24)] for v, t in ((90, .03), (70, .036), (52, .046), (40, .04), (33, .022))], lambda r, k, p: mix(c, '#000000', .1 * (k % 2)), hw, wrap=True, flip=True)
        a = [surf(D(x), D(40), .02) for x in range(-50, 51, 10)]; b = [p + Vector((0, -.05 * math.cos(D(-50 + 10 * i) * 1.7) - .004, -.02)) for i, p in enumerate(a)]; F.grid([a, b], dk, hw); F.grid([[p - Vector((0, 0, .006)) for p in a], [p - Vector((0, 0, .006)) for p in b]], dk, hw, flip=True)
    if st in ('fedora', 'cowboy', 'police'):
        z0 = HC.z + .066 * HS; ry, rx = .137 * HS, .117 * HS; br = {'fedora': .055, 'cowboy': .1, 'police': .004}[st]; cr = {'fedora': .12, 'cowboy': .14, 'police': .07}[st]
        ring = lambda k_, z, fx=1, fy=1, dip=0: [Vector((rx * k_ * fx * math.cos(2 * math.pi * i / 28), HC.y + .008 + ry * k_ * fy * math.sin(2 * math.pi * i / 28), z - dip * abs(math.sin(2 * math.pi * i / 28)) ** 2 * (1 if st != 'cowboy' else .5) + (dip * 1.6 * abs(math.cos(2 * math.pi * i / 28)) ** 3 if st == 'cowboy' else 0))) for i in range(28)]
        if st == 'police':
            F.grid([ring(1.0, z0), ring(1.02, z0 + .035), ring(1.2, z0 + .06), ring(1.16, z0 + .075), ring(.6, z0 + .082)], lambda r, k, p: dk if r == 0 else c, hw, wrap=True); F.ball((0, HC.y + .008, z0 + .08), (.085, .1, .006), c, hw, 16, 4); F.ball((0, HC.y - ry * 1.05, z0 + .04), (.014, .006, .016), '#d9b24a', hw, 8, 6)
            a = [Vector((rx * math.cos(D(x)), HC.y + .008 + ry * math.sin(D(x)), z0)) for x in range(-150, -29, 12)]; F.grid([a, [p + Vector((0, -.045 * math.sin(D(180 - (i * 18))), -.02)) for i, p in enumerate(a)]], '#14110f', hw, flip=True)
        else:
            rows = [ring(1 + br / rx, z0, 1, .92, .012 if st == 'fedora' else .022), ring(1.02, z0), ring(1.0, z0 + .03), ring(.94, z0 + cr * .8), ring(.8, z0 + cr), ring(.4, z0 + cr * .93), ring(.05, z0 + cr * .9)]
            F.grid(rows, lambda r, k, p: c, hw, wrap=True); F.grid([[p - Vector((0, 0, .005)) for p in rows[0]], [p - Vector((0, 0, .005)) for p in rows[1]]], dk, hw, wrap=True, flip=True)
            F.grid([ring(1.025, z0 + .004), ring(1.02, z0 + .03)], P.get('hatband', '#1a1512'), hw, wrap=True)
    if st == 'headscarf':
        F.grid([[surf(2 * math.pi * k / 28 - math.pi, math.pi / 2 + (D(np.interp(abs(360 * k / 28 - 180), [0, 40, 70, 90, 120, 180], [44, 40, 8, -34, -44, -46])) - math.pi / 2) * t, .024 + .01 * math.sin(t * 3)) for k in range(28)] for t in np.linspace(0, 1, 9)], lambda r, k, p: mix(c, P.get('scarfdots', '#ffffff'), .8) if (r % 3 == 1 and k % 4 == 0) else c, hw, wrap=True, flip=True)
        F.ball(surf(0, D(-86), .012), (.02, .015, .014), dk, hw, 8, 6)
