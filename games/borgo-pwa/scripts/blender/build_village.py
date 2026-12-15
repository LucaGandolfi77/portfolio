"""Generate Borgo's jointed villagers and street furniture in Blender 5.x.
Run from the game directory with blender -b -t 4 -P scripts/blender/build_village.py
Optional -- /path/to/gallery saves a staged .blend and renders a contact sheet.
Coordinates in this file are game metres (x, height, forward).
"""
import bpy
import json
import sys
import struct
from pathlib import Path
from math import sin, cos, pi, tau, copysign
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
palette=json.loads((ROOT/'src/content/outfits.json').read_text())
ink=0x202126
gold=0xe6b557
cream=0xffecd0
leather=0x8c4c2b
sole=0x3c2723
iron=0x233d40

def linear(c):
    s=c/255
    return s/12.92 if s<=.04045 else ((s+.055)/1.055)**2.4

def rgb(c):
    return tuple(linear((c>>k)&255) for k in (16,8,0))+(1,)

def tint(c,m):
    return sum(min(255,round(((c>>k)&255)*m))<<k for k in (16,8,0))

def xyz(p):
    return p[0],-p[2],p[1]

def empty(name,pos):
    obj=bpy.data.objects.new(name,None)
    obj.location=xyz(pos)
    obj.empty_display_size=.12
    scene.collection.objects.link(obj)
    return obj

# Single vertex-coloured primitive for each pivot. Share normals along the
# rings, keep the planes of the carved wood and metal deliberately crisp.
class Clay:
    def __init__(self):
        self.v=[]; self.f=[]; self.c=[]; self.smooth=[]
    def rings(self,rows,c,smooth=True):
        base=len(self.v)
        n=len(rows[0])
        for j,row in enumerate(rows):
            self.v.extend(map(xyz,row))
            self.c.extend([rgb(c)]*n)
            if j:
                for i in range(n):
                    a=base+(j-1)*n+i
                    b=base+(j-1)*n+(i+1)%n
                    self.f.append((a,a+n,b+n,b))
                    self.smooth.append(smooth)
        self.f.extend([tuple(range(base,base+n)),tuple(reversed(range(len(self.v)-n,len(self.v))))])
        self.smooth.extend([False,False])
    def lathe(self,x,z,levels,c,n=12,power=1,smooth=True):
        def curve(v):return copysign(abs(v)**power,v)
        rows=[]
        for y,w,d,*offset in levels:
            dz=offset[0] if offset else 0
            rows.append([(x+w*curve(cos(tau*i/n)),y,z+dz+d*curve(sin(tau*i/n))) for i in range(n)])
        self.rings(rows,c,smooth)
    def oval(self,x,y,z,w,h,d,c,n=8,r=5):
        self.lathe(x,z,[(y+h*sin(a),w*cos(a),d*cos(a)) for a in [-1.46+2.92*j/r for j in range(r+1)]],c,n)
    def box(self,x,y,z,w,h,d,c,tilt=0):
        self.rings([[(x+i*w*.5*cos(tilt)-j*h*.5*sin(tilt),y+i*w*.5*sin(tilt)+j*h*.5*cos(tilt),z+k*d*.5)
                     for i,k in [(1,1),(-1,1),(-1,-1),(1,-1)]] for j in [-1,1]],c,False)
    def rod(self,a,b,r,c,n=6,end=None):
        axis=(Vector(b)-Vector(a)).normalized()
        u=axis.orthogonal().normalized()
        v=u.cross(axis)
        self.rings([[Vector(p)+radius*(cos(tau*i/n)*u+sin(tau*i/n)*v) for i in range(n)]
                    for p,radius in [(a,r),(b,end if end is not None else r)]],c)
    def tube(self,path,r,c,n=6):
        for a,b in zip(path,path[1:]):self.rod(a,b,r,c,n)
    def finish(self,name,parent=None,pos=(0,0,0)):
        mesh=bpy.data.meshes.new(name)
        mesh.from_pydata(self.v,[],self.f)
        mesh.polygons.foreach_set('use_smooth',self.smooth)
        colors=mesh.color_attributes.new(name='Tint',type='FLOAT_COLOR',domain='POINT')
        colors.data.foreach_set('color',[v for row in self.c for v in row])
        mesh.color_attributes.active_color=colors
        mesh.update()
        obj=bpy.data.objects.new(name,mesh)
        scene.collection.objects.link(obj)
        obj.parent=parent
        obj.location=xyz(pos)
        return obj

def portrait(name,o,skin):
    m=Clay()
    hair=o['hair']; hat=o['hatColor']; cap=o['hat']
    female=name in ('ada','marta','sara','lidia','citizen2')
    wide=1.07 if name in ('beppe','ada','citizen1') else .94 if name in ('marta','nino','sara') else 1
    m.lathe(0,0,[(-.143,.046,.054,.04),(-.116,.104*wide,.114,.032),(-.055,.151*wide,.152,.021),
        (.014,.175*wide,.172,.008),(.1,.178*wide,.167),(.174,.145,.143),(.213,.081,.083)],skin,18,.89)
    for side in (-1,1):
        m.oval(side*.169*wide,.019,-.002,.032,.048,.03,skin)
        m.oval(side*.177*wide,.018,.021,.015,.025,.009,tint(skin,.84),6,4)
        x=side*.067*wide
        m.tube([(x-side*.033,.093,.169),(x,.105,.169),(x+side*.035,.096,.151)],.009 if female else .012,hair)
        m.oval(.101*side*wide,-.013,.146,.028,.012,.007,tint(skin,.94),8,3)
        if female:m.oval(.183*side*wide,-.023,.019,.014,.017,.013,gold,6,4)
    m.oval(0,-.006,.178,.028,.033,.029,tint(skin,.96))
    if o.get('beard'):
        m.lathe(0,.026,[(-.159,.062,.076),(-.123,.125,.129),(-.067,.151,.152),(-.04,.151,.148)],tint(hair,1.22),14)
    if o.get('moustache'):
        for side in [-1,1]:
            m.rod((0,-.038,.191),(.078*side,-.053,.168),.022,hair,8,.01)
    m.oval(0,.101,-.053,.192*wide,.164,.174,hair,14,7)
    for i in range(9):
        a=(i-4)*.43
        m.oval(.147*wide*sin(a),.048+.025*cos(i*4),-.131*cos(a),.05,.097,.063,tint(hair,1+.065*(i%3)),8,4)
    if cap=='none':
        m.oval(0,.202,.024,.173,.082,.159,hair,14,6)
    for i in range(5):
        x=(i-2)*.064
        m.oval(x,.16+.017*sin(i*1.3),.119-x*x*3.1,.069,.049,.058,tint(hair,1.05+.06*(i%2)))
    if o.get('bun'):
        m.oval(0,.119,-.211,.113,.108,.103,hair,12,6)
        m.rod((0,.122,-.193),(0,.122,-.212),.11,o['scarf'],12)
    if name in ('elio','ada','citizen1'):
        for side in [-1,1]:
            x=side*.072
            m.tube([(x+.051*cos(i*tau/10),.031+.046*sin(i*tau/10),.195) for i in range(11)],.005,0x644733,5)
            m.rod((side*.12,.04,.192),(side*.186,.061,0),.005,0x634737)
        m.rod((-.023,.034,.195),(.023,.034,.195),.006,0x644733)
    if cap=='straw':
        band=o.get('scarf',leather)
        m.lathe(0,0,[(.174,.2,.208),(.182,.322,.333),(.196,.329,.339),(.208,.226,.237),(.222,.207,.216),(.318,.177,.182),(.337,.149,.153),(.328,.108,.115)],hat,24)
        m.lathe(0,0,[(.209,.216,.224),(.255,.207,.213)],band,24)
        m.lathe(0,0,[(.185,.331,.342),(.193,.332,.342)],tint(hat,.78),24)
        m.box(-.118,.233,-.183,.084,.044,.036,band,.2)
        m.oval(-.121,.234,-.204,.019,.02,.012,gold)
        for i in range(3):
            y=.269+i*.018
            w=.201-(y-.255)*.31
            m.lathe(0,0,[(y,w,w+.007),(y+.004,w,w+.007)],tint(hat,.92),24)
    elif cap=='cap':
        m.lathe(0,0,[(.14,.197,.206),(.18,.216,.23,.012),(.225,.216,.225,.025),(.284,.119,.125)],hat,16)
        m.oval(0,.147,.175,.164,.022,.132,tint(hat,.81),14,4)
        m.oval(0,.287,0,.022,.018,.023,gold)
    elif cap=='scarf':
        m.lathe(0,-.019,[(.131,.207,.217),(.171,.216,.231),(.244,.182,.193),(.289,.09,.102)],hat,16)
        for i in range(13):
            m.oval(.215*cos(i*tau/13),.165,-.019+.229*sin(i*tau/13),.012,.013,.012,cream,6,3)
        m.oval(-.085,.019,-.203,.082,.061,.061,hat)
        m.box(-.081,-.044,-.211,.075,.15,.044,hat,.36)
    return m

def villager(name,o,pos):
    root=empty(name,pos)
    shirt=o['shirt']; cloth=o['trousers']; skin=o.get('skin',0xd8a77d)
    coat=o.get('vest',shirt); scarf=o.get('scarf',cream)
    boot=o.get('boots',sole)
    m=Clay()
    m.lathe(0,0,[(.805,.158,.118),(.878,.211,.143),(1.04,.19,.139)],cloth,12,.87)
    m.lathe(0,0,[(.977,.206,.151),(1.023,.209,.154)],sole)
    m.box(0,1.002,.151,.07,.044,.018,gold)
    m.lathe(0,0,[(1.026,.218,.153),(1.118,.2,.143),(1.348,.235,.159),(1.47,.263,.151),(1.523,.219,.122),(1.56,.092,.084)],coat,14,.91)
    m.rod((0,1.484,0),(0,1.713,0),.081,skin,10)
    if o.get('apron'):
        apron=o['apron']
        m.lathe(0,.004,[(.717,.241,.179),(.84,.229,.173),(1.154,.218,.154)],apron,14,.9)
        m.box(0,1.271,.158,.286,.33,.027,apron)
        m.box(0,.918,.183,.217,.132,.02,tint(apron,.91))
        m.box(0,.982,.194,.218,.015,.008,scarf)
        for side in (-1,1):
            m.tube([(side*.108,1.378,.173),(side*.142,1.46,.146),(side*.15,1.531,.104),
                    (side*.15,1.537,-.099),(side*.14,1.38,-.154),(side*.053,1.159,-.153)],.017,apron)
            m.oval(side*.112,1.4,.185,.014,.014,.008,gold,6,3)
    else:
        for i in range(4):m.oval(.018,1.107+i*.087,.157,.012,.012,.009,gold,6,3)
        m.box(.13,1.282,.141,.096,.021,.022,tint(coat,.77))
        for side in [-1,1]:
            m.box(side*.068,1.427,.153,.065,.187,.024,shirt,side*-.59)
    if o.get('scarf'):
        m.lathe(0,0,[(1.49,.136,.135),(1.537,.152,.154),(1.596,.118,.123)],scarf,12)
        m.oval(-.04,1.502,.159,.05,.043,.039,scarf)
        for side in [-1,1]:
            m.box(-.04+.04*side,1.428,.187,.056,.153,.014,scarf,side*.37)
        m.box(.021,1.425,-.15,.095,.21,.03,scarf,.22)
    if o.get('satchel'):
        for face in [-1,1]:
            m.tube([(.154,1.518,face*.122),(.047,1.349,face*.176),(-.137,1.119,face*.145),(-.211,.998,face*.117)],.026,leather)
        m.lathe(-.203,-.078,[(.816,.113,.064),(.853,.148,.083),(1.048,.147,.085),(1.085,.131,.079)],leather,12,.45)
        m.box(-.203,1.01,-.16,.272,.128,.029,sole)
        m.box(-.203,.949,-.18,.042,.084,.021,leather)
        m.box(-.203,.939,-.195,.033,.034,.012,gold)
        for i in range(9):m.box(-.32+i*.029,1.049,-.176,.016,.005,.004,0xc99c62)
    if o.get('staff'):
        m.rod((.441,.012,.169),(.441,1.859,.169),.025,leather)
        m.oval(.441,1.862,.169,.052,.054,.052,gold)
    body=m.finish(name+'_body',root)
    head=portrait(name,o,skin).finish(name+'_head',body,(0,1.77,0))
    # Separate pivots allow a blink, gaze and speech without deforming the face.
    eyes=Clay()
    wide=1.07 if name in ('beppe','ada','citizen1') else .94 if name in ('marta','nino','sara') else 1
    for side in (-1,1):
        x=side*.067*wide
        eyes.oval(x,0,-.012,.036,.039,.015,0xfff3dd,10)
        eyes.oval(x-side*.002,-.002,-.001,.023,.032,.009,0x382824,10)
        eyes.oval(x-.005,.011,.008,.007,.008,.003,0xffffff,6,3)
    eyes.finish(name+'_eyes',head,(0,.035,.180))
    mouth=Clay()
    mouth.tube([(-.046,.008,-.007),(-.022,-.006,0),(.018,-.008,0),(.047,.009,-.007)],.007,
               0x7d3529 if not o.get('beard') else 0xeeaf86)
    mouth.finish(name+'_mouth',head,(0,-.065,.178))
    for side,key in [(-1,'left'),(1,'right')]:
        m=Clay()
        m.lathe(0,0,[(-.44,.084,.091),(-.36,.091,.102),(-.1,.113,.121),(.051,.099,.098)],cloth,10)
        hip=m.finish(name+'_'+key+'Leg',body,(side*.108,.86,0))
        m=Clay()
        m.lathe(0,0,[(-.312,.077,.081),(-.241,.071,.074),(-.109,.092,.096),(.022,.086,.092)],cloth,10)
        m.rod((0,-.299,0),(0,-.256,0),.089,tint(cloth,1.25),10)
        m.lathe(0,0,[(-.428,.089,.156,.041),(-.374,.093,.156,.043),(-.33,.089,.123,.021),(-.308,.081,.079),(-.271,.083,.081)],boot,12,.79)
        m.lathe(0,.042,[(-.44,.091,.157),(-.405,.093,.16)],0x292225,12,.76)
        for y,z in [(-.332,.138),(-.315,.112)]:m.box(0,y,z,.089,.009,.014,0xc79962)
        m.finish(name+'_'+key+'Shin',hip,(0,-.42,0))
        m=Clay()
        m.lathe(0,0,[(-.319,.069,.072),(-.234,.076,.083),(-.045,.098,.103),(.032,.086,.093),(.063,.043,.057)],shirt,10)
        arm=m.finish(name+'_'+key+'Arm',body,(.269*side,1.456,0))
        m=Clay()
        rolled=o.get('rolledSleeves')
        m.lathe(0,0,[(-.257,.046,.052),(-.115,.062,.068),(.011,.069,.074)],skin if rolled else shirt,10)
        cuff=-.038 if rolled else -.235
        m.rod((0,cuff-.027,0),(0,cuff+.031,0),.08 if rolled else .062,tint(shirt,.91),10)
        m.oval(0,-.294,.014,.05,.083,.064,skin)
        m.oval(-side*.039,-.28,.052,.026,.046,.023,skin,6,4)
        m.finish(name+'_'+key+'Forearm',arm,(0,-.3,0))

order=['player','ada','elio','marta','sara','beppe','lidia','nino','pilgrim','citizen1','citizen2','citizen3']
for name in ['waiter','citizen4']: villager(name,palette[name],(0,0,0))
for i,name in enumerate(order):
    villager(name,palette[name],((i%6-2.5)*1.17,0,-(i//6)*2.1))

# Cast iron, turned brass collars and a fluted base. The glow remains a
# separate game layer, so switching on the lanterns costs one shared draw.
m=Clay()
m.lathe(0,0,[(0,.185,.185),(.09,.185,.185),(.13,.135,.135),(.44,.108,.108),(.52,.077,.077),(.58,.066,.066),(2.03,.044,.044),(2.1,.084,.084),(2.19,.08,.08),(2.235,.183,.183),(2.28,.197,.197)],iron,10)
for h,r in [(.15,.14),(.51,.095),(.57,.083),(2.058,.082),(2.244,.19),(2.65,.119)]:
    m.rod((0,h,0),(0,h+.029,0),r,gold,10)
m.lathe(0,0,[(2.27,.146,.146),(2.535,.192,.192)],0xffdda3,8,1,False)
for j in range(8):
    a=j*tau/8
    m.rod((.146*cos(a),2.27,.146*sin(a)),(.194*cos(a),2.53,.194*sin(a)),.013,iron,5)
m.lathe(0,0,[(2.512,.219,.219),(2.556,.223,.223),(2.619,.145,.145),(2.704,.066,.066),(2.739,.022,.022)],iron,8,1,False)
m.oval(0,2.77,0,.043,.062,.043,gold)
m.finish('lantern',pos=(-4.68,0,0))

m=Clay()
for i in range(5):m.box(0,.485,(i-2)*.108,1.93,.065,.096,[0x9d542d,0xc17a45,0xb36638][i%3])
for i in range(3):m.box(0,.679+i*.139,-.226-i*.023,1.93,.116,.067,[0xb36033,0x9d542d,0xc17a45][i])
for side in [-1,1]:
    x=side*.784
    for z in [-.2,.2]:
        m.rod((x,0,z),(x,.45,z*.59),.046,iron,8,.029)
        m.box(x,.04,z,.124,.05,.106,iron)
    m.box(x,.426,0,.093,.066,.552,iron)
    m.rod((x,.39,-.216),(x,1.038,-.32),.041,iron)
    m.tube([(x,.4,.205),(x,.63,.24),(x,.698,.19),(x,.702,-.229)],.027,iron)
    for i in range(3):m.oval(x,.679+i*.139,-.189-i*.023,.016,.016,.012,gold,6,3)
    m.oval(x,1.048,-.32,.049,.044,.049,gold,6,3)
m.finish('bench',pos=(4.45,0,.27))

def geranium(m,x,y,z,i):
    a=i*2.4
    tip=(x+.11*sin(a),y+.24+.066*sin(a*3),z+.11*cos(a))
    m.rod((x,y,z),tip,.014,0x34563e,5)
    m.oval(x+.12*cos(a),y+.09,z+.12*sin(a),.135,.069,.104,[0x476637,0x77944a,0x31543d][i%3],6,3)
    for j in range(3):
        m.oval(tip[0]+.043*sin(2.1*j),tip[1],tip[2]+.043*cos(2.1*j),.051,.053,.05,[0xc43835,0xf96848,0xffdbc2][i%3],5,3)

m=Clay()
m.lathe(0,0,[(0,.236,.236),(.078,.249,.249),(.411,.327,.327),(.418,.356,.356),(.491,.358,.358),(.49,.31,.31)],0xba5938,14)
for h,r in [(.097,.257),(.329,.314),(.453,.363)]:m.rod((0,h,0),(0,h+.021,0),r,0xf4af68,14)
m.rod((0,.485,0),(0,.5,0),.314,0x513a21,12)
for i in range(7):geranium(m,.17*cos(i*2.4),.497,.17*sin(i*2.4),i)
m.finish('pot',pos=(-3.78,0,1.48))

m=Clay()
m.lathe(0,0,[(0,.63,.24),(.08,.674,.273),(.127,.63,.25),(.44,.676,.272),(.467,.738,.315),(.545,.735,.314)],0xc9a478,16,.22,False)
m.box(0,.53,0,1.317,.06,.47,0x58422e)
for i in range(8):geranium(m,(i-3.5)*.148,.55,.102*cos(i*pi),i)
m.finish('planter',pos=(1.71,0,1.51))

# Rame and the pigeons in Piazza Duomo.
m=Clay()
ginger=0xcb652e
stripe=0x8e3f22
m.oval(0,.33,0,.158,.185,.325,ginger,12,7)
m.oval(0,.363,.224,.136,.174,.129,cream)
for side in [-1,1]:
    for z in (-.193,.182):
        x=.104*side
        m.rod((x,.077,z),(x,.3,z),.052,ginger,8,.067)
        m.oval(x,.065,z+.026,.059,.054,.083,cream)
    for i in range(3):
        m.rod((side*.094,.465,-.162+i*.125),(side*.154,.345,-.15+i*.125),.023,stripe,6,.007)
m.oval(0,.541,.281,.195,.179,.161,ginger,14,7)
for side in [-1,1]:
    x=side*.117
    m.lathe(x,.262,[(.607,.084,.068),(.785,.006,.008)],ginger,6)
    m.lathe(x,.302,[(.654,.045,.042),(.755,.003,.01)],0xe79481,5)
    m.oval(side*.076,.558,.423,.034,.039,.017,0x90b567)
    m.oval(side*.076,.558,.44,.011,.029,.006,ink,6,4)
    m.oval(side*.079,.573,.445,.007,.008,.003,cream,6,3)
    m.oval(side*.04,.49,.43,.059,.044,.032,cream)
    for j in range(2):m.rod((side*.067,.49,.458),(side*.193,.461+j*.052,.468),.0035,cream,4)
m.oval(0,.511,.466,.022,.014,.013,0x62312e)
path=[(0,.35,-.237),(.038,.449,-.365),(.08,.623,-.418),(.156,.731,-.453),(.22,.772,-.431),(.249,.749,-.389)]
for j,(a,b) in enumerate(zip(path,path[1:])):m.rod(a,b,.038,stripe if j%2 else ginger,8)
m.rod((0,.391,.246),(0,.426,.246),.15,0x197275,12)
m.oval(0,.388,.397,.032,.032,.031,gold)
m.finish('tabby',pos=(.16,0,1.6))

m=Clay()
for side in (-1,1):
    m.rod((.038*side,.028,.03),(.038*side,.134,0),.012,0xa95136)
    m.box(.038*side,.022,.056,.045,.015,.089,0xbe6946)
m.oval(0,.156,0,.119,.122,.195,0x858a98)
for side in (-1,1):
    m.oval(side*.09,.169,-.043,.046,.078,.164,0x545e73)
    m.rod((side*.115,.219,-.1),(side*.124,.153,-.15),.012,ink)
m.oval(0,.253,.107,.079,.102,.083,0x306066)
m.oval(0,.334,.148,.086,.084,.084,0x51566a)
for side in (-1,1):m.oval(side*.069,.346,.186,.014,.012,.014,gold,5,3)
m.rod((0,.323,.199),(0,.31,.294),.031,0xbd8163,6,.004)
m.box(0,.16,-.192,.128,.045,.186,0x424553)
m.finish('pigeon',pos=(-1.42,0,1.53))


# Cast iron street accessories. Pictograms use raised brass and enamel.
m=Clay()
m.lathe(0,0,[(0,.158,.158),(.16,.146,.146),(.77,.208,.208),(.84,.206,.206)],iron,10,1,False)
for i in range(10):
    a=tau*i/10
    m.rod((.15*cos(a),.12,.15*sin(a)),(.207*cos(a),.735,.207*sin(a)),.021,0x996543,5)
m.rod((0,.802,0),(0,.85,0),.228,0x35565a,12)
m.rod((0,.849,0),(0,.854,0),.15,ink,12)
m.finish('bin',pos=(-2.33,0,1.21))
m=Clay()
m.rod((0,0,0),(0,2.52,0),.042,iron)
m.box(0,2.16,0,.664,.695,.095,0x235370)
for side in [-1,1]:
    m.box(0,2.16,.05*side,.572,.599,.01,cream)
    m.box(0,2.18,.06*side,.397,.318,.012,0x235370)
    m.box(0,2.219,.068*side,.321,.131,.01,cream)
    for x in [-.127,.127]:
        m.box(x,2.009,side*.071,.055,.091,.012,0x235370)
        m.box(x,2.091,side*.072,.048,.03,.013,cream)
m.box(.134,1.342,0,.438,.574,.094,0x38605c)
m.box(.134,1.342,.051,.384,.517,.01,cream)
for i in range(8):m.box(.135,1.51-.051*i,.059,.298,.014,.009,iron if i else 0xc04929)
m.finish('stop',pos=(4.41,0,-1.28))
m=Clay()
m.lathe(0,0,[(0,.134,.134),(.108,.129,.129),(.15,.081,.081),(.563,.072,.072),(.618,.102,.102),(.685,.075,.075)],iron,10)
m.oval(0,.682,0,.082,.091,.082,iron)
m.rod((0,.518,0),(0,.557,0),.081,gold,10)
m.finish('bollard',pos=(-.75,0,1.34))
m=Clay()
for x in [-.54,0,.54]:
    m.tube([(x,.025,-.32),(x,.59,-.32),(x,.73,-.215),(x,.73,.215),(x,.59,.32),(x,.025,.32)],.037,0x577575)
    for z in [-.32,.32]:m.rod((x,0,z),(x,.063,z),.075,iron)
m.finish('rack',pos=(3.29,0,1.91))

sys.path.insert(0,str(Path(__file__).parent))
import street
street.build(Clay)
import cafe
cafe.build(Clay,geranium)
import architecture
architecture.build(Clay,geranium)

# Keep the game file independent of the studio lighting and background.
out=ROOT/'public/models/village.glb'
bpy.ops.export_scene.gltf(filepath=str(out), export_format='GLB', export_yup=True,
    export_materials='NONE',export_vertex_color='ACTIVE',export_active_vertex_color_when_no_material=True,
    export_animations=False,export_texcoords=False,export_normals=True)
# Blender shares accessors inside one mesh. Also reuse byte-identical arrays
# across outfits. Keep a plain GLB so the PWA needs no runtime decoder.
def share_views(path):
    raw=path.read_bytes()
    size=struct.unpack_from('<I',raw,12)[0]
    doc=json.loads(raw[20:20+size])
    buffer=raw[28+size:]
    unique={}
    payload=bytearray()
    for view in doc['bufferViews']:
        start=view.get('byteOffset',0)
        data=buffer[start:start+view['byteLength']]
        if data not in unique:
            unique[data]=len(payload)
            payload.extend(data)
            payload.extend(bytes(-len(payload)%4))
        view['byteOffset']=unique[data]
    doc['buffers'][0]['byteLength']=len(payload)
    header=json.dumps(doc,separators=(',',':')).encode()
    header+=b' '*(-len(header)%4)
    path.write_bytes(struct.pack('<4sIII4s',b'glTF',2,28+len(header)+len(payload),len(header),b'JSON')
                     + header + struct.pack('<I4s',len(payload),b'BIN\0') + payload)

share_views(out)
print('Village pack',out.stat().st_size)

if '--' in sys.argv:
    gallery=Path(sys.argv[sys.argv.index('--')+1]).resolve()
    gallery.mkdir(exist_ok=True,parents=True)
    mat=bpy.data.materials.new('Gouache')
    mat.use_nodes=True
    shader=mat.node_tree.nodes.get('Principled BSDF')
    vertex=mat.node_tree.nodes.new('ShaderNodeVertexColor')
    vertex.layer_name='Tint'
    mat.node_tree.links.new(vertex.outputs['Color'],shader.inputs['Base Color'])
    shader.inputs['Roughness'].default_value=.74
    for obj in list(scene.objects):
        if obj.type=='MESH':obj.data.materials.append(mat)
    cafe_view='--cafe' in sys.argv
    street_view=cafe_view or '--street' in sys.argv
    for name in ['espresso','balcone']:
        bpy.data.objects[name].hide_render=True
        bpy.data.objects[name].hide_set(True)
    for name in ['waiter','citizen4']:
        for child in bpy.data.objects[name].children_recursive:
            child.hide_render=True
            child.hide_set(True)
    if street_view:
        street.stage(bpy,Clay,mat)
        if cafe_view: cafe.stage(bpy)
    else:
        for name in ['berlina','cycleFrame','cycleWheel','autoWheel','platano','persiane','awning_sage','awning_brick']:
            bpy.data.objects[name].hide_render=True
            bpy.data.objects[name].hide_set(True)
    # Two terraces and a warm seamless studio floor.
    if cafe_view: cafe.occupy(bpy,Clay,mat)
    elif not street_view:
        for name in order[6:]:bpy.data.objects[name].location.z+=1.37
    m=Clay()
    m.box(0,-.096,0,200,.19,200,0xf0dfc0)
    m.box(0,.67,-4.66,9.3,1.399,7.44,0x58716a)
    m.box(0,1.265,-.948,9.3,.063,.045,0xe4b879)
    if not street_view: m.finish('Plinth').data.materials.append(mat)
    scene.world=bpy.data.worlds.new('Apricot')
    scene.world.color=(.56,.54,.51)
    def aim(obj,point):
        obj.rotation_euler=(Vector(point)-obj.location).to_track_quat('-Z','Y').to_euler()
    for pos,power,size,col in [((-4,-5,9),990,5,(1,.85,.66)),((4,1,6),720,4,(.79,.9,1))]:
        bpy.ops.object.light_add(type='AREA',location=pos)
        l=bpy.context.object
        l.data.energy=power;l.data.shape='DISK';l.data.size=size;l.data.color=col
        aim(l,(0,0,1))
    bpy.ops.object.camera_add(location=(1,-18,6.65))
    cam=bpy.context.object
    cam.data.type='ORTHO';cam.data.ortho_scale=11.94
    aim(cam,(0,.38,1.59));scene.camera=cam
    if street_view:
        cam.location=(3,-18,6.34)
        cam.data.ortho_scale=11.96
        aim(cam,(-.32,0,2.425))
    if cafe_view:
        cam.location=(2,-20,5.1)
        cam.data.ortho_scale=9.85
        aim(cam,(.55,0,1.96))
    scene.render.engine='CYCLES'
    scene.cycles.samples=12
    scene.cycles.use_denoising=True
    scene.render.resolution_x=1920;scene.render.resolution_y=980
    scene.render.resolution_percentage=100
    stem='passeggiata' if cafe_view else 'strada' if street_view else 'borgo'
    scene.render.filepath=str(gallery/(stem+'.png'))
    bpy.context.preferences.filepaths.save_version=0
    bpy.ops.wm.save_as_mainfile(filepath=str(gallery/(stem+'.blend')),compress=True)
    bpy.ops.render.render(write_still=True)
