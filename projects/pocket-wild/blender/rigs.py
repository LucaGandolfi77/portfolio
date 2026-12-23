"""Shared skeleton layouts and small helpers for creatures."""
import math
from mathutils import Matrix, Vector
from gaits import add, key, sn


def about(axis, deg):
    """Euler triple (pitch, yaw, roll) for a turn of `deg` around any game-space axis."""
    e = Matrix.Rotation(math.radians(deg), 3, Vector(axis)).to_euler('ZXY')
    return tuple(math.degrees(a) for a in (e.x, e.y, e.z))


def span(axis, stops):
    """Smooth weights along an axis: stops = [(coordinate, bone), ...] in rising order."""
    def f(p):
        v = p[axis]
        if v <= stops[0][0]:
            return [(stops[0][1], 1)]
        for (a, x), (b, y) in zip(stops, stops[1:]):
            if v <= b:
                k = (v - a) / (b - a)
                return [(x, 1 - k), (y, k)] if 0 < k < 1 else [(y if k >= 1 else x, 1)]
        return [(stops[-1][1], 1)]
    return f


def biped_bones(m, body, head, x, hip, arm, tail, eyes=None):
    m.bone('root', (0, 0, 0))
    m.bone('body', body)
    m.bone('head', head, 'body')
    m.bone('eyes', eyes or head, 'head')
    m.bone('tail', tail, 'body')
    for n, sx in (('L', 1), ('R', -1)):
        m.bone('arm' + n, (sx * arm[0], arm[1], arm[2]), 'body')
        m.bone('leg' + n, (sx * x, hip, 0), 'body')


def quad_bones(m, h, zf, zb, x, neck, head, tail, body=None, shin=None):
    m.bone('root', (0, 0, 0))
    m.bone('body', body or (0, h, 0))
    m.bone('neck', neck, 'body')
    m.bone('head', head, 'neck')
    m.bone('eyes', head, 'head')
    m.bone('tail', tail, 'body')
    for n, sx, z in (('FL', 1, zf), ('FR', -1, zf), ('BL', 1, zb), ('BR', -1, zb)):
        m.bone('leg' + n, (sx * x, h, z), 'body')
        if shin:
            m.bone('shin' + n, (sx * x, shin, z), 'leg' + n)


def legs(m, h, zf, zb, x, r, col, foot, rf=None):
    for n, sx, z in (('FL', 1, zf), ('FR', -1, zf), ('BL', 1, zb), ('BR', -1, zb)):
        m.tube('leg' + n, [(sx * x, h, z), (sx * x, h * .45, z), (sx * x, .05, z)], [r, r * .85, r * .9], col, sides=9)
        m.egg('leg' + n, (sx * x, .055, z + r * .25), (r * 1.15, .06, r * 1.35), foot, seg=9, rings=6)
