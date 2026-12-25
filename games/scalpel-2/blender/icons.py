"""Instrument thumbnails for the tray, from the same models used in play."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import *
import models as M
from mathutils import Vector

VIEW = {'scalpel': (.34, .75), 'forceps': (.45, .95), 'clamp': (.62, 1.25), 'needle': (.55, 1.2), 'suction': (.5, 1.0), 'cautery': (.45, 1.0), 'syringe': (.55, 1.15), 'retractor': (.45, 1.0), 'probe': (.42, .95), 'gauze': (0, .42), 'fingers': (.42, 1.0)}


def main():
    s = reset(40, (176, 176))
    s.cycles.use_denoising = True
    M.MATS.clear()
    for k, f in list(vars(M).items()):
        if k.startswith('t_'):
            f()
    M.glove_hand()
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.30, .45, .50, 1)
    s.world.node_tree.nodes['Background'].inputs[1].default_value = .9
    for loc, e, size, col in (((-2, 1, 4), 160, 1.6, (1, .93, .82)), ((3, 3, 2), 70, 1, (.6, .9, 1)), ((0, -3, 3), 40, 2, (1, .8, .6))):
        l = bpy.data.lights.new('l', 'AREA')
        l.energy, l.size, l.color = e, size, col
        o = link(bpy.data.objects.new('l', l))
        o.location = loc
        o.rotation_euler = (Vector((0, .6, 0)) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler()
    c = bpy.data.cameras.new('c')
    c.type = 'ORTHO'
    cam = link(bpy.data.objects.new('c', c))
    s.camera = cam
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    s.render.image_settings.color_mode = 'RGBA'
    roots = [o for o in bpy.data.objects if o.type == 'EMPTY']
    for r in roots:
        for q in roots:
            for k in q.children_recursive:
                k.hide_render = q is not r
        cy, size = VIEW[r.name]
        r.rotation_euler = (math.radians(-24), 0, math.radians(-38))
        c.ortho_scale = size
        bpy.context.view_layer.update()
        p = r.matrix_world @ Vector((0, cy, 0))
        cam.location = (p.x, p.y, 5)
        s.render.filepath = f'{OUT}/art_tool_{r.name}.png'
        bpy.ops.render.render(write_still=True)
        r.rotation_euler = (0, 0, 0)
        print('BAKED', r.name)
    print('DONE')


main()
