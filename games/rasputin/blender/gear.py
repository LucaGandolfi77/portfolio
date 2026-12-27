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
def bricco(p):
    """the kettle you shoot"""
    for a in (.5, 2.6, 4.7): v, f = tube([(math.cos(a) * .20, math.sin(a) * .20, .22), (math.cos(a) * .30, math.sin(a) * .30, 0)], [.025, .018], 6); p.add(v, f, 'iron', STEEL, X)
    prof = [(.18, .16), (.21, .26), (.42, .35), (.66, .33), (.82, .20), (.86, .13)]; v, f = loft([ring((0, 0, z), r, r, 22) for z, r in prof]); p.add(v, f, 'copper', COPPER, X); v, f = loft([ring((0, 0, z), r, r, 14) for z, r in ((.86, .135), (.89, .13), (.93, .06), (.95, .025), (.99, .03), (1.01, .012))]); p.add(v, f, 'brass', BRASS, X)
    for z, r in ((.24, .27), (.64, .335)): band(p, z, r, r, .035, 'brass', BRASS, X, 0, 22, .010)
    rivets(p, [(math.cos(t) * .352, math.sin(t) * .352, .64) for t in [2 * math.pi * i / 14 for i in range(14)]], .014, 'brass', BRASS, X); v, f = tube([(.30, 0, .50), (.44, 0, .58), (.50, 0, .78)], [.06, .04, .03], 10); p.add(v, f, 'copper', COPPER, X); disc(p, (0, -.335, .48), (0, -1, 0), .085, .03, 'brass', BRASS, X, 16); disc(p, (0, -.362, .48), (0, -1, 0), .068, .008, 'amber', GLOW, X, 16); v, f = tube([(0, 0, .19), (0, 0, .20)], .15, 14); p.add(v, f, 'amber', HEAT, X)
GEAR = {n: globals()[n] for n in ('olga', 'samovar', 'balalaika', 'obelisco', 'uova', 'uovo', 'sciabola', 'fucile', 'vassoio', 'teiera', 'mazza', 'arpione', 'bricco')}
