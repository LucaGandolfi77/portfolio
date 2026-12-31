"""People who really lived in Petrograd in 1916. They only talk: they are never in a fight. Likenesses are suggestions, from descriptions of the time."""
from tin import *
def hair(part, path, r, c, n=10, flat=.55, tip=.15, bone='head', dark=.66): lock(part, spline(path, n), r, c, bone, 7, flat, tip=tip, dark=dark)
def visage(part, skin='pale', tris=3600, wide=1.0, jaw=1.0, chin=1.0, cheek=1.0, nose=1.0, hook=0.0, tip=1.0, long=0.0, neck=.040, lips=(.50, .19, .17), full=1.0, smile=0.0, mouth=1.0, iris=(.10, .24, .52), eye=1.0, lid=.0, brow=(.20, .115, .045), thick=1.0, arch=0.0, lash=False, scalp=(.2, .1, .05), flush=.12, frown=0.0):
    """a softer head than the soldiers': drawn on the surface it lands on. long = how far the lower face drops"""
    s = Soft(); E = lambda c, r: s.ell('head', c, r); dz = lambda z: z - long * max(0, min(1, (1.735 - z) / .11))
    E((0, .012, 1.745), (.082 * wide, .098, .098)); E((0, -.028, 1.700), (.071 * wide, .066, .066)); E((0, -.030, dz(1.665)), (.055 * wide * jaw, .056, .050))
    for x in (1, -1): E((x * .037 * wide, -.056, dz(1.685)), (.029, .030, .027 * cheek)); s.cap('head', (x * .050 * wide * jaw, -.012, dz(1.660)), (x * .015 * jaw, -.060, dz(1.624)), .021, .020); E((x * .083 * wide, .010, 1.705), (.010, .021, .029))
    E((0, -.072, dz(1.621)), (.021 * jaw, .020 * chin, .017)); s.cap('head', (0, -.087, 1.730), (0, -.097 - .012 * (nose - 1) - hook, 1.712), .0070, .0076); s.cap('head', (0, -.097 - .012 * (nose - 1) - hook, 1.712), (0, -.103 - .016 * (nose - 1), dz(1.690)), .0076, .0088 * tip)
    for x in (1, -1): E((x * .0098 * tip, -.0945, dz(1.6875)), (.0078, .0090, .0068))
    s.cap('head', (.012, -.080, dz(1.654)), (-.012, -.080, dz(1.654)), .0125); s.cap('neck', (0, .012, 1.50), (0, .004, 1.65), neck * 1.04, neck); base = V(col(skin)); n0 = len(part.v)
    def paint(q, b):
        x = abs(q.x)
        if (q.z > 1.800 + max(0, -q.y - .05) * .35) or (q.y > .012 and q.z > 1.66 and b == 'head'): return tuple(e * .7 for e in col(scalp)), HAIR
        c = V(base); d = math.hypot((x - .034) / .026, (q.z - 1.716) / .020)
        if q.y < -.045 and d < 1.4: c = c * (.80 + .20 * min(1, d / 1.4))
        g = max(0, 1 - math.hypot((x - .045) / .026, (q.z - dz(1.683)) / .022)) if q.y < -.03 else 0; c = V((c.x * (1 + flush * g), c.y * (1 - flush * 1.3 * g), c.z * (1 - flush * 1.1 * g)))
        return tuple(c), SKIN
    s.into(part, paint, voxel=.0062, tris=tris, smooth=4, soft=.018); P = [v for v in part.v[n0:] if v.y < -.02]
    def on(x, z, out=0.0):
        l = sorted(P, key=lambda v: (v.x - x) ** 2 + (v.z - z) ** 2 + (0 if v.y < -.04 else 1))[:5]; w = [1 / ((v.x - x) ** 2 + (v.z - z) ** 2 + 1e-6) for v in l]; return V((x, sum(v.y * k for v, k in zip(l, w)) / sum(w) - out, z))
    zm = dz(1.6535); m = .0215 * mouth; U = lambda x: zm + smile * (abs(x) / m) ** 2 * .0075
    for up in (1, -1): pts = [(-1, 0), (-.55, .55), (-.18, .95), (0, .70 if up > 0 else 1.0), (.18, .95), (.55, .55), (1, 0)]; v, f = tube([on(a * m, U(a * m) + up * h * .0034 * full, .0004) for a, h in pts], [.0008] + [.0042 * full * (1.0 if up > 0 else 1.15)] * 5 + [.0008], 7); part.add(v, f, lips if up < 0 else tuple(q * .86 for q in lips), SKIN, 'head')
    v, f = tube([on(a * m * 1.04, U(a * m * 1.04), .0036 if abs(a) < .8 else .0008) for a in (-1, -.6, -.2, .2, .6, 1)], [.0006, .0011, .0012, .0012, .0011, .0006], 5); part.add(v, f, (.14, .045, .04), SKIN, 'head')
    r = .0152 * eye; x0 = .0335; z0 = 1.7165
    for sd in (1, -1):
        y = on(sd * x0, z0).y + .0055; v, f = ball((sd * x0, y, z0), (r, r * .82, r * (.80 - lid * .15)), 14, 10); part.add(v, f, (.50, .49, .47), EYE, 'head')
        v, f = ball((sd * x0 * .98, y - r * .52, z0 - .0004), (r * .55, r * .36, r * .57), 12, 8); part.add(v, f, iris, EYE, 'head'); v, f = ball((sd * x0 * .98, y - r * .80, z0 - .0004), (r * .27, r * .14, r * .28), 10, 6); part.add(v, f, 'black', EYE, 'head'); v, f = ball((sd * x0 * .98 + .0035, y - r * .90, z0 + .0042), (r * .10, r * .06, r * .10), 6, 5); part.add(v, f, (1, 1, 1), EYE, 'head')
        top = [V((sd * (x0 + e * r * 1.10), y - r * .86 * math.sqrt(max(0, 1 - e * e * .92)), z0 + r * (.80 - lid * .55) * math.sqrt(max(0, 1 - e * e)) + (.0012 if e > .8 else 0))) for e in (-1, -.7, -.3, .1, .5, .8, 1)]
        v, f = tube(top, [.0012, .0026, .0033, .0034, .0032, .0026, .0010], 6); part.add(v, f, tuple(q * .80 for q in base), SKIN, 'head'); v, f = tube([p + V((0, -.0016, -.0020)) for p in top], [.0005, .0010, .0014, .0016, .0017, .0016, .0006] if lash else [.0004, .0008, .0010, .0010, .0010, .0009, .0004], 5); part.add(v, f, (.05, .03, .025), HAIR, 'head')
        low = [V((sd * (x0 + e * r * 1.05), y - r * .80 * math.sqrt(max(0, 1 - e * e * .92)), z0 - r * .76 * math.sqrt(max(0, 1 - e * e)))) for e in (-1, -.5, 0, .5, 1)]; v, f = tube(low, [.0008, .0018, .0020, .0018, .0008], 5); part.add(v, f, tuple(q * .86 for q in base), SKIN, 'head')
        zb = z0 + .0235; v, f = tube([on(sd * .0125, zb - .002 - frown, .0012), on(sd * .026, zb + .0025 + arch * .5 - frown * .4, .0016), on(sd * .040, zb + .0030 + arch, .0014), on(sd * .055, zb - .0035 + arch * .3, .0006)], [.0022 * thick, .0036 * thick, .0031 * thick, .0009], 6, .75); part.add(v, f, brow, HAIR, 'head')
    return on, zm
def on_skull(az, el, k=1.0, wide=1.0):
    """a point on the hair: az from the face round to the nape, el above the ears, in degrees"""
    a, e = math.radians(az), math.radians(el); return V((math.sin(a) * math.cos(e) * .0885 * wide * k, .012 - math.cos(a) * math.cos(e) * .1045 * k, 1.745 + math.sin(e) * .1050 * k))
def crown(part, H, n=22, seed=3, r=.0125, side=0.0, wide=1.0, line=52, temple=62, ear=2, knot=(0, .112, 1.70), puff=0.0):
    """hair parted (side = where) and drawn back over the ears, over a cap so that no skin shows. line = height of the hairline"""
    rnd = random.Random(seed); C = [[on_skull(az, el, .985, wide) for az in range(0, 360, 15)] for el in range(-8, 90, 14)]; v, f = loft(C, True, False, True); keep = [q for q in f if sum(v[j].y for j in q) / len(q) > -.030 or min(v[j].z for j in q) > 1.822]; part.add(v, keep, tuple(q * .72 for q in col(H)), HAIR, 'head')
    for sd in (1, -1):
        for i in range(n):
            t = i / (n - 1); j = rnd.uniform(-1.5, 1.5); e0 = line + (180 - line - 40) * t; az0, el0 = (4, e0) if e0 <= 90 else (176, 180 - e0); k = 1.0 + puff * math.sin(math.pi * min(1, t * 1.3)); d = V((side * .03 * (1 - t), 0, 0))
            q = [on_skull(az0, el0, 1.0, wide) * 1.0 + d, on_skull(temple * .62 + 88 * t + j, line * .86 + 8 * math.sin(math.pi * t) - 10 * t, 1.01 * k, wide) + d * .5, on_skull(temple + 80 * t, 26 - 4 * t + j, 1.02 * k, wide), on_skull(temple + 34 + 58 * t, ear - 8 * t + j, 1.035 * k, wide), on_skull(136 + 32 * t, -8 - 4 * t, 1.03, wide), V(knot) + V((sd * .004, 0, 0))]; q = [V((p.x if m == len(q) - 1 else (p.x - d.x * (1 if m == 0 else .5 if m == 1 else 0)) * sd + d.x * (1 if m == 0 else .5 if m == 1 else 0), p.y, p.z)) for m, p in enumerate(q)]
            hair(part, q, r * (1 + .12 * (i % 2)), H, 13, .62)
def bow(part, c, s, co):
    c = V(c)
    for sd in (1, -1):
        v, f = tube([c, c + V((sd * .030, .008, .020)) * s, c + V((sd * .062, .012, .018)) * s, c + V((sd * .070, .012, -.012)) * s, c + V((sd * .030, .006, -.008)) * s, c], [.006 * s, .020 * s, .026 * s, .022 * s, .014 * s, .006 * s], 8, .45); part.add(v, f, co, VELVET, 'head')
        v, f = tube([c, c + V((sd * .020, .016, -.050)) * s, c + V((sd * .034, .020, -.105)) * s], [.008 * s, .014 * s, .017 * s], 6, .3); part.add(v, f, co, VELVET, 'head')
    v, f = ball(c, .013 * s, 8, 6); part.add(v, f, co, VELVET, 'head')
def camera(part, c):
    """a box camera, improved by someone who owns a set of small screwdrivers"""
    c = V(c); v, f = box(c, (.105, .085, .110), bevel=.007); part.add(v, f, 'leatherd', LEATHER, 'chest')
    for dz in (-.052, .052): v, f = box(c + V((0, 0, dz)), (.110, .090, .008), bevel=.003); part.add(v, f, 'brass', BRASS, 'chest')
    disc(part, c + V((0, -.040, .008)), (0, -1, 0), .034, .022, 'brass', BRASS, 'chest', 20); disc(part, c + V((0, -.061, .008)), (0, -1, 0), .024, .008, 'gun', STEEL, 'chest', 18); disc(part, c + V((0, -.068, .008)), (0, -1, 0), .017, .004, 'tesla', GLASS, 'chest', 16)
    disc(part, c + V((.034, -.042, .040)), (0, -1, 0), .009, .006, 'tesla', GLASS, 'chest', 10); cog(part, c + V((.058, -.010, .010)), (1, 0, 0), .024, .008, 9, 'copper', COPPER, 'chest')
    for sd in (1, -1): v, f = tube([c + V((sd * .050, .01, .050)), V((sd * .085, -.120, 1.40)), V((sd * .070, -.050, 1.515)), V((sd * .045, .055, 1.545))], .008, 6, .5); part.add(v, f, 'leather', LEATHER, 'chest')
def anastasia(part):
    """fifteen, a sailor blouse, a camera, and the look of someone who has just hidden something in your shoe"""
    N = (.050, .085, .20); W = (.74, .73, .70)
    s = Soft(); torso(s, .84, wide=.86); limbs(s, .74, 1.42, True, .9, .9); body(s, part, lambda q, b: ('pale', SKIN) if (b.split('.')[0] == 'hand' or (q.z > 1.52 and b.split('.')[0] in ('neck', 'chest', 'head'))) else ('black', LEATHER) if b.split('.')[0] in ('foot', 'shin') else (N, CLOTH) if b.split('.')[0] in ('hips', 'thigh') else (W, CLOTH), voxel=.0125, tris=5000, smooth=5, hold='', fine=720, cuts=(1.52,))
    cloth(part, [(1.33, .140, .110, 0), (1.24, .156, .128, 0), (1.17, .160, .136, 0), (1.135, .146, .124, 0)], W, CLOTH, 12, .009, n=44, weight=lambda p: {'spine': 1.0}, seed=4, shade=.25)   # the blouse puffs over the belt
    cloth(part, [(1.13, .136, .114, 0), (1.03, .166, .150, .006), (.80, .206, .194, .012), (.52, .250, .240, .014), (.34, .280, .272, .018)], N, CLOTH, 13, .022, n=52, weight=legw, trim='white', trimk=CLOTH, seed=2)
    band(part, 1.118, .140, .118, .038, 'leatherd', LEATHER, 'hips', 0, 24, .010); v, f = box((0, -.130, 1.118), (.050, .014, .046), bevel=.005); part.add(v, f, 'brass', BRASS, 'hips')
    # the sailor collar, square behind, meeting in a knot
    for z, k, co in ((0, 1.0, N), (.004, .90, 'white'), (.007, .84, N)):
        for sd in (1, -1): v, f = tube([V((sd * .150 * k, .085, 1.500 + z)), V((sd * .150 * k, .02, 1.530 + z)), V((sd * .105 * k, -.082, 1.485 + z)), V((sd * .022, -.128 - z, 1.375 + z))], [.052 * k, .050 * k, .038 * k, .010], 8, .22); part.add(v, f, co, CLOTH, 'chest')
        v, f = box((0, .118 + z * .8, 1.440 + z), (.250 * k, .012, .150 * k), bevel=.004); part.add(v, f, co, CLOTH, 'chest')
    band(part, 1.512, .062, .062, .042, 'white', CLOTH, 'neck', .010, 22, .006); band(part, 1.520, .064, .064, .010, N, CLOTH, 'neck', .010, 22, .007)
    v, f = ball((0, -.136, 1.372), (.022, .016, .020), 10, 7); part.add(v, f, 'red', VELVET, 'chest')
    for sd in (1, -1): v, f = tube([(0, -.138, 1.370), (sd * .022, -.146, 1.325), (sd * .034, -.150, 1.275)], [.010, .016, .020], 6, .35); part.add(v, f, 'red', VELVET, 'chest')
    for sd, n in ((1, 'L'), (-1, 'R')): cuff(part, f'fore.{n}', .47, .572, .051, .044, N, CLOTH, sd, 14); cuff(part, f'fore.{n}', .500, .512, .052, .052, 'white', CLOTH, sd, 14)
    visage(part, 'pale', wide=1.03, jaw=1.03, chin=.9, cheek=1.16, nose=.80, tip=.95, smile=1.0, mouth=.96, full=.95, eye=1.12, iris=(.09, .25, .56), brow=(.22, .125, .05), thick=1.0, arch=.0015, scalp=(.40, .24, .095), flush=.20, long=-.004)
    H = (.47, .285, .115); crown(part, H, seed=6, wide=1.03, line=37, temple=54, puff=.07, knot=(0, .105, 1.74)); rnd = random.Random(9)
    for q in range(2):
        for i in range(17):   # long and loose down the back
            x = -.090 + .01125 * i + (.0055 if q else 0); e = abs(x) / .09; o = .010 * q; wv = rnd.uniform(-.010, .010); hair(part, [V((x * .45, .062 + o, 1.835 - e * .022)), V((x * .98, .100 + o - e * .032, 1.760)), V((x * 1.12, .112 + o - e * .034, 1.650)), V((x * 1.26 + wv, .128 + o - e * .026, 1.510)), V((x * 1.30 - wv, .142 + o - e * .016, 1.360)), V((x * 1.12 + wv, .138 + o, 1.235 + rnd.uniform(-.035, .03)))], .0165, H, 14, .6)
    for sd in (1, -1):   # two locks that never stay put
        hair(part, [on_skull(40, 33, 1.03), on_skull(56, 18, 1.03), on_skull(64, 0, 1.03), V((sd * .083, -.040, 1.690)), V((.080, -.044, 1.645)), V((.087, -.052, 1.605))] if sd > 0 else [V((-q.x, q.y, q.z)) for q in (on_skull(40, 33, 1.03), on_skull(56, 18, 1.03), on_skull(64, 0, 1.03), V((.083, -.040, 1.690)), V((.079, -.046, 1.655)), V((.084, -.052, 1.628)))], .0065, H, 14)
    bow(part, (0, .070, 1.852), 1.15, 'white'); camera(part, (0, -.205, 1.215))
def bun(part, c, r, H, n=16, seed=4):
    """hair coiled at the nape"""
    c = V(c); v, f = ball(c, (r * .92, r * .80, r * .86), 14, 9); part.add(v, f, tuple(q * .7 for q in col(H)), HAIR, 'head')
    for i in range(n): a = 2 * math.pi * i / n; b = a + 1.5; hair(part, [c + V((math.cos(a) * r * .96, r * .10, math.sin(a) * r * .92)), c + V((math.cos(a + .7) * r * .80, r * .62, math.sin(a + .7) * r * .78)), c + V((math.cos(b) * r * .30, r * .86, math.sin(b) * r * .30))], r * .26, H, 7, .6)
def crop(part, H, line=38, side=0, flow=1.0, seed=2, r=.0115, sides=4, wide=1.0, lift=0.0):
    """short hair, combed: side = where it parts (-1..1), flow = how much goes back rather than across"""
    rnd = random.Random(seed); C = [[on_skull(az, el, .985, wide) for az in range(0, 360, 15)] for el in range(-6, 90, 12)]; v, f = loft(C, True, False, True); H0 = tuple(q * .72 for q in col(H)); hl = lambda az: line - (line - sides) * max(0, min(1, (abs(az) - 48) / 34)) ** .8 - max(0, abs(az) - 100) * .22
    keep = [q for q in f if min(v[j].z for j in q) > 1.745 + math.sin(math.radians(line - 4)) * .105 or sum(v[j].y for j in q) / len(q) > .006]; part.add(v, keep, H0, HAIR, 'head')
    for ring_ in range(6):
        for i in range(30):
            az = -180 + 12 * i + 6 * (ring_ % 2) + rnd.uniform(-3, 3); el = hl(az) + ring_ * (88 - hl(az)) / 6.2; s_ = 1 if az > side * 40 else -1
            if abs(az) < 75: e1, a1 = min(88, el + 20 * flow), az + s_ * 16 * (1.3 - flow)
            else: e1, a1 = max(-16, el - 20), az + s_ * 8
            k = 1.0 + lift * max(0, 1 - abs(az) / 90) * (1 if ring_ < 3 else .5); hair(part, [on_skull(az, el, .955, wide), on_skull((az + a1) / 2, (el + e1) / 2, 1.035 * k, wide), on_skull(a1, e1, 1.02 * k, wide)], r, H, 6, .5, .2)
def man(part, co, k=CLOTH, shirt='white', b=1.0, wide=1.0, foot='black', trousers=None, deep=.034, open_=1.0, tris=4800, hold='', skin='pale'):
    s = Soft(); torso(s, b, wide=wide); limbs(s, .98 * b, 1.08); part_ = lambda q, n: (skin, SKIN) if (n.split('.')[0] == 'hand' or (q.z > 1.538 and n.split('.')[0] in ('neck', 'chest', 'head'))) else (foot, LEATHER) if n.split('.')[0] == 'foot' else (trousers or co, CLOTH) if n.split('.')[0] in ('hips', 'thigh', 'shin') else (shirt, CLOTH) if open_ and n.split('.')[0] in ('chest', 'spine') and q.y < -.03 and abs(q.x) < deep + max(0, q.z - 1.22) * .15 else (co, k); body(s, part, part_, voxel=.0125, tris=tris, smooth=4, hold=hold, fine=720, cuts=(1.538,))
def collar(part, co='white', h=.045, z=1.535, r=.060): band(part, z, r, r * .98, h, co, CLOTH, 'neck', .008, 22, .007)
def strip(part, L, R, t, co, k, bone):
    """a flat strip between two edges"""
    o = V((0, -t, 0)); v, f = loft([[V(a), V(b), V(b) + o, V(a) + o] for a, b in zip(L, R)]); part.add(v, f, co, k, bone)
COAT = [(1.40, .176, .120, .002), (1.30, .174, .130, 0), (1.18, .166, .138, 0), (1.08, .172, .146, .004), (.95, .190, .166, .008)]
def coat_at(a, z, rows=COAT, out=.004):
    for (z0, x0, y0, o0), (z1, x1, y1, o1) in zip(rows, rows[1:]):
        if z1 <= z <= z0: t = (z0 - z) / (z0 - z1); return V((math.sin(a) * (x0 + (x1 - x0) * t + out), -math.cos(a) * (y0 + (y1 - y0) * t + out) + o0 + (o1 - o0) * t, z))
def lapels(part, co, k=CLOTH, low=1.20):
    for sd in (1, -1):
        I = [V((sd * .050, -.050, 1.548)), V((sd * .052, -.098, 1.490)), V((sd * .040, -.128, 1.400)), V((sd * .022, -.136, 1.300)), V((sd * .006, -.144, low))]; O = [V((sd * .076, -.030, 1.540)), V((sd * .104, -.092, 1.480)), V((sd * .100, -.118, 1.392)), V((sd * .062, -.130, 1.290)), V((sd * .012, -.144, low - .004))]
        strip(part, I, O, .009, co, k, 'chest')
def tails(part, co, k=CLOTH, to=.80, lining=None, seed=7, open_=.30): cloth(part, [(1.235, .170, .134, 0)] + COAT[2:] + [(to, .190 + (.95 - to) * .09, .166 + (.95 - to) * .09, .012)], co, k, 6, .008, open_=open_, n=40, shade=.22, fit=Skin(part), weight=lambda p: {'chest': 1.0} if p.z > 1.27 else {'spine': 1.0} if p.z > 1.10 else legw(p, 1.0, .5, .6), lining=lining, seed=seed)
def teffi(part):
    """forty-four, the best-read wit in the country, dressed to leave before dessert"""
    P = (.17, .045, .13); s = Soft(); torso(s, .90, wide=.90); limbs(s, .80, 1.18, True, .9, .9); body(s, part, lambda q, b: ('ink', LEATHER) if b.split('.')[0] in ('hand', 'foot', 'shin') else ('pale', SKIN) if q.z > 1.545 and b in ('neck', 'chest', 'head') else (P, VELVET), voxel=.0125, tris=5000, smooth=5, hold='', fine=720, cuts=(1.545,))
    cloth(part, [(1.22, .142, .122, 0), (1.10, .160, .138, 0), (.95, .196, .176, .006), (.60, .236, .222, .012), (.26, .262, .254, .018)], P, VELVET, 8, .018, n=46, weight=legw, trim='hair', trimk=HAIR, seed=5, shade=.35); band(part, 1.165, .158, .136, .036, 'black', VELVET, 'spine', 0, 24, .007); disc(part, (0, -.142, 1.165), (0, -1, 0), .022, .012, 'gold', BRASS, 'spine', 16)
    rnd = random.Random(12)
    for r_ in range(5):   # one thick collar, no gaps
        for i in range(32): a = 2 * math.pi * (i + .5 * (r_ % 2)) / 32; fr = max(0, -math.sin(a)); q = V((math.cos(a) * (.070 + r_ * .020), math.sin(a) * (.066 + r_ * .015) + .008, 1.568 - r_ * .020 - fr * (.012 + r_ * .012))); o = V((math.cos(a), math.sin(a), -.35 - r_ * .22)).normalized(); hair(part, [q - o * .022, q + o * .016, q + o * .040 + V((0, 0, -.016))], .0180, (.20, .115, .070) if (i + r_) % 3 else (.12, .065, .040), 5, .85, .3, 'chest', .7)
    for sd in (1, -1):
        for j in range(9): z = 1.485 - j * .030; hair(part, [V((sd * (.060 - j * .002), -.118 - min(j, 4) * .008, z + .02)), V((sd * (.055 - j * .002), -.142 - min(j, 4) * .007, z)), V((sd * (.052 - j * .002), -.146 - min(j, 4) * .006, z - .034))], .0215, (.20, .115, .070) if j % 2 else (.15, .082, .050), 6, .75, .3, 'chest', .7)
    for sd, n in ((1, 'L'), (-1, 'R')): cuff(part, f'fore.{n}', .455, .545, .062, .066, (.15, .085, .052), HAIR, sd, 14)
    visage(part, 'pale', wide=1.0, jaw=.96, chin=1.0, cheek=1.0, nose=1.10, hook=.0015, smile=.75, mouth=.98, full=.90, lips=(.52, .10, .11), iris=(.20, .15, .08), eye=1.0, lid=.45, brow=(.13, .06, .035), arch=.0045, thick=.85, lash=True, scalp=(.2, .08, .04), flush=.10)
    H = (.30, .115, .050); crown(part, H, seed=8, line=30, temple=50, puff=.13, side=.4, ear=-6, knot=(0, .105, 1.665)); bun(part, (0, .118, 1.668), .046, H)
    for sd in (1, -1):
        for i in range(4): hair(part, [on_skull(sd * (50 + i * 7), 20 - i * 5, 1.05), on_skull(sd * (62 + i * 7), 4 - i * 4, 1.13), on_skull(sd * (74 + i * 8), -8 - i * 3, 1.06), on_skull(sd * (90 + i * 8), -2 - i * 5, 1.10)], .0125, H, 9)
        v, f = ball((sd * .0905, .000, 1.655), .0085, 8, 6); part.add(v, f, 'white', PORCELAIN, 'head')
    # a hat with opinions
    T = Matrix.Rotation(math.radians(-9), 3, 'Y') @ Matrix.Rotation(math.radians(-7), 3, 'X'); c = V((0, .012, 1.822)); at = lambda v: [c + T @ V(p) for p in v]
    v, f = loft([ring((0, 0, z), rx, ry, 30) for z, rx, ry in ((-.004, .100, .104), (-.006, .165, .160), (.006, .186, .180), (.012, .184, .178), (.010, .110, .112), (.070, .104, .106), (.092, .080, .082), (.098, .02, .02))]); part.add(at(v), f, 'black', VELVET, 'head'); v, f = loft([ring((0, 0, z), .113, .115, 28) for z in (.012, .040)], True, False, False); part.add(at(v), f, (.42, .05, .10), VELVET, 'head')
    for i in range(3): v, f = tube(spline(at([(.098, -.02 + i * .012, .030), (.150, .03 + i * .02, .120 - i * .016), (.120, .14 + i * .02, .165 - i * .030), (.05, .23 + i * .01, .115 - i * .035)]), 12), [.004] + [.018, .026, .030, .031, .030, .028, .025, .021, .016, .010, .003], 7, .30); part.add(v, f, [(.42, .05, .10), (.55, .10, .16), (.32, .03, .08)][i], HAIR, 'head')
    disc(part, tuple(at([(.106, -.022, .030)])[0]), (1, -.35, .1), .018, .010, 'gold', BRASS, 'head', 14)
def achmatova(part):
    """the queen of the Neva: a blue dress, an ochre shawl, a fringe, and a profile nobody forgot"""
    B = (.030, .060, .19); s = Soft(); torso(s, .84, wide=.84); s.ell('chest', (0, -.052, 1.355), (.095, .062, .062)); limbs(s, .72, 1.05, True, .85, .88); body(s, part, lambda q, b: ((.60, .435, .36), SKIN) if (b.split('.')[0] == 'hand' or (q.z > 1.518 and b.split('.')[0] in ('neck', 'chest', 'head'))) else ('black', LEATHER) if b.split('.')[0] in ('foot', 'shin') else (B, VELVET), voxel=.0125, tris=5200, smooth=5, hold='', fine=720, cuts=(1.518,))
    cloth(part, [(1.20, .124, .108, 0), (1.08, .140, .122, 0), (.95, .172, .156, .004), (.60, .206, .198, .010), (.20, .262, .262, .02), (.08, .285, .290, .026)], B, VELVET, 9, .020, n=46, weight=legw, seed=11)
    O = (.62, .36, .085)   # the shawl: down the back, over both elbows
    cloth(part, [(1.50, .150, .112, .006), (1.42, .222, .150, .008), (1.28, .262, .186, .014), (1.10, .276, .214, .022), (.94, .270, .232, .032)], O, CLOTH, 12, .020, open_=.86, n=46, weight=lambda p: {'chest': 1.0}, trim=(.42, .20, .05), trimk=CLOTH, seed=3)
    for i in range(30): a = math.radians(-90 + 52 + 256 * i / 29); q = V((math.cos(a) * .276, math.sin(a) * .238 + .032, .945)); v, f = tube([q, q + V((0, 0, -.045)), q + V((math.cos(a) * .006, math.sin(a) * .006, -.085))], [.0055, .0045, .003], 5); part.add(v, f, O, CLOTH, 'chest')
    band(part, 1.508, .052, .056, .034, B, VELVET, 'neck', .008, 22, .008)
    for i in range(44):   # a long string of dark beads
        a = 2 * math.pi * i / 44; x = math.sin(a) * .066; z = 1.440 + math.cos(a) * .085; v, f = ball((x, .012 if z > 1.505 else -.066 - (1.505 - z) * .62 if z > 1.41 else -.126, z), .0068, 7, 5); part.add(v, f, (.10, .02, .03), PORCELAIN, 'chest')
    visage(part, (.60, .435, .36), wide=.94, jaw=.92, chin=1.0, cheek=.92, nose=1.50, hook=.0065, tip=.92, long=.007, neck=.0365, smile=-.15, mouth=.94, full=.95, lips=(.44, .12, .12), iris=(.20, .26, .27), eye=1.02, lid=.62, brow=(.035, .022, .018), arch=.002, thick=.9, lash=True, scalp=(.03, .02, .016), flush=.04)
    H = (.042, .028, .024); crown(part, H, seed=5, wide=.97, line=36, temple=50, puff=.0, ear=-9, knot=(0, .120, 1.640), r=.0115); bun(part, (0, .128, 1.640), .050, H)
    for i in range(19): az = -45 + 5 * i; hair(part, [on_skull(az * .55, 76, 1.0, .97), on_skull(az * .85, 54, 1.03, .97), on_skull(az, 32, 1.035, .97), on_skull(az * 1.02, 16, 1.03, .97), on_skull(az * 1.02, 5 + abs(az) * .05, 1.01, .97)], .0090, H, 11, .5, .45)
def majakovskij(part):
    """a yellow blouse with a man inside it, louder than both"""
    Y = (.80, .44, .035); man(part, Y, CLOTH, skin='skin', b=1.10, wide=1.12, trousers=(.045, .042, .055), open_=0, foot='leatherd')
    BL = [(1.42, .196, .128, .002), (1.32, .196, .142, 0), (1.20, .190, .152, 0), (1.10, .182, .152, .002)]; S = Skin(part); on = lambda a, z: S.round((math.sin(a), -math.cos(a) + .002, z), (0, .002))
    cloth(part, [(1.10, .152, .126, .002), (1.02, .182, .154, .004), (.92, .204, .180, .008), (.84, .212, .190, .010)], Y, CLOTH, 9, .014, n=42, weight=lambda p: legw(p, 1.0, .5, .5), seed=8, shade=.3); band(part, 1.095, .154, .128, .040, 'black', LEATHER, 'hips', .002, 26, .010); v, f = box((0, -.139, 1.095), (.052, .016, .050), bevel=.005); part.add(v, f, 'steel', STEEL, 'hips')
    for i in range(12):   # broad black stripes, sewn by a mother with doubts
        a = 2 * math.pi * (i + .5) / 12; Ls, Rs = [], []
        for z in ((1.455, 1.41, 1.36, 1.30, 1.24, 1.18, 1.115, 1.08) if abs(math.sin(a)) < .55 else (1.40, 1.36, 1.30, 1.24, 1.18, 1.115, 1.08) if abs(math.sin(a)) < .75 else (1.30, 1.24, 1.18, 1.115, 1.08)): [Q.append(h[0] + V((math.sin(b_), -math.cos(b_), 0)) * .002) for Q, b_ in ((Ls, a - .075), (Rs, a + .075)) for h in (on(b_, z),)]
        o = V((math.sin(a), -math.cos(a), 0)) * .003; v, f = loft([[l, r_, r_ + o, l + o] for l, r_ in zip(Ls, Rs)]); part.add(v, f, 'black', CLOTH, [{'chest': 1.0} if p.z > 1.27 else {'spine': 1.0} for p in v])
    collar(part, Y, .050, 1.525, .068)
    v, f = ball((0, -.092, 1.500), (.024, .018, .020), 10, 7); part.add(v, f, 'black', VELVET, 'chest')
    for sd in (1, -1): v, f = tube([(0, -.094, 1.500), (sd * .045, -.112, 1.512), (sd * .078, -.108, 1.490)], [.008, .024, .020], 7, .4); part.add(v, f, 'black', VELVET, 'chest'); v, f = tube([(0, -.098, 1.496), (sd * .020, -.140, 1.440), (sd * .034, -.152, 1.375)], [.008, .018, .021], 7, .3); part.add(v, f, 'black', VELVET, 'chest'); cuff(part, f"fore.{'L' if sd > 0 else 'R'}", .47, .54, .052, .052, 'black', CLOTH, sd, 14)
    visage(part, 'skin', wide=1.05, jaw=1.30, chin=1.12, cheek=.86, nose=1.32, tip=1.18, long=.009, neck=.054, smile=-.35, mouth=1.16, full=1.12, lips=(.42, .19, .15), iris=(.12, .065, .03), eye=1.0, lid=.30, brow=(.035, .022, .016), thick=1.55, arch=-.0010, frown=.0045, scalp=(.05, .03, .02), flush=.05)
    crop(part, (.055, .034, .024), line=40, side=.5, flow=.55, r=.0110, wide=1.03, lift=.05)
def prokofev(part):
    """twenty-four, impeccable, already bored by your tempo"""
    G_ = (.17, .175, .20); man(part, G_, CLOTH, skin=(.64, .43, .35), b=.94, wide=.98, trousers=(.12, .122, .14)); tails(part, G_, to=.86); lapels(part, (.20, .205, .235)); collar(part)
    for sd in (1, -1): v, f = tube([(sd * .012, -.052, 1.558), (sd * .034, -.070, 1.532)], [.010, .003], 5, .4); part.add(v, f, 'white', CLOTH, 'neck'); cuff(part, f"fore.{'L' if sd > 0 else 'R'}", .520, .556, .042, .044, 'white', CLOTH, sd, 14)
    v, f = tube([(0, -.072, 1.525), (0, -.112, 1.490), (0, -.136, 1.40), (0, -.140, 1.28)], [.012, .013, .022, .026], 7, .35); part.add(v, f, (.62, .07, .035), VELVET, 'chest'); v, f = ball((0, -.128, 1.435), .0065, 8, 6); part.add(v, f, 'white', PORCELAIN, 'chest'); rivets(part, [(.0, -.146, 1.225), (0, -.147, 1.165)], .009, 'black', PORCELAIN, 'spine')
    v, f = plate([(-.024, 0), (.024, 0), (.018, .030), (.004, .016), (-.012, .034)], .010, 0, 'y'); part.add([p + V((.098, -.128, 1.395)) for p in v], f, 'white', CLOTH, 'chest')
    v, f = tube(spline([(-.070, -.140, 1.235), (-.045, -.152, 1.200), (-.010, -.150, 1.222)], 8), .0032, 5); part.add(v, f, 'gold', BRASS, 'spine')
    visage(part, (.64, .43, .35), wide=.98, jaw=1.0, chin=1.02, cheek=.90, nose=1.12, tip=1.10, long=.008, neck=.047, smile=.10, mouth=1.06, full=1.38, lips=(.52, .23, .20), iris=(.16, .27, .40), eye=.98, lid=.42, brow=(.34, .22, .11), thick=.85, arch=.004, scalp=(.48, .32, .16), flush=.14)
    crop(part, (.56, .39, .19), line=45, side=-.6, flow=.62, r=.0085, lift=.0, sides=6)
def malevic(part):
    """a painter's smock, square shoulders, and the picture itself under his arm"""
    C = (.23, .215, .18); man(part, C, CLOTH, skin='skin', b=1.06, wide=1.10, trousers=(.065, .06, .06), deep=.022, foot='leatherd', hold='L'); tails(part, C, to=.62, open_=.14, seed=4); collar(part, 'white', .040); lapels(part, (.27, .255, .215))
    v, f = tube([(0, -.070, 1.525), (0, -.112, 1.480), (0, -.138, 1.38), (0, -.144, 1.25)], [.010, .011, .016, .017], 7, .35); part.add(v, f, 'black', VELVET, 'chest'); rnd = random.Random(21); S = Skin(part)
    for i in range(26): sd = rnd.choice((1, -1)); a = sd * rnd.uniform(.32, 1.3); z = rnd.uniform(.97, 1.38); h = S.round((math.sin(a), -math.cos(a), z)); c_ = h[0] if h and abs(h[0].x) < .175 else coat_at(a, z, out=-.02); v, f = ball(c_, (rnd.uniform(.006, .014), .004, rnd.uniform(.006, .016)), 7, 5); part.add(v, f, rnd.choice(['red', 'white', 'black', (.75, .50, .05), (.05, .12, .35)]), CLOTH, 'chest' if z > 1.27 else 'spine' if z > 1.1 else 'hips')
    # the picture, carried by its top edge
    R_ = Matrix.Rotation(math.radians(-ARM_OUT), 3, 'Y'); c = kn + ARMD * .235 + V((0, -.030, 0)); put = lambda co, k, s_, dy, bv=0.0: part.add([c + R_ @ (V(p) + V((0, dy, 0))) for p in box((0, 0, 0), s_, bevel=bv)[0]], box((0, 0, 0), s_, bevel=bv)[1], co, k, 'hand.L')
    put('wood', WOOD, (.46, .026, .46), .004, .004); put((.80, .77, .69), CLOTH, (.45, .006, .45), -.013); put((.006, .006, .008), CLOTH, (.315, .006, .315), -.0165)
    visage(part, 'skin', wide=1.09, jaw=1.24, chin=1.02, cheek=1.06, nose=1.22, tip=1.28, neck=.053, smile=.25, mouth=1.08, full=.92, lips=(.42, .20, .16), iris=(.13, .10, .06), eye=.96, lid=.35, brow=(.07, .04, .025), thick=1.25, scalp=(.08, .05, .03), flush=.13)
    crop(part, (.115, .070, .040), line=43, side=.55, flow=.35, r=.0115, wide=1.04, lift=.03)
