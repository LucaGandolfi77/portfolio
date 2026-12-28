"""Modelling kit for the lagoon (headless Blender, no input files).

Game space: x right, y up, z forward, metres. Grew out of the Pocket Wild kit,
without its ink outlines: here surfaces are painted wood, shaded by baked occlusion.
Vertex colour alpha: 1 = painted surface, 0.5 = glows at night, 0.75 = moves with the wind.
"""
import math
import os
import bpy
import bmesh
from mathutils import Matrix, Vector, Euler, Quaternion

TAU = math.tau
LOW = {'on': False}  # while on, every shape is built with fewer sides: the light model for shadows and distance
INK = '#2b2440'


def V(p):
    return Vector((p[0], -p[2], p[1]))


def few(n, least):
    return min(n, max(least, round(n * .5))) if LOW['on'] else n


def rgb(h):
    h = h.lstrip('#')
    if len(h) == 3:
        h = ''.join(c * 2 for c in h)
    c = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    return tuple(x / 12.92 if x <= .04045 else ((x + .055) / 1.055) ** 2.4 for x in c)


def mix(a, b, t):
    return tuple(x + (y - x) * t for x, y in zip(a, b))


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = 30


def rot(r):
    """Game-space euler degrees (pitch x, yaw y, roll z) as a Blender rotation matrix."""
    x, y, z = (math.radians(a) for a in r)
    m = Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(x, 3, 'X') @ Matrix.Rotation(z, 3, 'Z')
    c = Matrix(((1, 0, 0), (0, 0, -1), (0, 1, 0)))
    return c @ m @ c.transposed()


class Ellip:
    def __init__(s, c, r, r3=(0, 0, 0)):
        s.c, s.r = Vector(c), Vector((r, r, r) if isinstance(r, (int, float)) else r)
        x, y, z = (math.radians(a) for a in r3)
        s.m = Matrix.Rotation(y, 3, 'Y') @ Matrix.Rotation(x, 3, 'X') @ Matrix.Rotation(z, 3, 'Z')
        s.inv = s.m.transposed()

    def dist(s, p):
        q = s.inv @ (p - s.c)
        k = math.sqrt((q.x / s.r.x) ** 2 + (q.y / s.r.y) ** 2 + (q.z / s.r.z) ** 2)
        return (k - 1) * min(s.r)

    def add(s, bm):
        t = bmesh.ops.create_icosphere(bm, subdivisions=3, radius=1)['verts']
        for v in t:
            q = s.m @ Vector((v.co.x * s.r.x, v.co.y * s.r.y, v.co.z * s.r.z)) + s.c
            v.co = V(q)


class Caps:
    def __init__(s, a, b, ra, rb=None):
        s.a, s.b, s.ra, s.rb = Vector(a), Vector(b), ra, ra if rb is None else rb

    def dist(s, p):
        d = s.b - s.a
        t = max(0, min(1, (p - s.a).dot(d) / max(d.length_squared, 1e-9)))
        return (p - s.a - d * t).length - (s.ra + (s.rb - s.ra) * t)

    def add(s, bm):
        n = 7
        for i in range(n):
            t = i / (n - 1)
            r = s.ra + (s.rb - s.ra) * t
            Ellip(s.a.lerp(s.b, t), r).add(bm)
        tube_into(bm, [s.a, s.b], [s.ra, s.rb], 14)


def frame(d, up=None):
    d = d.normalized()
    u = Vector(up) if up else (Vector((0, 1, 0)) if abs(d.y) < .95 else Vector((0, 0, 1)))
    a = u.cross(d).normalized()
    return a, d.cross(a).normalized()


def tube_into(bm, pts, radii, sides, caps=True, flat=1.0, up=None):
    pts = [Vector(p) for p in pts]
    rings = []
    for i, p in enumerate(pts):
        d = (pts[min(i + 1, len(pts) - 1)] - pts[max(i - 1, 0)])
        a, b = frame(d, up)
        rings.append([bm.verts.new(V(p + a * math.cos(TAU * k / sides) * radii[i] + b * math.sin(TAU * k / sides) * radii[i] * flat)) for k in range(sides)])
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(sides):
            bm.faces.new((r0[k], r0[(k + 1) % sides], r1[(k + 1) % sides], r1[k]))
    if caps:
        bm.faces.new(rings[0][::-1])
        bm.faces.new(rings[-1])
    return rings


class Model:
    def __init__(s, name, ink=0):
        s.name, s.ink = name, ink
        s.bones, s.blobs, s.parts, s.clips = {}, [], [], []
        s.voxel, s.tris, s.smooth, s.painter = .05, 1100, 5, None
        s.least = .05  # in the light model, parts smaller than this are left out

    # ---- skeleton
    def bone(s, name, at, parent='root'):
        s.bones[name] = (Vector(at), parent if name != 'root' else None)
        return name

    # ---- soft body
    def ball(s, c, r, col, bone, r3=(0, 0, 0)):
        s.blobs.append((Ellip(c, r, r3), rgb(col), bone))

    def caps(s, a, b, ra, rb, col, bone):
        s.blobs.append((Caps(a, b, ra, rb), rgb(col), bone))

    # ---- hard parts
    def part(s, bone, col, build, ink=None, flag=1.0, smooth=True, paint=None, bend=None):
        bm = bmesh.new()
        build(bm)
        bm.normal_update()
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        s.parts.append((bm, bone, rgb(col), s.ink if ink is None else ink, flag, smooth, paint, bend))

    def egg(s, bone, c, r, col, r3=(0, 0, 0), seg=12, rings=8, **k):
        r = (r, r, r) if isinstance(r, (int, float)) else r
        seg, rings = few(seg, 5), few(rings, 3)
        e = Ellip(c, r, r3)

        def b(bm):
            for v in bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=1)['verts']:
                q = e.m @ Vector((v.co.x * r[0], v.co.z * r[1], -v.co.y * r[2])) + e.c
                v.co = V(q)
        s.part(bone, col, b, **k)

    def tube(s, bone, pts, radii, col, sides=8, flat=1.0, up=None, **k):
        if isinstance(radii, (int, float)):
            radii = [radii] * len(pts)
        sides = few(sides, 3 if max(radii) < .06 else 5)
        s.part(bone, col, lambda bm: tube_into(bm, pts, radii, sides, flat=flat, up=up), **k)

    def box(s, bone, c, size, col, r3=(0, 0, 0), bevel=.02, taper=1.0, **k):
        e = Ellip(c, 1, r3)
        if LOW['on'] or min(size) < getattr(s, 'thin', 0):  # too small for its bevel to be seen
            bevel = 0

        def b(bm):
            vs = bmesh.ops.create_cube(bm, size=1)['verts']
            if bevel:
                for v in vs:
                    v.co = Vector((v.co.x * size[0], v.co.y * size[2], v.co.z * size[1]))
                bmesh.ops.bevel(bm, geom=bm.edges[:], offset=bevel, segments=1, affect='EDGES', profile=.5)
                for v in bm.verts:
                    v.co = Vector((v.co.x / size[0], v.co.y / size[2], v.co.z / size[1]))
            for v in bm.verts:
                t = 1 + (taper - 1) * (v.co.z + .5)
                q = e.m @ Vector((v.co.x * size[0] * t, v.co.z * size[1], -v.co.y * size[2] * t)) + e.c
                v.co = V(q)
        k.setdefault('smooth', False)
        s.part(bone, col, b, **k)

    def lathe(s, bone, c, prof, col, r3=(0, 0, 0), sides=14, **k):
        """prof: (radius, height) pairs, revolved around local y."""
        sides = few(sides, 6)
        e = Ellip(c, 1, r3)

        def b(bm):
            rings = []
            for r, h in prof:
                rings.append([bm.verts.new(V(e.m @ Vector((math.cos(TAU * i / sides) * r, h, math.sin(TAU * i / sides) * r)) + e.c)) for i in range(sides)] if r > 1e-4
                             else [bm.verts.new(V(e.m @ Vector((0, h, 0)) + e.c))])
            for a, d in zip(rings, rings[1:]):
                for i in range(sides):
                    j = (i + 1) % sides
                    f = [a[i % len(a)], a[j % len(a)], d[j % len(d)], d[i % len(d)]]
                    f = list(dict.fromkeys(f))
                    if len(f) > 2:
                        bm.faces.new(f)
            for r in (rings[0], rings[-1]):
                if len(r) > 1 and k.get('cap', True):
                    bm.faces.new(r)
        k2 = {a: b_ for a, b_ in k.items() if a != 'cap'}
        s.part(bone, col, b, **k2)

    def plate(s, bone, outline, thick, col, at=(0, 0, 0), r3=(0, 0, 0), **k):
        """Extruded 2D outline (x, y) in the local xy plane."""
        e = Ellip(at, 1, r3)

        def b(bm):
            fr = [bm.verts.new(V(e.m @ Vector((x, y, thick / 2)) + e.c)) for x, y in outline]
            bk = [bm.verts.new(V(e.m @ Vector((x, y, -thick / 2)) + e.c)) for x, y in outline]
            bm.faces.new(fr)
            bm.faces.new(bk[::-1])
            n = len(fr)
            for i in range(n):
                j = (i + 1) % n
                bm.faces.new((fr[j], fr[i], bk[i], bk[j]))
            bmesh.ops.triangulate(bm, faces=[f for f in bm.faces if len(f.verts) > 4])
        k.setdefault('smooth', False)
        s.part(bone, col, b, **k)

    # ---- animation
    def clip(s, name, dur, fn, loop=True):
        s.clips.append((name, dur, fn, loop))

    # ---- output
    def soft_mesh(s):
        bm = bmesh.new()
        for sh, _, _ in s.blobs:
            sh.add(bm)
        me = bpy.data.meshes.new('soft')
        bm.to_mesh(me)
        ob = bpy.data.objects.new('soft', me)
        bpy.context.collection.objects.link(ob)
        r = ob.modifiers.new('r', 'REMESH')
        r.mode, r.voxel_size, r.use_smooth_shade = 'VOXEL', s.voxel, True
        sm = ob.modifiers.new('s', 'SMOOTH')
        sm.factor, sm.iterations = .5, s.smooth
        dg = bpy.context.evaluated_depsgraph_get()
        n = len(ob.evaluated_get(dg).data.loop_triangles) or sum(len(p.vertices) - 2 for p in ob.evaluated_get(dg).data.polygons)
        d = ob.modifiers.new('d', 'DECIMATE')
        d.ratio = min(1, s.tris / max(n, 1))
        d.use_symmetry, d.symmetry_axis = True, 'X'
        dg.update()
        out = bpy.data.meshes.new_from_object(ob.evaluated_get(bpy.context.evaluated_depsgraph_get()))
        bpy.data.objects.remove(ob)
        return out

    def build(s, rigged=True):
        bm = bmesh.new()
        dl = bm.verts.layers.deform.verify()
        cl = bm.loops.layers.float_color.new('Color')
        names = list(s.bones) or ['root']
        idx = {n: i for i, n in enumerate(names)}
        ink = rgb(INK)

        def absorb(src, colf, wf, flag, thick, smooth):
            base = {}
            src.normal_update()
            for v in src.verts:
                nv = bm.verts.new(v.co)
                base[v] = nv
                for b, w in wf(v):
                    nv[dl][idx[b]] = w
            for f in src.faces:
                nf = bm.faces.new([base[v] for v in f.verts])
                nf.smooth = smooth
                for l in nf.loops:
                    pass
                for l, sl in zip(nf.loops, f.loops):
                    l[cl] = (*colf(sl.vert, f), flag)
            if thick:
                hull = {}
                for v in src.verts:
                    nv = bm.verts.new(v.co + v.normal * thick)
                    hull[v] = nv
                    for b, w in wf(v):
                        nv[dl][idx[b]] = w
                for f in src.faces:
                    nf = bm.faces.new([hull[v] for v in reversed(f.verts)])
                    nf.smooth = True
                    for l in nf.loops:
                        l[cl] = (*ink, 0)

        def game(co):
            return Vector((co.x, co.z, -co.y))

        if s.blobs:
            me = s.soft_mesh()
            sb = bmesh.new()
            sb.from_mesh(me)
            bpy.data.meshes.remove(me)
            info = {}
            for v in sb.verts:
                p = game(v.co)
                ds = [(sh.dist(p), c, b) for sh, c, b in s.blobs]
                m = min(d[0] for d in ds)
                cs = [(math.exp(-(d - m) / (s.voxel * .45)), c) for d, c, _ in ds]
                t = sum(w for w, _ in cs)
                col = tuple(sum(w * c[i] for w, c in cs) / t for i in range(3))
                if s.painter:
                    col = s.painter(p, game(v.normal), col)
                wb = {}
                for d, _, b in ds:
                    wb[b] = wb.get(b, 0) + math.exp(-(d - m) / (s.voxel * 1.3))
                top = sorted(wb.items(), key=lambda x: -x[1])[:4]
                t = sum(w for _, w in top)
                info[v] = (col, [(b, w / t) for b, w in top if w / t > .02])
            absorb(sb, lambda v, f: info[v][0], lambda v: info[v][1], 1, s.ink, True)
            sb.free()
        for pb, bone, col, ink_t, flag, smooth, paint, bend in s.parts:
            if LOW['on'] and len(s.parts) > 3:  # too small to be seen from far away
                cs = [v.co for v in pb.verts]
                if cs and sum((max(c[i] for c in cs) - min(c[i] for c in cs)) ** 2 for i in range(3)) ** .5 < s.least:
                    pb.free()
                    continue
            cf = (lambda v, f, c=col, pf=paint: pf(game(v.co), game(f.normal), c)) if paint else (lambda v, f, c=col: c)
            if getattr(paint, 'by_face', False):  # one flat colour per face: straw, tiles, leaves
                cf = lambda v, f, c=col, pf=paint: pf(game(f.calc_center_median()), game(f.normal), c)  # noqa: E731
            wf = (lambda v, bf=bend: bf(game(v.co))) if bend else (lambda v, b=bone: [(b, 1)])
            absorb(pb, cf, wf, flag, ink_t, smooth)
            pb.free()
        bmesh.ops.triangulate(bm, faces=bm.faces[:])
        me = bpy.data.meshes.new(s.name)
        bm.to_mesh(me)
        bm.free()
        me.color_attributes.active_color_index = 0
        me.color_attributes.render_color_index = 0
        mat = bpy.data.materials.get('paint') or bpy.data.materials.new('paint')
        mat.use_backface_culling = True
        me.materials.append(mat)
        ob = bpy.data.objects.new(s.name, me)
        bpy.context.collection.objects.link(ob)
        s.ob, s.arm = ob, None
        if rigged and s.bones:
            for n in names:
                ob.vertex_groups.new(name=n)
            ad = bpy.data.armatures.new('rig')
            ao = bpy.data.objects.new('rig_' + s.name, ad)
            bpy.context.collection.objects.link(ao)
            bpy.context.view_layer.objects.active = ao
            bpy.ops.object.mode_set(mode='EDIT')
            for n, (at, par) in s.bones.items():
                eb = ad.edit_bones.new(n)
                eb.head = V(at)
                eb.tail = V(at + Vector((0, .1, 0)))
                eb.roll = 0
            for n, (at, par) in s.bones.items():
                if par:
                    ad.edit_bones[n].parent = ad.edit_bones[par]
            bpy.ops.object.mode_set(mode='OBJECT')
            ob.parent = ao
            m = ob.modifiers.new('rig', 'ARMATURE')
            m.object = ao
            s.arm = ao
            s.bake()
        return ob

    def pose(s, fn, t):
        """Applies fn(t) -> {bone: dict(r=, p=, s=)}; returns nothing."""
        P = fn(t)
        for n, pb in s.arm.pose.bones.items():
            q = P.get(n, {})
            rest = pb.bone.matrix_local.to_3x3()
            r = rot(q.get('r', (0, 0, 0)))
            pb.rotation_mode = 'QUATERNION'
            pb.rotation_quaternion = (rest.transposed() @ r @ rest).to_quaternion()
            pb.location = rest.transposed() @ V(q.get('p', (0, 0, 0)))
            sc = q.get('s', 1)
            sc = (sc, sc, sc) if isinstance(sc, (int, float)) else sc
            # rest bone: local y is up, local x is game x, local z is game -z or z
            pb.scale = (sc[0], sc[1], sc[2])

    def bake(s):
        s.arm.animation_data_create()
        for name, dur, fn, loop in s.clips:
            act = bpy.data.actions.new(name)
            act.use_fake_user = True
            s.arm.animation_data.action = act
            n = max(2, round(dur * 30))
            step = 2 if n > 8 else 1
            fr = list(range(0, n, step)) + [n]
            last = {}
            for f in fr:
                s.pose(fn, (f / n) % 1 if loop else f / n)
                for pb in s.arm.pose.bones:
                    q = pb.rotation_quaternion
                    if pb.name in last and last[pb.name].dot(q) < 0:
                        pb.rotation_quaternion = -q
                    last[pb.name] = pb.rotation_quaternion.copy()
                    for path in ('rotation_quaternion', 'location', 'scale'):
                        pb.keyframe_insert(path, frame=f)
        s.pose(lambda t: {}, 0)

    def export(s, path):
        os.makedirs(os.path.dirname(path), exist_ok=True)
        for o in bpy.context.scene.objects:
            o.select_set(o in (s.ob, s.arm))
        bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_animations=bool(s.clips),
                                  export_animation_mode='ACTIONS', export_force_sampling=True, export_frame_step=1,
                                  export_vertex_color='ACTIVE', export_all_vertex_colors=False, export_materials='EXPORT',
                                  export_yup=True, export_skins=bool(s.arm), export_def_bones=False, export_texcoords=False)

    def report(s):
        me = s.ob.data
        d = [V_ for V_ in (s.ob.bound_box[0], s.ob.bound_box[6])]
        return f'{s.name}: {len(me.polygons)} tris, {len(s.bones)} bones, {len(s.clips)} clips, h {d[1][2]:.2f} l {d[1][1] - d[0][1]:.2f} w {d[1][0] - d[0][0]:.2f}'


def occlude(ob, reach=.6, rays=28, strength=.62, ground=True, floor=.0):
    """Multiplies the vertex colours by ambient occlusion (ray casts on the mesh itself)."""
    from mathutils.bvhtree import BVHTree
    me = ob.data
    vs = [v.co.copy() for v in me.vertices]
    tree = BVHTree.FromPolygons(vs, [tuple(p.vertices) for p in me.polygons])
    dirs = []
    for i in range(rays):
        y = 1 - 2 * (i + .5) / rays
        r = math.sqrt(1 - y * y)
        a = i * 2.39996
        dirs.append(Vector((math.cos(a) * r, math.sin(a) * r, y)))
    cl = me.color_attributes[0]
    memo = {}
    for p in me.polygons:
        for li in p.loop_indices:
            vi = me.loops[li].vertex_index
            nrm = me.vertices[vi].normal if p.use_smooth else p.normal
            k = (vi, round(nrm.x, 1), round(nrm.y, 1), round(nrm.z, 1))
            if k not in memo:
                o = vs[vi] + nrm * .012
                hit = tot = 0
                for d in dirs:
                    c = d.dot(nrm)
                    if c < .12:
                        continue
                    tot += c
                    h = tree.ray_cast(o, d, reach)
                    if h[0] is not None:
                        hit += c * (1 - h[3] / reach)
                    elif ground and d.z < 0 and o.z > floor and (o.z - floor) / -d.z < reach:
                        hit += c * (1 - (o.z - floor) / -d.z / reach) * .7
                memo[k] = 1 - strength * hit / max(tot, 1e-6)
            c = cl.data[li].color
            if abs(c[3] - .5) < .1:
                continue
            m = memo[k]
            cl.data[li].color = (c[0] * m, c[1] * m * (.985 + .015 * m), c[2] * (m * .94 + .06 * m * m), c[3])


# ------------------------------------------------------------------ preview renders

def stage(res=(480, 480), color=(.93, .9, .84)):
    sc = bpy.context.scene
    sc.render.engine = 'BLENDER_WORKBENCH'
    sh = sc.display.shading
    sh.light, sh.color_type, sh.show_backface_culling = 'STUDIO', 'VERTEX', True
    sh.show_cavity = False
    sh.show_specular_highlight = False
    sc.display.render_aa = '8'
    sc.view_settings.view_transform = 'Standard'
    w = sc.world or bpy.data.worlds.new('w')
    sc.world = w
    w.color = color
    sh.background_type = 'WORLD'
    sc.render.resolution_x, sc.render.resolution_y = res
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    bpy.context.collection.objects.link(cam)
    cam.data.type = 'ORTHO'
    sc.camera = cam
    return cam


def shoot(cam, path, target, size, yaw=35, pitch=12):
    a, b = math.radians(yaw), math.radians(pitch)
    d = Vector((math.sin(a) * math.cos(b), math.sin(b), math.cos(a) * math.cos(b)))
    cam.location = V(Vector(target) + d * 30)
    cam.rotation_euler = (V(target) - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam.data.ortho_scale = size
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
