"""App icon: a brass porthole on a dead-calm sea, with the horizon stitched shut."""
import sys, os
sys.path.insert(0, os.path.dirname(__file__))
from common import *
from scenes import emi, light
import math


def flat(name, y0, y1, r, m, z):
    vs, n = [], 96
    for i in range(n):
        a = i / n * 2 * math.pi
        vs.append((math.cos(a) * r, min(y1, max(y0, math.sin(a) * r)), z))
    return mesh_obj(name, vs, [tuple(range(n))], m, False)


def main():
    s = reset(48, (512, 512))
    s.cycles.use_denoising = True
    s.world = bpy.data.worlds.new('w')
    s.world.use_nodes = True
    s.world.node_tree.nodes['Background'].inputs[0].default_value = (.20, .36, .40, 1)
    M = lambda n, c, met=0, ro=.5: mat_plain(n, c, met, ro)
    ball('wall', (0, 0, -6.2), (9, 9, 6), M('wall', (.035, .16, .19), 0, .6), 96)
    bands = [((.99, .74, .42), -.05, .26), ((.95, .52, .40), .26, .52), ((.55, .33, .46), .52, .80), ((.16, .32, .44), .80, 1.4)]
    for i, (c, a, b) in enumerate(bands):
        flat(f's{i}', a, b, 1.13, emi(f's{i}', lin(c), 1.0), .02 + i * .002)
    flat('sea', -1.4, -.05, 1.13, M('sea', (.03, .30, .36), .1, .2), .04)
    for r, t, z, c in ((1.28, .17, .12, (.86, .58, .22)), (1.09, .05, .16, (.70, .44, .15))):
        bpy.ops.mesh.primitive_torus_add(major_radius=r, minor_radius=t, major_segments=96, minor_segments=20, location=(0, 0, z))
        bpy.context.object.data.materials.append(M(f'br{r}', c, .85, .26))
        bpy.ops.object.shade_smooth()
    for k in range(8):
        a = (k + .5) * math.pi / 4
        ball('bolt', (math.cos(a) * 1.28, math.sin(a) * 1.28, .29), (.055, .055, .035), M('bolt', (.62, .38, .12), .85, .3), 20)
    cut = M('cut', (.82, .22, .20), 0, .4)
    tube('cut', [(-.92, -.05, .10), (-.4, -.045, .115), (.1, -.055, .115), (.5, -.05, .115), (.92, -.05, .10)], .034, cut)
    th = M('th', (.97, .94, .86), 0, .5)
    for i, x in enumerate((-.62, -.31, 0, .31, .62)):
        tube(f'st{i}', [(x - .045, -.30, .09), (x - .03, -.20, .21), (x, -.05, .25), (x + .03, .10, .21), (x + .045, .20, .09)], .042, th)
    light('AREA', (-3, 4, 7), 520, (1, .92, .8), 2.2)
    light('AREA', (4, -3, 5), 160, (.6, .9, 1), 2)
    c = bpy.data.cameras.new('c')
    c.type = 'ORTHO'
    o = link(bpy.data.objects.new('c', c))
    o.location = (0, 0, 8)
    s.camera = o
    s.view_settings.view_transform = 'AgX'
    s.view_settings.look = 'AgX - Medium High Contrast'
    for n, sc in (('icon', 3.15), ('icon_mask', 3.95)):
        c.ortho_scale = sc
        s.render.filepath = f'{OUT}/{n}.png'
        bpy.ops.render.render(write_still=True)
        print('BAKED', n)
    print('DONE')


def mat_plain(n, c, met, ro):
    m = bpy.data.materials.new(n)
    m.use_nodes = True
    p = m.node_tree.nodes['Principled BSDF']
    p.inputs['Base Color'].default_value = (*lin(c), 1)
    p.inputs['Metallic'].default_value = met
    p.inputs['Roughness'].default_value = ro
    return m


main()
