"""
Morfalia: the Kenney Mini Characters (CC0, www.kenney.nl) made ready for the game.

Every chosen character is reduced to one skinned mesh `char_<id>` (body and
head joined: one draw call) on its own 7-bone rig `rig_<id>`, all sharing a
single material and the one 64x64 `colormap.png` texture. The 32 animations
that every source file repeats are exported only once, on one rig, keeping
just the clips the game plays:

    models/personaggi.raw.glb   meshes and rigs, no animations
    models/animazioni.raw.glb   one rig and the clips

`scripts/pack.mjs` then packs both with gltfpack into models/.

Run inside Blender (it empties the open scene, do not save over a .blend):

    exec(open('games/morfalia/blender/build_kenney.py').read(),
         {'__file__': 'games/morfalia/blender/build_kenney.py', '__name__': '__main__'})

The source package is not in git: unpack kenney_mini-characters.zip from
https://kenney.nl/assets/mini-characters into blender/kenney/ (see README).
"""
import os
import bpy

HERE = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(HERE, 'kenney', 'Models', 'GLB format')
OUT = HERE

# game id -> Kenney model
CHARACTERS = {
    'mimo': 'character-alien',      # the protagonist: purple, born from a glass case
    'prof': 'character-male-e',     # Prof. Intreccio: glasses and a lab coat
    # the Custodi who come back on the solar barges (src/data/visitors.js)
    'marco': 'character-worker',    # Mastro Marco, engineer
    'chiara': 'character-female-b', # Botanica Chiara
    'nives': 'character-female-e',  # Nives, keeper of the lighthouse
    'leo': 'character-male-b',      # Capo Tecnico Leo
    'silvia': 'character-female-f', # Guardaboschi Silvia
    'elena': 'character-female-a',  # Dott.ssa Elena, archivist
    'tobia': 'character-male-f',    # Tobia, the cabin boy
}
CLIPS = ['idle', 'walk', 'sprint', 'jump', 'pick-up', 'interact-right', 'emote-yes', 'emote-no', 'sit', 'crouch']


def reset():
    for o in list(bpy.data.objects):
        bpy.data.objects.remove(o, do_unlink=True)
    for coll in (bpy.data.meshes, bpy.data.materials, bpy.data.armatures, bpy.data.actions, bpy.data.images):
        for d in list(coll):
            coll.remove(d)


def import_char(who, model):
    before = set(bpy.data.objects)
    acts = set(bpy.data.actions)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, model + '.glb'))
    new = [o for o in bpy.data.objects if o not in before]
    rig = next(o for o in new if o.type == 'ARMATURE')
    meshes = [o for o in new if o.type == 'MESH']
    # body + head in one mesh
    bpy.ops.object.select_all(action='DESELECT')
    for m in meshes:
        m.select_set(True)
    bpy.context.view_layer.objects.active = meshes[0]
    bpy.ops.object.join()
    mesh = meshes[0]
    mesh.name = mesh.data.name = 'char_' + who
    rig.name = 'rig_' + who
    rig.data.name = 'rig_' + who
    rig.location = (0, 0, 0)
    if rig.animation_data:
        rig.animation_data.action = None
    return rig, mesh, [a for a in bpy.data.actions if a not in acts]


def build():
    reset()
    rigs = {}
    first_actions = None
    for who, model in CHARACTERS.items():
        rig, mesh, actions = import_char(who, model)
        rigs[who] = rig
        if first_actions is None:
            first_actions = actions
        else:
            for a in actions:
                bpy.data.actions.remove(a)
    # one material and one texture for everybody
    mat = bpy.data.materials[0]
    mat.name = 'colormap'
    for who, rig in rigs.items():
        for c in rig.children:
            c.data.materials.clear()
            c.data.materials.append(mat)
    for m in list(bpy.data.materials):
        if m is not mat:
            bpy.data.materials.remove(m)
    for img in list(bpy.data.images):
        if img.users == 0:
            bpy.data.images.remove(img)
    # clips: only those the game plays, with clean names
    for a in first_actions:
        if a.name not in CLIPS:
            bpy.data.actions.remove(a)
    for a in bpy.data.actions:
        a.use_fake_user = True

    # 1) people: every rig and mesh, no animations
    bpy.ops.object.select_all(action='SELECT')
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'personaggi.raw.glb'), export_format='GLB',
                              use_selection=True, export_animations=False, export_extras=True,
                              export_apply=False, export_skins=True)
    # 2) animations: one rig, no mesh
    bpy.ops.object.select_all(action='DESELECT')
    anim = rigs['mimo']
    anim.select_set(True)
    bpy.context.view_layer.objects.active = anim
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, 'animazioni.raw.glb'), export_format='GLB',
                              use_selection=True, export_animations=True, export_animation_mode='ACTIONS',
                              export_force_sampling=True, export_frame_step=1, export_skins=True,
                              export_def_bones=False)
    tris = {who: sum(len(p.vertices) - 2 for p in r.children[0].data.polygons) for who, r in rigs.items()}
    return {'tris': tris, 'clips': sorted(a.name for a in bpy.data.actions)}


if __name__ == '__main__':
    print(build())
