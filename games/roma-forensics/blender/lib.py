"""Fuori Campo — shared helpers for the headless Blender scripts.
Run every script with:  Blender -b --factory-startup -P <script> -- <args>
Z is up and people face -Y (glTF: +Z). Nothing here opens or touches a .blend the user has open.
Heavy output (blend, bakes, raw GLB) goes to $FC_TMP, never into the repository."""
import bpy, bmesh, math, os, sys
import numpy as np
from mathutils import Vector, Matrix, Quaternion
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
GAME = os.path.normpath(os.path.join(HERE, '..'))
TMP = os.environ.get('FC_TMP') or os.path.join(GAME, '.tmp')
RAW = os.path.join(TMP, 'raw'); BAKE = os.path.join(TMP, 'bake')
for d in (RAW, BAKE): os.makedirs(d, exist_ok=True)

def args():
    return sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []

def lin(c): return (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def rgb(h):
    if not isinstance(h, str): return tuple(h[:3])
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    return tuple(lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))
def mix(a, b, t): return tuple(x + (y - x) * t for x, y in zip(rgb(a), rgb(b)))
def smooth(e0, e1, x):
    t = max(0.0, min(1.0, (x - e0) / (e1 - e0) if e1 != e0 else 0.0)); return t * t * (3 - 2 * t)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

class Geo:
    """Accumulates one mesh: positions, faces, linear colours, bone weights and morph offsets."""
    def __init__(self, morphs=()):
        self.v, self.f, self.c, self.w, self.sm = [], [], [], [], []
        self.m = {k: {} for k in morphs}
        self.noao = set()
    def vert(self, p, col, w=None):
        self.v.append(tuple(p)); self.c.append(rgb(col)); self.w.append(w or {}); return len(self.v) - 1
    def face(self, *idx, smooth=True):
        if len(set(idx)) < 3: return
        self.f.append(tuple(idx)); self.sm.append(smooth)
    def morph(self, name, i, d):
        if name in self.m: self.m[name][i] = tuple(d)

    def grid(self, rows, col, w=None, wrap=False, flip=False, smooth=True):
        """rows: list of lists of points. col / w: constant or fn(r, c, p)."""
        ids = []
        for r, row in enumerate(rows):
            ids.append([self.vert(p, col(r, k, p) if callable(col) else col, w(r, k, p) if callable(w) else w) for k, p in enumerate(row)])
        n = len(rows[0])
        for r in range(len(rows) - 1):
            for k in range(n if wrap else n - 1):
                a, b, c, d = ids[r][k], ids[r][(k + 1) % n], ids[r + 1][(k + 1) % n], ids[r + 1][k]
                self.face(*((a, d, c, b) if flip else (a, b, c, d)), smooth=smooth)
        return ids
    def fan(self, ring, p, col, w=None, flip=False):
        c = self.vert(p, col, w); n = len(ring)
        for k in range(n):
            a, b = ring[k], ring[(k + 1) % n]
            self.face(*((c, b, a) if flip else (a, b, c)))
        return c

    def tube(self, path, radii, col, w=None, seg=10, cap=(True, True), up=(0, 1, 0), pw=2.0):
        """Loft along a path. radii: (rx, ry) per point; rx is along the side axis, ry along `up`.
        pw is the superellipse exponent (2 round, 4 boxy)."""
        P = [Vector(p) for p in path]; rows = []; up = Vector(up)
        for i, p in enumerate(P):
            t = (P[min(i + 1, len(P) - 1)] - P[max(i - 1, 0)]).normalized()
            s = up.cross(t)
            if s.length < 1e-4: s = Vector((1, 0, 0))
            s.normalize(); u = t.cross(s).normalized()
            rx, ry = radii[i] if isinstance(radii[i], (tuple, list)) else (radii[i], radii[i])
            row = []
            for k in range(seg):
                a = 2 * math.pi * k / seg; ca, sa = math.cos(a), math.sin(a)
                e = 2.0 / pw
                row.append(p + s * (rx * math.copysign(abs(ca) ** e, ca)) + u * (ry * math.copysign(abs(sa) ** e, sa)))
            rows.append(row)
        ids = self.grid(rows, col, w, wrap=True)
        cc = lambda r: (col(r, 0, P[r]) if callable(col) else col)
        ww = lambda r: (w(r, 0, P[r]) if callable(w) else w)
        if cap[0]: self.fan(ids[0], P[0], cc(0), ww(0), flip=True)
        if cap[1]: self.fan(ids[-1], P[-1], cc(len(P) - 1), ww(len(P) - 1))
        return ids

    def ball(self, c, r, col, w=None, seg=12, rings=8, rot=None):
        c = Vector(c); r = r if isinstance(r, (tuple, list)) else (r, r, r); rows = []
        for i in range(rings + 1):
            th = math.pi * i / rings; row = []
            for k in range(seg):
                a = 2 * math.pi * k / seg
                p = Vector((r[0] * math.sin(th) * math.cos(a), r[1] * math.sin(th) * math.sin(a), r[2] * math.cos(th)))
                if rot: p = rot @ p
                row.append(c + p)
            rows.append(row)
        return self.grid(rows, col, w, wrap=True, flip=True)

    def box(self, c, s, col, w=None, rot=None, bevel=0.0):
        """Chamfered box; flat shaded."""
        c = Vector(c); h = Vector(s) / 2; b = min(bevel, min(h) * 0.9)
        rot = rot or Matrix.Identity(3)
        if b <= 0:
            i = [self.vert(c + rot @ Vector((x * h.x, y * h.y, z * h.z)), col, w) for x in (-1, 1) for y in (-1, 1) for z in (-1, 1)]
            for q in ((0, 1, 3, 2), (4, 6, 7, 5), (0, 4, 5, 1), (2, 3, 7, 6), (0, 2, 6, 4), (1, 5, 7, 3)): self.face(*[i[k] for k in q], smooth=False)
            return i
        rows = [(-h.z, b), (-h.z + b, 0), (h.z - b, 0), (h.z, b)]
        R = []
        for z, ins in rows:
            x, y = h.x - ins, h.y - ins; bb = b * 0.6
            R.append([c + rot @ Vector(p) for p in ((-x + bb, -y, z), (x - bb, -y, z), (x, -y + bb, z), (x, y - bb, z), (x - bb, y, z), (-x + bb, y, z), (-x, y - bb, z), (-x, -y + bb, z))])
        ids = self.grid(R, col, w, wrap=True, smooth=False)
        self.face(*ids[0][::-1], smooth=False); self.face(*ids[-1], smooth=False)
        return ids

    def mesh(self, name, ao=0, ao_dist=0.35, occl=None):
        """Create the Blender mesh. ao > 0: darken colours with ray-cast ambient occlusion."""
        me = bpy.data.meshes.new(name); me.from_pydata(self.v, [], self.f); me.update()
        me.polygons.foreach_set('use_smooth', self.sm)
        cols = np.array(self.c, dtype=np.float32)
        if ao:
            bvh = BVHTree.FromPolygons(occl.v if occl else self.v, occl.f if occl else self.f)
            rng = np.random.default_rng(3); dirs = rng.normal(size=(ao, 3)); dirs /= np.linalg.norm(dirs, axis=1)[:, None]
            nor = [v.normal.copy() for v in me.vertices]
            for i, p in enumerate(self.v):
                if i in self.noao: continue
                n = nor[i]; hit = 0.0; tot = 0.0; o = Vector(p) + n * 0.004
                for d in dirs:
                    d = Vector(d); k = d.dot(n)
                    if k < 0: d = -d; k = -k
                    tot += k; h = bvh.ray_cast(o, d, ao_dist)
                    if h[0] is not None: hit += k * (1 - h[3] / ao_dist)
                cols[i] *= 1 - 0.72 * min(1.0, hit / max(tot, 1e-5) * 1.5)
        at = me.color_attributes.new('Color', 'BYTE_COLOR', 'POINT')
        at.data.foreach_set('color', np.concatenate([cols, np.ones((len(cols), 1), np.float32)], axis=1).ravel())
        me.color_attributes.active_color = at; me.color_attributes.render_color_index = 0
        o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
        if any(self.w):
            names = sorted({b for w in self.w for b in w}); vg = {b: o.vertex_groups.new(name=b) for b in names}
            for i, w in enumerate(self.w):
                s = sum(w.values()) or 1
                for b, x in w.items():
                    if x / s > 0.01: vg[b].add([i], x / s, 'REPLACE')
        if any(self.m.values()):
            o.shape_key_add(name='Basis')
            for k, d in self.m.items():
                sk = o.shape_key_add(name=k, from_mix=False); sk.value = 0
                for i, dd in d.items(): sk.data[i].co = Vector(self.v[i]) + Vector(dd)
        return o

def vc_material(name='vc', rough=0.75):
    m = bpy.data.materials.get(name)
    if m: return m
    m = bpy.data.materials.new(name); m.use_nodes = True; nt = m.node_tree
    a = nt.nodes.new('ShaderNodeVertexColor'); a.layer_name = 'Color'
    b = nt.nodes['Principled BSDF']; nt.links.new(a.outputs['Color'], b.inputs['Base Color'])
    b.inputs['Roughness'].default_value = rough; b.inputs['Specular IOR Level'].default_value = 0.3
    return m

def export(path, **kw):
    o = dict(filepath=path, export_format='GLB', export_extras=True, export_yup=True, export_cameras=False, export_lights=False,
             export_apply=False, export_animations=False, export_morph=True, export_morph_normal=False, export_vertex_color='ACTIVE', export_all_vertex_colors=False)
    o.update(kw); bpy.ops.export_scene.gltf(**o)
    tris = sum(len(p.vertices) - 2 for ob in bpy.context.scene.objects if ob.type == 'MESH' for p in ob.data.polygons)
    print(f'EXPORT {os.path.basename(path)} {os.path.getsize(path)} bytes {tris} tris')
