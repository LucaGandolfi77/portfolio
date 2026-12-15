"""Build modular Borgo hairstyles. Run with Blender in background mode."""
import bpy
import math
from mathutils import Vector

bpy.ops.object.select_all(action='SELECT')
bpy.ops.object.delete(use_global=False)
for block in bpy.data.meshes:
    if block.users == 0:
        bpy.data.meshes.remove(block)

# Coordinates are expressed in the game's Y-up head space.
def game(x, y, z):
    return (x, -z, y)

def ball(x,y,z,rx,ry,rz):
    bpy.ops.mesh.primitive_uv_sphere_add(segments=16, ring_count=10, location=game(x,y,z))
    obj = bpy.context.object
    obj.scale = (rx,rz,ry)
    bpy.ops.object.transform_apply(location=False, rotation=False, scale=True)
    for p in obj.data.polygons: p.use_smooth = True
    return obj

def cap():
    verts, faces = [], []
    n, rings = 48, 14
    for j in range(rings+1):
        for i in range(n):
            phi = 2*math.pi*i/n
            # A higher hairline at the forehead and a low nape.
            limit = 1.65 - 0.48*math.cos(phi) + 0.045*math.sin(3*phi)
            theta = max(0.001, j/rings*limit)
            verts.append(game(0.184*math.sin(theta)*math.sin(phi),
                              0.047+0.192*math.cos(theta),
                              -0.012+0.187*math.sin(theta)*math.cos(phi)))
    for j in range(rings):
        for i in range(n):
            a=j*n+i; b=j*n+(i+1)%n
            faces.append((a+n,b+n,b,a))
    mesh=bpy.data.meshes.new('scalp')
    mesh.from_pydata(verts,[],faces); mesh.update()
    obj=bpy.data.objects.new('scalp',mesh)
    bpy.context.collection.objects.link(obj)
    for p in mesh.polygons: p.use_smooth=True
    return obj

def strand(points, radius):
    curve=bpy.data.curves.new('strand','CURVE')
    curve.dimensions='3D'; curve.resolution_u=10
    curve.bevel_depth=radius; curve.bevel_resolution=2; curve.resolution_u=8
    spline=curve.splines.new('BEZIER'); spline.bezier_points.add(len(points)-1)
    for p, xyz in zip(spline.bezier_points, points):
        p.co=game(*xyz); p.handle_left_type='AUTO'; p.handle_right_type='AUTO'
    obj=bpy.data.objects.new('strand',curve)
    bpy.context.collection.objects.link(obj)
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True); bpy.context.view_layer.objects.active=obj
    bpy.ops.object.convert(target='MESH')
    return bpy.context.object

for style in ['short','waves','bob','bun','curly','long','braid']:
    parts=[cap()]
    if style in ['waves','curly']:
        count={'waves':15,'curly':36}[style]
        for i in range(count):
            angle=2*math.pi*i/count
            radius=0.052 if style=='curly' else 0.055
            parts.append(ball(0.145*math.sin(angle),0.17+0.024*math.sin(3*angle),
                              -0.016+0.14*math.cos(angle),radius,0.07,radius))
        if style=='curly':
            for i in range(9):
                a=2*math.pi*i/9
                parts.append(ball(0.075*math.sin(a),0.225,0.075*math.cos(a)-0.02,0.053,0.05,0.053))
    if style in ['short','waves','bob','long']:
        for i in range(9):
            x=(i-4)*0.032
            parts.append(strand([(x*0.7,0.22,-0.01),(x,0.215,0.075),
                                 (x*1.12,0.15 if style=='short' else 0.12,0.15)],0.009))
    if style in ['bob','long','braid']:
        length=0.18 if style=='bob' else 0.29
        parts.append(ball(0,0.015,-0.14,0.17,length,0.09))
        for side in [-1,1]:
            parts.append(ball(side*0.15,0.015,0,0.048,length*0.8,0.09))
        for i in range(7):
            x=(i-3)*0.042
            parts.append(strand([(x,0.19,-0.14),(x*1.1,0.0,-0.218),
                                 (x,-length*0.8,-0.18)],0.008))
    if style=='bun':
        parts.append(ball(0,0.19,-0.18,0.108,0.105,0.11))
        for i in range(6):
            a=2*math.pi*i/6
            parts.append(ball(0.07*math.sin(a),0.19+0.068*math.cos(a),-0.20,0.04,0.045,0.05))
    if style=='braid':
        for i in range(7):
            parts.append(ball(0.023*(-1 if i%2 else 1),-0.10-i*0.045,-0.20,
                              0.052-i*0.004,0.052,0.05))
    bpy.ops.object.select_all(action='DESELECT')
    for obj in parts: obj.select_set(True)
    bpy.context.view_layer.objects.active=parts[0]
    bpy.ops.object.join()
    obj=bpy.context.object
    # Keep the exported origin at the head joint.
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    obj.name='hair_'+style

bpy.ops.object.select_all(action='SELECT')
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=__import__('os').path.abspath('art/character-hair.blend'))
bpy.ops.export_scene.gltf(filepath=__import__('os').path.abspath('public/models/character-hair.glb'),
                          export_format='GLB', export_yup=True)
