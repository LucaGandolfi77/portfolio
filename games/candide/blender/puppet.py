"""One jointed puppet, many people. Each has the same named pieces, so one set of gestures moves everybody."""
from kit import *

INK, BRASS = '#2a2027', '#c99a3e'


def mix(a, b, t):
    A, B = [[int(c[i:i + 2], 16) for i in (1, 3, 5)] for c in (a, b)]
    return '#%02x%02x%02x' % tuple(round(x + (y - x) * t) for x, y in zip(A, B))


def person(i, skin='#e2b08a', hair=('#c98f45', 'mop'), coat=('#7d9460', '#5f7748'), vest='#e9dcc0', legs='#d9c8a4', stock='#efe6d2', shoe='#4a3228', nose='button', brow=None, hat=None,
           dress=None, extra=(), cheeks='#d97862', eye='#3a2a26', stout=1.0, age=0, collar='#f4ecdc', apron=None, lips='#b5564a', beard=None, buttons=BRASS, sleeve=None, robe=None, hs=1.0, bare=False, without=()):
    collar = collar or skin; N = []; nm = lambda s: f'{i}/{s}'
    add = lambda s, parts, pv, par=None, tag=None: N.append(join(nm(s), flat(parts), pv, nm(par) if par else i, tag))
    N.append(join(i, [], (0, 0, 0)))
    S, S2 = paint(skin, var=.04), paint(skin, var=.05); W = stout
    C = paint(coat[1], coat[0], var=.08); CL = paint(sleeve or coat[0], var=.08); H = paint(hair[0], var=.16, scale=9); br = paint(BRASS, kind='metal', var=.03)
    k = paint(collar, var=.03, kind='cloth')
    # hips, legs
    long = dress or robe
    if long:
        a, b = dress or robe
        prof = [(.30 * W, .035), (.312 * W, .06), (.27 * W, .25), (.205 * W, .48), (.150 * W, .66), (.12, .70)] if dress else [(.225 * W, .035), (.235 * W, .06), (.21 * W, .3), (.185 * W, .5), (.165 * W, .66), (.12, .70)]
        P = [lathe(prof, paint(b, a, var=.07, kind='cloth'), n=30, squash=.86, wave=.035 if dress else .022, waves=10)]
        P.append(lathe([(prof[1][0] * 1.012, .055), (prof[1][0] * 1.006, .085)], paint(collar if dress else b, var=.03), n=30, squash=.86, wave=.035 if dress else .022, waves=10, caps=False))
        if apron: P.append(plate([(-.115, .16), (.115, .16), (.135, .22), (.075, .655), (-.075, .655), (-.135, .22)], .02, paint(apron, var=.05, kind='cloth'), (0, -.205 * W, -.01), (-13, 0, 0)))
        add('hips', P, (0, 0, .62))
    else:
        add('hips', [lathe([(.10, .47), (.155 * W, .5), (.17 * W, .6), (.15 * W, .69)], paint(legs, var=.06, kind='cloth'), squash=.82, n=18)], (0, 0, .62))
    for s, x in (('L', .085), ('R', -.085)):
        if long:
            add('leg' + s, [], (x, 0, .55), 'hips')
        else:
            add('leg' + s, [lathe([(.05, .30), (.074, .34), (.085 * W, .54), (.06, .58)], paint(legs, var=.06, kind='cloth'), (x, 0, 0), n=12), ball(.012, br, (x + .072 * (1 if x > 0 else -1), -.012, .345), n=1)], (x, 0, .55), 'hips')
        shoe_ = [ball(.062, paint(shoe, var=.05, kind='gloss'), (x, -.035, .045), scale=(.86, 1.45, .68)), box((.045, .02, .035), br, (x, -.095, .068), (-25, 0, 0), .006, wear=False)]
        if bare: shoe_ = [ball(.050, S, (x, -.035, .040), scale=(.80, 1.55, .62)), lathe([(.036, .03), (.036, .10), (.056, .22), (.046, .32)], S, (x, .005, 0), n=12)]
        shin = [] if long or bare else [lathe([(.045, .05), (.040, .10), (.058, .24), (.052, .32)], paint(stock, var=.04, kind='cloth'), (x, .005, 0), n=12)]
        if 'leg' + s in without: shin, shoe_ = [], [ball(.072, paint(legs, var=.08, kind='cloth'), (x, 0, .325), scale=(1, 1, .7)), lathe([(.070, .33), (.080, .345), (.074, .365)], paint(legs, var=.04, kind='cloth'), (x, 0, 0), n=12, caps=False)]
        add('shin' + s, shin + shoe_, (x, 0, .32), 'leg' + s)
    # torso
    if dress or robe:
        P = [lathe([(.125 * W, .63), (.145 * W, .72), (.165 * W, .84), (.15, .94), (.09, 1.01), (.06, 1.03)], C, squash=.80, n=20)]
        if dress: P += [lathe([(.155, .915), (.175, .93), (.12, .99)], k, squash=.82, n=20, wave=.03, waves=9, caps=False), lathe([(.13 * W, .655), (.137 * W, .69)], paint(coat[1], var=.03), squash=.82, n=20, caps=False)]
        if robe and robe[0] != '#x': P.append(lathe([(.150 * W, .665), (.168 * W, .685), (.150 * W, .71)], paint(vest, var=.05), squash=.83, n=20, caps=False))
        P.append(lathe([(.07, 1.0), (.092, 1.02), (.07, 1.05)], k, squash=.9, n=16, caps=False) if collar else None)
    elif bare: P = [lathe([(.150 * W, .60), (.142 * W, .68), (.165 * W, .82), (.160, .93), (.10, 1.0), (.058, 1.04)], S, squash=.78, n=22), lathe([(.158 * W, .625), (.163 * W, .645), (.156 * W, .67)], paint(legs, var=.04, kind='cloth'), squash=.82, n=20, caps=False)]
    else:
        P = [lathe([(.215 * W, .47), (.20 * W, .56), (.158 * W, .69), (.178 * W, .84), (.158, .95), (.09, 1.01), (.055, 1.04)], C, squash=.82, n=22),
             plate([(-.052, .52), (.052, .52), (.066 * W, .70), (.080, .93), (-.080, .93), (-.066 * W, .70)], .05, paint(vest, var=.05, kind='cloth'), (0, -.128 * W, 0), (0, 0, 0), .012, False),
             [ball(.0125, br if buttons == BRASS else paint(buttons), (0, -.155 * W, .62 + j * .072), n=1) for j in range(4)],
             plate([(-.05, .955), (.05, .955), (.035, .86), (0, .84), (-.035, .86)], .03, k, (0, -.150, .03), (0, 0, 0), .008, False), lathe([(.066, 1.0), (.085, 1.025), (.066, 1.055)], k, n=16, caps=False),
             [plate([(0, .50), (.07, .50), (.062, .70), (.03, .80), (.045, .93), (0, .93)], .018, C, (.050 * s, -.150 * W, 0), (0, 0, 10 * s), .006) if s > 0 else plate([(0, .50), (-.07, .50), (-.062, .70), (-.03, .80), (-.045, .93), (0, .93)], .018, C, (-.050, -.150 * W, 0), (0, 0, -10), .006) for s in (1, -1)]]
    add('torso', P, (0, 0, .64), 'hips')
    # arms: shoulder pin, sleeve, cuff, carved mitten
    for s, q in (('L', 1), ('R', -1)):
        x = .182 * (W * .4 + .6) * q
        add('arm' + s, [ball(.058, CL, (x, 0, .945), scale=(1, .95, 1)), lathe([(.046, .70), (.056, .75), (.060, .90), (.045, .95)], CL, (x, 0, 0), n=12), ball(.020, br, (x + .053 * q, 0, .94), n=1)], (x, 0, .945), 'torso')
        if 'hand' + s in without: add('fore' + s, [lathe([(.036, .60), (.046, .70), (.040, .735)], S, (x, 0, 0), n=12), ball(.043, paint('#e9dfc8', var=.05, kind='cloth'), (x, 0, .585), scale=(1, 1, .9)), lathe([(.044, .585), (.050, .61), (.046, .64)], paint('#e9dfc8', var=.05, kind='cloth'), (x, 0, 0), n=12, caps=False)], (x, 0, .715), 'arm' + s); continue
        add('fore' + s, [lathe([(.040, .535), (.062, .545), (.060, .60), (.047, .61), (.050, .70), (.040, .735)], [paint(collar, var=.03)] + [CL] * 5 if collar else CL, (x, 0, 0), n=12),
                         ball(.043, S, (x, -.004, .492), scale=(.72, 1, 1.18)), rod((x - .018 * q, -.028, .505), (x - .024 * q, -.052, .468), .015, S, .011, 6), ball(.012, S, (x - .024 * q, -.052, .468), n=1)], (x, 0, .715), 'arm' + s)
    # head
    z = 1.29; F = [ball(.24, S, (0, 0, z), scale=(.94, .92, 1.03), n=3), rod((0, 0, .99), (0, 0, 1.13), .058, S, n=12)]
    F += [ball(.045, S, (.222 * q, .012, z - .015), scale=(.45, .8, 1.15)) for q in (1, -1)]
    F += [ball(.052, paint(mix(cheeks, skin, .42), var=.04), (.124 * q, -.163, z - .058), (0, 0, 28 * q), (.92, .26, .80)) for q in (1, -1)] if cheeks else []
    F += [ball(.056, paint('#fbf4e6', var=.01, kind='gloss'), (.085 * q, -.176, z + .035), (0, 0, 20 * q), (.92, .60, 1.08)) for q in (1, -1)]
    n = dict(button=lambda: [ball(.040, S2, (0, -.232, z - .022), scale=(1, .95, .85))], long=lambda: [lathe([(.040, 0), (.032, .07), (.026, .13), (.006, .152)], S2, (0, -.195, z - .005), (100, 0, 0), n=10), ball(.030, paint(cheeks or skin, var=.03), (0, -.325, z - .032))],
             hook=lambda: [tube([(0, -.190, z + .045), (0, -.235, z + .035), (0, -.272, z + .008), (0, -.282, z - .028), (0, -.262, z - .058)], .031, S2, 9, .027)], broad=lambda: [ball(.044, S2, (0, -.224, z - .03), scale=(1.35, .8, .8)), ball(.026, S2, (0, -.222, z + .005), scale=(.9, .8, 1.3))],
             short=lambda: [lathe([(.036, 0), (.028, .05), (.008, .072)], S2, (0, -.20, z - .012), (98, 0, 0), n=10)])[nose]
    F += n()
    F += [ball(.056, paint('#5a2320', var=.02), (0, -.178, z - .128), (18, 0, 0), (.86, .42, .46)), tube([(-.055, -.190, z - .098), (-.028, -.210, z - .113), (0, -.216, z - .113), (.028, -.210, z - .113), (.055, -.190, z - .098)], .0085, paint(mix(lips, skin, .3), var=.03), 6)]
    if age: F += [tube([(.052 * q, -.228, z - .055), (.082 * q, -.206, z - .082), (.090 * q, -.190, z - .118)], .006, paint(skin, '#a87556'), 5) for q in (1, -1)] + [tube([(-.07, -.207, z + .135 + d), (0, -.217, z + .143 + d), (.07, -.207, z + .135 + d)], .0045, paint('#b98562'), 5) for d in ((0,) if age < 2 else (0, .028))]
    F += hairdo({'bun': 'under', 'short': 'under', 'long': 'longunder', 'wig': 'wigunder'}.get(hair[1], hair[1]) if hat and hat[0] in ('kerchief', 'cap', 'mob') else hair[1], H, z, hair[0]); F += hats(hat, z) if hat else []
    if beard: F += [lathe([(.10, z - .10), (.085, z - .19), (.05, z - .28), (.0, z - .33)], paint(beard, var=.12, scale=9), (0, -.125, 0), (0, 0, 0), n=14, squash=.62, wave=.05, waves=7)] if beard[0] == '#' and len(beard) == 7 else []
    add('head', F + [e(z) for e in extra], (0, 0, 1.07), 'torso')
    add('jaw', [ball(.076, S, (0, -.137, z - .168), (12, 0, 0), (1.05, .78, .56)), tube([(-.038, -.194, z - .134), (0, -.206, z - .141), (.038, -.194, z - .134)], .0085, paint(mix(lips, skin, .3), var=.03), 6)], (0, -.09, z - .15), 'head')
    for s, q in (('L', 1), ('R', -1)):
        x = .083 * q; add('eye' + s, [ball(.0300, paint(eye, var=.05, kind='gloss'), (x - .002 * q, -.203, z + .032), scale=(.92, .5, 1.05)), ball(.0072, paint('#ffffff', kind='glow'), (x + .009, -.2190, z + .044), n=1)], (x, -.150, z + .035), 'head')
        add('lid' + s, [lathe([(.0590, 0), (.0575, .020), (.050, .038), (.029, .053), (0, .0595)], paint(skin, var=.02), (x + .002 * q, -.176, z + .035), (-6, 0, 20 * q), n=14, squash=.70, caps=False)], (x, -.172, z + .035), 'head')
        add('brow' + s, [tube([(x - .045 * q, -.207, z + .108), (x, -.211, z + .124), (x + .044 * q, -.184, z + .106)], .0125, paint(brow or hair[0], var=.1, scale=9), 6, .008)], (x, -.2, z + .115), 'head')
    if hs != 1:
        for m in N:
            for o in flat(m['parts']): o.matrix_world = Matrix.Scale(hs, 4) @ o.matrix_world
            m['pivot'] = m['pivot'] * hs
    return N


def hairdo(style, H, z, col):
    cap = lambda y=.030, dz=.030, r=.247: ball(r, H, (0, y, z + dz), scale=(.97, .95, 1.0), n=3)
    lock = lambda x, y, dz, r=.05, s=(1, 1, 1.5), rot=(0, 0, 0): ball(r, H, (x, y, z + dz), rot, s)
    if style == 'under': return [ball(.243, H, (0, .040, z + .0), scale=(.98, .95, .95), n=3)] + [ball(.062, H, (.196 * q, -.085, z + .045), (0, 0, 20 * q), (.55, .8, 1.5)) for q in (1, -1)]
    if style == 'mop': return [cap(.036, .034)] + [lock(.20 * cos(a), .15 * sin(a) + .02, .10 + .05 * sin(a * 3), .066, (1, 1, 1.1)) for a in [radians(q) for q in (-18, 10, 40, 75, 105, 140, 170, 198)]] + [lock(x, -.172 + abs(x) * .35, .178 - abs(x) * .25, .052, (1.2, .7, 1), (0, x * 190, 0)) for x in (-.12, -.05, .03, .105)] + [lock(q * .195, .055, -.03, .056, (.8, 1.1, 1.4)) for q in (1, -1)]
    if style == 'wig':
        w = [cap(.040, .040, .252), ball(.10, H, (0, -.075, z + .215), scale=(1.5, 1.1, .75))]
        for q in (1, -1):
            for j in range(3): w.append(lathe([(.012, -.055), (.040, -.052), (.042, .052), (.012, .055)], H, (q * (.232 - j * .004), .03 - j * .004, z + .06 - j * .075), (90, 0, 6 * q), n=12))
        return w + [lathe([(.035, 0), (.045, -.08), (.02, -.24)], H, (0, .235, z - .02), (-8, 0, 0), n=10), ball(.05, paint(INK, kind='cloth'), (0, .245, z - .035), scale=(1.5, .5, .7))]
    if style == 'bun': return [cap(.034, .034)] + [ball(.095, H, (0, .17, z + .20), scale=(1, 1, .9)), ball(.07, H, (.09, -.150, z + .165), (0, 30, -25), (1.5, .5, .8)), ball(.07, H, (-.09, -.150, z + .165), (0, -30, 25), (1.5, .5, .8))]
    if style == 'curls':
        return [cap(.036, .034)] + [ball(.07, H, (.09 * q, -.150, z + .165), (0, 30 * q, -25 * q), (1.5, .5, .8)) for q in (1, -1)] + [ball(.047 - j * .003, H, (q * (.205 + .012 * (j % 2)), .05 + .012 * j, z - .03 - j * .066), n=2) for q in (1, -1) for j in range(4)] + [ball(.06, paint('#b8433c', kind='cloth'), (.17, .02, z + .19), (0, 30, 0), (1.2, .5, .7))]
    if style == 'fringe': return [ball(.245, H, (0, .055, z - .012), scale=(.99, .93, .84), n=3)] + [lock(q * .205, .02, .02, .05, (.7, 1.1, 1.3)) for q in (1, -1)]
    if style == 'short': return [cap(.034, .032, .243)] + [lock(x, -.155, .172, .05, (1.2, .6, .7), (0, x * 220, 0)) for x in (-.09, 0, .09)]
    if style == 'crop': return [ball(.243, H, (0, .026, z + .030), scale=(.97, .95, 1.0), n=3, jitter=.02)]
    if style == 'long': return [cap(.036, .032), lathe([(.18, 0), (.22, .10), (.21, .26)], H, (0, .055, z - .22), n=16, squash=.75, wave=.05, waves=7)] + [ball(.07, H, (.09 * q, -.150, z + .165), (0, 30 * q, -25 * q), (1.5, .5, .8)) for q in (1, -1)]
    return []


def hats(h, z):
    name, a, *b = h; b = b[0] if b else a; A, B = paint(a, var=.07, kind='cloth'), paint(b, var=.05, kind='cloth')
    if name == 'tricorne':
        o = []; crown = lathe([(.195, .0), (.20, .05), (.165, .13), (.05, .155), (0, .157)], A, (0, .02, z + .15), n=20); o.append(crown)
        for r in (90, 210, 330): o.append(plate([(-.27, 0), (-.16, .10), (0, .125), (.16, .10), (.27, 0)], .02, A, (.155 * cos(radians(r)), .02 + .155 * sin(radians(r)), z + .15), (-12, 0, r + 90), .008)); o.append(tube([(.155 * cos(radians(r)) + (x * cos(radians(r + 90))), .02 + .155 * sin(radians(r)) + x * sin(radians(r + 90)), z + .155 + dz) for x, dz in ((-.255, .01), (-.155, .10), (0, .124), (.155, .10), (.255, .01))], .009, B, 5))
        return o
    if name == 'wide': return [lathe([(.36, 0), (.365, .012), (.20, .03), (.195, .14), (.16, .185), (0, .195)], A, (0, .02, z + .13), (-6, 0, 0), n=26), lathe([(.202, .03), (.200, .065)], B, (0, .02, z + .13), (-6, 0, 0), n=26, caps=False)]
    if name == 'straw': return [lathe([(.40, -.02), (.40, -.005), (.22, .03), (.20, .13), (.13, .17), (0, .18)], A, (0, .02, z + .14), (-7, 0, 0), n=26, wave=.01, waves=9), lathe([(.226, .03), (.216, .07)], B, (0, .02, z + .14), (-7, 0, 0), n=26, caps=False)]
    if name == 'mob': return [lathe([(.262, -.015), (.275, .0), (.235, .03), (.255, .11), (.20, .20), (.08, .235), (0, .24)], A, (0, .035, z + .075), (-10, 0, 0), n=30, wave=.03, waves=12), lathe([(.240, .02), (.246, .055)], B, (0, .035, z + .075), (-10, 0, 0), n=30, caps=False)]
    if name == 'kerchief': return [ball(.262, A, (0, .046, z + .050), scale=(.97, .95, 1), n=3), plate([(-.15, 0), (.15, 0), (0, -.26)], .025, A, (0, .235, z - .01), (14, 0, 0)), ball(.04, B, (0, .275, z + .01), scale=(1.4, .8, .8))]
    if name == 'turban':
        o = [ball(.20, B, (0, .02, z + .23), scale=(1, 1, .85))]
        for j, (r, dz, t) in enumerate(((.232, .135, 8), (.240, .185, -8), (.215, .235, 7))): o.append(tube([(r * cos(radians(q)), .02 + r * sin(radians(q)), z + dz + .02 * sin(radians(q + t * 9))) for q in range(0, 361, 24)], .044, A, 8))
        return o
    if name == 'fez': return [lathe([(.185, 0), (.150, .17), (0, .175)], A, (0, .03, z + .15), (-6, 0, 0), n=22), tube([(0, .03, z + .33), (.07, .06, z + .335), (.15, .08, z + .25), (.16, .085, z + .17)], .010, B, 6)]
    if name == 'biretta': return [lathe([(.185, 0), (.20, .10), (0, .11)], A, (0, .02, z + .165), n=4, angle=20)] + [plate([(0, 0), (.17, 0), (.14, .07), (0, .045)], .02, A, (0, .02, z + .27), (0, 0, r)) for r in (45, 165, 285)] + [ball(.028, B, (0, .02, z + .33))]
    if name == 'dervish': return [lathe([(.19, 0), (.185, .16), (.155, .31), (.07, .36), (0, .365)], A, (0, .03, z + .13), (-5, 0, 0), n=22), lathe([(.197, .0), (.193, .05)], B, (0, .03, z + .13), (-5, 0, 0), n=22, caps=False)]
    if name == 'crown': return [lathe([(.17, 0), (.18, .05), (.18, .06)], A, (0, .02, z + .20), n=20)] + [rod((.17 * cos(q), .02 + .17 * sin(q), z + .25), (.19 * cos(q), .02 + .19 * sin(q), z + .35), .028, A, .004, 6) for q in [2 * pi * j / 7 for j in range(7)]] + [ball(.022, B, (.18 * cos(q), .02 + .18 * sin(q), z + .235), n=1) for q in [2 * pi * j / 7 for j in range(7)]]
    if name == 'feathers': return [lathe([(.232, 0), (.236, .05)], A, (0, .02, z + .13), n=22, caps=False)] + [leaf(.30, .075, m, (.12 * cos(radians(q)), .05, z + .19), (70, 0, q - 90), .1, .1) for q, m in ((40, A), (65, B), (90, A), (115, B), (140, A))]
    if name == 'cap': return [ball(.250, A, (0, .034, z + .050), scale=(.98, .96, .95), n=3), lathe([(.232, 0), (.245, .02), (.235, .055)], B, (0, .02, z + .085), (-8, 0, 0), n=24, caps=False)]
    return []


def spectacles(z):
    g = paint(BRASS, kind='metal', var=.03); o = []
    for q in (1, -1):
        o.append(tube([(q * .085 + .062 * cos(radians(a)), -.262 + .012 * abs(cos(radians(a))), z + .03 + .062 * sin(radians(a))) for a in range(0, 361, 30)], .008, g, 6)); o.append(tube([(q * .147, -.25, z + .035), (q * .215, -.12, z + .05), (q * .232, .02, z + .04)], .007, g, 5))
    return o + [tube([(-.028, -.262, z + .045), (0, -.270, z + .058), (.028, -.262, z + .045)], .008, g, 5)]


def patch(z): return [ball(.060, paint(INK, kind='cloth'), (.083, -.190, z + .035), (0, 0, 20), (1, .42, 1.05)), tube([(.02, -.222, z + .085), (-.12, -.165, z + .165), (-.21, -.02, z + .17)], .007, paint(INK), 5), tube([(.13, -.175, z + .06), (.21, -.05, z + .09), (.225, .03, z + .10)], .007, paint(INK), 5)]


def mask(col, beak=0):
    m = paint(col, var=.03, kind='gloss')
    return lambda z: [ball(.245, m, (0, -.018, z + .035), scale=(.97, .97, .40), n=3)] + [ball(.040, paint('#1d1620'), (.083 * q, -.232, z + .035), (0, 0, 20 * q), (.95, .5, .75)) for q in (1, -1)] + ([lathe([(.05, 0), (.03, .12), (.004, .20)], m, (0, -.22, z), (110, 0, 0), n=10)] if beak else [])
