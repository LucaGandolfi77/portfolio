"""The flat, 3A. blender -b --factory-startup -P blender/home.py"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
reset(); W, D, H = 2.7, 2.4, 2.75
S = Part('static', kind='lit')
wall, trim, wood, dark, green = '#c6b48c', '#e9dcc0', '#7a4a2b', '#43281b', '#3f6b58'
# shell
S.quad((-W, 0, D), (W, 0, D), (W, 0, -D), (-W, 0, -D), '#b0583a', 'cement', div=6); S.quad((-W, H, -D), (W, H, -D), (W, H, D), (-W, H, D), '#d9cbb0', 'stucco', div=4)
S.wall((-W, -D), (W, -D), H, wall, 'paper', [(1.55, 3.05, .95, 2.3)]); S.wall((W, D), (-W, D), H, wall, 'paper', [(3.35, 4.25, 0, 2.1)])
S.wall((-W, D), (-W, -D), H, wall, 'paper'); S.wall((W, -D), (W, D), H, wall, 'paper')
for a, b in (((-W, -D), (W, -D)), ((-W, D), (-W, -D)), ((W, -D), (W, D))):
    n = Vector((b[1] - a[1], 0, b[0] - a[0])); L = max(abs(b[0] - a[0]), abs(b[1] - a[1])); c = ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); along = abs(b[0] - a[0]) > .1
    S.box((L, .1, .025) if along else (.025, .1, L), (c[0] * .998, .05, c[1] * .995), trim, bev=.006); S.box((L, .05, .05) if along else (.05, .05, L), (c[0] * .99, H - .025, c[1] * .99), trim, bev=.015)
for x0, x1 in ((-W, -1.62), (-.58, W)): S.box((x1 - x0, .1, .025), ((x0 + x1) / 2, .05, D - .012), trim, bev=.006)
S.box((2 * W, .05, .05), (0, H - .025, D - .025), trim, bev=.015)
# entrance door frame, bolt side; the leaf moves
dx = -1.1
for x in (dx - .49, dx + .49): S.box((.09, 2.16, .12), (x, 1.08, D - .02), wood, 'wood')
S.box((1.07, .09, .12), (dx, 2.145, D - .02), wood, 'wood'); S.box((.9, .02, .5), (dx, .012, D - .36), '#6d5a45', 'cloth', bev=.006)
S.box((.62, .025, .1), (dx, .02, D - .05), '#8d8778', 'metal')
# hallway bits
S.box((.17, .3, .05), (-.33, 1.42, D - .03), '#d8cdb4', bev=.02, seg=2); S.box((.1, .15, .025), (-.02, 1.2, D - .015), '#efe6d2', bev=.01); S.box((.06, .08, .02), (-.02, 1.2, D - .032), '#fbf5e6', bev=.008)
S.box((.34, .26, .06), (.3, 1.75, D - .03), '#d9d4c8', bev=.012); S.box((.95, .09, .03), (1.15, 1.72, D - .02), dark, 'wood')
for i in range(4): S.tube([(.8 + i * .235, 1.72, D - .03), (.8 + i * .235, 1.7, D - .1), (.8 + i * .235, 1.75, D - .13)], .011, '#b9975a', 6, 'metal')
S.box((.5, .42, .28), (2.35, .21, D - .2), '#6b4a30', 'wood'); S.box((.1, .08, .26), (2.25, .46, D - .2), '#2d2a33', bev=.03); S.box((.1, .08, .26), (2.42, .46, D - .2), '#2d2a33', bev=.03)
# window: frame, sill, radiator, curtains
wx0, wx1 = -1.15, .35; wx = (wx0 + wx1) / 2
for x in (wx0, wx, wx1): S.box((.07, 1.35, .09), (x, 1.625, -D), trim, bev=.01)
for y in (.95, 2.3): S.box((1.57, .07, .09), (wx, y, -D), trim, bev=.01)
for z0, z1, c in ((-D - .32, -D, '#8a7a66'),): S.box((1.5, .03, .32), (wx, .935, -D - .16), c); S.box((.02, 1.35, .32), (wx0 + .0, 1.625, -D - .16), c); S.box((.02, 1.35, .32), (wx1, 1.625, -D - .16), c); S.box((1.5, .02, .32), (wx, 2.3, -D - .16), c)
S.box((1.7, .045, .22), (wx, .93, -D + .1), '#d8cfbd', 'terrazzo', seg=2)
for i in range(11): S.box((.085, .56, .1), (wx - .55 + i * .11, .48, -D + .1), '#e4ddcc', bev=.03, seg=2)
S.tube([(wx - .62, .74, -D + .1), (wx + .62, .74, -D + .1)], .02, '#e4ddcc'); S.tube([(-1.5, 2.45, -D + .1), (.7, 2.45, -D + .1)], .016, '#b9975a', 8, 'metal')
def curtain(x0, x1):
    n = 26; vs = []
    for j in range(7):
        for i in range(n + 1): t = i / n; y = 2.44 - j * .33; vs.append((x0 + (x1 - x0) * t * (1 - .1 * math.sin(j / 6 * 3.1)), y, -D + .1 + .035 * math.sin(t * 28 + j * .2) * (.4 + j * .1)))
    S.put(vs, [[(j + 1) * (n + 1) + i, (j + 1) * (n + 1) + i + 1, j * (n + 1) + i + 1, j * (n + 1) + i] for j in range(6) for i in range(n)], '#7d2f3a', 'cloth', True)
curtain(-1.55, -1.12); curtain(.32, .74)
# sofa
sx, sz = -2.22, -1.02
S.box((.85, .2, 1.8), (sx, .2, sz), '#2f5d50', 'cloth', .05, seg=3); S.box((.24, .62, 1.8), (sx - .34, .52, sz), '#2f5d50', 'cloth', .09, seg=3)
for z in (-.86, .86): S.box((.85, .42, .2), (sx, .33, sz + z), '#2a5348', 'cloth', .08, seg=3)
for z in (-.4, .4): S.ball((.36, .11, .39), (sx + .07, .37, sz + z), '#356a5b', pat='cloth', e=.45); S.ball((.13, .24, .37), (sx - .2, .62, sz + z), '#356a5b', rot=(0, 0, -14), pat='cloth', e=.45)
S.ball((.09, .19, .2), (sx + .0, .6, sz - .55), '#c9803a', rot=(10, 20, -28), pat='cloth', e=.5)
for x in (-.34, .34):
    for z in (-.8, .8): S.cyl(.025, .1, (sx + x, 0, sz + z), dark, .035)
# floor lamp foot and shelf corner
S.cyl(.16, .03, (-2.35, 0, -2.08), '#3a3432', n=20); S.tube([(-2.35, .02, -2.08), (-2.35, 1.5, -2.08)], .013, '#b9975a', 8, 'metal')
rnd = random.Random(4)
for y in (1.45, 1.85): 
    S.box((.24, .03, 1.2), (-W + .13, y, -.75), wood, 'wood'); z = -1.3
    while z < -.25:
        w, h = rnd.uniform(.022, .05), rnd.uniform(.17, .27); S.box((rnd.uniform(.13, .17), h, w), (-W + .11, y + .017 + h / 2, z + w / 2), rnd.choice(['#8a3b34', '#d6b36a', '#31566b', '#4a6b4f', '#e2d3b4', '#54405c']), bev=.004, rot=(rnd.choice([0, 0, 0, 7]), 0, 0)); z += w + .004
# wardrobe carcass (doors move): shares the wall with 3B
ax, az = -2.4, .95
S.box((.6, 2.1, .03), (ax, 1.05, az - .62), wood, 'wood'); S.box((.6, 2.1, .03), (ax, 1.05, az + .62), wood, 'wood'); S.box((.6, .04, 1.27), (ax, 2.1, az), wood, 'wood'); S.box((.66, .06, 1.34), (ax + .01, 2.15, az), dark, 'wood', .02); S.box((.6, .1, 1.27), (ax, .05, az), dark, 'wood')
S.box((.02, 2, 1.22), (-W + .02, 1.05, az), '#51301d', 'wood'); S.tube([(ax, 1.85, az - .6), (ax, 1.85, az + .6)], .014, '#b9975a', 8, 'metal')
for i, c in enumerate(['#4b3a55', '#6e5638', '#2f4a57', '#7d2f3a', '#3b3a36', '#80633d']): S.box((.42, 1.15, .1), (ax, 1.22, az - .45 + i * .175), c, 'cloth', .04, seg=2, rot=(0, (i * 37) % 9 - 4, 0))
S.box((.4, .22, .5), (ax, 2.29, az - .25), '#a98a5b', bev=.01); S.box((.38, .16, .36), (ax, 2.26, az + .3), '#5d7a72', bev=.01)
# kitchen: counter, tiles, cupboards, hood
kx = W - .3
S.quad((W - .006, .9, -1.55), (W - .006, .9, 1.25), (W - .006, 1.5, 1.25), (W - .006, 1.5, -1.55), '#dfe5d8', 'tiles', div=4)
S.box((.6, .84, 2.75), (kx + .01, .47, -.14), green, bev=.004); S.box((.56, .08, 2.75), (kx + .02, .04, -.14), '#2b2622'); S.box((.64, .045, 2.8), (kx - .01, .9, -.14), '#cbb999', 'terrazzo', .012, seg=2)
for i in range(4):
    z = -1.17 + i * .685
    if i == 1: S.box((.02, .5, .56), (kx - .3, .42, z), '#26282c', bev=.01); S.box((.015, .3, .42), (kx - .312, .42, z), '#15161a', 'glass'); S.tube([(kx - .34, .72, z - .22), (kx - .34, .72, z + .22)], .01, '#c9c3b4', 6, 'metal'); [S.lathe([(.022, 0), (.02, .025)], (kx - .312, .81, z - .2 + q * .13), '#e9dcc0', rot=(0, 0, 90), n=10) for q in range(4)]
    else: S.box((.022, .7, .63), (kx - .3, .5, z), '#4a7a66', bev=.012); S.ball(.016, (kx - .325, .74, z + .22), '#b9975a', 8, 6)
S.box((.5, .012, .56), (kx - .01, .928, -.485), '#2a2b2f', 'metal', .004)
for a in (-.13, .13):
    for b in (-.14, .14): S.lathe([(.055, 0), (.06, .012), (.035, .02)], (kx - .01 + a, .933, -.485 + b), '#17171a', n=14); [S.box((.13, .008, .01), (kx - .01 + a, .957, -.485 + b), '#101012', bev=.002, rot=(0, q, 0)) for q in (0, 90)]
S.box((.42, .02, .5), (kx, .925, .25), '#b9bcbc', 'metal', .008); S.box((.34, .012, .4), (kx, .93, .25), '#6f7475', 'metal', .004); S.tube([(W - .1, .93, .25), (W - .1, 1.18, .25), (W - .16, 1.23, .25), (W - .25, 1.2, .25), (W - .26, 1.14, .25)], .013, '#c9ccc9', 8, 'metal')
for z, w in ((-1.2, .7), (.32, .75), (.95, .5)): S.box((.32, .62, w), (W - .17, 1.83, z), green, bev=.006); S.box((.02, .56, w - .06), (W - .34, 1.83, z), '#4a7a66', bev=.01); S.ball(.014, (W - .355, 1.6, z + w * .32), '#b9975a', 8, 6)
S.box((.44, .1, .6), (W - .23, 1.68, -.485), '#cfc7b4', 'metal', .02); S.box((.22, .75, .26), (W - .12, 2.1, -.485), '#cfc7b4', 'metal', .02)
S.lathe([(.05, 0), (.06, .13), (.055, .14)], (kx + .12, .925, -.98), '#d8a25c', n=14); [S.tube([(kx + .12, 1.05, -.98), (kx + .12 + q * .05, 1.24, -.98 + q * .03)], .006, c, 5) for q, c in ((-1, '#7a4a2b'), (0, '#a86b3c'), (1, '#c9c3b4'))]
for i, c in enumerate(['#a8432f', '#d6b36a', '#4a6b4f']): S.lathe([(.035, 0), (.035, .1), (.03, .105), (.03, .12)], (W - .12, .925, -1.35 + i * .085), c, n=12)
# table
tx, tz = .75, .3
S.box((1.0, .035, .72), (tx, .74, tz), '#a9713f', 'wood', .012, seg=2); S.box((.86, .07, .58), (tx, .69, tz), wood, 'wood')
for x in (-.42, .42):
    for z in (-.28, .28): S.lathe([(.018, 0), (.03, .35), (.026, .66)], (tx + x, 0, tz + z), wood, 'wood', n=10)
S.lathe([(.05, 0), (.13, .045), (.125, .05), (.045, .008)], (tx + .25, .758, tz - .1), '#31566b', n=20)
for a, c in ((0, '#c9803a'), (2.2, '#b0583a'), (4.2, '#d6b36a')): S.ball(.038, (tx + .25 + .05 * math.cos(a), .8, tz - .1 + .05 * math.sin(a)), c, 12, 8)
S.tube([(tx, H, tz), (tx, 1.95, tz)], .006, '#2b2622', 6); S.lathe([(.04, .12), (.06, .1), (.2, .0), (.21, -.01)], (tx, 1.84, tz), '#c0562f', n=24, cap=False); S.lathe([(.2, -.008), (.055, .095)], (tx, 1.838, tz), '#f6dfae', n=24, cap=False, emit=.35)
# wall clock without hands, calendar, socket
S.lathe([(.14, 0), (.15, .02), (.13, .03)], (1.55, 1.95, -D + .0), '#e9dcc0', n=24, rot=(90, 0, 0)); S.box((.26, .36, .012), (1.35, 1.3, -D + .01), '#efe6d2', bev=.002); S.box((.26, .16, .014), (1.35, 1.4, -D + .012), '#7d2f3a', bev=.002)
S.box((.012, .08, .12), (W - .012, 1.08, .62), '#efe6d2', bev=.004)

# ---- things that move
def P(name, at, parent=None, rot=(0, 0, 0)): q = Part(name, at, parent, rot); parts.append(q); return q
parts = []
d = P('doorleaf', (dx - .445, 0, D - .03)); d.box((.89, 2.09, .05), (.445, 1.05, 0), '#8a5430', 'wood', .006)
for y, h in ((.55, .7), (1.5, .9)): d.box((.62, h, .02), (.445, y, -.028), '#7a4a2b', 'wood', .012); d.box((.5, h - .12, .02), (.445, y, -.036), '#91592f', 'wood', .012)
d.lathe([(.024, 0), (.024, .02), (.012, .024)], (.445, 1.55, -.045), '#c9a24d', 'metal', 12, (-90, 0, 0)); d.ball(.03, (.81, 1.02, -.085), '#c9a24d', 12, 8, pat='metal'); d.box((.05, .16, .012), (.81, 1.02, -.03), '#c9a24d', 'metal'); d.box((.12, .05, .03), (.78, 1.28, -.04), '#c9a24d', 'metal')
f = P('fridge', (W - .36, 0, -1.93)); f.box((.68, 1.75, .66), (.0, .9, 0), '#d8cdb0', bev=.05, seg=3); f.box((.55, 1.35, .5), (-.09, 1.0, 0), '#eef1ea', bev=.01, emit=.0)
fd = P('fridgedoor', (W - .71, 0, -2.25)); fd.box((.06, 1.72, .65), (-.03, .9, .325), '#e2d8bd', bev=.03, seg=3); fd.box((.03, .35, .03), (-.075, 1.15, .58), '#c9ccc9', 'metal', .01); fd.box((.012, .1, .075), (-.064, 1.4, .3), '#7d2f3a', bev=.004); fd.box((.01, .13, .1), (-.064, 1.22, .17), '#f3ead4', bev=.002); fd.ball(.018, (-.066, 1.28, .17), '#c0562f', 8, 6)
for i, s in enumerate((-1, 1)):
    w = P('ward' + 'LR'[i], (ax + .315, .1, az + s * .62)); w.box((.03, 1.97, .61), (0, .985, -s * .305), '#80502f', 'wood', .008); w.box((.02, 1.6, .42), (.015, 1.0, -s * .305), '#91602f', 'wood', .012); w.ball(.02, (.035, .98, -s * .56), '#c9a24d', 10, 6, pat='metal')
c = P('chair', (.75, 0, .92)); c.box((.42, .035, .4), (0, .46, 0), '#c9803a', 'cloth', .015, seg=2)
for x in (-.18, .18): c.tube([(x, 0, -.17), (x, .45, -.17)], .017, wood, 7, 'wood'); c.tube([(x, 0, .19), (x, .45, .18), (x * .98, .92, .23)], .018, wood, 7, 'wood')
for y in (.62, .74, .86): c.box((.36, .055, .018), (0, y, .205 + (y - .6) * .08), wood, 'wood', .006)
pt = P('pot', (kx - .14, .955, -.625)); pt.lathe([(.1, 0), (.115, .015), (.115, .14), (.12, .145), (.11, .14), (.108, .02), (0.0, .02)], (0, 0, 0), '#b3402f', n=22, cap=False); pt.lathe([(.107, .115), (0, .115)], (0, 0, 0), '#a9c0c4', n=22, cap=False); [pt.box((.05, .015, .05), (0, .12, q * .135), '#26211f', bev=.006) for q in (-1, 1)]
sp = P('pasta', (0, 0, 0), pt); [sp.tube([(math.cos(a) * .02, .06, math.sin(a) * .02), (math.cos(a) * .1, .25, math.sin(a) * .1)], .003, '#e6c46e', 4) for a in [q * .5 for q in range(13)]]
b = P('basil', (.12, .953, -D + .1)); b.lathe([(.055, 0), (.075, .11), (.082, .11), (.082, .13), (.07, .13), (.066, .1), (0, .1)], (0, 0, 0), '#b0583a', n=16, cap=False)
rnd = random.Random(2)
for i in range(46):
    a, q, h = rnd.uniform(0, 6.3), rnd.uniform(.01, .1), rnd.uniform(.15, .31); b.ball((.03, .008, .022), (math.cos(a) * q, h, math.sin(a) * q), rnd.choice(['#4f8a3c', '#5f9c45', '#3f7434']), 8, 5, (rnd.uniform(-35, 35), math.degrees(a), rnd.uniform(-35, 35)))
for a in range(5): b.tube([(0, .1, 0), (math.cos(a * 1.3) * .05, .25, math.sin(a * 1.3) * .05)], .004, '#4a7a35', 5)
k = P('keys', (tx - .22, .765, tz + .12)); k.lathe([(.016, 0), (.02, .002), (.02, .005), (.016, .007)], (0, 0, 0), '#c9a24d', 'metal', 14, cap=False); k.box((.055, .005, .014), (.045, .003, .004), '#c9a24d', 'metal', .001, (0, 18, 0)); k.box((.055, .005, .014), (.04, .008, -.022), '#b8bcbc', 'metal', .001, (0, -25, 0)); k.box((.03, .012, .045), (-.035, .005, 0), '#7d2f3a', bev=.005)
h = P('handset', (-.37, 1.42, D - .065)); h.box((.05, .22, .035), (0, 0, 0), '#efe6d2', bev=.014, seg=2); h.box((.055, .055, .055), (0, .085, -.005), '#efe6d2', bev=.02, seg=2); h.box((.055, .055, .055), (0, -.085, -.005), '#efe6d2', bev=.02, seg=2)
bk = P('breaker', (.3, 1.75, D - .065)); [bk.box((.022, .055, .018), (-.1 + i * .04, 0, 0), '#2b2622' if i else '#b3402f', bev=.004) for i in range(6)]
m = P('micro', (kx + .06, .925, .88)); m.box((.36, .27, .48), (0, .135, 0), '#ddd6c6', bev=.02, seg=2); m.box((.012, .2, .32), (-.182, .14, -.06), '#1b1c22', 'glass', .004); m.box((.012, .22, .1), (-.182, .135, .17), '#2a2a30', bev=.004); [m.lathe([(.014, 0), (.012, .012)], (-.188, .06 + i * .045, .17), '#c9c3b4', rot=(0, 0, 90), n=10) for i in range(2)]
pl = P('plugphone', (W - .12, .925, .62)); pl.tube([(.09, .15, 0), (.05, .06, .03), (-.02, .012, .01), (-.07, .008, 0)], .004, '#efe6d2', 6)
pp = P('phone3d', (-.11, .0, 0), pl); pp.box((.15, .01, .075), (0, .006, 0), '#1c1a22', bev=.004); pp.box((.13, .002, .066), (0, .012, 0), '#7d2f3a', bev=0, emit=.7)
# six things that may have moved while nobody looked
q = P('picture', (1.75, 1.62, D - .025)); q.box((.42, .54, .03), (0, 0, 0), '#c9a24d', 'wood', .012); q.box((.34, .46, .012), (0, 0, -.014), '#8fb0a8', bev=.002); q.box((.34, .14, .006), (0, -.16, -.021), '#d6b36a', bev=0); q.ball((.05, .03, .005), (.06, .05, -.022), '#f3ead4', 12, 6); q.box((.008, .1, .006), (-.06, -.04, -.022), dark, bev=0)
q = P('coat', (1.03, 1.68, D - .12)); q.box((.38, .95, .13), (0, -.52, 0), '#54405c', 'cloth', .06, seg=3); q.tube([(-.17, -.12, 0), (-.23, -.45, .01), (-.22, -.75, 0)], .055, '#54405c', 9, 'cloth'); q.tube([(.17, -.12, 0), (.23, -.45, .01), (.22, -.75, 0)], .055, '#54405c', 9, 'cloth'); q.ball((.13, .09, .13), (0, .06, -.01), '#7a5b3a', 14, 8); q.lathe([(.2, 0), (.2, .012)], (0, .03, -.01), '#7a5b3a', n=18)
q = P('rug', (-.95, .008, -.75)); q.box((1.35, .014, .95), (0, 0, 0), '#7d2f3a', 'cloth', .004); q.box((1.12, .016, .72), (0, .001, 0), '#d6b36a', 'cloth', .004); q.box((.95, .018, .55), (0, .002, 0), '#2f5d50', 'cloth', .004)
q = P('lampshade', (-2.35, 1.5, -2.08)); q.lathe([(.2, 0), (.13, .27)], (0, -.02, 0), '#e8c78a', n=22, cap=False, emit=.5, pat='cloth'); q.lathe([(.125, .265), (.195, -.015)], (0, -.02, 0), '#fbe3b0', n=22, cap=False, emit=.9)
q = P('book', (-2.05, .5, -.62), rot=(0, 25, 0)); q.box((.15, .025, .21), (0, 0, 0), '#31566b', bev=.003); q.box((.143, .018, .2), (.003, 0, 0), '#f3ead4', bev=0)
q = P('mug', (tx - .33, .758, tz - .18)); q.lathe([(.035, 0), (.04, .01), (.04, .09), (.035, .09), (.034, .015), (0, .015)], (0, 0, 0), '#4a7a66', n=16, cap=False); q.tube([(.038, .07, 0), (.066, .06, 0), (.066, .035, 0), (.038, .025, 0)], .006, '#4a7a66', 6)

A = dict
if __name__ == '__main__' or True:
    size, n = (int(os.environ.get('LM', 1024)), int(os.environ.get('SAMPLES', 128)))
    bake_place('home', S, [p for p in parts if p.name in ('fridge', 'doorleaf', 'wardL', 'wardR', 'micro', 'lampshade', 'coat', 'picture')], [
        [A(kind='POINT', at=(tx, 1.79, tz), power=62, size=.1), A(kind='POINT', at=(-2.35, 1.62, -2.08), power=20, size=.12)],
        [A(kind='SPOT', at=(.9, 3.2, -6.2), power=1500, size=.25, look=(-.7, .9, .2), spot=34), A(kind='AREA', at=(wx, 1.7, -D - .5), power=9, size=1.3, look=(wx, 1.3, 0))],
        [A(kind='AREA', at=(W - .95, 1.15, -1.93), power=26, size=.55, look=(-1.5, .7, -.6)), A(kind='AREA', at=(W - .3, 1.6, -.485), power=5, size=.3, look=(W - .45, .9, -.485))]], size, n, (1.05, 1.1, 1.2), 1.4)
    vertex_ao(parts)
    E = lambda i, at, st, r=.3: dict(id=i, at=at, st=st, r=r)
    spots = [E('door', (dx, 1.4, D), (-1.1, 1.55, 1.25), .5), E('intercom', (-.35, 1.42, D), (-.45, 1.55, 1.35), .2), E('switch', (-.02, 1.2, D), (-.1, 1.5, 1.3), .14), E('breaker', (.3, 1.75, D), (.25, 1.6, 1.35), .2), E('wardrobe', (ax + .3, 1.2, az), (-1.1, 1.5, .9), .6), E('chair', (.75, .6, .92), (-.15, 1.45, .75), .35), E('table', (tx - .2, .78, tz + .1), (-.1, 1.5, .1), .22),
             E('window', (wx, 1.65, -D), (-.45, 1.55, -1.35), .55), E('basil', (.12, 1.1, -D + .1), (.1, 1.45, -1.55), .17), E('fridge', (W - .7, 1.1, -1.93), (1.05, 1.5, -1.5), .5), E('stove', (kx - .1, 1.05, -.55), (1.35, 1.5, -.5), .3), E('plug', (W - .2, 1.0, .58), (1.5, 1.5, .55), .16), E('micro', (kx - .1, 1.08, .92), (1.5, 1.5, .85), .24)]
    write('home.bin', [S, *parts], spots, dict(home=[-.35, 1.55, .25]))
