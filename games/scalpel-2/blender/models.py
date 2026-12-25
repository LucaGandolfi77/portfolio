"""Instruments, organs and dressings. No textures: the game maps its baked tissue
patches on them by material name. Ambient occlusion goes in the vertex colours.
Instruments: tip at the origin, handle towards +Y, working face towards +Z."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from mathutils import Vector, Matrix, noise as mn

MATS = {}


def mat(name, col=(.8, .8, .8), metal=0.0, rough=.4, alpha=1.0):
    if name not in MATS or name not in bpy.data.materials:
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        p = m.node_tree.nodes['Principled BSDF']
        p.inputs['Base Color'].default_value = (*col, 1)
        p.inputs['Metallic'].default_value = metal
        p.inputs['Roughness'].default_value = rough
        p.inputs['Alpha'].default_value = alpha
        MATS[name] = m
    return MATS[name]


def steel(): return mat('steel', (.78, .80, .83), 1, .24)
def dark(): return mat('dark', (.10, .13, .17), 0, .5)
def grip_m(): return mat('grip', (.05, .30, .36), 0, .45)
def brass(): return mat('brass', (.86, .62, .28), 1, .3)
def ivory(): return mat('ivory', (.88, .86, .78), 0, .4)


def apply_all(o):
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.select_all(action='DESELECT')
    o.select_set(True)
    bpy.ops.object.convert(target='MESH')
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    return bpy.context.object


def join(name, obs):
    obs = [apply_all(o) for o in obs]
    bpy.ops.object.select_all(action='DESELECT')
    for o in obs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = obs[0]
    if len(obs) > 1:
        bpy.ops.object.join()
    o = bpy.context.object
    o.name = name
    return o


def pivot(o, p):
    o.data.transform(Matrix.Translation(-Vector(p)))
    o.location = p
    return o


def empty(name, kids):
    e = link(bpy.data.objects.new(name, None))
    for k in kids:
        k.parent = e
    return e


def lathe(name, prof, m, seg=20, axis='Y'):
    """prof: (radius, y)"""
    v, f = [], []
    for r, y in prof:
        for i in range(seg):
            a = i / seg * math.tau
            v.append((math.cos(a) * r, y, math.sin(a) * r))
    n = len(prof)
    for j in range(n - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            f.append((a, a + seg, b + seg, b))
    f.append(tuple(range(seg)))
    f.append(tuple(reversed(range((n - 1) * seg, n * seg))))
    o = mesh_obj(name, v, f, m)
    e = o.modifiers.new('e', 'EDGE_SPLIT')
    e.split_angle = math.radians(38)
    return o


def plate(name, outline, thick, m, bevel=.004):
    """Outline in XY extruded in Z."""
    n = len(outline)
    v = [(x, y, -thick / 2) for x, y in outline] + [(x, y, thick / 2) for x, y in outline]
    f = [tuple(reversed(range(n))), tuple(range(n, 2 * n))] + [(i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)]
    o = mesh_obj(name, v, f, m, smooth=False)
    if bevel:
        b = o.modifiers.new('b', 'BEVEL')
        b.width = bevel
        b.segments = 2
        b.limit_method = 'ANGLE'
    return o


def path(name, pts, r, m, seg=8):
    c = bpy.data.curves.new(name, 'CURVE')
    c.dimensions = '3D'
    c.bevel_depth = 1
    c.bevel_resolution = seg // 4
    c.resolution_u = 6
    c.use_fill_caps = True
    sp = c.splines.new('BEZIER')
    sp.bezier_points.add(len(pts) - 1)
    for i, p in enumerate(pts):
        b = sp.bezier_points[i]
        b.co = p
        b.handle_left_type = b.handle_right_type = 'AUTO'
        b.radius = r[i] if isinstance(r, (list, tuple)) else r
    c.materials.append(m)
    return link(bpy.data.objects.new(name, c))


# ------------------------------------------------------------- instruments
def t_scalpel():
    blade = plate('b', [(0, 0), (.030, .05), (.044, .11), (.046, .17), (.034, .23), (-.012, .23), (-.012, .03)], .006, steel(), .0025)
    neck = plate('n', [(-.012, .20), (.034, .20), (.030, .34), (-.010, .34)], .022, steel())
    body = plate('h', [(-.016, .32), (.034, .32), (.044, .42), (.042, .95), (.036, 1.35), (.010, 1.42), (-.016, 1.35), (-.022, .95), (-.024, .42)], .046, steel(), .010)
    gr = [plate('g', [(-.019, y), (.038, y), (.038, y + .012), (-.019, y + .012)], .056, dark(), .002) for y in np.arange(.46, .70, .03)]
    return empty('scalpel', [join('scalpel_m', [blade, neck, body, *gr])])


def arm(name, s, m, L=1.3):
    pts = [(0, 0), (.012, .002), (.020, .10), (.034, .34), (.050, .60), (.048, .92), (.022, L - .04), (.0, L)]
    inn = [(0, L), (.004, L - .05), (.030, .92), (.030, .60), (.014, .34), (.004, .10)]
    o = plate(name, [(s * x, y) for x, y in (pts + inn[1:])][::int(s)], .040, m, .005)
    return o


def t_forceps():
    a, b = join('forceps_a', [arm('a', 1, steel())]), join('forceps_b', [arm('b', -1, steel())])
    ridg = []
    for o in (a, b):
        pivot(o, (0, 1.3, 0))
    cap = join('forceps_c', [lathe('c', [(.02, 1.27), (.026, 1.29), (.026, 1.35), (.016, 1.37)], steel(), 14)])
    return empty('forceps', [a, b, cap])


def scissor(prefix, jaw, L, m, ring=.085, bend=0):
    out = []
    for s in (1, -1):
        j = plate('j', [(0, 0), (s * .016, .004), (s * .034, jaw * .55), (s * .036, jaw), (-s * .012, jaw), (0, jaw * .5)][::int(s)], .030, m, .005)
        shank = path('s', [(s * .012, jaw - .02, s * .008), (-s * .02, jaw + .10, s * .008), (-s * .062, jaw + (L - jaw) * .5, s * .004), (-s * .086, L - .06, 0)], [.021, .022, .019, .017], m)
        bpy.ops.mesh.primitive_torus_add(major_radius=ring, minor_radius=.017, major_segments=28, minor_segments=10, location=(-s * (.086 + .012), L + ring * .8, 0))
        r = bpy.context.object
        r.scale = (.85, 1.12, 1)
        r.data.materials.append(m)
        bpy.ops.object.shade_smooth()
        o = join(f'{prefix}_{"a" if s > 0 else "b"}', [j, shank, r])
        out.append(pivot(o, (0, jaw + .04, 0)))
    scr = join(f'{prefix}_c', [ball('p', (0, jaw + .04, .022), (.016, .016, .008), m, 12)])
    out.append(scr)
    return out


def t_clamp(): return empty('clamp', scissor('clamp', .34, 1.18, steel()))


def t_needle():
    k = scissor('needle', .22, 1.12, brass(), .08)
    n = path('n', [(.085, -.05, 0), (.05, .035, 0), (-.02, .045, 0), (-.085, .0, 0), (-.105, -.07, 0)], [.0045, .008, .009, .008, .0015], steel())
    k.append(join('needle_n', [n]))
    return empty('needle', k)


def t_suction():
    tube_ = path('t', [(0, 0, 0), (0, .10, .0), (0, .42, .02), (0, .62, .06), (0, .80, .05)], [.026, .023, .023, .026, .030], steel(), 16)
    tip = lathe('tp', [(.017, .004), (.030, 0), (.033, .02), (.030, .06), (.023, .075)], ivory(), 18)
    h = lathe('h', [(.03, .74), (.046, .78), (.050, .92), (.044, 1.0), (.050, 1.08), (.044, 1.18), (.034, 1.24), (.036, 1.4)], grip_m(), 20)
    h.location.z = .05
    return empty('suction', [join('suction_m', [tube_, tip, h])])


def t_cautery():
    tip = lathe('t', [(.004, 0), (.011, .012), (.011, .15), (.022, .17), (.024, .22)], steel(), 14)
    b = lathe('b', [(.024, .21), (.036, .26), (.047, .42), (.050, .70), (.046, 1.15), (.030, 1.24), (.018, 1.26), (.018, 1.42)], mat('body', (.93, .90, .82), 0, .38), 22)
    k1 = ball('k', (0, .50, .046), (.020, .042, .012), mat('amber', (.95, .55, .12), 0, .35), 16)
    k2 = ball('k', (0, .62, .047), (.020, .042, .012), grip_m(), 16)
    return empty('cautery', [join('cautery_m', [tip, b, k1, k2])])


def t_syringe():
    nd = lathe('n', [(.0025, 0), (.005, .02), (.006, .24), (.016, .245), (.026, .29), (.026, .32)], steel(), 12)
    bar = lathe('b', [(.030, .31), (.058, .33), (.060, .36), (.060, .90), (.095, .905), (.095, .925), (.060, .93)], mat('glass', (.80, .92, .95), 0, .08, .35), 24)
    liq = lathe('q', [(.050, .345), (.051, .35), (.051, .70), (.050, .705)], mat('liquid', (.35, .75, .85), 0, .15), 20)
    pl = lathe('p', [(.050, .70), (.053, .71), (.053, .75), (.020, .755), (.020, 1.22), (.075, 1.225), (.075, 1.25)], ivory(), 20)
    ticks = [plate('k', [(-.03, y), (.03, y), (.03, y + .006), (-.03, y + .006)], .004, dark(), 0) for y in np.arange(.42, .86, .07)]
    for t in ticks:
        t.location.z = .060
    L = join('syringe_q', [liq])
    pivot(L, (0, .345, 0))
    return empty('syringe', [join('syringe_m', [nd, *ticks]), join('syringe_g', [bar]), L, join('syringe_p', [pl])])


def t_retractor():
    blade = path('b', [(0, 0, -.16), (0, .005, -.02), (0, .07, .03), (0, .34, .05), (0, .60, .05)], [.012, .016, .018, .020, .022], steel())
    claws = [path('c', [(x, -.01, -.20), (x * 1.0, .0, -.05), (x * .7, .05, .02), (0, .13, .035)], [.006, .013, .014, .016], steel()) for x in (-.13, -.045, .045, .13)]
    h = plate('h', [(-.03, .50), (.03, .50), (.050, .62), (.052, 1.25), (.035, 1.36), (-.035, 1.36), (-.052, 1.25), (-.050, .62)], .034, steel(), .010)
    h.location.z = .05
    hole = [ball('o', (0, y, .067), (.018, .018, .004), dark(), 14) for y in (.75, .85, .95, 1.05)]
    return empty('retractor', [join('retractor_m', [*claws, blade, h, *hole])])


def t_probe():
    body = lathe('b', [(.055, .02), (.075, .05), (.080, .16), (.052, .30), (.044, .50), (.050, .80), (.046, 1.05), (.028, 1.14), (.018, 1.17), (.018, 1.4)], mat('body', (.93, .90, .82), 0, .38), 26)
    body.scale = (1.5, 1, .75)
    face = lathe('f', [(.030, -.004), (.052, .0), (.057, .03)], mat('lens', (.12, .20, .28), 0, .25), 26)
    face.scale = (1.5, 1, .75)
    band = lathe('r', [(.0565, .33), (.058, .335), (.058, .37), (.0555, .375)], grip_m(), 26)
    band.scale = (1.4, 1, .72)
    return empty('probe', [join('probe_m', [body, face, band])])


def glove_hand():
    """Index and middle finger reach the origin; made of capsules fused by a remesh."""
    m = mat('glove', (.42, .66, .74), 0, .42)
    P = []

    def cap(a, b, ra, rb):
        n = 9
        for i in range(n):
            t = i / (n - 1)
            P.append(ball('k', tuple(a[k] + (b[k] - a[k]) * t for k in range(3)), ra + (rb - ra) * t, m, 16))
    chain = lambda pts, rs: [cap(pts[i], pts[i + 1], rs[i], rs[i + 1]) for i in range(len(pts) - 1)]
    chain([(-.035, .035, .03), (-.045, .20, .12), (-.055, .42, .20), (-.05, .66, .20)], [.040, .047, .054, .070])
    chain([(.055, .055, .03), (.060, .23, .13), (.055, .46, .22), (.05, .68, .20)], [.042, .049, .056, .072])
    chain([(.16, .36, .06), (.17, .50, .17), (.15, .70, .19)], [.041, .050, .070])
    chain([(.24, .48, .05), (.25, .58, .14), (.22, .76, .16)], [.037, .044, .064])
    chain([(-.15, .40, .02), (-.19, .54, .06), (-.14, .76, .12)], [.044, .054, .075])
    chain([(.05, .76, .16), (.07, 1.0, .14), (.06, 1.16, .12), (.06, 1.5, .10)], [.15, .15, .11, .125])
    P.append(ball('palm', (.07, .84, .155), (.215, .22, .105), m, 24))
    o = join('fingers_m', P)
    r = o.modifiers.new('r', 'REMESH')
    r.mode = 'VOXEL'
    r.voxel_size = .014
    s = o.modifiers.new('s', 'SMOOTH')
    s.iterations = 9
    s.factor = .6
    d = o.modifiers.new('d', 'DECIMATE')
    d.ratio = .16
    apply_all(o)
    bpy.ops.object.shade_smooth()
    cuff = lathe('c', [(.150, 1.22), (.156, 1.23), (.156, 1.26), (.17, 1.27), (.19, 1.6)], mat('gown', (.10, .36, .40), 0, .8), 24)
    cuff.location = (.06, 0, .10)
    return empty('fingers', [join('fingers_m', [o]), join('fingers_c', [cuff])])


def gauze_mesh(name, crumple, half=.17, n=17, seed=0):
    m = mat('gauze', (.94, .93, .88), 0, .95)
    a = np.linspace(-half, half, n)
    v, f = [], []
    for y in a:
        for x in a:
            p = Vector((x * 9 + seed, y * 9, 1.3))
            q = mn.noise_vector(p)
            e = max(abs(x), abs(y)) / half
            v.append((x + q.x * crumple * .4, y + q.y * crumple * .4, .018 + (q.z * .5 + .5) * crumple - .012 * e * e))
    for j in range(n - 1):
        for i in range(n - 1):
            k = j * n + i
            f.append((k, k + 1, k + n + 1, k + n))
    o = mesh_obj(name, v, f, m)
    s = o.modifiers.new('t', 'SOLIDIFY')
    s.thickness = .010
    s = o.modifiers.new('s', 'SUBSURF')
    s.levels = 1
    return o


def t_gauze():
    return empty('gauze', [join('gauze_m', [gauze_mesh('g', .05, .15, 11, 3)])])


# ------------------------------------------------------------------ export
def ao_bake(dist=.3):
    s = bpy.context.scene
    s.render.engine = 'CYCLES'
    s.cycles.samples = 24
    s.world = s.world or bpy.data.worlds.new('w')
    s.world.light_settings.distance = dist
    s.render.bake.target = 'VERTEX_COLORS'
    obs = [o for o in bpy.data.objects if o.type == 'MESH']
    for o in obs:
        o.hide_render = False
        me = o.data
        if not me.color_attributes:
            me.color_attributes.new('Col', 'BYTE_COLOR', 'POINT')
        me.color_attributes.active_color_index = 0
        me.color_attributes.render_color_index = 0
    for o in obs:
        root = o
        while root.parent:
            root = root.parent
        for q in obs:
            r = q
            while r.parent:
                r = r.parent
            q.hide_render = r is not root
        bpy.ops.object.select_all(action='DESELECT')
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.bake(type='AO')
    for q in obs:
        q.hide_render = False


def export(name, ao=True, dist=.25):
    if ao:
        ao_bake(dist)
    n = sum(len(o.data.loop_triangles) or (o.data.calc_loop_triangles() or len(o.data.loop_triangles)) for o in bpy.data.objects if o.type == 'MESH')
    bpy.ops.export_scene.gltf(filepath=f'{OUT}/{name}.glb', export_format='GLB', export_apply=True, export_yup=False,
                              export_vertex_color='ACTIVE', export_texcoords=False, export_animations=False, export_materials='EXPORT')
    print('BAKED', name, n, 'tris', os.path.getsize(f'{OUT}/{name}.glb') // 1024, 'kB')


def g_tools():
    reset(8)
    MATS.clear()
    for k, f in list(globals().items()):
        if k.startswith('t_'):
            f()
    glove_hand()
    export('tools')


def g_drape():
    """Cloth with a window; folds gather at its border."""
    reset(8)
    MATS.clear()
    m = mat('drape', (.10, .42, .45), 0, .85)
    n, rings = 128, 26
    v, f = [], []
    for j in range(rings):
        t = j / (rings - 1)
        for i in range(n):
            a = i / n * math.tau
            c, s = math.cos(a), math.sin(a)
            k = (abs(c) ** 5 + abs(s) ** 5) ** (-1 / 5)
            wx, wy = .97, 1.13
            x0, y0 = c * k * wx, s * k * wy
            g = 1 + 2.6 * t ** 1.5
            x, y = x0 * g, y0 * g
            wr = mn.noise(Vector((c * 2.2, s * 2.2, t * 1.2)))
            fold = math.sin(a * 17 + wr * 9 + t * 2) * .035 * (1 - abs(t - .35) * 1.2) + wr * .09 + mn.noise(Vector((x * 1.5, y * 1.5, 4))) * .16 * t
            roll = .055 * math.exp(-((t - .035) / .03) ** 2)
            z = .03 + fold * min(1, t * 5) * .8 + roll + .16 * min(1, t * 6) - .16 * (x0 * x0 * .55 + y0 * y0 * .22)
            if j == 0:
                z -= .09
            v.append((x, y, z))
    for j in range(rings - 1):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            f.append((a, b, b + n, a + n))
    o = mesh_obj('drape', v, f, m)
    export('drape', dist=.35)


def organ(name, fn_verts, m):
    pass


def bent_tube(name, pts, rad, m, seg=16, steps=26, lump=.0, seed=0, caps=True):
    """Closed organic tube with rounded ends, baked to mesh with noise lumps."""
    c = path(name, pts, rad, m, 16)
    c.data.resolution_u = 10
    o = apply_all(c)
    o.name = name
    if lump:
        for vv in o.data.vertices:
            q = mn.noise(vv.co * 7 + Vector((seed, 0, 0)))
            vv.co += vv.normal * q * lump
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.shade_smooth()
    return o


def g_nodo():
    """The appendix, its mesentery with the little artery, and the loop that hides it."""
    reset(8)
    MATS.clear()
    gut, sick, fat = mat('gut', (.9, .55, .47)), mat('sick', (.85, .30, .26)), mat('fat', (.95, .75, .4))
    ap = bent_tube('appendix', [(0, 0, 0), (.02, .10, .05), (.10, .22, .07), (.22, .30, .06), (.36, .30, .05), (.47, .24, .05), (.505, .20, .05)], [.052, .062, .076, .092, .105, .085, .02], sick, lump=.012, seed=2)
    base = join('cecum', [bent_tube('cb', [(-.42, .10, -.07), (-.22, .02, -.03), (-.05, -.05, -.02), (.10, -.18, -.05), (.14, -.42, -.10)], [.12, .175, .19, .175, .12], gut, lump=.03, seed=5)])
    meso = []
    v, f = [], []
    top = [(.0, .0), (.05, .16), (.12, .24), (.22, .30), (.33, .30), (.44, .25)]
    bot = [(.10, -.10), (.16, -.02), (.22, .04), (.28, .07), (.35, .10), (.42, .14)]
    for i, (a, b) in enumerate(zip(top, bot)):
        for k in range(5):
            t = k / 4
            v.append((a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, .03 - .06 * t + .012 * math.sin(i * 2 + k * 1.7)))
    for i in range(5):
        for k in range(4):
            q = i * 5 + k
            f.append((q, q + 1, q + 6, q + 5))
    ms = mesh_obj('meso', v, f, fat)
    sb = ms.modifiers.new('s', 'SUBSURF')
    sb.levels = 2
    so = ms.modifiers.new('t', 'SOLIDIFY')
    so.thickness = .03
    join('meso', [ms])
    art = join('artery', [path('ar', [(.40, -.12, .02), (.30, -.02, .045), (.22, .08, .05), (.16, .17, .05)], [.022, .020, .018, .010], mat('artery', (.8, .12, .12)))])
    lp = join('loop', [bent_tube('lp', [(-.62, .16, -.05), (-.34, .23, .05), (.0, .16, .08), (.30, .20, .07), (.62, .10, -.06)], [.15, .17, .175, .17, .15], gut, lump=.022, seed=9)])
    export('nodo')


def shard(name, pts, th, m, z=0):
    o = plate(name, pts, th, m, .006)
    return join(name, [o])


def g_schegge():
    """Things that do not belong inside people. All lie along +X, buried end at the left."""
    reset(8)
    MATS.clear()
    gl = mat('shard', (.6, .85, .8), 0, .05, .5)
    shard('glass_a', [(-.16, -.02), (.02, -.075), (.20, -.03), (.23, .03), (.05, .062), (-.12, .03)], .035, gl)
    shard('glass_b', [(-.14, .0), (.0, -.05), (.17, -.055), (.20, .045), (.04, .055)], .03, gl)
    shard('glass_c', [(-.20, .0), (-.02, -.055), (.16, -.02), (.19, .035), (.0, .045)], .03, gl)
    shard('glass_big', [(-.30, .0), (-.10, -.085), (.18, -.11), (.33, -.03), (.30, .07), (.05, .095), (-.18, .05)], .05, gl)
    w = mat('wood', (.55, .36, .2), 0, .8)
    o = plate('wood', [(-.36, .0), (-.15, -.05), (.25, -.075), (.40, -.05), (.36, .0), (.42, .035), (.22, .06), (-.10, .045)], .085, w, .012)
    join('splinter', [o])
    s = steel()
    join('sewneedle', [path('n', [(-.24, 0, 0), (.0, 0, .004), (.20, 0, 0), (.24, 0, 0)], [.002, .012, .012, .008], s, 12)])
    ir = mat('oldwood', (.36, .24, .16), 0, .85)
    o = plate('i', [(-.22, .01), (-.05, -.045), (.10, -.03), (.22, -.055), (.25, .01), (.12, .05), (-.04, .035)], .085, ir, .018)
    join('relic', [o])
    bpy.ops.mesh.primitive_torus_add(major_radius=.115, minor_radius=.026, major_segments=48, minor_segments=14, rotation=(1.15, 0, .3))
    r = bpy.context.object
    r.data.materials.append(mat('gold', (.95, .72, .3), 1, .2))
    bpy.ops.object.shade_smooth()
    join('ring', [r])
    ln = path('l', [(-.52, -.10, .0), (-.40, .06, .02), (-.27, -.05, .02), (-.13, .05, .02), (.0, .0, .02), (.10, .0, .02)], .009, mat('thread', (.15, .2, .45), 0, .5))
    join('line', [ln])
    export('schegge')


def g_costole():
    reset(8)
    MATS.clear()
    b = mat('bone', (.92, .86, .74), 0, .5)
    for i, y in enumerate((.60, -.60)):
        o = bent_tube(f'rib_{i}', [(-1.35, y - .10, -.10), (-.7, y + .02, .0), (0, y + .06, .03), (.7, y + .02, .0), (1.35, y - .12, -.10)], [.11, .105, .10, .105, .11], b, lump=.02, seed=i)
        join(f'rib_{i}', [o])
    export('costole')


def g_gola():
    """Windpipe, the growth, its vessels and the nerve that carries the voice."""
    reset(8)
    MATS.clear()
    rings = [bent_tube('t', [(0, -1.3, -.05), (0, 0, 0), (0, 1.3, -.05)], [.20, .21, .20], mat('pale', (.95, .85, .78)), lump=.004)]
    for k in range(11):
        bpy.ops.mesh.primitive_torus_add(major_radius=.20, minor_radius=.032, location=(0, -1.15 + k * .23, -.005), rotation=(math.pi / 2, 0, 0), major_segments=32, minor_segments=8)
        o = bpy.context.object
        o.data.materials.append(mat('pale'))
        bpy.ops.object.shade_smooth()
        rings.append(o)
    join('trachea', rings)
    m = ball('m', (0, 0, 0), (.25, .30, .20), mat('mass', (.8, .62, .78)), 40)
    m = apply_all(m)
    for v in m.data.vertices:
        v.co += v.normal * (mn.noise(v.co * 6) * .045 + mn.noise(v.co * 14) * .012)
    join('mass', [m])
    lobe = bent_tube('l', [(-.10, -.52, -.03), (-.16, -.2, .04), (-.16, .2, .05), (-.08, .56, -.03)], [.10, .17, .17, .09], mat('sick'), lump=.02, seed=3)
    join('lobe', [lobe])
    n = [path('n', [(.52, -1.2, -.02), (.44, -.55, .03), (.33, -.14, .06), (.31, .16, .06), (.40, .55, .03), (.34, 1.2, .0)], .020, mat('nerve', (.96, .88, .6)), 10)]
    n.append(path('n2', [(.31, .16, .06), (.22, .32, .05), (.16, .44, .02)], [.014, .012, .008], mat('nerve'), 10))
    join('nerve', n)
    a = [path('a', [(.85, .75, -.02), (.55, .62, .02), (.24, .46, .05), (.06, .30, .05)], [.034, .032, .028, .014], mat('artery', (.8, .1, .1)), 12)]
    join('art_top', a)
    v = [path('v', [(.80, -.72, -.03), (.50, -.52, .02), (.22, -.40, .05), (.05, -.26, .05)], [.040, .038, .032, .016], mat('vein', (.3, .3, .5)), 12)]
    join('vein_low', v)
    export('gola')


def g_vasi():
    """Loose vessels used in several operations: a trunk with a side tear, and a bridge graft."""
    reset(8)
    MATS.clear()
    a, v = mat('artery', (.8, .1, .1)), mat('vein', (.3, .3, .5))
    join('trunk', [path('t', [(-1.2, .16, -.06), (-.55, .06, .0), (0, .0, .02), (.55, -.05, .0), (1.2, -.16, -.06)], .062, a, 16), path('b', [(-.35, .04, .02), (-.20, .25, .02), (-.02, .50, -.04), (.05, .9, -.1)], [.036, .032, .028, .024], a, 12)])
    join('trunk_v', [path('t', [(-1.2, -.06, -.10), (-.5, -.16, -.04), (.1, -.20, -.03), (.6, -.27, -.05), (1.2, -.40, -.1)], .075, v, 16)])
    join('stalk', [path('s', [(-.9, .5, -.08), (-.55, .22, .0), (-.25, .02, .03), (.05, -.12, .02), (.3, -.18, -.03)], [.055, .052, .05, .05, .04], a, 14), path('s2', [(-.95, .34, -.10), (-.6, .10, -.02), (-.3, -.10, .0), (.0, -.26, .0), (.25, -.34, -.04)], [.066, .062, .06, .055, .045], v, 14)])
    export('vasi')


ALL = {k[2:]: v for k, v in globals().items() if k.startswith('g_')}
if __name__ == '__main__':
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for n in names or ALL:
        ALL[n]()
    print('DONE')
