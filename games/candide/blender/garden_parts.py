"""Woods, stones and small helpers used by the garden and by the sets."""
import sys, os
from plants import *
from puppet import BRASS, INK
out = sys.argv[sys.argv.index('--') + 1]; only = sys.argv[sys.argv.index('--') + 2:]
W1, W2, W3 = ('#a97c50', '#8a6240'), ('#c49a6a', '#a67c50'), ('#7a5a42', '#5f4432')
wood = lambda w=W1, v=.12: paint(w[1], w[0], var=v, scale=6)
stone = lambda v=.12: paint('#b9a88c', '#d6c8ab', var=v, scale=5)
iron = lambda: paint(BRASS, kind='metal', var=.03)


def shift(parts, loc, rz=0, k=1):
    m = Matrix.LocRotScale(Vector(loc), Euler((0, 0, radians(rz))), Vector((k, k, k)))
    for o in flat(parts): o.matrix_world = m @ o.matrix_world
    return parts


