"""Operating-field tissue patches, baked straight down to colour, normal and height."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import *

H = 1.62


def m_skin(tone, blotch, freckle=.0, fine=1.0):
    def b(g):
        big = g.noise(1.3, 3)
        c = g.mix(g.ramp(big, (.35, 0.0), (.68, 1.0)), tone, blotch)
        red = g.noise(4.5, 5, .6)
        c = g.mix(g.math('MULTIPLY', g.ramp(red, (.45, 0.0), (.75, 1.0)), .35), c, [min(1, blotch[0] * 1.02), blotch[1] * .72, blotch[2] * .72])
        v = g.veins(1.2, .035, 1.6)
        c = g.mix(g.math('MULTIPLY', v, .16), c, (.36, .42, .55))
        if freckle:
            f = g.voronoi(13)
            c = g.mix(g.math('MULTIPLY', g.ramp(f, (.10, 1.0), (.17, 0.0)), freckle), c, [t * .55 for t in tone])
        pore = g.voronoi(70)
        lines = g.voronoi(44, 'DISTANCE_TO_EDGE')
        bump = g.math('ADD', g.math('MULTIPLY', g.ramp(pore, (.0, 0.0), (.4, 1.0)), .0010 * fine),
                      g.math('MULTIPLY', g.ramp(lines, (.0, 0.0), (.08, 1.0)), .0007 * fine))
        bump = g.math('ADD', bump, g.math('MULTIPLY', big, .02))
        return c, bump
    return b


def m_muscle(g):
    v = g.scaled(1.1, 9, 1)
    st = g.noise(2.2, 6, .62, .5, v)
    c = g.ramp(st, (.25, (.33, .055, .06)), (.5, (.60, .13, .115)), (.72, (.80, .30, .24)))
    fas = g.noise(2.0, 4)
    c = g.mix(g.math('MULTIPLY', g.ramp(fas, (.52, 0.0), (.72, 1.0)), .55), c, (.90, .66, .56))
    fat = g.ramp(g.noise(1.5, 3, .5, .8), (.60, 0.0), (.68, 1.0))
    c = g.mix(g.math('MULTIPLY', fat, .7), c, (.95, .74, .38))
    return c, g.math('MULTIPLY', st, .06)


def m_fat(g):
    f = g.voronoi(9, 'SMOOTH_F1')
    c = g.ramp(f, (.0, (.98, .80, .42)), (.6, (.92, .62, .27)), (1, (.72, .35, .16)))
    v = g.veins(3, .05)
    c = g.mix(g.math('MULTIPLY', v, .6), c, (.70, .15, .13))
    return c, g.math('MULTIPLY', f, -.09)


def m_bowel(g):
    n = g.noise(3.2, 4)
    c = g.ramp(n, (.3, (.80, .40, .36)), (.7, (.93, .60, .52)))
    v = g.veins(4.5, .045, 1.5)
    c = g.mix(g.math('MULTIPLY', v, .7), c, (.62, .10, .13))
    v2 = g.veins(9, .05, 1.5)
    c = g.mix(g.math('MULTIPLY', v2, .35), c, (.66, .16, .20))
    return c, g.math('MULTIPLY', g.noise(14, 2), .008)


def skin(name, tone, blotch, freckle=0, dome=.16, fine=1.0):
    reset(16)
    grid('s', H, 200, lambda x, y: -dome * (x * x * .55 + y * y * .22), tissue('skin', m_skin(tone, blotch, freckle, fine)))
    bake_patch(name)


def p_skin_a(): skin('skin_a', (.86, .60, .47), (.88, .52, .41), .12)
def p_skin_b(): skin('skin_b', (.55, .33, .22), (.58, .30, .20), .0)
def p_skin_c(): skin('skin_c', (.90, .68, .57), (.90, .57, .49), .35)
def p_skin_d(): skin('skin_d', (.70, .45, .32), (.73, .41, .30), .2)


def p_muscle():
    reset(16)
    grid('m', H, 260, lambda x, y: .012 * np.sin(y * 26 + np.sin(x * 2.1) * 1.2) + .03 * np.sin(x * 1.7 + y * .9), tissue('muscle', m_muscle))
    bake_patch('muscle')


def p_fat():
    reset(16)
    grid('m', H, 200, lambda x, y: x * 0, tissue('fat', m_fat))
    bake_patch('fat', res=512)


def p_bowel():
    """Loops of gut in a soft fatty bed; the blind pouch sits lower right."""
    reset(24)
    rnd = random.Random(7)
    gut, fat = tissue('gut', m_bowel), tissue('fat', m_fat)
    grid('bed', H, 160, lambda x, y: -.42 + .10 * np.sin(x * 4 + 1) * np.cos(y * 3.4), fat)
    # one long meandering loop
    pts = []
    rows = [1.45, .93, .42, -.12, -.70, -1.25]
    for k, y in enumerate(rows):
        xs = np.linspace(-1.5, 1.5, 9)
        if k % 2:
            xs = xs[::-1]
        for i, x in enumerate(xs):
            pts.append((x, y + .17 * math.sin(i * 1.35 + k * 1.9) + rnd.uniform(-.05, .05), -.22 + .07 * math.sin(i * 1.7 + k)))
    tube('loop', pts, .27, gut, 96, wobble=.10, seed=3)
    for x, y, r in ((1.1, .67, .2), (-1.15, -.42, .22), (.15, -.98, .2), (-.2, .7, .16)):
        f = ball('f', (x, y, -.22), (r * 1.2, r, r * .7), fat)
        displace(f, .06, .12)
    bake_patch('bowel')


def p_skin_cat():
    """Shaved belly inside a border of fur."""
    reset(20)
    grid('s', H, 200, lambda x, y: -.20 * (x * x * .55 + y * y * .22), tissue('skin', m_skin((.88, .66, .60), (.90, .58, .54), .3)))

    def fur(g):
        v = g.scaled(3, 3, 1)
        n = g.noise(3.0, 5, .6, 1.5, v)
        return g.ramp(n, (.3, (.20, .17, .15)), (.6, (.42, .37, .33)), (.8, (.62, .56, .50))), g.math('MULTIPLY', n, .05)
    m = tissue('fur', fur)
    rnd = random.Random(2)
    v, f = [], []
    for i in range(5200):
        a = rnd.uniform(0, math.tau)
        r = .86 + abs(rnd.gauss(0, .30))
        x, y = math.cos(a) * r * 1.02, math.sin(a) * r * 1.12
        if max(abs(x), abs(y)) > 1.62:
            continue
        z = -.20 * (x * x * .55 + y * y * .22)
        L, w, q = rnd.uniform(.12, .24), rnd.uniform(.007, .013), a + math.pi / 2 + rnd.uniform(-.5, .5)
        dx, dy = math.cos(q) * L, math.sin(q) * L
        k = len(v)
        v += [(x - dy / L * w, y + dx / L * w, z), (x + dy / L * w, y - dx / L * w, z), (x + dx * .6, y + dy * .6, z + .05), (x + dx, y + dy, z + .035 + rnd.random() * .03)]
        f += [(k, k + 1, k + 2), (k + 1, k + 3, k + 2)]
    mesh_obj('fur', v, f, m)
    bake_patch('skin_cat')


def m_wet(a, b, vein, vk=.6, vs=4.0, grain=.01):
    def f(g):
        n = g.noise(2.6, 5)
        c = g.ramp(n, (.3, a), (.72, b))
        c = g.mix(g.math('MULTIPLY', g.veins(vs, .05, 1.6), vk), c, vein)
        c = g.mix(g.math('MULTIPLY', g.veins(vs * 2.2, .05, 1.4), vk * .5), c, vein)
        return c, g.math('MULTIPLY', g.noise(16, 3), grain)
    return f


def dome(k, w=.95, h=.8):
    return lambda x, y: k * (np.sqrt(np.maximum(0, 1.9 - (x / w) ** 2 * .55 - (y / h) ** 2 * .55)) - 1.2)


def p_stomach():
    reset(20)
    d = dome(.26)
    grid('s', H, 240, lambda x, y: d(x, y) + .010 * np.sin(x * 15 + np.sin(y * 5) * 1.4), tissue('st', m_wet((.86, .50, .44), (.96, .70, .60), (.70, .14, .16), .8, 2.6)))
    bake_patch('stomach')


def p_lung():
    reset(20)

    def lob(g):
        ce = g.voronoi(7, 'DISTANCE_TO_EDGE')
        n = g.noise(2.2, 4)
        c = g.ramp(n, (.3, (.90, .52, .52)), (.7, (.98, .74, .70)))
        c = g.mix(g.ramp(ce, (0, .75), (.05, 0.0)), c, (.55, .26, .34))
        c = g.mix(g.math('MULTIPLY', g.ramp(g.voronoi(19), (.05, 1.0), (.14, 0.0)), .35), c, (.36, .22, .30))
        return c, g.math('MULTIPLY', g.ramp(ce, (0, 0.0), (.12, 1.0)), .018)
    d = dome(.20)
    grid('s', H, 260, lambda x, y: d(x, y) - .16 * np.exp(-((y + .62 + .22 * x + .06 * np.sin(x * 3)) / .035) ** 2), tissue('lu', lob))
    bake_patch('lung')


def p_spleen():
    reset(20)
    d = dome(.24, 1.0, .62)
    grid('s', H, 240, lambda x, y: np.where(np.abs(y) < .78 + .1 * np.sin(x * 2), d(x, y), -.42 + .05 * np.sin(x * 5) * np.cos(y * 6)), tissue('sp', m_wet((.42, .12, .15), (.62, .22, .22), (.26, .05, .10), .5, 3.4, .016)))
    bake_patch('spleen')


def p_heart():
    """Heart front: muscle, groove with fat, coronary vessels."""
    reset(24)

    def mus(g):
        v = g.scaled(4.5, 1.2, 1, .7)
        st = g.noise(2.6, 5, .6, .6, v)
        c = g.ramp(st, (.25, (.52, .11, .11)), (.55, (.76, .24, .20)), (.8, (.90, .42, .34)))
        return g.mix(g.math('MULTIPLY', g.veins(5, .04), .5), c, (.46, .05, .10)), g.math('MULTIPLY', st, .022)
    d = dome(.34, .95, 1.05)
    grid('s', H, 260, lambda x, y: d(x, y) - .06 * np.exp(-((x - .42 + .35 * y) / .07) ** 2), tissue('he', mus))
    fat, art, ven = tissue('fat', m_fat), tissue('art', m_wet((.86, .16, .14), (.95, .34, .26), (.6, .05, .08), .2)), tissue('ven', m_wet((.38, .22, .42), (.50, .34, .54), (.3, .1, .3), .2))
    z = lambda x, y: float(d(np.float64(x), np.float64(y)))
    rnd = random.Random(3)
    for i in range(26):
        y = -1.5 + i * .118
        x = .42 - .35 * y + rnd.uniform(-.04, .04)
        ball('f', (x, y, z(x, y) - .02), (.085, .10, .05), fat, 20)
    line = [(.42 - .35 * y + .03 * math.sin(y * 7), y) for y in np.linspace(1.5, -1.5, 14)]
    tube('lad', [(x, y, z(x, y) + .035) for x, y in line], [.045 - .0018 * i for i in range(14)], art, 20)
    tube('v', [(x + .09, y, z(x + .09, y) + .02) for x, y in line], [.05 - .002 * i for i in range(14)], ven, 20)
    for y0, s, L in ((.9, -1, .8), (.35, 1, .65), (-.1, -1, .6), (-.55, 1, .5), (.62, 1, .7)):
        x0 = .42 - .35 * y0
        p = [(x0 + s * L * t, y0 - .42 * t - .06 * math.sin(t * 6)) for t in np.linspace(0, 1, 7)]
        tube('b', [(x, y, z(x, y) + .016) for x, y in p], [.030, .028, .025, .021, .017, .012, .004], art, 14)
    bake_patch('heart')


def p_neck():
    """Deep neck: muscle straps, soft fat and fascia."""
    reset(20)
    grid('s', H, 240, lambda x, y: -.10 + .18 * np.exp(-((np.abs(x + .1 * y) - .85) / .26) ** 2) + .02 * np.sin(x * 22 + y * 2), tissue('m', m_muscle))
    fat = tissue('fat', m_fat)
    rnd = random.Random(5)
    for i in range(34):
        x, y = rnd.uniform(-1.5, 1.5), rnd.uniform(-1.5, 1.5)
        if abs(x) < .5 and abs(y) < .6:
            continue
        ball('f', (x, y, -.10 + .1 * abs(x) ** 2), (rnd.uniform(.08, .2), rnd.uniform(.06, .14), .07), fat, 18)
    bake_patch('neck')


def p_veil():
    """Thin membrane over the heart."""
    reset(16)
    d = dome(.28, .95, 1.05)
    grid('s', H, 220, lambda x, y: d(x, y) + .008 * np.sin(x * 9 + y * 6), tissue('v', m_wet((.86, .66, .58), (.95, .82, .72), (.72, .20, .20), .7, 2.6)))
    bake_patch('veil')


ALL = {k[2:]: v for k, v in globals().items() if k.startswith('p_')}
if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n in names or ALL:
        ALL[n]()
    print('DONE')
