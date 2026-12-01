"""
FIDENZA APERTA — the people of the game, made from the free CC0 packs of
Quaternius (quaternius.com):

  * Universal Base Characters [Standard]: two base bodies (man and woman,
    about 12,500 triangles each), the eyes, eyebrows and five hairstyles;
  * Universal Animation Library [Standard]: 43 animations on the same
    65-bone skeleton.

The files go in blender/quaternius/ (see the README there). This script
dresses the bodies, lightens them for a town full of people and exports:

    personaggi-uomini.raw.glb   the male skeleton and the men
    personaggi-donne.raw.glb    the female skeleton and the women
    animazioni.raw.glb          the shared skeleton with the 14 clips

then scripts/pack.mjs compresses them into ../models/.

What makes them light:
  * 23 bones instead of 65: the fingers and the "leaf" bones go, their
    weights move to the hand (and the ball of the foot);
  * the clothes are the body itself, smoothed (no more anatomy under the
    clothes) and pushed out a little, so they cost no extra triangles;
  * decimation to about 2,900 triangles for the story characters and 1,900
    for the passers-by, hair, eyes and hats included (the head keeps more);
  * one material and one draw call per person: every face points into a
    16x1 palette texture (skin, top, trousers, shoes, hair, ...). The game
    builds the palettes of the passers-by itself, 40 of them, shared.

Interactive (Blender open, e.g. through the MCP add-on):
    exec(open(path).read(), {'__file__': path, '__name__': '__main__'})
Headless:
    blender -b --factory-startup --python games/fidenza-aperta/blender/build_people.py

Blender axes: X is the character's left, -Y is forward, Z up.
"""
import bpy, bmesh, math, os
from mathutils import Vector, Matrix, Quaternion

HERE = os.path.dirname(os.path.abspath(__file__))
Q = os.path.join(HERE, 'quaternius')

KEEP = ['root', 'pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'Head']
for s in ('l', 'r'):
    KEEP += [f'clavicle_{s}', f'upperarm_{s}', f'lowerarm_{s}', f'hand_{s}',
             f'thigh_{s}', f'calf_{s}', f'foot_{s}', f'ball_{s}']

# palette slots (u = (slot + .5) / 16)
SLOTS = ['skin', 'top', 'bottom', 'shoes', 'hair', 'accent', 'eyes', 'white',
         'extra', 'extra2', 'hat', 'belt', 'lips', 'x13', 'x14', 'x15']
SLOT = {n: i for i, n in enumerate(SLOTS)}
SKIN = ['#f1c7a5', '#e0ac85', '#c98e66', '#9c6644', '#6f4630']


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
    bpy.context.scene.render.fps = 24


def import_gltf(path):
    before = set(bpy.data.objects)
    imgs = set(bpy.data.images)
    try:
        bpy.ops.import_scene.gltf(filepath=path, merge_vertices=True)
    except TypeError:
        bpy.ops.import_scene.gltf(filepath=path)
    new = [o for o in bpy.data.objects if o not in before]
    for img in list(bpy.data.images):    # their textures are not used: flat palette colours
        if img not in imgs:
            bpy.data.images.remove(img)
    return new


def fcurve_bags(act):
    for layer in getattr(act, 'layers', []):
        for strip in layer.strips:
            for bag in strip.channelbags:
                yield bag
    if not getattr(act, 'layers', None) and hasattr(act, 'fcurves'):
        yield act


def bone_of(path):
    return path.split('"')[1] if path.startswith('pose.bones["') else None


# ------------------------------------------------------------------ skeleton
def parent_kept(rig, name):
    b = rig.data.bones[name]
    while b and b.name not in KEEP:
        b = b.parent
    return b.name if b else 'root'


def strip_rig(rig, meshes):
    """Fingers and leaf bones out; their weights go to the nearest kept parent."""
    target = {b.name: parent_kept(rig, b.name) for b in rig.data.bones}
    for ob in meshes:
        vg = ob.vertex_groups
        idx = {g.index: g.name for g in vg}
        for v in ob.data.vertices:
            w = {}
            for g in v.groups:
                n = target.get(idx[g.group], None)
                if n:
                    w[n] = w.get(n, 0) + g.weight
            top = sorted(w.items(), key=lambda kv: -kv[1])[:4]
            tot = sum(x for _, x in top) or 1
            for g in list(v.groups):
                vg[idx[g.group]].remove([v.index])
            for n, x in top:
                if n not in vg:
                    vg.new(name=n)
                vg[n].add([v.index], x / tot, 'REPLACE')
        for g in list(vg):
            if g.name not in KEEP:
                vg.remove(g)
    bpy.context.view_layer.objects.active = rig
    for o in bpy.context.selected_objects:
        o.select_set(False)
    rig.select_set(True)
    bpy.ops.object.mode_set(mode='EDIT')
    for eb in list(rig.data.edit_bones):
        if eb.name not in KEEP:
            rig.data.edit_bones.remove(eb)
    bpy.ops.object.mode_set(mode='OBJECT')


# ------------------------------------------------------------------ animations
CLIPS = {  # game name: animation of the library
    'idle': 'Idle_Loop', 'walk': 'Walk_Loop', 'run': 'Sprint_Loop', 'sit': 'Sitting_Idle_Loop',
    'talk': 'Idle_Talking_Loop', 'dance': 'Dance_Loop',
    'sit_talk': 'Sitting_Talking_Loop', 'fix': 'Fixing_Kneeling',
}


def clean_action(act):
    """Only rotations (and the pelvis position) of kept bones."""
    for bag in fcurve_bags(act):
        for fc in list(bag.fcurves):
            b = bone_of(fc.data_path)
            ok = b in KEEP and (fc.data_path.endswith('rotation_quaternion') or
                                (b == 'pelvis' and fc.data_path.endswith('location')))
            if not ok:
                bag.fcurves.remove(fc)


def assign(rig, act):
    ad = rig.animation_data or rig.animation_data_create()
    ad.action = act
    if hasattr(ad, 'action_slot') and ad.action_slot is None and len(act.slots):
        ad.action_slot = act.slots[0]


class Poser:
    """Custom clips on top of a library clip: some bones are aimed at a
    direction (in armature space) at every frame, the others keep the base."""

    def __init__(self, rig):
        self.rig = rig
        self.rest = {b.name: b.matrix_local.copy() for b in rig.data.bones}

    def chain(self, frame_mats, name, q):
        pb = self.rig.pose.bones[name]
        par = pb.parent.name
        M0 = frame_mats[par] @ self.rest[par].inverted() @ self.rest[name]
        frame_mats[name] = M0 @ q.to_matrix().to_4x4()
        return M0

    def aim(self, frame_mats, name, d):
        """Local rotation that points bone `name` along d (armature space)."""
        pb = self.rig.pose.bones[name]
        par = pb.parent.name
        M0 = frame_mats[par] @ self.rest[par].inverted() @ self.rest[name]
        y0 = M0.to_3x3().col[1].normalized()
        R = y0.rotation_difference(Vector(d).normalized())
        r0 = M0.to_quaternion()
        q = r0.inverted() @ R @ r0
        frame_mats[name] = M0 @ q.to_matrix().to_4x4()
        return q

    def make(self, name, base, length, fn, step=2):
        """fn(t, mats, aim) aims the bones it wants, in parent-to-child order."""
        rig, sc = self.rig, bpy.context.scene
        src = bpy.data.actions[base]
        assign(rig, src)
        f0, f1 = [int(round(x)) for x in src.frame_range]
        frames = list(range(0, length + 1, step))
        base_q = {}
        for f in frames:
            sc.frame_set(f0 + (f % max(1, f1 - f0)))
            base_q[f] = ({pb.name: pb.matrix.copy() for pb in rig.pose.bones},
                         {pb.name: pb.rotation_quaternion.copy() for pb in rig.pose.bones},
                         rig.pose.bones['pelvis'].location.copy())
        act = bpy.data.actions.new(name)
        act.use_fake_user = True
        assign(rig, act)
        for pb in rig.pose.bones:
            pb.rotation_mode = 'QUATERNION'
        for f in frames:
            mats, quats, ploc = base_q[f]
            t = f / length
            mats = dict(mats)
            out = {}

            def aim(bone, d):
                out[bone] = self.aim(mats, bone, d)
            fn(t, mats, aim)
            for pb in rig.pose.bones:
                pb.rotation_quaternion = out.get(pb.name, quats[pb.name])
                pb.keyframe_insert('rotation_quaternion', frame=f)
            rig.pose.bones['pelvis'].location = ploc
            rig.pose.bones['pelvis'].keyframe_insert('location', frame=f)
        return act


def custom_clips(rig):
    P = Poser(rig)
    S, C, T = math.sin, math.cos, 2 * math.pi
    B = rig.data.bones

    def wave(t, m, aim):
        a = S(T * t * 3)
        aim('upperarm_r', (-0.45, -0.15, 1))
        aim('lowerarm_r', (-0.25 - 0.45 * a, -0.25, 1))

    def cheer(t, m, aim):
        a = max(0, S(T * t * 2))
        for s, k in (('l', 1), ('r', -1)):
            aim(f'upperarm_{s}', (k * 0.35, -0.15 - 0.2 * a, 1))
            aim(f'lowerarm_{s}', (k * 0.12, -0.2 - 0.5 * a, 1))

    def drink(t, m, aim):
        # cup low in front, up to the mouth, a sip, down again
        u = max(0.0, min(1.0, 2.2 * S(math.pi * t) - 0.6))
        aim('upperarm_r', (-0.15, -0.55 - 0.2 * u, -1 + 0.75 * u))
        aim('lowerarm_r', (0.1 + 0.25 * u, -1, -0.15 + 1.6 * u))

    def sweep(t, m, aim):
        # wiping the counter: the right hand makes circles at waist height
        a, b = C(T * t * 2), S(T * t * 2)
        aim('upperarm_r', (-0.25 + 0.12 * a, -0.7 - 0.12 * b, -1))
        aim('lowerarm_r', (0.25 + 0.3 * a, -1, -0.15 + 0.1 * b))
        aim('upperarm_l', (0.25, -0.35, -1))
        aim('lowerarm_l', (-0.2, -1, -0.35))

    Lt, Lc = B['thigh_l'].length, B['calf_l'].length

    def pedal(t, m, aim):
        # seated on a saddle: feet on circles under the pelvis, knees forward
        for s, k, ph in (('l', 1, 0.0), ('r', -1, math.pi)):
            hip = (m['pelvis'] @ P.rest['pelvis'].inverted() @ P.rest[f'thigh_{s}']).translation
            a = T * t * 2 + ph
            tgt = Vector((hip.x, hip.y - 0.12 + 0.14 * S(a), hip.z - 0.66 + 0.14 * C(a)))
            d = tgt - hip
            dist = min(d.length, Lt + Lc - 1e-3)
            cosA = (Lt * Lt + dist * dist - Lc * Lc) / (2 * Lt * dist)
            A = math.acos(max(-1, min(1, cosA)))
            dn = d.normalized()
            side = Vector((1, 0, 0))
            th = Quaternion(side, A) @ dn   # rotate toward forward (-Y): sign checked by knee.y < hip.y
            if (hip + th * Lt).y > hip.y:
                th = Quaternion(side, -A) @ dn
            knee = hip + th * Lt
            aim(f'thigh_{s}', th)
            aim(f'calf_{s}', tgt - knee)

    def drive(t, m, aim):
        # in a car the legs go forward under the dashboard, not down
        for s, k in (('l', 1), ('r', -1)):
            aim(f'thigh_{s}', (k * 0.05, -1, 0.1))
            aim(f'calf_{s}', (k * 0.02, -0.6, -1))

    return [P.make('drive', 'Driving_Loop', 40, drive), P.make('wave', 'Idle_Loop', 48, wave), P.make('cheer', 'Idle_Loop', 24, cheer),
            P.make('drink', 'Idle_Loop', 72, drink), P.make('sweep', 'Idle_Loop', 48, sweep),
            P.make('pedal', 'Driving_Loop', 24, pedal)]


def build_animazioni():
    reset()
    objs = import_gltf(os.path.join(Q, 'UAL1_Standard.glb'))
    rig = next(o for o in objs if o.type == 'ARMATURE')
    for o in objs:
        if o.type == 'MESH':
            bpy.data.objects.remove(o, do_unlink=True)
    rig.name = 'Rig'
    strip_rig(rig, [])
    wanted = set(CLIPS.values()) | {'Idle_Loop', 'Driving_Loop'}
    for a in list(bpy.data.actions):
        if a.name not in wanted:
            bpy.data.actions.remove(a)
    for a in bpy.data.actions:
        clean_action(a)
    made = custom_clips(rig)
    for game, lib in CLIPS.items():
        bpy.data.actions[lib].name = game
    keep = set(CLIPS) | {a.name for a in made}
    for a in list(bpy.data.actions):
        if a.name not in keep:
            bpy.data.actions.remove(a)
        else:
            a.use_fake_user = True
    rig.animation_data.action = None
    for pb in rig.pose.bones:
        pb.rotation_quaternion = (1, 0, 0, 0)
        pb.location = (0, 0, 0)
    kb = export(os.path.join(HERE, 'animazioni.raw.glb'), [rig], animations=True)
    return {'clips': sorted(a.name for a in bpy.data.actions), 'kB': kb}


# ------------------------------------------------------------------ bodies
def mesh_tris(ob):
    return sum(len(p.vertices) - 2 for p in ob.data.polygons)


def dominant(ob):
    """vertex index -> (bone, weight dict)"""
    idx = {g.index: g.name for g in ob.vertex_groups}
    out = []
    for v in ob.data.vertices:
        w = {idx[g.group]: g.weight for g in v.groups}
        out.append(w)
    return out


def bone_z(rig, name):
    return (rig.matrix_world @ rig.data.bones[name].head_local).z


def zone_of(co, w, spec, rig_info):
    """Which palette slot a body vertex wears."""
    if not w:
        return 'skin'
    b = max(w, key=w.get)
    x, y, z = co
    ax = abs(x)
    waist = rig_info['waist']
    if b in ('Head', 'neck_01'):
        if spec.get('collar') and b == 'neck_01' and z < rig_info['neck'] + 0.03:
            return spec['collar']
        return 'skin'
    if b.startswith('foot') or b.startswith('ball'):
        return 'shoes'
    if b.startswith('hand'):
        return 'skin'
    if b.startswith('upperarm') or b.startswith('lowerarm') or b.startswith('clavicle'):
        sl = spec.get('sleeves', 'long')
        if sl == 'none' and not b.startswith('clavicle'):
            return 'skin'
        if sl == 'short' and ax > rig_info['shoulder'] + 0.12:
            return 'skin'
        if b.startswith('lowerarm') and sl == 'three' and ax > rig_info['elbow'] + 0.12:
            return 'skin'
        return 'top'
    if b.startswith('spine'):
        return 'top'
    if b == 'pelvis':
        return 'top' if z > waist else 'bottom'
    if b.startswith('thigh') or b.startswith('calf'):
        leg = spec.get('legs', 'long')
        if leg == 'shorts' and z < rig_info['knee'] + 0.16:
            return 'skin' if z > rig_info['ankle'] + 0.04 else 'shoes'
        if leg == 'capri' and z < rig_info['knee'] - 0.1:
            return 'skin'
        if z < rig_info['ankle'] + 0.03:
            return 'shoes'
        return 'bottom'
    return 'top'


PUSH = {'top': 0.011, 'bottom': 0.008, 'shoes': 0.014}
SMOOTH = {'top': 14, 'bottom': 12, 'shoes': 22}


def dress(ob, zones, spec):
    """Smooth the dressed parts (Taubin, keeps the volume) and push them out."""
    bm = bmesh.new()
    bm.from_mesh(ob.data)
    bm.verts.ensure_lookup_table()
    nb = [[e.other_vert(v).index for e in v.link_edges] for v in bm.verts]
    co = [v.co.copy() for v in bm.verts]
    it = {i: SMOOTH.get(z, 0) for i, z in enumerate(zones)}
    # a little extra for the coat and loose clothes
    for k in range(max(SMOOTH.values())):
        for lam in (0.5, -0.53):
            new = co[:]
            for i, n in enumerate(nb):
                if it[i] > k and n:
                    avg = sum((co[j] for j in n), Vector()) / len(n)
                    new[i] = co[i] + (avg - co[i]) * lam
            co = new
    for i, v in enumerate(bm.verts):
        v.co = co[i]
    bm.normal_update()
    for i, v in enumerate(bm.verts):
        p = PUSH.get(zones[i], 0)
        if p:
            v.co += v.normal * p * spec.get('loose', 1.0)
    bm.to_mesh(ob.data)
    bm.free()


def shape(ob, spec, info):
    """Build and belly: wider, rounder people from the same body."""
    k = spec.get('build', 1.0)
    belly = spec.get('belly', 0)
    if k == 1.0 and not belly:
        return
    W = dominant(ob)
    for v, w in zip(ob.data.vertices, W):
        if not w:
            continue
        b = max(w, key=w.get)
        c = v.co
        if b in ('Head', 'neck_01') or b.startswith('hand') or b.startswith('foot') or b.startswith('ball'):
            continue
        if b.startswith('spine') or b == 'pelvis' or b.startswith('clavicle'):
            c.x *= k
            c.y = info['spine_y'] + (c.y - info['spine_y']) * k
            if belly and c.y < info['spine_y']:
                g = math.exp(-((c.z - info['belly_z']) / 0.16) ** 2)
                c.y -= belly * g * (1 if abs(c.x) < 0.2 else 0.5)
        elif b.startswith('upperarm') or b.startswith('lowerarm'):
            c.y *= k
            c.z = info['arm_z'] + (c.z - info['arm_z']) * k
        elif b.startswith('thigh') or b.startswith('calf'):
            cx = info['leg_x'] * (1 if c.x > 0 else -1)
            c.x = cx + (c.x - cx) * k
            c.y *= k


def head_scale(objs, rig, k):
    pivot = rig.matrix_world @ rig.data.bones['neck_01'].head_local
    for ob in objs:
        W = dominant(ob)
        for v, w in zip(ob.data.vertices, W):
            h = w.get('Head', 0) + 0.5 * w.get('neck_01', 0)
            if h > 0:
                v.co = pivot + (v.co - pivot) * (1 + (k - 1) * min(1, h))


def decimate(ob, tris, keep_group=None):
    now = mesh_tris(ob)
    if now <= tris:
        return
    m = ob.modifiers.new('dec', 'DECIMATE')
    m.ratio = tris / now
    m.use_collapse_triangulate = True
    if keep_group and keep_group in ob.vertex_groups:
        m.vertex_group = keep_group
        m.vertex_group_factor = 0.6
        m.invert_vertex_group = True   # the group is spared
    apply_mods(ob)


def apply_mods(ob):
    bpy.context.view_layer.objects.active = ob
    for o in bpy.context.selected_objects:
        o.select_set(False)
    ob.select_set(True)
    for m in list(ob.modifiers):
        if m.type != 'ARMATURE':
            bpy.ops.object.modifier_apply(modifier=m.name)


def set_uv(ob, slot_of_face):
    me = ob.data
    while me.uv_layers:
        me.uv_layers.remove(me.uv_layers[0])
    uv = me.uv_layers.new(name='UVMap')
    for p in me.polygons:
        u = (SLOT[slot_of_face(p)] + 0.5) / 16
        for li in p.loop_indices:
            uv.data[li].uv = (u, 0.5)


def skin_to(ob, rig, groups):
    """Rigid parts (hair, hats, glasses...) follow one bone, or a blend."""
    for g in list(ob.vertex_groups):
        ob.vertex_groups.remove(g)
    for n, w in groups.items():
        vg = ob.vertex_groups.new(name=n)
        vg.add([v.index for v in ob.data.vertices], w, 'REPLACE')
    bind(ob, rig)


def bind(ob, rig):
    for m in list(ob.modifiers):
        if m.type == 'ARMATURE':
            ob.modifiers.remove(m)
    mw = ob.matrix_world.copy()
    ob.parent = rig
    ob.matrix_world = mw
    mod = ob.modifiers.new('Rig', 'ARMATURE')
    mod.object = rig


def bake_transform(ob):
    """Mesh in world coordinates, object at the origin (parent kept)."""
    mw = ob.matrix_world.copy()
    ob.data.transform(mw)
    ob.parent = None
    ob.matrix_world = Matrix.Identity(4)


# ---------------------------------------------------------------- accessories
def prim(kind, loc, size, rot=(0, 0, 0), seg=10):
    bm = bmesh.new()
    if kind == 'box':
        bmesh.ops.create_cube(bm, size=1.0)
    elif kind == 'cyl':
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=0.5, radius2=0.5, depth=1.0)
    elif kind == 'cone':   # radius1 bottom 0.5, top given by size[3]
        bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=0.5, radius2=0.5 * size[3], depth=1.0)
    elif kind == 'ball':
        bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=max(4, seg // 2), radius=0.5)
    elif kind == 'tube':   # open cone (skirts, coats)
        bmesh.ops.create_cone(bm, cap_ends=False, segments=seg, radius1=0.5, radius2=0.5 * size[3], depth=1.0)
    bmesh.ops.scale(bm, vec=Vector(size[:3]), verts=bm.verts)
    bmesh.ops.rotate(bm, cent=Vector(), matrix=Matrix.Rotation(rot[0], 3, 'X') @ Matrix.Rotation(rot[1], 3, 'Y') @ Matrix.Rotation(rot[2], 3, 'Z'), verts=bm.verts)
    bmesh.ops.translate(bm, vec=Vector(loc), verts=bm.verts)
    return bm


def part(name, pieces, rig, groups, slot):
    """pieces: list of bmesh; one object, all faces in palette slot `slot`."""
    me = bpy.data.meshes.new(name)
    bm = bmesh.new()
    for p in pieces:
        tmp = bpy.data.meshes.new('tmp')
        p.to_mesh(tmp)
        bm.from_mesh(tmp)
        bpy.data.meshes.remove(tmp)
        p.free()
    bm.to_mesh(me)
    bm.free()
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    for p in me.polygons:
        p.use_smooth = False
    ob['slot'] = slot
    skin_to(ob, rig, groups)
    return ob


def accessories(spec, rig, info):
    """Hats, glasses, skirts, aprons... modelled here, rigid on their bones."""
    H = info['head']            # head bone head (world)
    top = info['top']           # top of the skull
    fy = info['face_y']         # front of the face
    out = []
    hat = spec.get('hat')
    hx = top - 0.02
    if hat == 'cap':
        out.append(part('cap', [prim('cyl', (0, H.y + 0.005, hx - 0.01), (0.215, 0.235, 0.09), seg=12),
                                prim('box', (0, fy - 0.03, hx - 0.05), (0.17, 0.12, 0.015))], rig, {'Head': 1}, 'hat'))
    elif hat == 'helmet':
        out.append(part('helmet', [prim('ball', (0, H.y + 0.01, hx - 0.03), (0.24, 0.27, 0.2), seg=10)], rig, {'Head': 1}, 'hat'))
    elif hat == 'vigile':
        out.append(part('kepi', [prim('cyl', (0, H.y + 0.005, hx + 0.01), (0.23, 0.25, 0.1), seg=12),
                                 prim('box', (0, fy - 0.035, hx - 0.03), (0.17, 0.1, 0.015))], rig, {'Head': 1}, 'hat'))
        out.append(part('kepi_band', [prim('cyl', (0, H.y + 0.005, hx - 0.03), (0.235, 0.255, 0.03), seg=12)], rig, {'Head': 1}, 'belt'))
    elif hat == 'aviator':
        out.append(part('aviator', [prim('ball', (0, H.y + 0.01, hx - 0.04), (0.235, 0.255, 0.19), seg=10)], rig, {'Head': 1}, 'hat'))
    elif hat == 'beret':
        out.append(part('beret', [prim('cyl', (0.02, H.y + 0.01, hx), (0.25, 0.25, 0.05), rot=(0, 0.15, 0), seg=10)], rig, {'Head': 1}, 'accent'))
    if spec.get('glasses'):
        gz = info['eye_z']
        out.append(part('glasses', [prim('box', (sx * 0.032, fy - 0.012, gz), (0.044, 0.008, 0.024)) for sx in (-1, 1)] +
                        [prim('box', (0, fy - 0.012, gz + 0.008), (0.11, 0.006, 0.006))], rig, {'Head': 1}, spec['glasses']))
    sk = spec.get('skirt')
    if sk:
        z0, z1 = info['waist'] + 0.02, spec.get('skirt_to', info['knee'] + 0.02)
        out.append(part('skirt', [prim('tube', (0, info['spine_y'], (z0 + z1) / 2), (0.33 * spec.get('build', 1), 0.25 * spec.get('build', 1), z0 - z1, 0.82), seg=12)],
                        rig, {'pelvis': 0.6, 'thigh_l': 0.2, 'thigh_r': 0.2}, sk))
    coat = spec.get('coat')
    if coat:
        z0, z1 = info['waist'] + 0.06, 0.12
        b = spec.get('build', 1)
        out.append(part('coat', [prim('tube', (0, info['spine_y'], (z0 + z1) / 2), (0.36 * b + 0.04, 0.29 * b + 0.04, z0 - z1, 0.82), seg=12)],
                        rig, {'pelvis': 0.7, 'thigh_l': 0.15, 'thigh_r': 0.15}, coat))
    ap = spec.get('apron')
    if ap:
        b = spec.get('build', 1)
        out.append(part('apron', [prim('box', (0, info['front_y'] - 0.02 * b - 0.01, info['waist'] - 0.2), (0.3, 0.012, 0.5))],
                        rig, {'pelvis': 0.8, 'spine_01': 0.2}, ap))
    if spec.get('tie'):
        out.append(part('tie', [prim('box', (0, info['chest_y'] - 0.008, info['neck'] - 0.17), (0.05, 0.01, 0.3))], rig, {'spine_03': 1}, spec['tie']))
    if spec.get('backpack'):
        out.append(part('backpack', [prim('box', (0, info['back_y'] + 0.2, info['neck'] - 0.25), (0.4, 0.36, 0.4))], rig, {'spine_03': 1}, spec['backpack']))
    if spec.get('scarf'):
        out.append(part('scarf', [prim('cyl', (0, H.y, info['neck'] - 0.01), (0.17, 0.17, 0.07), seg=10),
                                  prim('box', (0.05, info['chest_y'] - 0.02, info['neck'] - 0.14), (0.07, 0.015, 0.22))], rig, {'neck_01': 0.5, 'spine_03': 0.5}, spec['scarf']))
    if spec.get('belt'):
        out.append(part('belt', [prim('cyl', (0, info['spine_y'], info['waist'] - 0.005), (0.34 * spec.get('build', 1), 0.25 * spec.get('build', 1), 0.045), seg=12)],
                        rig, {'pelvis': 1}, spec['belt']))
    if spec.get('bag'):
        out.append(part('bag', [prim('box', (0.2, info['spine_y'], info['waist'] - 0.08), (0.06, 0.26, 0.2))], rig, {'pelvis': 1}, spec['bag']))
    return out


# ---------------------------------------------------------------- characters
def characters():
    N = dict(skin='#e0ac85', top='#5577aa', bottom='#39404d', shoes='#2b2b2e', hair='#3b2a20', accent='#c04a3a')
    base = dict(eyes='#1c1410', white='#f4f3ef', lips='#b06a5e')
    C = lambda **kw: {**base, **kw}
    return {
        'nico': ('M', C(skin=SKIN[1], top='#e8732c', bottom='#2f4466', shoes='#f2f0ea', hair='#4a3020', extra='#1f9e8f',
                        hairstyle='Hair_SimpleParted', backpack='extra')),
        'rina': ('F', C(skin=SKIN[0], top='#8c2f39', bottom='#3e3a46', shoes='#3a2a24', hair='#c9c6c2', extra='#f3efe6', extra2='#7a1f2a',
                        hairstyle='Hair_Buns', skirt='bottom', apron='extra', glasses='extra2', build=1.05, belly=0.02)),
        'bruno': ('M', C(skin=SKIN[2], top='#2f5d8a', bottom='#2f5d8a', shoes='#232323', hair='#2a2420', hat='cap', hat_c='#c33a2c',
                         hairstyle='Hair_Buzzed', beard=True, build=1.16, belly=0.07)),
        'giada': ('F', C(skin=SKIN[3], top='#16a39a', bottom='#1b1d22', shoes='#f5d33b', hair='#141214', hat_c='#f5d33b',
                         hairstyle='Hair_Long', hat='helmet', sleeves='short', legs='shorts', build=0.95)),
        'ermes': ('M', C(skin=SKIN[0], top='#17171b', bottom='#17171b', shoes='#111111', hair='#b9b6b1', extra='#17171b', extra2='#a3a3a3',
                         hairstyle='Hair_Buzzed', coat='extra', collar='white', glasses='extra2', build=1.08, belly=0.05)),
        'valcavi': ('M', C(skin=SKIN[1], top='#55585f', bottom='#4a4d54', shoes='#150f0c', hair='#111012', extra2='#0d0d10', belt='#b0182b',
                           hairstyle='Hair_SimpleParted', collar='white', tie='belt', glasses='extra2')),
        'tullio': ('M', C(skin=SKIN[1], top='#6b4026', bottom='#6d6a55', shoes='#2d1d14', hair='#e3e0da', hat_c='#4a2c1a', extra='#f4f1ea',
                          hairstyle=None, beard=True, hat='aviator', scarf='extra', build=1.02)),
        'vigile': ('M', C(skin=SKIN[2], top='#1f2b45', bottom='#1f2b45', shoes='#0e0e10', hair='#2a2420', hat_c='#f5f6f8', belt='#f5f6f8',
                          hairstyle='Hair_Buzzed', hat='vigile', belt_on=True, build=1.05)),
        'lalla': ('F', C(skin=SKIN[0], top='#1c1c20', bottom='#26262b', shoes='#a8322f', hair='#b8412a', extra='#285c3e',
                         hairstyle='Hair_Long', apron='extra', sleeves='three')),
        # passers-by: colours change per person in the game (palettes of 40)
        'npc_uomo': ('M', C(**N, hairstyle='Hair_SimpleParted', sleeves='short')),
        'npc_uomo_barba': ('M', C(**N, hairstyle='Hair_Buzzed', beard=True, build=1.12, belly=0.06)),
        'npc_uomo_cappello': ('M', C(**N, hairstyle=None, hat='beret', build=1.04)),
        'npc_donna': ('F', C(**N, hairstyle='Hair_Long', bag='accent')),
        'npc_donna_gonna': ('F', C(**N, hairstyle='Hair_Buns', skirt='bottom', sleeves='short')),
        'npc_donna_caschetto': ('F', C(**N, hairstyle='Hair_BuzzedFemale', glasses='shoes', legs='capri')),
        'npc_ragazzo': ('M', C(**N, hairstyle='Hair_Buzzed', sleeves='short', legs='shorts', build=0.94)),
    }


def body_info(rig, body):
    Bz = lambda n: bone_z(rig, n)
    head = rig.matrix_world @ rig.data.bones['Head'].head_local
    vs = [body.matrix_world @ v.co for v in body.data.vertices]
    W = dominant(body)
    headv = [c for c, w in zip(vs, W) if w and max(w, key=w.get) == 'Head']
    chest = [c for c, w in zip(vs, W) if w and max(w, key=w.get) == 'spine_03']
    spine = [c for c, w in zip(vs, W) if w and max(w, key=w.get) in ('spine_01', 'pelvis')]
    return dict(
        head=head, top=max(c.z for c in headv), face_y=min(c.y for c in headv),
        eye_z=head.z + 0.075, neck=Bz('neck_01'), waist=Bz('pelvis') + 0.07,
        knee=Bz('calf_l'), ankle=Bz('foot_l'), spine_y=sum(c.y for c in spine) / len(spine),
        chest_y=min(c.y for c in chest), back_y=max(c.y for c in chest), front_y=min(c.y for c in spine),
        belly_z=Bz('pelvis') + 0.16, arm_z=Bz('upperarm_l'), leg_x=abs((rig.matrix_world @ rig.data.bones['thigh_l'].head_local).x),
        shoulder=abs((rig.matrix_world @ rig.data.bones['upperarm_l'].head_local).x),
        elbow=abs((rig.matrix_world @ rig.data.bones['lowerarm_l'].head_local).x),
    )


def load_body(sex):
    f = {'M': 'Superhero_Male_FullBody.gltf', 'F': 'Superhero_Female_FullBody.gltf'}[sex]
    objs = import_gltf(os.path.join(Q, f))
    rig = next(o for o in objs if o.type == 'ARMATURE')
    rig.name = 'Rig_' + sex
    meshes = [o for o in objs if o.type == 'MESH' and o.parent == rig]
    for o in objs:
        if o.type == 'MESH' and o.parent != rig:
            bpy.data.objects.remove(o, do_unlink=True)
    strip_rig(rig, meshes)
    body = max(meshes, key=mesh_tris)
    eyes = next(o for o in meshes if 'Eye' in o.name and 'brow' not in o.name.lower() and o is not body and mesh_tris(o) == 768)
    brows = next(o for o in meshes if o not in (body, eyes))
    for o in (body, eyes, brows):
        mw = o.matrix_world.copy()
        o.data.transform(mw)
        o.matrix_world = Matrix.Identity(4)
        o.data.materials.clear()
    return rig, body, eyes, brows


def load_hair(name, rig):
    objs = import_gltf(os.path.join(Q, 'hair', name + '.gltf'))
    hrig = next(o for o in objs if o.type == 'ARMATURE')
    mesh = next(o for o in objs if o.type == 'MESH' and o.parent == hrig)
    off = (rig.matrix_world @ rig.data.bones['Head'].head_local) - (hrig.matrix_world @ hrig.data.bones['Head'].head_local)
    mw = mesh.matrix_world.copy()
    mesh.data.transform(Matrix.Translation(off) @ mw)
    mesh.parent = None
    mesh.matrix_world = Matrix.Identity(4)
    for m in list(mesh.modifiers):
        mesh.modifiers.remove(m)
    for o in objs:
        if o is not mesh:
            bpy.data.objects.remove(o, do_unlink=True)
    mesh.data.materials.clear()
    return mesh


def palette_hex(colours):
    return [colours.get(n, '#ff00ff') for n in SLOTS]


def palette_material():
    """One material shared by everybody: a 16x1 grey ramp, so the UVs are
    kept. The game paints each person with the colours in the 'palette'
    extra of the mesh (or with a passer-by palette)."""
    m = bpy.data.materials.get('pal')
    if m:
        return m
    img = bpy.data.images.new('pal', 16, 1, alpha=False)
    px = []
    for i in range(16):
        g = 0.3 + 0.04 * i
        px += [g, g, g, 1.0]
    img.pixels = px
    img.file_format = 'PNG'
    img.pack()
    m = bpy.data.materials.new('pal')
    if hasattr(m, 'use_nodes') and not m.use_nodes:
        m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes.get('Principled BSDF')
    tex = nt.nodes.new('ShaderNodeTexImage')
    tex.image = img
    tex.interpolation = 'Closest'
    nt.links.new(tex.outputs['Color'], bsdf.inputs['Base Color'])
    bsdf.inputs['Roughness'].default_value = 0.8
    m.use_backface_culling = True
    return m


def make_character(who, sex, spec, src, budget):
    rig, body0, eyes0, brows0 = src
    body, eyes, brows = _dup(body0), _dup(eyes0), _dup(brows0)
    info = body_info(rig, body)
    # 1. shape and clothes on the full-resolution body
    shape(body, spec, info)
    W = dominant(body)
    zones = [zone_of(v.co, w, spec, info) for v, w in zip(body.data.vertices, W)]
    if spec.get('coat'):
        zones = ['top' if z == 'bottom' else z for z in zones]
    dress(body, zones, spec)

    def body_slot(p):
        zs = [zones[i] for i in p.vertices]
        return max(set(zs), key=zs.count)
    # colours before decimating: the collapse keeps the UV seams, so the
    # edges of sleeves, trousers and shoes stay clean
    set_uv(body, body_slot)
    # 2. lighter
    decimate(body, budget['body'], keep_group='Head')
    decimate(eyes, 60)
    decimate(brows, 80)
    set_uv(eyes, lambda p: 'eyes')
    set_uv(brows, lambda p: 'hair')
    parts = [body, eyes, brows]
    # 3. hair, beard, hats and the rest
    hs = spec.get('hairstyle')
    if spec.get('hat') in ('helmet', 'aviator', 'vigile', 'cap') and hs in ('Hair_SimpleParted', 'Hair_Buns'):
        hs = 'Hair_Buzzed' if sex == 'M' else 'Hair_BuzzedFemale'
    if hs:
        h = load_hair(hs, rig)
        decimate(h, budget['hair'])
        set_uv(h, lambda p: 'hair')
        skin_to(h, rig, {'Head': 1})
        parts.append(h)
    if spec.get('beard'):
        b = load_hair('Hair_Beard', rig)
        decimate(b, 220)
        set_uv(b, lambda p: 'hair')
        skin_to(b, rig, {'Head': 1})
        parts.append(b)
    colours = dict(spec)
    for k in ('hat_c',):
        if k in spec:
            colours['hat'] = spec[k]
    if 'belt' not in colours or not isinstance(colours.get('belt'), str) or not colours['belt'].startswith('#'):
        colours['belt'] = colours.get('accent', '#333333')
    if spec.get('belt_on'):
        spec = dict(spec, belt='belt')
    else:
        spec = {k: v for k, v in spec.items() if k != 'belt'}
    for p in accessories(spec, rig, info):
        set_uv(p, lambda f, s=p['slot']: s)
        parts.append(p)
    # 4. one mesh, one material
    for p in parts:
        bind(p, rig)
    head_scale(parts, rig, budget.get('head', 1.08))
    bpy.context.view_layer.objects.active = body
    for o in bpy.context.selected_objects:
        o.select_set(False)
    for p in parts:
        p.select_set(True)
    bpy.ops.object.join()
    body.name = 'char_' + who
    body.data.name = 'char_' + who
    body['character'] = who
    for a in list(body.data.color_attributes):   # source vertex colours: not used
        body.data.color_attributes.remove(a)
    body.data.materials.clear()
    body.data.materials.append(palette_material())
    body['palette'] = palette_hex({k: v for k, v in colours.items() if isinstance(v, str) and v.startswith('#')})
    for p in body.data.polygons:
        p.use_smooth = True
    return body


def _dup(o):
    c = o.copy()
    c.data = o.data.copy()
    for coll in o.users_collection:
        coll.objects.link(c)
    return c


def build_personaggi():
    reset()
    out = {}
    for sex, fname in (('M', 'personaggi-uomini'), ('F', 'personaggi-donne')):
        src = load_body(sex)
        made = []
        for who, (s, spec) in characters().items():
            if s != sex:
                continue
            npc = who.startswith('npc_')
            budget = dict(body=1500 if npc else 2300, hair=260 if npc else 420)
            made.append(make_character(who, sex, spec, src, budget))
        for o in src[1:]:
            bpy.data.objects.remove(o, do_unlink=True)
        kb = export(os.path.join(HERE, fname + '.raw.glb'), [src[0]] + made, animations=False)
        out[fname] = dict(kB=kb, tris={m.name: mesh_tris(m) for m in made})
        for o in [src[0]] + made:
            bpy.data.objects.remove(o, do_unlink=True)
    return out


def export(path, objects, animations=False):
    if bpy.context.mode != 'OBJECT':
        bpy.ops.object.mode_set(mode='OBJECT')
    for o in bpy.context.scene.objects:
        o.select_set(o in objects)
    opts = dict(filepath=path, export_format='GLB', export_extras=True, export_yup=True, export_apply=False,
                export_cameras=False, export_lights=False, use_selection=True, export_materials='EXPORT',
                export_skins=True, export_def_bones=False)
    if animations:
        opts.update(export_animations=True, export_animation_mode='ACTIONS', export_force_sampling=True,
                    export_frame_range=False, export_anim_single_armature=True, export_optimize_animation_size=True)
    else:
        opts.update(export_animations=False)
    try:
        bpy.ops.export_scene.gltf(**opts)
    except TypeError:
        for k in ('export_anim_single_armature', 'export_optimize_animation_size', 'export_def_bones'):
            opts.pop(k, None)
        bpy.ops.export_scene.gltf(**opts)
    return round(os.path.getsize(path) / 1024)


ONLY = globals().get('ONLY')
if __name__ == '__main__':
    report = {}
    if ONLY in (None, 'animazioni'):
        report['animazioni'] = build_animazioni()
    if ONLY in (None, 'personaggi'):
        report['personaggi'] = build_personaggi()
    print(report)
    RESULT = report
