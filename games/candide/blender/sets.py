"""The peep-show box and the eight places inside it. blender -b -P sets.py -- <out dir> [name ...]
The stage is 4.8 wide and 3.6 deep: x -2.4..2.4, y -1.6 (front) .. 2 (back). Pieces the hand can move are nodes of their own."""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from garden_parts import *
F = lambda pts, a, b=None, y=0, d=.05, **k: plate(pts, d, paint(a, b, var=.06, kind='cloth'), (0, y, 0), bevel=0, wear=False)
E = lambda pts, a, b=None, y=0, d=.05: plate(pts, d, paint(a, b, var=.07), (0, y, 0), bevel=.008)
def hills(y, base, amp, a, b=None, seed=0, w=4.2, f=1.1): return F([(-w, -.1)] + [(-w + 2 * w * i / 48, base + amp * (noise.noise(Vector((i * f * .12, seed * 7.3, 0))) + .35 * noise.noise(Vector((i * f * .37, seed * 3.1, 2))))) for i in range(49)] + [(w, -.1)], a, b, y)
def sky(a, b, y=2.6, w=4.6, h=6.4): return [F([(-w, -.4), (w, -.4), (w, h), (-w, h)], a, b, y)]
def cloud(x, z, k, y=2.45, c='#fbf1dc'): return F([(x + k * cos(a) * (.86 + .16 * abs(sin(a * 3.5 + .4))), z + k * (.36 if sin(a) > 0 else .14) * sin(a) * (.8 + .35 * abs(sin(a * 3.5 + .4)))) for a in [2 * pi * i / 72 for i in range(72)]], c, None, y, .04)
def floor(a, b=None, planks=False): return [box((5.6, 3.9, .08), paint(a, b, var=.10, scale=1.4), (0, .25, -.04), bevel=0, wear=False)] if not planks else [box((.62, 3.9, .08), wood((a, b or a), .14), (-2.48 + i * .62, .25, -.04), bevel=.008) for i in range(9)]
def flat_tree(x, y, h, c=('#6f8a4c', '#8fa65c'), tr='#6b4a34', s=1, seed=1):
    r = random.Random(seed); return [plate([(x - .05, 0), (x + .05, 0), (x + .03, h * .7), (x - .03, h * .7)], .06, paint(tr), (0, y, 0), bevel=.005)] + [plate([(x + dx * s + k * s * (cos(a) + .08 * cos(a * 9)), h * .72 + dz * s + k * s * (.9 * sin(a) + .08 * sin(a * 7))) for a in [2 * pi * i / 30 for i in range(30)]], .05, paint(c[0], c[1], var=.16), (0, y - .03 * j, 0), bevel=.006) for j, (dx, dz, k) in enumerate(((0, .18, .46), (-.30, -.02, .32), (.28, .0, .34)))]


def scatola():
    """Frame, side walls, footlights, two curtains."""
    red, gold = paint('#7f2f34', '#a63d3f', var=.10, kind='cloth'), iron(); w = wood(W3); dark = paint('#3a2622', '#4a322a', var=.1); N = []
    arch = [(2.42 * cos(radians(a)), 4.35 + 1.05 * sin(radians(a))) for a in range(0, 181, 10)]
    face = [plate([(-3.3, -.75), (-2.42, -.75), (-2.42, 4.35), (-3.3, 4.35)], .22, w, bevel=.02), plate([(2.42, -.75), (3.3, -.75), (3.3, 4.35), (2.42, 4.35)], .22, w, bevel=.02), plate([(-3.3, -.95), (3.3, -.95), (3.3, -.02), (-3.3, -.02)], .26, w, bevel=.02), plate([(-3.6, -4.2), (3.6, -4.2), (3.6, -.93), (-3.6, -.93)], .34, wood(W2), bevel=.03), tube([(-3.6, -.2, -.95), (3.6, -.2, -.95)], .045, iron(), 6)]
    top = []
    for (x0, z0), (x1, z1) in zip(arch, arch[1:]): top.append(plate([(x0, z0), (x0 * 1.02, 6.3), (x1 * 1.02, 6.3), (x1, z1)] if abs(x0) < 3 else [], .22, w, bevel=0, wear=False))
    top += [plate([(2.42, 4.33), (3.3, 4.33), (3.3, 6.3), (2.44, 6.3)], .22, w, bevel=0, wear=False), plate([(-3.3, 4.33), (-2.42, 4.33), (-2.44, 6.3), (-3.3, 6.3)], .22, w, bevel=0, wear=False)]
    trim = [tube([(-2.44, -.13, 0), (-2.44, -.13, 4.35)] + [(-x * 1.008 * -1 if False else x * 1.008, -.13, z) for x, z in reversed(arch)] + [(2.44, -.13, 4.35), (2.44, -.13, 0)], .045, gold, 7), tube([(-3.3, -.14, -.05), (3.3, -.14, -.05)], .04, gold, 6), box((6.9, .34, .20), w, (0, 0, 6.38), bevel=.03), tube([(-3.4, -.18, 6.28), (3.4, -.18, 6.28)], .035, gold, 6)]
    # sun and spectacles carved over the arch
    orn = [lathe([(.0, 0), (.20, .0), (.17, .07), (0, .09)], gold, (0, -.13, 5.84), (90, 0, 0), n=20)] + [plate([(-.035, .22), (.035, .22), (0, .22 + (.16 if i % 2 else .10))], .04, gold, (0, -.14, 5.84), (0, i * 22.5, 0), .0, False) for i in range(16)]
    for q in (1, -1): orn += [tube([(q * 2.86 + .17 * cos(radians(a)) * 1, -.14, 5.15 + .17 * sin(radians(a))) for a in range(0, 361, 24)], .022, gold, 6), tube([(q * 2.86, -.13, z_) for z_ in (.4, 4.75)], .016, gold, 5)] + [leaf(.26, .12, paint('#8f9a58', '#a9a85a'), (q * 2.86, -.12, 1.0 + k * .55), (80, 0, 180 * (k % 2) + 90), .2, .3) for k in range(6)]
    side = [box((.10, 3.6, 6.6), dark, (q * 3.0, 1.85, 2.9), bevel=0, wear=False) for q in (1, -1)] + [box((6.2, 3.6, .10), dark, (0, 1.85, 6.2), bevel=0, wear=False)]
    lights = [q for i in range(6) for q in (lathe([(.10, 0), (.12, .10), (.02, .12)], gold, (-1.9 + i * .76, -.24, -.06), n=10), ball(.045, paint('#ffd98a', kind='glow'), (-1.9 + i * .76, -.24, .09), scale=(.8, .8, 1.5)))]
    N.append(join('box', face + top + trim + orn + side + lights)); N.append(join('pelmet', [lathe([(.30, -.62), (.33, -.25), (.30, 0)], red, (-2.1 + i * .60, .14, 5.40), n=12, squash=.35, caps=False) for i in range(8)] + [ball(.045, gold, (-1.8 + i * .60, .04, 4.82), scale=(1, 1, 1.6)) for i in range(7)]))
    for s, q in (('L', -1), ('R', 1)): N.append(join('tenda' + s, [lathe([(.17 + .03 * (i % 2), 0), (.16, 2.6), (.15, 5.6)], red, (q * (.14 + i * .25), .22 + .03 * (i % 2), 0), n=10, squash=.6, caps=False) for i in range(10)] + [box((2.55, .05, .10), gold, (q * 1.27, .10, .10), bevel=.0)], (q * 2.55, .2, 0), tag='noao'))
    return N


def vestfalia():
    N = [join('set', sky('#f0dcc0', '#a9c4cc') + [cloud(-1.3, 4.3, .7), cloud(1.5, 3.7, .5), hills(2.2, 1.1, .5, '#a9b58a', '#c2c79a', 1), hills(1.9, .7, .4, '#8a9f6a', '#a4b37c', 2)] + floor('#b98d5c', '#a67c50', True))]
    # the finest of castles: it has a door and windows
    st = ('#c9b695', '#e2d3b4'); c = [E([(-2.7, 0), (-.35, 0), (-.35, 2.35), (-2.7, 2.35)], *st, y=1.55)] + [E([(-2.75 + i * .30, 2.35), (-2.57 + i * .30, 2.35), (-2.57 + i * .30, 2.53), (-2.75 + i * .30, 2.53)], *st, y=1.55) for i in range(8)]
    c += [E([(x - .36, 0), (x + .36, 0), (x + .36, 3.0), (x - .36, 3.0)], *st, y=1.48) for x in (-2.35, -.35)] + [E([(x - .46, 3.0), (x + .46, 3.0), (x, 3.85)], '#8f4a3a', '#b0604a', y=1.44) for x in (-2.35, -.35)]
    c += [E([(-1.72, 0), (-1.0, 0), (-1.0, .95), (-1.12, 1.2), (-1.36, 1.3), (-1.6, 1.2), (-1.72, .95)], '#6a4632', '#8a6040', y=1.46)] + [E([(x - .13, z), (x + .13, z), (x + .13, z + .36), (x, z + .46), (x - .13, z + .36)], '#4f6f7a', '#7fa0a4', y=1.42) for x, z in ((-2.35, 1.9), (-.35, 1.9), (-1.72, 1.6), (-1.0, 1.6))]
    N.append(join('castello', c)); N.append(join('alberi', flat_tree(2.0, 1.3, 2.3, seed=2) + flat_tree(1.35, 1.6, 1.8, ('#7f9a5a', '#9fb26c'), seed=3) + flat_tree(-2.3, .9, 1.1, ('#7f9a5a', '#9fb26c'), s=.7)))
    # the tapestry room for the lesson: a low table, the folding screen
    N.append(join('leggio', [box((2.9, .62, .07), wood(W2), (0, -.75, .52), bevel=.015)] + [rod((x, y, 0), (x, y, .5), .04, wood()) for x in (-1.3, 1.3) for y in (-.95, -.55)]))
    pv = []
    for i in range(3): pv.append(box((.62, .05, 1.65), paint(['#c9764a', '#d9a23b', '#c9764a'][i], var=.1), (1.25 + i * .56, .42 + (.10 if i % 2 else 0), .86), (0, 0, 20 if i % 2 else -20), .012)); pv += bloom_tulip((1.25 + i * .56, .36 + (.10 if i % 2 else 0), .8), '#f3e3b8', 1.5)
    N.append(join('paravento', pv)); N.append(join('gelo', [box((5.6, 3.9, .06), paint('#eef0ea', var=.04), (0, .25, .02), bevel=0, wear=False)] + [ball(rng.uniform(.2, .5), paint('#f4f5f0', var=.03), (rng.uniform(-2.5, 2.5), rng.uniform(.3, 1.6), .0), scale=(1.4, 1, .3)) for _ in range(14)] + [hills(1.35, .55, .3, '#dfe4e2', '#f1f2ec', 5)], tag='noao'))
    # causes and ends
    skin = paint('#e6b48e', var=.04); N.append(join('x_nasi', shift([lathe([(.13, 0), (.10, .12), (.085, .22), (.02, .27)], skin, (0, 0, .10), (78, 0, 0), n=14), ball(.10, skin, (0, -.18, .08)), box((.26, .16, .05), wood(W3), (0, .05, .025))], (-1.15, -.75, .555)), (-1.15, -.75, .555)))
    N.append(join('x_gambe', shift([q for s in (1, -1) for q in (lathe([(.03, .07), (.055, .22), (.045, .34), (.07, .46)], skin, (s * .085, 0, 0), n=12), ball(.05, skin, (s * .085, -.03, .05), scale=(.9, 1.5, .7)))], (-.70, -.75, .555)), (-.70, -.75, .555)))
    N.append(join('x_pietre', shift([ball(.10, stone(), (-.09, 0, .06), scale=(1.1, 1, .7), jitter=.3), ball(.09, stone(), (.09, .02, .06), scale=(1, 1, .8), jitter=.3, seed=3), ball(.09, stone(), (0, 0, .16), scale=(1, 1, .7), jitter=.3, seed=7)], (-.25, -.75, .555)), (-.25, -.75, .555)))
    pk = paint('#e6a08c', '#eeb8a4', var=.05); N.append(join('x_porco', shift([ball(.13, pk, (0, 0, .15), scale=(1.35, .9, .9)), ball(.085, pk, (-.17, -.03, .19)), lathe([(.04, 0), (.042, .05)], pk, (-.24, -.045, .18), (0, -80, 12), n=10)] + [rod((x, y, 0), (x, y, .1), .024, pk) for x in (-.09, .09) for y in (-.05, .05)] + [ball(.012, paint(INK), (-.215, -.095, .215), n=1)], (.24, -.75, .555)), (.24, -.75, .555)))
    g = iron(); N.append(join('x_occhiali', shift([tube([(q * .10 + .085 * cos(radians(a)), 0, .12 + .085 * sin(radians(a))) for a in range(0, 361, 24)], .014, g, 6) for q in (1, -1)] + [tube([(-.02, 0, .14), (0, 0, .155), (.02, 0, .14)], .012, g, 6)], (.70, -.75, .555)), (.70, -.75, .555)))
    N.append(join('x_calze', shift([lathe([(.13, .16), (.14, .30), (.12, .34)], paint('#3f5f7f', kind='cloth'), n=16, squash=.6)] + [lathe([(.05, .02), (.075, .12), (.08, .20)], paint('#3f5f7f', kind='cloth'), (s * .07, 0, 0), n=12) for s in (1, -1)], (1.08, -.75, .555)), (1.08, -.75, .555)))
    N.append(join('x_castello', shift([box((.26, .16, .20), stone(), (0, 0, .10), bevel=.006)] + [lathe([(.055, 0), (.055, .30)], stone(), (s * .13, 0, 0), n=10) for s in (1, -1)] + [lathe([(.075, .30), (0, .42)], paint('#b0604a'), (s * .13, 0, 0), n=10) for s in (1, -1)] + [box((.07, .02, .11), wood(W3), (0, -.085, .06))], (1.42, -.75, .555)), (1.42, -.75, .555)))
    N.append(join('x_prosciutto', shift([lathe([(.0, 0), (.15, .02), (.16, .03), (0, .025)], paint('#f4ecd8', kind='gloss'), n=18, caps=False), ball(.10, paint('#a8523f', '#c97a5a'), (-.02, 0, .10), (0, 25, 0), (1.25, .8, .75)), rod((.08, 0, .13), (.17, 0, .18), .018, paint('#f1e6cc')), ball(.026, paint('#f1e6cc'), (.18, 0, .185), n=1)], (-1.58, -.75, .555)), (-1.58, -.75, .555)))
    N.append(join('x_fazzoletto', shift([plate([(-.16, 0), (-.05, .03), (.15, 0), (.12, -.13), (.02, -.16), (-.12, -.12)], .02, paint('#f9f2e4', var=.02, kind='cloth'), (0, 0, .02), (-80, 0, 20), 0, False)], (.55, -.30, .03)), (.55, -.30, .03)))
    return N


def gabled(x, w, h, col, y, r=0, seed=0, door=True):
    """A Dutch house front, stepped gable."""
    s = w / 7; steps = [(x - w / 2, 0), (x + w / 2, 0), (x + w / 2, h)] + [q for i in range(1, 4) for q in ((x + w / 2 - s * i, h + (i - 1) * .24 + .0), (x + w / 2 - s * i, h + i * .24))] + [q for i in range(3, 0, -1) for q in ((x - w / 2 + s * i, h + i * .24), (x - w / 2 + s * i, h + (i - 1) * .24))] + [(x - w / 2, h)]
    o = [E(steps, *col, y=y, d=.08)]
    for zz in ([1.55, 2.2] if h > 2 else [1.45]): o += [q for dx in (-w * .24, w * .24) for q in (E([(x + dx - .15, zz), (x + dx + .15, zz), (x + dx + .15, zz + .42), (x + dx - .15, zz + .42)], '#f3e9d2', y=y - .05), E([(x + dx - .115, zz + .035), (x + dx + .115, zz + .035), (x + dx + .115, zz + .385), (x + dx - .115, zz + .385)], '#4f6f7a', '#86a6a8', y=y - .08))]
    return o


def olanda():
    N = [join('set', sky('#eadcc0', '#9fb6c0') + [cloud(-1.0, 4.4, .9, c='#f1ead8'), cloud(1.4, 3.9, .7, c='#e6e2d6'), hills(2.35, .75, .12, '#93a889', '#b0bc98', 1)] + floor('#a39a88', '#8f8674', True))]
    wm = [E([(1.35, .6), (2.05, .6), (1.9, 1.75), (1.5, 1.75)], '#8a7a66', '#b09c80', y=2.1), E([(1.45, 1.75), (1.95, 1.75), (1.7, 2.05)], '#6a4a3a', y=2.08)]; N.append(join('mulino', wm))
    N.append(join('pale', [plate([(-.03, 0), (.03, 0), (.03, .85), (.16, .85), (.16, .2), (.03, .2)], .03, paint('#e6d3ac', var=.08), (1.7, 2.0, 1.8), (0, a, 0), .004) for a in (0, 90, 180, 270)], (1.7, 2.0, 1.8), tag='noao'))
    fr = [('#a5563f', '#bd6e50'), ('#7d6a56', '#9c8668'), ('#8f4a42', '#ab5f50')]
    for i, (x, w, h) in enumerate(((-1.85, 1.1, 2.15), (-.70, 1.05, 1.75), (.45, 1.1, 2.3))): N.append(join(f'casa{i}', gabled(x, w, h, fr[i], 1.25 - .04 * i)))
    for i, (x, c) in enumerate(((-1.85, '#4f7f86'), (-.70, '#7a4a32'), (.45, '#3f5f4a'))): N.append(join(f'x_porta{i}', [E([(x - .23, 0), (x + .23, 0), (x + .23, .92), (x + .14, 1.04), (x - .14, 1.04), (x - .23, .92)], c, y=1.12 - .04 * i, d=.06), ball(.03, iron(), (x + .14, 1.06 - .04 * i, .5), n=1), tube([(x - .06, 1.05 - .04 * i, .70), (x, 1.02 - .04 * i, .62), (x + .06, 1.05 - .04 * i, .70)], .012, iron(), 5)], (x - .23, 1.12, 0)))
    N.append(join('canale', [box((5.6, .5, .05), paint('#5f8f96', '#6fa0a4', kind='water'), (0, -1.35, .0), bevel=0, wear=False), box((5.6, .10, .12), stone(), (0, -1.08, .04), bevel=.01)]))
    # the lead soldiers of the first picture, all alike
    def soldier(x, y, c): return [lathe([(.05, 0), (.055, .02), (.03, .03), (.045, .16), (.05, .26), (.03, .29)], paint(c, var=.04, kind='gloss'), (x, y, 0), n=8), ball(.035, paint('#e6b48e', kind='gloss'), (x, y, .325), n=1), lathe([(.03, .34), (.035, .44)], paint(INK, kind='gloss'), (x, y, 0), n=8), rod((x + .055, y, .1), (x + .055, y, .5), .007, paint('#8a8f92', kind='metal'), n=4)]
    N.append(join('bulgari', [soldier(-2.1 + i * .19, -.3 + j * .24, '#3f5f8a') for i in range(9) for j in range(5)])); N.append(join('abari', [soldier(.6 + i * .19, -.3 + j * .24, '#a63d34') for i in range(9) for j in range(5)]))
    N.append(join('prato', [box((5.6, 3.0, .06), paint('#a9ad72', '#a9ad72', var=.14, scale=1.2), (0, .3, .0), bevel=0, wear=False), hills(1.9, 1.0, .3, '#9aa873', '#b9bd8a', 6), F([(-4, 0), (4, 0), (4, 6), (-4, 6)], '#f0dcb8', '#c2ccc0', 2.2)], tag='noao'))
    N.append(join('cenere', [box((5.6, 3.0, .07), paint('#8a827c', '#8a827c', var=.12, scale=1.5), (0, .3, .0), bevel=0, wear=False), F([(-4, 0), (4, 0), (4, 6), (-4, 6)], '#c9b8a6', '#8f939a', 2.2), hills(1.9, .8, .3, '#8f8a86', '#a39c94', 6)] + [E([(x - .3, 0), (x + .3, 0), (x + .28, h * .7), (x + .1, h), (x - .02, h * .6), (x - .2, h * .85)], '#5a5250', '#6f6660', y=1.5) for x, h in ((-1.7, .9), (-.8, .6), (.5, 1.1), (1.6, .7))], tag='noao'))
    # the loom
    lm = [rod((x, y, 0), (x, y, 1.45 if y > 0 else .72), .05, wood()) for x in (-.95, .95) for y in (-.42, .30)] + [rod((-1.05, .30, 1.42), (1.05, .30, 1.42), .055, wood(W2)), rod((-1.05, -.42, .70), (1.05, -.42, .70), .055, wood(W2)), rod((-1.05, .30, .75), (1.05, .30, .75), .04, wood())] + [rod((-.78 + i * .06, .30, 1.40), (-.78 + i * .06, -.42, .74), .005, paint('#f3e9d2'), n=4) for i in range(27)] + [box((1.75, .05, .10), wood(W3), (0, .06, 1.09), (-40, 0, 0))]
    N.append(join('telaio', shift(lm, (0, -.2, 0)), (0, -.2, 0))); N.append(join('x_spola', [lathe([(.0, -.17), (.035, -.08), (.035, .08), (0, .17)], wood(W3), (0, 0, 0), (0, 90, 0), n=10)], (0, 0, 0)))
    for i, c in enumerate(('#a63d34', '#d9a23b', '#4f7f86', '#f0e3c4')): N.append(join(f'x_filo{i}', [lathe([(.07, 0), (.07, .02), (.03, .025), (.03, .15), (.07, .155), (.07, .175)], wood(W2), n=12), lathe([(.03, .025), (.062, .05), (.062, .13), (.03, .15)], paint(c, var=.16, scale=60, kind='cloth'), n=14, caps=False)], (0, 0, 0)))
    return N


def lisbona():
    N = [join('set', sky('#e9c9a4', '#a3a6ac') + [cloud(-1.2, 4.2, .9, c='#d9c4ac'), cloud(1.2, 4.7, 1.0, c='#c9b8a6'), F([(-4, 0), (4, 0), (4, 1.25), (-4, 1.25)], '#6f979c', '#8fb0b0', 2.3)] + floor('#bba383', '#a68f70'))]
    br = lambda x, w, h, c, y, s: E([(x - w / 2, 0), (x + w / 2, 0), (x + w / 2, h * .62), (x + w * .30, h * .70), (x + w * .24, h * .92), (x + w * .02, h * .84), (x - w * .10, h), (x - w * .28, h * .9), (x - w / 2, h)], *c, y=y, d=.10)
    r = [br(-1.9, 1.3, 2.9, ('#d9b48f', '#efd2ac'), 1.5, 0), br(-.65, 1.15, 1.9, ('#c98f6a', '#dba884'), 1.7, 1), br(2.0, 1.25, 2.6, ('#d6c39c', '#eddcb8'), 1.55, 2)] + [E([(x - .13, z), (x + .13, z), (x + .13, z + .45), (x, z + .55), (x - .13, z + .45)], '#5a4640', y=y) for x, z, y in ((-2.2, 1.5, 1.42), (-1.65, 1.5, 1.42), (-2.2, .5, 1.42), (-.8, .8, 1.62), (1.8, 1.3, 1.47), (2.2, .5, 1.47))]
    r += [E([(.35, 0), (.62, 0), (.62, 1.9), (.95, 2.5), (1.2, 2.55), (1.2, 2.8), (.75, 2.75), (.35, 2.1)], '#cfbf9f', '#e6d8b8', y=1.75, d=.2)] + [box((rng.uniform(.10, .26), rng.uniform(.1, .2), rng.uniform(.06, .14)), paint(rng.choice(['#cdb391', '#b9805e', '#d9c4a0']), var=.12), (rng.uniform(-2.4, 2.4), rng.uniform(.5, 1.5), .04), (rng.uniform(-15, 15), rng.uniform(-15, 15), rng.uniform(0, 180)), .012) for _ in range(38)]
    N.append(join('rovine', r)); fo = [lathe([(.42, 0), (.44, .30), (.38, .30), (.36, .10), (0, .10)], stone(), (1.85, .35, 0), n=20, caps=False), lathe([(0, .24), (.37, .241)], paint('#6fb4b8', kind='water'), (1.85, .35, 0), n=20, caps=False), box((.5, .16, 1.1), stone(), (1.85, .78, .55)), tube([(1.85, .70, .72), (1.85, .55, .74), (1.85, .50, .66)], .03, iron(), 7), tube([(1.85, .50, .64), (1.85, .47, .24)], .018, paint('#a9d8dc', kind='gloss'), 6)]
    N.append(join('fontana', fo))
    P = [(-1.35, -.35, .34), (-1.05, -.55, .26), (-1.6, -.62, .24), (.05, .05, .36), (.36, -.16, .26), (-.18, -.22, .24), (1.0, -.75, .30), (.72, -.92, .22)]
    for i, (x, y, k) in enumerate(P): N.append(join(f'x_pietra{i}', [box((k * 1.25, k * .95, k * .85), paint(['#cdb391', '#d9c4a0', '#c08a66'][i % 3], var=.14), (x, y, k * .42), (0, 0, i * 37), .03, bend=.05, seg=2)], (x, y, 0)))
    N.append(join('trave', [box((1.5, .13, .13), wood(W3, .2), (-1.2, -.18, .66), (0, 18, 14), .015)], (-1.2, -.18, .6)))
    N.append(join('mitre', [box((1.5, .5, .06), wood(W3), (0, -.6, .55)), rod((-.65, -.6, 0), (-.65, -.6, .55), .04, wood()), rod((.65, -.6, 0), (.65, -.6, .55), .04, wood())] + [q for x in (-.45, .02, .47) for q in (lathe([(.13, 0), (.10, .25), (0, .46)], paint('#e9d9ae', var=.05), (x, -.6, .58), n=14), plate([(-.04, .06), (0, .22), (.04, .06), (.015, .10), (0, .05), (-.015, .10)], .012, paint('#b8433c'), (x, -.725, .60), (-13, 0, 0), 0, False))]))
    N.append(join('campana', [lathe([(.24, 0), (.20, .08), (.14, .28), (.09, .38), (0, .40)], iron(), (0, 0, -.42), n=18), ball(.05, paint(INK), (0, 0, -.42))], (0, 0, 0), tag='noao'))
    N.append(join('tavola', [box((2.3, .62, .06), wood(W3, .2), (-.2, -.45, .50)), rod((-1.1, -.45, 0), (-1.1, -.45, .5), .05, wood()), rod((.7, -.45, 0), (.7, -.45, .5), .05, wood()), box((.3, .2, .2), stone(), (.7, -.45, .1))]))
    return N


def bird(c1, c2, k=1, crest=False, tail=.22, beak='#d9a23b'):
    a, b = paint(c1, var=.08), paint(c2, var=.08)
    return [ball(.085 * k, a, (0, 0, .11 * k), (-25, 0, 0), (.85, 1.05, 1.15)), ball(.060 * k, a, (0, -.045 * k, .225 * k)), ball(.05 * k, b, (0, -.045 * k, .10 * k), scale=(.8, .9, 1.1)), lathe([(.026 * k, 0), (.018 * k, .03 * k), (0, .055 * k)], paint(beak), (0, -.095 * k, .22 * k), (105, 0, 0), n=8)] + [ball(.012 * k, paint(INK, kind='gloss'), (q * .036 * k, -.082 * k, .245 * k), n=1) for q in (1, -1)] + [leaf(tail * k, .05 * k, m, (0, .06 * k, .10 * k), (-55 + j * 6, 0, j * 14), .1, .1, 1) for j, m in ((-1, b), (0, a), (1, b))] + [leaf(.15 * k, .07 * k, b, (q * .07 * k, -.02 * k, .16 * k), (-50, q * 20, q * 12), .1, .1, 1) for q in (1, -1)] + ([leaf(.09 * k, .03 * k, b, (0, -.03 * k, .27 * k), (60 + j * 20, 0, 0), .1, 0, 1) for j in range(3)] if crest else [])


def paraguay():
    N = [join('set', sky('#f3e2ba', '#9cc7c4') + [cloud(1.2, 4.5, .7), hills(2.4, 1.3, .5, '#8fae84', '#aec29a', 3), hills(2.1, .8, .4, '#7a9c62', '#9ab377', 4)] + floor('#c9a56c', '#b98f58'))]
    N.append(join('palme', [q for x, y, h in ((-2.2, 1.7, 3.6), (2.15, 1.6, 3.2)) for q in [tube([(x, y, 0), (x + .12, y, h * .5), (x + .02, y, h)], .08, bark(), 8, .05)] + [leaf(1.05, .24, green(j % 3), (x + .02, y, h), (18 - 8 * (j % 2), 0, j * 45), .25, .75, 4) for j in range(8)]]))
    mb = paint('#5f8f7a', '#86b39a', var=.14, kind='gloss', scale=7); pg = []
    for x in (-2.0, -.75, .75, 2.0): pg += [lathe([(.11, 0), (.11, .06), (.07, .10), (.065, 2.05), (.11, 2.12), (.11, 2.2)], [iron(), iron(), mb, iron(), iron()], (x, .95, 0), n=14)]
    pg += [box((4.6, .16, .12), iron(), (0, .95, 2.26), bevel=.02)] + [foliage((x, .95, 2.45), (.6, .3, .22), 90, [green(0), green(1), green(2)], .15, seed=int(x * 9 + 40)) for x in (-1.9, -1.0, 0, 1.0, 1.9)]
    pg += [rod((-2 + i * .33, 1.05, .1), (-2 + i * .33 + .8, 1.05, 2.1), .012, wood(W2), n=4) for i in range(10)] + [rod((-1.2 + i * .33, 1.05, .1), (-2 + i * .33, 1.05, 2.1), .012, wood(W2), n=4) for i in range(10)]
    N.append(join('pergolato', pg)); N.append(join('mensa', [box((1.9, .62, .06), wood(W2), (0, .1, .56)), box((1.96, .68, .02), paint('#f6eedd', kind='cloth', var=.02), (0, .1, .598), bevel=0, wear=False)] + [box((1.96, .015, .22), paint('#f6eedd', '#e9dcc0', kind='cloth', var=.02), (0, -.245, .50), bevel=0, wear=False)] + [rod((x, .1, 0), (x, .1, .55), .05, wood()) for x in (-.8, .8)]))
    cols = [('#c4384a', '#e3b34a', 1.05, False), ('#3f8f86', '#8fd0a8', .75, False), ('#4f6fa8', '#d9863a', .95, True), ('#d9a23b', '#6f9a4c', .85, True)]
    for i, (a, b, k, cr) in enumerate(cols):
        x = -1.62 + i * 1.08; z = 1.62; cg = [tube([(x + .20 * cos(q), .72 + .20 * sin(q), z - .20), (x + .20 * cos(q), .72 + .20 * sin(q), z + .18), (x + .10 * cos(q), .72 + .10 * sin(q), z + .34), (x, .72, z + .40)], .007, iron(), 4) for q in [2 * pi * j / 10 for j in range(10)]] + [lathe([(.21, 0), (.21, .025), (0, .025)], wood(W2), (x, .72, z - .22), n=16), tube([(x, .72, z + .40), (x, .80, 2.2)], .008, iron(), 4)]
        N.append(join(f'gabbia{i}', cg, (x, .72, z - .2))); N.append(join(f'x_uccello{i}', shift(bird(a, b, k, cr), (x, .70, z - .19)), (x, .70, z - .19), tag='noao'))
    N.append(join('campo', [leaf(.7, .12, green(i % 3), (rng.uniform(-2.6, 2.6), rng.uniform(1.3, 1.9), 0), (70, 0, rng.uniform(0, 360)), .3, .5) for i in range(60)]))
    N.append(join('stuoia', [box((1.5, .8, .02), paint('#d9b26a', '#c99a50', var=.2, scale=20), (0, -1.05, .012), bevel=0, wear=False)])); N.append(join('veste', [plate([(-.3, 0), (.3, 0), (.2, .75), (.36, .62), (.42, .70), (.18, .98), (-.18, .98), (-.42, .70), (-.36, .62), (-.2, .75)], .06, paint('#2f2a33', kind='cloth'), (1.5, -.5, .0), (8, 0, 0), .01, False)], (1.5, -.5, 0)))
    return N


def sheep(k=1):
    w, f = paint('#b8433c', '#d9685a', var=.12, kind='cloth'), paint('#5a2f2a'); r = random.Random(4); o = [ball(.21 * k, w, (0, 0, .36 * k), scale=(1.35, .95, .92), jitter=.06)]
    for i in range(34): z = 1 - 1.75 * i / 34; s = math.sqrt(max(0, 1 - z * z)); a = i * 2.4; o.append(ball(.062 * k, w, (.27 * k * s * cos(a), .19 * k * s * sin(a), .37 * k + .18 * k * z), n=1))
    return o + [ball(.085 * k, f, (-.33 * k, 0, .46 * k), (0, 25, 0), (1.3, .8, .85)), ball(.075 * k, w, (-.30 * k, 0, .54 * k), n=1)] + [ball(.036 * k, f, (-.29 * k, q * .095 * k, .48 * k), (q * 30, 0, 0), (1, 1.6, .5), n=1) for q in (1, -1)] + [ball(.015 * k, paint('#fff6e0', kind='gloss'), (-.385 * k, q * .05 * k, .50 * k), n=1) for q in (1, -1)] + [rod((x * k, y * k, 0), (x * k, y * k, .24 * k), .026 * k, f, n=6) for x in (-.16, .16) for y in (-.09, .09)]


def eldorado():
    N = [join('set', sky('#f9e6b4', '#8fc4cc') + [cloud(-1.4, 4.7, .8), F([(-4.2, 0), (-4.2, 3.2), (-3.0, 5.2), (-2.2, 3.6), (-1.4, 5.0), (-.5, 3.3), (.5, 4.9), (1.3, 3.5), (2.2, 5.3), (3.1, 3.7), (4.2, 4.6), (4.2, 0)], '#a98fa0', '#d6c0c0', 2.45)])]
    N.append(join('terra', floor('#d9bd72', '#c9a85c') + [hills(2.1, .9, .3, '#8fae6a', '#b3c480', 8)]))
    gd = ('#d9a23b', '#f0c964'); tq = ('#3f9a8e', '#6fc0b0'); c = []
    for i in range(5): w = 1.75 - i * .30; z = .55 * i; c += [E([(-.2 - w, z), (-.2 + w, z), (-.2 + w - .09, z + .55), (-.2 - w + .09, z + .55)], *gd, y=1.75 - .03 * (4 - i)), E([(-.2 - w + .08, z + .40), (-.2 + w - .08, z + .40), (-.2 + w - .09, z + .50), (-.2 - w + .09, z + .50)], *tq, y=1.70 - .03 * (4 - i), d=.03)]
    c += [E([(-.55, 0), (.15, 0), (.08, 1.15), (-.48, 1.15)], '#a8432f', '#c4573f', y=1.52)] + [ball(.045, paint(k, kind='gloss'), (-1.7 + i * .43, 1.50, .26), n=1) for i, k in enumerate(['#c4384a', '#2f9a6e', '#4f6fa8', '#c4384a', '#c4384a', '#2f9a6e', '#4f6fa8', '#c4384a'])] + [lathe([(0, 0), (.28, 0), (.24, .08), (0, .10)], iron(), (-.2, 1.5, 2.98), (90, 0, 0), n=20)]
    N.append(join('palazzo', c)); N.append(join('alberi', flat_tree(2.15, 1.35, 2.2, ('#5f9a6a', '#8fc080'), seed=6) + flat_tree(-2.3, 1.25, 1.9, ('#5f9a6a', '#8fc080'), seed=9)))
    for i, cc in enumerate(('#e3b34a', '#c4384a', '#2f9a6e', '#e3b34a', '#4f6fa8')): N.append(join(f'x_palet{i}', [lathe([(.0, 0), (.115, .0), (.125, .02), (.115, .045), (0, .05)], paint(cc, kind='metal' if cc == '#e3b34a' else 'gloss', var=.05), n=16)], (0, 0, 0)))
    N.append(join('piolo', [rod((0, 0, 0), (0, 0, .34), .025, iron(), n=8), lathe([(.42, .004), (.45, .008)], paint('#f3e3b8'), n=28, caps=False), lathe([(.22, .004), (.24, .008)], paint('#f3e3b8'), n=24, caps=False)]))
    for i in range(3): N.append(join(f'pecora{i}', sheep(1.0) + ([] if i else []), (0, 0, 0)))
    N.append(join('soma', [box((.16, .30, .22), paint('#a97a45', '#c99a5c', var=.2, scale=14), (0, q * .21, .40), bevel=.03) for q in (1, -1)] + [tube([(0, -.2, .52), (0, 0, .62), (0, .2, .52)], .02, paint('#7a4a32'), 6)]))
    # the river: banks, the vault of rocks, the canoe
    ca = [lathe([(.02, 0), (.20, .05), (.30, .20), (.32, .25), (.28, .25), (.18, .10), (0, .07)], wood(W3), n=22, squash=2.4, caps=False)]; N.append(join('canoa', ca)); N.append(join('roccia', [ball(.5, paint('#8f7a8a', '#b9a2a8', var=.14), (0, 0, .15), scale=(1, .8, .9), jitter=.35, n=2, seed=4)])); N.append(join('riva', [box((1.2, 3.0, .3), paint('#8fae6a', '#a9c07a', var=.14), (0, 0, .0), bevel=.05, wear=False)] + [leaf(.35, .07, green(i % 3), (rng.uniform(-.5, .5), rng.uniform(-1.4, 1.4), .14), (60, 0, rng.uniform(0, 360)), .3, .5) for i in range(16)]))
    N.append(join('cocco', [ball(.09, paint('#7a5038', '#99694a', var=.2, scale=20), (0, 0, .06))])); N.append(join('volta', [plate([(-3.2, 0), (-1.5, 0), (-1.35, 1.6), (-.6, 2.5), (.5, 2.55), (1.3, 1.7), (1.5, 0), (3.2, 0), (3.2, 4.4), (-3.2, 4.4)], .5, paint('#6f5f70', '#8f7a8a', var=.16), bevel=.04, wear=False)]))
    return N


def surinam():
    N = [join('set', sky('#efd9b4', '#b4bfbc') + [cloud(1.0, 4.6, .9, c='#efe2c8'), F([(-4, 0), (4, 0), (4, .95), (-4, .95)], '#7f9a94', '#9fb3a8', 2.45), hills(2.3, .75, .10, '#8f9a6a', '#a9ad7a', 3)] + floor('#c2a67c', '#a98d64'))]
    N.append(join('citta', [E([(x - w / 2, .75), (x + w / 2, .75), (x + w / 2, h), (x, h + .28), (x - w / 2, h)], *c, y=2.25) for x, w, h, c in ((1.3, .5, 1.35, ('#d6c3a0', '#e9dabb')), (1.85, .45, 1.2, ('#c99a7a', '#dbb494')), (.75, .45, 1.15, ('#d6c3a0', '#e9dabb')))] + [plate([(2.28, .75), (2.32, .75), (2.32, 2.2), (2.28, 2.2)], .04, paint('#6a4a38'), (0, 2.2, 0), bevel=0, wear=False), plate([(2.05, 1.2), (2.27, 1.1), (2.27, 2.0)], .03, paint('#efe3c8', kind='cloth'), (0, 2.18, 0), bevel=0, wear=False)]))
    cn = [q for i in range(34) for x, y in [(-2.5 + (i % 9) * .24 + rng.uniform(-.08, .08), 1.0 + (i // 9) * .28)] for q in (tube([(x, y, 0), (x + rng.uniform(-.05, .05), y, .9), (x + rng.uniform(-.1, .1), y, 1.75)], .022, paint('#a9a562', '#c2b872', var=.2, scale=14), 5), leaf(.75, .06, green(i % 3), (x, y, 1.5), (60, 0, i * 77), .3, .9, 3), leaf(.70, .06, green(1), (x, y, 1.65), (66, 0, i * 77 + 150), .3, .9, 3))]
    N.append(join('canne', cn)); N.append(join('strada', [box((5.6, 1.5, .03), paint('#d2b88c', '#d2b88c', var=.10, scale=1.5), (0, -.6, .0), bevel=0, wear=False)])); N.append(join('ceppo', [lathe([(.24, 0), (.21, .28), (0, .29)], bark(), (.78, -.35, 0), n=14, wave=.04, waves=6)]))
    N.append(join('ciotola', [lathe([(.05, 0), (.11, .05), (.125, .09), (.11, .09), (.08, .05), (0, .03)], wood(), n=16, caps=False), lathe([(0, .07), (.10, .071)], paint('#8fc4c8', kind='water'), n=16, caps=False)]))
    N.append(join('albero', [tube([(-1.1, .35, 0), (-1.05, .35, 1.0), (-1.2, .35, 2.1), (-1.0, .35, 2.9)], .15, bark(), 10, .08)] + [foliage((x, .3, z), (.75, .55, .42), 150, [green(0), green(2), green(1)], .19, seed=s) for x, z, s in ((-1.5, 3.1, 1), (-.6, 3.25, 2), (-1.05, 3.6, 3))]))
    return N


def parigi():
    N = [join('set', [F([(-4, 0), (4, 0), (4, 6.2), (-4, 6.2)], '#8f5a62', '#a86f70', 2.3)] + [F([(-2.7 + i * .6, .95), (-2.62 + i * .6, .95), (-2.62 + i * .6, 5.6), (-2.7 + i * .6, 5.6)], '#c98f7a', None, 2.24, .03) for i in range(10)] + [box((5.6, .10, .95), paint('#e6d6b8', var=.05), (0, 2.2, .47), bevel=0, wear=False)] + [box((.88, .04, .60), paint('#d6c19c', var=.05), (-2.0 + i * 1.0, 2.13, .47), bevel=.012) for i in range(5)] + floor('#a67c50', '#8a6240', True))]
    fr = lambda x, z, w, h, inner: [box((w + .14, .06, h + .14), iron(), (x, 2.15, z), bevel=.02), box((w, .04, h), inner, (x, 2.10, z), bevel=0, wear=False)]
    N.append(join('salone', fr(-1.65, 2.5, .72, 1.0, paint('#5f7a7a', '#8fa8a0', var=.25, scale=2)) + fr(1.65, 2.5, .72, 1.0, paint('#7a6a4a', '#c9a878', var=.25, scale=2)) + fr(0, 2.65, 1.0, 1.55, paint('#b9cdd0', '#dfe9e6', kind='gloss', var=.03)) + [box((1.4, .3, .10), paint('#efe6d6', kind='gloss'), (0, 2.02, 1.12)), box((.18, .24, 1.1), paint('#efe6d6'), (-.55, 2.05, .55)), box((.18, .24, 1.1), paint('#efe6d6'), (.55, 2.05, .55)), ball(.16, paint('#f08a3a', kind='glow'), (0, 2.05, .22), scale=(1.6, .6, .9))]))
    N.append(join('lampadario', [tube([(0, .4, 4.9), (0, .4, 3.9)], .02, iron(), 5), lathe([(.05, 3.55), (.12, 3.7), (.05, 3.9)], iron(), (0, .4, 0), n=12)] + [q for a in range(0, 360, 60) for q in (tube([(0, .4, 3.65), (.34 * cos(radians(a)), .4 + .34 * sin(radians(a)), 3.55), (.52 * cos(radians(a)), .4 + .52 * sin(radians(a)), 3.72)], .016, iron(), 5), lathe([(.022, 0), (.022, .15)], paint('#f6eedd'), (.52 * cos(radians(a)), .4 + .52 * sin(radians(a)), 3.73), n=8), ball(.032, paint('#ffd98a', kind='glow'), (.52 * cos(radians(a)), .4 + .52 * sin(radians(a)), 3.92), scale=(.7, .7, 1.5), n=1))]))
    N.append(join('tavolo', [lathe([(1.30, .52), (1.34, .56), (1.30, .60), (0, .60)], [wood(W3)] * 2 + [paint('#3f6a52', '#4f7f62', kind='cloth')], (0, .1, 0), n=40, squash=.62), lathe([(.26, 0), (.10, .12), (.09, .45), (.24, .54)], wood(W3), (0, .1, 0), n=16)]))
    N.append(join('sedie', [q for x, y in ((-1.75, .3), (1.75, .3), (-.75, 1.15), (.75, 1.15)) for q in (box((.46, .42, .06), paint('#8f4a5a', kind='cloth'), (x, y, .32), bevel=.02), rod((x, y, 0), (x, y, .3), .06, wood(W3)))]))
    pip = lambda col, x, z: plate([(x, z - .035), (x + .026, z), (x, z + .035), (x - .026, z)], .004, paint(col), (0, -.012, 0), bevel=0, wear=False)
    card = lambda bent: [plate([(-.105, -.15), (.105, -.15), (.105, .15 - (.055 if bent else 0))] + ([(.105 - .055, .15)] if bent else []) + [(-.105, .15)], .012, paint('#fbf4e2', var=.02, kind='gloss'), bevel=0, wear=False)] + ([plate([(.105, .095), (.05, .15), (.056, .10)], .014, paint('#d9c9a4'), (0, -.012, 0), bevel=0, wear=False)] if bent else [])
    N.append(join('x_carta', card(0) + [pip('#b8433c', 0, 0), pip('#b8433c', -.06, .09), pip('#b8433c', .06, -.09)])); N.append(join('x_cartapiega', card(1) + [pip('#b8433c', 0, 0), pip('#b8433c', -.06, .09), pip('#b8433c', .06, -.09)])); N.append(join('x_nera', card(0) + [pip(INK, 0, 0), pip(INK, -.06, .09), pip(INK, .06, -.09)]))
    N.append(join('monete', [lathe([(.05, 0), (.05, .014), (0, .014)], iron(), (.06 * cos(i * 2.4), .05 * sin(i * 2.4), .015 * (i // 3)), n=12) for i in range(12)]))
    return N


def venezia():
    N = [join('set', sky('#3a3a62', '#1f2447') + [ball(.32, paint('#f6e6b4', kind='glow'), (1.5, 2.4, 4.6), scale=(1, .2, 1))] + [ball(.02, paint('#f6e6b4', kind='glow'), (rng.uniform(-2.3, 2.3), 2.5, rng.uniform(3.4, 5.6)), n=1) for _ in range(26)] + floor('#a58a78', '#8f7464', True))]
    c = []
    for x, w, h, col in ((-1.95, 1.05, 2.9, ('#a5604f', '#c47c62')), (-.95, .9, 2.4, ('#c99a6a', '#ddb684')), (1.05, .95, 2.6, ('#b9735a', '#d19070')), (2.05, 1.0, 3.0, ('#8f6a78', '#ad8490'))):
        c.append(E([(x - w / 2, .5), (x + w / 2, .5), (x + w / 2, h), (x - w / 2, h)], *col, y=1.95)); c.append(E([(x - w / 2 - .04, h), (x + w / 2 + .04, h), (x + w / 2 + .04, h + .08), (x - w / 2 - .04, h + .08)], '#efe3c8', y=1.92))
        for z in (1.15, 1.95): c += [E([(x + dx - .10, z), (x + dx + .10, z), (x + dx + .10, z + .28), (x + dx, z + .44), (x + dx - .10, z + .28)], '#f4cf82' if (x + dx + z) % .7 > .3 else '#4a3a4a', y=1.88) if z + .5 < h else None for dx in (-w * .24, w * .24)]
    N.append(join('palazzi', [o for o in c if o])); N.append(join('campanile', [E([(-.16, .5), (.16, .5), (.16, 3.6), (-.16, 3.6)], '#a5604f', '#c47c62', y=2.2), E([(-.16, 3.6), (.16, 3.6), (0, 4.25)], '#6f9a94', y=2.18)]))
    N.append(join('acqua', [box((5.6, .9, .05), paint('#2f4a6a', '#3f5f7f', kind='water'), (0, 1.55, .04), bevel=0, wear=False)])); N.append(join('gondola', [plate([(-1.0, .12), (-.75, .0), (.75, .0), (.98, .14), (1.08, .52), (1.02, .54), (.92, .24), (.7, .17), (-.7, .17), (-.95, .30), (-1.02, .30)], .16, paint(INK, kind='gloss'), bevel=.01, wear=False), box((.5, .14, .05), paint('#a63d34', kind='cloth'), (.05, 0, .19))], tag='noao'))
    N.append(join('mensa', [box((3.9, .72, .07), wood(W2), (0, .05, .56)), box((3.96, .78, .02), paint('#f3e9d6', kind='cloth', var=.02), (0, .05, .605), bevel=0, wear=False), box((3.96, .015, .30), paint('#f3e9d6', '#dccbb0', kind='cloth', var=.02), (0, -.345, .46), bevel=0, wear=False)] + [rod((x, .05, 0), (x, .05, .55), .06, wood()) for x in (-1.7, 1.7)]))
    N.append(join('lanterne', [tube([(-2.5 + i * .5, .3, 3.5 - .35 * (1 - ((i - 5) / 5) ** 2)) for i in range(11)], .012, paint('#e6d6b0'), 5)] + [lathe([(.04, -.26), (.10, -.18), (.10, -.08), (.04, -.02)], paint(['#f0b45a', '#e98a5a', '#f3d27a'][i % 3], kind='glow'), (-2.0 + i * .5, .3, 3.5 - .35 * (1 - ((i - 4) / 5) ** 2)), n=12) for i in range(9)]))
    N.append(join('candele', [q for x in (-1.1, 0, 1.1) for q in (lathe([(.07, 0), (.02, .03), (.02, .12), (.04, .14)], iron(), (x, .22, .615), n=12), lathe([(.02, 0), (.02, .16)], paint('#f6eedd'), (x, .22, .75), n=8), ball(.028, paint('#ffd98a', kind='glow'), (x, .22, .95), scale=(.7, .7, 1.5), n=1))])); N.append(join('x_diamante', [lathe([(0, 0), (.09, .09), (.06, .13), (0, .13)], paint('#dff1f3', kind='glow'), n=8, angle=10)]))
    return N


S = dict(scatola=scatola, vestfalia=vestfalia, olanda=olanda, lisbona=lisbona, paraguay=paraguay, eldorado=eldorado, surinam=surinam, parigi=parigi, venezia=venezia)
for k, f in S.items():
    if only and k not in only: continue
    reset(); export(os.path.join(out, 's_' + k + '.bin'), f(), rays=18, reach=.8, strength=.7)
