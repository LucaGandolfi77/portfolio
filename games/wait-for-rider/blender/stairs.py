"""One landing, used for the second, third and fourth floor. Doors: A at x=-1.1, B at x=-3.4 (3B). The lift is opposite."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
reset(); X0, X1, Z0, Z1, H = -4.7, 1.1, 0, 2.7, 2.95
S = Part('static', kind='lit'); up, low, trim, wood, step = '#d8cfb4', '#4a6b52', '#2f4a38', '#6f4327', '#b9ae9a'
S.quad((X0, 0, Z1), (X1, 0, Z1), (X1, 0, Z0), (X0, 0, Z0), '#b7a88e', 'terrazzo', div=5); S.quad((X0, H, Z0), (X1, H, Z0), (X1, H, Z1), (X0, H, Z1), '#d3cab4', 'stucco', div=4)
def two(a, b, holes=()):
    S.wall(a, b, 1.35, low, 'plain', [(o[0], o[1], o[2], min(o[3], 1.35)) for o in holes if o[2] < 1.35]); S.wall(a, b, H, up, 'stucco', [(o[0], o[1], max(1.35, o[2]), o[3]) for o in holes if o[3] > 1.35], 1.35)
two((X0, Z0), (X1, Z0), [(.85, 1.75, 0, 2.12), (3.15, 4.05, 0, 2.12)])
two((X0, 8.2), (X0, Z0)); two((X1, Z0), (X1, 8.2))
[S.box((b - a, .03, .02), ((a + b) / 2, 1.35, .01), trim) for a, b in ((X0, -3.94), (-2.86, -1.64), (-.56, X1))]; S.box((.02, .03, 2.7), (X0 + .01, 1.35, 1.35), trim); S.box((.02, .03, 2.7), (X1 - .01, 1.35, 1.35), trim)
for x in (-3.4, -1.1):
    for q in (-.49, .49): S.box((.1, 2.17, .1), (x + q, 1.085, .02), wood, 'wood')
    S.box((1.08, .1, .1), (x, 2.17, .02), wood, 'wood'); S.box((.78, .018, .42), (x, .01, .42), '#7d2f3a' if x < -2 else '#5d5a49', 'cloth', .006)
    S.box((.07, .1, .02), (x + .66, 1.22, .012), '#c9a24d', 'metal', .006); S.ball((.016, .016, .01), (x + .66, 1.215, .024), '#efe6d2', 10, 6); S.box((.17, .06, .012), (x + .66, 1.36, .012), '#c9a24d', 'metal', .004)
    # the room behind the leaf
    for (a, b) in (((x - .45, -.02), (x - .45, -1.5)), ((x - .7, -1.5), (x + .7, -1.5)), ((x + .45, -1.5), (x + .45, -.02))): S.wall(a, b, 2.3, '#c0a878', 'paper')
    S.quad((x - .7, 0, 0), (x + .7, 0, 0), (x + .7, 0, -1.5), (x - .7, 0, -1.5), '#8a5a3b', 'planks'); S.quad((x - .7, 2.3, -1.5), (x + .7, 2.3, -1.5), (x + .7, 2.3, 0), (x - .7, 2.3, 0), '#d3cab4', 'stucco')
S.box((.07, .11, .02), (-2.25, 1.22, .012), '#efe6d2', bev=.008); S.ball(.018, (-2.25, 1.22, .024), '#e08a3c', 10, 6, emit=.9)
# lift: grille, cabin door, notice
S.wall((-1.0, Z1), (-2.7, Z1), H, up, 'stucco'); lz = Z1 - .02
S.box((1.3, 2.25, .06), (-1.85, 1.125, lz), '#5b6a66', 'metal', .02); S.box((1.1, 2.1, .04), (-1.85, 1.08, lz - .03), '#7f8c86', 'metal'); S.box((.03, 2.1, .02), (-1.85, 1.08, lz - .055), '#2b322f')
for x in (-2.12, -1.58): S.box((.16, .7, .02), (x, 1.5, lz - .05), '#141a1a', 'glass', .01)
S.box((.12, .2, .03), (-1.02 - .1, 1.2, lz), '#c9a24d', 'metal'); S.ball(.02, (-1.12, 1.22, lz - .02), '#b3402f', 10, 6, emit=.5)
# stairs: up on the left hand (x -4.6..-2.75), down on the right (x -.95..1.05), both going away in +z
def flight(x0, x1, sgn):
    n = 9
    for i in range(n):
        y = (i + 1) * .165 if sgn > 0 else -(i + 1) * .165; z = Z1 + .14 + i * .29
        S.box((x1 - x0, .04, .33), ((x0 + x1) / 2, y - .02, z), step, 'terrazzo', .01); S.box((x1 - x0, .165, .03), ((x0 + x1) / 2, y - (.1 if sgn > 0 else -.08), z - (.14 if sgn > 0 else .15)), '#d3cab4')
        S.quad((x1, -3, z + .15), (x0, -3, z + .15), (x0, y - .04, z + .15), (x1, y - .04, z + .15), '#4d483f') if sgn > 0 and i == n - 1 else None
    e = Z1 + .14 + n * .29; y = sgn * n * .165; S.quad((x0, y, 8.2), (x1, y, 8.2), (x1, y, e - .2), (x0, y, e - .2), '#b7a88e', 'terrazzo'); return e, y
eu, yu = flight(X0, -2.75, 1); ed, yd = flight(-.95, X1, -1)
S.wall((X1, 8.2), (X0, 8.2), 4.6, up, 'stucco', [(.6, 1.6, .2, 1.5), (4.1, 5.2, 2.2, 3.6)], -1.6); S.quad((X0, 4.6, Z1), (X1, 4.6, Z1), (X1, 4.6, 8.2), (X0, 4.6, 8.2), '#d3cab4', 'stucco', div=3)
S.wall((-2.7, 8.2), (-2.7, Z1), 4.6, up, 'stucco', (), -1.6); S.wall((-1.0, Z1), (-1.0, 8.2), 4.6, up, 'stucco', (), -1.6)
S.wall((X0, 8.2), (X0, Z1), 4.6, up, 'stucco', (), H); S.wall((X1, Z1), (X1, 8.2), 4.6, up, 'stucco', (), H); S.wall((X1, Z1), (X1, 8.2), 0, low, 'plain', (), -1.6); S.wall((X1, Z1), (X0, Z1), 4.6, up, 'stucco', (), H)
# railings
def rail(x, sgn):
    p = [(x, .95 + max(0, i - .4) * .165 * sgn, Z1 - .25 + i * .29) for i in range(10)]; S.tube(p, .026, wood, 8, 'wood')
    for i in range(1, 10): S.tube([(x, p[i][1], p[i][2]), (x, p[i][1] - .9, p[i][2])], .009, '#22302a', 6, 'metal')
    S.lathe([(.05, 0), (.045, .8), (.06, .92), (.05, 1.0), (0, 1.05)], (x, 0, Z1 - .25), wood, 'wood', n=12)
rail(-2.85, 1); rail(-.85, -1)
S.lathe([(.14, 0), (.15, .03), (.1, .1), (0, .12)], (-2.25, H, 1.35), '#f4e7c4', n=20, rot=(180, 0, 0), emit=1.0); S.lathe([(.17, 0), (.17, .02)], (-2.25, H - .02, 1.35), '#c9a24d', 'metal', n=20)
S.lathe([(.12, 0), (.15, .3), (.16, .31), (.14, .3), (.115, .02)], (.72, 0, .32), '#b0583a', n=18, cap=False)      # the plant nobody waters
rnd = random.Random(6)
for i in range(16):
    a = i * 2.4; l = rnd.uniform(.35, .75); S.tube([(.72, .28, .32), (.72 + math.cos(a) * .1, .28 + l * .7, .32 + math.sin(a) * .1), (.72 + math.cos(a) * (.18 + l * .2), .28 + l, .32 + math.sin(a) * (.12 + l * .1))], lambda t: .022 * (1 - t) + .004, '#5f7a45', 5)
S.box((.34, .46, .015), (.3, 1.7, .01), '#8a6a45', 'wood', .004); S.box((.5, .16, .3), (-4.4, .08, .3), '#6b4a30', 'wood')

parts = []
def P(name, at, parent=None, rot=(0, 0, 0)): q = Part(name, at, parent, rot); parts.append(q); return q
for n, x, c in (('leafA', -1.1, '#8a5430'), ('leafB', -3.4, '#6d4630')):
    d = P(n, (x - .445, 0, .0)); d.box((.89, 2.09, .05), (.445, 1.05, 0), c, 'wood', .006)
    for y, h in ((.55, .7), (1.5, .9)): d.box((.62, h, .02), (.445, y, .028), c, 'wood', .014); d.box((.5, h - .12, .02), (.445, y, .036), c, 'wood', .012)
    d.lathe([(.02, 0), (.02, .02), (.01, .022)], (.445, 1.55, .045), '#c9a24d', 'metal', 12, (90, 0, 0)); d.ball(.036, (.445, 1.02, .09), '#c9a24d', 14, 8, pat='metal'); d.box((.05, .16, .012), (.81, 1.02, .03), '#c9a24d', 'metal')
g = P('bagmat', (-1.1, .02, .45)); g.box((.3, .34, .2), (0, .17, 0), '#b08a5a', 'cloth', .012); g.box((.12, .12, .004), (0, .19, .102), '#7d2f3a', bev=.001); g.box((.31, .03, .12), (0, .35, 0), '#a37f50', 'cloth', .008, (0, 0, 2)); g.box((.1, .16, .003), (.08, .27, .104), '#f3ead4', bev=0, rot=(0, 0, -4))
g = P('slippers', (-3.25, .02, -.32), rot=(0, 14, 0)); [(g.ball((.05, .022, .13), (q * .07, .015, 0), '#31566b', 14, 8, pat='cloth'), g.ball((.052, .045, .065), (q * .07, .035, .055), '#3d6a84', 14, 8, pat='cloth')) for q in (-1, 1)]
A = dict
bake_place('stairs', S, [p for p in parts if p.name.startswith('leaf')], [
    [A(kind='POINT', at=(-2.25, H - .22, 1.35), power=85, size=.12), A(kind='POINT', at=(-3.7, 4.2, 6.6), power=50, size=.1), A(kind='POINT', at=(0, 1.9, 7), power=22, size=.1)],
    [A(kind='AREA', at=(-3.62, 1.2, -.12), power=14, size=.5, look=(-3.0, .4, 2.0)), A(kind='POINT', at=(-3.4, 1.9, -1.0), power=16, size=.1)],
    [A(kind='POINT', at=(-1.1, 1.9, -1.0), power=16, size=.1), A(kind='AREA', at=(-4.0, 3.1, 8.6), power=70, size=1.0, look=(-3.6, 1.2, 3)), A(kind='AREA', at=(.1, .9, 8.6), power=30, size=.9, look=(0, -.6, 4))]],
    int(os.environ.get('LM', 1024)), int(os.environ.get('SAMPLES', 256)), (1, 1.1, 1.1), 1.5)
vertex_ao(parts); E = lambda i, at, st, r=.3: dict(id=i, at=at, st=st, r=r)
mid = (-2.2, 1.55, 1.9)
spots = [E('doorA', (-1.1, 1.3, 0), (-1.25, 1.55, 1.5), .5), E('door3b', (-3.4, 1.3, 0), (-3.1, 1.55, 1.6), .5), E('light', (-2.25, 1.22, .02), (-2.25, 1.5, 1.2), .2), E('lift', (-1.85, 1.4, Z1), (-1.85, 1.55, .9), .5), E('notice', (-1.85, 1.4, Z1), (-1.85, 1.55, .9), .5), E('up', (-3.7, 1.3, 4), (-3.5, 1.6, 2.2), .6), E('down', (.05, .2, 4), (.05, 1.6, 2.2), .6)]
write('stairs.bin', [S, *parts], spots, dict(home=list(mid)))
