"""Voci di Nebbia — utility comuni per gli script Blender headless.

Tutto è costruito con bmesh, senza operatori dipendenti dal contesto, così
gli script girano con `blender -b --factory-startup -P <script>.py`.
"""
import math
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler

_MATS = {}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _MATS.clear()


def mat(name, color, rough=0.8, metal=0.0, emit=None):
    """Materiale Principled condiviso per nome. color = (r, g, b) in 0..1 sRGB."""
    if name in _MATS:
        return _MATS[name]
    m = bpy.data.materials.new(name)
    try:
        m.use_nodes = True
    except Exception:
        pass
    lin = tuple(srgb_to_lin(c) for c in color)
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    bsdf.inputs['Base Color'].default_value = (*lin, 1.0)
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Metallic'].default_value = metal
    if emit:
        for key in ('Emission Color', 'Emission'):
            if key in bsdf.inputs:
                bsdf.inputs[key].default_value = (*[srgb_to_lin(c) for c in emit], 1.0)
                break
        if 'Emission Strength' in bsdf.inputs:
            bsdf.inputs['Emission Strength'].default_value = 2.0
    m.diffuse_color = (*lin, 1.0)
    _MATS[name] = m
    return m


def srgb_to_lin(c):
    return c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4


def hexc(h):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) / 255 for i in (0, 2, 4))


class Part:
    """Una mesh in costruzione: si aggiungono primitive, poi si crea l'oggetto."""

    def __init__(self):
        self.bm = bmesh.new()
        self.mats = []

    def _mat_index(self, m):
        if m not in self.mats:
            self.mats.append(m)
        return self.mats.index(m)

    def _finish(self, geom_verts, m, smooth, matrix):
        bmesh.ops.transform(self.bm, matrix=matrix, verts=geom_verts)
        idx = self._mat_index(m)
        faces = {f for v in geom_verts for f in v.link_faces}
        for f in faces:
            f.material_index = idx
            f.smooth = smooth
        return faces

    def sphere(self, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), seg=14, rings=9, smooth=True):
        r = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=rings, radius=1.0)
        return self._finish(r['verts'], m, smooth, trs(loc, rot, scale))

    def box(self, m, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), smooth=False, bevel=0.0):
        r = bmesh.ops.create_cube(self.bm, size=2.0)
        verts = r['verts']
        if bevel > 0:
            edges = list({e for v in verts for e in v.link_edges})
            res = bmesh.ops.bevel(self.bm, geom=verts + edges, offset=bevel, segments=2, affect='EDGES', profile=0.5)
            verts = list({v for f in res['faces'] for v in f.verts} | set(v for v in verts if v.is_valid))
        return self._finish(verts, m, smooth, trs(loc, rot, scale))

    def cyl(self, m, loc=(0, 0, 0), r1=1.0, r2=1.0, depth=1.0, rot=(0, 0, 0), seg=12, smooth=True, scale=(1, 1, 1), cap=True):
        r = bmesh.ops.create_cone(self.bm, cap_ends=cap, cap_tris=False, segments=seg, radius1=r1, radius2=r2, depth=depth)
        return self._finish(r['verts'], m, smooth, trs(loc, rot, scale))

    def torus(self, m, loc=(0, 0, 0), R=1.0, r=0.2, rot=(0, 0, 0), seg=16, ring=6, arc=1.0, scale=(1, 1, 1), smooth=True):
        verts = []
        rings = []
        segs = seg if arc >= 1.0 else seg + 1
        for i in range(segs):
            a = 2 * math.pi * arc * i / seg
            row = []
            for j in range(ring):
                b = 2 * math.pi * j / ring
                x = (R + r * math.cos(b)) * math.cos(a)
                y = (R + r * math.cos(b)) * math.sin(a)
                z = r * math.sin(b)
                row.append(self.bm.verts.new((x, y, z)))
            rings.append(row)
            verts += row
        n = len(rings) if arc >= 1.0 else len(rings) - 1
        for i in range(n):
            a = rings[i]
            b = rings[(i + 1) % len(rings)]
            for j in range(ring):
                self.bm.faces.new((a[j], a[(j + 1) % ring], b[(j + 1) % ring], b[j]))
        return self._finish(verts, m, smooth, trs(loc, rot, scale))

    def poly(self, m, pts, z0=0.0, z1=0.1, smooth=False):
        """Prisma da un poligono 2D (x, y) estruso tra z0 e z1."""
        lo = [self.bm.verts.new((x, y, z0)) for x, y in pts]
        hi = [self.bm.verts.new((x, y, z1)) for x, y in pts]
        n = len(pts)
        self.bm.faces.new(list(reversed(lo)))
        self.bm.faces.new(hi)
        for i in range(n):
            self.bm.faces.new((lo[i], lo[(i + 1) % n], hi[(i + 1) % n], hi[i]))
        return self._finish(lo + hi, m, smooth, Matrix.Identity(4))

    def object(self, name, parent=None, origin=(0, 0, 0), collection=None):
        """Crea l'oggetto. origin = punto di perno in coordinate mondo."""
        me = bpy.data.meshes.new(name)
        bmesh.ops.translate(self.bm, verts=self.bm.verts, vec=Vector(origin) * -1)
        bmesh.ops.remove_doubles(self.bm, verts=self.bm.verts, dist=0.0001)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.mats:
            me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        (collection or bpy.context.scene.collection).objects.link(ob)
        if parent is not None:
            ob.parent = parent
            ob.location = Vector(origin) - parent.matrix_world.translation
        else:
            ob.location = origin
        bpy.context.view_layer.update()
        return ob


def trs(loc, rot, scale):
    return Matrix.Translation(loc) @ Euler(rot).to_matrix().to_4x4() @ Matrix.Diagonal((*scale, 1.0))


def empty(name, loc=(0, 0, 0), parent=None, collection=None):
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.2
    (collection or bpy.context.scene.collection).objects.link(e)
    if parent is not None:
        e.parent = parent
    e.location = loc
    return e


def export_glb(path, objects=None):
    bpy.ops.object.select_all(action='DESELECT')
    if objects:
        for o in objects:
            o.select_set(True)
            for c in o.children_recursive:
                c.select_set(True)
    kw = dict(filepath=path, export_format='GLB', use_selection=bool(objects), export_apply=True,
              export_yup=True, export_cameras=False, export_lights=False, export_extras=False,
              export_animations=False, export_skins=False, export_morph=False)
    try:
        bpy.ops.export_scene.gltf(**kw)
    except TypeError:
        for k in ('export_lights', 'export_extras', 'export_morph', 'export_skins'):
            kw.pop(k, None)
        bpy.ops.export_scene.gltf(**kw)
