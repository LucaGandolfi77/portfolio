"""The other ways round town: a moped, a kick scooter, a jetpack, and the traveller seen from outside. All invented and unbranded.
Every handlebar carries its grips where the bicycle has them, moved by `grip` (saved in `extra`), so one pair of hands fits all.
    blender -b --factory-startup -P blender/mezzi.py"""
import sys, os; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from kit import *
from bike import curve, solid, CHROME, BRASS, TAN, RUBBER
from life import forward
BLUE = 0x5f8794; IVORY = 0xe6dcc2; DARK = 0x24272a; GREEN = 0x1d3f2f; RUST = 0xa8492c; X = Vector((1, 0, 0))
def skin(m, sh, col, lay, vox=.012, n=2600, it=6): V, F = solid(sh, vox, n, it); m.add([tuple(v) for v in V], F, col, lay, smooth=True)
def round_wheel(name, r, w, hub, spokes=0, col=CHROME):
    m = Mesh(name); m.lathe([(r - w * 1.3, -w), (r - w * .35, -w * .92), (r, -w * .35), (r, w * .35), (r - w * .35, w * .92), (r - w * 1.3, w)], 40, RUBBER, 'leather', axis=X)
    m.lathe([(r - w * 1.3, -w), (r - w * 1.9, -w * .8), (r - w * 1.9, w * .8), (r - w * 1.3, w)], 40, col, 'chrome', axis=X); m.lathe([(.001, -w * 1.3), (hub, -w * 1.2), (hub, w * 1.2), (.001, w * 1.3)], 20, CHROME, 'chrome', axis=X)
    if spokes: [m.tube([(s * w * .5, hub * .9 * math.cos(a), hub * .9 * math.sin(a)), (0, (r - w * 1.8) * math.cos(a + s * .25), (r - w * 1.8) * math.sin(a + s * .25))], .0022, CHROME, 'chrome', 3, caps=False) for i in range(spokes) for a in [2 * pi * i / spokes] for s in [1 if i % 2 else -1]]
    else: m.lathe([(hub, -w * .5), (r - w * 1.8, -w * .35), (r - w * 1.8, w * .35), (hub, w * .5)], 24, 0x8d9296, 'enamel', axis=X)
    return m
def bars(m, dy, dz, stem, col=CHROME, grip=TAN):
    q = lambda P: [(x, y + dy, z + dz) for x, y, z in P]
    for s in (-1, 1):
        m.tube(curve(q([(0, .312, 1.10), (s * .07, .318, 1.102), (s * .16, .318, 1.112), (s * .238, .285, 1.120), (s * .276, .225, 1.118), (s * .285, .15, 1.110), (s * .289, .04, 1.098)]), 7), .0111, col, 'chrome', 12)
        m.tube(q([(s * .2855, .175, 1.1125), (s * .287, .10, 1.105), (s * .2895, .03, 1.097)]), [.0165, .0178, .0165], grip, 'leather', 14); m.sphere(q([(s * .2896, .024, 1.0965)])[0], .0185, grip, 'leather', 10, 6)
        m.tube(curve(q([(s * .287, .045, 1.052), (s * .285, .12, 1.064), (s * .274, .222, 1.083), (s * .25, .262, 1.105)]), 5), .0045, col, 'chrome', 6)
    m.tube([stem, q([(0, .312, 1.10)])[0]], .013, col, 'chrome', 12)

# ---------------------------------------------------------------- moped
def moped():
    R, F_, K = (0, -.58, .27), (0, .60, .27), (0, .36, .82); fr = Mesh('moped_frame')
    skin(fr, [((0, .345, .80), (0, .27, .60), .048, .05), ((0, .27, .60), (0, .13, .40), .055, .062), ((0, .13, .40), (0, -.12, .37), .062, .062), ((0, -.12, .37), (0, -.34, .52), .066, .075), ((0, -.34, .52), (0, -.60, .56), .072, .05)], BLUE, 'enamel')
    skin(fr, [((0, -.18, .50), (0, -.42, .585), .088, .098), ((0, -.42, .585), (0, -.56, .58), .085, .05)], IVORY, 'enamel', n=1800)                 # tank under the seat
    skin(fr, [((0, -.12, .79), (0, -.30, .795), .055, .10), ((-.05, -.36, .80), (.05, -.36, .80), .095, .095), ((0, -.40, .815), (0, -.50, .825), .095, .07)], 0x3a2616, 'leather', n=1500); fr.tube([(0, -.30, .72), (0, -.30, .62)], .02, CHROME, 'chrome', 10)
    # engine, exhaust, floorboards with pedals that no one uses
    skin(fr, [((-.05, .02, .27), (.06, .02, .27), .085, .085), ((0, .06, .28), (0, .17, .30), .05, .045)], 0x9aa0a4, 'enamel', n=1200); [fr.lathe([(.062, y), (.062, y + .006)], 18, 0xb7bcbf, 'enamel', (0, 0, .30), axis=Vector((0, 1, .12))) for y in (.10, .118, .136, .154, .172)]
    fr.tube(curve([(.05, .17, .26), (.085, .10, .20), (.10, -.10, .19), (.105, -.30, .20)], 6), .014, CHROME, 'chrome', 9); fr.tube([(.105, -.30, .20), (.108, -.34, .202), (.112, -.62, .225), (.112, -.65, .227)], [.018, .036, .036, .014], CHROME, 'chrome', 14)
    for s in (-1, 1): fr.box(min(s * .06, s * .235), max(s * .06, s * .235), .02, .30, .245, .268, DARK, 'leather', True); fr.tube([(s * .05, .10, .36), (s * .15, .14, .255)], .010, DARK, 'enamel', 6)
    for s in (-1, 1): fr.tube([(s * .035, -.20, .40), (s * .070, -.42, .33), (s * .072, R[1], R[2])], .015, BLUE, 'enamel', 8); fr.tube([(s * .072, R[1] + .03, R[2] + .02), (s * .075, -.52, .55)], .019, CHROME, 'chrome', 10); fr.tube([(s * .04, -.55, .60), (s * .06, -.60, .70), (s * .06, -.86, .71), (0, -.89, .71)], .007, CHROME, 'chrome', 6)
    [fr.tube([(-.06, -.62 - i * .07, .712), (.06, -.62 - i * .07, .712)], .005, CHROME, 'chrome', 5) for i in range(4)]
    def mud(m, c, a0, a1, r, w, col, n=22):
        P = [(-w, -.045), (-w * .92, -.008), (-w * .5, .006), (0, .010), (w * .5, .006), (w * .92, -.008), (w, -.045)]; V = []; [V.extend([(x, c[1] + (r + d) * math.cos(a), c[2] + (r + d) * math.sin(a)) for x, d in P]) for a in [a0 + (a1 - a0) * k / n for k in range(n + 1)]]; k7 = 7; Q = [(k * k7 + i, k * k7 + i + 1, (k + 1) * k7 + i + 1, (k + 1) * k7 + i) for k in range(n) for i in range(6)]; m.add(V, Q, col, 'enamel', smooth=True); m.add([(x * .95, y, z - .002) for x, y, z in V], [f[::-1] for f in Q], DARK, 'enamel', smooth=True)
    mud(fr, R, .55, 3.0, .300, .052, BLUE); fr.glow = 247; fr.box(-.035, .035, -.925, -.895, .585, .635, 0xa11c1c, 'enamel', True); fr.glow = 0; fr.tube([(0, -.86, .50), (0, -.905, .60)], .010, DARK, 'enamel', 6)
    fr.tube([(-.03, .02, .22), (-.16, -.02, .05), (-.19, -.03, .02)], .009, CHROME, 'chrome', 6)
    # leg shield
    n, w = 12, 9; V = []; [V.extend([(math.sin(a) * hw, .335 - .10 * (1 - math.cos(a)) * 1.7 - .10 * (1 - t) ** 2 * .3, .36 + .40 * t) for a in np.linspace(-1.15, 1.15, w)]) for t in [i / n for i in range(n + 1)] for hw in [.225 * (1 - .25 * abs(2 * t - 1) ** 3)]]; Q = [(k * w + i, k * w + i + 1, (k + 1) * w + i + 1, (k + 1) * w + i) for k in range(n) for i in range(w - 1)]; fr.add(V, [f[::-1] for f in Q], IVORY, 'enamel', smooth=True); fr.add([(x, y - .006, z) for x, y, z in V], Q, 0xcfc4a8, 'enamel', smooth=True)
    ft = Mesh('moped_front'); bars(ft, 0, -.085, (0, .352, .86)); ax = Vector((0, -.30, .954)).normalized()
    ft.lathe([(.03, -.09), (.034, -.08), (.034, .06), (.026, .07)], 14, BLUE, 'enamel', K, axis=ax); skin(ft, [((0, .345, .95), (0, .40, .90), .055, .05), ((0, .36, .86), (0, .40, .90), .04, .05)], BLUE, 'enamel', n=900)
    ft.lathe([(.001, -.10), (.035, -.09), (.066, -.05), (.078, 0), (.080, .02), (.074, .026)], 24, IVORY, 'enamel', (0, .455, .905), axis=Vector((0, 1, -.05))); ft.glow = 250; ft.lathe([(.073, .022), (.05, .034), (.001, .040)], 24, 0xf4ecd0, 'enamel', (0, .455, .905), axis=Vector((0, 1, -.05))); ft.glow = 0
    ft.lathe([(.001, .020), (.036, .020), (.040, .012), (.040, -.03)], 20, DARK, 'enamel', (0, .352, 1.008), axis=Vector((0, -.45, .9))); ft.lathe([(.001, .0215), (.033, .0215)], 20, IVORY, 'enamel', (0, .352, 1.008), axis=Vector((0, -.45, .9))); ft.tube([(0, .342, 1.028), (.016, .354, 1.036)], .0016, RUST, 'enamel', 4)
    for s in (-1, 1): ft.tube(curve([(s * .02, .38, .76), (s * .07, .42, .68), (s * .082, .50, .48), (s * .078, .60, .27)], 5), .017, BLUE, 'enamel', 9); ft.tube([(s * .078, .575, .33), (s * .078, .60, .27)], .022, CHROME, 'chrome', 9); ft.tube(curve([(s * .22, .235, 1.03), (s * .27, .27, 1.14), (s * .31, .25, 1.19)], 4), .0045, CHROME, 'chrome', 6); ft.lathe([(.001, -.012), (.045, -.010), (.050, 0), (.048, .006)], 18, CHROME, 'chrome', (s * .325, .245, 1.215), axis=Vector((0, 1, 0))); ft.lathe([(.001, .003), (.045, .003)], 18, 0x9fb2bd, 'enamel', (s * .325, .239, 1.215), axis=Vector((0, -1, 0)))
    mud(ft, F_, .35, 2.75, .300, .050, BLUE); wh = round_wheel('moped_wheel', .27, .032, .055, 28); return [finish(fr, others=[ft], reach=.35, ground=False), finish(ft, others=[fr], reach=.25, ground=False), finish(wh, reach=.08, ground=False)], dict(rear=[0, R[2], -R[1]], front=[0, F_[2], -F_[1]], pivot=[0, K[2], -K[1]], axis=[0, round(ax.z, 5), round(-ax.y, 5)], grip=[0, -.085, 0])
# ---------------------------------------------------------------- kick scooter
def kick():
    R, F_, K = (0, -.46, .11), (0, .50, .11), (0, .452, .30); fr = Mesh('kick_frame'); o = [(.075 * math.copysign(abs(math.cos(a)) ** .5, math.cos(a)), -.05 + .31 * math.copysign(abs(math.sin(a)) ** .35, math.sin(a))) for a in np.linspace(0, 2 * pi, 28, endpoint=False)]
    fr.prism(o, .105, .135, GREEN, 'enamel'); fr.prism([(x * 1.02, y) for x, y in o], .135, .142, 0x8a6242, 'planks'); fr.add([(x, y, .105) for x, y in o][::-1], [tuple(range(28))], DARK, 'dark')
    skin(fr, [((0, .20, .125), (0, .34, .17), .030, .028), ((0, .34, .17), (0, .435, .26), .028, .026)], GREEN, 'enamel', .008, 900); [fr.tube([(s * .035, -.30, .125), (s * .038, -.46, .11)], .012, GREEN, 'enamel', 8) for s in (-1, 1)]; V = [(x, -.46 + .135 * math.cos(a), .11 + .135 * math.sin(a)) for a in np.linspace(.7, 2.7, 12) for x in (-.030, .030)]; Q = [(2 * i, 2 * i + 1, 2 * i + 3, 2 * i + 2) for i in range(11)]; fr.add(V, Q + [q[::-1] for q in Q], GREEN, 'enamel', smooth=False)
    fr.glow = 247; fr.box(-.02, .02, -.606, -.592, .15, .18, 0xa11c1c, 'enamel', True); fr.glow = 0
    ft = Mesh('kick_front'); bars(ft, .06, -.045, (0, .372, 1.0)); ax = Vector((0, -.11, .994)).normalized(); ft.tube([(0, .470, .17), (0, .372, 1.02)], [.021, .017], GREEN, 'enamel', 14); ft.tube([(0, .4635, .23), (0, .4405, .43)], .0225, CHROME, 'chrome', 14); [ft.tube([(s * .012, .468, .19), (s * .036, .48, .17), (s * .038, .50, .11)], .010, GREEN, 'enamel', 8) for s in (-1, 1)]
    ft.lathe([(.001, -.03), (.022, -.02), (.028, .01), (.026, .016)], 16, CHROME, 'chrome', (0, .425, .90), axis=Vector((0, 1, -.05))); ft.glow = 250; ft.lathe([(.026, .014), (.001, .022)], 16, 0xf4ecd0, 'enamel', (0, .425, .90), axis=Vector((0, 1, -.05))); ft.glow = 0; ft.lathe([(.0285, 0), (.029, .004), (.0275, .012), (.021, .021), (.011, .0265), (.001, .028)], 20, BRASS, 'chrome', (.118, .365, 1.083), axis=Vector((0, -.25, 1)))
    wh = round_wheel('kick_wheel', .11, .020, .040); return [finish(fr, others=[ft], reach=.2, ground=False), finish(ft, others=[fr], reach=.2, ground=False), finish(wh, reach=.05, ground=False)], dict(rear=[0, R[2], -R[1]], front=[0, F_[2], -F_[1]], pivot=[0, K[2], -K[1]], axis=[0, round(ax.z, 5), round(-ax.y, 5)], grip=[0, -.045, -.06])
# ---------------------------------------------------------------- jetpack: two bottles, brass, leather straps
def jet():
    p = Mesh('jet_pack'); p.part = 15                                                # rigid on the back: it does not bend with the hips
    for s in (-1, 1):
        c = (s * .108, -.245, 0); p.lathe([(.030, .955), (.070, .985), (.088, 1.03), (.090, 1.06), (.090, 1.36), (.080, 1.41), (.050, 1.445), (.018, 1.455), (.016, 1.48), (.001, 1.482)], 22, GREEN, 'enamel', c); [p.lathe([(.0905, z), (.0935, z + .004), (.0935, z + .020), (.0905, z + .024)], 22, BRASS, 'chrome', c) for z in (1.07, 1.325)]
        p.lathe([(.024, .965), (.020, .945), (.030, .905), (.046, .872), (.043, .872), (.022, .92)], 20, BRASS, 'chrome', c); p.tube(curve([(s * .108, -.245, 1.475), (s * .07, -.26, 1.50), (0, -.265, 1.47)], 5), .009, BRASS, 'chrome', 8)
        p.tube(curve([(s * .10, -.16, 1.12), (s * .165, -.06, 1.16), (s * .150, .115, 1.24), (s * .115, .110, 1.36), (s * .105, .0, 1.452), (s * .10, -.14, 1.40)], 6), .015, TAN, 'leather', 7)
        p.tube(curve([(s * .13, -.19, 1.08), (s * .255, -.12, 1.03), (s * .285, .05, 1.0)], 6), .013, CHROME, 'chrome', 9)
    p.box(-.07, .07, -.29, -.15, 1.08, 1.32, TAN, 'leather', True); p.lathe([(.001, 0), (.034, 0), (.036, -.006), (.036, -.02)], 18, BRASS, 'chrome', (0, -.292, 1.22), axis=Vector((0, -1, 0))); p.lathe([(.001, .001), (.030, .001)], 18, 0xefe6cf, 'enamel', (0, -.292, 1.22), axis=Vector((0, -1, 0)))
    p.tube([(-.15, .112, 1.20), (0, .132, 1.195), (.15, .112, 1.20)], .013, TAN, 'leather', 7); p.box(-.022, .022, .135, .148, 1.178, 1.212, BRASS, 'chrome', True)
    a = Mesh('jet_sticks'); D = (.12, -.10)
    for s in (-1, 1): a.tube(curve([(s * .235, -.10, 1.0), (s * .285, .02, .995), (s * .2895, .15, .997), (s * .285, .30, 1.008)], 6), .012, CHROME, 'chrome', 9); a.tube([(s * .2855, .295, 1.0125), (s * .287, .22, 1.005), (s * .2895, .15, .997)], [.0165, .0178, .0165], TAN, 'leather', 14); a.sphere((s * .2852, .308, 1.013), .015, RUST, 'enamel', 10, 6)
    return [finish(p, reach=.25, ground=False), finish(a, reach=.1, ground=False)], dict(grip=[0, -.10, -.12], nozzles=[[-.108, .87, .245], [.108, .87, .245]])
if __name__ == '__main__':
    M, xm = moped(); K, xk = kick(); J, xj = jet(); from figures import hero
    h = Mesh('helmet'); h.lathe([(.108, 1.585), (.118, 1.60), (.126, 1.64), (.120, 1.70), (.096, 1.752), (.055, 1.782), (.001, 1.792)], 26, IVORY, 'enamel', (0, .012, 0)); h.lathe([(.100, 1.587), (.110, 1.60), (.117, 1.64), (.108, 1.70), (.001, 1.77)][::-1], 26, 0x2a241f, 'leather', (0, .012, 0)); h.lathe([(.1262, 1.634), (.1275, 1.638), (.1275, 1.652), (.1262, 1.656)], 26, RUST, 'enamel', (0, .012, 0)); h.tube(curve([(-.104, .01, 1.60), (-.07, -.01, 1.525), (0, -.02, 1.503), (.07, -.01, 1.525), (.104, .01, 1.60)], 5), .006, TAN, 'leather', 6)
    save('mezzi', M + K + J + [hero(), finish(forward(h), reach=.2, ground=False)], dict(moped=xm, kick=xk, jet=xj))
