"""Shared geometry, text and scene helpers for OTTAGONO Moka (Blender 5.x)."""
import bpy
import bmesh
import math
from mathutils import Vector, Matrix

# ----------------------------------------------------------------------------
# Collections / objects
# ----------------------------------------------------------------------------

def ensure_collection(name, parent=None):
    coll = bpy.data.collections.get(name)
    if coll is None:
        coll = bpy.data.collections.new(name)
        (parent or bpy.context.scene.collection).children.link(coll)
    return coll


def link_object(obj, coll, parent=None):
    coll.objects.link(obj)
    if parent is not None:
        obj.parent = parent
    return obj


def empty(name, coll, loc=(0, 0, 0), parent=None, size=0.02, display_type='PLAIN_AXES'):
    e = bpy.data.objects.new(name, None)
    e.empty_display_type = display_type
    e.empty_display_size = size
    e.location = loc
    coll.objects.link(e)
    if parent is not None:
        e.parent = parent
    return e


def _finish_mesh(mesh, smooth=True, sharp_angle=None):
    mesh.update()
    if smooth:
        mesh.polygons.foreach_set("use_smooth", [True] * len(mesh.polygons))
        if sharp_angle is not None:
            try:
                mesh.set_sharp_from_angle(angle=math.radians(sharp_angle))
            except Exception:
                pass
    mesh.update()


def mesh_object(name, verts, faces, coll, mat=None, parent=None, smooth=True,
                sharp_angle=None, recalc=True):
    mesh = bpy.data.meshes.new(name + "_mesh")
    mesh.from_pydata([tuple(v) for v in verts], [], [tuple(f) for f in faces])
    if recalc:
        bm = bmesh.new()
        bm.from_mesh(mesh)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        bm.to_mesh(mesh)
        bm.free()
    _finish_mesh(mesh, smooth=smooth, sharp_angle=sharp_angle)
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    if mat is not None:
        mesh.materials.append(mat)
    if parent is not None:
        obj.parent = parent
    return obj


def add_bevel(obj, width=0.0005, segments=2, angle=35.0, harden=True, weighted=True):
    m = obj.modifiers.new("Bevel", 'BEVEL')
    m.width = width
    m.segments = segments
    m.limit_method = 'ANGLE'
    m.angle_limit = math.radians(angle)
    m.harden_normals = harden
    if weighted:
        wn = obj.modifiers.new("WeightedNormal", 'WEIGHTED_NORMAL')
        wn.keep_sharp = True
        wn.weight = 50
    return m


def add_subsurf(obj, levels=1):
    m = obj.modifiers.new("Subdivision", 'SUBSURF')
    m.levels = levels
    m.render_levels = levels
    return m


# ----------------------------------------------------------------------------
# Primitives
# ----------------------------------------------------------------------------

def superellipse_pts(a, b, n=4.0, count=96, z=0.0, cx=0.0, cy=0.0, rot=0.0):
    pts = []
    cr, sr = math.cos(rot), math.sin(rot)
    for i in range(count):
        t = 2.0 * math.pi * i / count
        c, s = math.cos(t), math.sin(t)
        x = a * math.copysign(abs(c) ** (2.0 / n), c)
        y = b * math.copysign(abs(s) ** (2.0 / n), s)
        xr = x * cr - y * sr
        yr = x * sr + y * cr
        pts.append((cx + xr, cy + yr, z))
    return pts


def loft_rings(name, rings, coll, mat=None, parent=None, cap_bottom=True,
               cap_top=True, smooth=True, sharp_angle=None, recalc=True):
    R, N = len(rings), len(rings[0])
    verts = []
    for ring in rings:
        verts.extend(ring)
    faces = []
    for r in range(R - 1):
        for i in range(N):
            a = r * N + i
            b = r * N + (i + 1) % N
            c = (r + 1) * N + (i + 1) % N
            d = (r + 1) * N + i
            faces.append((a, b, c, d))
    if cap_bottom:
        faces.append(tuple(reversed(range(N))))
    if cap_top:
        faces.append(tuple((R - 1) * N + i for i in range(N)))
    return mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                       smooth=smooth, sharp_angle=sharp_angle, recalc=recalc)


def superellipse_loft(name, sections, coll, mat=None, parent=None, count=96,
                      cap_bottom=True, cap_top=True, smooth=True,
                      sharp_angle=None):
    """sections: list of (z, a, b, n, cx, cy)."""
    rings = []
    for (z, a, b, n, cx, cy) in sections:
        rings.append(superellipse_pts(a, b, n=n, count=count, z=z, cx=cx, cy=cy))
    return loft_rings(name, rings, coll, mat=mat, parent=parent,
                      cap_bottom=cap_bottom, cap_top=cap_top, smooth=smooth,
                      sharp_angle=sharp_angle)


def box(name, size, loc, coll, mat=None, parent=None, bevel=0.0, segments=3,
        rot=(0, 0, 0), smooth=True):
    sx, sy, sz = size
    hx, hy, hz = sx / 2.0, sy / 2.0, sz / 2.0
    verts = [(-hx, -hy, -hz), (hx, -hy, -hz), (hx, hy, -hz), (-hx, hy, -hz),
             (-hx, -hy, hz), (hx, -hy, hz), (hx, hy, hz), (-hx, hy, hz)]
    faces = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5),
             (2, 3, 7, 6), (3, 0, 4, 7)]
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=smooth, recalc=True)
    obj.location = loc
    obj.rotation_euler = rot
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=segments)
    return obj


def rounded_box(name, size, loc, coll, mat=None, parent=None, bevel=0.002,
                segments=4, rot=(0, 0, 0)):
    return box(name, size, loc, coll, mat=mat, parent=parent, bevel=bevel,
               segments=segments, rot=rot)


def lathe(name, profile, segs, axis, coll, mat=None, parent=None, loc=(0, 0, 0),
          closed_profile=False, cap_start=False, cap_end=False, smooth=True,
          sharp_angle=35.0, rot=(0, 0, 0), recalc=True):
    """Revolve profile [(radius, t), ...] around Z, Y or X. Axis coordinate t.
    If closed_profile is True the profile is treated as a closed loop (ring).
    Otherwise open ends can be capped with triangle fans.
    """
    def map_pt(r, t, ang):
        c, s = math.cos(ang) * r, math.sin(ang) * r
        if axis == 'Z':
            return (c, s, t)
        if axis == 'Y':
            return (c, t, s)
        return (t, c, s)

    n = len(profile)
    verts = []
    for (r, t) in profile:
        for i in range(segs):
            ang = 2.0 * math.pi * i / segs
            verts.append(map_pt(r, t, ang))
    faces = []
    rng = n if closed_profile else n - 1
    for k in range(rng):
        k2 = (k + 1) % n
        for i in range(segs):
            a = k * segs + i
            b = k * segs + (i + 1) % segs
            c = k2 * segs + (i + 1) % segs
            d = k2 * segs + i
            faces.append((a, b, c, d))
    if not closed_profile:
        if cap_start:
            r, t = profile[0]
            if r > 1e-9:
                ci = len(verts)
                verts.append((0, 0, t) if axis == 'Z' else ((0, t, 0) if axis == 'Y' else (t, 0, 0)))
                for i in range(segs):
                    faces.append((ci, (i + 1) % segs, i))
        if cap_end:
            r, t = profile[-1]
            if r > 1e-9:
                ci = len(verts)
                verts.append((0, 0, t) if axis == 'Z' else ((0, t, 0) if axis == 'Y' else (t, 0, 0)))
                base = (n - 1) * segs
                for i in range(segs):
                    faces.append((ci, base + i, base + (i + 1) % segs))
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=smooth, sharp_angle=sharp_angle, recalc=recalc)
    obj.location = loc
    obj.rotation_euler = rot
    return obj


def cylinder(name, radius, depth, loc, axis, coll, mat=None, parent=None,
             segs=48, bevel=0.0, segments=2, rot=(0, 0, 0), chamfer=0.0):
    if chamfer > 0.0:
        c = min(chamfer, radius * 0.5, depth * 0.45)
        prof = [(radius - c, -depth / 2), (radius, -depth / 2 + c),
                (radius, depth / 2 - c), (radius - c, depth / 2)]
        obj = lathe(name, prof, segs, axis, coll, mat=mat, parent=parent,
                    loc=loc, cap_start=True, cap_end=True, sharp_angle=40,
                    rot=rot)
    else:
        prof = [(radius, -depth / 2), (radius, depth / 2)]
        obj = lathe(name, prof, segs, axis, coll, mat=mat, parent=parent,
                    loc=loc, cap_start=True, cap_end=True, sharp_angle=40,
                    rot=rot)
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=segments)
    return obj


def torus(name, major, minor, loc, coll, mat=None, parent=None,
          major_segments=48, minor_segments=12, rot=(0, 0, 0)):
    verts, faces = [], []
    for i in range(major_segments):
        a = 2.0 * math.pi * i / major_segments
        for j in range(minor_segments):
            b = 2.0 * math.pi * j / minor_segments
            r = major + minor * math.cos(b)
            verts.append((r * math.cos(a), r * math.sin(a), minor * math.sin(b)))
    for i in range(major_segments):
        for j in range(minor_segments):
            a = i * minor_segments + j
            b = ((i + 1) % major_segments) * minor_segments + j
            c = ((i + 1) % major_segments) * minor_segments + (j + 1) % minor_segments
            d = i * minor_segments + (j + 1) % minor_segments
            faces.append((a, b, c, d))
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=True, recalc=True)
    obj.location = loc
    obj.rotation_euler = rot
    return obj


def knurled_ring(name, radius, depth, width, n_around, n_axial, pattern, axis,
                 loc, coll, mat=None, parent=None, inner_radius=None,
                 per_cycle=6, close_ends=False, cap=False, smooth=True,
                 sharp_angle=32.0, rot=(0, 0, 0)):
    """Measured knurled/ribbed cylinder around axis (Y or Z).
    radius: mean radius; depth: modulation amplitude (outer = radius+depth).
    pattern: 'diamond' (cos*cos pyramid lattice), 'straight' (axial ribs).
    """
    na = max(8, int(n_around * per_cycle))
    nz = 1 if pattern == 'straight' else min(18, max(2, int(n_axial * per_cycle)))

    def radial(theta_frac, u):
        if pattern == 'diamond':
            return radius + depth * math.cos(2.0 * math.pi * n_around * theta_frac) * math.cos(2.0 * math.pi * n_axial * u)
        return radius + depth * math.cos(2.0 * math.pi * n_around * theta_frac)

    verts = []
    for j in range(nz + 1):
        u = j / nz
        t = (u - 0.5) * width
        for i in range(na):
            th = i / na
            ang = 2.0 * math.pi * th
            r = radial(th, u)
            c, s = r * math.cos(ang), r * math.sin(ang)
            if axis == 'Z':
                verts.append((c, s, t))
            elif axis == 'Y':
                verts.append((c, t, s))
            else:
                verts.append((t, c, s))
    faces = []
    for j in range(nz):
        for i in range(na):
            a = j * na + i
            b = j * na + (i + 1) % na
            c = (j + 1) * na + (i + 1) % na
            d = (j + 1) * na + i
            faces.append((a, b, c, d))

    if close_ends:
        r_in = inner_radius if inner_radius is not None else radius * 0.8
        for row, sgn in ((0, -1), (nz, 1)):
            base = row * na
            ring_in_start = len(verts)
            t_in = (row / nz - 0.5) * width
            for i in range(na):
                ang = 2.0 * math.pi * i / na
                c, s = r_in * math.cos(ang), r_in * math.sin(ang)
                if axis == 'Z':
                    verts.append((c, s, t_in))
                elif axis == 'Y':
                    verts.append((c, t_in, s))
                else:
                    verts.append((t_in, c, s))
            for i in range(na):
                a = base + i
                b = base + (i + 1) % na
                c = ring_in_start + (i + 1) % na
                d = ring_in_start + i
                faces.append((a, d, c, b) if sgn < 0 else (a, b, c, d))

    if cap:
        for row, sgn in ((0, -1), (nz, 1)):
            base = row * na
            t_in = (row / nz - 0.5) * width
            cidx = len(verts)
            if axis == 'Z':
                verts.append((0, 0, t_in))
            elif axis == 'Y':
                verts.append((0, t_in, 0))
            else:
                verts.append((t_in, 0, 0))
            for i in range(na):
                a = base + i
                b = base + (i + 1) % na
                faces.append((cidx, b, a) if sgn < 0 else (cidx, a, b))

    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=smooth, sharp_angle=sharp_angle, recalc=True)
    obj.location = loc
    obj.rotation_euler = rot
    return obj


def spherical_cap_y(name, radius, sag, y_edge, coll, mat=None, parent=None,
                    loc=(0, 0, 0), angle_deg=360.0, segs=72, rings=14,
                    rot=(0, 0, 0)):
    """Lens-like cap curved towards -Y. Local axis through (x=0, z=0)."""
    verts = []
    full = abs(angle_deg - 360.0) < 1e-6
    nseg = segs if full else segs + 1
    # apex
    y_apex = y_edge - sag
    verts.append((0.0, y_apex, 0.0))
    for j in range(1, rings + 1):
        f = j / rings
        r = radius * f
        y = y_edge - sag * (1.0 - f * f)
        for i in range(nseg):
            ang = math.radians(angle_deg) * (i / segs) + math.radians(90.0 - angle_deg / 2.0)
            verts.append((r * math.cos(ang), y, r * math.sin(ang)))
    faces = []
    # center fan to ring 1 (index start 1)
    for i in range(segs):
        a = 1 + i
        b = 1 + (i + 1) % nseg
        faces.append((0, b, a))
    for j in range(rings - 1):
        r0 = 1 + j * nseg
        r1 = 1 + (j + 1) * nseg
        for i in range(segs):
            a = r0 + i
            b = r0 + (i + 1) % nseg
            c = r1 + (i + 1) % nseg
            d = r1 + i
            faces.append((a, b, c, d))
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=True, recalc=True)
    obj.location = loc
    obj.rotation_euler = rot
    return obj


# ----------------------------------------------------------------------------
# Text
# ----------------------------------------------------------------------------

_FONTS = {}
FONT_REGULAR = "/usr/share/fonts/truetype/liberation/LiberationSans-Regular.ttf"
FONT_BOLD = "/usr/share/fonts/truetype/liberation/LiberationSans-Bold.ttf"
FONT_NARROW = "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf"
FONT_MONO = "/usr/share/fonts/truetype/dejavu/DejaVuSansMono.ttf"


def _font(path):
    if not path:
        return None
    if path not in _FONTS:
        try:
            _FONTS[path] = bpy.data.fonts.load(path)
        except Exception:
            _FONTS[path] = None
    return _FONTS[path]


def add_text(name, text, size, loc, mat, coll, parent=None, rot=(0, 0, 0),
             font=FONT_REGULAR, align_x='CENTER', align_y='CENTER',
             max_width=None, scale_x=1.0, extrude=0.00002, spacing=1.0,
             basis=None, display=None):
    curve = bpy.data.curves.new(name + "_txt", 'FONT')
    curve.body = text
    curve.size = size
    f = _font(font)
    if f is not None:
        curve.font = f
    curve.align_x = align_x
    curve.align_y = align_y
    curve.extrude = extrude
    curve.fill_mode = 'FRONT'
    curve.resolution_u = 3
    curve.space_character = spacing
    curve.space_line = 1.0
    if display is not None:
        curve.display_size = display
    obj = bpy.data.objects.new(name, curve)
    coll.objects.link(obj)
    curve.materials.append(mat)
    obj.location = loc
    if basis is not None:
        x = Vector(basis[0]).normalized()
        y = Vector(basis[1]).normalized()
        z = x.cross(y).normalized()
        y = z.cross(x).normalized()
        M = Matrix(((x.x, y.x, z.x), (x.y, y.y, z.y), (x.z, y.z, z.z)))
        obj.rotation_euler = M.to_euler()
    else:
        obj.rotation_euler = rot
    obj.scale = (scale_x, 1.0, 1.0)
    if parent is not None:
        obj.parent = parent
    if max_width is not None:
        # uniform-fit by scaling the object after estimating width via bounding box
        bpy.context.view_layer.update()
        w = obj.dimensions.x
        if w > 1e-9:
            fscale = max_width / w
            obj.scale = (scale_x * fscale, fscale, fscale)
    return obj


# Rough per-character widths (em fraction) used by arc text
def _char_width_em(ch):
    if ch == ' ':
        return 0.30
    if ch in "ilI1.,:;|'!":
        return 0.28
    if ch in "mwMW":
        return 0.86
    if ch in "fjrt()-":
        return 0.36
    if ch.isdigit():
        return 0.56
    if ch.isupper():
        return 0.68
    return 0.54


def add_arc_text(prefix, text, radius, size, y, mat, coll, parent=None,
                 font=FONT_BOLD, arc='top', center_deg=0.0, letter_spacing=0.14,
                 rot_offset_deg=0.0, flip=False):
    """Place individual upright characters along a circle in the XZ plane
    around the lens axis (local origin x=z=0). Arc top or bottom. Faces -Y."""
    widths = [max(0.3, _char_width_em(ch)) * size for ch in text]
    gap = letter_spacing * size
    total = sum(widths) + gap * max(0, len(text) - 1)
    total_ang = total / radius
    c0 = math.radians(center_deg)
    objs = []
    # start from the left end of the arc
    if arc == 'top':
        # moving left -> right means increasing phi (clockwise as seen from front)
        ang = c0 - total_ang / 2.0
        for i, ch in enumerate(text):
            w = widths[i]
            phi = ang + (w / 2.0) / radius
            ang += w / radius + gap / radius
            if ch != ' ':
                x = radius * math.sin(phi)
                z = radius * math.cos(phi)
                o = add_text(f"{prefix}_{i:02d}", ch, size, (x, y, z), mat, coll,
                             parent=parent, rot=(math.radians(90), phi, 0),
                             font=font, align_x='CENTER', align_y='CENTER',
                             extrude=0.000012)
                objs.append(o)
    else:
        # bottom arc: delta from bottom centre, increasing to the right
        ang = c0 - total_ang / 2.0
        for i, ch in enumerate(text):
            w = widths[i]
            delta = ang + (w / 2.0) / radius
            ang += w / radius + gap / radius
            if ch != ' ':
                x = radius * math.sin(delta)
                z = -radius * math.cos(delta)
                o = add_text(f"{prefix}_{i:02d}", ch, size, (x, y, z), mat, coll,
                             parent=parent, rot=(math.radians(90), -delta, 0),
                             font=font, align_x='CENTER', align_y='CENTER',
                             extrude=0.000012)
                objs.append(o)
    return objs


def spherical_cap_z(name, radius, sag, z_edge, coll, mat=None, parent=None,
                    loc=(0, 0, 0), segs=72, rings=14, rot=(0, 0, 0)):
    """Domed watch crystal curving towards +Z (or -Z if sag negative)."""
    nseg = segs
    verts = [(0.0, 0.0, z_edge + sag)]
    for j in range(1, rings + 1):
        f = j / rings
        r = radius * f
        z = z_edge + sag * (1.0 - f * f)
        for i in range(nseg):
            ang = 2.0 * math.pi * i / nseg
            verts.append((r * math.cos(ang), r * math.sin(ang), z))
    faces = []
    for i in range(segs):
        a = 1 + i
        b = 1 + (i + 1) % nseg
        faces.append((0, a, b))
    for j in range(rings - 1):
        r0 = 1 + j * nseg
        r1 = 1 + (j + 1) * nseg
        for i in range(segs):
            a = r0 + i
            b = r0 + (i + 1) % nseg
            c = r1 + (i + 1) % nseg
            d = r1 + i
            faces.append((a, b, c, d))
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=True, recalc=False)
    obj.location = loc
    obj.rotation_euler = rot
    return obj


def prism_polygon(name, pts2d, z0, z1, coll, mat=None, parent=None,
                  loc=(0, 0, 0), rot=(0, 0, 0), smooth=True, sharp_angle=38.0,
                  bevel=0.0, segments=2):
    """Extrude a 2D polygon (CCW) in the XY plane from z0 to z1."""
    n = len(pts2d)
    verts = [(x, y, z0) for (x, y) in pts2d] + [(x, y, z1) for (x, y) in pts2d]
    faces = [tuple(reversed(range(n))), tuple(range(n, 2 * n))]
    for i in range(n):
        a = i
        b = (i + 1) % n
        c = n + (i + 1) % n
        d = n + i
        faces.append((a, b, c, d))
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=smooth, sharp_angle=sharp_angle, recalc=True)
    obj.location = loc
    obj.rotation_euler = rot
    if bevel > 0.0:
        add_bevel(obj, width=bevel, segments=segments)
    return obj


def revolve_solid(name, profile, segs, coll, mat=None, parent=None, loc=(0, 0, 0),
                  rot=(0, 0, 0), smooth=True, sharp_angle=42.0):
    """Solid of revolution around Z from a profile [(r, z), ...] where r may be 0
    at the first/last point (centre cap). Profile is traversed continuously."""
    verts = []
    rings = []
    for (r, z) in profile:
        if r < 1e-7:
            rings.append(('c', len(verts)))
            verts.append((0.0, 0.0, z))
        else:
            start = len(verts)
            for i in range(segs):
                a = 2.0 * math.pi * i / segs
                verts.append((r * math.cos(a), r * math.sin(a), z))
            rings.append(('r', start))
    faces = []
    for k in range(len(profile) - 1):
        t0, a0 = rings[k]
        t1, a1 = rings[k + 1]
        if t0 == 'r' and t1 == 'r':
            for i in range(segs):
                faces.append((a0 + i, a0 + (i + 1) % segs, a1 + (i + 1) % segs, a1 + i))
        elif t0 == 'c' and t1 == 'r':
            for i in range(segs):
                faces.append((a0, a1 + i, a1 + (i + 1) % segs))
        elif t0 == 'r' and t1 == 'c':
            for i in range(segs):
                faces.append((a0 + i, a1, a0 + (i + 1) % segs))
    obj = mesh_object(name, verts, faces, coll, mat=mat, parent=parent,
                      smooth=smooth, sharp_angle=sharp_angle, recalc=True)
    obj.location = loc
    obj.rotation_euler = rot
    return obj
