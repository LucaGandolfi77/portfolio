"""Story backdrops: the ship at sea in three weathers, the theatre, the ward."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from portraits import pmat, lathe
from mathutils import Vector, noise as mn


def emi(name, col, k):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (0, 0, 0, 1)
    p.inputs['Emission Color'].default_value = (*lin(col), 1)
    p.inputs['Emission Strength'].default_value = k
    return m


def box(name, loc, size, m, bevel=.02, rot=(0, 0, 0)):
    bpy.ops.mesh.primitive_cube_add(size=1, location=loc, rotation=rot)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(location=False, rotation=False)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bevel
        b.segments = 3
    o.data.materials.append(m)
    return o


def light(kind, loc, e, col, size=1.0, target=(0, 0, 0), spot=None):
    l = bpy.data.lights.new('l', kind)
    l.energy, l.color = e, col
    if kind == 'AREA':
        l.size = size
    else:
        l.shadow_soft_size = size
    if spot:
        l.spot_size, l.spot_blend = spot
    o = link(bpy.data.objects.new('l', l))
    o.location = loc
    o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    return o


def cam(loc, to, lens=35):
    c = bpy.data.cameras.new('c')
    c.lens = lens
    o = link(bpy.data.objects.new('c', c))
    o.location = loc
    o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bpy.context.scene.camera = o
    return o


def sky(stops, stars=0.0):
    s = bpy.context.scene
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    t = s.world.node_tree
    bg = t.nodes['Background']
    g = NG.__new__(NG)
    g.m, g.t = None, t
    co = t.nodes.new('ShaderNodeTexCoord').outputs['Generated']
    sp = t.nodes.new('ShaderNodeSeparateXYZ')
    t.links.new(co, sp.inputs[0])
    n = t.nodes.new('ShaderNodeTexNoise')
    mp = t.nodes.new('ShaderNodeMapping')
    mp.inputs['Scale'].default_value = (1.4, 1.4, 9)
    t.links.new(co, mp.inputs[0])
    t.links.new(mp.outputs[0], n.inputs['Vector'])
    n.inputs['Detail'].default_value = 6
    h = g.math('ADD', g.math('ADD', g.math('MULTIPLY', sp.outputs[2], .5), .5), g.math('MULTIPLY', g.math('SUBTRACT', n.outputs[0], .5), .05))
    col = g.ramp(h, *stops)
    if stars:
        v = t.nodes.new('ShaderNodeTexVoronoi')
        v.inputs['Scale'].default_value = 90
        t.links.new(co, v.inputs['Vector'])
        col = g.mix(g.math('MULTIPLY', g.ramp(v.outputs['Distance'], (.0, 1.0), (.05, 0.0)), stars), col, (1, .97, .88))
    t.links.new(col, bg.inputs[0])


def ship():
    wh, tl, rd = pmat('wh', (.92, .90, .84), .45, bump=.05), pmat('tl', (.10, .40, .44), .4), pmat('rd', (.62, .18, .13), .5)
    dk, br, win = pmat('dk', (.52, .36, .22), .7), pmat('br', (.85, .64, .28), .3, .8), emi('win', (1, .76, .40), 7)
    n, m = 44, 14
    v, f = [], []
    for i in range(n):
        t = i / (n - 1)
        x = -4.2 + 8.4 * t
        w = 1.12 * (1 - max(0, t - .55) ** 2 * 4.6) * min(1, .72 + t * 1.2)
        w = max(.02, w)
        top = 1.05 + .75 * max(0, t - .5) ** 2 * 4 + .25 * max(0, .25 - t) * 4 * .5
        for k in range(m):
            s = k / (m - 1) * 2 - 1
            q = 1 - abs(s) ** 2.6
            v.append((x + max(0, t - .5) * 1.4 * (abs(s)), math.copysign(w * abs(s) ** .5, s), top - (top + .9) * q))
    for i in range(n - 1):
        for k in range(m - 1):
            a = i * m + k
            f.append((a, a + m, a + m + 1, a + 1))
    f.append(tuple(range(m)))
    nv = len(v)
    for i in range(n):  # deck that follows the sheer line
        a, b = v[i * m], v[i * m + m - 1]
        v += [(a[0], a[1], a[2] - .16), (b[0], b[1], b[2] - .16)]
    df = [(nv + 2 * i, nv + 2 * i + 1, nv + 2 * i + 3, nv + 2 * i + 2) for i in range(n - 1)]
    h = mesh_obj('hull', v, f + df, wh)
    for q in (tl, rd, dk):
        h.data.materials.append(q)
    for p in h.data.polygons:
        z = p.center.z
        if p.index >= len(f):
            p.material_index = 3
            continue
        p.material_index = 2 if z < .12 else 1 if .62 < z < .86 else 0
    h.modifiers.new('s', 'SOLIDIFY').thickness = .05
    P = [h]
    P.append(box('h1', (-.7, 0, 1.45), (4.6, 1.55, .92), wh, .08))
    P.append(box('h1r', (-.7, 0, 1.94), (4.9, 1.75, .07), tl, .03))
    P.append(box('h2', (.35, 0, 2.32), (2.0, 1.35, .74), wh, .08))
    P.append(box('h2r', (.35, 0, 2.72), (2.3, 1.6, .07), tl, .03))
    P.append(box('h2w', (.35, 0, 2.42), (2.02, 1.37, .26), win, .02))
    for x in (-.35, .02, .38, .74, 1.1):
        P.append(box('mu', (x, 0, 2.42), (.06, 1.39, .28), wh, 0))
    for x in np.linspace(-2.7, 1.2, 8):
        for s in (-1, 1):
            o = ball('pw', (x, s * .785, 1.48), (.17, .03, .17), win, 24)
            bpy.ops.mesh.primitive_torus_add(major_radius=.18, minor_radius=.03, location=(x, s * .79, 1.48), rotation=(math.pi / 2, 0, 0))
            bpy.context.object.data.materials.append(br)
            P += [o, bpy.context.object]
    fn = lathe('fun', [(.42, 0), (.38, 1.15), (.41, 1.18), (.41, 1.26), (.30, 1.26)], tl, 32, (-1.7, 0, 1.95))
    P += [fn, lathe('fb', [(.40, .62), (.402, .86)], br, 32, (-1.7, 0, 1.95))]
    P += [tube('mast', [(1.0, 0, 2.7), (1.0, 0, 3.6), (1.0, 0, 4.5)], .045, wh, 10), ball('ml', (1.0, 0, 4.55), .10, emi('ml', (1, .85, .5), 30), 16)]
    P.append(tube('boom', [(2.2, 0, 1.4), (2.6, 0, 2.2), (3.1, 0, 3.0)], .04, wh, 8))
    for s in (-1, 1):
        pts = [(x, s * (1.02 - max(0, x - .5) ** 2 * .075), 1.38 + .10 * max(0, x - .4) ** 2 * .6) for x in np.linspace(-4.0, 3.6, 12)]
        P.append(tube('rail', pts, .018, wh, 6))
        for p in pts:
            P.append(tube('rp', [p, (p[0], p[1], p[2] - .2), (p[0], p[1], p[2] - .42)], .012, wh, 5))
        P.append(ball('boat', (-2.9, s * .92, 1.75), (.62, .20, .20), rd, 24))
    root = link(bpy.data.objects.new('ship', None))
    for o in P:
        o.parent = root
    return root


def sea(kind):
    dusk, storm, dawn = kind == 'dusk', kind == 'storm', kind == 'dawn'
    s = reset(56, (900, 1200))
    s.cycles.use_denoising = True
    s.render.film_transparent = False
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    if dusk:
        sky(((0, (.10, .22, .27)), (.50, (.98, .62, .36)), (.56, (.80, .46, .42)), (.66, (.24, .40, .50)), (1, (.05, .13, .24))), .8)
    elif storm:
        sky(((0, (.04, .08, .11)), (.50, (.26, .36, .40)), (.60, (.13, .20, .25)), (1, (.03, .06, .10))))
    else:
        sky(((0, (.50, .62, .66)), (.50, (1.0, .86, .66)), (.58, (.98, .72, .60)), (.72, (.62, .76, .82)), (1, (.34, .56, .72))))
    amp = .95 if storm else .30 if dusk else .055
    w = bpy.data.materials.new('sea')
    w.use_nodes = True
    g = NG.__new__(NG)
    g.m, g.t = w, w.node_tree
    p = w.node_tree.nodes['Principled BSDF']
    g.pos = w.node_tree.nodes.new('ShaderNodeNewGeometry').outputs['Position']
    p.inputs['Roughness'].default_value = .13
    p.inputs['Base Color'].default_value = (*lin((.05, .20, .24) if not dawn else (.12, .36, .42)), 1)
    b = w.node_tree.nodes.new('ShaderNodeBump')
    b.inputs['Strength'].default_value = .35 if not dawn else .12
    b.inputs['Distance'].default_value = .2
    w.node_tree.links.new(g.noise(2.6, 6), b.inputs['Height'])
    w.node_tree.links.new(b.outputs[0], p.inputs['Normal'])

    def H(X, Y):
        z = X * 0
        rnd = random.Random(4)
        for i in range(16):
            a = rnd.uniform(-.7, .7) + .5
            k = rnd.uniform(.25, 1.6) * (1 if not dawn else 1.5)
            q = np.sin((X * math.cos(a) + Y * math.sin(a)) * k + rnd.uniform(0, 7))
            z = z + (np.exp(q) - 1.2) * .20 / k ** .8
        if storm:  # keep the big swell behind and beside the ship, not between it and the camera
            z = z * (.42 + .58 / (1 + np.exp(-(np.hypot(X, Y + 3) - 11) * .7)))
        return z * amp
    grid('water', 46, 520, H, w)
    root = ship()
    root.location = (0, 0, -.15 if not storm else .55)
    root.rotation_euler = {'dusk': (.03, -.03, .62), 'storm': (.16, -.17, .55), 'dawn': (0, 0, .70)}[kind]
    rock = pmat('rock', (.16, .22, .25) if not dawn else (.46, .52, .52), 1)
    rnd = random.Random(8)
    for x, y, r, h in ((-15, 30, 8, 4.2), (9, 36, 11, 5.6), (21, 26, 6, 3.0), (-27, 38, 12, 6.5)):
        o = ball('isl', (x, y, -.6), (r, r * .6, h), rock, 64)
        displace(o, 1.5, 4.5, depth=6, sub=2)
    wh = pmat('lh', (.92, .88, .80), .6)
    x, y, z = -14.5, 26, 3.0
    lathe('lh', [(.95, 0), (.66, 5.2), (.92, 5.3), (.92, 5.5), (.5, 5.5), (.5, 6.5), (.75, 6.55), (.1, 7.3)], wh, 28, (x, y, z))
    ball('lamp', (x, y, z + 6.0), .62, emi('lm', (1, .84, .5), 60 if not dawn else 4), 20)
    if dusk:
        light('SUN', (-10, 14, 5), 2.4, (1, .58, .34), .02)
        light('AREA', (-7, -9, 7), 900, (.55, .75, .95), 6)
    elif storm:
        light('AREA', (-9, -8, 12), 1500, (.60, .78, .92), 8)
        light('AREA', (9, 9, 8), 900, (.75, .85, .95), 5)
    else:
        light('SUN', (9, 12, 6), 3.4, (1, .80, .60), .05)
        light('AREA', (-8, -10, 8), 1100, (.80, .90, 1), 8)
    light('POINT', (1.0, -.3, 4.6), 70, (1, .8, .5), .2)
    cam((-4.6, -13.2, 2.5 if not storm else 3.0), (.1, 0, 2.55), 34)
    s.render.filepath = f'{OUT}/art_bg_sea_{kind}.png'


def room(name, dark=False):
    s = reset(72, (900, 1200))
    s.cycles.use_denoising = True
    s.render.film_transparent = False
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    sky(((0, (.10, .22, .27)), (.5, (.42, .60, .66) if not dark else (.10, .16, .22)), (1, (.10, .25, .36))))
    wall = pmat('wall', (.44, .66, .66), .5, bump=.04)
    wood, brass, steel = pmat('wood', (.42, .26, .15), .5), pmat('br', (.86, .64, .28), .25, .9), pmat('st', (.72, .76, .78), .25, 1)
    floor = pmat('fl', (.70, .64, .52), .35)
    g = NG.__new__(NG)
    g.m, g.t = floor, floor.node_tree
    g.pos = floor.node_tree.nodes.new('ShaderNodeNewGeometry').outputs['Position']
    ck = floor.node_tree.nodes.new('ShaderNodeTexChecker')
    ck.inputs['Scale'].default_value = 1.6
    ck.inputs[1].default_value = (*lin((.82, .78, .68)), 1)
    ck.inputs[2].default_value = (*lin((.16, .40, .42)), 1)
    floor.node_tree.links.new(g.pos, ck.inputs[0])
    floor.node_tree.links.new(ck.outputs[0], floor.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
    box('floor', (0, 0, -.05), (12, 10, .1), floor, 0)
    # back wall with real portholes
    b = box('back', (0, 3.2, 2.6), (12, .22, 5.4), wall, 0)
    for x in (-2.3, 0, 2.3):
        bpy.ops.mesh.primitive_cylinder_add(radius=.52, depth=1, location=(x, 3.2, 3.0), rotation=(math.pi / 2, 0, 0), vertices=48)
        c = bpy.context.object
        c.hide_render = True
        m = b.modifiers.new('h', 'BOOLEAN')
        m.object = c
        m.operation = 'DIFFERENCE'
        for r, k in ((.56, .085), (.64, .03)):
            bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=k, location=(x, 3.06, 3.0), rotation=(math.pi / 2, 0, 0), major_segments=56)
            bpy.context.object.data.materials.append(brass)
            bpy.ops.object.shade_smooth()
        for i in range(8):
            a = i / 8 * math.tau
            ball('bolt', (x + math.cos(a) * .56, 2.97, 3.0 + math.sin(a) * .56), .035, brass, 12)
    box('dado', (0, 3.05, .75), (12, .12, 1.5), wood, .02)
    box('dador', (0, 2.98, 1.54), (12, .16, .10), brass, .02)
    for s_ in (-1, 1):
        box('side', (s_ * 4.6, 0, 2.6), (.2, 10, 5.4), wall, 0)
    for y in (-1.6, .8, 3.0):
        box('beam', (0, y, 5.0), (12, .26, .34), wood, .03)
    for y in (-.6, 2.0):
        tube('pipe', [(-6, y, 4.72), (0, y, 4.72), (6, y, 4.72)], .07, brass, 12)
    return s, wall, wood, brass, steel


def theatre(dark=False):
    s, wall, wood, brass, steel = room('t', dark)
    cloth = pmat('cl', (.10, .44, .48), .9, bump=.2, bscale=14)
    box('base', (0, .5, .45), (.7, .9, .9), steel, .06)
    box('top', (0, .5, 1.02), (1.5, 3.4, .12), steel, .04)
    H = lambda X, Y: 1.12 + .42 * np.exp(-(X / .52) ** 4) * (.55 + .45 * np.exp(-((Y - 1.35) / .42) ** 2) + .25 * np.exp(-((Y - .5) / .6) ** 2)) * (np.abs(Y - .5) < 1.72) - .9 * np.maximum(0, np.abs(X) - .78) ** .8 + .02 * np.sin(X * 9 + np.sin(Y * 4) * 2) - 2.0 * np.maximum(0, np.abs(Y - .5) - 1.72)
    a = grid('dr', 2.3, 220, H, cloth)
    a.scale = (.52, 1, 1)
    # lamp
    tube('arm', [(1.6, 1.0, 5.0), (1.55, .9, 4.4), (.9, .7, 4.25), (.25, .5, 4.05)], .06, steel, 12)
    dish = lathe('dish', [(.10, .42), (.45, .36), (.86, .12), (.92, .0), (.88, -.02), (.80, .06)], pmat('dw', (.90, .90, .84), .25), 56, (.15, .45, 3.62))
    lit = emi('bulb', (1, .90, .70), 0.6 if dark else 16)
    for i in range(7):
        an = i / 6 * math.tau
        r = .48 if i < 6 else 0
        ball('bl', (.15 + math.cos(an) * r, .45 + math.sin(an) * r, 3.66), (.17, .17, .05), lit, 24)
    # anaesthesia stand with glass bellows
    box('cart', (-1.75, 1.5, .75), (.8, .7, 1.4), pmat('cart', (.88, .85, .76), .4), .08)
    box('scr', (-1.75, 1.35, 1.85), (.72, .12, .52), pmat('blk', (.03, .05, .06), .3), .05)
    tr = [(-2.02 + .54 * k / 23, 1.27, 1.86 + (.16 if k % 8 == 3 else -.07 if k % 8 == 4 else .0)) for k in range(24)]
    tube('ecg', tr, .010, emi('eg', (.45, 1, .65), 9), 6)
    lathe('bel', [(.17, 0), (.20, .05), (.15, .10), (.20, .15), (.15, .20), (.20, .25), (.15, .30), (.18, .34), (.05, .36)], pmat('bel', (.16, .18, .20), .5), 32, (-1.95, 1.35, 1.46 - .0))
    tube('hose', [(-1.6, 1.2, 1.5), (-1.1, .9, 1.25), (-.7, 1.6, 1.3), (-.2, 1.8, 1.55)], .045, pmat('hs', (.55, .75, .78), .4), 12)
    # tray
    box('tray', (1.35, .0, 1.22), (.9, .62, .04), steel, .02)
    tube('tl', [(1.35, 0, 1.2), (1.35, 0, .6), (1.35, 0, 0)], .035, steel, 10)
    for i in range(6):
        tube('in', [(1.02 + i * .13, -.22, 1.26), (1.02 + i * .13, .0, 1.265), (1.02 + i * .13, .22, 1.26)], [.010, .016, .022], brass if i % 3 == 1 else steel, 8)
    # stool and coat hook give scale
    lathe('stool', [(.0, .72), (.24, .72), (.26, .68), (.24, .64), (.04, .62), (.04, .1), (.22, .04), (.22, 0)], wood, 32, (-1.25, -.7, 0))
    if dark:
        light('SPOT', (.8, -2.0, 3.0), 160, (1, .80, .52), .06, (0, .6, 1.3), (.34, .6))
        light('AREA', (0, 6, 4), 120, (.45, .65, .9), 3, (0, 0, 1))
    else:
        light('SPOT', (.15, .45, 3.5), 420, (1, .90, .74), .35, (0, .5, 1), (1.5, .5))
        light('AREA', (-3, -3.5, 4.2), 150, (.60, .85, .90), 3, (0, .5, 1))
        light('AREA', (3.4, -2, 3.4), 70, (1, .76, .5), 2, (0, .5, 1))
    cam((-.75, -5.6, 2.75), (.02, .8, 1.95), 30)
    s.render.filepath = f'{OUT}/art_bg_theatre{"_dark" if dark else ""}.png'


def ward():
    s, wall, wood, brass, steel = room('w')
    sheet, blanket = pmat('sh', (.93, .91, .84), .9, bump=.2, bscale=12), pmat('bk', (.72, .30, .22), .95, bump=.5, bscale=60)
    box('bed', (.4, 1.6, .55), (3.0, 1.5, .22), wood, .05)
    box('mat', (.4, 1.6, .78), (2.86, 1.36, .28), sheet, .10)
    p = ball('pil', (-.72, 1.7, 1.02), (.42, .52, .17), sheet, 48)
    displace(p, .06, .3)
    a = grid('bl', 1.0, 160, lambda X, Y: .98 + .20 * np.exp(-(Y / .45) ** 4) * (1 - .3 * X) + .03 * np.sin(X * 7 + np.sin(Y * 5) * 1.5) - 1.0 * np.maximum(0, np.abs(Y) - .74), blanket)
    a.location = (.85, 1.6, 0)
    box('table', (-1.75, 2.2, .5), (.7, .7, 1.0), wood, .04)
    lathe('lamp', [(.16, 0), (.17, .04), (.04, .08), (.035, .42)], brass, 32, (-1.75, 2.2, 1.0))
    lathe('shade', [(.30, .38), (.18, .70)], emi('shd', (1, .74, .42), 5), 40, (-1.75, 2.2, 1.0))
    lathe('mug', [(.09, 0), (.10, .02), (.10, .22), (.085, .22), (.08, .04), (0, .03)], pmat('mug', (.90, .86, .74), .3), 32, (-1.52, 1.95, 1.0))
    lathe('pot', [(.12, 0), (.17, .28), (.15, .28), (.0, .24)], pmat('pot', (.70, .36, .22), .8), 32, (2.6, 2.65, 1.62))
    gr = pmat('gr', (.24, .50, .26), .6)
    for i in range(12):
        an = i * 2.4
        tube('lf', [(2.6, 2.65, 1.86), (2.6 + math.cos(an) * .16, 2.6 + math.sin(an) * .10, 2.15), (2.6 + math.cos(an) * .38, 2.55 + math.sin(an) * .22, 2.10 - .02 * i)], [.018, .035, .006], gr, 8)
    box('shelf', (2.6, 2.8, 1.58), (1.1, .5, .06), wood, .02)
    lathe('st', [(.0, .55), (.26, .55), (.28, .51), (.05, .48), (.05, .1), (.24, 0)], wood, 32, (-.9, .15, 0))
    light('AREA', (2.0, 7, 5.6), 1500, (1, .82, .62), 2.2, (0, 1.2, .8))
    light('POINT', (-1.75, 2.1, 1.6), 38, (1, .70, .40), .15)
    light('AREA', (-3, -4, 4), 170, (.62, .82, .90), 3, (0, 1, 1))
    cam((-.35, -4.6, 2.5), (.15, 1.6, 1.85), 31)
    s.render.filepath = f'{OUT}/art_bg_ward.png'


ALL = {'sea_dusk': lambda: sea('dusk'), 'sea_storm': lambda: sea('storm'), 'sea_dawn': lambda: sea('dawn'), 'theatre': theatre, 'theatre_dark': lambda: theatre(True), 'ward': ward}
if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n in names or ALL:
        ALL[n]()
        bpy.context.scene.render.image_settings.color_mode = 'RGB'
        bpy.ops.render.render(write_still=True)
        print('BAKED', n)
    print('DONE')
