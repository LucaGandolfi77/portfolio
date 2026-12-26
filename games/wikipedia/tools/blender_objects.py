# Lemma — glass objects for the knowledge categories. Run headless:
#   blender -b -P objects.py -- <name|all> <size> <samples>
import bpy, math, sys, os
from mathutils import Vector
args = sys.argv[sys.argv.index('--')+1:]
which, SIZE, SPP = args[0], int(args[1]), int(args[2])
OUT = os.path.dirname(os.path.abspath(__file__))
PAL = {'nature':(.10,.62,.30),'space':(.20,.30,.95),'places':(.95,.36,.16),'history':(.95,.62,.10),'arts':(.90,.16,.32),'science':(.05,.62,.66),'tech':(.42,.50,.60),'everyday':(.80,.34,.10),'daily':(1.,.62,.12)}
def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    s=bpy.context.scene; s.render.engine='CYCLES'
    try:
        pr=bpy.context.preferences.addons['cycles'].preferences; pr.compute_device_type='METAL'; pr.get_devices()
        for d in pr.devices: d.use=True
        s.cycles.device='GPU'
    except Exception as e: print('cpu',e)
    s.cycles.samples=SPP; s.cycles.use_denoising=True; s.cycles.max_bounces=14; s.cycles.transmission_bounces=12; s.cycles.film_transparent_glass=True
    s.render.film_transparent=True; s.render.resolution_x=s.render.resolution_y=SIZE
    s.render.image_settings.file_format='PNG'; s.render.image_settings.color_mode='RGBA'; s.view_settings.view_transform='Standard'
    w=bpy.data.worlds.new('w'); s.world=w; w.use_nodes=True
    bg=w.node_tree.nodes.get('Background') or w.node_tree.nodes.new('ShaderNodeBackground'); bg.inputs[0].default_value=(.75,.85,1,1); bg.inputs[1].default_value=.55
    def area(loc,size,e,col):
        l=bpy.data.lights.new('a','AREA'); l.energy=e; l.size=size; l.color=col; o=bpy.data.objects.new('a',l); s.collection.objects.link(o); o.location=loc
        o.rotation_euler=(-Vector(loc)).to_track_quat('-Z','Y').to_euler()
    area((-3.5,-3,5),2.2,420,(1,.97,.92)); area((4,-1,2.5),1.2,170,(.8,.9,1)); area((0,4.5,2.5),3,260,(1,.9,.8)); area((0,-2,-4),3,60,(1,1,1))
    c=bpy.data.cameras.new('c'); c.lens=85; o=bpy.data.objects.new('c',c); s.collection.objects.link(o); o.location=(0,-8.2,2.5); o.rotation_euler=(Vector((0,0,0))-o.location).to_track_quat('-Z','Y').to_euler(); s.camera=o
def mat(col,rough=.03,trans=1.0,tint=.75,metal=0):
    m=bpy.data.materials.new('m'); m.use_nodes=True; b=next(n for n in m.node_tree.nodes if n.type=='BSDF_PRINCIPLED')
    c=[1-(1-x)*tint for x in col]; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=rough; b.inputs['Transmission Weight'].default_value=trans; b.inputs['IOR'].default_value=1.45; b.inputs['Metallic'].default_value=metal
    b.inputs['Coat Weight'].default_value=.6; b.inputs['Coat Roughness'].default_value=.02
    return m
def fin(o,m,bev=0,sub=0):
    o.data.materials.clear(); o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=5; b.limit_method='ANGLE'
    if sub: u=o.modifiers.new('s','SUBSURF'); u.levels=u.render_levels=sub
    for p in o.data.polygons: p.use_smooth=True
    return o
A=lambda: bpy.context.active_object
def cube(loc,scale,m,bev=.08,rot=(0,0,0)):
    bpy.ops.mesh.primitive_cube_add(size=1,location=loc,rotation=rot); o=A(); o.scale=scale; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); return fin(o,m,bev)
def cyl(loc,r,d,m,bev=.06,rot=(0,0,0),v=64):
    bpy.ops.mesh.primitive_cylinder_add(radius=r,depth=d,location=loc,rotation=rot,vertices=v); return fin(A(),m,bev)
def sph(loc,r,m,sc=(1,1,1)):
    bpy.ops.mesh.primitive_uv_sphere_add(radius=r,location=loc,segments=64,ring_count=32); o=A(); o.scale=sc; return fin(o,m)
def tor(loc,R,r,m,rot=(0,0,0),sc=(1,1,1)):
    bpy.ops.mesh.primitive_torus_add(major_radius=R,minor_radius=r,location=loc,rotation=rot,major_segments=128,minor_segments=32); o=A(); o.scale=sc; return fin(o,m)
def lathe(pts,m,loc=(0,0,0),thick=0):
    me=bpy.data.meshes.new('l'); me.from_pydata([(x,0,z) for x,z in pts],[(i,i+1) for i in range(len(pts)-1)],[]); o=bpy.data.objects.new('l',me); bpy.context.scene.collection.objects.link(o); o.location=loc
    bpy.context.view_layer.objects.active=o; o.select_set(True)
    s=o.modifiers.new('sc','SCREW'); s.steps=s.render_steps=96; s.use_merge_vertices=True; s.use_normal_calculate=True
    if thick: t=o.modifiers.new('t','SOLIDIFY'); t.thickness=thick
    u=o.modifiers.new('s','SUBSURF'); u.levels=u.render_levels=2; o.data.materials.append(m)
    bpy.ops.object.convert(target='MESH')
    for p in o.data.polygons: p.use_smooth=True
    return o
def build(n):
    c=PAL[n]; g=mat(c,.03,.80,1); solid=mat(c,.18,0,.95); pale=mat((1,1,1),.04,1,.15); gold=mat((1,.70,.28),.2,0,1,1)
    if n=='nature': # a sprout of three glass leaves
        for i,(a,s,t) in enumerate([(0,1.0,.15),(2.2,.78,.75),(-2.2,.78,.75)]):
            me=bpy.data.meshes.new('leaf'); N=14; V=[];F=[]
            for k in range(N+1):
                u=k/N; w=.62*math.sin(math.pi*u**.8)**.9 if 0<u<1 else .0
                z=u*2.1; y=-.25*math.sin(u*math.pi)
                V+= [(-w,y+.18*w,z),(0,y,z),(w,y+.18*w,z)]
            for k in range(N): F+=[(3*k,3*k+1,3*k+4,3*k+3),(3*k+1,3*k+2,3*k+5,3*k+4)]
            me.from_pydata(V,[],F); o=bpy.data.objects.new('leaf',me); bpy.context.scene.collection.objects.link(o)
            o.modifiers.new('t','SOLIDIFY').thickness=.13; fin(o,g if i else mat([x*1.15 if x<.8 else x for x in c],.03,.76,1),0,2)
            o.scale=(s,s,s); o.location=(0,0.05*i,-1.05); o.rotation_euler=(-.1,t*(1 if a>0 else -1) if i else 0,.0)
        sph((0,-.1,-1.1),.3,solid)
    if n=='space':
        sph((0,0,0),.88,g); tor((0,0,0),1.42,.13,mat((1,.55,.12),.03,.78,1),(.35,.42,0),(1,1,.35)); sph((1.12,-.7,.92),.17,solid)
    if n=='places': # peaks and a sun
        for x,y,s,h,m in [(-.45,.1,.95,1.9,g),(.62,-.2,.72,1.3,mat((1,.66,.12),.03,.78,1))]:
            bpy.ops.mesh.primitive_cone_add(vertices=4,radius1=s*1.05,radius2=.05,depth=h,location=(x,y,-1.0+h/2),rotation=(0,0,.55)); fin(A(),m,.09)
        sph((.75,.6,1.0),.33,solid)
    if n=='history': # hourglass
        prof=[(.02,-.92),(.55,-.9),(.62,-.6),(.45,-.25),(.09,0),(.45,.25),(.62,.6),(.55,.9),(.02,.92)]
        lathe(prof,pale); lathe([(0.0,-.82),(.47,-.82),(.5,-.62),(.25,-.42),(0,-.3)],gold); lathe([(0,.34),(.36,.36),(.2,.16),(0,.05)],gold)
        for z in (-1.05,1.05): cyl((0,0,z),.82,.2,g,.08)
        for k in range(3):
            a=k*2.094+.52; cyl((.68*math.cos(a),.68*math.sin(a),0),.06,1.95,g,.0)
    if n=='arts': # a brush stroke ribbon and a mask-like drop: a painter's palette
        bpy.ops.mesh.primitive_cylinder_add(radius=1.2,depth=.24,vertices=96); o=A(); o.scale=(1.05,.86,1); bpy.ops.object.transform_apply(scale=True)
        bpy.ops.mesh.primitive_cylinder_add(radius=.23,depth=1,location=(.52,-.36,0)); h=A(); b=o.modifiers.new('x','BOOLEAN'); b.object=h; b.operation='DIFFERENCE'; h.hide_render=True; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='x')
        fin(o,mat((.93,.55,.42),.03,.76,1),.08); o.rotation_euler=(1.05,.12,.0); R=o.rotation_euler.to_matrix()
        for (x,y,col) in [(-.72,-.28,(1,.75,.1)),(-.6,.34,(.05,.6,.65)),(.02,.56,(.2,.35,.95)),(.62,.32,(.1,.65,.3))]:
            q=sph(R@Vector((x,y,.17)),.19,mat(col,.12,0,1)); q.scale=(1,1,.6); q.rotation_euler=o.rotation_euler
    if n=='science': # atom
        for k in range(3): tor((0,0,0),1.15,.075,g,(1.25,0,0) if k==0 else (1.25,k*1.047,0),(1,.42,1))
        sph((0,0,0),.36,solid)
        for a,k in ((.3,0),(2.4,1),(4.3,2)):
            from mathutils import Euler
            p=Euler((1.25,k*1.047,0)).to_matrix()@Vector((1.15*math.cos(a),.42*1.15*math.sin(a),0)); sph(p,.15,gold)
    if n=='tech': # gear
        N=9; V=[];
        for i in range(N*4):
            r=1.18 if i%4 in(0,1) else .88; a=(i+(.22 if i%2 else -.22)*0)/(N*4)*2*math.pi; V.append((r*math.cos(a),r*math.sin(a)))
        me=bpy.data.meshes.new('gear'); n2=len(V); me.from_pydata([(x,y,-.2) for x,y in V]+[(x,y,.2) for x,y in V],[],[tuple(reversed(range(n2))),tuple(range(n2,2*n2))]+[(i,(i+1)%n2,(i+1)%n2+n2,i+n2) for i in range(n2)])
        o=bpy.data.objects.new('gear',me); bpy.context.scene.collection.objects.link(o)
        bpy.ops.mesh.primitive_cylinder_add(radius=.4,depth=2); h=A(); b=o.modifiers.new('x','BOOLEAN'); b.object=h; h.hide_render=True; bpy.context.view_layer.objects.active=o; bpy.ops.object.modifier_apply(modifier='x')
        fin(o,mat((.18,.42,.72),.03,.78,1),.07); o.rotation_euler=(1.2,.0,.35); tor((0,0,0),.4,.09,gold,(1.2,0,.35))
    if n=='everyday': # a cup
        lathe([(0,-.78),(.42,-.78),(.62,-.6),(.82,-.1),(.9,.55)],g,thick=.11); lathe([(0,.32),(.4,.32),(.78,.32),(.70,-.05),(.5,-.5),(0,-.6)],mat((.22,.08,.02),.1,0,1))
        tor((.98,0,.05),.33,.085,g,(1.5708,0,0)); lathe([(0,-.98),(.7,-.98),(1.2,-.84)],mat(c,.03,.80,1),thick=.09)
        for x in (-.22,.2): sph((x,-.1,1.0+x*.4),.12,pale,(.7,.7,1.7))
    if n=='daily': # sun: a lens with rays
        sph((0,0,0),.66,g,(1,.8,1))
        for k in range(10):
            a=k*math.pi/5; q=sph((1.06*math.sin(a),0,1.06*math.cos(a)),.155,gold if k%2 else mat((1,.32,.05),.03,.78,1),(.72,.72,1.55)); q.rotation_euler=(0,a,0)
for n in (PAL if which=='all' else which.split(',')):
    reset(); build(n); bpy.context.scene.render.filepath=f'{OUT}/render/{n}.png'
    bpy.ops.wm.save_as_mainfile(filepath=f'{OUT}/{n}.blend',compress=True)
    bpy.ops.render.render(write_still=True); print('DONE',n)
