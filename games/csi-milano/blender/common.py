"""Shared helpers for Nebbia e Reperti's headless Blender scripts.
Run:  blender -b --factory-startup -P make_chars.py   (or ./build_all.sh)
Blender is Z-up; characters face -Y, which the glTF exporter (Y-up) turns into +Z, the way three.js expects.
Everything is rigid parts under named pivot empties: the game animates by rotating those nodes
(no armature, small files). Nothing here touches a .blend the user has open: every script starts from
factory settings and only writes into ../models and ../art."""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, '..', 'models')
ART = os.path.join(HERE, '..', 'art')

def lin(c): return (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def rgb(h, a=1.0):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    return tuple(lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)

_mats = {}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear(); return bpy.context.scene

def mat(color, rough=0.8, emit=None, strength=1.0, metal=0.0, alpha=1.0, name=None):
    key = (color, rough, emit, strength, metal, alpha)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new(name or ('m' + color.lstrip('#') + ('e' if emit else '') + ('m' if metal else '') + ('a' if alpha < 1 else '')))
    m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(color); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = metal
    try: b.inputs['Specular IOR Level'].default_value = 0.25
    except Exception: pass
    if emit:
        b.inputs['Emission Color'].default_value = rgb(emit); b.inputs['Emission Strength'].default_value = strength
    if alpha < 1:
        b.inputs['Alpha'].default_value = alpha
        try: m.surface_render_method = 'BLENDED'
        except Exception: pass
    _mats[key] = m; return m

def link(o):
    bpy.context.scene.collection.objects.link(o); return o

def pivot(name, loc=(0, 0, 0), parent=None, extras=None, rot=(0, 0, 0)):
    o = bpy.data.objects.new(name, None); o.empty_display_type = 'PLAIN_AXES'; link(o)
    o.location = loc; o.rotation_euler = tuple(math.radians(a) for a in rot)
    if parent is not None: o.parent = parent
    for k, v in (extras or {}).items(): o[k] = v
    return o

def _finish(name, bm, m, loc, parent, rot, smooth):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); link(o)
    me.materials.append(m if isinstance(m, bpy.types.Material) else mat(m))
    o.location = loc; o.rotation_euler = tuple(math.radians(a) for a in rot)
    if parent is not None: o.parent = parent
    return o

def M(color, **kw): return mat(color, **kw) if kw else mat(color)

def box(name, size, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), bevel=0.0, m=None):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.45), segments=2, profile=0.6, affect='EDGES')
    return _finish(name, bm, m or mat(color), loc, parent, rot, bevel > 0)

def sph(name, r, color, loc=(0, 0, 0), parent=None, scale=(1, 1, 1), seg=(12, 8), rot=(0, 0, 0), m=None):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    for v in bm.verts: v.co.x *= scale[0]; v.co.y *= scale[1]; v.co.z *= scale[2]
    return _finish(name, bm, m or mat(color), loc, parent, rot, True)

def cap(name, r, color, loc=(0, 0, 0), parent=None, scale=(1, 1, 1), brow=0.07, nape=-0.06, back=0.02, m=None, seg=(20, 14)):
    """A hair cap: a sphere with the face cut out (everything in front below the hairline and the lower
    sides), so hair never covers eyes or mouth."""
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    for v in bm.verts: v.co.x *= scale[0]; v.co.y *= scale[1]; v.co.z *= scale[2]
    kill = [v for v in bm.verts if (v.co.y < back and v.co.z < brow - loc[2]) or v.co.z < nape - loc[2]]
    bmesh.ops.delete(bm, geom=kill, context='VERTS')
    return _finish(name, bm, m or mat(color), loc, parent, (0, 0, 0), True)

def cyl(name, r, h, color, loc=(0, 0, 0), parent=None, r2=None, seg=10, rot=(0, 0, 0), smooth=True, caps=True, m=None, scale=(1, 1, 1)):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=(r if r2 is None else r2), depth=h)
    for v in bm.verts: v.co.x *= scale[0]; v.co.y *= scale[1]
    return _finish(name, bm, m or mat(color), loc, parent, rot, smooth)

def limb(name, a, b, r, color, parent=None, r2=None, seg=10, m=None):
    """A cylinder from point a to point b (in parent space)."""
    a, b = Vector(a), Vector(b); d = b - a
    o = cyl(name, r, d.length, color, loc=tuple((a + b) / 2), parent=parent, r2=r2, seg=seg, m=m)
    o.rotation_mode = 'QUATERNION'; o.rotation_quaternion = Vector((0, 0, 1)).rotation_difference(d.normalized())
    return o

def torus(name, R, r, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), major=20, minor=6, m=None):
    bm = bmesh.new(); rows = []
    for i in range(major):
        a = 2 * math.pi * i / major; row = []
        for j in range(minor):
            b = 2 * math.pi * j / minor
            row.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
        rows.append(row)
    for i in range(major):
        for j in range(minor):
            bm.faces.new((rows[i][j], rows[i][(j + 1) % minor], rows[(i + 1) % major][(j + 1) % minor], rows[(i + 1) % major][j]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(name, bm, m or mat(color), loc, parent, rot, True)

def wedge(name, size, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), m=None):
    sx, sy, sz = size; bm = bmesh.new()
    v = [bm.verts.new(p) for p in [(-sx/2, -sy/2, -sz/2), (sx/2, -sy/2, -sz/2), (sx/2, sy/2, -sz/2), (-sx/2, sy/2, -sz/2), (-sx/2, -sy/2, sz/2), (sx/2, -sy/2, sz/2)]]
    for f in [(0, 1, 2, 3), (0, 4, 5, 1), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2)]: bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(name, bm, m or mat(color), loc, parent, rot, False)

def plane(name, w, h, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), m=None):
    bm = bmesh.new()
    vs = [bm.verts.new((x * w / 2, y * h / 2, 0)) for x, y in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
    bm.faces.new(vs)
    return _finish(name, bm, m or mat(color), loc, parent, rot, False)

def prism(name, pts, h, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), m=None):
    """Extrude a 2D outline (list of (x,y)) upward by h."""
    bm = bmesh.new()
    bot = [bm.verts.new((x, y, 0)) for x, y in pts]; top = [bm.verts.new((x, y, h)) for x, y in pts]
    bm.faces.new(bot[::-1]); bm.faces.new(top)
    n = len(pts)
    for i in range(n): bm.faces.new((bot[i], bot[(i + 1) % n], top[(i + 1) % n], top[i]))
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(name, bm, m or mat(color), loc, parent, rot, False)

def tri_count():
    return sum(max(1, len(p.vertices) - 2) for o in bpy.context.scene.objects if o.type == 'MESH' for p in o.data.polygons)

def join_static(prefix_keep=('poi_', 'spot_', 'cam_', 'light_', 'pv_')):
    """Merge all meshes that share a material and have no animated parent into one object per material,
    which keeps draw calls low on phones. Empties (markers) are kept as they are."""
    sc = bpy.context.scene
    bpy.ops.object.select_all(action='DESELECT')
    groups = {}
    for o in list(sc.objects):
        if o.type != 'MESH' or o.name.startswith(prefix_keep) or (o.parent and o.parent.name.startswith(prefix_keep)): continue
        if o.get('keep'): continue
        groups.setdefault(o.data.materials[0].name if o.data.materials else '_', []).append(o)
    for k, objs in groups.items():
        if len(objs) < 2: continue
        for o in objs:
            mw = o.matrix_world.copy(); o.parent = None; o.matrix_world = mw
        bpy.ops.object.select_all(action='DESELECT')
        for o in objs: o.select_set(True)
        bpy.context.view_layer.objects.active = objs[0]
        bpy.ops.object.join()
        objs[0].name = 'static_' + k

def export(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_extras=True, export_yup=True, export_apply=True,
                              export_cameras=False, export_lights=False, export_materials='EXPORT')
    print('exported', os.path.basename(path), os.path.getsize(path), 'bytes,', tri_count(), 'tris')

def args():
    a = sys.argv; return a[a.index('--') + 1:] if '--' in a else []
