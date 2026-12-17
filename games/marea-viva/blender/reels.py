"""Render transparent 4 by 2 symbol sheets. Order follows catalog.mjs."""
import os, sys, math
sys.path.insert(0, os.path.dirname(__file__))
from render_assets import bpy, mat, ball, camera, lights, save, reset, ASSETS
from math import sin, cos, pi

gold, ivory, ink, red, jade, blue, violet, amber, pink = (
    'ffb32f', 'fff4d9', '19172c', 'eb263f', '18c587', '27caff', '9453ff', 'ff641a', 'ff589b')
sides = (-1, 1)

def material(c):
    return mat(c, .23, .12, .48 if c == gold else .09)

def orb(c,x=0,z=0,w=.7,h=None,d=0,a=0):
    return ball((X+x,-d,Z+z),(w,min(w,h or w)*.44,h or w),material(c),(0,a,0))

def relief(c,pts,d=0,b=.045):
    curve = bpy.data.curves.new('relief','CURVE')
    curve.dimensions='2D'; curve.fill_mode='BOTH'
    curve.extrude=.07
    curve.bevel_depth=b
    curve.bevel_resolution=4
    path=curve.splines.new('POLY')
    path.points.add(len(pts)-1)
    for p,(x,z) in zip(path.points,pts):
        p.co=(x,z,0,1)
    path.use_cyclic_u=True
    obj=bpy.data.objects.new('relief',curve)
    bpy.context.collection.objects.link(obj)
    obj.location=(X,-d,Z)
    obj.rotation_euler.x=pi/2
    curve.materials.append(material(c))

def star(c,n=5,r=.88,d=0,k=.51,x=0,z=0):
    relief(c,[(x+sin(i*pi/n)*r*(k if i%2 else 1),z+cos(i*pi/n)*r*(k if i%2 else 1)) for i in range(2*n)],d,min(.04,r*.105))

def ring(c,r=.71,t=.1,d=0,x=0,z=0):
    bpy.ops.mesh.primitive_torus_add(major_radius=r,minor_radius=t,location=(X+x,-d,Z+z),rotation=(pi/2,0,0))
    o=bpy.context.object
    o.data.materials.append(material(c))
    for f in o.data.polygons: f.use_smooth=True

def gem(c,n=6):
    star(gold,n,.83,0,.91)
    star(c,n,.73,.16,.91)
    star(ivory,4,.19,.32,.28,-.24,.29)
    orb(c,0,0,.42,.49,.25)

def face(c,kind):
    for s in sides:
        if kind in ('bat','dragon','wolf','vampire'):
            relief(c,[(s*.28,.36),(s*.81,.82),(s*.63,-.12)])
        if kind=='trike':
            for j in range(3): orb(red,s*j*.29,.49-j*.12,.34,.39,-.2)
        if kind in ('trike','dragon'):
            relief(ivory,[(s*.27,.26),(s*.58,.81),(s*.55,.18)],.22)
    orb(c,0,.02,.69,.66)
    if kind=='vampire':
        relief(ink,[(-.65,.18),(-.59,.66),(0,.81),(.59,.66),(.65,.18),(.37,.45),(0,.18),(-.37,.45)],.31)
    for s in sides:
        orb(ivory,s*.28,.04,.18,.2,.33)
        orb(red if kind=='vampire' else ink,s*.26,.02,.105,.14,.42)
        orb(ivory,s*.26-.035,.09,.04,None,.49)
        orb(ink,s*.29,.23,.22,.055,.47,-s*.32)
    orb(ink,0,-.34,.42,.19,.31)
    for s in sides:
        relief(ivory,[(s*.17,-.23),(s*.32,-.23),(s*.24,-.51)],.45,.015)
    if kind in ('dragon','trex','trike','wolf'):
        orb(c,0,-.2,.51,.21,.45)
        for s in sides: orb(ink,s*.17,-.18,.055,.08,.56)

def model(name,c):
    if name in ('vampire','wolf','dragon','trex','trike','bat'): face(c,name)
    elif name=='egg':
        orb(c,0,0,.61,.84)
        for x,z,w in [(-.3,.28,.13),(.23,.48,.12),(.04,-.05,.17),(-.24,-.43,.09),(.31,-.38,.13)]:
            orb(gold,x,z,w,w,.25)
    elif name=='moon':
        orb(c,0,0,.81)
        for x,z,w in [(-.33,.36,.15),(.28,.11,.21),(-.22,-.31,.1),(.29,-.39,.075)]:
            orb('a21432',x,z,w,w,.32)
        ring(gold,.84,.026)
    elif name=='rose':
        for i in range(9):
            a=i*2.4
            r=.53-i*.055
            orb(c,sin(a)*r,cos(a)*r,.4-i*.021,.26,.09*i,a)
    elif name in ('cloak','crypt'):
        relief(c,[(-.78,-.67),(-.35,.61),(0,.81),(.35,.61),(.78,-.67)])
        if name=='crypt':
            relief(ink,[(-.28,-.68),(-.28,.05),(0,.25),(.28,.05),(.28,-.68)],.19)
        else:
            relief(ink,[(-.65,.63),(0,.24),(.65,.63),(0,-.33)],.22)
            orb(gold,0,0,.13,None,.37)
    elif name=='fern':
        for s in sides:
            for j in range(4): orb(c,s*(.32-.04*j),-.48+.31*j,.42-.05*j,.14,.07*j,-s*.52)
        orb(gold,0,0,.045,.8,.36)
    elif name=='fossil':
        for i in range(20):
            a=i*.43
            r=.65-i*.03
            orb(c,sin(a)*r,cos(a)*r,.21-i*.007,.23-i*.008,.028*i,a)
    elif name=='gem': gem(c)
    else: extra(name,c)

sheets={
'blood-moon':[('moon',red),('vampire','d5bcf2'),('bat',violet),('wolf','738bb6'),('cloak',red),('rose',pink),('crypt','9885be')],
'jurassic-gold':[('egg',jade),('dragon',blue),('trex',amber),('trike',jade),('gem',amber),('fossil',ivory),('fern','7dd438')],
}

def extra(name,c):
    if name=='crown':
        relief(c,[(-.65,-.48),(-.82,.5),(-.4,.13),(0,.7),(.4,.13),(.82,.5),(.65,-.48)])
        for i in range(-1,2): orb(red if not i else blue,i*.44,-.16,.124,.17,.19)
    elif name=='pine':
        for i in range(3):
            w=.79-i*.15
            z=i*.37-.65
            relief(c,[(-w,z),(0,z+.77),(w,z)],i*.18)
        star(gold,5,.17,.5,.5,0,.78)
    elif name=='snow':
        for i in range(6):
            a=i*pi/3
            orb(c,.43*sin(a),.43*cos(a),.069,.49,0,a)
            for s in sides: orb(c,.57*sin(a)+s*.1*cos(a),.57*cos(a)-s*.1*sin(a),.05,.23,0,a+s*.72)
        orb(ivory,0,0,.2)
    elif name=='bolt':
        relief(c,[(.42,.84),(-.19,.84),(-.64,-.13),(-.12,-.13),(-.34,-.87),(.66,.22),(.08,.22)])
    elif name=='car':
        orb(c,0,.17,.58,.47)
        orb(ink,0,.22,.5,.32,.21)
        orb(c,0,-.2,.88,.36,.33)
        for s in sides:
            orb(ink,.61*s,-.41,.2,.29)
            orb(ivory,.55*s,-.14,.2,.075,.51,-s*.28)
        orb(ink,0,-.36,.34,.1,.51)
    elif name=='cup':
        for s in sides: ring(c,.26,.067,0,s*.49,.3)
        orb(c,0,.33,.54,.52,.2)
        orb(c,0,-.35,.105,.43)
        orb(c,0,-.7,.48,.12)
        star(red,5,.26,.49,.5,0,.36)
    elif name=='flag':
        orb(gold,-.75,0,.05,.87)
        for i in range(4):
            for j in range(3):
                x,z=-.68+i*.37,.7-j*.32+.08*cos(i*2)
                relief(ivory if (i+j)%2 else ink,[(x,z),(x+.36,z),(x+.36,z-.32),(x,z-.32)],0,.012)
    elif name=='wheel':
        ring(ink,.59,.27)
        ring(c,.45,.07,.19)
        star(c,5,.46,.18,.27)
        orb(gold,0,0,.14,None,.31)
    elif name=='road':
        relief(c,[(-.79,-.72),(-.23,.77),(.23,.77),(.79,-.72)])
        for i in range(3): orb(ivory,0,i*.49-.49,.04,.16,.17)
    elif name=='book':
        for s in sides:
            relief(c,[(0,-.67),(s*.8,-.52),(s*.8,.64),(0,.47)])
            for j in range(4): orb(ivory,s*.4,j*.22-.31,.29,.035,.18,-s*.2)
        orb(gold,0,0,.055,.68,.22)
    elif name=='potion':
        orb(c,0,-.21,.61,.59)
        orb(ivory,0,.39,.2,.36)
        orb(gold,0,.64,.31,.11,.14)
        star(ivory,4,.27,.33,.37,0,-.24)
    elif name=='drop':
        relief(c,[(-.5,-.05),(0,.84),(.5,-.05)])
        orb(c,0,-.26,.55,.55)
        orb(ivory,-.22,-.13,.07,.16,.25,.4)
    elif name=='air':
        for i in range(3): orb(c,(i%2)*.24-.12,.41*i-.42,.71,.13,.12*i,-.19)
    elif name=='pizza':
        orb(gold,0,0,.86)
        orb(c,0,0,.76,None,.18)
        for i in range(6):
            a=i*pi/3
            orb(red,.5*sin(a),.5*cos(a),.14,None,.47)
        orb(jade,0,0,.12,.23,.55,.6)
    elif name=='chef':
        relief(ivory,[(-.44,-.7),(-.6,.24),(.6,.24),(.44,-.7)])
        for i in range(-1,2): orb(ivory,.43*i,.44-.18*abs(i),.39)
        orb(c,0,-.48,.5,.085,.19)
    elif name=='tomato':
        orb(c,0,-.09,.77,.68)
        star(jade,5,.39,.31,.37,0,.38)
    elif name=='cheese':
        relief(c,[(-.73,-.6),(-.73,.19),(.69,.66),(.69,-.6)])
        for x,z in [(-.39,-.15),(.38,.23),(.22,-.32)]: orb(amber,x,z,.14,None,.13)
    elif name=='leaf':
        for s in sides: orb(c,s*.32,.06,.33,.74,0,s*.58)
        orb('ade555',0,-.39,.07,.45,.17)
    elif name=='mushroom':
        orb(ivory,0,-.28,.32,.55)
        orb(c,0,.29,.82,.5,.21)
        for i in range(-1,2): orb(ivory,i*.43,.5-.21*abs(i),.096,None,.43)
    elif name=='olive':
        ring(c,.51,.28)
        orb(jade,.45,.57,.17,.42,.26,.95)
    elif name=='dough':
        orb(c,0,-.05,.81,.56)
        for i in range(-1,2): orb(gold,i*.34,.06,.05,.24,.25,.42)
    elif name=='star': star(c)
    else: classic(name,c)

sheets.update({
'frozen-kingdom':[('gem',blue),('snow',ivory),('crown',gold),('wolf',ivory),('gem','335aff'),('snow',blue),('pine',jade)],
'turbo-jackpot':[('bolt',amber),('helmet',gold),('car',red),('cup',gold),('flag',ivory),('wheel',blue),('nut','aabace'),('road','586078')],
'arcane-academy':[('book',violet),('potion',pink),('flame',amber),('drop',blue),('gem',jade),('air',ivory),('moon',violet),('gem',pink)],
'pizza-mania':[('pizza','ffe278'),('chef',red),('dough','ffdfac'),('tomato',red),('cheese',gold),('leaf','79cb24'),('mushroom','ba6b42'),('olive','352141')],
})

def classic(name,c):
    if name=='scarab':
        for s in sides:
            for i in range(3): orb(gold,s*(.57-i*.06),.32-i*.28,.39-i*.045,.13,0,-s*.43)
        orb(gold,0,.53,.27)
        orb(c,0,-.08,.41,.61,.14)
        orb(gold,0,-.13,.034,.53,.34)
    elif name=='eye':
        relief(gold,[(-.86,0),(0,.55),(.86,0),(0,-.55)])
        orb(ivory,0,0,.65,.36,.15)
        orb(c,0,0,.32,None,.32)
        orb(ink,0,0,.19,None,.45)
        orb(ivory,-.07,.08,.063,None,.55)
    elif name=='cobra':
        orb(gold,0,.22,.59,.56)
        orb(c,0,-.14,.28,.69,.19)
        orb(c,0,.29,.45,.32,.32)
        for s in sides: orb(red,s*.2,.33,.07,None,.49)
    elif name in ('sun','coin','compass'):
        if name=='sun': star(c,12,.87,0,.63)
        orb(c,0,0,.69)
        ring(gold,.67,.085,.14)
        star(ivory if name!='compass' else red,4 if name=='compass' else 5,.48,.37,.31)
    elif name in ('chip','map','train','chest'):
        relief(gold,[(-.78,-.56),(-.78,.56),(.78,.56),(.78,-.56)])
        relief(c,[(-.7,-.49),(-.7,.49),(.7,.49),(.7,-.49)],.16)
        if name=='train':
            for s in sides:
                orb(ink,s*.43,-.54,.23,None,.23)
                orb(blue,s*.33,.13,.23,.26,.33)
        elif name=='chest':
            orb(gold,0,.08,.8,.07,.29)
            orb(gold,0,0,.18,.23,.35)
            orb(ink,0,0,.07,None,.46)
        elif name=='map':
            for s in sides: orb(red,0,0,.06,.47,.32,s*.79)
        else: star(ivory,4,.39,.33)
    elif name=='claw':
        for i in range(-1,2): orb(c,i*.44,0,.106,.76,.1,.32)
    elif name=='planet':
        orb(c)
        orb(gold,0,0,.95,.092,.35,-.3)
    elif name=='hole':
        orb(ink)
        ring(c,.7,.095)
        orb(ivory,0,0,.96,.045,.36,.24)
    elif name=='comet':
        relief(gold,[(-.6,.06),(.79,.81),(.13,-.56)])
        orb(c,-.31,-.27,.49,None,.18)
    elif name=='bomb':
        orb(ink,0,-.12,.66)
        star(gold,7,.28,.2,.4,.42,.59)
        orb(ivory,-.23,.12,.1,.18,.3,.6)
    elif name=='lolly':
        orb(ivory,0,-.44,.07,.45)
        orb(c,0,.24,.63)
        for r in (.19,.42): ring(ivory,r,.052,.23,0,.24)
    elif name=='hat':
        orb(c,0,.1,.56,.58)
        orb(red,0,-.14,.58,.13,.23)
        orb(c,0,-.33,.91,.19,.28)
    elif name=='boot':
        relief(c,[(-.62,.73),(.11,.73),(.09,-.15),(.72,-.39),(.72,-.62),(-.62,-.62)])
        star(gold,5,.23,.19,.49,-.25,.25)
    elif name=='dynamite':
        for i in range(-1,2): orb(c,.35*i,0,.2,.73)
        for s in sides: orb(ink,0,.35*s,.61,.075,.15)
    elif name=='anchor':
        ring(c,.21,.067,0,0,.58)
        orb(c,0,-.13,.09,.63)
        orb(c,0,.16,.53,.07)
        for s in sides: orb(c,.37*s,-.5,.51,.11,0,-s*.62)
    elif name=='kraken':
        for i in range(-2,3): orb(c,i*.29,-.4,.13,.45,0,-i*.25)
        orb(c,0,.24,.62,.56)
        for s in sides: orb(ivory,s*.25,.15,.13,.16,.29)
    elif name=='pearl': orb(c)
    elif name=='shell':
        for i in range(-3,4): orb(c,.19*i,0,.21,.72,.07*(3-abs(i)),i*.26)
    elif name=='donut':
        ring(gold,.57,.29)
        ring(c,.57,.25,.13)
        for i in range(12):
            a=i*pi/6
            orb([ivory,blue,gold][i%3],.57*sin(a),.57*cos(a),.036,.094,.38,a+.6)
    elif name=='jelly':
        relief(c,[(-.74,-.5),(-.49,.38),(0,.55),(.49,.38),(.74,-.5)])
        orb(c,0,-.46,.83,.21,.08)
        for i in range(-1,2): orb(c,i*.35,0,.17,.46,.14,i*.21)
        orb(red,0,.59,.19)
    elif name=='helmet':
        orb(c,0,.03,.77,.79)
        orb(ink,0,-.04,.71,.35,.29)
        orb(blue,-.21,.06,.36,.065,.46,-.12)
        for i in range(-1,2): orb(ink,i*.14,-.56,.035,.1,.29)
    elif name=='nut':
        star(c,6,.83,0,.87)
        ring(ivory,.42,.075,.15)
        orb(ink,0,0,.37,None,.17)
    elif name=='urn':
        orb(c,0,-.15,.54,.6)
        orb(c,0,.42,.29,.36)
        for z,w in [(.69,.46),(-.74,.4),(-.06,.55)]: orb(gold,0,z,w,.09,.22)
    elif name=='flame':
        relief(c,[(-.56,-.44),(-.48,.3),(-.28,.05),(.06,.9),(.56,-.18),(.33,-.65),(0,-.79)])
        orb(gold,0,-.32,.27,.39,.2)
    elif name=='salami':
        orb(red,0,0,.76)
        ring(ivory,.74,.05)
        for i in range(7): orb(pink,.47*sin(i*2.4),.47*cos(i*2.4),.09,None,.29)
    elif name=='revolver':
        relief('945838',[(-.68,.22),(-.31,.22),(-.46,-.69),(-.86,-.69)])
        ring(gold,.24,.055,0,-.07,-.04)
        relief(c,[(-.69,.13),(.83,.13),(.83,.48),(-.69,.48)],.17)
        orb(ink,-.22,.27,.34,.28,.31)
        orb(gold,-.22,.27,.15,None,.46)
    else: raise ValueError(name)

sheets.update({
'oro-di-ra':[('scarab',jade),('eye',blue),('cobra',jade),('sun',amber),('urn',blue),('gem','335aff'),('star',gold)],
'neon-rush':[('bolt',pink),('star',blue),('chip',violet),('helmet',pink),('star',gold),('gem',jade),('pearl',blue)],
'dragon-peak':[('egg',red),('dragon',amber),('crown',gold),('claw',ivory),('gem',red),('coin',gold),('flame','72668a')],
'candy-blast':[('star',pink),('bomb',ink),('lolly',red),('jelly',jade),('donut',pink),('gem',violet),('drop',blue)],
'wild-west':[('coin',gold),('revolver',ivory),('train',red),('hat','b65e29'),('boot','b96b48'),('dynamite',red),('star',gold)],
'cosmic-collapse':[('hole',amber),('star',violet),('planet',blue),('comet',red),('moon','acbdff'),('star',gold),('snow',pink)],
'krakens-treasure':[('map',ivory),('kraken',violet),('chest','a64823'),('compass',blue),('pearl',ivory),('anchor','b5d8ff'),('shell',pink)],
})

def render(key,items):
    global X,Z
    sc=reset(1024,512,True)
    sc.render.engine='CYCLES'
    sc.cycles.samples=6
    sc.cycles.use_denoising=True
    sc.render.resolution_percentage=100
    camera(sc,8)
    lights()
    for i,(name,c) in enumerate(items):
        X,Z=2*(i%4)-3,1-2*(i//4)
        previous = set(sc.objects)
        model(name,c)
        for obj in set(sc.objects) - previous:
            obj.location.x = X + (obj.location.x-X)*.89
            obj.location.z = Z + (obj.location.z-Z)*.89
            obj.location.y *= .89
            obj.scale *= .89
    save(sc,os.path.join(ASSETS,key+'.webp'),quality=94)

if __name__=='__main__':
    for key in (sys.argv[sys.argv.index('--')+1:] if '--' in sys.argv else sheets):
        render(key,sheets[key])
