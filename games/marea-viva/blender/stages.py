"""Small panoramic sets for the arcade marquees."""
import os, sys, random
sys.path.insert(0, os.path.dirname(__file__))
import reels as r
from render_assets import bpy, mat, camera, lights, save, reset, ASSETS, linear, ball

sets = {
    'oro-di-ra': ('532855','ffbd50','pyramid',0),
    'neon-rush': ('24164b','ff46bf','city',3),
    'dragon-peak': ('4e142c','ff6328','peak',1),
    'candy-blast': ('64439d','ff9fd9','candy',2),
    'wild-west': ('6d3735','ffad4c','mesa',3),
    'cosmic-collapse': ('140f38','9f85ff','space',2),
    'krakens-treasure': ('063548','51d5be','sea',1),
    'blood-moon': ('320f2a','ee3354','castle',1),
    'jurassic-gold': ('145144','ffcd64','forest',2),
    'frozen-kingdom': ('184073','b6faff','ice',0),
    'turbo-jackpot': ('2d2448','ff712d','race',2),
    'arcane-academy': ('27144e','b991ff','tower',0),
    'pizza-mania': ('771f23','ffb544','town',0),
}

def shape(x,z,w,h,color,depth=0,top=1):
    bpy.ops.mesh.primitive_cone_add(vertices=6,radius1=w,radius2=w*top,depth=h,location=(x,depth,z))
    bpy.context.object.data.materials.append(mat(color,.6,.18))

def render(key,sky,light,theme,hero):
    rng=random.Random(key)
    sc=reset(880,264,False)
    sc.render.engine='CYCLES'
    sc.cycles.samples=4
    sc.cycles.use_denoising=True
    sc.render.resolution_percentage=100
    camera(sc,10)
    lights()
    bg=sc.world.node_tree.nodes['Background']
    bg.inputs['Color'].default_value=linear(sky)
    bg.inputs['Strength'].default_value=1
    ball((2.3,4,.34),(.88,.1,.88),mat(light,.5,.95))
    for _ in range(38):
        ball((rng.uniform(-5,5),4,rng.uniform(-.6,1.5)),rng.uniform(.009,.028),mat(light,.3,1.6))
    for j in range(2):
        for i in range(16):
            x=-5+i*.68+rng.uniform(-.17,.17)
            h=rng.uniform(.7,2.4)-j*.57
            y=2.7-j*1.6
            c=sky if j==0 else '101932'
            if theme in ('city','town','castle','tower','race'):
                shape(x,-1.5+h/2,.37,h,c,y)
                if theme in ('castle','tower','town'):
                    shape(x,h-1.22,.46,.64,light if theme=='town' else c,y,0)
                for k in range(int(h*3)):
                    if rng.random()<.54: shape(x,-1.36+k*.32,.055,.14,light,y-.4)
            elif theme in ('forest','candy','sea'):
                ball((x,y,h-2.28),(.78,.48,.7),mat(c))
                if theme=='forest': shape(x,h-1.62,.35,.98,c,y,0)
                if theme=='candy' and i%3==0:
                    r.X,r.Z=x,h-1.66
                    r.model('lolly',r.pink if i%2 else r.blue)
            elif theme=='space':
                if i%4==0: ball((x,y,h-1.75),rng.uniform(.12,.47),mat(c))
            else:
                shape(x,-1.5+h/2,.92 if theme!='ice' else .45,h,c,y,.7 if theme=='mesa' else 0)
                if theme in ('ice','peak'): shape(x,h-1.72,.23,.5,light,y,0)
    if theme=='race':
        for i in range(30):
            for j in range(2): shape(i*.36-5,-1.26+j*.26,.22,.26,'ffffff' if (i+j)%2 else '101020',0)
    r.X,r.Z=2.25,-.16
    before=set(sc.objects)
    r.model(*r.sheets[key][hero])
    for ob in set(sc.objects)-before:
        ob.location.y-=2
    save(sc,os.path.join(ASSETS,key+'-stage.webp'),quality=87)

for key,args in sets.items():
    render(key,*args)
