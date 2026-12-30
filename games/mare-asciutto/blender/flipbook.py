"""One burst of powder, simulated in Blender and drawn as 64 small pictures.
R = lit from the right, G = lit from above, B = heat, A = density.  blender -b -P flipbook.py -- <work dir> <out.png> [resolution] [tile]"""
import bpy, sys, os, math
import numpy as np
work, out, *rest = sys.argv[sys.argv.index('--') + 1:]
RES = int(rest[0]) if rest else 72; TILE = int(rest[1]) if len(rest) > 1 else 128
os.makedirs(work, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True); S = bpy.context.scene; S.frame_start = 1; S.frame_end = 84; S.render.fps = 30
bpy.ops.mesh.primitive_cube_add(size=1, location=(0, 0, 3.6)); D = bpy.context.object; D.scale = (7.6, 7.6, 8.4); bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
m = D.modifiers.new('f', 'FLUID'); m.fluid_type = 'DOMAIN'; d = m.domain_settings; d.domain_type = 'GAS'; d.resolution_max = RES; d.cache_type = 'ALL'; d.cache_directory = os.path.join(work, 'cache'); d.cache_frame_start = 1; d.cache_frame_end = 84
d.alpha = .6; d.beta = 1.6; d.vorticity = .5; d.burning_rate = .85; d.flame_smoke = 1.3; d.flame_vorticity = .7; d.flame_ignition = 1.6; d.flame_max_temp = 3.; d.use_dissolve_smoke = True; d.dissolve_speed = 190; d.use_noise = False; d.time_scale = 1.15
for k in ('front', 'back', 'left', 'right', 'top'): setattr(d, f'use_collision_border_{k}', False)
d.use_collision_border_bottom = True
import random; random.seed(4)
for i in range(7):
    a = i / 7 * math.tau; r = 0 if i == 0 else .55; bpy.ops.mesh.primitive_uv_sphere_add(radius=.62 if i == 0 else random.uniform(.24, .42), location=(math.cos(a) * r, math.sin(a) * r, .35 + random.uniform(0, .35)), segments=16, ring_count=8); o = bpy.context.object
    f = o.modifiers.new('f', 'FLUID'); f.fluid_type = 'FLOW'; q = f.flow_settings; q.flow_type = 'BOTH'; q.flow_behavior = 'INFLOW'; q.fuel_amount = 1.7; q.density = 1.; q.temperature = 2.2; q.surface_distance = .6; q.use_initial_velocity = True; q.velocity_normal = 3.2; q.velocity_coord = (math.cos(a) * r * 5, math.sin(a) * r * 5, 4.2 + random.uniform(0, 2)); q.use_inflow = True
    q.keyframe_insert('use_inflow', frame=1); q.use_inflow = False; q.keyframe_insert('use_inflow', frame=5 if i else 7); o.hide_render = True
bpy.ops.object.select_all(action='DESELECT'); D.select_set(True); bpy.context.view_layer.objects.active = D; bpy.ops.fluid.bake_all()
M = bpy.data.materials.new('v'); M.use_nodes = True; n = M.node_tree; n.nodes.clear(); O = n.nodes.new('ShaderNodeOutputMaterial'); P = n.nodes.new('ShaderNodeVolumePrincipled'); n.links.new(P.outputs[0], O.inputs['Volume']); P.inputs['Color'].default_value = (.92, .92, .92, 1); P.inputs['Density'].default_value = 11.; P.inputs['Anisotropy'].default_value = .1; P.inputs['Emission Color'].default_value = (0, 0, 1, 1)
A = n.nodes.new('ShaderNodeAttribute'); A.attribute_name = 'flame'; X = n.nodes.new('ShaderNodeMath'); X.operation = 'MULTIPLY'; X.inputs[1].default_value = 2.6; n.links.new(A.outputs['Fac'], X.inputs[0]); n.links.new(X.outputs[0], P.inputs['Emission Strength']); D.data.materials.clear(); D.data.materials.append(M)
def sun(rot, col):
    l = bpy.data.lights.new('s', 'SUN'); l.energy = 5; l.color = col; l.angle = .3; o = bpy.data.objects.new('s', l); o.rotation_euler = rot; S.collection.objects.link(o)
sun((math.radians(18), math.radians(80), 0), (1, 0, 0)); sun((math.radians(14), 0, 0), (0, 1, 0))
c = bpy.data.cameras.new('c'); c.type = 'ORTHO'; c.ortho_scale = 7.2; co = bpy.data.objects.new('c', c); co.location = (0, -20, 3.3); co.rotation_euler = (math.pi / 2, 0, 0); S.collection.objects.link(co); S.camera = co
w = bpy.data.worlds.new('w'); S.world = w; w.use_nodes = True; w.node_tree.nodes['Background'].inputs[0].default_value = (.12, .12, 0, 1)
S.render.engine = 'CYCLES'; C = S.cycles; C.samples = 48; C.use_denoising = True; C.volume_bounces = 3; C.max_bounces = 4
try: p = bpy.context.preferences.addons['cycles'].preferences; p.compute_device_type = 'METAL'; p.get_devices(); [setattr(x, 'use', x.type == 'METAL') for x in p.devices]; C.device = 'GPU'
except Exception as e: print('cpu', e)
S.render.film_transparent = True; S.render.resolution_x = S.render.resolution_y = TILE * 2; S.view_settings.view_transform = 'Raw'; S.render.image_settings.file_format = 'OPEN_EXR'; S.render.image_settings.color_mode = 'RGBA'
at = np.zeros((TILE * 8, TILE * 8, 4), np.float32)
for i in range(64):
    t = i / 63; S.frame_set(int(round(3 + 79 * t ** 1.3))); c.ortho_scale = 2.9 + 3.5 * t ** .55; co.location.z = .95 + 2.1 * t ** .7; S.render.filepath = os.path.join(work, f'f{i:02d}.exr'); bpy.ops.render.render(write_still=True); im = bpy.data.images.load(S.render.filepath); im.colorspace_settings.name = 'Non-Color'; a = np.empty(TILE * TILE * 16, np.float32); im.pixels.foreach_get(a); a = a.reshape(TILE, 2, TILE, 2, 4).mean((1, 3)); bpy.data.images.remove(im); r, q = i // 8, i % 8; at[(7 - r) * TILE:(8 - r) * TILE, q * TILE:(q + 1) * TILE] = a
al = np.clip(at[..., 3], 0, 1); k = 1 / np.maximum(al, .02); print('peaks', [float(np.percentile((at[..., j] * k)[al > .3], 98)) for j in range(3)])
o = np.zeros_like(at); g = [1 / max(1e-3, float(np.percentile((at[..., j] * k)[al > .3], 98))) for j in (0, 1)]; o[..., 0] = np.clip(at[..., 0] * k * g[0], 0, 1); o[..., 1] = np.clip(at[..., 1] * k * g[1], 0, 1); o[..., 2] = np.clip(at[..., 2] * k / 2.2, 0, 1) ** .7; o[..., 3] = al
im = bpy.data.images.new('atlas', TILE * 8, TILE * 8, alpha=True); im.colorspace_settings.name = 'Non-Color'; im.alpha_mode = 'STRAIGHT'; im.pixels.foreach_set(o.ravel()); im.filepath_raw = out; im.file_format = 'PNG'; im.save(); print('FLIPBOOK OK')
