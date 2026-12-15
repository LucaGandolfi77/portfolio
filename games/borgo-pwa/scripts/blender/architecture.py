"""Small Fidenza details. +Z faces the street, +Y is up."""
def build(Clay, geranium):
    copper, oxide, iron = 0x91563b, 0x537066, 0x353c3e
    ivory, clay = 0xffefd0, 0xb95432
    m = Clay()
    m.rod((0,.02,.09),(0,.96,.09),.055,copper,8)
    for y in (.06,.55,.93):
        m.box(0,y,.07,.15,.008,.15,oxide)
    m.rod((0,.96,.09),(0,1,.43),.055,copper,8)
    m.finish('pluviale')
    m = Clay()
    m.rod((-.5,0,0),(.5,0,0),.087,oxide,8)
    m.finish('gronda')

    m = Clay()
    m.box(0,.42,0,.54,.91,.46,0xd39872)
    for i in range(5):
        m.box(.12*(-1)**i,.1+i*.16,.23,.22,.11,.015,clay)
    for side in (-1,1):
        m.box(side*.22,.98,0,.09,.26,.44,0x854431)
    m.box(0,.86,0,.64,.08,.56,iron)
    m.box(0,1.12,0,.76,.085,.67,clay)
    for i in range(5):
        x = (i-2)*.145
        m.rod((x,1.16,-.35),(x,1.16,.35),.078,[0xbb6039,0xd68651,0xa84c31][i%3],7,.061)
    m.finish('comignolo')
    m = Clay()
    m.rod((0,-.04,0),(0,2.25,0),.026,iron)
    m.rod((-.72,2,0),(.72,2,0),.022,iron)
    for i in range(6):
        x, d = -.65+i*.26, .48-i*.053
        m.rod((x,2,-d),(x,2,d),.014,0x909696,5)
    m.finish('antenna')

    m = Clay()
    m.box(0,1.05,.07,.4,.36,.15,0x87372c)
    m.box(0,1.16,.15,.31,.033,.02,iron)
    m.box(0,1.07,.15,.16,.056,.02,ivory)
    m.box(0,1.5,.04,.155,.31,.09,0xb4965f)
    for i in range(4):
        m.box(0,1.61-i*.018,.09,.11,.009,.01,iron)
        m.box(-.02,1.49-i*.035,.09,.075,.022,.01,ivory)
        m.box(.04,1.49-i*.035,.09,.022,.022,.01,iron)
    m.box(0,2.11,.03,.35,.245,.06,0x223d5a)
    m.box(0,2.11,.065,.316,.207,.015,ivory)
    m.finish('posta')

    m = Clay()
    for i,(x,y,w) in enumerate([(0,.17,.81),(-.11,.29,.4),(.31,.09,.45),(-.29,.41,.13),(.44,.27,.11)]):
        m.box(x,y,.012,w,.136,.013,0xb29b80)
        if i<3:
            m.box(x+.04,y,.021,w*.64,.1,.01,[0x9d5642,0xb26b4b,0x925941][i])
    m.finish('intonaco')

    def pot(m,x,y,z):
        m.lathe(x,z,[(y,.108,.108),(y+.21,.16,.16),(y+.25,.174,.174)],clay,8)
        geranium(m,x,y+.24,z,0)
        geranium(m,x,y+.24,z,1)
    m = Clay()
    m.box(0,0,.43,2.16,.12,.94,0xdfc9a7)
    for x in (-1,1):
        m.box(x,.83,.44,.038,.045,.85,iron)
    for i in range(13):
        m.box((i-6)/6,.43,.84,.022,.82,.025,iron)
    m.box(0,.83,.84,2.05,.045,.05,iron)
    for x in (-.94,.39):
        m.rod((x,.06,.65),(x,1.16,.65),.018,iron)
    m.box(-.27,1.14,.65,1.36,.018,.02,iron)
    for i,c in enumerate([0xf1dfbc,0x668eb4,0xb64d40]):
        x = -.72+.44*i
        m.box(x,.89,.65,.37,.54,.05,c)
        m.box(x,.69,.65,.37,.035,.056,ivory)
        m.box(x,1.16,.65,.034,.084,.07,0xbe8747)
    pot(m,.76,.06,.56)
    m.finish('bucato')
    m = Clay()
    m.box(0,.12,.24,1.44,.24,.46,0x945336)
    m.box(0,.245,.24,1.47,.05,.49,0xc17a51)
    for i in range(5):
        geranium(m,(i-2)*.26,.27,.24,i)
    m.finish('aiuola')

    m = Clay()
    m.box(0,0,0,1.23,.004,1.79,0x555350)
    m.lathe(0,0,[(.002,.39,.39),(.011,.38,.38)],iron,16)
    m.lathe(0,0,[(.012,.32,.32),(.016,.32,.32)],0x65615b,16)
    for i in range(-2,3):
        m.box(i*.106,.018,0,.046,.006,.56-.055*i*i,iron)
    for side in (-1,1):
        m.tube([(.22*side,.006,.28),(.35*side,.006,.51),(.28*side,.006,.61),(.54*side,.006,.86)],.009,iron,4)
    m.finish('rattoppo')

    # Tapered overlapping ridge tiles, in two-metre sections.
    m = Clay()
    for i,c in enumerate([0xad5030,0xbe663d,0xc6734b,0x9f4b2e,0xb85a35,0xc36d41]):
        x = i/3-1
        m.rod((x,0,0),(x+.36,.009*(i%3),0),.122,c,7,.097)
    m.finish('coppi')
