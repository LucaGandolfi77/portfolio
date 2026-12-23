"""Film gear and furniture shared by the sets."""
from setlib import *

def W(): return mat('wood', '#a9794a', '#7d5430', 9, stretch=(1, 1, .12), bump=.1)
def WD(): return mat('wood_dark', '#5e3c24', '#3a2415', 9, stretch=(1, 1, .15))
def IRON(): return mat('iron', '#2b2d30', '#1d1f22', 20)
def STEEL(): return mat('steel', '#8a9096', '#6a7076', 14)
def BLACK(): return mat('black', '#17171a', kind='flat')
def CANVAS(): return mat('canvas', '#cbb98f', '#a8956c', 14)
def PAPER(): return mat('paper', '#ece2c8', '#d9ccae', 10)
def RED(): return mat('red', '#a5281e', '#7d1c15', 8)
def BRASS(): return mat('brass', '#c79a45', '#8f6a28', 10)

def camera(loc, rz=0, dolly=True):
    n = count(); g = mat('camgrey', '#4e5a5e', '#3b4548', 14); k = BLACK()
    if dolly:
        box(W(), (.8, 1.1, .06), (0, 0, .22), bevel=.01)
        for x in (-.34, .34):
            for y in (-.42, .42): cyl(IRON(), .09, .05, (x, y, .11), (0, 90, 0))
        rod(IRON(), (0, .45, .22), (0, .62, 1.05), .016); rod(IRON(), (-.2, .62, 1.05), (.2, .62, 1.05), .016)
    for a in (90, 210, 330): rod(W(), (.36 * math.cos(math.radians(a)), .36 * math.sin(math.radians(a)), .25), (0, 0, 1.12), .022)
    cyl(k, .075, .1, (0, 0, 1.16)); box(g, (.2, .4, .26), (0, .02, 1.36), bevel=.02, d=2)
    for y in (-.03, .2): cyl(g, .135, .1, (0, y, 1.62), (0, 90, 0), d=2, seg=20)
    cyl(k, .055, .2, (0, -.27, 1.38), (90, 0, 0), d=2); cyl(k, .038, .1, (.07, -.23, 1.46), (90, 0, 0)); cyl(k, .03, .22, (-.13, .12, 1.4), (90, 0, 0))
    prism(k, [(-.13, -.1), (.13, -.1), (.1, .1), (-.1, .1)], .12, (0, -.4, 1.38), d=2); group_from(n, loc, rz)

def arc(loc, rz=0, tilt=-12, h=2.1, on='both', glow='#ffe9c0'):
    n = count(); g = mat('lampgreen', '#5f6f62', '#465148', 12)
    for a in (30, 150, 270): rod(IRON(), (.45 * math.cos(math.radians(a)), .45 * math.sin(math.radians(a)), .02), (0, 0, .5), .018)
    rod(IRON(), (0, 0, .3), (0, 0, h - .28), .025); rod(IRON(), (-.27, 0, h - .28), (.27, 0, h - .28), .018); rod(IRON(), (-.27, 0, h - .28), (-.27, 0, h), .018); rod(IRON(), (.27, 0, h - .28), (.27, 0, h), .018)
    k = count(); cyl(g, .23, .34, (0, .08, 0), (90, 0, 0), seg=20, d=1.6); cyl(IRON(), .25, .06, (0, -.11, 0), (90, 0, 0), seg=20, d=1.6); cyl(mat(f'em_{on}_{glow}', glow, kind='flat', emit=9), .2, .01, (0, -.145, 0), (90, 0, 0), seg=20); cyl(g, .07, .1, (0, .08, .26))
    for sx in (-1, 1): box(BLACK(), (.005, .24, .34), (sx * .31, -.24, 0), (0, 0, sx * -28))
    bpy.context.view_layer.update(); M_ = Matrix.Translation((0, 0, h)) @ Matrix.Rotation(math.radians(-tilt), 4, 'X')
    for o in list(bpy.context.scene.objects)[k:]: o.matrix_world = M_ @ o.matrix_world
    group_from(n, loc, rz)

def chair(loc, rz=0, cloth=None):
    n = count(); w = WD(); c = cloth or mat('chaircloth', '#2f5a5c', '#234446', 14)
    for x in (-.24, .24):
        rod(w, (x, -.2, .02), (x, .2, .46), .014); rod(w, (x, .2, .02), (x, -.2, .46), .014); rod(w, (x, .2, .46), (x, .24, .92), .014); rod(w, (x, -.2, .46), (x, -.2, .66), .012); box(w, (.05, .46, .02), (x, .0, .67))
    sheet(c, [[(-.24, y, .46 - .03 * s), (0, y, .43 - .03 * s), (.24, y, .46 - .03 * s)] for y, s in ((-.2, 0), (0, .5), (.2, 0))], d=1.4); box(c, (.5, .012, .2), (0, .235, .82), (-5, 0, 0), d=1.4); group_from(n, loc, rz)

def crate(loc, s=(.6, .4, .35), rz=0, label=None):
    n = count(); w = W(); box(w, s, (0, 0, s[2] / 2)); 
    for z in (.05, s[2] - .05): box(WD(), (s[0] + .02, s[1] + .02, .05), (0, 0, z))
    group_from(n, loc, rz)

def table(loc, s=(1.6, .7, .8), rz=0, m=None):
    n = count(); w = m or W(); box(w, (s[0], s[1], .05), (0, 0, s[2] - .025), d=1.5, bottom=True)
    for x in (-1, 1):
        for y in (-1, 1): box(w, (.06, .06, s[2] - .05), (x * (s[0] / 2 - .06), y * (s[1] / 2 - .06), (s[2] - .05) / 2))
    box(w, (s[0] - .1, .03, .1), (0, -s[1] / 2 + .06, s[2] - .1), bottom=True); group_from(n, loc, rz)

def lumino(loc, s=1.0):
    n = count(); lathe(mat('lumglass', '#c01f18', '#8f120e', 20), [(.0, 0), (.032, 0), (.036, .01), (.034, .05), (.038, .085)], (0, 0, 0), 12, d=3); cyl(mat('lumwax', '#efe4cc', kind='flat'), .034, .01, (0, 0, .078), d=3); lathe(BRASS(), [(.04, .085), (.042, .092), (.034, .1), (.02, .116), (.0, .12)], (0, 0, 0), 12, d=3); group_from(n, loc, 0, s)

def bulb_line(a, b, n=6, sag=.25, on='both', color='#ffdca0', cage=False):
    a, b = Vector(a), Vector(b); P = [a.lerp(b, i / (n * 2)) - Vector((0, 0, sag * 4 * (i / (n * 2)) * (1 - i / (n * 2)))) for i in range(n * 2 + 1)]; cable(BLACK(), P, .008)
    e = mat(f'em_{on}_bulb{color}', color, kind='flat', emit=14); out = []
    for p in P[1::2]: lathe(e, [(0, -.09), (.022, -.07), (.026, -.05), (.012, -.02), (.01, 0)], tuple(p), 8); out.append(tuple(p + Vector((0, 0, -.06))))
    return out

def pine(loc, h=8, r=2.6):
    """Umbrella pine, Rome's skyline."""
    t = mat('bark', '#5a4433', '#3a2a20', 6); f = mat('pine', '#33452c', '#1d2a1a', 3, contrast=(.4, .6)); rng = np.random.default_rng(int(abs(loc[0] * 10 + loc[1])))
    rod(t, loc, (loc[0] + .3, loc[1], loc[2] + h * .8), .16, d=.3)
    for k in range(5): a = k * 1.26; rod(t, (loc[0] + .3, loc[1], loc[2] + h * .72), (loc[0] + .3 + r * .6 * math.cos(a), loc[1] + r * .6 * math.sin(a), loc[2] + h * .93), .06, 5, .2)
    for k in range(9): a, q = rng.uniform(0, 6.3), rng.uniform(0, .75) ** .7; lathe(f, [(0, .55), (.7, .42), (1.05, .1), (.9, -.12), (0, -.2)], (loc[0] + .3 + r * q * math.cos(a), loc[1] + r * q * math.sin(a), loc[2] + h * .95 + rng.uniform(-.15, .25)), 9, d=.3)

def sky(top, mid, low, sun=None, r=70, glow='#fff'):
    """Vertex-coloured dome, kept apart from the baked set."""
    g = Geo(); rows = []
    for e in (-6, 0, 3, 7, 12, 20, 32, 50, 75, 90): rows.append([(r * math.cos(math.radians(e)) * math.sin(a), -r * math.cos(math.radians(e)) * math.cos(a), r * math.sin(math.radians(e))) for a in [2 * math.pi * k / 40 for k in range(40)]])
    s = Vector(sun).normalized() if sun else None
    def col(i, k, p):
        e = max(0, p[2] / r); c = mix(low, mid, smooth(0, .22, e)); c = mix(c, top, smooth(.15, .8, e))
        if s: c = mix(c, glow, .85 * max(0, Vector(p).normalized().dot(s)) ** 14)
        c = mix(c, '#ffffff', .1 * max(0, math.sin(k * .9 + i * 2.1) * math.sin(k * .37 + i))); return c
    g.grid(rows, col, wrap=True); o = g.mesh('sky'); o.data.materials.append(vc_material('sky')); return o
