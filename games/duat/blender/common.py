"""Shared helpers for the DUAT Blender scripts (run headless, see scripts/build-models.mjs).

Adapted from games/stormtide/blender/common.py. Coordinates are written the three.js way
(x right, y up, z toward the viewer = the model's front) and converted to Blender (Z up, front -Y);
the glTF export turns them back. Colour lives in a face-corner colour layer ("Col"); each face
names one of five materials that the game swaps for its shared PBR ones:
stone, gold, glaze (faience, lapis, alabaster), cloth, glow (unlit, for flames and eyes).
Models are hierarchies of named nodes (body, head, armR, armL, hand, blade, tail, jaw, flame, door,
beam, panL, panR, seat, figure...) so the game can animate them without skinning.
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Matrix, Vector

TAU = math.tau
KINDS = ["stone", "gold", "glaze", "cloth", "glow"]

PAL = {
    "alabaster": "#efe6d5", "limestone": "#e2cfa6", "sandstone": "#d8b27a", "sand": "#e6c88f",
    "gold": "#e5b84b", "golddeep": "#c99a2e", "lapis": "#16386b", "faience": "#1e9b96", "black": "#1a1612",
    "red": "#b5452b", "green": "#4f9a62", "white": "#f2eadb", "bronze": "#b07a3a", "salt": "#eef4f6",
    "sun": "#ffd56a", "ink": "#2a1d0e", "wood": "#6b4a26", "skin": "#b5763e", "jackal": "#2b2622",
}


def out_dir():
    return sys.argv[sys.argv.index("--") + 1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def rgb(h):
    h = PAL.get(h, h).lstrip("#")
    return [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]


def V(x, y, z):
    """three.js coordinates -> Blender coordinates"""
    return Vector((x, -z, y))


def signed_volume(bm):
    vol = 0.0
    for f in bm.faces:
        co = [l.vert.co for l in f.loops]
        for i in range(1, len(co) - 1):
            vol += co[0].dot(co[i].cross(co[i + 1]))
    return vol / 6


def material(kind):
    m = bpy.data.materials.get(kind)
    if m:
        return m
    m = bpy.data.materials.new(kind)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    attr = nodes.new("ShaderNodeVertexColor")
    attr.layer_name = "Col"
    bsdf = nodes["Principled BSDF"]
    m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
    bsdf.inputs["Roughness"].default_value = {"stone": 0.85, "gold": 0.3, "glaze": 0.22, "cloth": 0.95, "glow": 1.0}[kind]
    bsdf.inputs["Metallic"].default_value = 1.0 if kind == "gold" else 0.0
    if kind == "glow":
        m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Emission Color"])
        bsdf.inputs["Emission Strength"].default_value = 1.0
    return m


class Part:
    """Collects coloured primitives (three.js coords, relative to the part's origin) into one mesh."""

    def __init__(self, name, origin=(0, 0, 0)):
        self.name = name
        self.origin = Vector(origin)
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new("Col")

    def _add(self, tmp, color, kind="stone", smooth=True, fix=True):
        if fix and signed_volume(tmp) < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
        c = (*rgb(color), 1.0)
        mi = KINDS.index(kind)
        vmap = {v: self.bm.verts.new(v.co) for v in tmp.verts}
        for f in tmp.faces:
            try:
                nf = self.bm.faces.new([vmap[l.vert] for l in f.loops])
            except ValueError:
                continue
            nf.smooth = smooth
            nf.material_index = mi
            for loop in nf.loops:
                loop[self.col] = c
        tmp.free()

    def _place(self, tmp, centre, rot=None):
        o = self.origin
        m = Matrix.Translation(V(centre[0] - o.x, centre[1] - o.y, centre[2] - o.z))
        if rot is not None:
            m = m @ rot
        tmp.transform(m)

    # ---- primitives: centre/size in three.js axes ----
    def box(self, centre, size, color, kind="stone", bevel=0.0, rot=None):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1)
        bmesh.ops.scale(tmp, vec=(size[0], size[2], size[1]), verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=1, affect="EDGES", profile=0.5)
        self._place(tmp, centre, rot)
        self._add(tmp, color, kind, smooth=False)

    def ball(self, centre, size, color, kind="stone", seg=12, rings=8):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1)
        s = size if isinstance(size, (tuple, list)) else (size,) * 3
        bmesh.ops.scale(tmp, vec=(s[0], s[2], s[1]), verts=tmp.verts)
        self._place(tmp, centre)
        self._add(tmp, color, kind)

    def tube(self, a, b, r1, color, kind="stone", r2=None, sides=10, cap=True, smooth=True):
        a, b = V(*a), V(*b)
        o = V(*self.origin)
        d = b - a
        tmp = bmesh.new()
        bmesh.ops.create_cone(tmp, cap_ends=cap, segments=sides, radius1=r1, radius2=r1 if r2 is None else r2, depth=d.length)
        m = Matrix.Translation((a + b) / 2 - o) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        tmp.transform(m)
        self._add(tmp, color, kind, smooth=smooth)

    def cyl(self, centre, r1, h, color, kind="stone", r2=None, sides=12, smooth=True):
        """vertical cylinder/cone centred at `centre`"""
        x, y, z = centre
        self.tube((x, y - h / 2, z), (x, y + h / 2, z), r1, color, kind, r2=r2, sides=sides, smooth=smooth)

    def lathe(self, profile, color, kind="stone", sides=14, centre=(0, 0, 0), smooth=True):
        """revolve [(radius, y), ...] around the vertical axis"""
        tmp = bmesh.new()
        rings = []
        for r, y in profile:
            ring = []
            for i in range(sides):
                a = TAU * i / sides
                ring.append(tmp.verts.new(V(centre[0] + math.cos(a) * r, centre[1] + y, centre[2] + math.sin(a) * r) - V(*self.origin)))
            rings.append(ring)
        for i in range(len(rings) - 1):
            p, q = rings[i], rings[i + 1]
            for j in range(sides):
                tmp.faces.new((p[j], p[(j + 1) % sides], q[(j + 1) % sides], q[j]))
        if profile[0][0] > 1e-4:
            tmp.faces.new(rings[0][::-1])
        if profile[-1][0] > 1e-4:
            tmp.faces.new(rings[-1])
        self._add(tmp, color, kind, smooth=smooth)

    def torus(self, centre, radius, thick, color, kind="gold", seg=16, sides=6, arc=TAU, axis="y"):
        tmp = bmesh.new()
        n = seg if arc >= TAU - 1e-6 else seg + 1
        grid = []
        for i in range(n):
            a = arc * i / seg
            row = []
            for j in range(sides):
                b = TAU * j / sides
                rr = radius + math.cos(b) * thick
                p = (math.cos(a) * rr, math.sin(b) * thick, math.sin(a) * rr)  # ring in the xz plane
                if axis == "z":
                    p = (math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * thick)
                elif axis == "x":
                    p = (math.sin(b) * thick, math.sin(a) * rr, math.cos(a) * rr)
                row.append(tmp.verts.new(V(*p)))
            grid.append(row)
        for i in range(seg):
            p, q = grid[i], grid[(i + 1) % n]
            for j in range(sides):
                tmp.faces.new((p[j], q[j], q[(j + 1) % sides], p[(j + 1) % sides]))
        self._place(tmp, centre)
        self._add(tmp, color, kind, fix=False)

    def cone(self, centre, r, h, color, kind="stone", sides=10, down=False):
        x, y, z = centre
        if down:
            self.tube((x, y + h / 2, z), (x, y - h / 2, z), r, color, kind, r2=0.0005, sides=sides)
        else:
            self.tube((x, y - h / 2, z), (x, y + h / 2, z), r, color, kind, r2=0.0005, sides=sides)

    def wedge(self, a, b, base, color, kind="stone", sides=4):
        """a cone from point a (wide, radius `base`) to point b (tip)"""
        self.tube(a, b, base, color, kind, r2=0.0005, sides=sides)

    # ---- output ----
    def build(self, parent=None):
        mesh = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for k in KINDS:
            mesh.materials.append(material(k))
        obj = bpy.data.objects.new(self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        place(obj, self.origin, parent)
        return obj


def place(obj, origin, parent):
    """Puts obj at `origin` (model space, three.js axes) under `parent`."""
    if parent is not None:
        obj.parent = parent
        po = parent.get("origin", (0, 0, 0))
        obj.location = V(origin[0] - po[0], origin[1] - po[1], origin[2] - po[2])
    else:
        obj.location = V(*origin)
    obj["origin"] = tuple(origin)


def node(name, parent=None, origin=(0, 0, 0)):
    """An empty node the game animates (or uses as an anchor)."""
    e = bpy.data.objects.new(name, None)
    e.empty_display_size = 0.1
    bpy.context.scene.collection.objects.link(e)
    place(e, origin, parent)
    return e


def rescale(k):
    """Uniform scale baked into the data (meshes and node offsets), so every node keeps scale 1."""
    m = Matrix.Scale(k, 4)
    for o in bpy.context.scene.objects:
        if o.type == "MESH":
            o.data.transform(m)
        o.location = o.location * k


def bake_ao(strength=0.55, samples=24):
    """Ambient occlusion from Cycles, multiplied into the "Col" colours (not on glowing faces),
    so creases, undersides and carved signs read in the flat sun light without any texture."""
    meshes = [o for o in bpy.context.scene.objects if o.type == "MESH"]
    if not meshes:
        return
    sc = bpy.context.scene
    sc.render.engine = "CYCLES"
    sc.cycles.samples = samples
    sc.cycles.device = "CPU"
    sc.render.bake.target = "VERTEX_COLORS"
    for o in meshes:
        attrs = o.data.color_attributes
        attrs.new("AO", "BYTE_COLOR", "CORNER")
        attrs.active_color = attrs["AO"]
        o.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.bake(type="AO")
    glow = KINDS.index("glow")
    for o in meshes:
        attrs = o.data.color_attributes
        ao, col = attrs["AO"].data, attrs["Col"].data
        for poly in o.data.polygons:
            if poly.material_index == glow:
                continue
            for li in poly.loop_indices:
                k = 1 - strength + strength * ao[li].color[0]
                c = col[li].color
                col[li].color = (c[0] * k, c[1] * k, c[2] * k, c[3])
        attrs.remove(attrs["AO"])
        attrs.active_color = attrs["Col"]
        attrs.render_color_index = attrs.find("Col")
        o.select_set(False)


def export(rel_path, scale=1.0, ao=True):
    """ao: bake ambient occlusion into the colours first (weapons skip it: seen up close, they want clean metal)."""
    if ao:
        bake_ao()
    if scale != 1.0:
        rescale(scale)
    out = os.path.join(out_dir(), rel_path)
    os.makedirs(os.path.dirname(out), exist_ok=True)
    for o in bpy.context.scene.objects:
        if "origin" in o:
            del o["origin"]
    bpy.ops.export_scene.gltf(filepath=out, export_format="GLB", export_yup=True, export_apply=True,
                              export_animations=False, export_skins=False, export_morph=False,
                              export_extras=False, export_cameras=False, export_lights=False,
                              export_texcoords=False, export_normals=True)
