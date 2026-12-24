"""Street furniture, trees, people, vehicles. All invented and unbranded; everything here is drawn many times.
    blender -b --factory-startup -P blender/life.py -- [things people trees traffic]"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from bike import solid, curve
IRON = 0x2b312f; GREYST = 0xa29c90; WOOD = 0x8a6242; CORTEN = 0x7d4527; TERRA = 0xb5683f; GRASS = 0x5f7a3a; WHITE = 0xe9e5da
def tinted(m, on=True): m.tint = on; return m

def things():
    out = []
    # wall lantern on an iron bracket: the wall is at y=0, the street towards -y
    m = Mesh('lantern'); m.box(-.05, .05, -.03, 0, 4.0, 4.7, IRON, 'dark', True); m.tube(curve([(0, -.02, 4.62), (0, -.30, 4.72), (0, -.62, 4.68), (0, -.78, 4.60)], 4), .018, IRON, 'dark', 6); m.tube(curve([(0, -.02, 4.12), (0, -.22, 4.22), (0, -.34, 4.45), (0, -.50, 4.69)], 4), .012, IRON, 'dark', 5)
    c = (0, -.80); sq = lambda r, z: [(c[0] - r, c[1] - r), (c[0] + r, c[1] - r), (c[0] + r, c[1] + r), (c[0] - r, c[1] + r)]
    m.prism(sq(.10, 0), 4.05, 4.10, IRON, 'dark'); m.glow = 249; m.prism(sq(.095, 0), 4.10, 4.42, 0xf6e7c4, 'enamel', scale=1.55); m.glow = 0; m.prism(sq(.17, 0), 4.42, 4.45, IRON, 'dark'); m.prism(sq(.165, 0), 4.45, 4.60, IRON, 'dark', scale=.3); [m.tube([(sx * .098, c[1] + sy * .098, 4.10), (sx * .15, c[1] + sy * .15, 4.42)], .008, IRON, 'dark', 4) for sx in (-1, 1) for sy in (-1, 1)]; out.append(finish(m, reach=.3, ground=False))
    m = Mesh('lamp'); m.lathe([(.11, 0), (.11, .5), (.07, .62), (.055, 6.4)], 10, 0x59625f, 'enamel'); m.tube(curve([(0, 0, 6.3), (0, -.25, 6.85), (0, -.95, 7.05)], 5), .035, 0x59625f, 'enamel', 7); m.box(-.12, .12, -1.45, -.85, 6.98, 7.08, 0x59625f, 'enamel', True); m.glow = 249; m.slab = None; m.add([(-.09, -1.4, 6.975), (.09, -1.4, 6.975), (.09, -.9, 6.975), (-.09, -.9, 6.975)], [(3, 2, 1, 0)], 0xf6efdc, 'enamel'); m.glow = 0; out.append(finish(m, reach=.3))
    m = Mesh('bench'); [m.box(-.85, .85, -.02 + i * .085, .05 + i * .085, .43, .465, WOOD, 'planks', True) for i in range(5)]; [m.box(-.85, .85, .425 + i * .02, .45 + i * .02, .56 + i * .12, .65 + i * .12, WOOD, 'planks', True) for i in range(3)]
    for s in (-.68, .68): m.tube([(s, .02, 0), (s, .03, .42), (s, .40, .42), (s, .47, .92)], .022, IRON, 'dark', 6); m.tube([(s, .40, .42), (s, .44, 0)], .022, IRON, 'dark', 6)
    out.append(finish(m, reach=.4))
    def shrub(m, x, y, z, r, col, n=26, seed=1):
        rnd = random.Random(seed); V, F = solid([((x + rnd.uniform(-r, r) * .6, y + rnd.uniform(-r, r) * .6, z + rnd.uniform(0, r)), (x + rnd.uniform(-r, r) * .6, y + rnd.uniform(-r, r) * .6, z + rnd.uniform(.2, 1.2) * r), r * .42, r * .32) for _ in range(n // 3)], r * .16, n * 14, 1); m.add([tuple(v) for v in V], F, col, 'hedge', smooth=True)
    m = Mesh('planter'); m.box(-.62, .62, -.24, .24, .03, .56, CORTEN, 'sheet'); m.box(-.58, .58, -.20, .20, .5, .52, 0x4b3a2a, 'plaster'); shrub(m, -.3, 0, .55, .26, 0x6b8544); shrub(m, .28, 0, .55, .30, 0x5a7a40, seed=2); shrub(m, 0, .02, .55, .22, 0x7d9150, seed=3); out.append(finish(m, reach=.5))
    m = Mesh('pot'); m.lathe([(.13, 0), (.15, .02), (.21, .34), (.235, .35), (.235, .40), (.20, .40), (.19, .36)], 16, TERRA, 'trim'); shrub(m, 0, 0, .40, .26, 0x5f8046, seed=5); out.append(finish(m, reach=.4))
    m = Mesh('table'); m.lathe([(.001, .735), (.33, .735), (.335, .725), (.33, .712), (.02, .71)], 20, 0xcfcac0, 'trim'); m.cyl(0, 0, .02, .71, .025, IRON, 'dark', 8); m.lathe([(.22, 0), (.22, .02), (.03, .05)], 16, IRON, 'dark'); m.lathe([(.001, .738), (.055, .738), (.06, .748)], 12, WHITE, 'enamel', (.12, .05, 0)); m.lathe([(.022, .748), (.032, .80), (.028, .80), (.02, .75)], 12, WHITE, 'enamel', (.12, .05, 0)); m.lathe([(.024, .738), (.03, .86), (.027, .86)], 12, 0xc9792e, 'enamel', (-.10, -.08, 0)); m.box(-.16, -.02, .08, .24, .736, .742, WHITE, 'trim'); out.append(finish(m, reach=.4))
    m = Mesh('chair')
    for sx in (-.2, .2): m.tube([(sx, -.2, 0), (sx, -.18, .45)], .012, IRON, 'dark', 6); m.tube([(sx, .22, 0), (sx, .18, .45), (sx, .24, .85)], .012, IRON, 'dark', 6)
    [m.box(-.21, .21, -.20 + i * .08, -.14 + i * .08, .45, .465, 0x6f7d5c, 'planks', True) for i in range(5)]; [m.box(-.2, .2, .185 + i * .015, .20 + i * .015, .58 + i * .1, .64 + i * .1, 0x6f7d5c, 'planks', True) for i in range(3)]; out.append(finish(m, reach=.4))
    m = Mesh('parasol'); m.cyl(0, 0, 0, 2.5, .022, WOOD, 'planks', 8); m.lathe([(.26, 0), (.26, .07), (.05, .1)], 14, GREYST, 'trim'); tinted(m); n = 8; P = [(0, 0, 2.62)] + [(1.45 * math.cos(2 * pi * i / n), 1.45 * math.sin(2 * pi * i / n), 2.16) for i in range(n)] + [(1.45 * math.cos(2 * pi * i / n), 1.45 * math.sin(2 * pi * i / n), 1.98) for i in range(n)]
    m.add(P, [(0, 1 + i, 1 + (i + 1) % n) for i in range(n)] + [(1 + n + i, 1 + n + (i + 1) % n, 1 + (i + 1) % n, 1 + i) for i in range(n)], (128, 128, 128), 'leather'); m.add([(x, y, z - .01) for x, y, z in P], [(0, 1 + (i + 1) % n, 1 + i) for i in range(n)] + [(1 + i, 1 + (i + 1) % n, 1 + n + (i + 1) % n, 1 + n + i) for i in range(n)], (90, 90, 90), 'leather'); out.append(finish(m, reach=.6))
    m = Mesh('bollard'); m.lathe([(.085, 0), (.085, .08), (.06, .11), (.055, .72), (.075, .74), (.075, .78), (.05, .84), (.001, .88)], 12, IRON, 'enamel'); out.append(finish(m, reach=.3))
    m = Mesh('bin'); m.lathe([(.20, .22), (.21, .24), (.22, .80), (.24, .82), (.24, .86), (.19, .86)], 14, 0x3e4a43, 'enamel', (0, -.25, 0)); m.cyl(0, 0, 0, 1.0, .03, IRON, 'dark', 8); out.append(finish(m, reach=.3))
    m = Mesh('cat'); V, F = solid([((0, .10, .11), (0, -.02, .24), .085, .065), ((0, -.02, .24), (0, -.06, .33), .055, .05), ((0, -.075, .37), (0, -.095, .37), .052, .045), ((-.03, -.07, .42), (-.036, -.07, .435), .014, .006), ((.03, -.07, .42), (.036, -.07, .435), .014, .006), ((-.03, -.07, .2), (-.03, -.10, .015), .022, .017), ((.03, -.07, .2), (.03, -.10, .015), .022, .017), ((0, .17, .04), (.12, .16, .025), .02, .018), ((.12, .16, .025), (.17, .04, .022), .018, .014), ((-.05, .1, .05), (-.07, 0, .03), .05, .025), ((.05, .1, .05), (.07, 0, .03), .05, .025)], .012, 900, 2); tinted(m); m.add([tuple(v) for v in V], F, (128, 128, 128), 'leather', smooth=True); out.append(finish(m, reach=.2))
    m = Mesh('dove'); V, F = solid([((0, .05, .10), (0, -.05, .13), .045, .042), ((0, -.07, .16), (0, -.085, .205), .024, .021), ((0, -.10, .205), (0, -.125, .2), .010, .004), ((0, .08, .10), (0, .17, .09), .028, .016)], .011, 340, 2); m.add([tuple(v) for v in V], F, 0x8b8f98, 'leather', smooth=True); [m.tube([(s, 0, .08), (s, -.01, 0)], .005, 0xb5604a, 'leather', 4) for s in (-.02, .02)]; out.append(finish(m, reach=.1))
    m = Mesh('laundry'); m.tube([(-1.6, 0, 0), (1.6, 0, 0)], .006, 0xd8d8d0, 'leather', 4); rnd = random.Random(2)
    for i, (w, h, c) in enumerate(((.5, .8, 0xe9e6dd), (.35, .55, 0x7f97ab), (.5, .7, 0xd9b9a0), (.28, .4, 0xb5524a), (.5, .85, 0xe4dfcf))): x = -1.35 + i * .62; Q = [(x, .01, 0), (x + w, .01, 0), (x + w * .98, .04, -h * .5), (x + .01, -.02, -h * .5), (x + w, -.01, -h), (x, .02, -h)]; m.add(Q, [(3, 2, 1, 0), (5, 4, 2, 3), (0, 1, 2, 3), (3, 2, 4, 5)], c, 'leather', smooth=True)
    out.append(finish(m, reach=.3, ground=False)); m = Mesh('kiosk'); o = [(1.5 * math.cos(pi / 4 * i + pi / 8), 1.5 * math.sin(pi / 4 * i + pi / 8)) for i in range(8)]; m.prism(o, 0, .9, 0x3d5a4a, 'planks'); m.prism([(x * .96, y * .96) for x, y in o], .9, 2.2, 0xb9b3a4, 'shop'); m.prism(o, 2.2, 2.55, 0x3d5a4a, 'enamel'); m.prism([(x * 1.25, y * 1.25) for x, y in o], 2.55, 3.3, 0x6b7f74, 'sheet', scale=.12); out.append(finish(m, reach=1)); m = Mesh('fountain'); m.lathe([(.16, 0), (.16, .12), (.12, .16), (.105, .95), (.14, 1.0), (.12, 1.1), (.03, 1.2), (.001, 1.24)], 14, 0x35503f, 'enamel'); m.tube([(0, -.10, .82), (0, -.2, .84), (0, -.24, .78)], .016, 0xc89a48, 'chrome', 8); m.lathe([(.001, .02), (.17, .02), (.2, .08), (.22, .08), (.22, 0)], 16, GREYST, 'trim', (0, -.3, 0)); out.append(finish(m, reach=.4))
    save('things', out)

def forward(m):
    """Turns a figure modelled facing -y to face +y, the way it moves in the game (-z there), keeping left and right."""
    m.v = [Vector((v.x, -v.y, v.z)) for v in m.v]
    for f in m.f: f['i'] = tuple(f['i'])[::-1]; f['uv'] = list(f['uv'])[::-1] if f['uv'] else f['uv']
    return m
def person(name, coat, legs, shoes, hair, skirt=0.0, hat=None, bag=None, pose='walk', scarf=None, build=1.0, fine=1.0):
    """Parts: 0 trunk and head, 1/2 thighs, 3/4 shins, 5/6 upper arms, 7/8 forearms. Pivots are fixed: see js/render/people.js."""
    m = Mesh(name); k = build; SK = 0xc08c6e; body = [((s * .045, 0, .86 if not skirt else .95), (s * .035, 0, 1.12), .118 * k, .100 * k) for s in (-1, 1)] + [((s * .035, 0, 1.12), (s * .055, 0, 1.33), .100 * k, .112 * k) for s in (-1, 1)] + [((-.135 * k, .005, 1.385), (.135 * k, .005, 1.385), .062, .062), ((0, .005, 1.40), (0, 0, 1.45), .075, .058)]; low = [((-.05, 0, .93), (.05, 0, .93), .105 * k, .105 * k)]
    if skirt: body += [((s * .045, 0, .98), (s * .075, .0, .98 - skirt), .118 * k, .135 * k) for s in (-1, 1)]
    def blob(sh, col, lay, vox=.022, n=420, part=0, tint=False): V, F = solid(sh, vox / fine ** .5, int(n * fine), 3); m.part = part; m.tint = tint; m.add([tuple(v) for v in V], F, (128, 128, 128) if tint else col, lay, smooth=True); m.part = 0; m.tint = False
    blob(body, coat, 'leather', .026, 520, 0, True)
    if not skirt: blob(low, legs, 'leather', .03, 160)
    blob([((0, 0, 1.44), (0, -.01, 1.50), .052, .05), ((0, -.012, 1.585), (0, -.008, 1.655), .064, .082), ((0, -.082, 1.60), (0, -.094, 1.592), .012, .013), ((0, -.045, 1.545), (0, -.05, 1.555), .042, .044), ((-.080, .008, 1.61), (.080, .008, 1.61), .016, .016)], SK, 'skin', .013, 520)
    for s in (-1, 1):   # a face, just enough of one
        m.sphere((s * .030, -.0755, 1.628), .0125, 0xe8e0d6, 'leather', 8, 6); m.sphere((s * .030, -.0835, 1.628), .0068, 0x2a201b, 'leather', 6, 5); m.tube([(s * .016, -.0875, 1.647), (s * .031, -.0865, 1.652), (s * .046, -.0745, 1.647)], .0035, 0x4a3426 if hair != 0xb9b4ab else 0x9a948a, 'leather', 4)
    m.tube([(-.020, -.0835, 1.566), (0, -.0915, 1.563), (.020, -.0835, 1.566)], .0045, 0x9a5548, 'skin', 5)
    if hair is not None: blob([((0, .018, 1.655), (0, .016, 1.678), .084, .080), ((0, .045, 1.565), (0, .036, 1.64), .052, .074)] + ([((0, .06, 1.46), (0, .055, 1.6), .065, .08)] if skirt or name == 'woman' else []), hair, 'leather', .018, 260)
    if hat: m.lathe([(.145, 1.692), (.14, 1.702), (.092, 1.708), (.086, 1.775), (.055, 1.79), (.001, 1.785)], 14, hat, 'leather', (0, .005, 0))
    if scarf: m.tube([(.085 * math.cos(2 * pi * i / 12), -.005 + .08 * math.sin(2 * pi * i / 12), 1.455 + .01 * math.sin(i)) for i in range(12)], .034, scarf, 'leather', 6, close=True)
    for s, th, sh, ua, fa in ((-1, 1, 3, 5, 7), (1, 2, 4, 6, 8)):
        blob([((s * .085, 0, .93), (s * .09, 0, .50), .082 * k, .055)], legs, 'leather', .022, 200, th); blob([((s * .09, 0, .50), (s * .09, .01, .10), .053, .036)], legs if skirt < .3 else 0x3c3634, 'leather', .018, 170, sh); blob([((s * .09, .035, .045), (s * .092, -.13, .035), .040, .034)], shoes, 'leather', .015, 130, sh)
        blob([((s * .19 * k, 0, 1.37), (s * .225 * k, .015, 1.11), .056, .045)], coat, 'leather', .018, 170, ua, True); blob([((s * .225 * k, .015, 1.11), (s * .235 * k, -.02, .90), .043, .034)], coat, 'leather', .016, 140, fa, True); blob([((s * .235 * k, -.025, .87), (s * .235 * k, -.045, .80), .032, .024)], SK, 'skin', .012, 110, fa)
    if bag: m.part = 7; m.box(-.30, -.18, -.16, .12, .48, .72, bag, 'leather', True); m.tube([(-.24, -.10, .72), (-.236, -.02, .82), (-.24, .06, .72)], .008, bag, 'leather', 4); m.part = 0
    return finish(forward(m), reach=.35, ground=False, rays=16)
def people():
    out = [person('man', 0, 0x3b3f49, 0x2e2622, 0x3a2c22), person('woman', 0, 0x2f3038, 0x4a3328, 0x5a3a24, skirt=.38, bag=0x7a4b2c, build=.92), person('elder', 0, 0x5a5348, 0x2e2622, 0xb9b4ab, hat=0x5d5648, build=1.04), person('girl', 0, 0x4a5f7a, 0xd9d4c8, 0x8a5a34, build=.86, scarf=0xc9a24a)]
    # the simpler bicycle everybody else rides
    m = Mesh('bike'); X = Vector((1, 0, 0)); C = 0x7d8488
    for y in (-.54, .54): m.tube([(0, y + .335 * math.cos(2 * pi * i / 22), .35 + .335 * math.sin(2 * pi * i / 22)) for i in range(22)], .017, 0x1f1f20, 'leather', 5, close=True); m.lathe([(.318, -.010), (.300, 0), (.318, .010)], 22, C, 'chrome', (0, y, .35), axis=X); [m.tube([(0, y, .35), (0, y + .30 * math.cos(2 * pi * i / 10), .35 + .30 * math.sin(2 * pi * i / 10))], .003, C, 'chrome', 3, caps=False) for i in range(10)]
    m.tint = True; T = lambda a, b, r=.015: m.tube([a, b], r, (128, 128, 128), 'enamel', 7); T((0, .30, .93), (0, .347, .785), .018); T((0, .345, .80), (0, -.08, .29)); T((0, .30, .88), (0, -.14, .47)); T((0, -.08, .29), (0, -.285, .86)); [T((s * .01, -.09, .29), (s * .055, -.54, .35), .009) for s in (-1, 1)]; [T((s * .01, -.27, .78), (s * .055, -.54, .35), .008) for s in (-1, 1)]; [T((s * .02, .35, .77), (s * .055, .54, .35), .010) for s in (-1, 1)]; m.tint = False
    m.tube(curve([(-.28, .08, 1.08), (-.26, .24, 1.10), (0, .31, 1.09), (.26, .24, 1.10), (.28, .08, 1.08)], 4), .011, C, 'chrome', 6); T2 = m.tube([(0, .295, .93), (0, .31, 1.09)], .011, C, 'chrome', 6); m.box(-.085, .085, -.46, -.26, .925, .96, 0x4a3324, 'leather', True); m.box(-.03, .03, -.27, -.14, .925, .95, 0x4a3324, 'leather', True); m.box(-.16, .16, .37, .60, .80, 1.0, 0xb08a55, 'fabric', True)
    [m.tube([(s * .06, -.08, .29), (s * .09, -.08 + s * .12, .29 - s * .12)], .009, C, 'chrome', 5) for s in (-1, 1)]; out.append(finish(m, reach=.3, ground=False, rays=14)); save('people', out, dict(hip=.93, knee=.50, shoulder=1.37, elbow=1.11))

def trees():
    out = []; rnd = random.Random(11)
    def tree(name, h, trunk, low, shape, width, clumps, cards, size, col=0x6e6152, far=False, rise=.55):
        """The crown is a set of leafy clumps on a chosen outline; a branch reaches for every clump."""
        w = Mesh(name); L = Mesh(name + '_leaf'); C = []
        lean = [Vector((0, 0, 0))]
        for i in range(6): lean.append(lean[-1] + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), 0)) * h * .008)
        axis = lambda z: lean[min(5, int(z / h * 6))].lerp(lean[min(6, int(z / h * 6) + 1)], z / h * 6 % 1) + Vector((0, 0, z))
        w.tube([tuple(axis(h * .93 * i / 8) - Vector((0, 0, .1))) for i in range(9)], [trunk * (1.35 if i == 0 else 1) * (1 - .9 * (i / 8) ** .8) for i in range(9)], col, 'plaster', 9 if not far else 4, caps=False, m=1.2)
        for i in range(clumps):
            t = (i + .5) / clumps; z = h * (low + (1 - low) * t); a_ = i * 2.39996 + rnd.uniform(-.3, .3); r = width * shape(t); q = r * (.55 + .4 * rnd.random()); c = axis(min(z, h * .99)) + Vector((q * math.cos(a_), q * math.sin(a_), 0)); C.append((c, max(.5 * size, r * .52)))
            z0 = max(h * low * .72, z - q * rise - h * .05); p0 = axis(z0); mid = p0.lerp(c, .5) + Vector((0, 0, q * .10)); rr = trunk * (.42 * (1 - t) + .10)
            w.tube([tuple(p0), tuple(mid), tuple(c)], [rr, rr * .6, rr * .22], col, 'plaster', 5 if not far else 3, caps=False, m=1.2)
            if not far:
                for k in range(4): d = Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-.2, 1))).normalized() * C[-1][1] * .9; w.tube([tuple(mid.lerp(c, .4 + .2 * k)), tuple(c + d)], [rr * .32, rr * .08], col, 'plaster', 3, caps=False, m=1.2)
        top = Vector((0, 0, h * (low + (1 - low) * .45)))
        for i in range(cards):
            c, r = C[i % len(C)]; d = Vector((rnd.gauss(0, 1), rnd.gauss(0, 1), rnd.gauss(0, .85))).normalized(); p = c + d * r * (.55 + .5 * rnd.random()); n = (d + Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * .6).normalized(); a = n.orthogonal().normalized(); b = n.cross(a); th = rnd.uniform(0, 6.28); a, b = a * math.cos(th) + b * math.sin(th), b * math.cos(th) - a * math.sin(th); q = size * rnd.uniform(.7, 1.2) / 2; g = int(105 + rnd.random() * 46); L.part = int(rnd.random() * 250)
            L.add([tuple(p - a * q - b * q), tuple(p + a * q - b * q), tuple(p + a * q + b * q), tuple(p - a * q + b * q)], [(0, 1, 2, 3)], (g, g, g), 'hedge', [(0, 0), (1, 0), (1, 1), (0, 1)])
        A = finish(w, ao=False); B = finish(L, ao=False)
        for i in range(len(B['pos'])):
            p = Vector((B['pos'][i][0], -B['pos'][i][2], B['pos'][i][1])); c, r = min(C, key=lambda q: (q[0] - p).length_squared); o = p - top; d = ((p - c).normalized() * .8 + Vector((o.x, o.y, o.z * .35)).normalized()).normalized(); B['nor'][i] = (d.x, d.z, -d.y); inner = min(1, math.hypot(p.x, p.y) / max(.3, width * shape(max(0, min(1, (p.z / h - low) / (1 - low)))))); B['col'][i][3] = 255 * max(.28, min(1, .34 + .34 * inner + .22 * max(-1, min(1, (p.z - c.z) / r)) + .14))
        out.extend([A, B])
    oval = lambda t: math.sqrt(max(.03, 1 - (2 * min(t, .98) ** .8 - 1) ** 2)); dome = lambda t: math.sqrt(max(.04, 1 - max(0, t * 1.02 - .28) ** 2 / .55)); spindle = lambda t: (.45 + .55 * math.sin(pi * min(1, t * 1.1) ** .7)) * (1 - max(0, t - .7) * 1.9)
    tree('lime', 8, .15, .27, oval, 2.5, 26, 640, .95); tree('lime_far', 8, .15, .27, oval, 2.5, 9, 78, 1.9, far=True)
    tree('plane', 11, .22, .30, dome, 4.0, 30, 760, 1.25, col=0x9a917d); tree('plane_far', 11, .22, .30, dome, 4.0, 10, 90, 2.6, col=0x9a917d, far=True)
    tree('poplar', 20, .24, .10, spindle, 1.75, 44, 760, 1.15, col=0x7d7564, rise=2.6); tree('poplar_far', 20, .24, .10, spindle, 1.75, 14, 84, 2.4, col=0x7d7564, far=True, rise=2.6)
    # evergreen: tiers of drooping sprays
    for nm, n, sz in (('fir', 620, 1.5), ('fir_far', 90, 3.2)):
        w = Mesh(nm); L = Mesh(nm + '_leaf'); w.tube([(0, 0, -.1), (0, 0, 13)], [.22, .03], 0x5a483a, 'plaster', 6 if n > 200 else 4, m=1.2)
        for i in range(n):
            t_ = ((i + .5) / n) ** .8; z = 1.6 + t_ * 12.2; r = 3.4 * (1 - t_) ** .8 + .15; a = i * 2.4; rr = r * (.35 + .65 * rnd.random()); p = Vector((rr * math.cos(a), rr * math.sin(a), z - rr * .22)); o = Vector((math.cos(a), math.sin(a), -.35)).normalized(); sd = Vector((-math.sin(a), math.cos(a), rnd.uniform(-.3, .3))).normalized(); s = sz * (.45 + .55 * (1 - t_)) / 2; L.part = int(rnd.random() * 250); g = int(100 + rnd.random() * 40); L.add([tuple(p - sd * s - o * s), tuple(p + sd * s - o * s), tuple(p + sd * s + o * s), tuple(p - sd * s + o * s)], [(0, 1, 2, 3)], (g, g, g), 'hedge', [(0, 0), (1, 0), (1, 1), (0, 1)])
        A = finish(w, ao=False); B = finish(L, ao=False)
        for i in range(len(B['pos'])): x, y, z = B['pos'][i]; q = Vector((x, -z, .9)).normalized(); B['nor'][i] = (q.x, q.z, -q.y); B['col'][i][3] = 255 * min(1, .32 + .62 * math.hypot(x, z) / (3.5 * max(.12, 1 - (y - 1.6) / 12.4) ** .8 + .2))
        out.extend([A, B])
    save('trees', out)

def loft(m, stations, col, zones=None, close=True):
    """Smooth body from side profiles: stations [(y, [(x, z)…])], right half mirrored. zones(yc, k) gives (colour, layer, tint)."""
    n = len(stations[0][1]); L = []
    for y, P in stations: L.append([(x, y, z) for x, z in P] + [(-x, y, z) for x, z in P[-2::-1]])
    w = len(L[0])
    for r in range(len(L) - 1):
        for k in range(w - 1):
            kk = k if k < n - 1 else w - 2 - k; c, lay, t = zones((L[r][0][1] + L[r + 1][0][1]) / 2, kk); m.tint = t; m.add([L[r][k], L[r][k + 1], L[r + 1][k + 1], L[r + 1][k]], [(0, 1, 2, 3)][::1], (128, 128, 128) if t else c, lay, smooth=lay == 'enamel' and t)
    for e, o in ((0, 1), (-1, -1)): m.tint = True; q = L[e]; m.add(q, [tuple(range(w))[::-o]], (110, 110, 110), 'enamel')
    m.tint = False
def car(name, L, W, H, keys, ws, wr=.31):
    """keys: [(t along the length 0 back … 1 front, half width, belt height, roof height, roof half width)]"""
    m = Mesh(name); K = keys; ys = sorted(set([k[0] for k in K] + [i / 30 for i in range(31)])); st = []
    f = lambda t, j: next((a[j] + (b[j] - a[j]) * (lambda u: u * u * (3 - 2 * u))((t - a[0]) / (b[0] - a[0])) for a, b in zip(K, K[1:]) if a[0] <= t <= b[0]), K[-1][j])
    for t in ys: hw, bz, rz, rw = (f(t, j) for j in (1, 2, 3, 4)); y = (t - .5) * L; st.append((y, [(hw * .90, .24), (hw * .985, .34), (hw, .52), (hw * .985, bz - .05), (hw * .95, bz), (rw + (hw * .95 - rw) * .12, max(bz + .005, rz - .07)), (rw * .86, rz - .012), (0, rz)]))
    glass = lambda y, k: f(y / L + .5, 3) - f(y / L + .5, 2) > .20
    def zones(y, k):
        t = y / L + .5; hi = f(t, 3) - f(t, 2); slope = abs(f(min(1, t + .02), 3) - f(max(0, t - .02), 3)) / (.04 * L)
        if k == 4 and hi > .20 and not any(abs(t - p) < .008 for p in keys_pillars): return 0x161b20, 'enamel', False
        if k in (5, 6) and slope > .28 and hi > .10: return 0x161b20, 'enamel', False
        if k == 0: return 0x2a2c2e, 'dark', False
        return 0, 'enamel', True
    keys_pillars = ws[2:]; loft(m, st, 0, zones); X = Vector((1, 0, 0))
    for wy in ws[:2]:
        for s in (-1, 1):
            hw = f(wy, 1); y = (wy - .5) * L; o = Vector((s, 0, 0)); m.add([(s * (hw + .004), y + (wr + .06) * math.cos(2 * pi * i / 18), max(.2, wr + (wr + .06) * math.sin(2 * pi * i / 18))) for i in range(18)], [tuple(range(18)) if s > 0 else tuple(range(17, -1, -1))], 0x101112, 'dark'); m.lathe([(wr * .3, .015), (wr * .62, .02), (wr * .66, .035), (wr * .95, .03), (wr, 0), (wr, -.16)], 18, 0x1a1b1c, 'leather', (s * (hw - .005), y, wr), axis=o); m.lathe([(.001, .03), (wr * .6, .028), (wr * .64, .038)], 12, 0xa8adb1, 'chrome', (s * (hw - .005), y, wr), axis=o)
    hw0, hw1 = f(.99, 1), f(.01, 1); zf = f(.985, 2)
    for s in (-1, 1): m.glow = 248; m.box(min(s * hw1 * .6, s * hw1 * .92), max(s * hw1 * .6, s * hw1 * .92), L / 2 - .05, L / 2 + .012, .58, .70, 0xe8edf0, 'enamel', True); m.glow = 247; m.box(min(s * hw1 * .72, s * hw1 * .95), max(s * hw1 * .72, s * hw1 * .95), -L / 2 - .012, -L / 2 + .05, .68, .84, 0xa01d1a, 'enamel', True); m.glow = 0; m.tint = True; m.box(min(s * W * .5, s * (W * .5 + .16)), max(s * W * .5, s * (W * .5 + .16)), L * ws[-1] - L / 2 + .05, L * ws[-1] - L / 2 + .16, .95, 1.07, (128, 128, 128), 'enamel', True); m.tint = False
    for y, d in ((L / 2, 1), (-L / 2, -1)): m.box(-.26, .26, min(y, y + d * .015), max(y, y + d * .015), .42, .53, 0xd9d9d4, 'dark', True); m.box(-hw1 * .55, hw1 * .55, min(y, y + d * .008), max(y, y + d * .008), .28, .38, 0x222426, 'dark', True)
    return finish(m, reach=.5, rays=16, crease=50)
def traffic():
    out = [car('small', 3.65, 1.62, 1.48, [(0, .70, .80, .92, .55), (.02, .74, .86, 1.10, .56), (.13, .80, .90, 1.44, .58), (.40, .81, .90, 1.48, .60), (.58, .81, .89, 1.42, .58), (.76, .80, .88, .95, .60), (.93, .76, .80, .84, .60), (1, .66, .66, .70, .5)], [.17, .83, .13, .36, .60, .70]),
           car('saloon', 4.45, 1.78, 1.44, [(0, .76, .84, .90, .60), (.03, .82, .90, 1.0, .60), (.12, .87, .93, 1.28, .60), (.30, .89, .93, 1.44, .62), (.52, .89, .92, 1.40, .60), (.70, .88, .91, .98, .66), (.93, .83, .80, .86, .66), (1, .70, .64, .70, .5)], [.18, .82, .12, .34, .54, .66]),
           car('van', 4.7, 1.85, 2.0, [(0, .86, 1.10, 1.90, .78), (.02, .90, 1.12, 1.98, .80), (.30, .92, 1.12, 2.0, .82), (.62, .92, 1.10, 1.95, .80), (.80, .91, 1.06, 1.16, .74), (.95, .86, .94, 1.0, .72), (1, .74, .70, .78, .6)], [.17, .83, .02, .10, .20, .30, .40, .50, .64, .74], .34)]
    # regional train: one coach and one cab car, invented livery
    for nm, cab in (('coach', False), ('cab', True)):
        m = Mesh(nm); L = 25.0; st = []; N = 26
        for i in range(N + 1):
            t = i / N; y = (t - .5) * L; q = max(0, (t - .86) / .14) if cab else 0; e = q * q; hw = 1.42 * (1 - .22 * e); top = 3.9 - 1.5 * e; st.append((y, [(hw * .9, .75), (hw, .95), (hw, 1.75 - .2 * e), (hw, 2.55 - .75 * e), (hw * .97, max(2.0, 3.25 - 1.2 * e)), (hw * .8, max(2.1, top - .2)), (0, top)]))
        def zones(y, k, cab=cab):
            t = y / 25 + .5
            if k == 2 and (not cab or t < .84): return ((0x1c2329, 'enamel', False) if int((y + 12.5) / .98) % 6 != 5 else (0x2f6b55, 'enamel', False))
            if cab and t > .86 and k in (3, 4, 5): return 0x14191d, 'enamel', False
            return ((0x2f6b55 if k in (0, 1) else 0xdfe2df), 'enamel', False)
        loft(m, st, 0, zones); [m.box(-1.2, 1.2, y - 1.3, y + 1.3, .12, .8, 0x26282a, 'dark', True) for y in (-8.5, 8.5)]; m.box(-.9, .9, -4, 4, .35, .8, 0x303335, 'dark', True); m.box(-.8, .8, -5, 3, 3.88, 4.15, 0x9aa09f, 'sheet')
        if cab: m.glow = 248; [m.box(s * .75 - .14, s * .75 + .14, 12.35, 12.52, 1.15, 1.32, 0xf0f2f0, 'enamel', True) for s in (-1, 1)]; m.glow = 0
        out.append(finish(m, reach=1.2, rays=12))
    m = Mesh('mast'); m.box(-.13, .13, -.13, .13, 0, 7.6, 0x8d938f, 'sheet'); m.tube([(0, 0, 6.9), (0, -3.0, 6.6)], .04, 0x8d938f, 'enamel', 5); m.tube([(0, 0, 7.5), (0, -2.8, 6.65)], .02, 0x8d938f, 'enamel', 4); m.tube([(0, 0, 5.7), (0, -3.0, 5.6)], .03, 0x8d938f, 'enamel', 5); m.box(-.4, .4, -.4, .4, 0, .3, GREYST, 'trim'); out.append(finish(m, reach=.5)); save('traffic', out)
if __name__ == '__main__':
    ALL = dict(things=things, people=people, trees=trees, traffic=traffic); want = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for k in want or ALL: ALL[k]()
