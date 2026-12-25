"""How each place of Lumen Below looks: architecture, landmarks, backdrop, light. The gameplay layout stays in make_level.py: nothing here
adds a collider, and nothing solid-looking stands where Pip can walk.  SKY = the light (see art.bake), WET = how wet the ground is when dry."""
from kit import *
from kit import A, FLOOR, LOOKS, COLL, KEY, hook

SKIP, SKY, WET = {}, {}, {}
def ground(layer, scale, col, tiles=(1, 4), dens=1.5, margin=0.0, var=.12):
    w, d = FLOOR['w'] + margin * 2, FLOOR['d'] + margin * 2; cx, _, cz = FLOOR['c']; nx, nz = tiles; R = random.Random(5)
    for i in range(nx):
        for j in range(nz): x0, z0 = cx - w / 2 + w * i / nx, cz - d / 2 + d * j / nz; A.quad('solid', (x0, 0, z0), (x0 + w / nx, 0, z0), (x0 + w / nx, 0, z0 + d / nz), (x0, 0, z0 + d / nz), col, layer=layer, scale=scale, dens=dens)
def tram(name, y, x0, z0, x1, z1, period=26, phase=0.0, col='#d9566a'):
    """A bell-shaped cable tram that glides far above; js/world.js moves it between the two points."""
    yaw = math.atan2(-(z1 - z0), x1 - x0); A.tube([(x0, y + 1.5, z0), (x1, y + 1.5, z1)], .02, '#2a2440', 4, 1, smooth=False, dens=.05)
    with movable(name, (0, 0, 0), {}):
        A.node['extras'] = {'tram': [x0, y, z0, x1, z1, period, phase, yaw]}
        A.lathe([(0, -.75), (.7, -.75), (.95, -.6), (.95, .1), (.8, .45), (.4, .75), (.12, .85), (0, .86)], (0, 0, 0), col, 14, 'metal', 1.6, dens=.3); A.tube([(0, .8, 0), (0, 1.5, 0)], .04, '#e8b45a', 6, 1, smooth=False, dens=.2); A.tube([(-.3, 1.5, 0), (.3, 1.5, 0)], .06, '#3f4d5a', 6, 1, smooth=False, dens=.2)
        A.lathe([(.965, -.32), (.965, .06)], (0, 0, 0), '#ffd48a', 14, group='neon'); A.lathe([(.97, -.42), (.97, -.36)], (0, 0, 0), '#ffe9c0', 14, dens=.2)
        for i in range(10): a = i * math.pi / 5; A.box((.09, .46, .05), (.96 * math.sin(a), -.13, .96 * math.cos(a)), col, bevel=0, R=roty(a), dens=.3)
def bridge_house(z, spring=3.5, col='#b8685a', depth=2.2, seed=1, top=7.4):
    """A room built across the alley on an arch, with its lights on."""
    arch(-3.05, 3.05, z, spring, depth=depth, y1=top, col=col, layer='brick')
    for s in (1, -1):
        for x in (-1.7, 0, 1.7): A.decal(('win1', 'win4', 'win5', 'win0', 'win7', 'win2')[(seed + int(x + 2) + (s > 0)) % 6], (x, top - .62, z + s * (depth / 2 + .02)), .62, 1.05, 0 if s > 0 else math.pi, .85)
        A.box((6.3, .14, .16), (0, top, z + s * (depth / 2 + .04)), '#e8c89a', 'plaster', 1.0, bevel=.03)
    for s in (-1, 1): A.quad('solid', *([(-3.2, top + 1.3, z), (3.2, top + 1.3, z), (3.2, top, z + 1.35), (-3.2, top, z + 1.35)] if s > 0 else [(3.2, top + 1.3, z), (-3.2, top + 1.3, z), (-3.2, top, z - 1.35), (3.2, top, z - 1.35)]), '#8a4a55', layer='scales', scale=1.6, dens=.5)

# ================================================================================================ 2. Vicolo Gocciolante: blue hour after the rain
SKIP['alley'] = {'WallL', 'WallR', 'WallBack', 'WallEnd', 'DownPipe*', 'CableX*', 'Kiosk', 'KioskScreen', 'Cardboard', 'Dumpster', 'Fuse*', 'Gate', 'GateBar', 'WallSign*', 'Ledge'}
SKY['alley'] = {'zenith': '#8fb4f0', 'horizon': '#ffb898', 'ground': '#7a6a88', 'power': 1.35, 'sun': ((-.5, -.8, .75), '#ffc090', 1.6, .15), 'lamps': 4.6, 'neon': 7, 'panes': 1.6,
    'look': {'sky': ['#4a70c0', '#d898b0', '#ffc898'], 'fog': '#c8929c', 'near': 11, 'far': 62, 'ka': 1.35, 'kb': 1.0, 'sun': '#ffd0a8', 'sunI': .9, 'spec': 1.0}}
WET['alley'] = .7
def alley():
    ground('paving', 2.6, '#d0b8a4', (1, 5), 1.7)
    # the two house fronts, with doors nobody needs to open, and the back of the yard
    facade((-3.0, 0, 8.3), math.pi / 2, 41.8, 9, '#e8b088', 3, '#3f9aa0', 2.75, signs=((7.2, 2.35, 'poster1', .62), (15.4, 2.3, 's_button', .55), (21.5, 2.3, 'poster3', .6), (31.4, 2.3, 'notes', .8)), doors=((9.4, 'door0'), (18.6, 'door2'), (34.4, 'door1')))
    facade((3.0, 0, -33.5), -math.pi / 2, 41.8, 9, '#ecc8a8', 5, '#5f86b8', 2.75, signs=((9.6, 2.3, 's_cup', .55), (26.0, 2.3, 'poster0', .62), (37.2, 2.3, 'poster2', .62)), doors=((13.2, 'door3'), (29.8, 'door1'), (34.6, 'door0')))
    facade((3.0, 0, 8.3), math.pi, 6, 9, '#b8685a', 7, '#2f7f86', 2.0, doors=((3, 'door2'),)); facade((-3.0, 0, -33.0), 0, 6, 9, '#c98d6a', 9, '#2f7f86', 2.0, rows=1, first=5.0)
    A.decal('sunwin', (0, 2.1, -32.9), 3.4, 3.4, emit=1.0); A.lamp((0, 2.2, -31.8), '#ffc070', 160, .8)
    # houses across the way, washing lines, wires
    bridge_house(-1.6, 3.6, '#a8606a', 2.0, 2, 7.3); bridge_house(-16.2, 3.9, '#5f7f8c', 1.6, 4, 7.2)
    for i, z in enumerate((3.4, -5.6, -9.6, -13.2, -21.4)):
        R = random.Random(i + 3); y = 5.3 + (i % 3) * .5
        with A.at((0, 0, z), 0): laundry_line(0, y, 5.8, R, 0)
    for i, z in enumerate((5.6, -3.4, -7.6, -11.8, -19.4, -24.4)): A.tube([(-3, 5.9 + (i % 2) * .5, z), (0, 5.4 + (i % 2) * .4, z + .3), (3, 6.3, z + .5)], .014, '#2a2440', 4, 4, dens=.15)
    for i, z in enumerate((4, -8, -20)):                                                         # down pipes, joined to a gutter, dripping
        x = -2.9; A.tube([(x, 8.9, z), (x, .3, z), (x + .02, .16, z), (x + .16, .1, z)], .065, '#b8683f', 9, 1, smooth=False, layer='copper'); [A.tube([(x, y, z), (x, y + .09, z)], .085, '#e0a070', 9, 1, smooth=False, layer='metal') for y in (.7, 2.4, 4.4, 6.6)]; A.drips.append((x + .2, .2, z))
    for i, z in enumerate((-2, -14.6, -25.6)): x = 2.9; A.tube([(x, 8.9, z), (x, .3, z), (x - .16, .1, z)], .065, '#5f8f86', 9, 1, smooth=False, layer='copper'); [A.tube([(x, y, z), (x, y + .09, z)], .085, '#9fc9b8', 9, 1, smooth=False, layer='metal') for y in (.7, 2.4, 4.4, 6.6)]; A.drips.append((x - .2, .2, z))
    # wall lamps lead the way; the neon marks the workshops
    for x, z, s in ((-2.98, 5.2, 1), (2.98, -6.2, -1), (-2.98, -11.4, 1), (2.98, -19.6, -1), (-2.98, -23.6, 1), (2.98, -30.4, -1)): street_lamp(x, z, 3.0, s, 85)
    A.word('akb', (2.86, 2.9, -10.9), .5, 'yellow', -math.pi / 2, halo=1.3); [A.decal(c, (x, 2.72, z), 1.5, .75, y) for c, x, z, y in (('shop0', -2.86, -.9, math.pi / 2), ('shop6', -2.86, -17.0, math.pi / 2), ('shop5', 2.86, 2.4, -math.pi / 2))]
    with A.at((2.3, 3.6, -4.4)):                                                                 # a hanging sign: a spool whose thread is light
        A.box((.06, .06, .06), (.6, .5, 0), '#3f4d5a'); A.tube([(.68, .5, 0), (0, .5, 0)], .022, '#3f4d5a', 6, 1, smooth=False); [A.neon([(-.2 + q, -.34 + k * .15, .02), (0 + q * 0, -.38 + k * .15, .1), (.2, -.3 + k * .15, .02)], 'pink', .02, 3) for k in range(5) for q in (0,)]; [A.box((.56, .07, .16), (0, y, 0), '#e8b45a', 'wood', .7) for y in (.36, -.46)]; A.glow((0, 0, .1), 'pink', 1.6)
    # Dot's kiosk: a mender's stand shaped like a spool of thread
    A.lathe([(0, 0), (.58, 0), (.6, .06), (.6, .2), (.5, .28), (.46, .36)], (-2.3, 0, -4), '#e8c89a', 16, 'wood', 1.0); A.lathe([(.46, .34), (.46, 1.62)], (-2.3, 0, -4), '#2f7f86', 16, 'cloth', .7); [A.lathe([(.462, y), (.49, y + .03), (.462, y + .06)], (-2.3, 0, -4), '#5fc4c0' if i % 3 else '#ffd48a', 16, 'cloth', .7, dens=.4) for i, y in enumerate(np.arange(.42, 1.0, .085))]
    A.lathe([(.46, 1.58), (.5, 1.66), (.6, 1.72), (.6, 1.86), (.58, 1.9), (0, 1.9)], (-2.3, 0, -4), '#e8c89a', 16, 'wood', 1.0); A.box((.74, .6, .12), (-2.3, 1.36, -3.55), '#8a4a55', 'metal', .7, bevel=.03); A.decal('screen', (-2.3, 1.36, -3.485), .62, .48, emit=1); A.glow((-2.3, 1.36, -3.4), 'cyan', 1.5); A.lamp((-2.2, 1.35, -3.1), 'cyan', 32, .2)
    A.box((.5, .06, .24), (-2.3, 1.02, -3.5), '#e8b45a', 'metal', .7); [A.ball(.035, (-2.3 + q, 1.06, -3.45), c, (1, .6, 1), 8, 4) for q, c in ((-.14, '#e0607e'), (0, '#ffd76a'), (.14, '#86dfae'))]
    awning(1.5, .9, 2.55, 0, ('#2f8f96', '#fff0d8'), .3, base=(-2.98, 0, -4), yaw=math.pi / 2)
    # a bed made from a parcel box: rest here
    with A.at((.2, 0, 1.5)):
        c = '#d8a86c'; [A.box((1.5, .26, .03), (0, .13, s * .53), c, 'plaster', 1.0, bevel=.006, skip='y') for s in (-1, 1)]; [A.box((.03, .26, 1.06), (s * .735, .13, 0), c, 'plaster', 1.0, bevel=.006, skip='y') for s in (-1, 1)]; A.box((1.5, .02, .3), (0, .2, .68), mix(c, '#fff', .12), R=rotx(.75), bevel=0); A.box((1.5, .02, .3), (0, .2, -.68), c, R=rotx(-.75), bevel=0); cushion((1.36, .22, .98), (0, .13, 0), '#e0607e'); A.decal('stencil', (0, .13, .55), .24, .24)
    # the cloth bin (its lid is the first step up), the ledge with the fuse
    A.box((1.74, .98, 1.02), (2.1, .55, -9), '#3f8f86', 'metal', 1.6, bevel=.05, skip='y'); [A.box((.1, 1.06, .1), (2.1 + sx * .82, .56, -9 + sz * .47), '#8a5a3a', 'copper', .7, skip='y') for sx in (-1, 1) for sz in (-1, 1)]; A.box((1.8, .1, 1.1), (2.1, 1.15, -9), mix(LEDGE, '#3f8f86', .25), 'metal', 1.6, bevel=.03, edge=.5); A.decal('s_needle', (2.1, .62, -8.485), .55, .55); A.decal('s_needle', (1.215, .62, -9), .55, .55, -math.pi / 2)
    for i, (x, c) in enumerate(((1.45, '#e0607e'), (1.8, '#ffd76a'), (2.55, '#8f6fb8'))): A.add('soft', [[(x - .16, 1.1, -8.47), (x + .16, 1.1, -8.47)], [(x - .15, .92, -8.44), (x + .17, .92, -8.44)], [(x - .1, .74 - i * .06, -8.45), (x + .13, .8 - i * .05, -8.45)]], np.broadcast_to((0, .1, 1), (3, 2, 3)), c, 'cloth', .7, sway=[[0, 0], [.2, .2], [.5, .5]])
    stone((1.0, 2.5, 2.2), (2.45, 1.25, -14.3), '#a5614d', 'brick'); A.decal('shutter', (1.965, 1.05, -14.3), 1.5, 1.9, -math.pi / 2); A.box((.16, .1, 1.8), (1.95, 2.06, -14.3), '#e8c89a', 'wood', .7)
    with movable('FuseProp', (2.45, 2.67, -14.3), {'for': 'fuse'}): A.cyl(.1, .07, (2.45, 2.55, -14.3), '#e8b45a', layer='metal', scale=.7); A.cyl(.1, .07, (2.45, 2.87, -14.3), '#e8b45a', layer='metal', scale=.7); A.lathe([(.075, 2.58), (.085, 2.71), (.075, 2.84)], (2.45, 0, -14.3), '#ffc860', 10, group='neon')
    A.glow((2.45, 2.72, -14.3), 'yellow', .9); A.lamp((2.0, 3.0, -14.2), 'yellow', 26, .2)
    # the fuse box: cables run from it to the gate
    A.box((.22, 1.2, .84), (-2.9, 1.4, -20), '#6d849a', 'metal', 1.0, bevel=.03); A.decal('fuse', (-2.775, 1.4, -20), .74, 1.0, math.pi / 2); A.neon([(-2.74, 1.86, -20.1), (-2.74, 1.86, -19.9)], 'pink', .035, 1, .7, smooth=False)
    for k, c in enumerate(('#e0607e', '#eab04a', '#2f8f96')): A.tube([(-2.92, 2.0, -20 - k * .1), (-2.92, 2.5 + k * .1, -20.4), (-2.92, 2.62 + k * .1, -24), (-2.92, 2.5 + k * .1, -26.4), (-2.9, 2.9 + k * .05, -27.9)], .025, c, 5, 4, dens=.4)
    # the gate: a patched roller door in a tiled portal, with a clock that has stopped
    for s in (-1, 1): A.box((.42, 4.2, .5), (s * 2.8, 2.1, -27.72), '#2f7f86', 'glaze', 1.6, bevel=.03, skip='y')
    A.box((6.0, 1.3, .5), (0, 4.4, -27.72), '#a8606a', 'brick', 1.6, bevel=.03); A.box((6.1, .14, .62), (0, 3.72, -27.72), '#e8c89a', 'plaster', 1.0); A.box((6.1, .16, .66), (0, 5.1, -27.72), '#e8c89a', 'plaster', 1.0); A.quad('solid', (-3, 9, -27.9), (3, 9, -27.9), (3, 5.1, -27.9), (-3, 5.1, -27.9), '#c98d6a', layer='plaster', scale=2.6); A.lathe([(0, 0), (.62, 0), (.68, .06), (.62, .12)], (0, 5.9, -27.86), '#e8b45a', 18, R=rotx(math.pi / 2)); A.decal('clock', (0, 5.9, -27.72), 1.14, 1.14, emit=.75); A.word('bahed', (0, 4.42, -27.44), .72, 'yellow', halo=1.7)
    with movable('Gate_art', (0, 1.8, -28), {'door': 'gate'}):
        for i in range(7): A.box((5.3, .46, .2), (0, .26 + i * .5, -28), mix('#7f9aa8', ('#cf6a45', '#eab04a', '#2f8f96')[i % 3], .55 if i in (1, 4, 5) else .1), 'metal', 1.6, bevel=.05)
        for x, y, c in ((-1.4, 1.2, '#e0607e'), (1.3, .7, '#eab04a'), (.5, 2.3, '#8fc4a0')): A.box((.9, .7, .03), (x, y, -27.88), c, 'copper', .7, R=rotz(x * .1))
    with movable('GateBar', (0, 3.0, -27.8), {'for': 'gate'}): A.neon([(-2, 3.1, -27.84), (2, 3.1, -27.84)], 'pink', .035, 1, smooth=False); A.decal('s_key', (0, 1.75, -27.86), .7, .7, emit=.4)
    A.lamp((0, 3.2, -26.2), '#ffb070', 120, .3)
    # little signs of life
    for x, z, yaw, cell in ((-1.2, -8.6, .4, 'manhole'), (-.8, -18.6, 1.1, 'manhole'), (1.2, 3.9, .2, 'manhole')): A.decal(cell, (x, .006, z), .72, .72, pitch=-math.pi / 2, roll=yaw)
    for x, z in ((-1.2, -8.6), (-.8, -18.6)): A.steam.append((x, .05, z))
    for x, y, z, w, d, yaw, c in ((-2.98, 5.0, 2.6, 1.5, 3.6, math.pi / 2, None), (2.98, 6.4, -8.4, 1.9, 4.0, -math.pi / 2, '#ff9ab8'), (-2.98, 6.0, -13.6, 1.4, 3.4, math.pi / 2, '#fff0d8'), (2.98, 5.0, -22.6, 1.8, 3.0, -math.pi / 2, None), (-2.98, 4.6, -26, 1.2, 2.4, math.pi / 2, '#ffd76a')): A.ivy((x, y, z), w, d, yaw, 70, bloom=c)
    for x, z, r in ((-2.72, 1.6, .3), (2.7, -3.0, .32), (-2.7, -13.6, .3), (2.68, -22.4, .34)): A.bush((x, 3.62, z), r, 30, flowers=('#ff9ab8', '#fff0d8', '#ffd76a'), nf=8)
    A.box((.5, .5, .4), (-2.72, .25, 6.6), '#5b6d78', 'metal', .7, skip='y'); A.cyl(.16, .5, (2.75, .25, 5.0), '#cf6a45', seg=12); core = A.p[-1]; [A.leaf((2.75, .5, 5.0), (math.sin(a) * .8 - .3, 1.3, math.cos(a) * .8), .42, '#5b9c56', core, .5, .1, .4) for a in np.linspace(0, 6, 8)]
    skyline(((-3.6, -34.5, 0, 9), (-4.5, 9, math.pi / 2, 44), (4.5, -35, -math.pi / 2, 44), (5, 10.5, math.pi, 10)), 4, (11, 19), (3.5, 6), .5)
    tram('Tram0', 11.5, -14, -20, 14, -24, 30)

# ================================================================================================ little things, by name (they keep their node, so the story can move or hide them)
def shape(*names):
    def put(f):
        for n in names: LOOKS[n] = f
        return f
    return put
@shape('Cup', 'CupProp')
def _cup(s, c, col): y = c[1] - s[1] / 2; A.lathe([(.05, 0), (.095, .03), (.105, .14), (.09, .14), (.08, .05), (0, .04)], (c[0], y, c[2]), '#f0a0a8', 11, 'glaze', .7); A.tube([(c[0] + .1, y + .11, c[2]), (c[0] + .16, y + .08, c[2]), (c[0] + .1, y + .04, c[2])], .014, '#f0a0a8', 5)
@shape('Pot')
def _tea(s, c, col):
    y = c[1] - s[1] / 2
    if s[1] > .33: return
    A.lathe([(.08, 0), (.16, .05), (.17, .13), (.1, .21), (.04, .23), (.035, .27), (0, .28)], (c[0], y, c[2]), '#5fa8a4', 13, 'glaze', .7); A.tube([(c[0] + .14, y + .08, c[2]), (c[0] + .23, y + .13, c[2]), (c[0] + .26, y + .22, c[2])], .024, '#5fa8a4', 6); A.tube([(c[0] - .14, y + .17, c[2]), (c[0] - .25, y + .14, c[2]), (c[0] - .15, y + .05, c[2])], .016, '#e8b45a', 5)
@shape('Bun', 'PicnicCake')
def _bun(s, c, col):
    y = c[1] - s[1] / 2; r = min(s[0], s[2]) / 2
    if s[1] > .3: A.lathe([(0, 0), (r * 1.15, 0), (r * 1.2, .03), (.05, .035)], (c[0], y, c[2]), '#fff4e4', 14, 'glaze', .7); A.lathe([(0, .03), (r * .92, .03), (r * .95, .2), (r * .8, .25), (0, .26)], (c[0], y, c[2]), '#f3c9a0', 14, 'cloth', .7, cols=['#d99a5a', '#d99a5a', '#f3c9a0', '#ff9ab0', '#ffd0d8']); [A.ball(.035, (c[0] + r * .6 * math.sin(a), y + .28, c[2] + r * .6 * math.cos(a)), '#d9405a', seg=7, rings=4) for a in np.linspace(0, 5.24, 6)]; return
    A.ball(1, (c[0], y + .02, c[2]), '#d98f45', (r, s[1] * .95, r), 11, 6, y0=0, layer='cloth', scale=.7, cols=None); [A.box((r * 1.1, .012, .025), (c[0], y + s[1] * .93, c[2] + k * .07), '#f6dcae', R=rotz(.0) @ roty(.5), bevel=.004) for k in (-1, 0, 1)]
@shape('LoafProp', 'BasketLoaf')
def _loaf(s, c, col): y = c[1] - s[1] / 2; A.ball(1, (c[0], y + .02, c[2]), '#c97f3a', (s[0] / 2, s[1] * .95, s[2] / 2), 13, 6, y0=0, layer='cloth', scale=.7); [A.box((.03, .02, s[2] * .6), (c[0] + k * s[0] * .2, y + s[1] * .9, c[2]), '#f6dcae', R=roty(.5), bevel=.006) for k in (-1, 0, 1)]
@shape('Dough')
def _dough(s, c, col): A.ball(1, (c[0], c[1] - s[1] / 2, c[2]), '#f6e6c8', (s[0] / 2, s[1], s[2] / 2), 13, 6, y0=0, layer='cloth', scale=.7)
@shape('Dust')
def _dust(s, c, col): A.ball(1, c, '#fff6e6', (s[0] / 2, .012, s[2] / 2), 11, 3, y0=0)
@shape('TrayProp')
def _tray(s, c, col): A.box(s, c, '#7f98a8', 'metal', .7, bevel=.012); [A.ball(.075, (c[0] + i * .2, c[1] + .06, c[2] + j * .12), '#f6e6c8', (1, .7, 1), 9, 5) for i in (-1, 0, 1) for j in (-1, 1)]
@shape('Basket')
def _basket(s, c, col):
    w, h, d = s; y = c[1] - h / 2; A.lathe([(w * .36, 0), (w * .46, h * .5), (w * .5, h), (w * .44, h), (w * .38, h * .3), (0, h * .25)], (c[0], y, c[2]), '#c08a4a', 14, 'cloth', .7); A.tube([(c[0] - w * .47, y + h, c[2]), (c[0] - w * .3, y + h + w * .5, c[2]), (c[0] + w * .3, y + h + w * .5, c[2]), (c[0] + w * .47, y + h, c[2])], .025, '#8a5a3a', 6)
    if w > .7: [yarn(c[0] + q * .15, y + h * .9, c[2] + p * .1, .15, k) for q, p, k in ((-1, .6, '#e0607e'), (1, .5, '#eab04a'), (0, -1, '#2f8f96'))]
@shape('LogBasket')
def _logs(s, c, col): w, h, d = s; y = c[1] - h / 2; A.box((w, h, d), c, '#a8703f', 'cloth', .7, bevel=.05, skip='y'); [A.lathe([(0, -.4), (.09, -.4), (.09, .4), (0, .4)], (c[0], y + h + .02 + (abs(k) < 2) * .02, c[2] + k * .13), '#8a5a3a', 8, 'wood', .7, R=rotz(math.pi / 2), cols=['#e8c89a'] * 1 + ['#8a5a3a'] * 2 + ['#e8c89a']) for k in (-2, -1, 1, 2)]
@shape('LogProp')
def _log(s, c, col): A.lathe([(0, -.25), (.1, -.25), (.1, .25), (0, .25)], c, '#8a5a3a', 10, 'wood', .7, R=rotz(math.pi / 2), cols=['#f0d9a8', '#8a5a3a', '#8a5a3a', '#f0d9a8'])
@shape('Ash')
def _ash(s, c, col): [A.lathe([(0, -.4), (.07, -.4), (.07, .4), (0, .4)], (c[0], c[1] + k * .02, c[2] + k * .03), '#4a3a44', 8, 'wood', .7, R=roty(k * .3) @ rotz(math.pi / 2)) for k in (-1, 1)]
@shape('Fire', 'OvenFire')
def _fire(s, c, col):
    v = s[0] < s[2]
    for i, (o, h, r, k) in enumerate(((-.26, .42, .11, '#ff7a3a'), (0, .66, .15, '#ff9a3a'), (.26, .46, .12, '#ff7a3a'), (-.1, .36, .08, '#ffe08a'), (.12, .4, .09, '#ffe08a'))): A.lathe([(0, 0), (r, h * .22), (r * .75, h * .5), (r * .25, h * .82), (0, h)], (c[0] + (.03 if v else o), c[1] - .3, c[2] + (o if v else .05 * (i > 2))), k, 8, group='neon', sway=.5)
@shape('FireTip', 'FireSpark', 'OvenGlow')
def _spark(s, c, col): A.ball(.03, c, '#ffd48a', seg=6, rings=4, group='neon', sway=.9)
@shape('Saucer')
def _saucer(s, c, col): A.lathe([(0, 0), (.3, 0), (.44, .07), (.42, .085), (.28, .025), (0, .025)], (c[0], .01, c[2]), '#7fc4c0', 18, 'glaze', .7)
@shape('SaucerMilk')
def _milk(s, c, col): A.lathe([(.36, .062), (0, .066)], (c[0], .01, c[2]), '#fffaf0', 18, 'glaze', .7)
@shape('Covered', 'BlanketProp')
def _blanket(s, c, col):
    for i, k in enumerate(('#8f6fb8', '#e8a0b8', '#8f6fb8')): A.box((s[0], s[1] / 3 + .015, s[2]), (c[0], c[1] - s[1] / 2 + (i + .5) * s[1] / 3, c[2]), k, 'cloth', .7, bevel=min(.04, s[1] / 7))
    if s[0] > 1: A.quad('solid', (c[0] - s[0] / 2, c[1], c[2] + s[2] / 2 + .01), (c[0] + s[0] / 2, c[1], c[2] + s[2] / 2 + .01), (c[0] + s[0] / 2, .12, c[2] + s[2] / 2 + .1), (c[0] - s[0] / 2, .12, c[2] + s[2] / 2 + .1), '#8f6fb8', layer='cloth')
@shape('Sack')
def _sack(s, c, col): w, h, d = s; y = c[1] - h / 2; A.lathe([(0, 0), (w * .46, 0), (w * .54, h * .3), (w * .5, h * .8), (w * .3, h), (0, h)], (c[0], y, c[2]), '#efe0c0', 14, 'cloth', .7, wobble=.03); A.decal('s_bread', (c[0] - w * .54, y + h * .48, c[2]), .34, .34, -math.pi / 2)
@shape('BookProp', 'GapBook')
def _book(s, c, col): A.box(s, c, '#d9566a', 'cloth', .7, bevel=.012); A.box((s[0] * .96, s[1] * .6, s[2] * 1.02), c, '#fff4e4', bevel=0); A.box((s[0] * 1.02, s[1] * 1.03, .03), (c[0], c[1], c[2] - s[2] * .2), '#eab04a', 'metal', .7, bevel=.004)
@shape('Gap')
def _gap(s, c, col): A.box(s, c, '#2b1c1e', bevel=0)
@shape('CandleProp')
def _candle(s, c, col): y = c[1] - s[1] / 2; A.lathe([(0, 0), (.11, 0), (.12, .03), (.05, .035)], (c[0], y, c[2]), '#e8b45a', 12, 'metal', .7); A.lathe([(.05, .03), (.05, .24), (0, .245)], (c[0], y, c[2]), '#fff4e4', 10); A.lathe([(0, .25), (.022, .28), (0, .35)], (c[0], y, c[2]), '#ffc060', 7, group='neon')
@shape('Steam')
def _steam(s, c, col): A.lathe([(.05, 0), (.095, .03), (.105, .14), (.09, .14), (0, .1)], (c[0], .62, c[2]), '#f0a0a8', 11, 'glaze', .7); [A.tube([(c[0] + k, .8, c[2]), (c[0] + k + .04, .92, c[2]), (c[0] + k - .03, 1.04, c[2]), (c[0] + k + .02, 1.18, c[2])], .009, '#fff4e4', 4, 3, group='neon', sway=.6) for k in (-.04, .04)]
@shape('LampShadeOff', 'LampShadeOn')
def _shade(s, c, col):
    lit = col is not None and not (isinstance(col, str) and col == PAL['dark']) and s[0] > .7 and s[1] > .6
    A.lathe([(.4, -.24), (.24, .22), (.0, .25)], c, '#ffd48a' if lit else '#6a5a78', 16, 'cloth', .7, group='neon' if lit else 'solid'); A.lathe([(.41, -.26), (.42, -.22), (.405, -.2)], c, '#e8b45a', 16)
@shape('BoatProp', 'BoatOnWater')
def _boat(s, c, col):
    k = s[0] / .5; x, y, z = c[0], c[1] - s[1] / 2, c[2]; w = '#fff6e6'
    for q in (-1, 1): A.quad('soft', (x - .27 * k, y + .13 * k, z), (x + .27 * k, y + .13 * k, z), (x + .15 * k, y, z + q * .06 * k), (x - .15 * k, y, z + q * .06 * k), w, n=(0, .3, q)); A.quad('soft', (x - .27 * k, y + .13 * k, z), (x + .27 * k, y + .13 * k, z), (x + .15 * k, y + .05 * k, z + q * .12 * k), (x - .15 * k, y + .05 * k, z + q * .12 * k), '#f7dfe0', n=(0, .5, q))
    A.quad('soft', (x, y + .32 * k, z), (x, y + .32 * k, z), (x + .13 * k, y + .08 * k, z), (x - .13 * k, y + .08 * k, z), '#e0607e', n=(0, .2, 1))
@shape('PlankProp', 'PlankOn')
def _plank(s, c, col): n = 3 if s[0] > 2 else 1; [A.box((s[0], s[1], s[2] / n - .02), (c[0], c[1], c[2] + (i - (n - 1) / 2) * s[2] / n), mix('#d9a468', '#b07a48', .3 * i), 'wood', 1.0, bevel=.012) for i in range(n)]
@shape('CrumbProp')
def _crumb(s, c, col): A.box(s, c, '#d9a86c', 'cloth', .7, bevel=.03, taper=-.12); A.decal('s_bread', (c[0], c[1], c[2] + s[2] / 2 + .012), .17, .17)
@shape('Duck')
def _duck(s, c, col): y = c[1] - .13; A.ball(1, (c[0], y + .1, c[2]), '#fff2d0', (.16, .13, .24), 11, 7); A.lathe([(.05, 0), (0, .15)], (c[0], y + .14, c[2] + .2), '#fff2d0', 7, R=rotx(.9)); [A.ball(1, (c[0] + k * .14, y + .12, c[2] + .02), '#e8d4a0', (.045, .08, .16), 8, 5) for k in (-1, 1)]
@shape('DuckHead')
def _dhead(s, c, col): A.ball(.09, c, '#5fae86', seg=10, rings=7); A.lathe([(.035, 0), (.03, .07), (0, .1)], (c[0], c[1] - .015, c[2] - .08), '#ff9a3a', 7, R=rotx(-math.pi / 2)); [A.ball(.014, (c[0] + k * .065, c[1] + .03, c[2] - .055), '#2a1f3a', seg=6, rings=4) for k in (-1, 1)]
@shape('Pad')
def _pad(s, c, col): A.lathe([(.27, 0), (.28, .02), (0, .012)], (c[0], c[1], c[2]), '#6fae6a', 13, 'moss', .7, a0=.3, a1=6.1); A.blossom((c[0] + .06, c[1] + .06, c[2]), .11, '#ffc0d8', A.p[-1])
@shape('LampOff')
def _loff(s, c, col): A.lathe([(.05, -.2), (.16, -.1), (.17, .08), (.06, .2), (0, .2)], c, '#6a6078', 12, 'cloth', .7)
@shape('LampProp', 'LampOn')
def _lon(s, c, col): r = s[0] / 2; A.lathe([(r * .4, -r), (r, -r * .45), (r, r * .45), (r * .4, r)], c, col if r < .22 else '#ffc86a', 13, group='neon'); [A.lathe([(r * .45, 0), (r * .45, .04), (0, .045)], (c[0], c[1] + y, c[2]), '#8a4a3a', 10, 'wood', .7) for y in (-r - .03, r)]
@shape('Picnic')
def _cloth(s, c, col): A.box((s[0], .03, s[2]), (c[0], .03, c[2]), '#e0607e', 'cloth', 1.0, bevel=.01); A.decal('check', (c[0], .055, c[2]), s[0] - .3, s[2] - .3, pitch=-math.pi / 2, sub=(0, 0, 1, 1)); [A.lathe([(0, 0), (.14, 0), (.17, .025), (0, .02)], (c[0] + x, .06, c[2] + z), '#fff4e4', 12, 'glaze', .7) for x, z in ((-.9, .5), (.9, .5), (0, .8), (-.8, -.6), (.8, -.6))]
@shape('PicnicCandle')
def _pc(s, c, col): A.lathe([(.02, -.12), (.02, 0), (0, .005)], c, '#fff4e4', 7); A.lathe([(0, 0), (.02, .03), (0, .09)], c, '#ffc060', 7, group='neon')

# ================================================================================================ rooms
def room(wall, panel, floor_, window, seed=1, ceil='#c9a07a', layer='plaster', back=True, trim='#8a5a3a', zb=-11.3):
    """An indoor place 16 x 20.6 m: panelled walls, beams, a round window in the left wall. The ceiling lets the light of the bake through, as if from skylights."""
    ground(*floor_); R = random.Random(seed); x0, x1, z1, H = -8.0, 8.0, 9.3, 4.9
    def side(base, yaw, L, hole=None, gap=None):
        with A.at(base, yaw):
            spans = [(0, L)] if not gap else [(0, gap[0]), (gap[1], L)]
            for a, b in spans:
                k = max(1, round((b - a) / 5)); cuts = [a + (b - a) * i / k for i in range(k + 1)]
                for u, v in zip(cuts, cuts[1:]):
                    if hole and u < hole[0] < v or hole and v < hole[0] < u:
                        h0, y0, r = hole; A.quad('solid', (u, H, 0), (h0 - r, H, 0), (h0 - r, 1.1, 0), (u, 1.1, 0), wall, layer=layer, scale=2.6); A.quad('solid', (h0 + r, H, 0), (v, H, 0), (v, 1.1, 0), (h0 + r, 1.1, 0), wall, layer=layer, scale=2.6); A.quad('solid', (h0 - r, H, 0), (h0 + r, H, 0), (h0 + r, y0 + r, 0), (h0 - r, y0 + r, 0), wall, layer=layer, scale=2.6); A.quad('solid', (h0 - r, y0 - r, 0), (h0 + r, y0 - r, 0), (h0 + r, 1.1, 0), (h0 - r, 1.1, 0), wall, layer=layer, scale=2.6)
                    else: A.quad('solid', (u, H, 0), (v, H, 0), (v, 1.1, 0), (u, 1.1, 0), wall, layer=layer, scale=2.6)
                A.quad('solid', (a, 1.12, .05), (b, 1.12, .05), (b, 0, .05), (a, 0, .05), panel, layer='wood', scale=1.6, dens=1.2); n = max(1, round((b - a) / 1.1))
                for i in range(n): w = (b - a) / n; A.box((w - .24, .66, .03), (a + (i + .5) * w, .58, .06), mix(panel, '#fff0d0', .14), 'wood', 1.0, bevel=.02, skip='z')
                A.box((b - a, .09, .13), ((a + b) / 2, 1.14, .05), trim, 'wood', 1.0, bevel=.02, skip='xXz'); A.box((b - a, .16, .1), ((a + b) / 2, .08, .05), trim, 'wood', 1.0, bevel=.02, skip='xXyz'); A.box((b - a, .2, .2), ((a + b) / 2, H - .1, .06), trim, 'wood', 1.0, bevel=.03, skip='xXyzY')
    side((x0, 0, z1), math.pi / 2, z1 - zb, hole=(7.3, 2.8, 1.12)); side((x1, 0, zb), -math.pi / 2, z1 - zb); side((x1, 0, z1), math.pi, 16); side((x0, 0, zb), 0, 16, gap=(6, 10) if back == 'door' else None)
    # the round window
    o = A.cast; A.cast = False; A.decal(window, (-8.02, 2.8, 2.0), 2.3, 2.3, math.pi / 2, .95); A.cast = o
    with A.at((-8.0, 2.8, 2.0), math.pi / 2):
        for i in range(20): a, b = i * math.pi / 10, (i + 1) * math.pi / 10; A.quad('solid', (1.24 * math.cos(b), 1.24 * math.sin(b), .1), (1.24 * math.cos(a), 1.24 * math.sin(a), .1), (1.02 * math.cos(a), 1.02 * math.sin(a), .1), (1.02 * math.cos(b), 1.02 * math.sin(b), .1), trim, layer='wood', n=(0, 0, 1)); A.quad('solid', (1.24 * math.cos(b), 1.24 * math.sin(b), 0), (1.24 * math.cos(a), 1.24 * math.sin(a), 0), (1.24 * math.cos(a), 1.24 * math.sin(a), .1), (1.24 * math.cos(b), 1.24 * math.sin(b), .1), trim, layer='wood', n=(math.cos(a), math.sin(a), 0))
        for q in (0, 1): pts = [(-1.6, -1.6), (-1.0, -1.6)]; 
        for sx in (-1, 1):
            for sy in (-1, 1): A.quad('solid', *([(sx * 1.13 if sx < 0 else .8, sy * 1.13 if sy > 0 else -.8, .01), (-.8 if sx < 0 else 1.13, sy * 1.13 if sy > 0 else -.8, .01), (-.8 if sx < 0 else 1.13, .8 if sy > 0 else -1.13, .01), (-1.13 if sx < 0 else .8, .8 if sy > 0 else -1.13, .01)]), wall, layer=layer, scale=2.6)
        A.box((2.7, .1, .34), (0, -1.36, .16), trim, 'wood', 1.0, bevel=.03)
        for i, xx in enumerate((-.9, -.2, .7)): A.lathe([(.07, 0), (.1, .16), (.105, .18), (.0, .16)], (xx, -1.31, .18), ('#cf6a45', '#2f8f96', '#e8c89a')[i], 10, 'glaze', .7); core = A.p[-1]; [A.leaf((xx, -1.15, .18), (math.sin(a) * .7, 1, math.cos(a) * .7), .24, '#6fa858', core, .5, .1, .3) for a in np.linspace(0, 5.2, 6)]
    # ceiling and beams
    A.cast = False; A.quad('solid', (x0, H, z1), (x1, H, z1), (x1, H, zb), (x0, H, zb), ceil, layer='wood', scale=2.6, n=(0, -1, 0), dens=.6); A.cast = o
    for i in range(5): z = zb + 2.1 + i * 4.1; A.box((16, .3, .26), (0, H - .16, z), trim, 'wood', 1.6, bevel=.03, skip='xXY', dens=.7); [A.box((.2, .9, .2), (s * 7.75, H - .62, z), trim, 'wood', 1.0, R=rotz(s * .7), bevel=.02) for s in (-1, 1)]
def picture(x, y, z, yaw, cell, w=.7):
    a, b = CELLS[cell][2:]; h = w * b / a; A.box((w + .12, h + .12, .05), (x, y, z), '#e8b45a', 'wood', .7, R=roty(yaw), bevel=.015); A.decal(cell, (x + math.sin(yaw) * .035, y, z + math.cos(yaw) * .035), w, h, yaw)
def wall_shelf(x, y, z, yaw, w=2.0, seed=1, kind='jars'):
    R = random.Random(seed)
    with A.at((x, y, z), yaw):
        A.box((w, .05, .3), (0, 0, .15), '#a8703f', 'wood', 1.0, bevel=.012); [A.tube([(q * w * .38, 0, .26), (q * w * .38, -.12, .12), (q * w * .38, -.24, .01)], .014, '#3f4d5a', 5) for q in (-1, 1)]; q = -w / 2 + .14
        while q < w / 2 - .1:
            r = .06 + R.random() * .05; h = .14 + R.random() * .2; c = R.choice(('#2f8f96', '#cf6a45', '#eab04a', '#e58a9e', '#8f6fb8', '#7fb35c', '#fff0d8'))
            if kind == 'books': h += .1; A.box((r * .9, h, .2), (q, h / 2 + .03, .15), c, 'cloth', .7, R=None, bevel=.01); q += r * .95
            elif kind == 'yarn': yarn(q, .03, .15, r * 1.2, c, True); q += r * 2.6
            else: A.lathe([(r * .8, 0), (r, h * .2), (r, h * .7), (r * .6, h * .85), (r * .66, h), (0, h)], (q, .025, .15), c, 10, 'glaze', .7); q += r * 2.4
def pendant(x, z, y=3.2, col='#2f7f86', power=110, warm='#ffd0a0'): A.tube([(x, 4.9, z), (x, y + .3, z)], .012, '#2a2440', 4, 1, smooth=False, dens=.2); A.lathe([(.34, 0), (.26, .16), (.08, .26), (.05, .34), (0, .34)], (x, y, z), col, 16, 'metal', .7); A.ball(.09, (x, y + .03, z), '#ffd48a', seg=9, rings=6, group='neon'); A.glow((x, y, z), 'yellow', 1.5, .8); A.lamp((x, y - .1, z), warm, power, .2)
def door_leaf(col, lamp_, cell):
    """The door at the back of a room: two leaves in an arched frame."""
    zb = -11.3
    A.quad('solid', (-2, 4.9, zb), (2, 4.9, zb), (2, 3.0, zb), (-2, 3.0, zb), '#c9a0a0', layer='plaster', scale=2.6); A.box((4.5, .24, .26), (0, 3.1, zb + .06), '#8a5a3a', 'wood', 1.0, bevel=.03); [A.box((.26, 3.1, .26), (s * 2.1, 1.55, zb + .06), '#8a5a3a', 'wood', 1.0, bevel=.03, skip='y') for s in (-1, 1)]; A.word('bah', (0, 3.72, zb + .04), .5, lamp_, halo=1.5); A.lamp((0, 3.2, zb + 1.2), 'yellow', 60, .2)
    with movable('Gate_art', (0, 1.5, -11.3), {'door': 'gate'}):
        for s in (-1, 1): A.box((1.94, 2.94, .1), (s * .98, 1.5, -11.3), col, 'wood', 1.6, bevel=.03); [A.box((1.4, h, .05), (s * .98, y, -11.24), mix(col, '#fff0d0', .16), 'wood', 1.0, bevel=.025) for y, h in ((.62, .8), (2.05, 1.4))]; A.decal(cell, (s * .98, 2.1, -11.205), .66, .66); A.ball(.06, (s * .18, 1.3, -11.2), '#e8b45a', seg=9, rings=5, layer='metal')
INDOOR = {'near': 12, 'far': 60, 'indoor': 1}

# ------------------------------------------------ 1. Tetto: late sunset, a roof garden above the city
SKIP['rooftop'] = {'Parapet*', 'Gutter', 'AC', 'ACfan', 'SignPost*', 'Sign'}
SKY['rooftop'] = {'zenith': '#7f9be0', 'horizon': '#ffb08a', 'ground': '#7a5a78', 'power': .8, 'sun': ((.75, -.5, .55), '#ffb070', 3.0, .12), 'lamps': 4.0, 'neon': 8, 'panes': 1.4,
    'look': {'sky': ['#4a62b8', '#e08aa0', '#ffc488'], 'fog': '#e8a08c', 'near': 16, 'far': 74, 'ka': 1.0, 'kb': 1.0, 'sun': '#ffc890', 'sunI': 1.5}}
def rooftop():
    ground('hex', 1.6, '#e0b490', (2, 4), 1.4); w = FLOOR['w']
    def wall(x0, z0, x1, z1):                                                                    # parapet: brick with a coping of light stone and little tiles
        L = math.hypot(x1 - x0, z1 - z0); al = abs(x1 - x0) > abs(z1 - z0); n = max(1, round(L / 4))
        for i in range(n): t = (i + .5) / n; c = (x0 + (x1 - x0) * t, .46, z0 + (z1 - z0) * t); A.box((L / n, .92, .4) if al else (.4, .92, L / n), c, mix('#c9826a', '#a8606a', (i % 3) * .3), 'brick', 1.6, bevel=0, skip='y')
        A.box((L + .1, .12, .52) if al else (.52, .12, L + .1), ((x0 + x1) / 2, .96, (z0 + z1) / 2), '#e8d0b0', 'plaster', 1.0, bevel=.03)
    wall(-9.2, -18.5, -9.2, 10.5); wall(9.2, -18.5, 9.2, 10.5); wall(-9.4, 10.2, 9.4, 10.2); wall(-9, -18.2, -1.5, -18.2); wall(1.5, -18.2, 9, -18.2)
    A.box((3.0, .1, .7), (0, .05, -18.3), '#5f8f86', 'copper', 1.0); [A.box((.12, 1.5, .12), (s * 1.42, .75, -18.2), '#e0607e', 'metal', .7) for s in (-1, 1)]; A.word('ec', (0, 1.75, -18.2), .5, 'cyan', halo=1.6); A.tube([(-1.42, 1.5, -18.2), (0, 1.35, -18.2), (1.42, 1.5, -18.2)], .02, '#2a2440', 5)
    # the still warm machine in the middle: a patched ventilation chest
    A.box((3.1, 1.3, 1.4), (0, .69, -9), '#5f8f96', 'metal', 1.6, bevel=.06, skip='y'); A.box((3.2, .1, 1.5), (0, 1.35, -9), LEDGE, 'metal', 1.6, bevel=.03); [A.box((1.1, .07, .04), (-.8, .4 + i * .15, -8.285), '#2f4a58', 'metal', .7, bevel=.01) for i in range(5)]; A.box((.8, .7, .04), (.85, .72, -8.29), '#e0607e', 'copper', .7); A.decal('s_button', (.85, .72, -8.26), .52, .52); A.lathe([(.42, 0), (.44, .1), (.38, .12), (.36, .04), (0, .04)], (0, 1.4, -9), '#3f4d5a', 16, 'metal', .7); [A.box((.66, .02, .1), (0, 1.47, -9), '#c9d6dc', 'metal', .7, R=roty(a), bevel=.004) for a in (0, 1.05, 2.1)]; A.steam.append((0, 1.5, -9))
    # the shop sign seen from behind the roofs
    [A.box((.12, 2.9, .12), (x, 1.45, -13), '#3f4d5a', 'metal', .7, skip='y') for x in (1.8, 5.2)]; A.box((3.9, .06, .06), (3.5, 2.05, -13), '#3f4d5a'); A.word('hecla', (3.5, 2.6, -13), 1.0, 'pink', halo=2.4); A.lamp((3.5, 2.6, -12), 'pink', 60, .5)
    # water tank on legs, chimneys, a pigeon loft and a glass shed beyond the wall
    with A.at((-12.6, -1, -12)): A.lathe([(1.7, 3.2), (1.75, 3.3), (1.75, 6.2), (1.85, 6.3), (.2, 7.4), (0, 7.45)], (0, 0, 0), '#b8683f', 18, 'wood', 1.6, cols=['#8a5a3a', '#b8683f', '#b8683f', '#5f8f86', '#5f8f86', '#5f8f86']); [A.lathe([(1.76, y), (1.8, y + .05), (1.76, y + .1)], (0, 0, 0), '#3f4d5a', 18, 'metal') for y in (3.8, 4.8, 5.8)]; [A.box((.2, 4.4, .2), (sx * 1.15, 1.1, sz * 1.15), '#5a4038', 'wood', 1.0) for sx in (-1, 1) for sz in (-1, 1)]; A.decal('s_drop', (1.3, 4.8, 1.3), 1.1, 1.1, math.pi / 4)
    for x, z, h, c in ((11.2, -9, 3.6, '#c9826a'), (12.2, -7.2, 2.6, '#a8606a'), (-11.4, 1.5, 2.7, '#c9826a'), (11.4, 6, 2.4, '#b8705a')): A.box((1.0, h, .8), (x, h / 2, z), c, 'brick', 1.6, bevel=.02); A.box((1.16, .16, .96), (x, h, z), '#e8d0b0', 'plaster'); [A.lathe([(.14, 0), (.12, .4), (.17, .46)], (x + q, h + .06, z), '#cf6a45', 9) for q in (-.24, .24)]; A.steam.append((x + .24, h + .5, z))
    for i, (x, z, y, W, yaw) in enumerate(((-6.2, 9.9, 2.6, 4, 0), (-9.0, -3, 2.3, 5, math.pi / 2))):
        R = random.Random(i + 9)
        with A.at((x, 0, z), yaw): [A.box((.08, 2.7, .08), (s * W / 2, 1.35, 0), '#5a4038', 'wood', .7) for s in (-1, 1)]; laundry_line(0, y, W, R, 0)
    for x, z, w_, dr, yaw, b in ((-8.98, 3.0, 3.4, .75, math.pi / 2, '#ff9ab8'), (8.98, -6, 4.2, .8, -math.pi / 2, '#ffd76a'), (6, 9.98, 4, .7, math.pi, '#fff0d8')): A.ivy((x, .98, z), w_, dr, yaw, 60, bloom=b)
    for i, (x, z, r) in enumerate(((8.1, 8.6, .55), (-8.1, 9.0, .6), (8.3, -16.6, .7), (-8.2, -16.8, .7), (-8.3, -5.2, .45))): A.lathe([(.3, 0), (.42, .4), (.46, .42), (.4, .44), (0, .4)], (x, 0, z), ('#2f8f96', '#cf6a45')[i % 2], 12, 'glaze', .7); A.bush((x, .4 + r * .7, z), r, 46, flowers=('#ff9ab8', '#fff0d8', '#ffd76a'), nf=10)
    A.quad('solid', (-9.4, -.02, -18.4), (9.4, -.02, -18.4), (9.4, -7, -18.5), (-9.4, -7, -18.5), '#a8606a', layer='brick', scale=2.6)
    skyline(((-24, -34, 0, 48), (-22, 12, math.pi / 2, 46), (22, -34, -math.pi / 2, 46), (24, 22, math.pi, 48)), 11, (-1, 7), (4, 8), .5, base=-10); skyline(((-40, -52, 0, 80),), 12, (6, 17), (6, 10), .4, base=-10)
    tram('Tram0', 6.5, -24, -26, 24, -22, 34); tram('Tram1', 9.5, 26, -40, -26, -36, 44, 12, '#2f8f96')

# ------------------------------------------------ 3. Mercato delle Lanterne: a covered square, evening of a feast
SKIP['market'] = {'Wall*', 'Mural*', 'Balcony', 'Arch*'}
SKY['market'] = {'zenith': '#8fa8f0', 'horizon': '#ffc0a0', 'ground': '#8a7888', 'power': .95, 'sun': ((.5, -.7, -.6), '#ffd0a0', 1.1, .25), 'lamps': 4.2, 'neon': 10, 'panes': 1.6,
    'look': {'sky': ['#3a56a8', '#b888b8', '#ffb890'], 'fog': '#d4a498', 'near': 16, 'far': 74, 'ka': 1.15, 'kb': 1.0, 'sun': '#ffd8b0', 'sunI': .9}}
def market():
    ground('paving', 2.6, '#dcc4a4', (4, 4), 1.2)
    for r0, r1, c in ((2.5, 2.9, '#e8c89a'), (4.6, 4.8, '#2f8f96')): [A.quad('solid', (r1 * math.sin(b), .006, 3 + r1 * math.cos(b)), (r1 * math.sin(a), .006, 3 + r1 * math.cos(a)), (r0 * math.sin(a), .006, 3 + r0 * math.cos(a)), (r0 * math.sin(b), .006, 3 + r0 * math.cos(b)), c, layer='majolica', scale=.7, n=(0, 1, 0)) for a, b in ((i * math.pi / 14, (i + 1) * math.pi / 14) for i in range(28))]
    facade((-15, 0, 17), math.pi / 2, 34, 9, '#c98d6a', 21, '#2f7f86', 3.0, doors=((4.5, 'door0'), (13.0, 'door2'), (24, 'door1')), signs=((8.6, 2.25, 'shop0', 1.7), (18.6, 2.25, 'shop6', 1.7)))
    facade((15, 0, -17), -math.pi / 2, 34, 9, '#a87a8c', 22, '#7a4a78', 3.0, doors=((17, 'door3'),), signs=((14, 2.6, 'shop4', 1.8), (21, 2.25, 'shop1', 1.7)))
    facade((15, 0, 17), math.pi, 30, 9, '#c9a070', 23, '#a5506a', 3.0, doors=((6, 'door1'), (22, 'door0')), signs=((11, 2.25, 'shop3', 1.9), (17, 2.25, 'shop7', 1.9))); facade((-15, 0, -17), 0, 30, 9, '#b8707a', 24, '#2f7f86', 3.0, doors=((4.4, 'door2'), (25.4, 'door3')), signs=((22, 2.25, 'shop5', 1.7),))
    # the mural wall: chalk outlines first, colours when Pip has painted it
    A.box((8.2, 3.6, .1), (0, 1.9, -16.93), '#e8dcc8', 'plaster', 1.6); [A.box((8.5, .14, .2), (0, y, -16.9), '#8a5a3a', 'wood', 1.0) for y in (.08, 3.74)]; [A.box((.14, 3.8, .2), (s * 4.2, 1.9, -16.9), '#8a5a3a', 'wood', 1.0) for s in (-1, 1)]
    for i in range(9): x = -3.5 + i * .85; h = .6 + (i * 7 % 5) * .28; A.tube([(x - .32, .4, -16.86), (x - .32, .4 + h, -16.86), (x + .32, .4 + h, -16.86), (x + .32, .4, -16.86)], .012, '#8a7a9a', 4, 1, smooth=False, dens=.3)
    with movable('MuralArt', (0, 1.9, -16.88), {'for': 'mural_done'}): A.decal('mural', (0, 1.9, -16.85), 7.8, 3.3, emit=.25)
    # the way on: a vaulted passage in the right wall
    with A.at((14.94, 0, -8), -math.pi / 2):
        A.quad('decal', (-2.0, 3.0, .03), (2.0, 3.0, .03), (2.0, 0, .03), (-2.0, 0, .03), '#8f7ab0', uv0=[[(15.4 / 16, 5.45 / 8)] * 2, [(14.5 / 16, 5.95 / 8)] * 2]); arch(-2.15, 2.15, .06, 1.6, .3, '#a5614d', .16, 3.95, n=14); [A.box((.4, 1.7, .3), (s * 2.3, .85, .1), '#2f7f86', 'glaze', 1.0, skip='y') for s in (-1, 1)]; A.word('ig', (0, 4.35, .1), .55, 'yellow', halo=1.6); A.lamp((0, 2.4, 1.2), 'yellow', 90, .3)
    # the balcony above the crates
    stone((3.2, 2.4, 3.0), (13.0, 1.2, 10), '#c98d6a', 'brick'); A.box((3.3, .1, 3.1), (13, 2.36, 10), LEDGE, 'plaster', 1.0, bevel=.03); A.decal('shop2', (11.385, 1.3, 10), 2.0, 1.0, -math.pi / 2)
    # cloth roofs hung between the houses, bunting and a fountain-like lamp in the open middle of the square
    for i, (x, z, w, d, y, c) in enumerate(((-9.5, -7.5, 7, 6, 5.0, '#e0607e'), (9.5, -12.5, 8, 5, 5.2, '#2f8f96'), (-9.5, 11, 7, 6, 5.3, '#eab04a'), (10, 5, 7, 6, 5.0, '#8f6fb8'))):
        P = np.zeros((6, 7, 3))
        for a in range(6):
            for b in range(7): u, v = b / 6, a / 5; P[a, b] = (x + (u - .5) * w, y - .9 * math.sin(math.pi * u) * (.5 + .5 * math.sin(math.pi * v)) + .3 * (v - .5), z + (v - .5) * d)
        K = np.zeros((6, 7, 3)); K[:] = rgb(c); K[:, 1::2] = rgb('#fff0d8'); A.add('soft', P, np.broadcast_to((0, 1, 0), P.shape), K, 'cloth', 1.0, sway=.35); [A.tube([(x + sx * w / 2, y + .1, z + sz * d / 2), (x + sx * (w / 2 + 2.2), y + 1.5, z + sz * (d / 2 + 1))], .01, '#c9a98a', 4, 1, smooth=False, dens=.2) for sx in (-1, 1) for sz in (-1, 1)]
    for i, z in enumerate((-9, 0, 9)):
        R = random.Random(i + 40)
        for k in range(26): x = -14.6 + k * 1.14; y = 5.9 - .9 * math.sin(math.pi * k / 25); A.add('soft', [[(x, y, z), (x + .5, y, z)], [(x + .25, y - .5, z), (x + .25, y - .5, z)]], np.broadcast_to((0, .2, 1), (2, 2, 3)), R.choice(('#e0607e', '#eab04a', '#2f8f96', '#fff0d8', '#8f6fb8')), 'cloth', .7, sway=[[.1, .1], [.7, .7]])
        A.tube([(-15, 5.95, z), (0, 5.0, z), (15, 5.95, z)], .012, '#fff0d8', 4, 8, dens=.15)
    for x, z in ((-13.9, 5.5), (-13.9, -7.6), (13.9, 2.2), (4.6, -16.2), (-5.0, -16.2), (-13.9, 14.6), (13.9, 14.4), (7, 16), (-6, 16)): A.lathe([(.3, 0), (.4, .42), (.44, .44), (.36, .46), (0, .42)], (x, 0, z), '#cf6a45', 12, 'glaze', .7); A.bush((x, .85, z), .48, 34, flowers=('#ff9ab8', '#ffd76a'), nf=8)
    for x, z, s in ((-14.96, 7, 1), (14.96, -4, -1), (-14.96, -5, 1), (14.96, 6.4, -1)): street_lamp(x, z, 3.1, s, 90)
    for i, x in enumerate(range(-12, 13, 4)): [A.lamp((x, 3.1, z), ('#ffc070', '#ffb080', '#ffd8a0')[(i + j) % 3], 44, .2) for j, z in enumerate((-12, -4, 4, 12)) if (i + j) % 2 == 0]
    skyline(((-17, -18.5, 0, 34), (-18.5, 18, math.pi / 2, 36), (18.5, -18, -math.pi / 2, 36), (17, 18.5, math.pi, 34)), 14, (10, 18), (4, 7), .5); tram('Tram0', 11, -18, -8, 18, 2, 30)

# ------------------------------------------------ 4. Sotterraneo: a vaulted cistern, mushrooms and violet lamps
SKIP['undercroft'] = {'Wall*', 'Block?', 'BlockL', 'BlockR', 'Ladder'}
SKY['undercroft'] = {'zenith': '#5f8fb0', 'horizon': '#4f7f98', 'ground': '#3a4a6a', 'power': .8, 'sun': None, 'lamps': 4.6, 'neon': 14, 'panes': 1.5,
    'look': {'sky': ['#1c2c4a', '#24405c', '#2f5a6c'], 'fog': '#33546e', 'near': 8, 'far': 46, 'ka': 1.25, 'kb': 1.2, 'sun': '#a8d8e8', 'sunI': .5, 'indoor': 1}}
WET['undercroft'] = .7
def undercroft():
    ground('paving', 2.6, '#b8b4a8', (2, 6), 1.4)
    def wall(x, z0, z1, s, h=6.0, bays=4.2):
        L = z1 - z0; n = max(1, round(L / bays)); y1 = 2.6
        with A.at((x, 0, z1 if s > 0 else z0), math.pi / 2 * s):
            for i in range(n):
                g = L / n; c = (i + .5) * g; A.quad('solid', (i * g, h, 0), (i * g + g, h, 0), (i * g + g, 1.5, 0), (i * g, 1.5, 0), mix('#6f8f94', '#8a7a94', (i * 37 % 5) / 6), layer='brick', scale=1.6); A.quad('solid', (i * g, 1.5, .02), (i * g + g, 1.5, .02), (i * g + g, 0, .02), (i * g, 0, .02), '#2f6f78', layer='glaze', scale=1.6); A.box((g, .1, .1), (c, 1.52, .03), '#b8c4b0', 'plaster', bevel=.02, skip='xXz')
                A.box((.5, h, .16), (i * g, h / 2, .02), '#8f9c94', 'plaster', 1.6, bevel=.04, skip='yYz'); a = np.linspace(0, math.pi, 9); A.tube([(c - math.cos(t) * (g / 2 - .25), 3.4 + math.sin(t) * 1.5, .06) for t in a], .09, '#b8c4b0', 5, 1, smooth=False, layer='plaster')
    wall(-9.0, -34.5, 15.5, 1); wall(9.0, -34.5, 15.5, -1)
    for z, yaw in ((-34.5, 0), (15.5, math.pi)):
        with A.at((-9 if yaw == 0 else 9, 0, z), yaw): A.quad('solid', (0, 6, 0), (18, 6, 0), (18, 1.5, 0), (0, 1.5, 0), '#7a8f98', layer='brick', scale=1.6); A.quad('solid', (0, 1.5, .02), (18, 1.5, .02), (18, 0, .02), (0, 0, .02), '#2f6f78', layer='glaze', scale=1.6); A.box((18, .1, .1), (9, 1.52, .03), '#b8c4b0', bevel=.02, skip='xXz')
    # the two great pillars that squeeze the way into a pipe run
    for s in (-1, 1): stone((6.0, 5, 13.5), (s * 6.0, 2.5, -5.75), '#6f8a94', 'brick'); A.box((.06, 1.4, 13.5), (s * 3.0, .7, -5.75), '#2f6f78', 'glaze', 1.6, bevel=.01, skip='y'); A.box((.14, .1, 13.6), (s * 2.96, 1.45, -5.75), '#b8c4b0', bevel=.02); [A.tube([(s * 2.9, y, 1), (s * 2.9, y, -12.5)], r, c, 9, 1, smooth=False, layer='copper') for y, r, c in ((2.3, .12, '#b8683f'), (2.65, .08, '#5f8f86'), (3.0, .1, '#8a6fa0'))]; [A.box((.3, 1.0, .1), (s * 2.92, 2.65, z), '#3f4d5a', 'metal', .7) for z in (0, -3.5, -7, -11)]; A.decal('s_drop' if s < 0 else 's_mush', (s * 6, 3.3, 1.02), 1.4, 1.4)
    # vaults: ribs across the hall and the pit, carried on columns against the walls
    A.cast = False; A.quad('solid', (-9, 6.4, 15.5), (9, 6.4, 15.5), (9, 6.4, -34.5), (-9, 6.4, -34.5), '#5a7484', layer='brick', scale=2.6, n=(0, -1, 0), dens=.5); A.cast = True
    for z in (14, 9.5, 5, -14.5, -19.5, -24.5, -29.5):
        for x0, x1 in ((-9, -3), (-3, 3), (3, 9)): arch(x0 + .2, x1 - .2, z, 3.4, .3, '#6f8a94', .55, 6.4, trim='#b8c4b0', n=10)
        for x in (-3, 3): A.lathe([(.2, 3.42), (.26, 3.2), (.12, 2.95), (.06, 2.8), (0, 2.78)], (x, 0, z), '#e0c49a', 10)
    # flooded edges, planks of light, moss, the ladder home
    for x, z, w, yaw in ((-8.96, 10.5, 3, math.pi / 2), (8.96, 0, 2, -math.pi / 2), (-8.96, -26, 4, math.pi / 2), (8.96, -17.5, 3, -math.pi / 2), (8.96, -29.5, 3, -math.pi / 2)): A.ivy((x, 5.6, z), w, 3.2, yaw, 60, cols=('#2f7f6a', '#4fa88a', '#86cfa8'))
    for z in (12.5, 3, -16.5, -21.5, -26.5, -32): A.drips.append((2.2 if z % 2 else -3.4, .1, z))
    for s in (-1, 1): A.box((.07, 3.6, .07), (s * .33, 3.9, -34.3), '#e8b45a', 'metal', .7)
    for i in range(9): A.tube([(-.33, 2.4 + i * .38, -34.3), (.33, 2.4 + i * .38, -34.3)], .028, '#ffd48a', 6, 1, smooth=False)
    A.lathe([(.8, 0), (.95, .1), (.8, .2)], (0, 5.9, -34.42), '#b8c4b0', 18, R=rotx(math.pi / 2)); A.lamp((0, 5.2, -33.2), '#9fd8ff', 160, .4); A.decal('moonwin', (0, 6.0, -34.4), 1.5, 1.5, emit=1)
    for i, (mx, mz, c) in enumerate(((-8, 12.5, 'pink'), (-8.3, 8.5, 'cyan'), (8, 10.5, 'yellow'), (7.6, 13.5, 'pink'), (-2.6, -2.0, 'cyan'), (2.6, -6.0, 'pink'), (-2.6, -9.0, 'yellow'), (2.6, -10.0, 'cyan'), (-6, -20, 'pink'), (5.5, -18, 'yellow'), (7, -26, 'cyan'), (-7, -29, 'pink'))): A.lamp((mx * .93, 1.1, mz), c, 24, .25)
    for i, z in enumerate((13, 9, 5, -16, -22, -28)): A.lamp((-8.2 if i % 2 else 8.2, 2.4, z), ('cyan', 'pink')[i % 2], 60, .4)
    A.lamp((0, 3.4, 11), '#ffc890', 190, .4); A.lamp((0, 3.6, -5.5), '#ffb070', 150, .3); A.lamp((0, 3.4, -23), '#ffa060', 280, .4); [lantern(f'UL{x}{z}', x, 3.0, z, 'yellow') for x, z in ((-4.5, 12), (4.5, 8), (-4.8, -17), (4.8, -24), (-3, -30))]; [A.lamp((x, 2.6, z), 'yellow', 90, .2) for x, z in ((-4.5, 12), (4.5, 8), (-4.8, -17), (4.8, -24), (-3, -30))]

# ------------------------------------------------ 5. Torre: a well of light with a ring stair
SKIP['tower'] = {'Wall*', 'S0*', 'S1*', 'S2*', 'S3*', 'RoofCorner*', 'Ceil*', 'Hatch*', 'BreakerBox'}
SKY['tower'] = {'zenith': '#b8a8ff', 'horizon': '#ffb8a8', 'ground': '#5a5a90', 'power': 1.7, 'sun': ((.35, -1, -.18), '#ffd8b0', 2.6, .15), 'lamps': 4.6, 'neon': 14, 'panes': 1.5,
    'look': {'sky': ['#5a5ab0', '#a878b8', '#ffb8a0'], 'fog': '#8a78b4', 'near': 14, 'far': 52, 'ka': 1.25, 'kb': 1.15, 'sun': '#ffe0c0', 'sunI': .9, 'indoor': 1}}
def tower():
    ground('hex', 1.6, '#c8b8c8', (2, 2), 1.4); H = 22
    for r0, r1, c in ((1.5, 1.8, '#5fb0b0'), (3.6, 3.75, '#e8c89a')): [A.quad('solid', (r1 * math.sin(b), .006, r1 * math.cos(b)), (r1 * math.sin(a), .006, r1 * math.cos(a)), (r0 * math.sin(a), .006, r0 * math.cos(a)), (r0 * math.sin(b), .006, r0 * math.cos(b)), c, layer='majolica', scale=.7, n=(0, 1, 0)) for a, b in ((i * math.pi / 12, (i + 1) * math.pi / 12) for i in range(24))]
    tone = lambda y: mix(mix('#3f8f9c', '#8a78c0', min(1, y / 11)), '#e08aa0', max(0, (y - 11) / 11))
    for k, (x, z, yaw) in enumerate(((-8.4, 8.4, math.pi / 2), (8.4, -8.4, -math.pi / 2), (8.4, 8.4, math.pi), (-8.4, -8.4, 0))):
        with A.at((x, 0, z), yaw):
            for i in range(6):
                y0, y1 = i * H / 6, (i + 1) * H / 6
                for j in range(2): A.quad('solid', (j * 8.4, y1, 0), (j * 8.4 + 8.4, y1, 0), (j * 8.4 + 8.4, y0, 0), (j * 8.4, y0, 0), tone((y0 + y1) / 2), layer='brick' if i % 2 else 'glaze', scale=1.6, dens=.8)
                A.box((16.8, .22, .16), (8.4, y1 - .1, .04), '#e8c89a', 'plaster', 1.0, bevel=.03, skip='xXz')
                for j in range(3): xx = 3.2 + j * 5.2; yy = y0 + 2.75; A.decal(f'win{(i * 3 + j + k) % 6}', (xx, yy, .03), .95, 1.7, emit=.85); A.box((1.2, .09, .2), (xx, yy - .9, .08), '#e8c89a', bevel=.02)
            for xx in (.3, 16.5): A.tube([(xx, 0, .14), (xx, H, .14)], .13, '#b8683f' if k % 2 else '#5f8f86', 9, 1, smooth=False, layer='copper', dens=.5)
    # the ring stair: each block is a piece of masonry with a light tread
    for n, p, s, e in list(COLL):
        if not (n.startswith('S') and n[1].isdigit() or n.startswith('RoofCorner')): continue
        w, h, d = s; top = p[1] + h / 2; y0 = p[1] - h / 2
        if 'Rail' in n:                                                                            # an open rail where the solid is: posts, a hand rail, thread between
            base = top - 1.9; al = w > d; L = max(w, d); m = max(2, round(L / .62) + 1); at = lambda t, y: (p[0] + (t if al else 0), y, p[2] + (0 if al else t))
            for i in range(m): t = -L / 2 + .04 + (L - .08) * i / (m - 1); A.box((.05, 1.78, .05), at(t, base + .89), '#3f4d6a', 'metal', .7, bevel=.01, skip='yY', dens=.6)
            A.box((L, .1, .16) if al else (.16, .1, L), at(0, base + 1.85), '#e8b45a', 'metal', .7, bevel=.025); [A.box((L, .035, .035) if al else (.035, .035, L), at(0, base + y), '#c9708a' if j % 2 else '#5fb8b8', bevel=0, dens=.6) for j, y in enumerate((.45, .9, 1.35))]; continue
        A.box((w, h - .14, d), (p[0], y0 + (h - .14) / 2, p[2]), tone(top * .85), 'brick', 1.6, bevel=0, skip='yY', dens=.55); A.box((w, .14, d), (p[0], top - .07, p[2]), LEDGE if 'Step' in n else mix(LEDGE, '#b0a0b8', .3), 'paving' if 'Step' not in n else 'plaster', 1.6, bevel=.03, skip='y')
    # ceiling and hatch (the leaves slide apart: world z 1.35 and 2.65)
    for (w, d), (x, z) in (((17.3, 7.35), (0, -3.975)), ((17.3, 5.35), (0, 5.975)), ((.85, 2.6), (-8.225, 2.0)), ((13.85, 2.6), (1.725, 2.0))): o = A.cast; A.cast = False; A.box((w, .4, d), (x, 22.2, z), '#6a6aa8', 'metal', 2.6, bevel=0, dens=.4); A.cast = o
    for n, z in (('a', 1.35), ('b', 2.65)):
        with movable('HatchLeaf' + n.upper(), (-6.5, 22.0, z), {'for': 'hatch_' + n}): A.box((2.6, .3, 1.28), (-6.5, 22.0, z), '#5f8f96', 'copper', 1.0); A.box((2.2, .05, .9), (-6.5, 21.84, z), '#e8b45a', 'metal', .7, bevel=.01)
    A.neon([(-7.85, 21.8, .7), (-5.15, 21.8, .7), (-5.15, 21.8, 3.3), (-7.85, 21.8, 3.3), (-7.85, 21.8, .7)], 'cyan', .045, 1, smooth=False); A.glow((-6.5, 21.6, 2), 'cyan', 2.6)
    A.box((.3, 1.4, .84), (-8.15, 16.75, 6.8), '#6d849a', 'metal', 1.0); A.decal('fuse', (-7.98, 16.75, 6.8), .74, 1.0, math.pi / 2)
    # in the well: a great hanging mobile of buttons and a spool, seen from every floor
    A.tube([(0, 22, 0), (0, 5.2, 0)], .02, '#e8b45a', 5, 1, smooth=False, dens=.2)
    for i in range(7): y = 6 + i * 2.2; a = i * 1.1; r = 1.5 - (i % 3) * .3; c = ('#e0607e', '#eab04a', '#2f8f96', '#8f6fb8')[i % 4]; q = (math.cos(a) * r, y, math.sin(a) * r); A.tube([(0, y + .5, 0), q], .012, '#e8b45a', 4, 1, smooth=False, dens=.3); A.lathe([(0, -.06), (.42, -.06), (.48, 0), (.42, .06), (.3, .03), (0, .03)], q, c, 16, 'glaze', .7, R=rotx(1.2) @ rotz(a)); A.bulb((-q[0] * .7, y + .2, -q[2] * .7), ('cyan', 'violet', 'pink')[min(2, i // 3)], .12, 1.3); A.lamp((-q[0] * .7, y + .2, -q[2] * .7), ('cyan', 'violet', 'pink')[min(2, i // 3)], 90, .3)
    for x, z in ((7.4, 0), (0, 7.4), (0, -7.4), (6.9, 6.9), (6.9, -6.9), (-6.9, -6.9), (-7.4, 0)): A.lamp((x, 1.5, z), '#ffc890', 70, .3); A.ball(.09, (x * 1.09, 1.5, z * 1.09), '#ffd48a', seg=9, rings=6, group='neon'); A.glow((x * 1.07, 1.5, z * 1.07), 'yellow', 1.2, .7)          # wall lights under the stairs
    for i, y in enumerate((2, 6, 10, 14, 18)): A.lamp((-7.4, y, 0), ('cyan', 'pink')[i % 2], 90, .4)
    for y, (x, z) in ((2.6, (0, 3)), (2.6, (-2.5, -2.5)), (6.5, (6.5, 6.5)), (10.5, (6.5, -6.5)), (14.5, (-6.5, -6.5)), (18.8, (-6.5, 5))): lantern(f'TLan{y}{x}', x, y, z, 'yellow'); A.lamp((x, y - .25, z), 'yellow', 75, .2)
    for x, z in ((-4.2, 4.2), (4.2, 4.2), (4.4, -4.4)): A.lathe([(.3, 0), (.4, .42), (.44, .44), (0, .42)], (x, 0, z), '#cf6a45', 12, 'glaze', .7); A.bush((x, .85, z), .45, 34, flowers=('#ff9ab8', '#fff0d8'), nf=7)

# ------------------------------------------------ 6. Giardino delle Lucciole: dusk in a green house on the roofs
SKIP['garden'] = {'Gh*', 'Gate', 'GateBar', 'Water', 'PondRim', 'LampPost', 'LampArm'}
SKY['garden'] = {'zenith': '#7a86d8', 'horizon': '#ffb090', 'ground': '#4a6a58', 'power': .8, 'sun': ((-.7, -.55, .5), '#ffb880', 1.9, .12), 'lamps': 4.0, 'neon': 9, 'panes': 1.5,
    'look': {'sky': ['#3a4a98', '#b880a8', '#ffb888'], 'fog': '#b8888c', 'near': 14, 'far': 66, 'ka': 1.3, 'kb': 1.1, 'sun': '#ffd0a0', 'sunI': 1.2, 'water': .27, 'waterAt': [-6.4, 5, 7]}}
STONES = []
def path(pts, w=1.5, col='#e8d4b4'):
    """Flat stepping stones, a hand's breadth apart."""
    R = random.Random(3)
    for (x0, z0), (x1, z1) in zip(pts, pts[1:]):
        L = math.hypot(x1 - x0, z1 - z0); n = max(1, round(L / .7)); ux, uz = (x1 - x0) / L, (z1 - z0) / L
        for i in range(n):
            for s in (-1, 1): t = (i + .5) / n; r = .3 + R.random() * .07; x, z = x0 + (x1 - x0) * t - uz * s * w * .25, z0 + (z1 - z0) * t + ux * s * w * .25; STONES.append((x, z)) or A.box((r * 1.5, .036, r * 1.45), (x, .012, z), mix(col, '#b8a8b0', R.random() * .5), 'plaster', 1.6, R=roty((R.random() - .5) * .4 + math.atan2(ux, uz)), bevel=0, skip='y', dens=.8) if all(math.hypot(x - a, z - b) > .56 for a, b in STONES) else None
def tuft(R, x, z, n=5, cols=('#7fb35c', '#9cc86a', '#b8d878'), host=None):
    for _ in range(n): A.leaf((x + (R.random() - .5) * .2, 0, z + (R.random() - .5) * .2), (R.random() - .5, 1.6, R.random() - .5), .2 + R.random() * .2, R.choice(cols), host, min(1, max(0, (x - FLOOR['x0']) / FLOOR['w0'])), min(1, max(0, (z - FLOOR['z0']) / FLOOR['d0'])), .7, (0, 1, .3), .15)
def meadow(n, seed, clear, col='#a8cc78'):
    """Grass: one lawn, tufts that take their light from it, and nothing where it would hide a job or a path."""
    ground('moss', 1.6, col, (1, 1), 1.0); FLOOR.update(x0=FLOOR['c'][0] - FLOOR['w'] / 2, z0=FLOOR['c'][2] - FLOOR['d'] / 2, w0=FLOOR['w'], d0=FLOOR['d']); x1, z1 = FLOOR['x0'] + FLOOR['w0'], FLOOR['z0'] + FLOOR['d0']
    o = A.cast; A.cast = False; g = A.quad('soft', (FLOOR['x0'], .45, FLOOR['z0']), (x1, .45, FLOOR['z0']), (x1, .45, z1), (FLOOR['x0'], .45, z1), col, layer='moss', dens=.5); g.emit = -1; A.cast = o; FLOOR['host'] = g; STONES.clear()          # never drawn: it only holds the light for the grass, above stones and water
    R = random.Random(seed); k = 0; R2 = random.Random(seed + 1)
    boxes = [(p[0] - s[0] / 2 - .1, p[0] + s[0] / 2 + .1, p[2] - s[2] / 2 - .1, p[2] + s[2] / 2 + .1) for _, p, s, e in COLL]
    for _ in range(n * 4):
        if k >= n: break
        x, z = FLOOR['x0'] + R.random() * FLOOR['w0'], FLOOR['z0'] + R.random() * FLOOR['d0']
        if any(a < x < b and c < z < d for a, b, c, d in boxes) or any(math.hypot(x - q[0], z - q[1]) < q[2] for q in clear): continue
        k += 1; tuft(R, x, z, 5 + R.randrange(4), host=g)
        if R2.random() < .3: A.blossom((x, .13, z), .05, R2.choice(('#fff0d8', '#ffc0d8', '#ffd76a', '#c8b0ff')), g, (x - FLOOR['x0']) / FLOOR['w0'], (z - FLOOR['z0']) / FLOOR['d0'])
def tree(x, z, h=4.2, r=1.7, cols=('#3f7d4c', '#5b9c56', '#86b85f'), fl=None, seed=1):
    A.tube([(x, -.5, z), (x + .12, h * .4, z), (x - .05, h * .8, z + .1)], .2, '#7a5444', 8, 4, r1=.11, layer='wood'); R = random.Random(seed)
    for i in range(4): a = i * 1.7 + R.random(); A.bush((x + math.sin(a) * r * .5 * (i > 0), h + (i == 0) * r * .45 + R.random() * .4, z + math.cos(a) * r * .5 * (i > 0)), r * (.62 if i else .75), 42, cols, size=.34, flowers=fl, nf=9 if fl else 0)
def garden():
    clear = [(-5, -5.4, 1.3), (0, -9.7, 1.3), (6, -12.2, 1.6), (-8, 8.6, 1.1), (0, 9, 1.5), (0, -16.6, 2.0), (-6.4, 5, 2.4)] + [(0, z, 1.0) for z in range(-21, 10)]; meadow(330, 5, clear)
    path(((0, 10), (0, 3), (.3, -3), (0, -9), (0, -19)), 1.6); path(((0, 0), (-4.8, -5)), 1.0); path(((0, -10), (5.6, -12)), 1.0); path(((0, 5), (5, 5.4)), 1.0)
    # the pond
    for i in range(22): a = i * 2 * math.pi / 22; sx, sz = 2.13 * math.copysign(abs(math.cos(a)) ** .5, math.cos(a)), 1.53 * math.copysign(abs(math.sin(a)) ** .5, math.sin(a)); A.box((.56, .3, .4), (-6.4 + sx, .15, 5 + sz), mix('#c9bca8', '#a898a8', (i * 7 % 5) / 5), 'paving', 1.0, R=roty(-a + math.pi / 2), bevel=.06, skip='y')
    A.quad('solid', (-8.5, .27, 3.5), (-4.3, .27, 3.5), (-4.3, .27, 6.5), (-8.5, .27, 6.5), '#2f7f86', layer='water'); [A.leaf((-8.2 + k * .16, .25, 3.75 + (k % 3) * .1), (.1 * (k % 3 - 1), 1, .05), .75 + .1 * (k % 4), '#8fc070', FLOOR['host'], (-8.2 - FLOOR['x0']) / FLOOR['w0'], (4.2 - FLOOR['z0']) / FLOOR['d0'], .6, wide=.06) for k in range(8)]
    # the green house: arched iron ribs and glass, its door is the gate
    for s in (-1, 1):
        A.box((6.8, .9, .5), (s * 6.8, .45, -19.4), '#c98d6a', 'brick', 1.6, bevel=.02, skip='y'); A.box((6.9, .1, .6), (s * 6.8, .92, -19.4), '#e8d0b0', bevel=.02)
        for i in range(5): A.box((.09, 2.5, .12), (s * 6.8 - 3.35 + i * 1.675, 2.15, -19.4), '#e8f0e0', 'metal', .7, bevel=.015); 
        for y in (2.15, 3.36): A.box((6.8, .08, .12), (s * 6.8, y, -19.4), '#e8f0e0', 'metal', .7, bevel=.015)
        for i in range(4): A.decal(('win1', 'win5', 'win1', 'win0')[i], (s * 6.8 - 2.51 + i * 1.675, 2.15, -19.42), 1.55, 2.4, emit=.55, sub=(.1, .1, .9, .84), tint='#c8f0d0')
        A.box((.5, 4.2, .5), (s * 3.3, 2.1, -19.4), '#5f8f86', 'copper', 1.0, bevel=.05, skip='y'); A.ball(.26, (s * 3.3, 4.4, -19.4), '#e8b45a', layer='metal', scale=.7); A.lamp((s * 6.8, 2.4, -18.4), '#ffd890', 60, .5)
    for a0 in range(12): a, b = a0 * math.pi / 12, (a0 + 1) * math.pi / 12; A.tube([(-math.cos(a) * 3.2, 3.6 + math.sin(a) * 1.6, -19.4), (-math.cos(b) * 3.2, 3.6 + math.sin(b) * 1.6, -19.4)], .07, '#e8f0e0', 6, 1, smooth=False, layer='metal')
    A.decal('rose', (0, 4.35, -19.42), 1.3, 1.3, emit=.8); A.word('fegi', (0, 3.72, -19.15), .42, 'green', halo=1.4); A.box((6.6, .16, .3), (0, 3.45, -19.4), '#e8f0e0', 'metal', .7)
    for i in range(9): z = -20.5 - i * 1.6; A.tube([(-10, 3.4, z), (-7, 5.6, z), (0, 6.8, z), (7, 5.6, z), (10, 3.4, z)], .05, '#c8d8c8', 5, 3, layer='metal', dens=.2)
    with movable('Gate_art', (0, 1.7, -19.4), {'door': 'gate'}):
        for s in (-1, 1): A.box((2.94, 3.3, .1), (s * 1.49, 1.68, -19.4), '#2f8f7a', 'wood', 1.6, bevel=.03); [A.decal('win1', (s * 1.49 + q * .68, 2.25, -19.335), 1.05, 1.7, emit=.5, sub=(.1, .1, .9, .84)) for q in (-1, 1)]; A.box((2.3, .8, .04), (s * 1.49, .62, -19.34), '#4fae96', 'wood', 1.0, bevel=.02); A.ball(.07, (s * .2, 1.3, -19.3), '#e8b45a', layer='metal', seg=9, rings=5)
    with movable('GateBar', (0, 2.9, -19.2), {'for': 'gate'}): A.neon([(-2, 3.2, -19.25), (2, 3.2, -19.25)], 'yellow', .03, 1, smooth=False); A.decal('s_key', (0, 1.7, -19.27), .6, .6, emit=.4)
    A.lathe([(.2, 0), (.22, .06), (.08, .2), (.06, 2.6), (.1, 2.64), (0, 2.7)], (0, 0, -11), '#3d6f78', 10, 'metal', .7); A.tube([(0, 2.5, -11), (.4, 2.8, -11), (.85, 2.66, -11)], .03, '#3d6f78', 6, layer='metal'); A.lamp((.85, 2.0, -10.8), 'yellow', 40, .2)
    for i, (x, z, f) in enumerate(((-13, 6, '#ffb8d0'), (13, 1, None), (-13, -8, None), (13, -10, '#ffb8d0'), (13.4, 9.5, None), (-13.5, -17, '#fff0d8'), (4, 14.5, None), (-6, 14.5, '#ffb8d0'))): tree(x, z, 3.0 + i % 3 * .5, 1.7, fl=(f,) if f else None, seed=i)
    for z in (6, -2, -10): [A.lamp((x, 2.7, z), 'yellow', 22, .3) for x in (-6, 0, 6)]
    for x, z, c in ((-4, 1, 'yellow'), (3, 0, 'pink'), (-1, -6, 'green'), (4, -7, 'yellow'), (-3, -15, 'pink'), (3, -17, 'green')): A.lamp((x, 2.2, z), c, 34, .2)
    skyline(((-26, -40, 0, 52), (-24, 14, math.pi / 2, 54), (24, -40, -math.pi / 2, 54), (24, 24, math.pi, 48)), 31, (1, 8), (4, 8), .5, base=-10, tint=('#ffffff', '#ffe0d8')); tram('Tram0', 8.5, -26, -30, 26, -24, 36, 0, '#4f8a6c')

# ------------------------------------------------ 7. Caffè del Gomitolo: night, a hearth and wool everywhere
SKIP['cafe'] = {'Wall*', 'Wain*', 'Moon', 'WindowFrame', 'Hearth', 'HearthMouth', 'Chimney', 'Shelf', 'RugMid'}
SKY['cafe'] = {'zenith': '#c8b0b8', 'horizon': '#c0a0a0', 'ground': '#8a6a6a', 'power': .5, 'sun': None, 'lamps': 4.0, 'neon': 9, 'panes': 1.2,
    'look': {'sky': ['#4a2f3a', '#6a4048', '#8a5a50'], 'fog': '#8a5a54', 'ka': 1.2, 'kb': 1.2, 'sun': '#ffe0c0', 'sunI': .5, **INDOOR}}
def hearth_fire(x, z, y=.12): [A.lathe([(0, -.45), (.08, -.45), (.08, .45), (0, .45)], (x, y + .1, z + k * .1), '#7a4a34', 8, 'wood', .7, R=roty(k * .25) @ rotz(math.pi / 2)) for k in (-1, 1)]
def cafe():
    room('#e8dcc0', '#7a9a88', ('parquet', 1.6, '#c89c70', (2, 2), 1.4), 'moonwin', 7); A.lamp((-7, 3.0, 2.0), '#a8b8ff', 110, .6)
    # hearth: a big rounded mouth of glazed tiles, a mantel you can sit on, a chimney of river stones
    for s in (-1, 1): A.box((.72, 1.2, .86), (s * 1.24, .6, -10.88), '#2f7f86', 'glaze', 1.0, bevel=.03, skip='y')
    A.box((1.8, .3, .86), (0, 1.05, -10.88), '#2f7f86', 'glaze', 1.0, bevel=.02); A.box((1.8, 1.0, .1), (0, .5, -11.24), '#3a2426', 'brick', 1.0, bevel=0); A.quad('solid', (-.9, .03, -11.2), (.9, .03, -11.2), (.9, .03, -10.4), (-.9, .03, -10.4), '#5a4448', layer='brick'); A.box((3.3, .1, 1.0), (0, 1.25, -10.88), LEDGE, 'wood', 1.0, bevel=.03); hearth_fire(0, -10.7)
    A.box((2.0, 3.65, .66), (0, 3.1, -11.0), '#b8806a', 'brick', 1.6, bevel=.04, skip='y'); picture(0, 2.55, -10.64, 0, 'clock', .9); [A.cyl(.05, .3, (x, 1.45, -10.85), c, seg=9) for x, c in ((-1.3, '#fff4e4'), (-1.1, '#e0607e'), (1.25, '#eab04a'))]; A.lamp((0, .75, -10.0), '#ff8a40', 150, .3)
    # wool: a wall of cubby holes, shelves, skeins hung to dry
    with A.at((-4.5, 0, -11.28)):
        A.box((3.0, 2.2, .06), (0, 1.1, .03), '#6a4034', 'wood', 1.0, bevel=0); [A.box((3.0, .05, .42), (0, y, .22), '#a8703f', 'wood', 1.0, bevel=.01) for y in (.03, .56, 1.1, 1.64, 2.18)]; [A.box((.05, 2.2, .42), (-1.5 + i * .6, 1.1, .22), '#a8703f', 'wood', 1.0, bevel=.01) for i in range(6)]; R = random.Random(4); [yarn(-1.2 + i * .6 + (j - .5) * .24,   .06 + k * .54, .24, .125, R.choice(('#e0607e', '#eab04a', '#2f8f96', '#8f6fb8', '#fff0d8', '#7fb35c', '#cf6a45')), True) for i in range(5) for k in range(4) for j in range(2)]
    wall_shelf(4.9, 1.75, -11.28, 0, 4.0, 3); wall_shelf(4.9, 2.4, -11.28, 0, 4.0, 5, 'jars'); wall_shelf(7.98, 2.1, -4.8, -math.pi / 2, 2.6, 6, 'yarn'); wall_shelf(-7.98, 1.9, -3.2, math.pi / 2, 2.4, 8, 'books')
    picture(7.96, 2.5, 1.4, -math.pi / 2, 'poster0', .8); picture(7.96, 2.5, 3.0, -math.pi / 2, 'poster2', .8); picture(7.96, 2.4, 5.6, -math.pi / 2, 'mural', 1.8); picture(-7.96, 2.5, 5.6, math.pi / 2, 's_cup', .8); picture(-7.96, 2.6, -6.4, math.pi / 2, 'poster3', .8); picture(-3, 2.5, 9.26, math.pi, 'rug1', 1.5); A.decal('door1', (3, 1.1, 9.24), 1.1, 2.2, math.pi); picture(0, 2.7, 9.26, math.pi, 'shop6', 1.6)
    A.word('fbi', (4.9, 3.3, -11.2), .6, 'pink', halo=1.7)
    A.decal('rug0', (0, .056, .6), 5.0, 3.4, pitch=-math.pi / 2)
    for x, z in ((3.6, 3.0), (-1.2, 4.8), (2.8, -2.0), (-2.8, -3.0)): pendant(x, z, 2.9, '#cf6a45', 70)
    pendant(4.9, -7.0, 2.8, '#2f7f86', 90); pendant(0, .6, 3.4, '#eab04a', 80); pendant(-5.4, 1.6, 3.2, '#8f6fb8', 60); pendant(6.2, 5.6, 3.0, '#2f7f86', 60)
    # coffee machine: a copper bell with taps
    with A.at((6.9, 1.1, -5.4), -math.pi / 2): A.lathe([(.3, 0), (.32, .08), (.3, .14), (.34, .2), (.34, .55), (.2, .74), (.06, .8), (.07, .9), (0, .94)], (0, 0, 0), '#d98a5a', 16, 'copper', .7); [A.tube([(q * .16, .4, .3), (q * .16, .4, .44), (q * .16, .3, .46)], .02, '#e8b45a', 6) for q in (-1, 1)]; A.steam.append((6.9, 2.05, -5.4))

# ------------------------------------------------ 8. Panetteria dell'Alba: dawn through the window, the oven glowing
SKIP['bakery'] = {'Wall*', 'Wain*', 'Lintel', 'Gate', 'GateBar', 'Sun', 'WindowFrame', 'Oven', 'OvenHood', 'OvenMouth'}
SKY['bakery'] = {'zenith': '#ffe8d8', 'horizon': '#ffd8c0', 'ground': '#d8b8a0', 'power': .95, 'sun': ((1.0, -.42, -.38), '#ffd0a0', 8.0, .06), 'lamps': 3.0, 'neon': 7, 'panes': 1.2,
    'look': {'sky': ['#e8b8a0', '#ffd4b0', '#ffe8c8'], 'fog': '#f4d0b4', 'ka': 1.2, 'kb': 1.0, 'sun': '#ffe4c0', 'sunI': 1.1, **INDOOR}}
def gate_room(col, bar, cell):
    door_leaf(col, bar, cell)
    with movable('GateBar', (0, 2.6, -11.1), {'for': 'gate'}): A.neon([(-1.5, 2.78, -11.12), (1.5, 2.78, -11.12)], bar, .03, 1, smooth=False)
def bakery():
    room('#fff2dc', '#a8d0c0', ('hex', 1.0, '#ffe8d0', (2, 2), 1.4), 'sunwin', 8, ceil='#f4dcb8', back='door', trim='#c89868'); gate_room('#cf7a4f', 'yellow', 's_bread')
    # the oven: a white dome of plaster on a brick base, tiles round its mouth
    A.box((1.6, .62, 3.0), (7.0, .31, -6), '#b8685a', 'brick', 1.0, bevel=.03, skip='y'); A.box((1.72, .1, 3.1), (6.98, .66, -6), '#e8d0b0', bevel=.03); A.ball(1, (7.15, .7, -6), '#f3e2c8', (.98, 1.12, 1.46), 18, 8, y0=0, scale=1.6); A.box((1.3, 3.1, 1.1), (7.4, 3.3, -6), '#f3e2c8', 'plaster', 1.6, bevel=.05, taper=.12)
    for i in range(11): a = math.pi * i / 10; A.box((.12, .2, .22), (6.16, .72 + math.sin(a) * .72, -6 + math.cos(a) * .72), ('#2f8f96', '#eab04a')[i % 2], 'glaze', .7, R=rotx(-a), bevel=.02)
    with A.at((6.13, .72, -6), -math.pi / 2): A.lathe([(.62, 0), (0, .001)], (0, 0, 0), '#3a2020', 14, R=rotx(math.pi / 2), a0=-math.pi / 2 + math.pi, a1=math.pi / 2 + math.pi) ; A.decal('fire', (0, .22, .03), .8, .44, emit=.9)
    with movable('OvenMouth', (6.18, .9, -6.0), {'for': 'off_bake'}): A.box((.06, .56, 1.0), (6.08, .98, -6), '#4a5a68', 'metal', .7, bevel=.02); A.tube([(6.03, 1.02, -6.2), (5.96, 1.02, -6), (6.03, 1.02, -5.8)], .02, '#e8b45a', 6)
    A.lamp((5.7, 1.1, -6), '#ff8a40', 90, .3)
    wall_shelf(-3.6, 1.95, -11.28, 0, 4.2, 13); wall_shelf(-3.6, 2.6, -11.28, 0, 4.2, 15); wall_shelf(4.4, 2.1, -11.28, 0, 3.4, 16); wall_shelf(-7.98, 2.0, -3.4, math.pi / 2, 3.0, 17); wall_shelf(7.98, 2.2, 0, -math.pi / 2, 3.0, 18)
    for i, (x, y) in enumerate(((4.4, 1.35), (4.4, .75))): A.box((3.4, .06, .4), (x, y, -11.05), '#a8703f', 'wood', 1.0, bevel=.012); [A.ball(1, (x - 1.3 + k * .52, y + .04, -11.05), '#c97f3a', (.2, .16, .14), 10, 5, y0=0, layer='cloth', scale=.7) for k in range(6)]
    picture(7.96, 2.6, 3.4, -math.pi / 2, 'poster1', .8); picture(7.96, 2.5, 6.4, -math.pi / 2, 's_bread', .9); picture(-7.96, 2.5, 5.6, math.pi / 2, 'poster2', .8); picture(-3.4, 2.6, 9.26, math.pi, 'shop3', 1.8); picture(4.6, 2.4, 9.26, math.pi, 'mural', 2.0); A.decal('door1', (1, 1.1, 9.24), 1.1, 2.2, math.pi); picture(-7.96, 2.6, -8.6, math.pi / 2, 'clock', .8)
    for x, z in ((-1.0, -2.2), (-3.2, -8.8), (2.6, 1.0), (3.6, 5.6)): pendant(x, z, 2.9, ('#e0607e', '#2f8f96')[int(x) % 2], 55)
    for i in range(7): x = -6 + i * 2; A.tube([(x, 4.5, -3.0), (x, 4.1, -3.0)], .008, '#8a5a3a', 4, 1, smooth=False); A.lathe([(.0, -.2), (.07, -.1), (.05, .08), (.0, .12)], (x, 4.0, -3.0), ('#d98f45', '#c97f3a')[i % 2], 8, 'cloth', .7)
    A.steam.append((6.2, 1.5, -6))

# ------------------------------------------------ 9. Biblioteca delle Lanterne: a slow afternoon among books
SKIP['library'] = {'Wall*', 'Wain*', 'Lintel', 'Gate', 'GateBar', 'Case*', 'Spine*', 'RugMid'}
SKY['library'] = {'zenith': '#e8d0a0', 'horizon': '#d8b890', 'ground': '#7a6a58', 'power': .42, 'sun': ((1.0, -.62, -.25), '#ffd090', 5.5, .06), 'lamps': 3.8, 'neon': 9, 'panes': 1.2,
    'look': {'sky': ['#4a5a50', '#8a8a68', '#d8b888'], 'fog': '#8a8068', 'ka': 1.15, 'kb': 1.15, 'sun': '#ffe0b0', 'sunI': .8, **INDOOR}}
def bookcase(size, c, seed=1):
    w, h, d = size; al = w > d; L = max(w, d); T = min(w, d); R = random.Random(seed)
    with A.at((c[0], 0, c[2]), 0 if al else math.pi / 2):
        A.box((L, h - .08, .1), (0, h / 2, 0), '#5a3a30', 'wood', 1.0, bevel=0, skip='yY'); [A.box((.1, h, T), (s * (L / 2 - .05), h / 2, 0), '#8a5a3a', 'wood', 1.0, bevel=.02, skip='y') for s in (-1, 1)]; A.box((L + .0, .1, T), (0, h - .05, 0), '#a8703f', 'wood', 1.0, bevel=.025); A.box((L, .16, T), (0, .08, 0), '#6a4034', 'wood', 1.0, bevel=.02, skip='y')
        for k in range(4):
            y = .16 + k * .69; A.box((L - .2, .05, T - .06), (0, y, 0), '#a8703f', 'wood', 1.0, bevel=.01)
            for s in (-1, 1):
                a = R.random() * .4; A.decal(f'books{R.randrange(2)}', (0, y + .345, s * (T / 2 - .1)), L - .2, .62, 0 if s > 0 else math.pi, sub=(a, .02, a + min(.6, (L - .2) / 6), .98))
def library():
    room('#5f8f7a', '#8a5a3a', ('parquet', 1.0, '#a8744a', (2, 2), 1.4), 'sunwin', 9, ceil='#b89a70', back='door', trim='#6a4430'); gate_room('#6a5a98', 'violet', 's_book')
    for i, (x, z) in enumerate(((-6.4, -2.0), (-6.4, 2.6), (6.4, -3.0), (6.4, 1.6), (-2.6, -7.6), (2.6, -7.6))): bookcase((1.0, 3.0, 3.6) if abs(x) > 5 else (3.6, 3.0, 1.0), (x, 1.5, z), i)
    for x, z, yaw, w in ((-5.2, -11.24, 0, 5.0), (5.2, -11.24, 0, 5.0), (7.94, 6.2, -math.pi / 2, 4.6), (-3.0, 9.24, math.pi, 7.5), (4.6, 9.24, math.pi, 5.2), (7.94, -8.6, -math.pi / 2, 4)):     # books up to the ceiling
        with A.at((x, 0, z), yaw):
            for k in range(4): y = 1.55 + k * .8; a = .13 * k; A.decal(f'books{k % 2}', (0, y + .34, .03), w, .7, sub=(a, .02, min(1, a + w / 8), .98)); A.box((w, .06, .3), (0, y - .04, .12), '#8a5a3a', 'wood', 1.0, bevel=.012)
            [A.box((.1, 3.4, .3), (q, 2.9, .12), '#8a5a3a', 'wood', 1.0, bevel=.02) for q in (-w / 2, 0, w / 2)]
    A.decal('door3', (.9, 1.1, 9.26), 1.1, 2.2, math.pi)
    A.decal('rug1', (0, .056, .4), 5.0, 3.4, pitch=-math.pi / 2)
    # a great paper globe and banners between the beams
    A.tube([(0, 4.9, .4), (0, 4.3, .4)], .012, '#e8b45a', 4, 1, smooth=False); A.ball(.62, (0, 3.7, .4), '#5fa8a4', seg=18, rings=10, layer='glaze', scale=1.0); [A.tube([(math.cos(a + t) * .74 * math.cos(q), 3.7 + math.sin(q) * math.sin(a + t) * .74, .4 + math.sin(a + t) * .74 * math.cos(q)) for a in np.linspace(0, 6.283, 17)], .018, '#e8b45a', 5, 1, smooth=False, layer='metal', caps=False) for t, q in ((0, .4), (0, -.5))]
    for x, z, c in ((-4, -5.2, '#cf6a45'), (4, -5.2, '#8f6fb8'), (-3.4, 5.2, '#2f8f96'), (3.4, 5.2, '#eab04a')): A.add('soft', [[(x - .4, 4.7, z), (x + .4, 4.7, z)], [(x - .4, 4.1, z), (x + .4, 4.1, z)], [(x - .4, 3.4, z), (x + .4, 3.4, z)]], np.broadcast_to((0, 0, 1), (3, 2, 3)), c, 'cloth', .7, sway=[[0, 0], [.2, .2], [.5, .5]]); A.decal('s_moon', (x, 4.05, z + .02), .5, .5, group='decal')
    for x, z in ((0, 2.6), (6.0, 6.2), (3.6, -3.0), (-4.6, 6.6), (-3.6, .4), (0, -9.0)): pendant(x, z, 3.0, '#3f7a5a', 62)
    for x, z, yaw in ((-7.96, -6.6, math.pi / 2), (7.96, -.7, -math.pi / 2)): picture(x, 2.6, z, yaw, 'poster3', .8)

# ------------------------------------------------ 10. Canale delle Lanterne: sunrise over slow water
SKIP['canal'] = {'Rim*', 'Water', 'Side', 'SideRim*', 'Bridge*', 'Sunrise'}
SKY['canal'] = {'zenith': '#8fb8f0', 'horizon': '#ffc8a0', 'ground': '#6a8a78', 'power': .85, 'sun': ((-.25, -.42, 1.0), '#ffc890', 3.0, .1), 'lamps': 3.4, 'neon': 8, 'panes': 1.3,
    'look': {'sky': ['#5a80c8', '#f0a8a8', '#ffd890'], 'fog': '#f0bc9c', 'near': 13, 'far': 62, 'ka': 1.05, 'kb': 1.0, 'sun': '#ffd8a0', 'sunI': 1.4, 'water': .2}}
def canal():
    clear = [(-3, 2, 1.4), (-4.6, -9, 1.2), (-2.6, -4, 1.4), (0, -13.2, 2.0), (-8, 8.4, 1.1), (0, 8, 1.4), (-3, -1, 0)] + [(x, z, 1.0) for x, z in ((0, 6), (0, 4), (3, 3), (5, 2.5), (7, 2.5), (7, -4), (5, -5), (2, -5.5), (0, -8), (0, -10), (0, -12))] + [(x * .7 - 10, z * .7 - 2.8, .7) for x in range(20) for z in range(6)] + [(-7.5 + (i % 3 - 1) * 1.1, -7.2 - i * .4, .9) for i in range(16)] + [(7, z, 1.6) for z in (-3, -2, -1, 0, 1)]
    meadow(300, 9, clear, '#b4d084'); path(((0, 9), (0, 4), (4, 2.6), (7, 2.4)), 1.5); path(((7, -4.2), (3, -5.2), (0, -8), (0, -13)), 1.5); path(((0, -8.6), (-4.4, -9)), 1.0); path(((0, 4), (-3, 2.2)), 1.0)
    def water(x0, x1, z0, z1, y, c='#3f8f9c'): A.quad('solid', (x0, y, z0), (x1, y, z0), (x1, y, z1), (x0, y, z1), c, layer='water', dens=1.2)
    water(-10, 10.0, -2.8, .8, .2); water(-9, -6, -13, -7, .2)
    for z in (-3.0, 1.0): n = 24; [A.box((14.0 / n - .02, .35, .5), (-10 + (i + .5) * 14 / n, .175, z), mix('#d8c8b0', '#a8a0a8', (i * 7 % 5) / 5), 'paving', 1.0, bevel=.045, skip='y') for i in range(n)]
    for x in (-9.1, -5.9): [A.box((.3, .3, .72), (x, .15, -12.6 + i * .75), mix('#d8c8b0', '#a8a0a8', (i * 3 % 5) / 5), 'paving', 1.0, bevel=.04, skip='y') for i in range(9)]
    # the bridge: a low arch of warm stone with two lamps
    for i in range(9): z = -3.3 + (i + .5) * 4.6 / 9; A.box((3.0, .12, .5), (7, .29, z), mix(LEDGE, '#c99a68', (i % 3) * .2), 'wood', 1.0, bevel=.02)
    for x in (5.6, 8.4):
        A.tube([(x, .35, -3.3), (x, .95, -2.2), (x, 1.12, -1), (x, .95, .2), (x, .35, 1.3)], .06, '#cf6a45', 7, 4, layer='wood')
        for z in (-2.7, -1.85, -1, -.15, .7): A.box((.07, .85 - abs(z + 1) * .24, .07), (x, .25 + (.85 - abs(z + 1) * .24) / 2, z), '#e8c89a', 'wood', .7, bevel=.012)
    for x, z in ((5.6, -3.4), (8.4, -3.4), (5.6, 1.4), (8.4, 1.4)): A.box((.22, 1.0, .22), (x, .5, z), '#d8c8b0', 'paving', .7, skip='y'); A.lathe([(.09, 0), (.12, .1), (.1, .24), (.03, .3)], (x, 1.02, z), '#ffc86a', 9, group='neon'); A.glow((x, 1.15, z), 'yellow', 1.0); A.lamp((x, 1.3, z), 'yellow', 16, .15)
    # floating candles, reeds, a mill wheel far off, the sun
    for i, (x, z) in enumerate(((-9, -.3), (-7.4, -1.9), (-5.2, -.2), (-1.2, -.4), (.8, -2.0), (2.6, -.5), (-7.2, -11.6), (-8.2, -7.8))): A.lathe([(0, 0), (.13, 0), (.17, .05), (.0, .03)], (x, .2, z), ('#ffb0c8', '#fff0d8', '#ffd08a')[i % 3], 9); A.lathe([(0, .04), (.035, .07), (0, .16)], (x, .2, z), '#ffc060', 6, group='neon'); A.glow((x, .32, z), 'yellow', .7); A.lamp((x, .55, z), 'yellow', 5, .1)
    R = random.Random(8); host = FLOOR['host']
    for x, z in ((-9.6, -2.5), (-9.5, .5), (1.6, -2.55), (3.6, .55), (-8.7, -12.6), (-6.3, -12.7), (3.7, -2.5), (-6.4, -7.3)):
        for k in range(9): xx, zz = x + (R.random() - .5) * .5, z + (R.random() - .5) * .3; A.leaf((xx, .15, zz), ((R.random() - .5) * .3, 1, (R.random() - .5) * .3), .7 + R.random() * .5, R.choice(('#6fa858', '#94bf62', '#4f8a5c')), host, (xx - FLOOR['x0']) / FLOOR['w0'], (zz - FLOOR['z0']) / FLOOR['d0'], .7, wide=.06)
        A.lathe([(.0, 0), (.035, .02), (.035, .2), (0, .22)], (x + .1, 1.0, z), '#8a5a3a', 7, sway=.5, group='soft')
    A.lathe([(6, 0), (0, .01)], (-6, 7, -58), '#ffe0a0', 30, R=rotx(math.pi / 2), group='neon'); A.glow((-3, 5, -40), '#ffc890', 16, .6)
    for i, (x, z, f) in enumerate(((-13, 6, None), (13, 5, '#ffb8d0'), (-13, -6, '#ffb8d0'), (13, -9, None), (12.6, -17, '#fff0d8'), (-12.8, -17, None), (5.5, -20.5, '#ffb8d0'), (-4, 14, None), (8, 14, '#ffb8d0'))): tree(x, z, 2.6 + i % 3 * .5, 1.7, ('#5b9c56', '#86b85f', '#b0cf7a'), (f,) if f else None, i + 20)
    for i, (x, z, c) in enumerate(((-4, 5, 'yellow'), (3, 6, 'pink'), (-1, -8, 'green'), (5, -10, 'yellow'), (-6, -13, 'pink'), (6, -14, 'green'))): A.lamp((x, 2.0, z), c, 22, .2)
    skyline(((-30, -44, 0, 20), (6, -46, 0, 26), (-24, 14, math.pi / 2, 56), (24, -42, -math.pi / 2, 56), (24, 24, math.pi, 48)), 41, (2, 9), (4, 8), .3, base=-6, tint=('#ffffff', '#ffe8d8')); tram('Tram0', 9.5, 26, -30, -26, -34, 40, 0, '#e0607e')
