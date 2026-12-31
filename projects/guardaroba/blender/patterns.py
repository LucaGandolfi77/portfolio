"""Flat patterns (cm). Half outline from top centre to bottom centre; 's' = sewn edge, 'o' = open edge."""
import math

INK = (.02, .02, .025)
def tee(nf=61, w=24, hem=0, sl=(39, 48, 33, 39)):
    a, b, c, d = sl
    f = lambda y: [(0, y), ('Q', 6, y, 9, 69.5, 'o'), ('L', 22, 65, 's'), ('Q', 32, 60, a, b, 's'), ('L', c, d, 'o'), ('L', w, 48, 's'), ('Q', w-1, 25, w+.5, hem+1, 's'), ('Q', w/2, hem, 0, hem, 'o')]
    return f(nf), f(67.5)
def longsleeve(nf, w=26, hem=0, neck=9, sw=11, back=68):
    f = lambda y: [(0, y), ('Q', neck*.7, y, neck, 70, 'o'), ('L', 23, 65.5, 's'), ('Q', 32, 58, 48, 13, 's'), ('L', 48-sw, 9, 'o'), ('Q', 30, 34, w, 45, 's'), ('L', w+.3, hem+1, 's'), ('Q', w/2, hem, 0, hem, 'o')]
    return f(nf), f(back)
def trousers(waist, hip, knee, ank, L, crotch, inner):
    return [(0, L-.8), ('Q', waist*.6, L-.8, waist, L, 'o'), ('Q', hip, L-10, hip, crotch+3, 's'), ('Q', hip-1, crotch-10, knee, L*.48, 's'), ('L', ank, 0, 's'), ('L', inner, -.5, 'o'), ('Q', inner-1.5, L*.4, 0, crotch, 's')]

def p_stitch(c, k, lines, w=.18, a=.8):
    for l in lines: c.poly(l, w, k, a)
def mir(l): return [(-x, y) for x, y in l]
def both(*ls): return [m for l in ls for m in (l, mir(l))]

def paint_tee(c):
    c.poly([(-9, 69.3), (-6.5, 63.5), (-3, 61.3), (0, 60.8), (3, 61.3), (6.5, 63.5), (9, 69.3)], 3.4, (.56, .25, .19)); 
    p_stitch(c, (.40, .16, .12), both([(22, 65), (21, 56), (24, 48)], [(24, 2.6), (0, 1.8)], [(38.2, 50), (32.4, 41)]))
def paint_white(c):
    p_stitch(c, (.62, .62, .6), both([(22, 65), (21, 56), (24, 48)], [(24, 2.6), (0, 1.8)], [(38.2, 50), (32.4, 41)], [(8, 66), (5, 61.6), (0, 59.4)]))
def paint_breton(c):
    c.stripes(3.4, 1.1, (.05, .08, .17)); c.mix((c.Y > 60)*1., (.80, .77, .70)); p_stitch(c, (.55, .53, .48), both([(23, 65.5), (22, 55), (26, 45)], [(26, 2.6), (0, 1.6)]))
def paint_shirt(c):
    c.stripes(1.5, .22, (.33, .47, .66), True); p_stitch(c, (.42, .52, .66), [[(-1.6, 60), (-1.6, 0)], [(1.6, 60), (1.6, 0)]]+both([(23, 65.5), (22, 55), (26, 45)], [(26, 2.4), (0, 1.4)], [(46, 20), (36, 16)]), .2)
def paint_knit(c):
    c.stripes(.9, .3, (.33, .37, .25), True); c.mix((c.Y < 6)*.35, (.18, .22, .13)); p_stitch(c, (.22, .26, .17), both([(23, 65.5), (21, 55), (26, 45)], [(26, 6), (0, 6)], [(47, 19), (36, 15)]), .3)
def paint_jeans(c):
    import numpy as np
    k = (.62, .38, .14); c.mix(np.exp(-(((np.abs(c.X)-12)/5)**2))*np.clip((c.Y-15)/30, 0, 1)*np.clip((92-c.Y)/20, 0, 1)*.4, (.30, .42, .56))
    p_stitch(c, k, both([(20, 95.6), (0, 95)], [(8, 95), (9.5, 89), (19.6, 86)], [(16.4, 2.2), (4, 1.6)])+[[(3.6, 95), (3.4, 83), (0, 77)], [(0, 95), (0, 73)]], .16); c.poly([(0, 94), (0, 76)], .3, (.05, .08, .14), .7)
def paint_chino(c): p_stitch(c, (.40, .31, .20), both([(20, 95.6), (0, 95)], [(13, 95), (19.4, 84)], [(11, 74), (10.5, 2)], [(16, 3), (4, 2.6)])+[[(0, 95), (0, 74)]], .2, .7)
def paint_black(c): p_stitch(c, (.002, .002, .003), both([(20, 95.6), (0, 95)], [(13, 95), (19.4, 84)], [(11, 74), (10.5, 2)])+[[(0, 95), (0, 74)]], .3, .9)
def paint_skirt(c):
    c.dots(4.2, .55, (.86, .78, .62)); c.mix((c.Y > 64)*1., (.05, .16, .14)); p_stitch(c, (.02, .08, .07), [[(-22, 64), (22, 64)]], .25)
def paint_dress(c):
    import numpy as np
    r = np.random.default_rng(8)
    for _ in range(420):
        x, y, s = r.uniform(-38, 38), r.uniform(0, 100), r.uniform(.6, 1.5); k = [(.85, .72, .50), (.80, .42, .30), (.32, .42, .30)][r.integers(3)]
        d = np.hypot(c.X-x, c.Y-y); m = d < s*2
        t = np.arctan2(c.Y-y, c.X-x); c.mix(np.where(m, (s*(.75+.35*np.cos(5*t))-d)*c.px, 0), k)
    p_stitch(c, (.05, .06, .12), [[(-17, 62), (17, 62)]], .5)
def paint_cami(c): p_stitch(c, (.50, .38, .34), both([(0, 45.5), (8.5, 49)], [(21, 1.6), (0, .8)]), .2)
def paint_blazer(c):
    c.stripes(6, .16, (.20, .23, .30), True); c.stripes(6, .16, (.20, .23, .30)); c.poly([(0, 40), (1, 20), (3, 0)], .35, (.01, .012, .02)); p_stitch(c, (.02, .025, .04), both([(23, 65.5), (21.5, 55), (26, 45)], [(13, 42), (15, 0)]), .3)
def paint_coat(c): c.poly([(7, 75), (7, -30)], .4, (.22, .13, .06)); p_stitch(c, (.24, .15, .08), both([(23, 65.5), (21.5, 55), (26, 45)])+[], .3)
def paint_scarf(c):
    c.stripes(9, 2.4, (.60, .16, .12)); c.stripes(9, .5, (.85, .78, .62), off=2.5); c.stripes(7, 1.2, (.12, .20, .25), True)

BLUE = (.56, .67, .80)
def x_shirt(G, ob, poly):
    m = G.flat_mat('collar', BLUE); [G.applique(ob, poly, [(s*x, y) for x, y in [(.3, 61.5), (8.6, 70.6), (11.5, 66), (6.8, 57)]], .25, .25, m) for s in (1, -1)]
    G.applique(ob, poly, [(-7.5, 69.5), (0, 67), (7.5, 69.5), (6.8, 71), (-6.8, 71)], .1, .2, m)
    b = G.flat_mat('btn', (.85, .83, .78), .3); [G.applique(ob, poly, [(.55*math.cos(t*.785), y+.55*math.sin(t*.785)) for t in range(8)], .12, .15, b, step=.4) for y in range(6, 60, 9)]
    G.applique(ob, poly, [(8, 50), (17, 50), (17, 40), (12.5, 38), (8, 40)], .08, .1, m)
def x_blazer(G, ob, poly):
    m = G.flat_mat('lap', (.045, .055, .085)); s2 = G.flat_mat('lap2', (.055, .066, .10))
    G.applique(ob, poly, [(-7.8, 70), (0, 68.5), (7.8, 70), (7, 73), (-7, 73)], .1, .3, m)
    for s in (1, -1): G.applique(ob, poly, [(s*x, y) for x, y in [(.2, 40), (4, 57), (8.8, 71), (12.5, 66), (10.5, 61.5), (13.5, 60), (9, 50)]], .3, .3, s2)
    b = G.flat_mat('btn', (.12, .08, .05), .25); [G.applique(ob, poly, [(1.6+1*math.cos(t*.628), y+1*math.sin(t*.628)) for t in range(10)], .2, .3, b, step=.5) for y in (36, 25)]
    [G.applique(ob, poly, [(s*9, 21), (s*21, 22), (s*21, 17), (s*9, 16)], .08, .2, m) for s in (1, -1)]; G.applique(ob, poly, [(9, 49), (17, 50.5), (17, 48.5), (9, 47)], .05, .15, m)
def x_coat(G, ob, poly):
    m = G.flat_mat('lap', (.42, .26, .13)); G.applique(ob, poly, [(-8, 70), (0, 68.5), (8, 70), (7, 74), (-7, 74)], .1, .4, m)
    for s in (1, -1): G.applique(ob, poly, [(s*x, y) for x, y in [(.2, 38), (3, 56), (8.8, 72), (14, 66), (12, 61), (16, 59), (10, 47)]], .35, .4, m); G.applique(ob, poly, [(s*12, 10), (s*22, 14), (s*22.8, 9), (s*12.8, 5)], .1, .3, m)
    b = G.flat_mat('btn', (.1, .06, .03), .25); [G.applique(ob, poly, [(x+1.3*math.cos(t*.628), y+1.3*math.sin(t*.628)) for t in range(10)], .2, .4, b, step=.5) for y in (33, 19, 5) for x in (2.6, -6)]
def x_knit(G, ob, poly):
    m = G.flat_mat('rib', (.36, .41, .28), .95); G.applique(ob, poly, [(-9.5, 70), (-7.5, 63), (-3.5, 60), (0, 59.3), (3.5, 60), (7.5, 63), (9.5, 70), (7.2, 70.4), (5.6, 65), (2.7, 62.8), (0, 62.3), (-2.7, 62.8), (-5.6, 65), (-7.2, 70.4)], .15, .5, m)
def x_jeans(G, ob, poly):
    m = G.flat_mat('wb', (.10, .17, .28)); G.applique(ob, poly, [(-20, 95.8), (0, 95), (20, 95.8), (19.6, 99.6), (0, 98.8), (-19.6, 99.6)], .05, .25, m); G.applique(ob, poly, [(.9*math.cos(t*.628), 97+.9*math.sin(t*.628)) for t in range(10)], .3, .3, G.flat_mat('bt', (.6, .4, .2), .3, 1), step=.4)

_t, _tb = tee(); _w, _wb = tee(59, 25); _b, _bb = longsleeve(64.5, 26); _k, _kb = longsleeve(61, 27, 0, 9.5, 12); _s, _sb = longsleeve(63, 26.5, -7); _z, _zb = longsleeve(41, 27, -3, 8.5, 13); _z[1:2] = [('Q', 5, 52, 8.5, 70, 'o')]
_c, _cb = longsleeve(40, 28, 0, 8.5, 14); _c[1:2] = [('Q', 5, 50, 8.5, 70, 'o')]
for q in (_c, _cb): q[-2:] = [('L', 32, -38, 's'), ('Q', 16, -39.5, 0, -39.5, 'o')]
TOP = [(19, 47, .5), (14, 30, -.35), (12, 12, .25)]; LEG = [(5, 70, -.6), (14, 48, .2), (12, 12, -.15)]
GARMENTS = {
 'tee': dict(folds=TOP, front=_t, back=_tb, color=(.60, .27, .20), paint=paint_tee),
 'whitetee': dict(folds=TOP, front=_w, back=_wb, color=(.80, .80, .78), paint=paint_white, seed=9),
 'breton': dict(folds=TOP, front=_b, back=_bb, color=(.80, .77, .70), paint=paint_breton, seed=11),
 'shirt': dict(folds=TOP, front=_s, back=_sb, color=BLUE, paint=paint_shirt, extra=x_shirt, seed=3),
 'knit': dict(folds=TOP, front=_k, back=_kb, color=(.42, .47, .33), paint=paint_knit, extra=x_knit, seed=21, thick=.004, weave=160, wrinkle=.7),
 'blazer': dict(folds=TOP, front=_z, back=_zb, color=(.05, .06, .095), paint=paint_blazer, extra=x_blazer, seed=2, thick=.003, wrinkle=.5),
 'coat': dict(folds=TOP, front=_c, back=_cb, color=(.44, .28, .145), paint=paint_coat, extra=x_coat, seed=6, thick=.004, wrinkle=.45),
 'jeans': dict(folds=LEG, front=trousers(19.5, 23.5, 20, 17, 100, 71, 3), color=(.095, .16, .27), paint=paint_jeans, extra=x_jeans, seed=14, thick=.002, wrinkle=.8),
 'chino': dict(folds=LEG, front=trousers(19.5, 23.5, 18.5, 15.5, 99, 71, 3), color=(.56, .45, .31), paint=paint_chino, seed=15),
 'black': dict(folds=LEG, front=trousers(18.5, 23.5, 23, 22, 101, 71, 2), color=(.014, .014, .017), paint=paint_black, seed=16),
 'shorts': dict(folds=LEG, front=trousers(20, 26, 27, 28, 46, 19, 1.5), color=(.24, .32, .24), paint=paint_chino, seed=18) ,
 'skirt': dict(front=[(0, 67), ('Q', 9, 67, 17.5, 68, 'o'), ('Q', 23, 55, 27, 40, 's'), ('L', 39, 2, 's'), ('Q', 20, -3.5, 0, -3.5, 'o')], color=(.05, .16, .14), paint=paint_skirt, seed=19, wrinkle=1.7),
 'dress': dict(front=[(0, 88), ('Q', 8, 89, 9, 99.5, 'o'), ('L', 17, 97, 's'), ('Q', 14, 86, 22, 79, 'o'), ('Q', 19, 70, 17.5, 62, 's'), ('Q', 25, 45, 36, 2, 's'), ('Q', 18, -3, 0, -3, 'o')],
               back=[(0, 97), ('Q', 7, 97, 9, 99.5, 'o'), ('L', 17, 97, 's'), ('Q', 14, 86, 22, 79, 'o'), ('Q', 19, 70, 17.5, 62, 's'), ('Q', 25, 45, 36, 2, 's'), ('Q', 18, -3, 0, -3, 'o')], color=(.075, .10, .20), paint=paint_dress, seed=20, wrinkle=1.4),
 'cami': dict(front=[(0, 46), ('Q', 5, 46.5, 9, 50, 'o'), ('L', 9.4, 66, 'o'), ('L', 10.8, 66, 's'), ('L', 11, 50, 'o'), ('Q', 14, 41, 20, 38, 'o'), ('Q', 18.5, 22, 21.5, .5, 's'), ('Q', 11, -.8, 0, -.8, 'o')], step=.8, color=(.72, .55, .50), paint=paint_cami, seed=22, rough=.35, wrinkle=1.4),
 'scarf': dict(front=[(0, 85), ('L', 15, 85, 'o'), ('L', 15, -85, 's'), ('L', 0, -85, 'o')], color=(.72, .60, .38), paint=paint_scarf, seed=23, thick=.004),
}
P = lambda bg, light='soft', tilt=0, rot=0, **k: dict(bg=bg, light=light, tilt=tilt, rot=rot, **k)
PHOTOS = {
 'tee': [P('white', save_cut=True), P('floral', 'cool', 6, 4), P('wood', 'hard', 10, -7)],
 'whitetee': [P('white', 'soft'), P('wall', 'cool', hang=69), P('darkwood', 'hard', 8, 5)],
 'breton': [P('wood', save_cut=True), P('white', 'dim', 5, 8)],
 'shirt': [P('wall', save_cut=True, hang=69), P('stripes', 'cool', 6, -5)],
 'knit': [P('carpet', save_cut=True), P('floral', 'soft', 12, 6)],
 'blazer': [P('wall', save_cut=True, hang=69), P('darkwood', 'dim', 4, 3)],
 'coat': [P('wall', 'cool', save_cut=True, hang=70), P('wood', 'hard', 8, -4)],
 'jeans': [P('white', save_cut=True), P('blue', 'cool', 8, 6), P('tile', 'soft', 10, -5)],
 'chino': [P('tile', save_cut=True), P('wood', 'soft', 5, 7)],
 'black': [P('white', save_cut=True), P('darkwood', 'dim', 6, 4)],
 'shorts': [P('stripes', save_cut=True)],
 'skirt': [P('white', save_cut=True), P('floral', 'hard', 6, 9)],
 'dress': [P('wall', save_cut=True, hang=98), P('floral', 'soft', 6, -4)],
 'cami': [P('blue', save_cut=True), P('white', 'cool', 4, 6)],
 'scarf': [P('wood', save_cut=True)],
 'sneakers': [P('wood', 'soft', 25, save_cut=True), P('tile', 'hard', 0, 10), P('carpet', 'cool', 35, -8)],
 'boots': [P('tile', 'soft', 0, save_cut=True), P('darkwood', 'dim', 0, 6)],
 'loafers': [P('white', save_cut=True)],
 'bag': [P('wall', save_cut=True), P('floral', 'soft', 0, 5)],
 'hat': [P('white', save_cut=True)], 'beanie': [P('wood', save_cut=True)],
 'glasses': [P('white', save_cut=True)], 'necklace': [P('blue', save_cut=True), P('wood', 'hard', 0, 8)], 'belt': [P('white', save_cut=True)],
}
