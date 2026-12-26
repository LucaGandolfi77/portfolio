"""Shared helpers for the Rally Beans Blender scripts.

Run headless with the Blender binary:   blender -b -P make_court.py -- --court hard
or with the `bpy` Python module:        python3 make_court.py --court hard

Coordinates: scripts are written in GAME coordinates (x right, y up, z towards the player; the net is at z = 0 and
the opponent is at -z). G() converts to Blender's Z-up space so that the glTF exporter (Y-up) gives the same numbers back.
Custom properties become glTF `extras`; js/assets.js reads them (role, spawn, crowd, surface, ...).
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Matrix, Vector

def args():
    a = sys.argv
    return a[a.index('--') + 1:] if '--' in a else a[1:]

def opt(name, default=None):
    a = args()
    return a[a.index(name) + 1] if name in a else default

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene

def G(x, y, z):
    return (x, -z, y)

def hexrgb(h, a=1.0):
    h = h.lstrip('#')
    lin = lambda c: (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4     # sRGB -> linear (what glTF stores)
    return tuple(lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)

def vc(h, a=1.0):
    """Colour for a colour ATTRIBUTE (vertex colours). Blender stores byte colours as sRGB and the glTF exporter linearises them, so
    these are plain sRGB values (hexrgb would linearise twice: that made the whole first version dark and over-saturated)."""
    h = h.lstrip('#'); return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)) + (a,)

_mats = {}
def mat(name, color, rough=0.75, alpha=1.0, emit=None, vcol=False):
    """Principled material. vcol=True multiplies the colour by the mesh's 'Col' colour attribute (baked light)."""
    key = (name, color, rough, alpha, emit, vcol)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new(name); m.use_nodes = True
    nt = m.node_tree; b = nt.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = hexrgb(color) if isinstance(color, str) else color
    b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: m.blend_method = 'BLEND'
    if emit:
        b.inputs['Emission Color'].default_value = hexrgb(emit); b.inputs['Emission Strength'].default_value = 1.0
    # vcol: nothing to wire. The baked colours are exported as COLOR_0 (active colour attribute) and the game multiplies them with this white base.
    _mats[key] = m
    return m

def set_extras(o, extras):
    for k, v in (extras or {}).items(): o[k] = v

def make(name, bm, material=None, loc=(0, 0, 0), extras=None, parent=None, smooth=False):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    if 'Col' in me.color_attributes: me.color_attributes.active_color = me.color_attributes['Col']; me.color_attributes.render_color_index = list(me.color_attributes).index(me.color_attributes['Col'])
    if smooth:
        for p in me.polygons: p.use_smooth = True
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.location = loc
    if material is not None: me.materials.append(material)
    set_extras(o, extras)
    if parent is not None: o.parent = parent
    return o

def scaled(bm, sx=1, sy=1, sz=1):
    bmesh.ops.scale(bm, vec=(sx, sy, sz), verts=bm.verts)

def soften(bm, size):
    """Cozy edges: a soft two-step bevel, and pillow-smooth shading on small things (big walls and floors stay flat so they do not look puffy)."""
    mind = min(size)
    if mind < 0.05: return False
    w = min(0.09, 0.3 * mind)
    bmesh.ops.bevel(bm, geom=list(bm.edges), offset=w, segments=2, profile=0.62, affect='EDGES')
    if max(size) < 2.4:
        for f in bm.faces: f.smooth = True
        for e in bm.edges:
            if len(e.link_faces) == 2 and e.calc_face_angle(0.0) > 0.9: e.smooth = False
    return True

def box(name, size, center, material, extras=None, parent=None, vcol=None, round_=True):
    """size and center in game coordinates (sx, sy, sz). Boxes are softly bevelled unless round_=False."""
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    scaled(bm, size[0], size[2], size[1])                        # blender Y = game z, blender Z = game y
    if round_: soften(bm, size)
    if vcol: paint_height(bm, vcol[0], vcol[1])
    return make(name, bm, material, G(*center), extras, parent)

def sphere(name, r, center, material, scale=(1, 1, 1), extras=None, parent=None, seg=(16, 10), smooth=True):
    bm = bmesh.new()
    try: bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    except TypeError: bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], diameter=r)
    scaled(bm, scale[0], scale[2], scale[1])
    return make(name, bm, material, G(*center), extras, parent, smooth)

def torus(name, R, r, center, material, extras=None, parent=None, major=28, minor=6, scale=(1, 1, 1)):
    """A ring standing in the XZ plane (game axes: it faces -z), like a racket head."""
    bm = bmesh.new(); rings = []
    for i in range(major):
        a = 2 * math.pi * i / major; ring = []
        for j in range(minor):
            b = 2 * math.pi * j / minor
            x = (R + r * math.cos(b)) * math.cos(a) * scale[0]; y = r * math.sin(b) * scale[2]; z = (R + r * math.cos(b)) * math.sin(a) * scale[1]
            ring.append(bm.verts.new((x, y, z)))     # game axes (x right, y = depth, z = up) -> blender
        rings.append(ring)
    for i in range(major):
        for j in range(minor):
            bm.faces.new((rings[i][j], rings[i][(j + 1) % minor], rings[(i + 1) % major][(j + 1) % minor], rings[(i + 1) % major][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return make(name, bm, material, G(*center), extras, parent, True)

def cyl(name, r, h, center, material, extras=None, parent=None, seg=12, r2=None):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r, radius2=(r if r2 is None else r2), depth=h)
    return make(name, bm, material, G(*center), extras, parent, True)

def empty(name, center, extras=None, parent=None):
    o = bpy.data.objects.new(name, None); o.empty_display_type = 'PLAIN_AXES'
    bpy.context.scene.collection.objects.link(o); o.location = G(*center)
    set_extras(o, extras)
    if parent is not None: o.parent = parent
    return o

def plane(name, w, d, center, material, extras=None, nx=1, ny=1, parent=None):
    bm = bmesh.new(); bmesh.ops.create_grid(bm, x_segments=nx, y_segments=ny, size=0.5)
    scaled(bm, w, d, 1)
    return make(name, bm, material, G(*center), extras, parent)

def color_layer(bm):
    return bm.loops.layers.color.get('Col') or bm.loops.layers.color.new('Col')

def paint_height(bm, bottom, top, lo=None, hi=None):
    """Baked light: a vertical gradient (darker at the bottom, like ambient occlusion) written into the 'Col' attribute."""
    layer = color_layer(bm)
    zs = [v.co.z for v in bm.verts]; lo = min(zs) if lo is None else lo; hi = max(zs) if hi is None else hi
    cb, ct = vc(bottom), vc(top)
    for f in bm.faces:
        for l in f.loops:
            t = 0 if hi == lo else max(0, min(1, (l.vert.co.z - lo) / (hi - lo)))
            l[layer] = tuple(cb[i] + (ct[i] - cb[i]) * t for i in range(3)) + (1.0,)

def paint_noise(bm, base, amount, seed=1, edge=None):
    """Baked light for floors: small random variation + optional darkening towards the edges (edge=(halfx, halfy, strength))."""
    rnd = random.Random(seed); layer = color_layer(bm); c = vc(base)
    for f in bm.faces:
        k = 1 + (rnd.random() - 0.5) * amount
        for l in f.loops:
            e = 1.0
            if edge:
                e = 1 - edge[2] * max(abs(l.vert.co.x) / edge[0], abs(l.vert.co.y) / edge[1]) ** 3
            l[layer] = (c[0] * k * e, c[1] * k * e, c[2] * k * e, 1.0)

def tri_count():
    n = 0
    for o in bpy.context.scene.objects:
        if o.type == 'MESH': n += sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
    return n

def occlusion(bm, reach=0.25, rays=40, sink=0.004):
    """How much of the sky around each vertex is hidden by the mesh itself (0 open .. 1 closed): soft contact shadows baked into the colours."""
    from mathutils.bvhtree import BVHTree
    bm.normal_update(); tree = BVHTree.FromBMesh(bm); g = math.pi * (3 - math.sqrt(5)); dirs = [Vector((math.cos(i * g) * math.sqrt(1 - z * z), math.sin(i * g) * math.sqrt(1 - z * z), z)) for i in range(rays * 2) for z in (1 - (2 * i + 1) / (rays * 2),)]; out = {}
    for v in bm.verts:
        n = v.normal; w = hit = 0.0
        for d in dirs:
            c = d.dot(n)
            if c <= 0.08: continue
            w += c; h = tree.ray_cast(v.co + n * sink, d, reach)
            if h[0] is not None: hit += c * (1 - h[3] / reach) ** 0.5
        out[v.index] = hit / max(w, 1e-6)
    return out
def export(path, morph=False):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_extras=True, export_yup=True, export_apply=True,
        export_morph=morph, export_cameras=False, export_lights=False, export_image_format='AUTO',
        export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=False, export_all_vertex_colors=False)
    print('exported', path, os.path.getsize(path), 'bytes,', tri_count(), 'triangles')
