/* CLESSIDRA - Act I field maps and what stands on them.
 * Legend:  . sand  , ripples  : shards  ~ still sea  = still sea (stones)  # rock  _ planks  H hull
 *          * glass crystal  g grass  Y reeds  m mud  w water  o cobbles  ^ roof  | wall  f floor
 *          r rubble  R ruin wall  b broken bell  p path  + glass flowers  (space) void
 */
#include "field.h"

static const char *const plaza[] = {
	"^^^^^^^^^^^^^^^^^^",
	"||||||^^^^^^||||||",
	"oooo+o||||||o+oooo",
	"oooooooooooooooooo",
	"o+oooooooooooooo+o",
	"oooooooooooooooooo",
	"oooooooooooooooooo",
	"oooooooooooooooooo",
	"o+oooooooooooooo+o",
	"||||oooooooooo||||",
	"^^^|oooooooooo|^^^",
	"^^^|oooooooooo|^^^",
	"~~~~~~~ppppp~~~~~~",
};

static const char *const beach[] = {
	"~~~~~~~~~~~~~~~~~~~~~~~~~~~~",
	"~~~HHH~~~~~~~~~~~~~~~~==~~~~",
	"~~HH__H~~~~~~~~~~~~~~,,,,~~~",
	"~~,__..,,~~~~~~~~~~~,,...,~~",
	"~,,.......,,,~~~~~,,..:...,~",
	"~,..:..*......,,,,...*...:,~",
	"~,.......:.........#......,~",
	"~,,..##.....:.....##...:..,~",
	"~~,...#..:......:.........,~",
	"~~,.......*...........*...,~",
	"~~,..:..........:.........,~",
	"~~~,.......##......:......,~",
	"~~~,..:....#..............,~",
	"~~,,..........:...##....:.,~",
	"~,,....*...........#......,~",
	"~,..:.......:.............,~",
	"~,,.....,,,,,,.....:....,,,~",
	"~~,,,,,,~~~~~~,,,,....,,~~~~",
	"~~~~~~~~~~~~~~~~~,,ppp,~~~~~",
	"~~~~~~~~~~~~~~~~~~~ppp~~~~~~",
};

static const char *const reeds[] = {
	"YYYYYYYYYYYYYppYYYYYYYYYYYYY",
	"YYYYYYYYYYYYYppYYYYYYYYYYYYY",
	"YYggggYYYYYYgggggYYYYYggggYY",
	"YYgwwgggYYYgggmgggYYYgg+ggYY",
	"YYgwwgggggggggggggggggggggYY",
	"YYggggYYYYgggYYYYggYYYYYggYY",
	"YYYYggYYYYgggYYYYggYYYYYggYY",
	"YYYYggYYwwwgggggggggggmgggYY",
	"YYggggYYwwwgggg+ggggggggggYY",
	"YYg+ggYYYYYgggggggYYYYYYggYY",
	"YYgggggggggggmgggYYYYYYgggYY",
	"YYYYYYgggYYYYgggggggggggggYY",
	"YYYYYYgggYYYYggwwgggggmgggYY",
	"YYgggggggYYYYggwwgggYYYYYYYY",
	"YYgmgggggggggggggggYYYYYYYYY",
	"YYgggYYYYYgggggg+gggggggggYY",
	"YYYYYYYYYYgggYYYYYggggwwggYY",
	"YYgggggggggggYYYYYggggwwggYY",
	"YYg+ggggmggggYYYYYggggggggYY",
	"YYggggYYYYYYYYYYYYYYYgggggYY",
	"YYggggYYYYYYYYYYYYYYYgggggYY",
	"YYYYYgggggggggppggggggggYYYY",
	"YYYYYYYYYYYYYYppYYYYYYYYYYYY",
	"YYYYYYYYYYYYYYppYYYYYYYYYYYY",
};

static const char *const wreck[] = {
	"~~~~~~~~~~~~~~~~~~~~",
	"~~~~HHHHHHHHHH~~~~~~",
	"~~~HH________HH~~~~~",
	"~~HH____HH____HH~~~~",
	"~~H_____HH_____H~~~~",
	"~~H____________H~~~~",
	"~~HH_____:____HH~~~~",
	"~~~HHH__HH__HHH,~~~~",
	"~~~,,,..::..,,,,,~~~",
	"~~,....*.....:...,~~",
	"~~,..:.....*.....,~~",
	"~~~,,,.......,,,,~~~",
	"~~~~~~,,ppp,,~~~~~~~",
	"~~~~~~~~ppp~~~~~~~~~",
};

static const char *const gap[] = {
	"RRRRRRRRRRRRRRRRRRRRRRRR",
	"RRRRRRRRffffffffRRRRRRRR",
	"RRRRRRRffffffffffRRRRRRR",
	"RRRRRRffffffffffffRRRRRR",
	"RRRRRffffbffffbffffRRRRR",
	"RRRRRffffffffffffffRRRRR",
	"RRRRRRRffffffffffRRRRRRR",
	"RRRRRRRRRffppffRRRRRRRRR",
	"##RRRRrrRffppffRrrRRRR##",
	"#....rr..ffppff..rr....#",
	"#..:...........b.....:.#",
	"#...##...:.......##....#",
	"#...#.....ffff....#....#",
	"#.....r...ffff...r.....#",
	"#..:...b..........b..:.#",
	"#.........##..##.......#",
	"##..:....##....##....###",
	"###......#......#.....##",
	"###...:..........:....##",
	"####......pppp.......###",
	"#####....pppppp....#####",
	"########..pppp..########",
};

#define N(a) ((int)(sizeof(a) / sizeof(a[0])))

/* entity lists: type, x, y, id, a, b, w, h */
static const Ent ents_plaza[] = {
	{ENT_NPC, 8, 4, 0, G_F_AURELIO_D0, EV_AURELIO, 1, 1},
	{ENT_NPC, 3, 6, 1, G_F_CAROVANIERE_D0, EV_PLAZA_GUARD, 1, 1},
	{ENT_STATUE, 13, 5, 2, 0, TX_STATUE_BREAD, 1, 1},
	{ENT_STATUE, 5, 3, 3, 0, TX_STATUE_MINUTE, 1, 1},
	{ENT_STATUE, 14, 7, 4, 0, TX_STATUE_MAMMA, 1, 1},
	{ENT_EXIT, 7, 12, 5, 0, DEST_WORLDMAP, 5, 1},
	{ENT_END, 0, 0, 0, 0, 0, 0, 0},
};

static const Ent ents_beach[] = {
	{ENT_TRIGGER, 3, 2, 0, 0, EV_BEACH_WAKE, 4, 3},
	{ENT_STATUE, 8, 5, 1, 0, TX_STATUE_OLDCARAVAN, 1, 1},
	{ENT_TRIGGER, 11, 3, 2, 0, EV_TUTORIAL, 2, 14},
	{ENT_CHEST, 24, 4, CH_BEACH_FLASK, IT_FLASK_SHARD, 0, 1, 1},
	{ENT_NPC, 21, 10, 3, G_P_BELLPOST, EV_BRUNO, 1, 1},
	{ENT_NPC, 20, 10, 6, G_F_BRUNO_D0, EV_BRUNO, 1, 1},
	{ENT_TRIGGER, 17, 6, 4, 0, EV_BRUNO_BELL, 7, 9},
	{ENT_FOE, 6, 13, FOE_BEACH_A, GRP_CRAB, 0, 1, 1},
	{ENT_FOE, 15, 14, FOE_BEACH_B, GRP_CRAB2, 0, 1, 1},
	{ENT_FOE, 24, 7, FOE_BEACH_C, GRP_CRAB, 0, 1, 1},
	{ENT_CHEST, 3, 15, CH_BEACH_VT, IT_VETRINO, VT_TEMPRATO, 1, 1},
	{ENT_LANTERN, 23, 15, 1, 0, 0, 1, 1},
	{ENT_EXIT, 19, 19, 5, 0, DEST_WORLDMAP, 3, 1},
	{ENT_END, 0, 0, 0, 0, 0, 0, 0},
};

static const Ent ents_reeds[] = {
	{ENT_TRIGGER, 12, 20, 0, 0, EV_REEDS_ENTER, 6, 2},
	{ENT_LANTERN, 24, 20, 2, 0, 0, 1, 1},
	{ENT_FOE, 8, 17, FOE_REEDS_A, GRP_BIRD, 0, 1, 1},
	{ENT_FOE, 20, 17, FOE_REEDS_B, GRP_LIZARD, 0, 1, 1},
	{ENT_FOE, 4, 10, FOE_REEDS_C, GRP_BIRD2, 0, 1, 1},
	{ENT_FOE, 22, 11, FOE_REEDS_D, GRP_BIRD_LIZ, 0, 1, 1},
	{ENT_TRIGGER, 10, 9, 1, 0, EV_NINI, 6, 3},
	{ENT_NPC, 14, 8, 2, G_F_NINI_D0, EV_NINI_TALK, 1, 1},
	{ENT_CHEST, 6, 3, CH_REEDS_VT1, IT_VETRINO, VT_PASSO, 1, 1},
	{ENT_CHEST, 23, 3, CH_REEDS_VT2, IT_VETRINO, VT_COCCIO, 1, 1},
	{ENT_CHEST, 3, 18, CH_REEDS_FLASK, IT_FLASK_SHARD, 0, 1, 1},
	{ENT_CHEST, 15, 15, CH_REEDS_SALE, IT_SALT, 0, 1, 1},
	{ENT_EXIT, 13, 0, 3, 0, DEST_WORLDMAP, 2, 1},
	{ENT_EXIT, 14, 23, 3, 0, DEST_WORLDMAP, 2, 1},
	{ENT_END, 0, 0, 0, 0, 0, 0, 0},
};

static const Ent ents_wreck[] = {
	{ENT_TRIGGER, 7, 10, 0, 0, EV_WRECK_ENTER, 5, 2},
	{ENT_FOE, 6, 5, FOE_WRECK_SINGER, GRP_SINGER, 0, 1, 1},
	{ENT_CHEST, 12, 3, CH_WRECK_DIARY, IT_VETRINO, VT_DIARIO, 1, 1},
	{ENT_CHEST, 4, 5, CH_WRECK_ECO, IT_VETRINO, VT_ECO, 1, 1},
	{ENT_LANTERN, 14, 9, 3, 0, 0, 1, 1},
	{ENT_STATUE, 5, 9, 1, 0, TX_STATUE_SAILOR, 1, 1},
	{ENT_EXIT, 8, 13, 5, 0, DEST_WORLDMAP, 3, 1},
	{ENT_END, 0, 0, 0, 0, 0, 0, 0},
};

static const Ent ents_gap[] = {
	{ENT_TRIGGER, 9, 18, 0, 0, EV_GAP_ENTER, 6, 2},
	{ENT_FOE, 4, 14, FOE_GAP_A, GRP_LIZARD2, 0, 1, 1},
	{ENT_FOE, 19, 13, FOE_GAP_B, GRP_CRAB_LIZ, 0, 1, 1},
	{ENT_FOE, 11, 11, FOE_GAP_C, GRP_BIRD2, 0, 1, 1},
	{ENT_CHEST, 2, 10, CH_GAP_RUBATO, IT_VETRINO, VT_RUBATO, 1, 1},
	{ENT_CHEST, 21, 18, CH_GAP_SGUARDO, IT_VETRINO, VT_SGUARDO, 1, 1},
	{ENT_CHEST, 21, 9, CH_GAP_CENERE, IT_VETRINO, VT_CENERE, 1, 1},
	{ENT_LANTERN, 15, 9, 4, 0, 0, 1, 1},
	{ENT_BOSS, 12, 3, FOE_BOSS, GRP_BOSS, 0, 1, 1},
	{ENT_TRIGGER, 9, 6, 1, 0, EV_GAP_BOSS, 6, 2},
	{ENT_EXIT, 10, 21, 4, 0, DEST_WORLDMAP, 4, 1},
	{ENT_END, 0, 0, 0, 0, 0, 0, 0},
};

const ZoneDef ZONES[Z_COUNT] = {
	{"Vetraria, piazza dei Cantori", plaza, 18, N(plaza), ents_plaza, AR_BEACH, MUS_TITLE, 8, 7},
	{"Spiaggia dei Cocci", beach, 28, N(beach), ents_beach, AR_BEACH, MUS_FIELD, 4, 3},
	{"Canneto Sonoro", reeds, 28, N(reeds), ents_reeds, AR_REEDS, MUS_REEDS, 14, 21},
	{"Relitto della Diciottesima", wreck, 20, N(wreck), ents_wreck, AR_BEACH, MUS_FIELD, 9, 12},
	{"Varco delle Campane", gap, 24, N(gap), ents_gap, AR_BELFRY, MUS_FIELD, 11, 19},
};

const Group GROUPS[GRP_COUNT] = {
	{1, {EN_CRAB}},
	{2, {EN_CRAB, EN_CRAB}},
	{1, {EN_BIRD}},
	{2, {EN_BIRD, EN_BIRD}},
	{1, {EN_LIZARD}},
	{2, {EN_LIZARD, EN_LIZARD}},
	{2, {EN_BIRD, EN_LIZARD}},
	{2, {EN_CRAB, EN_LIZARD}},
	{1, {EN_SINGER}},
	{1, {EN_SEXTON}},
};
