"""The small farm on the Propontis. blender -b -P garden.py -- <out dir> [giardino|cose]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from garden_parts import *
def ground(p, n):
    d = max(abs(p.x) - 2.55, abs(p.y + 1.2) - 2.55); q = Vector((p.x, p.y, 0))
    e = min(1, max(0, (d - .02 - .3 * noise.noise(q * .9)) / .28)); g = lin('#8a9a55').lerp(lin('#b3ab62'), min(1, max(0, .5 + 1.3 * noise.noise(q * .45 + Vector((4, 0, 0))))))
    if noise.noise(q * 1.7 + Vector((0, 8, 0))) > .22: g = g.lerp(lin('#6f8a4c'), .45)
    return lin('#cbb27c').lerp(g, e)


FNS['land'] = ground


def land():
    bm = bmesh.new(); nx, ny = 74, 62; X, Y = 15.6, 12.6; c = (0, .4); V = {}
    def inside(x, y):
        a = math.atan2(y / Y, x / X); r = ((abs(x) / (X / 2)) ** 5 + (abs(y) / (Y / 2)) ** 5) ** .2; return r + .035 * noise.noise(Vector((cos(a) * 2, sin(a) * 2, 3)))
    for i in range(nx + 1):
        for j in range(ny + 1):
            x, y = (i / nx - .5) * X, (j / ny - .5) * Y; r = inside(x, y)
            if r > 1: k = 1 / r; x, y = x * k, y * k
            z = .05 * noise.noise(Vector((x * .5, y * .5, 0))) * min(1, max(0, (max(abs(x) - 2.6, abs(y + 1.6) - 2.6)) * .7)) - (.10 * max(0, r - .9) / .1 if r > .9 else 0)
            V[i, j] = bm.verts.new((x + c[0], y + c[1], z))
    M = [paint('land', var=.10, scale=1.6)] * 3
    for i in range(nx):
        for j in range(ny):
            q = [V[i, j], V[i + 1, j], V[i + 1, j + 1], V[i, j + 1]]
            if len({(round(v.co.x, 3), round(v.co.y, 3)) for v in q}) < 4 or (q[1].co - q[0].co).cross(q[3].co - q[0].co).length < 1e-4: continue
            m = sum((v.co for v in q), Vector()) / 4; f = bm.faces.new(q); d = max(abs(m.x) - 2.55, abs(m.y + 1.2) - 2.55)
            f.material_index = 2 if d < .1 + .25 * noise.noise(m * .9) else (1 if noise.noise(m * .55 + Vector((4, 0, 0))) > .12 else 0)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context='VERTS')
    e = [x for x in bm.edges if x.is_boundary]; g = bmesh.ops.extrude_edge_only(bm, edges=e); vs = [v for v in g['geom'] if isinstance(v, bmesh.types.BMVert)]
    M.append(paint('#8c7358', '#c2a47c', var=.2, scale=1.6))
    for f in g['geom']:
        if isinstance(f, bmesh.types.BMFace): f.material_index = 3
    for v in vs: v.co = Vector((v.co.x * .985, v.co.y * .985, -.75)) + Vector((noise.noise(v.co) * .15, noise.noise(v.co + Vector((5, 0, 0))) * .15, 0))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return obj('land', bm, M, angle=40)


def tufts(n=120):
    r = random.Random(8); o = []
    while len(o) < n:
        x, y = r.uniform(-7.2, 7.2), r.uniform(-5.2, 6.1)
        if abs(x) < 2.7 and -4 < y < 1.5 or (x < -2.4 and 2 < y < 5) or (1 < x < 4.8 and 1.7 < y < 4.4): continue
        for k in range(4): o.append(leaf(r.uniform(.12, .24), .03, green(r.randrange(3)), (x, y, .0), (r.uniform(55, 80), 0, r.uniform(0, 360)), .3, .5, 1))
        if r.random() < .35: o += [ball(.028, paint(r.choice(['#f3e6c0', '#e9a24a', '#d97a6a']), kind='leaf'), (x + r.uniform(-.06, .06), y, r.uniform(.12, .2)), n=1)]
    return o


def house():
    pl = paint('#e6d2ae', '#f5e8cd', var=.06, scale=1.4); o = [box((3.1, 2.3, 1.75), pl, (0, 0, .87), bevel=.05, wear=False), box((3.3, 2.5, .16), stone(), (0, 0, .08), bevel=.03)]
    tr = plate([(-1.22, 0), (1.22, 0), (0, .88)], 3.02, pl, (0, 0, 1.72), (0, 0, 90), .02, False); o.append(tr)
    # roof: rows of clay tiles, front and back slopes
    T = [paint('#c96f43', '#b85d38', var=.16, scale=3), paint('#d98656', '#c0663e', var=.16, scale=3), paint('#a9552f', '#b8623a', var=.16, scale=3)]; r = random.Random(4)
    for s in (1, -1):
        for j in range(7):
            for i in range(12): t = j / 6.4; o.append(lathe([(.150, 0), (.135, .27)], T[r.randrange(3)], ((i - 5.5) * .29, -s * (1.42 - t * 1.40), 1.70 + t * .98), (-58 * s if s > 0 else 58, 0, 0), n=6, squash=.42, arc=360, caps=False))
    o += [tube([(-1.78, 0, 2.76), (0, 0, 2.80), (1.78, 0, 2.76)], .085, T[1], 8), box((.42, .42, .85), pl, (1.0, .45, 2.75), bevel=.03), box((.52, .52, .10), T[0], (1.0, .45, 3.2), bevel=.02)]
    # a door and windows, as every powerful lord should have
    o += [box((.86, .14, 1.36), wood(W3), (-.55, -1.15, .80), bevel=.02), box((.70, .08, 1.24), paint('#4f7f86', '#5f949a', var=.12), (-.55, -1.215, .78), bevel=.02), ball(.035, iron(), (-.30, -1.27, .80))] + [box((.62, .02, .035), paint('#3f6a70'), (-.55, -1.262, z), bevel=.004) for z in (.42, 1.12)]
    for x in (.62,):
        o += [box((.78, .12, .74), wood(W3), (x, -1.15, 1.08), bevel=.02), box((.60, .06, .56), paint('#f4cf82', kind='glow', var=.05), (x, -1.19, 1.08), bevel=.0), box((.05, .05, .56), wood(W3), (x, -1.225, 1.08), bevel=.006), box((.60, .05, .05), wood(W3), (x, -1.225, 1.08), bevel=.006)]
        o += [box((.30, .05, .74), paint('#4f7f86', '#5f949a', var=.12), (x + s * .56, -1.19, 1.08), (0, 0, s * 12), .015) for s in (1, -1)] + [box((.84, .22, .06), wood(W2), (x, -1.24, .68), bevel=.01)]
        o += [q for k in range(4) for q in bloom_anemone((x - .28 + k * .19, -1.25, .20), ['#d9503f', '#eeb23f'][k % 2], .75) if at(q, tuple(q.matrix_world.translation + Vector((0, 0, .70))), [math.degrees(a) for a in q.matrix_world.to_euler()]) or 1]
    return o


def skyline(y, base, c, n, seed, tall):
    """A far city as a painted cut-out: domes and slim towers over roofs."""
    r = random.Random(seed); P = [(-26, -1.2)]; x = -26
    while x < 26:
        w = r.uniform(.5, 1.5); h = base * r.uniform(.5, 1); P += [(x, h), (x + w, h)]; x += w
    o = [plate(P + [(26, -1.2)], .08, paint(c, var=.05), (0, y, -.6), bevel=0, wear=False)]
    for i in range(n):
        cx = -20 + 40 * (i + r.uniform(.2, .8)) / n; s = tall * r.uniform(.7, 1.25)
        o.append(plate([(cx + s * cos(radians(a)), base * .7 + s * .92 * sin(radians(a))) for a in range(0, 181, 12)] + [(cx - s, 0), (cx + s, 0)], .08, paint(c, var=.05), (0, y - .02, -.6), bevel=0, wear=False)); o.append(plate([(cx - .03, 0), (cx + .03, 0), (cx, s * .4)], .06, paint(c), (0, y - .02, base * .7 + s * .9 - .6), bevel=0, wear=False))
        for q in (-1.5, 1.5): o.append(plate([(cx + q * s - .07, 0), (cx + q * s + .07, 0), (cx + q * s + .07, s * 1.9), (cx + q * s, s * 2.3), (cx + q * s - .07, s * 1.9)], .06, paint(c, var=.05), (0, y - .03, -.6), bevel=0, wear=False))
    return o


def wave(i):
    P = [(-24, -1.4)]; n = 96
    for k in range(n + 1): x = -24 + 48 * k / n; P.append((x, .13 * abs(sin(x * 1.15 + i)) ** .7 + .03 * sin(x * .31 + i * 2)))
    return [plate(P + [(24, -1.4)], .10, paint(['#2f6f7c', '#3a7f8a', '#4a919a', '#63a5a8', '#7fb9b6'][i], ['#4f97a0', '#5ba6ac', '#73b8b8', '#8fcac4', '#a9d8ce'][i], var=.05), (0, 0, 0), bevel=0, wear=False)]


def garden():
    N = [join('land', [land()] + tufts())]
    r = random.Random(3); N.append(join('stones', [ball(r.uniform(.16, .26), stone(.16), (x + r.uniform(-.1, .1), y + r.uniform(-.1, .1), .0), (0, 0, r.uniform(0, 90)), (1.2, 1, .22), jitter=.15, seed=i) for i, (x, y) in enumerate([(-2.9, 1.75), (-2.3, 1.7), (-1.7, 1.75), (-1.1, 1.72), (-.5, 1.8), (.1, 1.75), (.7, 1.85), (1.3, 1.95), (-3.3, 1.3), (-3.4, .75), (2.7, .9), (2.75, .3), (2.8, -.4), (2.75, -1.1), (2.8, -1.8), (2.75, -2.5), (3.0, -3.1), (-2.75, -2.8), (-2.8, -2.1), (-2.8, -1.4), (-2.9, -.7)])]))
    N.append(join('house', shift(house(), (-4.0, 3.55, 0), 8), (-4, 3.55, 0)))
    smoke = [ball(.13 + i * .03, paint('#f3ead8', kind='cloth', var=.02), (0, 0, i * .3), jitter=.15, seed=i) for i in range(3)]
    N.append(join('smoke', shift(smoke, (-3.05, 4.15, 3.5)), (-3.05, 4.15, 3.5), tag='noao'))
    # the outdoor oven where Cunégonde will bake
    ov = [lathe([(.62, 0), (.62, .5), (.60, .52)], stone(), n=18), lathe([(.56, .5), (.55, .75), (.42, 1.0), (.18, 1.12), (0, 1.14)], paint('#d9a678', '#e9c49a', var=.1), n=18), plate([(-.2, 0), (.2, 0), (.2, .17), (.12, .27), (-.12, .27), (-.2, .17)], .12, paint('#2a1b18'), (0, -.53, .56), bevel=.0, wear=False), ball(.12, paint('#f08a3a', kind='glow'), (0, -.42, .62), scale=(1.2, .6, .5)), box((.62, .30, .06), stone(), (0, -.62, .52))]
    N.append(join('oven', shift(ov, (-6.1, 2.5, 0), 20), (-6.1, 2.5, 0)))
    # pergola of orange trees over the long table
    pg = [rod((x, y, 0), (x, y, 2.35), .06, wood(), .05) for x in (1.35, 5.05) for y in (1.95, 4.35)] + [rod((1.05, y, 2.38), (5.35, y, 2.38), .05, wood()) for y in (1.95, 4.35)] + [rod((x, 1.65, 2.46), (x, 4.65, 2.46), .035, wood(W2)) for x in (1.5, 2.4, 3.3, 4.2, 5.0)]
    fo = [foliage((x, y, 2.55 + .1 * (i % 2)), (.75, .62, .26), 130, [green(0), green(1), green(2)], .15, seed=i) for i, (x, y) in enumerate([(1.6, 4.2), (2.6, 4.3), (3.7, 4.2), (4.8, 4.1), (5.0, 3.1), (1.45, 3.1), (5.0, 2.1), (1.5, 2.15), (3.1, 3.7)])]
    fr = [ball(.075, paint('#e8892f', var=.08), (r.uniform(1.2, 5.3), y, r.uniform(2.18, 2.5))) for y in (1.8, 2.1, 4.0, 4.4, 4.2, 1.95, 4.1, 3.6, 2.0) for _ in range(2)]
    for x in (1.1, 5.35): pg += [tube([(x, 4.5, 0), (x + .06, 4.45, 1.1), (x - .1, 4.4, 2.4)], .09, bark(), 8, .05)]
    N.append(join('arbour', pg + fo + fr))
    tb = [box((3.0, .92, .075), wood(W2), (3.2, 3.05, .60), bevel=.02)] + [rod((3.2 + x, 3.05 + y, 0), (3.2 + x * .97, 3.05 + y, .58), .05, wood()) for x in (-1.15, 1.15) for y in (-.32, .32)]
    N.append(join('table', tb, (3.2, 3.05, 0)))
    for k, y in (('A', 2.32), ('B', 3.80)): N.append(join('panca' + k, [box((3.0, .30, .06), wood(), (3.2, y, .33), bevel=.015)] + [box((.07, .24, .32), wood(), (3.2 + x, y, .16)) for x in (-1.05, 1.05)], (3.2, y, 0)))
    # the well
    we = [lathe([(.50, 0), (.50, .52), (.56, .53), (.56, .62), (.40, .62), (.40, .15)], stone(.2), n=18, caps=False), lathe([(0, .36), (.41, .361)], paint('#3f8a96', kind='water'), n=18, caps=False)] + [rod((x, 0, .5), (x, 0, 1.5), .045, wood()) for x in (-.5, .5)] + [rod((-.62, 0, 1.36), (.62, 0, 1.36), .05, wood(W2)), tube([(0, 0, 1.35), (0, -.02, .95)], .012, paint('#d9c08a'), 5), lathe([(.10, .74), (.13, .95)], wood(), n=12)] + [box((1.35, .50, .05), paint('#b85d38', '#c96f43', var=.15), (0, s * .21, 1.62), (s * -36, 0, 0)) for s in (1, -1)]
    N.append(join('well', shift(we, (-4.2, -.55, 0), 15), (-4.2, -.55, 0)))
    # two poles and a line: the napkins come later
    N.append(join('line', [rod((4.5, -2.6, 0), (4.5, -2.6, 1.75), .05, wood()), rod((4.7, .55, 0), (4.7, .55, 1.75), .05, wood()), tube([(4.5, -2.6, 1.68), (4.58, -1.1, 1.52), (4.7, .55, 1.68)], .011, paint('#e6d6b0'), 5)]))
    for k in range(5): y = -2.2 + k * .56; N.append(join(f'panno{k}', [plate([(-.23, 0), (.23, 0), (.215, -.52), (-.22, -.50)], .014, paint(['#f6eedd', '#e9d5b0', '#f6eedd', '#d9a08a', '#f6eedd'][k], var=.03, kind='cloth'), (4.6, y, 1.55), (0, 0, 87), .004, False)] + [box((.03, .05, .09), wood(W2), (4.6, y + s * .18, 1.56)) for s in (1, -1)], (4.6, y, 1.55), tag='noao'))
    # Cacambo's cart, Giroflée's bench, the hives
    ca = [box((1.15, .72, .07), wood(), (0, 0, .46)), box((1.15, .05, .24), wood(W2), (0, .36, .62)), box((1.15, .05, .24), wood(W2), (0, -.36, .62)), box((.05, .72, .24), wood(W2), (-.57, 0, .62)), rod((.55, .28, .47), (1.35, .28, .55), .03, wood()), rod((.55, -.28, .47), (1.35, -.28, .55), .03, wood())]
    for s in (1, -1): ca += [tube([(-.12 + .36 * cos(radians(a)), s * .46, .37 + .36 * sin(radians(a))) for a in range(0, 361, 20)], .035, wood(W3), 6)] + [rod((-.12, s * .46, .37), (-.12 + .35 * cos(radians(a)), s * .46, .37 + .35 * sin(radians(a))), .016, wood(W2), n=5) for a in range(0, 360, 45)] + [ball(.06, wood(W3), (-.12, s * .48, .37))]
    N.append(join('cart', shift(ca, (3.9, -4.1, 0), 200), (3.9, -4.1, 0)))
    wb = [box((1.35, .55, .08), wood(W2), (0, 0, .62), bevel=.02)] + [rod((x, y, 0), (x, y, .6), .045, wood()) for x in (-.55, .55) for y in (-.18, .18)] + [box((.9, .16, .05), wood(W2, .2), (-.1, -.05, .69)), box((.22, .09, .09), wood(W3), (.2, -.05, .76)), box((.05, .03, .09), wood(W3), (.26, -.05, .84), (0, 20, 0))] + [tube([(-.4 + k * .1, -.16 - .03 * k, .67), (-.38 + k * .1, -.19 - .03 * k, .71), (-.42 + k * .1, -.18 - .03 * k, .73)], .012, wood(W2), 5) for k in range(4)]
    N.append(join('banco', shift(wb, (-5.3, -3.0, 0), 30), (-5.3, -3.0, 0)))
    for k, (x, y) in enumerate(((6.3, 1.2), (6.7, .3), (6.4, -.6))): N.append(join(f'arnia{k}', [box((.5, .5, .10), wood(), (x, y, .20)), rod((x - .16, y - .16, 0), (x - .16, y - .16, .2), .035, wood()), rod((x + .16, y + .16, 0), (x + .16, y + .16, .2), .035, wood()), lathe([(.24, .25), (.27, .32), (.25, .38), (.27, .44), (.24, .50), (.24, .56), (.19, .62), (.17, .67), (.09, .72), (0, .74)], paint('#d9ab5a', '#ecc97e', var=.14, scale=18), (x, y, 0), n=16), ball(.045, paint('#3a261c'), (x, y - .245, .32), scale=(1.2, .5, .7))], (x, y, 0)))
    # fence along the edge, cypress trees, a boat at the shore
    fe = []
    for k in range(30):
        a = 196 + k * 5.2; x, y = 7.25 * cos(radians(a)), .3 + 5.65 * sin(radians(a)); s = max(abs(cos(radians(a))), abs(sin(radians(a)))); x, y = x / s ** .55, .3 + (y - .3) / s ** .55
        if abs(x) < .9: continue
        fe.append(box((.10, .05, .62), wood(W2, .2), (x, y, .28), (0, 0, a + 90), bend=.02))
    N.append(join('fence', fe))
    cy = []
    for x, y, h in ((-6.8, 4.6, 3.1), (-6.2, 5.3, 2.6), (6.7, 4.9, 2.9), (-7.0, .8, 2.2)): cy += [rod((x, y, 0), (x, y, .4), .07, bark()), lathe([(.05, .22), (.36, .55), (.38, h * .42), (.24, h * .75), (0, h)], paint('#3f5a38', '#56753f', var=.25, scale=4), (x, y, 0), n=12, wave=.08, waves=6), foliage((x, y, h * .5), (.36, .36, h * .42), 150, [paint('#4f6b3c', kind='leaf'), paint('#64844a', kind='leaf')], .13, seed=int(h * 10))]
    N.append(join('cypress', cy))
    bo = [lathe([(.02, 0), (.32, .08), (.48, .30), (.50, .36), (.44, .36), (.28, .14), (0, .10)], paint('#a63d34', '#c4574a', var=.1), n=24, squash=.42, caps=False), box((.12, .40, .03), wood(W2), (.1, 0, .30)), box((.12, .36, .03), wood(W2), (-.18, 0, .30))]
    N.append(join('boat', bo, tag=None))
    sh = [plate([(-.9, 0), (.95, 0), (1.15, .34), (.7, .30), (-.7, .30), (-1.15, .40)], .10, paint('#7a5038', '#a06a45', var=.1), bevel=.01), rod((0, 0, .3), (0, 0, 1.9), .03, wood(), n=6), plate([(.05, .45), (.85, .55), (.05, 1.85)], .02, paint('#f1e3c4', var=.04, kind='cloth'), bevel=0, wear=False), plate([(-.05, .5), (-.7, .55), (-.05, 1.6)], .02, paint('#e3c794', var=.04, kind='cloth'), bevel=0, wear=False)]
    N.append(join('ship', sh, tag='noao'))
    N.append(join('sea', [box((130, 23, .02), paint('#4a949c', '#5aa3a8', var=.05), (0, 15.7, 0), bevel=0, wear=False), box((60, 26, .02), paint('#4a949c', var=.05), (-37, -8, .0), bevel=0, wear=False), box((60, 26, .02), paint('#4a949c', var=.05), (37, -8, .0), bevel=0, wear=False), box((16, 6, .02), paint('#e6cf9c', '#efdcae', var=.06), (0, -6.6, .0), bevel=0, wear=False), box((16, 14, .02), paint('#3f8a94', var=.05), (0, -16, -.01), bevel=0, wear=False)], tag='noao'))
    for i in range(5): N.append(join(f'wave{i}', wave(i), tag='noao'))
    N.append(join('city1', skyline(0, 1.1, '#c9a58c', 5, 3, .85), tag='noao')); N.append(join('city2', skyline(0, 1.7, '#d9bda2', 4, 9, 1.0), tag='noao'))
    N.append(join('cloud', [ball(.6 - .1 * abs(k), paint('#fbf1dc', var=.02, kind='cloth'), (k * .62, 0, .1 * (k % 2)), scale=(1.15, .25, .62), jitter=.05, seed=k) for k in range(-3, 4)], tag='noao'))
    return N


def things():
    N = []
    b = [box((1.22, .07, .24), wood(W2, .16), (0, s * .575, .11), bevel=.015, bend=.012) for s in (1, -1)] + [box((.07, 1.22, .24), wood(W2, .16), (s * .575, 0, .11), bevel=.015, bend=.012) for s in (1, -1)] + [box((.09, .09, .31), wood(W1), (x * .58, y * .58, .14), bevel=.012) for x in (1, -1) for y in (1, -1)]
    N.append(join('bed', b)); bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=12, y_segments=12, size=.54)
    for v in bm.verts: v.co.z = .17 + .028 * sin(v.co.y * 24) + .02 * noise.noise(v.co * 6)
    N.append(join('soil', [obj('soil', bm, paint('#5a3d2c', '#7d5a40', var=.25, scale=9), angle=50)] + [ball(.022, paint('#8a6a4e'), (rng.uniform(-.5, .5), rng.uniform(-.5, .5), .195), n=1) for _ in range(12)]))
    N.append(join('weeds', [leaf(rng.uniform(.10, .22), .05, green(rng.randrange(3)), (x + rng.uniform(-.08, .08), y + rng.uniform(-.08, .08), .18), (rng.uniform(25, 70), 0, rng.uniform(0, 360)), .2, .5, 1) for x, y in SPOTS for _ in range(6)]))
    for k, v in plants().items(): N.append(join(k, shift(v, (0, 0, .17), 0, 1)))
    # tools
    can = [lathe([(.13, 0), (.14, .02), (.13, .22), (.10, .25)], paint('#5f8f96', '#7fb0b2', var=.08, kind='gloss'), n=16), tube([(.11, 0, .06), (.22, 0, .16), (.32, 0, .27)], .025, paint('#5f8f96', kind='gloss'), 8, .018), ball(.045, iron(), (.33, 0, .28), scale=(.6, 1, 1)), tube([(-.12, 0, .06), (-.22, 0, .14), (-.18, 0, .26), (-.06, 0, .30), (.06, 0, .26)], .015, iron(), 6)]
    N.append(join('can', can)); N.append(join('drop', [lathe([(0, 0), (.018, .012), (.014, .03), (0, .055)], paint('#8fd0d6', kind='gloss'), n=7)]))
    bk = [lathe([(.15, 0), (.21, .16), (.225, .17), (.20, .165), (.14, .03), (0, .03)], paint('#a97a45', '#d3a566', var=.25, scale=24), n=20, wave=.02, waves=20, caps=False), tube([(.21, 0, .15), (.17, 0, .33), (0, 0, .40), (-.17, 0, .33), (-.21, 0, .15)], .016, paint('#b98a52'), 6)]
    N.append(join('basket', bk)); N.append(join('spade', [rod((0, 0, .25), (0, 0, 1.0), .02, wood(W2)), rod((-.07, 0, 1.0), (.07, 0, 1.0), .02, wood()), plate([(-.09, .28), (.09, .28), (.08, .08), (0, 0), (-.08, .08)], .02, paint('#8a8f92', kind='metal'), bevel=.005)]))
    for k, c in (('fiore', '#e98a6a'), ('erba', '#7a9a94'), ('frutto', '#e3b34a')): N.append(join('seme_' + k, [plate([(-.10, 0), (.10, 0), (.10, .24), (.05, .28), (-.05, .28), (-.10, .24)], .05, paint('#efe0bd', var=.05), bevel=.012), ball(.05, paint(c, kind='gloss'), (0, -.03, .12), scale=(1, .4, 1))]))
    # table and kitchen
    N.append(join('plate', [lathe([(.06, 0), (.13, .018), (.135, .022), (.06, .010), (0, .010)], paint('#f4ecd8', kind='gloss', var=.02), n=20, caps=False), lathe([(.118, .0175), (.124, .0205)], paint('#4f7f9a'), n=20, caps=False)]))
    N.append(join('cup', [lathe([(.035, 0), (.045, .02), (.05, .09), (.044, .09), (.038, .02), (0, .02)], paint('#c96f43', '#d98656', kind='gloss'), n=14, caps=False)]))
    N.append(join('goldcup', [lathe([(.05, 0), (.052, .01), (.014, .03), (.014, .08), (.05, .11), (.058, .18), (.05, .18), (.04, .12), (0, .10)], iron(), n=16, caps=False)]))
    N.append(join('bowl', [lathe([(.05, 0), (.13, .05), (.16, .11), (.145, .11), (.10, .05), (0, .03)], wood(W1), n=18, caps=False)]))
    N.append(join('jug', [lathe([(.06, 0), (.11, .06), (.115, .14), (.06, .22), (.07, .28), (.06, .28), (.045, .22), (0, .20)], paint('#d9c9a4', '#efe2c2', kind='gloss'), n=16, caps=False), tube([(.10, 0, .10), (.18, 0, .16), (.15, 0, .24), (.06, 0, .25)], .014, paint('#d9c9a4', kind='gloss'), 6)]))
    N.append(join('bread', [ball(.13, paint('#b8743a', '#dba25a', var=.15, scale=9), (0, 0, .07), scale=(1.4, .85, .62), jitter=.05)] + [box((.012, .16, .012), paint('#f0cf95'), (x, 0, .148 - abs(x) * .12), (0, 0, 25), bevel=.0) for x in (-.09, -.02, .05)]))
    N.append(join('candied', [lathe([(.05, 0), (.14, .03), (.15, .04), (0, .035)], paint('#f4ecd8', kind='gloss'), n=18, caps=False)] + [tube([(x, y, .05), (x + .03, y + .01, .075 + z), (x + .06, y + .03, .05 + z)], .017, paint(['#e9b83f', '#dba83a', '#c9c25a'][i % 3], kind='gloss'), 6) for i, (x, y, z) in enumerate([(-.09, -.05, 0), (-.03, -.08, 0), (.02, -.03, 0), (-.08, .03, 0), (-.01, .05, 0), (-.05, -.02, .03), (.01, .0, .035)])]))
    N.append(join('pistaches', [lathe([(.05, 0), (.13, .05), (.14, .06), (0, .05)], wood(W1), n=18, caps=False)] + [ball(.022, paint(['#a9b46a', '#cbb08a', '#d9a08a'][i % 3]), (.085 * cos(i * 2.4) * (i / 22) ** .5, .085 * sin(i * 2.4) * (i / 22) ** .5, .068 + .012 * (i < 8)), scale=(1, .75, .75), n=1) for i in range(22)]))
    N.append(join('tart', [lathe([(.10, 0), (.15, .02), (.165, .05), (.15, .05), (0, .04)], paint('#c98a48', '#e3b36e', var=.12), n=24, wave=.02, waves=14, caps=False)] + [ball(.032, paint(['#e8892f', '#f0cf4a', '#c4384a'][i % 3], kind='gloss'), (.10 * cos(i * 2.4) * (i / 13) ** .5, .10 * sin(i * 2.4) * (i / 13) ** .5, .052), scale=(1, 1, .6), n=1) for i in range(13)]))
    N.append(join('soup', [lathe([(.05, 0), (.13, .05), (.16, .11), (.145, .11), (.13, .09), (0, .09)], [paint('#4f7f9a', kind='gloss')] * 4 + [paint('#a9b86a', var=.15, scale=20)], n=18, caps=False)]))
    N.append(join('vase', [lathe([(.05, 0), (.08, .05), (.06, .14), (.05, .17), (.065, .20)], paint('#4f7f9a', '#6f9fb4', kind='gloss'), n=14, caps=False)] + shift(sum([bloom_tulip((.05 * cos(a), .05 * sin(a), .20), c, .8) for a, c in ((0, '#d9503f'), (2.1, '#eeb23f'), (4.2, '#e98a6a'))], []), (0, 0, .14))))
    N.append(join('honey', [lathe([(.05, 0), (.075, .03), (.075, .11), (.05, .14), (.055, .15), (0, .15)], paint('#d98f2a', '#efb548', kind='gloss'), n=14), lathe([(.06, .15), (.045, .18), (0, .185)], paint('#f1e3c4', kind='cloth'), n=14)]))
    N.append(join('sugar', [lathe([(.09, 0), (.095, .02), (.05, .22), (.02, .29), (0, .30)], paint('#f3efe6', var=.02), n=18), lathe([(.098, 0), (.088, .08)], paint('#3f5f8a', kind='cloth'), n=18, caps=False)]))
    # ornaments the household can make or buy, each at the origin
    N.append(join('o_panchina', [box((1.1, .34, .05), wood(W2), (0, 0, .34)), box((1.1, .05, .18), wood(W2), (0, .17, .62), (-8, 0, 0))] + [box((.06, .34, .34), wood(), (x, 0, .17)) for x in (-.45, .45)] + [box((.05, .05, .42), wood(), (x, .17, .52), (-8, 0, 0)) for x in (-.45, .45)]))
    N.append(join('o_lanterne', [tube([(-.9, 0, 0), (-.9, 0, 1.5)], .035, wood(), 6), tube([(.9, 0, 0), (.9, 0, 1.5)], .035, wood(), 6), tube([(-.9 + .2 * i, 0, 1.48 - .22 * (1 - ((i - 4.5) / 4.5) ** 2)) for i in range(10)], .01, paint('#e6d6b0'), 5)] + [lathe([(.03, -.20), (.075, -.15), (.075, -.07), (.03, -.02)], paint(c, kind='glow'), (x, 0, 1.33 + .1 * abs(x)), n=12) for x, c in ((-.6, '#f0b45a'), (-.2, '#e98a5a'), (.2, '#f3d27a'), (.6, '#e98a5a'))]))
    N.append(join('o_fontana', [lathe([(.55, 0), (.58, .22), (.50, .22), (.48, .10), (0, .10)], stone(), n=20, caps=False), lathe([(0, .17), (.49, .171)], paint('#6fb4b8', kind='water'), n=20, caps=False), lathe([(.10, .10), (.07, .3), (.07, .55), (.26, .64), (.28, .68), (0, .64)], stone(), n=16, caps=False), ball(.07, stone(), (0, 0, .74))]))
    N.append(join('o_meridiana', [lathe([(.16, 0), (.10, .1), (.09, .55), (.24, .62), (.24, .67), (0, .67)], stone(), n=14), plate([(0, 0), (.20, 0), (0, .16)], .015, iron(), (-.06, 0, .67), (0, 0, 90), .003, False)]))
    N.append(join('o_altalena', [rod((s * .55, y, 0), (s * .55, 0, 1.75), .04, wood(), n=7) for s in (1, -1) for y in (-.35, .35)] + [rod((-.65, 0, 1.73), (.65, 0, 1.73), .045, wood(), n=7)])); N.append(join('o_sedile', [tube([(s * .24, 0, 1.70), (s * .24, 0, .45)], .012, paint('#d9c08a'), 5) for s in (1, -1)] + [box((.60, .24, .04), wood(W2), (0, 0, .44))], (0, 0, 1.73), tag=None))
    N.append(join('o_casetta', [rod((0, 0, 0), (0, 0, 1.3), .04, wood(), n=7), box((.34, .30, .30), paint('#c9764a', '#dd9060', var=.1), (0, 0, 1.45)), ball(.055, paint('#2a1b18'), (0, -.15, 1.47), scale=(1, .4, 1))] + [box((.30, .40, .04), paint('#4f7f86'), (s * .11, 0, 1.66), (0, s * 38, 0)) for s in (1, -1)]))
    N.append(join('o_vasi', [q for x, k in ((-.4, 1), (.05, .8), (.42, .9)) for q in shift([lathe([(.11, 0), (.17, .24), (.19, .25), (.19, .30), (.15, .30)], paint('#b8623a', '#d08a5a', var=.12), n=14)] + sum([bloom_rose((.06 * cos(a), .06 * sin(a), .28), ('#c4384a', '#e0637a'), 1) for a in (0, 2, 4)], []), (x, 0, 0), 0, k)]))
    N.append(join('o_palets', [box((1.5, .55, .03), paint('#c9b07a', var=.1), (0, 0, .015)), rod((.5, 0, 0), (.5, 0, .3), .02, iron(), n=6)] + [lathe([(.07, 0), (.07, .03), (0, .03)], paint(c, kind='gloss'), (x, y, .03 + z), n=10) for x, y, z, c in ((.42, .08, 0, '#e3b34a'), (.35, -.1, 0, '#2f9a6e'), (.58, .05, 0, '#c4384a'), (.44, .05, .03, '#e3b34a'))]))
    # keepsakes and small things
    N.append(join('fazzoletto', [plate([(-.15, 0), (0, .03), (.15, 0), (.08, -.24), (-.06, -.27)], .012, paint('#f9f2e4', var=.02, kind='cloth'), bevel=.003, wear=False), box((.05, .016, .05), paint('#c4574a'), (.04, -.002, -.16), (0, 20, 0), 0, wear=False)]))
    N.append(join('bee', [ball(.026, paint('#e9b23f'), scale=(1.4, 1, 1), n=1), ball(.024, paint('#2a2027'), (-.014, 0, 0), scale=(.5, 1.06, 1.06), n=1), leaf(.05, .03, paint('#fbf6ea', kind='gloss'), (0, .01, .02), (40, 0, 20), 0, 0, 1), leaf(.05, .03, paint('#fbf6ea', kind='gloss'), (0, -.01, .02), (40, 0, 160), 0, 0, 1)], tag='noao'))
    N.append(join('pebble', [ball(.09, paint('#e3b03f', '#f3cf6a', kind='metal'), (0, 0, .05), scale=(1.2, 1, .7), jitter=.2)])); N.append(join('book', [box((.24, .32, .05), paint('#8a3f36'), (0, 0, .03)), box((.22, .31, .036), paint('#f4ead0'), (.012, 0, .03), bevel=0)]))
    red = paint('#8f3438', '#a63d3f', var=.1, kind='cloth')
    N.append(join('scatolina', [box((.78, .50, .74), wood(W3), (0, 0, .93), bevel=.025), box((.86, .58, .06), wood(W2), (0, 0, 1.33), bevel=.015), box((.86, .58, .05), wood(W2), (0, 0, .55), bevel=.015)] + [tube([(x, y, .56), (x * 1.25, y * 1.3, 0)], .03, wood(), 7) for x in (-.33, .33) for y in (-.2, .2)] + [plate([(-.27, .66)] + [(.27 * cos(radians(180 - a)), .98 + .2 * sin(radians(a))) for a in range(0, 181, 20)] + [(.27, .66)], .02, paint('#f0c67a', '#f7dda0', kind='glow'), (0, -.252, 0), bevel=0, wear=False), tube([(-.29, -.265, .64)] + [(.29 * cos(radians(180 - a)), -.265, .98 + .22 * sin(radians(a))) for a in range(0, 181, 15)] + [(.29, -.265, .64), (-.29, -.265, .64)], .02, iron(), 6)] + [lathe([(.05, 0), (.045, .30), (.03, .46)], red, (q * .24, -.27, .65), n=8, squash=.5, caps=False) for q in (1, -1)] + [lathe([(0, 0), (.07, 0), (.06, .03), (0, .035)], iron(), (0, -.30, 1.25), (90, 0, 0), n=14)] + [plate([(-.012, .08), (.012, .08), (0, .13)], .012, iron(), (0, -.30, 1.25), (0, a, 0), 0, False) for a in range(0, 360, 45)]))
    N.append(join('letter', [box((.30, .20, .015), paint('#f1e3c4', var=.03), (0, 0, .01), bevel=0, wear=False), lathe([(.035, 0), (.03, .012), (0, .014)], paint('#a63d34', kind='gloss'), (0, 0, .018), n=12)]))
    N.append(join('sorbet', [lathe([(.05, 0), (.052, .01), (.014, .03), (.014, .07), (.08, .11), (.09, .14), (0, .13)], paint('#9fc4c4', kind='gloss'), n=16, caps=False), ball(.045, paint('#f4e6a8'), (-.025, 0, .165), n=2), ball(.045, paint('#e9b0a0'), (.035, .01, .16), n=2), ball(.04, paint('#cfd99a'), (0, -.03, .20), n=2)]))
    N.append(join('polenta', [box((.42, .30, .03), wood(W1), (0, 0, .02), bevel=.01), lathe([(.14, 0), (.13, .05), (0, .06)], paint('#e9b83f', '#f0cf6a', var=.08), (0, 0, .035), n=20)]))
    N.append(join('gull', [ball(.05, paint('#f6f0e2'), scale=(1.7, .8, .8), n=1), ball(.03, paint('#f6f0e2'), (.08, 0, .02), n=1), leaf(.24, .08, paint('#e9e2d2'), (0, .02, .02), (8, 0, 0), .1, -.2), leaf(.24, .08, paint('#e9e2d2'), (0, -.02, .02), (8, 0, 180), .1, -.2)], tag='noao'))
    N.append(join('star', [plate([(cos(radians(90 + i * 36)) * (.13 if i % 2 == 0 else .058), sin(radians(90 + i * 36)) * (.13 if i % 2 == 0 else .058)) for i in range(10)], .03, paint('#f6cf6a', kind='glow'), bevel=.006, wear=False)], tag='noao'))
    return N


for k, f in (('giardino', garden), ('cose', things)):
    if only and k not in only: continue
    reset(); n = f()
    if k == 'cose':  # each alone: the shade of one must not fall on the next
        for j, q in enumerate(n):
            d = Vector(((j % 12) * 5, (j // 12) * 5, 0))
            for o in flat(q['parts']): o.matrix_world = Matrix.Translation(d) @ o.matrix_world
            q['pivot'] = q['pivot'] + d
    export(os.path.join(out, k + '.bin'), n, rays=20, reach=.9 if k == 'giardino' else .5, strength=.72, zero=k == 'cose')
