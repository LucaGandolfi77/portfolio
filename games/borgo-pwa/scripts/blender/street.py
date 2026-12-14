"""Street kit. Local +Z faces the street, wheel axles run along X."""
from math import sin, cos, tau, pi

paint = 0xc24632
cream = 0xffedc8
chrome = 0xbcc4be
rubber = 0x28272a
iron = 0x243b3c
wood = 0x794329


def wheel(Clay, bike):
    m = Clay()
    # Sweep the tyre and rim around a hollow centre.
    def ring(radius, width, colour):
        for i in range(24):
            def point(j):
                a = tau*j/24
                return (0, radius*sin(a), radius*cos(a))
            m.rod(point(i), point(i+1), width, colour, 6)
    if bike:
        ring(.322, .028, rubber)
        ring(.294, .012, chrome)
        for i in range(14):
            a = tau*i/14
            m.rod((.024*(-1)**i, 0, 0), (0, .292*sin(a), .292*cos(a)), .004, chrome, 4)
        m.rod((-.056,0,0),(.056,0,0),.035,iron,10)
        m.box(0,.204,0,.022,.035,.075,0xffa01c)
    else:
        m.rod((-.102,0,0),(.102,0,0),.34,rubber,24)
        for s in (-1,1):
            for i,(r,c) in enumerate([(.268,cream),(.231,iron),(.185,chrome),(.085,paint),(.052,chrome)]):
                m.rod((s*(.102+i*.006),0,0),(s*(.108+i*.006),0,0),r,c,20)
            for i in range(8):
                a = tau*i/8
                m.rod((s*.12,.144*cos(a),.144*sin(a)),(s*.123,.144*cos(a),.144*sin(a)),.021,iron)
    return m.finish('cycleWheel' if bike else 'autoWheel')


def build(Clay):
    wheel(Clay, True)
    wheel(Clay, False)
    m = Clay()
    # Step-through frame, split forks, sprung leather saddle and bell.
    m.tube([(0,.87,-.34),(0,.33,-.11),(0,.38,.06),(0,.78,.39),(0,.95,.36)],.033,paint)
    m.tube([(0,.66,-.251),(0,.535,-.014),(0,.83,.38)],.022,paint)
    for s in (-1,1):
        m.tube([(0,.72,-.28),(.06*s,.35,-.62),(.06*s,.33,-.11)],.019,paint)
        m.tube([(0,.78,.39),(.06*s,.43,.54),(.06*s,.35,.62)],.022,paint)
        m.rod((.21*s,1.04,.39),(.31*s,1.03,.32),.025,wood)
        m.rod((.079*s,.33,-.11),(.079*s,.33+s*.14,-.11),.014,chrome)
        m.box(.122*s,.33+s*.14,-.11,.104,.026,.076,rubber)
    m.rod((-.085,.33,-.11),(.085,.33,-.11),.074,iron,14)
    m.rod((0,.9,.36),(0,1.04,.39),.02,chrome)
    m.rod((-.23,1.04,.39),(.23,1.04,.39),.016,chrome)
    m.oval(.17,1.07,.39,.036,.035,.036,0xe5b652)
    m.oval(0,.922,-.34,.115,.045,.157,wood)
    m.rod((0,.81,.76),(0,.81,.81),.054,cream,12)
    # Open wooden basket.
    m.box(0,.856,.637,.375,.024,.274,wood)
    m.rod((0,.973,.387),(0,.973,.53),.019,iron)
    for s in (-1,1):
        m.tube([(.061*s,.35,.62),(.124*s,.84,.69),(.124*s,.84,.51),(0,.803,.397)],.012,iron)
        for t in (-1,1):
            m.rod((.175*s,.85,.637+.124*t),(.195*s,1.065,.637+.144*t),.013,wood)
        for i in range(4):
            w=.177+.006*i
            m.box(0,.885+i*.055,.637+s*(w-.05),2*w,.042,.016,0xd39851)
            m.box(s*w,.885+i*.055,.637,.016,.042,2*w-.1,0xad6a34)
    m.finish('cycleFrame')

    m = Clay()
    m.lathe(0,0,[(.258,.76,1.61),(.375,.855,1.74),(.715,.854,1.73),(.834,.785,1.57),(.87,.75,1.15,-.11)],paint,24,.34)
    m.lathe(0,0,[(.845,.748,1.19,-.12),(1.312,.664,.854,-.197)],0x36535e,20,.33)
    m.lathe(0,-.197,[(1.29,.677,.885),(1.345,.707,.895),(1.411,.613,.78),(1.434,.49,.64)],cream,20,.35)
    for s in (-1,1):
        m.rod((s*.751,.84,-.13),(s*.67,1.319,-.13),.04,iron)
        for t in (-1,1):
            m.rod((s*.666,.85,-.12+t*1.065),(s*.583,1.32,-.197+t*.771),.053,cream)
        m.box(s*.855,.69,-.247,.026,.036,.17,chrome)
        m.box(s*.851,.496,0,.023,.032,2.77,cream)
        m.rod((s*.718,.922,.545),(s*.891,.98,.545),.023,iron)
        m.oval(s*.907,.985,.545,.096,.065,.057,cream)
        m.rod((s*.551,.641,1.625),(s*.551,.641,1.745),.14,chrome,16)
        m.rod((s*.551,.641,1.744),(s*.551,.641,1.762),.109,0xffe6a1,16)
        m.box(s*.59,.612,-1.682,.158,.246,.086,0x972629)
        m.box(s*.59,.665,-1.73,.14,.057,.013,0xff941e)
        m.box(0,.388,1.744*s,1.49,.082,.102,chrome)
        m.box(0,.51,1.746*s,.38,.098,.021,cream)
    for i in range(3):
        m.box(0,.609+i*.049,1.735,.63,.03,.021,iron)
    m.finish('berlina')

    m = Clay()
    m.lathe(0,0,[(0,.39,.36),(.44,.271,.24),(2.28,.197,.20,.11),(4,.107,.099)],0x826347,7,smooth=False)
    for i in range(6):
        a = i*2.4
        x,z = cos(a),sin(a)
        y = 4.12+i*.288
        m.rod((0,1.92+i*.26,.08),(x*1.48,y,z*1.48),.137,0x745139,6,.053)
        m.rod((x*.78,y-1.09,z*.78),(x*1.39-z*.61,y,z*1.39+x*.61),.065,0x87664d,5,.029)
        m.oval(x*1.27,y,z*1.27,1.26,1.13,1.19,[0x617337,0x788b45,0x92a84d][i%3],7,4)
        m.oval(x*1.54,y+.54,z*1.54,.812,.84,.83,[0x99ac54,0xb0ba60][i%2],6,3)
    m.oval(0,5.94,0,1.61,1.52,1.6,0x8fa747,8,4)
    m.finish('platano')

    for name,color in [('sage',0x467368),('brick',0xb64c36)]:
        m=Clay()
        for i in range(11):
            x=(i-5)*.25
            c=color if i%2==0 else cream
            m.rings([[(x+.125,y,z),(x-.125,y,z),(x-.125,y-.325,z+1),(x+.125,y-.325,z+1)]
                     for y,z in [(-.032,0),(.032,0)]],c,False)
            m.box(x,-.406,1,.25,.16,.041,c)
            m.oval(x,-.477,1,.124,.068,.021,c,8,3)
        for s in [-1,1]:
            m.rod((1.28*s,-.754,0),(1.28*s,-.359,.96),.021,iron)
        m.finish('awning_'+name)
    m=Clay()
    for s in [-1,1]:
        m.box(s*.5,0,.026,.3,1.025,.046,0x36574e)
        for i in range(7):
            m.box(s*.5,-.405+i*.135,.065,.25,.086,.041,0x567566)
        m.box(s*.319,0,.062,.047,1.041,.065,cream)
    m.box(0,0,.063,.029,1,.036,cream)
    m.box(0,.19,.063,.644,.023,.036,cream)
    m.box(0,.554,.061,.9,.098,.174,cream)
    m.box(0,-.56,.074,.914,.085,.29,cream)
    m.finish('persiane')


def stage(bpy, Clay, mat):
    objects = bpy.data.objects
    names = ['berlina','cycleFrame','cycleWheel','autoWheel','platano','persiane','awning_sage','awning_brick']
    for obj in list(bpy.context.scene.objects):
        if obj.type=='MESH' and obj.name not in names:
            obj.hide_render=True
            obj.hide_set(True)
    def place(name,x,y,z,angle=0,duplicate=False):
        obj=objects[name]
        if duplicate:
            obj=obj.copy()
            bpy.context.scene.collection.objects.link(obj)
        obj.location=(x,-z,y)
        obj.rotation_euler.z=angle
        return obj
    for name,x,z,a in [('berlina',-1.42,.66,1.04),('cycleFrame',2.08,1.25,-1.23)]:
        place(name,x,0,z,a)
        car=name=='berlina'
        first=True
        for u in ([-.82,.82] if car else [0]):
            for v in ([-1.12,1.12] if car else [-.62,.62]):
                place('autoWheel' if car else 'cycleWheel',x+u*cos(a)+v*sin(a),.34 if car else .35,
                      z+v*cos(a)-u*sin(a),a,not first)
                first=False
    place('platano',-4.1,0,-1).scale=(.663,)*3
    wall=Clay()
    wall.box(0,-.106,0,200,.21,200,0xdec6a6)
    wall.box(1,2.528,-3.15,8.5,5.06,1.7,0xf2bd80)
    for i,x in enumerate([-.91,2.93]):
        place('awning_sage' if i else 'awning_brick',x,2.68,-2.29)
        wall.box(x,1.175,-2.265,2.26,2.35,.1,iron)
        for s in [-1,1]:
            wall.box(x+.54*s,1.31,-2.196,.96,1.933,.049,0x3c5455)
            wall.box(x+.54*s,1.91,-2.154,.96,.04,.05,wood)
        for s in [-1,1]:
            place('persiane',x+s*.91,3.83,-2.225,0,i!=0 or s==1)
            wall.box(x+s*.91,3.83,-2.254,.65,1,.13,iron)
    for y,h,d,c in [(.15,.3,.22,0xc4835c),(3,.125,.23,cream),(4.85,.21,.33,cream),(5.07,.2,.39,0xb35a3c)]:
        wall.box(1,y,-2.31,8.57,h,d,c)
    wall.finish('Portici').data.materials.append(mat)
