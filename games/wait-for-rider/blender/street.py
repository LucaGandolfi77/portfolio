"""Via dei Ciclamini 8, in the rain. The facade is at z=0 and the player stands at z=5."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
reset(); S = Part('static', kind='lit'); rnd = random.Random(8); trim, sh, wood = '#d9c9a4', '#3f6b58', '#5d3a26'
FW = 9.5; F = [3.9, 7.0, 10.1, 13.2]; cols = [-6.6, -3.9, -1.3, 1.3, 3.9, 6.6]
holes = [(-.8 + FW, .8 + FW, 0, 2.75), (4.0 + FW, 7.6 + FW, .35, 2.7)] + [(x - .5 + FW, x + .5 + FW, y, y + 1.6) for y in F for x in cols]
S.wall((-FW, 0), (FW, 0), 3.1, '#a8603f', 'stucco', holes[:2]); S.wall((-FW, 0), (FW, 0), 16, '#c98a58', 'stucco', holes[2:], 3.1)
S.box((2 * FW, .9, .1), (0, .45, .02), '#8f867a', 'terrazzo', .02) if False else None
for x0, x1 in ((-FW, -.85), (.85, 3.95), (7.65, FW)): S.box((x1 - x0, .75, .09), ((x0 + x1) / 2, .375, .02), '#8f867a', 'terrazzo', .015)
for y in (3.1, 6.5, 9.6, 12.7): S.box((2 * FW, .16, .16), (0, y, .05), trim, 'stucco', .03)
S.box((2 * FW + .6, .3, .7), (0, 16.1, .3), trim, 'stucco', .06); [S.box((.12, .25, .5), (-FW + i * .8, 15.85, .25), trim, bev=.02) for i in range(25)]
LIT = {(1, 3): 1, (0, 1): .8, (3, 4): .5}                      # (floor, column): 3B (third floor), Ines, someone
floors = {0: 'first', 1: 'second', 2: 'third', 3: 'fourth'}; LIT = {(2, 3): 1.0, (1, 1): .7, (3, 5): .4}
for fi, y in enumerate(F):
    for ci, x in enumerate(cols):
        S.box((1.24, .1, .28), (x, y - .05, .1), trim, 'stucco', .02); S.box((1.24, .14, .1), (x, y + 1.68, .04), trim, 'stucco', .02)
        lit = LIT.get((fi, ci), 0); mine = (fi, ci) == (2, 2)
        S.quad((x - .5, y, -.16), (x + .5, y, -.16), (x + .5, y + 1.6, -.16), (x - .5, y + 1.6, -.16), '#ffd28a' if lit else '#141a26', 'plain' if lit else 'glass', emit=lit * .75)
        for q in (-.5, 0, .5): S.box((.06, 1.6, .06), (x + q, y + .8, -.12), '#e9dcc0', bev=0)
        for yy in (0, 1.05, 1.6): S.box((1.0, .05, .06), (x, y + yy, -.12), '#e9dcc0', bev=0)
        if lit: S.put([(x - .47, y + 1.58, -.14), (x - .47, y, -.14), (x - .3, y, -.14), (x - .12, y + 1.58, -.14)], [[0, 1, 2, 3]], '#b0583a', 'cloth', emit=.25); S.put([(x + .47, y + 1.58, -.14), (x + .12, y + 1.58, -.14), (x + .3, y, -.14), (x + .47, y, -.14)], [[0, 1, 2, 3]], '#b0583a', 'cloth', emit=.25)
        shut = not lit and not mine and rnd.random() < .45
        for s in (-1, 1):
            a = 0 if shut else 86 + rnd.uniform(-9, 5); cx = x + s * (.25 if shut else .5 + .25 * math.cos(math.radians(a)) + .02); cz = .05 if shut else .05 + .25 * math.sin(math.radians(a))
            S.box((.5, 1.62, .035), (x + s * .75 if not shut else cx, y + .8, .06), sh, 'plain', .008); [S.box((.4, .03, .035), (x + s * .75 if not shut else cx, y + .12 + k * .165, .085), '#35594a', bev=0, rot=(28, 0, 0)) for k in range(9)]
# basil on the sill of 3A, a ladle on the sill of 3B
bx, by = cols[2] + .2, F[2]; S.lathe([(.07, 0), (.1, .15), (.09, .15)], (bx, by, .12), '#b0583a', n=12); [S.ball((.06, .02, .045), (bx + rnd.uniform(-.13, .13), by + rnd.uniform(.2, .4), .12 + rnd.uniform(-.08, .08)), '#4f8a3c', 7, 4, (rnd.uniform(-40, 40), rnd.uniform(0, 360), 0)) for _ in range(30)]
S.tube([(cols[3] - .3, F[2] + .02, .14), (cols[3] + .05, F[2] + .04, .16)], .012, '#c9ccc9', 6, 'metal'); S.ball((.05, .03, .05), (cols[3] + .1, F[2] + .04, .16), '#c9ccc9', 10, 6, pat='metal')
# front door: stone frame, two leaves with wired glass, lamp, intercom, step
for x in (-.92, .92): S.box((.26, 2.85, .3), (x, 1.42, .04), trim, 'terrazzo', .03)
S.box((2.2, .3, .34), (0, 2.95, .05), trim, 'terrazzo', .04); S.box((2.1, .16, .6), (0, .08, .4), '#a59b8a', 'terrazzo', .02)
for x in (-.4, .4): S.box((.78, 2.62, .07), (x, 1.47, -.08), wood, 'wood', .01); S.box((.5, 1.25, .03), (x, 1.85, -.045), '#d9b878', 'glass', .01, emit=.12); [S.box((.012, 1.25, .02), (x - .2 + k * .1, 1.85, -.02), '#26302c', 'metal', .002) for k in range(5)]; S.box((.5, .6, .03), (x, .62, -.045), '#4b2d1c', 'wood', .02)
S.ball(.045, (.07, 1.25, .0), '#c9a24d', 12, 8, pat='metal'); S.lathe([(.1, 0), (.13, .16), (.05, .22)], (0, 2.62, .22), '#fbe3b0', n=14, emit=1.0)
S.box((.34, .62, .06), (1.35, 1.5, .03), '#b9a273', 'metal', .012); [S.box((.13, .045, .01), (1.35 - .06 + .0, 1.27 + k * .068, .064), '#f3ead4', bev=0) or S.ball(.013, (1.35 + .08, 1.27 + k * .068, .066), '#4a4032', 8, 5) for k in range(8)]
S.box((.42, .24, .02), (-1.42, 2.0, .02), '#f3ead4', bev=.01)
# "da Mimmo", closed since 2020
S.box((3.6, 2.35, .05), (5.8, 1.52, -.06), '#7f8c86', 'metal', .01); [S.box((3.6, .03, .05), (5.8, .4 + k * .13, -.02), '#93a09a', 'metal', 0) for k in range(18)]; S.box((3.9, .62, .14), (5.8, 3.06 - .02, .1), '#7d2f3a', bev=.03); 
for i in range(9): S.quad((4.0 + i * .4, 2.35, 1.15), (4.4 + i * .4, 2.35, 1.15), (4.4 + i * .4, 2.75, .08), (4.0 + i * .4, 2.75, .08), ['#7d2f3a', '#e9dcc0'][i % 2], 'cloth'); S.quad((4.4 + i * .4, 2.35, 1.15), (4.0 + i * .4, 2.35, 1.15), (4.0 + i * .4, 2.18, 1.15), (4.4 + i * .4, 2.18, 1.15), ['#7d2f3a', '#e9dcc0'][i % 2], 'cloth'); S.quad((4.0 + i * .4, 2.18, 1.15), (4.4 + i * .4, 2.18, 1.15), (4.4 + i * .4, 2.35, 1.15), (4.0 + i * .4, 2.35, 1.15), ['#7d2f3a', '#e9dcc0'][i % 2], 'cloth')
# ground
S.quad((-16, .12, 2.6), (16, .12, 2.6), (16, .12, 0), (-16, .12, 0), '#7c776e', 'terrazzo', div=6); S.box((32, .16, .22), (0, .05, 2.7), '#9a9488', 'plain', .02); S.quad((-16, 0, 11), (16, 0, 11), (16, 0, 2.7), (-16, 0, 2.7), '#4a4b50', 'cobble', div=8); S.quad((-16, .12, 14), (16, .12, 14), (16, .12, 11), (-16, .12, 11), '#7c776e', 'terrazzo', div=4); S.box((32, .16, .22), (0, .05, 10.9), '#9a9488', 'plain', .02)
# the other side of the road
S.wall((16, 14), (-16, 14), 11, '#8a7464', 'stucco'); 
for y in (1.4, 4.4, 7.4):
    for x in range(-14, 15, 3):
        l = rnd.random() < .16; S.box((1.1, 1.6, .05), (x, y + .8, 13.98), '#ffcf86' if l else '#12161f', 'plain' if l else 'glass', .01, emit=.45 if l else 0); S.box((1.3, .1, .2), (x, y - .05, 13.9), '#9a8a72', bev=.02)
for x, d in ((-16, 1), (16, -1)): S.wall((x, 14) if d > 0 else (x, 0), (x, 0) if d > 0 else (x, 14), 9, '#241f24')
for x in (-9.6, 9.6): S.wall((min(x, x * 1.67), 0), (max(x, x * 1.67), 0), 11, '#7a5a4a', 'stucco')
# lamp post, bench, bins, planter, car
lx, lz = 2.75, 2.35
S.lathe([(.14, 0), (.14, .1), (.08, .2), (.06, .9), (.05, 4.3)], (lx, .12, lz), '#2c3431', 'metal', n=14); S.tube([(lx, 4.3, lz), (lx - .1, 4.65, lz + .1), (lx - .45, 4.8, lz + .5), (lx - .7, 4.7, lz + .8)], .03, '#2c3431', 8, 'metal'); S.lathe([(.05, .16), (.1, .12), (.26, 0), (.27, -.02)], (lx - .7, 4.5, lz + .8), '#2c3431', 'metal', n=18, cap=False); S.ball((.11, .08, .11), (lx - .7, 4.5, lz + .8), '#ffd9a0', 12, 8, emit=1.0)
for x, c in ((-3.0, '#35506b'), (-3.95, '#6b5a35')): 
    S.box((.74, 1.0, .72), (x, .68, 1.0), c, bev=.05, seg=2); S.box((.6, .1, .03), (x, .9, 1.37), '#1f2a30', bev=.01); [S.lathe([(.07, 0), (.07, .05)], (x + q * .28, .19, 1.3), '#1b1b1d', n=10, rot=(0, 0, 90)) for q in (-1, 1)]
S.box((.78, .08, .76), (-3.95, 1.22, 1.0), '#5a4b2c', bev=.03, seg=2); S.box((.4, .3, .3), (-4.65, .27, 1.1), '#a98a5b', bev=.01, rot=(0, 20, 0)); S.ball((.24, .22, .22), (-2.3, .32, .8), '#22242a', 12, 8)
cx, cz = -5.6, 4.0; S.box((3.6, .5, 1.55), (cx, .55, cz), '#5f7f8c', 'glass', .16, seg=3); S.ball((1.15, .62, .72), (cx + .1, .82, cz), '#55737f', 20, 10, pat='glass', e=.55); S.ball((1.0, .5, .735), (cx + .1, .88, cz), '#10151c', 20, 10, pat='glass', e=.5)
for q in (-1.15, 1.15): S.lathe([(.18, -.8), (.31, -.79), (.31, .79), (.18, .8)], (cx + q, .31, cz), '#17171a', n=18, rot=(90, 0, 0))
for q in (-.5, .5): S.ball((.05, .1, .13), (cx + 1.8, .6, cz + q), '#e9dcc0', 10, 6)
def moped(P, col, box=True, flat=0):
    for z in (-.58, .56): P.lathe([(.12, -.05), (.21, -.055), (.235, -.03), (.235, .03), (.21, .055), (.12, .05)], (0, .235 - flat, z), '#17171a', n=20, rot=(0, 0, 90)); P.lathe([(.0, -.03), (.13, -.03), (.13, .03), (0, .03)], (0, .235 - flat, z), '#b9bcbc', 'metal', n=14, rot=(0, 0, 90))
    P.ball((.15, .2, .42), (0, .52, .38), col, 16, 10, pat='glass', e=.7); P.box((.26, .07, .5), (0, .3, -.12), '#2b2622', bev=.03, seg=2); P.ball((.15, .36, .07), (0, .62, -.44), col, 16, 10, (-14, 0, 0), 'glass', .6); P.tube([(0, .3, -.58), (0, .85, -.46), (0, 1.0, -.42)], .028, '#b9bcbc', 8, 'metal'); P.ball((.12, .1, .1), (0, .98, -.47), col, 14, 8, pat='glass'); P.ball((.075, .075, .03), (0, .98, -.565), '#fff1cf', 14, 8, emit=1.0)
    P.tube([(-.32, 1.03, -.36), (0, 1.0, -.42), (.32, 1.03, -.36)], .016, '#2b2622', 7); [P.tube([(q * .24, 1.03, -.38), (q * .27, 1.22, -.42)], .006, '#2b2622', 5) or P.ball((.055, .035, .012), (q * .28, 1.24, -.42), '#2b2622', 10, 6) for q in (-1, 1)]
    P.ball((.145, .06, .33), (0, .76, .25), '#3a2620', 16, 8, pat='cloth', e=.6); P.ball((.11, .16, .26), (0, .62, -.52), col, 12, 8, e=.8) if False else P.ball((.09, .05, .24), (0, .48, -.58), col, 12, 8)
    if box: P.box((.46, .42, .42), (0, 1.03, .62), '#7d2f3a', 'cloth', .03, seg=2); P.box((.47, .05, .43), (0, 1.2, .62), '#e9dcc0', 'cloth', .01); P.lathe([(.09, 0), (.09, .004)], (0, 1.0, .832), '#e9dcc0', n=18, rot=(90, 0, 0))
parts = []
def P(name, at, parent=None, rot=(0, 0, 0)): q = Part(name, at, parent, rot); parts.append(q); return q
# Gennaro's moped: tarp over it
T = P('tarpmoped', (4.7, .12, 1.45), rot=(0, 74, 0)); moped(T, '#7d2f3a', False, .05)
t = P('tarp', (0, 0, 0), T); n = 34; prof = [(.2, 1.2), (.26, 1.05), (.32, .8), (.36, .5), (.42, .2)]; vs = [(0, 1.24, -.1)]
for j, (r, y) in enumerate(prof):
    for i in range(n): a = 2 * math.pi * i / n; w = 1 + .1 * j * .5 * math.sin(a * 7 + j); front = math.sin(a) < 0; vs.append((math.cos(a) * r * w, y - (.0 if front else .22 * (1 - j / 5)) + .02 * math.sin(a * 5), math.sin(a) * (r + .52) * w + .03))
t.put(vs, [[0, 1 + (i + 1) % n, 1 + i] for i in range(n)] + [[1 + j * n + i, 1 + j * n + (i + 1) % n, 1 + (j + 1) * n + (i + 1) % n, 1 + (j + 1) * n + i] for j in range(4) for i in range(n)], '#5d6f78', 'cloth', True)
m = P('moped', (2.2, 0, 5.2), rot=(0, 60, 0)); moped(m, '#c9803a')
l = P('binlid', (-3.0, 1.2, .64)); l.box((.78, .08, .76), (0, .04, .36), '#2b4159', bev=.03, seg=2)
b = P('backpack', (.95, .12, 1.0), rot=(0, -12, 0)); b.box((.46, .48, .36), (0, .25, 0), '#7d2f3a', 'cloth', .035, seg=2); b.box((.47, .05, .37), (0, .42, 0), '#e9dcc0', 'cloth', .01); b.lathe([(.1, 0), (.1, .005)], (0, .22, .181), '#e9dcc0', n=20, rot=(90, 0, 0)); [b.tube([(q * .13, .42, -.18), (q * .16, .3, -.27), (q * .13, .08, -.19)], .02, '#2b2622', 7) for q in (-1, 1)]
s = P('helmetwin', (cols[3], F[2] + .55, -.1)); s.ball((.17, .2, .05), (0, .42, 0), '#1a0f14', 18, 12); s.ball((.3, .4, .05), (0, 0, 0), '#1a0f14', 18, 10); s.box((.2, .09, .02), (0, .44, .04), '#5a4a3a', 'glass')
A = dict
bake_place('street', S, [], [
    [A(kind='POINT', at=(lx - .7, 4.33, lz + .8), power=430, size=.15)],
    [A(kind='POINT', at=(0, 2.45, .55), power=46, size=.1)],
    [A(kind='POINT', at=(cols[3], F[2] + .9, .6), power=30, size=.3), A(kind='POINT', at=(cols[1], F[1] + .9, .6), power=22, size=.3), A(kind='AREA', at=(0, 13, 9), power=420, size=9, look=(0, 2, 2))]],
    int(os.environ.get('LM', 1024)), int(os.environ.get('SAMPLES', 256)), (1, 1.2, 1.2), 3)
vertex_ao(parts); E = lambda i, at, st, r=.3: dict(id=i, at=at, st=st, r=r)
spots = [E('entrance', (0, 1.4, 0), (0, 1.6, 2.4), .7), E('plates', (1.35, 1.5, .06), (1.1, 1.6, 1.5), .3), E('windows', (0, 10.6, 0), (0, 1.6, 6.8), 1.5), E('bins', (-3.4, 1.0, 1.0), (-2.4, 1.55, 3.2), .6), E('moped', (4.6, .8, 1.4), (4.2, 1.55, 3.6), .6), E('lamp', (lx - .4, 4.4, lz + .5), (1.2, 1.6, 5.4), .6), E('road', (-14, 1.6, 7), (-.8, 1.6, 6.0), 1.6), E('step', (-.45, .2, .6), (-.4, 1.35, 2.3), .3)]
write('street.bin', [S, *parts], spots, dict(home=[0, 1.6, 5.6]))
