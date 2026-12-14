"""Cafe furniture in metres, with a circular parasol and two bentwood chairs."""
from math import sin, cos, tau, pi

def build(Clay,geranium):
    iron,oak,ivory=0x203d3d,0x985032,0xffebcc
    m=Clay()
    m.lathe(0,0,[(0,.31,.31),(.055,.31,.31),(.11,.104,.104),(.18,.04,.04),(.682,.04,.04),(.718,.24,.24)],iron)
    m.rod((0,.716,0),(0,.788,0),.477,oak,20)
    m.rod((0,.786,0),(0,.804,0),.467,ivory,20)
    for s in [-1,1]:
        x=.734*s
        for a in [-1,1]:
            for b in [-1,1]:
                m.rod((x+a*.196,0,b*.174),(x+a*.127,.445,b*.122),.019,iron)
        m.rod((x,.427,0),(x,.484,0),.231,oak,14)
        m.tube([(x+s*.15,.46,-.166),(x+s*.219,.806,-.166),(x+s*.23,.916,-.116),
                (x+s*.23,.916,.116),(x+s*.219,.806,.166),(x+s*.15,.46,.166)],.021,iron)
        for h in [.72,.824]:
            m.box(x+s*.222,h,0,.045,.071,.38,oak)
        u,v=.249*s,.084*s
        m.rod((u,.805,v),(u,.826,v),.099,0xffffff,12)
    # Cups and pastries move between trays, tables and hands in the game.
    m.rod((0,.78,0),(0,2.667,0),.028,oak)
    m.oval(0,2.683,0,.055,.073,.055,0xe8a543)
    for i in range(12):
        def p(j,h,r):
            return (r*cos(j*tau/12),h,r*sin(j*tau/12))
        c=ivory if i%2 else 0xc34632
        m.rings([[p(i,h,r),p(i+1,h,r),p(i+1,h,r-.024),p(i,h,r-.024)]
                for h,r in [(2.094,1.22),(2.209,1.22),(2.541,.61),(2.657,.031)]],c,False)
        m.rod((0,2.55,0),p(i,2.201,1.214),.012,oak,5)
    m.finish('espresso')
    m=Clay()
    m.box(0,0,0,1.048,.186,.208,0xb65a3c)
    m.box(0,.084,0,1.092,.057,.246,0xe18855)
    m.box(0,.116,0,1.03,.012,.212,0x523224)
    for s in [-1,1]:
        m.box(s*.35,-.091,-.064,.05,.043,.362,iron)
    for i in range(6):
        geranium(m,(i-2.5)*.164,.124,.014,i)
    m.finish('balcone')


def stage(bpy):
    def show(obj):
        obj.hide_render=False
        obj.hide_set(False)
        for child in obj.children: show(child)
    for name in ['berlina','cycleFrame','cycleWheel','autoWheel']:
        for obj in bpy.context.scene.objects:
            if obj.name.startswith(name):
                obj.hide_set(True)
                obj.hide_render=True
    for name,x,z,a in [('player',.46,1.58,-.32),('espresso',-1.42,.55,.16),('lantern',-3.49,1.72,0),('pot',.99,-1.85,0)]:
        obj=bpy.data.objects[name]
        show(obj)
        obj.location=(x,-z,0)
        obj.rotation_euler.z=a
    for name,x,y,z in [('balcone',-1.82,3.32,-1.927),('balcone',0,3.32,-1.927),('balcone',2.02,3.32,-1.927),
                       ('balcone',3.84,3.32,-1.927),('espresso',3.17,0,.62)]:
        obj=bpy.data.objects[name].copy()
        bpy.context.scene.collection.objects.link(obj)
        show(obj)
        obj.location=(x,-z,y)


def occupy(bpy, Clay, mat):
    """Pose the editable display scene after GLB export. Runtime poses live in CafeLife."""
    objects=bpy.data.objects
    def actor(name,x,z,yaw,height=0,scale=1):
        obj=objects[name]
        obj.location=(x,-z,height)
        obj.rotation_euler.z=yaw
        obj.scale=(scale,)*3
        for child in obj.children_recursive:
            child.hide_render=False
            child.hide_set(False)
        return obj
    def cup(m,x,y,z):
        m.rod((x,y,z),(x,y+.086,z),.045,0xfffcf4,12,.061)
        m.rod((x,y+.086,z),(x,y+.088,z),.052,0x542a17,12)
        m.oval(x+.059,y+.047,z,.022,.03,.013,0xfffcf4)
    for i,name in enumerate(['citizen1','citizen2','citizen3','citizen4']):
        s=-1 if i%2==0 else 1
        table=objects['espresso' if i<2 else 'espresso.001']
        a=table.rotation_euler.z
        obj=actor(name,table.location.x+s*.734*cos(a),-table.location.y-s*.734*sin(a),
                  a-s*pi/2,-.232,.92)
        for hand in ['left','right']:
            objects[name+'_'+hand+'Leg'].rotation_euler.x=-1.16
            objects[name+'_'+hand+'Shin'].rotation_euler.x=1.16
            objects[name+'_'+hand+'Arm'].rotation_euler.x=-.59
            objects[name+'_'+hand+'Forearm'].rotation_euler.x=-1.23
        objects[name+'_head'].rotation_euler.x=.28 if not i else .07
        m=Clay()
        cup(m,.091,1.15,.527)
        if i==0:
            m.box(0,1.413,.446,.512,.41,.018,0xf9eed2)
            for x in [-.127,.127]:
                m.box(x,1.56,.459,.209,.035,.01,0x43332a)
                for j in range(10):
                    m.box(x,1.512-.029*j,.46,.206,.009,.009,0x66635b)
        if i==3:
            objects[name+'_leftForearm'].rotation_euler.x=-2.08
        m.finish(name+'_breakfast',obj).data.materials.append(mat)
    actor('player',.036,.76,.53)
    server=actor('waiter',1.415,1.4,-.54)
    objects['waiter_leftArm'].rotation_euler.x=-.46
    objects['waiter_leftForearm'].rotation_euler.x=-1.21
    m=Clay()
    m.rod((-.269,1.246,.44),(-.269,1.28,.44),.257,0xc19546,18)
    m.rod((-.269,1.281,.44),(-.269,1.29,.44),.236,0x354f48,18)
    cup(m,-.37,1.29,.411)
    m.rod((-.181,1.29,.475),(-.181,1.317,.475),.109,0x428e88,12)
    for i in range(-2,3):
        m.oval(-.181+i*.032,1.35,.475+.012*i*i,.032,.039-.005*abs(i),.052,0xe19339,6,3)
    m.finish('Colazione',server).data.materials.append(mat)
