"""The people of the lagoon: tall turned-wood puppets with bell coats and small heads.

    blender -b --factory-startup -P blender/people.py -- <out dir> [--shots <png>]
All of them share one skeleton, so one set of clips moves everybody.
"""
import os
import sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *  # noqa: E402,F403

PALE, RED = '#b99a72', '#b4472f'

SKIN = ['#d9a27c', '#c98d66', '#e2b492', '#a86f4c']


def skeleton(m):
    m.bone('root', (0, 0, 0))
    m.bone('hips', (0, .9, 0))
    m.bone('spine', (0, 1.08, 0), 'hips')
    m.bone('chest', (0, 1.27, 0), 'spine')
    m.bone('neck', (0, 1.45, 0), 'chest')
    m.bone('head', (0, 1.55, .005), 'neck')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('arm' + n, (sx * .165, 1.4, 0), 'chest')
        m.bone('fore' + n, (sx * .215, 1.13, 0), 'arm' + n)
        m.bone('hand' + n, (sx * .245, .89, .02), 'fore' + n)
        m.bone('leg' + n, (sx * .085, .88, 0), 'hips')
        m.bone('shin' + n, (sx * .09, .47, 0), 'leg' + n)
        m.bone('foot' + n, (sx * .09, .08, 0), 'shin' + n)


def smooth(a, b, v):
    t = max(0, min(1, (v - a) / (b - a)))
    return t * t * (3 - 2 * t)


def cloth(p):
    """Weights of the coat: chest above, hips in the middle, the hem follows the legs."""
    y = p.y
    if y > 1.27:
        t = smooth(1.2, 1.36, y)
        return [('chest', max(t, .01)), ('spine', 1 - t)]
    if y > 1.0:
        t = smooth(1.0, 1.2, y)
        return [('spine', max(t, .01)), ('hips', 1 - t)]
    front = smooth(-.06, .08, p.z)
    d = smooth(.95, .72, y) * (.42 + .56 * front)
    s = smooth(-.17, .17, p.x)
    low = smooth(.58, .34, y) * (.35 + .5 * front)
    return [('hips', 1 - d), ('legL', d * s * (1 - low)), ('legR', d * (1 - s) * (1 - low)), ('shinL', d * s * low), ('shinR', d * (1 - s) * low)]


def grain(a, b, y0, y1, trim=None, ty=None):
    """Tempera on wood: a vertical fade, faint streaks, an optional painted band at the hem."""
    a, b = rgb(a), rgb(b)
    tr = rgb(trim) if trim else None

    def f(p, n, c):
        t = smooth(y0, y1, p.y)
        k = 1 + .05 * math.sin(math.atan2(p.x, p.z) * 17) + .03 * math.sin(p.y * 60)
        c = mix(a, b, t)
        if tr and ty[0] < p.y < ty[1]:
            c = tr
        return tuple(x * k for x in c)
    return f


def person(id, coat, trim, legs, boots, skin=0, hem=.42, flare=.27, wide=1.0, shoulders=.165, collar=None, front=None):
    m = Model(id)
    skeleton(m)
    sk = SKIN[skin]
    dark = '#' + ''.join('%02x' % int(int(coat[i:i + 2], 16) * .72) for i in (1, 3, 5))
    prof = [(flare * .93, hem + .012), (flare, hem), (flare * .97, hem + .06), (flare * .8, hem + .22), (.175 * wide, .92), (.142 * wide, 1.08), (.15 * wide, 1.2),
            (shoulders * .98, 1.33), (shoulders * .9, 1.4), (.1, 1.455), (.06, 1.475)]
    pt = grain(dark, coat, hem, .95, trim, (hem + .03, hem + .085))
    m.prof = prof
    # a flattened bell: deeper across than front to back
    m.lathe('hips', (0, 0, 0), prof, coat, sides=20, paint=pt, bend=cloth, cap=False)
    bm = m.parts[-1][0]
    for v in bm.verts:
        v.co.y *= .84
    # seam down the front, two patch pockets, a stitched yoke
    seam = [(0, y, (coat_radius(prof[1:], y) + .002) * .84) for y in (1.38, 1.2, 1.05, .9, .75, max(hem + .1, .5))]
    m.tube('spine', seam, .0045, dark, sides=4, bend=cloth)
    for sx in (-1, 1):
        pocket(m, prof, sx * 38, .86, 15, .1, dark, coat)
    if front:  # buttons or a painted placket
        for i in range(4):
            y = 1.32 - i * .13
            m.egg('chest' if y > 1.2 else 'spine' if y > 1 else 'hips', (0, y, .125 + (.02 if y < 1.0 else 0) + max(0, 1.1 - y) * .1), (.016, .016, .01), front, seg=7, rings=5)
    m.lathe('neck', (0, 1.44, 0), [(.052, 0), (.045, .06), (.05, .12)], sk, sides=10)
    if collar:
        m.lathe('chest', (0, 1.43, .004), [(.125, -.045), (.13, -.005), (.092, .045), (.07, .05)], collar, sides=16, r3=(8, 0, 0))
    for n, sx in (('L', 1), ('R', -1)):
        def slv(p, n=n, sx=sx):
            t = smooth(1.2, 1.06, p.y)
            return [('arm' + n, max(1 - t, .001)), ('fore' + n, t)]
        m.tube('arm' + n, [(sx * .135, 1.41, 0), (sx * .175, 1.36, 0), (sx * .2, 1.22, 0), (sx * .218, 1.12, .0), (sx * .232, 1.0, .01), (sx * .243, .925, .018)],
               [.05, .058, .055, .056, .062, .07], coat, sides=10, paint=grain(dark, coat, .9, 1.2, trim, (.9, .95)), bend=slv)
        m.egg('hand' + n, (sx * .247, .882, .022), (.027, .037, .034), sk, seg=9, rings=6)
        for f in range(4):  # fingers, gently curled
            z = .046 - f * .0165
            L = (.046, .054, .051, .04)[f]
            m.tube('hand' + n, [(sx * .25, .86, z), (sx * .252, .86 - L * .55, z + .002), (sx * .243, .86 - L, z + .003)], [.0098, .0092, .0068], sk, sides=5)
        m.tube('hand' + n, [(sx * .236, .888, .048), (sx * .224, .865, .058), (sx * .219, .846, .056)], [.0115, .0105, .007], sk, sides=5)
        m.lathe('fore' + n, (sx * .243, .925, .018), [(.069, -.012), (.075, 0), (.072, .022), (.064, .026)], dark, sides=12, r3=(0, 0, sx * 7), cap=False)

        def leg(p, n=n):
            t = smooth(.54, .4, p.y)
            return [('leg' + n, max(1 - t, .001)), ('shin' + n, t)]
        m.tube('leg' + n, [(sx * .085, .9, 0), (sx * .088, .6, 0), (sx * .09, .47, 0), (sx * .09, .3, 0), (sx * .09, .16, 0)], [.066, .056, .054, .05, .046], legs, sides=9, bend=leg)
        m.lathe('shin' + n, (sx * .09, 0, 0), [(.056, .06), (.058, .2), (.064, .3), (.066, .31), (.05, .315)], boots, sides=11)
        m.egg('foot' + n, (sx * .093, .045, .045), (.055, .047, .115), boots, seg=10, rings=6)
        m.box('foot' + n, (sx * .093, .01, .043), (.1, .02, .215), '#3a2c26', bevel=.008)
        m.box('foot' + n, (sx * .093, .024, -.04), (.082, .04, .06), '#3a2c26', bevel=.008)
        for i in range(4):
            m.tube('foot' + n if i < 2 else 'shin' + n, [(sx * .093 - .022, .1 + i * .035, .078 - i * .012 + (.02 if i == 0 else 0)), (sx * .093 + .022, .108 + i * .035, .078 - i * .012 + (.02 if i == 0 else 0))], .005, '#e9dcbc', sides=4)
    return m, sk


def pocket(m, prof, at, y1, half, h, edge, col):
    def b(bm, y0=y1 - h, y1=y1, lift=.008):
        g = [[bm.verts.new(V((math.sin(math.radians(at - half + half * k)) * (coat_radius(prof[1:], y) + lift), y, math.cos(math.radians(at - half + half * k)) * (coat_radius(prof[1:], y) + lift) * .84))) for k in range(3)] for y in (y0, (y0 + y1) / 2, y1)]
        for p, q in zip(g, g[1:]):
            for k in range(2):
                bm.faces.new((p[k], p[k + 1], q[k + 1], q[k]))
    for lift, c, y0, yy in ((.006, col, y1 - h, y1), (.011, edge, y1 - .022, y1 + .004)):
        bm = bmesh.new()
        b(bm, y0, yy, lift)
        bm.normal_update()
        if sum(f.normal.dot(V((math.sin(math.radians(at)), 0, math.cos(math.radians(at))))) for f in bm.faces) < 0:
            for f in bm.faces:
                f.normal_flip()
        m.parts.append((bm, 'hips', rgb(c), 0, 1.0, True, (lambda p, n, cc: tuple(x * .9 for x in cc)), cloth))


def locks(m, col, n, at, r, L, w=.018, curl=.0, a0=0, a1=360, y=1.7, wave=0.0):
    """Hair in separate locks round the skull: angles in degrees from the face, clockwise."""
    c2 = '#' + ''.join('%02x' % min(255, int(int(col[i:i + 2], 16) * 1.16)) for i in (1, 3, 5))
    for i in range(n):
        a = math.radians(a0 + (a1 - a0) * i / max(1, n - 1))
        q = .5 + .5 * math.sin(i * 2.4)
        x, z = math.sin(a), math.cos(a)
        pts = [(x * r * .55, y + .095, z * r * .55 - .01), (x * r * .98, y + .055, z * r * .98 - .01), (x * (r + .006), y - L * .4, z * (r + .006) - .01), (x * (r + curl), y - L * (.86 + .2 * q), z * (r + curl) - .01)]
        if wave:
            pts[2] = (pts[2][0] + wave * math.cos(a), pts[2][1], pts[2][2] - wave * math.sin(a))
        m.tube('head', pts, [w * .7, w, w * .95, w * .3], [col, c2][i % 2], sides=5)


def coat_radius(prof, y):
    for (r0, y0), (r1, y1) in zip(prof, prof[1:]):
        if y0 <= y <= y1 and y1 > y0:
            return r0 + (r1 - r0) * (y - y0) / (y1 - y0)
    return prof[-1][0]


def apron(m, y0, y1, half, col, top=None, lift=.024):
    """A panel that follows the coat: y0 hem, y1 bib, half = half angle in degrees."""
    prof = m.prof[1:]

    def b(bm):
        rows = []
        for i in range(9):
            y = y0 + (y1 - y0) * i / 8
            r = coat_radius(prof, y) + lift
            h = half * (1 if y < 1.0 or not top else top)
            rows.append([bm.verts.new(V((math.sin(math.radians(a)) * r, y, math.cos(math.radians(a)) * r * .84 + lift * .3))) for a in [-h + 2 * h * k / 8 for k in range(9)]])
        for a, c in zip(rows, rows[1:]):
            for k in range(8):
                bm.faces.new((a[k], a[k + 1], c[k + 1], c[k]))
    bm = bmesh.new()
    b(bm)
    bm.normal_update()
    if sum(f.normal.y for f in bm.faces) > 0:
        for f in bm.faces:
            f.normal_flip()
    m.parts.append((bm, 'hips', rgb(col), 0, 1.0, True, None, cloth))


def face(m, sk, w=.1, h=.135, nose=.03, nose_col=None, brow='#4a352b', cheeks='#c8705a', eye='#2a2320', y=1.66, jaw=.8, iris='#6b4a2e', old=False, lips='#a8503f'):
    # a turned egg, narrower at the chin; the features are carved: lids, bridge, lips, ears
    dark = '#' + ''.join('%02x' % int(int(sk[i:i + 2], 16) * .8) for i in (1, 3, 5))
    ck = rgb(cheeks)

    def skin(p, n, c):  # warmer cheeks and nose, cooler towards the jaw and under the brow
        d = min(math.hypot(p.x - sx * .055, (p.y - y + .034) * 1.15) for sx in (-1, 1))
        t = max(0, 1 - d / .05) * (.55 if p.z > .03 else 0)
        u = max(0, min(1, (p.y - y + h) / (h * .9)))
        return tuple(a * (.88 + .12 * u) for a in mix(c, ck, t))
    prof = [(.02, -h), (w * .5 * jaw + .01, -h * .9), (w * .72 * jaw + .01, -h * .74), (w * .86 * jaw + .008, -h * .55), (w * .94 * (jaw + 1) / 2 + .004, -h * .3), (w * .98, -h * .05), (w, h * .25), (w * .95, h * .48), (w * .86, h * .66), (w * .5, h * .93), (.0, h)]
    m.lathe('head', (0, y, .005), prof, sk, sides=24, paint=skin)
    nc = nose_col or sk
    m.tube('head', [(0, y + .045, w * .97), (0, y + .012, w * 1.02 + nose * .3), (0, y - .012, w * 1.0 + nose * .55)], [nose * .3, nose * .42, nose * .55], sk, sides=7)
    m.egg('head', (0, y - .014, w + .004 + nose * .3), (nose * .74, nose * .72, nose * .8), nc, seg=10, rings=7, paint=lambda p, n, c: mix(c, ck, .28))
    for sx in (-1, 1):
        a = sx * 23
        ex, ez = sx * .041, w * .925
        m.egg('head', (ex, y + .026, ez), (.0205, .0185, .010), '#f7f1e4', seg=10, rings=7, r3=(0, a, 0))
        m.egg('head', (ex - sx * .001, y + .025, ez + .0068), (.0125, .0145, .0062), iris, seg=9, rings=6, r3=(0, a, 0))
        m.egg('head', (ex - sx * .001, y + .025, ez + .0106), (.0078, .0098, .0042), eye, seg=8, rings=5, r3=(0, a, 0))
        m.egg('head', (ex + .0038, y + .0305, ez + .0142), (.0032, .0032, .002), '#ffffff', seg=5, rings=4)
        m.tube('head', [(sx * .020, y + .031, w * .965), (sx * .030, y + .0445, w * .972), (sx * .046, y + .0455, w * .945), (sx * .062, y + .032, w * .865)], [.004, .0065, .0065, .004], dark, sides=5)
        m.tube('head', [(sx * .018, y + .060, w * .965), (sx * .036, y + .070, w * .945), (sx * .054, y + .068, w * .885), (sx * .066, y + .058, w * .81)], [.005, .0088, .0075, .003], brow, sides=6)
        m.egg('head', (sx * (w + .002), y + .004, -.004), (.013, .03, .021), sk, seg=8, rings=6, r3=(0, sx * 16, 0))
        m.egg('head', (sx * (w + .010), y + .005, .003), (.007, .019, .012), dark, seg=7, rings=5, r3=(0, sx * 16, 0))
        if old:
            m.tube('head', [(sx * .030, y - .006, w * .985), (sx * .044, y - .034, w * .93)], [.0035, .0025], dark, sides=4)
            m.tube('head', [(sx * .028, y + .002, w * .985), (sx * .052, y + .004, w * .91)], [.003, .002], dark, sides=4)
    m.tube('head', [(-.026, y - .060, w * .885), (-.012, y - .067, w * .925), (0, y - .066, w * .935), (.012, y - .067, w * .925), (.026, y - .060, w * .885)], [.002, .0058, .005, .0058, .002], lips, sides=5)
    m.tube('head', [(-.016, y - .076, w * .885), (0, y - .080, w * .90), (.016, y - .076, w * .885)], [.002, .006, .002], lips, sides=5, paint=lambda p, n, c: mix(c, rgb(sk), .35))


def custode():
    m, sk = person('custode', '#c9562f', '#f0dcb4', '#3f4c55', '#5a4334', 1, hem=.6, flare=.29, collar='#efe2c6')
    face(m, sk, brow='#33241d', iris='#5a7a4a')
    locks(m, '#33241d', 13, 0, .108, .05, a0=62, a1=298, y=1.69)
    # cropped dark hair and a felt cap with a turned-up brim
    m.lathe('head', (0, 1.7, -.008), [(.106, -.05), (.114, -.01), (.112, .05), (.08, .1), (0, .118)], '#33241d', sides=14)
    m.lathe('head', (0, 1.76, -.008), [(.118, -.03), (.127, -.02), (.128, .025), (.116, .03), (.112, .075), (.06, .115), (0, .12)], '#2f6f73', sides=16, r3=(-8, 0, 0))
    m.egg('head', (0, 1.885, -.025), (.018, .018, .018), '#f0dcb4', seg=8, rings=6)
    # the cord of knots worn across the chest
    pts = []
    for i in range(15):
        a = i / 14
        t = math.tau * a
        pts.append((math.cos(t) * .175, 1.2 + math.cos(t) * .21, math.sin(t) * (.15 if math.sin(t) > 0 else .142)))
    m.tube('chest', pts, .011, '#ead9ae', sides=6, bend=lambda p: cloth(p))
    for i in (2, 4, 5):
        m.egg('spine', tuple(pts[i][k] * (1.03 if k != 1 else 1) for k in range(3)), (.022, .024, .02), '#ead9ae', seg=7, rings=5)
    # satchel
    m.box('hips', (-.22, .98, -.02), (.07, .17, .2), '#7a5538', bevel=.02)
    m.box('hips', (-.258, 1.02, -.02), (.012, .09, .17), '#936a47', bevel=.004)
    return m


def bruna():
    m, sk = person('bruna', '#b4472f', '#f4ead6', '#6b5a4c', '#8a7763', 1, hem=.34, flare=.33, wide=1.12, shoulders=.185, collar=None)
    face(m, sk, w=.104, nose=.026, brow='#6e6a66', iris='#4f6f86', old=True)
    apron(m, .4, 1.04, 42, '#efe4cd')
    for sx in (-1, 1):  # grey plaits
        m.tube('head', [(sx * .085, 1.68, -.03), (sx * .115, 1.58, .01), (sx * .11, 1.47, .055), (sx * .1, 1.38, .1)], [.03, .027, .024, .012], '#8f8a84', sides=8)
    m.lathe('head', (0, 1.7, -.012), [(.106, -.05), (.112, 0), (.1, .06), (0, .1)], '#8f8a84', sides=14)
    # the widest hat of the lagoon
    m.lathe('head', (0, 1.755, -.005), [(.345, -.045), (.35, -.034), (.2, .0), (.13, .016), (.118, .1), (.07, .135), (0, .14)], '#e3c57e', sides=22, r3=(-5, 0, 0), paint=lambda p, n, c: tuple(x * (1 + .09 * math.sin(math.hypot(p.x, p.z) * 150)) for x in c))
    m.lathe('head', (0, 1.755, -.005), [(.132, .012), (.133, .042), (.12, .046)], '#b4472f', sides=18, r3=(-5, 0, 0), cap=False)
    return m


def ettore():
    m, sk = person('ettore', '#2f6f73', '#e8c65a', '#d8c9a4', '#3b3a40', 2, hem=.62, flare=.225, wide=.92, shoulders=.15, collar='#e8c65a', front='#e8c65a')
    face(m, sk, w=.088, h=.15, nose=.044, nose_col='#d3876c', brow='#8a4b26', y=1.68, iris='#5f8a6a')
    locks(m, '#a85a2c', 11, 0, .096, .045, a0=70, a1=290, y=1.71)
    m.egg('head', (0, 1.6, .06), (.055, .05, .045), '#a85a2c', seg=10, rings=7)
    for sx in (-1, 1):
        m.tube('head', [(sx * .005, 1.638, .1), (sx * .05, 1.636, .1), (sx * .088, 1.66, .07)], [.013, .014, .003], '#a85a2c', sides=7)
    m.lathe('head', (0, 1.72, -.01), [(.094, -.05), (.1, 0), (.09, .06), (0, .1)], '#a85a2c', sides=14)
    # pillbox postman cap with a visor
    m.lathe('head', (0, 1.785, -.012), [(.1, -.02), (.104, .0), (.11, .075), (.1, .085), (0, .088)], '#254f56', sides=18, r3=(-6, 0, 0))
    m.lathe('head', (0, 1.785, -.012), [(.106, .0), (.108, .022)], '#e8c65a', sides=18, r3=(-6, 0, 0), cap=False)
    m.plate('head', [(-.085, 0), (-.06, .05), (0, .068), (.06, .05), (.085, 0)], .01, '#1d3238', at=(0, 1.787, .078), r3=(108, 0, 0))
    m.box('hips', (.235, .93, -.02), (.09, .2, .26), '#b98a4d', bevel=.02)
    m.plate('hips', [(-.11, 0), (.11, 0), (.11, .09), (0, -.0), (-.11, .09)], .01, '#8a6334', at=(.287, .95, -.02), r3=(0, 90, 0))
    m.tube('chest', [(.2, 1.02, .02), (.1, 1.25, .155), (-.07, 1.42, .1), (-.09, 1.44, -.04), (.08, 1.25, -.15), (.2, 1.02, -.08)], .013, '#8a6334', sides=6, bend=cloth)
    return m


def olmo():
    m, sk = person('olmo', '#e0a030', '#f6e3b0', '#6d7f86', '#b4472f', 0, hem=.2, flare=.33, wide=1.35, shoulders=.2)
    face(m, sk, w=.118, h=.14, nose=.022, brow='#5b3a22', y=1.665, iris='#6b4a2e', cheeks='#d8705a')
    locks(m, '#5b3a22', 15, 0, .122, .06, w=.022, curl=.012, a0=58, a1=302, y=1.7)
    m.lathe('head', (0, 1.7, -.02), [(.118, -.07), (.126, 0), (.12, .06), (.07, .115), (0, .13)], '#5b3a22', sides=14)
    for i in range(6):
        a = -1 + i * .4
        m.tube('head', [(math.sin(a) * .07, 1.79, .07 + .02 * math.cos(a)), (math.sin(a) * .11, 1.74, .1 * math.cos(a) + .02)], [.028, .008], '#5b3a22', sides=6)
    # hood of dad's raincoat, down
    m.lathe('chest', (0, 1.44, -.03), [(.13, -.06), (.17, -.02), (.175, .04), (.135, .085), (.125, .06)], '#e0a030', sides=16, r3=(-16, 0, 0), cap=False)
    m.box('hips', (-.16, .72, .2), (.16, .15, .03), '#c98a22', bevel=.012, bend=cloth)
    m.tube('hips', [(-.2, .8, .22), (-.19, .88, .225)], .012, '#6d8a4e', sides=5)
    m.tube('hips', [(-.14, .8, .23), (-.12, .86, .235)], .01, '#f2ede0', sides=5)
    return m


def ide():
    m, sk = person('ide', '#7a5c86', '#d9b8c4', '#4a4350', '#3a3238', 2, hem=.16, flare=.29, wide=1.05, shoulders=.15)
    face(m, sk, w=.096, nose=.034, brow='#dcd8d2', y=1.64, iris='#5a6f9a', old=True)
    locks(m, '#eceae6', 16, 0, .104, .03, w=.016, a0=40, a1=320, y=1.685)
    m.lathe('head', (0, 1.69, -.02), [(.1, -.06), (.108, 0), (.1, .06), (0, .1)], '#eceae6', sides=14)
    m.egg('head', (0, 1.79, -.07), (.066, .06, .066), '#eceae6', seg=12, rings=8)
    m.tube('head', [(-.09, 1.83, -.05), (.1, 1.76, -.1)], .007, '#c98a22', sides=5)
    # shawl made of net, with a fringe
    m.lathe('chest', (0, 1.3, -.01), [(.235, -.17), (.24, -.15), (.2, .02), (.16, .1), (.1, .165), (.08, .17)], '#d6cfc0', sides=18, cap=False, bend=cloth,
            paint=lambda p, n, c: c if (math.sin(math.atan2(p.x, p.z) * 9 + p.y * 40) * math.sin(math.atan2(p.x, p.z) * 9 - p.y * 40)) > -.25 else tuple(x * .72 for x in c))
    for i in range(16):
        a = math.tau * i / 16
        m.tube('chest', [(math.sin(a) * .235, 1.14, math.cos(a) * .235 - .01), (math.sin(a) * .245, 1.07, math.cos(a) * .245 - .01)], [.009, .004], '#d6cfc0', sides=4, bend=cloth)
    for sx in (-1, 1):
        m.lathe('head', (sx * .041, 1.666, .1), [(.026, -.003), (.029, 0), (.026, .003)], '#c98a22', sides=12, r3=(90, sx * 12, 0), cap=False)
    return m


def vasco():
    m, sk = person('vasco', '#3d4a63', '#8a6a4a', '#2c3242', '#4a3a30', 3, hem=.5, flare=.25, wide=1.12, shoulders=.19)
    face(m, sk, w=.108, h=.13, nose=.036, brow='#23211f', cheeks='#8f4a36', y=1.66, jaw=1.0, lips='#7d3b33')
    # leather apron, glasses pushed up, thick beard
    apron(m, .53, 1.33, 56, '#8a5a36', .7)
    m.box('hips', (0, .82, .2), (.16, .1, .014), '#6e4527', bevel=.004, bend=cloth)
    m.egg('head', (0, 1.585, .035), (.09, .09, .075), '#23211f', seg=12, rings=8)
    m.lathe('head', (0, 1.7, -.02), [(.11, -.06), (.116, 0), (.1, .05), (0, .075)], '#23211f', sides=14)
    m.lathe('head', (0, 1.74, -.006), [(.113, -.016), (.117, 0), (.113, .016)], '#4a3a30', sides=18, r3=(-12, 0, 0), cap=False)
    for sx in (-1, 1):
        m.lathe('head', (sx * .045, 1.752, .105), [(.03, 0), (.034, .012), (.03, .024)], '#c0934a', sides=12, r3=(74, sx * 16, 0))
        m.egg('head', (sx * .047, 1.758, .127), (.024, .024, .008), '#7fd0c8', seg=10, rings=6)
        m.lathe('fore' + ('L' if sx > 0 else 'R'), (sx * .234, .985, .012), [(.071, -.06), (.075, 0), (.068, .06)], '#6e4527', sides=10, r3=(0, 0, sx * 7), cap=False)
    return m


def mirta():
    m, sk = person('mirta', '#5c7a45', '#e9d9a8', '#6a5a4a', '#7a4a34', 3, hem=.3, flare=.35, wide=1.22, shoulders=.18, collar='#e9d9a8')
    face(m, sk, w=.108, h=.13, nose=.028, brow='#2a1f1a', cheeks='#a8503c', y=1.65, lips='#8f3a30')
    apron(m, .38, 1.06, 48, '#e6b8a0')
    # headscarf knotted on top, sprig of sea lavender
    m.lathe('head', (0, 1.7, -.014), [(.112, -.06), (.12, 0), (.112, .055), (.07, .1), (0, .115)], '#d98a4a', sides=16, r3=(-10, 0, 0), paint=lambda p, n, c: c if math.sin(p.x * 90) * math.sin(p.y * 90) < .55 else rgb('#f4ead6'))
    for sx in (-1, 1):
        m.egg('head', (sx * .055, 1.835, .03), (.055, .024, .024), '#d98a4a', r3=(0, 0, sx * 28), seg=9, rings=6)
    m.egg('head', (0, 1.822, .035), (.024, .024, .024), '#c4743a', seg=8, rings=6)
    m.tube('head', [(.1, 1.7, .04), (.14, 1.79, .05)], .005, '#5c7a45', sides=4)
    for i in range(5):
        m.egg('head', (.125 + .014 * math.sin(i * 2), 1.76 + i * .014, .048 + .012 * math.cos(i * 2)), (.013, .013, .013), '#8a6cb0', seg=6, rings=4)
    m.egg('head', (0, 1.66, -.1), (.075, .09, .05), '#2a1f1a', seg=10, rings=7)
    return m


def nives():
    m, sk = person('nives', '#dfe3e2', '#5f7f8a', '#5f7f8a', '#43525a', 2, hem=.22, flare=.24, wide=.92, shoulders=.15, collar='#5f7f8a')
    face(m, sk, w=.09, h=.145, nose=.036, brow='#a9a39a', y=1.67, iris='#5f8a92', old=True)
    m.lathe('head', (0, 1.7, -.02), [(.096, -.09), (.106, 0), (.1, .07), (.06, .12), (0, .13)], '#cfcac2', sides=14, r3=(8, 0, 0))
    m.tube('head', [(0, 1.74, -.1), (.03, 1.55, -.13), (.06, 1.33, -.15), (.05, 1.08, -.17), (.03, .92, -.17)], [.05, .046, .042, .034, .01], '#cfcac2', sides=9, bend=lambda p: [('head', max(.001, smooth(1.35, 1.6, p.y))), ('chest', 1 - smooth(1.35, 1.6, p.y))])
    m.lathe('chest', (.05, 1.33, -.15), [(.045, -.012), (.047, .012)], '#c9562f', sides=10, cap=False)
    m.tube('chest', [(-.1, 1.43, .07), (0, 1.27, .15), (.1, 1.43, .07)], .007, '#c0934a', sides=5)
    m.egg('chest', (0, 1.255, .155), (.022, .03, .014), '#c0934a', seg=8, rings=6)
    return m


def dora():
    """Shipwright: boiler suit, tool belt, a pencil lost in her curls."""
    m, sk = person('dora', '#c0683a', '#f0dcb4', '#7a4a34', '#4a3a30', 1, hem=.58, flare=.225, wide=1.2, shoulders=.192, collar='#f0dcb4')
    face(m, sk, w=.106, h=.132, nose=.029, brow='#3f2a22', y=1.655, iris='#4a6b52', lips='#a04a3a')
    apron(m, .62, 1.3, 40, '#3f5a66', .74)
    for sx in (-1, 1):
        m.tube('chest', [(sx * .08, 1.29, .125), (sx * .11, 1.42, .05), (sx * .09, 1.42, -.07), (sx * .05, 1.2, -.14)], .014, '#3f5a66', sides=6, bend=cloth)
        m.egg('chest', (sx * .08, 1.285, .134), (.014, .014, .008), '#d2a050', seg=7, rings=5)
    # belt with hammer, chisel and a coil of string
    m.tube('hips', [(math.sin(math.tau * i / 16) * .19, .98, math.cos(math.tau * i / 16) * .165) for i in range(17)], .019, '#6e4527', sides=6, bend=cloth)
    m.box('hips', (0, .98, .172), (.05, .05, .014), '#d2a050', bevel=.006, bend=cloth)
    m.box('hips', (.2, .9, .05), (.05, .14, .09), '#8a5a36', bevel=.012)
    m.tube('hips', [(.21, .82, .07), (.205, 1.04, .07)], .011, PALE, sides=6)
    m.box('hips', (.205, 1.05, .07), (.035, .035, .1), '#6d7276', bevel=.006)
    m.tube('hips', [(-.2, .86, .04), (-.205, 1.02, .05)], .013, RED, sides=6)
    # a cloud of short curls under a red band
    for i in range(46):
        y = 1 - 1.25 * (i + .5) / 46
        a = i * 2.39996
        q = math.sqrt(1 - y * y)
        if math.cos(a) * q > .62 and y < .62:
            continue
        m.egg('head', (math.sin(a) * q * .118, 1.70 + y * .112, math.cos(a) * q * .112 - .014), (.034, .032, .034), ['#4a2f24', '#5b3a2a', '#40281f'][i % 3], seg=7, rings=5)
    m.lathe('head', (0, 1.752, -.004), [(.121, -.017), (.127, 0), (.121, .017)], RED, sides=20, r3=(-14, 0, 0), cap=False)
    m.tube('head', [(-.118, 1.70, .06), (-.128, 1.735, -.07)], .0065, '#e0b030', sides=6)
    m.tube('head', [(-.1175, 1.698, .062), (-.1155, 1.692, .08)], [.0065, .001], '#2a2320', sides=6)
    return m


def zeno():
    """Lighthouse keeper: thick roll-neck, long navy coat, beard like foam."""
    m, sk = person('zeno', '#34506b', '#d9b45a', '#4a4f5a', '#2f2c30', 0, hem=.3, flare=.27, wide=1.0, shoulders=.178, front='#d9b45a')
    face(m, sk, w=.096, h=.145, nose=.038, nose_col='#d08a6c', brow='#e9e4da', y=1.685, iris='#4f7f9a', old=True)
    m.lathe('chest', (0, 1.43, .006), [(.105, -.05), (.112, -.02), (.1, .01), (.104, .03), (.092, .055), (.075, .06)], '#e4dcc8', sides=18, r3=(6, 0, 0), paint=lambda p, n, c: tuple(x * (1 + .1 * math.sin(math.atan2(p.x, p.z) * 18)) for x in c))
    for i in range(26):  # beard in curling tufts
        a = -1.25 + 2.5 * (i % 9) / 8
        k = i // 9
        L = .085 - .016 * k + .03 * math.cos(a)
        y0 = 1.635 - k * .024 + .035 * abs(a) / 1.25
        rr = .088 - .012 * k
        m.tube('head', [(math.sin(a) * rr, y0, math.cos(a) * rr + .004), (math.sin(a) * (rr + .016), y0 - L * .55, math.cos(a) * (rr + .02)), (math.sin(a) * rr * .72, y0 - L, math.cos(a) * (rr + .012))], [.017, .02, .004], ['#f1ece2', '#dcd6ca', '#e8e2d6'][i % 3], sides=5)
    for sx in (-1, 1):
        m.tube('head', [(sx * .006, 1.642, .108), (sx * .036, 1.636, .108), (sx * .064, 1.618, .088)], [.013, .015, .003], '#f1ece2', sides=6)
    locks(m, '#e4ded2', 11, 0, .1, .06, a0=72, a1=288, y=1.71, curl=.01)
    # peaked cap with a brass lamp
    m.lathe('head', (0, 1.775, -.01), [(.108, -.03), (.112, .02), (.132, .05), (.128, .075), (.08, .092), (0, .096)], '#28405a', sides=20, r3=(-7, 0, 0))
    m.lathe('head', (0, 1.775, -.01), [(.1125, -.026), (.115, .012)], '#d9b45a', sides=20, r3=(-7, 0, 0), cap=False)
    m.plate('head', [(-.092, 0), (-.07, .048), (0, .068), (.07, .048), (.092, 0)], .01, '#1c2c3c', at=(0, 1.756, .086), r3=(112, 0, 0))
    m.egg('head', (0, 1.806, .118), (.018, .02, .01), '#f0cf6a', seg=8, rings=6)
    # ring of keys, and a tide table folded in the pocket
    m.lathe('hips', (-.2, .84, .06), [(.032, -.004), (.037, 0), (.032, .004)], '#c0934a', sides=12, r3=(90, 70, 0), cap=False)
    for i in range(3):
        m.box('hips', (-.205, .79 - .006 * i, .05 + .014 * i), (.006, .06, .012), '#c0934a', r3=(10 * (i - 1), 0, 0), bevel=0)
    m.box('hips', (.17, .86, .15), (.07, .09, .012), '#fbf5e6', r3=(0, 38, 6), bevel=0, bend=cloth)
    return m


def tosca():
    """Beekeeper: pale smock, wide veiled hat pushed back, gauntlets."""
    m, sk = person('tosca', '#e6c46a', '#a8653a', '#8a7a5c', '#6e4b34', 3, hem=.24, flare=.32, wide=1.02, shoulders=.165, collar='#a8653a')
    face(m, sk, w=.098, h=.14, nose=.03, brow='#241a16', cheeks='#a8503c', y=1.66, iris='#3f2a1c', lips='#8f3a30')
    apron(m, .34, 1.02, 34, '#f1e6cb')
    for i in range(6):  # embroidered comb on the apron
        a, y = (-14 + 14 * (i % 3) + (7 if i > 2 else 0)), .62 - (i // 3) * .07
        rr = coat_radius(m.prof[1:], y) + .02
        m.lathe('hips', (math.sin(math.radians(a)) * rr, y, math.cos(math.radians(a)) * rr * .84 + .006), [(.024, 0), (.03, .004), (.024, .008)], '#dba24a', sides=6, r3=(78, a, 0), smooth=False, cap=False, bend=cloth)
    # long dark braid over one shoulder
    m.lathe('head', (0, 1.7, -.018), [(.1, -.08), (.11, -.01), (.104, .05), (.06, .1), (0, .112)], '#241a16', sides=16)
    locks(m, '#241a16', 9, 0, .102, .05, w=.02, a0=60, a1=300, y=1.7)
    for i in range(9):
        t = i / 8
        m.egg('chest' if t > .35 else 'neck', (-.085 - .035 * math.sin(t * 3), 1.56 - t * .42, -.05 + .19 * min(1, t * 1.7)), (.03 - .009 * t, .034, .027 - .008 * t), ['#241a16', '#36261f'][i % 2], r3=(0, 0, 24 if i % 2 else -24), seg=8, rings=6, bend=cloth if t > .35 else None)
    m.lathe('chest', (-.095, 1.13, .142), [(.02, -.012), (.022, .012)], '#c9562f', sides=8, cap=False)
    # hat and rolled veil
    m.lathe('head', (0, 1.775, -.03), [(.27, -.034), (.275, -.022), (.16, .004), (.122, .016), (.112, .09), (.07, .122), (0, .126)], '#ead9a4', sides=22, r3=(-17, 0, 0), paint=lambda p, n, c: tuple(x * (1 + .08 * math.sin(math.hypot(p.x, p.z) * 170)) for x in c))
    m.lathe('head', (0, 1.775, -.03), [(.124, .014), (.126, .04), (.115, .044)], '#a8653a', sides=18, r3=(-17, 0, 0), cap=False)
    m.tube('head', [(math.sin(math.tau * i / 18) * .2, 1.80 + .055 * math.cos(math.tau * i / 18), math.cos(math.tau * i / 18) * .19 - .03) for i in range(19)], .021, '#dfe5de', sides=6, paint=lambda p, n, c: tuple(x * (.88 + .16 * math.sin(math.atan2(p.x, p.z) * 26)) for x in c))
    for n, sx in (('L', 1), ('R', -1)):
        m.lathe('fore' + n, (sx * .238, .955, .014), [(.074, -.05), (.086, .055), (.08, .058)], '#f1e6cb', sides=12, r3=(0, 0, sx * 7), cap=False)
    for x, y, z in ((.2, 1.86, .02), (-.16, 1.9, -.06)):  # two passengers
        m.egg('head', (x, y, z), (.012, .011, .018), '#e0a030', seg=6, rings=5, paint=lambda p, n, c: rgb('#2a2320') if math.sin(p.z * 420) > .2 else c)
        for q in (-1, 1):
            m.egg('head', (x + q * .011, y + .012, z), (.01, .002, .008), '#eef4f2', seg=5, rings=3)
    return m


def amedeo():
    """Tide miller: broad, floured to the elbows, white cap and moustache."""
    m, sk = person('amedeo', '#8c6a4a', '#f4ead6', '#6b5a4c', '#5a4334', 0, hem=.44, flare=.29, wide=1.3, shoulders=.2, collar='#f4ead6')
    face(m, sk, w=.112, h=.13, nose=.036, nose_col='#d3876c', brow='#cfc7ba', y=1.655, iris='#4f6f86', old=True)
    apron(m, .46, 1.3, 48, '#f1ece0', .7)
    locks(m, '#d8d0c2', 9, 0, .114, .04, a0=80, a1=280, y=1.68)
    for sx in (-1, 1):
        m.tube('head', [(sx * .005, 1.632, .118), (sx * .05, 1.628, .122), (sx * .1, 1.646, .095), (sx * .118, 1.668, .078)], [.018, .022, .014, .003], '#e4ddd0', sides=7)
    m.lathe('head', (0, 1.75, -.01), [(.118, -.03), (.122, .02), (.15, .07), (.15, .12), (.09, .165), (0, .175)], '#f7f3ea', sides=16, r3=(-8, 0, 6), paint=lambda p, n, c: tuple(x * (.95 + .06 * math.sin(math.atan2(p.x, p.z) * 11)) for x in c))
    for n, sx in (('L', 1), ('R', -1)):
        m.lathe('fore' + n, (sx * .236, .99, .012), [(.072, -.06), (.078, .02), (.07, .07)], '#f1ece0', sides=10, r3=(0, 0, sx * 7), cap=False)
    m.box('hips', (.12, .74, .245), (.13, .11, .02), '#d9c49a', bevel=.01, bend=cloth)
    return m


def fiamma():
    """Puppeteer: plum tailcoat, striped collar, one puppet always on her hand."""
    m, sk = person('fiamma', '#b0427a', '#e8c65a', '#2f3b4a', '#3a2c33', 1, hem=.4, flare=.26, wide=.98, shoulders=.165, collar='#f4ead6', front='#e8c65a')
    face(m, sk, w=.095, h=.14, nose=.028, brow='#7a2f1c', y=1.665, iris='#3f7a5a', lips='#b8342f')
    for i in range(18):  # red hair, short and in motion
        a = math.radians(55 + 250 * (i % 9) / 8)
        k = i // 9
        x, z = math.sin(a), math.cos(a)
        m.tube('head', [(x * .05, 1.78, z * .05 - .01), (x * .115, 1.76 - k * .05, z * .115 - .01), (x * (.15 + .02 * (i % 3)), 1.68 - k * .06, z * .14 - .01)], [.03, .034, .006], ['#c04a22', '#d8642c', '#a83a1c'][i % 3], sides=6)
    m.lathe('head', (0, 1.72, -.014), [(.1, -.06), (.106, 0), (.1, .05), (.06, .085), (0, .095)], '#c04a22', sides=14)
    m.lathe('head', (.05, 1.83, -.01), [(.12, -.012), (.122, 0), (.072, .008), (.07, .12), (.075, .13), (0, .13)], '#2f2430', sides=16, r3=(-6, 0, -16))
    m.lathe('head', (.05, 1.83, -.01), [(.0735, .012), (.0745, .035)], '#e8c65a', sides=16, r3=(-6, 0, -16), cap=False)
    m.lathe('handL', (.247, .84, .03), [(.075, -.11), (.055, -.02), (.03, .05)], '#2f6f73', sides=9, r3=(180, 0, 0))
    m.egg('handL', (.247, .755, .03), (.045, .05, .045), '#e2b492', seg=9, rings=7)
    m.lathe('handL', (.247, .725, .03), [(.05, 0), (.02, .07), (0, .1)], '#dba24a', sides=8, r3=(180, 0, 0))
    return m


def lia():
    """Nine years old: green oilskin too big for her, feather behind the ear, spyglass."""
    m, sk = person('lia', '#3f8f6a', '#f0dcb4', '#a85a3a', '#5a4334', 3, hem=.3, flare=.3, wide=1.2, shoulders=.178, collar='#e8c65a')
    face(m, sk, w=.114, h=.138, nose=.022, brow='#1f1815', y=1.665, iris='#4a3a22', cheeks='#a8503c', lips='#8f3a30')
    m.lathe('head', (0, 1.7, -.02), [(.114, -.07), (.122, 0), (.115, .06), (.065, .108), (0, .12)], '#1f1815', sides=14)
    for sx in (-1, 1):  # two stubborn bunches
        for i in range(5):
            a = i * 1.257
            m.tube('head', [(sx * .1, 1.74, -.03), (sx * .17, 1.76 + .03 * math.sin(a), -.04 + .03 * math.cos(a)), (sx * .2, 1.68 + .05 * math.sin(a), -.03 + .05 * math.cos(a))], [.026, .034, .006], '#2a201b', sides=6)
        m.lathe('head', (sx * .115, 1.745, -.032), [(.035, -.01), (.037, .01)], '#c9573a', r3=(0, 0, 80), sides=8, cap=False)
    m.egg('head', (.085, 1.84, .02), (.014, .085, .03), '#f7f3ea', r3=(10, 0, -24), seg=8, rings=6)
    m.tube('chest', [(-.1, 1.42, .09), (0, 1.2, .155), (.1, 1.42, .09)], .008, '#8a6334', sides=5, bend=cloth)
    m.tube('chest', [(-.055, 1.17, .16), (.06, 1.2, .16)], [.024, .03], '#c0934a', sides=9, bend=cloth)
    m.box('hips', (-.12, .74, .186), (.13, .12, .03), '#e8c65a', bevel=.012, bend=cloth)
    return m


def celeste():
    """Reads clouds: long sky-blue coat painted with them, silver bob, round glasses."""
    cloud = lambda p, n, c: rgb('#f4f6f4') if math.sin(p.x * 21 + p.y * 9) * math.sin(p.y * 17 + p.z * 15) > .55 else c  # noqa: E731
    m, sk = person('celeste', '#5a8fb8', '#f4f6f4', '#7a8794', '#43525a', 2, hem=.14, flare=.27, wide=.95, shoulders=.155, collar='#f4f6f4')
    face(m, sk, w=.092, h=.146, nose=.032, brow='#a9adb4', y=1.675, iris='#5a8fb8', old=True)
    m.lathe('chest', (0, 1.27, -.01), [(.255, -.2), (.25, -.17), (.205, .02), (.16, .12), (.1, .18)], '#7fb0d0', sides=18, cap=False, bend=cloth, paint=cloud)
    m.lathe('head', (0, 1.71, -.022), [(.098, -.07), (.106, 0), (.1, .06), (.06, .1), (0, .112)], '#c9ced4', sides=16, r3=(-8, 0, 0))
    locks(m, '#c9ced4', 17, 0, .102, .1, w=.022, curl=.016, a0=62, a1=298, y=1.71)
    m.tube('head', [(-.09, 1.775, .05), (-.02, 1.8, .07), (.06, 1.785, .062), (.1, 1.74, .035)], [.01, .022, .02, .008], '#d8dce0', sides=7)
    for sx in (-1, 1):
        m.lathe('head', (sx * .042, 1.7, .102), [(.03, -.003), (.034, 0), (.03, .003)], '#3f474b', sides=14, r3=(90, sx * 12, 0), cap=False)
    m.tube('head', [(-.012, 1.703, .108), (.012, 1.703, .108)], .004, '#3f474b', sides=4)
    m.box('foreR', (-.25, 1.02, .07), (.03, .2, .16), '#f4ead6', bevel=.008)
    m.box('foreR', (-.268, 1.02, .07), (.008, .21, .17), '#c9573a', bevel=.002)
    return m


def oreste():
    """Keeper of the baths: bald, huge, towel round his neck, wooden clogs."""
    m, sk = person('oreste', '#a85a4a', '#f4ead6', '#e8dcc4', '#8a6547', 3, hem=.36, flare=.31, wide=1.42, shoulders=.208)
    face(m, sk, w=.12, h=.132, nose=.036, brow='#231b18', y=1.655, jaw=1.0, iris='#4a3a22', cheeks='#a8503c', lips='#8f3a30')
    for sx in (-1, 1):
        m.tube('head', [(sx * .004, 1.628, .128), (sx * .045, 1.622, .13), (sx * .075, 1.6, .112)], [.014, .017, .004], '#231b18', sides=7)
        m.tube('chest', [(sx * .06, 1.45, -.08), (sx * .135, 1.45, .0), (sx * .12, 1.36, .13), (sx * .105, 1.14, .19)], [.04, .045, .042, .036], '#f7f3ea', sides=8, bend=cloth, paint=lambda p, n, c: rgb('#5a8f96') if 1.17 < p.y < 1.2 else c)
    m.tube('hips', [(math.sin(math.tau * i / 16) * .235, .96, math.cos(math.tau * i / 16) * .205) for i in range(17)], .024, '#f4ead6', sides=6, bend=cloth)
    m.tube('hips', [(.05, .96, .215), (.07, .8, .235)], [.02, .014], '#f4ead6', sides=6, bend=cloth)
    m.lathe('hips', (-.25, .8, .02), [(.05, 0), (.075, .11), (.068, .11), (.045, .03), (0, .03)], '#b99a72', sides=10)
    return m


# ---------------------------------------------------------------- clips, for the shared skeleton
S = lambda t, k=1, o=0: math.sin(math.tau * (t * k + o))  # noqa: E731


def base(**k):
    d = {'armL': dict(r=(0, 0, 7)), 'armR': dict(r=(0, 0, -7)), 'foreL': dict(r=(-10, 0, 0)), 'foreR': dict(r=(-10, 0, 0))}
    d.update(k)
    return d


def idle(t):
    b = S(t)
    return base(hips=dict(p=(.012 * S(t, 1, .1), -.004 + .004 * b, 0), r=(0, 0, 1.2 * S(t, 1, .1))), spine=dict(r=(1 + b, 0, -1 * S(t, 1, .1))), chest=dict(r=(-1 + 1.2 * b, 0, 0)),
                armL=dict(r=(2 * b, 0, 8 + b)), armR=dict(r=(-2 * b, 0, -8 - b)), head=dict(r=(-1.5 * b, 5 * S(t, 1, .3), 1.5 * S(t, 1, .2))))


def stride(k, lean, swing, bounce):
    def f(t):
        a, c = S(t), S(t, 1, .25)
        out = base(hips=dict(p=(0, -.02 + bounce * abs(c), 0), r=(lean, 7 * a, -2 * a)), spine=dict(r=(lean * .4, -6 * a, 1.5 * a)), chest=dict(r=(0, -5 * a, 0)), head=dict(r=(-lean * 1.1, 5 * a, 0)))
        for n, s in (('L', 1), ('R', -1)):
            v, w = s * a, s * c
            out['leg' + n] = dict(r=(-k * v - 3, 0, 0))
            out['shin' + n] = dict(r=(8 + k * 1.15 * max(0, w * .9 + .2) , 0, 0))
            out['foot' + n] = dict(r=(k * .35 * v, 0, 0))
            out['arm' + n] = dict(r=(swing * v, 0, s * 9))
            out['fore' + n] = dict(r=(-14 - swing * .45 * max(0, -v) - swing * .2, 0, 0))
        return out
    return f


def seated(t, extra=None):
    b = S(t)
    d = {'hips': dict(p=(0, -.43, -.02), r=(0, 0, 0)), 'legL': dict(r=(-82, 0, 5)), 'legR': dict(r=(-82, 0, -5)), 'shinL': dict(r=(78, 0, 0)), 'shinR': dict(r=(78, 0, 0)),
         'spine': dict(r=(5 + b, 0, 0)), 'chest': dict(r=(1 + b, 0, 0)), 'armL': dict(r=(-26, 0, 8)), 'armR': dict(r=(-26, 0, -8)), 'foreL': dict(r=(-38, 0, 0)), 'foreR': dict(r=(-38, 0, 0)),
         'head': dict(r=(-2 + b, 7 * S(t, 1, .2), 0))}
    d.update(extra or {})
    return d


def mend(t):
    a, b = S(t, 2), S(t, 2, .25)
    return seated(t, {'armL': dict(r=(-34, 0, 4)), 'foreL': dict(r=(-62, -30, 0)), 'armR': dict(r=(-36 + 7 * a, 0, -6)), 'foreR': dict(r=(-70 + 16 * a, 26 + 10 * b, 0)), 'head': dict(r=(22 + 2 * a, 4 * S(t), 0)), 'spine': dict(r=(9, 0, 0))})


def gather(t):
    k = smooth(0, .3, t) * (1 - smooth(.62, .97, t))
    g = smooth(.3, .45, t) * (1 - smooth(.5, .62, t))
    return base(hips=dict(p=(0, -.3 * k, -.06 * k), r=(26 * k, 0, 0)), spine=dict(r=(24 * k, 0, 0)), chest=dict(r=(14 * k, 0, 0)), head=dict(r=(-18 * k, 0, 0)),
                legL=dict(r=(-62 * k, 0, 4 * k)), shinL=dict(r=(66 * k, 0, 0)), legR=dict(r=(-34 * k, 0, -4 * k)), shinR=dict(r=(62 * k, 0, 0)), footL=dict(r=(-4 * k, 0, 0)), footR=dict(r=(-28 * k, 0, 0)),
                armR=dict(r=(-46 * k - 14 * g, 0, -6)), foreR=dict(r=(-10 - 14 * g, 0, 0)), armL=dict(r=(-22 * k, 0, 12)), foreL=dict(r=(-10 - 44 * k, 0, 0)))


def talk(t):
    a, b = S(t), S(t, 2, .1)
    return base(hips=dict(p=(.01 * a, 0, 0), r=(0, 2 * a, 0)), spine=dict(r=(2 + b, 0, 0)), chest=dict(r=(0, 3 * a, 0)), head=dict(r=(3 * b, 5 * a, 3 * S(t, 1, .4))),
                armR=dict(r=(-28 - 9 * a, 0, -10 - 4 * b)), foreR=dict(r=(-62 + 16 * b, 14 * a, 0)), handR=dict(r=(0, 0, 14 * b)), armL=dict(r=(-8 + 4 * a, 0, 9)), foreL=dict(r=(-26 - 10 * S(t, 1, .3), 0, 0)))


def react(t):
    j = abs(S(t, 1)) ** .7
    a = S(t, 2)
    return base(hips=dict(p=(0, .09 * j - .03, 0)), spine=dict(r=(-5, 0, 0)), head=dict(r=(-10, 0, 5 * a)), armL=dict(r=(-20, 0, 128 + 12 * a)), armR=dict(r=(-20, 0, -128 - 12 * a)), foreL=dict(r=(-18, 0, 12)), foreR=dict(r=(-18, 0, -12)),
                legL=dict(r=(-10 * (1 - j), 0, 5)), legR=dict(r=(-10 * (1 - j), 0, -5)), shinL=dict(r=(18 * (1 - j), 0, 0)), shinR=dict(r=(18 * (1 - j), 0, 0)))


def draw(t):
    a, b = S(t, 3), S(t, 3, .25)
    return base(hips=dict(p=(0, -.01, 0)), spine=dict(r=(6, 0, 0)), head=dict(r=(16 - 14 * smooth(.42, .5, t) * (1 - smooth(.8, .88, t)), 0, 0)), armL=dict(r=(-38, 0, 4)), foreL=dict(r=(-58, -34, 0)),
                armR=dict(r=(-40, 0, -6)), foreR=dict(r=(-66 + 6 * a, 24 + 9 * b, 0)))


def row(t):
    """Standing, facing forward, one long oar: the lagoon way."""
    a, c = S(t), S(t, 1, .25)
    return base(hips=dict(p=(0, -.05 - .025 * a, .06 * a), r=(9 + 9 * a, -14, 0)), spine=dict(r=(5 + 6 * a, 0, 0)), chest=dict(r=(3 * a, 0, 0)), head=dict(r=(-12 - 13 * a, 12, 0)),
                legL=dict(r=(-24 - 6 * a, 0, 6)), shinL=dict(r=(26, 0, 0)), legR=dict(r=(10 - 6 * a, 0, -6)), shinR=dict(r=(16, 0, 0)), footR=dict(r=(-14, 0, 0)), footL=dict(r=(0, 0, 0)),
                armR=dict(r=(-52 - 24 * a, 0, -10)), foreR=dict(r=(-46 + 28 * a, 0, 0)), armL=dict(r=(-56 - 22 * a, 0, -12)), foreL=dict(r=(-52 + 26 * a, 0, -16)), handR=dict(r=(0, 0, 8 * c)))


def turn(t):
    a, c = S(t), S(t, 1, .25)
    return base(hips=dict(p=(0, -.06 + .05 * c, 0), r=(10 + 4 * a, 0, 0)), spine=dict(r=(8 - 8 * c, 0, 6 * a)), head=dict(r=(-10, 0, 0)), armL=dict(r=(-86 - 26 * c, 0, 6 + 12 * a)), foreL=dict(r=(-22 + 14 * c, 0, 0)),
                armR=dict(r=(-86 + 26 * c, 0, -6 + 12 * a)), foreR=dict(r=(-22 - 14 * c, 0, 0)), legL=dict(r=(-22, 0, 4)), shinL=dict(r=(28, 0, 0)), legR=dict(r=(10, 0, -4)), shinR=dict(r=(12, 0, 0)))


def rake(t):
    a, c = S(t), S(t, 1, .25)
    return base(hips=dict(p=(0, -.04, .03 * a), r=(12 + 7 * a, -16, 0)), spine=dict(r=(9 + 7 * a, -6, 0)), head=dict(r=(2, 14, 0)), legL=dict(r=(-26, 0, 5)), shinL=dict(r=(22, 0, 0)), legR=dict(r=(8, 0, -5)), shinR=dict(r=(12, 0, 0)),
                armR=dict(r=(-46 - 22 * a, 0, -4)), foreR=dict(r=(-44 + 24 * a, 0, 0)), armL=dict(r=(-60 - 20 * a, 0, -8)), foreL=dict(r=(-26 + 14 * a, 0, -10)))


def look(t):
    a = S(t)
    return base(hips=dict(r=(0, 6 * a, 0)), spine=dict(r=(-2, 5 * a, 0)), head=dict(r=(-4, 12 * a, 0)), armR=dict(r=(-88, 0, -26)), foreR=dict(r=(-96, 42, 0)), armL=dict(r=(6, 0, 16)), foreL=dict(r=(-34, 0, 0)))


CLIPS = [('idle', 3.2, idle), ('walk', 1.0, stride(26, 3, 20, .025)), ('run', .62, stride(40, 9, 38, .05)), ('sit', 3.6, lambda t: seated(t)), ('mend', 1.8, mend), ('gather', .95, gather), ('talk', 2.4, talk),
         ('react', 1.1, react), ('draw', 2.4, draw), ('row', 1.7, row), ('turn', 1.5, turn), ('rake', 1.8, rake), ('look', 4.0, look)]
WHO = [custode, bruna, ettore, olmo, ide, vasco, mirta, nives, dora, zeno, tosca, amedeo, fiamma, lia, celeste, oreste]


def main():
    args = sys.argv[sys.argv.index('--') + 1:]
    shots = args[args.index('--shots') + 1] if '--shots' in args else None
    reset()
    rig = None
    obs = []
    for i, f in enumerate(WHO):
        m = f()
        if i == 0:
            m.clips = [(n, d, fn, n != 'gather') for n, d, fn in CLIPS]
        ob = m.build(True)
        occlude(ob, reach=.35, ground=False)
        print(m.report())
        if i == 0:
            rig = m
        else:  # everybody on the first skeleton
            ob.parent = rig.arm
            ob.modifiers['rig'].object = rig.arm
            bpy.data.objects.remove(m.arm)
        obs.append(ob)
        if not shots:  # the light twin, for shadows and distance
            LOW['on'] = True
            m = f()
            m.name, m.clips, m.least = 'lo_' + m.name, [], .07
            lo = m.build(True)
            LOW['on'] = False
            occlude(lo, reach=.35, ground=False)
            print(m.report())
            lo.parent = rig.arm
            lo.modifiers['rig'].object = rig.arm
            bpy.data.objects.remove(m.arm)
            obs.append(lo)
    if shots:
        cam = stage((220, 420), (.62, .72, .72))
        for o in obs:
            o.parent = None
        for pose, _, fn in CLIPS:
            if pose not in ('idle', 'walk', 'row', 'sit', 'talk'):
                continue
            rig.arm.animation_data.action = None
            rig.pose(fn, .2)
            bpy.context.view_layer.update()
            for i, o in enumerate(obs):
                for q in obs:
                    q.hide_render = q is not o
                shoot(cam, f'{shots}/p-{pose}-{i}.png', (0, .95, 0), 2.1, 28, 10)
        return
    for o in bpy.context.scene.objects:
        o.select_set(True)
    os.makedirs(args[0], exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=args[0] + '/gente.raw.glb', export_format='GLB', use_selection=True, export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
                              export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_yup=True, export_skins=True, export_def_bones=False, export_texcoords=False)


main()
