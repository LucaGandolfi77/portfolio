"""
Morfalia: Gemma, the protagonist (internal id "mimo"), an original design.

A bud spirit woken from the glass case: a big ivory porcelain head under two
teal leaves and a curled tendril, a small acorn-like body tied with a teal woven
band, a glowing amber core on the chest (the one part the powers tint), leaf
paddles for hands and two round feet. No human figure, no purple blob.

Built from primitives, rigidly skinned to the 7 bones the whole cast uses
(root, torso, head, arm-left, arm-right, leg-left, leg-right) so the game can
attach things to `head` as before. It carries its own six clips:
idle, walk, sprint, interact-right, pick-up, emote-yes.

Output: blender/mimo.raw.glb, packed into models/mimo.glb by scripts/pack.mjs (mesh `char_mimo`, rig `rig_mimo`, one vertex-colour
material `corpo` and one emissive material `nucleo`). Headless, from a fresh
factory scene, so no open .blend is touched:

    blender -b --factory-startup --python games/morfalia/blender/build_mimo.py
    blender -b --factory-startup --python games/morfalia/blender/build_mimo.py -- --preview /tmp/mimo.png
"""
import math
import os
import sys

import bpy
import bmesh
from mathutils import Vector, Matrix

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.join(HERE, 'mimo.raw.glb')
ARGS = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
PREVIEW = ARGS[ARGS.index('--preview') + 1] if '--preview' in ARGS else None

FPS = 30
PALETTE = {
    'ivory': (0.93, 0.89, 0.80),
    'ivory_dark': (0.55, 0.36, 0.24),
    'wood': (0.16, 0.42, 0.42),
    'leaf': (0.22, 0.68, 0.46),
    'leaf_light': (0.50, 0.83, 0.62),
    'leaf_dark': (0.14, 0.45, 0.36),
    'eye': (0.13, 0.10, 0.20),
    'white': (1.0, 1.0, 1.0),
    'blush': (0.95, 0.58, 0.50),
}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.context.scene.render.fps = FPS


# ---------- mesh parts: each is (bmesh geometry, colour, bone, material) ----------
PARTS = []


def part(make, color, bone, loc=(0, 0, 0), scale=(1, 1, 1), rot=(0, 0, 0), mat='corpo'):
    bm = bmesh.new()
    make(bm)
    m = (Matrix.Translation(loc)
         @ Matrix.Rotation(rot[2], 4, 'Z') @ Matrix.Rotation(rot[1], 4, 'Y') @ Matrix.Rotation(rot[0], 4, 'X')
         @ Matrix.Diagonal((*scale, 1)))
    bmesh.ops.transform(bm, matrix=m, verts=bm.verts)
    PARTS.append((bm, color, bone, mat))


def sphere(seg=12, rings=8, r=1.0):
    return lambda bm: bmesh.ops.create_uvsphere(bm, u_segments=seg, v_segments=rings, radius=r)


def ico(sub=1, r=1.0):
    return lambda bm: bmesh.ops.create_icosphere(bm, subdivisions=sub, radius=r)


def torus(R=1.0, r=0.2, seg=16, sides=6, arc=1.0):
    def make(bm):
        verts = []
        for i in range(seg + (0 if arc >= 1 else 1)):
            a = arc * 2 * math.pi * i / seg
            ring = []
            for j in range(sides):
                b = 2 * math.pi * j / sides
                ring.append(bm.verts.new(((R + r * math.cos(b)) * math.cos(a), (R + r * math.cos(b)) * math.sin(a), r * math.sin(b))))
            verts.append(ring)
        n = len(verts)
        for i in range(n if arc >= 1 else n - 1):
            a, b = verts[i], verts[(i + 1) % n]
            for j in range(sides):
                bm.faces.new((a[j], b[j], b[(j + 1) % sides], a[(j + 1) % sides]))
    return make


def cone(r1=1.0, r2=0.0, d=1.0, seg=8):
    return lambda bm: bmesh.ops.create_cone(bm, cap_ends=True, segments=seg, radius1=r1, radius2=r2, depth=d)


def build_parts():
    # feet (legs)
    for sx, bone in ((1, 'leg-left'), (-1, 'leg-right')):
        part(sphere(10, 6, 1), PALETTE['ivory_dark'], bone, loc=(0.09 * sx, -0.02, 0.055), scale=(0.085, 0.11, 0.06))
    # body: a small acorn pod, slightly pear shaped
    def pod(bm):
        bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1)
        for v in bm.verts:
            z = v.co.z
            k = 1.0 + 0.18 * (-z)          # wider at the bottom
            v.co.x *= k
            v.co.y *= k
    part(pod, PALETTE['ivory'], 'torso', loc=(0, 0, 0.25), scale=(0.17, 0.155, 0.16))
    # woven band around the waist
    part(torus(1.0, 0.1, 18, 5), PALETTE['wood'], 'torso', loc=(0, 0, 0.2), scale=(0.178, 0.166, 0.2))
    # the core: the powers tint it (own material)
    part(ico(1, 1), (1, 1, 1), 'torso', loc=(0, -0.158, 0.3), scale=(0.055, 0.035, 0.06), mat='nucleo')
    # head: big porcelain sphere, a touch wider than tall
    part(sphere(18, 12, 1), PALETTE['ivory'], 'head', loc=(0, 0, 0.6), scale=(0.27, 0.25, 0.24))
    # face: eyes, glints, blush
    for sx in (1, -1):
        part(sphere(10, 6, 1), PALETTE['eye'], 'head', loc=(0.095 * sx, -0.225, 0.6), scale=(0.045, 0.03, 0.065))
        part(sphere(6, 4, 1), PALETTE['white'], 'head', loc=(0.083 * sx, -0.252, 0.63), scale=(0.016, 0.01, 0.018))
        part(sphere(10, 6, 1), PALETTE['blush'], 'head', loc=(0.155 * sx, -0.196, 0.54), scale=(0.05, 0.012, 0.03), rot=(0, 0, -0.6 * sx))
    # mouth: a small dark curve
    part(torus(1.0, 0.25, 8, 4, arc=0.5), PALETTE['eye'], 'head', loc=(0, -0.238, 0.545), scale=(0.025, 0.01, 0.018), rot=(math.pi / 2, math.pi, 0))
    # two leaves on top, with lighter veins, and a curled tendril
    for sx in (1, -1):
        part(sphere(12, 6, 1), PALETTE['leaf'], 'head', loc=(0.13 * sx, 0.0, 0.88), scale=(0.2, 0.085, 0.032), rot=(0.25, -0.55 * sx, 0.1 * sx))
        part(sphere(6, 4, 1), PALETTE['leaf_light'], 'head', loc=(0.13 * sx, -0.004, 0.895), scale=(0.15, 0.013, 0.013), rot=(0.25, -0.55 * sx, 0.1 * sx))
    part(cone(0.035, 0.022, 0.12, 6), PALETTE['leaf_dark'], 'head', loc=(0, 0, 0.84))
    part(torus(1.0, 0.28, 12, 5, arc=0.75), PALETTE['leaf_dark'], 'head', loc=(0, 0.03, 0.95), scale=(0.05, 0.05, 0.05), rot=(math.pi / 2, 0, 0))
    # hands: leaf paddles
    for sx, bone in ((1, 'arm-left'), (-1, 'arm-right')):
        part(sphere(10, 6, 1), PALETTE['leaf'], bone, loc=(0.205 * sx, -0.01, 0.26), scale=(0.035, 0.05, 0.085), rot=(0, 0.35 * sx, 0))


BONES = {
    # name: (head, tail, parent)
    'root': ((0, 0, 0), (0, 0, 0.1), None),
    'torso': ((0, 0, 0.12), (0, 0, 0.4), 'root'),
    'head': ((0, 0, 0.4), (0, 0, 0.9), 'torso'),
    'arm-left': ((0.17, 0, 0.33), (0.21, 0, 0.2), 'torso'),
    'arm-right': ((-0.17, 0, 0.33), (-0.21, 0, 0.2), 'torso'),
    'leg-left': ((0.09, 0, 0.14), (0.09, 0, 0.02), 'root'),
    'leg-right': ((-0.09, 0, 0.14), (-0.09, 0, 0.02), 'root'),
}


def make_rig(name='mimo', bones=BONES):
    arm = bpy.data.armatures.new('rig_' + name)
    rig = bpy.data.objects.new('rig_' + name, arm)
    bpy.context.scene.collection.objects.link(rig)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    eb = {}
    for bone, (h, t, parent) in bones.items():
        b = arm.edit_bones.new(bone)
        b.head, b.tail = h, t
        b.roll = 0
        if parent:
            b.parent = eb[parent]
        eb[bone] = b
    bpy.ops.object.mode_set(mode='OBJECT')
    return rig


def make_materials():
    corpo = bpy.data.materials.new('corpo')
    corpo.use_nodes = True
    nt = corpo.node_tree
    bsdf = nt.nodes['Principled BSDF']
    bsdf.inputs['Roughness'].default_value = 0.55
    attr = nt.nodes.new('ShaderNodeVertexColor')
    attr.layer_name = 'Col'
    nt.links.new(attr.outputs['Color'], bsdf.inputs['Base Color'])
    nucleo = bpy.data.materials.new('nucleo')
    nucleo.use_nodes = True
    b2 = nucleo.node_tree.nodes['Principled BSDF']
    b2.inputs['Base Color'].default_value = (0.9, 0.42, 0.08, 1)
    b2.inputs['Emission Color'].default_value = (1.0, 0.55, 0.12, 1)
    b2.inputs['Emission Strength'].default_value = 0.8
    b2.inputs['Roughness'].default_value = 0.3
    return corpo, nucleo


def make_mesh(rig, corpo, nucleo=None, name='mimo'):
    bm = bmesh.new()
    col_layer = bm.loops.layers.color.new('Col')
    deform = bm.verts.layers.deform.verify()
    bone_index = {name: i for i, name in enumerate(BONES)}
    for src, color, bone, mat in PARTS:
        vmap = {}
        for v in src.verts:
            nv = bm.verts.new(v.co)
            nv[deform][bone_index[bone]] = 1.0
            vmap[v] = nv
        for f in src.faces:
            nf = bm.faces.new([vmap[v] for v in f.verts])
            nf.smooth = True
            nf.material_index = 1 if mat == 'nucleo' else 0
            for loop in nf.loops:
                c = color(loop.vert.co) if callable(color) else color     # a colour, or a paint by place
                loop[col_layer] = (*c, 1.0)     # a byte layer holds sRGB: Blender and the exporter convert it
        src.free()
    PARTS.clear()
    me = bpy.data.meshes.new('char_' + name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(corpo)
    if nucleo:
        me.materials.append(nucleo)
    ob = bpy.data.objects.new('char_' + name, me)
    bpy.context.scene.collection.objects.link(ob)
    for bone in BONES:
        ob.vertex_groups.new(name=bone)
    ob.parent = rig
    mod = ob.modifiers.new('Armature', 'ARMATURE')
    mod.object = rig
    return ob


# ---------- animation ----------
def key_clip(rig, name, length, poses, loop=True):
    """poses: {frame: {bone: {'rot': (x,y,z) degrees, 'loc': (x,y,z)}}}; frames in 0..length."""
    act = bpy.data.actions.new(name)
    act.use_fake_user = True
    rig.animation_data_create()
    rig.animation_data.action = act
    pb = rig.pose.bones
    for b in pb:
        b.rotation_mode = 'XYZ'
    frames = sorted(poses)
    if loop and frames[-1] != length:
        poses[length] = poses[frames[0]]
        frames.append(length)
    for f in frames:
        for bone in BONES:
            p = poses[f].get(bone, {})
            b = pb[bone]
            b.rotation_euler = tuple(math.radians(a) for a in p.get('rot', (0, 0, 0)))
            b.location = p.get('loc', (0, 0, 0))
            b.keyframe_insert('rotation_euler', frame=f + 1)
            b.keyframe_insert('location', frame=f + 1)
    # smooth in-between
    for fc in getattr(act, 'fcurves', []) or []:
        for kp in fc.keyframe_points:
            kp.interpolation = 'BEZIER'
    rig.animation_data.action = None
    return act


def P(**bones):
    return {k.replace('_', '-'): v for k, v in bones.items()}


def build_clips(rig):
    # Bone local axes: vertical bones have Y up the bone, X to the side; rot X tilts forward/back.
    # Legs point down: a positive X swings the foot forward. Arms point down and out.
    key_clip(rig, 'idle', 60, {
        0: P(root={'loc': (0, 0, 0)}, head={'rot': (0, 0, 2)}, arm_left={'rot': (0, 0, 4)}, arm_right={'rot': (0, 0, -4)}),
        30: P(root={'loc': (0, 0.012, 0)}, torso={'rot': (-2, 0, 0)}, head={'rot': (3, 0, -2)}, arm_left={'rot': (0, 0, 10)}, arm_right={'rot': (0, 0, -10)}),
    })
    key_clip(rig, 'walk', 24, {
        0: P(root={'loc': (0, 0, 0)}, torso={'rot': (4, 6, 0)}, head={'rot': (-3, -4, 0)}, leg_left={'rot': (32, 0, 0)}, leg_right={'rot': (-32, 0, 0)}, arm_left={'rot': (-25, 0, 6)}, arm_right={'rot': (25, 0, -6)}),
        6: P(root={'loc': (0, 0.03, 0)}, torso={'rot': (4, 0, 0)}, leg_left={'rot': (0, 0, 0)}, leg_right={'rot': (0, 0, 0)}),
        12: P(root={'loc': (0, 0, 0)}, torso={'rot': (4, -6, 0)}, head={'rot': (-3, 4, 0)}, leg_left={'rot': (-32, 0, 0)}, leg_right={'rot': (32, 0, 0)}, arm_left={'rot': (25, 0, 6)}, arm_right={'rot': (-25, 0, -6)}),
        18: P(root={'loc': (0, 0.03, 0)}, torso={'rot': (4, 0, 0)}),
    })
    key_clip(rig, 'sprint', 16, {
        0: P(root={'loc': (0, 0, 0)}, torso={'rot': (16, 8, 0)}, head={'rot': (-10, -5, 0)}, leg_left={'rot': (50, 0, 0)}, leg_right={'rot': (-45, 0, 0)}, arm_left={'rot': (-45, 0, 20)}, arm_right={'rot': (45, 0, -20)}),
        4: P(root={'loc': (0, 0.06, 0)}, torso={'rot': (16, 0, 0)}, head={'rot': (-10, 0, 0)}, arm_left={'rot': (0, 0, 25)}, arm_right={'rot': (0, 0, -25)}),
        8: P(root={'loc': (0, 0, 0)}, torso={'rot': (16, -8, 0)}, head={'rot': (-10, 5, 0)}, leg_left={'rot': (-45, 0, 0)}, leg_right={'rot': (50, 0, 0)}, arm_left={'rot': (45, 0, 20)}, arm_right={'rot': (-45, 0, -20)}),
        12: P(root={'loc': (0, 0.06, 0)}, torso={'rot': (16, 0, 0)}, head={'rot': (-10, 0, 0)}, arm_left={'rot': (0, 0, 25)}, arm_right={'rot': (0, 0, -25)}),
    })
    key_clip(rig, 'interact-right', 18, {
        0: P(),
        6: P(torso={'rot': (8, -14, 0)}, head={'rot': (6, -8, 0)}, arm_right={'rot': (-95, 0, -10)}),
        11: P(torso={'rot': (10, -16, 0)}, head={'rot': (8, -8, 0)}, arm_right={'rot': (-80, 0, -20)}),
        18: P(),
    }, loop=False)
    key_clip(rig, 'pick-up', 21, {
        0: P(),
        8: P(root={'loc': (0, -0.05, 0)}, torso={'rot': (30, 0, 0)}, head={'rot': (-12, 0, 0)}, arm_left={'rot': (-60, 0, 10)}, arm_right={'rot': (-60, 0, -10)}, leg_left={'rot': (-20, 0, 0)}, leg_right={'rot': (-20, 0, 0)}),
        14: P(root={'loc': (0, 0.0, 0)}, torso={'rot': (0, 0, 0)}, arm_left={'rot': (-30, 0, 10)}, arm_right={'rot': (-30, 0, -10)}),
        21: P(),
    }, loop=False)
    key_clip(rig, 'emote-yes', 24, {
        0: P(),
        5: P(root={'loc': (0, -0.03, 0)}, torso={'rot': (8, 0, 0)}),
        10: P(root={'loc': (0, 0.16, 0)}, head={'rot': (-10, 0, 0)}, arm_left={'rot': (0, 0, 120)}, arm_right={'rot': (0, 0, -120)}, leg_left={'rot': (12, 0, 0)}, leg_right={'rot': (12, 0, 0)}),
        16: P(root={'loc': (0, 0, 0)}, head={'rot': (10, 0, 0)}, arm_left={'rot': (0, 0, 60)}, arm_right={'rot': (0, 0, -60)}),
        24: P(),
    }, loop=False)


def export(rig, mesh):
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    mesh.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.export_scene.gltf(filepath=os.path.abspath(OUT), export_format='GLB', use_selection=True,
                              export_animations=True, export_animation_mode='ACTIONS', export_skins=True,
                              export_vertex_color='MATERIAL', export_all_vertex_colors=False,
                              export_apply=False, export_yup=True, export_force_sampling=True,
                              export_frame_step=2)
    print('MIMO GLB', os.path.abspath(OUT), os.path.getsize(OUT), 'bytes')


def preview(rig, mesh, path):
    """A three-quarter portrait in mid-walk, for the report (not used by the game)."""
    sc = bpy.context.scene
    rig.animation_data.action = bpy.data.actions['walk']
    sc.frame_set(4)
    bpy.ops.mesh.primitive_plane_add(size=6)
    ground = bpy.context.object
    gm = bpy.data.materials.new('ground')
    gm.use_nodes = True
    gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value = (0.25, 0.45, 0.28, 1)
    ground.data.materials.append(gm)
    cam = bpy.data.objects.new('cam', bpy.data.cameras.new('cam'))
    sc.collection.objects.link(cam)
    cam.location = (1.35, -2.1, 1.25)
    cam.rotation_euler = (math.radians(70), 0, math.radians(33))
    cam.data.lens = 50
    sc.camera = cam
    sun = bpy.data.objects.new('sun', bpy.data.lights.new('sun', 'SUN'))
    sun.data.energy = 3.5
    sun.rotation_euler = (math.radians(50), math.radians(10), math.radians(30))
    sc.collection.objects.link(sun)
    rim = bpy.data.objects.new('rim', bpy.data.lights.new('rim', 'AREA'))
    rim.data.energy = 60
    rim.location = (-1.2, 1.4, 1.5)
    sc.collection.objects.link(rim)
    world = bpy.data.worlds.new('w')
    world.use_nodes = True
    world.node_tree.nodes['Background'].inputs['Color'].default_value = (0.55, 0.68, 0.75, 1)
    world.node_tree.nodes['Background'].inputs['Strength'].default_value = 0.7
    sc.world = world
    sc.render.engine = 'BLENDER_EEVEE'
    sc.render.resolution_x = 720
    sc.render.resolution_y = 720
    sc.render.filepath = path
    bpy.ops.render.render(write_still=True)
    print('MIMO PREVIEW', path)


def main():
    reset()
    build_parts()
    rig = make_rig()
    corpo, nucleo = make_materials()
    mesh = make_mesh(rig, corpo, nucleo)
    tris = sum(len(p.vertices) - 2 for p in mesh.data.polygons)
    print('MIMO TRIS', tris)
    build_clips(rig)
    export(rig, mesh)
    if PREVIEW:
        preview(rig, mesh, PREVIEW)


if __name__ == '__main__':
    main()
