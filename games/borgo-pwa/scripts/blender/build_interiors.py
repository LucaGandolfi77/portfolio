"""Build the reusable Italian interior props pack with Blender 5.x."""
import bpy, json
from pathlib import Path
from math import sin, cos, pi, tau, copysign
from mathutils import Vector
ROOT=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
scene=bpy.context.scene
def linear(c):
    s=c/255
    return s/12.92 if s<=.04045 else ((s+.055)/1.055)**2.4

def rgb(c):
    return tuple(linear((c>>k)&255) for k in (16,8,0))+(1,)

def tint(c,m):
    return sum(min(255,round(((c>>k)&255)*m))<<k for k in (16,8,0))

def xyz(p):
    return p[0],-p[2],p[1]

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

wood=0x875332
dark=0x493024
gold=0xc89b51
steel=0x909a99
cream=0xf4dfb6
red=0xa83c36
green=0x49765d
blue=0x426b86
black=0x303437
paper=0xeee0bf
glass=0x8db7b2
colors=[red,green,blue,gold,0xb66e42,0x765983]
data=json.loads((ROOT/'src/content/interior-catalog.json').read_text())

def design(name):
    m=Clay()
    B=m.box
    R=m.rod
    O=m.oval
    def disc(x,y,z,r,c):
        R((x,y-.012,z),(x,y+.012,z),r,c,16)
    def front(x,y,z,r,c):
        R((x,y,z-.012),(x,y,z+.012),r,c,14)
    def lines(x,y,z,w,n=5):
        for i in range(n):
            B(x,y-i*.045,z,w*(.72 if i==n-1 else 1),.012,.012,dark)
    if name=='espresso':
        B(0,.35,0,1,.62,.56,steel); B(0,.55,.29,.88,.17,.045,red)
        B(0,.09,.13,1.05,.10,.7,black)
        for x in [-.3,0,.3]:
            R((x,.4,.29),(x,.35,.47),.045,black)
            R((x,.59,.31),(x,.59,.35),.032,cream)
        for x in [-.42,.42]: R((x,.48,.29),(x,.2,.4),.016,steel)
    elif name=='cups':
        for y in [.08,.23,.38]:
            m.lathe(0,0,[(y-.06,.07,.07),(y+.04,.105,.105),(y+.05,.105,.105)],cream)
            m.tube([(.095+.065*sin(a),y+.052*cos(a),0) for a in [tau*i/10 for i in range(11)]],.013,cream)
    elif name=='refrigerated':
        B(0,.38,0,2.1,.76,.9,wood); B(0,.81,0,2.12,.1,.93,steel)
        B(0,1.04,-.34,2,.4,.08,glass)
        for x in [-1,1]: B(x,1,0,.05,.38,.8,steel)
        B(0,1.24,0,2.1,.05,.9,glass)
        for x in [-.7,-.35,0,.35,.7]: B(x,.94,0,.25,.13,.32,cream)
    elif name=='sandwiches':
        for i in range(3):
            x=(i-1)*.23
            B(x,.04,0,.22,.07,.32,cream); B(x,.09,0,.22,.035,.32,green)
            B(x,.14,0,.22,.065,.32,cream,.08)
    elif name in ['bottles','jars','flowers']:
        for i in range(5 if name!='flowers' else 7):
            x=(i-2)*.17 if name!='flowers' else .17*cos(i*2.4)
            z=0 if name!='flowers' else .15*sin(i*2.4)
            c=colors[i%6] if name=='flowers' else [green,wood,red][i%3]
            if name=='flowers':
                R((0,0,0),(x,.62,z),.014,green)
                O(x,.65,z,.087,.09,.087,c)
            else:
                h=.55 if name=='bottles' else .42
                m.lathe(x,z,[(0,.065,.065),(.05,.075,.075),(h*.72,.075,.075),(h*.84,.034,.034),(h,.033,.033)],c,10)
                m.lathe(x,z,[(h*.27,.078,.078),(h*.54,.078,.078)],paper,10)
                disc(x,h,z,.035,gold)
        if name=='flowers': m.lathe(0,0,[(0,.12,.12),(.23,.18,.18),(.3,.13,.13)],cream)
    elif name in ['cash','scale','bell']:
        if name=='bell':
            disc(0,.035,0,.19,dark); O(0,.105,0,.15,.09,.15,gold); O(0,.21,0,.038,.045,.038,steel)
        elif name=='scale':
            B(0,.07,0,.62,.14,.43,green); R((0,.1,0),(0,.43,0),.07,green)
            front(0,.42,.12,.19,gold); front(0,.42,.14,.15,cream)
            B(0,.43,.16,.015,.19,.018,red,-.4); B(0,.65,0,.48,.05,.35,steel)
        else:
            B(0,.11,0,.46,.22,.38,green); B(0,.28,-.04,.38,.14,.23,steel)
            for x in [-.14,-.07,0,.07,.14]:
                for z in [.02,.09]: B(x,.36,z,.045,.035,.045,cream)
            B(0,.15,.2,.34,.025,.02,gold)
    elif name=='pinball':
        for x in [-.34,.34]:
            for z in [-.59,.59]: B(x,.36,z,.055,.72,.055,steel)
        B(0,.83,0,.84,.3,1.55,red); B(0,1,0,.71,.07,1.39,blue,.12)
        B(0,1.32,-.65,.84,.66,.2,dark); B(0,1.36,-.53,.67,.45,.04,gold)
        for x in [-.24,0,.24]: O(x,1.08,-.2,.085,.065,.085,cream)
    elif name in ['calendar','family','mirror','slate','shutters']:
        w,h=(1.5,1) if name=='slate' else (.7,.8) if name in ['mirror','shutters'] else (.5,.6)
        B(0,h/2,0,w,h,.10,wood)
        B(0,h/2,.06,w*.87,h*.86,.025,green if name=='slate' else glass if name=='mirror' else paper)
        if name=='calendar':
            B(0,h*.82,.08,w*.86,.1,.02,red)
            for i in range(5):
                for j in range(4): B((i-2)*.075,.13+j*.08,.081,.027,.023,.012,dark)
        elif name=='shutters':
            for i in range(9): B(0,.08+i*.09,.085,w*.84,.045,.04,green)
        elif name=='family':
            for i in range(3):
                O((i-1)*.13,.34,.09,.05,.06,.025,wood)
                B((i-1)*.13,.21,.09,.09,.14,.025,blue)
        elif name=='slate':
            for i in range(4): B(-.28,.2+i*.17,.08,.75,.015,.012,cream)
    elif name=='fridge':
        B(0,.88,0,.76,1.76,.75,cream)
        for y,h in [(.65,1.19),(1.51,.48)]:
            B(0,y,.39,.71,h,.055,0xe2d6b3)
            B(-.27,y,.435,.045,.24,.055,steel)
        for x,y,c in [(.1,1.02,red),(.22,.85,blue),(-.04,1.2,green),(.12,1.58,gold)]:
            O(x,y,.435,.055,.055,.022,c)
        B(.04,.65,.431,.22,.28,.012,paper,.08)
        for i in range(3): B(.04,.56+i*.05,.44,.15,.008,.01,dark,.08)
    elif name=='chair':
        for x in [-.2,.2]:
            for z in [-.19,.19]: B(x,.22,z,.047,.44,.047,wood)
            B(x,.68,-.19,.045,.48,.045,wood)
        B(0,.45,0,.48,.075,.5,wood)
        B(0,.49,0,.43,.045,.45,red)
        for y in [.65,.8,.91]: B(0,y,-.19,.46,.075,.05,wood)
    elif name=='desk':
        for x in [-.5,.5]:
            for z in [-.24,.24]: B(x,.34,z,.07,.68,.07,wood)
        B(0,.63,0,1.1,.19,.56,wood)
        B(0,.75,0,1.18,.065,.64,0xad7549)
        for x in [-.29,.29]:
            B(x,.64,.29,.51,.14,.045,dark)
            O(x,.64,.33,.06,.025,.025,gold)
    elif name=='sideboard':
        for x in [-.77,.77]:
            for z in [-.21,.21]: B(x,.13,z,.1,.26,.1,dark)
        B(0,.68,0,1.85,.88,.58,wood)
        B(0,1.16,0,1.94,.09,.63,tint(wood,1.2))
        for x in [-.61,0,.61]:
            B(x,.65,.3,.57,.67,.06,tint(wood,.9))
            B(x,1.01,.31,.57,.18,.065,wood)
            O(x,.99,.36,.065,.028,.03,gold)
            for dx in [-.21,.21]: B(x+dx,.65,.337,.018,.55,.015,gold)
    elif name in ['sideboard','shelves','bottlerack','desk','chair','trunk','fridge','mailbox']:
        dims=data['props'][name]; w,d,h=dims[:3]
        if name in ['shelves','bottlerack']:
            for x in [-w/2+.04,w/2-.04]: B(x,h/2,0,.08,h,d,wood)
            for j in range(5):
                y=.04+j*(h-.08)/4
                B(0,y,0,w,.07,d,wood)
                if j<4:
                    for i in range(9):
                        x=(i-4)*w/10
                        if name=='bottlerack':
                            R((x,y+.13,-d*.35),(x,y+.13,d*.35),.072,green)
                        else:
                            bh=.21+.08*(i%3)
                            B(x,y+.04+bh/2,0,w/12,bh,d*.66,colors[(i+j)%6])
        else:
            c=cream if name=='fridge' else red if name=='mailbox' else wood
            B(0,h*.47,0,w,h*.94,d,c)
            B(0,h*.96,0,w*1.04,h*.07,d*1.04,tint(c,1.13))
            if name in ['sideboard','fridge','mailbox','trunk']:
                for s in [-1,1]:
                    B(s*w*.24,h*.5,d/2+.01,w*.44,h*.75,.04,tint(c,.87))
                    O(s*w*.09,h*.54,d/2+.05,.027,.035,.025,gold)
            if name=='mailbox': B(0,h*.72,d/2+.04,w*.7,.055,.03,black)
            if name in ['desk','chair']:
                B(0,h*.65,d*.52,w*.8,.1,.045,gold)
    elif name=='moka':
        m.lathe(0,0,[(0,.1,.1),(.12,.12,.12),(.19,.07,.07),(.22,.09,.09),(.36,.12,.12),(.39,.1,.1)],steel,8)
        m.tube([(.09,.34,0),(.17,.34,0),(.18,.23,0),(.1,.2,0)],.023,black)
        O(0,.41,0,.045,.035,.045,black)
    elif name=='telephone':
        B(0,.06,0,.42,.12,.32,red)
        disc(0,.13,.035,.108,cream)
        for i in range(10):
            disc(.076*cos(i*tau/10),.148,.035+.076*sin(i*tau/10),.016,black)
        m.tube([(-.18,.19,-.09),(-.12,.24,-.09),(.12,.24,-.09),(.18,.19,-.09)],.04,black)
    elif name in ['radio','television','projector','turntable','engine','jacks','dryer','gramophone']:
        if name=='dryer':
            R((0,0,0),(0,1.1,0),.055,steel); disc(0,.04,0,.25,black)
            O(0,1.17,0,.27,.25,.26,cream); O(0,1.14,.19,.19,.17,.08,black)
        elif name=='gramophone':
            B(0,.15,0,.55,.3,.44,wood); R((0,.23,-.1),(0,.58,-.12),.04,gold)
            R((0,.53,-.12),(0,.78,.08),.04,gold,10,.19)
            front(0,.77,.1,.19,gold)
        else:
            B(0,.26,0,.68,.5,.4,wood if name=='radio' else black)
            if name=='turntable': disc(0,.53,0,.24,black); B(.23,.55,0,.025,.025,.34,steel)
            elif name=='projector':
                for x in [-.2,.2]:
                    front(x,.56,0,.18,steel); front(x,.56,.02,.055,dark)
                R((0,.25,.2),(0,.25,.38),.11,steel)
            elif name=='television':
                B(-.08,.27,.21,.47,.36,.04,glass)
                for y in [.17,.3,.4]: front(.25,y,.23,.032,gold)
            else:
                B(-.12,.28,.21,.38,.31,.035,cream)
                for i in range(6): B(-.27+i*.06,.27,.24,.016,.25,.02,wood)
                for y in [.2,.36]: front(.23,y,.24,.048,gold)
    elif name=='reels':
        for x in [-.15,.15]:
            front(x,.26,0,.24,steel)
            front(x,.26,.025,.048,dark)
            for i in range(5):
                a=tau*i/5
                front(x+.14*cos(a),.26+.14*sin(a),.025,.052,black)
    elif name in ['books','newspapers','records','letters','labels','bags','crates','tools','salumi']:
        if name in ['books','records']:
            for i in range(7):
                B((i-3)*.1,.25,0,.085,.49-(i%3)*.035,.28,colors[i%6])
                B((i-3)*.1,.34,.145,.07,.025,.01,gold)
        elif name in ['newspapers','letters','labels']:
            for i in range(4): B(0,.025+i*.027,0,.62,.025,.39,paper)
            for i in range(5): B(-.06,.133,-.13+i*.057,.4,.006,.012,dark)
        elif name=='bags':
            for x in [-.12,.12]:
                B(x,.21,0,.22,.42,.26,0xc79962)
                m.tube([(x-.065,.4,0),(x-.065,.48,0),(x+.065,.48,0),(x+.065,.4,0)],.013,wood)
        elif name=='crates':
            for j in range(2):
                for i in range(3):
                    B(0,.06+j*.24+i*.065,.24,.76,.044,.035,wood)
                    B(0,.06+j*.24+i*.065,-.24,.76,.044,.035,wood)
                for x in [-.35,.35]: B(x,.14+j*.24,0,.055,.24,.5,wood)
        elif name=='salumi':
            B(0,.95,0,.92,.07,.1,wood)
            for i in range(4):
                x=(i-1.5)*.22
                R((x,.9,0),(x,.76,0),.012,cream)
                O(x,.45,0,.095,.34,.095,[red,wood][i%2])
        else:
            B(0,.4,-.07,.92,.81,.08,wood)
            for i in range(5):
                x=(i-2)*.17
                B(x,.37,0,.045,.53,.06,steel)
                front(x,.65,0,.075,steel)
    elif name in ['rug','doily','awning','fan','globe','slate','chalk']:
        if name=='rug':
            B(0,.018,0,1.75,.035,1.22,red)
            for x in [-.78,.78]: B(x,.04,0,.045,.01,1.18,gold)
            for i in range(7): B((i-3)*.2,.04,0,.09,.01,.09,cream,.78)
        elif name=='doily':
            disc(0,.018,0,.26,cream)
            for i in range(16): disc(.22*cos(i*tau/16),.026,.22*sin(i*tau/16),.035,paper)
        elif name=='awning':
            for i in range(10): B((i-4.5)*.18,.2,0,.18,.08,.78,[red,cream][i%2])
            for i in range(10): B((i-4.5)*.18,.1,.37,.18,.2,.05,[red,cream][i%2])
        elif name=='fan':
            R((0,.1,0),(0,.38,0),.047,steel); disc(0,.09,0,.14,gold)
            for i in range(4):
                a=i*pi/2
                # Four blades rotated around the vertical spindle.
                rows=[]
                for y in [.075,.105]:
                    rows.append([(u*cos(a)-v*sin(a),y,u*sin(a)+v*cos(a))
                                 for u,v in [(.08,-.06),(.62,-.09),(.67,.07),(.12,.06)]])
                m.rings(rows,wood,False)
        elif name=='globe':
            disc(0,.035,0,.19,wood); R((0,.05,0),(0,.25,0),.035,gold)
            O(0,.43,0,.22,.22,.22,blue,16,8)
            for i in range(5): O(.15*cos(i*2),.43+.13*sin(i*2),.13,.05,.07,.025,green)
        else: B(0,.06,0,.31,.12,.21,cream)
    else:
        raise ValueError(name)
    return m

for name,(w,d,h,_) in data['props'].items():
    m=design(name)
    obj=m.finish(name)
    # Normalize each recipe to its declared bounding box in game coordinates.
    coords=[v.co.copy() for v in obj.data.vertices]
    lo=[min(v[i] for v in coords) for i in range(3)]
    hi=[max(v[i] for v in coords) for i in range(3)]
    for v in obj.data.vertices:
        v.co.x=(v.co.x-(lo[0]+hi[0])/2)*w/(hi[0]-lo[0])
        v.co.y=(v.co.y-(lo[1]+hi[1])/2)*d/(hi[1]-lo[1])
        v.co.z=(v.co.z-lo[2])*h/(hi[2]-lo[2])
    obj.data.update()
bpy.ops.export_scene.gltf(filepath=str(ROOT/'public/models/interiors.glb'), export_format='GLB',
    export_yup=True, export_materials='NONE', export_vertex_color='ACTIVE',
    export_active_vertex_color_when_no_material=True, export_texcoords=False, export_normals=True)
