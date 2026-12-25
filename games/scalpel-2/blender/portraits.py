"""Crew and patients: one parametric head, dressed differently. Face looks at -Y."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from mathutils import Vector, noise as mn


def pmat(name, col, rough=.5, metal=0, sss=0.0, bump=0.0, bscale=40, alpha=1, coat=0):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*lin(col), 1)
    p.inputs['Roughness'].default_value = rough
    p.inputs['Metallic'].default_value = metal
    p.inputs['Subsurface Weight'].default_value = sss
    p.inputs['Subsurface Radius'].default_value = (.22, .08, .05)
    p.inputs['Subsurface Scale'].default_value = .35
    p.inputs['Alpha'].default_value = alpha
    p.inputs['Coat Weight'].default_value = coat
    if bump:
        t = m.node_tree
        n = t.nodes.new('ShaderNodeTexNoise')
        n.inputs['Scale'].default_value = bscale
        b = t.nodes.new('ShaderNodeBump')
        b.inputs['Strength'].default_value = bump
        t.links.new(n.outputs[0], b.inputs['Height'])
        t.links.new(b.outputs[0], p.inputs['Normal'])
    return m


def skin_mat(c):
    """Skin with blush, lips and stubble painted by position."""
    m = pmat('skin', c['skin'], .48, 0, .25, .06, 60)
    t = m.node_tree
    p = t.nodes['Principled BSDF']
    g = NG.__new__(NG)
    g.m, g.t = m, t
    g.pos = t.nodes.new('ShaderNodeTexCoord').outputs['Object']

    def blob(cx, cy, cz, sx, sy, sz, soft=.5):
        mp = t.nodes.new('ShaderNodeMapping')
        mp.vector_type = 'TEXTURE'
        t.links.new(g.pos, mp.inputs[0])
        mp.inputs['Location'].default_value = (cx, cy, cz)
        mp.inputs['Scale'].default_value = (sx, sy, sz)
        ln = t.nodes.new('ShaderNodeVectorMath')
        ln.operation = 'LENGTH'
        t.links.new(mp.outputs[0], ln.inputs[0])
        return g.ramp(ln.outputs['Value'], (soft, 1.0), (1.0, 0.0))
    s = c['skin']
    col = g.mix(0.0, s, s)
    blush = (min(1, s[0] * 1.04), s[1] * .70, s[2] * .66)
    for x in (-.42, .42):
        col = g.mix(g.math('MULTIPLY', blob(x, -.72, -.16, .34, .5, .26, .1), .65), col, blush)
    col = g.mix(g.math('MULTIPLY', blob(0, -1.0, -.12, .2, .35, .17, .1), .5), col, blush)
    if c.get('stubble'):
        col = g.mix(g.math('MULTIPLY', blob(0, -.55, -.66, .70, .7, .38, .5), c['stubble']), col, (.30, .28, .28))
    if c.get('mouth', True):
        lip = c.get('lip', (s[0] * .86, s[1] * .52, s[2] * .50))
        w = c.get('mw', .24)
        col = g.mix(g.math('MULTIPLY', blob(0, -.86, -.47, w, .4, .062, .72), .9), col, lip)
    g.put(p.inputs['Base Color'], col)
    return m


G = lambda d2, s: math.exp(-d2 / (2 * s * s))


def head_shape(c):
    jaw, chin, cheek, nose, nl, age = c.get('jaw', .30), c.get('chin', .10), c.get('cheek', .06), c.get('nose', .20), c.get('nl', .0), c.get('age', 0)
    wide = c.get('wide', 1)

    def f(v):
        x, y, z = v
        X, Yy, Zz = x * .80 * wide, y * .88, z * 1.02
        if z < 0:
            k = (-z) ** 1.6
            X *= 1 - jaw * k
            Yy = Yy * (1 - .10 * k) - chin * k * (1 if y < 0 else .1)
        if y < 0:
            fr = min(1, -y * 1.6)
            for s in (-1, 1):
                X += s * cheek * fr * G((x - s * .52) ** 2 + (z + .22) ** 2, .20)
                Yy -= cheek * fr * G((x - s * .45) ** 2 + (z + .20) ** 2, .18)
                Yy += .11 * fr * G((x - s * .38) ** 2 * .8 + (z - .13) ** 2 * 1.5, .15)
                Yy -= (.05 + .03 * age) * fr * G((x - s * .36) ** 2 * .5 + (z - .33) ** 2 * 2.4, .13)
                Yy += .03 * age * fr * G((x - s * .30 - s * .10 * (-.25 - z)) ** 2 * 5 + (z + .36) ** 2, .15)
                Yy -= nose * .42 * fr * G((x - s * .115) ** 2 * 1.5 + (z + .165 + nl) ** 2 * 1.6, .062)
            Yy -= nose * fr * G(x * x * 2.2 + max(0, abs(z + .02 + nl * .5) - .10) ** 2 * 2.2, .085) * (.62 + .38 * min(1, max(0, .25 - z) / .4))
            Yy -= nose * .55 * fr * G(x * x * 1.2 + (z + .15 + nl) ** 2 * 1.4, .085)
            Yy -= .055 * fr * G(x * x * .30 + (z + .425) ** 2 * 3, .075) + .065 * fr * G(x * x * .42 + (z + .515) ** 2 * 3, .075)
            Yy += .05 * fr * G(x * x * .22 + (z + .468) ** 2 * 9, .06)
            Yy -= .05 * fr * G(x * x + (z + .78) ** 2, .16)
        return X, Yy, Zz
    return f


def uv_head(c, mat):
    n, r = 150, 110
    f = head_shape(c)
    v, fc = [], []
    for j in range(r + 1):
        th = j / r * math.pi
        for i in range(n):
            a = i / n * math.tau
            v.append(f((math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), math.cos(th))))
    for j in range(r):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            fc.append((a, a + n, b + n, b))
    o = mesh_obj('head', v, fc, mat)
    return o, f


def eyes(c, skin, f):
    white, dark = pmat('white', (.95, .94, .90), .12, coat=1), pmat('pupil', (.03, .03, .04), .1)
    iris = pmat('iris', c.get('iris', (.25, .42, .45)), .25)
    look = c.get('look', (.0, .0))
    ys = -.635 + c.get('eyein', 0)
    op = c.get('open', .62)
    for s in (-1, 1):
        P = Vector((s * .30 * c.get('wide', 1), ys, .125))
        R = .172
        ball('eye', P, R, white, 40)
        d = Vector((look[0], -1, look[1])).normalized()
        for r, dist, m in ((.096, .962, iris), (.050, 1.0, dark)):
            q = ball('i', P + d * R * (dist - .10), (r, r, .02 + .008), m, 32)
            q.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
            q.scale = (r, r, .030)
        q = ball('glint', P + (d + Vector((-.30, 0, .32))).normalized() * R * 1.01, .015, pmat('gl', (1, 1, 1), .1), 12)
        q.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.6
        q.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Color'].default_value = (1, 1, 1, 1)
        # lids: shells of skin rotated over the eye
        for up in (1, -1):
            n = 28
            vv, ff = [], []
            k = op if up > 0 else .50
            for j in range(9):
                e = (j / 8) * 1.45 + k * .62
                for i in range(n + 1):
                    a = (i / n - .5) * math.pi * 1.06
                    x = math.sin(a) * math.cos(e * .0)
                    r = R * 1.085
                    yy = -math.cos(a) * math.cos(e)
                    zz = math.sin(e) * up * (math.cos(a) * .72 + .28)
                    vv.append((P.x + x * r * 1.06, P.y + yy * r, P.z + zz * r + s * x * c.get('slant', .0) * r))
            for j in range(8):
                for i in range(n):
                    a = j * (n + 1) + i
                    ff.append((a, a + 1, a + n + 2, a + n + 1))
            o = mesh_obj('lid', vv, ff, skin)
            so = o.modifiers.new('s', 'SOLIDIFY')
            so.thickness = .022
            if up > 0 and c.get('lash', 0):
                pts = [vv[i] for i in range(0, n + 1, 4)]
                tube('lash', [(p[0], p[1] - .008, p[2]) for p in pts], c['lash'], dark, 8)


def on_face(f, x, z, out=0.0, wide=1):
    """Point of the face surface seen at (x, z)."""
    vx, vz = x / (.80 * wide), z / 1.02
    for _ in range(4):
        p = f((vx, -math.sqrt(max(.02, 1 - vx * vx - vz * vz)), vz))
        vx += (x - p[0]) * 1.1
        vz += (z - p[2]) * .9
    return (p[0], p[1] - out, p[2])


def mouth(c, f):
    w, s = c.get('mw', .24), c.get('smile', .35)
    m = pmat('ml', [v * .30 for v in c['skin']], .5)
    tube('mouth', [on_face(f, w * k, -.470 + s * .075 * k * k - .012 * (1 - k * k), .004) for k in np.linspace(-1, 1, 9)], [.004, .010, .012, .012, .012, .012, .012, .010, .004], m, 10)


def brows(c, m, f):
    a = c.get('brow', 0)
    for s in (-1, 1):
        pts = [on_face(f, s * (.13 + .36 * t), .375 + a * (.5 - t) * .22 + .05 * math.sin(t * 3.0), .012) for t in (0, .35, .7, 1)]
        w = c.get('bw', .034)
        tube('brow', pts, [w, w * 1.15, w * .9, w * .4], m, 12, wobble=.1, seed=s + 2)


def ears(c, skin):
    for s in (-1, 1):
        o = ball('ear', (s * .80 * c.get('wide', 1), .06, .02), (.075, .15, .215), skin, 32, rot=(.12, 0, s * .32))
        o2 = ball('earin', (s * .855 * c.get('wide', 1), .015, .02), (.03, .085, .135), pmat('earin', [v * .72 for v in c['skin']], .6), 24, rot=(.12, 0, s * .32))


def clumps(fn, n, r, m, seed=1, lump=.35):
    rnd = random.Random(seed)
    for i in range(n):
        p = fn(rnd)
        if p is None:
            continue
        k = r * rnd.uniform(1 - lump, 1 + lump)
        ball('hair', p, (k, k, k * rnd.uniform(.7, 1.1)), m, 16, rot=(rnd.random() * 3, rnd.random() * 3, 0))


def scalp(m, f, zmin=.30, grow=1.045, back=-.55, front=.0):
    """Hair as an offset shell of the skull with a soft hairline."""
    n, r = 96, 60
    v, fc = [], []
    for j in range(r + 1):
        th = j / r * math.pi * .80
        for i in range(n):
            a = i / n * math.tau
            p = (math.sin(th) * math.cos(a), math.sin(th) * math.sin(a), math.cos(th))
            x, y, z = f(p)
            line = zmin + (back - zmin) * max(0, min(1, p[1] * .9 + .45)) + front * math.sin(a * 9) * .03
            g = grow + .02 * math.sin(a * 23 + j * .22) + .012 * math.sin(a * 41)
            if z < line:
                g = .93
            v.append((x * g, y * g, z * g))
    for j in range(r):
        for i in range(n):
            a, b = j * n + i, j * n + (i + 1) % n
            fc.append((a, a + n, b + n, b))
    o = mesh_obj('scalp', v, fc, m)
    s = o.modifiers.new('s', 'SMOOTH')
    s.iterations = 2
    return o


def lathe(name, prof, m, seg=64, loc=(0, 0, 0), sq=1.0):
    v, fc = [], []
    for r, z in prof:
        for i in range(seg):
            a = i / seg * math.tau
            v.append((math.cos(a) * r + loc[0], math.sin(a) * r * sq + loc[1], z + loc[2]))
    for j in range(len(prof) - 1):
        for i in range(seg):
            a, b = j * seg + i, j * seg + (i + 1) % seg
            fc.append((a, b, b + seg, a + seg))
    return mesh_obj(name, v, fc, m)


def bust(c, skin):
    tube('neck', [(0, .16, -.62), (0, .20, -1.05), (0, .24, -1.6)], [.40, .37, .46], skin, 40)
    m = pmat('cloth', c.get('cloth', (.12, .42, .46)), .85, bump=.25, bscale=70)
    sh = lathe('body', [(.38, -1.12), (.50, -1.17), (.86, -1.30), (1.22, -1.50), (1.38, -1.85), (1.40, -2.6)], m, loc=(0, .26, 0), sq=.62)
    displace(sh, .05, .5)
    if c.get('collar') == 'v':
        tube('col', [(-.40, .0, -1.12), (-.22, -.42, -1.32), (0, -.56, -1.60), (.22, -.42, -1.32), (.40, .0, -1.12)], .055, pmat('col', [v * .8 for v in c.get('cloth')], .8), 14)
    if c.get('collar') == 'roll':
        for k in range(3):
            bpy.ops.mesh.primitive_torus_add(major_radius=.45 + .03 * k, minor_radius=.10, location=(0, .20, -1.02 - .10 * k), major_segments=60)
            o = bpy.context.object
            bpy.ops.object.shade_smooth()
            o.data.materials.append(m)
    if c.get('collar') == 'shirt':
        w = pmat('shirt', (.92, .91, .86), .8)
        for s in (-1, 1):
            o = mesh_obj('c', [(s * .02, -.40, -1.16), (s * .40, -.12, -1.02), (s * .46, -.22, -1.30), (s * .20, -.52, -1.46)], [(0, 1, 2, 3)], w)
            so = o.modifiers.new('s', 'SOLIDIFY')
            so.thickness = .05
        tube('tie', [(0, -.50, -1.24), (0, -.60, -1.5), (0, -.62, -2.2)], [.06, .085, .13], pmat('tie', c.get('tie', (.45, .12, .14)), .6), 12)


def scrub_cap(c, f, pattern=None):
    m = pmat('cap', c.get('cap', (.15, .48, .52)), .85, bump=.2, bscale=50)
    if pattern:
        g = NG.__new__(NG)
        g.m, g.t = m, m.node_tree
        g.pos = m.node_tree.nodes.new('ShaderNodeTexCoord').outputs['Object']
        v = g.voronoi(5.2, rnd=.25)
        g.put(m.node_tree.nodes['Principled BSDF'].inputs['Base Color'], g.mix(g.ramp(v, (.24, 1.0), (.28, 0.0)), c.get('cap'), pattern))
    o = scalp(m, f, .42, 1.09, -.28)
    displace(o, .05, .35)
    tube('band', [(math.cos(a) * .90 * c.get('wide', 1), math.sin(a) * .98 - .0, .43 - .36 * max(0, math.sin(a) * .9 + .1)) for a in np.linspace(0, math.tau, 14)[:-1]], .045, m, 12, closed=True)


def mask_down(c):
    m = pmat('mask', (.72, .88, .90), .9, bump=.15, bscale=60)
    o = ball('m', (0, -.50, -.98), (.42, .22, .20), m, 40)
    for s in (-1, 1):
        tube('s', [(s * .36, -.45, -.94), (s * .62, -.05, -.62), (s * .80, .10, -.12)], .012, m, 8)


def mask_up(c):
    m = pmat('mask', (.62, .84, .87), .9, bump=.15, bscale=60)
    n = 40
    v, fc = [], []
    for j in range(22):
        t = j / 21
        z = -.02 - .92 * t
        for i in range(n):
            a = (i / (n - 1) - .5) * 2.5
            r = .80 - .16 * t * t
            y = -math.cos(a) * (.90 + .26 * math.sin(math.pi * min(1, t * 1.05)) * math.cos(a) ** 3) + .02
            v.append((math.sin(a) * r, y - .05, z + .06 * math.cos(a * 2.2) * (1 - t) + .012 * math.sin(t * 19)))
    for j in range(21):
        for i in range(n - 1):
            a = j * n + i
            fc.append((a, a + n, a + n + 1, a + 1))
    o = mesh_obj('mask', v, fc, m)
    so = o.modifiers.new('s', 'SOLIDIFY')
    so.thickness = .02
    for s in (-1, 1):
        for z in (-.05, -.78):
            tube('s', [(s * .74, -.32, z), (s * .84, .0, z * .5 + .02), (s * .84, .12, .06)], .012, m, 8)


def glasses(c, r=.225):
    m = pmat('frame', c.get('frame', (.75, .55, .25)), .3, .9)
    for s in (-1, 1):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=.016, major_segments=56, location=(s * .30, -.90, .10), rotation=(math.pi / 2 - .06, 0, -s * .10))
        o = bpy.context.object
        bpy.ops.object.shade_smooth()
        o.data.materials.append(m)
        tube('t', [(s * (.30 + r), -.88, .13), (s * .80, -.45, .14), (s * .86, .05, .10)], .013, m, 8)
    tube('b', [(-.085, -.92, .13), (0, -.95, .17), (.085, -.92, .13)], .014, m, 8)


def beard(c, m, f, big=True):
    def p(r):
        a = r.uniform(-1.35, 1.35)
        z = r.uniform(-1.05 if big else -.86, -.40)
        w = .74 - .30 * max(0, -z - .5)
        if z > -.56 and abs(a) < .42:
            return None
        return (math.sin(a) * w, -math.cos(a) * (.78 + (.12 if big else .03)) - .02, z)
    clumps(p, 420 if big else 260, .085 if big else .055, m, 5)
    for s in (-1, 1):
        tube('mo', [(0, -1.0, -.36), (s * .14, -1.0, -.38), (s * .30, -.88, -.47)], [.05, .07, .03], m, 12, wobble=.2)


CAST = {
    'nives': dict(skin=(.88, .68, .57), hair=(.80, .80, .80), iris=(.30, .48, .56), age=1, jaw=.33, nose=.20, open=.72, smile=.4, mw=.22, cloth=(.13, .40, .44), collar='v', brow=-.15, bw=.026, lash=.010, dress='nives'),
    'teo': dict(skin=(.80, .56, .42), hair=(.16, .10, .08), iris=(.36, .22, .12), jaw=.36, nose=.19, open=.44, cheek=.07, cloth=(.13, .40, .44), collar='v', smile=.8, brow=.35, bw=.036, cap=(.93, .80, .45), dress='teo', wide=.97),
    'oria': dict(skin=(.60, .38, .27), hair=(.13, .11, .12), iris=(.28, .20, .12), age=.6, jaw=.24, nose=.23, open=.70, cloth=(.12, .17, .30), collar='roll', brow=-.35, bw=.036, lash=.012, smile=.1, dress='oria', mw=.25),
    'frisia': dict(skin=(.90, .71, .62), hair=(.36, .26, .18), iris=(.42, .45, .38), age=.5, jaw=.42, nose=.27, nl=.05, open=.80, cloth=(.28, .30, .34), collar='shirt', brow=-.5, bw=.026, smile=-.5, dress='frisia', wide=.90, cheek=.02),
    'baldo': dict(skin=(.84, .60, .47), hair=(.86, .84, .80), iris=(.25, .45, .62), age=1, jaw=.16, nose=.27, open=.72, cloth=(.55, .38, .18), collar='roll', brow=.1, bw=.055, dress='baldo', wide=1.06, cheek=.09),
    'pino': dict(skin=(.86, .63, .49), hair=(.55, .26, .12), iris=(.30, .42, .22), jaw=.36, nose=.17, open=.46, cloth=(.85, .85, .80), collar='roll', brow=.5, bw=.032, smile=1.0, dress='pino', wide=.96, look=(.12, .05)),
    'ines': dict(skin=(.50, .31, .21), hair=(.08, .06, .07), iris=(.20, .13, .08), jaw=.30, nose=.18, open=.54, cloth=(.10, .12, .15), collar='roll', brow=-.1, bw=.032, lash=.013, dress='ines', lip=(.52, .25, .22)),
    'zita': dict(skin=(.87, .69, .58), hair=(.66, .30, .22), iris=(.36, .30, .18), age=.9, jaw=.28, nose=.19, open=.66, cloth=(.55, .20, .28), collar='v', brow=.3, bw=.024, lash=.010, dress='zita', smile=.9, wide=1.02, cheek=.08),
    'elio': dict(skin=(.42, .27, .19), hair=(.20, .20, .21), iris=(.18, .12, .08), age=.6, jaw=.20, nose=.24, open=.60, cloth=(.75, .52, .20), collar='shirt', tie=(.15, .30, .34), brow=.25, bw=.042, dress='elio', smile=.7, wide=1.03, cheek=.10, stubble=.25, lip=(.45, .22, .20)),
    'amalia': dict(skin=(.93, .76, .67), hair=(.20, .13, .15), iris=(.30, .42, .36), jaw=.35, nose=.17, open=.56, cloth=(.40, .16, .30), collar='v', brow=.15, bw=.028, lash=.016, dress='amalia', smile=.7, lip=(.78, .24, .26), mw=.23),
}


def dress(kind, c, f):
    h = pmat('hair', c['hair'], .55, bump=.5, bscale=26)
    if kind == 'nives':
        scalp(h, f, .50, 1.06, -.40)
        o = ball('bun', (.12, .55, .98), (.34, .34, .30), h, 40)
        displace(o, .06, .16)
        tube('lock', [(-.45, -.62, .66), (-.72, -.48, .36), (-.84, -.22, -.08)], [.05, .05, .015], h, 10)
        glasses(c, .235)
        mask_down(c)
    elif kind == 'teo':
        clumps(lambda r: (lambda a: (math.cos(a) * .83, math.sin(a) * .80 + .05, r.uniform(.12, .50) - .2 * max(0, math.sin(a))) if math.sin(a) > -.80 else None)(r.uniform(0, math.tau)), 300, .062, h, 3)
        scrub_cap(c, f, (.13, .33, .45))
        clumps(lambda r: (r.uniform(-.40, .22), -.86 + r.uniform(-.04, .04), .43 + r.uniform(-.05, .05)), 40, .06, h, 8)
        mask_down(c)
    elif kind == 'oria':
        scalp(h, f, .44, 1.05, -.5)
        for k in range(9):
            ball('br', (.68 - .02 * k, -.18 - .05 * k, -.45 - .17 * k), (.13 - .006 * k, .12, .12), h, 20, rot=(0, .5, 0))
        n = pmat('navy', (.09, .13, .24), .8, bump=.1)
        lathe('cap', [(.86, .52), (.90, .60), (.92, .78), (1.16, .94), (1.18, 1.0), (.9, 1.10), (.3, 1.13), (0, 1.13)], n, loc=(0, .06, 0))
        lathe('band', [(.905, .56), (.925, .58), (.935, .72), (.92, .76)], pmat('gold', (.86, .66, .28), .35, .8), loc=(0, .06, 0))
        v = []
        for j in range(6):
            for i in range(20):
                a = (i / 19 - .5) * 2.2
                r = .88 + j * .065
                v.append((math.sin(a) * r * .98, -math.cos(a) * r + .06, .56 - j * .035 - .05 * (j / 5) * (1 - math.cos(a))))
        o = mesh_obj('visor', v, [(j * 20 + i, j * 20 + i + 1, j * 20 + i + 21, j * 20 + i + 20) for j in range(5) for i in range(19)], pmat('visor', (.03, .04, .06), .15, coat=1))
        o.modifiers.new('s', 'SOLIDIFY').thickness = .03
        ball('badge', (0, -.90, .70), (.10, .03, .10), pmat('gold2', (.90, .70, .30), .3, .9), 20)
    elif kind == 'frisia':
        scalp(h, f, .56, 1.045, -.35)
        for s in (-1, 1):
            tube('mu', [(s * .01, -1.01, -.36), (s * .13, -1.0, -.375), (s * .27, -.90, -.36)], [.028, .03, .006], h, 10)
        n = pmat('felt', (.24, .25, .28), .9, bump=.2)
        lathe('hat', [(1.42, .60), (1.45, .63), (.90, .66), (.88, .70), (.86, 1.10), (.74, 1.24), (.35, 1.20), (0, 1.16)], n, loc=(0, .06, 0))
        lathe('ribbon', [(.905, .67), (.91, .68), (.895, .80), (.885, .81)], pmat('rb', (.45, .12, .14), .5), loc=(0, .06, 0))
        glasses(dict(frame=(.15, .15, .17)), .19)
    elif kind == 'baldo':
        beard(c, h, f)
        scalp(h, f, .50, 1.05, -.5)
        k = pmat('knit', (.62, .16, .14), .95, bump=.7, bscale=22)
        lathe('beanie', [(.90, .40), (.96, .42), (.98, .52), (.95, .62), (.90, .66), (.88, .85), (.70, 1.10), (.35, 1.24), (0, 1.27)], k, loc=(0, .08, 0))
    elif kind == 'pino':
        scalp(h, f, .52, 1.05, -.5)
        clumps(lambda r: (lambda a, q: (math.cos(a) * q * .86, math.sin(a) * q * .9 + .04, math.sqrt(max(0, 1 - q * q)) * .92 + .16))(r.uniform(0, math.tau), r.uniform(0, .93) ** .6), 170, .135, h, 4)
        for x, z in ((-.40, -.10), (-.30, -.17), (.33, -.12), (.44, -.18), (.38, -.05), (-.48, -.19), (.1, -.06), (-.09, -.10)):
            y = f(Vector((x / .8, -math.sqrt(max(.05, 1 - (x / .8) ** 2 - z * z)), z)))[1]
            ball('fr', (x, y + .002, z), (.017, .006, .017), pmat('fr', (.62, .34, .20), .6), 10)
    elif kind == 'ines':
        clumps(lambda r: (lambda a, q: (math.cos(a) * q, math.sin(a) * q * .95 + .10, math.sqrt(max(0, 1.05 - q * q)) * .95 + .05) if not (math.sin(a) < -.55 and q > .82) else None)(r.uniform(0, math.tau), r.uniform(0, 1.0) ** .5), 330, .13, h, 4)
        scalp(h, f, .50, 1.03, -.4)
        m = pmat('mk', (.95, .62, .16), .4)
        tube('strap', [(math.cos(a) * .97, math.sin(a) * 1.02, .62 + .08 * math.sin(a)) for a in np.linspace(0, math.tau, 12)[:-1]], .05, pmat('rub', (.05, .06, .07), .6), 10, closed=True)
        o = ball('gog', (0, -.98, .74), (.40, .12, .19), m, 40)
        ball('gogl', (0, -1.05, .75), (.34, .09, .145), pmat('gls', (.10, .30, .36), .05, .2, coat=1), 40)
    elif kind == 'zita':
        scalp(h, f, .50, 1.07, -.55)
        clumps(lambda r: (lambda a, z: (math.cos(a) * .88, math.sin(a) * .86 + .10, z) if math.sin(a) > -.55 else None)(r.uniform(0, math.tau), r.uniform(-.75, .62)), 330, .15, h, 6)
        clumps(lambda r: (r.uniform(-.70, .70), -.60 + r.uniform(-.06, .08), .72 + r.uniform(-.06, .16)), 70, .13, h, 9)
        for s in (-1, 1):
            ball('er', (s * .85, -.02, -.28), .055, pmat('pearl', (.95, .92, .86), .15, coat=1), 20)
        tape = pmat('tape', (.95, .82, .32), .6)
        tube('tape', [(-.55, -.55, -2.0), (-.50, -.38, -1.45), (-.44, .1, -1.10), (0, .60, -1.0), (.44, .1, -1.10), (.52, -.40, -1.5), (.58, -.55, -2.1)], .045, tape, 10)
    elif kind == 'elio':
        beard(c, h, f, False)
        scalp(h, f, .52, 1.035, -.4)
        n = pmat('straw', (.86, .70, .42), .85, bump=.6, bscale=30)
        lathe('hat', [(1.18, .56), (1.20, .59), (.90, .63), (.88, .66), (.86, .98), (.80, 1.06), (.3, 1.05), (0, 1.05)], n, loc=(0, .10, 0))
        lathe('ribbon', [(.905, .63), (.91, .64), (.895, .78), (.885, .79)], pmat('rb', (.15, .30, .34), .5), loc=(0, .10, 0))
    elif kind == 'amalia':
        scalp(h, f, .52, 1.08, -.8)
        for s in (-1, 1):
            tube('w', [(s * .12, -.74, .80), (s * .58, -.70, .52), (s * .86, -.30, .05), (s * .90, .0, -.55), (s * .74, -.10, -1.15), (s * .82, -.22, -1.6)], [.12, .20, .22, .24, .22, .08], h, 20, wobble=.12, seed=3)
        fl = pmat('flower', (.94, .36, .34), .5, sss=.2)
        for i in range(7):
            a = i / 7 * math.tau
            ball('pt', (.72 + math.cos(a) * .11, -.62 - .04, .60 + math.sin(a) * .11), (.09, .035, .09), fl, 18)
        ball('ct', (.72, -.70, .60), .05, pmat('ct', (.98, .80, .30), .6), 16)


def studio(s, tint=(.10, .30, .34)):
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    b = s.world.node_tree.nodes['Background']
    b.inputs[0].default_value = (.20, .34, .38, 1)
    b.inputs[1].default_value = .55
    for loc, e, size, col in (((-3.2, -4.2, 3.4), 520, 2.2, (1, .86, .70)), ((3.6, -2.2, .6), 120, 3, (.50, .82, .92)), ((2.6, 3.2, 2.8), 420, 1.6, (.60, .92, 1)), ((-2.5, 3, 2), 160, 1.6, (1, .70, .45))):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size, l.color = e, size, col
        o = link(bpy.data.objects.new('l', l))
        o.location = loc
        o.rotation_euler = (Vector((0, 0, -.1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    bg = mesh_obj('bg', [(-9, 3.6, -7), (9, 3.6, -7), (9, 3.6, 8), (-9, 3.6, 8)], [(0, 1, 2, 3)], pmat('bg', tint, 1))
    c = bpy.data.cameras.new('c')
    c.lens = 88
    cam = link(bpy.data.objects.new('c', c))
    cam.location = (-1.35, -7.4, .25)
    cam.rotation_euler = (Vector((0, 0, -.12)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    s.camera = cam
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.film_transparent = False
    s.cycles.use_denoising = True


def cat():
    """Gomena, the ship's cat."""
    fur = pmat('fur', (.42, .37, .34), .9, bump=.9, bscale=34)
    lt = pmat('furl', (.90, .85, .78), .9, bump=.8, bscale=34)
    pk = pmat('pink', (.82, .45, .42), .5)
    h = ball('h', (0, 0, 0), (.95, .82, .80), fur, 96)
    displace(h, .05, .12)
    for s in (-1, 1):
        ball('ck', (s * .22, -.72, -.26), (.30, .24, .22), lt, 48)
        v = [(s * .28, -.12, .62), (s * .88, -.02, .42), (s * .78, .05, 1.28), (s * .52, .22, .60)]
        o = mesh_obj('ear', v, [(0, 1, 2), (1, 3, 2), (3, 0, 2), (0, 3, 1)], fur)
        o.modifiers.new('s', 'SUBSURF').render_levels = 1
        mesh_obj('ein', [(s * .50, -.20, .72), (s * .72, -.17, .66), (s * .72, -.085, .98)], [(0, 1, 2)], pk)
        ball('e', (s * .36, -.70, .12), (.20, .14, .19), pmat('ce', (.86, .72, .22), .1, coat=1), 48)
        ball('p', (s * .36, -.825, .12), (.055, .03, .145), pmat('cp', (.02, .02, .03), .1), 32)
        q = ball('g', (s * .36 - .06, -.85, .19), .025, pmat('cg', (1, 1, 1), .1), 12)
        q.data.materials[0].node_tree.nodes['Principled BSDF'].inputs['Emission Strength'].default_value = 1.5
        for k in range(3):
            tube('wh', [(s * .34, -.88, -.24 - .05 * k), (s * .85, -.86, -.16 - .13 * k), (s * 1.25, -.70, -.20 - .20 * k)], [.009, .007, .002], lt, 6)
    ball('n', (0, -.95, -.10), (.075, .05, .05), pk, 24)
    ball('chin', (0, -.68, -.46), (.22, .18, .14), lt, 32)
    b = ball('b', (0, .35, -1.55), (1.0, .85, 1.0), fur, 64)
    displace(b, .06, .14)
    ball('bib', (0, -.36, -1.35), (.46, .30, .60), lt, 48)
    rope = pmat('rope', (.80, .66, .42), .9, bump=.8, bscale=30)
    bpy.ops.mesh.primitive_torus_add(major_radius=.66, minor_radius=.075, location=(0, .06, -.72), rotation=(.15, 0, 0), major_segments=60)
    bpy.context.object.data.materials.append(rope)
    ball('bell', (0, -.62, -.90), .11, pmat('bell', (.90, .68, .26), .25, .9), 30)


def main():
    names = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    for name in names or [*CAST, 'gomena']:
        s = reset(48, (448, 448))
        studio(s, {'oria': (.10, .16, .28), 'frisia': (.28, .20, .20), 'baldo': (.12, .20, .30), 'amalia': (.28, .12, .20), 'elio': (.26, .20, .10), 'zita': (.30, .16, .18)}.get(name, (.08, .30, .34)))
        if name == 'gomena':
            cat()
        else:
            c = CAST[name]
            sk = skin_mat(c)
            _, f = uv_head(c, sk)
            eyes(c, sk, f)
            ears(c, sk)
            brows(c, pmat('browm', [v * .72 for v in c['hair']], .7), f)
            mouth(c, f)
            bust(c, sk)
            dress(c['dress'], c, f)
        s.render.filepath = f'{OUT}/art_face_{name}.png'
        s.render.image_settings.color_mode = 'RGB'
        bpy.ops.render.render(write_still=True)
        print('BAKED', name)
    print('DONE')


if __name__ == '__main__':
    main()
