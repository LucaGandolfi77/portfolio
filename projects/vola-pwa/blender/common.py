"""Shared helpers for the Vola! Blender scripts (original, written for this game).

Run headless:   /opt/homebrew/bin/blender -b -P make_bird.py
Everything is vertex-coloured: no textures, one 'Base' material per mesh (lit) and one 'Glow' material for rings (unlit).
Shapes are built in GAME coordinates (x right, y up, z forward) and converted with G() so that the glTF exporter (Y-up) gives the
same numbers back. The shading is baked into the colours (hemisphere light + ray-cast ambient occlusion), so the game needs no
shadow maps and every low-poly prop looks soft and grounded.
"""
import bpy, bmesh, math, random, sys, os
from mathutils import Matrix, Vector
from mathutils.bvhtree import BVHTree

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.normpath(os.path.join(HERE, '..', 'models'))

# game (x right, y up, z forward) -> blender (x, y, z up). glTF exporter then maps blender -Y -> +Z forward.
P = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
PI = P.inverted()


def G(x, y, z):
    return (x, -z, y)


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    return bpy.context.scene


def _lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def srgb(h):
    """'#rrggbb' -> LINEAR rgb. glTF COLOR_0 is linear (three.js treats vertex colours as linear working space); the exporter writes
    the numbers we store as they are, so we linearise here."""
    h = h.lstrip('#')
    return tuple(_lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4))


def material(name, glow=False):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = (1, 1, 1, 1)   # the colour comes from the vertex colours
    b.inputs['Roughness'].default_value = 0.9
    b.inputs['Metallic'].default_value = 0.0
    if glow:
        b.inputs['Emission Color'].default_value = (1, 0.82, 0.3, 1)
        b.inputs['Emission Strength'].default_value = 1.0
    return m


class Part:
    """A bmesh with a base colour (hex) or a vertical gradient (bottom, top), in game coordinates."""

    def __init__(self, bm, color, grad_axis=1):
        self.bm = bm
        self.color = color
        self.grad_axis = grad_axis    # game axis of the gradient: 0 x, 1 y, 2 z

    def transform(self, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
        """Scale (game axes), rotate (game euler XYZ, radians), translate (game). Applied to the vertices."""
        s = Matrix.Diagonal(Vector(scale)).to_3x3()
        r = Matrix.Rotation(rot[2], 3, 'Z') @ Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[0], 3, 'X')
        m = r @ s
        for v in self.bm.verts:
            v.co = m @ v.co + Vector(pos)
        return self


def _to_game(bm):
    """bmesh built directly in game axes -> blender axes (vertices only)."""
    for v in bm.verts:
        v.co = P @ v.co
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)


def sphere(color, radii=(1, 1, 1), pos=(0, 0, 0), rot=(0, 0, 0), seg=(12, 8)):
    bm = bmesh.new()
    try:
        bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
    except TypeError:
        bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], diameter=1.0)
    for v in bm.verts:                       # the uv-sphere has its poles on blender Z: bring them to game Y (up)
        v.co = Vector((v.co.x, v.co.z, -v.co.y))
    return Part(bm, color).transform(pos, rot, radii)


def cone(color, r1, r2, h, pos=(0, 0, 0), rot=(0, 0, 0), seg=8, scale=(1, 1, 1), cap=True):
    """Frustum standing on game Y, base at y=0 (r1) up to y=h (r2)."""
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=h)
    for v in bm.verts:
        v.co = Vector((v.co.x, v.co.z + h / 2, -v.co.y))
    return Part(bm, color).transform(pos, rot, scale)


def box(color, size, pos=(0, 0, 0), rot=(0, 0, 0), bevel=0.0):
    bm = bmesh.new()
    bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts:
        v.co = Vector((v.co.x, v.co.z, -v.co.y))
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=bevel, segments=1, affect='EDGES')
    return Part(bm, color).transform(pos, rot, size)


def torus(color, R, r, major=20, minor=6, pos=(0, 0, 0), rot=(0, 0, 0)):
    """A ring standing in the XY plane (it faces +/-z in game axes: the bird flies through it along z)."""
    bm = bmesh.new()
    rings = []
    for i in range(major):
        a = 2 * math.pi * i / major
        ring = []
        for j in range(minor):
            b = 2 * math.pi * j / minor
            rr = R + r * math.cos(b)
            ring.append(bm.verts.new((rr * math.cos(a), rr * math.sin(a), r * math.sin(b))))   # game axes
        rings.append(ring)
    for i in range(major):
        for j in range(minor):
            bm.faces.new((rings[i][j], rings[i][(j + 1) % minor], rings[(i + 1) % major][(j + 1) % minor], rings[(i + 1) % major][j]))
    return Part(bm, color).transform(pos, rot)


def blob(color, pts, faces, pos=(0, 0, 0), rot=(0, 0, 0), scale=(1, 1, 1)):
    """Custom mesh from game-space points and face index lists (feathers, wings, tails)."""
    bm = bmesh.new()
    vs = [bm.verts.new(p) for p in pts]
    for f in faces:
        bm.faces.new([vs[i] for i in f])
    return Part(bm, color).transform(pos, rot, scale)


def noisy(part, amount=0.06, seed=1):
    """Gentle random jitter of the vertices (rocks, clouds, canopies): keeps the low-poly look hand-made."""
    rnd = random.Random(seed)
    for v in part.bm.verts:
        v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1))) * amount
    return part


def _lerp(a, b, t):
    return tuple(a[i] + (b[i] - a[i]) * t for i in range(3))


def build(name, parts, mat, origin=(0, 0, 0), smooth=True, ao=True, ao_strength=0.62, ao_dist=1.2, ao_samples=28, seed=7, tint_up=0.16):
    """Join Parts into one mesh object, write 'Col' (base colour + hemisphere light + baked AO) and return the object.
    origin: game position that becomes the object's origin (pivot): the geometry is shifted by -origin."""
    combined = bmesh.new()
    colours = {}
    for p in parts:
        _to_game(p.bm)
        lo, hi = None, None
        if isinstance(p.color, tuple):
            ax = {0: 0, 1: 2, 2: 1}[p.grad_axis]   # game axis -> blender axis
            sign = -1 if p.grad_axis == 2 else 1
            vals = [sign * v.co[ax] for v in p.bm.verts]
            lo, hi = min(vals), max(vals)
        base = {}
        for v in p.bm.verts:
            if callable(p.color):
                g = PI @ v.co
                base[v.index] = srgb(p.color(g.x, g.y, g.z))
            elif isinstance(p.color, tuple):
                ax = {0: 0, 1: 2, 2: 1}[p.grad_axis]
                sign = -1 if p.grad_axis == 2 else 1
                t = 0 if hi == lo else (sign * v.co[ax] - lo) / (hi - lo)
                base[v.index] = _lerp(srgb(p.color[0]), srgb(p.color[1]), max(0, min(1, t)))
            else:
                base[v.index] = srgb(p.color)
        mp = {}
        for v in p.bm.verts:
            nv = combined.verts.new(v.co - Vector(P @ Vector(origin)))
            mp[v.index] = nv
            colours[nv] = base[v.index]
        for f in p.bm.faces:
            try:
                combined.faces.new([mp[v.index] for v in f.verts])
            except ValueError:
                pass
        p.bm.free()
    combined.verts.ensure_lookup_table()
    combined.verts.index_update()
    bmesh.ops.recalc_face_normals(combined, faces=combined.faces)
    me = bpy.data.meshes.new(name)
    cols = [colours[v] for v in combined.verts]
    combined.to_mesh(me)
    combined.free()
    if smooth:
        for poly in me.polygons:
            poly.use_smooth = True
    me.materials.append(mat)
    layer = me.color_attributes.new('Col', 'BYTE_COLOR', 'CORNER')
    for poly in me.polygons:
        for li in poly.loop_indices:
            layer.data[li].color = (*cols[me.loops[li].vertex_index], 1.0)
    obj = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = Vector(G(*origin))
    if ao:
        bake_ao(obj, ao_strength, ao_dist, ao_samples, seed, tint_up)
    return obj


def hemisphere(n, k, count, rnd):
    """Cosine-weighted direction about normal n (stratified by k/count + jitter)."""
    u1 = (k + rnd.random()) / count
    u2 = rnd.random()
    r = math.sqrt(u1)
    th = 2 * math.pi * u2
    x, y, z = r * math.cos(th), r * math.sin(th), math.sqrt(max(0.0, 1 - u1))
    t = Vector((1, 0, 0)) if abs(n.x) < 0.9 else Vector((0, 1, 0))
    b = n.cross(t).normalized()
    t = b.cross(n)
    return (t * x + b * y + n * z).normalized()


def bake_ao(obj, strength=0.62, dist=1.2, samples=28, seed=7, tint_up=0.16):
    """Vertex ambient occlusion by ray casting against the object itself (BVH), multiplied into 'Col' together with a cheap
    sky/ground hemisphere term (up-facing surfaces brighter). Cozy, soft and free at runtime."""
    bpy.context.view_layer.update()
    me = obj.data
    mw = obj.matrix_world
    verts = [mw @ v.co for v in me.vertices]
    polys = [tuple(p.vertices) for p in me.polygons]
    bvh = BVHTree.FromPolygons(verts, polys, epsilon=1e-5)
    rnd = random.Random(seed)
    ao = []
    up = []
    nm = mw.to_3x3()
    for v in me.vertices:
        n = (nm @ v.normal).normalized()
        o = verts[v.index] + n * 0.02
        hit = 0
        for k in range(samples):
            d = hemisphere(n, k, samples, rnd)
            if bvh.ray_cast(o, d, dist)[0] is not None:
                hit += 1
        ao.append(1.0 - hit / samples)
        up.append(n.z)
    layer = me.color_attributes['Col']
    for poly in me.polygons:
        for li in poly.loop_indices:
            vi = me.loops[li].vertex_index
            shade = (1 - strength) + strength * ao[vi]
            hemi = (1 - tint_up) + tint_up * (up[vi] * 0.5 + 0.5) * 1.35
            c = layer.data[li].color
            f = shade * hemi
            layer.data[li].color = (min(1, c[0] * f), min(1, c[1] * f), min(1, c[2] * f), 1.0)


def empty(name, pos=(0, 0, 0), parent=None):
    o = bpy.data.objects.new(name, None)
    o.empty_display_type = 'PLAIN_AXES'
    bpy.context.scene.collection.objects.link(o)
    o.location = Vector(G(*pos))
    if parent is not None:
        o.parent = parent
        o.matrix_parent_inverse = parent.matrix_world.inverted()
    return o


def tri_count():
    n = 0
    for o in bpy.context.scene.objects:
        if o.type == 'MESH':
            n += sum(max(1, len(p.vertices) - 2) for p in o.data.polygons)
    return n


def export(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=path, export_format='GLB', export_yup=True, export_apply=True,
        export_cameras=False, export_lights=False, export_extras=True,
        export_vertex_color='ACTIVE', export_active_vertex_color_when_no_material=False, export_all_vertex_colors=False)
    print('EXPORTED', os.path.basename(path), os.path.getsize(path), 'bytes,', tri_count(), 'triangles')
