"""Six carved wooden figures, one GLB: every figure is a body with a separate head node.
blender -b --factory-startup -P blender/figures.py"""
import sys, os; sys.path.insert(0, os.path.dirname(__file__))
from kit import *
import numpy as np
sc = reset()
paint = mat('paint', '#ffffff', .62, vcol=True)
gloss = mat('gloss', '#ffffff', .12, vcol=True)

def E(loc, r, col=None, rot=(0, 0, 0)): return dict(loc=Vector(loc), r=Vector(r if hasattr(r, '__len__') else (r, r, r)), col=col, rot=Euler([math.radians(a) for a in rot]).to_matrix())
def limb(pts, radii, col, n=5):
    """A chain of balls along a path, for tails, horns and arms."""
    out = []; P = [Vector(p) for p in pts]
    for i in range(len(P) - 1):
        for k in range(n):
            t = k / n; out.append(E(P[i].lerp(P[i + 1], t), radii[i] * (1 - t) + radii[i + 1] * t, col))
    out.append(E(P[-1], radii[-1], col)); return out
def mirror(*parts):
    out = []
    for p in parts:
        out.append(p); q = dict(p); q['loc'] = Vector((-p['loc'].x, p['loc'].y, p['loc'].z))
        M = Matrix.Diagonal((-1, 1, 1)); q['rot'] = M @ p['rot'] @ M; out.append(q)
    return out

def carve(name, solid, marks=(), target=2200, voxel=.035, grain='#000000'):
    objs = []
    for p in solid:
        bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)
        me = bpy.data.meshes.new('b'); bm.to_mesh(me); bm.free()
        me.transform(Matrix.Translation(p['loc']) @ p['rot'].to_4x4() @ Matrix.Diagonal((*p['r'], 1)))
        o = bpy.data.objects.new('b', me); sc.collection.objects.link(o); objs.append(o)
    o = join(objs, name); 
    m = o.modifiers.new('r', 'REMESH'); m.mode = 'VOXEL'; m.voxel_size = voxel
    m = o.modifiers.new('s', 'SMOOTH'); m.iterations = 3; m.factor = .5
    m = o.modifiers.new('d', 'DECIMATE'); m.ratio = 1
    dg = bpy.context.evaluated_depsgraph_get(); dg.update(); n = len(o.evaluated_get(dg).data.polygons) * 2
    m.ratio = min(1, target / max(n, 1)); apply_mods(o)
    me = o.data; me.shade_flat()                        # the facets read as knife marks
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    inv = [(p, p['rot'].transposed()) for p in solid if p['col']]; im = [(p, p['rot'].transposed()) for p in marks]
    def dist(p, R, v):
        q = R @ (v - p['loc']); k = Vector((q.x / p['r'].x, q.y / p['r'].y, q.z / p['r'].z)).length
        return (k - 1) * min(p['r'])
    for f in me.polygons:
        c = f.center; best = min(inv, key=lambda t: dist(t[0], t[1], c))[0]['col']
        for p, R in im:
            if dist(p, R, c) < 0: best = p['col']
        a = Vector(lin(best)); a *= .9 + .2 * (noise.noise(c * 7) * .5 + .5)
        for li in f.loop_indices: col.data[li].color = (*a, 1)
    me.materials.append(paint); return o

def bead(loc, r, color, squash=1, material=None):
    bm = bmesh.new(); bmesh.ops.create_icosphere(bm, subdivisions=2, radius=r); me = bpy.data.meshes.new('bead'); bm.to_mesh(me); bm.free()
    me.transform(Matrix.Translation(loc) @ Matrix.Diagonal((1, squash, 1, 1))); me.shade_smooth()
    col = me.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for d in col.data: d.color = (*lin(color), 1)
    o = bpy.data.objects.new('bead', me); sc.collection.objects.link(o); me.materials.append(material or gloss); return o
def eyes(x, y, z, r, ring=None, look=0):
    out = []
    for s in (-1, 1):
        if ring: out.append(bead((s * x, y + r * .35, z), r * 1.7, ring, .5))
        out.append(bead((s * x, y - (r * .35 if ring else 0), z), r, '#120c0a', .75))
        out.append(bead((s * x + r * .3, y - r * (1.0 if ring else .72), z + r * .38), r * .26, '#ffffff'))
    return out
def cone(p0, p1, r0, r1, color, seg=10, material=None):
    p0, p1 = Vector(p0), Vector(p1); o = lathe('cone', [(0, 0), (r0, 0), (r1, (p1 - p0).length), (0, (p1 - p0).length)], seg, material or gloss)
    o.data.transform(Matrix.Translation(p0) @ (p1 - p0).to_track_quat('Z', 'Y').to_matrix().to_4x4()); o.data.shade_flat()
    col = o.data.color_attributes.new('Col', 'FLOAT_COLOR', 'CORNER')
    for d in col.data: d.color = (*lin(color), 1)
    return o
def scarf(z, r, a, b, tail=1, y=0, ry=None):
    """Knitted scarf with stripes and one hanging end."""
    parts = [E((r * math.cos(t), y + (ry or r) * math.sin(t), z + .03 * math.sin(3 * t)), (.12, .12, .1), a if i % 4 < 2 else b) for i, t in enumerate([k * math.pi / 12 for k in range(24)])]
    parts += [E((tail * (.2 + k * .025), y - (ry or r) - .06 + (.02 * k if k < 3 else .04), z - .1 - k * .1), (.11, .06, .08), a if k % 3 < 2 else b) for k in range(5)]
    return carve('scarf', parts, target=1000, voxel=.03)

figs = []
def figure(name, body, head, pivot):
    b = join(body, name); h = join(head, name + '_head')
    h.data.transform(Matrix.Translation(-Vector(pivot))); h.location = pivot; h.parent = b; figs.append(b)
    print('FIG', name, tris(b), tris(h))

# 1 dormouse ---------------------------------------------------------------
c, l, d = '#8d7763', '#e6d7bf', '#5c4a3d'
figure('ghiro', [carve('b', [E((0, 0, .62), (.6, .54, .66), c), E((0, -.05, .32), (.64, .58, .34), c), *mirror(E((.3, -.42, .12), (.2, .28, .12), l), E((.36, -.42, .72), (.11, .15, .24), c, (40, 0, 24)), E((.13, -.62, .8), (.09, .1, .08), d)), E((0, -.66, .8), (.13, .12, .14), '#b87333'), E((0, -.66, .92), (.13, .12, .07), '#6d4a2c')]
    + limb([(.3, .42, .25), (.85, .4, .3), (1.05, .1, .7), (.95, .05, 1.15)], [.2, .27, .31, .2], d), [E((0, -.45, .55), (.36, .3, .46), l)], 2400), scarf(1.12, .4, '#3f6b57', '#d8c7a4')],
    [carve('h', [E((0, -.04, 1.55), (.5, .46, .43), c), E((0, -.4, 1.42), (.21, .2, .16), l), *mirror(E((.36, .02, 1.93), (.2, .08, .21), c), E((.24, -.28, 1.4), (.2, .18, .16), l))], mirror(E((.36, -.07, 1.93), (.13, .07, .14), '#d59c8c'), E((.2, -.4, 1.6), (.16, .14, .14), d)), 1900),
     *eyes(.2, -.44, 1.6, .088), bead((0, -.6, 1.47), .055, '#6b3f3a')], (0, 0, 1.2))
# 2 marmot -----------------------------------------------------------------
c, l, d = '#a4703f', '#ecd2a0', '#6b4527'
figure('marmotta', [carve('b', [E((0, .02, .75), (.56, .48, .78), c), E((0, 0, .32), (.64, .56, .36), c), *mirror(E((.28, -.44, .1), (.18, .3, .11), d), E((.42, -.3, .92), (.13, .16, .3), c, (52, 0, 28)), E((.1, -.6, .8), (.1, .11, .09), d)), E((0, -.64, .9), (.05, .05, .16), '#6d8a3f'), *[E((dx, -.66, 1.04 + dz), .055, '#f1ead6') for dx, dz in ((0, 0), (.07, .03), (-.07, .03), (0, .09))]] + limb([(0, .45, .2), (.1, .85, .22), (.2, 1.0, .5)], [.2, .19, .12], d), [E((0, -.42, .72), (.34, .26, .52), l)], 2400), scarf(1.38, .37, '#a8432f', '#ecd2a0', -1)],
    [carve('h', [E((0, 0, 1.78), (.43, .43, .41), c), E((0, -.36, 1.66), (.27, .23, .2), l), *mirror(E((.36, .08, 2.05), (.12, .08, .13), d), E((.25, -.22, 1.64), (.2, .2, .18), c))], [E((0, .02, 2.12), (.3, .34, .16), d)], 1800),
     *eyes(.2, -.37, 1.86, .062), bead((0, -.585, 1.74), .062, '#2a1712'), *[box_ for box_ in [cone((s * .045, -.55, 1.6), (s * .045, -.55, 1.45), .05, .045, '#f7efdc', 6) for s in (-1, 1)]]], (0, 0, 1.4))
# 3 ibex -------------------------------------------------------------------
c, l, d = '#8a6a50', '#d9c3a0', '#4f3a2c'
hornL = lambda s: limb([(s * .15, .02, 2.12), (s * .26, .1, 2.62), (s * .4, .42, 2.92), (s * .5, .82, 2.86), (s * .54, 1.05, 2.6)], [.13, .125, .105, .08, .04], d, 6)
knobs = lambda s: [E((s * x, y, z), (.1, .1, .06), '#7a5d47', (a, 0, 0)) for x, y, z, a in ((.2, -.05, 2.36, 10), (.25, -.02, 2.58, 20), (.31, .1, 2.79, 45), (.38, .3, 2.97, 70), (.45, .55, 3.0, 95))]
figure('stambecco', [carve('b', [E((0, .05, .8), (.52, .5, .7), c), E((0, .05, .3), (.58, .62, .32), c), E((0, -.12, 1.4), (.32, .32, .5), c, (14, 0, 0)), *mirror(E((.27, -.46, .5), (.13, .14, .5), c), E((.27, -.5, .09), (.16, .2, .1), d))], [E((0, -.42, 1.05), (.27, .22, .5), l)], 2300), scarf(1.42, .33, '#2f5d73', '#d9c3a0', 1, -.08)],
    [carve('h', [E((0, -.1, 1.95), (.3, .36, .32), c), E((0, -.45, 1.8), (.2, .3, .19), l, (18, 0, 0)), E((0, -.42, 1.52), (.09, .09, .2), d), *mirror(E((.4, .02, 2.05), (.2, .06, .1), c, (0, 20, 0)))], [E((0, -.35, 2.1), (.12, .4, .14), d)], 1400),
     *[carve('horn', hornL(s) + knobs(s), target=900, voxel=.03) for s in (-1, 1)], *eyes(.23, -.31, 2.02, .06), *[bead((s * .08, -.73, 1.8), .032, '#241612') for s in (-1, 1)]], (0, -.05, 1.6))
# 4 fox --------------------------------------------------------------------
c, l, d = '#c4622d', '#f3e6d0', '#3a231b'
figure('volpe', [carve('b', [E((0, .05, .72), (.45, .44, .74), c), E((0, .08, .3), (.56, .54, .33), c), *mirror(E((.2, -.36, .5), (.12, .14, .5), c), E((.2, -.42, .1), (.14, .2, .11), d))] + limb([(-.4, .35, .2), (-.95, .1, .24), (-1.0, -.4, .3), (-.68, -.75, .3)], [.2, .28, .27, .1], c), [E((0, -.38, 1.0), (.26, .24, .42), l), E((-.68, -.74, .3), (.26, .26, .26), l), *mirror(E((.2, -.4, .16), (.16, .3, .22), d))], 2500), scarf(1.33, .31, '#4b3a66', '#f3e6d0', 1)],
    [carve('h', [E((0, 0, 1.72), (.43, .38, .35), c), E((0, -.38, 1.6), (.17, .28, .14), l), *mirror(E((.27, -.16, 1.6), (.2, .2, .17), l), *[E((.27 + k * .012, .03, 1.98 + k * .075), (.155 - k * .023, .07, .1), c, (0, 8, 0)) for k in range(6)])], [E((0, -.45, 1.75), (.1, .3, .12), c), *mirror(E((.34, .02, 2.4), (.16, .16, .13), d), E((.28, -.05, 2.08), (.075, .05, .16), d))], 1900),
     *eyes(.18, -.33, 1.78, .06), bead((0, -.67, 1.63), .06, '#1c1210')], (0, 0, 1.35))
# 5 alpine chough ----------------------------------------------------------
c, l, d = '#2b2c38', '#474a5e', '#e3a32c'
figure('gracchio', [carve('b', [E((0, .05, .95), (.45, .5, .58), c, (-12, 0, 0)), E((0, -.1, 1.25), (.33, .34, .34), c), E((0, .72, .62), (.22, .5, .1), c, (-28, 0, 0)), *mirror(E((.42, .15, .95), (.13, .52, .36), l, (-24, 0, 0)))], [], 2000, ), scarf(1.42, .28, '#b9502f', '#e9dcc0', -1, -.08),
      *[cone((s * .18, .02, .5), (s * .2, -.06, .06), .06, .045, '#d1552b', 7) for s in (-1, 1)], *[cone((s * .2, -.04, .05), (s * .2 + dx, -.38 + abs(dx) * .4, .03), .05, .02, '#d1552b', 6) for s in (-1, 1) for dx in (-.13, 0, .13)], cone((0, 0, 0), (0, 0, .04), .55, .5, '#8a5a37', 16)],
    [carve('h', [E((0, -.12, 1.76), (.33, .34, .31), c), E((0, .02, 2.03), (.08, .16, .08), c, (-30, 0, 0))], [], 900), cone((0, -.4, 1.75), (0, -.86, 1.66), .1, .015, d, 8), *eyes(.21, -.35, 1.83, .05, None), *[bead((s * .215, -.325, 1.83), .066, '#8b8fa8', .5) for s in (-1, 1)]], (0, -.08, 1.45))
# 6 eagle owl --------------------------------------------------------------
c, l, d = '#7b5836', '#d8bd8c', '#3b291c'
marks = [E((x, -.5, z), (.05, .2, .1), d) for z, xs in ((.55, (-.24, 0, .24)), (.82, (-.33, -.11, .11, .33)), (1.08, (-.24, 0, .24))) for x in xs]
figure('gufo', [carve('b', [E((0, .02, .85), (.62, .54, .82), c), E((0, .5, .3), (.3, .3, .14), d, (-25, 0, 0)), *mirror(E((.55, .05, .85), (.17, .45, .68), d, (-6, 0, 0)))], [E((0, -.42, .8), (.44, .3, .6), l), *marks], 2600),
      *[cone((s * .22 + dx, -.36, .1), (s * .22 + dx * 1.3, -.62, .04), .06, .03, '#d9a441', 6) for s in (-1, 1) for dx in (-.1, 0, .1)], cone((0, 0, 0), (0, 0, .05), .66, .6, '#5b3a24', 18)],
    [carve('h', [E((0, 0, 1.78), (.55, .46, .42), c), *mirror(E((.23, -.3, 1.8), (.27, .16, .27), l), *[E((.36 + k * .045, .0, 2.08 + k * .085), (.13 - k * .02, .08, .1), d, (0, 24, 0)) for k in range(5)])], [E((0, -.4, 2.05), (.13, .3, .2), d)], 2000),
     *eyes(.23, -.47, 1.82, .105, '#e8912a'), cone((0, -.46, 1.72), (0, -.6, 1.52), .085, .012, '#2c201a', 7)], (0, 0, 1.42))

# ambient occlusion into the vertex colours
bpy.context.view_layer.update()
def bake_ao(objs):
    for o in objs:
        me = o.data; base = me.color_attributes['Col']; ao = me.color_attributes.new('AO', 'FLOAT_COLOR', 'CORNER')
        me.color_attributes.active_color = ao; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active = o
        sc.cycles.samples = 24; bpy.ops.object.bake(type='AO', target='VERTEX_COLORS')
        n = len(me.loops); A = np.empty(n * 4, np.float32); B = A.copy(); base.data.foreach_get('color', A); ao.data.foreach_get('color', B)
        A = A.reshape(-1, 4); B = B.reshape(-1, 4); A[:, :3] *= .22 + .78 * np.clip(B[:, :1] * 1.15, 0, 1); base.data.foreach_set('color', A.ravel())
        me.color_attributes.remove(me.color_attributes['AO']); me.color_attributes.active_color = me.color_attributes['Col']
allo = [x for f in figs for x in (f, *f.children)]
for f in figs:
    for g in figs:
        for x in (g, *g.children): x.hide_render = g is not f
    bake_ao([f, *f.children])
for x in allo: x.hide_render = False
export(figs, 'figures.glb')
bpy.ops.wm.save_as_mainfile(filepath=os.path.join(TMP, 'figures.blend'))
# contact sheet
for i, f in enumerate(figs): f.location.x = (i - 2.5) * 2.3
g = box('g', (40, 40, .1), (0, 0, -.05), mat('gr', '#5b4a40', .9), 0)
def light(kind, loc, energy, size, color):
    d = bpy.data.lights.new('l', kind); d.energy = energy; d.color = lin(color); d.size = size
    o = bpy.data.objects.new('l', d); o.location = loc; o.rotation_euler = (Vector((0, 0, 1)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); sc.collection.objects.link(o)
light('AREA', (-6, -8, 8), 900, 4, '#ffd9ae'); light('AREA', (8, -3, 6), 420, 4, '#a9c4ff')
sc.world.use_nodes = True; sc.world.node_tree.nodes['Background'].inputs[0].default_value = (.05, .06, .09, 1)
cam = bpy.data.objects.new('c', bpy.data.cameras.new('c')); sc.collection.objects.link(cam); sc.camera = cam
cam.location = (0, -17, 4.2); cam.data.lens = 48; cam.rotation_euler = (Vector((0, 0, 1.35)) - cam.location).to_track_quat('-Z', 'Y').to_euler()
sc.render.resolution_x, sc.render.resolution_y = 1500, 420; sc.cycles.samples = 40; sc.render.filepath = os.path.join(TMP, 'figures.png'); bpy.ops.render.render(write_still=True)
