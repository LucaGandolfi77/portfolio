"""The cars parked and driving about: six everyday shapes of an Italian town, invented and without a brand. Sculpted as one skin, then
glass, gaps between panels, lamps and plates are laid exactly on it. Wheels are separate meshes, put in place when the game loads (see js/render/props.js).
Parts: 0 body, 1/2 front wheels (left, right), 3/4 rear ones. extra[name] says where axles and seats are, in the game's axes.
    blender -b --factory-startup -P blender/life.py -- traffic"""
import os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from sculpt import *
P_ = (128, 128, 128); BLK = 0x15171a; PLA = 0x24272a; CLEAR = 0x1a1f24
KEYS = ['city', 'small', 'saloon', 'wagon', 'suv', 'van']
# body, cab: outlines seen from the right (y forward, z up). belt: lower edge of the glass, back and front. cuts: posts between side windows.
SPEC = dict(
    city=dict(L=3.56, W=1.62, r=.285, ax=(-1.17, 1.19), body=[(-1.70, .30), (-1.765, .50), (-1.755, .74), (-1.72, .95), (-1.60, .985), (0, .955), (.80, .915), (1.15, .875), (1.50, .765), (1.70, .630), (1.775, .46), (1.735, .28), (1.55, .20), (-1.52, .20)], cab=[(-1.60, .50), (-1.735, .78), (-1.70, 1.10), (-1.58, 1.36), (-1.34, 1.465), (-.60, 1.500), (-.05, 1.480), (.28, 1.385), (1.14, .86)], belt=(1.005, .955), cuts=[(-1.44, -.50), (-.43, 1.0)], doors=[-.46, .84], wheel='steel', seat=(.05, -.72), face='round'),
    small=dict(L=4.00, W=1.75, r=.310, ax=(-1.27, 1.29), body=[(-1.91, .32), (-1.985, .52), (-1.965, .76), (-1.92, .97), (-1.75, 1.005), (0, .965), (.82, .915), (1.25, .865), (1.68, .745), (1.90, .610), (1.985, .44), (1.94, .27), (1.72, .19), (-1.70, .19)], cab=[(-1.82, .52), (-1.945, .80), (-1.86, 1.10), (-1.66, 1.35), (-1.38, 1.435), (-.55, 1.465), (.02, 1.440), (.36, 1.345), (1.24, .85)], belt=(1.030, .955), cuts=[(-1.70, -1.13), (-1.08, -.20), (-.14, 1.1)], doors=[-1.02, -.17, .88], wheel='alloy', seat=(.10, -.78), face='slim'),
    saloon=dict(L=4.58, W=1.81, r=.325, ax=(-1.36, 1.44), body=[(-2.20, .34), (-2.285, .55), (-2.27, .78), (-2.20, .985), (-2.05, 1.025), (-1.50, 1.020), (0, .965), (.90, .915), (1.35, .870), (1.90, .745), (2.17, .605), (2.27, .44), (2.22, .27), (1.95, .19), (-1.95, .19)], cab=[(-1.86, .90), (-1.38, 1.245), (-.98, 1.385), (-.45, 1.440), (.08, 1.425), (.44, 1.335), (1.30, .85)], belt=(1.030, .955), cuts=[(-1.40, -1.02), (-.97, -.16), (-.10, 1.15)], boot=True, doors=[-1.05, -.13, .92], wheel='alloy', seat=(.13, -.78), face='slim'),
    wagon=dict(L=4.56, W=1.80, r=.320, ax=(-1.36, 1.43), body=[(-2.20, .34), (-2.275, .55), (-2.255, .80), (-2.20, 1.00), (-1.95, 1.030), (0, .970), (.90, .915), (1.35, .870), (1.90, .745), (2.16, .605), (2.26, .44), (2.21, .27), (1.95, .19), (-1.95, .19)], cab=[(-2.10, .55), (-2.235, .84), (-2.10, 1.15), (-1.88, 1.37), (-1.60, 1.445), (-.60, 1.475), (.05, 1.440), (.42, 1.340), (1.28, .85)], belt=(1.035, .955), cuts=[(-1.98, -1.16), (-1.09, -.17), (-.11, 1.15)], doors=[-1.12, -.14, .92], wheel='alloy', seat=(.13, -.78), face='slim', rails=True),
    suv=dict(L=4.28, W=1.82, r=.345, ax=(-1.30, 1.34), body=[(-2.04, .40), (-2.125, .60), (-2.105, .88), (-2.05, 1.09), (-1.85, 1.125), (0, 1.085), (.85, 1.045), (1.30, 1.000), (1.80, .905), (2.05, .755), (2.125, .54), (2.07, .36), (1.84, .265), (-1.80, .265)], cab=[(-1.95, .65), (-2.085, .92), (-1.96, 1.25), (-1.72, 1.50), (-1.42, 1.585), (-.60, 1.620), (.00, 1.590), (.33, 1.495), (1.22, .98)], belt=(1.155, 1.085), cuts=[(-1.74, -1.16), (-1.10, -.22), (-.15, 1.1)], doors=[-1.04, -.18, .86], wheel='alloy', seat=(.08, -.80), face='high', clad=True, rails=True, up=.12),
    van=dict(L=4.46, W=1.83, r=.315, ax=(-1.36, 1.37), body=[(-2.14, .34), (-2.215, .52), (-2.215, .90), (-2.205, 1.10), (-1.50, 1.12), (0, 1.07), (.95, 1.005), (1.40, .945), (1.85, .815), (2.10, .655), (2.20, .46), (2.15, .28), (1.90, .20), (-1.95, .20)], cab=[(-2.10, .50), (-2.210, .85), (-2.200, 1.45), (-2.14, 1.745), (-1.95, 1.815), (-.70, 1.835), (.05, 1.800), (.50, 1.650), (1.42, .93)], belt=(1.10, 1.045), cuts=[(.02, 1.25)], doors=[-1.02, -.04, 1.00], wheel='steel', seat=(.30, 99), face='high', van=True, up=.06),
)
def rounded(P, n=5): return [tuple(p) for p in smooth_line(P, n, True)]
def corner(P, r, n=3):
    """Polygon with its corners eased."""
    o = []; N = len(P)
    for i in range(N):
        a, b, c = (np.asarray(P[(i + k) % N], 'f8') for k in (-1, 0, 1)); u, v = a - b, c - b; d = min(r, .45 * np.linalg.norm(u), .45 * np.linalg.norm(v)); p, q = b + u / max(np.linalg.norm(u), 1e-9) * d, b + v / max(np.linalg.norm(v), 1e-9) * d; o += [tuple((1 - t) ** 2 * p + 2 * t * (1 - t) * b + t * t * q) for t in np.linspace(0, 1, n + 1)]
    return o
def skin(s):
    L, W, r = s['L'], s['W'], s['r']; B, C = table2(rounded(s['body'])), table2(rounded(s['cab'])); H = W / 2; b0, b1 = s['belt']; up = s.get('up', 0); van = s.get('van'); top = max(p[1] for p in s['cab'])
    def hw(y, z): t = np.abs(y) / (L / 2); zz = z - up; return H * (1 - (.15 if not van else .09) * t ** 5 - .03 * t ** 2 * (y > 0)) - .030 * ramp(.46, .20, zz) - .012 * bump(zz, .46, .10) + .010 * bump(zz, .80, .07) - .035 * ramp(.82, 1.02, zz)
    def body(x, y, z): a = np.abs(x); return smax(B(y, z + .055 * (a / H) ** 2.5 * (y > .6) + .02 * (a / H) ** 2), a - hw(y, z), .11)
    def belt(y): return b0 + (b1 - b0) * np.clip((y + 1.9) / 2.9, 0, 1)
    def cw(y, z): h = np.maximum(z - belt(y), 0); return H * (1 - .10 * np.abs(y / (L / 2)) ** 4) - .062 - (.30 if not van else .12) * h - (.10 if not van else .05) * h ** 2 - (.16 if not van else .22) * ramp(.3, 1.6, y) * .6
    def cab(x, y, z): a = np.abs(x); return smax(C(y, z + .040 * (a / H) ** 2), a - cw(y, z), .10)
    def arch(x, y, z):
        d = 9
        for ay in s['ax']: d = np.minimum(d, np.sqrt((y - ay) ** 2 + (z - r) ** 2) - r - .050)
        return np.maximum(d, H - .30 - np.abs(x))
    def whole(x, y, z, open_=False):
        d = smin(body(x, y, z), cab(x, y, z), .045 + .05 * ramp(-.9, -1.6, y) * (not s.get('boot'))); e = 9
        for ay in s['ax']: e = np.minimum(e, np.abs(np.sqrt((y - ay) ** 2 + (z - r) ** 2) - r - .072))
        d = d - .011 * np.exp(-(e / .030) ** 2) * (np.abs(x) > H - .20) * (z < .9); return d if open_ else smax(d, -arch(x, y, z), .010)
    return whole, hw, cw, belt, C, arch
def turned(f, a): c, s_ = math.cos(a), math.sin(a); return lambda x, y, z: f(x * c - y * s_, x * s_ + y * c, z)
class Skin:
    """Draws on the finished skin from a side: 'R' right, 'F' front, 'B' back, 'T' top, or from the front/back corner at an angle."""
    def __init__(self, m, f): self.m = m; self.f = f; self.h = {}; self.tree = {}
    def look(self, side, a=0):
        k = (side, a)
        if k not in self.h: axis, sign = dict(R=(0, 1), F=(1, 1), B=(1, -1), T=(2, 1))[side]; self.h[k] = (hitter(turned(self.f, a) if a else self.f, axis, sign, 2.6 if axis == 1 else 2.0, 60, 2.6), axis, sign)
        return self.h[k]
    def on(self, where, side, a=0):
        """Where the eye meets either the true skin or the reduced one, whichever is further out: drawings never sink."""
        hit, axis, sign = self.look(side, a); tree = self.tree[where]; c, s = math.cos(a), math.sin(a)
        def f(u, v):
            D, N = hit(u, v); D = D.copy()
            for i in range(len(u)):
                o = [float(u[i]), float(v[i])]; o.insert(axis, 3. * sign); d = [0, 0, 0]; d[axis] = -sign; h = tree.ray_cast(Vector((o[0] * c - o[1] * s, o[0] * s + o[1] * c, o[2])), Vector((d[0] * c - d[1] * s, d[0] * s + d[1] * c, d[2])))
                if h[0] is not None: q = (h[0].x * c + h[0].y * s, -h[0].x * s + h[0].y * c, h[0].z)[axis]; D[i] = max(D[i], q) if sign > 0 else min(D[i], q)
            return D, N
        return f, axis, sign
    def draw(self, side, P, col, lay, code=0, lift=.004, step=.16, far=False, near=True, **k):
        if near: self._draw('near', side, P, col, lay, code, lift + .006 * (side == 'F'), step, **k)   # the nose is the most curved part: flat drawings need more air
        if far: self._draw('far', side, P, col, lay, code, lift * 1.6, step * 1.6, **k)
    def _draw(self, where, side, P, col, lay, code, lift, step, a=0, both=None, holes=()):
        far = where == 'far'; near = not far; hit, axis, sign = self.on(where, side, a); both = side == 'R' or a != 0 if both is None else both; n0, n1 = len(self.m.near), len(self.m.far); self.m.decal(hit, P, col, lay, code, 0, axis, sign, lift, step, far, near, holes); M = np.array([-1, 1, 1])
        for L, n in ((self.m.near, n0), (self.m.far, n1)):
            for i in range(n, len(L)):
                p, N, T, *o = L[i]
                if a: c, s = math.cos(a), math.sin(a); R = np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]]); p, N = p @ R.T, N @ R.T; L[i] = (p, N, T, *o)
                if both: L.append((p * M, N * M, T[:, ::-1], *o))
    def line(self, side, P, w, col=0x0c0d0e, lay='rubber', lift=.0035, closed=False, far=False, **k):
        """A gap between panels: a thin ribbon."""
        if far: return
        lift += .006 * (side == 'F')
        P = [np.asarray(p, 'f8') for p in P]; Q = []; n = len(P)
        for i in range(n if closed else n - 1): a, b = P[i], P[(i + 1) % n]; c = max(1, int(np.linalg.norm(b - a) / .09)); Q += [a + (b - a) * t / c for t in range(c)]
        if not closed: Q.append(P[-1])
        Q = np.array(Q); d = (np.roll(Q, -1, 0) - np.roll(Q, 1, 0)) if closed else np.gradient(Q, axis=0); d /= np.maximum(np.linalg.norm(d, axis=1, keepdims=True), 1e-9); e = np.stack([-d[:, 1], d[:, 0]], 1) * w / 2; N = len(Q); hit, axis, sign = self.on('near', side, k.get('a', 0)); V = np.concatenate([Q + e, Q - e]); D, nn = hit(V[:, 0], V[:, 1]); o = [0, 1, 2]; o.remove(axis); p = np.empty((2 * N, 3)); p[:, o[0]] = V[:, 0]; p[:, o[1]] = V[:, 1]; p[:, axis] = D; p += nn * lift; T = np.array([t for i in range(N if closed else N - 1) for j in [(i + 1) % N] if abs(D[i] - D[j]) < .09 for t in ((i, N + i, N + j), (i, N + j, j))]); fl = np.cross(p[T[:, 1]] - p[T[:, 0]], p[T[:, 2]] - p[T[:, 0]])[:, axis] * sign < 0; T[fl] = T[fl][:, ::-1]; self.m.put(p, nn, T, col, lay, 0, 0, None, False, True, True)
        if side == 'R' or k.get('both'): M = np.array([-1, 1, 1]); self.m.put(p * M, nn * M, T[:, ::-1], col, lay, 0, 0, None, False, True, True)
def plate(K, side, z, y=0):
    w, h = .26, .055; up = .009 * (side == 'F'); K.draw(side, corner([(-w - .008, z - h - .008), (w + .008, z - h - .008), (w + .008, z + h + .008), (-w - .008, z + h + .008)], .008, 1), BLK, 'rubber', lift=.008 + up, step=0); K.draw(side, [(-w, z - h), (w, z - h), (w, z + h), (-w, z + h)], 0xdfe0da, 'enamel', lift=.012 + up, step=0, far=True); rnd = random.Random(5)
    for s in (-1, 1): K.draw(side, [(s * w, z - h), (s * (w - .032), z - h), (s * (w - .032), z + h), (s * w, z + h)], 0x28498f, 'enamel', lift=.0145 + up, step=0)
    for i, x in enumerate((-.175, -.125, -.055, -.005, .045, .115, .165)):                   # marks that look like letters from a few steps away, and say nothing
        g = [[(-.016, -.034), (-.008, -.034), (-.008, .034), (-.016, .034)], [(.008, -.034), (.016, -.034), (.016, .034), (.008, .034)], [(-.016, .026), (.016, .026), (.016, .034), (-.016, .034)], [(-.016, -.004), (.016, -.004), (.016, .004), (-.016, .004)], [(-.016, -.034), (.016, -.034), (.016, -.026), (-.016, -.026)]]
        for q in rnd.sample(g, 3): K.draw(side, [(x + u, z + v) for u, v in q], 0x1c1d22, 'rubber', lift=.0150 + up, step=0)
def car(name):
    s = SPEC[name]; m = Model(name); L, W, r = s['L'], s['W'], s['r']; H = W / 2; f, hw, cw, belt, C, arch = skin(s); up = s.get('up', 0); van = s.get('van'); top = max(p[1] for p in s['cab']); K = Skin(m, f)
    V, Q = fine(f, (-H - .05, -L / 2 - .05, .12), (H + .05, L / 2 + .05, top + .05), .016); wt = lambda V: np.clip(.35 + .5 * (np.abs(arch(*V.T)) < .03) + .4 * (V[:, 2] > .45) * (np.abs(V[:, 1]) > L / 2 - .5) + .60 * (np.abs(V[:, 1] - s['cab'][-1][0]) < .26) * (V[:, 2] > .74), 0, 1)
    for far, n in ((False, 4600), (True, 560)):
        P, T = reduce(V, Q, n, wt(V)); N = normals(f, P, .004)
        for _ in range(2): P = P - N * np.clip(f(*P.T.astype('f4')), -.01, .01)[:, None]
        P, T = slice_z(P, T, low_z := .285 + up, 9 if far else .30); N = normals(f, P, .004); K.tree['far' if far else 'near'] = BVHTree.FromPolygons([tuple(v) for v in P], [tuple(int(i) for i in t) for t in T]); c = P[T].mean(1); g = N[T].mean(1); inside = (arch(c[:, 0], c[:, 1], c[:, 2]) < .014) & ((np.abs(g[:, 0]) < .72) | (np.abs(c[:, 0]) < H - .12)) | (g[:, 2] < -.75) & (c[:, 2] < .34 + up); under = ~inside & (c[:, 2] < low_z)
        for dark, pick in ((0, ~inside & ~under), (1, inside), (2, under)):
            t = T[pick]; u = np.unique(t); M_ = N if dark else normals(lambda x, y, z: f(x, y, z, True), P, .006); k = np.full(len(P), -1); k[u] = np.arange(len(u)); m.put(P[u], M_[u], k[t], (P_, 0x0b0c0d, PLA)[dark], 'rubber' if dark else 'paint', 0 if dark else 255, 0, None, far, not far)
    # ---- glass
    def roof(y, off): zz = np.linspace(.8, top + .02, 260, dtype='f4'); d = C(np.full(260, y, 'f4'), zz); k = np.nonzero(d < -off)[0]; return float(zz[k[-1]]) if len(k) else 0
    def pane(a, b, off, low): ys = [y for y in np.linspace(a, b, max(5, int((b - a) / .11) + 2)) if roof(y, off) > belt(y) + low + .03]; return None if len(ys) < 2 else corner([(y, belt(y) + low) for y in ys[:: max(1, len(ys) // 4)]] + [(y, belt(y) + low) for y in ys[-1:]] + [(y, roof(y, off)) for y in ys[::-1]], .016, 1)
    c = s['cuts']; dl = pane(c[0][0] - .04, c[-1][1] + .04, .052, .002)
    if dl: K.draw('R', dl, BLK, 'paint', lift=.0045, far=True, step=.085)
    for a, b in c:
        p = pane(a, b, .072, .020)
        if p: K.draw('R', p, CLEAR, 'glass', lift=.0080, far=True, step=.085)
    cowl = s['cab'][-1]; zt = s['cab'][-2][1]; z0 = belt(1.0) + .005 if not van else belt(1.2) + .015; head_ = s['cab'][-3]; z1 = (zt + head_[1]) / 2 - .012; lim = lambda z, o: float(cw(np.float32(.5), np.float32(z))) - o
    scr = lambda o, e: corner([(-lim(z0, o + .015), z0 + e), (lim(z0, o + .015), z0 + e), (lim(z1, o + .055), z1 - e), (-lim(z1, o + .055), z1 - e)], .05, 4)
    K.draw('F', scr(.070, 0), BLK, 'paint', lift=.0045, far=True, step=.085); K.draw('F', scr(.100, .028), CLEAR, 'glass', lift=.0080, far=True, step=.085)
    rz = [p for p in s['cab'] if p[0] < -.9 and p[1] > s['belt'][0]]; b0 = s['belt'][0] + (.03 if not van else .12); b1 = max(p[1] for p in s['cab'] if p[0] < (-1.0 if name != 'saloon' else -.9)) - (.085 if not van else .28); rear = lambda o, e: corner([(-lim(b0, o + .05), b0 + e), (lim(b0, o + .05), b0 + e), (lim(b1, o + .09), b1 - e), (-lim(b1, o + .09), b1 - e)], .05, 4)
    if van: [K.draw('B', corner([(x0, b0), (x1, b0), (x1, b1), (x0, b1)], .04, 3), BLK, 'paint', lift=.005, far=True) for x0, x1 in ((-.62, -.05), (.05, .62))]; K.line('B', [(0, .36), (0, top - .05)], .010); K.line('B', corner([(-.74, .40), (.74, .40), (.70, top - .075), (-.70, top - .075)], .06), .009, closed=True)
    else: K.draw('B', rear(.065, 0), BLK, 'paint', lift=.0045, far=True, step=.085); K.draw('B', rear(.090, .025), CLEAR, 'glass', lift=.0080, far=True, step=.085); K.line('B', [(-.46, b0 + .055), (.02, b0 + .030)], .010, 0x0c0d0e, lift=.013)
    for x0, x1 in ((-.50, .02), (.02, .56)): K.line('F', [(x0, z0 + .030), (x1 - .02, z0 + .045)], .012, 0x0c0d0e, lift=.014)
    # ---- gaps: doors, bonnet, boot, filler cap
    sill = .295 + up; dd = s['doors']
    for i, y in enumerate(dd):
        yy = lambda z, y=y, i=i: y if i else max(y, 0) if False else y; bt = belt(y); P = [(y + .00, bt + .004), (y + .01, .80 + up), (y, .55 + up), (y - .01, sill)]
        if i == 0 and len(dd) == 3 and not van: ay, rr = s['ax'][0], r + .085; P = [(y - .05, bt + .004), (y - .045, .84 + up)] + [(ay + rr * math.cos(t), r + rr * math.sin(t)) for t in np.linspace(.95, .25, 5)] + [(y + .06, sill)]
        K.line('R', P, .007)
    for y in dd[:-1]: q = (y + .09 if not van else y + .10) + (0); z = belt(y) - .085; K.draw('R', corner([(q - .01, z - .022), (q + .17, z - .022), (q + .17, z + .022), (q - .01, z + .022)], .018, 2), P_, 'paint', 255, lift=.004, step=0); k = Mesh('h'); hx = float(K.look('R')[0](np.array([q + .08]), np.array([z]))[0][0]); [k.tube([(sd * (hx - .004), q + .005, z), (sd * (hx + .020), q + .025, z), (sd * (hx + .020), q + .135, z), (sd * (hx - .004), q + .155, z)], .0095, P_, 'paint', 6) for sd in (-1, 1)]; m.solid(k, 0, 255, far=False, flat=True)
    if van: K.line('R', [(-1.95, belt(-1) + .09), (-.10, belt(0) + .06)], .012, PLA)
    by = s['cab'][-1][0] - .02; fx = L / 2; K.line('T', [(-H + .17, by - .10), (-H + .155, by + .12), (-H + .20, fx - .34), (-H + .34, fx - .20), (0, fx - .15), (H - .34, fx - .20), (H - .20, fx - .34), (H - .155, by + .12), (H - .17, by - .10)], .008)
    K.line('T', [(-H + .34, by + .10), (-H + .36, fx - .42)], .014, (112, 112, 112), 'paint', lift=.002) if False else None; fc = (s['ax'][0] - .02, .88 + up); K.line('R', [(fc[0] + .070 * math.cos(t), fc[1] + .070 * math.sin(t)) for t in np.linspace(0, 2 * pi, 12, endpoint=False)], .005, closed=True) if not van else None
    # ---- boot lid, bumpers, grille, lamps
    bz = .50 + up; zl = s['belt'][0] - .01
    if name == 'saloon': K.line('B', [(-.66, .985), (-.64, .70), (-.52, .60), (.52, .60), (.64, .70), (.66, .985)], .008)
    elif not van: K.line('B', [(-.64, zl), (-.63, bz + .17), (-.52, bz + .05), (.52, bz + .05), (.63, bz + .17), (.64, zl)], .008)
    K.line('B', [(-H + .06, bz - .015), (-.3, bz - .005), (.3, bz - .005), (H - .06, bz - .015)], .007)
    if s.get('clad'):
        for ay in s['ax']: A = np.linspace(-.35, pi + .35, 19); K.draw('R', [(ay + (r + .115) * math.cos(t), max(.28, r + (r + .115) * math.sin(t))) for t in A] + [(ay + (r + .053) * math.cos(t), max(.28, r + (r + .053) * math.sin(t))) for t in A[::-1]], PLA, 'rubber', lift=.007, far=True)
    gz = (.455 if s['face'] != 'high' else .53) + up * .6; lz = {'round': .665, 'slim': .655, 'high': .770}[s['face']] + (up * .55 if s['face'] == 'high' else 0) - (.03 if van else 0); face = s['face']; tail = -L / 2
    K.draw('F', corner([(-.46, gz - .085), (.46, gz - .085), (.56, gz + .03), (.50, gz + .055), (-.50, gz + .055), (-.56, gz + .03)], .03), 0x0e0f10, 'rubber', lift=.006, far=True); [K.line('F', [(sd * .29, gz - .05 + i * .032), (sd * .47, gz - .05 + i * .032)], .007, 0x3a3e42, 'enamel', lift=.0085) for i in range(3) for sd in (-1, 1)]
    if face != 'round': K.draw('F', corner([(-.44, lz - .030), (.44, lz - .030), (.47, lz + .018), (-.47, lz + .018)], .016), 0x111214, 'paint', lift=.006, far=True); K.line('F', [(-.43, lz - .006), (.43, lz - .006)], .006, 0xb9bdc0, 'chrome', lift=.0085)
    K.draw('F', [(.036 * math.cos(t), lz + (.0 if face == 'round' else -.006) + .030 * math.sin(t)) for t in np.linspace(0, 2 * pi, 14, endpoint=False)], 0xc4c8ca, 'chrome', lift=.010, step=0); plate(K, 'F', gz - .005 if face != 'high' else gz - .02)
    a = -.50                                                                                                                        # the front corner, seen from a little outside
    def at(x, y): c, n = math.cos(a), math.sin(a); return x * c + y * n                                                             # where a point of the plan falls in that view
    fy = lambda x, z: float(K.look('F')[0](np.array([x]), np.array([z]))[0][0]); ux = lambda x, z: at(x, fy(x, z))
    if face == 'round':
        c0 = ux(.575, lz); R = [(c0 + .098 * math.cos(t), lz + .098 * math.sin(t)) for t in np.linspace(0, 2 * pi, 22, endpoint=False)]; rr = lambda q, dz=0: [(c0 + q * math.cos(t), lz + dz + q * math.sin(t)) for t in np.linspace(0, 2 * pi, 18, endpoint=False)]; K.draw('F', R, 0xb4b8bb, 'chrome', lift=.005, a=a, far=True); K.draw('F', rr(.086), 0x6a7076, 'enamel', lift=.0075, a=a, far=True); K.draw('F', rr(.050), 0xf4f5f2, 'enamel', 248, lift=.011, a=a, far=True); K.line('F', rr(.074), .012, 0xe9ecee, 'enamel', lift=.0105, closed=True, a=a) if False else None
    else:
        i0, i1 = ux(.47, lz), ux(.47, lz) + (.36 if not van else .33); h = .058 if not van else .085; O = [(i0, lz - h * .62), (i0 + .18, lz - h * .95), (i1, lz - h * .25), (i1 + .02, lz + h * .95), (i0 + .15, lz + h * .62), (i0 - .005, lz + h * .15)]; K.draw('F', corner(O, .02), 0x14171a, 'paint', lift=.005, a=a, step=.08, far=True)
        K.draw('F', corner([(i0 + .030, lz - h * .40), (i0 + .135, lz - h * .58), (i0 + .135, lz + h * .30), (i0 + .030, lz + h * .05)], .014), 0xf2f5f8, 'enamel', 248, lift=.009, a=a, step=0, far=True); K.draw('F', corner([(i0 + .165, lz - h * .58), (i0 + .250, lz - h * .40), (i0 + .255, lz + h * .45), (i0 + .165, lz + h * .33)], .014), 0xc9d0d6, 'enamel', 248, lift=.009, a=a, step=0); K.draw('F', [(i0 + .020, lz + h * .22), (i0 + .15, lz + h * .50), (i1 - .01, lz + h * .80), (i1 - .012, lz + h * .62), (i0 + .15, lz + h * .34), (i0 + .020, lz + h * .08)], 0xffffff, 'enamel', 248, lift=.0095, a=a, step=.08)
    K.draw('F', corner([(.60, gz - .06), (.70, gz - .05), (.70, gz + .015), (.60, gz + .01)], .015), 0x0e0f10, 'rubber', lift=.006, both=True); K.draw('F', [(.648 + .024 * math.cos(t), gz - .02 + .024 * math.sin(t)) for t in np.linspace(0, 2 * pi, 10, endpoint=False)], 0xb9c0c6, 'enamel', lift=.009, step=0, both=True)
    # tail
    b = .50; by2 = lambda x, z: float(K.look('B')[0](np.array([x]), np.array([z]))[0][0]); tz = (.80 if not van else .88) + up * .9; cu = lambda x, z: x * math.cos(b) + by2(x, z) * math.sin(b); j = cu(H - .20, tz)
    if van: T_ = [(j - .02, tz - .17), (j + .085, tz - .17), (j + .085, tz + .20), (j - .02, tz + .20)]
    elif face == 'round': T_ = [(j - .045, tz - .085), (j + .070, tz - .085), (j + .070, tz + .095), (j - .045, tz + .095)]
    else: T_ = [(j - .155, tz - .028), (j + .03, tz - .055), (j + .13, tz - .035), (j + .14, tz + .060), (j + .0, tz + .060), (j - .155, tz + .035)]
    K.draw('B', corner(T_, .02), 0x5c0f0e, 'paint', lift=.006, a=b, step=.08, far=True); cx, cz = np.mean([p[0] for p in T_]), np.mean([p[1] for p in T_]); K.draw('B', corner([(cx + (u - cx) * .84, cz + (v - cz) * .62 + .004) for u, v in T_], .014), 0xc4201c, 'enamel', 247, lift=.0095, a=b, step=.08, far=True); K.draw('B', corner([(cx + (u - cx) * .70, cz + (v - cz) * .13 - (.030 if not van else .11)) for u, v in T_], .004, 1), 0xd98a3a if not van else 0xd9d9d4, 'enamel', lift=.012, a=b, step=0)
    plate(K, 'B', .66 + up if name != 'saloon' else .74); K.draw('B', corner([(.50, .36 + up), (.62, .36 + up), (.62, .385 + up), (.50, .385 + up)], .008), 0x8f1512, 'enamel', lift=.006, step=0, both=True); K.draw('B', [(.030 * math.cos(t), (.66 + up if name != 'saloon' else .74) + .115 + .025 * math.sin(t)) for t in np.linspace(0, 2 * pi, 12, endpoint=False)], 0xc4c8ca, 'chrome', lift=.008, step=0)
    # ---- mirrors, aerial, rails
    my = s['cuts'][-1][1] - .30; mz = belt(my) + .075; mx = float(cw(np.float32(my), np.float32(mz))) + .115; mir = union([ell((mx, my, mz), (.088, .060, .064)), cap((mx - .11, my + .015, mz - .050), (mx - .01, my, mz - .035), .017)], .02); mir = keep(mir, lambda x, y, z: (my - .026) - y, .012); m.sculpt(mir, (mx - .2, my - .12, mz - .12), (mx + .12, my + .12, mz + .1), .007, 230, 26, P_, 'paint', 255, 0, mirror=True, flat=True); mh = hitter(mir, 1, -1, .8, 60, 2)
    for sd in (1, -1): n0 = len(m.near); m.decal(mh, corner([(mx - .062, mz - .040), (mx + .062, mz - .044), (mx + .066, mz + .030), (mx - .058, mz + .040)], .02), 0xb8c2ca, 'chrome', 0, 0, 1, -1, .003); q = m.near[-1]; m.near[-1] = (q[0] * [sd, 1, 1], q[1] * [sd, 1, 1], q[2][:, ::sd], *q[3:])
    k = Mesh('x'); ry = s['cab'][4][0] if name != 'saloon' else -.75; rzf = lambda x, y: float(K.look('T')[0](np.array([x]), np.array([y]))[0][0])
    if name in ('city', 'van'): k.tube([(0, .02, rzf(0, .02)), (0, -.28, rzf(0, .02) + .22)], .004, BLK, 'rubber', 4)
    else: m.sculpt(ell((0, ry + .04, rzf(0, ry) + .012), (.020, .075, .038)), (-.04, ry - .06, top - .09), (.04, ry + .14, top + .08), .006, 70, 0, P_, 'paint', 255)
    if s.get('rails'): [k.tube([(sd * .545, yy, rzf(.545, yy) + (.004 if e in (0, 6) else .040)) for e, yy in enumerate(np.linspace(s['cab'][3][0] + .18, s['cab'][6][0] - .02, 7))], .012, 0x5a5f63, 'enamel', 6) for sd in (-1, 1)]
    if k.f: m.solid(k, 0, far=False, flat=True)
    seat = s['seat']; ex = dict(axle=[-s['ax'][1], -s['ax'][0], r, H - .105], cab=[-seat[0], -seat[1], belt(0) - .02, H - .17], wheel=s['wheel'], roof=round(top - .06, 3), size=[L, W, round(top, 3)]); out = [m.bake(reach=.45, rays=48, ground=True, strength=.8, off=.03), m.bake(far=True, reach=.45, rays=32, ground=True, strength=.8, off=.03)]
    for o in out: lay = o['dat'][:, 0] == NAMES.index('paint'); o['col'][lay, 3] = 255 - (255 - o['col'][lay, 3]) * .45   # a blotch on enamel reads as a dent
    return out, ex
def wheel(kind):
    """Outer face towards +x, radius .31 (scaled to each car)."""
    X = Vector((1, 0, 0)); r = .31; m = Model('wheel_' + kind); seg = 28; k = Mesh('t'); tyre = [(.205, .088), (.222, .096), (.262, .101), (.290, .094), (.304, .078), (.3095, .050), (.310, .0), (.3095, -.050), (.304, -.078), (.290, -.094), (.262, -.100), (.205, -.09)]
    k.lathe(tyre[::-1], seg, 0x1b1c1d, 'rubber', axis=X); col = 0xa9aeb2 if kind == 'alloy' else 0x9a9fa3; k.lathe([(.212, .090), (.205, .092), (.198, .086), (.190, .050), (.186, -.06)], seg, col, 'enamel', axis=X)
    if kind == 'alloy':
        k.lathe([(.186, -.055), (.001, -.05)], 20, 0x1a1b1c, 'rubber', axis=X); k.lathe([(.145, .012), (.143, .018), (.060, .018)], 20, 0x6c7074, 'enamel', axis=X)
        for i in range(5):
            a = 2 * pi * i / 5
            for d in (-.20, .20):
                u = lambda q, t, x: (x, q * math.cos(a + t), q * math.sin(a + t)); w0, w1 = .011, .0145; e = lambda q, t, w, x: [u(q, t - w / q, x), u(q, t + w / q, x)]; A = e(.050, d * .9, w0, .074) + e(.200, d * .95, w1, .084) + e(.050, d * .9, w0, .045) + e(.200, d * .95, w1, .05); k.add(A, [(0, 2, 3, 1), (2, 0, 4, 6), (1, 3, 7, 5)], col, 'enamel')
        k.lathe([(.062, .050), (.060, .074), (.050, .080), (.026, .080), (.024, .084), (.001, .084)], 16, col, 'enamel', axis=X)
    else:
        k.lathe([(.192, .062), (.175, .080), (.120, .083), (.085, .076), (.060, .090), (.001, .094)], seg, 0xb3b7ba, 'enamel', axis=X)
        for i in range(8): a = 2 * pi * i / 8; u = lambda q, t: (.0855, q * math.cos(a + t), q * math.sin(a + t)); k.add([u(.120, -.13), u(.160, -.15), u(.160, .15), u(.120, .13)], [(0, 1, 2, 3)], 0x17181a, 'rubber')
    m.solid(k, far=False); k = Mesh('f'); k.lathe([(.205, .09), (.290, .094), (.310, .05), (.310, -.06), (.24, -.09)][::-1], 14, 0x1b1c1d, 'rubber', axis=X); k.lathe([(.205, .085), (.001, .078)], 10, 0x6f7377 if kind == 'alloy' else 0xa4a8ab, 'enamel', axis=X); m.solid(k, near=False); return [m.bake(reach=.12, rays=24), m.bake(far=True, reach=.12, rays=12)]
if __name__ == '__main__': one_part(lambda n: (wheel(n[6:]), None) if n.startswith('wheel_') else car(n))
