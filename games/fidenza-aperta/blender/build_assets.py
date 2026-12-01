"""
FIDENZA APERTA — every character, vehicle, prop and interior of the game,
modelled from code in Blender. Nothing is downloaded: shapes, colours and
animations are all written here.

Interactive (Blender open, e.g. through the MCP add-on):
    exec(open(path).read(), {'__file__': path, '__name__': '__main__'})
    # or one group only: {..., 'ONLY': 'personaggi'}
Headless:
    blender -b --factory-startup --python games/fidenza-aperta/blender/build_assets.py

Writes (then packed by scripts/pack.mjs into ../models/):
    personaggi.raw.glb   one skeleton, every character mesh skinned to it,
                         and the animations they share
    veicoli.raw.glb      cars, bikes, the tractor, the ultralight, the balloon
                         and the props of the town (stalls, stage, rings…)
    interni.raw.glb      the rooms you can walk into: bar, osteria, officina,
                         casa and the nave of the Duomo

Blender axes: X east, Y north, Z up; characters and vehicles face -Y, which
glTF (Y up) turns into +Z, the way the game expects them.
"""
import bpy, bmesh, math, os
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
ONLY = globals().get('ONLY')


# ------------------------------------------------------------------ scene
def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions,
                 bpy.data.cameras, bpy.data.lights, bpy.data.images):
        for d in list(coll):
            coll.remove(d)
    for c in list(bpy.data.collections):
        bpy.data.collections.remove(c)


MATS = {}


def mat(name, hexcol, rough=0.85, metal=0.0, emit=None):
    """One flat colour. The game reads base colour (and emission for lamps
    and screens) and lights everything with its own sun."""
    if name in MATS:
        return MATS[name]
    m = bpy.data.materials.new(name)
    if hasattr(m, 'use_nodes') and not m.use_nodes:
        m.use_nodes = True
    b = m.node_tree.nodes.get('Principled BSDF')
    h = hexcol.lstrip('#')
    if len(h) == 3:
        h = ''.join(ch * 2 for ch in h)
    rgb = [int(h[i:i + 2], 16) / 255 for i in (0, 2, 4)]
    lin = [c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in rgb]
    b.inputs['Base Color'].default_value = (*lin, 1)
    b.inputs['Roughness'].default_value = rough
    b.inputs['Metallic'].default_value = metal
    if emit:
        b.inputs['Emission Color'].default_value = (*lin, 1)
        b.inputs['Emission Strength'].default_value = emit
    m.diffuse_color = (*lin, 1)
    MATS[name] = m
    return m


class Part:
    """A bmesh being filled with primitives, each with a material slot and,
    for characters, the bone that moves it."""

    def __init__(self):
        self.bm = bmesh.new()
        self.slots = []
        self.dl = self.bm.verts.layers.deform.verify()

    def slot(self, m):
        if m not in self.slots:
            self.slots.append(m)
        return self.slots.index(m)

    def _finish(self, geom_verts, faces, m, bone, smooth):
        i = self.slot(m)
        for f in faces:
            f.material_index = i
            f.smooth = smooth
        if bone is not None:
            for v in geom_verts:
                v[self.dl][bone] = 1.0

    def box(self, c, size, m, bone=None, rot=None, smooth=False, bevel=0.0):
        r = bmesh.ops.create_cube(self.bm, size=1.0)
        vs = r['verts']
        M = Matrix.Translation(Vector(c)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((*size, 1))
        bmesh.ops.transform(self.bm, matrix=M, verts=vs)
        faces = list({f for v in vs for f in v.link_faces})
        if bevel:
            edges = list({e for v in vs for e in v.link_edges})
            res = bmesh.ops.bevel(self.bm, geom=edges, offset=bevel, segments=1, affect='EDGES', profile=0.5)
            vs = list({v for v in vs if v.is_valid} | set(res['verts']))
            faces = list({f for v in vs for f in v.link_faces})
        self._finish(vs, faces, m, bone, smooth)
        return vs

    def ball(self, c, rad, m, bone=None, seg=(10, 7), smooth=True, rot=None):
        r = bmesh.ops.create_uvsphere(self.bm, u_segments=seg[0], v_segments=seg[1], radius=1.0)
        vs = r['verts']
        rx, ry, rz = rad if isinstance(rad, (tuple, list)) else (rad, rad, rad)
        M = Matrix.Translation(Vector(c)) @ (rot or Matrix.Identity(4)) @ Matrix.Diagonal((rx, ry, rz, 1))
        bmesh.ops.transform(self.bm, matrix=M, verts=vs)
        self._finish(vs, list({f for v in vs for f in v.link_faces}), m, bone, smooth)
        return vs

    def tube(self, a, b, r0, r1, m, bone=None, seg=8, smooth=True, caps=True, squash=1.0):
        """A frustum from point a (radius r0) to b (radius r1)."""
        a, b = Vector(a), Vector(b)
        axis = (b - a)
        q = axis.to_track_quat('Z', 'Y').to_matrix().to_4x4()
        bm = self.bm
        rings = []
        for p, r in ((a, r0), (b, r1)):
            ring = []
            for k in range(seg):
                t = 2 * math.pi * k / seg
                local = Vector((math.cos(t) * r, math.sin(t) * r * squash, 0))
                ring.append(bm.verts.new(p + (q @ local.to_4d()).to_3d()))
            rings.append(ring)
        faces = []
        for k in range(seg):
            k2 = (k + 1) % seg
            faces.append(bm.faces.new((rings[0][k], rings[0][k2], rings[1][k2], rings[1][k])))
        if caps:
            faces.append(bm.faces.new(list(reversed(rings[0]))))
            faces.append(bm.faces.new(rings[1]))
        vs = rings[0] + rings[1]
        bmesh.ops.recalc_face_normals(bm, faces=faces)
        self._finish(vs, faces, m, bone, smooth)
        return vs

    def cyl(self, c, r, h, m, axis='Z', seg=12, bone=None, smooth=False):
        c = Vector(c)
        d = {'X': Vector((h / 2, 0, 0)), 'Y': Vector((0, h / 2, 0)), 'Z': Vector((0, 0, h / 2))}[axis]
        return self.tube(c - d, c + d, r, r, m, bone, seg, smooth)

    def quad(self, pts, m, smooth=False):
        vs = [self.bm.verts.new(p) for p in pts]
        f = self.bm.faces.new(vs)
        self._finish(vs, [f], m, None, smooth)
        return f

    def to_object(self, name, coll, parent=None):
        me = bpy.data.meshes.new(name)
        self.bm.normal_update()
        self.bm.to_mesh(me)
        self.bm.free()
        for m in self.slots:
            me.materials.append(m)
        ob = bpy.data.objects.new(name, me)
        coll.objects.link(ob)
        if parent:
            ob.parent = parent
        return ob


def new_coll(name):
    c = bpy.data.collections.new(name)
    bpy.context.scene.collection.children.link(c)
    return c


def empty(name, coll, loc=(0, 0, 0), parent=None, size=0.3, **extras):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    e.empty_display_size = size
    for k, v in extras.items():
        e[k] = v
    coll.objects.link(e)
    if parent:
        e.parent = parent
    return e


def export(path, objects, animations=False):
    bpy.ops.object.select_all(action='DESELECT') if bpy.context.mode == 'OBJECT' else None
    for o in bpy.context.scene.objects:
        o.select_set(o in objects)
    opts = dict(filepath=path, export_format='GLB', export_extras=True, export_yup=True, export_apply=True,
                export_cameras=False, export_lights=False, use_selection=True, export_materials='EXPORT')
    if animations:
        opts.update(export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
                    export_force_sampling=True, export_frame_range=False, export_anim_single_armature=True)
    else:
        opts.update(export_animations=False)
    try:
        bpy.ops.export_scene.gltf(**opts)
    except TypeError:
        opts.pop('export_anim_single_armature', None)
        bpy.ops.export_scene.gltf(**opts)
    return round(os.path.getsize(path) / 1024)


# ================================================================== PERSONAGGI
# One skeleton for everybody: (name, head, tail, parent). Heights in metres.
BONES = [
    ('hips', (0, 0, 0.92), (0, 0, 1.08), None),
    ('spine', (0, 0, 1.08), (0, 0, 1.30), 'hips'),
    ('chest', (0, 0, 1.30), (0, 0, 1.46), 'spine'),
    ('head', (0, 0, 1.47), (0, 0, 1.80), 'chest'),
    ('arm.L', (0.21, 0, 1.40), (0.24, 0, 1.13), 'chest'),
    ('fore.L', (0.24, 0, 1.13), (0.26, 0, 0.88), 'arm.L'),
    ('arm.R', (-0.21, 0, 1.40), (-0.24, 0, 1.13), 'chest'),
    ('fore.R', (-0.24, 0, 1.13), (-0.26, 0, 0.88), 'arm.R'),
    ('thigh.L', (0.10, 0, 0.92), (0.11, 0, 0.50), 'hips'),
    ('shin.L', (0.11, 0, 0.50), (0.11, 0, 0.09), 'thigh.L'),
    ('thigh.R', (-0.10, 0, 0.92), (-0.11, 0, 0.50), 'hips'),
    ('shin.R', (-0.11, 0, 0.50), (-0.11, 0, 0.09), 'thigh.R'),
]
BI = {b[0]: i for i, b in enumerate(BONES)}

SKIN = ['#f1c7a5', '#e0ac85', '#c98e66', '#9c6644', '#6f4630']


def body(P, s):
    """Builds a whole person into Part P from a spec dict s. Every shape is
    tied to one bone, so the meshes move rigidly with the skeleton."""
    skin, top, bot = s['skin'], s['top'], s['bottom']
    shoes, hair = s['shoes'], s.get('hair')
    w = s.get('build', 1.0)                       # shoulders and belly
    fem = s.get('fem', False)
    sh = 0.19 * w * (0.92 if fem else 1)
    # torso and hips
    P.tube((0, 0, 0.90), (0, 0, 1.10), 0.15 * w, 0.14 * w, bot, BI['hips'], squash=0.75)
    P.tube((0, 0, 1.06), (0, 0, 1.30), 0.15 * w, sh, top, BI['spine'], squash=0.72)
    P.tube((0, 0, 1.28), (0, 0, 1.46), sh, 0.12, top, BI['chest'], squash=0.7)
    if s.get('belly'):
        P.ball((0, -0.06, 1.12), (0.16 * w, 0.14, 0.15), top, BI['spine'])
    # neck and head
    P.tube((0, 0, 1.44), (0, 0, 1.53), 0.055, 0.05, skin, BI['head'])
    hz = 1.64
    P.ball((0, 0, hz), (0.125, 0.135, 0.15), skin, BI['head'], seg=(12, 9))
    P.ball((0.122, 0.0, hz), (0.02, 0.03, 0.04), skin, BI['head'], seg=(6, 4))
    P.ball((-0.122, 0.0, hz), (0.02, 0.03, 0.04), skin, BI['head'], seg=(6, 4))
    eye = mat('occhi', '#1d1b1e', 0.4)
    white = mat('bianco_occhi', '#f6f4ef', 0.5)
    for x in (0.045, -0.045):
        P.ball((x, -0.118, hz + 0.018), (0.026, 0.012, 0.022), white, BI['head'], seg=(8, 5))
        P.ball((x, -0.128, hz + 0.016), (0.014, 0.008, 0.016), eye, BI['head'], seg=(6, 4))
        P.box((x, -0.123, hz + 0.058), (0.05, 0.012, 0.012), mat('sopracciglia', '#3b2a20'), BI['head'])
    P.box((0, -0.138, hz - 0.012), (0.03, 0.04, 0.05), skin, BI['head'], bevel=0.008)
    P.box((0, -0.122, hz - 0.068), (0.06, 0.01, 0.012), mat('bocca', '#8a3b36'), BI['head'])
    # arms and hands
    for side, x in (('L', 1), ('R', -1)):
        sleeve = s.get('sleeve', top)
        P.tube((x * 0.21, 0, 1.41), (x * 0.24, 0, 1.12), 0.064 * w, 0.056, sleeve, BI['arm.' + side])
        fore = s.get('forearm', sleeve if s.get('long', True) else skin)
        P.tube((x * 0.24, 0, 1.13), (x * 0.26, 0, 0.92), 0.054, 0.046, fore, BI['fore.' + side])
        P.ball((x * 0.262, -0.01, 0.875), (0.045, 0.035, 0.055), skin, BI['fore.' + side], seg=(8, 6))
        P.ball((x * 0.2, 0, 1.39), 0.062 * w, sleeve, BI['arm.' + side], seg=(8, 6))
        # legs
        leg = bot if not s.get('shorts') else skin
        P.tube((x * 0.10, 0, 0.93), (x * 0.11, 0, 0.50), 0.092, 0.07, bot, BI['thigh.' + side])
        P.tube((x * 0.11, 0, 0.51), (x * 0.11, 0, 0.12), 0.066, 0.052, leg, BI['shin.' + side])
        P.box((x * 0.11, -0.04, 0.055), (0.11, 0.26, 0.1), shoes, BI['shin.' + side], bevel=0.02)
        if s.get('shorts'):
            P.tube((x * 0.105, 0, 0.62), (x * 0.11, 0, 0.47), 0.072, 0.062, bot, BI['thigh.' + side])
    # skirt or long coat hang from the hips and do not follow the legs
    if s.get('skirt'):
        P.tube((0, 0, 0.98), (0, 0, s.get('skirt_to', 0.52)), 0.155, 0.22, s['skirt'], BI['hips'], seg=12, squash=0.8)
    if s.get('coat'):
        P.tube((0, 0, 1.44), (0, 0, 1.0), 0.16 * w, 0.18 * w, s['coat'], BI['chest'], seg=12, squash=0.75)
        P.tube((0, 0, 1.02), (0, 0, s.get('coat_to', 0.16)), 0.18 * w, 0.27, s['coat'], BI['hips'], seg=12, squash=0.8)
    if s.get('apron'):
        P.box((0, -0.125 * w, 0.86), (0.28, 0.02, 0.5), s['apron'], BI['hips'])
        P.box((0, -0.105 * w, 1.24), (0.22, 0.02, 0.22), s['apron'], BI['spine'])
    # hair styles
    hs = s.get('hairstyle', 'short')
    if hs != 'bald' and hair:
        P.ball((0, 0.012, hz + 0.045), (0.135, 0.145, 0.125), hair, BI['head'], seg=(12, 7))
        if hs in ('long', 'bob', 'bun', 'ponytail'):
            P.ball((0, 0.05, hz - 0.03), (0.14, 0.11, 0.13 if hs == 'bob' else 0.11), hair, BI['head'])
        if hs == 'long':
            P.box((0, 0.075, hz - 0.13), (0.25, 0.08, 0.28), hair, BI['head'], bevel=0.03)
        if hs == 'bun':
            P.ball((0, 0.11, hz + 0.08), 0.065, hair, BI['head'])
        if hs == 'ponytail':
            P.tube((0, 0.13, hz + 0.03), (0, 0.19, hz - 0.2), 0.04, 0.02, hair, BI['head'])
        if hs == 'quiff':
            P.ball((0, -0.06, hz + 0.13), (0.09, 0.07, 0.05), hair, BI['head'])
        if hs == 'messy':
            for k in range(5):
                a = k * 1.25
                P.ball((math.cos(a) * 0.08, math.sin(a) * 0.08, hz + 0.15), 0.045, hair, BI['head'], seg=(6, 4))
    if hs == 'bald' and hair:
        P.ball((0, 0.03, hz - 0.01), (0.13, 0.12, 0.08), hair, BI['head'])
    if s.get('beard'):
        P.ball((0, -0.07, hz - 0.07), (0.11, 0.08, 0.08), s['beard'], BI['head'])
    if s.get('mustache'):
        P.box((0, -0.135, hz - 0.045), (0.09, 0.02, 0.022), s['mustache'], BI['head'], bevel=0.008)
    if s.get('glasses'):
        g = s['glasses']
        for x in (0.045, -0.045):
            P.box((x, -0.135, hz + 0.018), (0.055, 0.008, 0.04), g, BI['head'])
        P.box((0, -0.136, hz + 0.022), (0.04, 0.006, 0.008), g, BI['head'])
    # hats and gear
    hat = s.get('hat')
    if hat == 'cap':
        P.ball((0, 0.01, hz + 0.08), (0.14, 0.15, 0.1), s['hatcol'], BI['head'], seg=(12, 6))
        P.box((0, -0.15, hz + 0.065), (0.2, 0.12, 0.015), s['hatcol'], BI['head'])
    if hat == 'helmet':
        P.ball((0, 0.01, hz + 0.07), (0.15, 0.17, 0.13), s['hatcol'], BI['head'], seg=(12, 7))
        for k in (-1, 0, 1):
            P.box((k * 0.05, 0.0, hz + 0.19), (0.025, 0.2, 0.02), mat('casco_vent', '#222428'), BI['head'])
    if hat == 'vigile':
        P.cyl((0, 0, hz + 0.12), 0.15, 0.08, s['hatcol'], seg=14, bone=BI['head'])
        P.box((0, -0.12, hz + 0.075), (0.2, 0.1, 0.015), mat('visiera', '#15171c'), BI['head'])
        P.cyl((0, -0.135, hz + 0.12), 0.025, 0.01, mat('stemma', '#d9b545', 0.4, 0.6), axis='Y', bone=BI['head'])
    if hat == 'aviator':
        P.ball((0, 0.01, hz + 0.04), (0.145, 0.155, 0.14), s['hatcol'], BI['head'], seg=(12, 7))
        for x in (0.05, -0.05):
            P.cyl((x, -0.115, hz + 0.115), 0.035, 0.03, mat('occhialoni', '#9fd4e6', 0.2, 0.3), axis='Y', bone=BI['head'])
    if hat == 'beret':
        P.ball((0.02, 0.0, hz + 0.12), (0.15, 0.15, 0.05), s['hatcol'], BI['head'])
    if s.get('scarf'):
        P.tube((0, 0, 1.47), (0, 0, 1.40), 0.1, 0.12, s['scarf'], BI['chest'])
        P.box((0.06, -0.1, 1.28), (0.06, 0.02, 0.2), s['scarf'], BI['chest'])
    if s.get('tie'):
        P.box((0, -0.108, 1.28), (0.04, 0.012, 0.25), s['tie'], BI['chest'])
    if s.get('collar'):
        P.box((0, -0.108, 1.43), (0.05, 0.015, 0.03), s['collar'], BI['chest'])
    if s.get('backpack'):
        P.box((0, 0.17, 1.2), (0.34, 0.2, 0.36), s['backpack'], BI['chest'], bevel=0.03)
        P.box((0, 0.275, 1.22), (0.2, 0.012, 0.1), mat('zaino_logo', '#fff6e0', emit=0.4), BI['chest'])
    if s.get('belt'):
        P.tube((0, 0, 1.0), (0, 0, 1.05), 0.158 * w, 0.158 * w, s['belt'], BI['hips'], squash=0.76)
    if s.get('bag'):
        P.box((0.19, 0.02, 0.98), (0.07, 0.22, 0.2), s['bag'], BI['hips'], bevel=0.02)
    if s.get('vest'):
        P.tube((0, 0, 1.08), (0, 0, 1.38), 0.16 * w, sh + 0.01, s['vest'], BI['spine'], squash=0.74)
    # a slightly big head reads better from the street camera
    k = s.get('headscale', 1.14)
    pivot = Vector((0, 0, 1.47))
    for v in P.bm.verts:
        if BI['head'] in v[P.dl]:
            v.co = pivot + (v.co - pivot) * k


def npc_mats():
    return dict(skin=mat('npc_skin', '#e0ac85', 0.7), top=mat('npc_top', '#5577aa'), bottom=mat('npc_bottom', '#39404d'),
                shoes=mat('npc_shoes', '#2b2b2e'), hair=mat('npc_hair', '#3b2a20', 0.7), accent=mat('npc_accent', '#c04a3a'))


def characters():
    c = lambda n, h, r=0.8: mat(n, h, r)
    N = npc_mats()
    return {
        # the player: a delivery rider with the cube backpack of the bar
        'nico': dict(skin=c('nico_pelle', SKIN[1], .7), top=c('nico_felpa', '#e8732c'), bottom=c('nico_jeans', '#2f4466'),
                     shoes=c('nico_scarpe', '#f2f0ea'), hair=c('nico_capelli', '#4a3020', .7), hairstyle='messy',
                     backpack=c('nico_zaino', '#1f9e8f')),
        'rina': dict(skin=c('rina_pelle', SKIN[0], .7), top=c('rina_golf', '#8c2f39'), bottom=c('rina_gonna', '#3e3a46'),
                     skirt=c('rina_gonna', '#3e3a46'), shoes=c('rina_scarpe', '#3a2a24'), hair=c('rina_capelli', '#c9c6c2', .7),
                     hairstyle='bun', glasses=c('rina_occhiali', '#7a1f2a', .4), apron=c('rina_grembiule', '#f3efe6'), fem=True, build=1.05),
        'bruno': dict(skin=c('bruno_pelle', SKIN[2], .7), top=c('bruno_tuta', '#2f5d8a'), bottom=c('bruno_tuta', '#2f5d8a'),
                      shoes=c('bruno_scarpe', '#232323'), hair=c('bruno_capelli', '#2a2420', .7), beard=c('bruno_barba', '#2a2420', .9),
                      hat='cap', hatcol=c('bruno_cappello', '#c33a2c'), build=1.18, belly=True, long=False),
        'giada': dict(skin=c('giada_pelle', SKIN[3], .7), top=c('giada_maglia', '#16a39a'), bottom=c('giada_pantaloncini', '#1b1d22'),
                      shorts=True, shoes=c('giada_scarpe', '#f5d33b'), hair=c('giada_capelli', '#141214', .7), hairstyle='ponytail',
                      hat='helmet', hatcol=c('giada_casco', '#f5d33b', .4), fem=True, long=False, build=0.92),
        'ermes': dict(skin=c('ermes_pelle', SKIN[0], .7), top=c('ermes_tonaca', '#17171b'), bottom=c('ermes_tonaca', '#17171b'),
                      coat=c('ermes_tonaca', '#17171b'), collar=c('ermes_collare', '#f8f8f4'), shoes=c('ermes_scarpe', '#111'),
                      hair=c('ermes_capelli', '#b9b6b1', .7), hairstyle='bald', glasses=c('ermes_occhiali', '#a3a3a3', .3, ), build=1.08, belly=True),
        'valcavi': dict(skin=c('valcavi_pelle', SKIN[1], .7), top=c('valcavi_giacca', '#55585f', .6), bottom=c('valcavi_pantaloni', '#4a4d54', .6),
                        shoes=c('valcavi_scarpe', '#150f0c', .3), hair=c('valcavi_capelli', '#111012', .3), hairstyle='quiff',
                        tie=c('valcavi_cravatta', '#b0182b', .5), glasses=c('valcavi_occhiali', '#0d0d10', .2), collar=c('valcavi_camicia', '#f2f4f7')),
        'tullio': dict(skin=c('tullio_pelle', SKIN[1], .7), top=c('tullio_giubbotto', '#6b4026', .55), bottom=c('tullio_pantaloni', '#6d6a55'),
                       shoes=c('tullio_stivali', '#2d1d14', .4), hair=c('tullio_capelli', '#e3e0da', .7), mustache=c('tullio_baffi', '#e3e0da', .9),
                       hat='aviator', hatcol=c('tullio_berretto', '#4a2c1a', .6), scarf=c('tullio_sciarpa', '#f4f1ea'), build=1.02),
        'vigile': dict(skin=c('vigile_pelle', SKIN[2], .7), top=c('vigile_divisa', '#1f2b45'), bottom=c('vigile_divisa', '#1f2b45'),
                       shoes=c('vigile_scarpe', '#0e0e10', .3), hair=c('vigile_capelli', '#2a2420', .7), hat='vigile',
                       hatcol=c('vigile_berretto', '#f5f6f8', .5), belt=c('vigile_cintura', '#f5f6f8', .4), build=1.06),
        'lalla': dict(skin=c('lalla_pelle', SKIN[0], .7), top=c('lalla_camicia', '#1c1c20'), bottom=c('lalla_pantaloni', '#26262b'),
                      shoes=c('lalla_scarpe', '#a8322f'), hair=c('lalla_capelli', '#b8412a', .7), hairstyle='bob',
                      apron=c('lalla_grembiule', '#285c3e'), fem=True, long=False),
        # people of the town: their colours are changed per person in the game
        'npc_uomo': dict(**N, hairstyle='short'),
        'npc_uomo_barba': dict(**N, hairstyle='bald', beard=N['hair'], build=1.12, belly=True),
        'npc_uomo_cappello': dict(**N, hairstyle='short', hat='beret', hatcol=N['accent'], vest=N['accent'], build=1.04),
        'npc_donna': dict(**N, hairstyle='long', fem=True, bag=N['accent']),
        'npc_donna_gonna': dict(**N, hairstyle='bun', fem=True, skirt=N['bottom'], skirt_to=0.45),
        'npc_donna_caschetto': dict(**N, hairstyle='bob', fem=True, glasses=N['shoes'], long=False),
        'npc_ragazzo': dict(**N, hairstyle='quiff', shorts=True, long=False, build=0.92),
    }


def armature(coll):
    arm = bpy.data.armatures.new('Rig')
    rig = bpy.data.objects.new('Rig', arm)
    coll.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for name, h, t, parent in BONES:
        b = arm.edit_bones.new(name)
        b.head, b.tail = h, t
        b.roll = 0
        if parent:
            b.parent = eb[parent]
            b.use_connect = False
        eb[name] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    for pb in rig.pose.bones:
        pb.rotation_mode = 'XYZ'
    return rig


def calibrate(rig):
    """For every bone: which euler axis and sign swings its tail forward
    (-Y) and which swings it outward, so the poses below read naturally."""
    cal = {}
    dg = bpy.context.evaluated_depsgraph_get
    for pb in rig.pose.bones:
        side = 1 if pb.name.endswith('.L') else -1 if pb.name.endswith('.R') else 0
        best = {}
        for ax in range(3):
            pb.rotation_euler = (0, 0, 0)
            bpy.context.view_layer.update()
            t0 = (rig.matrix_world @ pb.tail).copy()
            e = [0, 0, 0]
            e[ax] = 0.3
            pb.rotation_euler = e
            bpy.context.view_layer.update()
            d = (rig.matrix_world @ pb.tail) - t0
            best[ax] = d
        pb.rotation_euler = (0, 0, 0)
        fwd_ax = max(range(3), key=lambda a: abs(best[a].y))
        out_ax = max((a for a in range(3) if a != fwd_ax), key=lambda a: abs(best[a].x))
        cal[pb.name] = dict(fwd=(fwd_ax, -1 if best[fwd_ax].y > 0 else 1),
                            out=(out_ax, (1 if best[out_ax].x * (side or 1) > 0 else -1)))
    bpy.context.view_layer.update()
    return cal


def pose(rig, cal, spec, hips_z=0.0, hips_y=0.0):
    """spec: {bone: (forward_deg, outward_deg)}; everything else at rest."""
    for pb in rig.pose.bones:
        e = [0.0, 0.0, 0.0]
        f, o = spec.get(pb.name, (0, 0))
        ax, sg = cal[pb.name]['fwd']
        e[ax] += math.radians(f) * sg
        ax, sg = cal[pb.name]['out']
        e[ax] += math.radians(o) * sg
        pb.rotation_euler = e
    # bone space of the upright hips: y is up, z is forward (-Y in Blender)
    rig.pose.bones['hips'].location = (0, hips_z, hips_y)


def key(rig, frame):
    for pb in rig.pose.bones:
        pb.keyframe_insert('rotation_euler', frame=frame)
    rig.pose.bones['hips'].keyframe_insert('location', frame=frame)


def clip(rig, cal, name, frames):
    """frames: list of (frame, spec, hips_up, hips_fwd)."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    for fr, spec, up, fw in frames:
        pose(rig, cal, spec, up, fw)
        key(rig, fr)
    for fc in getattr(act, 'fcurves', []) or []:
        for k in fc.keyframe_points:
            k.interpolation = 'BEZIER'
    return act


def cycle(n, f):
    """n evenly spaced keys over a loop; f(t in 0..1) -> (spec, up, fwd).
    The last key repeats the first so the loop closes cleanly."""
    out = []
    for i in range(n + 1):
        t = (i % n) / n
        spec, up, fw = f(t)
        out.append((1 + i * 4, spec, up, fw))
    return out


def animations(rig, cal):
    S = math.sin
    T = 2 * math.pi

    def walk(t, amp=28, arm=22, lean=3, bob=0.03, knee=30, fore=12):
        a = S(T * t)
        return ({'thigh.L': (a * amp, 0), 'thigh.R': (-a * amp, 0),
                 'shin.L': (-max(0, -S(T * t + 1.2)) * knee - 4, 0), 'shin.R': (-max(0, S(T * t + 1.2)) * knee - 4, 0),
                 'arm.L': (-a * arm, 6), 'arm.R': (a * arm, 6), 'fore.L': (fore + max(0, -a) * fore, 0), 'fore.R': (fore + max(0, a) * fore, 0),
                 'spine': (lean, 0), 'head': (-lean / 2, 0)}, -bob + abs(S(T * t * 2 / 2)) * 0 + abs(math.cos(T * t)) * bob, 0)

    def idle(t):
        b = S(T * t)
        return ({'arm.L': (2 + b, 5), 'arm.R': (2 + b, 5), 'fore.L': (8, 0), 'fore.R': (8, 0), 'chest': (b * 1.2, 0),
                 'head': (b * 2, 0)}, b * 0.006, 0)

    SIT = {'thigh.L': (88, 4), 'thigh.R': (88, 4), 'shin.L': (-88, 0), 'shin.R': (-88, 0)}

    def sit(t):
        b = S(T * t)
        return ({**SIT, 'arm.L': (14, 6), 'arm.R': (14, 6), 'fore.L': (40, 0), 'fore.R': (40, 0), 'chest': (b, 0), 'head': (b * 2, 0)}, -0.40, 0.0)

    def drive(t):
        b = S(T * t)
        return ({**SIT, 'thigh.L': (75, 4), 'thigh.R': (75, 4), 'shin.L': (-60, 0), 'shin.R': (-60, 0),
                 'arm.L': (58, 8), 'arm.R': (58 + b * 3, 8), 'fore.L': (28, 0), 'fore.R': (28, 0), 'spine': (-8, 0), 'head': (8 + b, 0)}, -0.40, 0.0)

    def pedal(t):
        a = T * t
        return ({'thigh.L': (62 + S(a) * 26, 3), 'thigh.R': (62 - S(a) * 26, 3),
                 'shin.L': (-70 - S(a + 1.4) * 24, 0), 'shin.R': (-70 + S(a + 1.4) * 24, 0),
                 'arm.L': (62, 6), 'arm.R': (62, 6), 'fore.L': (10, 0), 'fore.R': (10, 0), 'spine': (24, 0), 'chest': (6, 0), 'head': (-22, 0)},
                -0.16, 0.0)

    def wave(t):
        b = S(T * t * 2)
        sp, up, fw = idle(t)
        sp.update({'arm.R': (10, 150), 'fore.R': (0, 0), 'fore.R': (20 + b * 25, 0), 'head': (-4, 0)})
        return sp, up, fw

    def talk(t):
        a, b = S(T * t), S(T * t * 2 + 1)
        return ({'arm.L': (22 + a * 12, 12 + b * 6), 'arm.R': (22 - a * 10, 14 - b * 5), 'fore.L': (60 + b * 20, 0), 'fore.R': (55 - a * 18, 0),
                 'chest': (a * 2, 0), 'head': (b * 5, 0)}, 0.0, 0)

    def cheer(t):
        a = S(T * t)
        return ({'arm.L': (8, 165 + a * 10), 'arm.R': (8, 165 - a * 10), 'fore.L': (8, 0), 'fore.R': (8, 0),
                 'thigh.L': (12 + max(0, a) * 18, 0), 'thigh.R': (12 + max(0, a) * 18, 0), 'shin.L': (-20 - max(0, a) * 30, 0), 'shin.R': (-20 - max(0, a) * 30, 0),
                 'head': (-10, 0)}, max(0.0, a) * 0.12, 0)

    def dance(t):
        a, b = S(T * t), S(T * t * 2)
        return ({'arm.L': (30 + a * 40, 30 + b * 20), 'arm.R': (30 - a * 40, 30 - b * 20), 'fore.L': (70, 0), 'fore.R': (70, 0),
                 'thigh.L': (max(0, a) * 30, 6), 'thigh.R': (max(0, -a) * 30, 6), 'shin.L': (-max(0, a) * 40, 0), 'shin.R': (-max(0, -a) * 40, 0),
                 'spine': (0, 0), 'chest': (b * 4, 0), 'head': (a * 8, 0)}, abs(b) * 0.05, 0)

    def drink(t):
        up = max(0.0, S(T * t)) ** 2
        sp, hz, fw = sit(t)
        sp.update({'arm.R': (30 + up * 30, 14), 'fore.R': (70 + up * 70, 0), 'head': (-up * 14, 0)})
        return sp, hz, fw

    def run(t):
        return walk(t, amp=48, arm=48, lean=12, bob=0.06, knee=80, fore=60)

    def sweep(t):  # the barista behind the counter, wiping
        a = S(T * t)
        sp, up, fw = idle(t)
        sp.update({'arm.R': (45 + a * 8, 18 + a * 18), 'fore.R': (40, 0), 'arm.L': (30, 6), 'fore.L': (60, 0), 'spine': (10, 0), 'head': (-6, 0)})
        return sp, up, fw

    clips = [('idle', 12, idle), ('walk', 8, walk), ('run', 8, run), ('sit', 6, sit), ('drive', 6, drive),
             ('pedal', 8, pedal), ('wave', 8, wave), ('talk', 8, talk), ('cheer', 8, cheer), ('dance', 8, dance),
             ('drink', 12, drink), ('sweep', 8, sweep)]
    for name, n, f in clips:
        clip(rig, cal, name, cycle(n, f))
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.rotation_euler = (0, 0, 0)
        pb.location = (0, 0, 0)
    return [c[0] for c in clips]


def build_personaggi():
    reset()
    MATS.clear()
    coll = new_coll('Personaggi')
    rig = armature(coll)
    meshes = []
    for name, spec in characters().items():
        P = Part()
        body(P, spec)
        ob = P.to_object('char_' + name, coll)
        for b in BONES:
            ob.vertex_groups.new(name=b[0])
        mod = ob.modifiers.new('Rig', 'ARMATURE')
        mod.object = rig
        ob.parent = rig
        ob['character'] = name
        meshes.append(ob)
    cal = calibrate(rig)
    clips = animations(rig, cal)
    kb = export(os.path.join(HERE, 'personaggi.raw.glb'), [rig] + meshes, animations=True)
    return {'characters': len(meshes), 'clips': clips, 'kB': kb, 'tris': {m.name: sum(len(p.vertices) - 2 for p in m.data.polygons) for m in meshes[:3]}}


# ================================================================== VEICOLI E OGGETTI
def hull(P, bot, top, z0, z1, m, smooth=False):
    """A box whose bottom rectangle bot=(x0,x1,y0,y1) at z0 and top rectangle
    top at z1 differ: car cabins, roofs, hoods, the stage."""
    bm = P.bm
    (a0, a1, b0, b1), (c0, c1, d0, d1) = bot, top
    v = [bm.verts.new(p) for p in ((a0, b0, z0), (a1, b0, z0), (a1, b1, z0), (a0, b1, z0),
                                    (c0, d0, z1), (c1, d0, z1), (c1, d1, z1), (c0, d1, z1))]
    F = [(0, 3, 2, 1), (4, 5, 6, 7), (0, 1, 5, 4), (1, 2, 6, 5), (2, 3, 7, 6), (3, 0, 4, 7)]
    faces = [bm.faces.new([v[i] for i in f]) for f in F]
    P._finish(v, faces, m, None, smooth)
    return v


GLASS = lambda: mat('vetro', '#1d2a36', 0.15, 0.2)
TYRE = lambda: mat('gomma', '#1a1a1c', 0.9)
RIM = lambda: mat('cerchio', '#c9ccd1', 0.35, 0.6)
CHROME = lambda: mat('cromo', '#d9dde2', 0.2, 0.9)
HEAD = lambda: mat('fari', '#fff6d8', 0.3, emit=1.5)
TAIL = lambda: mat('stop', '#d0222a', 0.4, emit=1.0)
DARK = lambda: mat('plastica_scura', '#2a2c30', 0.7)


def wheel(coll, root, name, x, y, r, w, hub=0.55, seg=14):
    """A wheel is its own object, centred on its axle, so the game can spin
    (and steer) it."""
    P = Part()
    P.cyl((0, 0, 0), r, w, TYRE(), axis='X', seg=seg)
    P.cyl((0, 0, 0), r * hub, w + 0.02, RIM(), axis='X', seg=seg)
    ob = P.to_object(name, coll, root)
    ob.location = (x, y, r)
    return ob


def car(coll, vid, L, W, H, paint, style='hatch', extras=None):
    """A generic small European car: lower body, cabin, glass, lights and
    four wheels. style: hatch, sedan, van, classic, police."""
    root = empty('veh_' + vid, coll, size=1, vehicle=vid, length=L, width=W, height=H, **(extras or {}))
    P = Part()
    m = mat('vernice_' + vid, paint, 0.45, 0.2)
    r = 0.31 if style != 'van' else 0.36
    if style == 'van':
        r = 0.36
    zb, zt = r * 0.55, r * 0.55 + (0.62 if style != 'van' else 0.75)
    hw = W / 2
    hl = L / 2
    # lower body with a slightly narrower top edge
    hull(P, (-hw, hw, -hl, hl), (-hw + 0.04, hw - 0.04, -hl + 0.1, hl - 0.05), zb, zt, m)
    # cabin
    if style == 'van':
        hull(P, (-hw + 0.03, hw - 0.03, -hl + 0.9, hl - 0.05), (-hw + 0.1, hw - 0.1, -hl + 1.3, hl - 0.1), zt, H, m)
        glass_front = (-hl + 0.9, -hl + 1.3)
    elif style == 'sedan':
        hull(P, (-hw + 0.08, hw - 0.08, -hl + 1.25, hl - 1.0), (-hw + 0.2, hw - 0.2, -hl + 1.85, hl - 1.45), zt, H, m)
        glass_front = (-hl + 1.25, -hl + 1.85)
    elif style == 'classic':
        hull(P, (-hw + 0.12, hw - 0.12, -hl + 1.4, hl - 1.1), (-hw + 0.3, hw - 0.3, -hl + 1.85, hl - 1.5), zt, H, m)
        P.ball((-hw + 0.25, -hl + 0.7, zt - 0.02), (0.28, 0.55, 0.2), m)   # rounded wings
        P.ball((hw - 0.25, -hl + 0.7, zt - 0.02), (0.28, 0.55, 0.2), m)
        P.ball((-hw + 0.25, hl - 0.6, zt - 0.02), (0.28, 0.5, 0.2), m)
        P.ball((hw - 0.25, hl - 0.6, zt - 0.02), (0.28, 0.5, 0.2), m)
        glass_front = (-hl + 1.4, -hl + 1.85)
    else:  # hatch, police
        hull(P, (-hw + 0.06, hw - 0.06, -hl + 1.05, hl - 0.15), (-hw + 0.17, hw - 0.17, -hl + 1.6, hl - 0.35), zt, H, m)
        glass_front = (-hl + 1.05, -hl + 1.6)
    # glass: windscreen, side windows, rear window (thin panels just outside the cabin)
    g = GLASS()
    y0, y1 = glass_front
    P.quad([(-hw + 0.12, y0 + 0.05, zt + 0.05), (hw - 0.12, y0 + 0.05, zt + 0.05),
            (hw - 0.22, y1 - 0.02, H - 0.06), (-hw + 0.22, y1 - 0.02, H - 0.06)], g)
    P.quad([(-hw + 0.12, y0 + 0.05, zt + 0.05), (-hw + 0.22, y1 - 0.02, H - 0.06),
            (hw - 0.22, y1 - 0.02, H - 0.06), (hw - 0.12, y0 + 0.05, zt + 0.05)], g)  # inner side, so it reads from inside
    side_from = y1 + 0.05
    side_to = {'van': -hl + 2.3, 'sedan': hl - 1.5, 'classic': hl - 1.55}.get(style, hl - 0.42)
    for x, s in ((-hw, -1), (hw, 1)):
        xx = x - s * (0.04 if style == 'van' else 0.09)
        P.box((xx + s * 0.005, (side_from + side_to) / 2, (zt + H) / 2 + 0.02), (0.02, side_to - side_from, (H - zt) * 0.62), g)
    if style != 'van':
        P.box((0, hl - (0.4 if style == 'hatch' or style == 'police' else 1.3), (zt + H) / 2 + 0.03), (W - 0.45, 0.04, (H - zt) * 0.55), g)
    # lights, bumpers, plate, mirrors
    for s in (-1, 1):
        P.box((s * (hw - 0.27), -hl - 0.01, zt - 0.14), (0.3, 0.04, 0.13), HEAD())
        P.box((s * (hw - 0.2), hl + 0.01, zt - 0.12), (0.26, 0.04, 0.12), TAIL())
        P.box((s * (hw + 0.07), glass_front[0] + 0.05, zt + 0.1), (0.12, 0.06, 0.08), m)
    P.box((0, -hl - 0.03, zb + 0.08), (W - 0.1, 0.1, 0.18), DARK() if style != 'classic' else CHROME())
    P.box((0, hl + 0.03, zb + 0.08), (W - 0.1, 0.1, 0.18), DARK() if style != 'classic' else CHROME())
    P.box((0, -hl - 0.085, zb + 0.12), (0.5, 0.01, 0.11), mat('targa', '#f1f1ec', 0.6))
    P.box((0, hl + 0.085, zb + 0.12), (0.5, 0.01, 0.11), mat('targa', '#f1f1ec', 0.6))
    # dark under-body so the wheels do not look pasted on
    P.box((0, 0, zb + 0.05), (W - 0.2, L - 0.5, 0.1), DARK())
    if style == 'police':
        P.box((0, 0, zt - 0.05), (W + 0.01, L - 0.2, 0.16), mat('vigili_striscia', '#2b54a8', 0.4))
        P.box((0, -0.2 + (glass_front[1] - glass_front[0]) * 0, H + 0.06), (0.9, 0.22, 0.1), DARK())
        P.box((-0.25, -0.2, H + 0.12), (0.36, 0.18, 0.08), mat('lampeggiante_blu', '#3170ff', 0.2, emit=2.0))
        P.box((0.25, -0.2, H + 0.12), (0.36, 0.18, 0.08), mat('lampeggiante_blu', '#3170ff', 0.2, emit=2.0))
    if style == 'van':
        P.box((0, hl - 1.7, (zt + H) / 2), (W + 0.012, 1.8, 0.4), mat('furgone_scritta', '#f3c13a', 0.6))
    body = P.to_object(vid + '__body', coll, root)
    xw, yf, yr = hw - 0.18, -hl + (0.75 if style != 'van' else 0.85), hl - (0.7 if style != 'van' else 0.9)
    for n, x, y in (('wheel_fl', -xw, yf), ('wheel_fr', xw, yf), ('wheel_rl', -xw, yr), ('wheel_rr', xw, yr)):
        wheel(coll, root, f'{vid}__{n}', x, y, r, 0.22)
    empty(vid + '__seat', coll, (-0.35 if style != 'van' else -0.45, glass_front[1] + 0.25, zb + 0.15), root)
    return root


def build_vehicles(coll):
    roots = []
    roots.append(car(coll, 'utilitaria', 3.6, 1.62, 1.5, '#d9442f', 'hatch', {'seats': 4, 'speed': 38}))
    roots.append(car(coll, 'berlina', 4.4, 1.78, 1.45, '#2f5f9e', 'sedan', {'seats': 4, 'speed': 46}))
    roots.append(car(coll, 'furgone', 5.0, 1.98, 2.35, '#f2f1ec', 'van', {'seats': 2, 'speed': 32}))
    roots.append(car(coll, 'vigili', 4.2, 1.74, 1.5, '#f4f5f7', 'police', {'seats': 2, 'speed': 44}))
    roots.append(car(coll, 'epoca', 4.0, 1.6, 1.42, '#9fd0c4', 'classic', {'seats': 2, 'speed': 36}))

    # motocarro: a tiny three-wheeled pickup, the workhorse of the Bassa
    root = empty('veh_motocarro', coll, size=1, vehicle='motocarro', length=3.1, width=1.4, height=1.75, seats=1, speed=24)
    P = Part()
    m = mat('vernice_motocarro', '#3a8f5c', 0.5, 0.15)
    hull(P, (-0.62, 0.62, -1.55, -0.45), (-0.55, 0.55, -1.3, -0.5), 0.3, 1.7, m)
    P.quad([(-0.5, -1.36, 1.0), (0.5, -1.36, 1.0), (0.48, -1.3, 1.6), (-0.48, -1.3, 1.6)], GLASS())
    P.box((0, 0.35, 0.55), (1.4, 1.9, 0.08), mat('legno_cassone', '#8a6a45'))
    for s in (-1, 1):
        P.box((s * 0.69, 0.35, 0.75), (0.04, 1.9, 0.38), m)
    P.box((0, 1.29, 0.75), (1.4, 0.04, 0.38), m)
    P.box((0, -1.56, 0.85), (0.22, 0.04, 0.12), HEAD())
    P.box((0, 0.3, 0.42), (0.9, 2.0, 0.12), DARK())
    P.to_object('motocarro__body', coll, root)
    wheel(coll, root, 'motocarro__wheel_fl', 0, -1.15, 0.26, 0.16)
    wheel(coll, root, 'motocarro__wheel_rl', -0.6, 0.75, 0.26, 0.16)
    wheel(coll, root, 'motocarro__wheel_rr', 0.6, 0.75, 0.26, 0.16)
    empty('motocarro__seat', coll, (0, -0.9, 0.45), root)
    roots.append(root)

    # scooter
    root = empty('veh_scooter', coll, size=1, vehicle='scooter', length=1.85, width=0.7, height=1.2, seats=1, speed=26, two_wheels=1)
    P = Part()
    m = mat('vernice_scooter', '#e7cf5b', 0.4, 0.2)
    P.ball((0, 0.35, 0.55), (0.24, 0.55, 0.26), m)
    P.box((0, -0.15, 0.32), (0.32, 0.7, 0.08), m)
    hull(P, (-0.2, 0.2, -0.62, -0.42), (-0.16, 0.16, -0.66, -0.5), 0.25, 1.0, m)
    P.box((0, 0.3, 0.8), (0.3, 0.6, 0.1), mat('sella', '#3b2c25', 0.6))
    P.tube((0, -0.62, 1.0), (0, -0.66, 1.16), 0.03, 0.03, DARK())
    P.tube((-0.32, -0.66, 1.15), (0.32, -0.66, 1.15), 0.02, 0.02, CHROME())
    P.box((0, -0.69, 1.05), (0.18, 0.05, 0.1), HEAD())
    P.box((0, 0.88, 0.62), (0.14, 0.04, 0.06), TAIL())
    P.to_object('scooter__body', coll, root)
    wheel(coll, root, 'scooter__wheel_fl', 0, -0.62, 0.2, 0.09)
    wheel(coll, root, 'scooter__wheel_rl', 0, 0.58, 0.2, 0.09)
    empty('scooter__seat', coll, (0, 0.25, 0.62), root)
    roots.append(root)

    # bicycles: city bike and racing bike
    for vid, col, race in (('bici', '#2d7a6e', False), ('bici_corsa', '#e0e0e0', True)):
        root = empty('veh_' + vid, coll, size=1, vehicle=vid, length=1.75, width=0.6, height=1.1, seats=1,
                     speed=11 if not race else 15, two_wheels=1, pedal=1)
        P = Part()
        m = mat('vernice_' + vid, col, 0.4, 0.3)
        r = 0.34
        f, b = (0, -0.55, r), (0, 0.5, r)
        crank, seat, head = (0, 0.02, 0.33), (0, 0.18, 0.88 if race else 0.85), (0, -0.42, 0.9 if race else 0.95)
        for a_, b_ in ((b, crank), (crank, seat), (seat, b), (crank, head), (seat, head), (head, f)):
            P.tube(a_, b_, 0.022, 0.022, m, seg=6)
        P.box((0, 0.22, seat[2] + 0.05), (0.12, 0.26, 0.05), mat('sella', '#3b2c25', 0.6))
        if race:
            P.tube((-0.21, -0.48, 0.98), (0.21, -0.48, 0.98), 0.018, 0.018, mat('nastro', '#16a39a'), seg=6)
            P.tube((-0.21, -0.48, 0.98), (-0.21, -0.55, 0.84), 0.018, 0.018, mat('nastro', '#16a39a'), seg=6)
            P.tube((0.21, -0.48, 0.98), (0.21, -0.55, 0.84), 0.018, 0.018, mat('nastro', '#16a39a'), seg=6)
        else:
            P.tube((-0.3, -0.36, 1.05), (0.3, -0.36, 1.05), 0.018, 0.018, CHROME(), seg=6)
            P.box((0, -0.62, 0.85), (0.32, 0.26, 0.2), mat('cestino', '#8b6b3f'))
            P.box((0, 0.55, 0.66), (0.24, 0.34, 0.03), CHROME())
            P.box((0, -0.45, 0.88), (0.08, 0.03, 0.06), HEAD())
        P.to_object(vid + '__body', coll, root)
        for n, y in (('wheel_fl', -0.55), ('wheel_rl', 0.5)):
            P = Part()
            P.cyl((0, 0, 0), r, 0.04, TYRE(), axis='X', seg=18)
            P.cyl((0, 0, 0), r - 0.035, 0.05, mat('raggi', '#bfc3c8', 0.4, 0.5), axis='X', seg=18)
            P.cyl((0, 0, 0), 0.05, 0.08, CHROME(), axis='X', seg=8)
            ob = P.to_object(f'{vid}__{n}', coll, root)
            ob.location = (0, y, r)
        empty(vid + '__seat', coll, (0, 0.2, 0.82), root)
        roots.append(root)

    # tractor
    root = empty('veh_trattore', coll, size=1, vehicle='trattore', length=3.6, width=1.9, height=2.6, seats=1, speed=16)
    P = Part()
    m = mat('vernice_trattore', '#d8532a', 0.5, 0.1)
    P.box((0, -0.75, 1.05), (0.75, 1.9, 0.75), m, bevel=0.06)
    P.box((0, -1.72, 0.95), (0.8, 0.1, 0.55), mat('griglia', '#2a2a2a'))
    P.cyl((0.22, -1.0, 1.8), 0.05, 0.75, DARK(), seg=8)
    P.box((0, 0.55, 0.95), (1.0, 1.0, 0.4), m)
    for x, y in ((-0.6, 0.15), (0.6, 0.15), (-0.6, 1.05), (0.6, 1.05)):
        P.box((x, y, 1.85), (0.06, 0.06, 1.5), DARK())
    P.box((0, 0.6, 2.62), (1.4, 1.1, 0.08), m)
    P.box((0, 0.15, 2.0), (1.15, 0.03, 1.0), GLASS())
    P.box((0, 0.75, 1.3), (0.5, 0.45, 0.1), mat('sella', '#3b2c25', 0.6))
    for s in (-1, 1):
        P.box((s * 0.3, -1.76, 1.15), (0.14, 0.03, 0.1), HEAD())
        P.box((s * 0.92, 0.6, 1.55), (0.55, 1.5, 0.06), m)
    P.to_object('trattore__body', coll, root)
    wheel(coll, root, 'trattore__wheel_fl', -0.72, -1.3, 0.45, 0.28, 0.5)
    wheel(coll, root, 'trattore__wheel_fr', 0.72, -1.3, 0.45, 0.28, 0.5)
    wheel(coll, root, 'trattore__wheel_rl', -0.85, 0.65, 0.82, 0.45, 0.55, 18)
    wheel(coll, root, 'trattore__wheel_rr', 0.85, 0.65, 0.82, 0.45, 0.55, 18)
    empty('trattore__seat', coll, (0, 0.72, 1.35), root)
    roots.append(root)

    # ultralight: a high-wing two-seater
    root = empty('veh_ultraleggero', coll, size=1, vehicle='ultraleggero', length=6.4, width=9.2, height=2.3, seats=2, speed=50, flies=1)
    P = Part()
    m = mat('vernice_ultraleggero', '#f4f2ea', 0.5)
    stripe = mat('ultraleggero_striscia', '#c8342a', 0.5)
    hull(P, (-0.55, 0.55, -2.0, 0.6), (-0.5, 0.5, -1.4, 0.4), 0.55, 1.75, m)
    hull(P, (-0.5, 0.5, 0.6, 1.0), (-0.12, 0.12, 3.6, 4.0), 0.6, 1.55, m)  # tail boom
    P.box((0, -2.2, 1.0), (0.7, 0.5, 0.6), m, bevel=0.1)                     # nose
    P.cyl((0, -2.5, 1.0), 0.12, 0.25, DARK(), axis='Y')
    P.box((0, -0.2, 1.82), (9.2, 1.4, 0.12), m)                              # wing
    P.box((0, -0.2, 1.83), (9.25, 0.3, 0.13), stripe)
    for s in (-1, 1):
        P.tube((s * 0.5, -0.4, 0.75), (s * 2.6, -0.3, 1.78), 0.03, 0.03, DARK(), seg=6)
        P.box((s * 4.55, -0.2, 1.85), (0.1, 1.4, 0.14), stripe)
    P.box((0, 3.75, 1.6), (2.8, 0.7, 0.08), m)                                # tailplane
    P.box((0, 3.8, 2.15), (0.08, 0.8, 1.2), stripe)                           # fin
    P.quad([(-0.52, -1.45, 1.1), (0.52, -1.45, 1.1), (0.48, -0.9, 1.72), (-0.48, -0.9, 1.72)], GLASS())
    for s in (-1, 1):
        P.box((s * 0.56, -0.6, 1.25), (0.02, 1.3, 0.55), GLASS())
        P.tube((s * 0.5, 0.0, 0.6), (s * 1.0, 0.1, 0.22), 0.03, 0.03, DARK(), seg=6)
    P.tube((0, -1.9, 0.6), (0, -2.0, 0.2), 0.03, 0.03, DARK(), seg=6)
    P.box((0, -2.36, 1.0), (0.14, 0.03, 0.08), HEAD())
    P.to_object('ultraleggero__body', coll, root)
    wheel(coll, root, 'ultraleggero__wheel_fl', 0, -2.0, 0.2, 0.1)
    wheel(coll, root, 'ultraleggero__wheel_rl', -1.0, 0.1, 0.22, 0.12)
    wheel(coll, root, 'ultraleggero__wheel_rr', 1.0, 0.1, 0.22, 0.12)
    P = Part()
    P.box((0, 0, 0), (1.9, 0.06, 0.16), mat('elica', '#5a3b22', 0.4), bevel=0.02)
    P.box((0, 0, 0), (0.16, 0.06, 1.9), mat('elica', '#5a3b22', 0.4), bevel=0.02)
    ob = P.to_object('ultraleggero__prop', coll, root)
    ob.location = (0, -2.66, 1.0)
    empty('ultraleggero__seat', coll, (-0.22, -0.9, 0.75), root)
    roots.append(root)

    # hot-air balloon for the Sunday-morning event
    root = empty('veh_mongolfiera', coll, size=1, vehicle='mongolfiera', length=3, width=3, height=22, seats=2, speed=6, flies=1, balloon=1)
    P = Part()
    cols = ['#e94f37', '#f6c445', '#3f88c5', '#44bba4', '#f6f2e8', '#8f2d56']
    seg = 18
    bm = P.bm
    prof = [(0.4, 3.4), (2.2, 5.2), (4.6, 8.0), (6.4, 11.5), (7.1, 14.5), (6.8, 17.0), (5.6, 19.4), (3.4, 21.2), (0.01, 22.0)]
    rings = []
    for rr, zz in prof:
        rings.append([bm.verts.new((rr * math.cos(2 * math.pi * k / seg), rr * math.sin(2 * math.pi * k / seg), zz)) for k in range(seg)])
    for j in range(len(rings) - 1):
        for k in range(seg):
            k2 = (k + 1) % seg
            f = bm.faces.new((rings[j][k], rings[j][k2], rings[j + 1][k2], rings[j + 1][k]))
            f.material_index = P.slot(mat('mongolfiera_' + str(k % len(cols)), cols[k % len(cols)], 0.6))
            f.smooth = True
    P.box((0, 0, 0.55), (1.3, 1.3, 1.1), mat('cesto', '#9b7445'), bevel=0.06)
    P.box((0, 0, 1.12), (1.36, 1.36, 0.08), mat('cesto_bordo', '#5e4026'))
    for x, y in ((-0.6, -0.6), (0.6, -0.6), (0.6, 0.6), (-0.6, 0.6)):
        P.tube((x, y, 1.1), (x * 0.6, y * 0.6, 3.4), 0.02, 0.02, DARK(), seg=4)
    P.cyl((0, 0, 2.6), 0.3, 0.5, mat('bruciatore', '#8d9096', 0.3, 0.7), seg=10)
    P.to_object('mongolfiera__body', coll, root)
    empty('mongolfiera__seat', coll, (0.3, 0.2, 0.25), root)
    roots.append(root)
    # spread them out so the .blend is readable; the game reads each by name
    for i, r in enumerate(roots):
        r.location = ((i % 5) * 7 - 14, (i // 5) * 10, 0)
    return roots


def build_props(coll):
    roots = []

    def prop(pid, **ex):
        r = empty('prop_' + pid, coll, size=1, prop=pid, **ex)
        roots.append(r)
        return r

    # market stall with a striped awning (the stripes take the stall colour)
    r = prop('bancarella', width=3.0, depth=2.0)
    P = Part()
    wood, cloth = mat('legno', '#8a6a45'), mat('tenda_bancarella', '#c8342a', 0.8)
    P.box((0, 0, 0.85), (3.0, 1.1, 0.08), wood)
    P.box((0, 0, 0.45), (2.9, 1.0, 0.8), mat('telo_bianco', '#efeae0'))
    for x in (-1.45, 1.45):
        for y in (-0.55, 0.55):
            P.box((x, y, 1.2), (0.06, 0.06, 2.4), wood)
    for k in range(6):
        x = -1.25 + k * 0.5
        P.quad([(x - 0.25, -1.0, 2.2), (x + 0.25, -1.0, 2.2), (x + 0.25, 0.65, 2.55), (x - 0.25, 0.65, 2.55)],
               cloth if k % 2 == 0 else mat('telo_bianco', '#efeae0'))
    goods = ['#e94f37', '#f6c445', '#6dbb4a', '#f08a24', '#7c4fa0']
    for k in range(10):
        P.ball((-1.25 + k * 0.28, -0.2 + (k % 2) * 0.3, 0.95), 0.11, mat('merce_%d' % (k % 5), goods[k % 5], 0.7), seg=(6, 4))
    P.to_object('bancarella__mesh', coll, r)

    # outdoor table with two chairs and an umbrella: every open bar gets a few
    r = prop('dehors', width=2.0, depth=2.0)
    P = Part()
    metal = mat('metallo_dehors', '#3b3f45', 0.5, 0.4)
    P.cyl((0, 0, 0.74), 0.38, 0.04, mat('piano_tavolo', '#eae6dc', 0.6), seg=14)
    P.cyl((0, 0, 0.37), 0.03, 0.74, metal, seg=6)
    for s in (-1, 1):
        P.box((s * 0.72, 0, 0.45), (0.42, 0.42, 0.05), metal)
        P.box((s * 0.92, 0, 0.72), (0.04, 0.42, 0.5), metal)
        for dx in (-0.18, 0.18):
            for dy in (-0.18, 0.18):
                P.box((s * 0.72 + dx, dy, 0.22), (0.03, 0.03, 0.45), metal)
    P.cyl((0, 0, 1.4), 0.025, 1.4, mat('palo', '#d8d4cb', 0.5), seg=6)
    bm = P.bm
    tip = bm.verts.new((0, 0, 2.35))
    ring = [bm.verts.new((1.25 * math.cos(a * math.pi / 4), 1.25 * math.sin(a * math.pi / 4), 1.95)) for a in range(8)]
    for k in range(8):
        f = bm.faces.new((ring[k], ring[(k + 1) % 8], tip))
        f.material_index = P.slot(mat('ombrellone', '#efe7d2', 0.8) if k % 2 else mat('ombrellone_b', '#2f6b4f', 0.8))
    P.to_object('dehors__mesh', coll, r)

    # the stage of the Notte Bianca and of the feast
    r = prop('palco', width=10, depth=6)
    P = Part()
    P.box((0, 0, 0.6), (10, 6, 1.2), mat('palco_legno', '#3d3029'))
    P.box((0, 2.9, 3.8), (10, 0.2, 5.2), mat('palco_fondale', '#1b1b2e'))
    truss = mat('traliccio', '#9a9ea6', 0.3, 0.7)
    for x in (-4.9, 4.9):
        P.box((x, 0, 3.6), (0.25, 0.25, 4.8), truss)
    P.box((0, 0, 6.0), (10.2, 0.25, 0.25), truss)
    for k, c in enumerate(['#ff4f6d', '#ffd166', '#4ecdc4', '#a06cff', '#ff4f6d', '#ffd166']):
        P.cyl((-3.75 + k * 1.5, -0.15, 5.75), 0.16, 0.3, mat('faro_palco_%d' % (k % 4), c, 0.3, emit=3.0), seg=8)
    for s in (-1, 1):
        P.box((s * 4.2, 1.4, 2.2), (0.9, 0.8, 2.0), mat('cassa', '#151517', 0.6))
    P.to_object('palco__mesh', coll, r)

    # checkpoint ring for races and flights
    r = prop('anello', radius=6)
    P = Part()
    bm = P.bm
    seg, rr, t = 32, 6.0, 0.35
    rings = []
    for k in range(seg):
        a = 2 * math.pi * k / seg
        c = Vector((math.cos(a) * rr, 0, math.sin(a) * rr))
        rings.append([bm.verts.new(c + Vector((math.cos(a) * math.cos(b), math.sin(b), math.sin(a) * math.cos(b))) * t)
                      for b in [2 * math.pi * j / 6 for j in range(6)]])
    em = P.slot(mat('anello', '#ffcc33', 0.3, emit=2.5))
    for k in range(seg):
        for j in range(6):
            f = bm.faces.new((rings[k][j], rings[(k + 1) % seg][j], rings[(k + 1) % seg][(j + 1) % 6], rings[k][(j + 1) % 6]))
            f.material_index = em
            f.smooth = True
    P.to_object('anello__mesh', coll, r)

    # anolino d'oro: the collectible, a little stuffed pasta with a frilled edge
    r = prop('anolino')
    P = Part()
    gold = mat('oro', '#f2c14e', 0.25, 0.8, emit=0.35)
    P.cyl((0, 0, 0), 0.32, 0.08, gold, seg=16)
    P.ball((0, 0, 0.05), (0.2, 0.2, 0.1), gold)
    for k in range(16):
        a = 2 * math.pi * k / 16
        P.ball((math.cos(a) * 0.33, math.sin(a) * 0.33, 0), (0.06, 0.06, 0.035), gold, seg=(6, 4))
    P.to_object('anolino__mesh', coll, r)

    # delivery parcel and the cube backpack box
    r = prop('pacco')
    P = Part()
    P.box((0, 0, 0.2), (0.45, 0.35, 0.4), mat('cartone', '#c49a62'), bevel=0.01)
    P.box((0, 0, 0.2), (0.47, 0.06, 0.41), mat('nastro_pacco', '#e7d8a6'))
    P.to_object('pacco__mesh', coll, r)

    # hangar and windsock of Tullio's field
    r = prop('hangar', width=16, depth=14)
    P = Part()
    tin = mat('lamiera', '#a5aab0', 0.45, 0.6)
    bm = P.bm
    seg = 12
    ti = P.slot(tin)
    # two skins (outside and inside) so the vault reads from both sides
    for k_r, flip in ((1.0, False), (0.97, True)):
        arc = [(8 * k_r * math.cos(math.pi * k / seg), 6.2 * k_r * math.sin(math.pi * k / seg)) for k in range(seg + 1)]
        back = [bm.verts.new((x, 7, z)) for x, z in arc]
        front = [bm.verts.new((x, -7, z)) for x, z in arc]
        for k in range(seg):
            q = (front[k], front[k + 1], back[k + 1], back[k])
            f = bm.faces.new(tuple(reversed(q)) if flip else q)
            f.material_index = ti
    f = bm.faces.new(list(reversed(back)))
    f.material_index = ti
    P.box((0, 0, 0.02), (16, 14, 0.04), mat('cemento', '#9c9890'))
    P.to_object('hangar__mesh', coll, r)
    r = prop('manica')
    P = Part()
    P.cyl((0, 0, 3), 0.06, 6, mat('palo', '#d8d4cb', 0.5), seg=6)
    P.tube((0, 0, 5.8), (1.8, 0, 5.5), 0.35, 0.15, mat('manica_arancio', '#ff7a1a', 0.7), seg=8)
    P.to_object('manica__mesh', coll, r)

    # festival lights over a street, cones and barriers for the races
    r = prop('luminarie', width=12)
    P = Part()
    P.cyl((-6, 0, 3.5), 0.08, 7, mat('palo', '#d8d4cb', 0.5), seg=6)
    P.cyl((6, 0, 3.5), 0.08, 7, mat('palo', '#d8d4cb', 0.5), seg=6)
    bulbs = [mat('lampadina_%d' % k, c, 0.3, emit=3.0) for k, c in enumerate(['#ffd27a', '#ff8a5c', '#fff3c4'])]
    for k in range(25):
        x = -6 + k * 0.5
        z = 6.6 - 0.9 * (1 - (x / 6) ** 2)
        P.ball((x, 0, z), 0.09, bulbs[k % 3], seg=(6, 4))
        if k % 4 == 0:
            P.tube((x, 0, z), (x, 0, z - 0.9 - (k % 8) * 0.06), 0.012, 0.012, DARK(), seg=4)
            P.ball((x, 0, z - 1.0 - (k % 8) * 0.06), 0.13, bulbs[(k + 1) % 3], seg=(6, 4))
    P.tube((-6, 0, 6.6), (0, 0, 5.7), 0.01, 0.01, DARK(), seg=4)
    P.tube((0, 0, 5.7), (6, 0, 6.6), 0.01, 0.01, DARK(), seg=4)
    P.to_object('luminarie__mesh', coll, r)
    r = prop('cono')
    P = Part()
    P.tube((0, 0, 0.03), (0, 0, 0.7), 0.18, 0.03, mat('cono_arancio', '#ff6b1a', 0.6), seg=10)
    P.box((0, 0, 0.02), (0.42, 0.42, 0.04), mat('cono_arancio', '#ff6b1a', 0.6))
    P.tube((0, 0, 0.35), (0, 0, 0.47), 0.115, 0.09, mat('bianco', '#f5f5f2', 0.5), seg=10, caps=False)
    P.to_object('cono__mesh', coll, r)
    r = prop('transenna', width=2.2)
    P = Part()
    steel = mat('acciaio', '#c3c7cc', 0.3, 0.7)
    P.tube((-1.1, 0, 1.0), (1.1, 0, 1.0), 0.025, 0.025, steel, seg=6)
    P.tube((-1.1, 0, 0.15), (1.1, 0, 0.15), 0.025, 0.025, steel, seg=6)
    for x in (-1.1, 1.1):
        P.tube((x, 0, 0), (x, 0, 1.0), 0.025, 0.025, steel, seg=6)
        P.tube((x, -0.3, 0), (x, 0, 0.15), 0.02, 0.02, steel, seg=6)
    for k in range(9):
        P.tube((-0.88 + k * 0.22, 0, 0.15), (-0.88 + k * 0.22, 0, 1.0), 0.01, 0.01, steel, seg=4)
    P.to_object('transenna__mesh', coll, r)
    # a stall of the San Donnino feast: lanterns on a string
    r = prop('lanterna')
    P = Part()
    P.cyl((0, 0, 0.25), 0.16, 0.4, mat('lanterna_carta', '#ffb347', 0.6, emit=2.2), seg=10)
    P.cyl((0, 0, 0.47), 0.1, 0.04, DARK(), seg=8)
    P.to_object('lanterna__mesh', coll, r)
    # a door marker frame: the game puts one on every enterable door
    r = prop('porta')
    P = Part()
    fr = mat('porta_cornice', '#ffe08a', 0.4, emit=1.6)
    P.box((-0.75, 0, 1.25), (0.1, 0.1, 2.5), fr)
    P.box((0.75, 0, 1.25), (0.1, 0.1, 2.5), fr)
    P.box((0, 0, 2.5), (1.6, 0.1, 0.1), fr)
    P.box((0, 0.05, 1.2), (1.4, 0.04, 2.4), mat('porta_vetro', '#ffd27a', 0.2, emit=0.5))
    P.to_object('porta__mesh', coll, r)
    for i, r in enumerate(roots):
        r.location = ((i % 6) * 14 - 35, -20 - (i // 6) * 14, 0)
    return roots


def build_veicoli():
    reset()
    MATS.clear()
    coll = new_coll('Veicoli')
    roots = build_vehicles(coll) + build_props(new_coll('Oggetti'))
    objs = [o for o in bpy.context.scene.objects if o.type in ('MESH', 'EMPTY')]
    kb = export(os.path.join(HERE, 'veicoli.raw.glb'), objs)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if o.type == 'MESH')
    return {'roots': [r.name for r in roots], 'kB': kb, 'tris': tris}


# ================================================================== INTERNI
class Room:
    """One interior: a root empty int_<id>, its static mesh, and empties the
    game reads: colliders (hx, hy half sizes), the spawn point, the exit,
    things to use (act) and where people stand or sit (npc)."""

    def __init__(self, coll, rid, W, D, H, label, door_x=0.0, door_w=1.6):
        self.coll, self.id, self.W, self.D, self.H = coll, rid, W, D, H
        self.root = empty('int_' + rid, coll, size=1, interior=rid, label=label, width=W, depth=D, height=H)
        self.P = Part()
        self.n = 0
        self.door_x, self.door_w = door_x, door_w
        y0 = -D / 2
        empty(f'{rid}__spawn', coll, (door_x, y0 + 1.3, 0), self.root).rotation_euler = (0, 0, math.pi)
        empty(f'{rid}__exit', coll, (door_x, y0 + 0.35, 0), self.root, radius=0.9)

    def col(self, c, hx, hy):
        self.n += 1
        empty(f'{self.id}__col_{self.n}', self.coll, (c[0], c[1], 0), self.root, hx=hx, hy=hy)

    def solid(self, c, size, m, collide=True, bevel=0.0, pad=0.12):
        self.P.box(c, size, m, bevel=bevel)
        if collide:
            self.col(c, size[0] / 2 + pad, size[1] / 2 + pad)

    def act(self, name, c, label, **ex):
        empty(f'{self.id}__act_{name}', self.coll, (c[0], c[1], c[2] if len(c) > 2 else 0), self.root, act=name, label=label, **ex)

    def npc(self, k, c, yaw_deg, anim, who='npc', role='cliente', seat=0.0):
        e = empty(f'{self.id}__npc_{k}', self.coll, (c[0], c[1], seat), self.root, anim=anim, who=who, role=role)
        e.rotation_euler = (0, 0, math.radians(yaw_deg))

    def lamp(self, k, c, color='#ffd9a0', power=1.0):
        empty(f'{self.id}__lamp_{k}', self.coll, c, self.root, color=color, power=power)

    def shell(self, floor, wall, ceil, tiles=None, wainscot=None, door_color='#5b3a26'):
        """Floor, ceiling and four walls; a doorway in the front wall (-Y)."""
        W, D, H, P = self.W, self.D, self.H, self.P
        if tiles:
            n = int(W), int(D)
            for i in range(n[0]):
                for j in range(n[1]):
                    x0, y0 = -W / 2 + i * W / n[0], -D / 2 + j * D / n[1]
                    P.quad([(x0, y0, 0.0), (x0 + W / n[0], y0, 0.0), (x0 + W / n[0], y0 + D / n[1], 0.0), (x0, y0 + D / n[1], 0.0)],
                           tiles[(i + j) % 2])
        else:
            P.quad([(-W / 2, -D / 2, 0), (W / 2, -D / 2, 0), (W / 2, D / 2, 0), (-W / 2, D / 2, 0)], floor)
        P.quad([(-W / 2, D / 2, H), (W / 2, D / 2, H), (W / 2, -D / 2, H), (-W / 2, -D / 2, H)], ceil)
        t = 0.2
        dx, dw = self.door_x, self.door_w
        # back, left, right walls
        P.box((0, D / 2 + t / 2, H / 2), (W + 2 * t, t, H), wall)
        P.box((-W / 2 - t / 2, 0, H / 2), (t, D, H), wall)
        P.box((W / 2 + t / 2, 0, H / 2), (t, D, H), wall)
        # front wall in three pieces around the door
        a, b = dx - dw / 2, dx + dw / 2
        P.box(((-W / 2 + a) / 2, -D / 2 - t / 2, H / 2), (a + W / 2, t, H), wall)
        P.box(((b + W / 2) / 2, -D / 2 - t / 2, H / 2), (W / 2 - b, t, H), wall)
        P.box((dx, -D / 2 - t / 2, (H + 2.4) / 2), (dw, t, H - 2.4), wall)
        P.box((dx, -D / 2 - t / 2 - 0.05, 1.2), (dw, 0.04, 2.4), mat('porta_luce', '#fff1c9', 0.3, emit=1.2))
        P.box((a - 0.06, -D / 2 + 0.02, 1.25), (0.12, 0.08, 2.5), mat('stipite', door_color, 0.6))
        P.box((b + 0.06, -D / 2 + 0.02, 1.25), (0.12, 0.08, 2.5), mat('stipite', door_color, 0.6))
        if wainscot:
            for (c, size) in (((0, D / 2 - 0.01, 0.6), (W, 0.03, 1.2)), ((-W / 2 + 0.01, 0, 0.6), (0.03, D, 1.2)),
                              ((W / 2 - 0.01, 0, 0.6), (0.03, D, 1.2))):
                P.box(c, size, wainscot)
        # colliders for the walls (the doorway stays open: walking into it leaves)
        self.col((0, D / 2 + 0.3), W / 2 + 1, 0.4)
        self.col((-W / 2 - 0.3, 0), 0.4, D / 2 + 1)
        self.col((W / 2 + 0.3, 0), 0.4, D / 2 + 1)
        self.col(((-W / 2 + a) / 2, -D / 2 - 0.3), (a + W / 2) / 2, 0.4)
        self.col(((b + W / 2) / 2, -D / 2 - 0.3), (W / 2 - b) / 2, 0.4)

    def finish(self):
        self.P.to_object(f'{self.id}__room', self.coll, self.root)
        return self.root


def window(P, x, y, w, h, z, facing_y=True):
    glow = mat('finestra_giorno', '#cfe6f5', 0.2, emit=0.9)
    frame = mat('infisso', '#e9e4da', 0.6)
    if facing_y:
        P.box((x, y, z), (w, 0.05, h), glow)
        P.box((x, y, z), (0.06, 0.08, h), frame)
        P.box((x, y, z), (w, 0.08, 0.06), frame)
    else:
        P.box((x, y, z), (0.05, w, h), glow)
        P.box((x, y, z), (0.08, 0.06, h), frame)
        P.box((x, y, z), (0.08, w, 0.06), frame)


def chair(R, x, y, yaw, m):
    """A chair whose sitter faces yaw (0 = -Y, 90 = +X): the back goes behind."""
    P = R.P
    fx, fy = math.sin(math.radians(yaw)), -math.cos(math.radians(yaw))
    P.box((x, y, 0.46), (0.42, 0.42, 0.05), m)
    along_x = abs(fx) > 0.5
    P.box((x - fx * 0.2, y - fy * 0.2, 0.75), (0.05, 0.42, 0.55) if along_x else (0.42, 0.05, 0.55), m)
    for dx in (-0.17, 0.17):
        for dy in (-0.17, 0.17):
            P.box((x + dx, y + dy, 0.23), (0.04, 0.04, 0.46), m)


def round_table(R, x, y, top, leg, r=0.4):
    R.P.cyl((x, y, 0.75), r, 0.04, top, seg=16)
    R.P.cyl((x, y, 0.38), 0.04, 0.74, leg, seg=6)
    R.P.cyl((x, y, 0.02), 0.22, 0.04, leg, seg=10)
    R.col((x, y), r + 0.1, r + 0.1)


def bottles(P, x0, x1, y, z, n, seed=0):
    cols = ['#3d7a3a', '#7a2b2b', '#d9b54a', '#2c4a7a', '#e8e1cf', '#6b3f1d', '#a33d6a']
    for k in range(n):
        x = x0 + (x1 - x0) * (k + 0.5) / n
        c = cols[(k * 3 + seed) % len(cols)]
        h = 0.26 + ((k * 7 + seed) % 4) * 0.03
        m = mat('bottiglia_%d' % ((k * 3 + seed) % len(cols)), c, 0.2, 0.1)
        P.cyl((x, y, z + h / 2), 0.035, h, m, seg=6)
        P.cyl((x, y, z + h + 0.05), 0.012, 0.1, m, seg=5)


def bar(coll):
    R = Room(coll, 'bar', 10, 8, 3.4, 'Bar', door_x=-3.0)
    P = R.P
    tiles = [mat('piastrella_a', '#efe9dc', 0.4), mat('piastrella_b', '#2f3437', 0.4)]
    R.shell(None, mat('muro_bar', '#d9c39a', 0.9), mat('soffitto', '#f3efe6'), tiles=tiles,
            wainscot=mat('zoccolo_bar', '#7a4a2c', 0.6))
    wood, marble, chrome = mat('legno_bancone', '#6b3f22', 0.55), mat('marmo', '#f0ece4', 0.25), CHROME()
    # the counter, its marble top, the espresso machine and the pastry case
    R.solid((1.6, 1.9, 0.55), (5.6, 0.7, 1.1), wood)
    P.box((1.6, 1.85, 1.12), (5.8, 0.85, 0.05), marble)
    P.box((1.6, 1.53, 0.55), (5.6, 0.04, 0.9), mat('pannello_bancone', '#8c5a34', 0.5))
    P.box((0.6, 2.0, 1.36), (0.9, 0.5, 0.45), chrome, bevel=0.03)
    P.box((0.6, 1.76, 1.3), (0.7, 0.04, 0.12), mat('macchina_rossa', '#b3262b', 0.3, 0.4))
    for x in (0.35, 0.85):
        P.cyl((x, 1.7, 1.24), 0.04, 0.1, DARK(), seg=8)
    P.box((3.2, 1.85, 1.33), (1.4, 0.6, 0.38), mat('vetrina', '#cfe6f5', 0.1, emit=0.25))
    for k in range(8):
        P.ball((2.65 + (k % 4) * 0.36, 1.75 + (k // 4) * 0.22, 1.22), (0.09, 0.07, 0.05),
               mat('pasta_%d' % (k % 3), ['#d9a35b', '#c97b3a', '#f2d7a0'][k % 3], 0.7), seg=(8, 5))
    P.box((4.25, 1.9, 1.25), (0.35, 0.3, 0.22), DARK())
    # back shelves with bottles and a mirror
    R.solid((1.6, 3.82, 1.0), (5.8, 0.36, 2.0), wood, pad=0.05)
    P.box((1.6, 3.62, 2.1), (4.6, 0.02, 0.7), mat('specchio', '#a9bcc6', 0.05, 0.9))
    for z in (1.15, 1.6, 2.6):
        P.box((1.6, 3.6, z), (5.6, 0.3, 0.03), wood)
        bottles(P, -1.1, 4.3, 3.6, z + 0.02, 22, int(z * 10))
    # stools in front of the counter
    for k, x in enumerate((-0.6, 0.6, 2.0)):
        P.cyl((x, 1.05, 0.75), 0.2, 0.06, mat('sgabello', '#b3262b', 0.5), seg=10)
        P.cyl((x, 1.05, 0.38), 0.03, 0.74, chrome, seg=6)
        R.col((x, 1.05), 0.25, 0.25)
    R.npc('barista', (1.4, 2.95), 0, 'sweep', who='lalla', role='barista')
    R.npc(1, (-0.6, 0.95), 180, 'drink', seat=0.32)
    R.npc(2, (2.0, 0.95), 180, 'talk', seat=0.32)
    R.act('bancone', (1.2, 0.9), 'Ordina al banco')
    # tables
    top, leg = mat('piano_tavolino', '#f2ede2', 0.5), mat('ghisa', '#2b2b2e', 0.6, 0.3)
    for k, (x, y) in enumerate(((-3.9, 2.4), (-3.9, 0.2), (-1.2, -2.3))):
        round_table(R, x, y, top, leg)
        chair(R, x - 0.75, y, 90, mat('sedia_bar', '#4a2c1a', 0.6))
        chair(R, x + 0.75, y, -90, mat('sedia_bar', '#4a2c1a', 0.6))
    R.npc(3, (-4.65, 2.4), 90, 'drink', seat=0.0)
    R.npc(4, (-3.15, 2.4), -90, 'talk', seat=0.0)
    R.npc(5, (-0.45, -2.3), -90, 'drink', seat=0.0)
    R.act('tavolo', (-3.9, -0.55), 'Siediti e aspetta')
    # foosball table and jukebox: little games inside the bar
    R.solid((2.9, -2.2, 0.85), (1.3, 0.75, 0.3), mat('biliardino', '#2d7a3a', 0.6))
    for dx, dy in ((-0.55, -0.3), (0.55, -0.3), (-0.55, 0.3), (0.55, 0.3)):
        P.box((2.9 + dx, -2.2 + dy, 0.35), (0.08, 0.08, 0.7), wood)
    for k in range(6):
        P.tube((2.35 + k * 0.22, -2.75, 0.92), (2.35 + k * 0.22, -1.65, 0.92), 0.012, 0.012, chrome, seg=4)
    R.act('biliardino', (2.9, -3.0), 'Gioca a biliardino')
    R.solid((4.6, -0.6, 0.85), (0.55, 0.8, 1.7), mat('jukebox', '#a4302c', 0.4), bevel=0.05)
    P.box((4.31, -0.6, 1.2), (0.02, 0.6, 0.55), mat('jukebox_luce', '#ffcf6a', 0.3, emit=2.0))
    R.act('jukebox', (3.8, -0.6), 'Cambia musica')
    # TV, posters, windows, lamps
    P.box((-4.96, -1.0, 2.35), (0.06, 1.3, 0.75), DARK())
    P.box((-4.92, -1.0, 2.35), (0.02, 1.2, 0.66), mat('tv_partita', '#2f8f3a', 0.4, emit=1.2))
    for k, (x, c) in enumerate(((-1.8, '#d94f3a'), (3.6, '#3a73d9'))):
        P.box((x, 3.97, 2.55), (0.7, 0.02, 0.5), mat('poster_%d' % k, c, 0.7))
    window(P, 1.5, -4.02, 3.2, 1.6, 1.7)
    window(P, -4.5, -4.02, 0.6, 1.6, 1.7)
    for k, x in enumerate((-2.8, 0.0, 2.8)):
        P.tube((x, 0.6, 3.4), (x, 0.6, 2.7), 0.01, 0.01, DARK(), seg=4)
        P.ball((x, 0.6, 2.62), (0.22, 0.22, 0.12), mat('lampada_bar', '#ffd27a', 0.3, emit=2.5), seg=(10, 5))
    R.lamp(1, (0, 0.6, 2.5), '#ffd9a0', 1.0)
    R.lamp(2, (-3.5, 1.0, 2.5), '#ffd9a0', 0.6)
    return R.finish()


def osteria(coll):
    R = Room(coll, 'osteria', 14, 10, 3.8, 'Osteria', door_x=0.0, door_w=1.8)
    P = R.P
    R.shell(mat('cotto', '#b0603d', 0.8), mat('muro_osteria', '#e8dcc2', 0.95), mat('soffitto_legno', '#7b5536'),
            tiles=[mat('cotto', '#b0603d', 0.8), mat('cotto_b', '#a2583a', 0.8)], wainscot=mat('mattoni', '#a4583f', 0.9))
    beam = mat('trave', '#5a3b24', 0.7)
    for k in range(6):
        P.box((-6 + k * 2.4, 0, 3.6), (0.3, 10, 0.32), beam)
    # hanging culatelli and salami from the beams
    for k in range(10):
        x = -5.8 + (k % 5) * 2.4 + 0.3 * (k // 5)
        y = 3.2 - (k // 5) * 0.6
        P.tube((x, y, 3.45), (x, y, 3.1), 0.006, 0.006, DARK(), seg=4)
        P.ball((x, y, 2.85), (0.13, 0.13, 0.26), mat('culatello', '#8a3a2a', 0.8), seg=(8, 6))
    cloth_r, cloth_w = mat('tovaglia_rossa', '#c0392b', 0.8), mat('tovaglia_bianca', '#f5f2ea', 0.8)
    wood = mat('legno_tavolo', '#7a5232', 0.7)
    for t, (x, y) in enumerate(((-3.5, 1.2), (-3.5, -2.0), (3.3, -2.0))):
        R.solid((x, y, 0.74), (3.0, 0.95, 0.06), wood, pad=0.1)
        for i in range(6):
            for j in range(2):
                P.box((x - 1.25 + i * 0.5, y - 0.24 + j * 0.48, 0.775), (0.5, 0.48, 0.01), cloth_r if (i + j) % 2 else cloth_w)
        for dx in (-1.35, 1.35):
            for dy in (-0.38, 0.38):
                P.box((x + dx, y + dy, 0.37), (0.08, 0.08, 0.74), wood)
        for s in (-1, 1):
            R.solid((x, y + s * 0.85, 0.45), (3.0, 0.32, 0.06), wood, pad=0.05)
            P.box((x, y + s * 0.85, 0.22), (2.8, 0.06, 0.44), wood)
        for i in range(4):
            P.cyl((x - 1.0 + i * 0.66, y - 0.2, 0.82), 0.12, 0.02, mat('piatto', '#f7f5ef', 0.4), seg=10)
            P.cyl((x - 1.0 + i * 0.66 + 0.2, y + 0.15, 0.86), 0.03, 0.12, mat('bicchiere_vino', '#7d1f2a', 0.2), seg=6)
    R.npc(1, (-4.4, 2.05), 0, 'talk', seat=0.0)
    R.npc(2, (-2.8, 2.05), 0, 'drink', seat=0.0)
    R.npc(3, (-3.8, 0.35), 180, 'talk', seat=0.0)
    R.npc(4, (2.6, -2.85), 180, 'drink', seat=0.0)
    R.npc(5, (4.0, -1.15), 0, 'talk', seat=0.0)
    R.act('tavolo', (2.2, -1.1), 'Siediti a tavola')
    # counter with the slicer, barrels, the fireplace and the menu board
    R.solid((3.6, 3.6, 0.55), (5.0, 0.8, 1.1), mat('banco_osteria', '#5a3b24', 0.6))
    P.box((3.6, 3.6, 1.12), (5.2, 0.9, 0.05), mat('marmo', '#f0ece4', 0.25))
    P.cyl((2.4, 3.6, 1.3), 0.17, 0.05, mat('affettatrice', '#c3262b', 0.35, 0.4), axis='X', seg=14)
    P.box((2.4, 3.65, 1.22), (0.3, 0.35, 0.2), mat('affettatrice', '#c3262b', 0.35, 0.4))
    P.ball((3.4, 3.6, 1.25), (0.22, 0.12, 0.12), mat('culatello', '#8a3a2a', 0.8))
    P.ball((4.2, 3.6, 1.22), (0.18, 0.18, 0.08), mat('parmigiano', '#e7c46a', 0.8))
    R.npc('oste', (3.6, 4.45), 0, 'sweep', who='npc', role='oste')
    R.act('bancone', (3.6, 2.7), 'Ordina dall\'oste')
    for k, (x, y) in enumerate(((6.3, 1.0), (6.3, 0.0), (6.3, -1.0))):
        P.cyl((x, y, 0.5), 0.42, 1.0, mat('botte', '#7a4b2a', 0.7), seg=12)
        P.cyl((x, y, 0.2), 0.44, 0.06, mat('cerchio_botte', '#3d3d40', 0.5, 0.5), seg=12)
        P.cyl((x, y, 0.8), 0.44, 0.06, mat('cerchio_botte', '#3d3d40', 0.5, 0.5), seg=12)
        R.col((x, y), 0.5, 0.5)
    R.solid((-6.75, 2.0, 0.9), (0.5, 2.2, 1.8), mat('pietra_camino', '#a29a8c', 0.9), pad=0.2)
    P.box((-6.5, 2.0, 0.55), (0.1, 1.3, 0.9), DARK())
    P.ball((-6.4, 2.0, 0.35), (0.12, 0.45, 0.3), mat('fuoco', '#ff8a2a', 0.3, emit=4.0), seg=(8, 5))
    P.box((-6.6, 2.0, 2.0), (0.6, 2.6, 0.12), mat('mensola_camino', '#5a3b24'))
    R.lamp(3, (-6.0, 2.0, 0.8), '#ff9a4a', 1.2)
    P.box((0, 4.97, 1.9), (2.2, 0.04, 1.2), mat('lavagna', '#24302a', 0.9))
    for k in range(4):
        P.box((0, 4.94, 2.25 - k * 0.24), (1.6 - (k % 2) * 0.4, 0.01, 0.05), mat('gesso', '#efeee8', 0.9))
    window(P, -4.0, -5.02, 1.6, 1.4, 1.8)
    window(P, 4.0, -5.02, 1.6, 1.4, 1.8)
    for k, x in enumerate((-3.5, 3.3)):
        P.ball((x, -0.4, 3.1), (0.3, 0.3, 0.15), mat('lampada_osteria', '#ffc36a', 0.3, emit=2.2), seg=(10, 5))
        R.lamp(k + 1, (x, -0.4, 2.9), '#ffcf90', 0.8)
    return R.finish()


def officina(coll):
    R = Room(coll, 'officina', 16, 14, 6.0, 'Officina', door_x=0.0, door_w=6.0)
    P = R.P
    R.shell(mat('cemento_officina', '#8f8c86', 0.9), mat('muro_officina', '#c9c4b8', 0.95), mat('lamiera_tetto', '#8a8f96', 0.5),
            wainscot=mat('zoccolo_officina', '#3d5b78', 0.7), door_color='#d6a21e')
    P.box((0, -7.05, 5.3), (6.0, 0.25, 1.2), mat('serranda', '#9aa0a6', 0.5, 0.5))
    yellow = mat('giallo_officina', '#e8b21e', 0.5)
    # car lift: two posts and arms; the game parks the player's car on it
    for x in (-2.0, 2.0):
        R.solid((x - 4, 3.0, 1.6), (0.35, 0.35, 3.2), yellow)
        P.box((x - 4 - (0.6 if x < 0 else -0.6), 3.0, 0.5), (1.2, 0.2, 0.1), yellow)
    R.act('garage', (-4.0, 0.0), 'Officina di Bruno: vernice e motore')
    empty('officina__auto', coll, (-4.0, 2.6, 0.0), R.root)
    # tool wall, workbench, tyres, drums
    P.box((4.0, 6.95, 2.2), (6.0, 0.05, 2.2), mat('pannello_attrezzi', '#5b6b52', 0.8))
    for k in range(14):
        x = 1.4 + (k % 7) * 0.8
        z = 1.6 + (k // 7) * 1.0
        P.box((x, 6.9, z), (0.08 + (k % 3) * 0.05, 0.03, 0.45 - (k % 2) * 0.15), mat('attrezzo_%d' % (k % 3), ['#c3262b', '#2a2c30', '#d0d3d8'][k % 3], 0.4, 0.5))
    R.solid((4.0, 6.5, 0.48), (5.5, 0.8, 0.06), mat('banco_lavoro', '#7a5232', 0.7))
    P.box((4.0, 6.5, 0.24), (5.4, 0.7, 0.46), mat('cassettiera', '#b3262b', 0.4, 0.3))
    for k in range(4):
        for j in range(3):
            x, y = 7.0 - (k % 2) * 0.9, -4.5 + (k // 2) * 1.0
            P.cyl((x, y, 0.15 + j * 0.27), 0.38, 0.25, TYRE(), seg=12)
        R.col((7.0 - (k % 2) * 0.9, -4.5 + (k // 2) * 1.0), 0.45, 0.45)
    for k, c in enumerate(('#2f5d8a', '#c3262b', '#3a8f5c')):
        R.solid((-7.2, -3.5 + k * 0.85, 0.45), (0.6, 0.6, 0.9), mat('bidone_%d' % k, c, 0.5, 0.3), pad=0.05)
    R.npc('bruno', (2.5, 5.6), 180, 'sweep', who='bruno', role='meccanico')
    R.npc(1, (6.0, 1.5), 90, 'talk')
    P.box((0, 6.95, 4.4), (3.6, 0.04, 0.6), mat('insegna_officina', '#e8b21e', 0.5, emit=0.6))
    for k, x in enumerate((-4.0, 4.0)):
        P.box((x, 0.0, 5.9), (3.0, 0.3, 0.08), mat('neon', '#eaf6ff', 0.2, emit=3.0))
        R.lamp(k + 1, (x, 0.0, 5.5), '#eaf6ff', 1.2)
    return R.finish()


def casa(coll):
    R = Room(coll, 'casa', 9, 7, 2.9, 'Casa di Nico', door_x=-3.0, door_w=1.1)
    P = R.P
    planks = [mat('parquet_a', '#a8774a', 0.7), mat('parquet_b', '#9a6b40', 0.7)]
    R.shell(None, mat('muro_casa', '#e3e9e4', 0.95), mat('soffitto', '#f3efe6'), tiles=planks)
    # bed, desk with the computer, sofa and TV, kitchen corner, a sleeping cat
    R.solid((3.2, 2.2, 0.25), (2.0, 2.4, 0.5), mat('letto_legno', '#6b4a30', 0.7))
    P.box((3.2, 2.0, 0.55), (1.9, 1.9, 0.16), mat('coperta', '#2f6b8f', 0.9))
    P.box((3.2, 3.15, 0.6), (1.6, 0.4, 0.18), mat('cuscino', '#f4f1ea', 0.9))
    R.act('letto', (3.2, 0.6), 'Dormi (salva e fai passare le ore)')
    R.solid((-3.6, 3.0, 0.75), (1.4, 0.7, 0.05), mat('scrivania', '#efe9dc', 0.6), pad=0.1)
    P.box((-3.6, 3.15, 1.0), (0.6, 0.05, 0.4), DARK())
    P.box((-3.6, 3.12, 1.0), (0.55, 0.02, 0.34), mat('schermo_pc', '#5ab0ff', 0.3, emit=1.5))
    for dx in (-0.65, 0.65):
        P.box((-3.6 + dx, 3.0, 0.37), (0.05, 0.6, 0.74), DARK())
    R.act('pc', (-3.6, 2.2), 'Computer: storia, statistiche e opzioni')
    R.solid((-0.5, -0.6, 0.25), (2.2, 0.85, 0.5), mat('divano', '#b5523b', 0.9), pad=0.1)
    P.box((-0.5, -0.95, 0.7), (2.2, 0.25, 0.5), mat('divano', '#b5523b', 0.9))
    P.box((-0.5, 1.15, 0.12), (2.6, 1.6, 0.02), mat('tappeto', '#d9b44a', 0.95))
    R.solid((-0.5, 3.3, 0.35), (1.6, 0.4, 0.7), mat('mobile_tv', '#3b3b40', 0.6), pad=0.1)
    P.box((-0.5, 3.35, 1.1), (1.2, 0.05, 0.7), DARK())
    P.box((-0.5, 3.32, 1.1), (1.1, 0.02, 0.62), mat('tv_casa', '#1d3b5a', 0.3, emit=0.6))
    R.solid((3.9, -2.3, 0.45), (0.8, 2.2, 0.9), mat('cucina', '#f2efe8', 0.5), pad=0.1)
    P.box((3.9, -2.3, 0.92), (0.85, 2.25, 0.04), mat('piano_cucina', '#3b3b40', 0.4))
    P.cyl((3.9, -2.8, 0.98), 0.12, 0.1, CHROME(), seg=10)
    P.box((3.9, -1.6, 1.1), (0.2, 0.2, 0.3), mat('moka', '#9aa0a6', 0.3, 0.8))
    R.act('moka', (3.1, -1.6), 'Fai un caffè con la moka')
    cat = mat('gatto', '#e08a3a', 0.9)
    P.ball((-1.0, -0.6, 0.6), (0.22, 0.16, 0.1), cat)
    P.ball((-0.8, -0.6, 0.66), (0.09, 0.09, 0.08), cat)
    P.ball((-0.75, -0.55, 0.73), (0.03, 0.02, 0.04), cat)
    P.ball((-0.75, -0.65, 0.73), (0.03, 0.02, 0.04), cat)
    P.tube((-1.2, -0.6, 0.58), (-1.0, -0.4, 0.56), 0.03, 0.03, cat, seg=6)
    R.act('gatto', (-0.5, -0.0), 'Accarezza Brodo, il gatto')
    for k, (x, c) in enumerate(((-3.0, '#e8732c'), (1.6, '#16a39a'))):
        P.box((x, 3.48, 1.9), (0.7, 0.02, 0.9), mat('poster_casa_%d' % k, c, 0.8))
    P.cyl((-4.1, -2.9, 0.35), 0.2, 0.5, mat('vaso', '#b0603d', 0.8), seg=10)
    P.ball((-4.1, -2.9, 0.9), (0.35, 0.35, 0.45), mat('pianta', '#3f7f3a', 0.9), seg=(8, 6))
    R.col((-4.1, -2.9), 0.35, 0.35)
    window(P, 4.52, 0.8, 1.4, 1.3, 1.6, facing_y=False)
    window(P, 1.2, -3.52, 1.6, 1.3, 1.6)
    P.ball((0, 0.5, 2.8), (0.3, 0.3, 0.1), mat('plafoniera', '#fff4dc', 0.3, emit=2.0), seg=(10, 4))
    R.lamp(1, (0, 0.5, 2.5), '#fff0d0', 1.0)
    return R.finish()


def arch(P, x, y0, y1, z0, z1, t, m, seg=10):
    """A round arch between two columns: the wall above it, open below.
    y0..y1 the span, springing at z0, wall up to z1, thickness t along X."""
    bm = P.bm
    r, yc = (y1 - y0) / 2, (y0 + y1) / 2
    i = P.slot(m)
    for sx in (-t / 2, t / 2):
        arc = [bm.verts.new((x + sx, yc - r * math.cos(math.pi * k / seg), z0 + r * math.sin(math.pi * k / seg))) for k in range(seg + 1)]
        top = [bm.verts.new((x + sx, yc - r * math.cos(math.pi * k / seg), z1)) for k in range(seg + 1)]
        for k in range(seg):
            q = (arc[k], arc[k + 1], top[k + 1], top[k])
            f = bm.faces.new(q if sx > 0 else tuple(reversed(q)))
            f.material_index = i
    for k in range(seg):
        a0, a1 = math.pi * k / seg, math.pi * (k + 1) / seg
        pts = [(x - t / 2, yc - r * math.cos(a0), z0 + r * math.sin(a0)), (x + t / 2, yc - r * math.cos(a0), z0 + r * math.sin(a0)),
               (x + t / 2, yc - r * math.cos(a1), z0 + r * math.sin(a1)), (x - t / 2, yc - r * math.cos(a1), z0 + r * math.sin(a1))]
        f = bm.faces.new([bm.verts.new(p) for p in pts])
        f.material_index = i


def duomo(coll):
    R = Room(coll, 'duomo', 18, 36, 15.0, 'Duomo di San Donnino', door_x=0.0, door_w=2.4)
    P = R.P
    stone = [mat('pietra_a', '#d9cdb5', 0.8), mat('pietra_b', '#c4b59a', 0.8)]
    R.shell(None, mat('pietra_muro', '#dccfb4', 0.95), mat('volta', '#c9b79a', 0.9), tiles=stone)
    col, cap = mat('colonna', '#cdbf9f', 0.8), mat('capitello', '#b7a684', 0.8)
    for side in (-1, 1):
        for k in range(6):
            y = -12 + k * 4.4
            x = side * 4.2
            P.cyl((x, y, 4.0), 0.55, 8.0, col, seg=12)
            P.box((x, y, 8.2), (1.4, 1.4, 0.4), cap)
            R.col((x, y), 0.7, 0.7)
            if k < 5:
                arch(P, x, y + 0.7, y + 3.7, 8.4, 10.8, 0.9, mat('arco', '#d4c5a6', 0.9))
        P.box((side * 4.2, -1.0, 11.6), (0.9, 26, 1.6), mat('arco', '#d4c5a6', 0.9))
        P.box((side * 8.95, 0, 5.0), (0.05, 30, 0.6), mat('fascia_rossa', '#8a2f2f', 0.8))
    # apse with the altar; a stained-glass rose over the door
    gold = mat('oro_abside', '#d4ab52', 0.3, 0.6, emit=0.3)
    P.box((0, 17.6, 7.5), (8.0, 0.2, 9.0), mat('abside', '#a77a3e', 0.6))
    P.box((0, 17.45, 9.0), (5.0, 0.05, 4.5), gold)
    P.ball((0, 17.4, 9.0), (1.2, 0.05, 1.6), mat('mosaico_volto', '#e8d2a6', 0.5, emit=0.4))
    R.solid((0, 14.0, 0.25), (8.0, 4.0, 0.5), mat('presbiterio', '#bba78a', 0.8), pad=-0.2)
    R.solid((0, 14.5, 1.0), (2.6, 1.0, 1.0), mat('altare', '#efe8d8', 0.5))
    P.box((0, 14.5, 1.52), (2.8, 1.1, 0.04), mat('tovaglia_altare', '#f8f6f0', 0.7))
    for x in (-1.0, 1.0):
        P.cyl((x, 14.5, 1.8), 0.03, 0.5, gold, seg=6)
        P.ball((x, 14.5, 2.1), (0.04, 0.04, 0.07), mat('fiamma', '#ffcf6a', 0.3, emit=4.0), seg=(6, 4))
    P.cyl((0, -18.0, 10.5), 2.4, 0.12, mat('rosone', '#5a7fd0', 0.2, emit=1.4), axis='Y', seg=24)
    for k in range(8):
        a = k * math.pi / 4
        P.box((math.cos(a) * 1.2, -17.93, 10.5 + math.sin(a) * 1.2), (0.12, 0.05, 0.12),
              mat('rosone_vetro_%d' % (k % 3), ['#d04a3a', '#f2c14e', '#3fa36a'][k % 3], 0.2, emit=1.6))
    for side in (-1, 1):
        for k in range(4):
            window(P, side * 8.98, -10 + k * 7, 1.0, 2.6, 9.5, facing_y=False)
    # pews in two blocks
    pew = mat('banco_chiesa', '#6b4a30', 0.7)
    for side in (-1, 1):
        for k in range(8):
            y = -9.5 + k * 2.0
            x = side * 1.9
            R.solid((x, y, 0.45), (2.6, 0.45, 0.06), pew, pad=0.05)
            P.box((x, y - 0.25, 0.75), (2.6, 0.06, 0.6), pew)
            for dx in (-1.25, 1.25):
                P.box((x + dx, y, 0.45), (0.06, 0.5, 0.9), pew)
    R.npc(1, (-1.4, -3.5), 180, 'sit', seat=0.0)
    R.npc(2, (2.2, -7.5), 180, 'sit', seat=0.0)
    R.npc(3, (1.6, 0.5), 180, 'sit', seat=0.0)
    R.npc('ermes', (2.2, 12.0), 0, 'talk', who='ermes', role='parroco')
    # the candle stand and the relic of San Donnino
    R.solid((-6.5, 8.0, 0.5), (1.6, 0.8, 1.0), mat('ferro', '#3a3a3e', 0.5, 0.5))
    for k in range(10):
        x, y = -7.1 + (k % 5) * 0.3, 7.8 + (k // 5) * 0.35
        P.cyl((x, y, 1.12), 0.035, 0.22, mat('candela', '#f8f3e3', 0.6), seg=6)
        P.ball((x, y, 1.27), (0.025, 0.025, 0.05), mat('fiamma', '#ffcf6a', 0.3, emit=4.0), seg=(6, 4))
    R.act('candele', (-6.5, 6.9), 'Accendi una candela')
    R.solid((6.5, 10.0, 0.7), (1.4, 1.0, 1.4), mat('teca', '#b8a07a', 0.5))
    P.box((6.5, 10.0, 1.65), (1.0, 0.7, 0.5), mat('teca_vetro', '#cfe6f5', 0.1, emit=0.5))
    R.act('reliquia', (6.5, 8.9), 'La teca di San Donnino')
    for k, y in enumerate((-8.0, 4.0)):
        P.tube((0, y, 15.0), (0, y, 11.0), 0.02, 0.02, DARK(), seg=4)
        P.cyl((0, y, 10.8), 1.2, 0.1, gold, seg=12)
        for j in range(8):
            a = j * math.pi / 4
            P.ball((math.cos(a) * 1.15, y + math.sin(a) * 1.15, 11.0), (0.05, 0.05, 0.08), mat('fiamma', '#ffcf6a', 0.3, emit=4.0), seg=(6, 4))
        R.lamp(k + 1, (0, y, 10.0), '#ffd9a0', 1.4)
    return R.finish()


def build_interni():
    reset()
    MATS.clear()
    coll = new_coll('Interni')
    roots = [bar(coll), osteria(coll), officina(coll), casa(coll), duomo(coll)]
    for i, r in enumerate(roots):
        r.location = (i * 45, 0, 0)
    objs = [o for o in bpy.context.scene.objects if o.type in ('MESH', 'EMPTY')]
    kb = export(os.path.join(HERE, 'interni.raw.glb'), objs)
    tris = sum(sum(len(p.vertices) - 2 for p in o.data.polygons) for o in objs if o.type == 'MESH')
    return {'rooms': [r.name for r in roots], 'kB': kb, 'tris': tris, 'empties': sum(o.type == 'EMPTY' for o in objs)}


GROUPS = {'personaggi': build_personaggi, 'veicoli': build_veicoli, 'interni': build_interni}

if __name__ == '__main__':
    RESULT = {}
    for k, f in GROUPS.items():
        if ONLY in (None, k):
            RESULT[k] = f()
    result = RESULT
    print(RESULT)
