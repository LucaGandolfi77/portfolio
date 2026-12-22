"""Aetherstorm: The Stormweaver — reproducible low-poly models.

Run headless from the game folder:
    blender --background --factory-startup --python blender/build_models.py

Writes one small GLB per model into models/. Everything is built from
primitives with a fixed random seed, so the output is the same every run.
"""
import bpy
import bmesh
import math
import os
import random
from mathutils import Vector

OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'models')
os.makedirs(OUT, exist_ok=True)

PALETTE = {
    'grass': (0.42, 0.55, 0.45), 'moss': (0.30, 0.44, 0.38), 'cliff': (0.25, 0.22, 0.33),
    'cliff_dark': (0.14, 0.12, 0.20), 'cream': (0.93, 0.88, 0.78), 'teal': (0.16, 0.45, 0.48),
    'copper': (0.78, 0.43, 0.24), 'brass': (0.80, 0.63, 0.30), 'glass_warm': (1.0, 0.82, 0.48),
    'glass_cyan': (0.50, 0.92, 1.0), 'stone': (0.46, 0.43, 0.50), 'felt': (0.58, 0.58, 0.63),
    'felt_dark': (0.36, 0.36, 0.42), 'rubber': (0.13, 0.13, 0.16), 'porcelain': (0.85, 0.86, 0.90),
    'milk': (0.92, 0.94, 1.0), 'thorn': (0.42, 0.38, 0.44), 'slug': (0.48, 0.52, 0.58),
    'lilac': (0.70, 0.62, 0.82), 'bronze': (0.62, 0.48, 0.36), 'ink': (0.05, 0.05, 0.08),
    'eel': (0.35, 0.42, 0.52), 'fin': (0.55, 0.65, 0.78), 'robe': (0.22, 0.22, 0.27),
}

_mats = {}


def mat(name, emit=0.0):
    key = (name, emit)
    if key in _mats:
        return _mats[key]
    m = bpy.data.materials.new(f"{name}{'_glow' if emit else ''}")
    m.use_nodes = True
    bsdf = m.node_tree.nodes.get('Principled BSDF')
    col = tuple(c ** 2.2 for c in PALETTE[name])  # palette is sRGB; glTF wants linear
    bsdf.inputs['Base Color'].default_value = (*col, 1.0)
    bsdf.inputs['Roughness'].default_value = 0.35 if name in ('copper', 'brass') else 0.8
    bsdf.inputs['Metallic'].default_value = 0.8 if name in ('copper', 'brass', 'bronze') else 0.0
    if emit:
        bsdf.inputs['Emission Color'].default_value = (*col, 1.0)
        bsdf.inputs['Emission Strength'].default_value = emit
    _mats[key] = m
    return m


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    _mats.clear()


def finish(obj, material):
    obj.data.materials.clear()
    obj.data.materials.append(material)
    for p in obj.data.polygons:
        p.use_smooth = False
    return obj


def cyl(r, h, n=12, z=0.0, r2=None, material=None, name='cyl'):
    bpy.ops.mesh.primitive_cone_add(vertices=n, radius1=r, radius2=r if r2 is None else r2, depth=h, location=(0, 0, z + h / 2))
    o = bpy.context.active_object
    o.name = name
    return finish(o, material)


def sphere(r, z=0.0, x=0.0, y=0.0, sub=2, material=None, scale=(1, 1, 1), name='sphere'):
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=sub, radius=r, location=(x, y, z))
    o = bpy.context.active_object
    o.scale = scale
    o.name = name
    return finish(o, material)


def torus(R, r, z=0.0, material=None, name='torus', major=16, minor=6):
    bpy.ops.mesh.primitive_torus_add(major_radius=R, minor_radius=r, major_segments=major, minor_segments=minor, location=(0, 0, z))
    o = bpy.context.active_object
    o.name = name
    return finish(o, material)


def jitter(obj, amount, seed, keep_top=None):
    rnd = random.Random(seed)
    for v in obj.data.vertices:
        if keep_top is not None and v.co.z >= keep_top:
            continue
        v.co += Vector((rnd.uniform(-amount, amount), rnd.uniform(-amount, amount), rnd.uniform(-amount, amount)))


def export(name):
    bpy.ops.object.select_all(action='SELECT')
    objs = list(bpy.context.selected_objects)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    bpy.ops.object.transform_apply(location=False, rotation=True, scale=True)
    path = os.path.join(OUT, f'{name}.glb')
    bpy.ops.export_scene.gltf(filepath=path, export_format='GLB', use_selection=True, export_apply=True,
                              export_yup=True, export_normals=True, export_texcoords=False, export_animations=False)
    print('wrote', path, os.path.getsize(path), 'bytes')


# ---------------- models ----------------

def island():
    reset()
    rnd = random.Random(7)
    n = 40
    bm = bmesh.new()
    top, mid, bottom = [], [], []
    for i in range(n):
        a = i / n * math.tau
        r = 10.6 + rnd.uniform(-0.35, 0.35)
        top.append(bm.verts.new((math.cos(a) * r, math.sin(a) * r, 0.0)))
        r2 = r * 0.86 + rnd.uniform(-0.4, 0.4)
        mid.append(bm.verts.new((math.cos(a) * r2, math.sin(a) * r2, -1.4 + rnd.uniform(-0.3, 0.2))))
        r3 = r * 0.42 + rnd.uniform(-0.6, 0.6)
        bottom.append(bm.verts.new((math.cos(a) * r3, math.sin(a) * r3, -4.2 + rnd.uniform(-0.8, 0.6))))
    tip = bm.verts.new((0.4, -0.3, -8.0))
    center = bm.verts.new((0, 0, 0))
    for i in range(n):
        j = (i + 1) % n
        bm.faces.new((center, top[i], top[j]))
        bm.faces.new((top[i], mid[i], mid[j], top[j]))
        bm.faces.new((mid[i], bottom[i], bottom[j], mid[j]))
        bm.faces.new((bottom[i], tip, bottom[j]))
    me = bpy.data.meshes.new('island')
    bm.to_mesh(me)
    o = bpy.data.objects.new('island', me)
    bpy.context.collection.objects.link(o)
    o.data.materials.append(mat('grass'))
    o.data.materials.append(mat('cliff'))
    o.data.materials.append(mat('cliff_dark'))
    for p in o.data.polygons:
        zc = sum(o.data.vertices[v].co.z for v in p.vertices) / len(p.vertices)
        p.material_index = 0 if zc > -0.01 else (1 if zc > -2.5 else 2)
        p.use_smooth = False
    # grass rim: a thin raised lip so the edge reads from above
    lip = torus(10.5, 0.22, z=0.02, material=mat('moss'), name='lip', major=40, minor=4)
    lip.scale = (1, 1, 0.5)
    # hanging roots / stones under the island
    for k in range(7):
        a = rnd.uniform(0, math.tau)
        r = rnd.uniform(2.5, 6.5)
        s = sphere(rnd.uniform(0.5, 1.1), z=-rnd.uniform(3.5, 6.5), x=math.cos(a) * r, y=math.sin(a) * r, sub=1, material=mat('cliff_dark'))
        jitter(s, 0.2, k)
    export('island')


def rock():
    reset()
    s = sphere(0.8, z=0.35, sub=1, material=mat('stone'), scale=(1.0, 0.9, 0.85))
    jitter(s, 0.18, 3)
    s2 = sphere(0.45, z=0.2, x=0.6, y=0.3, sub=1, material=mat('cliff'))
    jitter(s2, 0.1, 4)
    export('rock')


def beacon():
    reset()
    cyl(1.15, 0.35, n=14, material=mat('stone'), name='plinth')
    cyl(0.85, 2.2, n=14, z=0.35, r2=0.58, material=mat('cream'), name='tower')
    for z in (0.9, 1.7):
        t = torus(0.78 - (z - 0.35) * 0.12, 0.07, z=z, material=mat('teal'), major=14, minor=4)
    cyl(0.9, 0.12, n=14, z=2.55, material=mat('teal'), name='gallery')
    for i in range(10):
        a = i / 10 * math.tau
        bpy.ops.mesh.primitive_cylinder_add(vertices=4, radius=0.03, depth=0.3, location=(math.cos(a) * 0.86, math.sin(a) * 0.86, 2.82))
        finish(bpy.context.active_object, mat('brass'))
    cyl(0.48, 0.62, n=10, z=2.67, material=mat('glass_warm', 4.0), name='lantern')
    cyl(0.6, 0.38, n=10, z=3.29, r2=0.05, material=mat('copper'), name='cap')
    sphere(0.09, z=3.72, sub=1, material=mat('brass'))
    # door
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0, -0.82, 0.68))
    d = bpy.context.active_object
    d.scale = (0.28, 0.08, 0.42)
    finish(d, mat('teal'))
    export('beacon')


def pylon():
    reset()
    cyl(0.42, 0.22, n=8, material=mat('stone'), name='foot')
    cyl(0.3, 0.14, n=8, z=0.22, r2=0.22, material=mat('cliff'), name='step')
    cyl(0.07, 1.35, n=6, z=0.3, material=mat('copper'), name='rod')
    for i, z in enumerate((0.62, 0.86, 1.08)):
        torus(0.2 - i * 0.03, 0.035, z=z, material=mat('brass'), major=10, minor=4)
    sphere(0.17, z=1.72, sub=2, material=mat('glass_cyan', 3.0), name='orb')
    for i in range(3):
        a = i / 3 * math.tau
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.04, radius2=0.0, depth=0.22,
                                        location=(math.cos(a) * 0.12, math.sin(a) * 0.12, 1.92))
        finish(bpy.context.active_object, mat('copper'))
    export('pylon')


def eyes(z, y, spread, r=0.07, material=None):
    for sx in (-spread, spread):
        sphere(r, z=z, x=sx, y=y, sub=1, material=material or mat('milk', 2.5))


def veil():
    reset()
    bpy.ops.mesh.primitive_cone_add(vertices=12, radius1=0.42, radius2=0.0, depth=0.9, location=(0, 0, 0.45))
    body = finish(bpy.context.active_object, mat('felt'))
    rnd = random.Random(11)
    for v in body.data.vertices:
        if v.co.z < -0.4:
            v.co.z += rnd.uniform(-0.12, 0.08)
    sphere(0.3, z=0.72, sub=2, material=mat('felt'), scale=(1, 1, 0.9))
    eyes(0.75, -0.24, 0.11)
    export('veil')


def insulated():
    reset()
    sphere(0.48, z=0.45, sub=2, material=mat('rubber'), scale=(1, 1, 0.8))
    for i, z in enumerate((0.78, 0.94, 1.08)):
        cyl(0.36 - i * 0.08, 0.1, n=10, z=z, r2=0.3 - i * 0.08, material=mat('porcelain'))
    eyes(0.5, -0.43, 0.16, r=0.08)
    export('insulated')


def leaper():
    reset()
    core = sphere(0.32, z=0.62, sub=1, material=mat('thorn'))
    rnd = random.Random(5)
    for i in range(10):
        a, b = rnd.uniform(0, math.tau), rnd.uniform(-0.6, 1.2)
        d = Vector((math.cos(a) * math.cos(b), math.sin(a) * math.cos(b), math.sin(b)))
        bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.08, radius2=0.0, depth=0.42, location=Vector((0, 0, 0.62)) + d * 0.38)
        c = bpy.context.active_object
        c.rotation_euler = d.to_track_quat('Z', 'Y').to_euler()
        finish(c, mat('felt_dark'))
    for sx in (-0.18, 0.18):
        bpy.ops.mesh.primitive_cylinder_add(vertices=4, radius=0.04, depth=0.6, location=(sx, 0.05, 0.26))
        leg = bpy.context.active_object
        leg.rotation_euler = (0.35, sx * 1.2, 0)
        finish(leg, mat('felt_dark'))
    eyes(0.7, -0.3, 0.1)
    export('leaper')


def leech():
    reset()
    for i in range(4):
        sphere(0.26 - i * 0.04, z=0.22, y=i * 0.26, sub=1, material=mat('slug'), scale=(1, 1.1, 0.8))
    torus(0.17, 0.06, z=0.22, material=mat('lilac', 1.5), major=10, minor=4).rotation_euler = (math.pi / 2, 0, 0)
    bpy.context.active_object.location.y = -0.22
    eyes(0.4, -0.12, 0.09, r=0.05)
    export('leech')


def gemmule():
    reset()
    for (x, y, z, r) in ((0, 0, 0.4, 0.3), (0.28, 0.1, 0.32, 0.22), (-0.24, 0.12, 0.34, 0.24), (0.02, -0.2, 0.66, 0.2)):
        sphere(r, x=x, y=y, z=z, sub=2, material=mat('lilac'))
    eyes(0.5, -0.27, 0.08, r=0.05)
    export('gemmule')


def spore():
    reset()
    sphere(0.2, z=0.25, sub=2, material=mat('lilac'))
    eyes(0.3, -0.17, 0.06, r=0.04)
    export('spore')


def mist():
    reset()
    rnd = random.Random(9)
    for i in range(6):
        a = i / 6 * math.tau
        s = sphere(rnd.uniform(0.3, 0.45), x=math.cos(a) * 0.4, y=math.sin(a) * 0.4, z=0.5 + rnd.uniform(-0.1, 0.15), sub=1, material=mat('felt'))
        jitter(s, 0.06, i)
    sphere(0.45, z=0.7, sub=2, material=mat('felt'))
    eyes(0.75, -0.42, 0.12)
    export('mist')


def bell():
    reset()
    # lathe profile of a bell, built ring by ring
    prof = [(0.0, 2.6), (0.45, 2.55), (0.75, 2.3), (0.85, 1.8), (0.95, 1.2), (1.15, 0.6), (1.45, 0.2), (1.55, 0.05)]
    n = 18
    bm = bmesh.new()
    rings = []
    for r, z in prof:
        rings.append([bm.verts.new((math.cos(i / n * math.tau) * r, math.sin(i / n * math.tau) * r, z)) for i in range(n)])
    for a, b in zip(rings, rings[1:]):
        for i in range(n):
            j = (i + 1) % n
            bm.faces.new((a[i], b[i], b[j], a[j]))
    me = bpy.data.meshes.new('bell')
    bm.to_mesh(me)
    o = bpy.data.objects.new('bell', me)
    bpy.context.collection.objects.link(o)
    finish(o, mat('bronze'))
    torus(1.5, 0.1, z=0.1, material=mat('brass'), major=18, minor=4)
    torus(0.92, 0.06, z=1.3, material=mat('brass'), major=18, minor=4)
    sphere(0.32, z=0.25, sub=2, material=mat('milk', 3.0), name='clapper_eye')
    # crack
    bpy.ops.mesh.primitive_cube_add(size=1, location=(0.0, -0.93, 1.5))
    c = bpy.context.active_object
    c.scale = (0.05, 0.05, 0.6)
    c.rotation_euler = (0, 0.3, 0)
    finish(c, mat('glass_cyan', 2.0))
    export('bell')


def serpent_head():
    reset()
    sphere(0.5, z=0.5, sub=2, material=mat('eel'), scale=(0.9, 1.4, 0.7))
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.25, radius2=0.0, depth=0.7, location=(0, 0.4, 0.95))
    finish(bpy.context.active_object, mat('fin'))
    eyes(0.62, -0.5, 0.2, r=0.08)
    export('serpent_head')


def serpent_seg():
    reset()
    sphere(0.45, z=0.45, sub=2, material=mat('eel'), scale=(1, 0.9, 0.7))
    bpy.ops.mesh.primitive_cone_add(vertices=4, radius1=0.2, radius2=0.0, depth=0.5, location=(0, 0, 0.86))
    finish(bpy.context.active_object, mat('fin'))
    torus(0.38, 0.04, z=0.45, material=mat('glass_cyan', 1.2), major=12, minor=3)
    export('serpent_seg')


def silencer():
    reset()
    cyl(0.95, 2.4, n=12, r2=0.32, material=mat('robe'), name='robe')
    sphere(0.42, z=2.55, sub=2, material=mat('robe'), name='hood')
    bpy.ops.mesh.primitive_cylinder_add(vertices=16, radius=0.3, depth=0.05, location=(0, -0.36, 2.52))
    face = bpy.context.active_object
    face.rotation_euler = (math.pi / 2, 0, 0)
    finish(face, mat('ink'))
    torus(0.3, 0.035, z=0, material=mat('milk', 3.0), major=16, minor=4)
    t = bpy.context.active_object
    t.rotation_euler = (math.pi / 2, 0, 0)
    t.location = (0, -0.39, 2.52)
    for sx in (-1, 1):
        bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=0.16, radius2=0.05, depth=1.4, location=(sx * 0.85, 0, 1.8))
        arm = bpy.context.active_object
        arm.rotation_euler = (0, sx * 1.1, 0)
        finish(arm, mat('robe'))
        sphere(0.1, x=sx * 1.45, z=2.15, sub=1, material=mat('milk', 2.0))
    export('silencer')


if __name__ == '__main__':
    for fn in (island, rock, beacon, pylon, veil, insulated, leaper, leech, gemmule, spore, mist, bell, serpent_head, serpent_seg, silencer):
        fn()
