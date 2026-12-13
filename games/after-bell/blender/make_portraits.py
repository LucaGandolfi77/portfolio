"""Portraits and key art rendered with EEVEE + Freestyle outlines: blender -b -P make_portraits.py [-- id ...]
Busts of every character (transparent PNG, 360x450) into ../art/portraits/. Also renders the title key art (make_keyart.py)."""
import sys, os, math
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bpy
from mathutils import Vector
from common import *
import make_chars as MC

def setup_render(w, h, bg=None):
    sc = bpy.context.scene; sc.render.engine = 'BLENDER_EEVEE'; sc.render.resolution_x = w; sc.render.resolution_y = h; sc.render.film_transparent = bg is None
    sc.render.image_settings.file_format = 'PNG'; sc.render.image_settings.color_mode = 'RGBA'
    sc.view_settings.view_transform = 'Standard'
    wd = bpy.data.worlds.new('w'); wd.use_nodes = True; bgn = wd.node_tree.nodes['Background']; bgn.inputs[0].default_value = rgb(bg or '#fff4d8'); bgn.inputs[1].default_value = 0.9; sc.world = wd
    sc.render.use_freestyle = True; vl = sc.view_layers[0]; vl.use_freestyle = True
    ls = vl.freestyle_settings.linesets.new('ink'); ls.linestyle.thickness = max(2.0, w / 140); ls.linestyle.color = (0.06, 0.1, 0.2)
    return sc

def light_rig(strength=3.2):
    bpy.ops.object.light_add(type='SUN'); k = bpy.context.object; k.data.energy = strength; k.rotation_euler = (math.radians(55), math.radians(5), math.radians(-30))
    bpy.ops.object.light_add(type='SUN'); f = bpy.context.object; f.data.energy = 1.2; f.rotation_euler = (math.radians(70), 0, math.radians(120)); f.data.color = (0.8, 0.9, 1)

def bust(name, builder, out):
    reset(); root = builder()
    sc = setup_render(360, 450); light_rig()
    cam = bpy.data.cameras.new('c'); cam.lens = 70; co = bpy.data.objects.new('c', cam); sc.collection.objects.link(co)
    head = Vector((0, 0, 1.3)); target = bpy.data.objects.new('t', None); sc.collection.objects.link(target); target.location = head
    co.location = head + Vector((-0.55, -3.1, 0.1)); tc = co.constraints.new('TRACK_TO'); tc.target = target; tc.track_axis = 'TRACK_NEGATIVE_Z'; tc.up_axis = 'UP_Y'
    sc.camera = co; os.makedirs(os.path.dirname(out), exist_ok=True); sc.render.filepath = out; bpy.ops.render.render(write_still=True); print('portrait', name)

if __name__ == '__main__':
    allc = dict(MC.CHARS); allc.update(MC.NPCS)
    want = args() or list(allc)
    for k in want: bust(k, allc[k], os.path.join(ART, 'portraits', k + '.png'))
