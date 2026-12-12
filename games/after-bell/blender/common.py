"""Shared Blender helpers for After Bell. Run headless:  blender -b -P make_chars.py   (or ./build_all.sh)
Coordinates are Blender's (Z up). Models face -Y, which the glTF exporter (Y up) turns into +Z, the way three.js characters face.
Everything is rigid parts under named pivot empties: the game animates by rotating those nodes (no armature, small files)."""
import bpy, bmesh, math, os, sys
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models')
ART = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'art')

def lin(c): return (c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4
def rgb(h, a=1.0):
    h = h.lstrip('#')
    if len(h) == 3: h = ''.join(c * 2 for c in h)
    return tuple(lin(int(h[i:i + 2], 16) / 255) for i in (0, 2, 4)) + (a,)

def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True); _mats.clear(); return bpy.context.scene

_mats = {}
def mat(color, rough=0.8, emit=None, strength=1.0, name=None):
    key = (color, rough, emit, strength)
    if key in _mats: return _mats[key]
    m = bpy.data.materials.new(name or ('m' + color.lstrip('#') + ('e' if emit else ''))); m.use_nodes = True
    b = m.node_tree.nodes['Principled BSDF']
    b.inputs['Base Color'].default_value = rgb(color); b.inputs['Roughness'].default_value = rough; b.inputs['Metallic'].default_value = 0
    try: b.inputs['Specular IOR Level'].default_value = 0.1
    except Exception: pass
    if emit:
        b.inputs['Emission Color'].default_value = rgb(emit); b.inputs['Emission Strength'].default_value = strength
    _mats[key] = m; return m

def pivot(name, loc=(0, 0, 0), parent=None, extras=None):
    o = bpy.data.objects.new(name, None); o.empty_display_type = 'PLAIN_AXES'
    bpy.context.scene.collection.objects.link(o); o.location = loc
    if parent is not None: o.parent = parent
    for k, v in (extras or {}).items(): o[k] = v
    return o

def _finish(name, bm, color, loc, parent, rot, smooth, emit, rough):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free()
    for p in me.polygons: p.use_smooth = smooth
    o = bpy.data.objects.new(name, me); bpy.context.scene.collection.objects.link(o)
    me.materials.append(mat(color, rough, emit))
    o.location = loc; o.rotation_euler = tuple(math.radians(a) for a in rot)
    if parent is not None: o.parent = parent
    return o

def box(name, size, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), bevel=0.0, emit=None, rough=0.85):
    bm = bmesh.new(); bmesh.ops.create_cube(bm, size=1.0)
    for v in bm.verts: v.co.x *= size[0]; v.co.y *= size[1]; v.co.z *= size[2]
    if bevel > 0:
        bmesh.ops.bevel(bm, geom=list(bm.edges), offset=min(bevel, min(size) * 0.45), segments=2, profile=0.6, affect='EDGES')
    return _finish(name, bm, color, loc, parent, rot, bevel > 0, emit, rough)

def sph(name, r, color, loc=(0, 0, 0), parent=None, scale=(1, 1, 1), seg=(14, 9), emit=None, rot=(0, 0, 0), rough=0.8):
    bm = bmesh.new()
    try: bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], radius=r)
    except TypeError: bmesh.ops.create_uvsphere(bm, u_segments=seg[0], v_segments=seg[1], diameter=r)
    for v in bm.verts: v.co.x *= scale[0]; v.co.y *= scale[1]; v.co.z *= scale[2]
    return _finish(name, bm, color, loc, parent, rot, True, emit, rough)

def cyl(name, r, h, color, loc=(0, 0, 0), parent=None, r2=None, seg=12, rot=(0, 0, 0), emit=None, smooth=True, rough=0.8, caps=True):
    bm = bmesh.new()
    bmesh.ops.create_cone(bm, cap_ends=caps, segments=seg, radius1=r, radius2=(r if r2 is None else r2), depth=h)
    return _finish(name, bm, color, loc, parent, rot, smooth, emit, rough)

def ring(name, R, r, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0), major=20, minor=6, emit=None):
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
    return _finish(name, bm, color, loc, parent, rot, True, emit, 0.7)

def wedge(name, size, color, loc=(0, 0, 0), parent=None, rot=(0, 0, 0)):
    """A triangular prism (ramp / roof / tail)."""
    sx, sy, sz = size; bm = bmesh.new()
    v = [bm.verts.new(p) for p in [(-sx/2, -sy/2, -sz/2), (sx/2, -sy/2, -sz/2), (sx/2, sy/2, -sz/2), (-sx/2, sy/2, -sz/2), (-sx/2, -sy/2, sz/2), (sx/2, -sy/2, sz/2)]]
    for f in [(0, 1, 2, 3), (0, 4, 5, 1), (3, 2, 5, 4), (0, 3, 4), (1, 5, 2)]: bm.faces.new([v[i] for i in f])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return _finish(name, bm, color, loc, parent, rot, False, None, 0.85)

def tri_count():
    return sum(max(1, len(p.vertices) - 2) for o in bpy.context.scene.objects if o.type == 'MESH' for p in o.data.polygons)

def export(path):
    os.makedirs(os.path.dirname(os.path.abspath(path)), exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', export_extras=True, export_yup=True, export_apply=True, export_cameras=False, export_lights=False,
                              export_image_format='AUTO', export_materials='EXPORT')
    print('exported', os.path.basename(path), os.path.getsize(path), 'bytes,', tri_count(), 'tris')

def args():
    a = sys.argv; return a[a.index('--') + 1:] if '--' in a else []
