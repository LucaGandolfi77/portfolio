"""Procedural watch-making helpers for Casa Meridiana (Blender 5.3).

Watch coordinates are written in 'face space':
  u = right (3 o'clock), v = up (12 o'clock), w = out of the dial toward the viewer.
They are converted to Blender world coords (u, -w, v), so after glTF Y-up export
the watch lies in the Three.js XY plane with +Z toward the camera and +Y at 12.
Every animated part keeps identity rotation in the GLB and rotates around Z.
"""
import math
import os
import bpy
import bmesh
from mathutils import Euler, Matrix, Vector


class WatchScene:
    def __init__(self):
        bpy.ops.wm.read_factory_settings(use_empty=True)
        self.scene = bpy.context.scene
        self.objs = {}
        self.pivots = {}
        self.mats = {}
        self.add_empty('Root', (0, 0, 0))

    @staticmethod
    def P(u, v, w):
        return Vector((u, -w, v))

    def mat(self, name, color, metal=0.0, rough=0.4, alpha=1.0, emission=None, emission_strength=0.0):
        if name in self.mats:
            return self.mats[name]
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        bsdf = m.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = self._rgba(color, alpha)
        bsdf.inputs['Metallic'].default_value = metal
        bsdf.inputs['Roughness'].default_value = rough
        if alpha < 1.0:
            bsdf.inputs['Alpha'].default_value = alpha
            try:
                m.blend_method = 'BLEND'
            except Exception:
                pass
            try:
                m.surface_render_method = 'BLENDED'
            except Exception:
                pass
        if emission is not None:
            bsdf.inputs['Emission Color'].default_value = self._rgba(emission, 1.0)
            bsdf.inputs['Emission Strength'].default_value = emission_strength
        m.use_backface_culling = False
        self.mats[name] = m
        return m

    @staticmethod
    def _rgba(color, alpha=1.0):
        if isinstance(color, str):
            h = color.lstrip('#')
            vals = [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]
            lin = [(c / 12.92) if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in vals]
            return tuple(lin) + (alpha,)
        if len(color) == 3:
            return tuple(color) + (alpha,)
        return color

    def add_empty(self, name, face_pos=(0, 0, 0), parent=None):
        obj = bpy.data.objects.new(name, None)
        self.scene.collection.objects.link(obj)
        world = self.P(*face_pos)
        if parent:
            obj.parent = self.objs[parent]
            obj.location = world - self.pivots[parent]
        else:
            obj.location = world
        self.objs[name] = obj
        self.pivots[name] = world
        return obj

    def add_mesh(self, name, verts_face, faces, material, parent='Root', origin_face=(0, 0, 0), smooth=True):
        mesh = bpy.data.meshes.new(name + 'Mesh')
        origin_world = self.P(*origin_face)
        mesh.from_pydata([tuple(self.P(*v) - origin_world) for v in verts_face], [], faces)
        mesh.update()
        if smooth and len(mesh.polygons):
            mesh.polygons.foreach_set('use_smooth', [True] * len(mesh.polygons))
        obj = bpy.data.objects.new(name, mesh)
        self.scene.collection.objects.link(obj)
        if material:
            mesh.materials.append(self.mats[material] if isinstance(material, str) else material)
        if parent:
            obj.parent = self.objs[parent]
            obj.location = origin_world - self.pivots[parent]
        self.objs[name] = obj
        return obj

    def add_lathe(self, name, profile, material, parent='Root', origin_face=(0, 0, 0), segments=56, smooth=True):
        """Revolve a (radius, w) profile around the face normal."""
        verts = []
        rings = []
        for (r, w) in profile:
            if r <= 1e-6:
                rings.append([len(verts)])
                verts.append((0.0, 0.0, w))
            else:
                ring = []
                for j in range(segments):
                    a = 2 * math.pi * j / segments
                    ring.append(len(verts))
                    verts.append((r * math.cos(a), r * math.sin(a), w))
                rings.append(ring)
        faces = []
        for i in range(len(rings) - 1):
            a, b = rings[i], rings[i + 1]
            if len(a) == 1 and len(b) == 1:
                continue
            if len(a) == 1:
                for j in range(segments):
                    faces.append((a[0], b[j], b[(j + 1) % segments]))
            elif len(b) == 1:
                for j in range(segments):
                    faces.append((a[j], b[0], a[(j + 1) % segments]))
            else:
                for j in range(segments):
                    faces.append((a[j], b[j], b[(j + 1) % segments], a[(j + 1) % segments]))
        return self.add_mesh(name, verts, faces, material, parent, origin_face, smooth=smooth)

    def add_disc(self, name, cu, cv, w, radius, material, parent='Root', origin_face=None, segments=40, thickness=0.0):
        origin = origin_face if origin_face is not None else (cu, cv, w)
        verts = [(cu, cv, w + thickness)]
        for j in range(segments):
            a = 2 * math.pi * j / segments
            verts.append((cu + math.cos(a) * radius, cv + math.sin(a) * radius, w + thickness))
        faces = []
        for j in range(segments):
            faces.append((0, 1 + j, 1 + (j + 1) % segments))
        return self.add_mesh(name, verts, faces, material, parent, origin, smooth=False)

    def add_ring_flat(self, name, cu, cv, r_in, r_out, w, material, parent='Root', origin_face=None, segments=48):
        origin = origin_face if origin_face is not None else (cu, cv, w)
        verts = []
        for j in range(segments):
            a = 2 * math.pi * j / segments
            verts.append((cu + math.cos(a) * r_in, cv + math.sin(a) * r_in, w))
            verts.append((cu + math.cos(a) * r_out, cv + math.sin(a) * r_out, w))
        faces = []
        for j in range(segments):
            a0 = 2 * j
            a1 = 2 * ((j + 1) % segments)
            faces.append((a0, a0 + 1, a1 + 1, a1))
        return self.add_mesh(name, verts, faces, material, parent, origin, smooth=False)

    def add_box(self, name, cu, cv, w, su, sv, sw, material, parent='Root', rot=0.0, origin_face=None):
        origin = origin_face if origin_face is not None else (cu, cv, w)
        c, s = math.cos(rot), math.sin(rot)
        verts = []
        for du, dv, dw in [
            (-su / 2, -sv / 2, -sw / 2), (su / 2, -sv / 2, -sw / 2), (su / 2, sv / 2, -sw / 2), (-su / 2, sv / 2, -sw / 2),
            (-su / 2, -sv / 2, sw / 2), (su / 2, -sv / 2, sw / 2), (su / 2, sv / 2, sw / 2), (-su / 2, sv / 2, sw / 2)
        ]:
            verts.append((cu + du * c - dv * s, cv + du * s + dv * c, w + dw))
        faces = [(0, 1, 2, 3), (4, 7, 6, 5), (0, 4, 5, 1), (1, 5, 6, 2), (2, 6, 7, 3), (3, 7, 4, 0)]
        return self.add_mesh(name, verts, faces, material, parent, origin, smooth=False)

    def add_rounded_box(self, name, cu, cv, w, su, sv, sw, radius, material, parent='Root', origin_face=None, segments=2):
        origin = origin_face if origin_face is not None else (cu, cv, w)
        bm = bmesh.new()
        bmesh.ops.create_cube(bm, size=1.0)
        bmesh.ops.scale(bm, vec=(su, sv, sw), verts=bm.verts)
        if radius > 0:
            bmesh.ops.bevel(bm, geom=list(bm.edges) + list(bm.verts), offset=radius, segments=segments, affect='EDGES')
        verts = []
        index = {}
        for i, v in enumerate(bm.verts):
            index[v] = i
            verts.append((cu + v.co.x, cv + v.co.y, w + v.co.z))
        faces = [[index[v] for v in f.verts] for f in bm.faces]
        bm.free()
        return self.add_mesh(name, verts, faces, material, parent, origin, smooth=True)

    def add_extruded(self, name, pivot_face, points_uv, w0, w1, material, parent='Root'):
        pu, pv, _ = pivot_face
        verts = []
        n = len(points_uv)
        for (u, v) in points_uv:
            verts.append((pu + u, pv + v, w0))
        for (u, v) in points_uv:
            verts.append((pu + u, pv + v, w1))
        faces = []
        faces.append(tuple(range(n - 1, -1, -1)))
        faces.append(tuple(range(n, 2 * n)))
        for i in range(n):
            j = (i + 1) % n
            faces.append((i, j, n + j, n + i))
        return self.add_mesh(name, verts, faces, material, parent, pivot_face, smooth=False)

    def add_cylinder_radial(self, name, angle_deg, r0, r1, radius, material, parent='Root', w=0.0, segments=14, origin_face=None):
        a = math.radians(angle_deg)
        ca, sa = math.cos(a), math.sin(a)
        pu, pv, pw = (-sa, ca, 0.0)
        origin = origin_face if origin_face is not None else (
            (r0 + r1) / 2 * ca, (r0 + r1) / 2 * sa, w
        )
        verts = []
        for r in (r0, r1):
            for j in range(segments):
                ph = 2 * math.pi * j / segments
                off_p = math.cos(ph) * radius
                off_w = math.sin(ph) * radius
                verts.append((r * ca + pu * off_p, r * sa + pv * off_p, w + off_w))
        faces = []
        for j in range(segments):
            jn = (j + 1) % segments
            faces.append((j, jn, segments + jn, segments + j))
        faces.append(tuple(range(segments - 1, -1, -1)))
        faces.append(tuple(range(segments, 2 * segments)))
        return self.add_mesh(name, verts, faces, material, parent, origin, smooth=True)

    def add_torus_flat(self, name, cu, cv, w, major, minor, material, parent='Root', origin_face=None, seg_major=36, seg_minor=10):
        origin = origin_face if origin_face is not None else (cu, cv, w)
        verts = []
        for i in range(seg_major):
            th = 2 * math.pi * i / seg_major
            for j in range(seg_minor):
                ph = 2 * math.pi * j / seg_minor
                rr = major + minor * math.cos(ph)
                verts.append((cu + rr * math.cos(th), cv + rr * math.sin(th), w + minor * math.sin(ph)))
        faces = []
        for i in range(seg_major):
            for j in range(seg_minor):
                a = i * seg_minor + j
                b = ((i + 1) % seg_major) * seg_minor + j
                c = ((i + 1) % seg_major) * seg_minor + (j + 1) % seg_minor
                d = i * seg_minor + (j + 1) % seg_minor
                faces.append((a, b, c, d))
        return self.add_mesh(name, verts, faces, material, parent, origin, smooth=True)

    def add_gear(self, name, cu, cv, w, radius, teeth, material, parent='Root', hub_material=None):
        self.add_disc(name + '_Disc', cu, cv, w, radius, material, parent, origin_face=(cu, cv, w), segments=32)
        for i in range(teeth):
            a = 2 * math.pi * i / teeth
            self.add_box(name + '_Tooth%d' % i, cu + math.cos(a) * radius, cv + math.sin(a) * radius, w,
                         radius * 0.16, radius * 0.10, 0.025, material, parent, rot=a + math.pi / 2, origin_face=(cu, cv, w))
        if hub_material:
            self.add_disc(name + '_Hub', cu, cv, w + 0.012, radius * 0.28, hub_material, parent, origin_face=(cu, cv, w + 0.012), segments=20)

    def export(self, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        bpy.ops.object.select_all(action='DESELECT')
        def select_tree(obj):
            obj.select_set(True)
            for ch in obj.children:
                select_tree(ch)
        select_tree(self.objs['Root'])
        bpy.context.view_layer.objects.active = self.objs['Root']
        bpy.ops.export_scene.gltf(
            filepath=path,
            export_format='GLB',
            use_selection=True,
            export_apply=True,
            export_yup=True,
            export_animations=False,
            export_cameras=False,
            export_lights=False,
            export_materials='EXPORT',
        )
