"""The people of the Dry Sea: sailors without a sea. Oilskins, jumpers, life jackets, caps. One skeleton, one set of clips."""
from folk import *
from lib import *
import folk
H_ = 'head'
def dress(part, top, legs, skin='skin', b=1.0, foot='leatherd', glove=None, sleeve=1.12, belly=0, fem=False, wide=1.0, neck=1.545, boots_to=.42, tris=4200, k=CLOTH, cut=None, sleeve2=None):
    s = Soft(); torso(s, b, belly, fem, wide); limbs(s, .92 * b, sleeve, True, .98, 1.12); T = top if callable(top) else (lambda q: top)
    def paint(q, bn):
        j = bn.split('.')[0]
        if j == 'foot' or (j == 'shin' and q.z < boots_to): return foot, LEATHER
        if j == 'hand': return (glove, LEATHER) if glove else (skin, SKIN)
        if j in ('thigh', 'shin') or (j == 'hips' and q.z < 1.02): return legs, CLOTH
        if q.z > neck and j in ('neck', 'chest', 'head'): return skin, SKIN
        if j == 'fore' and sleeve2: return sleeve2, k
        return T(q), k
    body(s, part, paint, voxel=.0135, tris=tris, smooth=4, fine=330, cuts=(neck, boots_to))
def face(part, skin='skin', iris='woodd', brow='hair', hair=None, beard=None, fem=False, jaw=1.0, nose=1.0, gaunt=0, old=False, frown=.002, seed=2, long=0):
    head(part, skin, gaunt, fem, 1500, jaw=jaw, nose=nose, scalp=hair); eyes(part, iris, False, brow=brow, lid=skin, frown=frown); r_ = random.Random(seed)
    if hair:
        for i in range(46):
            a = math.radians(-118 + 236 * i / 45) + math.pi / 2; x, y = math.cos(a), math.sin(a); L = (.05 if not long else long) * r_.uniform(.8, 1.2); t = V((x * .088, y * .103 + .012, 1.765 + r_.uniform(-.01, .01))); lock(part, [t + V((-x * .012, -y * .012, .035)), t, t + V((x * .006, y * .008 + .004, -L * .6)), t + V((x * .002, y * .006 + .006, -L))], .0135, hair, n=5)
        for i in range(24): a = r_.uniform(0, 6.28); d = r_.uniform(.2, 1); t = V((math.cos(a) * .070 * d, math.sin(a) * .085 * d + .012, 1.845 - .045 * d * d)); lock(part, [t + V((0, -.02, .0)), t + V((0, .012, .004)), t + V((math.cos(a) * .02, .045, -.018))], .017, hair, n=5)
    if beard:
        for i in range(44):
            u = -1 + 2 * (i % 11) / 10; row = i // 11; x = u * (.062 - row * .010); y = -.098 + abs(u) * .050 + row * .002; z = 1.640 - row * .016 + abs(u) * .040; q = V((x, y, z)); lock(part, [q + V((0, .012, .012)), q + V((x * .08, -.012, -.010)), q + V((x * .02, -.004, -.046 - (.02 if old else 0) * (1 - abs(u))))], .0125, beard, n=5)
        for sd in (1, -1): lock(part, [V((sd * .003, -.113, 1.668)), V((sd * .020, -.112, 1.664)), V((sd * .040, -.090, 1.648))], .0085, beard, n=5)
def wool_cap(part, c, c2=None, z=1.782):
    v, f = loft([ring((0, .012 + .10 * max(0, t - .5), z + h), rx, rx * 1.18, 22) for t, (h, rx) in enumerate(((-.030, .096), (-.012, .104), (.012, .104), (.020, .098), (.060, .094), (.098, .072), (.120, .036)))][:0] + [ring((0, .010 + .020 * i / 6, z + h), rx, rx * 1.18, 22) for i, (h, rx) in enumerate(((-.030, .093), (-.024, .101), (.014, .101), (.020, .096), (.062, .090), (.098, .068), (.118, .034)))], True, False, True); part.add(v, f, [col(c2 or c) if i < 66 else col(c) for i in range(len(v))], CLOTH, H_)
def souwester(part, c):
    n = 26; R_ = []
    for h, r, back in ((.105, .030, 0), (.098, .062, 0), (.066, .090, 0), (.020, .102, 0), (.004, .108, .01), (-.020, .150, .055), (-.034, .165, .085)): R_.append([V((math.cos(2 * math.pi * i / n) * r, math.sin(2 * math.pi * i / n) * r * 1.12 + .012 + (back * max(0, math.sin(2 * math.pi * i / n))), 1.790 + h - .25 * back * max(0, math.sin(2 * math.pi * i / n)))) for i in range(n)])
    v, f = loft(R_[::-1], True, False, True); part.add(v, f, c, LEATHER, H_); part.add([q - V((0, 0, .006)) for q in v[:n * 3]], [tuple(reversed(g)) for g in f if max(g) < n * 3], 'leatherd', LEATHER, H_)
def peaked(part, c, badge='brass'):
    v, f = loft([ring((0, .008, 1.790 + h), r, r * 1.14, 24) for h, r in ((-.020, .096), (.022, .099), (.030, .116), (.056, .124), (.072, .104), (.078, .05))], True, False, True); part.add(v, f, c, CLOTH, H_); band(part, 1.796, .098, .112, .024, 'ink', LEATHER, H_, .008, 24, .005)
    P_ = [V((math.sin(a) * .098, -math.cos(a) * .110 + .008, 1.782)) for a in [(-1 + 2 * i / 10) * 1.05 for i in range(11)]]; Q_ = [V((q.x * 1.05, q.y - .050 * math.cos(a * 1.4), q.z - .022)) for q, a in zip(P_, [(-1 + 2 * i / 10) * 1.05 for i in range(11)])]; v, f = loft([P_, Q_, [q - V((0, 0, .006)) for q in Q_], [q - V((0, 0, .006)) for q in P_]], False, False, False); part.add(v, f, 'black', LEATHER, H_); part.add(v, [tuple(reversed(g)) for g in f], 'black', LEATHER, H_); disc(part, (0, -.112, 1.826), (0, -1, .2), .014, .008, badge, BRASS, H_, 12)
def bucket(part, c, c2):
    v, f = loft([ring((0, .012, 1.790 + h), r, r * 1.14, 24) for h, r in ((-.030, .150), (-.004, .104), (-.0035, .1035), (.0, .099), (.024, .0965), (.0245, .0964), (.060, .092), (.084, .080), (.088, .03))], True, False, True); part.add(v, f, [col(c2) if 48 <= i < 120 else col(c) for i in range(len(v))], CLOTH, H_); part.add([q - V((0, 0, .005)) for q in v[:48]], [tuple(reversed(g)) for g in f if max(g) < 48], 'leatherd', CLOTH, H_)
def goggles(part, c='brassd', up=False):
    z, y = (1.788, -.105) if up else (1.7215, -.100)
    for sd in (1, -1): disc(part, (sd * .034, y + .012, z), (sd * .16, -1, .05), .026, .020, c, BRASS, H_, 14); disc(part, (sd * .036, y - .007, z), (sd * .16, -1, .05), .020, .003, 'sea', GLASS, H_, 14)
    band(part, z, .092, .106, .020, 'leatherd', LEATHER, H_, .010, 22, .004)
def scarf(part, c, tail=True):
    for i, (z, r) in enumerate(((1.545, .082), (1.522, .094))): P_ = [V((math.cos(2 * math.pi * j / 18) * r, math.sin(2 * math.pi * j / 18) * r * .95 + .004, z + math.sin(4 * math.pi * j / 18 + i) * .008)) for j in range(19)]; v, f = tube(P_, .026, 8, .8); part.add(v, f, col(c), CLOTH, 'neck' if i == 0 else 'chest')
    if tail: v, f = tube([V((.05, -.088, 1.52)), V((.066, -.142, 1.45)), V((.070, -.156, 1.36)), V((.074, -.152, 1.27))], [.020, .030, .034, .030], 8, .35); part.add(v, f, c, CLOTH, 'chest')
def coat(part, c, k=CLOTH, hem=.55, open_=.16, trim=None, flare=1.0, seed=3):
    cloth(part, [(1.20, .150, .128, 0), (1.13, .156, .134, 0), (1.05, .170, .145, .002), (.98, .186, .160, .004), (.80, .205 * flare, .185 * flare, .010), (hem, .228 * flare, .215 * flare, .016)], c, k, 7, .012, open_=open_, n=36, seed=seed, trim=trim, shade=.35, fit=Skin(part), weight=lambda p: {'spine': 1.0} if p.z > 1.1 else legw(p, 1.0, .45, .75))
def buttons(part, x, zs, c='brass'):
    S = Skin(part)
    for z in zs:
        for sd in ((1, -1) if x else (1,)):
            h = S.hit((sd * x, -1, z), (0, 1, 0))
            if h: disc(part, h[0] + V((0, .001, 0)), (0, -1, 0), .0115, .008, c, BRASS, 'chest' if z > 1.27 else 'spine', 9)
def vest(part, c='orange'):
    """a cork life jacket"""
    S = Skin(part)
    for z in (1.40, 1.30, 1.20):
        for i in range(12):
            a = 2 * math.pi * (i + .5) / 12; d = V((math.cos(a), math.sin(a), 0))
            if abs(d.x) > .93 and z > 1.36: continue
            h = S.round(d * .3 + V((0, 0, z))); 
            if h: v, f = box((0, 0, 0), (.052, .036, .092), bevel=.012); R_ = Matrix.Rotation(a - math.pi / 2, 3, 'Z'); part.add([R_ @ q + h[0] + d * .014 for q in v], f, tuple(x * (.86 + .2 * ((i * 5 + int(z * 10)) % 3) / 2) for x in col(c)), CLOTH, 'chest' if z > 1.25 else 'spine')
    for sd in (1, -1): strap(part, [(sd * .085, -.14, 1.42), (sd * .10, -.02, 1.50), (sd * .085, .13, 1.42)], .055, c, CLOTH, .006, 9, .014, bone='chest')
    band(part, 1.25, .165, .142, .022, 'leatherd', LEATHER, 'spine', 0, 26, .034)
def vedetta(p): Y = (.74, .43, .06); dress(p, Y, (.70, .40, .055), 'skin2', .98, 'rubber', k=LEATHER, sleeve=1.32, boots_to=.46); coat(p, Y, LEATHER, .50, .10); buttons(p, 0, (1.40, 1.30, 1.20), 'black'); face(p, 'skin2', beard='hair', brow='hair', hair='hair', seed=4); souwester(p, Y); scarf(p, 'hullblue', False)
def scorta(p): dress(p, lambda q: (.045, .075, .14) if int(q.z * 28) % 4 else (.60, .56, .48), 'leatherd', 'skin', 1.06, 'black', glove='leather', sleeve=1.2); vest(p); face(p, 'skin', jaw=1.15, brow='beard', hair='beard', seed=6); wool_cap(p, 'hullred', 'wine'); band(p, 1.045, .160, .132, .045, 'leatherd', LEATHER, 'hips', 0, 26, .010)
def meccanico(p):
    dress(p, lambda q: 'chalk' if int(q.z * 24) % 2 else 'hullblue', 'teal', 'skin3', 1.0, 'leatherd', sleeve=1.05, sleeve2='skin3'); drape(p, [(1.40, -.085, .085), (1.28, -.110, .110), (1.10, -.140, .140)], 'teal', CLOTH, .010, 9, 4, 'cream', CLOTH)
    for sd in (1, -1): strap(p, [(sd * .075, -.14, 1.40), (sd * .085, -.03, 1.50), (sd * .05, .13, 1.32), (sd * .03, .14, 1.12)], .034, 'teal', CLOTH, .005, 12, .007, bone='chest')
    band(p, 1.06, .162, .134, .050, 'leather', LEATHER, 'hips', 0, 26, .012)
    for a in (.6, 1.2, 2.2): v, f = box((math.cos(a) * .175, math.sin(a) * .15 + .02, 1.02), (.05, .05, .11), bevel=.012); p.add(v, f, 'leatherd', LEATHER, 'hips')
    face(p, 'skin3', brow='hair', hair='hair', seed=8); bucket(p, 'bone', 'hullred')
def capitano(p): C = (.030, .042, .075); dress(p, C, 'ink', 'pale', 1.14, 'black', glove='chalk', belly=.4, sleeve=1.2); coat(p, C, CLOTH, .42, .14, 'brass', 1.05); buttons(p, .06, (1.42, 1.35, 1.28, 1.21, 1.14)); face(p, 'pale', beard='rust', brow='rust', hair='rust', jaw=1.2, nose=1.2, seed=9); peaked(p, 'white'); [cuff(p, f"fore.{'L' if s > 0 else 'R'}", .47, .54, .056, .058, 'brass', BRASS, s, 14) for s in (1, -1)]
def pilota(p): dress(p, 'leather', 'canvas', 'skin', .98, 'leatherd', glove='leatherd', k=LEATHER, sleeve=1.25); band(p, 1.10, .165, .140, .06, 'cream', HAIR, 'spine', 0, 26, .014); buttons(p, 0, (1.42, 1.34, 1.26, 1.18), 'steel'); face(p, 'skin', brow='beard', seed=3); v, f = loft([ring((0, .012, 1.70 + h), r, r * 1.16, 24) for h, r in ((0, .090), (.05, .099), (.10, .098), (.140, .074), (.160, .035))], True, False, True); f = [g for g in f if not all(v[i].y < -.055 and v[i].z < 1.79 for i in g)]; p.add(v, f, 'leatherd', LEATHER, H_); p.add([q * .995 for q in v], [tuple(reversed(g)) for g in f], 'leatherd', LEATHER, H_); goggles(p); scarf(p, 'ochre')
def gazza(p):
    dress(p, lambda q: 'chalk' if abs(q.x) < .075 and q.z > 1.1 else 'ink', 'ink', 'pale', .90, 'black', glove='black', fem=True, sleeve=1.2, wide=.92); cloth(p, [(1.47, .150, .120, .008), (1.36, .215, .165, .012), (1.20, .245, .195, .02), (1.02, .235, .205, .03)], 'ink', CLOTH, 8, .014, open_=.42, n=40, seed=12, trim='chalk', trimk=CLOTH, shade=.4, weight=lambda q: {'chest': 1.0} if q.z > 1.27 else {'spine': 1.0}); coat(p, 'ink', CLOTH, .50, .5, 'chalk', .96); face(p, 'pale', iris='sea', brow='grey', hair='porcelain', fem=True, jaw=.92, gaunt=.4, seed=10, long=.11, frown=.004)
    v, f = loft([ring((0, .012 + b, 1.790 + h), r, r * 1.12, 26) for h, r, b in ((-.006, .175, 0), (.004, .172, 0), (.006, .101, 0), (.007, .1008, 0), (.030, .0962, .002), (.0305, .0961, .002), (.060, .090, .004), (.092, .070, .008), (.096, .02, .008))], True, False, True); p.add(v, f, [col('chalk') if 78 <= i < 130 else col('ink') for i in range(len(v))], CLOTH, H_); p.add([q - V((0, 0, .004)) for q in v[:78]], [tuple(reversed(g)) for g in f if max(g) < 78], 'black', CLOTH, H_)
def tobia(p): C = (.68, .60, .46); dress(p, lambda q: tuple(x * (.88 + .16 * (math.sin(q.x * 150) > 0) * (math.sin(q.z * 90) > -.3)) for x in C), 'navy', 'skin', 1.02, 'rubber', belly=.5, sleeve=1.28, boots_to=.46); v, f = tube([V((math.cos(2 * math.pi * j / 18) * .068, math.sin(2 * math.pi * j / 18) * .066 + .004, 1.552)) for j in range(19)], .024, 8); p.add(v, f, C, CLOTH, 'neck'); face(p, 'skin', beard='grey', brow='grey', hair='grey', old=True, nose=1.25, seed=11, frown=-.003); wool_cap(p, 'navy', 'hullblue')
def carovana(p): dress(p, lambda q: 'chalk' if int(q.z * 26) % 2 else 'hullred', 'canvas', 'skin3', .95, 'leather', sleeve=1.2); face(p, 'skin3', brow='hair', hair='hair', seed=14); bucket(p, 'sail', 'teal'); cloth(p, [(1.48, .130, .108, .004), (1.36, .220, .160, .008), (1.18, .240, .185, .01)], 'teal', CLOTH, 8, .012, open_=.3, n=36, seed=4, trim='ochre', trimk=CLOTH, weight=lambda q: {'chest': 1.0})
def carovana2(p): dress(p, 'ochre', 'wine', 'skin', .90, 'leather', fem=True, sleeve=1.2, wide=.92); face(p, 'skin', fem=True, brow='hair', hair='hair', jaw=.92, long=.16, seed=15); bucket(p, 'plank', 'hullred'); scarf(p, 'sea'); coat(p, 'ochre', CLOTH, .72, 0, 'hullred')
def nives(p): C = (.62, .36, .07); dress(p, C, 'navy', 'skin', .92, 'rubber', fem=True, sleeve=1.28, wide=.94, k=LEATHER); coat(p, C, LEATHER, .66, .12); face(p, 'skin', iris='sea', fem=True, brow='rust', hair=(.36, .10, .035), jaw=.94, long=.15, seed=21, frown=.001); goggles(p, up=True); scarf(p, 'chalk')
FOLK = dict(vedetta=vedetta, scorta=scorta, meccanico=meccanico, capitano=capitano, pilota=pilota, gazza=gazza, tobia=tobia, carovana=carovana, carovana2=carovana2)
TALK = dict(FOLK, nives=nives)
SHEET = {n: (lambda f=f: (lambda q: (f(q), q)[1])(Part())) for n, f in TALK.items()}

# ---- props held in the hand: along +Z from the grip in the game
def g_fucile(p):
    from kit import rod, slab, drum
    for a, b, r, c, k in (((0, 0, -.32), (0, 0, .10), .030, 'wood', WOOD), ((0, 0, .10), (0, 0, .95), .017, 'gun', STEEL), ((0, -.045, .14), (0, -.045, .50), .028, 'copper', COPPER)): v, f = tube([a, b], r, 8); p.add(v, f, c, k, 'b')
    v, f = tube([(0, .055, .12), (0, .055, .36)], .018, 8); p.add(v, f, 'brassd', BRASS, 'b')
def g_martello(p): v, f = tube([(0, 0, -.1), (0, 0, .34)], .015, 7); p.add(v, f, 'plank', WOOD, 'b'); v, f = box((0, 0, .36), (.06, .15, .06), bevel=.01); p.add(v, f, 'iron', STEEL, 'b')
def g_cannocchiale(p): v, f = tube([(0, 0, -.1), (0, 0, .06), (0, 0, .061), (0, 0, .22)], [.018, .018, .024, .026], 10); p.add(v, f, 'brass', BRASS, 'b')
def g_lanterna(p): v, f = tube([(0, 0, 0), (0, 0, .06)], .006, 5); p.add(v, f, 'iron', STEEL, 'b'); v, f = ball((0, 0, .14), (.05, .05, .065), 10, 7); p.add(v, f, 'lamp', GLOW, 'b'); v, f = tube([(0, 0, .21), (0, 0, .235)], [.055, .04], 10); p.add(v, f, 'iron', STEEL, 'b')
HELD = dict(g_fucile=g_fucile, g_martello=g_martello, g_cannocchiale=g_cannocchiale, g_lanterna=g_lanterna)

def Q(**k): return {n.replace('_', '.') if n[-2:] in ('_L', '_R') else n: v for n, v in k.items()}
STAND = Q(hips=(1, 0, 0), spine=(2, 0, 0), chest=(1, 0, 0), neck=(2,), head=(0,), thigh_L=(5, 5, 8), shin_L=(8,), thigh_R=(-3, 5, 8), shin_R=(8,), arm_L=(4, 9, 0), fore_L=(18,), arm_R=(4, 9, 0), fore_R=(18,), grip_R=(-22,), grip_L=(-22,), hand_L=(0,), hand_R=(0,), clav_L=(0,), clav_R=(0,))
def on(b, **k): return merge(b, Q(**k))
def clips(rig):
    A = Animator(rig, KINDS, STAND, FEET, fix=folk.fix); C = A.clip; S = STAND
    carry = on(S, arm_R=(20, 14, 0), fore_R=(74, 0, -30), grip_R=(-60, 0, 0), arm_L=(34, 6, -20), fore_L=(70, 0, -30))
    C('fermo', [(0, carry), (1.6, on(carry, chest=(-2, 0, 3), head=(2, 0, 14))), (3.2, on(carry, head=(0, 0, -10))), (4.4, carry)])
    C('braccia', [(0, on(S, arm_L=(34, 2, -44), fore_L=(98, 0, -20), arm_R=(30, 2, -44), fore_R=(94, 0, -20), chest=(-3, 0, 0))), (1.8, on(S, arm_L=(34, 2, -44), fore_L=(98, 0, -20), arm_R=(30, 2, -44), fore_R=(94, 0, -20), chest=(1, 0, 4), head=(2, 0, 18))), (3.6, on(S, arm_L=(34, 2, -44), fore_L=(98, 0, -20), arm_R=(30, 2, -44), fore_R=(94, 0, -20), chest=(-3, 0, 0)))])
    def stride(sw, kn, lean, arm, elb, bob, tw):
        a = Q(hips=(lean, 0, tw), spine=(lean * .5, 0, -tw * .6), chest=(0, 0, -tw), neck=(-lean * .4, 0, tw * .4), head=(-lean * .6, 0, tw * .3), thigh_L=(sw, 2, 3), shin_L=(kn * .25,), foot_L=(-12,), thigh_R=(-sw * .75, 2, 3), shin_R=(kn * .55,), foot_R=(18,), arm_L=(-arm, 10, 0), fore_L=(elb,), arm_R=(arm * .8, 10, 0), fore_R=(elb,), grip_R=(-elb,), air=bob * .3); b = Q(hips=(lean,), spine=(lean * .5,), chest=(0,), neck=(-lean * .4,), head=(-lean * .6,), thigh_L=(4, 2, 3), shin_L=(kn * .16,), thigh_R=(sw * .55, 2, 3), shin_R=(kn,), foot_R=(20,), arm_L=(0, 10, 0), fore_L=(elb,), arm_R=(0, 10, 0), fore_R=(elb,), grip_R=(-elb,), air=bob); return a, b
    def cyc(n, T, a, b): am, bm = mirror_pose(a), mirror_pose(b); C(n, [(0, a), (T / 4, b), (T / 2, am), (T * 3 / 4, bm), (T, a)])
    cyc('cammina', 1.0, *stride(24, 46, 3, 20, 30, .02, 8)); cyc('corre', .62, *stride(44, 88, 14, 40, 78, .05, 12))
    fr = on(S, hips=(-6,), spine=(-10,), chest=(-8,), head=(-6, 0, 20), arm_L=(84, 34, 0), fore_L=(84,), arm_R=(70, 40, 0), fore_R=(90,), grip_R=(-70,), thigh_L=(20, 8, 8), shin_L=(36,), thigh_R=(-12, 8, 8), shin_R=(20,)); C('spavento', [(0, S), (.14, fr), (.5, on(fr, head=(-4, 0, -24), chest=(-4, 0, -10))), (.95, on(fr, head=(-4, 0, 16)))])
    sq = on(S, hips=(26,), spine=(20,), chest=(12,), head=(-26, 0, 0), thigh_L=(96, 12, 6), shin_L=(118,), thigh_R=(38, 10, 6), shin_R=(122,), foot_R=(44,), arm_L=(52, 10, -20), fore_L=(80,), arm_R=(50, 10, -20), fore_R=(86,), grip_R=(-90,)); C('accucciato', [(0, sq), (1.1, on(sq, head=(-34, 0, 26), spine=(14,))), (2.2, on(sq, head=(-20, 0, -22))), (3.2, sq)])
    am = on(sq, spine=(8, 0, -16), chest=(6, 0, -18), head=(-8, 0, 26), arm_R=(58, 34, 0), fore_R=(98, 0, 20), grip_R=(-150,), arm_L=(84, 2, -24), fore_L=(26, 0, -16)); C('mira', [(0, am), (1.2, on(am, chest=(4, 0, -18))), (2.4, am)])
    lk = on(S, arm_R=(96, 8, -26), fore_R=(100, 0, -10), grip_R=(-60,), arm_L=(30, 10, -10), fore_L=(40,), chest=(-3,)); C('guarda', [(0, on(lk, chest=(-3, 0, -24), head=(2, 0, -10))), (1.5, on(lk, chest=(-3, 0, 20), head=(0, 0, 12))), (3.0, on(lk, chest=(-3, 0, -24), head=(2, 0, -10)))])
    ha = on(S, hips=(22,), spine=(18,), chest=(8,), head=(-10,), thigh_L=(46, 8, 6), shin_L=(50,), thigh_R=(-6, 8, 6), shin_R=(24,), arm_L=(48, 10, -10), fore_L=(40,)); C('martella', [(0, on(ha, arm_R=(130, 20, 0), fore_R=(70,), grip_R=(-60,), spine=(6,))), (.22, on(ha, arm_R=(56, 6, -10), fore_R=(16,), grip_R=(-80,))), (.34, on(ha, arm_R=(60, 6, -10), fore_R=(24,), grip_R=(-80,))), (.8, on(ha, arm_R=(130, 20, 0), fore_R=(70,), grip_R=(-60,), spine=(6,)))])
    ri = on(sq, spine=(26,), arm_R=(70, 6, -12), fore_R=(40,), grip_R=(-80,), arm_L=(74, 8, -8), fore_L=(34,)); C('ripara', [(0, ri), (.35, on(ri, arm_R=(56, 14, 10), fore_R=(60,), chest=(8, 0, 8))), (.7, ri)])
    ic = on(S, hips=(30,), spine=(26,), chest=(18,), head=(16, 0, 14), thigh_L=(88, 10, 4), shin_L=(112,), thigh_R=(76, 10, 4), shin_R=(116,), arm_L=(46, 16, -50), fore_L=(104, 0, -20), arm_R=(60, 20, -40), fore_R=(96, 0, -20), grip_R=(-60,)); C('incrostato', [(0, ic), (.07, on(ic, head=(14, 6, 10))), (.14, ic), (.21, on(ic, head=(18, -6, 16))), (.28, ic), (2.4, ic)])
    ly = on(S, spin=(84, 0, 0), root=(0, .2, -.86), hips=(0,), spine=(0,), chest=(-4,), head=(-10, 0, 50), arm_L=(120, 40, 0), fore_L=(40,), arm_R=(60, 50, 0), fore_R=(30,), thigh_L=(10, 8, 0), shin_L=(20,), free=True); C('a terra', [(0, on(fr, air=.25)), (.42, ly), (1.0, on(ly, arm_L=(110, 44, 0))), (1.8, on(ly, head=(-10, 0, 40)))])
    C('rialza', [(0, ly), (.55, on(sq, arm_L=(20, 10, 0), fore_L=(10,))), (1.0, S)])
    st = on(S, hips=(0,), spine=(6,), chest=(4,), thigh_L=(86, 8, 0), shin_L=(74,), thigh_R=(86, 8, 0), shin_R=(74,), arm_L=(58, 8, -12), fore_L=(36,), arm_R=(58, 8, -12), fore_R=(36,), grip_R=(-90,), free=True, root=(0, 0, -.42)); C('guida', [(0, st), (.4, on(st, arm_L=(64, 8, -12), arm_R=(52, 8, -12), chest=(2, 2, 0))), (.8, on(st, arm_L=(52, 8, -12), arm_R=(64, 8, -12), chest=(5, -2, 0))), (1.2, st)])
    C('a bordo', [(0, on(carry, hips=(2, 3, 0))), (.7, on(carry, hips=(4, -3, 0), head=(0, 0, 24), shin_L=(16,), thigh_L=(10, 7, 8))), (1.4, on(carry, hips=(2, 3, 0), head=(0, 0, -16))), (2.1, on(carry, hips=(4, -3, 0))), (2.8, on(carry, hips=(2, 3, 0)))])
    ti = on(S, arm_L=(-34, -4, 0), fore_L=(30, 0, -40), arm_R=(-34, -4, 0), fore_R=(30, 0, -40), spine=(6,), head=(12, 0, 0)); C('legato', [(0, ti), (1.2, on(ti, head=(4, 0, 26), chest=(2, 0, 8))), (2.6, on(ti, head=(16, 0, -14))), (3.6, ti)])
    mn = on(S, arm_L=(150, 30, 0), fore_L=(24,), arm_R=(150, 30, 0), fore_R=(24,), grip_R=(-60,), chest=(-4,)); C('mani', [(0, mn), (1.2, on(mn, arm_L=(144, 34, 0), head=(2, 0, 8))), (2.4, mn)])
    C('saluta', [(0, on(S, arm_R=(158, 24, 0), fore_R=(20,), chest=(-4,))), (.35, on(S, arm_R=(158, 50, 0), fore_R=(34,), chest=(-4, 0, 4))), (.7, on(S, arm_R=(158, 24, 0), fore_R=(20,), chest=(-4,)))])
def build(out, only, stats, paint=True):
    want = lambda n: 'people' in only or n in only
    for n, fn in FOLK.items():
        if want('p_' + n):
            reset(); rig = folk.rig(); p = Part(); fn(p); uv = None
            if paint:
                import skin, lib as L; skin.WEAVE[0] = False; h = Part(); L.DETAIL = True; fn(h); L.DETAIL = False; uv = skin.bake('p_' + n, [dict(key=n, lo=p, hi=h, at=V((0, 0, 0)))], out, .22, 768, 512, samples=6)
            uv or occlude(p, rays=16); me = make_mesh(n, p); bind(me, rig, p)
            if uv: skin.dress(me, uv[n])
            stats['p_' + n] = sum(len(q) - 2 for q in p.f); export(f'{out}/p_{n}.glb', [rig, me])
    if want('a_gente'): reset(); rig = folk.rig(); clips(rig); p = Part(); [p.add([(0, 0, 0), (.0001, 0, 0), (0, .0001, 0)], [(0, 1, 2)], 'black', 0, b.name) for b in rig.data.bones]; me = make_mesh('skin', p); bind(me, rig, p); export(f'{out}/a_gente.glb', [rig, me], anims=True)
    if want('p_mano'):
        reset(); obs = []
        for n, fn in HELD.items(): p = Part(); fn(p); occlude(p, far=.12); obs.append(make_mesh(n, p))
        export(f'{out}/p_mano.glb', obs)
