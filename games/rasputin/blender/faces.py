"""blender -b -P faces.py -- <out folder> [name...] : the portraits of the dialogues, 256 x 320 with a transparent background"""
import sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from lib import *
import cast
# portrait: model, what the camera looks at (x, y, z), distance, angle around, height of the eye above the target
F = {'anastasia': ('anastasia', (0, 0, 1.665), 1.10, -20, .03), 'teffi': ('teffi', (0, 0, 1.70), 1.22, 22, .03), 'achmatova': ('achmatova', (0, 0, 1.655), 1.08, -34, .03), 'majakovskij': ('majakovskij', (0, 0, 1.66), 1.08, 20, .0), 'prokofev': ('prokofev', (0, 0, 1.66), 1.06, -22, .02), 'malevic': ('malevic', (0, 0, 1.66), 1.10, 22, .02), 'rasputin': ('hero', (0, 0, 1.62), 1.02, 24, .04), 'dunja': ('dunja', (0, 0, 1.62), .98, -22, .04), 'comitato': ('comitato', (0, 0, 1.66), 1.22, 12, .04), 'fuochista': ('fuochista', (0, 0, 1.62), .98, -24, .04), 'contessa': ('contessa', (0, 0, 1.64), 1.08, -20, .04),
     'ministro': ('ministro', (0, 0, 1.70), 1.45, 14, .02), 'maesta': ('maesta', (0, 0, 1.84), 1.75, 18, -.10), 'ammiraglio': ('ammiraglio', (0, 0, 3.32), 1.6, 28, .1), 'generale': ('generale', (0, .3, 2.88), 1.65, 28, .1)}
a = sys.argv[sys.argv.index('--') + 1:]; out = a[0]
for name in a[1:] or F:
    m, t, d, ang, up = F[name]; reset(); p = Part(); {**cast.CAST, **cast.FACES}[m](p); occlude(p, 12); make_mesh(name, p); light_scene((256, 320), fov=26); s = bpy.context.scene; s.eevee.taa_render_samples = 32; s.render.film_transparent = True; s.render.image_settings.file_format = 'WEBP'; s.render.image_settings.color_mode = 'RGBA'; s.render.image_settings.quality = 86
    for o in s.objects:
        if o.type == 'MESH' and o.name != name: o.hide_render = True
    r = math.radians(ang)
    aim(((t[0] + math.sin(r) * d, t[1] - math.cos(r) * d, t[2] + up), t)); s.render.filepath = f'{out}/{name}.webp'; bpy.ops.render.render(write_still=True)
