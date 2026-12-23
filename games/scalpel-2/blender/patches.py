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


ALL = {k[2:]: v for k, v in globals().items() if k.startswith('p_')}
if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n in names or ALL:
        ALL[n]()
    print('DONE')
