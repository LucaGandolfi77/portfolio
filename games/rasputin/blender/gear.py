"""Things held in a hand. Drawn round the fist at the origin: the barrel runs up +Z, the underside faces -Y."""
from folk import *
X = 'x'
def olga(p):
    v, f = tube([(0, .010, .02), (0, .002, -.05), (0, -.035, -.125), (0, -.040, -.14)], [.020, .021, .026, .018], 8, .75); p.add(v, f, 'wood', WOOD, X)
    v, f = box((0, .034, .055), (.034, .060, .12), bevel=.008); p.add(v, f, 'brassd', BRASS, X); v, f = tube([(0, .040, .055), (0, .040, .065), (0, .040, .135), (0, .040, .145)], [.026, .034, .034, .026], 12); p.add(v, f, 'copper', COPPER, X)
    v, f = tube([(0, .052, .12), (0, .052, .33), (0, .052, .335), (0, .052, .375)], [.015, .014, .022, .022], 10); p.add(v, f, 'gun', STEEL, X); v, f = tube([(0, .022, .13), (0, .022, .29)], .008, 8); p.add(v, f, 'brass', BRASS, X)
    for z in (.19, .26): v, f = box((0, .038, z), (.022, .050, .012), bevel=.003); p.add(v, f, 'brass', BRASS, X)
    v, f = tube([(0, .052, .374), (0, .052, .379)], .013, 8); p.add(v, f, 'amber', HEAT, X); v, f = tube([(0, -.002, .02), (0, -.034, .045), (0, -.020, .085), (0, .006, .095)], .0045, 6); p.add(v, f, 'brass', BRASS, X); disc(p, (.020, .045, .035), (1, 0, 0), .018, .008, 'cream', GLOW, X, 12)
def samovar(p):
    v, f = tube([(0, .0, -.02), (0, -.03, -.13)], [.020, .024], 8); p.add(v, f, 'wood', WOOD, X); prof = [(.03, .025), (.045, .055), (.10, .082), (.19, .088), (.26, .066), (.30, .050), (.32, .056)]; v, f = loft([ring((0, .05, z), r, r, 18) for z, r in prof]); p.add(v, f, 'brass', BRASS, X)
    for z, r in ((.055, .062), (.285, .056)): band(p, z, r, r, .012, 'copper', COPPER, X, .05, 18, .005)
    v, f = loft([ring((0, .05, z), r, r, 16) for z, r in ((.32, .040), (.36, .046), (.44, .085), (.445, .078), (.37, .034))], True, False, True); p.add(v, f, 'copper', COPPER, X); v, f = tube([(0, .05, .372), (0, .05, .378)], .034, 12); p.add(v, f, 'amber', HEAT, X)
    for sd in (1, -1): v, f = tube([(sd * .080, .05, .11), (sd * .122, .05, .13), (sd * .122, .05, .20), (sd * .082, .05, .21)], .009, 6); p.add(v, f, 'wood', WOOD, X)
    v, f = tube([(0, .125, .16), (0, .155, .17), (0, .160, .20)], .010, 8); p.add(v, f, 'brassd', BRASS, X); v, f = box((0, .165, .18), (.045, .008, .012), bevel=.003); p.add(v, f, 'copper', COPPER, X); v, f = tube([(0, -.045, .10), (0, -.060, .16), (0, -.045, .22)], .012, 8); p.add(v, f, 'wood', WOOD, X)
def balalaika(p):
    pts = [(-.012, .02), (.012, .02), (.115, -.14), (-.115, -.14)]; v, f = plate([(a, b + .05) for a, b in pts], .058, .012, 'y'); p.add([q + V((0, .045, 0)) for q in v], f, 'wood', WOOD, X); v, f = tube([(0, .077, -.02), (0, .081, -.02)], .026, 14); p.add(v, f, 'amber', HEAT, X)
    v, f = box((0, .050, .19), (.030, .030, .30), bevel=.006); p.add(v, f, 'wood', WOOD, X); v, f = tube([(0, .078, .05), (0, .078, .40)], .010, 8); p.add(v, f, 'gun', STEEL, X); v, f = tube([(0, .078, .36), (0, .078, .43)], .017, 10); p.add(v, f, 'brass', BRASS, X)
    for i in (-1, 0, 1): v, f = tube([(i * .009, .080, -.085), (i * .005, .072, .33)], .0016, 4); p.add(v, f, 'steel', STEEL, X); v, f = tube([(.018, .05, .27 + i * .025), (.045, .05, .27 + i * .025)], .006, 6); p.add(v, f, 'brass', BRASS, X)
    band(p, -.088, .118, .036, .012, 'brass', BRASS, X, .045, 18, .003); disc(p, (0, .0, .06), (0, -1, 0), .050, .028, 'copper', COPPER, X, 14)
def obelisco(p):
    v, f = tube([(0, .01, .01), (0, -.03, -.12)], [.020, .024], 8); p.add(v, f, 'wood', WOOD, X); v, f = box((0, .045, -.02), (.055, .080, .26), bevel=.012); p.add(v, f, 'wood', WOOD, X); v, f = tube([(0, .055, .10), (0, .055, .64), (0, .055, .70), (0, .055, .80)], [.036, .024, .018, .003], 4); p.add(v, f, 'brass', BRASS, X)
    for i in range(5): band(p, .18 + i * .095, .036 - i * .003, .036 - i * .003, .026, 'copper', COPPER, X, .055, 14, .010)
    v, f = tube([(0, .055, .15), (0, .055, .60)], .021, 8); p.add(v, f, 'tesla', HEAT, X)
    for sd in (1, -1): v, f = tube([(sd * .032, .05, .02), (sd * .065, .07, .08), (sd * .040, .06, .16)], .007, 6); p.add(v, f, 'copper', COPPER, X)
    v, f = ball((0, .055, .82), .020, 10, 7); p.add(v, f, 'tesla', OCCULT, X)
def uova(p):
    v, f = tube([(0, .005, .0), (0, -.032, -.12)], [.020, .024], 8); p.add(v, f, 'wood', WOOD, X); v, f = tube([(0, .05, -.04), (0, .05, .30), (0, .05, .33), (0, .05, .36)], [.046, .048, .064, .064], 16, cap=True); p.add(v, f, 'brass', BRASS, X); v, f = tube([(0, .05, .355), (0, .05, .363)], .050, 14); p.add(v, f, 'black', HEAT, X)
    for z in (.02, .14, .26): band(p, z, .049, .049, .014, 'copper', COPPER, X, .05, 16, .005)
    for i, c in enumerate(('velvet', 'teal', 'porcelain')): v, f = ball((0, .118, .04 + i * .085), (.030, .030, .040), 10, 8); p.add(v, f, c, EYE, X); band(p, .04 + i * .085, .0305, .0305, .007, 'gold', BRASS, X, .118, 12, .002)
def uovo(p):
    v, f = ball((0, 0, 0), (.085, .085, .115), 14, 10); p.add(v, f, 'velvet', EYE, X)
    for z, r in ((0, .086), (.05, .078), (-.05, .078)): band(p, z, r, r, .010, 'gold', BRASS, X, 0, 16, .004)
    for i in range(6): a = i * math.pi / 3; v, f = ball((math.cos(a) * .088, math.sin(a) * .088, .025), .012, 6, 5); p.add(v, f, 'porcelain', EYE, X)
def sciabola(p):
    v, f = tube([(0, 0, -.09), (0, 0, .05)], .016, 8); p.add(v, f, 'leatherd', LEATHER, X); v, f = tube([(0, -.01, .06), (0, -.075, .02), (0, -.065, -.07), (0, 0, -.095)], .008, 6); p.add(v, f, 'brass', BRASS, X); v, f = box((0, 0, .06), (.03, .09, .014), bevel=.004); p.add(v, f, 'brass', BRASS, X)
    v, f = plate([(-.018, .06), (-.022, .40), (.018, .74), (.062, .90), (.028, .62), (.016, .06)], .012, .008, 'x'); p.add(v, f, 'steel', STEEL, X)
def fucile(p):
    v, f = plate([(-.02, -.34), (-.085, -.36), (-.06, -.12), (-.02, .04), (-.03, .50), (.024, .50), (.024, .02), (.02, -.10)], .045, .010, 'x'); p.add([q + V((0, .03, 0)) for q in v], f, 'wood', WOOD, X); v, f = tube([(0, .062, .0), (0, .062, .86)], [.017, .012], 8); p.add(v, f, 'gun', STEEL, X)
    for z in (.10, .34, .52): band(p, z, .028, .046, .018, 'copper', COPPER, X, .035, 10, .003)
    v, f = plate([(-.010, .86), (.0, 1.16), (.012, .86)], .010, .004, 'x'); p.add([q + V((0, .030, 0)) for q in v], f, 'steel', STEEL, X); v, f = tube([(0, .098, .05), (0, .098, .26)], .014, 8); p.add(v, f, 'brass', BRASS, X); v, f = tube([(0, .098, .262), (0, .098, .268)], .011, 8); p.add(v, f, 'amber', GLOW, X)
def vassoio(p):
    disc(p, (0, 0, .10), (0, 1, 0), .16, .012, 'steel', STEEL, X, 20); v, f = ball((0, .055, .10), (.055, .050, .055), 12, 8); p.add(v, f, 'porcelain', PORCELAIN, X); v, f = tube([(0, .06, .14), (0, .10, .18)], [.014, .009], 8); p.add(v, f, 'porcelain', PORCELAIN, X)
def teiera(p):
    v, f = ball((0, 0, 0), (.13, .13, .105), 14, 9); p.add(v, f, 'porcelain', PORCELAIN, X); band(p, 0, .129, .129, .022, 'navy', PORCELAIN, X, 0, 16, .003); v, f = tube([(.11, 0, 0), (.19, 0, .04), (.21, 0, .11)], [.030, .018, .014], 8); p.add(v, f, 'porcelain', PORCELAIN, X); v, f = tube([(-.11, 0, .05), (-.19, 0, .05), (-.18, 0, -.04), (-.10, 0, -.05)], .012, 6); p.add(v, f, 'brass', BRASS, X); v, f = ball((0, 0, .115), .022, 8, 6); p.add(v, f, 'amber', GLOW, X)
def mazza(p):
    v, f = tube([(0, 0, -.30), (0, 0, .62)], .024, 8); p.add(v, f, 'iron', STEEL, X); v, f = tube([(0, 0, .56), (0, 0, .60), (0, 0, .84), (0, 0, .88)], [.09, .115, .115, .08], 10); p.add(v, f, 'gun', STEEL, X); band(p, .72, .115, .115, .04, 'brass', BRASS, X, 0, 10, .010); v, f = tube([(0, 0, .875), (0, 0, .885)], .06, 10); p.add(v, f, 'amber', HEAT, X)
def arpione(p):
    v, f = tube([(0, .03, -.30), (0, .03, .0), (0, .03, .55)], [.030, .042, .034], 10); p.add(v, f, 'copper', COPPER, X); v, f = tube([(0, .03, -.32), (0, -.05, -.42)], [.035, .028], 8); p.add(v, f, 'wood', WOOD, X); [band(p, z, .042, .042, .025, 'brass', BRASS, X, .03, 12, .004) for z in (-.2, .1, .4)]
    v, f = tube([(0, .03, .5), (0, .03, 1.02)], .012, 6); p.add(v, f, 'steel', STEEL, X); v, f = tube([(0, .03, 1.0), (0, .03, 1.04), (0, .03, 1.24)], [.012, .045, .002], 6); p.add(v, f, 'steel', STEEL, X); cog(p, (.05, .02, .12), (1, 0, 0), .07, .025, 9, 'brass', BRASS, X)
def pertica(p):
    """the lamplighter's pole: a hook for the tap, a flame for the rest"""
    v, f = tube([(0, 0, -.62), (0, 0, .95)], .017, 8); p.add(v, f, 'wood', WOOD, X); [band(p, z, .018, .018, .05, 'brass', BRASS, X, 0, 10, .006) for z in (-.58, -.12, .12, .60)]; v, f = tube([(0, 0, .93), (0, 0, .97), (0, 0, 1.06), (0, 0, 1.08)], [.020, .042, .046, .030], 12); p.add(v, f, 'copper', COPPER, X)
    v, f = tube([(0, 0, 1.07), (0, 0, 1.12), (0, 0, 1.19), (0, 0, 1.27)], [.020, .040, .026, .002], 10); p.add(v, f, 'amber', GLOW, X); v, f = tube([(0, -.02, .86), (0, -.09, .90), (0, -.12, .97), (0, -.08, 1.02)], [.012, .012, .011, .006], 7); p.add(v, f, 'iron', STEEL, X); v, f = tube([(0, .024, -.3), (0, .030, .3), (0, .024, .92)], .008, 6); p.add(v, f, 'copper', COPPER, X)
def bricco(p):
    """the kettle you shoot"""
    for a in (.5, 2.6, 4.7): v, f = tube([(math.cos(a) * .20, math.sin(a) * .20, .22), (math.cos(a) * .30, math.sin(a) * .30, 0)], [.025, .018], 6); p.add(v, f, 'iron', STEEL, X)
    prof = [(.18, .16), (.21, .26), (.42, .35), (.66, .33), (.82, .20), (.86, .13)]; v, f = loft([ring((0, 0, z), r, r, 22) for z, r in prof]); p.add(v, f, 'copper', COPPER, X); v, f = loft([ring((0, 0, z), r, r, 14) for z, r in ((.86, .135), (.89, .13), (.93, .06), (.95, .025), (.99, .03), (1.01, .012))]); p.add(v, f, 'brass', BRASS, X)
    for z, r in ((.24, .27), (.64, .335)): band(p, z, r, r, .035, 'brass', BRASS, X, 0, 22, .010)
    rivets(p, [(math.cos(t) * .352, math.sin(t) * .352, .64) for t in [2 * math.pi * i / 14 for i in range(14)]], .014, 'brass', BRASS, X); v, f = tube([(.30, 0, .50), (.44, 0, .58), (.50, 0, .78)], [.06, .04, .03], 10); p.add(v, f, 'copper', COPPER, X); disc(p, (0, -.335, .48), (0, -1, 0), .085, .03, 'brass', BRASS, X, 16); disc(p, (0, -.362, .48), (0, -1, 0), .068, .008, 'amber', GLOW, X, 16); v, f = tube([(0, 0, .19), (0, 0, .20)], .15, 14); p.add(v, f, 'amber', HEAT, X)
def carillon(p):
    """a music box the size of a chest: the figure that turns on it is a separate piece"""
    v, f = box((0, 0, .34), (.92, .66, .40), bevel=.03); p.add(v, f, 'wood', WOOD, X)
    for z in (.15, .53): v, f = box((0, 0, z), (.98, .72, .05), bevel=.015); p.add(v, f, 'brass', BRASS, X)
    for sx in (1, -1):
        for sy in (1, -1): v, f = tube([(sx * .40, sy * .27, .14), (sx * .44, sy * .31, .06), (sx * .42, sy * .29, 0)], [.05, .035, .045], 8); p.add(v, f, 'brassd', BRASS, X); v, f = box((sx * .45, sy * .32, .34), (.05, .05, .36), bevel=.012); p.add(v, f, 'copper', COPPER, X)
    v, f = box((0, .42, .82), (.92, .05, .56), Matrix.Rotation(-.22, 3, 'X'), .02); p.add(v, f, 'wood', WOOD, X); v, f = box((0, .385, .82), (.78, .02, .44), Matrix.Rotation(-.22, 3, 'X'), .008); p.add(v, f, 'velvet', VELVET, X)
    v, f = tube([(-.30, -.335, .36), (.30, -.335, .36)], .085, 16); p.add(v, f, 'gold', BRASS, X)
    for i in range(26): a = i * 2.39; v, f = ball((-.27 + .54 * i / 25, -.335 + math.cos(a) * .088, .36 + math.sin(a) * .088), .013, 5, 4); p.add(v, f, 'steel', STEEL, X)
    for i in range(9): v, f = box((-.24 + i * .06, -.375, .235), (.030, .05, .08), bevel=.004); p.add(v, f, 'steel', STEEL, X)
    v, f = tube([(.49, 0, .36), (.62, 0, .36)], .025, 8); p.add(v, f, 'brass', BRASS, X)
    for s in (1, -1): v, f = ball((.65, s * .08, .36), (.02, .075, .06), 10, 7); p.add(v, f, 'brass', BRASS, X)
    v, f = tube([(0, 0, .55), (0, 0, .60)], [.24, .22], 22); p.add(v, f, 'gold', BRASS, X); disc(p, (0, -.345, .555), (0, -1, 0), .03, .02, 'amber', GLOW, X, 10)
def dama(p):
    prof = [(.0, .035), (.10, .03), (.12, .20), (.15, .24), (.19, .16), (.25, .065), (.33, .055), (.42, .075), (.47, .05), (.50, .022), (.53, .022)]; v, f = loft([ring((0, 0, z), r, r, 18) for z, r in prof]); p.add(v, f, 'porcelain', PORCELAIN, X); band(p, .255, .066, .066, .03, 'velvet', VELVET, X, 0, 16, .006)
    v, f = ball((0, 0, .575), (.05, .052, .062), 12, 9); p.add(v, f, 'porcelain', PORCELAIN, X); v, f = ball((0, .018, .60), (.054, .050, .052), 10, 8); p.add(v, f, 'hair', HAIR, X); v, f = ball((0, .035, .655), .028, 8, 6); p.add(v, f, 'hair', HAIR, X)
    for s in (1, -1): v, f = tube([(s * .07, 0, .44), (s * .15, -.03, .52), (s * .09, -.03, .66), (s * .02, -.02, .73)], [.018, .015, .012, .008], 7); p.add(v, f, 'porcelain', PORCELAIN, X)
    v, f = tube([(0, 0, .12), (0, 0, .135)], .215, 20); p.add(v, f, 'rose', VELVET, X)
def argano(p):
    """the frame of a winch; the drum turns on its own"""
    for sx in (1, -1):
        v, f = plate([(-.46, 0), (-.36, 0), (-.05, .78), (.05, .78), (.36, 0), (.46, 0), (.13, .92), (-.13, .92)], .07, .012, 'x'); p.add([q + V((sx * .44, 0, 0)) for q in v], f, 'iron', STEEL, X); disc(p, (sx * .49, 0, .70), (sx, 0, 0), .13, .05, 'brass', BRASS, X, 16); rivets(p, [(sx * .485, y, .10) for y in (-.40, .40)], .022, 'brass', BRASS, X)
    for y in (-.38, .38): v, f = box((0, y, .06), (1.02, .10, .10), bevel=.015); p.add(v, f, 'wood', WOOD, X)
    v, f = tube([(0, -.24, .60), (0, -.34, .30), (0, -.38, .02)], .028, 8); p.add(v, f, 'steel', STEEL, X); v, f = box((0, .30, .30), (.60, .10, .30), bevel=.02); p.add(v, f, 'copper', COPPER, X); disc(p, (0, -.44, .06), (0, -1, 0), .05, .03, 'amber', GLOW, X, 12)
def tamburo(p):
    v, f = tube([(-.34, 0, 0), (.34, 0, 0)], .17, 18); p.add(v, f, 'wood', WOOD, X)
    for x in (-.36, .36): v, f = tube([(x - .02, 0, 0), (x + .02, 0, 0)], .27, 22); p.add(v, f, 'brassd', BRASS, X)
    for i in range(8): x = -.28 + i * .08; v, f = tube([(x + math.sin(a) * .0 + a * .012, math.cos(a) * .20, math.sin(a) * .20) for a in [2 * math.pi * k / 14 for k in range(15)]], .026, 6); p.add(v, f, 'steel' if i % 2 else 'gun', STEEL, X)
    cog(p, (.60, 0, 0), (1, 0, 0), .36, .07, 16, 'brass', BRASS, X); v, f = tube([(-.70, 0, 0), (.68, 0, 0)], .035, 10); p.add(v, f, 'steel', STEEL, X); v, f = tube([(-.68, 0, 0), (-.68, 0, .30), (-.86, 0, .30)], [.03, .03, .035], 8); p.add(v, f, 'copper', COPPER, X)
def leva(p):
    """a signalman's lever: the rod is a separate piece"""
    v, f = box((0, 0, .06), (.74, .56, .12), bevel=.02); p.add(v, f, 'iron', STEEL, X); v, f = box((0, 0, .15), (.62, .44, .07), bevel=.015); p.add(v, f, 'brassd', BRASS, X); rivets(p, [(x, y, .125) for x in (-.32, .32) for y in (-.23, .23)], .022, 'brass', BRASS, X)
    for sy in (1, -1): v, f = plate([(math.cos(a) * r, .16 + math.sin(a) * r) for r, L in ((.44, range(0, 13)), (.34, range(12, -1, -1))) for a in [math.pi * (.12 + .76 * k / 12) for k in L]], .03, .005, 'y'); p.add([q + V((0, sy * .11, 0)) for q in v], f, 'brass', BRASS, X)
    v, f = box((0, 0, .27), (.20, .30, .22), bevel=.02); p.add(v, f, 'copper', COPPER, X); disc(p, (0, -.235, .16), (0, -1, 0), .05, .03, 'amber', GLOW, X, 12)
def asta(p):
    v, f = tube([(0, 0, -.05), (0, 0, .95)], [.036, .026], 10); p.add(v, f, 'steel', STEEL, X); v, f = tube([(0, 0, .80), (0, 0, .84), (0, 0, 1.06), (0, 0, 1.10)], [.03, .045, .040, .02], 12); p.add(v, f, 'red', EYE, X); v, f = tube([(.05, 0, .30), (.10, 0, .50), (.055, 0, .78)], .010, 6); p.add(v, f, 'brass', BRASS, X); v, f = tube([(0, -.06, 0), (0, .06, 0)], .07, 14); p.add(v, f, 'brass', BRASS, X)
def valvola(p):
    v, f = tube([(0, 0, 0), (0, 0, 1.55)], .19, 18); p.add(v, f, 'copper', COPPER, X)
    for z in (.05, .55, 1.32, 1.52): v, f = tube([(0, 0, z - .035), (0, 0, z + .035)], .27, 20); p.add(v, f, 'brassd', BRASS, X); rivets(p, [(math.cos(t) * .235, math.sin(t) * .235, z + .04) for t in [2 * math.pi * i / 8 for i in range(8)]], .022, 'steel', STEEL, X)
    v, f = ball((0, 0, .95), (.28, .28, .25), 18, 12); p.add(v, f, 'brass', BRASS, X); v, f = tube([(0, -.20, .95), (0, -.44, .95)], [.10, .06], 12); p.add(v, f, 'brassd', BRASS, X)
    v, f = tube([(.20, 0, .30), (.42, 0, .30), (.46, 0, .10), (.46, 0, 0)], .07, 10); p.add(v, f, 'copper', COPPER, X); disc(p, (0, -.21, 1.42), (0, -1, 0), .11, .06, 'brass', BRASS, X, 16); disc(p, (0, -.245, 1.42), (0, -1, 0), .088, .01, 'amber', GLOW, X, 16)
    for a in (.6, 2.5, 4.1): v, f = tube([(math.cos(a) * .19, math.sin(a) * .19, 1.55), (math.cos(a) * .19, math.sin(a) * .19, 1.72)], .035, 8); p.add(v, f, 'gun', STEEL, X)
def ruota(p):
    n = 24; v, f = tube([(math.cos(a) * .33, 0, math.sin(a) * .33) for a in [2 * math.pi * k / n for k in range(n + 1)]], .040, 8); p.add(v, f, 'red', EYE, X)
    for k in range(5): a = 2 * math.pi * k / 5; v, f = tube([(0, 0, 0), (math.cos(a) * .32, 0, math.sin(a) * .32)], .024, 6); p.add(v, f, 'red', EYE, X)
    v, f = tube([(0, -.06, 0), (0, .10, 0)], .07, 12); p.add(v, f, 'brass', BRASS, X)
def portale(p):
    """a signal gantry that hangs too low for the roof of a train"""
    for sx in (1, -1):
        v, f = box((sx * 5.6, 0, 1.6), (.26, .30, 5.2), bevel=.03); p.add(v, f, 'iron', STEEL, X); v, f = tube([(sx * 5.5, 0, 3.2), (sx * 4.3, 0, 4.0)], .07, 8); p.add(v, f, 'gun', STEEL, X)
        for x in (3.6, 1.3): v, f = tube([(sx * x, 0, 4.0), (sx * x, 0, 1.75)], .045, 8); p.add(v, f, 'gun', STEEL, X)
    for z in (3.95, 4.25): v, f = box((0, 0, z), (11.4, .22, .12), bevel=.02); p.add(v, f, 'iron', STEEL, X)
    for i in range(14): x = -5.2 + i * .8; v, f = tube([(x, 0, 3.95), (x + .4 * (1 if i % 2 else -1), 0, 4.25)], .03, 6); p.add(v, f, 'gun', STEEL, X)
    n = 20; w = 10.8 / n
    for i in range(n): v, f = box((-5.4 + w * (i + .5), 0, 1.55), (w - .01, .14, .46), bevel=.012); p.add(v, f, 'red' if i % 2 else 'white', EYE, X)
    for z in (1.29, 1.81): v, f = box((0, 0, z), (10.9, .20, .06), bevel=.012); p.add(v, f, 'brass', BRASS, X)
    for x in (-3.6, 0, 3.6): v, f = tube([(x, -.10, 2.10), (x, -.30, 2.10)], [.16, .20], 14); p.add(v, f, 'gun', STEEL, X); v, f = tube([(x, -.30, 2.10), (x, -.32, 2.10)], .15, 14); p.add(v, f, 'amber', GLOW, X); v, f = tube([(x, 0, 1.8), (x, 0, 2.3)], .05, 8); p.add(v, f, 'gun', STEEL, X)
GEAR = {n: globals()[n] for n in ('olga', 'samovar', 'balalaika', 'obelisco', 'uova', 'uovo', 'sciabola', 'fucile', 'vassoio', 'teiera', 'mazza', 'arpione', 'pertica', 'bricco', 'carillon', 'dama', 'argano', 'tamburo', 'leva', 'asta', 'valvola', 'ruota', 'portale')}
