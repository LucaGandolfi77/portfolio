"""Generate a reduced runtime mesh from the editable cathedral .blend.
Run blender -b art/fidenza-cattedrale.blend -t 2 -P scripts/blender/build_cathedral_lod.py
"""
import bpy, os
for name in ('CathedralNave_mesh','CathedralCrypt_mesh'):
    obj=bpy.data.objects[name]
    bpy.context.view_layer.objects.active=obj
    obj.select_set(True)
    mod=obj.modifiers.new('Runtime reduction','DECIMATE')
    mod.ratio=.22
    bpy.ops.object.modifier_apply(modifier=mod.name)
    obj.data.validate(verbose=False, clean_customdata=False)
    obj.data.update()
    obj.select_set(False)
bpy.ops.export_scene.gltf(filepath=os.path.abspath('public/models/fidenza-cattedrale-low.glb'),
                         export_format='GLB',export_yup=True)
