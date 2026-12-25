"""Five plain people for the street. Clothes sit on parts 10 and 11, which the game recolours: five bodies, many people."""
import numpy as np
from .geo import *
from .human import *
from .cast import apron, belt, hat_cap, shawl

TOP, LOW = 10, 11


class dye:
    """Everything modelled inside takes the colour of the person who wears it."""
    def __init__(self, g, part):
        self.g, self.part = g, part

    def __enter__(self):
        self.n = len(self.g.p)

    def __exit__(self, *_):
        for i in range(self.n, len(self.g.p)):
            if self.g.m[i] == CLOTH:      # not hands, not boots
                self.g.part[i] = self.part


WHO = dict(
    worker=dict(skin=0xc98f6c, hair=0x3a2c22, style='short', nose=1.15, jaw=.6, stubble=.5, frown=.2),
    woman=dict(skin=0xe2b090, hair=0x5a3c28, style='bun', lips=0xa85a50, nose=.98, jaw=.25, cheek=1.2),
    old=dict(skin=0xdba788, hair=0xcfcac0, style='fringe', nose=1.2, jaw=.4, cheek=1.0, lid=.4, moustache=1.4, beardc=0xd4cfc6, browk=1.3),
    girl=dict(skin=0x9c6848, hair=0x1d1716, style='long', lips=0x8a4a40, nose=.92, jaw=.2, cheek=1.2),
    child=dict(skin=0xe6b797, hair=0x7a5230, style='short', nose=.8, jaw=.1, cheek=1.5),
)


def bowler(g, col=0x3a3632):
    g.set(col, CLOTH, 0, 'head', 60)
    g.lathe([(.100, 1.694), (.146, 1.704), (.140, 1.712), (.104, 1.716), (.106, 1.76), (.088, 1.815), (.02, 1.838)], n=14, at=(0, 0, -.006))


def scarf_head(g, col):
    g.set(col, CLOTH, 0, 'head', 65)
    g.loft([dict(c=(0, 1.60, -.055), r=(.088, .072)), dict(c=(0, 1.68, -.040), r=(.106, .100)), dict(c=(0, 1.745, -.022), r=(.104, .110)), dict(c=(0, 1.80, -.016), r=(.060, .066))], n=12)


def under(g, y=.50):
    """Legs under a long skirt: only what can be seen is kept, so nothing comes through the cloth."""
    keep = [i for i, f in enumerate(g.f) if min(g.p[j][1] for j in f) < y]
    g.f, g.fs = [g.f[i] for i in keep], [g.fs[i] for i in keep]


def wide(g, n, k):
    for i in range(n, len(g.p)):
        g.p[i] = g.p[i] * np.array([k, 1, k])


def cloth(g, *a, **k):
    """A skirt with so few folds that its lining would show through: move the lining well inside."""
    n = len(g.p)
    skirt(g, *a, **k)
    wide(g, n + (len(g.p) - n) // 2, .88)


def single(g):
    """The game draws both sides of every face: a second one on the same corners only flickers."""
    seen, keep = set(), []
    for i, f in enumerate(g.f):
        k = tuple(sorted(f))
        if k not in seen:
            seen.add(k)
            keep.append(i)
    g.f, g.fs = [g.f[i] for i in keep], [g.fs[i] for i in keep]


def build(k, lod=1):
    g = new(lod)
    sk = WHO[k]['skin']
    if k == 'worker':
        with dye(g, LOW):
            legs(g, 0x9a9288, 0x2c211b)
        with dye(g, TOP):
            torso(g, 0xc4bbac, chest=1.06, waist=1.05)
            cloth(g, 0xc4bbac, 1.0, .82, 1.2, waist=1.05, rows_=2)
        arms(g, 0xcdc2aa, thick=1.06, skin=sk)
        belt(g)
        hat_cap(g, 0x4a4640)
    elif k == 'woman':
        legs(g, 0x3a3034, 0x2c211b, thick=.80)
        under(g, .42)
        with dye(g, LOW):
            cloth(g, 0xbab1a4, 1.02, .16, 1.75, folds=1, rows_=6)
        torso(g, 0x5c5650, waist=.98, chest=.90)
        arms(g, 0x5c5650, thick=.98, skin=sk)
        with dye(g, TOP):
            n = len(g.p)
            shawl(g, 0xc8c0b2)
            wide(g, n, 1.07)
    elif k == 'old':
        with dye(g, LOW):
            legs(g, 0x8c857c, 0x1e1a18, thick=.84)
        with dye(g, TOP):
            torso(g, 0xbcb4a8, waist=1.10, chest=1.02)
            cloth(g, 0xbcb4a8, 1.0, .50, 1.40, open_=.4, waist=1.08, rows_=4)
            arms(g, 0xbcb4a8, thick=1.02, skin=sk)
        collar(g, 0xddd4c2, h=.045)
        bowler(g)
    elif k == 'girl':
        legs(g, 0x33303a, 0x2c211b, thick=.80)
        under(g)
        with dye(g, LOW):
            cloth(g, 0xc0b7aa, 1.02, .30, 1.65, folds=1, rows_=5)
        with dye(g, TOP):
            torso(g, 0xc8bfb0, chest=.96, bust=.03)
            arms(g, 0xc8bfb0, thick=.95, skin=sk)
            scarf_head(g, 0xc8bfb0)
        n = len(g.p)
        apron(g, 0xe0d6c0, .03)
        wide(g, n, 1.06)
    else:
        with dye(g, LOW):
            legs(g, 0x9c948a, 0x2c211b, thick=.98)
        with dye(g, TOP):
            torso(g, 0xc4bbac, chest=1.0, waist=1.06)
            cloth(g, 0xc4bbac, 1.0, .74, 1.3, waist=1.06, rows_=2)
            arms(g, 0xc4bbac, thick=1.0, skin=sk)
        g.set(0xa04a3a, CLOTH, 0, 'chest')
        collar(g, 0xa04a3a, h=.06)
        hat_cap(g, 0x6a5a48)
    head(g, WHO[k])
    single(g)
    return g
