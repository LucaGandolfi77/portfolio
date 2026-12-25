"""Case 1: the plaster Roman forum on the backlot, late afternoon, with everything the camera must not see behind it."""
import os, sys; sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gear import *
begin()
plaster = mat('plaster', '#e2cfa8', '#c2a67a', 3.2, 6, contrast=(.3, .62), bump=.15); stone = mat('stone', '#cdb892', '#a3895f', 4, 6, contrast=(.3, .7), bump=.2)
pave = mat('pave', '#b8a585', '#94805f', 5, kind='pave', size=(.9, .6), mortar=.02, mortarc=(.3, .24, .17)); ochre = mat('ochre', '#c4793a', '#9a5626', 2.4, 6); redw = mat('pompeii', '#9c3a24', '#74261a', 2.4, 6); dirt = mat('dirt', '#a88a60', '#80663f', 1.6, 6)
tile = mat('tile', '#b0623a', '#83431f', 5, kind='stripes', freq=5); ply = mat('ply', '#c89a62', '#a87a45', 5, stretch=(1, 1, .2)); raw = W(); dark = WD()
# ground: painted slabs on the square, plain dirt outside the frame
dens(.55); sheet(dirt, [[(x, y, -.02) for x in (-16, -5, 0, 5, 16)] for y in (-15, -8, 0, 8, 16)], d=.28); box(pave, (9.6, 8.2, .06), (0, -.4, 0), d=.75)
# temple: five steps, four columns, pediment. A flat front, 60 cm deep
dens(1)
for i in range(5): box(stone, (6.4 - i * .28, 2.0 - i * .3, .17), (0, 3.4 + i * .15, .085 + i * .17), d=.9)
box(plaster, (5.0, .2, 3.4), (0, 4.6, 2.55)); box(BLACK(), (1.3, .05, 2.4), (0, 4.49, 2.05)); 
for s in (-1, 1): box(redw, (1.35, .06, 2.3), (s * 1.6, 4.49, 2.1)); box(plaster, (.14, .1, 2.6), (s * .74, 4.47, 2.1))
box(plaster, (1.7, .12, .2), (0, 4.46, 3.4))
colp = [(.0, .0), (.25, .0), (.25, .06), (.21, .1), (.2, .16), (.185, 1.2), (.16, 2.75), (.19, 2.82), (.25, 2.9), (.25, 2.98), (0, 2.98)]
for x in (-2.1, -.95, .95, 2.1): lathe(plaster, colp, (x, 3.95, .85), 16, d=1.1)
box(plaster, (5.3, 1.1, .3), (0, 4.15, 3.98)); box(stone, (5.5, 1.2, .1), (0, 4.12, 4.18)); prism(plaster, [(-2.75, 0), (2.75, 0), (0, 1.15)], .5, (0, 4.2, 4.22)); prism(ochre, [(-2.1, .1), (2.1, .1), (0, .95)], .06, (0, 3.93, 4.22))
# left: arch and house front; right: taller house front with awning
prism(ochre, [(-1.7, 0), (-.62, 0), (-.62, 1.9)] + [(-.62 * math.cos(math.radians(a)), 1.9 + .62 * math.sin(math.radians(a))) for a in range(15, 180, 15)] + [(.62, 1.9), (.62, 0), (1.7, 0), (1.7, 3.4), (-1.7, 3.4)], .3, (-4.6, 2.1, 0), (0, 0, 52)); box(tile, (3.6, .8, .08), (-4.55, 2.05, 3.5), (12, 0, 52))
box(redw, (2.6, .16, 4.2), (-5.6, -1.2, 2.1), (0, 0, 84)); box(tile, (2.9, .8, .08), (-5.6, -1.2, 4.26), (12, 0, 84))
for y, z in ((-1.9, 2.9), (-.6, 2.9)): box(BLACK(), (.03, .5, .8), (-5.5, y, z))
box(ochre, (3.4, .16, 4.4), (4.9, 1.6, 2.2), (0, 0, -62)); box(tile, (3.7, .8, .08), (4.95, 1.65, 4.46), (12, 0, -62)); box(BLACK(), (.9, .05, 1.9), (4.6, .95, .95), (0, 0, -62))
for dx, z in ((-.9, 3.1), (.7, 3.1)): box(BLACK(), (.55, .04, .8), (4.82 + dx * .47, 1.5 - dx * .88, z), (0, 0, -62))
sheet(mat('awning', '#d9c79a', '#a3302a', kind='stripes', freq=2.6), [[(3.6 + .4 * t, 1.5 - 1.75 * t, 2.5) for t in np.linspace(0, 1, 8)], [(2.75 + .4 * t, 1.1 - 1.75 * t, 2.05 - .05 * math.sin(t * 9)) for t in np.linspace(0, 1, 8)]])
for p in ((2.78, 1.05), (3.12, -.62)): rod(raw, (p[0], p[1], 0), (p[0], p[1], 2.05), .025)
n = count(); table((3.45, .2, 0), (1.5, .6, .8), 28 - 90)
amph = lambda loc, s=1, rx=0, m=None: lathe(m or ochre, [(0, 0), (.05, .02), (.13, .2), (.16, .38), (.11, .54), (.05, .62), (.05, .72), (.075, .75)], loc, 14, (rx, 0, 0), 1.3)
for l in ((3.3, .55, .8), (3.55, .1, .8), (4.0, -1.6, 0), (4.3, -1.35, 0), (-4.2, .4, 0), (-4.5, .1, 0)): amph(l)
# altar with the lumino, statue, braziers
box(stone, (.7, .55, .85), (-2.55, 1.55, .425), bevel=.03, d=1.5); box(plaster, (.85, .68, .1), (-2.55, 1.55, .9), d=1.5); lathe(BRASS(), [(0, 0), (.05, .01), (.13, .05), (.15, .08), (.13, .07)], (-2.66, 1.6, .95), 14, d=1.6); lumino((-2.33, 1.42, .95), 1.25)
box(stone, (.7, .7, 1.0), (2.75, 2.3, .5), bevel=.03); g = mat('marble', '#ddd8cc', '#b9b2a2', 4)
lathe(g, [(.24, 0), (.2, .3), (.15, .6), (.19, .95), (.14, 1.15), (.05, 1.22), (.05, 1.28), (.09, 1.36), (.09, 1.46), (0, 1.52)], (2.75, 2.3, 1.0), 16); rod(g, (2.92, 2.28, 2.08), (3.2, 2.05, 2.5), .045); rod(g, (2.58, 2.3, 2.08), (2.5, 2.2, 1.7), .045)
for x in (-1.5, 1.5):
    for a in (0, 120, 240): rod(IRON(), (x + .22 * math.cos(math.radians(a)), 1.9 + .22 * math.sin(math.radians(a)), .05), (x, 1.9, .8), .016)
    lathe(IRON(), [(0, .72), (.16, .76), (.24, .92), (.22, .92)], (x, 1.9, 0), 14)
# chalk marks for the actors, and the stain
chalk = mat('chalk', '#4f86a0', kind='flat')
for x, y in ((-.35, -.3), (.55, -.15)): box(chalk, (.3, .05, .004), (x, y, .033)); box(chalk, (.05, .3, .004), (x, y - .15, .033))
stain = mat('stain', '#7d1410', '#5c0d0b', 9); rng = np.random.default_rng(4)
def blot(m, x, y, z, r, d=3): sheet(m, [[(x, y, z)] * 15, [(x + r * (1 + .22 * math.sin(k * 2.3) + .1 * math.sin(k * 5)) * math.cos(k / 14 * 6.283), y + r * .8 * (1 + .22 * math.sin(k * 2.3)) * math.sin(k / 14 * 6.283), z) for k in range(15)]], d=d)
blot(stain, .62, .05, .034, .2)
for x, y, r in ((.95, .1, .035), (.82, -.2, .028), (.4, .28, .03), (1.05, -.08, .02)): blot(stain, x, y, .034, r)
prism(STEEL(), [(0, -.018), (.21, -.016), (.29, 0), (.21, .016), (0, .018)], .008, (.62, -.1, .046), (90, 0, 24), d=4); box(BRASS(), (.02, .1, .02), (.62, -.1, .05), (0, 0, 24), d=4); rod(dark, (.61, -.105, .05), (.51, -.15, .05), .014, d=4)
# --- the film crew side (towards the camera) ---
for y in (-4.0, -3.3): box(IRON(), (5.2, .05, .06), (-.4, y, .06), d=.5)
for x in np.arange(-2.8, 2.3, .6): box(dark, (.12, 1.0, .05), (x, -3.65, .025), d=.4)
camera((-1.75, -3.65, .06), 196); arc((-3.5, -3.1, 0), 205, 6, 2.3, 'scena'); arc((3.0, -3.4, 0), 150, 4, 2.6, 'scena')
chair((-2.5, -4.6, 0), 190); chair((-3.2, -4.3, 0), 160, RED()); crate((1.0, -4.7, 0), rz=12)
cable(BLACK(), [(-3.5, -3.2, .02), (-2.6, -3.0, .02), (-1.4, -4.9, .02), (.4, -5.4, .02), (3.0, -4.4, .02), (3.0, -3.5, .02)]); cable(BLACK(), [(3.0, -3.3, .02), (3.9, -2.2, .02), (4.4, .3, .02), (3.6, 4.6, .02), (3.0, 7.5, .02)])
# property table on the right
table((3.6, -4.9, 0), (1.9, .75, .82), -28); T = lambda x, y: (3.6 + x * math.cos(math.radians(-28)) - y * math.sin(math.radians(-28)), -4.9 + x * math.sin(math.radians(-28)) + y * math.cos(math.radians(-28)), .82)
def on(x, y, z=0): a = T(x, y); return (a[0], a[1], a[2] + z)
box(dark, (.56, .36, .05), on(-.55, .02, .025), (0, 0, -28), d=2.4); box(mat('felt', '#7a1f22', kind='flat'), (.5, .3, .01), on(-.55, .02, .052), (0, 0, -28), d=2)
for i in range(3): prism(STEEL(), [(0, -.012), (.18, -.012), (.24, 0), (.18, .012), (0, .012)], .006, on(-.72, -.07 + .08 * i, .062), (90, 0, -28), d=3); rod(dark, on(-.72, -.07 + .08 * i, .065), on(-.82, -.07 + .08 * i, .065), .013, d=3)
box(mat('ledger', '#2f4a3a', '#233828', 12), (.3, .22, .035), on(.05, -.12, .018), (0, 0, -20), d=3); box(PAPER(), (.28, .2, .01), on(.05, -.12, .038), (0, 0, -20), d=3)
for x in (.3, .42, .54): cyl(mat('bottle', '#6b1612', '#4a0d0a', 10), .035, .17, on(x, .16, .085), d=2); cyl(BLACK(), .014, .05, on(x, .16, .19))
box(BLACK(), (.3, .02, .22), on(.72, -.05, .12), (18, 0, -34), d=3); box(mat('slatew', '#e8e2d2', '#17171a', kind='stripes', freq=6, axis='DIAGONAL'), (.3, .025, .035), on(.72, -.04, .25), (18, 6, -34), d=3)
sheet(CANVAS(), [[on(-.05 + .28 * u, .3 + .02 * math.sin(u * 8), .03 + .04 * math.sin(v * 3 + u * 5) ** 2 - (.34 * max(0, v - .35))) if v < .4 else on(-.05 + .28 * u, .38, .03 - .5 * (v - .35)) for u in np.linspace(0, 1, 8)] for v in np.linspace(0, 1, 7)], d=1.6)
chair((4.9, -3.6, 0), -120, CANVAS()); tun = mat('tunic', '#e6dcc4', '#cbbf9f', 12)
sheet(tun, [[(4.9 + .3 * u + .02 * math.sin(v * 9), -3.6 + .1 * v - .18 + .12 * u, .5 + (.42 * v if v > 0 else .5 * v * .6) + .03 * math.sin(u * 7 + v * 4)) for u in np.linspace(-.7, .7, 7)] for v in np.linspace(-.7, 1, 8)], d=2); blot(stain, 4.86, -3.76, .565, .07, 4)
# wristwatch forgotten on the column base
cyl(BRASS(), .022, .008, (-.95, 3.68, .955), d=4); box(dark, (.018, .12, .004), (-.95, 3.68, .953), d=4)
# --- behind the temple: posts, planks, braces ---
dens(.8); y0 = 4.95
for x in (-2.3, -.8, .8, 2.3): beam(raw, (x, y0, 0), (x, y0, 4.3), .1); beam(raw, (x, y0 + 1.5, 0), (x, y0, 3.2), .08); beam(raw, (x, y0 + 1.25, 0), (x, y0 + 1.25, 2.95), .09)
for z in (1.0, 2.0, 3.3): beam(raw, (-2.45, y0 + .06, z), (2.45, y0 + .06, z), .08)
for x in (-1.55, 0, 1.55): box(ply, (1.45, .03, 3.2), (x, y0 - .22, 2.3))
beam(raw, (-2.4, y0 + 1.25, 1.95), (2.4, y0 + 1.25, 1.95), .08)
old = mat('oldplank', '#8d8272', '#665c4e', 8, stretch=(.15, 1, 1)); new = mat('newplank', '#e2b878', '#cf9f5c', 8, stretch=(.15, 1, 1))
for i in range(6): box(old if i != 3 else new, (2.35 if i != 3 else 2.5, .2, .045), (-1.2, y0 + .22 + i * .205, 2.03), (0, 0, .5 * (i % 2)), d=1.6)
for i in range(6): box(old, (2.3, .2, .045), (1.2, y0 + .22 + i * .205, 2.03), (0, 0, .4 - .3 * (i % 3)))
for x in (-2.38, -1.25, -.05): cyl(STEEL(), .012, .008, (x, y0 + .82, 2.057), d=4); cyl(STEEL(), .012, .008, (x, y0 + .86, 2.057), d=4)
for a, b in (((-2.35, y0 + 1.3, 3.0), (-.9, y0 + 1.3, 3.0)), ((.6, y0 + 1.3, 3.0), (2.35, y0 + 1.3, 3.0)), ((-.9, y0 + 1.3, 3.0), (-.35, y0 + 1.36, 2.62))): beam(old, a, b, .07, .035)   # the broken rail
n = count()
for x in (0, .42): rod(raw, (x, 0, 0), (x, -.5, 2.3), .028)
for i in range(8): rod(raw, (0, -.06 * i - .03, .2 + .27 * i), (.42, -.06 * i - .03, .2 + .27 * i), .017)
group_from(n, (1.4, y0 + 1.95, 0))
lathe(STEEL(), [(0, .02), (.11, .02), (.15, .27), (.155, .28), (.145, .27)], (-.55, y0 + 2.15, 0), 16, d=2); cyl(mat('pinkwater', '#b0665c', '#96504a', 5), .138, .01, (-.55, y0 + 2.15, .22), d=2); sheet(mat('rag', '#b79a90', '#8a5a52', 9), [[(-.42 + .2 * u, y0 + 2.0 + .16 * v, .29 - .25 * u * u + .02 * math.sin(v * 6)) for u in np.linspace(-.3, 1, 6)] for v in np.linspace(0, 1, 5)], d=1.6)
blood = mat('blood', '#4a1712', '#32100c', 10); box(raw, (.55, .1, .08), (-1.05, y0 + 1.55, .5), (0, 38, 12), d=2); blot(blood, -1.25, y0 + 1.75, -.014, .13, 2.5); box(blood, (.096, .096, .13), (-.8, y0 + 1.25, 1.36), d=3, bottom=True); box(blood, (.094, .094, .05), (-.8, y0 + 1.25, 1.24), d=3, bottom=True)
crate((.32, y0 + 2.3, 0), (.6, .44, .42), 14); box(raw, (2.6, .2, .045), (1.6, y0 + 2.9, .06), (0, 0, 8)); box(raw, (2.4, .2, .045), (1.7, y0 + 2.95, .11), (0, 0, 3)); box(PAPER(), (.24, .32, .01), (.32, y0 + 2.3, .436), (0, 0, 24), d=3); lathe(mat('pebble', '#8a8276', '#6a6258', 9), [(0, 0), (.04, .01), (.045, .03), (0, .05)], (.38, y0 + 2.36, .44), 9)
box(new, (.7, .2, .045), (-.1, y0 + 2.95, .03), (0, 0, -20)); rod(dark, (-.2, y0 + 2.7, .05), (.05, y0 + 2.62, .05), .015, d=2); box(IRON(), (.04, .12, .04), (.06, y0 + 2.61, .06), (0, 0, 18), d=2)
for p in bulb_line((-2.4, y0 + 1.6, 3.5), (2.6, y0 + 1.7, 3.5), 4, .3, 'servizio'): lamp('servizio', 'POINT', p, 55, '#ffd9a0', size=.05)
# --- beyond the walls: 1964 Rome ---
dens(.22); bl_ = mat('blocks', '#b89a80', '#8a705c', .6); win = mat('blockwin', '#5a5a5e', kind='flat')
for x, y, w, h in ((-13, 13, 5, 7.5), (-7.5, 15, 4, 9.5), (9, 14, 6, 8), (14.5, 10, 4, 10.5), (-15, 3, 4, 8), (13, -13, 7, 5), (-12, -13, 8, 4.5), (0, -15, 9, 4)):
    box(bl_, (w, 3, h), (x, y, h / 2), (0, 0, x * 2)); 
box(mat('hangar', '#c9a86a', '#a8884f', .8), (9, .2, 4.4), (1, -14.5, 2.2)); 
for l in ((-9, 10, 0), (7.2, 11.5, 0), (-10.5, 6, 0), (11, 5.5, 0), (8.5, -10.5, 0), (-8, -11, 0)): pine(l, 7.5 + (l[0] % 2), 2.4)
rod(IRON(), (3.6, 13, 0), (3.6, 13, 12), .12, d=.2); rod(IRON(), (-.5, 13, 11.4), (7.5, 13, 11.4), .1, d=.2)
sky('#3f6f86', '#e0a867', '#f3cf96', sun=(-1, .35, .22), glow='#fff0c4')
# lights: a low sun from the left, blue sky; the working light is a flat overcast flood
lamp('scena', 'SUN', (-10, -4.5, 3.6), 5.2, '#ffc27a', (0, 0, .4), .02); world('scena', '#7f9db4', .75); lamp('scena', 'POINT', (1.2, 8.6, 2.4), 60, '#ffb36a', size=.2); lamp('scena', 'SPOT', (3.0, -3.6, 2.7), 260, '#ffe2b0', (0, .5, 1), .2, 60)
lamp('servizio', 'SUN', (3, 6, 9), 1.0, '#dfe8f0', (0, 0, 0), .8); world('servizio', '#c3ccd4', 1.0); lamp('servizio', 'AREA', (0, -6, 5), 420, '#f4f6ff', (0, 2, 1), 3)
# positions of machine, people, things to examine
shot(1, (-.5, -7.6, 1.7), (-.1, 3.2, 2.05), 58); shot(2, (1.9, -2.1, 1.55), (.35, .9, .45), 54); shot(3, (-.4, 10.6, 1.65), (-.1, 5.6, 1.6), 58); shot(4, (1.7, -7.5, 1.7), (4.1, -4.0, .85), 56)
spot('colter', (1.35, 1.35, .03), (0, -4, 0)); spot('nello', (4.35, -5.6 + 1.75, 0), (1.4, -7.5, 0)); spot('banti', (-2.2, -.9, .03), (-.6, -7, 0)); spot('quaranta', (-1.15, .55, .03), (0, -5, 0)); spot('primo', (3.05, 7.6, 0), (-.3, 11, 0)); spot('fiore', (-.75, 1.7, .03), (1, -4, 0)); spot('gino', (.55, -.1, .03), (0, -5, 0))
poi('dagger', (.62, -.1, .08)); poi('altar', (-2.33, 1.42, 1.06)); poi('watch', (-.95, 3.68, 1.0)); poi('case', on(-.55, .02, .1)); poi('ledger', on(.05, -.12, .08)); poi('slate', on(.72, -.05, .15)); poi('tunic', (4.88, -3.72, .66)); poi('plank', (-1.2, y0 + .84, 2.06)); poi('bucket', (-.55, y0 + 2.15, .28)); poi('post', (-.8, y0 + 1.31, 1.36)); poi('diary', (.32, y0 + 2.3, .47)); poi('bottles', on(.42, .16, .16))
finish('foro', 2048, {'scena': .4, 'servizio': -.1})
