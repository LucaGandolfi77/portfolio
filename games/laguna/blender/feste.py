"""What comes out for the four feasts and what the tide leaves: imported by world.py."""
from parts import *  # noqa: F401,F403
from outer import *  # noqa: F401,F403

FESTA = ['#c9573a', '#dba24a', '#7fa7a0', '#f4ead6']


def ribbon(m, top, foot, col, w=.09, wave=.12, turns=2.2, n=9):
    """A strip of cloth from the top of a pole outwards, moved by the wind."""
    t, f = Vector(top), Vector(foot)
    side = Vector((f - t).cross(Vector((0, 1, 0)))).normalized()

    bm = bmesh.new()  # added by hand: both faces are wanted, and the kit would turn them the same way
    prev = None
    for i in range(n):
        k = i / (n - 1)
        c = t.lerp(f, k) + Vector((0, -.35 * math.sin(k * math.pi), 0)) + side * wave * math.sin(k * math.tau * turns) * k
        row = [bm.verts.new(V(c + side * w * s)) for s in (-.5, .5)]
        if prev:
            bm.faces.new((prev[0], prev[1], row[1], row[0]))
        prev = row
    q = [tuple(x.verts) for x in bm.faces]
    dup = {v: bm.verts.new(v.co) for v in bm.verts[:]}
    for x in q:
        bm.faces.new([dup[v] for v in reversed(x)])
    bm.normal_update()
    m.parts.append((bm, 'root', rgb(col), 0, .75, True, None, None))


def f_palo():
    """Spring: a tall painted pole with ribbons and a crown of reeds."""
    m = M('f_palo')
    m.lathe('root', (0, 0, 0), [(.42, 0), (.42, .1), (.3, .16), (.12, .2)], STONE2, sides=10, smooth=False)
    m.tube('root', [(0, 0, 0), (0, 4.6, 0)], [.085, .05], SALT, sides=10, paint=lambda p, n, c: rgb(RED) if math.floor(p.y * 1.5 + math.atan2(p.x, p.z) / math.tau) % 2 else c)
    m.tube('root', [(.42 * math.sin(a), 4.1 + .03 * math.sin(a * 5), .42 * math.cos(a)) for a in [i * math.tau / 14 for i in range(15)]], .055, '#8f9a55', sides=6, paint=streak(20, .2))
    for i, (x, z, a) in enumerate(ring(12, .43)):
        m.egg('root', (x, 4.13, z), (.085, .07, .085), ['#e8a898', '#f4ead6', '#dba24a'][i % 3], seg=7, rings=5)
    m.egg('root', (0, 4.72, 0), (.13, .13, .13), OCHRE, seg=10, rings=8)
    for i, (x, z, a) in enumerate(ring(8, 1)):
        ribbon(m, (x * .4, 4.08, z * .4), (x * 1.75, 1.35 + .25 * (i % 2), z * 1.75), FESTA[i % 4])
    return m


def f_barchetta():
    """A toy boat of plaited reeds with a stub of candle."""
    m = M('f_barchetta')
    for i, (y, w) in enumerate(((0, .10), (.05, .16), (.1, .2))):
        for s in (-1, 1):
            m.tube('root', [(0, y + .1 + .05 * i, -.52), (s * w, y + .02, -.25), (s * w * 1.15, y, 0), (s * w, y + .02, .25), (0, y + .1 + .05 * i, .52)], .034, ['#b9a35c', '#cdb56a', '#a9924e'][i], sides=6, paint=streak(16, .16))
    m.egg('root', (0, .02, 0), (.13, .04, .4), '#a9924e', seg=8, rings=5)
    m.tube('root', [(0, .05, -.08), (0, .62, -.08)], .014, PALE, sides=5)
    m.plate('root', [(0, .16), (.3, .22), (0, .58)], .012, RED, at=(0, 0, -.08), r3=(0, 90, 0), flag=.75)
    m.lathe('root', (0, .06, .14), [(.05, 0), (.045, .1), (.02, .105)], '#f4ead6', sides=8)
    m.lathe('root', (0, .16, .14), [(.008, 0), (.024, .035), (.014, .07), (0, .11)], '#ffc65a', sides=6, flag=.5)
    return m


def lantern(m, c, r=.2, h=.34, col='#f2c46a', flag=.5, squash=0):
    """A pleated paper lantern."""
    x, y, z = c
    prof = [(r * .45, 0)] + [(r * (.62 + .38 * math.sin(math.pi * (i + .5) / 7)) * (1.06 if i % 2 else .96), h * (i + .5) / 7) for i in range(7)] + [(r * .45, h)]
    m.lathe('root', (x, y, z), prof, col, r3=(0, 0, squash), sides=12, flag=flag, paint=lambda p, n, q, y=y, h=h: tuple(v * (.8 + .3 * math.sin(max(0, min(1, (p.y - y) / h)) * math.pi)) for v in q))
    for yy in (0, h):
        m.lathe('root', (x, y + yy - .015, z), [(r * .5, 0), (r * .5, .035), (0, .036)], DARKW, sides=10)


def f_filo():
    """Summer: a string of lanterns between two poles."""
    m = M('f_filo')
    for s in (-1, 1):
        m.lathe('root', (s * 2.3, 0, 0), [(.24, 0), (.22, .16), (.08, .2)], STONE2, sides=8, smooth=False)
        m.tube('root', [(s * 2.3, 0, 0), (s * 2.36, 2.9, 0)], [.06, .045], WOOD, sides=7, paint=streak(6, .15))
    L = lambda x: 2.82 - .5 * (1 - (x / 2.36) ** 2)  # noqa: E731
    m.tube('root', [(x, L(x), 0) for x in [-2.36 + i * .472 for i in range(11)]], .012, '#4b4238', sides=4)
    for i, x in enumerate((-1.75, -.9, 0, .9, 1.75)):
        q = .17 + .05 * (i % 2)
        lantern(m, (x, L(x) - .12 - q * 1.7, 0), q, q * 1.7, ['#f2c46a', '#ef9a6a', '#f6dfa8', '#a9d0b4', '#f2c46a'][i])
        m.tube('root', [(x, L(x), 0), (x, L(x) - .12, 0)], .008, '#4b4238', sides=4)
    return m


def stake(name, flag):
    m = M(name)
    m.tube('root', [(0, -.1, 0), (.02, 1.25, 0), (.12, 1.42, 0), (.3, 1.42, 0)], [.04, .034, .026, .018], WOOD, sides=6)
    lantern(m, (.29, 1.0, 0), .17, .32, '#f2c46a' if flag < 1 else '#cdb99a', flag)
    m.tube('root', [(.29, 1.42, 0), (.29, 1.31, 0)], .008, '#4b4238', sides=4)
    return m


def f_paletto():
    return stake('f_paletto', 1.0)


def f_lampioncino():
    return stake('f_lampioncino', .5)


def basket(m, at=(0, 0, 0), k=1.0, salt=True):
    x, y, z = at
    m.lathe('root', at, [(.24 * k, 0), (.32 * k, .28 * k), (.345 * k, .31 * k), (.31 * k, .31 * k), (.27 * k, .2 * k), (0, .2 * k)], '#b08a50', sides=14, paint=lambda p, n, c: tuple(v * (1.12 if (math.floor((p.y - y) * 26) + math.floor(math.atan2(p.x - x, p.z - z) * 4)) % 2 else .88) for v in c))
    for s in (-1, 1):
        m.tube('root', [(x + s * .33 * k, y + .3 * k, z - .08 * k), (x + s * .41 * k, y + .42 * k, z), (x + s * .33 * k, y + .3 * k, z + .08 * k)], .018 * k, '#96774a', sides=5)
    if salt:
        m.lathe('root', (x, y + .24 * k, z), [(.29 * k, 0), (.2 * k, .16 * k), (.08 * k, .29 * k), (0, .32 * k)], '#f8f4ea', sides=12, paint=lambda p, n, c: tuple(v * (.95 + .07 * grit(round(p.x, 2), round(p.y, 2), p.z)) for v in c))


def f_cesta():
    m = M('f_cesta')
    basket(m, k=1.25)
    return m


def f_pesa():
    """Autumn: the great wooden scale and a white heap."""
    m = M('f_pesa')
    m.box('root', (0, .06, 0), (1.5, .14, .7), WOOD, bevel=.03, paint=streak(6, .15, 'x'))
    m.tube('root', [(0, .1, 0), (0, 2.5, 0)], [.1, .07], DARKW, sides=8)
    m.egg('root', (0, 2.56, 0), (.11, .11, .11), OCHRE, seg=9, rings=6)
    m.tube('root', [(-1.25, 2.2, 0), (0, 2.36, 0), (1.25, 2.44, 0)], [.045, .07, .045], '#8a6547', sides=7)
    for s, y in ((-1, 2.2), (1, 2.44)):
        for a in range(3):
            dx, dz = .4 * math.sin(a * 2.094), .4 * math.cos(a * 2.094)
            m.tube('root', [(s * 1.25, y, 0), (s * 1.25 + dx, y - 1.25, dz)], .011, '#d2c4a0', sides=4)
        m.lathe('root', (s * 1.25, y - 1.32, 0), [(.12, 0), (.4, .07), (.44, .1), (.38, .09), (0, .05)], '#c98f4a', sides=14)
    m.lathe('root', (-1.25, .92, 0), [(.36, 0), (.2, .2), (0, .34)], '#f8f4ea', sides=12)
    for i, (x, z, r) in enumerate(((1.05, 0, .14), (1.35, .12, .11), (1.36, -.13, .09))):
        m.lathe('root', (x, 1.18, z), [(r, 0), (r, r * 1.3), (r * .5, r * 1.6), (r * .5, r * 1.9), (0, r * 1.95)], '#6d7378', sides=9)
    for x, z, k in ((-.95, .85, 1.1), (.1, 1.0, .9), (.95, -.85, 1.0)):
        m.lathe('root', (x, 0, z), [(.52 * k, 0), (.34 * k, .3 * k), (.12 * k, .62 * k), (0, .7 * k)], '#f8f4ea', sides=12, paint=lambda p, n, c: tuple(v * (.94 + .08 * grit(round(p.x, 2), round(p.y, 2), p.z)) for v in c))
    return m


def f_falo():
    """Winter: logs stacked for a tall fire, stones around."""
    m = M('f_falo')
    for i, (x, z, a) in enumerate(ring(12, 1.05)):
        q = grit(i, 3)
        m.egg('root', (x, .08, z), (.2 + .06 * q, .16, .18), ['#a39d8e', '#8f8b7e', '#7d7a70'][i % 3], r3=(0, a, 0), seg=7, rings=5, smooth=False)
    m.lathe('root', (0, 0, 0), [(.9, 0), (.5, .1), (0, .14)], '#4a4038', sides=12)
    for i, (x, z, a) in enumerate(ring(9, .62)):
        m.tube('root', [(x, .02, z), (x * .1, 1.45 + .12 * (i % 3), z * .1)], [.1, .06], ['#6e5138', '#7d6047', '#5b4432'][i % 3], sides=6, paint=fade('#2b2320', '#8a6547', .1, 1.1))
    for i in range(4):
        a = i * .785 + .3
        m.tube('root', [(-.55 * math.sin(a), .16 + .1 * i, -.55 * math.cos(a)), (.55 * math.sin(a), .16 + .1 * i, .55 * math.cos(a))], .085, '#5b4432', sides=6)
    return m


def f_fiamme():
    m = M('f_fiamme')
    for i, (x, z, h, r, c) in enumerate(((0, 0, 1.9, .42, '#ff9a3c'), (.24, .1, 1.35, .28, '#ffb84e'), (-.22, .14, 1.2, .27, '#ff8230'), (.02, -.25, 1.4, .27, '#ffc65a'), (0, .05, 1.0, .3, '#ffe9a8'))):
        m.lathe('root', (x, .3, z), [(r * .5, 0), (r, h * .22), (r * .72, h * .48), (r * .3, h * .76), (0, h)], c, sides=8, flag=.5)
    return m


def f_fascina():
    m = M('f_fascina')
    for i in range(13):
        a, r = i * 2.4, .035 * math.sqrt(i) * 1.1
        x, y = r * math.cos(a), .16 + r * math.sin(a)
        m.tube('root', [(x, y, -.52 + .1 * grit(i)), (x * 1.25, y + .02, .5 + .12 * grit(i, 2))], .03, ['#8a6547', '#7d6047', '#a07a55'][i % 3], sides=5)
    for z in (-.2, .22):
        m.tube('root', [(.17 * math.cos(q), .16 + .17 * math.sin(q), z) for q in [i * math.tau / 8 for i in range(9)]], .014, '#d2c4a0', sides=4)
    return m


def f_festoni():
    """Pennants on a line: any feast."""
    m = M('f_festoni')
    for s in (-1, 1):
        m.lathe('root', (s * 2.3, 0, 0), [(.22, 0), (.2, .14), (.07, .18)], STONE2, sides=8, smooth=False)
        m.tube('root', [(s * 2.3, 0, 0), (s * 2.36, 2.7, 0)], [.055, .04], PALE, sides=7)
        m.egg('root', (s * 2.36, 2.75, 0), (.08, .08, .08), RED, seg=8, rings=6)
    L = lambda x: 2.62 - .42 * (1 - (x / 2.36) ** 2)  # noqa: E731
    m.tube('root', [(x, L(x), 0) for x in [-2.36 + i * .472 for i in range(11)]], .012, '#ead9ae', sides=4)
    for i in range(10):
        x = -2.05 + i * .455
        m.plate('root', [(x - .16, L(x - .16)), (x, L(x) - .42), (x + .16, L(x + .16))], .012, FESTA[i % 4], flag=.75)
    return m


def f_cassa():
    """A chest the tide has rolled about."""
    m = M('f_cassa')
    wood = fade('#4d5a3c', '#8a6547', -.05, .3)
    for i in range(3):
        m.box('root', (0, .1 + i * .16, 0), (.92, .15, .56), '#7d6047', bevel=.015, paint=wood)
    m.lathe('root', (-.46, .5, 0), [(.28, 0), (.29, .02), (.29, .9), (.28, .92)], '#8a6547', r3=(0, 0, -90), sides=14, paint=streak(9, .15, 'x'))
    for x in (-.32, .32):
        m.box('root', (x, .26, 0), (.09, .54, .6), '#4b5054', bevel=.01)
        m.tube('root', [(x, .5 + .3 * math.sin(a), .3 * math.cos(a)) for a in [i * math.pi / 8 for i in range(9)]], .035, '#4b5054', sides=5)
    m.box('root', (0, .5, .3), (.16, .2, .05), OCHRE, bevel=.015)
    m.egg('root', (.4, .66, .16), (.07, .04, .07), '#e8a898', seg=7, rings=4)
    m.tube('root', [(-.5, .62, .2), (-.3, .8, .1), (0, .8, .04), (.2, .74, .2), (.34, .5, .32), (.36, .2, .34)], .022, '#5f7a42', sides=5)
    return m


def o_nastri():
    m = M('o_nastri')
    m.lathe('root', (0, 0, 0), [(.2, 0), (.2, .07), (.07, .1)], STONE2, sides=9, smooth=False)
    m.tube('root', [(0, .02, 0), (0, 1.75, 0)], [.045, .03], SALT, sides=9, paint=lambda p, n, c: rgb(TEAL) if math.floor(p.y * 3 + math.atan2(p.x, p.z) / math.tau) % 2 else c)
    m.egg('root', (0, 1.8, 0), (.07, .07, .07), OCHRE, seg=9, rings=6)
    for i, (x, z, a) in enumerate(ring(5, 1)):
        ribbon(m, (x * .04, 1.7, z * .04), (x * .5, .75 + .12 * (i % 2), z * .5), FESTA[i % 4], w=.06, wave=.05)
    return m


def o_lampioncino():
    m = M('o_lampioncino')
    m.lathe('root', (0, 0, 0), [(.2, 0), (.2, .06), (.06, .09)], WOOD, sides=9)
    m.tube('root', [(0, .03, 0), (-.07, .8, 0), (.05, 1.3, 0), (.26, 1.36, 0)], [.036, .032, .026, .016], DARKW, sides=6)
    lantern(m, (.26, .88, 0), .19, .36, '#f2c46a', .5, squash=-9)
    m.tube('root', [(.26, 1.36, 0), (.27, 1.23, 0)], .008, '#4b4238', sides=4)
    return m


def o_cestasale():
    m = M('o_cestasale')
    basket(m, k=1.0)
    m.plate('root', [(-.02, 0), (.24, .1), (-.02, .2)], .01, RED, at=(0, .68, 0), flag=.75)
    m.tube('root', [(0, .5, 0), (0, .9, 0)], .01, PALE, sides=4)
    return m


def o_braciere():
    m = M('o_braciere')
    for i, (x, z, a) in enumerate(ring(3, .3)):
        m.tube('root', [(x, 0, z), (x * .55, .42, z * .55)], [.025, .03], '#4b5054', sides=5)
    m.lathe('root', (0, .36, 0), [(.1, 0), (.3, .08), (.38, .22), (.35, .22), (.26, .12), (0, .1)], '#5b5f60', sides=14)
    for i, (x, z, a) in enumerate(ring(6, .17)):
        m.egg('root', (x, .53, z), (.1, .07, .08), ['#ff8a3c', '#5a3a2c', '#ffb04e'][i % 3], seg=6, rings=4, smooth=False, flag=.5 if i % 3 != 1 else 1)
    m.lathe('root', (0, .52, 0), [(.1, 0), (.13, .08), (.06, .22), (0, .34)], '#ffb04e', sides=7, flag=.5)
    return m


FESTE = [f_palo, f_barchetta, f_filo, f_paletto, f_lampioncino, f_cesta, f_pesa, f_falo, f_fiamme, f_fascina, f_festoni, f_cassa, o_nastri, o_lampioncino, o_cestasale, o_braciere]
