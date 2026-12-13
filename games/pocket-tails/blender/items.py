"""Pocket Tails: hats and props modelled in Blender.   blender -b -P blender/items.py -- [--out models/items.glb]
Every node is named `wear_<id>` (hats, positioned around the head mount) or `prop_<id>` (scenery) so the game can swap them in for its procedural
stand-ins. Positions below are written in GAME space (x right, y up, z toward the camera, front = -z) and converted to Blender's Z-up on the way in.
Flat colours only (one material per colour: the game re-skins them with its toon shader)."""
import bpy, bmesh, math, os, sys
from mathutils import Vector

HERE = os.path.dirname(os.path.abspath(__file__))
argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
OUT = argv[argv.index('--out') + 1] if '--out' in argv else os.path.join(HERE, '..', 'models', 'items.glb')

bpy.ops.wm.read_factory_settings(use_empty=True)
MATS = {}
def mat(hexcol):
    if hexcol not in MATS:
        m = bpy.data.materials.new('c' + hexcol.strip('#')); m.use_nodes = True
        r, g, b = (int(hexcol[i:i + 2], 16) / 255 for i in (1, 3, 5))
        lin = lambda c: ((c + 0.055) / 1.055) ** 2.4 if c > 0.04045 else c / 12.92
        bsdf = m.node_tree.nodes['Principled BSDF']; bsdf.inputs['Base Color'].default_value = (lin(r), lin(g), lin(b), 1); bsdf.inputs['Roughness'].default_value = 0.85
        MATS[hexcol] = m
    return MATS[hexcol]
def G(p): return Vector((p[0], -p[2], p[1]))                     # game -> blender

class Item:
    def __init__(self, name): self.parts = []; self.name = name
    def _add(self, obj, col, pos, rot=(0, 0, 0), smooth=True):
        obj.location = G(pos); obj.rotation_euler = (rot[0], -rot[2], rot[1]) if rot else (0, 0, 0)
        obj.data.materials.append(mat(col))
        if smooth:
            for p in obj.data.polygons: p.use_smooth = True
        self.parts.append(obj); return obj
    def sphere(self, col, pos, size, rot=(0, 0, 0), seg=12):
        bpy.ops.mesh.primitive_uv_sphere_add(segments=seg, ring_count=max(8, seg // 2), radius=1); o = bpy.context.object
        o.scale = (size[0], size[2], size[1]); return self._add(o, col, pos, rot)
    def cyl(self, col, pos, radius, depth, rot=(0, 0, 0), seg=16, r2=None):
        if r2 is None: bpy.ops.mesh.primitive_cylinder_add(vertices=seg, radius=radius, depth=depth)
        else: bpy.ops.mesh.primitive_cone_add(vertices=seg, radius1=radius, radius2=r2, depth=depth)
        return self._add(bpy.context.object, col, pos, rot, smooth=seg > 8)
    def box(self, col, pos, size, rot=(0, 0, 0), bevel=0.012):
        bpy.ops.mesh.primitive_cube_add(size=1); o = bpy.context.object; o.scale = (size[0], size[2], size[1])
        bpy.ops.object.transform_apply(scale=True)
        m = o.modifiers.new('b', 'BEVEL'); m.width = bevel; m.segments = 2; bpy.ops.object.modifier_apply(modifier='b')
        return self._add(o, col, pos, rot, smooth=False)
    def torus(self, col, pos, major, minor, rot=(0, 0, 0)):
        bpy.ops.mesh.primitive_torus_add(major_radius=major, minor_radius=minor, major_segments=22, minor_segments=7); return self._add(bpy.context.object, col, pos, rot)
    def done(self):
        for o in self.parts: o.select_set(True)
        bpy.context.view_layer.objects.active = self.parts[0]
        bpy.ops.object.join(); o = bpy.context.object; o.name = self.name; o.data.name = self.name
        bpy.ops.object.shade_smooth() if False else None
        return o

items = []
def make(name, fn):
    it = Item(name); fn(it); items.append(it.done())

# ---- hats (origin = top of the head, +y up, front -z)
def hat_party(i):
    i.cyl('#ff8fb4', (0, 0.08, 0), 0.078, 0.2, rot=(-0.15, 0, 0), r2=0.004, seg=16)
    for k in range(3): i.torus('#fff6f0', (0, 0.02 + k * 0.05, 0.0), 0.062 - k * 0.02, 0.006, rot=(math.pi / 2 - 0.15, 0, 0))
    i.sphere('#fff6e6', (0, 0.19, 0.015), (0.03, 0.03, 0.03))
def hat_crown(i):
    i.cyl('#ffd45c', (0, 0.03, 0), 0.075, 0.05, seg=16)
    for k in range(5):
        a = k / 5 * math.tau; x, z = math.cos(a) * 0.068, math.sin(a) * 0.068
        i.cyl('#ffd45c', (x, 0.085, z), 0.02, 0.07, r2=0.003, seg=8); i.sphere('#ff6b8b' if k % 2 else '#7fd8ff', (x, 0.125, z), (0.012, 0.012, 0.012), seg=10)
    i.torus('#e8b22c', (0, 0.012, 0), 0.075, 0.008, rot=(math.pi / 2, 0, 0))
def hat_bow(i):
    for s in (-1, 1): i.sphere('#ff7aa8', (s * 0.058, 0.02, 0), (0.055, 0.04, 0.034), rot=(0, 0, s * 0.35))
    i.sphere('#ff5c92', (0, 0.02, 0), (0.026, 0.026, 0.026))
def hat_flower(i):
    for k in range(7):
        a = k / 7 * math.tau; i.sphere('#ffffff', (math.cos(a) * 0.045, 0.025, math.sin(a) * 0.045), (0.032, 0.014, 0.025), rot=(0, -a, 0))
    i.sphere('#ffb62e', (0, 0.03, 0), (0.026, 0.02, 0.026))
def hat_beret(i):
    i.sphere('#7a8cff', (0.01, 0.025, 0), (0.115, 0.045, 0.115), rot=(0, 0, 0.12)); i.cyl('#5f70e0', (0.01, 0.07, 0), 0.01, 0.03, seg=8)
    i.torus('#5f70e0', (0.01, 0.005, 0), 0.1, 0.008, rot=(math.pi / 2, 0, 0.1))
def hat_woolly(i):
    i.sphere('#e8554f', (0, 0.02, 0), (0.1, 0.09, 0.1))
    i.torus('#fff6f0', (0, 0.0, 0), 0.093, 0.024, rot=(math.pi / 2, 0, 0)); i.sphere('#fff6f0', (0, 0.115, 0), (0.035, 0.035, 0.035))
def hat_sunny(i):
    i.cyl('#ffd45c', (0, 0.0, 0), 0.175, 0.01, seg=24); i.sphere('#ffd45c', (0, 0.02, 0), (0.085, 0.07, 0.085)); i.torus('#ff8f6b', (0, 0.02, 0), 0.087, 0.009, rot=(math.pi / 2, 0, 0))
def hat_leaf(i):
    cols = ['#f0883e', '#e0572f', '#ffc24a']
    for k in range(7):
        a = k / 7 * math.tau; i.sphere(cols[k % 3], (math.cos(a) * 0.072, 0.02, math.sin(a) * 0.072), (0.045, 0.01, 0.026), rot=(0, -a, 0.2))
for n, f in [('hat_party', hat_party), ('hat_crown', hat_crown), ('hat_bow', hat_bow), ('hat_flower', hat_flower), ('hat_beret', hat_beret), ('hat_woolly', hat_woolly), ('hat_sunny', hat_sunny), ('hat_leaf', hat_leaf)]:
    make('wear_' + n, f)

# ---- props (origin on the ground, front -z)
def egg_basket(i):
    i.cyl('#d9b98c', (0, 0.06, 0), 0.15, 0.12, seg=20, r2=0.19)
    for k in range(3): i.torus('#c19a6b', (0, 0.03 + k * 0.035, 0), 0.165 + k * 0.012, 0.007, rot=(math.pi / 2, 0, 0))
    i.torus('#c19a6b', (0, 0.12, 0), 0.19, 0.016, rot=(math.pi / 2, 0, 0)); i.sphere('#fff6e6', (0, 0.1, 0), (0.17, 0.035, 0.17))
    i.sphere('#fff8ee', (0, 0.25, 0), (0.115, 0.15, 0.115)); i.sphere('#ffb3c6', (0.045, 0.29, -0.09), (0.03, 0.025, 0.014)); i.sphere('#9fd3ff', (-0.05, 0.24, -0.1), (0.025, 0.03, 0.014))
def chest(i):
    i.box('#c9976a', (0, 0.1, 0), (0.34, 0.2, 0.22))
    i.cyl('#b8824f', (0, 0.2, 0), 0.11, 0.34, rot=(0, 0, math.pi / 2), seg=16); 
    for s in (-1, 1): i.box('#e8b22c', (s * 0.11, 0.15, 0), (0.035, 0.31, 0.235), bevel=0.006)
    i.box('#ffd45c', (0, 0.15, -0.118), (0.06, 0.075, 0.02)); i.sphere('#fff0a8', (0, 0.29, 0), (0.045, 0.045, 0.045))
def pond_duck(i):
    i.sphere('#ffe066', (0, 0.08, 0), (0.13, 0.1, 0.17)); i.sphere('#ffe066', (0, 0.2, -0.1), (0.085, 0.085, 0.085)); i.sphere('#ffd23f', (0, 0.09, 0.14), (0.05, 0.05, 0.07))
    i.cyl('#ff9f6b', (0, 0.19, -0.19), 0.03, 0.06, rot=(-math.pi / 2, 0, 0), r2=0.012, seg=12)
    for s in (-1, 1): i.sphere('#2a1a24', (s * 0.036, 0.22, -0.162), (0.013, 0.013, 0.013), seg=8); i.sphere('#ffd23f', (s * 0.11, 0.1, 0.0), (0.03, 0.065, 0.1), rot=(0, 0, s * 0.25))
def lily(i):
    i.cyl('#6ec58c', (0, 0.01, 0), 0.23, 0.016, seg=24)
    for k in range(5): a = k / 5 * math.tau; i.sphere('#ffb3c6', (0.05 + math.cos(a) * 0.025, 0.045, math.sin(a) * 0.025), (0.03, 0.045, 0.012), rot=(0, -a, 0.5))
    i.sphere('#ffe066', (0.05, 0.05, 0), (0.014, 0.014, 0.014), seg=8)
for n, f in [('egg_basket', egg_basket), ('chest', chest), ('pond_duck', pond_duck), ('lily', lily)]:
    make('prop_' + n, f)

bpy.ops.object.select_all(action='DESELECT')
for o in items: o.select_set(True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', use_selection=True, export_apply=True, export_yup=True, export_materials='EXPORT', export_animations=False, export_cameras=False, export_lights=False)
print('EXPORTED', OUT, os.path.getsize(OUT), 'bytes', len(items), 'nodes')
