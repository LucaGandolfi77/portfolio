"""The stones and irons of the city: façade bays 3 m wide (front at z = 0, facing +Z) and street furniture."""
import math
import numpy as np
from .geo import *

STONEC, STONED, BRICKC, IRONC, ZINCC, SHUT, GLASSC, WOODC = 0xd2c3a4, 0xb7a889, 0x9a5641, 0x27352f, 0x87919a, 0x8d9c98, 0x1c2530, 0x7a5333
BRASSC, COPPERC = 0xc99a4e, 0xb5683c
LACE = 99            # part id of wrought-iron strips: drawn as a cut-out by the shader
MODULES, PROPS = {}, {}


def module(fn):
    MODULES[fn.__name__] = fn
    return fn


def prop(fn):
    PROPS[fn.__name__] = fn
    return fn


def fq(g, x0, x1, y0, y1, z, col=None):
    """Front-facing rectangle."""
    g.quad((x0, y0, z), (x1, y0, z), (x1, y1, z), (x0, y1, z), colors=None if col is None else [col] * 4)


def hole(g, w, h, x0, x1, y0, y1, depth=.24, arch=0.0, z=0.0):
    """Wall with an opening; arch = rise of a round head. Returns the outline of the opening."""
    n = (8 if not g.lod else 4) if arch else 1
    top = [(x0 + (x1 - x0) * i / n, y1 - (arch * (1 - math.sin(math.pi * i / n) ** .5 * 1.0) if arch else 0)) for i in range(n + 1)]
    fq(g, -w / 2, x0, 0, h, z)
    fq(g, x1, w / 2, 0, h, z)
    if y0 > 0:
        fq(g, x0, x1, 0, y0, z)
    for a, b in zip(top[:-1], top[1:]):
        g.quad((a[0], a[1], z), (b[0], b[1], z), (b[0], h, z), (a[0], h, z))
        g.quad((a[0], a[1], z - depth), (b[0], b[1], z - depth), (b[0], b[1], z), (a[0], a[1], z))
    g.quad((x0, y0, z), (x0, y0, z - depth), (x0, top[0][1], z - depth), (x0, top[0][1], z))
    g.quad((x1, y0, z - depth), (x1, y0, z), (x1, top[-1][1], z), (x1, top[-1][1], z - depth))
    g.quad((x0, y0, z), (x1, y0, z), (x1, y0, z - depth), (x0, y0, z - depth))
    return top


def pane(g, x0, x1, y0, top, z, frame=0xe6e0d0, cols=2, rows=3, col=GLASSC, bar=.035):
    """Glass with its bars. All of one window shares a seed, so it is lit or dark as one."""
    g.new_piece()
    g.set(col, WINDOW)
    for a, b in zip(top[:-1], top[1:]):
        g.quad((a[0], y0, z), (b[0], y0, z), (b[0], b[1], z), (a[0], a[1], z))
    if g.lod:
        return
    g.set(frame, PLAIN, smooth=20)
    H = max(t[1] for t in top)
    for i in range(cols + 1):
        x = x0 + (x1 - x0) * i / cols
        g.box((x + (bar / 2 if i == 0 else -bar / 2 if i == cols else 0), (y0 + H) / 2, z + .02), (bar * (1.5 if cols == 2 and i == 1 else 1), H - y0 - (.0 if len(top) == 2 else (H - top[0][1]) * (1 if i in (0, cols) else 0)), .035))
    for j in range(rows + 1):
        y = y0 + (H - y0) * j / rows if len(top) == 2 else y0 + (top[0][1] - y0) * j / rows
        g.box(((x0 + x1) / 2, y + (bar / 2 if j == 0 else 0), z + .018), (x1 - x0, bar, .03))


def moulding(g, w, y, prof, col=None):
    """Horizontal band: prof [(height above y, projection)]"""
    if col:
        g.set(col)
    for (h0, z0), (h1, z1) in zip(prof[:-1], prof[1:]):
        g.quad((-w / 2, y + h0, z0), (w / 2, y + h0, z0), (w / 2, y + h1, z1), (-w / 2, y + h1, z1))


def lace(g, w, y0, y1, z, side=0.0):
    """Wrought iron strip with a solid rail above."""
    keep = g.cur_part
    g.set(IRONC, IRON, LACE)
    g.quad((-w / 2, y0, z), (w / 2, y0, z), (w / 2, y1, z), (-w / 2, y1, z))
    for s in ((-1, 1) if side else ()):
        g.quad((s * w / 2, y0, z if s > 0 else z - side), (s * w / 2, y0, z - side if s > 0 else z), (s * w / 2, y1, z - side if s > 0 else z), (s * w / 2, y1, z if s > 0 else z - side))
    g.set(part=keep)
    g.box((0, y1 + .015, z), (w, .04, .06))
    if side:
        for s in (-1, 1):
            g.box((s * w / 2, y1 + .015, z - side / 2), (.05, .04, side))


def shutters(g, x0, x1, y0, y1, col=SHUT, open_=.0):
    if g.lod:
        g.set(col, WOOD)
        fq(g, x0 - .5, x0 - .02, y0, y1, .035)
        fq(g, x1 + .02, x1 + .5, y0, y1, .035)
        return
    for s, x in ((-1, x0 - .27), (1, x1 + .27)):
        g.set(col, WOOD, smooth=20)
        g.box((x, (y0 + y1) / 2, .030), (.50, y1 - y0, .045))
        g.set(shade(col, .62))
        for k in range(2):
            a, b = y0 + .08 + k * (y1 - y0) / 2, y0 - .06 + (k + 1) * (y1 - y0) / 2
            n = 4
            for i in range(n):
                ya, yb = a + (b - a) * i / n, a + (b - a) * (i + .8) / n
                g.quad((x - .19, ya, .062), (x + .19, ya, .062), (x + .19, yb, .054), (x - .19, yb, .054))


# ───────────────────────────── façades, dressed stone ─────────────────────────────

@module
def st_win(g):
    g.set(STONEC, STONE, smooth=20)
    top = hole(g, 3, 3.2, -.56, .56, .62, 2.72)
    g.box((0, .585, .07), (1.40, .09, .16))
    g.box((0, 2.86, .045), (1.46, .15, .10))
    if not g.lod:
        g.box((0, 2.96, .075), (1.60, .055, .17))
        g.box((0, 2.80, .08), (.20, .26, .13), taper=(1.25, 1))
    shutters(g, -.56, .56, .64, 2.70)
    pane(g, -.56, .56, .62, top, -.20)
    lace(g, 1.18, .66, 1.12, .035)


@module
def st_balcony(g):
    """French window behind a running balcony."""
    g.set(STONEC, STONE, smooth=20)
    top = hole(g, 3, 3.2, -.60, .60, .06, 2.62)
    g.box((0, 2.78, .05), (1.56, .18, .12))
    if not g.lod:
        for s in (-1, 1):
            g.box((s * .74, 1.36, .035), (.18, 2.55, .08))
        g.box((0, 2.92, .10), (1.78, .07, .22))
        for s in (-1.2, 1.2):
            g.loft([dict(c=(s, -.34, .05), r=(.09, .05), sq=5), dict(c=(s, -.16, .20), r=(.10, .22), sq=5), dict(c=(s, .0, .30), r=(.11, .34), sq=5)], n=8, cap0=False, cap1=False)
    g.box((0, .0, .31), (3.0, .13, .66))
    pane(g, -.60, .60, .06, top, -.20, rows=4)
    lace(g, 3.0, .07, .98, .60)


@module
def st_plain(g):
    """Bay with a blind window."""
    g.set(STONEC, STONE, smooth=20)
    fq(g, -1.5, 1.5, 0, 3.2, 0)
    if not g.lod:
        g.set(shade(STONEC, .9))
        g.box((0, 1.66, .02), (1.15, 2.1, .05))


@module
def st_band(g):
    """String course between the floors."""
    g.set(shade(STONEC, 1.04), STONE, smooth=30)
    moulding(g, 3, -.14, [(0, .0), (.02, .09), (.10, .12), (.16, .05), (.20, .0)])


@module
def st_cornice(g):
    g.set(shade(STONEC, 1.05), STONE, smooth=30)
    moulding(g, 3, -.55, [(0, 0), (.04, .07), (.16, .09), (.20, .20), (.40, .30), (.46, .42), (.55, .44)])
    g.quad((-1.5, 0, .44), (1.5, 0, .44), (1.5, .02, -1.2), (-1.5, .02, -1.2))
    if not g.lod:
        for i in range(6):
            g.box((-1.25 + i * .5, -.26, .22), (.16, .20, .26))
    g.set(ZINCC, ZINC)
    g.box((0, .03, .38), (3.0, .07, .13))


@module
def st_ground(g):
    """Ground floor with an arched window, rusticated."""
    g.set(shade(STONEC, .92), STONE, smooth=20)
    top = hole(g, 3, 4, -.72, .72, .95, 3.15, depth=.32, arch=.55)
    if not g.lod:
        for y in (.55, 1.15, 1.75, 2.35, 2.95, 3.5):
            for x0, x1 in (((-1.5, -.80), (.80, 1.5)) if 1 < y < 3.2 else ((-1.5, 1.5),)):
                g.box(((x0 + x1) / 2, y, .03), (x1 - x0 - .03, .56, .07), taper=(.985, .4))
        g.box((0, 3.22, .10), (.26, .46, .20), taper=(1.3, 1))
    g.set(shade(STONEC, .7))
    g.box((0, .16, .05), (3.0, .32, .12))
    pane(g, -.72, .72, .95, top, -.28, frame=0x3b4a44, rows=2, cols=3)
    if not g.lod:
        g.set(IRONC, IRON)
        for i in range(5):
            g.tube((-.55 + i * .275, .95, -.10), (-.55 + i * .275, 2.95 - .25 * abs(i - 2) * .6, -.10), .014, n=4, caps=False)


@module
def st_door(g):
    """Carriage door."""
    g.set(shade(STONEC, .92), STONE, smooth=20)
    top = hole(g, 3, 4, -.95, .95, .0, 3.25, depth=.42, arch=.72)
    if not g.lod:
        for s in (-1, 1):
            g.box((s * 1.18, 1.75, .06), (.34, 3.5, .14))
            g.box((s * 1.18, .22, .09), (.44, .44, .20))
        g.box((0, 3.30, .12), (.32, .55, .24), taper=(1.3, 1))
    g.box((0, 3.72, .10), (2.8, .16, .24))
    g.set(0x2f4a41, WOOD)
    for a, b in zip(top[:-1], top[1:]):
        g.quad((a[0], 0, -.36), (b[0], 0, -.36), (b[0], b[1], -.36), (a[0], a[1], -.36))
    if not g.lod:
        for s in (-1, 1):
            for y0, y1 in ((.18, .95), (1.08, 2.35)):
                g.set(0x3a5a4f, WOOD)
                g.box((s * .47, (y0 + y1) / 2, -.345), (.68, y1 - y0, .05), taper=(.96, 1))
            g.set(BRASSC, BRASS)
            g.ball((s * .10, 1.12, -.30), .045, n=6, m=3)
        g.set(0x243a33, WOOD)
        g.box((0, 1.3, -.34), (.05, 2.6, .06))


@module
def st_shop(g):
    """Shop front: wooden pilasters, glass, signboard, striped awning."""
    g.set(shade(STONEC, .92), STONE, smooth=20)
    fq(g, -1.5, 1.5, 3.42, 4, 0)
    C0 = 0x355048
    g.set(C0, WOOD)
    for s in (-1, 1):
        g.box((s * 1.40, 1.7, .05), (.22, 3.4, .20))
    g.box((0, 3.18, .08), (3.0, .50, .22))
    g.box((0, .32, .02), (2.6, .64, .14))
    if not g.lod:
        g.set(shade(C0, 1.35))
        for i in range(3):
            g.box((-.85 + i * .85, .32, .10), (.70, .42, .03), bevel=.012)
        g.set(0xd8b26a, PAPER)
        g.new_piece()
        g.box((0, 3.18, .195), (2.3, .26, .012))
    top = [(-1.28, 2.92), (1.28, 2.92)]
    pane(g, -1.28, 1.28, .64, top, -.02, frame=0x243a33, cols=3, rows=2, bar=.05)
    g.set(0xb8483a, CLOTH, smooth=20)
    n = 10 if not g.lod else 2
    for i in range(n):
        x0, x1 = -1.42 + 2.84 * i / n, -1.42 + 2.84 * (i + 1) / n
        c = 0xb8483a if i % 2 else 0xe9dcc0
        g.quad((x0, 2.62, 1.05), (x1, 2.62, 1.05), (x1, 3.02, .20), (x0, 3.02, .20), colors=[c] * 4)
        g.quad((x0, 2.42, 1.06), (x1, 2.42, 1.06), (x1, 2.62, 1.05), (x0, 2.62, 1.05), colors=[shade(c, .85)] * 4)


# ───────────────────────────── brick ─────────────────────────────

@module
def br_win(g):
    g.set(BRICKC, BRICK, smooth=20)
    top = hole(g, 3, 3.2, -.52, .52, .72, 2.62, arch=.12)
    g.set(STONED, STONE)
    g.box((0, .67, .06), (1.30, .11, .16))
    if not g.lod:
        g.set(0xb5735a, BRICK)
        for i in range(7):
            a = (i - 3) * .105
            g.box((math.sin(a) * 1.5 * .9, 2.70 - (1 - math.cos(a)) * 1.6, .03), (.15, .26, .07), rot=np.array([[math.cos(a), math.sin(a), 0], [-math.sin(a), math.cos(a), 0], [0, 0, 1]]))
    pane(g, -.52, .52, .72, top, -.20, frame=0xcfc6b2)
    if not g.lod:
        g.set(0x9c5b3a, BRICK)
        g.box((0, .78, .10), (.62, .16, .16), taper=(1.1, 1.1))
        g.set(0x5f7d3f, LEAF)
        for i in range(5):
            g.ball((-.24 + i * .12, .93 + .03 * (i % 2), .11), (.09, .10, .08), n=5, m=3)


@module
def br_ground(g):
    g.set(shade(BRICKC, .9), BRICK, smooth=20)
    top = hole(g, 3, 4, -.62, .62, 1.0, 3.0, arch=.3, depth=.28)
    g.set(STONED, STONE)
    g.box((0, .95, .07), (1.5, .12, .18))
    g.box((0, .22, .05), (3.0, .44, .12))
    g.box((0, 3.86, .05), (3.0, .16, .14))
    if not g.lod:
        g.box((0, 3.10, .06), (.24, .36, .14), taper=(1.3, 1))
    pane(g, -.62, .62, 1.0, top, -.24, frame=0x3b4a44, rows=3)


@module
def br_door(g):
    g.set(shade(BRICKC, .9), BRICK, smooth=20)
    top = hole(g, 3, 4, -.58, .58, .16, 2.75, depth=.34)
    g.set(STONED, STONE)
    g.box((0, .08, .22), (1.7, .16, .60))
    g.box((0, 3.86, .05), (3.0, .16, .14))
    for s in (-1, 1):
        g.box((s * .70, 1.45, .04), (.22, 2.7, .10))
    g.box((0, 2.92, .10), (1.75, .26, .24))
    g.set(0x7b2f2a, WOOD)
    fq(g, -.58, .58, .16, 2.15, -.30)
    pane(g, -.58, .58, 2.18, [(-.58, 2.75), (.58, 2.75)], -.28, rows=1, cols=3)
    if not g.lod:
        g.set(0x8f3a33, WOOD)
        for s in (-1, 1):
            for y in (.65, 1.55):
                g.box((s * .28, y, -.28), (.42, .72, .04), bevel=.02)
        g.set(BRASSC, BRASS)
        g.ball((.06, 1.15, -.24), .04, n=8, m=5)
        g.set(IRONC, IRON)
        g.box((0, 3.25, .5), (1.7, .05, 1.0))


@module
def br_cornice(g):
    g.set(shade(BRICKC, .95), BRICK, smooth=30)
    moulding(g, 3, -.50, [(0, 0), (.01, .08), (.16, .08), (.17, .16), (.32, .16), (.33, .24), (.50, .24)])
    if not g.lod:
        for i in range(10):
            g.box((-1.35 + i * .3, -.42, .10), (.14, .16, .12))
    g.set(ZINCC, ZINC)
    g.quad((-1.5, 0, .30), (1.5, 0, .30), (1.5, .02, -1.2), (-1.5, .02, -1.2))
    g.box((0, .02, .26), (3.0, .07, .12))


# ───────────────────────────── works ─────────────────────────────

@module
def wk_bay(g):
    """Two floors of an ironworks: tall arched window between pilasters. 7.2 m high."""
    g.set(0x8a4a38, BRICK, smooth=20)
    top = hole(g, 3, 7.2, -.95, .95, 1.1, 6.1, arch=.8, depth=.35)
    for s in (-1, 1):
        g.box((s * 1.36, 3.6, .10), (.28, 7.2, .24))
    g.set(STONED, STONE)
    g.box((0, 1.05, .08), (2.1, .14, .2))
    g.box((0, 7.05, .14), (3.0, .3, .34))
    pane(g, -.95, .95, 1.1, top, -.30, frame=0x2b3a35, rows=7, cols=4, bar=.045)


# ───────────────────────────── roofs ─────────────────────────────

def slope(g, x0, x1, y0, y1, z0, z1, col=None):
    g.quad((x0, y0, z0), (x1, y0, z0), (x1, y1, z1), (x0, y1, z1), colors=None if col is None else [col] * 4)


@module
def rf_bay(g):
    """Mansard bay, 2.8 m: slate-grey zinc with seams, inset from the front so that the gutter can be walked."""
    g.set(0x6f7b86, ZINC, smooth=20)
    slope(g, -1.5, 1.5, 0, 2.62, -.86, -1.12)
    slope(g, -1.5, 1.5, 2.62, 2.80, -1.06, -1.12)
    slope(g, -1.5, 1.5, 2.60, 2.62, -1.12, -1.06)
    if not g.lod:
        for i in range(6):
            x = -1.25 + i * .5
            g.box((x, 1.31, -.985), (.035, 2.62, .05), rot=np.array([[1, 0, 0], [0, .995, .0987], [0, -.0987, .995]]))


@module
def rf_dormer(g):
    rf_bay(g)
    g.set(ZINCC, ZINC, smooth=25)
    for s in (-1, 1):
        g.box((s * .58, 1.02, -.90), (.13, 1.75, .56))
    n = 6 if not g.lod else 3
    P = [(math.cos(math.pi * i / n) * .72, 1.86 + math.sin(math.pi * i / n) * .52) for i in range(n + 1)]
    for a, b in zip(P[:-1], P[1:]):
        g.quad((a[0], a[1], -.56), (b[0], b[1], -.56), (b[0], b[1], -1.16), (a[0], a[1], -1.16))
        g.quad((b[0], b[1], -.56), (a[0], a[1], -.56), (a[0] * .82, 1.86 + (a[1] - 1.86) * .76, -.56), (b[0] * .82, 1.86 + (b[1] - 1.86) * .76, -.56))
    g.box((0, .14, -.78), (1.36, .12, .60))
    top = [(p[0] * .82 * .88, 1.86 + (p[1] - 1.86) * .76) for p in reversed(P)]
    pane(g, -.52, .52, .20, top, -.66, rows=3)


@module
def rf_edge(g):
    """Zinc roll along the top edge."""
    g.set(ZINCC, ZINC, smooth=60)
    g.loft([dict(c=(-1.5, 2.80, -1.12), r=.06, u=(0, 1, 0), v=(0, 0, 1)), dict(c=(1.5, 2.80, -1.12), r=.06, u=(0, 1, 0), v=(0, 0, 1))], n=6, cap0=False, cap1=False)


@prop
def chimney(g):
    g.set(0x9a6248, BRICK, smooth=20)
    g.box((0, .85, 0), (.80, 1.9, 3.1))
    g.set(STONED, STONE)
    g.box((0, 1.85, 0), (.94, .14, 3.22))
    n = 6 if not g.lod else 3
    for i in range(n):
        z = -1.25 + 2.5 * i / (n - 1)
        h = .52 + .18 * ((i * 37) % 3)
        g.set(shade(0xb5633f, 1 - .12 * (i % 3)), BRICK, smooth=60)
        g.lathe([(.15, 1.90), (.12, 1.90 + h * .8), (.15, 1.90 + h * .85), (.15, 1.90 + h), (.10, 1.90 + h), (.09, 1.90 + h - .15)], n=9, at=(0, 0, z))


@prop
def pipe(g):
    """3 m of climbable down-pipe standing out from the wall; origin on the wall side, facing +Z."""
    g.set(0x5b6a63, IRON, smooth=60)
    g.tube((0, 0, .02), (0, 3, .02), .085, n=8, caps=False)
    for y in (.3, 1.8):
        g.lathe([(.12, y), (.13, y + .02), (.13, y + .14), (.12, y + .16)], n=10, at=(0, 0, .02))
        g.box((0, y + .08, -.10), (.30, .10, .12))
    if not g.lod:
        g.set(BRASSC, BRASS)
        for i in range(6):          # rungs, worn bright: this one is made for climbing
            g.tube((-.20, .25 + i * .5, .05), (.20, .25 + i * .5, .05), .018, n=5)


# ───────────────────────────── street furniture ─────────────────────────────

@prop
def lamp(g):
    """Gas lamp: fluted iron shaft with a swan neck and a round lantern."""
    g.set(IRONC, IRON, smooth=50)
    g.lathe([(.27, 0), (.27, .10), (.20, .16), (.22, .34), (.13, .52), (.10, .60), (.14, .66), (.075, .74), (.062, 2.2), (.085, 2.25), (.085, 2.32), (.055, 2.38), (.048, 3.45), (.075, 3.50), (.03, 3.58)], n=10)
    if not g.lod:
        for k in range(8):
            a = k * math.pi / 4
            g.tube((math.cos(a) * .070, .78, math.sin(a) * .070), (math.cos(a) * .058, 2.18, math.sin(a) * .058), .010, n=4, caps=False)
        g.tube((-.32, 3.30, 0), (.32, 3.30, 0), .018, n=6)
        for s in (-1, 1):
            g.ball((s * .33, 3.30, 0), .032, n=8, m=4)
    g.lathe([(.05, 3.58), (.16, 3.66), (.17, 3.70), (.15, 3.72)], n=10)
    g.set(0xffdc9a, GLOW)
    g.lathe([(.145, 3.72), (.225, 3.95), (.225, 4.05), (.16, 4.18)], n=12, caps=False)
    g.set(IRONC, IRON)
    n = 6
    for k in range(n):
        a = 2 * math.pi * k / n
        g.sweep([(math.cos(a) * r, y, math.sin(a) * r) for r, y in ((.155, 3.71), (.235, 3.95), (.235, 4.05), (.17, 4.19))], .011, n=4)
    g.set(COPPERC, COPPER, smooth=50)
    g.lathe([(.24, 4.16), (.25, 4.19), (.13, 4.32), (.09, 4.34), (.10, 4.40), (.03, 4.46), (.015, 4.58)], n=12)


@prop
def wall_lamp(g):
    g.set(IRONC, IRON, smooth=50)
    g.box((0, 0, .03), (.14, .5, .05))
    g.sweep([(0, -.15, .05), (0, -.02, .28), (0, .14, .48), (0, .10, .62), (0, .02, .62)], .02, n=6)
    g.lathe([(.05, .0), (.15, -.06), (.16, -.09)], n=10, at=(0, .02, .62))
    g.set(0xffdc9a, GLOW)
    g.lathe([(.15, -.09), (.13, -.36), (.05, -.42)], n=10, at=(0, .02, .62))


@prop
def hydrant(g):
    """Water post: shoot the cap and it floods the street."""
    g.set(0x2c5a4a, IRON, smooth=50)
    g.lathe([(.24, 0), (.24, .08), (.17, .13), (.16, .78), (.19, .82), (.19, .90), (.15, .95), (.12, 1.08), (.05, 1.16)], n=12)
    g.set(BRASSC, BRASS)
    g.lathe([(.075, .10), (.085, .14), (.085, .24), (.06, .26)], n=10, axis='z', at=(0, .62, 0))
    g.lathe([(.06, 0), (.07, .02), (.03, .06)], n=10, at=(0, 1.14, 0))
    g.torus((0, .62, .27), .055, .012, n=12, m=4, axis='z')
    for s in (-1, 1):
        g.lathe([(.05, .12), (.055, .20), (.03, .22)], n=8, axis='x', at=(0 if s > 0 else -.34, .62, 0))


@prop
def tree(g):
    g.set(0x54453a, WOOD, smooth=60)
    g.sweep([(0, 0, 0), (.03, .8, 0), (-.02, 1.8, .03), (.04, 2.8, 0)], [.17, .13, .115, .09], n=8)
    rng = np.random.RandomState(4)
    tips = []
    for k in range(6):
        a = k * 1.05 + .3
        r, h = .9 + .35 * rng.rand(), 3.7 + .8 * rng.rand()
        g.sweep([(.03, 2.3 + .12 * k, 0), (math.cos(a) * r * .5, 3.0 + .1 * k, math.sin(a) * r * .5), (math.cos(a) * r, h, math.sin(a) * r)], [.055, .04, .015], n=5)
        tips.append((math.cos(a) * r, h, math.sin(a) * r))
    tips.append((0, 4.9, 0))
    # leaves as small cards round the tips, normals pointing out of the crown
    cnt = 46 if not g.lod else 12
    for t in tips:
        for i in range(cnt):
            d = rng.randn(3)
            d /= np.linalg.norm(d)
            q = np.array(t) + d * np.array([.85, .62, .85]) * (.55 + .5 * rng.rand())
            s = (.15 + .10 * rng.rand()) * (2.1 if g.lod else 1)
            u = rng.randn(3)
            u -= d * np.dot(u, d)
            u /= np.linalg.norm(u)
            v_ = np.cross(d, u) + d * .3 * rng.randn()
            c = [0x6d8a3a, 0x7d9440, 0x9a9440, 0xb08a38, 0x5c7a38][rng.randint(5)]
            g.set(c, LEAF)
            g.quad(q - u * s * .9, q - v_ * s * .5, q + u * s * .9, q + v_ * s * .5)
    g.set(IRONC, IRON)      # guard
    n = 7 if not g.lod else 4
    for i in range(n):
        a = 2 * math.pi * i / n
        g.quad(*[(math.cos(a + d) * .32, y, math.sin(a + d) * .32) for d, y in ((.09, 0), (-.09, 0), (-.09, 1.25), (.09, 1.25))], two=True)
    for y in (.12, 1.12):
        g.lathe([(.325, y - .03), (.335, y), (.325, y + .03)], n=10, caps=False)


@prop
def bench(g):
    g.set(IRONC, IRON, smooth=40)
    for s in (-.72, .72):
        g.sweep([(s, 0, .22), (s, .24, .16), (s, .43, .20), (s, .44, -.14), (s, .88, -.26)], .022, n=5)
        g.sweep([(s, .24, .16), (s, .20, -.08), (s, 0, -.24)], .022, n=5)
    g.set(0x4f6b45, WOOD)
    for i in range(4):
        g.box((0, .455, .17 - i * .105), (1.8, .03, .085))
    for i in range(3):
        g.box((0, .58 + i * .12, -.17 - i * .035), (1.8, .09, .03))


@prop
def crate(g):
    g.set(0x8a6238, WOOD, smooth=20)
    g.box((0, .5, 0), (.94, .94, .94))
    g.set(0x6d4a2a)
    for s in (-1, 1):
        for a in (-1, 1):
            g.box((s * .46, .5, a * .46), (.09, 1.0, .09))
            g.box((0, .5 + s * .455, a * .47), (.86, .09, .06))
            g.box((a * .47, .5 + s * .455, 0), (.06, .09, .86))
    if not g.lod:
        for a in (-1, 1):
            r = math.pi / 4
            g.box((0, .5, a * .475), (1.05, .08, .035), rot=np.array([[math.cos(r), -math.sin(r), 0], [math.sin(r), math.cos(r), 0], [0, 0, 1]]))
        g.set(0x9aa3a6, IRON)
        for sx in (-1, 1):
            for sy in (0, 1):
                for sz in (-1, 1):
                    g.box((sx * .465, sy * .92 + .04, sz * .465), (.13, .11, .13))


@prop
def barrel(g):
    g.set(0x7a5030, WOOD, smooth=60)
    g.lathe([(.30, 0), (.37, .25), (.40, .50), (.37, .75), (.30, 1.0), (.27, 1.0), (.27, .95), (.02, .95)], n=14)
    g.set(0x4d565b, IRON)
    for y, r in ((.10, .345), (.32, .395), (.68, .395), (.90, .345)):
        g.lathe([(r - .01, y - .035), (r + .004, y - .03), (r + .004, y + .03), (r - .01, y + .035)], n=14)


@prop
def column(g):
    """Advertising column: the ordinary, honest kind."""
    g.set(0x24493f, IRON, smooth=45)
    g.lathe([(.74, 0), (.74, .22), (.66, .30), (.64, .42)], n=16)
    g.new_piece()
    g.set(0xd9cba6, PAPER)
    n = 16 if not g.lod else 8
    A = [2 * math.pi * i / n for i in range(n + 1)]
    for a, b in zip(A[:-1], A[1:]):
        g.quad((math.cos(b) * .62, .42, math.sin(b) * .62), (math.cos(a) * .62, .42, math.sin(a) * .62), (math.cos(a) * .62, 2.72, math.sin(a) * .62), (math.cos(b) * .62, 2.72, math.sin(b) * .62))
    # bills pasted one over the other
    cols = (0xb8483a, 0x2f6d73, 0xe3b04a, 0xefe6d0, 0x6a3f5a, 0x40683f, 0xd9803a)
    rng = np.random.RandomState(9)
    if not g.lod:
        for k in range(11):
            a0, da, y0, dy = rng.rand() * 6.28, .5 + rng.rand() * .35, .5 + rng.rand() * 1.1, .75 + rng.rand() * .35
            g.new_piece()
            c = cols[k % 7]
            for i in range(3):
                a, b = a0 + da * i / 3, a0 + da * (i + 1) / 3
                R = .626 + k * .0012
                g.set(c, PAPER)
                g.quad((math.cos(b) * R, y0, math.sin(b) * R), (math.cos(a) * R, y0, math.sin(a) * R), (math.cos(a) * R, y0 + dy, math.sin(a) * R), (math.cos(b) * R, y0 + dy, math.sin(b) * R))
    g.set(0x24493f, IRON, smooth=45)
    g.lathe([(.64, 2.72), (.80, 2.80), (.80, 2.90), (.68, 2.96)], n=16)
    g.set(0x5d7d72, COPPER)
    g.lathe([(.76, 2.94), (.66, 3.10), (.38, 3.34), (.14, 3.46), (.10, 3.56), (.12, 3.62), (.02, 3.78)], n=16)
    if not g.lod:
        g.set(BRASSC, BRASS)
        for k in range(8):
            a = k * math.pi / 4
            g.ball((math.cos(a) * .79, 2.98, math.sin(a) * .79), .04, n=6, m=4)


@prop
def kiosk(g):
    g.set(0x2f5546, WOOD, smooth=30)
    n = 8
    P = [(math.sin(2 * math.pi * (i + .5) / n), math.cos(2 * math.pi * (i + .5) / n)) for i in range(n + 1)]
    for i in range(n):
        a, b = P[i], P[i + 1]
        front = i in (7, 0)
        def ring(r0, y0, r1, y1, c=None):
            g.quad((a[0] * r0, y0, a[1] * r0), (b[0] * r0, y0, b[1] * r0), (b[0] * r1, y1, b[1] * r1), (a[0] * r1, y1, a[1] * r1), colors=None if c is None else [c] * 4)
        g.set(0x2f5546, WOOD)
        ring(1.1, 0, 1.1, 1.05)
        ring(1.1, 2.15, 1.1, 2.5)
        g.new_piece()
        if front:
            g.set(0x201a16, PLAIN)
            ring(1.0, 1.0, 1.0, 2.2)
            g.set(0xc7a261, WOOD)
            ring(1.35, 1.05, 1.0, 1.06)
            ring(1.35, .98, 1.35, 1.05)
        else:
            g.set([0xefe6d0, 0xd9803a, 0x2f6d73, 0xe3b04a][i % 4], PAPER)
            ring(1.08, 1.05, 1.08, 2.15)
        g.set(0x2f5546, WOOD)
        g.box((a[0] * 1.1, 1.3, a[1] * 1.1), (.10, 2.6, .10))
        g.set(0x5d7d72, COPPER)
        ring(1.50, 2.42, .82, 2.86)
        ring(.82, 2.86, .22, 3.20)
        g.set(0xd8b26a, CLOTH)
        ring(1.50, 2.30, 1.50, 2.42)
    g.set(BRASSC, BRASS)
    g.lathe([(.24, 3.18), (.10, 3.26), (.12, 3.36), (.02, 3.60)], n=10)


@prop
def fountain(g):
    """Drinking fountain: four herons holding up a dome."""
    g.set(0x2c5a4a, IRON, smooth=45)
    g.lathe([(.74, 0), (.74, .16), (.60, .22), (.56, .66), (.66, .74), (.66, .82), (.50, .86), (.42, .80), (.05, .80)], n=8, power=2.0)
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4
        x, z = math.cos(a) * .44, math.sin(a) * .44
        g.sweep([(x, .82, z), (x * 1.0, 1.12, z), (x * 1.12, 1.36, z * 1.12), (x * 1.18, 1.58, z * 1.18), (x * .92, 1.76, z * .92), (x * 1.0, 1.96, z)], [.03, .035, .10, .085, .035, .03], n=7)
        g.sweep([(x, 1.95, z), (x * 1.06, 2.05, z * 1.06), (x * 1.35, 2.02, z * 1.35), (x * 1.62, 1.97, z * 1.62)], [.03, .05, .022, .004], n=6)
        g.ball((x * 1.0, 1.42, z), (.10, .20, .10), n=6, m=4)
    g.lathe([(.62, 2.02), (.66, 2.08), (.62, 2.14), (.50, 2.36), (.26, 2.52), (.12, 2.56), (.13, 2.64), (.02, 2.82)], n=12)
    g.set(0xbfe3ea, GLASS)
    g.tube((0, .80, 0), (0, 2.05, 0), .018, n=5)


@prop
def grate(g):
    g.set(0x3a4448, IRON, smooth=20)
    g.torus((0, .015, 0), .62, .05, n=20, m=5)
    for i in range(7 if not g.lod else 3):
        k = 7 if not g.lod else 3
        x = -.5 + i / (k - 1)
        L = math.sqrt(max(0, .60 ** 2 - x * x)) * 2
        g.box((x, .015, 0), (.055, .05, L))
    g.set(0x15100c, PLAIN)
    g.lathe([(.60, .004), (.02, .005)], n=14)


@prop
def lockgate(g):
    """Two mitred leaves, with the walkway on top. 14 m, along x."""
    g.set(0x3f4b41, WOOD, smooth=20)
    for s in (-1, 1):
        a = s * .10
        rot = np.array([[math.cos(a), 0, math.sin(a)], [0, 1, 0], [-math.sin(a), 0, math.cos(a)]])
        for i in range(8 if not g.lod else 2):
            k = 8 if not g.lod else 2
            g.set(shade(0x4a5648, 1 + .12 * ((i * 5) % 3 - 1)), WOOD)
            x = (i + .5) / k * 7
            g.box((s * x, -1.35, -.35 + (7 - x) * .10 - .35), (7 / k - .04, 2.9, .30), rot=rot)
        g.set(IRONC, IRON)
        for y in (-.4, -1.6):
            g.box((s * 3.5, y, -.10), (7.0, .16, .22), rot=rot)
    g.set(0x7a5a3a, WOOD)
    for i in range(28 if not g.lod else 4):
        k = 28 if not g.lod else 4
        g.set(shade(0x7a5a3a, .85 + .3 * ((i * 7) % 5) / 5), WOOD)
        g.box((-7 + (i + .5) * 14 / k, .21, 0), (14 / k - .03, .08, 1.1))
    for z in (-.55, .55):
        g.set(IRONC, IRON)
        g.box((0, .10, z), (14, .20, .08))
    for s in (-1, 1):
        g.set(BRASSC, BRASS)
        g.torus((s * 4.2, 1.02, -.42), .28, .022, n=18, m=5, axis='z')
        g.set(IRONC, IRON)
        g.tube((s * 4.2, .2, -.42), (s * 4.2, 1.02, -.42), .035, n=6)
        for k in range(4):
            a = k * math.pi / 4
            g.tube((s * 4.2 - math.cos(a) * .27, 1.02 - math.sin(a) * .27, -.42), (s * 4.2 + math.cos(a) * .27, 1.02 + math.sin(a) * .27, -.42), .012, n=4)


@prop
def bridge(g):
    """Arched iron footbridge over the canal: 16 m along x, 3.2 m wide, deck at 1.3 in the middle."""
    def deck(x):
        a = abs(x)
        return 1.3 if a < 4.8 else max(0.0, 1.3 * (8 - a) / 3.2)
    N = 32 if not g.lod else 10
    xs = [-8 + 16 * i / N for i in range(N + 1)]
    for a, b in zip(xs[:-1], xs[1:]):
        g.set(0x7a5a3a if a * 0 == 0 else 0, WOOD, smooth=30)
        g.quad((a, deck(a) + .005, 1.6), (b, deck(b) + .005, 1.6), (b, deck(b) + .005, -1.6), (a, deck(a) + .005, -1.6), colors=[shade(0x7d5d3d, .85 + .25 * (int((a + 8) * 2) % 3) / 2)] * 4)
        for z in (-1.6, 1.6):
            s = 1 if z > 0 else -1
            g.set(0x2f5546, IRON)
            u0, u1 = -1.35 + 2.3 * (1 - (a / 8) ** 2), -1.35 + 2.3 * (1 - (b / 8) ** 2)
            lo0, lo1 = min(deck(a) - .16, u0), min(deck(b) - .16, u1)
            f = ((a, deck(a) - .22, z), (b, deck(b) - .22, z), (b, deck(b) + .06, z), (a, deck(a) + .06, z))
            g.quad(*(f if s > 0 else f[::-1]), two=True)
            f = ((a, u0 - .26, z), (b, u1 - .26, z), (b, u1, z), (a, u0, z))
            g.quad(*f, two=True)
            f = ((a, u0 - .26, z - s * .3), (b, u1 - .26, z - s * .3), (b, u1 - .26, z), (a, u0 - .26, z))
            g.quad(*f, two=True)
            g.set(part=LACE)
            g.quad((a, deck(a) + .06, z), (b, deck(b) + .06, z), (b, deck(b) + 1.0, z), (a, deck(a) + 1.0, z))
            g.set(part=0)
            g.tube((a, deck(a) + 1.02, z), (b, deck(b) + 1.02, z), .035, n=5, caps=False)
    for i in range(9 if not g.lod else 0):
        x = -6 + i * 1.5
        for z in (-1.6, 1.6):
            g.set(0x2f5546, IRON)
            y0 = -1.45 + 2.3 * (1 - (x / 8) ** 2)
            if deck(x) - .2 > y0:
                g.tube((x, y0, z), (x, deck(x) - .2, z), .045, n=5, caps=False)
    for x in (-7.8, 7.8):
        for z in (-1.6, 1.6):
            g.set(0x2f5546, IRON)
            g.lathe([(.16, 0), (.16, .18), (.10, .24), (.09, 1.1), (.13, 1.16), (.13, 1.24)], n=8, at=(x, 0, z))
            g.set(0xffdc9a, GLOW)
            g.ball((x, 1.40, z), .15, n=8, m=6)


@prop
def barge(g):
    """A péniche, 15 m along z, floating at -1.1; deck at -0.35."""
    prof = [(-7.4, .5), (-6.6, 1.5), (-5, 1.95), (4.5, 1.95), (6.2, 1.5), (7.4, .35)]
    g.set(0x2d3d44, IRON, smooth=40)
    rings = []
    for z, w in prof:
        rings.append([(w, -.35, z), (w * 1.02, -.75, z), (w * .82, -1.7, z), (-w * .82, -1.7, z), (-w * 1.02, -.75, z), (-w, -.35, z)])
    ids = [[g.vert(p) for p in r] for r in rings]
    for a, b in zip(ids[:-1], ids[1:]):
        for i in range(5):
            g.face(a[i], a[i + 1], b[i + 1], b[i])
    g.face(*ids[0][::-1])
    g.face(*ids[-1])
    for a, b in zip(prof[:-1], prof[1:]):
        g.set(0x8a6a48, WOOD)
        g.quad((-a[1], -.36, a[0]), (-b[1], -.36, b[0]), (b[1], -.36, b[0]), (a[1], -.36, a[0]))
        g.set(0xb8483a, IRON)
        for s in (-1, 1):
            g.tube((s * a[1], -.30, a[0]), (s * b[1], -.30, b[0]), .06, n=5)
    g.set(0xd2c08e, WOOD, smooth=20)
    g.box((0, .55, -4), (3.2, 1.8, 4.5))
    g.set(0x3f6b5c, WOOD)
    g.box((0, 1.52, -4), (3.5, .14, 4.8))
    for s in (-1, 1):
        for z in (-5.2, -4, -2.8):
            g.new_piece()
            g.set(GLASSC, WINDOW)
            f = ((s * 1.605, .35, z + .32), (s * 1.605, .35, z - .32), (s * 1.605, 1.0, z - .32), (s * 1.605, 1.0, z + .32))
            g.quad(*(f if s > 0 else f[::-1]))
    g.set(IRONC, IRON)
    g.tube((.9, 1.5, -5.2), (.9, 2.7, -5.2), .10, n=8)
    g.set(0x6b4a30, WOOD)
    for z in (0, 1.5, 3.0):
        g.box((0, -.12, z), (2.6, .45, 1.3), bevel=.03)


@prop
def vault(g):
    """Where the canal goes underground. 16 m wide, front at z=0 looking at -Z... drawn facing +Z."""
    g.set(STONED, STONE, smooth=20)
    n = 16 if not g.lod else 8
    R = 6.2
    A = [(math.cos(math.pi * i / n) * R, -1.6 + math.sin(math.pi * i / n) * 4.2) for i in range(n + 1)]
    for a, b in zip(A[:-1], A[1:]):
        g.quad((b[0], b[1], 0), (a[0], a[1], 0), (a[0], 3.4, 0), (b[0], 3.4, 0))
        g.set(shade(STONED, .55))
        g.quad((a[0], a[1], 0), (b[0], b[1], 0), (b[0], b[1], -9), (a[0], a[1], -9))
        g.set(STONED)
        m = np.array([(a[0] + b[0]) / 2, (a[1] + b[1]) / 2])
        t = math.atan2(b[1] - a[1], b[0] - a[0])
        if not g.lod:
            g.box((m[0] * 1.045, m[1] + .16, .08), (np.hypot(b[0] - a[0], b[1] - a[1]) * .94, .62, .24), rot=np.array([[math.cos(t), -math.sin(t), 0], [math.sin(t), math.cos(t), 0], [0, 0, 1]]))
    for s in (-1, 1):
        fq(g, *((-8, -R) if s < 0 else (R, 8)), -3, 3.4, 0)
    g.box((0, 3.52, .06), (16.2, .26, .5))
    g.set(0x0a0c0e, PLAIN)
    fq(g, -R, R, -3, 3.4, -8.9)
    g.set(IRONC, IRON, LACE)
    fq(g, -8, 8, 3.65, 4.6, .1)
    g.set(part=0)


@prop
def gasometer(g):
    """Bell and its guide frame, unit radius 10, height 10: scaled by the game."""
    g.set(0x7b8a86, ZINC, smooth=60)
    g.lathe([(9.2, 0), (9.2, 7.4), (8.9, 7.7), (5, 8.2), (.1, 8.4)], n=36)
    g.set(0x6c4a3c, IRON)
    for y in (1.8, 3.6, 5.4, 7.2):
        g.lathe([(9.2, y - .08), (9.32, y - .06), (9.32, y + .06), (9.2, y + .08)], n=36, caps=False)
    n = 12
    for k in range(n):
        a, b = 2 * math.pi * k / n, 2 * math.pi * (k + 1) / n
        p, q = (math.cos(a) * 10, math.sin(a) * 10), (math.cos(b) * 10, math.sin(b) * 10)
        g.set(0x7a3b2c, IRON, smooth=30)
        g.box((p[0], 5.2, p[1]), (.34, 10.4, .34))
        for y in (3.4, 6.8, 10.2):
            g.tube((p[0], y, p[1]), (q[0], y, q[1]), .12, n=4, caps=False)
        if not g.lod:
            for y in (0, 3.4, 6.8):
                g.tube((p[0], y, p[1]), (q[0], y + 3.4, q[1]), .045, n=3, caps=False)
                g.tube((p[0], y + 3.4, p[1]), (q[0], y, q[1]), .045, n=3, caps=False)
            g.ball((p[0], 10.6, p[1]), .26, n=8, m=5)


@prop
def zippost(g):
    """Post of an aerial line: a brass pulley arm."""
    g.set(IRONC, IRON, smooth=45)
    g.lathe([(.14, 0), (.14, .06), (.07, .12), (.05, 1.9), (.08, 1.94)], n=8)
    g.sweep([(0, 1.9, 0), (0, 2.12, .10), (0, 2.14, .34)], .035, n=6)
    g.set(BRASSC, BRASS)
    g.lathe([(.13, -.03), (.10, 0), (.13, .03)], n=14, axis='x', at=(0, 2.10, .36))


@prop
def chest(g):
    """A tuner's locker: somebody of her guild left it."""
    g.set(0x3a6f68, WOOD, smooth=30)
    g.box((0, .27, 0), (.86, .50, .50), bevel=.02)
    g.set(0x468279, WOOD)
    g.loft([dict(c=(-.43, .53, 0), r=(.17, .25), u=Y3, v=Z3), dict(c=(.43, .53, 0), r=(.17, .25), u=Y3, v=Z3)], n=12, power=2.6)
    g.set(BRASSC, BRASS)
    for x in (-.32, .32):
        g.box((x, .30, 0), (.06, .54, .53))
        g.torus((x, .53, 0), .245, .02, n=14, m=4, axis='x', arc=.5)
    g.box((0, .50, .255), (.16, .18, .03), bevel=.01)
    g.set(0xe0c078, BRASS)       # the sign of the guild: a tuning fork
    g.sweep([(.030, .60, .275), (.030, .50, .275), (0, .46, .275), (-.030, .50, .275), (-.030, .60, .275)], .008, n=5)


Y3, Z3 = (0, 1, 0), (0, 0, 1)


def _herb(g, stem, flower, tall, n=7, seed=1):
    rng = np.random.RandomState(seed)
    for k in range(n):
        a = k * 2.4
        r = .05 + .16 * rng.rand()
        x, z, h = math.cos(a) * r, math.sin(a) * r, tall * (.7 + .5 * rng.rand())
        g.set(stem, LEAF, smooth=60)
        g.sweep([(x * .4, 0, z * .4), (x, h * .6, z), (x * 1.25, h, z * 1.25)], [.012, .010, .006], n=4)
        for j in range(3):
            y, b = h * (.25 + .2 * j), a + j * 2.1
            d = np.array([math.cos(b), .35, math.sin(b)])
            s = np.array([-math.sin(b), 0, math.cos(b)])
            p = np.array([x * .9, y, z * .9])
            g.quad(p, p + d * .09 - s * .035, p + d * .19, p + d * .09 + s * .035, two=True)
        g.set(flower, GLOW if flower > 0xf00000 and False else LEAF)
        for j in range(4 if not g.lod else 2):
            g.ball((x * 1.25, h * (.80 + .08 * j), z * 1.25), .028 - .003 * j, n=5, m=3)


@prop
def salvia(g):
    _herb(g, 0x6f8f6a, 0x9a7fe0, .55)


@prop
def ruggine(g):
    """Rust-flower: grows where steam leaks."""
    _herb(g, 0x5f7040, 0xf08a3c, .38, n=9, seed=3)


@prop
def carillon(g):
    """The lure: a wind-up music box that opens like a flower."""
    g.set(0xb8483a, ENAMEL, smooth=60)
    g.lathe([(.05, 0), (.10, .02), (.115, .07), (.10, .12)], n=14)
    g.set(BRASSC, BRASS)
    g.torus((0, .07, 0), .117, .008, n=16, m=4)
    for k in range(5):
        a = k * 2 * math.pi / 5
        p = np.array([math.cos(a), 0, math.sin(a)])
        s = np.array([-math.sin(a), 0, math.cos(a)])
        b = np.array([0, .12, 0]) + p * .08
        g.quad(b - s * .035, b + p * .10 + np.array([0, .05, 0]) - s * .04, b + p * .10 + np.array([0, .05, 0]) + s * .04, b + s * .035, two=True)
    g.lathe([(.035, .12), (.035, .17), (.03, .18)], n=10)


@prop
def gearloot(g):
    """What falls off a machine."""
    g.set(BRASSC, BRASS, smooth=35)
    g.gear((0, .10, 0), .10, .035, teeth=8, axis='z')
    g.set(0x9aa3a6, IRON)
    g.gear((.09, .06, .05), .06, .03, teeth=6, axis='z')


def build(name, lod):
    g = Geo(lod)
    (MODULES.get(name) or PROPS[name])(g)
    m = g.finish()
    return m
