"""
Italy 3D Flight Sim — the 11 aircraft modelled in Blender.

Writes models/<plane id>.glb for every aircraft in js/config.js, plus a
preview render of each one in blender/previews/ (not used by the game).

Run it headless from the game folder:

    blender -b --factory-startup --python blender/build_planes.py

PLANES=cessna,heli limits the run to some aircraft.

Everything is generated from code, so every run gives the same result.
Blender frame: nose towards +Y, up +Z, right wing +X, 1 unit = 1 metre. The
glTF exporter turns that into the game frame (nose towards -Z, up +Y).

Node names the game looks for (js/planes.js):
  propeller*   spins about the fuselage axis      (pivot at the hub)
  rotor        main rotor, spins about up          (pivot at the mast)
  tailRotor    spins about the side axis           (pivot at the hub)
  gear         retractable landing gear, hidden when it is up
  engineGlow*  exhaust glow, grows with the boost; drawn unlit
"""
import bpy
import bmesh
import math
import os
from mathutils import Matrix, Vector

ROOT = os.getcwd()
OUT = os.path.join(ROOT, 'models')
PREVIEWS = os.path.join(ROOT, 'blender', 'previews')
TAU = math.pi * 2
SHARP = math.radians(32)


# ---------------------------------------------------------------- materials

def lin(hexv):
    out = []
    for s in (16, 8, 0):
        c = ((hexv >> s) & 255) / 255
        out.append(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4)
    return (out[0], out[1], out[2], 1.0)


def material(name, hexv, metal=0.2, rough=0.5, alpha=1.0, glow=0.0):
    mat = bpy.data.materials.get(name) or bpy.data.materials.new(name)
    mat.use_nodes = True
    mat.diffuse_color = lin(hexv)[:3] + (alpha,)
    bsdf = next(n for n in mat.node_tree.nodes if n.type == 'BSDF_PRINCIPLED')
    bsdf.inputs['Base Color'].default_value = lin(hexv)
    bsdf.inputs['Metallic'].default_value = metal
    bsdf.inputs['Roughness'].default_value = rough
    bsdf.inputs['Alpha'].default_value = alpha
    if glow:
        bsdf.inputs['Emission Color'].default_value = lin(hexv)
        bsdf.inputs['Emission Strength'].default_value = glow
    if alpha < 1:
        mat.surface_render_method = 'BLENDED'
    return mat


def palette(body, accent=None, trim=0xffffff):
    """Materials of one aircraft. `body` is its colour in the hangar."""
    return {
        'body': material('body', body, 0.25, 0.42),
        'accent': material('accent', accent if accent is not None else body, 0.25, 0.42),
        'white': material('white', trim, 0.15, 0.45),
        'dark': material('dark', 0x263445, 0.3, 0.6),
        'metal': material('metal', 0xb8c2cc, 0.85, 0.3),
        'rubber': material('rubber', 0x1d2229, 0.0, 0.9),
        'glass': material('glass', 0x9fd8ff, 0.6, 0.08, alpha=0.6),
        'window': material('window', 0x22384d, 0.5, 0.15),
        'nozzle': material('nozzle', 0x4b4f55, 0.8, 0.45),
        'red': material('red', 0xff4d4d, 0.1, 0.5, glow=1.5),
        'green': material('green', 0x4dff88, 0.1, 0.5, glow=1.5),
    }


# ------------------------------------------------------------------ targets

class Part:
    """One object being built: a bmesh plus its material slots."""

    def __init__(self, name, pivot=(0, 0, 0)):
        self.name = name
        self.pivot = Vector(pivot)
        self.bm = bmesh.new()
        self.mats = []

    def slot(self, mat):
        if mat not in self.mats:
            self.mats.append(mat)
        return self.mats.index(mat)

    def paint(self, verts, mat, smooth=True):
        index = self.slot(mat)
        faces = {f for v in verts for f in v.link_faces}
        for f in faces:
            f.material_index = index
            f.smooth = smooth
        return verts


def finish(part, parent):
    bm = part.bm
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    bmesh.ops.remove_doubles(bm, verts=bm.verts[:], dist=0.0005)
    for e in bm.edges:
        if len(e.link_faces) == 2:
            a, b = e.link_faces
            if not (a.smooth and b.smooth) or a.material_index != b.material_index or a.normal.angle(b.normal, 0) > SHARP:
                e.smooth = False
    bmesh.ops.translate(bm, vec=-part.pivot, verts=bm.verts[:])
    mesh = bpy.data.meshes.new(part.name)
    bm.to_mesh(mesh)
    bm.free()
    for mat in part.mats:
        mesh.materials.append(mat)
    obj = bpy.data.objects.new(part.name, mesh)
    obj.location = part.pivot
    obj.parent = parent
    bpy.context.scene.collection.objects.link(obj)
    return obj


# --------------------------------------------------------------- primitives

def loft(part, mat, sections, n=18, power=2.0, smooth=True, caps=True, x0=0.0):
    """Fuselage-like body along Y. Each section is (y, half width, half height, z centre)."""
    rings = []
    for y, hw, hh, zc in sections:
        ring = []
        for k in range(n):
            a = k / n * TAU
            c, s = math.cos(a), math.sin(a)
            x = max(hw, 0.004) * math.copysign(abs(c) ** (2 / power), c)
            z = zc + max(hh, 0.004) * math.copysign(abs(s) ** (2 / power), s)
            ring.append(part.bm.verts.new((x0 + x, y, z)))
        rings.append(ring)
    for r0, r1 in zip(rings, rings[1:]):
        for k in range(n):
            part.bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
    if caps:
        part.bm.faces.new(rings[0])
        part.bm.faces.new(list(reversed(rings[-1])))
    return part.paint([v for r in rings for v in r], mat, smooth)


AIRFOIL = [1.0, 0.82, 0.6, 0.4, 0.24, 0.12, 0.05, 0.015, 0.0]


def thickness(u, t):
    return max(0.002, 5 * t * (0.2969 * math.sqrt(u) - 0.126 * u - 0.3516 * u * u + 0.2843 * u ** 3 - 0.1036 * u ** 4))


def surface(part, mat, stations, axis='x', mirror=True, ratio=0.12, cant=0.0):
    """Wing, tailplane or fin from span stations (span, leading edge y, chord, offset).

    axis 'x': a wing; span along X, the offset is the height of the chord line.
    axis 'z': a fin; span along Z, the offset is its X position.
    `cant` leans a fin outwards (radians) about its root.
    """
    profile = [(u, 1) for u in AIRFOIL] + [(u, -1) for u in reversed(AIRFOIL[1:-1])]
    made = []
    for side in ((1, -1) if mirror else (1,)):
        rings = []
        for span, le, chord, offset in stations:
            ring = []
            for u, sign in profile:
                y = le - u * chord
                t = sign * thickness(u, ratio) * chord
                if axis == 'x':
                    p = Vector((side * span, y, offset + t))
                else:
                    p = Vector((side * (offset + t), y, span))
                    if cant:
                        root = Vector((side * offset, y, stations[0][0]))
                        p = root + Matrix.Rotation(-side * cant, 3, 'Y') @ (p - root)
                ring.append(part.bm.verts.new(p))
            rings.append(ring)
        n = len(profile)
        for r0, r1 in zip(rings, rings[1:]):
            for k in range(n):
                part.bm.faces.new((r0[k], r0[(k + 1) % n], r1[(k + 1) % n], r1[k]))
        part.bm.faces.new(rings[0])
        part.bm.faces.new(list(reversed(rings[-1])))
        made += [v for r in rings for v in r]
    return part.paint(made, mat, True)


def box(part, mat, size, at=(0, 0, 0), rot=None, smooth=False):
    m = Matrix.Translation(at) @ (rot.to_4x4() if rot else Matrix()) @ Matrix.Diagonal((*size, 1))
    res = bmesh.ops.create_cube(part.bm, size=1.0, matrix=m)
    return part.paint(res['verts'], mat, smooth)


def cylinder(part, mat, r1, r2, length, at=(0, 0, 0), axis='y', segments=16, smooth=True, rot=None):
    """Cylinder or cone between radius r1 (back / bottom / left) and r2 along an axis."""
    base = {'y': Matrix.Rotation(-math.pi / 2, 4, 'X'), 'x': Matrix.Rotation(math.pi / 2, 4, 'Y'), 'z': Matrix()}[axis]
    m = Matrix.Translation(at) @ (rot.to_4x4() if rot else Matrix()) @ base
    res = bmesh.ops.create_cone(part.bm, cap_ends=True, cap_tris=False, segments=segments,
                                radius1=r1, radius2=r2, depth=length, matrix=m)
    return part.paint(res['verts'], mat, smooth)


def sphere(part, mat, radius, at=(0, 0, 0), scale=(1, 1, 1), segments=16):
    m = Matrix.Translation(at) @ Matrix.Diagonal((*scale, 1))
    res = bmesh.ops.create_uvsphere(part.bm, u_segments=segments, v_segments=max(6, segments // 2), radius=radius, matrix=m)
    return part.paint(res['verts'], mat, True)


def strut(part, mat, a, b, radius=0.05, segments=8):
    a, b = Vector(a), Vector(b)
    d = b - a
    rot = Vector((0, 0, 1)).rotation_difference(d.normalized()).to_matrix()
    return cylinder(part, mat, radius, radius, d.length, at=(a + b) / 2, axis='z', segments=segments, rot=rot)


def wheel(part, mats, at, radius, width):
    cylinder(part, mats['rubber'], radius, radius, width, at=at, axis='x', segments=18)
    cylinder(part, mats['metal'], radius * 0.5, radius * 0.5, width * 1.08, at=at, axis='x', segments=12)


def blades(part, mat, count, length, chord, pitch=0.35, axis='y', root=0.1):
    """Propeller or rotor blades around the part's pivot."""
    for i in range(count):
        a = i / count * TAU
        if axis == 'y':   # propeller: blades in the XZ plane
            spin = Matrix.Rotation(a, 3, 'Y') @ Matrix.Rotation(pitch, 3, 'X')
            centre = part.pivot + Matrix.Rotation(a, 3, 'Y') @ Vector((root + length / 2, 0, 0))
            box(part, mat, (length, chord * 0.18, chord), at=centre, rot=spin)
        elif axis == 'z':  # main rotor: blades in the XY plane
            spin = Matrix.Rotation(a, 3, 'Z') @ Matrix.Rotation(pitch, 3, 'X')
            centre = part.pivot + Matrix.Rotation(a, 3, 'Z') @ Vector((root + length / 2, 0, 0))
            box(part, mat, (length, chord, chord * 0.12), at=centre, rot=spin)
        else:              # tail rotor: blades in the YZ plane
            spin = Matrix.Rotation(a, 3, 'X') @ Matrix.Rotation(pitch, 3, 'Y')
            centre = part.pivot + Matrix.Rotation(a, 3, 'X') @ Vector((0, root + length / 2, 0))
            box(part, mat, (chord * 0.15, length, chord), at=centre, rot=spin)


def glow(parts, name, at, radius, colour):
    """An engine exhaust: its own unlit part so the game can scale it."""
    p = Part(name, at)
    mat = material('glow_' + name, colour, 0, 1, glow=4)
    sphere(p, mat, radius, at=at, scale=(1, 1.6, 1), segments=12)
    parts.append(p)


def nav_lights(part, mats, x, y, z):
    sphere(part, mats['red'], 0.08 * max(1, x / 6), at=(-x, y, z), segments=8)
    sphere(part, mats['green'], 0.08 * max(1, x / 6), at=(x, y, z), segments=8)


# ----------------------------------------------------------------- aircraft

def light_plane(p, mats, taildragger=False, big_wheels=False, blades_n=2, cabin=1.0):
    """High-wing single-engine aircraft (Cessna, STOL, Cub), scaled by length and span."""
    L, S = p['length'], p['span']
    k = L / 8
    body = Part('body')
    nose = L * 0.45
    fus = [(-L * 0.55, 0.06 * k, 0.16 * k, 0.48 * k), (-L * 0.36, 0.28 * k, 0.36 * k, 0.32 * k), (-L * 0.12, 0.5 * k, 0.62 * k, 0.12 * k),
           (L * 0.08, 0.56 * k * cabin, 0.7 * k, 0.08 * k), (L * 0.25, 0.52 * k, 0.6 * k, 0.0)]
    cowl = [(L * 0.25, 0.52 * k, 0.6 * k, 0.0), (L * 0.38, 0.44 * k, 0.46 * k, -0.04 * k), (nose, 0.32 * k, 0.32 * k, -0.04 * k)]
    loft(body, mats['white'], fus, power=2.6)
    loft(body, mats['body'], cowl, power=2.4)
    # Cabin glazing: a slightly bulged band on the upper cabin.
    loft(body, mats['glass'], [(-L * 0.1, 0.42 * k, 0.3 * k, 0.42 * k), (L * 0.06, 0.5 * k * cabin, 0.36 * k, 0.45 * k),
                               (L * 0.2, 0.44 * k, 0.22 * k, 0.4 * k), (L * 0.27, 0.3 * k, 0.05 * k, 0.3 * k)], power=2.4)
    wz = 0.78 * k
    root_chord, tip_chord = 1.6 * k, 1.15 * k
    surface(body, mats['body'], [(0.3, L * 0.16, root_chord, wz), (S * 0.32, L * 0.16, root_chord, wz + 0.06), (S / 2, L * 0.14, tip_chord, wz + 0.12)])
    for s in (-1, 1):
        strut(body, mats['metal'], (s * 0.5 * k, L * 0.06, -0.35 * k), (s * S * 0.24, L * 0.08, wz - 0.05), 0.05 * k)
    nav_lights(body, mats, S / 2 + 0.05, L * 0.1, wz + 0.12)
    # Tail.
    surface(body, mats['body'], [(0.1, -L * 0.38, 1.05 * k, 0.32 * k), (1.75 * k, -L * 0.42, 0.7 * k, 0.32 * k)])
    surface(body, mats['body'], [(0.3 * k, -L * 0.34, 1.4 * k, 0), (1.7 * k, -L * 0.47, 0.75 * k, 0)], axis='z', mirror=False)
    # Gear, always down.
    gz = -1.15 * k
    for s in (-1, 1):
        strut(body, mats['metal'], (s * 0.35 * k, L * 0.03, -0.45 * k), (s * 1.15 * k, L * 0.02, gz), 0.05 * k)
        r = (0.42 if big_wheels else 0.28) * k
        wheel(body, mats, (s * 1.2 * k, L * 0.02, gz - (r - 0.28 * k) * 0.5), r, (0.26 if big_wheels else 0.15) * k)
        if not big_wheels and not taildragger:
            sphere(body, mats['body'], 0.34 * k, at=(s * 1.2 * k, L * 0.02, gz + 0.02), scale=(0.55, 1.4, 0.75), segments=12)
    if taildragger:
        strut(body, mats['metal'], (0, -L * 0.48, 0.2 * k), (0, -L * 0.52, -0.1 * k), 0.03 * k)
        wheel(body, mats, (0, -L * 0.52, -0.16 * k), 0.1 * k, 0.06 * k)
    else:
        strut(body, mats['metal'], (0, L * 0.34, -0.4 * k), (0, L * 0.35, gz), 0.05 * k)
        wheel(body, mats, (0, L * 0.35, gz), 0.25 * k, 0.13 * k)
    prop = Part('propeller', (0, nose + 0.02, -0.04 * k))
    cylinder(prop, mats['body'], 0.3 * k, 0.05 * k, 0.5 * k, at=(0, nose + 0.25 * k, -0.04 * k), segments=14)
    blades(prop, mats['dark'], blades_n, 0.95 * k, 0.17 * k)
    return [body, prop]


def a320(p, mats):
    L, S = p['length'], p['span']
    body = Part('body')
    r = 1.98
    fus = [(-19.0, 0.18, 0.3, 1.25), (-16.5, 0.75, 0.9, 0.85), (-12.5, 1.65, 1.75, 0.25), (-8.0, r, r, 0), (12.0, r, r, 0),
           (15.0, 1.85, 1.82, -0.1), (17.2, 1.35, 1.3, -0.3), (18.4, 0.75, 0.72, -0.45), (19.0, 0.12, 0.12, -0.55)]
    loft(body, mats['white'], fus, n=24)
    # Belly fairing in the airline colour.
    loft(body, mats['accent'], [(-4.5, 0.9, 0.5, -1.6), (-1.0, 1.55, 0.65, -1.55), (5.0, 1.55, 0.65, -1.55), (8.5, 0.9, 0.5, -1.6)], n=16)
    # Cockpit windows and the row of cabin windows.
    for s in (-1, 1):
        box(body, mats['window'], (0.25, 1.3, 0.38), at=(s * 1.25, 17.0, 0.55), rot=Matrix.Rotation(s * 0.75, 3, 'Y') @ Matrix.Rotation(-0.35, 3, 'X'))
        for i in range(26):
            box(body, mats['window'], (0.08, 0.26, 0.36), at=(s * (r - 0.0), 12.0 - i * 0.78, 0.38))
    # Wings, winglets and engines.
    wing = [(1.0, 4.6, 7.2, -1.15), (6.2, 1.2, 4.5, -0.85), (S / 2 - 0.3, -5.6, 1.6, -0.15)]
    surface(body, mats['white'], wing, ratio=0.11)
    surface(body, mats['accent'], [(-0.15, -5.0, 1.5, S / 2 - 0.3), (2.1, -6.0, 0.8, S / 2 + 0.05)], axis='z', mirror=True)
    for s in (-1, 1):
        x = s * 5.7
        cylinder(body, mats['accent'], 0.95, 1.08, 4.2, at=(x, 4.6, -2.2), segments=20)
        cylinder(body, mats['dark'], 0.82, 0.82, 0.1, at=(x, 6.72, -2.2), segments=20)
        cylinder(body, mats['nozzle'], 0.55, 0.8, 1.3, at=(x, 1.9, -2.2), segments=16)
        box(body, mats['white'], (0.3, 3.4, 0.9), at=(x, 3.6, -1.35))
    nav_lights(body, mats, S / 2 - 0.2, -5.4, -0.1)
    # Tail.
    surface(body, mats['white'], [(0.4, -13.6, 4.4, 0.6), (6.2, -16.4, 1.6, 0.85)], ratio=0.1)
    surface(body, mats['accent'], [(1.0, -11.2, 6.6, 0), (7.4, -16.9, 2.6, 0)], axis='z', mirror=False, ratio=0.1)
    # Retractable gear.
    gear = Part('gear')
    for s in (-1, 1):
        strut(gear, mats['metal'], (s * 3.8, -0.8, -1.3), (s * 3.8, -0.8, -3.6), 0.17)
        for dy in (-0.45, 0.45):
            wheel(gear, mats, (s * 3.8, -0.8 + dy, -3.85), 0.55, 0.4)
    strut(gear, mats['metal'], (0, 14.0, -1.6), (0, 14.0, -3.6), 0.12)
    for dx in (-0.25, 0.25):
        wheel(gear, mats, (dx, 14.0, -3.95), 0.38, 0.25)
    return [body, gear]


def fighter(p, mats, kind):
    """Eurofighter (canard delta), F-35 (trapezoid wing, twin fins) and Concorde."""
    L, S = p['length'], p['span']
    body = Part('body')
    parts = [body]
    if kind == 'concorde':
        fus = [(-29, 0.35, 0.5, 1.1), (-25, 1.2, 1.5, 0.5), (-18, 1.45, 1.65, 0.2), (16, 1.45, 1.65, 0), (21, 1.2, 1.3, -0.1),
               (25, 0.7, 0.75, -0.35), (28, 0.25, 0.25, -0.65), (29, 0.03, 0.03, -0.75)]
        loft(body, mats['white'], fus, n=22)
        loft(body, mats['glass'], [(19.5, 0.55, 0.32, 0.95), (21.0, 0.72, 0.42, 0.85), (22.4, 0.5, 0.18, 0.6)], power=2.4)
        wing = [(1.2, 9, 31, -0.6), (3.5, 4, 27, -0.6), (6.5, -3, 20.5, -0.55), (9.5, -9.5, 13, -0.5), (S / 2, -16.5, 5.6, -0.45)]
        surface(body, mats['white'], wing, ratio=0.035)
        surface(body, mats['body'], [(1.2, -12, 11, 0), (9.5, -23, 4.2, 0)], axis='z', mirror=False, ratio=0.06)
        for s in (-1, 1):
            box(body, mats['body'], (3.8, 12, 1.5), at=(s * 4.6, -14.5, -1.6))
            for dx in (-0.95, 0.95):
                cylinder(body, mats['nozzle'], 0.62, 0.62, 0.6, at=(s * 4.6 + dx, -20.6, -1.6), segments=14)
                glow(parts, f'engineGlow_{"L" if s < 0 else "R"}{"o" if dx * s > 0 else "i"}', (s * 4.6 + dx, -21.1, -1.6), 0.5, 0xffb347)
        nav_lights(body, mats, S / 2, -18, -0.45)
        gear = Part('gear')
        for s in (-1, 1):
            strut(gear, mats['metal'], (s * 3.4, -6, -1.2), (s * 3.4, -6, -4.4), 0.18)
            for dy in (-0.5, 0.5):
                wheel(gear, mats, (s * 3.4, -6 + dy, -4.65), 0.55, 0.45)
        strut(gear, mats['metal'], (0, 15, -1.3), (0, 15, -4.4), 0.12)
        wheel(gear, mats, (0, 15, -4.7), 0.42, 0.3)
        parts.append(gear)
        return parts

    f35 = kind == 'f35'
    h = L / 2
    if f35:
        fus = [(-h, 0.75, 0.45, 0.1), (-h * 0.7, 1.35, 0.6, 0.1), (h * 0.1, 1.45, 0.75, 0.1), (h * 0.5, 0.95, 0.6, 0.05),
               (h * 0.8, 0.45, 0.35, -0.05), (h, 0.03, 0.03, -0.1)]
        loft(body, mats['body'], fus, n=20, power=3.6)
    else:
        fus = [(-h, 0.85, 0.55, 0.05), (-h * 0.6, 0.95, 0.75, 0.05), (h * 0.2, 0.85, 0.85, 0.05), (h * 0.55, 0.6, 0.65, 0.05),
               (h * 0.85, 0.3, 0.32, 0.0), (h, 0.03, 0.03, -0.05)]
        loft(body, mats['body'], fus, n=20, power=2.4)
        # Chin intake.
        loft(body, mats['dark'], [(-h * 0.3, 0.8, 0.35, -0.75), (h * 0.25, 0.85, 0.38, -0.7), (h * 0.33, 0.8, 0.3, -0.7)], power=4)
    loft(body, mats['glass'], [(h * 0.32, 0.36, 0.22, 0.65), (h * 0.48, 0.42, 0.38, 0.6), (h * 0.64, 0.3, 0.24, 0.5), (h * 0.72, 0.1, 0.05, 0.42)], power=2.2)
    if f35:
        surface(body, mats['body'], [(1.2, 1.6, 6.2, 0.0), (S / 2, -2.2, 1.6, 0.05)], ratio=0.045)
        surface(body, mats['body'], [(0.8, -h * 0.68, 3.0, 0.05), (3.2, -h * 0.88, 1.2, 0.05)], ratio=0.04)
        surface(body, mats['body'], [(0.5, -h * 0.42, 2.8, 1.05), (2.8, -h * 0.72, 1.3, 1.05)], axis='z', ratio=0.05, cant=0.4)
        cylinder(body, mats['nozzle'], 0.62, 0.72, 1.4, at=(0, -h - 0.4, 0.1), segments=16)
        glow(parts, 'engineGlow', (0, -h - 1.1, 0.1), 0.55, 0xff9f43)
    else:
        surface(body, mats['body'], [(0.9, h * 0.15, 6.8, -0.15), (S / 2, -h * 0.72, 1.2, -0.1)], ratio=0.045)
        surface(body, mats['body'], [(0.6, h * 0.66, 1.4, 0.15), (2.1, h * 0.55, 0.6, 0.2)], ratio=0.05)
        surface(body, mats['body'], [(0.7, -h * 0.35, 3.6, 0), (3.6, -h * 0.82, 1.4, 0)], axis='z', mirror=False, ratio=0.05)
        for s in (-1, 1):
            cylinder(body, mats['nozzle'], 0.46, 0.52, 1.2, at=(s * 0.48, -h - 0.35, 0.05), segments=14)
            glow(parts, f'engineGlow_{"L" if s < 0 else "R"}', (s * 0.48, -h - 0.95, 0.05), 0.42, 0xffcf6b)
    nav_lights(body, mats, S / 2, -1.5, 0.05)
    gear = Part('gear')
    for s in (-1, 1):
        strut(gear, mats['metal'], (s * 1.3, -1.0, -0.5), (s * 1.4, -1.0, -1.9), 0.08)
        wheel(gear, mats, (s * 1.45, -1.0, -2.05), 0.38, 0.24)
    strut(gear, mats['metal'], (0, h * 0.55, -0.6), (0, h * 0.55, -1.9), 0.07)
    wheel(gear, mats, (0, h * 0.55, -2.08), 0.3, 0.18)
    parts.append(gear)
    return parts


def helicopter(p, mats):
    body = Part('body')
    loft(body, mats['body'], [(-1.6, 0.55, 0.6, 0.35), (-0.6, 1.05, 1.05, 0.1), (1.2, 1.1, 1.12, 0.0), (2.6, 0.85, 0.85, -0.15), (3.3, 0.25, 0.3, -0.35)], n=20)
    loft(body, mats['glass'], [(1.0, 0.95, 0.75, 0.22), (2.3, 0.85, 0.72, 0.0), (3.15, 0.32, 0.28, -0.25)], power=2.2)
    loft(body, mats['body'], [(-1.4, 0.4, 0.42, 0.45), (-4.5, 0.2, 0.22, 0.6), (-7.2, 0.14, 0.16, 0.75)], n=12)
    surface(body, mats['accent'], [(0.4, -6.4, 1.2, 0), (1.9, -7.3, 0.7, 0)], axis='z', mirror=False, ratio=0.1)
    surface(body, mats['accent'], [(0.05, -5.4, 0.8, 0.6), (1.1, -5.6, 0.55, 0.6)], ratio=0.1)
    loft(body, mats['dark'], [(-1.4, 0.6, 0.3, 1.0), (0.8, 0.65, 0.35, 1.05), (1.3, 0.4, 0.2, 1.0)], power=3)
    cylinder(body, mats['metal'], 0.12, 0.12, 0.6, at=(0, 0.1, 1.45), axis='z', segments=10)
    for s in (-1, 1):
        cylinder(body, mats['metal'], 0.07, 0.07, 3.6, at=(s * 1.05, 0.5, -1.45), segments=10)
        strut(body, mats['metal'], (s * 0.55, 1.3, -0.8), (s * 1.05, 1.3, -1.45), 0.06)
        strut(body, mats['metal'], (s * 0.55, -0.4, -0.8), (s * 1.05, -0.4, -1.45), 0.06)
    nav_lights(body, mats, 0.6, -6.9, 0.8)
    rotor = Part('rotor', (0, 0.1, 1.78))
    cylinder(rotor, mats['dark'], 0.3, 0.2, 0.25, at=(0, 0.1, 1.78), axis='z', segments=12)
    blades(rotor, mats['dark'], 4, p['span'] / 2 - 0.25, 0.32, pitch=0.08, axis='z', root=0.2)
    tail = Part('tailRotor', (0.25, -7.0, 0.85))
    blades(tail, mats['dark'], 2, 0.7, 0.18, pitch=0.25, axis='x', root=0.05)
    return [body, rotor, tail]


def starship(p, mats, kind):
    L, S = p['length'], p['span']
    body = Part('body')
    parts = [body]
    h = L / 2
    if kind == 'interceptor':
        loft(body, mats['body'], [(-h, 1.1, 0.5, 0.1), (-h * 0.5, 1.5, 0.75, 0.15), (h * 0.3, 1.1, 0.65, 0.1), (h * 0.8, 0.4, 0.25, 0), (h, 0.03, 0.03, -0.05)], n=20, power=3.4)
        loft(body, mats['glass'], [(h * 0.15, 0.45, 0.3, 0.6), (h * 0.4, 0.4, 0.3, 0.55), (h * 0.6, 0.12, 0.05, 0.4)], power=2.2)
        # Forward-swept wings with dark tips.
        surface(body, mats['body'], [(1.2, -h * 0.3, 6.5, 0.0), (S * 0.42, h * 0.02, 2.4, 0.3)], ratio=0.06)
        surface(body, mats['dark'], [(S * 0.42, h * 0.02, 2.4, 0.3), (S / 2, h * 0.08, 1.4, 0.38)], ratio=0.06)
        surface(body, mats['accent'], [(0.4, -h * 0.55, 3.2, 1.3), (2.8, -h * 0.85, 1.2, 1.3)], axis='z', ratio=0.06, cant=0.5)
        for s in (-1, 1):
            cylinder(body, mats['dark'], 0.55, 0.65, h * 0.9, at=(s * 1.6, -h * 0.55, -0.1), segments=16)
            glow(parts, f'engineGlow_{"L" if s < 0 else "R"}', (s * 1.6, -h * 1.03, -0.1), 0.5, 0x8ce9ff)
        nav_lights(body, mats, S / 2, h * 0.05, 0.38)
    elif kind == 'starfighter':
        loft(body, mats['body'], [(-h, 0.7, 0.6, 0.1), (-h * 0.4, 1.0, 0.85, 0.1), (h * 0.4, 0.7, 0.6, 0.05), (h, 0.04, 0.04, -0.05)], n=18, power=2.6)
        loft(body, mats['glass'], [(h * 0.05, 0.4, 0.3, 0.7), (h * 0.35, 0.36, 0.3, 0.6), (h * 0.55, 0.1, 0.05, 0.45)], power=2.2)
        surface(body, mats['body'], [(0.6, -h * 0.05, 7.5, -0.1), (S / 2 - 0.6, -h * 0.65, 2.4, -0.6)], ratio=0.05)
        surface(body, mats['accent'], [(0.6, -h * 0.5, 4.0, 0), (3.2, -h * 0.9, 1.6, 0)], axis='z', mirror=False, ratio=0.05)
        surface(body, mats['accent'], [(-0.5, -h * 0.55, 3.0, 0), (-2.2, -h * 0.85, 1.4, 0)], axis='z', mirror=False, ratio=0.05)
        for s in (-1, 1):
            x = s * (S / 2 - 0.4)
            loft(body, mats['dark'], [(-h * 0.95, 0.5, 0.5, -0.6), (-h * 0.3, 0.6, 0.6, -0.6), (h * 0.05, 0.3, 0.3, -0.6)], n=14, x0=x)
            glow(parts, f'engineGlow_{"L" if s < 0 else "R"}', (x, -h * 1.0, -0.6), 0.42, 0xc8a8ff)
        cylinder(body, mats['nozzle'], 0.45, 0.6, 1.0, at=(0, -h - 0.3, 0.1), segments=14)
        glow(parts, 'engineGlow_C', (0, -h - 0.9, 0.1), 0.5, 0xc8a8ff)
        nav_lights(body, mats, S / 2 - 0.4, -h * 0.4, -0.6)
    else:  # cruiser
        loft(body, mats['body'], [(-h, 2.6, 1.6, 0.0), (-h * 0.4, 3.0, 2.0, 0.1), (h * 0.3, 2.3, 1.6, 0.0), (h * 0.8, 1.0, 0.8, -0.3), (h, 0.1, 0.1, -0.5)], n=20, power=4.5)
        loft(body, mats['white'], [(-h * 0.6, 1.0, 0.8, 2.0), (-h * 0.1, 1.2, 1.0, 2.1), (h * 0.15, 0.6, 0.5, 1.9)], n=16, power=3)
        box(body, mats['glass'], (1.6, 0.12, 0.4), at=(0, h * 0.15 + 0.06, 2.1))
        cylinder(body, mats['metal'], 0.05, 0.02, 2.0, at=(0, -h * 0.3, 3.4), axis='z', segments=6)
        surface(body, mats['body'], [(2.5, h * 0.05, 10.0, -0.4), (S / 2 - 1.2, -h * 0.45, 4.0, -0.6)], ratio=0.06)
        for s in (-1, 1):
            x = s * (S / 2 - 1.4)
            cylinder(body, mats['accent'], 1.0, 1.2, h * 0.9, at=(x, -h * 0.35, -0.6), segments=16)
            glow(parts, f'engineGlow_{"L" if s < 0 else "R"}', (x, -h * 0.84, -0.6), 0.9, 0xffb04d)
        for dx in (-1.2, 1.2):
            cylinder(body, mats['nozzle'], 0.8, 0.95, 1.2, at=(dx, -h - 0.4, 0.0), segments=16)
            glow(parts, f'engineGlow_C{"L" if dx < 0 else "R"}', (dx, -h - 1.0, 0.0), 0.75, 0xffb04d)
        nav_lights(body, mats, S / 2 - 1.2, -h * 0.4, -0.6)
    return parts


PLANES = {
    # id: (colour, length, span, builder)
    'cessna': (0xffd166, 8, 11, lambda p, m: light_plane(p, m)),
    'stol': (0x8ce99a, 7, 10, lambda p, m: light_plane(p, m, taildragger=True, big_wheels=True, blades_n=3, cabin=1.08)),
    'cub': (0xffc9c9, 7, 10, lambda p, m: light_plane(p, m, taildragger=True, cabin=0.9)),
    'jet': (0x74c0fc, 15, 11, lambda p, m: fighter(p, m, 'typhoon')),
    'airliner': (0xe599f7, 38, 34, a320),
    'heli': (0xffa8a8, 12, 13, helicopter),
    'concorde': (0xd0bfff, 58, 26, lambda p, m: fighter(p, m, 'concorde')),
    'f35': (0x91a7ff, 16, 11, lambda p, m: fighter(p, m, 'f35')),
    'interceptor': (0x66d9e8, 19, 12, lambda p, m: starship(p, m, 'interceptor')),
    'starfighter': (0xb197fc, 20, 13, lambda p, m: starship(p, m, 'starfighter')),
    'cruiser': (0xff922b, 30, 22, lambda p, m: starship(p, m, 'cruiser')),
}


def clear():
    for obj in list(bpy.data.objects):
        bpy.data.objects.remove(obj, do_unlink=True)
    for block in (bpy.data.meshes, bpy.data.materials, bpy.data.cameras, bpy.data.lights):
        for item in list(block):
            block.remove(item)


def preview(pid, size):
    scene = bpy.context.scene
    scene.render.engine = 'BLENDER_WORKBENCH'
    scene.display.shading.light = 'STUDIO'
    scene.display.shading.color_type = 'MATERIAL'
    scene.display.shading.show_cavity = True
    scene.render.resolution_x, scene.render.resolution_y = 640, 400
    scene.render.film_transparent = False
    cam_data = bpy.data.cameras.new('cam')
    cam = bpy.data.objects.new('cam', cam_data)
    scene.collection.objects.link(cam)
    target = Vector((0, 0, 0))
    cam.location = Vector((size * 0.95, size * 0.85, size * 0.6))
    cam.rotation_euler = (target - cam.location).to_track_quat('-Z', 'Y').to_euler()
    cam_data.lens = 50
    scene.camera = cam
    scene.render.filepath = os.path.join(PREVIEWS, pid + '.png')
    bpy.ops.render.render(write_still=True)
    bpy.data.objects.remove(cam, do_unlink=True)


def build(pid):
    colour, length, span, builder = PLANES[pid]
    clear()
    accent = colour
    trim = 0xf4f6f8
    mats = palette(colour, accent, trim)
    root = bpy.data.objects.new(pid, None)
    bpy.context.scene.collection.objects.link(root)
    parts = builder({'length': length, 'span': span}, mats)
    objs = [finish(part, root) for part in parts]
    bpy.ops.object.select_all(action='DESELECT')
    root.select_set(True)
    for o in objs:
        o.select_set(True)
    bpy.context.view_layer.objects.active = root
    path = os.path.join(OUT, pid + '.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True, export_yup=True,
                              export_texcoords=False, export_normals=True, export_animations=False, export_cameras=False,
                              export_lights=False, export_extras=False, export_materials='EXPORT')
    tris = sum(len(o.data.polygons) for o in objs)
    print(f'{pid}: {os.path.getsize(path) / 1024:.0f} kB, {tris} faces, nodes {[o.name for o in objs]}')
    if os.environ.get('PREVIEW', '1') != '0':
        preview(pid, max(length, span))


def main():
    os.makedirs(OUT, exist_ok=True)
    os.makedirs(PREVIEWS, exist_ok=True)
    only = [s for s in os.environ.get('PLANES', '').split(',') if s]
    for pid in PLANES:
        if not only or pid in only:
            build(pid)


main()
