"""Every prop of After Dusk. Local space: stands on y=0, faces +z. k = Kit, o = options."""
import math, random
from mathutils import Vector, noise as mn
W1, W2, W3 = (1.15, .98, .8), (.92, .74, .6), (1.4, 1.25, 1.05)   # wood tones
CREAM, BLACK, STEEL, BRASS = (1, .97, .88), (.09, .09, .1), (.7, .72, .74), (.95, .72, .34)
FAB = [(.24, .32, .30), (.52, .26, .20), (.30, .32, .42), (.46, .40, .28)]


def legs(k, w, d, h, r=.022, mat='wood', tint=W1, inset=.05):
    for sx in (-1, 1):
        for sz in (-1, 1): k.cyl(r * .7, h, 8, (sx * (w / 2 - inset), 0, sz * (d / 2 - inset)), r1=r, mat=mat, tint=tint)


def drawers(k, w, h, y, z, nx, ny, tint, x0=0, mat='wood', knob=BRASS):
    cw, ch = w / nx, h / ny
    for i in range(nx):
        for j in range(ny):
            x, yy = x0 - w / 2 + cw * (i + .5), y + ch * (j + .5); k.box(cw - .02, ch - .02, .02, (x, yy, z), mat, tint, bev=.006); k.ball(.013, (x, yy, z + .022), mat='metal', tint=knob, n=8, m=5)


def sofa(k, o, w=2.1):
    t = FAB[o.get('pal', 0)]; dk = tuple(c * .8 for c in t)
    k.box(w - .1, .2, .8, (0, .24, 0), 'fabric', dk, bev=.03); legs(k, w - .1, .8, .14)
    n = max(1, round(w / 1.0))
    for i in range(n):
        x = (i - (n - 1) / 2) * (w - .42) / n; k.pillow((w - .42) / n - .01, .2, .66, (x, .43, .08), tint=t); k.pillow((w - .42) / n - .01, .5, .22, (x, .66, -.27), (-12, 0, 0), tint=t)
    for sx in (-1, 1): k.pillow(.24, .42, .84, (sx * (w / 2 - .12), .42, 0), tint=dk)
    k.box(w - .2, .6, .1, (0, .5, -.38), 'fabric', dk, bev=.04)
    if w > 1.5: k.pillow(.42, .4, .16, (-.62, .66, -.06), (-24, 14, 8), tint=(.62, .5, .3)); k.surf(lambda u, v: (.35 + u * .6, .56 + .02 * math.sin(u * 14 + v * 3) if v < .55 else .56 - (v - .55) * .7, -.1 + min(v, .55) * .98 + .03 * math.sin(u * 9)), 12, 10, 'fabric', (.7, .62, .5), two=True)


def armchair(k, o): sofa(k, {'pal': o.get('pal', 1)}, .9)


def tv(k, o):
    k.box(1.1, .42, .46, (0, .21, 0), 'wood', W2); drawers(k, 1.04, .3, .06, .235, 2, 1, W1); k.box(.74, .56, .1, (0, .72, .15), 'wood', (.34, .26, .22), bev=.02); k.box(.6, .46, .3, (0, .7, -.05), 'metal', BLACK, bev=.05)
    k.surf(lambda u, v: ((u - .5) * .5 - .06, .54 + v * .38, .205 + .02 * math.sin(u * math.pi) * math.sin(v * math.pi)), 8, 6, 'plaster', (.35, .4, .45), emit=2, uvs=(.1, .1))
    for i in range(3): k.cyl(.018, .02, 10, (.27, .6 + i * .1, .2), rot=(90, 0, 0), mat='metal', tint=STEEL)
    for sx in (-1, 1): k.tube([(0, 1.0, 0), (sx * .22, 1.42, -.05)], .003, 4, tint=STEEL)


def coffee(k, o): k.box(1.1, .035, .55, (0, .4, 0), 'wood', W1); k.box(1.0, .02, .45, (0, .16, 0), 'wood', W2); legs(k, 1.1, .55, .39); k.box(.26, .015, .19, (.2, .427, .05), 'paper', (.8, .3, .25), (0, 12, 0)); k.box(.25, .012, .18, (.2, .44, .05), 'paper', (.7, .8, .8), (0, -7, 0)); mug(k, (-.25, .418, .08))


def mug(k, at): k.lathe([(.0, .004), (.034, 0), (.038, .09), (.034, .09), (.03, .01), (.0, .012)], 12, at, 'plaster', CREAM, cap=False); k.tube([(at[0] + .036 + .028 * math.sin(a) , at[1] + .045 + .028 * math.cos(a), at[2]) for a in [i * math.pi / 5 for i in range(6)]], .005, 5, 'plaster', CREAM)


def rug(k, o):
    w, d = o['w'], o['d']; tint = [(1, 1, 1), (.7, .8, .9), (.8, 1, .8)][o.get('pal', 0)]
    k.surf(lambda u, v: ((u - .5) * w, .006 + .012 * max(0, mn.noise(Vector((u * w * 1.3, v * d * 1.3, 3)))), (v - .5) * d), int(w * 4), int(d * 4), 'rug', tint, uvs=(max(1, round(w / d / 1.4)) if w > d * 2 else 1, 1), flip=True)
    for s in (-1, 1):
        for i in range(int(d / .04)): k.box(.05, .004, .012, (s * (w / 2 + .02), .005, -d / 2 + .02 + i * .04), 'fabric', (.8, .72, .55), (0, (i * 37 % 20) - 10, 0), bev=0)


def bookcase(k, o):
    w = o.get('w', 1.2); T = W2
    for s in (-1, 1): k.box(.03, 2.1, .32, (s * (w / 2 - .015), 1.05, 0), 'wood', T)
    k.box(w, .03, .34, (0, 2.1, 0), 'wood', T); k.box(w, .08, .32, (0, .04, 0), 'wood', T); k.box(w, 2.05, .015, (0, 1.05, -.15), 'wood', T, bev=0); R = k.rnd
    for i in range(5):
        y = .09 + i * .4; k.box(w - .05, .025, .3, (0, y, 0), 'wood', T, bev=.004)
        if o.get('files'):
            x = -w / 2 + .05
            while x < w / 2 - .12: b = .07 + R.random() * .03; k.box(b, .3, .24, (x + b / 2, y + .165, .01), 'paper', [(.5, .45, .4), (.35, .4, .36), (.6, .5, .36)][R.randrange(3)], bev=.004); k.box(b * .6, .07, .002, (x + b / 2, y + .2, .132), 'paper', CREAM, bev=0); x += b + (.004 if R.random() < .85 else .12)
        else:
            a = R.random() * .4 if i % 2 else .0; b = w - .08 if R.random() < .6 else (w - .08) * (.5 + R.random() * .35); u = R.random(); j = R.randrange(4) / 4; h = .27 + R.random() * .04
            x0 = -w / 2 + .04; z = .07
            k.put([(x0, y + .012, z), (x0 + b, y + .012, z), (x0 + b, y + .012 + h, z), (x0, y + .012 + h, z), (x0, y + .012 + h, z - .2), (x0 + b, y + .012 + h, z - .2), (x0 + b, y + .012, z - .2)], [[0, 1, 2, 3], [3, 2, 5, 4], [1, 6, 5, 2]], 'books', uv=[[(u, j + .008), (u + b / 1.1, j + .008), (u + b / 1.1, j + .245), (u, j + .245)], [(u, j + .02)] * 4, [(u, j + .05), (u + .01, j + .05), (u + .01, j + .2), (u, j + .2)]], tint=(1.55, 1.55, 1.55), smooth=False)
            if b < w * .8: k.lathe([(.0, 0), (.05, .0), (.07, .08), (.03, .16), (.04, .2)], 10, (w / 2 - .16, y + .013, 0), 'plaster', [(.3, .4, .5), (.7, .5, .35)][i % 2]) if i % 2 else k.box(.18, .22, .02, (w / 2 - .17, y + .12, 0), 'wood', BRASS, (-12, 0, 0))


def lampshade(k, y, r0, r1, h, emit, tint=(1, .86, .6)):
    k.lathe([(r0, y), (r1, y + h)], 16, (0, 0, 0), 'fabric', tint, emit=emit, cap=False); k.lathe([(r1 - .004, y + h), (r0 - .004, y)], 16, (0, 0, 0), 'fabric', tint, emit=emit, cap=False)


def floorlamp(k, o): k.lathe([(.0, 0), (.15, 0), (.15, .02), (.03, .04), (.012, .06), (.012, 1.35)], 14, mat='metal', tint=BRASS); lampshade(k, 1.3, .2, .13, .26, 0, (.8, .66, .44))
def bedlamp(k, o): k.lathe([(0, 0), (.07, 0), (.075, .02), (.03, .05), (.05, .12), (.02, .2), (.01, .26)], 14, mat='plaster', tint=(.4, .55, .55)); lampshade(k, .22, .13, .08, .17, 2)


def desklamp(k, o):
    k.lathe([(0, 0), (.08, 0), (.08, .015), (.0, .02)], 14, mat='metal', tint=(.15, .3, .24)); k.tube([(0, .01, 0), (0, .22, -.03), (0, .4, .02), (0, .44, .1)], .008, 6, tint=BRASS)
    k.lathe([(.03, .06), (.05, .04), (.09, -.04)], 14, (0, .42, .14), 'metal', (.12, .32, .25), (18, 0, 0), cap=False); k.lathe([(.085, -.04), (.045, .035), (.0, .05)], 14, (0, .42, .14), 'plaster', CREAM, (18, 0, 0), emit=o.get('e', 2), cap=False)


def sideboard(k, o): w = o.get('w', 1.3); k.box(w, .62, .4, (0, .47, 0), 'wood', W2, bev=.012); k.box(w + .04, .03, .44, (0, .8, 0), 'wood', W1); legs(k, w, .4, .17); drawers(k, w - .04, .16, .6, .2, 2, 1, W1); drawers(k, w - .04, .38, .19, .2, 2, 1, W1)


def landline(k, o, dial=True):
    B = (.13, .13, .14); k.box(.2, .05, .2, (0, .025, 0), 'metal', B, bev=.012, seg=2); k.box(.17, .06, .13, (0, .07, -.02), 'metal', B, (-18, 0, 0), bev=.02, seg=2)
    k.lathe([(.0, .012), (.05, .012), (.055, 0)], 18, (0, .083, .045), 'plaster', CREAM, (32, 0, 0))
    for i in range(10): a = math.radians(-60 + i * 30); k.cyl(.007, .004, 8, (math.cos(a) * .038, .095 - math.sin(a) * .02 + 0, .053 + math.sin(a) * .032), mat='metal', tint=BLACK, rot=(32, 0, 0))
    k.tube([(-.1, .13, -.03), (-.05, .15, -.03), (.05, .15, -.03), (.1, .13, -.03)], .013, 8, tint=B)
    for s in (-1, 1): k.lathe([(0, 0), (.03, 0), (.032, .02), (.018, .04), (0, .042)], 12, (s * .1, .105, -.03), 'metal', B)
    k.tube([(-.1, .11, -.03)] + [(-.12 - .012 * math.sin(i), .02 + .05 * abs(math.cos(i * .2)), -.02 + i * .006 + .012 * math.cos(i)) for i in range(20)], .003, 4, tint=B)


def mirror(k, o): w, h = o.get('w', .6), o.get('h', .8); [k.box(*b, 'wood', W2) for b in ((w + .06, .04, .03, (0, h / 2, 0)), (w + .06, .04, .03, (0, -h / 2, 0)), (.04, h, .03, (w / 2, 0, 0)), (.04, h, .03, (-w / 2, 0, 0)))]; k.box(w, h, .01, (0, 0, 0), 'metal', (.3, .34, .36), bev=0)


def coatrack(k, o):
    k.lathe([(.0, 0), (.19, 0), (.19, .02), (.025, .05), (.02, 1.7), (.03, 1.74), (0, 1.77)], 12, tint=W2)
    for i in range(5): a = i * 1.257; k.tube([(0, 1.55, 0), (math.cos(a) * .12, 1.6, math.sin(a) * .12), (math.cos(a) * .17, 1.7, math.sin(a) * .17)], .008, 5, 'wood', W2)
    def coat(u, v):
        a = u * math.pi * 2; r = (.05 + .13 * min(1, v * 3) + .05 * v) * (1 + .18 * math.sin(a * 5 + v * 2) * v); return (math.cos(a) * r * 1.15, 1.62 - v * .98, .13 + math.sin(a) * r * .7)
    k.surf(coat, 28, 14, 'fabric', (.22, .2, .24)); k.pillow(.12, .6, .12, (.2, 1.2, .16), (0, 0, 8), tint=(.2, .18, .22)); k.surf(lambda u, v: (-.12 + .05 * math.cos(u * 6.28), 1.6 - v * .7, -.06 + .03 * math.sin(u * 6.28)), 10, 6, 'fabric', (.6, .24, .18))


def counter(k, o): k.box(.6, .1, .54, (0, .05, -.02), 'metal', BLACK, bev=0); k.box(.6, .74, .58, (0, .47, 0), 'metal', (.75, .8, .7), bev=.006); k.box(.6, .04, .62, (0, .87, .01), 'wood', W3); drawers(k, .58, .15, .68, .295, 1, 1, (.8, .85, .74), mat='metal'); drawers(k, .58, .55, .12, .295, 1, 1, (.8, .85, .74), mat='metal')
def sinkunit(k, o):
    k.box(1.2, .1, .54, (0, .05, -.02), 'metal', BLACK, bev=0); k.box(1.2, .72, .58, (0, .46, 0), 'metal', (.75, .8, .7), bev=.006); drawers(k, 1.18, .7, .12, .295, 2, 1, (.8, .85, .74), mat='metal'); k.box(1.2, .03, .1, (0, .875, .26), 'metal', STEEL); k.box(1.2, .03, .12, (0, .875, -.24), 'metal', STEEL)
    for x, w in ((-.55, .1), (.35, .5)): k.box(w, .03, .5, (x, .875, 0), 'metal', STEEL)
    k.box(.62, .02, .42, (-.2, .72, 0), 'metal', STEEL, bev=0); [k.box(.62, .16, .015, (-.2, .8, s * .2), 'metal', STEEL, bev=0) for s in (-1, 1)]; [k.box(.015, .16, .4, (-.2 + s * .31, .8, 0), 'metal', STEEL, bev=0) for s in (-1, 1)]
    k.tube([(-.2, .88, -.24), (-.2, 1.12, -.24), (-.2, 1.17, -.18), (-.2, 1.14, -.08), (-.2, 1.1, -.07)], .013, 8, tint=STEEL); [k.lathe([(0, 0), (.025, 0), (.02, .04), (0, .05)], 8, (-.2 + s * .1, .89, -.24), 'metal', STEEL) for s in (-1, 1)]
    for i in range(4): k.lathe([(0, .0), (.05, .0), (.1, .02)], 14, (.3 + i * .05, 1.0, 0), 'plaster', CREAM, (0, 0, 80))
    k.box(.3, .02, .4, (.37, .9, 0), 'metal', STEEL)
def stove(k, o):
    k.box(.6, .88, .58, (0, .44, 0), 'metal', CREAM, bev=.01); k.box(.46, .36, .02, (0, .36, .295), 'metal', BLACK); k.tube([(-.2, .6, .33), (.2, .6, .33)], .01, 6, tint=STEEL); [k.cyl(.02, .025, 10, (-.21 + i * .105, .76, .29), rot=(90, 0, 0), mat='metal', tint=BLACK) for i in range(5)]
    for sx in (-.14, .14):
        for sz in (-.13, .13): k.lathe([(.05, 0), (.05, .015), (0, .015)], 12, (sx, .88, sz), 'metal', BLACK); [k.box(.2, .01, .012, (sx, .905, sz), 'metal', BLACK, (0, a, 0), bev=0) for a in (0, 90)]
def fridge(k, o): k.box(.64, 1.72, .62, (0, .88, 0), 'metal', CREAM, bev=.05, seg=3); k.box(.62, .008, .63, (0, 1.22, .01), 'metal', BLACK, bev=0); k.box(.03, .26, .04, (.25, 1.02, .33), 'metal', STEEL); k.box(.03, .2, .04, (.25, 1.42, .33), 'metal', STEEL); [k.box(.1, .14, .003, (-.14 + i * .13, 1.0 + (i % 2) * .08, .313), 'paper', [(1, 1, .9), (.9, .6, .5), (.6, .8, .9)][i], (0, 0, (i - 1) * 7), bev=0) for i in range(3)]
def cupboard(k, o): w = o['w']; k.box(w, .66, .32, (0, .33, 0), 'metal', (.75, .8, .7)); drawers(k, w - .02, .62, .02, .165, max(1, round(w / .5)), 1, (.8, .85, .74), mat='metal')
def table(k, o):
    w = o.get('w', 1.3); k.box(w, .035, .85, (0, .74, 0), 'wood', W3 if not o.get('bench') else W1, bev=.01, seg=2); k.box(w - .16, .08, .7, (0, .68, 0), 'wood', W1); legs(k, w, .85, .72, .032, inset=.09)
def chair(k, o):
    legs(k, .42, .42, .45, .02, inset=.03); k.box(.42, .03, .42, (0, .46, 0), 'wood', W1, bev=.012)
    for s in (-1, 1): k.tube([(s * .18, .46, -.19), (s * .185, .7, -.21), (s * .18, .93, -.26)], .015, 6, 'wood', W1)
    for y in (.6, .74, .88): k.box(.36, .05, .014, (0, y, -.2 - (y - .46) * .13), 'wood', W1, (-8, 0, 0))
def pendant(k, o): k.tube([(0, 0, 0), (0, -.72, 0)], .004, 4, tint=BLACK); k.lathe([(.04, .0), (.05, -.03), (0, .01)], 10, mat='plaster', tint=CREAM); k.lathe([(.03, -.7), (.08, -.74), (.2, -.86)], 18, mat='metal', tint=(.55, .2, .14), cap=False); k.lathe([(.195, -.86), (.075, -.745), (0, -.72)], 18, mat='plaster', tint=CREAM, emit=1, cap=False); k.ball(.045, (0, -.82, 0), emit=1, mat='plaster', tint=CREAM)
def ceilinglight(k, o): k.lathe([(0, 0), (.06, 0), (.06, -.02), (.16, -.04), (.17, -.08), (.11, -.14), (0, -.16)][::-1], 18, mat='plaster', tint=CREAM, emit=o.get('e', 1)); k.lathe([(.18, -.035), (.18, -.02), (.06, 0)], 18, mat='metal', tint=BRASS, cap=False)
def bed(k, o):
    w = o.get('w', 1.5); k.box(w, .22, 2.0, (0, .24, 0), 'wood', W2); k.box(w + .06, .95, .06, (0, .5, -1.0), 'wood', W2, bev=.02); k.box(w + .06, .5, .05, (0, .27, 1.0), 'wood', W2, bev=.02); k.pillow(w - .02, .26, 1.94, (0, .44, 0), tint=(.95, .93, .88), e=.18, n=20)
    for s in (-1, 1): k.pillow(.6, .17, .4, (s * .35, .62, -.72), (-10, s * 5, 0), tint=(.95, .93, .9))
    def cover(u, v):
        x = (u - .5) * (w + .34); e = max(0, abs(x) - w / 2 + .02); z = -.42 + v * 1.4; n = mn.noise(Vector((x * 2.6, z * 2.6, 1))) * .035 + mn.noise(Vector((x * 6, z * 5, 5))) * .014; return (math.copysign(min(abs(x), w / 2 + .03), x) if e else x, .605 + n - e * 1.6 - (.05 if v < .06 else 0), z)
    k.surf(cover, 26, 22, 'fabric', (.36, .42, .5), uvs=(3, 3), flip=True)
def nightstand(k, o): k.box(.46, .4, .38, (0, .33, 0), 'wood', W2); k.box(.48, .025, .4, (0, .54, 0), 'wood', W1); legs(k, .46, .38, .14); drawers(k, .42, .34, .16, .19, 1, 2, W1)
def wardrobe(k, o): w = o.get('w', 1.4); k.box(w, 1.98, .56, (0, 1.06, 0), 'wood', W2, bev=.012); k.box(w + .08, .07, .62, (0, 2.07, 0), 'wood', W1, bev=.02); k.box(w + .04, .1, .58, (0, .05, 0), 'wood', W1); [(k.box(w / 2 - .02, 1.8, .025, (s * w / 4, 1.05, .285), 'wood', W1), k.box(w / 2 - .18, .74, .012, (s * w / 4, 1.45, .3), 'wood', W2, bev=.02), k.box(w / 2 - .18, .7, .012, (s * w / 4, .62, .3), 'wood', W2, bev=.02), k.ball(.018, (s * .05, 1.05, .315), mat='metal', tint=BRASS)) for s in (-1, 1)]
def bath(k, o):
    def f(u, v):
        a = u * math.pi * 2; q = lambda c, p: math.copysign(abs(c) ** p, c); prof = [(.31, .1), (.36, .52), (.375, .58), (.35, .6), (.325, .57), (.29, .3), (.2, .16), (0.001, .15)]; i = min(int(v * 7), 6); t = v * 7 - i; r = prof[i][0] * (1 - t) + prof[i + 1][0] * t; y = prof[i][1] * (1 - t) + prof[i + 1][1] * t; return (q(math.cos(a), .75) * r, y, q(math.sin(a), .75) * r * 2.2)
    k.surf(lambda u, v: f(1 - u, v), 28, 14, 'plaster', (1, 1, .97)); [k.lathe([(.02, 0), (.045, .06), (.03, .14)], 8, (sx * .22, 0, sz * .6), 'metal', BRASS) for sx in (-1, 1) for sz in (-1, 1)]; k.tube([(0, .6, -.78), (0, .78, -.78), (0, .8, -.7), (0, .74, -.62)], .014, 8, tint=STEEL)
def toilet(k, o): k.lathe([(.1, 0), (.11, .06), (.09, .18), (.17, .36), (.19, .4), (.15, .4), (.1, .25), (0, .2)], 16, (0, 0, .06), 'plaster', CREAM, cap=False); k.box(.4, .34, .17, (0, .6, -.22), 'plaster', CREAM, bev=.03, seg=2); k.lathe([(.0, .02), (.19, .02), (.2, 0)], 16, (0, .41, .06), 'wood', W1)
def basin(k, o): k.lathe([(.13, 0), (.07, .1), (.06, .6), (.1, .66)], 12, mat='plaster', tint=CREAM); k.lathe([(.08, .64), (.24, .74), (.27, .84), (.24, .845), (.2, .76), (0, .72)], 20, (0, 0, 0), 'plaster', CREAM, cap=False); k.tube([(0, .82, -.22), (0, .95, -.22), (0, .96, -.12)], .012, 8, tint=STEEL)
def radiator(k, o): [k.box(.05, .62, .09, (-.36 + i * .06, .36, .06), 'metal', CREAM, bev=.018) for i in range(13)]; k.tube([(-.42, .08, .06), (.42, .08, .06)], .012, 6, tint=CREAM)
def picture(k, o):
    i = o['i']; w, h = [(.3, .4), (.4, .3), (.26, .34), (.36, .46), (.5, .36), (.24, .3)][i % 6]; t = o.get('tilt', (i % 3 - 1) * 1.5)
    k.box(w + .06, h + .06, .022, (0, 0, .012), 'wood', [W2, BRASS, W1][i % 3], (0, 0, t), bev=.007); k.box(w, h, .004, (0, 0, .025), 'paper', CREAM, (0, 0, t), bev=0)
    R = random.Random(i); c = [(.22, .26, .3), (.35, .3, .22), (.2, .28, .22)][i % 3]
    if i % 2:   # landscape
        k.box(w * .8, h * .4, .003, (0, h * .18, .0275), 'plaster', (.55, .6, .6), (0, 0, t), bev=0); k.box(w * .8, h * .38, .003, (0, -h * .2, .0275), 'plaster', c, (0, 0, t), bev=0); k.box(w * .16, h * .2, .003, (w * (R.random() - .5) * .5, h * .06, .029), 'plaster', (.2, .15, .12), (0, 0, t), bev=0)
    else:       # a portrait whose face has faded
        k.box(w * .8, h * .82, .003, (0, 0, .0275), 'plaster', c, (0, 0, t), bev=0); k.lathe([(0, .004), (w * .17, .003), (w * .18, 0)], 14, (0, h * .1, .029), 'plaster', (.72, .62, .5), (90, 0, 0)); k.lathe([(0, .003), (w * .3, .002), (w * .31, 0)], 14, (0, -h * .3, .0285), 'plaster', (.12, .12, .14), (90, 0, 0))
def clock(k, o): s = o.get('s', 1); k.lathe([(0, 0), (.15 * s, 0), (.16 * s, .03), (.14 * s, .04), (.135 * s, .025)], 20, (0, 0, 0), 'wood', W2, (90, 0, 0), cap=False); k.lathe([(.135 * s, .02), (0, .021)], 20, (0, 0, 0), 'plaster', CREAM, (90, 0, 0), cap=False); k.box(.01, .08 * s, .003, (.015, .035 * s, .027), 'metal', BLACK, (0, 0, -30), bev=0); k.box(.008, .11 * s, .003, (-.03, .035 * s, .028), 'metal', BLACK, (0, 0, 50), bev=0); [k.box(.006, .02, .002, (math.sin(a) * .115 * s, math.cos(a) * .115 * s, .025), 'metal', BLACK, (0, 0, -math.degrees(a)), bev=0) for a in [i * math.pi / 6 for i in range(12)]]
def box(k, o): k.box(.5, .38, .4, (0, .19, 0), 'paper', (.8, .68, .5), bev=.006); k.box(.5, .003, .06, (0, .382, 0), 'paper', (1, .95, .8), bev=0); k.box(.22, .004, .19, (.13, .4, .25), 'paper', (.8, .68, .5), (30, 0, 0), bev=0); k.box(.2, .1, .003, (0, .22, .202), 'paper', CREAM, (0, 0, 3), bev=0)
def desk(k, o): k.box(1.4, .035, .7, (0, .745, 0), 'wood', W1, bev=.01); [k.box(.36, .6, .6, (s * .48, .42, 0), 'wood', W2) for s in (-1, 1)]; [drawers(k, .34, .56, .14, .305, 1, 3, W1, s * .48) for s in (-1, 1)]; legs(k, 1.36, .62, .14); k.box(.21, .01, .3, (-.2, .768, .05), 'paper', CREAM, (0, 8, 0), bev=0); k.box(.21, .012, .3, (-.14, .779, .02), 'paper', (.9, .88, .8), (0, -14, 0), bev=0)
def typewriter(k, o): k.box(.34, .08, .34, (0, .05, 0), 'metal', (.14, .2, .18), bev=.02); k.box(.34, .1, .12, (0, .13, -.09), 'metal', (.14, .2, .18), bev=.03); k.lathe([(.022, -.2), (.022, .2)], 10, (0, .19, -.1), 'metal', BLACK, (0, 0, 90)); k.surf(lambda u, v: ((u - .5) * .21, .19 + v * .2, -.12 - .05 * v * v), 2, 5, 'paper', CREAM, two=True); [k.cyl(.009, .012, 6, (-.12 + i * .026 + (j % 2) * .01, .085 + .0 - j * .008, .03 + j * .03), mat='metal', tint=CREAM) for i in range(10) for j in range(4)]
def curtain(k, o): w, h = o['w'] * (1 - o.get('gather', 0)), o['h']; k.tube([(-o['w'] / 2, h, 0), (o['w'] / 2, h, 0)], .012, 6, tint=BRASS); k.surf(lambda u, v: (-o['w'] / 2 + u * w, h - v * (h - .08), .035 * math.sin(u * 40) * (.6 + .4 * v)), 40, 8, 'fabric', o.get('tint', (.7, .74, .66)), uvs=(2, 3), two=True)
def window(k, o):
    w, h = o['w'], o['h']; T = CREAM
    for s in (-1, 1): k.box(.06, h, .2, (s * (w / 2 - .03), h / 2, 0), 'metal', T)
    k.box(w, .06, .2, (0, h - .03, 0), 'metal', T); k.box(w + .1, .05, .3, (0, .0, 0), 'metal', T); k.box(.045, h, .05, (0, h / 2, 0), 'metal', T); k.box(w, .035, .045, (0, h * .66, 0), 'metal', T)
def frame(k, o):
    w = o['w']; h = 2.1
    for s in (-1, 1): k.box(.05, h, .17, (s * (w / 2 + .0), h / 2, 0), 'wood', W2, bev=.004); [k.box(.09, h + .06, .02, (s * (w / 2 + .045), (h + .06) / 2, z * .085), 'wood', W2, bev=.005) for z in (-1, 1)]
    k.box(w + .05, .05, .17, (0, h, 0), 'wood', W2, bev=.004); [k.box(w + .18, .09, .02, (0, h + .06, z * .085), 'wood', W2, bev=.005) for z in (-1, 1)]; k.box(w, .012, .16, (0, .004, 0), 'wood', W2, bev=.003)
def vase(k, o): k.lathe([(0, 0), (.05, 0), (.08, .08), (.05, .17), (.035, .2), (.045, .22)], 14, mat='plaster', tint=(.35, .5, .55)); [k.tube([(0, .18, 0), (math.cos(a) * .05, .34, math.sin(a) * .05), (math.cos(a) * .13, .38 - .04 * (i % 3), math.sin(a) * .13)], .003, 4, 'leaf', (.7, .6, .4)) for i, a in enumerate([j * 1.05 for j in range(6)])]; [k.ball(.022, (math.cos(j * 1.05) * .13, .375 - .04 * (j % 3), math.sin(j * 1.05) * .13), sy=.6, mat='fabric', tint=(.36, .22, .16), n=7, m=4) for j in range(6)]
def grandclock(k, o): k.box(.5, .4, .32, (0, .2, 0), 'wood', W2); k.box(.38, 1.15, .24, (0, .95, 0), 'wood', W2); k.box(.24, .9, .01, (0, .95, .122), 'metal', BLACK, bev=0); k.box(.5, .52, .3, (0, 1.76, 0), 'wood', W2, bev=.02); k.box(.54, .06, .34, (0, 2.04, 0), 'wood', W1); clock2(k, (0, 1.77, .15)); k.tube([(0, 1.3, .13), (0, .75, .13)], .004, 4, tint=BRASS); k.lathe([(0, 0), (.055, 0), (.055, .01), (0, .012)], 14, (0, .74, .13), 'metal', BRASS, (90, 0, 0))
def clock2(k, at): k.lathe([(.17, .0), (.15, .02), (0, .012)], 20, at, 'plaster', CREAM, (90, 0, 0), cap=False); k.box(.01, .1, .003, (at[0] + .02, at[1] + .04, at[2] + .025), 'metal', BLACK, (0, 0, -40), bev=0); k.box(.008, .13, .003, (at[0], at[1] + .06, at[2] + .027), 'metal', BLACK, bev=0)
def shelfclocks(k, o):
    k.box(1.4, .8, .3, (0, .4, 0), 'wood', W2); drawers(k, 1.36, .7, .06, .15, 3, 2, W1); R = k.rnd
    for sh in (.82, 1.2): k.box(1.4, .025, .26, (0, sh, 0), 'wood', W1)
    for s in (-1, 1): k.box(.03, .7, .26, (s * .685, 1.15, 0), 'wood', W2)
    for y in (.835, 1.215):
        x = -.58
        while x < .6:
            t = R.randrange(3); z = .03
            if t == 0: k.box(.2, .18, .1, (x, y + .09, z), 'wood', W1, bev=.03, seg=2); k.lathe([(.07, 0), (0, .008)], 14, (x, y + .1, z + .052), 'plaster', CREAM, (90, 0, 0), cap=False)
            elif t == 1: k.lathe([(.06, -.03), (.065, 0), (.06, .03), (0, .03)], 14, (x, y + .08, z), 'metal', BRASS, (90, 0, 0)); k.lathe([(.05, 0), (0, .004)], 12, (x, y + .08, z + .032), 'plaster', CREAM, (90, 0, 0), cap=False); [k.ball(.028, (x + s * .035, y + .15, z), sy=.7, mat='metal', tint=BRASS, n=8, m=4) for s in (-1, 1)]
            else: k.lathe([(0, 0), (.06, 0), (.05, .02), (.02, .05), (.05, .1), (.055, .2), (.02, .26), (0, .27)], 12, (x, y, z), 'metal', BRASS); k.lathe([(.045, 0), (0, .004)], 12, (x, y + .15, z + .056), 'plaster', CREAM, (90, 0, 0), cap=False)
            x += .24 + R.random() * .06
def cabinetdisplay(k, o): k.box(1.1, .7, .4, (0, .35, 0), 'wood', W2); drawers(k, 1.06, .6, .06, .2, 2, 1, W1); [k.box(.04, 1.2, .04, (sx * .53, 1.3, sz * .18), 'wood', W2) for sx in (-1, 1) for sz in (-1, 1)]; k.box(1.14, .06, .44, (0, 1.9, 0), 'wood', W1); [k.box(1.04, .015, .36, (0, y, 0), 'wood', W1, bev=0) for y in (1.05, 1.4)]; [k.lathe([(0, 0), (.05, 0), (.04, .02), (.015, .05), (.05, .1), (.05, .2), (0, .24)], 10, (x, y, 0), 'metal', BRASS) for y in (.71, 1.06, 1.41) for x in (-.36, -.12, .13, .37)]
def fusebox(k, o): k.box(.36, .5, .1, (0, 0, .05), 'metal', (.5, .54, .5), bev=.01); [k.box(.05, .08, .03, (-.1 + i * .066, .06, .11), 'metal', BLACK) for i in range(4)]; k.tube([(0, .25, .04), (0, 1.25, .04)], .014, 6, tint=(.5, .54, .5))
def kettle(k, o): k.lathe([(0, 0), (.09, 0), (.1, .05), (.07, .13), (.03, .15), (.012, .17), (0, .18)], 16, mat='metal', tint=(.6, .2, .16)); k.tube([(.08, .07, 0), (.14, .12, 0), (.15, .15, 0)], lambda t: .018 - .008 * t, 6, tint=(.6, .2, .16)); k.tube([(-.06, .13, 0), (-.05, .22, 0), (.05, .22, 0), (.06, .13, 0)], .007, 6, tint=BLACK)
def plant(k, o):
    k.lathe([(0, 0), (.13, 0), (.17, .3), (.15, .3), (.14, .26), (0, .26)], 14, mat='brick', tint=(1.3, 1, .9), cap=False); R = k.rnd
    for i in range(11): a = i * 2.4; h = .5 + R.random() * .5; r = .15 + R.random() * .25; k.surf(lambda u, v: (math.cos(a) * r * v + math.sin(a) * (u - .5) * .09 * math.sin(min(1, v * 1.02) * 3.14), .26 + h * v - .5 * v * v * r, math.sin(a) * r * v - math.cos(a) * (u - .5) * .09 * math.sin(min(1, v * 1.02) * 3.14)), 2, 6, 'leaf', (1.1, 1.2, .9), uvs=(.2, .8), two=True)


# ---- street
def streetlamp(k, o):
    G = (.32, .36, .34); k.lathe([(0, 0), (.13, 0), (.13, .5), (.1, .56), (.065, .62), (.05, 4.4), (.045, 4.7)], 10, mat='metal', tint=G); k.tube([(0, 4.6, 0), (0, 4.95, .12), (0, 5.05, .5), (0, 5.0, 1.0)], .035, 8, tint=G); k.box(.24, .1, .56, (0, 4.95, 1.15), 'metal', G, (4, 0, 0), bev=.04, seg=2); k.box(.18, .03, .42, (0, 4.89, 1.15), 'plaster', CREAM, (4, 0, 0), bev=.01, emit=o['e']); k.box(.13, .2, .02, (0, 1.1, .06), 'metal', (.5, .5, .4))
def carbody(k, col, L, H, van):
    W = .88 if not van else .95
    # side profile stations along z: (z, half width, floor, belt, roof, roof half width)
    S = ([(-2.08, .62, .32, .62, .62, .6), (-1.98, .8, .24, .74, .74, .74), (-1.25, .86, .2, .84, .84, .8), (-.72, .87, .2, .9, .92, .74), (-.1, .87, .2, .92, 1.34, .6), (.6, .87, .2, .92, 1.38, .6), (1.3, .87, .2, .92, 1.22, .6), (1.72, .85, .2, .9, .94, .72), (2.0, .78, .26, .82, .84, .7), (2.1, .6, .34, .66, .68, .58)] if not van else
         [(-2.4, .7, .34, .8, .8, .7), (-2.3, .88, .24, 1.0, 1.02, .8), (-1.7, .93, .22, 1.1, 1.2, .8), (-1.0, .94, .22, 1.15, 1.98, .74), (0, .94, .22, 1.15, 2.05, .78), (2.0, .94, .22, 1.15, 2.05, .78), (2.36, .92, .24, 1.12, 1.96, .76), (2.42, .86, .32, 1.0, 1.7, .72)])
    ring = lambda s: [(-s[1] * .9, s[2]), (-s[1], s[2] + .16), (-s[1], (s[2] + s[3]) / 2), (-s[1] * .97, s[3]), (-s[5], s[4] - .03), (-s[5] * .8, s[4]), (s[5] * .8, s[4]), (s[5], s[4] - .03), (s[1] * .97, s[3]), (s[1], (s[2] + s[3]) / 2), (s[1], s[2] + .16), (s[1] * .9, s[2])]
    vs, n = [], 12
    for s in S: vs += [(x, y, s[0]) for x, y in ring(s)]
    body, glass = [], []
    for i in range(len(S) - 1):
        cab = S[i][4] - S[i][3] > .2 or S[i + 1][4] - S[i + 1][3] > .2
        for j in range(n):
            a, b = i * n + j, i * n + (j + 1) % n; f = [a, b, b + n, a + n]; side = j in (3, 7); top = j in (4, 5, 6); slope = abs(S[i][4] - S[i + 1][4]) > .2
            (glass if cab and ((side and not (van and S[i][0] >= 0)) or (top and slope)) else body).append(f)
    body += [list(range(n))[::-1], [(len(S) - 1) * n + i for i in range(n)]]
    k.put(vs, body, 'metal', col); k.put([(x * 1.002, y, z) for x, y, z in vs], glass, 'plaster', (.05, .06, .075)); return S
def car(k, o, van=False):
    col = [(.42, .12, .10), (.20, .28, .34), (.60, .58, .52), (.16, .22, .17)][o.get('pal', 0)]; carbody(k, col, 4.2, 1.35, van); L = 1.35 if not van else 1.55; w = .8 if not van else .86
    for sz in (-L, L * .97):
        for sx in (-1, 1): k.lathe([(0, .1), (.17, .1), (.2, .085), (.31, .08), (.32, .02), (.32, -.1), (.2, -.12)], 16, (sx * w, .32, sz), 'metal', BLACK, (0, 0, -90 * sx), cap=False); k.lathe([(0, .105), (.16, .1), (.18, .088)], 12, (sx * w, .32, sz), 'metal', STEEL, (0, 0, -90 * sx), cap=False)
    F, Bk = (-2.02, 2.02) if not van else (-2.36, 2.4)
    for s in (-1, 1): k.box(.26, .13, .06, (s * .56, .62 if not van else .72, F), 'plaster', (.8, .8, .75), bev=.02); k.box(.2, .1, .05, (s * .6, .66 if not van else .8, Bk), 'plaster', (.4, .05, .04), bev=.02); k.box(.1, .09, .16, (s * (w + .13), .96 if not van else 1.25, -.62 if not van else -1.3), 'metal', col, bev=.03)
    k.box(1.5, .1, .1, (0, .38, F - .02), 'metal', (.3, .3, .3), bev=.03); k.box(1.5, .1, .1, (0, .38, Bk + .02), 'metal', (.3, .3, .3), bev=.03); k.box(.44, .1, .01, (0, .5, F - .06), 'paper', CREAM, bev=0); k.box(.44, .1, .01, (0, .56, Bk + .05), 'paper', CREAM, bev=0)
def vanp(k, o): car(k, o, True)
def leaves(k, at, r, n, R, tint=(1, 1, 1), size=.22):
    """a clump of crossed leaf cards, vertex lit"""
    vs, fs, uv = [], [], []
    for _ in range(n):
        d = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized() * r * (.55 + .5 * R.random()); c = Vector(at) + Vector((d.x, d.y * .8, d.z)); a = Vector((R.gauss(0, 1), R.gauss(0, 1), R.gauss(0, 1))).normalized(); b = a.cross(d.normalized() + Vector((.01, .02, .03))).normalized(); s = size * (.6 + .8 * R.random()); o = len(vs); vs += [c - a * s, c + b * s * .5, c + a * s, c - b * s * .5]; fs += [[o, o + 1, o + 2, o + 3], [o + 3, o + 2, o + 1, o]]; u, v = R.random(), R.random(); q = [(u, v), (u + .15, v + .1), (u + .3, v), (u + .15, v - .1)]; uv += [q, q[::-1]]
    k.put(vs, fs, 'leaf', tint, 0, uv, False)
def hedge(k, o):
    w, h = o['w'], o.get('h', 1.8); R = random.Random(int(w * 10)); d = .7
    P = [(-d / 2, 0), (-d / 2 - .04, h * .5), (-d / 2 + .06, h * .92), (-.1, h), (.1, h), (d / 2 - .06, h * .92), (d / 2 + .04, h * .5), (d / 2, 0)]
    def f(u, v):
        i = min(int(v * 7), 6); t = v * 7 - i; z = P[i][0] * (1 - t) + P[i + 1][0] * t; y = P[i][1] * (1 - t) + P[i + 1][1] * t; x = (u - .5) * w; n = mn.noise(Vector((x * 1.7, y * 1.9, z * 2 + 7))) * .22 + mn.noise(Vector((x * 5, y * 5, z * 5))) * .1; return (x, max(0, y + n * (y > .05)), z + n * math.copysign(1, z))
    k.surf(f, int(w * 3), 14, 'leaf', (.8, .9, .8), uvs=(w, 3), smooth=False, flip=True)
    for _ in range(int(w * 5)): x = (R.random() - .5) * w; s = R.choice((-1, 1)); y = .2 + R.random() * h * .8; leaves(k, (x, y, s * d * .5), .16, 3, R, size=.12)
def fence(k, o):
    w = o['w']; T = (.75, .76, .72)
    for i in range(int(w / .16)): x = -w / 2 + .08 + i * .16; h = .95 + .02 * math.sin(i * 5); k.box(.09, h, .02, (x, h / 2 + .04, 0), 'wood', T, (0, 0, (i * 53 % 7 - 3) * .5), bev=0)
    for y in (.3, .78): k.box(w, .07, .03, (0, y, -.03), 'wood', T, bev=0)
def lowwall(k, o): w = o['w']; k.box(w, .7, .24, (0, .35, 0), 'brick', (.9, .9, .9), bev=0); k.box(w, .07, .32, (0, .735, 0), 'paving', bev=.01); [k.box(.02, .36, .02, (-w / 2 + .1 + i * .15, .94, 0), 'metal', BLACK, bev=0) for i in range(int(w / .15))]; k.box(w, .03, .03, (0, 1.12, 0), 'metal', BLACK, bev=0)
def facade(k, o):
    w, st = o['w'], o['style']; H = [5.6, 6.4, 5.2, 6.8][st]; mat = ['stucco', 'brick', 'stucco', 'brick'][st]; T = [(.80, .72, .60), (.9, .85, .8), (.62, .70, .72), (.7, .7, .75)][st]; R = random.Random(o['seed'] + 3); k.quad([(-w / 2, 0, 0), (w / 2, 0, 0), (w / 2, H, 0), (-w / 2, H, 0)], mat, T); [k.quad([(s * w / 2, 0, 0), (s * w / 2, 0, -2), (s * w / 2, H, -2), (s * w / 2, H, 0)], mat, T, flip=s < 0) for s in (-1, 1)]
    for z, y in ((.35, H),): k.put([(-w / 2 - .3, y - .1, z), (w / 2 + .3, y - .1, z), (w / 2 + .3, y + 1.7, -2.5), (-w / 2 - .3, y + 1.7, -2.5)], [[0, 1, 2, 3]], 'brick', (.7, .55, .5), uv=[(0, 0), (9, 0), (9, 2.5), (0, 2.5)], smooth=False); k.box(w + .6, .12, .14, (0, y - .1, z), 'metal', (.4, .4, .4)); k.box(w + .6, .1, .4, (0, y - .18, .15), 'wood', (.8, .8, .75), bev=0)
    k.tube([(w / 2 - .3, H - .2, .1), (w / 2 - .3, .1, .1)], .045, 6, tint=(.45, .47, .45)); cols = [-w * .36, -w * .12, w * .12, w * .36]
    for fl, y in ((0, 1.0), (1, 3.7)):
        for c, x in enumerate(cols):
            if fl == 0 and c == (0 if o['seed'] != 2 else 2): door_ext(k, x, st); continue
            ww, hh = 1.05, 1.4; lit = o.get('lit') and fl == 1 and c == 2; k.box(ww, hh, .04, (x, y + hh / 2, .0), 'plaster', (.055, .065, .085) if not lit else (.9, .7, .4), bev=0, emit=1 if lit else 0); k.box(.05, hh, .07, (x, y + hh / 2, .02), 'wood', CREAM, bev=0); k.box(ww, .05, .07, (x, y + hh * .6, .02), 'wood', CREAM, bev=0)
            [k.box(.07, hh + .1, .1, (x + s * ww / 2, y + hh / 2, .02), 'wood', CREAM, bev=0) for s in (-1, 1)]; k.box(ww + .2, .1, .22, (x, y - .03, .06), 'paving', bev=.01); k.box(ww + .2, .16, .1, (x, y + hh + .06, .03), 'paving', bev=.01)
            sh = [(.22, .32, .27), (.35, .2, .16), (.25, .3, .38), (.2, .2, .2)][st]
            if R.random() < .75: [k.box(.5, hh, .04, (x + s * (ww / 2 + .28), y + hh / 2, .05), 'wood', sh, (0, -s * R.random() * 10, 0), bev=.004) for s in (-1, 1)]
            else: k.box(ww, hh, .05, (x, y + hh / 2, .04), 'wood', sh, bev=0)
    if st in (1, 3): k.box(.7, 1.6, .7, (w * .3, H + 1.6, -2), 'brick', T, bev=0)
def door_ext(k, x, st): k.box(1.1, 2.2, .08, (x, 1.1, .0), 'wood', [(.3, .42, .36), (.4, .2, .16), (.25, .3, .42), (.3, .25, .2)][st], bev=0); [k.box(.4, .7, .03, (x + s * .25, y, .05), 'wood', [(.24, .34, .3), (.32, .16, .13), (.2, .24, .34), (.24, .2, .16)][st]) for s in (-1, 1) for y in (.55, 1.5)]; [k.box(.12, 2.3, .16, (x + s * .6, 1.15, .02), 'paving', bev=0) for s in (-1, 1)]; k.box(1.4, .16, .2, (x, 2.32, .03), 'paving', bev=0); k.box(1.5, .14, .7, (x, .07, .35), 'paving'); k.ball(.03, (x + .4, 1.05, .07), mat='metal', tint=BRASS)
def tree(k, o):
    R = random.Random(o.get('s', 1) * 7 + 1); r0 = .24; pts = [(0, 0, 0), (.05, 1.2, .03), (-.04, 2.4, .08), (.06, 3.6, 0)]; k.tube(pts, lambda t: r0 * (1 - .55 * t) + .1 * max(0, .15 - t), 9, 'bark')
    for i in range(9):
        a = i * 2.4 + R.random(); y = 2.2 + R.random() * 1.5; L = 1.4 + R.random() * 1.5; p = [(0, y, 0)]
        for j in range(1, 5): q = j / 4; p.append((math.cos(a + q * .4) * L * q, y + L * .8 * q - .1 * math.sin(q * 5), math.sin(a + q * .4) * L * q))
        k.tube(p, lambda t: .085 * (1 - t) + .012, 6, 'bark'); leaves(k, p[-1], .95, 26, R, size=.26); leaves(k, p[-2], .6, 10, R, size=.24)
        for m in range(3): b = a + R.random() * 2 - 1; e = p[2 + m % 3]; k.tube([e, (e[0] + math.cos(b) * .5, e[1] + .35, e[2] + math.sin(b) * .5), (e[0] + math.cos(b) * .85, e[1] + .5, e[2] + math.sin(b) * .8)], lambda t: .024 * (1 - t) + .006, 4, 'bark')
def bin_(k, o): G = (.2, .3, .24); k.put([(-.24, .08, -.28), (.24, .08, -.28), (.24, .08, .26), (-.24, .08, .26), (-.29, 1.0, -.34), (.29, 1.0, -.34), (.29, 1.0, .32), (-.29, 1.0, .32)], [[4, 5, 1, 0], [5, 6, 2, 1], [6, 7, 3, 2], [7, 4, 0, 3], [0, 1, 2, 3]], 'metal', G, smooth=False); k.box(.62, .06, .72, (0, 1.05, 0), 'metal', G, (-4, 0, 0), bev=.02); [k.cyl(.1, .05, 12, (s * .24, .1, -.3), rot=(0, 0, 90), mat='metal', tint=BLACK) for s in (-1, 1)]
def vending(k, o):
    k.box(2.6, 2.3, .8, (0, 1.15, -.1), 'metal', (.24, .5, .4), bev=.03); k.box(2.7, .4, 1.0, (0, 2.45, 0), 'metal', (.24, .5, .4), bev=.03); k.box(2.2, .24, .02, (0, 2.45, .51), 'plaster', CREAM, bev=0, emit=3); k.box(.16, .5, .04, (0, 2.95, .0), 'plaster', (.5, 1, .7), bev=.01, emit=3); k.box(.5, .16, .04, (0, 2.95, 0), 'plaster', (.5, 1, .7), bev=.01, emit=3)
    k.box(1.5, 1.4, .04, (-.4, 1.35, .3), 'plaster', (.5, .56, .54), bev=0, emit=3); R = random.Random(2)
    for j in range(5):
        k.box(1.5, .015, .1, (-.4, .72 + j * .27, .36), 'metal', STEEL, bev=0)
        for i in range(9): k.box(.12, .12 + R.random() * .08, .06, (-1.05 + i * .163, .81 + j * .27, .36), 'paper', [(.95, .95, .9), (.8, .3, .25), (.3, .5, .7), (.4, .7, .5), (.9, .75, .4)][R.randrange(5)], bev=0)
    k.box(.5, .8, .05, (.82, 1.4, .31), 'metal', (.16, .18, .18)); k.box(.3, .16, .02, (.82, 1.62, .345), 'plaster', (.4, .9, .7), bev=0, emit=3); [k.box(.07, .06, .02, (.72 + i * .1, 1.45 - j * .08, .345), 'metal', STEEL) for i in range(3) for j in range(4)]; k.box(.9, .22, .04, (-.4, .45, .31), 'metal', BLACK)
def bench(k, o): [k.box(1.6, .03, .09, (0, .45, -.15 + i * .11), 'wood', W1) for i in range(4)]; [k.box(1.6, .09, .03, (0, .62 + i * .13, -.24 - i * .02), 'wood', W1, (-8, 0, 0)) for i in range(2)]; [k.tube([(s * .65, 0, .2), (s * .65, .43, .16), (s * .65, .43, -.2), (s * .65, .85, -.27)], .02, 6, tint=BLACK) for s in (-1, 1)]
def postbox(k, o): k.box(.42, .8, .34, (0, .9, 0), 'metal', (.75, .14, .1), bev=.03, seg=2); k.cyl(.04, .5, 8, mat='metal', tint=BLACK); k.box(.28, .03, .02, (0, 1.12, .175), 'metal', BLACK, bev=0); k.box(.24, .16, .005, (0, .9, .173), 'paper', CREAM, bev=0)
def pole(k, o): k.lathe([(.12, 0), (.1, 7)], 8, mat='bark', tint=(1.4, 1.3, 1.2)); k.box(1.5, .1, .1, (0, 6.6, 0), 'bark', (1.3, 1.2, 1.1), (0, 90, 0), bev=0); [k.lathe([(.03, 0), (.045, .03), (.03, .08), (0, .1)], 8, (0, 6.65, z), 'plaster', (.5, .6, .55)) for z in (-.65, -.3, .3, .65)]
def wires(k, o): [k.tube([((u / 14) * o['w'], .1 - 4 * .5 * (u / 14) * (1 - u / 14), z) for u in range(15)], .008, 3, tint=BLACK) for z in (-.65, -.3, .3, .65)]
def booth(k, o):
    G = (.16, .26, .24); [k.box(.07, 2.3, .07, (sx * .46, 1.15, sz * .46), 'metal', G) for sx in (-1, 1) for sz in (-1, 1)]; k.box(1.06, .22, 1.06, (0, 2.36, 0), 'metal', G, bev=.03); k.box(.9, .02, .9, (0, 2.24, 0), 'plaster', CREAM, bev=0, emit=3); k.box(.8, .12, .02, (0, 2.36, .54), 'plaster', CREAM, bev=0, emit=3); [k.box(.04, .04, .9, (s * .46, y, 0), 'metal', G, bev=0) for s in (-1, 1) for y in (.3, 1.0, 1.7)]; [k.box(.9, .04, .04, (0, y, -.46), 'metal', G, bev=0) for y in (.3, 1.0, 1.7)]
    k.box(.36, .5, .16, (0, 1.4, -.36), 'metal', (.4, .4, .38), bev=.02); k.box(.16, .16, .02, (.05, 1.38, -.27), 'metal', STEEL); k.box(.05, .24, .06, (-.14, 1.42, -.26), 'metal', BLACK, bev=.02); k.tube([(-.14, 1.3, -.26), (-.13, 1.05, -.2), (0, 1.0, -.24), (.05, 1.18, -.3)], .008, 5, tint=STEEL); k.box(.5, .03, .24, (0, 1.05, -.34), 'metal', STEEL); k.box(.22, .05, .16, (.1, 1.09, -.34), 'paper', (.9, .8, .4), (0, 8, 0))
def porch(k, o): k.box(2.0, .14, 1.4, (0, .0, -.6), 'paving'); k.box(1.1, 2.2, .1, (0, 1.17, -1.34), 'wood', (.34, .2, .15), bev=0); [k.box(.4, .8, .03, (s * .24, y, -1.28), 'wood', (.28, .16, .12)) for s in (-1, 1) for y in (.65, 1.65)]; [k.box(.1, 2.5, .1, (s * .95, 1.25, .0), 'wood', CREAM) for s in (-1, 1)]; k.box(2.3, .1, 1.7, (0, 2.55, -.6), 'wood', CREAM); k.ball(.09, (0, 2.42, -.4), mat='plaster', tint=CREAM, emit=3); k.ball(.035, (.42, 1.1, -1.26), mat='metal', tint=BRASS); k.box(1.0, .02, .5, (0, .08, -.95), 'fabric', (.4, .3, .2), bev=0)
def gatepost(k, o): k.box(.3, 1.15, .3, (0, .575, 0), 'brick', bev=0); k.box(.38, .08, .38, (0, 1.18, 0), 'paving'); k.ball(.12, (0, 1.32, 0), mat='paving')
def drain(k, o): k.box(.5, .01, .36, (0, 0, 0), 'metal', BLACK, bev=0); [k.box(.03, .02, .34, (-.2 + i * .066, .003, 0), 'metal', (.3, .3, .3), bev=0) for i in range(7)]
def sign(k, o):
    if o['kind2'] == 'hours': k.box(.7, .5, .03, (0, 1.6, 0), 'metal', (.2, .3, .28)); [k.box(.5 - .1 * (i % 2), .03, .005, (0, 1.75 - i * .07, .02), 'paper', CREAM, bev=0) for i in range(5)]; return
    [k.cyl(.03, 2, 8, (s * .4, 0, 0), mat='metal', tint=STEEL) for s in (-1, 1)]; k.box(1.2, .5, .04, (0, 1.75, 0), 'wood' if o['kind2'] == 'woods' else 'metal', (.8, .7, .5) if o['kind2'] == 'woods' else (.2, .32, .4)); k.box(.8, .07, .01, (0, 1.84, .025), 'paper', CREAM, bev=0); k.box(.5, .05, .01, (-.1, 1.68, .025), 'paper', CREAM, bev=0)
# ---- woods
def trunk(k, o):
    R = random.Random(o['seed']); r = o['r']; H = 7 + R.random() * 4; lx, lz = (R.random() - .5) * .9, (R.random() - .5) * .9; n = 9 if o['near'] else 6; ph = R.random() * 6
    k.tube([(lx * (i / 7) ** 2 + .06 * math.sin(i + ph), H * i / 7 - .1, lz * (i / 7) ** 2 + .06 * math.cos(i * 1.3 + ph)) for i in range(8)], lambda t: r * (1 + .7 * max(0, .07 - t) / .07) * (1 - .62 * t), n, 'bark')
    if o['near']: [k.tube([(0, .16, 0), (math.cos(a) * r * 1.6, .06, math.sin(a) * r * 1.6), (math.cos(a) * r * 3, -.05, math.sin(a) * r * 3)], lambda t: r * .42 * (1 - t) + .02, 5, 'bark') for a in [ph + i * 1.6 for i in range(4)]]
    for i in range(6 if o['near'] else 3):   # bare low branches, like fingers
        y = 1.7 + R.random() * 3.4; a = R.random() * 6.28; L = .7 + R.random() * 1.3; t = y / H; q = (lx * t * t, y, lz * t * t); m = (q[0] + math.cos(a) * L * .5, y + .12, q[2] + math.sin(a) * L * .5); e = (q[0] + math.cos(a + .3) * L, y + (R.random() - .3) * .5, q[2] + math.sin(a + .3) * L); k.tube([q, m, e], lambda s: .035 * (1 - s) + .005, 4, 'bark'); k.tube([m, (m[0] + math.cos(a - .8) * L * .4, m[1] + .25, m[2] + math.sin(a - .8) * L * .4)], lambda s: .015 * (1 - s) + .004, 3, 'bark')
    for i in range(5): a = i * 1.3; leaves(k, (lx + math.cos(a) * 1.0, H - .4 - (i % 3) * .8, lz + math.sin(a) * 1.0), 1.0, 9, R, size=.5)
def fern(k, o):
    R = random.Random(o['seed'])
    for i in range(7): a = i * .9 + R.random() * .5; L = .45 + R.random() * .4; k.surf(lambda u, v: (math.cos(a) * L * v - math.sin(a) * (u - .5) * .22 * math.sin(max(.02, v) * 3.05), .02 + L * .95 * v - L * .9 * v * v, math.sin(a) * L * v + math.cos(a) * (u - .5) * .22 * math.sin(max(.02, v) * 3.05)), 2, 4, 'leaf', (.9, 1, .7), uvs=(.2, .7), two=True, smooth=False)
def rock(k, o): k.surf(lambda u, v: (lambda d: tuple(d * (.42 + .16 * mn.noise(d * 1.7 + Vector((3, 1, 2)))) * 1.0 + Vector((0, .2, 0))))(Vector((math.cos(-u * 6.283) * math.sin(v * 3.1416) * 1.15, -math.cos(v * 3.1416) * .8, math.sin(-u * 6.283) * math.sin(v * 3.1416)))), 16, 10, 'paving', (.7, .75, .65), uvs=(1.4, .8))
def log(k, o): k.tube([(-1.3, .24, 0), (0, .22, .06), (1.3, .26, -.04)], .24, 10, 'bark'); [k.lathe([(0, 0), (.235, 0)], 10, (s * 1.3, .24, 0), 'wood', W3, (0, 0, -90 * s), cap=False) for s in (-1, 1)]
def shrine(k, o): k.box(.6, 1.0, .5, (0, .5, 0), 'stucco', bev=.01); k.box(.72, .08, .62, (0, 1.03, 0), 'paving'); [k.box(.09, .62, .46, (s * .26, 1.38, 0), 'stucco', bev=0) for s in (-1, 1)]; k.box(.6, .62, .06, (0, 1.38, -.22), 'stucco', (.6, .7, .85), bev=0); [k.box(.52, .05, .66, (s * .2, 1.82, 0), 'brick', (1, .7, .6), (0, 0, -s * 30), bev=.005) for s in (-1, 1)]; k.cyl(.035, .09, 10, (0, 1.07, .1), mat='plaster', tint=(.9, .25, .15), emit=1); [k.cyl(.02, .07 + .02 * i, 8, (-.12 + i * .22, 1.07, .05), mat='plaster', tint=CREAM, emit=1) for i in range(2)]; k.lathe([(0, 0), (.05, 0), (.03, .1), (.04, .13)], 10, (.0, 1.07, -.1), 'plaster', (.5, .6, .7)); [k.ball(.025, (math.cos(i) * .04, 1.24 + .02 * (i % 2), -.1 + math.sin(i) * .04), mat='fabric', tint=(.8, .5, .5), n=6, m=4) for i in range(5)]
def transformer(k, o): G = (.42, .48, .44); k.box(2.2, 1.5, 1.2, (0, .95, 0), 'metal', G, bev=.03); k.box(2.4, .2, 1.4, (0, .1, 0), 'paving', bev=0); [k.box(.05, 1.1, .3, (-.95 + i * .19, .9, s * .74), 'metal', G, bev=0) for i in range(11) for s in (-1, 1)]; [k.lathe([(.09, 0), (.05, .08), (.1, .14), (.05, .2), (.1, .26), (.05, .32), (.1, .38), (.03, .46), (.02, .6)], 10, (x, 1.7, 0), 'brick', (.9, .6, .5)) for x in (-.7, 0, .7)]
def breaker(k, o): k.box(.8, 1.5, .35, (0, .85, 0), 'metal', (.5, .55, .5), bev=.02); k.box(.7, .1, .3, (0, .05, 0), 'paving', bev=0); k.box(.66, 1.2, .02, (0, .95, .18), 'metal', (.44, .5, .46)); k.box(.2, .18, .01, (-.15, 1.35, .195), 'paper', (1, .8, .2), bev=0)
def meshfence(k, o): w = o['w']; [k.cyl(.03, 2.2, 6, (-w / 2 + i * w / round(w / 2.4), 0, 0), mat='metal', tint=STEEL) for i in range(round(w / 2.4) + 1)]; [k.tube([(-w / 2, y, 0), (w / 2, y, 0)], .008, 3, tint=STEEL) for y in (.1, 1.1, 2.1)]; n = int(w / .3); [k.tube([(-w / 2 + i * .3, .1, .004 * s), (min(w / 2, max(-w / 2, -w / 2 + i * .3 + s * 2.0)), 2.1, .004 * s)], .004, 3, tint=STEEL) for i in range(n + 1) for s in (-1, 1) if -w / 2 - .01 <= -w / 2 + i * .3 + s * 2.0 <= w / 2 + .01]
def flood(k, o): k.cyl(.07, 5, 8, mat='metal', tint=STEEL, r1=.05); k.box(.4, .24, .12, (0, 4.95, .18), 'metal', BLACK, (35, 0, 0), bev=.02); k.box(.34, .18, .02, (0, 4.9, .245), 'plaster', CREAM, (35, 0, 0), bev=0, emit=o['e'])
def shed(k, o): k.box(3, 2.3, 2.4, (0, 1.15, 0), 'brick', bev=0); k.box(3.3, .12, 2.8, (0, 2.36, 0), 'paving', (.7, .7, .7), (4, 0, 0), bev=0); k.box(.9, 2, .06, (0, 1, -1.22), 'metal', (.3, .4, .36), bev=0)
def pylon(k, o): [k.tube([(sx * .7, 0, sz * .7), (sx * .25, 9, sz * .25), (sx * .12, 14, sz * .12)], .05, 4, tint=STEEL) for sx in (-1, 1) for sz in (-1, 1)]; [k.tube([(sx * (.7 - y * .05), y, sz * (.7 - y * .05)), (-sx * (.7 - (y + 1.4) * .05), y + 1.4, sz * (.7 - (y + 1.4) * .05))], .02, 3, tint=STEEL) for y in (0, 1.4, 2.8, 4.2, 5.6, 7) for sx in (-1, 1) for sz in (-1, 1)]; [k.box(4, .1, .1, (0, y, 0), 'metal', STEEL, bev=0) for y in (9.4, 11.4)]
# ---- exchange
def rack(k, o):
    G = (.5, .55, .5); [k.box(.06, 2.4, .06, (sx * 1.27, 1.2, sz * .2), 'metal', G, bev=0) for sx in (-1, 1) for sz in (-1, 1)]; k.box(2.6, .08, .5, (0, 2.38, 0), 'metal', G, bev=0); k.box(2.6, .12, .5, (0, .06, 0), 'metal', G, bev=0); R = random.Random(o['seed'])
    for s in (-1, 1): u = R.random(); k.put([(-1.24 * s, .14, s * .15), (1.24 * s, .14, s * .15), (1.24 * s, 2.32, s * .15), (-1.24 * s, 2.32, s * .15)], [[0, 1, 2, 3]], 'rackface', uv=[(u, 0), (u + 2, 0), (u + 2, 2), (u, 2)], smooth=False); [k.box(2.5, .03, .06, (0, .14 + j * .545, s * .18), 'metal', G, bev=0) for j in range(5)]
    for i in range(7): x = -1 + R.random() * 2; k.tube([(x, 2.3, .2), (x + .1, 1.6 + R.random() * .4, .26), (x + .3, 1.2 + R.random(), .18)], .008, 4, tint=[(.6, .3, .2), (.3, .4, .5), (.6, .55, .3)][i % 3])
def switchboard(k, o):
    k.box(1.9, .74, .7, (0, .37, 0), 'wood', W2); k.box(1.9, .04, .34, (0, .77, .2), 'wood', W1); k.box(1.9, 1.0, .34, (0, 1.24, -.16), 'wood', W2); k.box(1.9, .06, .42, (0, 1.76, -.14), 'wood', W1); k.box(1.76, .84, .02, (0, 1.24, .02), 'metal', BLACK, bev=0); R = random.Random(o.get('seed', 0))
    for i in range(20):
        for j in range(9): k.lathe([(.011, 0), (.008, .006), (.004, .002)], 6, (-.82 + i * .086, .88 + j * .088, .03), 'metal', BRASS, (90, 0, 0), cap=False)
    for i in range(14): k.lathe([(0, 0), (.012, 0), (.009, .05), (0, .055)], 6, (-.7 + i * .108, .79, .24), 'metal', [(.7, .2, .15), (.12, .12, .12)][i % 2]); k.lathe([(0, 0), (.01, 0), (.007, .035), (0, .036)], 6, (-.7 + i * .108, .79, .32), 'plaster', CREAM)
    for i in range(6): x0, x1, y = -.7 + R.randrange(14) * .108, -.82 + R.randrange(20) * .086, .88 + R.randrange(9) * .088; k.tube([(x0, .8, .24)] + [(x0 + (x1 - x0) * t, .8 + (y - .8) * t - .16 * math.sin(t * 3.14), .24 - .2 * t + .1 * math.sin(t * 3.14)) for t in (.25, .5, .75)] + [(x1, y, .04)], .007, 5, 'fabric', [(.6, .2, .16), (.7, .62, .4), (.25, .3, .35)][i % 3])
def stool(k, o): k.lathe([(0, .62), (.17, .62), (.18, .66), (.14, .69), (0, .7)], 14, mat='fabric', tint=(.3, .16, .12)); [k.tube([(math.cos(a) * .08, .62, math.sin(a) * .08), (math.cos(a) * .19, 0, math.sin(a) * .19)], .013, 5, tint=STEEL) for a in (0, 1.57, 3.14, 4.71)]; k.tube([(math.cos(a) * .15, .22, math.sin(a) * .15) for a in [i * .524 for i in range(13)]], .008, 4, tint=STEEL)
def cabinet(k, o): k.box(.48, 1.32, .6, (0, .66, 0), 'metal', (.45, .52, .46), bev=.008); drawers(k, .46, 1.26, .04, .302, 1, 4, (.5, .57, .5), mat='metal', knob=STEEL); [k.box(.12, .05, .004, (0, .22 + i * .315, .318), 'paper', CREAM, bev=0) for i in range(4)]
def tube(k, o): w = o['w']; k.box(.16, .06, w, (0, -.03, 0), 'metal', CREAM, bev=.01); [k.lathe([(.018, -w / 2 + .05), (.018, w / 2 - .05)], 8, (s * .035, -.075, 0), 'plaster', CREAM, (90, 0, 0), emit=o.get('e', 1)) for s in (-1, 1)]
def cabletray(k, o): w = o['w']; [k.box(.02, .06, w, (s * .16, 0, 0), 'metal', STEEL, bev=0) for s in (-1, 1)]; R = k.rnd; [k.tube([(-.13 + i * .037, -.02 + .03 * R.random(), -w / 2 + w * j / 8) for j in range(9)], .014, 5, tint=[(.2, .2, .2), (.4, .3, .2), (.25, .3, .35)][i % 3]) for i in range(8)]
def reception(k, o): k.box(2.6, 1.05, .6, (0, .525, 0), 'wood', W2); k.box(2.7, .05, .72, (0, 1.08, 0), 'wood', W1, bev=.012); [k.box(.8, .8, .02, (-.86 + i * .86, .52, .31), 'wood', W1, bev=.02) for i in range(3)]; k.lathe([(0, 0), (.045, 0), (.04, .02), (0, .045)], 12, (.6, 1.105, .1), 'metal', BRASS)
def batteries(k, o): k.box(1.8, .1, .6, (0, .3, 0), 'metal', BLACK); legs(k, 1.7, .5, .3, mat='metal', tint=BLACK); [(k.box(.24, .5, .44, (-.72 + i * .29, .61, 0), 'plaster', (.3, .4, .38), bev=.01), k.cyl(.025, .06, 8, (-.78 + i * .29, .86, .1), mat='metal', tint=(.6, .3, .2)), k.cyl(.025, .06, 8, (-.66 + i * .29, .86, .1), mat='metal', tint=STEEL)) for i in range(6)]; k.tube([(-.8, .93, .1), (.8, .93, .1)], .014, 5, tint=(.6, .3, .2))
def logdesk(k, o): desk(k, o); k.box(.5, .05, .36, (0, .79, .08), 'paper', (.45, .2, .16), bev=.006); [k.box(.23, .02, .34, (s * .12, .823, .08), 'paper', CREAM, (0, 0, -s * 3), bev=.004) for s in (-1, 1)]


ALIAS = {'van': vanp, 'bin': bin_}
VLIT = {'tree', 'hedge', 'plant', 'trunk', 'fern', 'wires', 'meshfence', 'pylon'}


def build(k, kind, o): (ALIAS.get(kind) or globals()[kind])(k, o)
