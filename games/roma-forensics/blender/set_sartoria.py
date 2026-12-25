"""Case 2: the wardrobe department at night. Four corners of one building: the aisles, the jewel cabinet, the corridor window, the dressing table."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear import *
begin(); rng = np.random.default_rng(12)
wall = mat('wallgreen', '#8fa08a', '#73846f', 1.6, 6); wall2 = mat('wallcream', '#cbb992', '#ab9770', 1.8, 6); dado = mat('dado', '#3f5a54', '#2f4640', 3); floor = mat('boards', '#8a6440', '#5e412a', 5, kind='planks', size=(1.8, .16), mortar=.006, mortarc=(.12, .08, .05)); tiles = mat('tiles', '#c4b294', '#a08a6c', 5, kind='pave', size=(.3, .3), mortar=.006, mortarc=(.2, .16, .12), offset=0)
wood = WD(); lw = W(); velvet = mat('velvet', '#5c1626', '#3e0d18', 9); gold = BRASS(); night = mat('em_both_night', '#1c3a5e', kind='flat', emit=1.1)
def garment(x, y, col, h=1.15, w=.42, rz=0, flare=1.0, z=1.72, sleeve=True, trim=None):
    n = count(); m = mat('g' + col, col, None, 7, contrast=(.25, .7)); rows = []; ph = rng.uniform(0, 6)
    for t in np.linspace(0, 1, 6):
        a = w * (.42 + .1 * t) * (1 + (flare - 1) * t) if t > .05 else w * .16; b = .07 + .07 * t * flare; f = .16 * t
        rows.append([(a * math.cos(q) * (1 + f * .5 * math.sin(q * 6 + ph)), b * math.sin(q) * (1 + f * math.sin(q * 7 + ph)), -h * t) for q in np.linspace(0, 2 * math.pi, 15)])
    sheet(m, rows)
    if sleeve:
        for s in (-1, 1): rod(m, (s * w * .36, 0, -.06), (s * w * .52, .02, -.62), .048, 6)
    if trim: box(mat('t' + trim, trim, kind='flat'), (w * .1, .17, h * .7), (0, 0, -h * .5)); 
    rod(IRON(), (0, 0, 0), (0, 0, .09), .005, 4); group_from(n, (x, y, z), rz)
def rack(x, y0, y1, cols, h=1.15, z=1.8, **k):
    for y in (y0, y1): rod(IRON(), (x, y, 0), (x, y, z), .018); rod(IRON(), (x - .3, y, .02), (x + .3, y, .02), .018)
    rod(IRON(), (x, y0, z), (x, y1, z), .018)
    for i, c in enumerate(cols): garment(x + rng.uniform(-.03, .03), y0 + .13 + (y1 - y0 - .26) * i / max(1, len(cols) - 1), c, h * rng.uniform(.9, 1.06), rz=rng.uniform(-14, 14), z=z - .08, trim=None if i % 3 else '#c9a24a', **k)
# --- A: the aisles, looking up towards the jewel cabinet ---
dens(.6); sheet(floor, [[(x, y, 0) for x in (-2.7, 0, 2.7)] for y in (-6, -2, 2, 6)], d=.9)
box(wall, (.1, 12, 4), (-2.75, 0, 2), d=.45); box(wall, (.1, 12, 4), (2.75, 0, 2), d=.45); box(dado, (.03, 12, .12), (-2.69, 0, 1.1), d=.4); box(dado, (.03, 12, .12), (2.69, 0, 1.1), d=.4)
box(wall2, (5.6, .1, 4), (0, 6.02, 2), d=.7); box(wall2, (5.6, .1, 4), (0, -6.5, 2), d=.3); box(mat('ceil', '#5a5a50', '#44443c', 2), (5.6, 12.6, .08), (0, -.2, 4.0), d=.3)
for y in (-3.5, -.5, 2.5): beam(wood, (-2.7, y, 3.75), (2.7, y, 3.75), .14, .2, d=.4)
R1 = ['#7c2a3a', '#d8c9a4', '#2a5a62', '#b98a3a', '#e8e0cc', '#5a2a4a', '#3a5a34', '#c4562a', '#d9b9a4']; R2 = ['#2c3a5a', '#c9a24a', '#8a2a24', '#e4d8bc', '#3f6a6a', '#7a5a34', '#b4707a', '#23232a', '#dcd2b4']
dens(.9); rack(-1.3, -4.4, -1.6, R1, w=.44, flare=1.4); rack(-1.3, -1.2, 1.6, R2[::-1], w=.44, flare=1.5); rack(1.34, -4.4, -1.6, R2, w=.46, flare=1.2); rack(1.34, -1.2, 1.6, R1[::-1], w=.44, flare=1.5)
dens(.6)
for s in (-1, 1):   # hats and boxes on the shelf above
    for y in (-3, .2): box(lw, (.44, 2.9, .04), (s * 1.75, y, 2.25)); 
    for i in range(9): y = -4.2 + i * .7; k = i % 3; q = mat(f'hb{(i * 7) % 4}', ['#c98a8a', '#6a8a8a', '#d9c79a', '#8a5a3a'][(i * 7) % 4], kind='stripes', freq=5); (cyl(q, .19, .24, (s * 1.75, y, 2.4), seg=12) if k else lathe(q, [(.24, 0), (.22, .02), (.13, .03), (.12, .16), (0, .19)], (s * 1.75, y, 2.27), 12))
# dress forms in the aisle, lockers near the front
def bust(x, y, rz, m, skirt=None):
    n = count(); rod(wood, (0, 0, .1), (0, 0, .8), .02); lathe(wood, [(0, 0), (.2, .02), (.2, .05), (.03, .12)], (0, 0, 0), 12); lathe(m, [(.12, .82), (.17, .95), (.115, 1.12), (.16, 1.3), (.15, 1.4), (.06, 1.46), (.045, 1.52), (0, 1.55)], (0, 0, 0), 14); 
    if skirt: lathe(skirt, [(.12, 1.12), (.22, .95), (.34, .6), (.46, .18), (.44, .16)], (0, 0, 0), 18)
    group_from(n, (x, y, 0), rz)
bust(-.95, 3.2, 20, mat('form', '#c9b08a', '#a98c62', 8), mat('silk', '#d8dcd4', '#aab4b0', 5)); bust(1.0, 3.6, -15, velvet, velvet)
lk = mat('locker', '#5f7a7c', '#48605f', 6)
for i in range(3): box(lk, (.42, .45, 1.8), (.95 - i * .44, 4.95 + .0, .9) if False else (-2.42, 2.35 + i * .46, .9), (0, 0, 90)); box(BLACK(), (.01, .16, .02), (-2.19, 2.35 + i * .46, 1.55)); box(BRASS(), (.02, .03, .09), (-2.185, 2.5 + i * .46, .95), d=2)
# cutting table with pattern paper and the props counter
table((.62, -2.1, 0), (.9, .6, .8), 90, lw); box(PAPER(), (.34, .42, .008), (.62, -2.2, .805), (0, 0, 12), d=2.4); box(PAPER(), (.2, .27, .008), (.55, -1.82, .812), (0, 0, -16), d=3); rod(STEEL(), (.5, -1.98, .82), (.7, -1.94, .82), .008, d=2); lathe(RED(), [(0, 0), (.04, .01), (.045, .035), (0, .055)], (.8, -1.8, .805), 10, d=2)
# --- B: the jewel cabinet against the end wall ---
dens(1.3); box(wood, (2.3, .55, 1.02), (0, 5.65, .51)); 
for i in range(4):
    for j in range(3): o = .16 if (i, j) == (1, 0) else 0; box(lw, (.52, .03, .27), (-.84 + i * .56, 5.36 - o, .86 - j * .31)); lathe(gold, [(0, 0), (.016, .008), (.012, .02)], (-.84 + i * .56, 5.33 - o, .86 - j * .31), 8, (90, 0, 0), 2)
box(velvet, (.48, .16, .02), (-.28, 5.29, .92)); box(wood, (2.4, .62, .05), (0, 5.64, 1.045))
box(wood, (2.3, .4, .05), (0, 5.78, 2.35)); box(wood, (.06, .4, 1.3), (-1.12, 5.78, 1.7)); box(wood, (.06, .4, 1.3), (1.12, 5.78, 1.7)); box(velvet, (2.2, .02, 1.28), (0, 5.95, 1.7)); box(lw, (2.18, .34, .03), (0, 5.78, 1.72))
def crown(x, y, z, r=.1): lathe(gold, [(r, 0), (r * 1.05, .06), (r * .98, .06), (r * .95, 0)], (x, y, z), 16, d=2); [cyl(gold, .012, .06, (x + r * math.cos(a), y + r * math.sin(a), z + .085), r2=.001, seg=5, d=2) for a in np.linspace(0, 5.5, 8)]
crown(-.8, 5.78, 1.735); crown(-.45, 5.76, 1.735, .08); crown(.72, 5.8, 1.735, .11)
for x in (-.1, .3): lathe(velvet, [(.07, 0), (.075, .02), (.05, .08), (.03, .16), (.035, .24), (0, .27)], (x, 5.76, 1.735), 10)
bead = mat('pearls', '#eee8da', kind='flat'); [lathe(bead, [(0, 0), (.012, .012), (0, .024)], (-.1 + .05 * math.cos(a), 5.71 - .02 * math.sin(a), 1.88 - .05 * math.sin(a)), 6, d=2) for a in np.linspace(0, 3.1, 8)]
n = count(); box(mat('jbox', '#1f2f4a', '#14203a', 8), (.34, .24, .05), (0, 0, .025), d=2.4); box(mat('satin', '#e9e2d4', '#c9bfa8', 9), (.3, .2, .012), (0, 0, .054), d=2.4); box(mat('jbox', '#1f2f4a'), (.34, .03, .24), (0, .13, .16), (-18, 0, 0), d=2.4); box(mat('satin', '#e9e2d4'), (.3, .02, .2), (0, .113, .16), (-18, 0, 0), d=2.4); group_from(n, (.12, 5.5, 1.07), 6)   # the empty case
box(mat('leath', '#6a3a22', '#4a2616', 8), (.42, .13, .3), (.74, 5.5, 1.22), (0, 0, -8), d=1.8); rod(wood, (.68, 5.5, 1.39), (.82, 5.48, 1.39), .012, d=2); box(PAPER(), (.2, .012, .22), (.74, 5.425, 1.27), (6, 4, -8), d=2.6)
box(mat('reg', '#3a2a20', '#241812', 9), (.34, .26, .04), (-.62, 5.5, 1.09), (0, 0, 8), d=2.4); box(PAPER(), (.31, .23, .012), (-.62, 5.5, 1.115), (0, 0, 8), d=2.8); lumino((.42, 5.7, 1.735), 1.25)
# --- C: the corridor with the window, to the left ---
dens(.7); sheet(tiles, [[(x, y, 0) for x in (-7.2, -5.9, -4.6)] for y in (-6.4, -3, .8)], d=1.1); box(wall, (.1, 7.4, 3.4), (-7.25, -2.8, 1.7), d=.6); box(wall, (.1, 7.4, 3.4), (-4.55, -2.8, 1.7), d=.6); box(dado, (.03, 7.4, 1.1), (-7.19, -2.8, .55), d=.6); box(dado, (.03, 7.4, 1.1), (-4.61, -2.8, .55), d=.6); box(mat('ceil', '#5a5a50'), (2.8, 7.4, .08), (-5.9, -2.8, 3.4), d=.3); box(wall, (2.8, .1, 3.4), (-5.9, .9, 1.7), d=.3)
yb = -6.4; box(wall, (.75, .12, 3.4), (-6.9, yb, 1.7)); box(wall, (.75, .12, 3.4), (-4.9, yb, 1.7)); box(wall, (1.3, .12, .95), (-5.9, yb, .475)); box(wall, (1.3, .12, .75), (-5.9, yb, 3.03)); box(dado, (2.7, .03, .95), (-5.9, yb + .07, .475))
for x in (-6.5, -5.9, -5.3): box(wood, (.05, .08, 1.7), (x, yb + .02, 1.8), d=1.2)
for z in (.97, 1.8, 2.62): box(wood, (1.25, .08, .05), (-5.9, yb + .02, z), d=1.2)
box(wood, (1.45, .24, .04), (-5.9, yb + .12, .95), d=1.4); box(night, (3, .02, 3), (-5.9, yb - .8, 1.9), d=.3); pane_ = mat('em_both_pane', '#2a4a6a', kind='flat', emit=.8)
for x, z in ((-6.2, 1.38), (-6.2, 2.21), (-5.6, 2.21)): box(pane_, (.54, .01, .77), (x, yb, z), d=.8)
sug = mat('em_both_sugar', '#c9c48a', '#9aa07a', 6, emit=.25)
for a in range(7): t = a * .9; prism(sug, [(0, 0), (.09, .02), (.03, .14)], .012, (-5.6 + .24 * math.cos(t), yb, 1.4 + .33 * math.sin(t)), (0, math.degrees(-t) + 90, 0), d=2)   # teeth still in the frame
for i in range(26): x, y = -5.62 + rng.normal(0, .26), yb + .42 + abs(rng.normal(0, .3)); s = rng.uniform(.03, .1); prism(sug, [(0, 0), (s, s * .2), (s * .5, s)], .008, (x, y, .008), (90, 0, rng.uniform(0, 360)), d=2.4)
prism(sug, [(0, 0), (.2, .03), (.24, .13), (.06, .17)], .014, (-5.7, yb + .62, .012), (90, 0, 30), d=3)
# punch clock on the right wall as we look at the window, cupboard on the left with the hidden pane
cx, cy = -6.82, yb + .1; box(wood, (.36, .14, .56), (cx, cy, 1.55), d=1.6); cyl(mat('dial', '#ece4cc', kind='flat'), .13, .02, (cx, cy + .075, 1.66), (90, 0, 0), seg=20, d=2.4); rod(BLACK(), (cx, cy + .09, 1.66), (cx, cy + .09, 1.75), .006, d=2); rod(BLACK(), (cx, cy + .09, 1.66), (cx + .06, cy + .09, 1.63), .007, d=2); box(BLACK(), (.2, .02, .05), (cx, cy + .075, 1.42), d=2); box(PAPER(), (.12, .02, .2), (cx - .0, cy + .085, 1.35), d=2.4)
box(lw, (.5, 1.1, 2.1), (-4.88, -4.55, 1.05), d=.9); box(BLACK(), (.03, .3, 1.9), (-5.125, -4.95, 1.05)); box(lw, (.03, .62, 1.96), (-5.2, -4.45, 1.05), (0, 0, 7), d=1.1); rod(gold, (-5.24, -4.7, 1.0), (-5.27, -4.7, 1.0), .02, d=2)
box(mat('em_both_glass', '#7fa8b4', kind='flat', emit=.12), (.02, .5, .72), (-5.2, -5.32, .4), (0, 10, 0), d=1.5); box(mat('newsp', '#d6cfb8', '#8a8676', 26), (.03, .44, .4), (-5.225, -5.32, .3), (0, 10, 0), d=2)
rod(wood, (-5.12, -5.75, 0), (-5.0, -5.85, 1.5), .014); lathe(mat('thermos', '#a5342a', '#7a2018', 8), [(0, 0), (.045, 0), (.045, .2), (.035, .23), (.035, .28), (0, .29)], (-6.32, yb + .14, .97), 12, d=2); cyl(STEEL(), .034, .05, (-6.32, yb + .14, 1.23), d=2)
chair((-6.75, -3.4, 0), 100, dado)
# --- D: dressing table corner, to the right ---
dens(.8); sheet(floor, [[(x, y, 0) for x in (4.4, 5.8, 7.2)] for y in (-6, -3, .6)], d=.8); pap = mat('wallpaper', '#b9736a', '#c98a7a', kind='stripes', freq=2.2); box(pap, (2.9, .1, 3.3), (5.8, -5.6, 1.65)); box(pap, (.1, 6.4, 3.3), (4.36, -2.5, 1.65), d=.5); box(pap, (.1, 6.4, 3.3), (7.24, -2.5, 1.65), d=.5); box(mat('ceil', '#5a5a50'), (2.9, 6.6, .08), (5.8, -2.5, 3.3), d=.3); box(wall2, (2.9, .1, 3.3), (5.8, .7, 1.65), d=.3)
white = mat('vanity', '#e6dcc6', '#cbbf a4'.replace(' ', ''), 6); box(white, (1.7, .55, .05), (5.8, -5.28, .8), d=1.6, bottom=True); box(white, (.42, .5, .76), (5.16, -5.28, .38), d=1.2); box(white, (.42, .5, .76), (6.44, -5.28, .38), d=1.2)
for x in (5.16, 6.44):
    for z in (.22, .54): box(mat('vfront', '#d8ccb2', '#b9ab8c', 6), (.36, .02, .26), (x, -5.02, z), d=1.4); lathe(gold, [(0, 0), (.016, .008), (.012, .02)], (x, -5.0, z), 8, (-90, 0, 0), 2)
box(white, (1.24, .06, 1.02), (5.8, -5.5, 1.42), d=1.3); refl = mat('em_both_mirror', '#5a6a6c', '#34403f', 1.4, emit=.35); box(refl, (1.02, .02, .82), (5.8, -5.46, 1.42), d=1.2)
bulbs = mat('em_both_bulb', '#ffe2ae', kind='flat', emit=9)
for x, z in [(5.8 + sx * .57, 1.06 + i * .18) for sx in (-1, 1) for i in range(5)] + [(5.34 + i * .23, 1.88) for i in range(5)]: lathe(bulbs, [(0, .055), (.028, .04), (.03, .02), (.012, 0)], (x, -5.47, z), 8, (-90, 0, 0), 1)
box(mat('press', '#eee6d0', '#d8cdb0', 12), (.21, .29, .008), (6.22, -5.2, .832), (0, 0, -12), d=3); box(PAPER(), (.21, .29, .008), (6.27, -5.17, .84), (0, 0, 9), d=3)
lathe(mat('handm', '#c7cfd0', '#97a4a6', 5), [(0, .01), (.075, .012), (.085, .018), (.075, .024), (0, .024)], (5.72, -5.12, .825), 16, (0, 0, 0), 2.4); rod(gold, (5.76, -5.04, .84), (5.8, -4.94, .84), .011, d=2)
for x, c, hgt in ((5.32, '#c98a9a', .1), (5.42, '#7fa8a0', .15), (5.5, '#d9b46a', .08), (5.98, '#c4562a', .06)): lathe(mat('jar' + c, c, None, 12), [(0, 0), (.03, 0), (.034, hgt * .6), (.015, hgt * .8), (.018, hgt), (0, hgt)], (x, -5.36, .825), 10, d=2)
cyl(mat('pow', '#e9cfc0', kind='flat'), .05, .04, (5.4, -5.12, .845), d=2); chair((5.75, -4.35, 0), 175, velvet); garment(6.95, -3.9, '#e4e0d4', 1.35, .5, 88, 1.6); garment(6.95, -3.5, '#0f5a5e', 1.3, .46, 92, 1.5); rod(IRON(), (6.95, -4.1, 1.75), (6.95, -3.2, 1.75), .014)
for i, c in enumerate(('#a5402c', '#0f5a5e', '#c98a24')): box(mat('bill' + c, c, None, 5), (.5, .015, .72), (4.42, -4.6 + i * .8, 1.75), (0, 0, 90), d=.9); box(PAPER(), (.44, .016, .12), (4.43, -4.6 + i * .8, 1.5), (0, 0, 90), d=.9)
# --- light ---
def pend(mode, x, y, z, p, c):
    rod(BLACK(), (x, y, z), (x, y, z + .8), .006, 4); lathe(mat('shade', '#2f5a4a', '#1f4034', 9), [(.03, .12), (.06, .11), (.2, 0), (.19, 0)], (x, y, z - .02), 14); lathe(mat(f'em_{mode}_b{c}', c, kind='flat', emit=12), [(0, -.03), (.03, 0), (.03, .03), (0, .06)], (x, y, z), 8); lamp(mode, 'SPOT', (x, y, z - .05), p, c, (x, y, 0), .08, 150, .5)
for y in (-3.6, 0): pend('scena', 0, y, 2.55, 240, '#ffca8a')
pend('scena', 0, 4.4, 2.6, 150, '#ffd9a0'); lamp('scena', 'AREA', (0, 5.2, 2.32), 26, '#ffdcae', (0, 5.7, 1.2), .8); lamp('scena', 'AREA', (-5.9, yb + .3, 2.3), 75, '#7fb0ea', (-5.8, -3.6, .4), 1.1); pend('scena', -5.9, -3.4, 2.75, 150, '#ffc888')
lamp('scena', 'AREA', (5.8, -5.2, 1.5), 60, '#ffdca4', (5.8, -3.2, 1.2), 1.0); lamp('scena', 'POINT', (5.8, -4.9, 1.75), 26, '#ffe0b0', size=.2)
lamp('scena', 'AREA', (0, -5.6, 3.2), 90, '#ffd2a0', (0, 1, 1), 1.5); lamp('scena', 'AREA', (0, 1.5, 3.4), 60, '#ffd2a0', (0, 1.5, 0), 1.5); world('scena', '#4a5a78', .5); world('servizio', '#a9b4ae', .6)
for x, y, p in ((0, -3.6, 170), (0, 1, 170), (0, 4.2, 120), (-5.9, -4.6, 120), (-5.9, -1.6, 100), (5.8, -4.0, 110), (5.8, -1.4, 90)): lamp('servizio', 'AREA', (x, y, 3.2), p, '#eef4ea', (x, y, 0), 1.3)
shot(1, (0, -5.7, 1.62), (0, 1.5, 1.3), 60); shot(2, (0, 3.0, 1.62), (0, 5.8, 1.3), 58); shot(3, (-5.9, -2.6, 1.6), (-5.9, -6.4, 1.05), 58); shot(4, (5.8, -2.9, 1.55), (5.8, -5.5, 1.1), 56)
spot('iole', (-.55, -.9, 0), (0, -5.7, 0)); spot('dino', (.6, .6, 0), (0, -5.7, 0)); spot('fiore', (-.35, 2.0, 0), (0, -5, 0)); spot('quaranta', (.5, -.95, 0), (0, -5.7, 0)); spot('monti', (-6.55, -5.1, 0), (-5.9, -2.6, 0)); spot('santoro', (-1.35, 4.75, 0), (0, 3, 0)); spot('vera', (6.55, -4.55, 0), (5.8, -2.8, 0)); spot('primo', (-5.35, -1.1, 0), (-5.9, -3, 0))
poi('shard', (-5.7, yb + .66, .05)); poi('pane', (-5.24, -5.32, .55)); poi('clock', (cx, cy + .1, 1.45)); poi('thermos', (-6.32, yb + .14, 1.12)); poi('slip', (.55, -1.82, .83)); poi('patterns', (.62, -2.25, .82)); poi('locker', (-2.17, 2.82, 1.1)); poi('case', (.12, 5.46, 1.16)); poi('register', (-.62, 5.5, 1.13)); poi('policy', (.74, 5.42, 1.28)); poi('lumino', (.42, 5.68, 1.82)); poi('mirror', (5.72, -5.1, .85)); poi('press', (6.24, -5.18, .85))
finish('sartoria', 2048, {'scena': .75, 'servizio': .1})
