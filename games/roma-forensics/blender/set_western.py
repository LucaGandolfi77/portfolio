"""Case 3: Santa Rosa, a cardboard West built in a quarry outside Rome, at night. The saloon has a real inside, and that matters."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear import *
begin(); rng = np.random.default_rng(31)
dirt = mat('dust', '#a8794a', '#7d5632', 1.5, 7); bw = lambda n, a, b, f=.18: mat(n, a, b, 6, kind='planks', size=(2.4, f), mortar=.008, mortarc=(.06, .05, .04)); grey = bw('plgrey', '#8f8168', '#5f5442'); ochre = bw('plochre', '#b98644', '#875c2c'); red = bw('plred', '#9a4a34', '#6a2e20'); teal = bw('plteal', '#5f7f78', '#3e5752'); cream = bw('plcream', '#d6c49a', '#ab9566')
wood = W(); dark = WD(); rock = mat('rock', '#a07a52', '#5e4330', .9, 8, bump=.4); cream2 = mat('sign', '#e4d3a4', '#c0a878', 5); black = BLACK(); gold = BRASS()
VB = lambda m, s, l, r=(0, 0, 0), **k: box(m, (s[0], s[1], s[2]), l, (90 + r[0], r[1], r[2]), **k)   # planks run upright
# --- ground and quarry ---
dens(.7); sheet(dirt, [[(x, y, .03 * math.sin(x * 1.7 + y) * (abs(x) > 1.4)) for x in (-9, -4, -2, 0, 2, 4, 9)] for y in np.linspace(-12, 13, 11)], d=.75)
for s in (-1, 1): sheet(mat('rut', '#8a6038', '#6a4626', 3), [[(s * .55 + dx + .06 * math.sin(y), y, .012) for dx in (-.09, .09)] for y in np.linspace(-9, 3, 12)], d=.6)
dens(.3)
for k in range(15):
    a = math.radians(-12 + k * 14.6); r = 15 + rng.uniform(-1, 1); p = (r * math.cos(a), 3 + r * .9 * math.sin(a)); hh = 5.5 + rng.uniform(-1, 2.4); o = lathe(rock, [(3.6, -.2), (3.3, hh * .3), (2.9, hh * .34), (2.7, hh * .72), (2.2, hh * .78), (1.9, hh), (0, hh + .1)], (p[0], p[1], 0), 9, (0, 0, k * 37))
# --- false fronts along the street ---
def front(x, y, rz, w, h, m, sign, doorx=0, wins=(), porch=True, sc=cream2):
    n = count(); dens(.75); VB(m, (w, h, .1), (0, 0, h / 2)); box(m, (w * .8, .1, .7), (0, 0, h + .3)); box(cream2, (w * .84, .16, .09), (0, -.02, h + .68)); box(sc, (w * .62, .05, .42), (0, -.09, h - .1), d=1.2); 
    for i in range(sign): box(dark, (.09 + .05 * (i % 2), .02, .2), (-(sign - 1) * .105 + i * .21, -.12, h - .1), (0, (i % 3 - 1) * 9, 0), d=1.2)
    box(black, (.9, .03, 2.0), (doorx, -.06, 1.12)); box(cream2, (1.04, .05, .08), (doorx, -.08, 2.14)); [box(cream2, (.07, .05, 2.05), (doorx + s * .48, -.08, 1.12)) for s in (-1, 1)]
    for wx, wz, lit in wins: box(mat('em_scena_win', '#ffb45a', kind='flat', emit=2.2) if lit else black, (.62, .03, .82), (wx, -.06, wz)); box(cream2, (.03, .05, .82), (wx, -.08, wz)); box(cream2, (.62, .05, .03), (wx, -.08, wz)); box(cream2, (.74, .07, .06), (wx, -.08, wz - .44)); box(cream2, (.74, .07, .06), (wx, -.08, wz + .44))
    if porch:
        box(grey, (w, 1.1, .12), (0, -.6, .1), d=.9); box(grey, (w + .2, 1.3, .07), (0, -.66, 2.62), (7, 0, 0))
        for s in (-1, 0, 1): 
            if s or w > 3: box(dark, (.09, .09, 2.5), (s * (w / 2 - .1), -1.08, 1.32))
    for s in (-1, 1): beam(wood, (s * w * .4, .1, h * .8), (s * w * .4, 1.7, 0), .08, d=.4); 
    group_from(n, (x, y, 0), rz)
front(-3.5, -3.6, 62, 3.2, 3.5, ochre, 5, .3, ((-.95, 1.4, 1),)); front(3.5, -3.4, -62, 3.2, 3.9, teal, 4, -.4, ((.9, 1.4, 0),)); front(-3.9, 1.0, 66, 3.4, 4.2, red, 6, -.5, ((.9, 1.4, 0), (.9, 3.2, 1))); front(3.9, 1.2, -66, 3.4, 3.4, cream, 7, .5, ((-.9, 1.4, 1),))
# --- the saloon at the end: front wall with a real window and swing doors, a room behind it ---
y0 = 4.4; dens(1); VB(red, (1.15, 3.1, .12), (-2.02, y0, 1.55)); VB(red, (.42, 3.1, .12), (.62, y0, 1.55)); VB(red, (.52, 3.1, .12), (2.34, y0, 1.55)); VB(red, (1.32, .9, .12), (1.45, y0, .45)); VB(red, (1.32, .85, .12), (1.45, y0, 2.68)); VB(red, (1.9, .85, .12), (-.5, y0, 2.68)); VB(red, (5.2, 1.7, .12), (0, y0, 3.9)); box(cream2, (5.4, .2, .12), (0, y0 - .03, 4.8)); box(cream2, (5.4, .16, .1), (0, y0 - .03, 3.1))
box(mat('salsign', '#1f3f3c', '#16302e', 5), (3.6, .06, .8), (0, y0 - .11, 3.88), d=1.1)
import bpy as _b
def text(s, size, loc, m, rot=(90, 0, 0), d=1.2):
    c = _b.data.curves.new('t', 'FONT'); c.body = s; c.size = size; c.align_x = 'CENTER'; c.align_y = 'CENTER'; c.extrude = .012; c.resolution_u = 3; o = _b.data.objects.new('t', c); _b.context.scene.collection.objects.link(o); _b.context.view_layer.update(); me = _b.data.meshes.new_from_object(o.evaluated_get(_b.context.evaluated_depsgraph_get())); _b.data.objects.remove(o); q = _b.data.objects.new('txt', me); _b.context.scene.collection.objects.link(q); me.materials.clear(); me.materials.append(m); q.location = loc; q.rotation_euler = tuple(math.radians(a) for a in rot); q['dens'] = d; q['static'] = 1; return q
text('SALOON', .62, (0, y0 - .155, 3.86), mat('letters', '#f0c860', '#c79a3a', 6)); text('SANTA ROSA', .26, (0, y0 - .1, 4.42), mat('letters2', '#efe0b8', kind='flat'))
box(grey, (5.4, 1.5, .14), (0, y0 - .8, .1), d=1.2); box(grey, (5.6, 1.7, .07), (0, y0 - .85, 2.95), (6, 0, 0), d=.8)
for x in (-2.55, -1.55, .55, 2.55): box(dark, (.1, .1, 2.75), (x, y0 - 1.5, 1.5), d=.8)
for a, b in ((-2.55, -1.55), (.55, 2.55)): box(dark, (b - a, .06, .06), ((a + b) / 2, y0 - 1.5, .95)); box(dark, (b - a, .05, .05), ((a + b) / 2, y0 - 1.5, .55))
for s in (-1, 1): box(dark, (.6, .05, .95), (-.5 + s * .44, y0 - .02 - (s > 0) * .1, 1.25), (0, 0, s * (6 if s < 0 else -22)), d=1.2); [box(wood, (.5, .07, .04), (-.5 + s * .44, y0 - .02 - (s > 0) * .1, .95 + k * .15), (0, 0, s * (6 if s < 0 else -22)), d=1.2) for k in range(5)]
box(cream2, (1.36, .16, .08), (1.45, y0, .92), d=1.8); box(cream2, (1.36, .16, .08), (1.45, y0, 2.24), d=1.4); [box(cream2, (.07, .16, 1.3), (x, y0, 1.58), d=1.6) for x in (.8, 1.45, 2.1)]; box(cream2, (1.3, .1, .05), (1.45, y0, 1.58), d=1.6)
gl = mat('em_both_wglass', '#5f8c98', '#4a7480', 3, emit=.22)
for x in (1.125, 1.775):
    for z in (1.255, 1.9): box(gl, (.58, .012, .6), (x, y0, z), d=1.8)
wax = mat('wax', '#f0ede2', '#cfc9ba', 14); cyl(black, .017, .006, (1.76, y0 - .012, 1.93), (90, 0, 0), d=4)
for a in range(9): t = a * .7; L = .06 + .05 * ((a * 5) % 3); rod(wax, (1.76 + .02 * math.cos(t), y0 - .012, 1.93 + .02 * math.sin(t)), (1.76 + L * math.cos(t), y0 - .012, 1.93 + L * math.sin(t)), .0035, 4, 4)
lathe(wax, [(.018, .004), (.03, .009), (.042, .002)], (1.76, y0 - .008, 1.93), 12, (90, 0, 0), 4); lumino((1.18, y0 - .1, .96), 1.25); sheet(mat('rag2', '#ece4cc', '#cfc4a4', 12), [[(1.62 + .2 * u, y0 - .13 + .05 * v, .985 + .02 * math.sin(u * 9 + v * 5)) for u in np.linspace(0, 1, 6)] for v in np.linspace(0, 1, 4)], d=2)
# interior
dens(.9); fl = bw('salfloor', '#7d5a3a', '#523821', .2); box(fl, (5.2, 4.8, .05), (0, y0 + 2.45, .14), d=1.1); VB(cream, (.08, 3.0, 4.8), (-2.62, y0 + 2.45, 1.6)); VB(cream, (.08, 3.0, 4.8), (2.62, y0 + 2.45, 1.6)); 
VB(cream, (1.1, 2.8, .02), (-2.05, y0 + .08, 1.55)); VB(cream, (.44, 2.8, .02), (.62, y0 + .08, 1.55)); VB(cream, (.5, 2.8, .02), (2.35, y0 + .08, 1.55)); VB(cream, (1.3, .74, .02), (1.45, y0 + .08, .52)); VB(cream, (1.3, .7, .02), (1.45, y0 + .08, 2.62)); VB(cream, (1.9, .7, .02), (-.5, y0 + .08, 2.62))
for y in (y0 + 1.2, y0 + 3.2): beam(dark, (-2.6, y, 2.95), (2.6, y, 2.95), .13, d=.4)
box(dark, (.55, 3.0, 1.0), (2.2, y0 + 2.4, .66), d=1.1); box(wood, (.7, 3.15, .06), (2.18, y0 + 2.4, 1.19), d=1.5); rod(gold, (1.86, y0 + 1.0, .42), (1.86, y0 + 3.8, .42), .022)
for i, (yy, c) in enumerate(((1.1, '#5a7a3a'), (1.3, '#8a5a22'), (1.62, '#8a5a22'), (2.9, '#3a5a5a'), (3.1, '#7a2f22'))): lathe(mat('bt' + c, c, None, 10), [(0, 0), (.04, 0), (.042, .17), (.016, .22), (.016, .29), (0, .29)], (2.25, y0 + yy, 1.22), 10, d=1.8)
cyl(mat('gl', '#b98a4a', kind='flat'), .03, .07, (2.05, y0 + 1.45, 1.255), d=2)
def rtable(x, y, m=wood): lathe(m, [(0, .0), (.28, .02), (.28, .05), (.05, .1), (.05, .68), (.5, .7), (.52, .74), (0, .75)], (x, y, .16), 18, d=1.1)
rtable(-.95, y0 + 1.75); 
for a in (150, 215): 
    n = count(); box(dark, (.38, .38, .04), (0, 0, .46)); [rod(dark, (sx * .16, sy * .16, 0), (sx * .16, sy * .16, .46), .016) for sx in (-1, 1) for sy in (-1, 1)]; [rod(dark, (sx * .16, .17, .46), (sx * .16, .22, .92), .014) for sx in (-1, 1)]; box(dark, (.36, .02, .1), (0, .215, .85)); group_from(n, (-.95 + .75 * math.cos(math.radians(a)), y0 + 1.75 + .75 * math.sin(math.radians(a)), .16), a - 90)
for i in range(5): box(mat('card', '#efe6d0', kind='flat'), (.06, .09, .002), (-1.0 + i * .07, y0 + 1.62 + (i % 2) * .08, .915), (0, 0, i * 31), d=2.4)
# stove with the torn letter, shell on the floor, lighter on the sill inside, chalk marks
lathe(IRON(), [(0, .0), (.22, .02), (.25, .2), (.24, .62), (.18, .68), (.07, .7), (.07, 2.7), (.05, 2.7)], (.56, y0 + .5, .16), 14, d=1.1); box(black, (.2, .02, .16), (.56, y0 + .745, .46), d=1.6); 
for i in range(6): box(PAPER(), (.07, .09, .003), (.5 + .13 * math.cos(i * 2.2), y0 + 1.0 + .1 * math.sin(i * 1.7), .172), (0, 0, i * 53), d=3)
rod(gold, (-.1, y0 + 1.7, .18), (-.04, y0 + 1.73, .18), .014, 8, 4); chalk = mat('chalk2', '#8fb0c0', kind='flat')
for t in (0, 1): box(chalk, (.09, .24, .003), (1.2 + t * .3, y0 + .72, .168), (0, 0, 10 - t * 20), d=2)
box(STEEL(), (.035, .014, .055), (.98, y0 + .115, .99), d=3.4)
# --- C: armourer's table and the sound wagon, in a yard to the left ---
dens(.9); VB(grey, (4.2, 2.7, .08), (-8.2, .1, 1.35), d=.6); VB(grey, (.08, 2.7, 6), (-10.3, -2.9, 1.35), d=.4); VB(ochre, (.08, 2.9, 6), (-6.1, -2.9, 1.45), d=.4); sheet(dirt, [[(x, y, .02) for x in (-10.3, -8.2, -6.1)] for y in (-9, -5, -2, .1)], d=.8)
table((-8.2, -1.9, 0), (1.75, .75, .84), 0, wood); felt = mat('felt2', '#2f4f3f', '#263f33', 9); box(felt, (.98, .56, .008), (-8.42, -1.92, .845), d=2)
def gun(x, y, rz, z=.86):
    n = count(); rod(STEEL(), (0, 0, .015), (.19, 0, .015), .011, 8, 3); cyl(STEEL(), .024, .05, (-.005, 0, .016), (0, 90, 0), d=3, seg=10); box(STEEL(), (.09, .016, .03), (-.02, 0, .014), d=3); prism(dark, [(-.06, -.01), (-.03, .012), (-.09, .08), (-.125, .06)], .022, (0, 0, .015), (90, 0, 0), 3); group_from(n, (x, y, z), rz)
for i in range(4): gun(-8.72 + i * .19, -1.88, 90, .853); box(PAPER(), (.05, .035, .003), (-8.72 + i * .19, -2.13, .851), d=3)
box(wood, (.2, .14, .035), (-7.99, -1.86, .86), d=2.4); [cyl(gold, .008, .014, (-8.065 + (i % 5) * .036, -1.9 + (i // 5) * .04, .884), d=4, seg=6) for i in range(9)]
box(mat('regw', '#5a2a22', '#3e1a15', 9), (.22, .3, .03), (-7.62, -1.95, .855), (0, 0, -8), d=2.4); box(PAPER(), (.2, .27, .008), (-7.62, -1.95, .874), (0, 0, -8), d=3); box(PAPER(), (.21, .28, .006), (-7.72, -1.68, .845), (0, 0, 14), d=2.4)
wx, wy = -8.55, -.75; box(teal, (1.5, .8, .08), (wx, wy, .72), d=1); [lathe(dark, [(.34, -.03), (.38, -.03), (.38, .03), (.34, .03), (.34, -.03)], (wx + sx * .5, wy + sy * .46, .4), 16, (90, 0, 0), .8) for sx in (-1, 1) for sy in (-1, 1)]
for sx in (-1, 1): [rod(dark, (wx + sx * .5 - .35 * math.cos(a), wy - .46, .4 - .35 * math.sin(a)), (wx + sx * .5 + .35 * math.cos(a), wy - .46, .4 + .35 * math.sin(a)), .014) for a in (.2, 1.25, 2.3)]
g = mat('rec', '#5a666a', '#465054', 12); box(g, (.62, .34, .42), (wx - .1, wy - .1, .98), d=1.6); [cyl(mat('reelp', '#8a4a2a', '#6a3420', 14), .13, .015, (wx - .1 + s * .15, wy - .28, 1.05), (90, 0, 0), d=2.4, seg=20) for s in (-1, 1)]; [cyl(STEEL(), .04, .02, (wx - .1 + s * .15, wy - .285, 1.05), (90, 0, 0), d=2.4, seg=10) for s in (-1, 1)]; [cyl(black, .014, .02, (wx - .3 + i * .1, wy - .28, .85), (90, 0, 0), d=2) for i in range(5)]
rod(STEEL(), (wx + .55, wy, .76), (wx + .55, wy, 2.1), .012); rod(STEEL(), (wx + .55, wy, 2.1), (wx - .1, wy - .7, 2.25), .01); cyl(black, .028, .16, (wx - .14, wy - .74, 2.25), (90, 0, 40)); cable(black, [(wx - .3, wy, .8), (wx - .8, wy - .5, .05), (-8.9, -3.4, .03), (-7.6, -4.6, .03)])
box(dark, (.5, .06, .08), (-6.95, .04, 1.72), d=1.4); lea = mat('leather', '#5a3420', '#3e2214', 9)
for x, s in ((-7.13, 1), (-6.78, -1)): sheet(lea, [[(x + .13 * math.sin(a), -.02 - .012 * w, 1.66 - .3 * (1 - math.cos(a)) / 2 - .055 * w) for a in np.linspace(-3.0, 3.0, 13)] for w in (0, 1)], d=2); prism(lea, [(-.03, 0), (.04, 0), (.028, -.2), (-.015, -.21)], .03, (x + s * .1, -.05, 1.44), d=2.4)
for x in (-7.13, -6.78): box(PAPER(), (.09, .006, .05), (x, -.03, 1.77), d=3)
# --- film crew in the foreground of the street, megaphone where the director stood ---
dens(.8); camera((-1.35, -6.2, 0), 190); arc((1.75, -5.6, 0), 160, 6, 2.5, 'scena'); chair((1.02, -4.3, 0), 205, lea); n = count(); lathe(mat('mega', '#e4d6a8', '#c0a870', 8), [(.03, 0), (.045, .04), (.13, .4), (.135, .4), (.05, .03), (.03, 0)], (0, 0, 0), 16, d=2); group_from(n, (.12, -3.75, .14)); list(bpy.context.scene.objects)[-1].rotation_euler = (math.radians(82), 0, math.radians(30))
chalk3 = mat('chalk3', '#e8e2d0', kind='flat'); [box(chalk3, (.34, .05, .004), (.1, -3.3, .02), (0, 0, a)) for a in (45, -45)]
for k in range(3): r = .2 + .03 * k; pts = [(-.9 + r * math.cos(t) * math.cos(k * 1.1) + .0, -1.2 + r * math.sin(t), .24 + r * math.cos(t) * math.sin(k * 1.1)) for t in np.linspace(0, 6.28, 14)]; cable(mat('weed', '#a8864a', '#7a5e30', 9), pts, .012, .8)
lathe(dark, [(0, .02), (.24, .02), (.3, .3), (.24, .62), (.2, .62), (.24, .3)], (-2.15, y0 - 1.05, .16), 14); rod(dark, (1.9, -1.3, 0), (1.9, -1.3, 1.0), .05); rod(dark, (2.9, -.2, 0), (2.9, -.2, 1.0), .05); rod(dark, (1.75, -1.45, .95), (3.05, -.05, .95), .035)
crate((-.4, -6.9, 0), rz=10); cable(black, [(1.75, -5.6, .02), (1.0, -6.6, .02), (-.4, -7.6, .02), (-2, -8.6, .02)])
sky('#0c1730', '#24406a', '#5a6f8a', sun=(.5, .6, .55), glow='#cfdcf0')
# --- light: moon and arcs; lanterns; the working light is flat and cold ---
def lantern(p, mode='scena', e=34): lathe(IRON(), [(0, -.02), (.05, -.02), (.05, .0), (.02, .01)], p, 8); lathe(mat(f'em_{mode}_lant', '#ffb04a', kind='flat', emit=9), [(.03, .0), (.045, .05), (.03, .12), (0, .13)], p, 8); lathe(IRON(), [(.05, .13), (.03, .17), (0, .18)], p, 8); lamp(mode, 'POINT', (p[0], p[1] - .12, p[2] + .06), e, '#ffa850', size=.06)
lantern((-1.55, y0 - 1.62, 2.1), e=50); lantern((.55, y0 - 1.62, 2.1), e=50); lantern((-2.6, -2.1, 2.1), e=40); lantern((2.75, 2.2, 2.05), e=40); lantern((-1.2, y0 + 1.75, .92), e=26); lathe(mat('bt#8a5a22', '#8a5a22'), [(0, 0), (.04, 0), (.042, .17), (.016, .22), (.016, .29), (0, .29)], (-.72, y0 + 1.72, .91), 10, d=1.8); lantern((2.3, y0 + 2.2, 1.24), e=30); lantern((-7.35, -1.72, .86), e=34)
lamp('scena', 'SUN', (7, 5, 9), .75, '#8fb0f0', (0, 0, 0), .03); lamp('scena', 'SPOT', (1.75, -5.5, 2.6), 620, '#ffdca6', (.2, 3.4, 1.0), .15, 62); lamp('scena', 'SPOT', (-5.5, -7.5, 5.5), 700, '#a8c4ff', (.5, 1, 1), .4, 60); lamp('scena', 'POINT', (0, y0 + 2.2, 2.6), 60, '#ffb060', size=.2); lamp('scena', 'SPOT', (-8.2, -5.5, 3.6), 180, '#a8c4ff', (-8.2, -1.6, .8), .3, 70); lamp('scena', 'SPOT', (1.4, 1.6, 2.7), 60, '#ffd090', (1.45, 4.4, 1.5), .15, 60)
lamp('scena', 'SPOT', (-1.5, -7.5, 4), 260, '#ffd9a4', (.3, -3.4, 0), .2, 40); world('scena', '#27406e', .65); world('servizio', '#8f9cb0', .8); lamp('servizio', 'AREA', (0, -6, 7), 900, '#f0f4ff', (0, 2, 0), 4); lamp('servizio', 'AREA', (0, y0 + 2.6, 3.4), 120, '#fff4e2', (0, y0 + 2.2, 0), 2); lamp('servizio', 'AREA', (-8.2, -4.4, 3.8), 170, '#f0f4ff', (-8.2, -1.4, .8), 1.5); lamp('servizio', 'AREA', (1.45, 2.2, 2.6), 40, '#ffffff', (1.45, 4.4, 1.6), .6)
shot(1, (0, -8.4, 1.65), (.05, 3.4, 2.15), 58); shot(2, (.12, y0 + 4.7, 1.72), (.1, y0 + .3, 1.02), 62); shot(3, (1.45, y0 - 1.75, 1.55), (1.45, y0, 1.5), 58); shot(4, (-8.15, -4.75, 1.62), (-8.05, -1.2, 1.05), 58)
spot('harlan', (.95, 1.9, 0), (0, -8, 0)); spot('remo', (-1.0, .4, 0), (0, -8, 0)); spot('santina', (-7.35, -1.05, 0), (-8.1, -4.7, 0)); spot('livio', (-9.25, -1.35, 0), (-8.2, -4.7, 0)); spot('quaranta', (-.55, -2.6, 0), (0, -8, 0)); spot('primo', (-1.75, y0 + 1.3, .16), (.3, y0 + 4.7, 0)); spot('fiore', (1.55, y0 + 2.5, .16), (.35, y0 + 4.7, 0))
poi('mega', (.14, -3.9, .22)); poi('weed', (-.9, -1.2, .35)); poi('shell', (-.07, y0 + 1.715, .2)); poi('lighter', (.98, y0 + .13, 1.03)); poi('torn', (.5, y0 + 1.0, .22)); poi('whisky', (-.72, y0 + 1.74, 1.08)); poi('pane', (1.76, y0 - .03, 1.93)); poi('lumino', (1.18, y0 - .12, 1.05)); poi('tape', (wx - .1, wy - .3, 1.07)); poi('guns', (-7.62, -1.95, .89)); poi('scriptp', (-7.72, -1.66, .86)); poi('belts', (-6.95, -.05, 1.5))
finish('western', 2048, {'scena': 1.05, 'servizio': .05})
