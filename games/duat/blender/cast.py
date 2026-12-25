"""The cast: who wears what. Each entry returns a Part on the shared human skeleton."""
import math
from mathutils import Vector, Matrix
from lib import *
import people as H

def two(q, bone, a, b): return (a, MATT) if a else (b, MATT)


def hero(p):
    H.body(p, 'skin', 1.06)
    H.kilt(p, c='linen', bottom=0.60); H.belt(p); H.collar(p); H.bands(p, ('arm', 'fore', 'greave')); H.nemes(p)
    # sandals
    for s in (1, -1):
        v, f = box((s * 0.112, -0.05, 0.010), (0.088, 0.26, 0.016), bevel=0.007); p.add(v, f, 'gold', GOLD, f"foot.{'L' if s > 0 else 'R'}")
        v, f = tube([(s * 0.070, 0.02, 0.05), (s * 0.108, -0.03, 0.085), (s * 0.150, 0.02, 0.05)], 0.010, 6); p.add(v, f, 'gold', GOLD, f"foot.{'L' if s > 0 else 'R'}")

def jackal(p, bow=False):
    dark = lambda q, b: (('black' if b in ('head', 'neck') or q.z > 1.48 else (0.05, 0.038, 0.045)), FUR if b in ('head', 'neck') else MATT)
    H.body(p, bulk=1.0, head=H.jackal_head, paint=dark)
    H.ears(p, h=0.20); H.eyes(p, y=-0.090, z=1.712, x=0.036, sc=0.85, iris=None, white='glow', kohl=False, yaw=0.75, glow=True)
    H.kilt(p, c='carnelian' if bow else 'lapis', c2='gold', bottom=0.62, k=LINEN); H.belt(p); H.collar(p, r=0.19, bands=('gold', 'carnelian', 'gold', 'lapis', 'gold')); H.bands(p, ('arm', 'fore', 'shin'))
    v, f = tube([(0, 0.11, 1.03), (0, 0.20, 0.95), (0, 0.25, 0.80), (0, 0.23, 0.64)], [0.022, 0.030, 0.034, 0.010], 8); p.add(v, f, 'black', FUR, 'hips')
    if bow:
        H.arm(p, 'L', 'bow'); v, f = tube([(-0.05, 0.14, 1.30), (0.10, 0.17, 1.62)], [0.045, 0.055], 10); p.add(v, f, 'cedar', WOOD, 'chest')
        for i in range(5): v, f = tube([(0.09 + i * 0.008, 0.165, 1.60), (0.115 + i * 0.014, 0.175 + (i % 2) * 0.02, 1.74)], 0.006, 5); p.add(v, f, 'white', LINEN, 'chest')
    else: H.arm(p, 'R', 'spear')

def guardian(p):
    """a statue of Anubis' guard that decided to move: black stone and gold"""
    pt = lambda q, b: (('basalt'), FAIENCE)
    H.body(p, bulk=1.28, head=H.jackal_head, paint=pt, tris=3000)
    H.ears(p, h=0.23, c='basalt', inner='gold', k=FAIENCE); H.eyes(p, y=-0.090, z=1.712, x=0.036, sc=0.9, iris=None, white='glow', kohl=False, yaw=0.75, glow=True)
    H.wig(p, 0.16, c='lapis', band='gold', braids=True)
    H.kilt(p, c='gold', c2='lapis', bottom=0.55, k=GOLD, rx=0.165, ry=0.135); H.belt(p, rx=0.178, ry=0.148, h=0.06); H.collar(p, r=0.24, drop=0.13, bulk=1.05); H.bands(p, ('arm', 'fore', 'greave'), b=1.25)
    H.arm(p, 'R', 'axe')

def mummy(p):
    def pt(q, b):
        import random
        k = math.sin(q.z * 95 + q.x * 22 + q.y * 31) * 0.5 + 0.5
        g = 0.55 + 0.45 * k
        if b == 'head' and q.y < -0.06 and 1.665 < q.z < 1.715: return ((0.05, 0.035, 0.03), LINEN)
        return ((0.52 * g, 0.42 * g, 0.27 * g), LINEN)
    H.body(p, bulk=0.88, paint=pt, face=False, tris=2600)
    H.eyes(p, sc=0.8, iris=None, white=(1.0, 0.35, 0.10), kohl=False, glow=True, y=-0.082)
    import random; r = random.Random(4)
    for i in range(12):   # loose ends
        b, a = [('fore.L', H.wr), ('fore.R', H.wr), ('chest', Vector((0.12, -0.06, 1.30))), ('hips', Vector((0.12, -0.05, 0.98))), ('shin.L', Vector((0.11, 0, 0.3))), ('shin.R', Vector((0.11, 0, 0.35)))][i % 6]
        s = -1 if b.endswith('.R') or (i > 5 and '.' not in b) else 1
        o = Vector((a.x * s, a.y, a.z + r.uniform(-0.04, 0.05))); L = r.uniform(0.14, 0.30); dx = r.uniform(-0.03, 0.05) * s
        rr = [[o + Vector((dx * t - 0.018, -0.03 * t + 0.02 * math.sin(t * 5 + i), -L * t)), o + Vector((dx * t + 0.018, -0.03 * t + 0.02 * math.sin(t * 5 + i), -L * t))] for t in (0, .33, .66, 1)]
        v, f = loft(rr, False, False, False); f += [q[::-1] for q in f]; p.add(v, f, (0.44, 0.35, 0.22), LINEN, b)
    v, f = loft([ring((0, 0.0, 1.40), 0.155, 0.125, 16), ring((0, 0.0, 1.37), 0.168, 0.138, 16), ring((0, 0.0, 1.33), 0.168, 0.138, 16), ring((0, 0, 1.30), 0.155, 0.125, 16)], True, False, False); p.add(v, f, (0.45, 0.10, 0.05), LINEN, 'chest')

def ushabti(p, boss=False):
    g = lambda q, b: (('faience' if math.sin(q.z * 60) > -0.8 else 'lapis'), FAIENCE)
    H.body(p, bulk=1.15 if not boss else 1.35, belly=0 if not boss else 0.7, paint=g, face=True, tris=2400)
    H.wig(p, 0.22, c='lapis', band='gold', braids=True); H.collar(p, r=0.21 if not boss else 0.25, bands=('gold', 'lapis', 'gold'))
    H.kilt(p, c='faience', c2='lapis', bottom=0.36 if not boss else 0.5, wrap=boss, k=FAIENCE, flare=0.03 if not boss else 0.08, rx=0.150 if not boss else 0.19, ry=0.122 if not boss else 0.19, shin=not boss)
    H.belt(p, rx=0.160 if not boss else 0.20, ry=0.130 if not boss else 0.20)
    # the osirian beard
    v, f = tube([(0, -0.092, 1.606), (0, -0.118, 1.55), (0, -0.14, 1.50)], [0.016, 0.018, 0.020], 8); p.add(v, f, 'lapis', FAIENCE, 'head')
    if boss: H.bands(p, ('arm', 'fore'), b=1.3); H.arm(p, 'R', 'whip'); H.arm(p, 'L', 'staff')
    else: H.arm(p, 'R', 'hoe')

def clay(p):
    g = lambda q, b: ((0.40 + 0.06 * math.sin(q.z * 40 + q.x * 30), 0.19, 0.095), STONE)
    H.body(p, bulk=1.1, paint=g, face=False, tris=1700)
    H.eyes(p, sc=0.9, iris=None, white=(1.0, 0.45, 0.10), kohl=False, glow=True, y=-0.084)

def soul(p, skin='skin3', female=False, wig=0.2, kiltc='linen', long_=True, belly=0, bulk=0.92, collar_=True, wigc='black', c2=None, bald=False):
    H.body(p, skin, bulk, belly=belly, female=female, tris=2300)
    if not bald: H.wig(p, wig, c=wigc)
    H.kilt(p, top=1.30 if female else 1.075, c=kiltc, c2=c2, bottom=0.14 if long_ else 0.55, wrap=not female and not long_, flare=0.05, rx=0.150 if not belly else 0.19, ry=0.122 if not belly else 0.2, shin=long_)
    H.belt(p, rx=0.160 if not belly else 0.2, ry=0.130 if not belly else 0.21, c='gold')
    if collar_: H.collar(p, r=0.185)
    H.bands(p, ('fore',))

def kharon(p):
    soul(p, 'skin2', wig=0.10, kiltc=(0.30, 0.25, 0.20), long_=False, collar_=False, bulk=1.12, wigc=(0.45, 0.42, 0.38))
    v, f = tube([(0, -0.085, 1.612), (0, -0.115, 1.54), (0, -0.12, 1.43), (0, -0.115, 1.36)], [0.028, 0.034, 0.024, 0.006], 8); p.add(v, f, (0.5, 0.47, 0.43), FUR, 'head')
    H.arm(p, 'R', 'oar')

def minos(p):
    soul(p, 'skin2', wig=0.16, kiltc='white', bulk=1.3, belly=0.45, c2='gold'); H.collar(p, r=0.24, drop=0.13); H.arm(p, 'R', 'staff')
    pts, rr = [], []
    for i in range(34):  # the tail that counts
        t = i / 33; a = t * math.pi * 2 * 2.6; r = 0.36 + 0.10 * math.sin(t * 3) - 0.08 * t
        pts.append((math.cos(a + 1.57) * r, math.sin(a + 1.57) * r * 0.95 + 0.02, 0.95 - 0.16 * t * 3.6 + 0.0)); rr.append(0.055 * (1 - t) + 0.014)
    pts = [(0, 0.10, 1.0)] + pts; rr = [0.05] + rr
    v, f = tube(pts, rr, 9); p.add(v, f, [(0.40, 0.05, 0.03) if (i // 9) % 3 else 'gold' for i in range(len(v))], SCALE, 'hips')

def scribe_m(p): soul(p, 'skin3', wig=0.14, kiltc='white', bulk=0.86)
def scribe_f(p): soul(p, 'skin3', female=True, wig=0.30, kiltc='white', bulk=0.84)
def farinata(p): soul(p, 'skin2', wig=0.18, kiltc='carnelian', bulk=1.1); 
def ugonebu(p): soul(p, 'skin3', kiltc=(0.45, 0.38, 0.28), bulk=0.78, bald=True, collar_=False, long_=False)
def soul_f(p): soul(p, 'skin', female=True, wig=0.26, kiltc='turquoise', bulk=0.84, c2='gold')
def soul_m(p): soul(p, 'skin', wig=0.15, kiltc='linen', bulk=0.95, long_=False)
def soul_old(p): soul(p, 'skin2', kiltc='white', bulk=0.8, bald=True)
def musician(p): soul(p, 'skin2', kiltc='white', bulk=0.9, belly=0.2, bald=True)

def osiris(p):
    w = lambda q, b: (('osiris', MATT) if b in ('head', 'neck', 'hand.L', 'hand.R') or b.startswith('fore') else ('white', LINEN))
    H.body(p, bulk=1.05, paint=w, tris=2600); H.collar(p, r=0.23, drop=0.12)
    H.kilt(p, top=1.30, bottom=0.10, c='white', c2=(0.7, 0.66, 0.58), wrap=False, flare=0.01, shin=True, hem=None)
    # atef crown
    v, f = loft([ring((0, 0.005, 1.755), 0.095, 0.11, 20), ring((0, 0.01, 1.83), 0.098, 0.11, 20), ring((0, 0.02, 1.95), 0.078, 0.088, 20), ring((0, 0.035, 2.06), 0.045, 0.05, 20), ring((0, 0.04, 2.11), 0.036, 0.038, 20), ring((0, 0.04, 2.15), 0.040, 0.042, 20), ring((0, 0.04, 2.19), 0.014, 0.014, 20)])
    p.add(v, f, 'white', LINEN, 'head')
    for s in (1, -1):
        v, f = plate([(0.0, 0.0), (0.05, 0.03), (0.075, 0.14), (0.065, 0.27), (0.025, 0.36), (0.0, 0.33), (0.005, 0.2)], 0.03, 0.006, 'y')
        if s < 0: v = [Vector((-q.x, q.y, q.z)) for q in v]; f = [q[::-1] for q in f]
        p.add([q + Vector((s * 0.088, 0.02, 1.765)) for q in v], f, [('gold', 'lapis', 'osiris')[i % 3] for i in range(len(v))], FAIENCE, 'head')
    v, f = tube([(0, -0.092, 1.606), (0, -0.118, 1.54), (0, -0.15, 1.47), (0, -0.165, 1.465)], [0.015, 0.018, 0.020, 0.008], 8); p.add(v, f, 'lapis', FAIENCE, 'head')
    H.arm(p, 'L', 'crook'); H.arm(p, 'R', 'flail')

def anubis(p):
    k = lambda q, b: (('black' if b in ('head', 'neck') else 'skin2'), FUR if b in ('head', 'neck') else MATT)
    H.body(p, bulk=1.1, head=H.jackal_head, paint=k); H.ears(p, h=0.22); H.eyes(p, y=-0.090, z=1.712, x=0.036, sc=0.85, iris='black', white='gold', kohl=False, yaw=0.75)
    H.wig(p, 0.22, c='lapis'); H.kilt(p, c='gold', c2='lapis', k=GOLD); H.belt(p); H.collar(p); H.bands(p)
def thoth(p):
    k = lambda q, b: (('white' if b in ('head',) else 'black' if b == 'neck' else 'skin'), FUR if b in ('head', 'neck') else MATT)
    H.body(p, bulk=1.0, head=H.ibis_head, paint=k)
    v, f = tube([(0, -0.055, 1.712), (0, -0.12, 1.705), (0, -0.20, 1.665), (0, -0.265, 1.590), (0, -0.285, 1.525)], [0.026, 0.020, 0.016, 0.012, 0.005], 9); p.add(v, f, 'black', FAIENCE, 'head')
    H.eyes(p, y=-0.056, z=1.722, x=0.042, sc=0.7, iris='black', white='white', kohl=False, yaw=1.1)
    H.wig(p, 0.24, c='lapis'); H.kilt(p, c='white', c2='gold', bottom=0.56); H.belt(p); H.collar(p); H.bands(p); H.arm(p, 'L', 'palette')
    v, f = ball((0, 0.02, 1.95), 0.075, 14, 9); p.add(v, f, 'white', GLOW, 'head')
    v, f = tube([(0.10, 0.02, 1.95), (0.09, 0.02, 1.90), (0.05, 0.02, 1.86), (0, 0.02, 1.845), (-0.05, 0.02, 1.86), (-0.09, 0.02, 1.90), (-0.10, 0.02, 1.95)], [0.006, 0.014, 0.02, 0.022, 0.02, 0.014, 0.006], 8); p.add(v, f, 'gold', GOLD, 'head')
def ra(p):
    k = lambda q, b: (('gold' if b in ('head', 'neck') else 'skin'), GOLD if b in ('head', 'neck') else MATT)
    H.body(p, bulk=1.05, head=H.ram_head, paint=k); H.eyes(p, y=-0.080, z=1.735, x=0.045, sc=0.8, iris='black', white='white', kohl=True, yaw=0.9)
    for s in (1, -1): v, f = tube([(s * 0.03, 0.02, 1.79), (s * 0.12, 0.03, 1.80), (s * 0.24, 0.02, 1.76), (s * 0.34, 0.01, 1.80), (s * 0.42, 0.01, 1.77)], [0.022, 0.024, 0.020, 0.014, 0.004], 8); p.add(v, f, 'lapis', FAIENCE, 'head')
    v, f = ball((0, 0.02, 1.98), 0.13, 18, 11); p.add(v, f, (1.0, 0.45, 0.10), GLOW, 'head')
    H.wig(p, 0.22, c='lapis'); H.kilt(p, c='gold', c2='carnelian', k=GOLD, bottom=0.5); H.belt(p); H.collar(p); H.bands(p); H.arm(p, 'R', 'was')
def isis(p):
    H.body(p, 'skin3', 0.86, female=True); H.wig(p, 0.34, c='lapis'); H.kilt(p, top=1.31, bottom=0.12, c='carnelian', c2='gold', wrap=False, shin=True, k=LINEN); H.belt(p); H.collar(p, r=0.19); H.bands(p, ('arm', 'fore', 'shin'))
    v, f = box((0, 0.03, 1.90), (0.16, 0.05, 0.035), bevel=0.006); p.add(v, f, 'gold', GOLD, 'head'); v, f = box((0.055, 0.03, 1.98), (0.05, 0.05, 0.16), bevel=0.006); p.add(v, f, 'gold', GOLD, 'head'); v, f = box((-0.01, 0.03, 1.94), (0.07, 0.05, 0.09), bevel=0.006); p.add(v, f, 'gold', GOLD, 'head')

def ulyses(p):
    f_ = lambda q, b: ((1.0, 0.62 + 0.2 * math.sin(q.z * 30), 0.2), GLOW)
    H.body(p, bulk=1.05, paint=f_, face=False); H.kilt(p, c=(1, 0.5, 0.12), k=GLOW, hem=None, wrap=False); H.collar(p); H.bands(p); H.arm(p, 'R', 'oar')

def babi(p):
    k = lambda q, b: (((0.50, 0.07, 0.04) if q.y < -0.13 and b == 'head' else (0.26, 0.20, 0.15) if b in ('neck', 'chest') else (0.17, 0.12, 0.09)), MATT if q.y < -0.13 else FUR)
    H.body(p, bulk=1.45, belly=0.35, head=H.baboon_head, paint=k, tris=3200)
    H.eyes(p, y=-0.098, z=1.712, x=0.030, sc=0.75, iris='black', white='glow', kohl=False, yaw=0.3, glow=True)
    for s in (1, -1): v, f = tube([(s * 0.026, -0.185, 1.628), (s * 0.030, -0.20, 1.60), (s * 0.030, -0.198, 1.572)], [0.008, 0.007, 0.001], 6); p.add(v, f, 'bone', EYE, 'head')
    H.belt(p, rx=0.20, ry=0.19, h=0.07); H.bands(p, ('arm', 'fore', 'shin'), b=1.4); v, f = tube([(0, 0.12, 1.0), (0, 0.30, 0.92), (0, 0.42, 0.70), (0, 0.40, 0.45)], [0.028, 0.024, 0.02, 0.026], 8); p.add(v, f, (0.17, 0.12, 0.09), FUR, 'hips')
    v, f = ball((0, 0.02, 1.86), (0.07, 0.07, 0.07), 14, 9); p.add(v, f, 'glowblue', GLOW, 'head')

def scribe_ibis(p):
    k = lambda q, b: (((0.08, 0.10, 0.22) if b in ('head', 'neck') else (0.10, 0.13, 0.34)), FAIENCE)
    H.body(p, bulk=0.9, head=H.ibis_head, paint=k, tris=2100)
    v, f = tube([(0, -0.055, 1.712), (0, -0.12, 1.705), (0, -0.20, 1.665), (0, -0.265, 1.590), (0, -0.285, 1.525)], [0.026, 0.020, 0.016, 0.012, 0.005], 9); p.add(v, f, 'gold', GOLD, 'head')
    H.eyes(p, y=-0.056, z=1.722, x=0.042, sc=0.7, iris=None, white='glowblue', kohl=False, yaw=1.1, glow=True); H.wig(p, 0.2, c='black'); H.kilt(p, c='lapis', c2='gold', bottom=0.2, wrap=False, shin=True); H.belt(p); H.collar(p); H.arm(p, 'R', 'staff')

CAST = dict(hero=hero, jackal=jackal, jackal_archer=lambda p: jackal(p, True), guardian=guardian, mummy=mummy, ushabti=ushabti, overseer=lambda p: ushabti(p, True), clay=clay, kharon=kharon, minos=minos,
            pahotep=scribe_m, franseshet=scribe_f, farinata=farinata, ugonebu=ugonebu, soul_f=soul_f, soul_m=soul_m, soul_old=soul_old, musician=musician, osiris=osiris, anubis=anubis, thoth=thoth, ra=ra, isis=isis, ulyses=ulyses, babi=babi, ibis_scribe=scribe_ibis)
