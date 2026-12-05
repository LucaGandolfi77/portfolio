"""Shared low-poly, vertex-coloured Blender helpers for Scarlius.

Every asset is texture-free: a small PBR material set (wood, metal, cloth,
paper, stone, ceramic, plant, water, glow, jade) carries the warm late-night
neon palette through face-corner vertex colours. Blender is Z-up; the render
scripts use an orthographic portrait camera and WebP output.
"""
import math
import os
import sys
import bmesh
import bpy
from mathutils import Euler, Matrix, Vector

TAU = math.tau

MAT_INDEX = {
    "wood": 0,
    "metal": 1,
    "cloth": 2,
    "paper": 3,
    "stone": 4,
    "ceramic": 5,
    "plant": 6,
    "water": 7,
    "glow": 8,
    "jade": 9,
}

MATERIAL_ORDER = tuple(MAT_INDEX.keys())


def out_dir():
    return sys.argv[sys.argv.index("--") + 1]


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 24


def rgb(h):
    h = h.lstrip("#")
    return [int(h[i:i + 2], 16) / 255.0 for i in (0, 2, 4)]


def rot(x=0.0, y=0.0, z=0.0):
    return Euler((x, y, z)).to_matrix().to_4x4()


def scale_m(sx=1.0, sy=1.0, sz=1.0):
    return Matrix.Diagonal((sx, sy, sz, 1.0))


def signed_volume(bm):
    vol = 0.0
    for f in bm.faces:
        co = [l.vert.co for l in f.loops]
        for i in range(1, len(co) - 1):
            vol += co[0].dot(co[i].cross(co[i + 1]))
    return vol / 6.0


def ensure_materials():
    specs = {
        "wood": dict(roughness=0.82, metallic=0.02, emit=0.0),
        "metal": dict(roughness=0.3, metallic=0.85, emit=0.0),
        "cloth": dict(roughness=0.92, metallic=0.0, emit=0.0),
        "paper": dict(roughness=0.9, metallic=0.0, emit=0.0),
        "stone": dict(roughness=0.94, metallic=0.0, emit=0.0),
        "ceramic": dict(roughness=0.4, metallic=0.05, emit=0.0),
        "plant": dict(roughness=0.8, metallic=0.0, emit=0.0),
        "water": dict(roughness=0.14, metallic=0.1, emit=0.0),
        "glow": dict(roughness=0.3, metallic=0.0, emit=2.0),
        "jade": dict(roughness=0.32, metallic=0.15, emit=0.04),
    }
    mats = []
    for name in MATERIAL_ORDER:
        m = bpy.data.materials.get(name)
        if not m:
            m = bpy.data.materials.new(name)
            m.use_nodes = True
            nodes = m.node_tree.nodes
            attr = nodes.new("ShaderNodeVertexColor")
            attr.layer_name = "Col"
            bsdf = nodes["Principled BSDF"]
            spec = specs[name]
            bsdf.inputs["Roughness"].default_value = spec["roughness"]
            bsdf.inputs["Metallic"].default_value = spec["metallic"]
            m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Base Color"])
            if spec["emit"] > 0:
                m.node_tree.links.new(attr.outputs["Color"], bsdf.inputs["Emission Color"])
                bsdf.inputs["Emission Strength"].default_value = spec["emit"]
        mats.append(m)
    return mats


def empty(name, location=(0, 0, 0)):
    obj = bpy.data.objects.new(name, None)
    obj.empty_display_type = "PLAIN_AXES"
    obj.empty_display_size = 0.2
    obj.location = location
    bpy.context.scene.collection.objects.link(obj)
    return obj


def parent(obj, root):
    obj.parent = root
    return obj


class Piece:
    """Collects sculpted vertex-coloured primitives into one mesh."""

    def __init__(self, name, default_mat="stone"):
        self.name = name
        self.default_mat = default_mat
        self.bm = bmesh.new()
        self.col = self.bm.loops.layers.color.new("Col")
        self.deform = self.bm.verts.layers.deform.verify()
        self.groups = []

    def _group(self, bone):
        if bone not in self.groups:
            self.groups.append(bone)
        return self.groups.index(bone)

    def add(self, tmp, color, matrix=None, bone=None, mat=None, glow=False,
            smooth=True, mirror_x=False, fix=True):
        if matrix is not None:
            tmp.transform(matrix)
        if mirror_x:
            tmp.transform(Matrix.Scale(-1, 4, Vector((1, 0, 0))))
            for f in tmp.faces:
                f.normal_flip()
        if fix and signed_volume(tmp) < 0:
            bmesh.ops.reverse_faces(tmp, faces=tmp.faces[:])
        c = (*rgb(color), 1.0)
        mkey = "glow" if glow else (mat or self.default_mat)
        mi = MAT_INDEX.get(mkey, 0)
        g = self._group(bone) if bone else None
        vmap = {}
        for v in tmp.verts:
            nv = self.bm.verts.new(v.co)
            if g is not None:
                nv[self.deform][g] = 1.0
            vmap[v] = nv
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

    def ball(self, centre, size, color, seg=12, rings=8, r=None, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1.0)
        vec = size if isinstance(size, (tuple, list)) else (size,) * 3
        bmesh.ops.scale(tmp, vec=vec, verts=tmp.verts)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, **kw)

    def dome(self, centre, size, color, seg=14, rings=8, cut=0.0, r=None, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1.0)
        bmesh.ops.delete(tmp, geom=[v for v in tmp.verts if v.co.z < cut - 1e-4], context="VERTS")
        vec = size if isinstance(size, (tuple, list)) else (size,) * 3
        bmesh.ops.scale(tmp, vec=vec, verts=tmp.verts)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, fix=False, **kw)

    def tube(self, a, b, r1, color, r2=None, sides=10, cap=True, **kw):
        a, b = Vector(a), Vector(b)
        d = b - a
        if d.length < 1e-6:
            return
        tmp = bmesh.new()
        bmesh.ops.create_cone(
            tmp,
            cap_ends=cap,
            segments=sides,
            radius1=r1,
            radius2=r1 if r2 is None else r2,
            depth=d.length,
        )
        m = Matrix.Translation((a + b) * 0.5) @ d.to_track_quat("Z", "Y").to_matrix().to_4x4()
        self.add(tmp, color, m, **kw)

    def box(self, centre, size, color, bevel=0.0, r=None, smooth=False, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_cube(tmp, size=1.0)
        bmesh.ops.scale(tmp, vec=size, verts=tmp.verts)
        if bevel:
            bmesh.ops.bevel(tmp, geom=tmp.edges[:], offset=bevel, segments=2, affect="EDGES", profile=0.5)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, smooth=smooth, **kw)

    def prism(self, profile, depth, centre, color, r=None, smooth=False, **kw):
        """Extrude a 2D profile in the XZ plane along Y."""
        hd = depth * 0.5
        tmp = bmesh.new()
        front = [tmp.verts.new((x, -hd, z)) for x, z in profile]
        back = [tmp.verts.new((x, hd, z)) for x, z in profile]
        n = len(profile)
        tmp.faces.new(front)
        tmp.faces.new(list(reversed(back)))
        for i in range(n):
            j = (i + 1) % n
            tmp.faces.new((front[i], back[i], back[j], front[j]))
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, smooth=smooth, **kw)

    def torus(self, centre, radius, thick, color, seg=16, sides=6, arc=TAU, r=None, **kw):
        tmp = bmesh.new()
        n = seg if arc >= TAU - 1e-6 else seg + 1
        grid = []
        for i in range(n):
            a = arc * i / seg
            row = []
            for j in range(sides):
                b = TAU * j / sides
                rr = radius + math.cos(b) * thick
                row.append(tmp.verts.new((math.cos(a) * rr, math.sin(a) * rr, math.sin(b) * thick)))
            grid.append(row)
        for i in range(seg):
            p, q = grid[i], grid[(i + 1) % n]
            for j in range(sides):
                tmp.faces.new((p[j], q[j], q[(j + 1) % sides], p[(j + 1) % sides]))
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, **kw)

    def blade(self, base, tip, width, color, thick=0.018, curve=0.0, segs=5, **kw):
        base, tip = Vector(base), Vector(tip)
        d = tip - base
        if d.length < 1e-6:
            return
        side = d.cross(Vector((0, 0, 1)))
        if side.length < 1e-6:
            side = Vector((1, 0, 0))
        side.normalize()
        up = side.cross(d).normalized()
        tmp = bmesh.new()
        rows = []
        for i in range(segs + 1):
            t = i / segs
            w = width * math.sin(math.pi * min(0.999, t * 0.85 + 0.15)) * (1.0 - t * 0.55)
            c = base + d * t + up * (curve * math.sin(math.pi * t) - curve * t * t)
            rows.append([
                tmp.verts.new(c - side * w + up * thick),
                tmp.verts.new(c + side * w + up * thick),
                tmp.verts.new(c + side * w - up * thick),
                tmp.verts.new(c - side * w - up * thick),
            ])
        for i in range(segs):
            p, q = rows[i], rows[i + 1]
            for j in range(4):
                tmp.faces.new((p[j], p[(j + 1) % 4], q[(j + 1) % 4], q[j]))
        tmp.faces.new(rows[0][::-1])
        tmp.faces.new(rows[-1])
        self.add(tmp, color, None, **kw)

    def petal(self, centre, size, color, r=None, seg=10, rings=6, **kw):
        tmp = bmesh.new()
        bmesh.ops.create_uvsphere(tmp, u_segments=seg, v_segments=rings, radius=1.0)
        for v in tmp.verts:
            t = max(0.0, v.co.y)
            v.co.x *= (1.0 - 0.45 * t * t)
            v.co.z *= (1.0 - 0.25 * t * t)
        vec = size if isinstance(size, (tuple, list)) else (size,) * 3
        bmesh.ops.scale(tmp, vec=vec, verts=tmp.verts)
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, **kw)

    def star(self, centre, radius, thick, color, points=5, inner=0.42, r=None, **kw):
        tmp = bmesh.new()
        top, bot = [], []
        n = points * 2
        for i in range(n):
            a = (i / n) * TAU + math.pi * 0.5
            rad = radius if i % 2 == 0 else radius * inner
            x, y = math.cos(a) * rad, math.sin(a) * rad
            top.append(tmp.verts.new((x, y, thick * 0.5)))
            bot.append(tmp.verts.new((x, y, -thick * 0.5)))
        ctop = tmp.verts.new((0, 0, thick * 0.5))
        cbot = tmp.verts.new((0, 0, -thick * 0.5))
        for i in range(n):
            j = (i + 1) % n
            tmp.faces.new((ctop, top[i], top[j]))
            tmp.faces.new((cbot, bot[j], bot[i]))
            tmp.faces.new((top[i], bot[i], bot[j], top[j]))
        m = Matrix.Translation(centre) @ (r if r is not None else Matrix())
        self.add(tmp, color, m, smooth=False, **kw)

    def build(self, parent=None, name=None):
        mesh = bpy.data.meshes.new(name or self.name)
        self.bm.to_mesh(mesh)
        self.bm.free()
        for m in ensure_materials():
            mesh.materials.append(m)
        obj = bpy.data.objects.new(name or self.name, mesh)
        bpy.context.scene.collection.objects.link(obj)
        for g in self.groups:
            obj.vertex_groups.new(name=g)
        if parent is not None:
            obj.parent = parent
            if parent.type == "ARMATURE":
                mod = obj.modifiers.new("Armature", "ARMATURE")
                mod.object = parent
        return obj


def armature(name, bones):
    data = bpy.data.armatures.new(name + "_rig")
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.mode_set(mode="EDIT")
    for bname, head, tail, parent in bones:
        eb = data.edit_bones.new(bname)
        eb.head, eb.tail = Vector(head), Vector(tail)
        eb.roll = 0.0
        if parent:
            eb.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for pb in obj.pose.bones:
        pb.rotation_mode = "XYZ"
    return obj


def action(rig, name, length, keys, loc=None, scale=None):
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for pb in rig.pose.bones:
        seq = keys.get(pb.name) or [(0, (0, 0, 0)), (length, (0, 0, 0))]
        for f, r in seq:
            pb.rotation_euler = r
            pb.keyframe_insert("rotation_euler", frame=f)
        lseq = (loc or {}).get(pb.name) or [(0, (0, 0, 0)), (length, (0, 0, 0))]
        for f, p in lseq:
            pb.location = p
            pb.keyframe_insert("location", frame=f)
        sseq = (scale or {}).get(pb.name) or [(0, (1, 1, 1)), (length, (1, 1, 1))]
        for f, s in sseq:
            pb.scale = s
            pb.keyframe_insert("scale", frame=f)
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
        pb.scale = (1, 1, 1)
    return act


def export(name, animations=False):
    out = out_dir()
    os.makedirs(out, exist_ok=True)
    kw = dict(
        filepath=os.path.join(out, name),
        export_format="GLB",
        export_yup=True,
        export_apply=not animations,
        export_animations=animations,
        export_skins=animations,
        export_morph=False,
    )
    if animations:
        kw.update(
            export_animation_mode="ACTIONS",
            export_force_sampling=True,
            export_frame_step=2,
            export_optimize_animation_size=True,
        )
    bpy.ops.export_scene.gltf(**kw)


# ---------------------------------------------------------------------------
# Rendering helpers for the 2.5D Scarlius pipeline
# ---------------------------------------------------------------------------

def project_root():
    return os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))


def assets_dir(*parts):
    path = os.path.join(project_root(), "assets", *parts)
    os.makedirs(path, exist_ok=True)
    return path


def look_at(obj, target):
    direction = Vector(target) - obj.location
    obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def setup_camera(location, target, ortho_scale=4.6):
    cam_data = bpy.data.cameras.new("Camera")
    cam = bpy.data.objects.new("Camera", cam_data)
    bpy.context.scene.collection.objects.link(cam)
    cam.location = Vector(location)
    cam_data.type = "ORTHO"
    cam_data.sensor_fit = "HORIZONTAL"
    cam_data.ortho_scale = ortho_scale
    look_at(cam, target)
    bpy.context.scene.camera = cam
    return cam


def add_area(name, location, energy, color, size=4.0, target=(0, 0, 1.2)):
    data = bpy.data.lights.new(name, type="AREA")
    data.energy = energy
    data.color = rgb(color)
    data.shape = "DISK"
    data.size = size
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    look_at(obj, target)
    return obj


def add_point(name, location, energy, color, radius=0.3):
    data = bpy.data.lights.new(name, type="POINT")
    data.energy = energy
    data.color = rgb(color)
    data.shadow_soft_size = radius
    obj = bpy.data.objects.new(name, data)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    return obj


def setup_world(color="#0c0716", strength=0.35):
    world = bpy.data.worlds.get("World") or bpy.data.worlds.new("World")
    bpy.context.scene.world = world
    world.use_nodes = True
    bg = world.node_tree.nodes.get("Background")
    if bg:
        bg.inputs["Color"].default_value = (*rgb(color), 1.0)
        bg.inputs["Strength"].default_value = strength


def setup_render(width, height, transparent=False, quality=90, samples=24):
    scene = bpy.context.scene
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x = width
    scene.render.resolution_y = height
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = transparent
    scene.render.image_settings.file_format = "WEBP"
    scene.render.image_settings.color_mode = "RGBA" if transparent else "RGB"
    scene.render.image_settings.color_depth = "8"
    scene.render.image_settings.quality = quality
    scene.render.fps = 12
    scene.view_settings.view_transform = "AgX"
    scene.view_settings.look = "AgX - Medium High Contrast"
    if hasattr(scene.eevee, "taa_render_samples"):
        scene.eevee.taa_render_samples = samples
    return scene


def render_still(path):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
    return path


def render_sequence(folder, prefix, frames):
    os.makedirs(folder, exist_ok=True)
    paths = []
    for i in range(frames):
        path = os.path.join(folder, f"{prefix}_{i}.webp")
        bpy.context.scene.frame_set(i + 1)
        render_still(path)
        paths.append(path)
    return paths


def make_emit_material(name, color, strength=3.0):
    mat = bpy.data.materials.get(name)
    if mat:
        return mat
    mat = bpy.data.materials.new(name=name)
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes.get("Principled BSDF")
    if bsdf:
        bsdf.inputs["Base Color"].default_value = (*rgb(color), 1.0)
        bsdf.inputs["Roughness"].default_value = 0.32
        bsdf.inputs["Emission Color"].default_value = (*rgb(color), 1.0)
        bsdf.inputs["Emission Strength"].default_value = strength
    return mat


def neon_text(name, body, location, size, color, strength=4.0, rot_x=math.pi / 2):
    curve = bpy.data.curves.new(name + "_curve", type="FONT")
    curve.body = body
    curve.align_x = "CENTER"
    curve.align_y = "CENTER"
    curve.size = size
    curve.extrude = 0.012
    curve.bevel_depth = 0.006
    obj = bpy.data.objects.new(name, curve)
    bpy.context.scene.collection.objects.link(obj)
    obj.location = location
    obj.rotation_euler = (rot_x, 0, 0)
    obj.data.materials.append(make_emit_material(name + "_mat", color, strength))
    return obj


def set_render_hidden(objs, hidden):
    for obj in objs:
        if obj:
            obj.hide_render = hidden


def set_viewport_hidden(objs, hidden):
    for obj in objs:
        if obj:
            obj.hide_set(hidden)
