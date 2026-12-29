"""The clockwork court: tin soldiers, a footman with a teapot for a head, a walking stove, and the Countess."""
from folk import *
def key(part, bone, c, d=(0, 1, 0), k=1.0, co='brass'):
    """the wind-up key every automaton carries on its back"""
    c = V(c); d = V(d); v, f = tube([c, c + d * .10 * k], .013 * k, 8); part.add(v, f, 'brassd', BRASS, bone); e = c + d * .115 * k
    for sd in (1, -1):
        pts = [e + V((sd * (.052 + .042 * math.cos(t)) * k, 0, .042 * math.sin(t) * k)) for t in [2 * math.pi * i / 12 for i in range(13)]]; v, f = tube(pts, .010 * k, 6, cap=False); part.add(v, f, co, BRASS, bone)
    v, f = tube([e - V((.012 * k, 0, 0)), e + V((.012 * k, 0, 0))], .018 * k, 8); part.add(v, f, co, BRASS, bone)
def joints(part, c='brass', legs=True, k=1.0):
    for sd, n in ((1, 'L'), (-1, 'R')):
        for t, r, b in ((0, .070, f'arm.{n}'), (.295, .050, f'fore.{n}')): v, f = ball(onarm(0, t, sd), r * k, 10, 7); part.add(v, f, c, BRASS, b)
        if legs: v, f = ball((sd * .105, -.016, .51), .062 * k, 10, 7); part.add(v, f, c, BRASS, f'shin.{n}')
def mask(part, moustache=True, blush=True, iris='amber', c='porcelain'):
    """a painted porcelain face"""
    s = Soft(); s.ell('head', (0, 0, 1.725), (.086, .096, .112)).ell('head', (0, -.045, 1.665), (.056, .055, .058)).cap('head', (0, -.094, 1.735), (0, -.110, 1.700), .009, .012).cap('neck', (0, .0, 1.54), (0, 0, 1.64), .036, .036)
    def paint(q, b):
        if b == 'neck': return ('brassd', BRASS)
        g = max(0, 1 - math.hypot(abs(q.x) - .046, q.z - 1.690) / .024) if blush and q.y < -.05 else 0; a, z = V(col(c)), V(col('rouge')); return tuple(a.lerp(z, min(1, g * 1.5))), PORCELAIN
    n0 = len(part.f); s.into(part, paint, voxel=.0075, tris=1300, smooth=3); S = Skin(part)
    on = lambda x, z, o=.0: S.hit((x, -1, z), (0, 1, 0))[0] - V((0, o, 0))
    for up, h in ((1, .0042), (-1, .0052)): v, f = tube([on(x, 1.6535 + up * h * .55 + (abs(x) / .017) ** 2 * .0035, .0005) for x in (-.017, -.010, -.004, 0, .004, .010, .017)], [.0008, .0030, .0042, .0034 if up > 0 else .0046, .0042, .0030, .0008], 6); part.add(v, f, 'red', PORCELAIN, 'head')   # painted lips, in relief
    for sd in (1, -1):
        v, f = ball((sd * .034, -.088, 1.728), (.0145, .008, .0165), 8, 6); part.add(v, f, 'black', EYE, 'head'); v, f = ball((sd * .034, -.0945, 1.728), (.0075, .005, .0085), 8, 5); part.add(v, f, iris, GLOW, 'head')
        v, f = tube([(sd * .016, -.098, 1.754), (sd * .036, -.094, 1.763), (sd * .055, -.080, 1.754)], [.003, .0045, .002], 5); part.add(v, f, 'black', CLOTH, 'head')
        if moustache: v, f = tube([(sd * .002, -.106, 1.675), (sd * .028, -.103, 1.669), (sd * .052, -.090, 1.680), (sd * .064, -.076, 1.700)], [.007, .0095, .006, .002], 6); part.add(v, f, 'black', HAIR, 'head')
def shako(part, c='navy', h=.17, fur=False, plume='red'):
    v, f = tube([(0, .004, 1.785), (0, .004, 1.80), (0, .006, 1.80 + h * .9), (0, .006, 1.80 + h)], [.098, .101, .108 if not fur else .115, .10], 16); part.add(v, f, c, HAIR if fur else CLOTH, 'head')
    if fur:   # combed downwards, row over row, like thatch
        rnd = random.Random(2)
        for r_ in range(5):
            z = 1.80 + h * (r_ + .55) / 5; R = .099 + .012 * math.sin(math.pi * (r_ + 1) / 6)
            for i in range(17): a = 2 * math.pi * (i + .5 * (r_ % 2)) / 17 + rnd.uniform(-.05, .05); o = V((math.cos(a), math.sin(a), 0)); lock(part, [o * (R - .012) + V((0, .005, z + .024)), o * (R + .010) + V((0, .005, z + .004)), o * (R + .011) + V((0, .005, z - .024)), o * (R + .005) + V((0, .005, z - .052))], .0250, c, 'head', 5, .55, tip=.35, dark=.65)
        for i in range(16): a = 2 * math.pi * i / 16; o = V((math.cos(a), math.sin(a), 0)); lock(part, [V((0, .005, 1.806 + h)), o * .055 + V((0, .005, 1.808 + h)), o * .104 + V((0, .005, 1.788 + h)), o * .112 + V((0, .005, 1.765 + h))], .024, c, 'head', 5, .5, tip=.4, dark=.8)
    else: band(part, 1.795, .100, .100, .022, 'leatherd', LEATHER, 'head', .004, 16, .004); band(part, 1.80 + h - .008, .107, .107, .016, 'brass', BRASS, 'head', .006, 16, .004)
    v, f = box((0, -.108 if not fur else -.128, 1.862), (.060, .012, .060), rot=Matrix.Rotation(math.radians(45), 3, 'Y'), bevel=.003); part.add(v, f, 'brass', BRASS, 'head')
    pts = [(-.085, -.085), (-.045, -.135), (.045, -.135), (.085, -.085), (.05, -.07), (-.05, -.07)]
    v, f = plate(pts, .008, 0, 'z'); part.add([p + V((0, 0, 1.788)) for p in v], f, 'black', EYE, 'head')
    if plume:
        v, f = tube([(0, -.100, 1.80 + h * .8), (0, -.104, 1.80 + h + .02), (0, -.100, 1.80 + h + .07), (0, -.085, 1.80 + h + .13), (0, -.060, 1.80 + h + .16)], [.010, .020, .026, .020, .004], 9); part.add(v, f, plume, HAIR, 'head'); disc(part, (0, -.100, 1.795 + h), (0, 0, 1), .017, .018, 'brass', BRASS, 'head', 10)
        for sd in (1, -1): v, f = tube(spline([(sd * .110, -.005, 1.935), (sd * .088, -.082, 1.892), (sd * .036, -.121, 1.866), (0, -.127, 1.862)], 8), .0052, 5); part.add(v, f, 'white', CLOTH, 'head')   # a plaited cord
def soldier(part, coat='navy', trim='brass', legs='white', long_=False, hold='R'):
    s = Soft(); torso(s, 1.0, wide=1.04); limbs(s, .98, 1.02, True, .92, 1.12)
    def paint(q, b):
        k = b.split('.')[0]
        if k == 'hand': return ('white', CLOTH)
        if k == 'foot' or (k in ('shin', 'thigh') and q.z < .515): return ('black', LEATHER)
        if k in ('thigh', 'shin') or (k == 'hips' and q.z < 1.0): return (legs, CLOTH)
        return (coat, CLOTH)
    body(s, part, paint, voxel=.0125, tris=3000, smooth=3, hold=hold, cuts=(.515,)); S = Skin(part); boots(part, S, .542, 'red' if long_ else 'white')
    for i in range(5):   # frogging
        z = 1.44 - i * .062; w = .085 - i * .008
        for sd in (1, -1): v, f = tube([(0, -.127 - .004 * (i < 3), z), (sd * w * .6, -.123, z + .004), (sd * w, -.103, z + .010)], .0065, 5); part.add(v, f, trim, BRASS, 'chest' if z > 1.28 else 'spine'); v, f = ball((sd * w, -.103, z + .010), .011, 6, 5); part.add(v, f, trim, BRASS, 'chest' if z > 1.28 else 'spine')
    for sd, n in ((1, 'L'), (-1, 'R')):   # epaulettes and cuffs
        p = sh + V((.008, 0, .036)); v, f = tube([V((p.x * sd, p.y, p.z)), V((p.x * sd, p.y, p.z + .018))], [.082, .070], 12); part.add(v, f, trim, BRASS, f'clav.{n}')
        for i in range(9): a = math.pi * (i / 8 - .5); q = V((p.x * sd + sd * math.cos(a) * .078, math.sin(a) * .078, p.z)); v, f = tube([q, q + V((sd * .008, 0, -.050))], [.0085, .006], 5); part.add(v, f, trim, BRASS, f'clav.{n}')
        cuff(part, f'fore.{n}', .46, .53, .054, .058, 'red', CLOTH, sd, 10)
    band(part, 1.085, .150, .117, .046, 'white', LEATHER, 'hips', 0, 18, .008); v, f = box((0, -.130, 1.085), (.052, .014, .050), bevel=.004); part.add(v, f, trim, BRASS, 'hips'); v, f = loft([ring((0, .004, z), r_, r_ * .97, 18) for z, r_ in ((1.500, .076), (1.506, .082), (1.592, .062), (1.600, .062), (1.600, .050))], True, False, False); part.add(v, f, [trim if 54 <= i else 'red' for i in range(len(v))], [BRASS if 54 <= i else CLOTH for i in range(len(v))], 'chest')
    cloth(part, [(1.085, .160, .128, .008), (1.02, .192, .158, .010), (.94, .212, .184, .012), (.84, .228, .202, .014), (.45 if long_ else .74, .262 if long_ else .240, .244 if long_ else .216, .018)], coat, CLOTH, 7, .014, open_=.5, n=26, trim='red', trimk=CLOTH, seed=4)
    key(part, 'chest', (0, .115, 1.34)); 
    for sd in (1, -1):   # crossed belts, front and back, and the plate that holds them
        for y in (-1, 1): strap(part, [(sd * .110, y * .05, 1.490), (sd * .055, y * .12, 1.39), (-sd * .040, y * .12, 1.24), (-sd * .110, y * .09, 1.115)], .032, 'white', LEATHER, .013 if y < 0 else .006, 14, .005, S)
    disc(part, (0, -.146, 1.315), (0, -1, 0), .021, .012, trim, BRASS, 'chest', 14)
    v, f = box((.155, .055, 1.02), (.050, .100, .085), bevel=.010); part.add(v, f, 'black', LEATHER, 'hips'); disc(part, (.180, .055, 1.025), (1, 0, 0), .020, .008, trim, BRASS, 'hips', 12)
def guardia(part): soldier(part); mask(part); shako(part)
def fuciliere(part): soldier(part, 'teal', 'copper', 'ink', True, 'LR'); mask(part, False); shako(part, (.105, .090, .080), .20, True, None); v, f = box((0, .15, 1.15), (.20, .07, .12), bevel=.012); part.add(v, f, 'leatherd', LEATHER, 'spine')
def valletto(part):
    s = Soft(); torso(s, .90); limbs(s, .84, 1.0, True, .86, 1.0)
    def paint(q, b):
        k = b.split('.')[0]
        if k == 'hand': return ('white', CLOTH)
        if k == 'foot': return ('black', EYE)
        return ('ink', CLOTH)
    body(s, part, paint, voxel=.0125, tris=2900, smooth=3, hold='LR'); S = Skin(part)
    drape(part, [(1.525, -.022, .022), (1.46, -.056, .056), (1.36, -.062, .062), (1.22, -.034, .034)], 'white', CLOTH, .005, 9, 4); drape(part, [(1.285, -.056, .056), (1.20, -.060, .060), (1.10, -.052, .052), (1.055, -.012, .012)], 'wine', VELVET, .009, 9, 4, 'brassd')
    for sd in (1, -1): strap(part, [(sd * .040, -.06, 1.520), (sd * .070, -.10, 1.45), (sd * .078, -.11, 1.36), (sd * .054, -.11, 1.20), (sd * .050, -.10, 1.10)], .030, 'black', VELVET, .010, 16, .004, S)   # silk lapels
    cloth(part, [(1.09, .142, .114, .004), (1.02, .172, .142, .016), (.94, .178, .158, .026), (.70, .168, .175, .05), (.46, .140, .185, .07)], 'ink', CLOTH, 5, .010, open_=1.15, n=24, lining='wine', seed=2)
    v, f = loft([ring((0, .004, z), r_, r_, 18) for z, r_ in ((1.515, .062), (1.520, .068), (1.572, .062), (1.572, .052))], True, False, False); part.add(v, f, 'white', CLOTH, 'neck'); y = -.076
    for sd in (1, -1): v, f = tube([(0, y, 1.535), (sd * .020, y - .006, 1.538), (sd * .048, y + .002, 1.542), (sd * .056, y + .006, 1.540)], [.007, .013, .025, .021], 7, .45); part.add(v, f, 'velvet', VELVET, 'neck')
    v, f = ball((0, y - .004, 1.535), (.011, .009, .012), 8, 6); part.add(v, f, 'velvet', VELVET, 'neck')
    for i in range(3): h = S.hit((0, -1, 1.44 - i * .055), (0, 1, 0)); disc(part, h[0] - V((0, .003, 0)), h[1], .0085, .008, 'brass', BRASS, 'chest', 10)
    v, f = tube([(0, 0, 1.54), (0, 0, 1.63)], .034, 12); part.add(v, f, 'brassd', BRASS, 'neck')
    # the head: a porcelain teapot, spout to its left, steam from under the lid
    prof = [(1.615, .055), (1.628, .078), (1.655, .110), (1.700, .134), (1.745, .134), (1.785, .108), (1.803, .080)]; v, f = loft([ring((0, 0, z), r, r, 20) for z, r in prof]); C = [('navy' if 1.69 < p.z < 1.712 or 1.752 < p.z < 1.764 else 'porcelain') for p in v]; part.add(v, f, C, PORCELAIN, 'head')
    v, f = loft([ring((0, 0, z), r, r, 16) for z, r in ((1.806, .080), (1.818, .078), (1.838, .050), (1.848, .016), (1.860, .014), (1.872, .022), (1.886, .016))]); part.add(v, f, 'porcelain', PORCELAIN, 'jaw' if False else 'head'); band(part, 1.806, .080, .080, .010, 'brass', BRASS, 'head', 0, 18, .004)
    v, f = tube([(.110, -.02, 1.680), (.170, -.03, 1.700), (.200, -.034, 1.755), (.238, -.038, 1.790)], [.034, .025, .017, .015], 10); part.add(v, f, 'porcelain', PORCELAIN, 'head'); band(part, 1.79, .015, .015, .012, 'brass', BRASS, 'head', -.038, 10, .004)
    for q in range(len(part.v) - 40, len(part.v)): part.v[q].x += .238
    v, f = tube([(-.120, 0, 1.775), (-.185, 0, 1.785), (-.205, 0, 1.735), (-.180, 0, 1.685), (-.118, 0, 1.675)], .012, 8); part.add(v, f, 'brass', BRASS, 'head')
    for sd in (1, -1): v, f = ball((sd * .042, -.122, 1.735), (.018, .012, .021), 10, 7); part.add(v, f, 'black', EYE, 'head'); v, f = ball((sd * .042, -.132, 1.735), (.009, .006, .011), 8, 6); part.add(v, f, 'amber', GLOW, 'head'); v, f = tube([(sd * .010, -.137, 1.690), (sd * .032, -.133, 1.684), (sd * .056, -.120, 1.696)], [.004, .006, .002], 5); part.add(v, f, 'black', HAIR, 'head')
    key(part, 'chest', (0, .095, 1.34), k=.85)
def corazziere(part):
    """a stove that was promoted: iron belly with a fire door, small head, big arms"""
    s = Soft(); limbs(s, 1.45, 1.05, True, 1.28, 1.5); s.ell('hips', (0, 0, 1.00), (.20, .16, .12))
    body(s, part, lambda q, b: ('wine', CLOTH) if b.split('.')[0] == 'hips' or (b.split('.')[0] in ('thigh', 'shin') and q.z > .53) else ('gun', STEEL), voxel=.0125, tris=3400, smooth=3, hold='LR', cuts=(.53,)); S = Skin(part); boots(part, S, .555, 'brass', BRASS, .055, .010); joints(part, 'brassd', False, 1.42)
    for sd, n in ((1, 'L'), (-1, 'R')): disc(part, S.hit((sd * .106, -1, .50), (0, 1, 0))[0] + V((0, .012, 0)), (0, -1, .12), .058, .040, 'brassd', BRASS, f'shin.{n}', 14); cuff(part, f'fore.{n}', .43, .50, .066, .078, 'brassd', BRASS, sd, 14)
    prof = [(1.06, .16), (1.09, .235), (1.18, .285), (1.32, .300), (1.44, .275), (1.52, .200), (1.555, .10)]; v, f = loft([ring((0, .01, z), r * 1.05, r * .92, 24) for z, r in prof]); part.add(v, f, 'iron', STEEL, 'chest')
    for z, r in ((1.12, .258), (1.44, .278)): band(part, z, r * 1.05, r * .92, .034, 'brass', BRASS, 'chest', .01, 24, .012)
    rivets(part, [(math.cos(a) * r * 1.10, .01 + math.sin(a) * r * .97, z) for z, r in ((1.12, .262), (1.44, .282)) for a in [2 * math.pi * i / 16 for i in range(16)]], .013, 'brass', BRASS, 'chest')
    disc(part, (0, -.255, 1.28), (0, -1, 0), .125, .035, 'brassd', BRASS, 'chest', 20); disc(part, (0, -.285, 1.28), (0, -1, 0), .100, .010, 'amber', HEAT, 'chest', 18)
    for i in range(5): v, f = box((-.064 + i * .032, -.300, 1.28), (.012, .016, .19 - abs(i - 2) * .03), bevel=.004); part.add(v, f, 'iron', STEEL, 'chest')
    for sd, n in ((1, 'L'), (-1, 'R')):
        for i in range(3): p = onarm(0, -.01 + i * .055, sd); v, f = ball(p + V((sd * .012, 0, .02)), (.125 - i * .018, .125 - i * .018, .085), 14, 7); part.add(v, f, 'gun' if i % 2 else 'steel', STEEL, f'arm.{n}' if i else f'clav.{n}')
        v, f = tube([(sd * .13, .17, 1.42), (sd * .16, .22, 1.56), (sd * .16, .24, 1.80)], [.045, .042, .042], 12); part.add(v, f, 'iron', STEEL, 'chest'); v, f = tube([(sd * .16, .24, 1.78), (sd * .16, .24, 1.82)], [.055, .055], 12); part.add(v, f, 'brass', BRASS, 'chest'); v, f = tube([(sd * .16, .24, 1.815), (sd * .16, .24, 1.823)], .040, 10); part.add(v, f, 'amber', HEAT, 'chest')
    s2 = Soft(); s2.ell('head', (0, -.02, 1.66), (.092, .100, .105)); s2.into(part, lambda q, b: ('steel', STEEL), voxel=.014, tris=500, smooth=2); v, f = box((0, -.112, 1.672), (.130, .030, .022), bevel=.006); part.add(v, f, 'amber', GLOW, 'head')
    for i in range(7): v, f = box((0, -.12 + i * .008, 1.60 + i * .001), (.012, .02, .05)); 
    v, f = tube(spline([(0, -.07, 1.73), (0, -.04, 1.86), (0, .08, 1.91), (0, .19, 1.80), (0, .21, 1.72)], 12), [.016, .028, .040, .050, .056, .058, .057, .053, .046, .036, .022, .006], 8, .38); part.add(v, f, 'red', HAIR, 'head'); key(part, 'chest', (0, .27, 1.30), k=1.7)
    # on the left arm, the door of a bigger stove
    c = onarm(0, .44) + V((.085, -.03, .02)); d = V((.72, -.55, .10)).normalized(); disc(part, c, d, .33, .045, 'gun', STEEL, 'fore.L', 28); disc(part, c + d * .030, d, .27, .030, 'iron', STEEL, 'fore.L', 28); cog(part, c + d * .075, d, .17, .030, 12, 'brass', BRASS, 'fore.L', .55); disc(part, c + d * .05, d, .070, .07, 'copper', COPPER, 'fore.L', 16)
    sv, u, _ = frame(d); rivets(part, [c + d * .046 + (sv * math.cos(t) + u * math.sin(t)) * .30 for t in [2 * math.pi * i / 14 for i in range(14)]], .016, 'brass', BRASS, 'fore.L')
def contessa(part):
    """a music-box dancer taller than her guests; she stands on one point and never quite looks at you"""
    s = Soft(); s.ell('hips', (0, .01, 1.0), (.108, .088, .10)).cap('spine', (0, 0, 1.06), (0, 0, 1.24), .070, .082, (1, .85, 1)).ell('chest', (0, 0, 1.36), (.115, .088, .125)).ell('chest', (.050, -.070, 1.365), (.046, .040, .046)).ell('chest', (-.050, -.070, 1.365), (.046, .040, .046)).cap('neck', (0, .0, 1.46), (0, -.005, 1.62), .034, .030)
    s.cap('clav.L', (.05, 0, 1.465), sh + V((-.03, 0, -.015)), .036, .042); s.cap('arm.L', sh + ARMD * .0, el, .038, .029); s.cap('fore.L', el, wr, .029, .022); hand(s, .78); s.cap('thigh.L', (.080, 0, .93), (.100, -.01, .53), .072, .044); s.cap('shin.L', (.105, -.012, .51), (.108, .018, .11), .042, .026); s.ell('shin.L', (.108, .024, .39), (.040, .044, .09)); s.cap('foot.L', (.108, .025, .08), (.112, -.07, .030), .028, .020).ell('foot.L', (.112, -.10, .022), (.020, .030, .018)); s.mirror()
    def paint(q, b):
        k = b.split('.')[0]
        if k in ('foot',) or (k == 'shin' and q.z < .16): return ('rose', EYE)
        if k in ('spine', 'chest') and q.z < 1.395: return ('rose', VELVET)
        return ('porcelain', PORCELAIN)
    body(s, part, paint, voxel=.0100, tris=4600, smooth=3, hold='', k=0, cuts=(.16, 1.395)); joints(part, 'brass', True, .62)
    # corset ribs, tutu of three rings of petals edged in brass
    for i in range(7): x = -.066 + i * .022; v, f = tube([(x * 1.35, -.085 - .02 * (1 - abs(i - 3) / 3), 1.385), (x, -.074, 1.26), (x * 1.15, -.086, 1.12)], .0042, 5); part.add(v, f, 'gold', BRASS, 'spine')
    for lay, (z, r, tip, c, n) in enumerate(((1.075, .50, -.10, 'pink', 18), (1.055, .43, -.17, 'rose', 16), (1.035, .34, -.23, 'cream', 14))):
        for i in range(n):
            a = 2 * math.pi * (i + lay * .5) / n; o = V((math.cos(a), math.sin(a), 0)); t = V((-o.y, o.x, 0)); w = r * math.pi / n * 1.35; cols = []; pts = []
            for q, (u, ww, zz) in enumerate(((.10, .30, 0), (.45, .75, .030), (.80, 1.0, .010), (.95, .80, tip * .55), (1.0, .42, tip))):
                for e in (-1, 0, 1): pts.append(o * r * u + t * w * ww * e + V((0, 0, z + zz + (.022 if e == 0 else 0)))); cols.append('gold' if q == 4 else tuple(x * (.60 + .4 * u) for x in col(c)))
            f = [(q * 3 + e, q * 3 + e + 1, q * 3 + e + 4, q * 3 + e + 3) for q in range(4) for e in range(2)]; f = f + [tuple(reversed(g)) for g in f]; m = len(pts); f = f[:8] + [tuple(i_ + m for i_ in g) for g in f[8:]]; part.add(pts + [p - V((0, 0, .006)) for p in pts], f, cols * 2, CLOTH, 'hips')
    mask(part, False); m0 = len(part.v)
    for sd in (1, -1): v, f = ball((sd * .055, .02, 1.80), (.062, .080, .052), 12, 8); part.add(v, f, 'hair', HAIR, 'head')
    v, f = ball((0, .035, 1.775), (.096, .080, .090), 14, 9); part.add(v, f, 'hair', HAIR, 'head'); v, f = ball((0, .075, 1.880), (.058, .058, .052), 12, 8); part.add(v, f, 'hair', HAIR, 'head')
    for i in range(9): a = math.radians(-160 + 140 * i / 8); o = V((math.cos(a), math.sin(a), 0)); h = .055 + .045 * math.sin(math.pi * i / 8); b0 = o * .092 + V((0, .02, 1.815)); v, f = tube([b0, b0 + V((o.x * .012, o.y * .012, h))], [.008, .002], 5); part.add(v, f, 'gold', BRASS, 'head'); v, f = ball(b0 + V((o.x * .013, o.y * .013, h)), .009, 6, 5); part.add(v, f, 'occult' if i == 4 else 'porcelain', OCCULT if i == 4 else EYE, 'head')
    band(part, 1.52, .037, .037, .020, 'gold', BRASS, 'neck', 0, 12, .005); v, f = ball((0, -.045, 1.505), .013, 8, 6); part.add(v, f, 'occult', OCCULT, 'chest'); key(part, 'chest', (0, .085, 1.32), k=2.0, co='gold')
    disc(part, (0, .078, 1.32), (0, 1, 0), .055, .018, 'brass', BRASS, 'chest', 16)
