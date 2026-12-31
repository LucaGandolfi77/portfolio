"""The rest of the court: a veiled lady who shields the others, a harbour diver, the Minister of punctuality, the mechanical tsar; and three faces seen only when they speak."""
from tin import *
def velata(part):
    s = Soft(); torso(s, .84, fem=True); limbs(s, .74, 1.0, True, .9, .9)
    body(s, part, lambda q, b: ('ink', CLOTH) if b.split('.')[0] != 'hand' else ('porcelain', PORCELAIN), voxel=.0125, tris=2700, smooth=3, hold='')
    cloth(part, [(1.09, .128, .104, 0), (1.00, .158, .134, .004), (.80, .215, .200, .01), (.45, .30, .295, .02), (.10, .385, .385, .03), (.03, .395, .395, .03)], 'wine', VELVET, 11, .030, n=44, weight=lambda p: legw(p, .98, .30, .55), trim='occult', trimk=OCCULT, seed=5)
    cloth(part, [(1.56, .075, .070, 0), (1.44, .235, .150, 0), (1.25, .285, .200, .01), (1.08, .300, .230, .02)], 'ink', VELVET, 9, .018, open_=.34, n=36, weight=lambda p: {'chest': 1.0}, trim='brassd', seed=9)
    mask(part, False, True, 'occult'); band(part, 1.60, .046, .046, .09, 'brass', BRASS, 'neck', .003, 14, .006)
    # a tall comb and the veil that falls from it, open in front
    v, f = ball((0, .035, 1.79), (.098, .092, .085), 14, 9); part.add(v, f, 'ebony', HAIR, 'head')
    for i in range(7): a = math.radians(-60 + 20 * i); d = V((math.sin(a), 0, math.cos(a))); b0 = V((0, .05, 1.80)) + d * .08; v, f = tube([b0, b0 + d * (.17 - abs(i - 3) * .016)], [.011, .005], 6); part.add(v, f, 'brass', BRASS, 'head'); v, f = ball(b0 + d * (.18 - abs(i - 3) * .016), .013, 8, 6); part.add(v, f, 'occult', OCCULT, 'head')
    cloth(part, [(1.965, .085, .030, .05), (1.86, .125, .10, .03), (1.70, .150, .130, .03), (1.45, .225, .185, .04), (1.10, .285, .25, .06), (.72, .32, .29, .09)], 'ebony', CLOTH, 8, .020, open_=.95, n=30, weight=lambda p: {'head': 1.0} if p.z > 1.62 else {'chest': 1.0}, trim='occult', trimk=OCCULT, seed=3); key(part, 'chest', (0, .13, 1.34), k=.9)
def palombaro(part):
    """a harbour diver who forgot to come up: canvas, lead boots, a copper bowl with a light in it"""
    s = Soft(); torso(s, 1.22, .35, wide=1.12); s.cap('spine', (0, 0, 1.02), (0, 0, 1.32), .185, .195, (1, .84, 1)); limbs(s, 1.32, 1.2, True, 1.22, 1.55)
    body(s, part, lambda q, b: ('iron', STEEL) if b.split('.')[0] == 'foot' else ('leatherd', LEATHER) if b.split('.')[0] == 'hand' else (tuple(c * (.85 + .15 * math.sin(q.z * 60)) for c in (.30, .24, .13)), CLOTH), voxel=.0125, tris=4200, smooth=3, k=1.3); S = Skin(part)
    for z, rx, ry, b in ((1.09, .205, .172, 'hips'), (1.19, .212, .190, 'spine')): band(part, z, rx, ry, .046, 'leatherd', LEATHER, b, -.015, 22, .014); v, f = box((0, -.015 - ry - .012, z), (.07, .02, .06), bevel=.006); part.add(v, f, 'brass', BRASS, b)
    for sd, n in ((1, 'L'), (-1, 'R')):   # lead soles, brass toecaps, knee plates
        v, f = box((sd * .110, -.045, .030), (.155, .32, .060), bevel=.018); part.add(v, f, 'iron', STEEL, f'foot.{n}'); v, f = ball((sd * .112, -.150, .075), (.075, .070, .055), 12, 8); part.add(v, f, 'brass', BRASS, f'foot.{n}'); disc(part, S.hit((sd * .106, -1, .515), (0, 1, 0))[0] + V((0, .014, 0)), (0, -1, 0), .062, .034, 'copper', COPPER, f'shin.{n}', 14); v, f = tube([(sd * .108, .01, .15), (sd * .108, .01, .19)], [.085, .080], 14); part.add(v, f, 'brass', BRASS, f'shin.{n}'); cuff(part, f'fore.{n}', .45, .52, .075, .080, 'brass', BRASS, sd, 14)
    v, f = loft([ring((0, .0, z), rx, ry, 22) for z, rx, ry in ((1.36, .245, .185), (1.42, .240, .180), (1.52, .165, .150), (1.57, .125, .125))]); part.add(v, f, 'copper', COPPER, 'chest'); rivets(part, [(math.cos(a) * .238, math.sin(a) * .180, 1.415) for a in [2 * math.pi * i / 12 for i in range(12)]], .014, 'brass', BRASS, 'chest')
    v, f = ball((0, -.01, 1.72), (.172, .172, .180), 20, 14); part.add(v, f, 'copper', COPPER, 'head'); band(part, 1.575, .130, .130, .035, 'brass', BRASS, 'chest', 0, 20, .010)
    for d, r in (((0, -1, 0), .088), ((1, -.15, .05), .060), ((-1, -.15, .05), .060), ((0, -.5, 1), .048)):
        d = V(d).normalized(); c = V((0, -.01, 1.72)) + d * .160; disc(part, c, d, r, .030, 'brass', BRASS, 'head', 18); disc(part, c + d * .024, d, r * .78, .010, 'tesla', GLOW, 'head', 16)
        sv, u, _ = frame(d)
        if r > .05: [part.add(*tube([c + d * .036 + a * r * .8, c + d * .046, c + d * .036 - a * r * .8], .006, 5), 'brass', BRASS, 'head') for a in (sv, u)]
    v, f = tube([(.10, .13, 1.76), (.13, .25, 1.72), (.08, .30, 1.45), (0, .24, 1.30)], .024, 8); part.add(v, f, 'leatherd', LEATHER, 'chest')
    for sd in (1, -1): v, f = tube([(sd * .085, .215, 1.12), (sd * .085, .215, 1.15), (sd * .085, .215, 1.42), (sd * .085, .215, 1.46)], [.05, .075, .075, .03], 14); part.add(v, f, 'gun', STEEL, 'chest'); band(part, 1.30, .075, .075, .03, 'brass', BRASS, 'chest', .215, 14, .006); [part.v.__setitem__(q, part.v[q] + V((sd * .085, 0, 0))) for q in range(len(part.v) - 56, len(part.v))]
    v, f = box((0, -.185, 1.24), (.12, .05, .13), bevel=.015); part.add(v, f, 'gun', STEEL, 'chest'); key(part, 'chest', (0, .27, 1.34), k=1.2)
def dome(part, c, r, h, co, k, bone, n=20):
    v, f = loft([ring((c[0], c[1], c[2] + z * h), r * w, r * w, n) for z, w in ((0, 1.0), (.10, .93), (.30, .80), (.62, .66), (.82, .50), (.95, .26), (1.0, .06))]); part.add(v, f, co, k, bone)
def ministro(part):
    """a tall thin man with a clock for a face and a bell for a coat"""
    s = Soft(); torso(s, .84); limbs(s, .72, 1.0, True, .8, .95); body(s, part, lambda q, b: ('white', CLOTH) if b.split('.')[0] == 'hand' else ('black', EYE) if b.split('.')[0] == 'foot' else ('ink', CLOTH), voxel=.0125, tris=2800, smooth=3, hold='')
    prof = [(.52, .455), (.55, .47), (.60, .435), (.75, .345), (.95, .285), (1.12, .255), (1.24, .205), (1.30, .135)]; m = 26; w = lambda p: legw(p, 1.0, .45, .35)
    v, f = loft([ring((0, .01, z), r, r * .90, m) for z, r in prof], True, False, False); part.add(v, f, ['gold' if p.z < .58 or 1.11 < p.z < 1.13 else 'brassd' for p in v], BRASS, [w(p) for p in v]); v2 = [V((p.x * .96, (p.y - .01) * .96 + .01, p.z)) for p in v]; part.add(v2, [tuple(reversed(q)) for q in f], (.05, .03, .02), BRASS, [w(p) for p in v2])
    for z, r in ((.66, .400), (.98, .286)): band(part, z, r, r * .90, .026, 'gold', BRASS, 'hips', .01, 26, .012)
    for i in range(12): a = math.pi * 2 * i / 12; v, f = box((math.cos(a) * .315, .01 + math.sin(a) * .284, .83), (.022, .022, .07), rot=Matrix.Rotation(a, 3, 'Z'), bevel=.004); part.add(v, f, 'gold', BRASS, 'hips')
    cloth(part, [(1.56, .072, .070, 0), (1.47, .215, .135, 0), (1.36, .225, .165, 0), (1.27, .215, .175, 0)], 'ink', VELVET, 6, .010, open_=.25, n=30, weight=lambda p: {'chest': 1.0}, trim='gold', seed=2)
    for sd, n in ((1, 'L'), (-1, 'R')): cuff(part, f'fore.{n}', .44, .53, .050, .062, 'white', CLOTH, sd); dome(part, (sd * .205, 0, 1.485), .085, .07, 'gold', BRASS, f'clav.{n}', 14)
    # the head: a clock with moving eyebrows for hands
    c = V((0, -.015, 1.76)); disc(part, c + V((0, .07, 0)), (0, -1, 0), .185, .13, 'brass', BRASS, 'head', 30); disc(part, c + V((0, -.052, 0)), (0, -1, 0), .160, .012, (.95, .86, .66), PORCELAIN, 'head', 30); band(part, 1.555, .05, .05, .07, 'brassd', BRASS, 'neck', 0, 14, .008)
    for i in range(12): a = 2 * math.pi * i / 12; d = V((math.sin(a), 0, math.cos(a))); v, f = box(c + d * .138 + V((0, -.068, 0)), (.010, .006, .026 if i % 3 else .040), rot=Matrix.Rotation(a, 3, 'Y')); part.add(v, f, 'black', CLOTH, 'head')
    for sd in (1, -1): v, f = tube([c + V((sd * .012, -.075, .030)), c + V((sd * .105, -.075, .062 + sd * .012))], [.011, .003], 6); part.add(v, f, 'black', CLOTH, 'head'); v, f = ball(c + V((sd * .055, -.068, .012)), (.019, .010, .019), 10, 7); part.add(v, f, 'black', EYE, 'head'); v, f = ball(c + V((sd * .055, -.077, .012)), (.009, .006, .009), 8, 6); part.add(v, f, 'occult', OCCULT, 'head'); v, f = tube([c + V((sd * .004, -.078, -.052)), c + V((sd * .045, -.076, -.064)), c + V((sd * .095, -.070, -.040)), c + V((sd * .125, -.062, -.005))], [.009, .016, .009, .002], 6); part.add(v, f, 'grey', HAIR, 'head')
    dome(part, (0, .0, 1.925), .115, .15, 'gold', BRASS, 'head'); v, f = tube([(0, 0, 2.07), (0, 0, 2.12)], [.012, .010], 8); part.add(v, f, 'brass', BRASS, 'head'); v, f = ball((0, 0, 2.14), .022, 8, 6); part.add(v, f, 'occult', OCCULT, 'head')
    key(part, 'chest', (0, .14, 1.38), k=1.5, co='gold')
def maesta(part):
    """the tsar who does not stop: a throne that learned to walk, porcelain face, crown of gauges, a furnace where the heart was"""
    s = Soft(); limbs(s, 1.35, 1.12, True, 1.25, 1.45); s.ell('hips', (0, 0, 1.0), (.20, .16, .13)); s.cap('spine', (0, 0, 1.05), (0, 0, 1.28), .16, .19)
    body(s, part, lambda q, b: ('white', CLOTH) if b.split('.')[0] in ('thigh', 'shin') and q.z > .53 else ('black', EYE) if b.split('.')[0] in ('shin', 'foot', 'thigh') else ('gold', BRASS) if b.split('.')[0] == 'hand' else ('white', CLOTH), voxel=.0125, tris=4000, smooth=3, hold='', cuts=(.53,)); boots(part, Skin(part), .555, 'gold', BRASS, .050, .022); joints(part, 'gold', False, 1.3)
    v, f = loft([ring((0, .0, z), r * 1.12, r * .88, 26) for z, r in ((1.12, .15), (1.16, .215), (1.28, .262), (1.42, .268), (1.52, .215), (1.57, .12))]); part.add(v, f, 'white', PORCELAIN, 'chest')
    for z, r in ((1.17, .222), (1.50, .238)): band(part, z, r * 1.12, r * .88, .030, 'gold', BRASS, 'chest', 0, 26, .010)
    disc(part, (0, -.215, 1.345), (0, -1, 0), .112, .040, 'gold', BRASS, 'chest', 24); disc(part, (0, -.250, 1.345), (0, -1, 0), .090, .010, 'occult', HEAT, 'chest', 20)
    for i in range(6): a = math.pi * i / 6; v, f = tube([V((math.cos(a) * .095, -.268, 1.345 + math.sin(a) * .095)), V((-math.cos(a) * .095, -.268, 1.345 - math.sin(a) * .095))], .007, 5); part.add(v, f, 'gold', BRASS, 'chest')
    # sash of office, row of medals nobody remembers giving
    v, f = tube([(.20, -.10, 1.535), (.10, -.232, 1.44), (-.12, -.222, 1.24), (-.20, -.12, 1.12)], .030, 6, .35); part.add(v, f, 'red', VELVET, 'chest')
    for i in range(4): c = V((-.175 + i * .036, -.200 - i * .012, 1.462)); disc(part, c, (0, -1, 0), .017, .010, 'gold' if i % 2 else 'copper', BRASS, 'chest', 10)
    for sd, n in ((1, 'L'), (-1, 'R')):
        p = V((sd * .225, 0, 1.545)); v, f = tube([p, p + V((0, 0, .02))], [.125, .100], 16); part.add(v, f, 'gold', BRASS, f'clav.{n}')
        for i in range(14): a = math.pi * (i / 13 - .5); q = p + V((sd * math.cos(a) * .118, math.sin(a) * .118, 0)); v, f = tube([q, q + V((sd * .010, 0, -.080))], [.011, .008], 5); part.add(v, f, 'gold', BRASS, f'clav.{n}')
        v, f = tube([(sd * .115, .20, 1.40), (sd * .15, .27, 1.62), (sd * .21, .30, 1.98)], [.058, .050, .050], 14); part.add(v, f, 'gold', BRASS, 'chest'); v, f = tube([(sd * .21, .30, 1.95), (sd * .213, .301, 2.0)], [.070, .070], 14); part.add(v, f, 'copper', COPPER, 'chest'); v, f = tube([(sd * .213, .301, 1.998), (sd * .213, .301, 2.006)], .048, 12); part.add(v, f, 'occult', HEAT, 'chest'); cuff(part, f'fore.{n}', .42, .53, .076, .092, 'red', VELVET, sd, 14)
    # ermine and mantle
    cloth(part, [(1.58, .13, .11, .02), (1.50, .30, .20, .03), (1.30, .36, .28, .06), (.85, .44, .38, .14), (.35, .54, .50, .24), (.06, .60, .58, .32)], 'velvet', VELVET, 8, .035, open_=1.12, n=40, weight=lambda p: {'chest': 1.0} if p.z > 1.2 else {'hips': 1.0}, trim='gold', lining='wine', seed=6)
    rnd = random.Random(4)
    for r_ in range(3):
        for i in range(30): a = math.radians(-50 + 280 * i / 29); q = V((math.cos(a) * (.150 + r_ * .058), math.sin(a) * (.115 + r_ * .040) + .02, 1.615 - r_ * .035)); o = V((math.cos(a), math.sin(a), -.35 - r_ * .2)).normalized(); lock(part, [q - o * .02, q + o * .035, q + o * .075 + V((0, 0, -.020))], .030, 'ink' if (i + r_ * 2) % 7 == 0 else 'white', 'chest', 5, .8, tip=.25, dark=.75)
    mask(part, True, True, 'occult')
    for sd in (1, -1): v, f = tube([(sd * .075, -.035, 1.70), (sd * .070, -.075, 1.645), (sd * .030, -.090, 1.605)], [.014, .022, .016], 7); part.add(v, f, 'black', HAIR, 'head')
    v, f = ball((0, .025, 1.795), (.098, .100, .070), 14, 9); part.add(v, f, 'black', HAIR, 'head'); band(part, 1.835, .106, .110, .050, 'gold', BRASS, 'head', .012, 24, .010)
    for i in range(8):
        a = 2 * math.pi * i / 8 - math.pi / 2; d = V((math.cos(a) * .115, .012 + math.sin(a) * .118, 0)); v, f = tube([d + V((0, 0, 1.85)), d * 1.10 + V((0, 0, 1.94)), d * .70 + V((0, 0, 2.03)), V((0, .012, 2.05))], [.013, .011, .010, .010], 6); part.add(v, f, 'gold', BRASS, 'head'); o = V((math.cos(a), math.sin(a), 0)); disc(part, d + V((0, 0, 1.905)), o, .026, .014, 'gold', BRASS, 'head', 12); disc(part, d + o * .014 + V((0, 0, 1.905)), o, .019, .004, 'cream' if i else 'occult', GLOW if i else OCCULT, 'head', 10)
    v, f = ball((0, .012, 2.085), .036, 12, 8); part.add(v, f, 'occult', OCCULT, 'head'); key(part, 'chest', (0, .27, 1.30), k=2.6, co='gold')
# ------------------------------------------------------------------ faces for the dialogues
def dunja(part):
    s = Soft(); torso(s, .92, fem=True); limbs(s, .96, 1.15); body(s, part, lambda q, b: ('skin', SKIN) if b.split('.')[0] in ('hand', 'neck') else ((.17, .21, .20), CLOTH), voxel=.012, tris=5200, smooth=4, hold='', fine=720); S = Skin(part); drape(part, [(1.40, -.075, .075), (1.30, -.095, .095), (1.16, -.100, .100), (1.02, -.105, .105)], 'leather', LEATHER, .007, 13, 5, 'leatherd', LEATHER)
    head(part, 'pale', fem=True, tris=2400, scalp='rust' if 'rust' in PAL else (.26, .085, .03)); eyes(part, 'copper', False, brow=(.20, .07, .03), frown=.003)
    rnd = random.Random(3); H = (.30, .10, .035)
    for sd in (1, -1):
        for i in range(13): t = i / 12; y0 = -.070 + t * .16; w = .092; lock(part, [V((sd * .003, y0, 1.846 - abs(t - .4) * .05)), V((sd * .055, y0 + .004, 1.832 - abs(t - .4) * .05)), V((sd * w, y0 + .020, 1.765)), V((sd * (.075 - t * .02), .085, 1.70)), V((sd * .02, .125, 1.665))], .019, H, 'head', 6, .6)
        v, f = tube([(sd * .010, .13, 1.67), (sd * .07, .15, 1.60), (sd * .13, .05, 1.50), (sd * .13, -.10, 1.40), (sd * .12, -.12, 1.28)], [.03, .034, .032, .028, .010], 9); part.add(v, f, [tuple(x * (.7 + .4 * ((i // 9) % 2)) for x in H) for i in range(len(v))], HAIR, 'chest')
        disc(part, (sd * .046, -.088, 1.815), (sd * .12, -.9, .38), .036, .030, 'brass', BRASS, 'head', 18); disc(part, (sd * .049, -.115, 1.826), (sd * .12, -.9, .38), .028, .006, 'tesla', GLASS, 'head', 16); strap(part, [(sd * .100, -.04, 1.500), (sd * .092, -.10, 1.44), (sd * .078, -.11, 1.385)], .026, 'leatherd', LEATHER, .009, 12, .005, S)
    v, f = tube([(.09, -.05, 1.80), (.105, .03, 1.80), (0, .118, 1.79), (-.105, .03, 1.80), (-.09, -.05, 1.80)], .010, 6, 1.6); part.add(v, f, 'leatherd', LEATHER, 'head'); v, f = tube([(.052, -.095, 1.655), (.10, -.14, 1.665)], .006, 6); 
    for i in range(3): v, f = ball((.055 - i * .02, -.098 - i * .004, 1.69 - i * .012), .010 - i * .002, 6, 5); part.add(v, f, (.10, .06, .05), CLOTH, 'head') if i == 0 else None
    band(part, 1.515, .062, .060, .05, 'red', CLOTH, 'neck', 0, 16, .012)
def comitato(part):
    """whoever speaks for the committee: evening dress, no particular face"""
    valletto_body(part); mask(part, False, False, 'amber', 'white'); v, f = tube([(0, .01, 1.80), (0, .01, 1.805), (0, .01, 1.815)], [.165, .170, .160], 26); part.add(v, f, 'black', VELVET, 'head'); v, f = tube([(0, .01, 1.81), (0, .012, 1.82), (0, .012, 2.03), (0, .012, 2.045)], [.105, .104, .112, .108], 24); part.add(v, f, 'black', VELVET, 'head'); band(part, 1.845, .106, .106, .035, 'wine', VELVET, 'head', .012, 22, .003); disc(part, (.034, -.098, 1.728), (0, -1, 0), .026, .006, 'gold', BRASS, 'head', 16)
def valletto_body(part):
    s = Soft(); torso(s, 1.0); limbs(s, .96, 1.05); body(s, part, lambda q, b: ('white', CLOTH) if (b.split('.')[0] == 'hand' or (b.split('.')[0] in ('chest', 'spine') and q.y < -.03 and False)) else ('ink', CLOTH), voxel=.0125, tris=4600, smooth=4, hold='', fine=720); drape(part, [(1.525, -.026, .026), (1.46, -.060, .060), (1.34, -.058, .058), (1.18, -.018, .018)], 'white', CLOTH, .005, 11, 5)
    for sd in (1, -1): v, f = plate([(0, 0), (.065, .020), (.065, -.030), (0, -.006)] if sd > 0 else [(0, -.006), (-.065, -.030), (-.065, .020), (0, 0)], .018, 0, 'y'); part.add([p + V((0, -.112, 1.520)) for p in v], f, 'velvet', VELVET, 'chest'); v, f = tube([(sd * .052, -.115, 1.50), (sd * .085, -.150, 1.38), (sd * .030, -.150, 1.22)], [.012, .026, .010], 6, .35); part.add(v, f, 'black', VELVET, 'chest')
    rivets(part, [(0, -.142, 1.44 - i * .06) for i in range(3)], .008, 'gold', BRASS, 'chest')
def fuochista(part):
    s = Soft(); torso(s, 1.12, .2); limbs(s, 1.18, 1.0); body(s, part, lambda q, b: ('skin', SKIN) if b.split('.')[0] in ('hand', 'fore', 'neck') else ((.20, .19, .18), CLOTH), voxel=.0125, tris=4600, smooth=4, hold='', fine=720)
    head(part, 'skin', tris=2200, jaw=1.15, nose=1.2, scalp='hair'); eyes(part, 'leather', False, frown=-.004); rnd = random.Random(8)
    for i in range(40): a = rnd.uniform(-1.3, 1.3); z = rnd.uniform(1.605, 1.655); p = V((math.sin(a) * .066, -.045 - math.cos(a) * .046, z)); lock(part, [p, p + V((math.sin(a) * .012, -.012, -.02)), p + V((math.sin(a) * .014, -.016, -.055))], .012, 'grey', 'head', 5, .7, tip=.3)
    for sd in (1, -1): lock(part, [V((sd * .004, -.114, 1.670)), V((sd * .034, -.106, 1.660)), V((sd * .062, -.082, 1.645))], .013, 'grey', 'head', 6, .8)
    v, f = loft([ring((0, .02, z), rx, ry, 18) for z, rx, ry in ((1.79, .098, .112), (1.83, .115, .125), (1.875, .108, .118), (1.90, .05, .06))]); part.add(v, f, 'leatherd', CLOTH, 'head'); v, f = plate([(-.075, -.085), (-.05, -.145), (.05, -.145), (.075, -.085)], .010, 0, 'z'); part.add([p + V((0, 0, 1.795)) for p in v], f, 'black', LEATHER, 'head'); band(part, 1.52, .068, .066, .06, 'red', CLOTH, 'neck', 0, 16, .016)
    S = Skin(part)
    for sd, n in ((1, 'L'), (-1, 'R')): strap(part, [(sd * .100, -.05, 1.500), (sd * .098, -.12, 1.40), (sd * .096, -.13, 1.25), (sd * .10, -.12, 1.06)], .034, 'leather', LEATHER, .007, 16, .005, S); cuff(part, f'arm.{n}', .235, .30, .074, .070, (.20, .19, .18), CLOTH, sd, 16)
