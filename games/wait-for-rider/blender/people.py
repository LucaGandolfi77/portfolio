"""Puppets for a stop-motion condominium: rigid pieces on joints, moved by js/view/puppet.js. They face +z."""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
reset(); parts = []; chars = []
def P(name, at=(0, 0, 0), parent=None): q = Part(name, at, parent); parts.append(q); return q
def person(id, h=1.7, girth=1.0, skin='#d9a07c', top='#e9e2d0', top_pat='cloth', sleeve=None, low='#3c5a78', shoe='#2b2622', nose=1.0, face=None, bust=0, skirt=None):
    k = h / 1.7; root = P(id); chars.append(root); g = girth; sleeve = sleeve if sleeve is not None else top
    t = P(id + '.torso', (0, .86 * k, 0), root); belly = .02 * (g - 1) * 4
    t.lathe([(.0, -.06), (.13 * g, -.04), (.155 * g, .05), (.15 * g + belly, .16), (.155 * g + belly * .6, .28), (.17 * g, .4), (.165, .47), (.1, .525), (.055, .55), (0, .56)], (0, 0, 0), top, top_pat, n=20, sx=1.12 * k, sz=.82 * k)
    if skirt: t.lathe([(0, -.4), (.225 * g, -.5), (.235 * g, -.5), (.2 * g, -.2), (.165 * g, .06)], (0, 0, 0), skirt, 'cloth', n=20, sz=.85)
    t.lathe([(.055, 0), (.05, .1)], (0, .53 * k, .0), skin, n=12)
    hd = P(id + '.head', (0, .61 * k, .005), t); r = .128
    hd.ball((r * .93, r * 1.14, r), (0, .12, 0), skin, 22, 16); hd.ball((r * .74, r * .55, r * .72), (0, .035, .028), skin, 18, 12)
    for s in (-1, 1): hd.ball((.02, .036, .026), (s * r * .95, .11, -.005), skin, 10, 8, (0, s * 20, 0)); hd.ball((.042, .03, .03), (s * .055, .078, .09), skin, 12, 8)
    hd.ball((.026 * nose, .036 * nose, .036 * nose), (0, .1, .128), skin, 14, 10, (-18, 0, 0)); hd.ball((.017 * nose, .045, .02), (0, .135, .118), skin, 10, 8, (-12, 0, 0))
    ey = P(id + '.eyes', (0, .14, .088), hd)
    for s in (-1, 1): ey.ball(.031, (s * .046, 0, 0), '#f4efe2', 14, 10); ey.ball((.0145, .0145, .006), (s * .044, -.001, .0285), '#3a2a20', 12, 8); ey.ball((.0045, .0045, .003), (s * .044 + .005, .006, .034), '#ffffff', 6, 4, emit=.5)
    ld = P(id + '.lids', (0, .14, .088), hd)
    for s in (-1, 1): ld.ball((.034, .034, .034), (s * .046, 0, 0), skin, 14, 10)
    for s in (-1, 1): hd.ball((.036, .02, .034), (s * .046, .163, .087), skin, 14, 8, (24, 0, s * -7)); hd.ball((.034, .012, .028), (s * .046, .113, .09), skin, 12, 6, (-10, 0, 0))
    mo = P(id + '.mouth', (0, .038, .108), hd); mo.ball((.03, .008, .012), (0, 0, 0), '#4a1c1c', 14, 8)
    if face: face(hd, k, r)
    for s, n in ((-1, 'R'), (1, 'L')):
        a = P(f'{id}.arm{n}', (s * .195 * (.55 + .45 * g) * k, .435 * k, 0), t); sc = sleeve or skin
        a.ball(.058, (0, 0, 0), sc, 14, 10, pat='cloth' if sleeve else 'plain'); a.tube([(0, 0, 0), (s * .012, -.13 * k, 0), (0, -.27 * k, 0)], lambda t: .05 - .012 * t, sc, 12, 'cloth' if sleeve else 'plain')
        f = P(f'{id}.fore{n}', (0, -.27 * k, 0), a); f.ball(.04, (0, 0, 0), sc, 12, 8); f.tube([(0, 0, 0), (0, -.12 * k, 0), (0, -.225 * k, 0)], lambda t: .04 - .012 * t, sc, 12, 'cloth' if sleeve else 'plain')
        if sleeve: f.lathe([(.036, 0), (.038, .02)], (0, -.225 * k, 0), sc, n=12)
        f.ball((.03, .046, .036), (0, -.265 * k, .004), skin, 12, 8); [f.tube([(q * .012 - .002, -.29 * k, .012 - abs(q) * .003), (q * .014, -.322 * k, .016), (q * .013, -.345 * k, .03)], .0092, skin, 6) for q in (-1.5, -.5, .5, 1.5)]; f.tube([(-s * .02, -.26 * k, .02), (-s * .04, -.285 * k, .038)], .0105, skin, 6)
        l = P(f'{id}.leg{n}', (s * .085 * g * k, .86 * k, 0), root); l.ball(.085, (0, -.02, 0), low, 14, 10, pat='cloth'); l.tube([(0, 0, 0), (0, -.2 * k, .008), (0, -.41 * k, 0)], lambda t: .083 - .025 * t, low, 14, 'cloth')
        q = P(f'{id}.shin{n}', (0, -.41 * k, 0), l); q.ball(.058, (0, 0, 0), low, 12, 8, pat='cloth'); q.tube([(0, 0, 0), (0, -.2 * k, -.006), (0, -.385 * k, 0)], lambda t: .057 - .012 * t, low, 12, 'cloth'); q.ball((.05, .036, .115), (0, -.415 * k, .045), shoe, 16, 8, e=.8); q.ball((.044, .04, .045), (0, -.39 * k, -.005), low if shoe != '#31566b' else '#d9a07c', 12, 8)
    return root, t, hd, k
def hair(hd, r, col, top=True, back=1.0):
    vs = []; hd.ball((r * 1.0, r * .95, r * 1.02), (0, .155 if top else .12, -.024), col, 20, 12); hd.ball((r * .98, r * 1.0, r * .7), (0, .1, -.052), col, 18, 12)
def brow(hd, col, th=.009, tilt=6, y=.187): [hd.ball((.03, th, .012), (s * .047, y, .117), col, 10, 6, (0, s * 14, s * -tilt)) for s in (-1, 1)]

def f_gennaro(hd, k, r):
    hair(hd, r, '#2a211d', False); [hd.ball((.03, .012, .05), (s * .05, .245, .03 - abs(s) * .02), '#2a211d', 10, 6, (0, s * 25, 0)) for s in (-1, -.2, .5, 1)]; brow(hd, '#231a17', .012, -5); hd.ball((.1, .062, .08), (0, .028, .04), '#a98068', 18, 10)
    [hd.ball((.034, .012, .014), (s * .026, .063, .126), '#231a17', 10, 6, (0, s * 18, s * -14)) for s in (-1, 1)]
root, t, hd, k = person('gennaro', 1.72, 1.18, '#cf9873', '#efe9da', sleeve=False, low='#4d6a86', shoe='#31566b', nose=1.25, face=f_gennaro)
for s in (-1, 1): t.ball((.055, .045, .07), (s * .13, .455, .0), '#cf9873', 12, 8)
t.ball((.075, .06, .03), (0, .47, .085), '#cf9873', 14, 8); t.lathe([(.188, -.02), (.19, .03)], (0, .0, 0), '#d8c9a0', 'cloth', n=20, sx=1.12, sz=.84); [t.tube([(q * .02, .02, .16), (q * .035, -.09, .17)], .005, '#efe9da', 5) for q in (-1, 1)]
la = P('gennaro.ladle', (0, -.3, .03), [p for p in parts if p.name == 'gennaro.foreR'][0]); la.tube([(0, .1, 0), (0, -.2, .0)], .007, '#c9ccc9', 7, 'metal'); la.lathe([(0, -.03), (.03, -.022), (.043, 0), (.04, 0), (.027, -.016), (0, -.024)], (0, -.21, .035), '#c9ccc9', 'metal', n=14, cap=False); la.ball((.03, .01, .03), (0, -.215, .035), '#b3402f', 10, 6)
def helmet(p, at, s=1.0, col='#7d2f3a', vis=True, rot=(0, 0, 0)):
    p.ball((.155 * s, .165 * s, .17 * s), at, col, 24, 16, rot, 'glass'); p.lathe([(.12 * s, -.012 * s), (.135 * s, 0), (.12 * s, .012 * s)], (at[0], at[1] - .125 * s, at[2]), '#1c1a1e', n=20); p.ball((.158 * s, .03 * s, .173 * s), (at[0], at[1] + .055 * s, at[2]), '#e9dcc0', 24, 6, rot, 'glass')
    if vis: p.ball((.128 * s, .07 * s, .1 * s), (at[0], at[1] - .005 * s, at[2] + .085 * s), '#10131a', 20, 10, rot, 'glass', .8)
hg = P('gennaro.helmet', (0, -.36, .1), [p for p in parts if p.name == 'gennaro.foreL'][0]); helmet(hg, (0, 0, 0), .95)

def f_ines(hd, k, r):
    hair(hd, r, '#cfc9c0'); hd.ball((r * 1.07, r * 1.05, r * 1.1), (0, .165, -.03), '#7d2f3a', 22, 12, pat='cloth'); hd.ball((r * 1.02, r * 1.12, r * .75), (0, .09, -.06), '#7d2f3a', 20, 12, pat='cloth'); [hd.ball((.03, .014, .05), (s * .03, -.05, .075), '#7d2f3a', 10, 6, (30, s * 25, 0), 'cloth') for s in (-1, 1)]; brow(hd, '#b5aea4', .008, 9)
    for s in (-1, 1): hd.tube([(s * .048 + math.cos(a) * .043, .14 + math.sin(a) * .04, .126) for a in [i * math.pi / 8 for i in range(17)]], .0042, '#2b2622', 6); hd.tube([(s * .09, .145, .125), (s * .125, .14, .02)], .0035, '#2b2622', 5)
    hd.tube([(-.008, .143, .13), (.008, .143, .13)], .004, '#2b2622', 5)
root, t, hd, k = person('ines', 1.45, 1.22, '#dcab8a', '#6d5478', low='#54405c', shoe='#7d2f3a', nose=1.15, face=f_ines, skirt='#3f4f63')
[t.ball(.011, (0, .1 + i * .085, .158 - max(0, i - 2) * .018), '#e9dcc0', 8, 6) for i in range(5)]

def f_palm(hd, k, r):
    hair(hd, r, '#d8d4ca', False); brow(hd, '#d8d4ca', .014, 12, .193); [hd.ball((.045, .013, .014), (s * .036, .06, .128), '#e4e0d6', 12, 6, (0, s * 15, s * -10)) for s in (-1, 1)]; [hd.ball((.012, .012, .008), (s * .085, .063, .115), '#e4e0d6', 8, 5) for s in (-1, 1)]
root, t, hd, k = person('palmieri', 1.86, .88, '#e0b496', '#8a3b34', low='#c9d2d0', shoe='#6e5638', nose=1.35, face=f_palm, skirt='#8a3b34')
t.quad((-.01, .5, .11), (-.075, .2, .152), (.0, .14, .158), (.055, .47, .115), '#c9d2d0', 'cloth'); t.lathe([(.155, 0), (.16, .03)], (0, .07, 0), '#d6b36a', 'cloth', n=20, sx=1.05, sz=.84); t.tube([(.03, .08, .135), (.05, -.12, .165)], .012, '#d6b36a', 6, 'cloth')
co = P('palmieri.colander', (0, .235, -.01), hd); co.lathe([(.165, -.02), (.17, -.015), (.15, .06), (.095, .115), (0, .13), (0, .12), (.09, .105), (.14, .055), (.158, -.015)], (0, 0, 0), '#c3c8c6', 'metal', n=26, cap=False); [co.box((.06, .01, .03), (s * .185, -.012, 0), '#c3c8c6', 'metal', .004) for s in (-1, 1)]
for j, (rr, y) in enumerate(((.152, .035), (.128, .078), (.085, .115))): [co.ball(.0085, (math.cos(a) * rr, y + .003, math.sin(a) * rr), '#1a1a1c', 6, 4) for a in [i * 2 * math.pi / (18 - j * 5) + j * .2 for i in range(18 - j * 5)]]
mn = P('palmieri.menus', (0, -.28, .05), [p for p in parts if p.name == 'palmieri.foreL'][0]); [mn.box((.15, .22, .004), (0, .0, i * .007), c, bev=0, rot=(0, 0, (i * 5) % 9 - 4)) for i, c in enumerate(['#f3ead4', '#d6b36a', '#b0583a', '#dfe5d8', '#efe6d2'])]

def f_dalia(hd, k, r):
    brow(hd, '#1d1614', .009, 3); hd.ball((r * 1.0, r * .95, r * 1.0), (0, .16, -.03), '#1d1614', 20, 12); rnd = random.Random(3)
    for i in range(46):
        a = rnd.uniform(1.05, 2 * math.pi - 1.05) + math.pi / 2; y = rnd.uniform(-.06, .25); q = r * (1.0 if y < .16 else .8); hd.ball(rnd.uniform(.026, .04), (math.cos(a) * q, y, math.sin(a) * q - .02), '#1d1614' if i % 3 else '#33241f', 8, 6)
root, t, hd, k = person('dalia', 1.66, .92, '#a86f4e', '#7d2f3a', low='#2b2d35', shoe='#1c1a1e', nose=.9, face=f_dalia)
t.lathe([(.1, 0), (.085, .06), (.095, .07)], (0, .49, 0), '#e9dcc0', 'cloth', n=18); [t.tube([(s * .115, .45, .085), (s * .12, .3, .115), (s * .085, .1, .135)], .012, '#e9dcc0', 6, 'cloth') for s in (-1, 1)]; t.tube([(0, .5, .1), (0, .02, .137)], .004, '#2b2622', 5); t.box((.4, .44, .3), (0, .28, -.28), '#6b2832', 'cloth', .03, seg=2); t.box((.41, .05, .31), (0, .42, -.28), '#e9dcc0', 'cloth', .01)
hh = P('dalia.helmet', (0, -.3, .02), [p for p in parts if p.name == 'dalia.foreL'][0]); helmet(hh, (.05, 0, .04), .95, '#c9803a')

root, t, hd, k = person('rider', 1.76, 1.02, '#1c1a1e', '#2f3640', low='#23262d', shoe='#1c1a1e', nose=.3)
t.lathe([(.1, 0), (.09, .06)], (0, .5, 0), '#1c1a1e', 'cloth', n=16); t.box((.36, .035, .012), (0, .3, .145), '#e9dcc0', 'cloth', .004); t.box((.42, .46, .32), (0, .28, -.29), '#7d2f3a', 'cloth', .03, seg=2)
for i, (s, c) in enumerate(((1.22, '#7d2f3a'), (1.06, '#31566b'), (.9, '#c9803a'))): q = P(f'rider.helmet{i}', (0, .1, 0), hd); helmet(q, (0, 0, 0), s, c)

# the cat, who runs the building
c0, c1 = '#3a3336', '#5a4d50'; c = P('cat'); chars.append(c)
b = P('cat.body', (0, 0, 0), c); b.ball((.085, .13, .1), (0, .14, 0), c0, 18, 12); b.ball((.1, .075, .11), (0, .07, -.03), c0, 18, 10); b.ball((.05, .085, .035), (0, .15, .075), '#e9e2d0', 14, 8); [b.tube([(s * .045, .13, .06), (s * .043, .05, .085), (s * .042, .012, .09)], .021, c0, 9) for s in (-1, 1)]; [b.ball((.022, .014, .032), (s * .042, .012, .1), '#e9e2d0', 10, 6) for s in (-1, 1)]; b.lathe([(.062, 0), (.064, .014)], (0, .235, .02), '#7d2f3a', n=16, rot=(14, 0, 0)); b.lathe([(.016, 0), (.016, .004)], (0, .222, .088), '#d6b36a', 'metal', n=12, rot=(90, 0, 0))
h = P('cat.head', (0, .255, .025), c); h.ball((.075, .062, .066), (0, .045, .01), c0, 20, 14); h.ball((.035, .024, .026), (0, .025, .062), '#e9e2d0', 14, 8); h.ball((.009, .006, .006), (0, .038, .089), '#c98b8b', 8, 5)
for s in (-1, 1): h.lathe([(.027, 0), (.016, .03), (.002, .058)], (s * .045, .085, .0), c0, n=8, rot=(0, 0, s * -14), sz=.55); h.ball((.0175, .017, .01), (s * .03, .055, .066), '#e8c23a', 14, 8, emit=.35); h.ball((.004, .014, .004), (s * .031, .055, .075), '#120c0a', 8, 6); h.ball((.024, .008, .014), (s * .031, .073, .066), c0, 10, 6, (0, 0, s * 12)); [h.tube([(s * .03, .025, .075), (s * .095, .02 + q * .014, .07)], .0011, '#e9e2d0', 3) for q in (-1, 0, 1)]
tl = P('cat.tail', (0, .04, -.11), c); tl.tube([(0, 0, 0), (.05, .0, -.06), (.12, .01, -.04), (.15, .015, .04), (.13, .02, .1)], lambda t: .021 - .006 * t, c0, 9)

for ch in chars:                                   # each puppet alone, so that nobody shades anybody
    mine = [p for p in parts if p is ch or p.name.startswith(ch.name + '.')]
    for p in parts:
        if hasattr(p, 'obj'): p.obj.hide_render = True
    for p in mine:
        if p.f and not hasattr(p, 'obj'): to_object(p)
        if p.f: p.obj.hide_render = False
    vertex_ao([p for p in mine if not any(x in p.name for x in ('.lids', '.helmet0', '.helmet1'))], 24)
write('people.bin', parts)
