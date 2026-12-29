"""Grigori: long black caftan, wine velvet greatcoat with a fur collar, a boiler on his back whose dial you read while playing."""
from folk import *
def hero(part):
    s = Soft(); torso(s, 0.98, wide=1.08); limbs(s, 1.04, 1.30, True, 1.0, 1.25); s.ell('clav.L', (.15, .012, 1.500), (.085, .085, .055)).ell('clav.R', (-.15, .012, 1.500), (.085, .085, .055))
    def paint(q, b):
        k = b.split('.')[0]
        if k == 'hand': return ('skin', SKIN)
        if k in ('foot', 'shin'): return ('leatherd', LEATHER)
        if k in ('thigh', 'hips'): return ('ink', CLOTH)
        if k == 'neck': return ('ink', CLOTH)
        return ('velvet', VELVET)
    body(s, part, paint, voxel=0.0115, tris=4900, smooth=3, fine=480); S = Skin(part)
    drape(part, [(1.520, -.030, .030), (1.46, -.046, .046), (1.30, -.058, .058), (1.09, -.082, .082)], 'ink', CLOTH, .006, 9, 5)
    for sd in (1, -1): strap(part, [(sd * .032, -.08, 1.525), (sd * .050, -.12, 1.46), (sd * .061, -.13, 1.30), (sd * .086, -.12, 1.09)], .016, 'brassd', BRASS, .008, 18, .004, S); strap(part, [(sd * .125, -.06, 1.500), (sd * .118, -.13, 1.40), (sd * .125, -.12, 1.28), (sd * .150, -.05, 1.18), (sd * .150, .06, 1.15), (sd * .10, .13, 1.15)], .030, 'leather', LEATHER, .010, 22, .006, S)
    # caftan and greatcoat, on their own swinging bones
    cloth(part, [(1.10, .150, .118, .0), (1.0, .162, .128, .004), (.80, .185, .158, .01), (.55, .212, .19, .015), (.36, .230, .212, .02), (.21, .240, .225, .02)], 'ink', CLOTH, 9, .016, n=36, weight=skirtw, trim='wine', trimk=VELVET, seed=3)
    cloth(part, [(1.125, .160, .130, .006), (1.075, .160, .129, .005), (1.0, .198, .160, .012), (.80, .228, .198, .022), (.60, .246, .228, .034), (.42, .275, .268, .046), (.29, .296, .296, .055)], 'velvet', VELVET, 8, .030, open_=0.62, n=42, weight=skirtw, trim='brassd', lining='wine', seed=8, fit=S)
    band(part, 1.075, .166, .134, .060, 'leatherd', LEATHER, 'hips', .004, 24, .010); v, f = box((0, -.150, 1.075), (.070, .018, .064), bevel=.006); part.add(v, f, 'brass', BRASS, 'hips'); cog(part, (0, -.163, 1.075), (0, 1, 0), .022, .008, 8, 'copper', COPPER, 'hips')
    # lapels edged in brass, two rows of buttons
    for sd in (1, -1):
        for i in range(4): h = S.hit((sd * (.084 + i * .003), -1, 1.41 - i * .070), (0, 1, 0)); disc(part, h[0] - V((0, .001, 0)), h[1], .0125, .009, 'brass', BRASS, 'chest' if i < 3 else 'spine', 12)
    # fur collar: tufts, thick at the back
    rnd = random.Random(5)
    for r_ in range(3):
        for i in range(28):
            a = math.radians(-62 + 304 * i / 27); q = V((math.cos(a) * (.122 + r_ * .030), math.sin(a) * (.096 + r_ * .022) + .012, 1.555 - r_ * .034 - (.05 if math.sin(a) < -.3 else 0))); o = V((math.cos(a), math.sin(a), -.35 - r_ * .3)).normalized()
            lock(part, [q - o * .02, q + o * .026, q + o * .056 + V((0, 0, -.020))], .0245, 'hair' if (i + r_) % 3 else 'leather', 'chest', 5, .8, tip=.25, dark=.6)
    # cuffs of fur
    for sd, n_ in ((1, 'L'), (-1, 'R')): cuff(part, f'fore.{n_}', .47, .535, .066, .076, 'leatherd', HAIR, sd, 12)
    # head: gaunt, parted hair, long beard
    head(part, 'pale', gaunt=1, tris=1900, jaw=.95, nose=1.15, scalp='hair'); eyes(part, frown=.004)
    rnd = random.Random(11)
    for sd in (1, -1):
        for i in range(15):   # hair falls from the parting to the shoulders
            t = i / 14; y0 = -.066 + t * .150; w = .097 + .012 * math.sin(t * 3.1); j = rnd.uniform(-.006, .006); back = max(0, t - .55) * 2.2
            path = [V((sd * .004, y0 * .90, 1.842 - abs(t - .42) * .055)), V((sd * (.050 - back * .012), y0 - .010 + j, 1.826 - abs(t - .4) * .05)), V((sd * (w - back * .046), y0 + .010 + back * .022, 1.742)), V((sd * (w + .013 - back * .050), y0 + .030 + back * .030 + j, 1.640)), V((sd * (w + .018 - back * .052) + j, y0 + .034 + back * .036, 1.545)), V((sd * (w + .030 - back * .050), y0 + .038 + back * .046 + j, 1.462 + rnd.uniform(-.03, .03)))]
            lock(part, path, .0215, 'hair', 'head', 6, .60)
    for i in range(9): x = -.052 + .013 * i; lock(part, [V((x * .2, .055, 1.848)), V((x * .9, .098, 1.80)), V((x * 1.25, .118, 1.70)), V((x * 1.3, .122, 1.58)), V((x * 1.35 + rnd.uniform(-.01, .01), .135, 1.45))], .022, 'hair', 'head', 6, .6)
    def bw(z): t = max(0, min(1, (1.625 - z) / .06)); return t
    for ring_, cnt, ln, yy in ((0, 13, .33, -.010), (1, 11, .30, -.026), (2, 9, .25, -.040)):
        for i in range(cnt):
            u = i / (cnt - 1) * 2 - 1; x = u * (.062 - ring_ * .010); y = -.046 - .046 * (1 - u * u) + yy * .55; z = 1.632 + .030 * u * u - ring_ * .004; L = ln * (1 - .38 * u * u) * rnd.uniform(.9, 1.06)
            pts = [V((x, y, z)), V((x * 1.10, y - .020, z - L * .28)), V((x * .92, y - .030, z - L * .62)), V((x * .55 + rnd.uniform(-.008, .008), y - .026, z - L))]; m0 = len(part.v); lock(part, pts, .0165, 'beard', 'head', 6, .7)
            for q in range(m0, len(part.v)): t = bw(part.v[q].z); part.w[q] = {'head': 1 - t, 'beard': t} if 0 < t < 1 else {'beard' if t else 'head': 1.0}
    for sd in (1, -1): lock(part, [V((sd * .004, -.112, 1.668)), V((sd * .030, -.106, 1.656)), V((sd * .052, -.084, 1.622)), V((sd * .056, -.078, 1.580))], .0105, 'beard', 'head', 6, .8, tip=.2)
    boiler(part); gauntlet(part)
def boiler(part):
    """what you see all game long: a copper boiler, a dial with a needle, two stacks, a tube of violet light"""
    b = 'chest'; y = .235
    v, f = tube([(0, y, 1.10), (0, y, 1.115), (0, y, 1.14), (0, y, 1.50), (0, y, 1.535), (0, y, 1.56)], [.03, .085, .108, .108, .085, .03], 18); part.add(v, f, 'copper', COPPER, b)
    for z in (1.16, 1.27, 1.47): band(part, z, .107, .107, .020, 'brass', BRASS, b, y, 18, .008)
    rivets(part, [(math.cos(a) * .118, y + math.sin(a) * .118, z) for z in (1.16, 1.47) for a in [math.pi * k / 7 for k in range(8)]], .0062, 'brass', BRASS, b)
    disc(part, (0, y + .078, 1.365), (0, 1, 0), .074, .034, 'brass', BRASS, b, 24, .078); disc(part, (0, y + .078 + .030, 1.365), (0, 1, 0), .063, .006, 'cream', GLOW, b, 24)
    for i in range(11):   # the scale, red at the end
        a = math.radians(-130 + 26 * i); d = V((math.sin(a), 0, math.cos(a))); v, f = box((d.x * .052, y + .1160, 1.365 + d.z * .052), (.005, .003, .016), rot=Matrix.Rotation(a, 3, 'Y')); part.add(v, f, 'red' if i > 7 else 'black', CLOTH, b)
    v, f = box((0, y + .1185, 1.365 + .020), (.0075, .004, .062)); part.add(v, f, 'red', CLOTH, 'needle'); disc(part, (0, y + .114, 1.365), (0, 1, 0), .011, .010, 'brassd', BRASS, 'needle', 10)
    for i in range(3): v, f = box((0, y + .105, 1.185 + i * .026), (.092 - i * .008, .014, .010), bevel=.004); part.add(v, f, 'amber', HEAT, b)   # firebox grate
    for sd in (1, -1):   # stacks
        v, f = tube([(sd * .070, y - .01, 1.50), (sd * .088, y, 1.60), (sd * .102, y + .022, 1.74)], [.022, .021, .021], 12); part.add(v, f, 'brassd', BRASS, b); band(part, 1.742, .021, .021, .022, 'brass', BRASS, b, y + .022, 12, .008); 
        for q in range(len(part.v) - 48, len(part.v)): part.v[q].x += sd * .102
        v, f = tube([(sd * .102, y + .022, 1.735), (sd * .102, y + .022, 1.7535)], .0175, 10); part.add(v, f, 'black', HEAT, b)
        v, f = tube([(sd * .125, y - .03, 1.20), (sd * .150, y - .05, 1.30), (sd * .140, y - .07, 1.42), (sd * .10, y - .11, 1.49)], .010, 8); part.add(v, f, 'brass', BRASS, b)   # pipes over the shoulders
        v, f = tube(spline([(sd * .105, y - .10, 1.47), (sd * .116, .075, 1.545), (sd * .120, .01, 1.560), (sd * .124, -.05, 1.525), (sd * .124, -.085, 1.480)], 9), .014, 6, .5); part.add(v, f, 'leather', LEATHER, b)   # straps
    v, f = tube([(.148, y + .012, 1.17), (.148, y + .012, 1.43)], .021, 12); part.add(v, f, 'occult', OCCULT, b)
    for z in (1.165, 1.30, 1.435): disc(part, (.148, y + .012, z - .011), (0, 0, 1), .028, .022, 'brass', BRASS, b, 12)
    v, f = tube([(-.142, y + .010, 1.18), (-.142, y + .010, 1.40)], .026, 12); part.add(v, f, 'steel', STEEL, b); disc(part, (-.142, y + .010, 1.40), (0, 0, 1), .018, .034, 'red', LEATHER, b, 10)
def gauntlet(part):
    """left arm: brass plates and a violet stone in the palm; it is the arm that casts"""
    b = 'fore.L'; cuff(part, b, .33, .47, .074, .066, 'brass', BRASS, 1, 14); cuff(part, b, .30, .335, .079, .078, 'brassd', BRASS, 1, 14)
    for i in range(3): p = onarm(0, .36 + i * .035); v, f = box((p.x + .038, p.y - .030, p.z + .03), (.020, .040, .012)); part.add(v, f, 'copper', COPPER, b)
    p = onarm(0, .405); cog(part, (p.x + .045, p.y, p.z + .035), (.79, 0, .61), .030, .012, 9, 'copper', COPPER, b)
    p = wr + ARMD * .055; v, f = ball(p + V((.026, 0, .020)), (.016, .024, .024), 10, 7); part.add(v, f, 'occult', OCCULT, 'hand.L'); v, f = tube([p + V((.012, 0, .010)), p + V((.022, 0, .018))], [.036, .030], 12); part.add(v, f, 'brass', BRASS, 'hand.L')
