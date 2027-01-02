"""The people of the town, all invented. Sculpted at a few millimetres, kept light for the phone (see sculpt.py).
They stand facing +y, arms along the body. Joints never move: hip .93, knee .50, shoulder 1.37, elbow 1.11, ankle .08; the bending is in PEOPLE
and HERO in js/render/shade.js. Parts: 0 trunk and head, 1/2 thigh, 3/4 shin and foot, 5/6 upper arm, 7/8 forearm and hand (odd = left), 15 things on the back or shoulder.
    blender -b --factory-startup -P blender/life.py -- people"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *
LEGS, SKIN, HAIR, TWO = 241, 242, 243, 244; W = (128, 128, 128)
DARK = 0x2b2622; SOLE = 0xd8d3c8

def head(a):
    """a: age 0..1, fem 0..1, child 0..1, jaw, nose, cheek: small differences that make a face."""
    g = a.get; fem, age, kid = g('fem', 0), g('age', .3), g('kid', 0); jw = (.049 - .008 * fem - .005 * kid) * g('jaw', 1); ns = g('nose', 1) * (1 - .12 * fem - .28 * kid); ck = g('cheek', 1) + .5 * kid
    skull = smin_all = union([ell((0, -.014, 1.672), (.0735, .0945, .0885)), ell((0, .020, 1.612), (.060 - .003 * fem, .062, .078))], .03)
    F = [both(cap((jw, -.004, 1.586), (.010, .060, 1.549), .021, .0175)), ell((0, .0665, 1.5475), (.0185 - .003 * fem, .0155, .0145)), both(ell((.038, .049, 1.607), (.022, .020, .021 * ck)))]
    f = union([skull, *F], .028); f = smin_f(f, cap((-.030, .0705, 1.6625), (.030, .0705, 1.6625), .0125 - .003 * fem), .018); f = cut(f, both(ell((.0315, .0960, 1.6385), (.0185, .0170, .0120))), .016)
    f = smin_f(f, both(ell((.0312, .0665, 1.6385), (.0155, .0140, .0135))), .004)                                                          # eyeballs under the lids
    f = smin_f(f, chain([(0, .0775, 1.6520), (0, .0850, 1.6300), (0, .0985 * (.9 + .1 * ns), 1.6045)], [.0065, .0072 * ns, .0098 * ns]), .012); f = smin_f(f, both(ell((.0100 * ns, .0865, 1.6005), (.0068 * ns, .0095, .0062 * ns))), .006)
    f = smin_f(f, ell((0, .0735, 1.5775), (.0205, .0125, .0062)), .009); f = smin_f(f, ell((0, .0725, 1.5680), (.0185, .0125, .0070)), .007); f = cut(f, cap((-.0195, .0835, 1.5725), (.0195, .0835, 1.5725), .0016, sq=(1, 1.1, 1)), .003)
    if age > .6: f = cut(f, both(chain([(.0165, .0865, 1.6010), (.0275, .0765, 1.5820), (.0270, .0710, 1.5640)], [.0015, .0018, .0012])), .008); f = cut(f, both(ell((.033, .082, 1.6235), (.012, .004, .0022))), .007)
    ear = cut(ell((.0765, -.010, 1.6230), (.0075, .0175, .0290)), ell((.0850, -.006, 1.6260), (.0050, .0100, .0180)), .005); f = smin_f(f, both(ear), .006)
    nk = .0545 - .011 * fem - .013 * kid; f = smin_f(f, cap((0, -.022, 1.44), (0, -.016, 1.575), nk, nk - .002), .022)
    return f
def smin_f(a, b, k): return lambda x, y, z: smin(a(x, y, z), b(x, y, z), k)

def torso(a):
    g = a.get; fem, kid, sx = g('fem', 0), g('kid', 0), a['sx']; wa, hp, be, bu = g('waist', .128), g('hip', .150), g('belly', 0), g('bust', 0); de = g('deep', 1)
    L = [ell((0, -.006, 1.265), (sx - .032, .104 * de, .165)), both(cap((.02, -.020, 1.430), (sx - .030, -.012, 1.388), .050, .050)), ell((0, -.002, 1.09), (wa, .092 * de, .165)), ell((0, -.010, .955), (hp, .104 * de, .135))]
    if be: L.append(ell((0, .040, 1.075), (.118, .060 + .055 * be, .135)))
    if bu: L.append(both(ell((.062, .066, 1.262), (.056, .030 + .034 * bu, .058))))
    return union(L, .07)
def pleats(n, amp, top, seed=0): return lambda x, y, z: amp * ramp(top, top - .22, z) * np.sin(np.arctan2(x, y) * n + 1.3 * np.sin(z * 9 + seed))
def drape(h, rx, ry, z0, z1, f=1.0):
    """A skirt or the tail of a coat: oval cone from z1 (waist) down to the hem z0."""
    def d(x, y, z): t = np.clip((z1 - z) / (z1 - z0), 0, 1) ** f; X = h[0] + (rx - h[0]) * t; Y = h[1] + (ry - h[1]) * t; k = np.sqrt((x / X) ** 2 + ((y + .008) / Y) ** 2); return np.maximum((k - 1) * np.minimum(X, Y), z - z1 - .02)
    return d

def folds(kind, amp, seed):
    """Creases where cloth is pulled: from the armpit to the waist, at the waist, and a few long soft ones."""
    def d(x, y, z):
        w = warp(x, y, z, seed); a = np.abs(x); o = bump(z, 1.045, .075) * np.sin(z * 118 + a * 34 + w * 1.25) * .9 + bump(z, 1.255, .10) * ramp(.04, .13, a) * np.sin(z * 74 - a * 92 + w) * .8 + .45 * np.sin(x * 46 + w * 1.5 + y * 21) * ramp(1.15, .92, z); return amp * o
    return d
def quilt(step, amp): return lambda x, y, z: amp * (np.sqrt(np.abs(np.sin((z + .006 * np.sin(x * 25)) * pi / step))) - .55)

def person(name, a):
    g = a.get; m = Model(name); sx, fem, kid = a['sx'], g('fem', 0), g('kid', 0); T = torso(a); H = head(a); q = g('fine', 1.0); top = a['top']; lay = g('lay', 'cloth'); pad = {'tee': .007, 'polo': .008, 'shirt': .009, 'dress': .006, 'cardigan': .013, 'knit': .014, 'jacket': .022, 'coat': .024, 'puffer': .034, 'rain': .026}[top]; hem = a['hem']; cold = top in ('jacket', 'coat', 'puffer', 'rain')
    # ---- face, neck and the bit of chest in the neckline
    S = smin_f(H, keep(grow(T, -.003), above(1.37), .01), .03)
    def blush(P):
        x, y, z = np.abs(P[:, 0]), P[:, 1], P[:, 2]; b = np.exp(-(((x - .043) / .018) ** 2 + ((z - 1.604) / .016) ** 2)) * (y > .03) + .7 * np.exp(-((x / .012) ** 2 + ((z - 1.603) / .010) ** 2)) * (y > .08) + .6 * np.exp(-(((x - .079) / .01) ** 2 + ((z - 1.622) / .03) ** 2)); c = 1 - b[:, None] * np.array([-.02, .17, .17])
        e = np.exp(-(((x - .031) / .017) ** 2 + ((z - 1.6385) / .011) ** 2)) * (y > .05); c = c * (1 - e[:, None] * np.array([.14, .20, .18]))
        if not fem and not kid: s = ramp(1.600, 1.575, z) * ramp(1.505, 1.535, z) * ramp(-.01, .03, y); c = c * (1 - s[:, None] * np.array([.13, .10, .06]) * g('beard', 1))
        return c * (1 - .10 * ramp(1.54, 1.50, z) * ramp(1.40, 1.50, z))[:, None]
    big = 1 + .13 * kid; dz = .024 * kid; LZ = lambda z: (z + dz - 1.47) / big + 1.47
    def grown(f):   # children have larger heads: same sculpture, seen through a lens
        if big == 1: return f
        return lambda x, y, z: f(x / big, (y + .01) / big - .01, LZ(z)) * big
    wt = lambda V: np.clip(.05 + .95 * ramp(.035, .070, V[:, 1]) * ramp(1.535, 1.56, LZ(V[:, 2])) * ramp(1.68, 1.655, LZ(V[:, 2])) + .35 * (np.abs(V[:, 0]) > .072) * (V[:, 2] > 1.55), 0, 1)
    f0 = grown(S) if big != 1 else S; made = m.sculpt(f0, (-.13, -.125, 1.33), (.13, .13, 1.80 + .05 * kid), .0032, int(1700 * q), 200, W, 'skin', SKIN, 0, wt, blush if big == 1 else lambda P: blush((P - [0, -.01, 1.47 - dz]) / big + [0, -.01, 1.47]), split=lambda c: (c[:, 2] > 1.375))
    V, N, F = made['near']; tree = BVHTree.FromPolygons([tuple(v) for v in V], [tuple(int(i) for i in t) for t in F]); vis = F; L = lambda u, v: (u * big, (v - 1.47) * big + 1.47 - dz)
    def hit(u, v):
        D = np.empty(len(u)); M = np.empty((len(u), 3))
        for i in range(len(u)): h = tree.ray_cast(Vector((u[i], .5, v[i])), Vector((0, -1, 0))); D[i] = h[0].y if h[0] else .07; M[i] = h[1] if h[0] else (0, 1, 0)
        return D, M
    dec = lambda P, c, l, code=0, lift=.0009, far=False, step=0: m.decal(hit, [L(*p) for p in P], c, l, code, 0, 1, 1, lift, step, far)
    op = g('open', 1.0); iris = g('iris', 0x4a3222)
    for s in (-1, 1):
        ex, ez, w = s * .0312, 1.6385, .0132 + .0008 * fem; U = [(ex + w * t, ez + s * t * .0006 + (.0052 * op) * (1 - abs(t) ** 2.2) ** .8) for t in np.linspace(-1, 1, 9)]; D = [(ex + w * t, ez + s * t * .0006 - (.0040 * op) * (1 - abs(t) ** 2.4) ** .8) for t in np.linspace(1, -1, 9)][1:-1]; roof = poly2(U + D)
        dec(U + D, 0xd9d0c6, 'leather', lift=.0007, step=.006, far=False); lim = lambda R, c, z0=.0: [(c + R * math.cos(t), max(ez - .0039 * op, min(ez + z0 + R * math.sin(t), ez + .0048 * op))) for t in np.linspace(0, 2 * pi, 14, endpoint=False)]
        dec(lim(.0060, ex + s * -.0004), iris, 'rubber', lift=.0011); dec(lim(.0030, ex + s * -.0004), 0x0d0b0a, 'rubber', lift=.0014); dec([(ex - .0016 + .0011 * math.cos(t), ez + .0020 + .0011 * math.sin(t)) for t in np.linspace(0, 2 * pi, 7, endpoint=False)], 0xfafafa, 'leather', lift=.0017)
        lw = .0013 + .0011 * fem; dec(U + [(u + s * .0016 * (k / 8 if s > 0 else 1 - k / 8) * fem, v + lw) for k, (u, v) in reversed(list(enumerate(U)))], 0x2a1c16 if fem else 0x4a3328, 'leather', lift=.0013)
        by = 1.6570 + .0015 * fem; B = [(s * (.0135 + .0335 * t), by + .0055 * math.sin(pi * min(1, t * 1.15) * .72) - .0015 * t) for t in np.linspace(0, 1, 7)]; th = (.0052 - .0020 * fem - .0012 * kid) * g('brow', 1); dec(B + [(u, v - th * (1 - .65 * k / 6)) for k, (u, v) in reversed(list(enumerate(B)))], W if g('brows', 1) else (150, 145, 140), 'hair', HAIR, lift=.0012, far=True)
        dec([(s * .0062 + .0024 * math.cos(t), 1.5965 + .0012 * math.sin(t)) for t in np.linspace(0, 2 * pi, 7, endpoint=False)], (52, 38, 34), 'skin', SKIN)
    lc = (128, 86, 82) if fem else (126, 97, 91); X = np.linspace(-1, 1, 11); mid = [(.0195 * t, 1.5716 + .0026 * abs(t) ** 2) for t in X]
    dec(mid + [(.0195 * t, 1.5716 + .0026 * abs(t) ** 2 + (.0058 - .0012 * math.exp(-(t / .16) ** 2)) * (1 - abs(t) ** 1.7)) for t in X[::-1]][1:-1], lc, 'skin', SKIN, step=.005, far=True, lift=.0013); dec([(.0195 * t, 1.5716 + .0026 * abs(t) ** 2 - .0074 * (1 - abs(t) ** 2.2)) for t in X] + mid[::-1][1:-1], tuple(min(255, c * 1.07) for c in lc), 'skin', SKIN, step=.005, far=True, lift=.0013); dec(mid + [(u, v + .0011 * (1 - abs(u / .0195) ** 2) + .0002) for u, v in mid[::-1]], (62, 34, 32), 'skin', SKIN, lift=.0018)
    # ---- hair
    style = g('hair', 'short'); Hh = {'short': [(-.2, 1.530), (-.10, 1.535), (-.06, 1.560), (-.030, 1.590), (-.008, 1.652), (.012, 1.640), (.022, 1.625), (.032, 1.672), (.050, 1.700), (.075, 1.712), (.2, 1.712)], 'bald': [(-.2, 1.535), (-.06, 1.560), (-.03, 1.590), (-.008, 1.650), (.016, 1.630), (.026, 1.670), (.030, 1.9), (.2, 1.9)]}
    line = Hh['bald' if style == 'bald' else 'short']
    if style not in ('short', 'bald', 'none'): line = [(-.2, 1.50), (-.05, 1.52), (.000, 1.585 if style != 'bun' else 1.630), (.022, 1.640), (.036, 1.680), (.055, 1.706), (.075, 1.716), (.2, 1.716)]
    ys, hs = zip(*line)
    def scalp(x, y, z):
        h = np.interp(y, ys, hs); t = ramp(0, .045, z - h); s = np.sin(np.arctan2(x, -y + .02) * 15 + 1.2 * np.sin(z * 40 + x * 30)); d = ell((0, -.015, 1.672), (.0760, .0975, .0905))(x, y, z) - .0015 - t * (g('vol', .010) + .0013 * s); d = smax(d, (h - z) * .55, .008)
        return smax(d, z - 1.700 + .25 * np.abs(x), .012) if style == 'bald' else d
    V2 = [scalp]; st = lambda x, y, z, k=.0022: k * np.sin(x * 210 + np.sin(z * 30) * 2.2 + y * 70)
    if style == 'short': V2.append(ell((.012, .034, 1.752), (.052, .050, .020)))
    if style in ('bob', 'long'): V2 += [both(chain([(.046, .040, 1.725), (.074, .030, 1.670), (.079, .016, 1.600), (.070, .012, 1.545 if style == 'bob' else 1.470)], [.014, .016, .019, .011])), ell((0, -.062, 1.610 if style == 'bob' else 1.560), (.080, .050, .085 if style == 'bob' else .155))]
    if style == 'long': V2.append(both(chain([(.062, -.035, 1.56), (.070, -.060, 1.42), (.052, -.085, 1.32)], [.030, .028, .010])))
    if style == 'tail': V2 += [cap((0, -.108, 1.690), (0, -.128, 1.680), .019), chain([(0, -.130, 1.680), (0, -.160, 1.620), (0, -.150, 1.53), (0, -.135, 1.45)], [.018, .027, .023, .007])]
    if style == 'bun': V2 += [ell((0, -.118, 1.690), (.037, .030, .034))]
    if style != 'none':
        raw = union(V2, .018); hf = grow(raw, st); hf = grown(hf); uv = lambda P, N: np.stack([np.arctan2(P[:, 0], -P[:, 1] + .05) * 1.4, P[:, 2] * 3], 1)
        if g('hat') in ('beanie', 'cap', 'hood'): z9 = {'beanie': 1.700, 'cap': 1.712, 'hood': 1.735}[g('hat')]; hf = keep(hf, below((z9 - 1.47) * big + 1.47 - dz), .01)
        m.sculpt(hf, (-.135, -.20, 1.28), (.135, .13, 1.84), .0045, int(820 * q), 130, W, 'hair', HAIR, 0, uv=uv)
    # ---- hats
    hat = g('hat'); HL = lambda f: grown(f)
    if hat == 'beanie': f = grow(ell((0, -.017, 1.680), (.090, .112, .104)), lambda x, y, z: .0016 * np.sin(np.arctan2(x, y) * 46)); band = lambda x, y, z: np.sin(np.arctan2(x, y) * 46) * .0016 + .006 * (np.abs(z - 1.692 - .05 * y) < .022); m.sculpt(HL(keep(grow(ell((0, -.017, 1.680), (.088, .110, .106)), band), lambda x, y, z: 1.668 + .05 * y - z, .006)), (-.13, -.16, 1.64), (.13, .13, 1.86), .004, 700, 90, W, 'cloth', TWO)
    if hat == 'cap': f = union([keep(ell((0, -.010, 1.722), (.100, .125, .046)), lambda x, y, z: 1.706 - z, .012), ell((0, .098, 1.712), (.066, .052, .010))], .014); m.sculpt(HL(grow(f, lambda x, y, z: .0012 * warp(x, y, z))), (-.13, -.16, 1.68), (.13, .18, 1.80), .004, 520, 80, W, 'cloth', TWO)
    if hat == 'hood': f = cut(union([ell((0, -.026, 1.675), (.108, .122, .125)), ell((0, -.055, 1.52), (.125, .085, .075))], .05), union([ell((0, .085, 1.632), (.076, .115, .098)), cap((0, -.01, 1.40), (0, -.01, 1.63), .070)], .03), .010); m.sculpt(HL(grow(f, lambda x, y, z: .002 * warp(x, y, z))), (-.16, -.17, 1.43), (.16, .13, 1.84), .0055, 900, 120, W, lay, 255)
    if hat == 'straw': k = Mesh('h'); k.lathe([(.158, 1.706), (.158, 1.711), (.094, 1.722), (.088, 1.785), (.060, 1.800), (.001, 1.802)], 22, 0xd9c08a, 'fabric', (0, -.014, 0)); k.lathe([(.0955, 1.722), (.092, 1.745)], 22, 0x3a3f52, 'cloth', (0, -.014, 0)); m.solid(k)
    if g('glasses'):
        k = Mesh('g'); y0 = .0885
        for s in (-1, 1): k.tube([(s * .0315 + .0185 * math.cos(t), y0 - .10 * (abs(s * .0315 + .0185 * math.cos(t)) - .012) ** 1 * .9, 1.637 + .0150 * math.sin(t)) for t in np.linspace(0, 2 * pi, 14, endpoint=False)], .0013, g('glasses'), 'enamel', 4, close=True); k.tube([(s * .050, .0835, 1.640), (s * .074, .060, 1.642), (s * .081, -.012, 1.640)], .0013, g('glasses'), 'enamel', 4)
        k.tube([(-.013, y0, 1.640), (0, y0 + .002, 1.643), (.013, y0, 1.640)], .0013, g('glasses'), 'enamel', 4); m.solid(k, far=False)
    # ---- trunk clothes
    fo = folds(top, g('fold', .0015 if top == 'puffer' else .0032 if not cold else .0045), g('seed', 1.)); body = grow(T, lambda x, y, z: pad + .021 * ramp(1.03, .90, z)); wst = (g('waist', .128) + pad, .094 + pad)
    if top in ('dress', 'coat', 'rain') or hem < .85:
        rx, ry = a.get('flare', (.215, .165)); body = union([body, drape((g('hip', .15) - .022, .088), rx, ry, hem, 1.03)], .07)
        if top == 'dress': body = grow(body, pleats(13, .010, .96))
    body = grow(body, fo)
    if top == 'puffer': body = grow(body, quilt(.066, .011))
    if top == 'knit' or g('rib'): body = grow(body, lambda x, y, z: .0016 * np.sin(x * 330) * (z < hem + .05))
    nz, nr = {'tee': (1.487, .070), 'dress': (1.475, .088), 'polo': (1.50, .062), 'shirt': (1.503, .061), 'cardigan': (1.475, .078), 'knit': (1.500, .064)}.get(top, (1.515, .066)); body = cut(body, ell((0, .030, nz), (nr, .092, .060)), .006); body = keep(body, lambda x, y, z: hem + .012 * np.sin(x * 9 + 1) - z, .014)
    front = top in ('shirt', 'polo', 'cardigan', 'jacket', 'coat', 'puffer', 'rain')
    if front: body = cut(body, lambda x, y, z: np.maximum(np.maximum(np.abs(x - .004 - .018 * (top == 'coat')) - .0015, .03 - y), (1.24 if top == 'polo' else hem) - z), .007)
    if top in ('jacket', 'coat', 'rain', 'cardigan'): body = cut(body, both(cap((.085, .125 + pad * .3, 1.005), (.135, .085 + pad * .3, .965 if top != 'jacket' else .985), .0016)), .007)
    lo = (-.25, -.20, hem - .02); hi = (.25, .23, 1.50); n = {'dress': 1500, 'coat': 1700, 'puffer': 2300, 'rain': 1600}.get(top, 1300); two = g('two')
    col = (lambda P: np.where((P[:, 2] > 1.30)[:, None], 1, 1)) if False else None; made = m.sculpt(body, lo, hi, .0058, int(n * q), 210, W, lay, 255, 0, None, col); bh = hitter(grow(body, 0), 1, 1, .5)
    if front and top != 'puffer':
        bt = dict(shirt=[1.40, 1.31, 1.22, 1.13, 1.04], polo=[1.41, 1.35], cardigan=[1.24, 1.15, 1.06, .97], jacket=[1.34, 1.24, 1.14, 1.04], coat=[1.27, 1.13, .99], rain=[1.38, 1.26, 1.14, 1.02, .90])[top]
        for z in bt: m.decal(bh, [(.004 + (.030 if top == 'coat' else .011 if cold else 0) + (.0095 if cold else .0052) * math.cos(t), z + (.0095 if cold else .0052) * math.sin(t)) for t in np.linspace(0, 2 * pi, 8, endpoint=False)], 0x4a3c30 if cold else 0xd8d2c4, 'enamel', lift=.0035)
    # collars
    def ringy(r, h, t, gap, lean=.012, z=1.470, ang=0): return keep(lambda x, y, zz: np.maximum(np.maximum(np.abs(np.sqrt((x / 1.0) ** 2 + ((y + .016) / 1.05) ** 2) - r + lean * (zz - z) / h * 1.0 + .02 * np.clip(y, 0, .1)) - t, zz - z - h + .25 * np.maximum(y, 0)), z - zz - .030 - .35 * np.maximum(y, 0)), lambda x, y, zz: np.where(y > 0, gap - np.abs(x), -1) * .7, .004)
    cf = None; leaf = lambda P, th: (lambda pl: lambda x, y, z: smax(smax(np.maximum(T(x, y, z) - pad - .002 - th, pad - .006 - T(x, y, z)), pl(np.abs(x), z), .004), -y, .004))(poly2(P))
    if top in ('shirt', 'polo'): cf = union([ringy(.066 - .008 * fem, .034, .0035, .004), leaf([(.003, 1.478), (.030, 1.500), (.066, 1.494), (.050, 1.424)], .007)], .005)
    if top in ('jacket', 'coat'): cf = union([ringy(.074 - .006 * fem, .042, .006, .012), leaf([(.012, 1.262), (.030, 1.500), (.072, 1.500), (.094, 1.425), (.074, 1.412), (.086, 1.392)], .011)], .006)
    if top == 'puffer': cf = ringy(.073, .060, .015, .003, .004)
    if top == 'rain': cf = ringy(.076, .030, .008, .006)
    if cf: m.sculpt(cf, (-.13, -.13, 1.25), (.13, .17, 1.56), .004, 420, 60, W if top != 'shirt' else (138, 138, 138), lay, 255)
    if g('scarf'): sc = union([lambda x, y, z: np.sqrt((np.sqrt(x * x + ((y + .012) * .96) ** 2) - .070) ** 2 + ((z - 1.478 + .25 * y) * .62) ** 2) - .024, chain([(.022, .085, 1.455), (.034, .128 + .02 * g('bust', 0), 1.38), (.036, .135 + .02 * g('bust', 0) + .05 * g('belly', 0), 1.235)], [.026, .032, .036], 0, (1, .36, 1))], .012); m.sculpt(grow(sc, lambda x, y, z: .0028 * np.sin(x * 150 + np.arctan2(x, y) * 2 + z * 30 + warp(x, y, z))), (-.13, -.13, 1.19), (.13, .20, 1.56), .0045, 720, 110, W, 'cloth', TWO)
    # ---- arms (right, then mirrored). The shoulder is a ball on its joint, so it can turn freely
    sl = g('sleeve', 'long'); rr = 1 - .13 * fem - .12 * kid; ax = sx; A = [(ax, -.004, 1.372), (ax + .022, -.008, 1.24), (ax + .032, -.008, 1.112), (ax + .042, .002, .985), (ax + .044, .006, .868)]
    skin_r = [.045 * rr, .041 * rr, .037 * rr, .036 * rr, .0235 * rr]
    if sl != 'long': bare = union([chain(A, skin_r, .02), ell((ax + .020, .004, 1.255), (.038 * rr, .043 * rr, .070)), ell((ax + .040, .002, 1.045), (.036 * rr, .039 * rr, .062))], .02); m.sculpt(bare, (.10, -.08, .85), (.30, .09, 1.44), .0048, 380, 70, W, 'skin', SKIN, lambda P: np.where(P[:, 2] < 1.11, 8, 6), mirror=True, split=lambda c: c[:, 2] < 1.33)
    p2 = {'puffer': .030, 'coat': .021, 'jacket': .019, 'rain': .022, 'knit': .014, 'cardigan': .013}.get(top, .010); end = dict(long=.872, half=1.205, none=1.9)[sl]
    if sl != 'none':
        R = [skin_r[0] + p2 + .004, skin_r[1] + p2 + .003, skin_r[2] + p2 + .003, skin_r[3] + p2, skin_r[4] + p2 + .004]; s = chain(A, R, .03); wr = lambda x, y, z: g('fold', .0032) * (1.25 * bump(z, 1.112, .055) * np.sin(z * 165 + y * 45 + warp(x, y, z, 2)) + .8 * bump(z, .915, .05) * np.sin(z * 190 + warp(x, y, z, 4)) + .5 * np.sin(z * 50 + y * 60 + warp(x, y, z)))
        s = grow(s, wr); s = grow(s, quilt(.058, .009)) if top == 'puffer' else s; s = keep(s, above(end), .006)
        if top in ('puffer', 'knit', 'cardigan'): s = union([s, keep(cap((ax + .044, .006, .875), (ax + .044, .006, .895), skin_r[4] + .010), above(.866), .004)], .008)
        m.sculpt(s, (.07, -.13, end - .01), (.34, .13, 1.47), .005, 560 if sl == 'long' else 260, 90 if sl == 'long' else 50, W, lay, 255, lambda P: np.where(P[:, 2] < 1.11, 8, 6), mirror=True)
    # ---- hands
    hx, hy, c = ax + .0445, .006, g('curl', .55); hs = 1 - .10 * fem - .10 * kid; glove = g('gloves'); gr = .0022 if glove else 0; fg = []
    for i, (fy, L1, r) in enumerate(((.0285, .037, .0081), (.0098, .041, .0084), (-.0088, .038, .0080), (-.0265, .031, .0071))): b = (hx - .002, hy + fy * hs, .7965 - .003 * abs(i - 1)); t1 = c * (.5 + .12 * i); t2 = t1 + c * 1.25; t3 = t2 + c * .8; j = [b]; [j.append((j[-1][0] - l * math.sin(t), j[-1][1] + fy * .05, j[-1][2] - l * math.cos(t))) for l, t in ((L1 * hs, t1), (.024 * hs, t2), (.019 * hs, t3))]; fg.append(chain(j, [r + gr, r * .95 + gr, r * .86 + gr, r * .74 + gr]))
    hand = union([union([ell((hx, hy, .832), (.0150 + gr, .0385 * hs + gr, .047)), cap((hx, hy, .900), (hx, hy, .852), .0235 * rr + gr, .0225 * rr + gr, (.82, 1, 1))], .02), *fg], .006); th = chain([(hx - .006, hy + .020, .856), (hx - .014, hy + .043, .824), (hx - .018, hy + .049, .796), (hx - .021, hy + .047, .775)], [.0125 + gr, .0105 + gr, .0090 + gr, .0072 + gr]); hand = union([hand, th], .010)
    kn = lambda P: 1 - (np.exp(-((P[:, 2] - .797) / .008) ** 2) * (P[:, 0] > hx))[:, None] * np.array([0, .10, .10]); m.sculpt(hand, (.10, -.06, .70), (.32, .08, .90), .0027, int(430 * q), 46, 0x332b28 if glove else W, 'leather' if glove else 'skin', 0 if glove else SKIN, 8, None, None if glove else kn, mirror=True)
    # ---- legs: one pair of trousers, or tights and a hem
    bot = a['bot']; w = g('leg', 1.0); lr = {'trousers': (.083, .060, .050), 'jeans': (.081, .057, .044), 'slim': (.078, .052, .037), 'shorts': (.086, .074, .07), 'wide': (.085, .070, .078)}.get(bot); part = lambda P: np.where(P[:, 0] < 0, 1, 2) + np.where(P[:, 2] < .50, 2, 0); hipx = .084 - .004 * fem; bare = bot in ('skirt', 'shorts', 'tights')
    if a['shoe'][0] == 'flat': bare_foot = [cap((hipx + .009, -.035, .046), (hipx + .019, .060, .034), .030, .030, (1, 1, .8)), cap((hipx + .019, .060, .034), (hipx + .020, .115, .022), .029, .020, (1.1, 1, .6))]
    else: bare_foot = []
    calf = [chain([(hipx, .004, .90), (hipx + .004, .008, .70), (hipx + .006, .010, .50), (hipx + .008, -.008, .36), (hipx + .009, -.014, .10)], [.080 * w, .068 * w, .0475 * w, .046 * w, .0315 * w], .03), ell((hipx + .008, -.022, .365), (.046 * w, .047 * w, .105)), ell((hipx + .006, .024, .505), (.034, .030, .040))] + bare_foot
    if bare: m.sculpt(both(union(calf, .03)), (-.21, -.14, .0), (.21, .17, .62 if bot != 'shorts' else .74), .006, 900, 130, W if bot != 'tights' else g('tights', 0x3a3438), 'skin' if bot != 'tights' else 'cloth', SKIN if bot != 'tights' else 0, part, split=lambda c: (c[:, 2] < (.61 if bot != 'shorts' else .73)) & (c[:, 2] > (.060 if not bare_foot else .018)))
    if lr:
        rt, rk, ra = (r * w for r in lr); kz = .50; LG = chain([(hipx, .000, .90), (hipx + .003, .006, .70), (hipx + .006, .010, .50), (hipx + .008, -.006, .32), (hipx + .009, -.012, .075)], [rt, (rt + rk) / 2 + .003, rk, (rk + ra) / 2 + .002, ra], .03); hi_ = g('hip', .15); base = union([both(LG), ell((0, -.010, .955), (hi_ + .004, .108 + .03 * g('belly', 0), .105)), both(ell((.060, -.052, .895), (.068 * w, .062, .070)))], .045)
        def cr(x, y, z): a_ = np.abs(x); W_ = warp(x, y, z, g('seed', 1) + 3); return .0042 * (bump(z, .50, .060) * np.sin(z * 120 + y * 40 + W_) * .9 + bump(z, .125, .060) * np.sin(z * 150 - y * 30 + W_) * (1.3 if bot != 'slim' else .5) + bump(z, .845, .055) * ramp(.0, .09, y) * np.sin(z * 95 + a_ * 75 + W_) + .30 * np.sin(z * 31 + a_ * 40 + W_) + (.55 * ramp(.80, .60, z) * np.exp(-((a_ - hipx - .004) / .012) ** 2) * (y > 0) if bot == 'trousers' else 0))
        hemz = dict(shorts=.545, slim=.088 if a['shoe'][0] != 'boot' else .165).get(bot, .052); f = keep(grow(base, cr), above(hemz), .006); f = keep(f, below(1.045), .01); wear = (lambda P: 1 + .16 * (np.exp(-(((np.abs(P[:, 0]) - .085) / .045) ** 2 + ((P[:, 2] - .68) / .15) ** 2)) * (P[:, 1] > 0)) - .10 * (np.abs(P[:, 2] - .06) < .01)) if bot in ('jeans', 'slim') else None
        m.sculpt(f, (-.24, -.19, hemz - .01), (.24, .17, 1.05), .006, int(1500 * q) if bot != 'shorts' else 900, 260, W, 'cloth', LEGS, part, None, wear)
        if g('belt'): m.sculpt(keep(grow(base, .004), lambda x, y, z: np.abs(z - 1.012) - .016, .003), (-.2, -.17, .98), (.2, .17, 1.05), .005, 260, 0, 0x3a2a20, 'leather', 0, 0)
    # ---- shoes: foot 26 cm, a little outward
    sh, scol, lace = a['shoe']; fx = hipx + .009; k = 1 - .09 * fem - .10 * kid; up_ = sh == 'boot'; P0, P1, P2 = (fx, -.040, .050), (fx + .010, .070 * k, .040), (fx + .012, .136 * k, .030)
    foot = union([cap(P0, P1, .040 * k, .041 * k, (1, 1, .9)), cap(P1, P2, .042 * k, .037 * k, (1.06, 1, .78)), cap((fx, -.030, .060), (fx, -.014, .092 if not up_ else .185), .039 * k, .036 * k if not up_ else .048)], .03)
    if sh == 'flat': foot = union([cap((fx, -.045, .040), P1, .033, .036, (1, 1, .8)), cap(P1, (fx + .010, .140 * k, .024), .036, .024, (1.05, 1, .6))], .02)
    sole = {'sneaker': .026, 'boot': .024, 'leather': .014, 'flat': .010}[sh]; cutz = lambda x, y, z: .004 - z + .10 * np.maximum(y - .12, 0)
    toe = lambda x, y, z: .001 - z + .07 * np.maximum(y - .13, 0); f = keep(grow(foot, lambda x, y, z: .0010 * np.sin(y * 300) * ramp(.07, .10, y) * ramp(.16, .13, y)), lambda x, y, z: sole - .002 - z + .07 * np.maximum(y - .13, 0), .002)
    if sh == 'flat': f = cut(keep(f, lambda x, y, z: z - .050 + .25 * np.maximum(-y - .02, -.5) * (y < -.02), .004), cap((fx, -.030, .075), (fx + .010, .085, .060), .030, .024), .004)
    elif not up_: f = keep(f, below(.108), .006)
    m.sculpt(f, (.0, -.12, -.01), (.2, .22, .24), .0042, 360 if not up_ else 460, 46, scol, 'leather', 0, 4, mirror=True); m.sculpt(keep(keep(grow(foot, .0035), toe, .003), lambda x, y, z: z - sole - .07 * np.maximum(y - .13, 0), .002), (.0, -.13, -.01), (.2, .22, .08), .0042, 150, 26, SOLE if sh == 'sneaker' else 0x1d1a18, 'rubber', 0, 4, mirror=True)
    if lace:
        k_ = Mesh('l'); fh = hitter(f, 2, 1, .3)
        for i in range(4): y = .030 + i * .021; u = np.array([fx - .014, fx + .006, fx + .026]); d, _ = fh(u, np.array([y, y + .004, y])); [k_.tube([(s * q_, y + (.004 if j == 1 else 0), z_ + .0015) for j, (q_, z_) in enumerate(zip(u, d))], .0026, lace, 'cloth', 4) for s in (1,)]
        for s, pt in ((1, 4), (-1, 3)): kk = Mesh('l'); kk.v = [Vector((v.x * s, v.y, v.z)) for v in k_.v]; kk.f = [dict(q_, i=q_['i'] if s > 0 else q_['i'][::-1]) for q_ in k_.f]; m.solid(kk, pt, far=False)
    # ---- things carried
    bag = g('bag')
    if bag == 'hand': k_ = union([box((-(ax + .060), .010, .600), (.045, .125, .090), .022)], 0); m.sculpt(grow(k_, lambda x, y, z: .002 * warp(x, y, z)), (-.40, -.14, .48), (-.14, .17, .72), .006, 260, 60, 0x6b4630, 'leather', 0, 7); k2 = Mesh('b'); [k2.tube([(-(ax + .060) + d, -.07, .675), (-(ax + .050), -.035, .775), (-(ax + .046), .010, .800), (-(ax + .050), .055, .775), (-(ax + .060) + d, .09, .675)], .0065, 0x5a3a28, 'leather', 5) for d in (-.02, .02)]; m.solid(k2, 7)
    if bag == 'tote': k_ = box((-(ax + .075), .0, .925), (.030, .150, .145), .016); m.sculpt(grow(k_, lambda x, y, z: .004 * warp(x, y, z, 3)), (-.36, -.18, .76), (-.20, .18, 1.09), .007, 280, 60, 0xd9ccb0, 'cloth', 0, 15); k2 = Mesh('b'); k2.tube([(-(ax + .070), -.08, 1.05), (-(ax + .050), -.05, 1.30), (-(ax + .008), -.01, 1.445), (-(ax + .050), .045, 1.30), (-(ax + .070), .08, 1.05)], .011, 0xcbbd9f, 'cloth', 5); m.solid(k2, 15)
    if bag == 'pack':
        r0 = -.104 * g('deep', 1) - pad; k_ = union([box((0, r0 - .065, 1.215), (.140, .072, .195), .050), box((0, r0 - .145, 1.150), (.105, .024, .095), .022)], .012); m.sculpt(k_, (-.17, r0 - .20, .99), (.17, r0 + .04, 1.43), .007, 560, 80, W, 'cloth', TWO, 15); k2 = Mesh('b'); d = .1 * g('deep', 1) + pad
        fy = lambda x, z: float(bh(np.array([x]), np.array([z]))[0][0]) + .006
        [k2.tube([(s * .075, r0 - .005, 1.395), (s * (sx - .075), -.03, 1.440 + pad * .8), (s * (sx - .066), fy(sx - .066, 1.405), 1.405), (s * (sx - .064), fy(sx - .064, 1.35), 1.35), (s * (sx - .060), fy(sx - .060, 1.28), 1.28), (s * (sx - .050), fy(sx - .050, 1.20), 1.20), (s * (sx - .030), .0, 1.10), (s * .10, r0 - .004, 1.06)], .0125, 0x2c2f36, 'cloth', 5) for s in (-1, 1)]; m.solid(k2, 15)
    return m

E_ = dict  # shorthand below
SNK = ('sneaker', 0xd9d6ce, 0xf2f0ea); DSN = ('sneaker', 0x39404c, 0xd8d6d0); OX = ('leather', 0x4a3324, 0x2a1c14); BLK = ('leather', 0x26221f, 0x161412); BT = ('boot', 0x3a2b22, 0x1d1512); FL = ('flat', 0x6a4534, None)
CAST = dict(
    # mild days
    man=E_(sx=.174, top='shirt', hem=.865, bot='trousers', shoe=OX, hair='short', age=.35, seed=1.0, beard=1.2),
    woman=E_(sx=.152, fem=1, waist=.108, hip=.150, bust=1, top='dress', hem=.47, flare=(.235, .195), sleeve='half', bot='skirt', shoe=FL, hair='long', vol=.009, bag='tote', iris=0x56663f, seed=2.2),
    elder=E_(sx=.172, top='polo', hem=.875, sleeve='half', belly=.75, waist=.142, bot='trousers', shoe=BLK, hair='bald', age=.9, glasses=0x2c2420, nose=1.15, brow=1.25, seed=3.1, op=.8, open=.82),
    girl=E_(sx=.150, fem=1, waist=.108, hip=.146, bust=.7, top='tee', hem=.905, sleeve='half', bot='slim', shoe=SNK, hair='tail', vol=.004, bag='pack', age=.1, iris=0x3f5a6e, cheek=1.15, seed=4.5),
    nonna=E_(sx=.157, fem=1, waist=.138, hip=.162, bust=1.1, belly=.45, top='cardigan', hem=.80, flare=(.19, .155), bot='trousers', leg=1.04, shoe=('leather', 0x3a302c, None), hair='bun', age=.95, bag='hand', glasses=0x7a4a3a, open=.82, seed=5.2, vol=.006),
    boy=E_(sx=.146, kid=1, waist=.118, hip=.138, top='tee', hem=.86, sleeve='half', bot='shorts', leg=.90, shoe=DSN, hair='short', vol=.015, age=0, seed=6.4),
    # cold days
    coat=E_(sx=.178, top='coat', hem=.58, flare=(.215, .175), bot='trousers', shoe=BLK, hair='short', scarf=True, age=.45, iris=0x42505a, jaw=1.06, seed=7.7, gloves=True),
    puffer=E_(sx=.157, fem=1, waist=.116, hip=.150, bust=.7, top='puffer', hem=.865, bot='slim', shoe=BT, hair='long', hat='beanie', age=.2, seed=8.3, lay='leather', iris=0x56663f),
    jacket=E_(sx=.175, top='jacket', hem=.825, flare=(.19, .15), belly=.5, waist=.138, bot='trousers', shoe=OX, hair='bald', hat='cap', age=.85, nose=1.12, brow=1.2, scarf=True, seed=9.1, open=.84),
    signora=E_(sx=.155, fem=1, waist=.126, hip=.158, bust=1, top='coat', hem=.52, flare=(.222, .180), bot='tights', shoe=BT, hair='bob', age=.7, bag='hand', gloves=True, seed=10.6, cheek=1.1),
    kid=E_(sx=.148, kid=1, waist=.120, hip=.140, top='puffer', hem=.84, bot='jeans', leg=.92, shoe=DSN, hair='short', hat='beanie', bag='pack', age=0, seed=11.3, lay='leather', gloves=True),
    # wet days
    rain=E_(sx=.172, top='rain', hem=.66, flare=(.215, .170), bot='trousers', shoe=BT, hair='short', hat='hood', age=.35, seed=12.9, lay='leather', fold=.0055),
)
HERO = E_(sx=.175, top='jacket', hem=.855, bot='jeans', shoe=BT, hair='short', vol=.014, scarf=True, age=.25, seed=1.9, curl=1.05, fine=1.35, iris=0x4a3a26)
def make(name):
    m = person(name, CAST[name]); return [m.bake(reach=.16), m.bake(far=True, reach=.16, rays=24)]
def painted(d, legs, skin, hair, two):
    """The traveller is drawn alone, so these colours are fixed here; the coat follows the season."""
    for code, c in ((LEGS, legs), (SKIN, skin), (HAIR, hair), (TWO, two)): k = d['dat'][:, 2] == code; d['col'][k, :3] = np.clip(d['col'][k, :3] / 128 * np.array(rgb(c)), 0, 255); d['dat'][k, 2] = 0
    return d
def hero(): return painted(person('hero', HERO).bake(reach=.16), 0x3c4656, 0xd0a084, 0x4a3224, 0xb5823c)
def umbrella():
    """Held in the right hand by a bent arm: the grip is where the hand gets to (pose 'umbrella' in shade.js)."""
    k = Mesh('umbrella'); hx, hy, hz = .222, .270, 1.200; top = 2.08; n = 8; R = .52; c = (hx - .09, hy - .17); k.tube([(hx, hy, hz - .10), (hx, hy, hz + .05), (c[0], c[1], top)], [.011, .009, .005], 0x3a2a20, 'leather', 6); k.tube([(hx, hy, hz - .10), (hx, hy + .012, hz - .125), (hx, hy + .035, hz - .125), (hx, hy + .045, hz - .105)], .010, 0x3a2a20, 'leather', 6); k.tube([(c[0], c[1], top - .02), (c[0], c[1], top + .05)], .004, 0x9a9a9a, 'chrome', 5)
    P = [(c[0], c[1], top)]; rows = 4
    for r in range(1, rows + 1):
        for i in range(n * 2): a = pi * i / n; t = r / rows; s = R * math.sin(t * 1.25) / math.sin(1.25) * (1 if i % 2 == 0 else .955); P.append((c[0] + s * math.cos(a), c[1] + s * math.sin(a), top - .215 * t ** 2.1 + (0 if i % 2 == 0 else .018 * t ** 3)))
    F = [(0, 1 + i, 1 + (i + 1) % (2 * n)) for i in range(2 * n)] + [(1 + r * 2 * n + i, 1 + (r + 1) * 2 * n + i, 1 + (r + 1) * 2 * n + (i + 1) % (2 * n), 1 + r * 2 * n + (i + 1) % (2 * n)) for r in range(rows - 1) for i in range(2 * n)]
    k.tint = True; k.add(P, F, W, 'cloth', smooth=True); k.add([(x, y, z - .004) for x, y, z in P], [f[::-1] for f in F], (88, 88, 88), 'cloth', smooth=True); k.tint = False; [k.tube([P[0], *[(x, y, z - .006) for x, y, z in (P[1 + r * 2 * n + 2 * i] for r in range(rows))]], .0022, 0x8d9094, 'chrome', 3, caps=False) for i in range(n)]
    m = Model('umbrella'); m.solid(k, 15); return m.bake(reach=.3, rays=24)
if __name__ == '__main__': one_part(lambda n: [hero()] if n == 'hero' else [umbrella()] if n == 'umbrella' else make(n))
