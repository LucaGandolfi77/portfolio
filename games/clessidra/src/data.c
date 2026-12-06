/* CLESSIDRA - all the numbers and names: heroes, techniques, Vetrini, enemies and their attacks. */
#include "game.h"

const HeroDef HERO_DEFS[ID_COUNT] = {
	{"Tessa", "Soffiatrice", 24, {90, 14, 6, 11, 5}, {90, 15, 8, 8, 5}, G_PT_TESSA, G_I_TESSA, G_B_TESSA_IDLE0,
		G_F_TESSA_D0},
	{"Bruno", "Campanaro", 28, {120, 12, 9, 7, 4}, {120, 12, 12, 5, 4}, G_PT_BRUNO, G_I_BRUNO, G_B_BRUNO_IDLE0,
		G_F_BRUNO_D0},
	{"Ninì", "Lettrice di sabbia", 15, {75, 10, 5, 14, 8}, {70, 9, 6, 10, 8}, G_PT_NINI, G_I_NINI, G_B_NINI_IDLE0,
		G_F_NINI_D0},
	{"Ottavio", "Cartografo", 41, {100, 13, 7, 9, 7}, {100, 13, 9, 7, 6}, G_PT_OTTAVIO, G_I_OTTAVIO,
		G_B_OTTAVIO_IDLE0, G_F_OTTAVIO_D0},
};

const SkillDef SKILL[SK_COUNT] = {
	{"", "", 0, 0, 0, 0, 0, 0, "", 0, 0, 0},
	{"Soffio", "Due colpi di vetro soffiato. +20 Calore.", H_TESSA, 2, 0, TGT_ENEMY, 70, 2, "AA", 0, 20, 4},
	{"Colata", "Tre colpi. Con Calore 50+ è Fusa: +30% e scotta.", H_TESSA, 4, 0, TGT_ENEMY, 60, 3, "ABA", 0, 25,
		5},
	{"Tempra", "Consuma tutto il Calore: scudo di vetro al gruppo.", H_TESSA, 3, 0, TGT_PARTY, 0, 1, "R", 0, 0, 0},
	{"Vetro rovente", "Due colpi a tutti i nemici. +30 Calore.", H_TESSA, 5, 0, TGT_ALL_ENEMIES, 50, 2, "LR", 0,
		30, 3},
	{"Rintocco grave", "Colpo pesante che incrina. Nota GRAVE.", H_BRUNO, 2, 0, TGT_ENEMY, 100, 1, "B", NOTE_LOW, 0,
		14},
	{"Rintocco medio", "Colpo e +1 Fiato all'alleato più stanco. Nota MEDIA.", H_BRUNO, 2, 0, TGT_ENEMY, 80, 1,
		"A", NOTE_MID, 0, 4},
	{"Rintocco acuto", "Colpo che può assordare. Nota ACUTA.", H_BRUNO, 2, 0, TGT_ENEMY, 60, 1, "R", NOTE_HIGH, 0,
		3},
	{"Martellata", "Tre colpi di batacchio. Nota GRAVE.", H_BRUNO, 4, 0, TGT_ENEMY, 70, 3, "AAB", NOTE_LOW, 0, 6},
	{"Carillon", "Cura il gruppo del 12%. Nota MEDIA.", H_BRUNO, 3, 0, TGT_PARTY, 0, 1, "^", NOTE_MID, 0, 0},
	{"Lettura", "Legge la sabbia: rivela i punti deboli. +1 Granello.", H_NINI, 1, 0, TGT_ALL_ENEMIES, 0, 1, "A", 0,
		0, 0},
	{"Sabbia negli occhi", "Colpo che rallenta il nemico. +1 Granello.", H_NINI, 2, 0, TGT_ENEMY, 70, 1, "AB", 0,
		0, 6},
	{"Riavvolgi", "Ridà a un alleato i PV del suo ultimo colpo subito.", H_NINI, 0, 1, TGT_ALLY, 0, 1, "L", 0, 0,
		0},
	{"Capovolgi", "Gira la clessidrina: un alleato agisce subito.", H_NINI, 1, 3, TGT_ALLY, 0, 1, "RL", 0, 0, 0},
	{"Tempo in prestito", "Agisci due volte ora, salta il prossimo turno.", H_NINI, 2, 0, TGT_SELF, 0, 1, "^", 0,
		0, 0},
	{"Clessidrina", "Cura 25% e +1 Fiato a tutti. +1 Granello.", H_NINI, 4, 0, TGT_PARTY, 0, 1, "A^B", 0, 0, 0},
	{"Rilievo", "Mappa il nemico per 3 turni: +25% danno, punti deboli visibili. +1 Inchiostro.", ID_OTTAVIO, 1, 0,
		TGT_ENEMY, 40, 1, "A", 0, 0, 4},
	{"Tratteggio", "Tre tratti di pennino.", ID_OTTAVIO, 3, 0, TGT_ENEMY, 55, 3, "ABA", 0, 0, 5},
	{"Bussola", "+1 Fiato a tutti e difese facili al prossimo attacco.", ID_OTTAVIO, 2, 0, TGT_PARTY, 0, 1, "^", 0,
		0, 0},
	{"Punta secca", "Un colpo che conta come punto debole. 2 Inchiostro.", ID_OTTAVIO, 1, 2, TGT_ENEMY, 160, 1, "R",
		0, 0, 20},
	{"Cartografia", "Due colpi a tutti i nemici e li mappa.", ID_OTTAVIO, 4, 0, TGT_ALL_ENEMIES, 45, 2, "LR", 0, 0,
		4},
};

const TreeNode TREE_DEFS[ID_COUNT][TREE_NODES] = {
	{
		{SK_SOFFIO, 0, -1, 0, 104, 30, "Soffio", 0},
		{SK_COLATA, 0, 0, 1, 64, 58, "Colata", 0},
		{SK_TEMPRA, 0, 0, 1, 144, 58, "Tempra", 0},
		{0, PS_POLMONI, 1, 1, 40, 86, "Polmoni di mantice", "+1 Fiato all'inizio di ogni battaglia."},
		{0, PS_MANI, 2, 1, 168, 86, "Mani callose", "Il Calore sale del 50% in più."},
		{SK_ROVENTE, 0, 3, 2, 64, 114, "Vetro rovente", 0},
		{0, PS_RICOTTURA, 4, 2, 144, 114, "Ricottura", "Incandescente non costa Fiato."},
	},
	{
		{SK_GRAVE, 0, -1, 0, 104, 30, "Rintocco grave", 0},
		{SK_MEDIO, 0, 0, 0, 64, 58, "Rintocco medio", 0},
		{SK_ACUTO, 0, 0, 1, 144, 58, "Rintocco acuto", 0},
		{0, PS_SPALLE, 1, 1, 40, 86, "Spalle larghe", "+15% PV massimi."},
		{0, PS_ORECCHIO, 2, 1, 168, 86, "Orecchio fino", "Gli accordi sono più forti del 50%."},
		{SK_MARTELLO, 0, 3, 2, 64, 114, "Martellata", 0},
		{SK_CARILLON, 0, 4, 2, 144, 114, "Carillon", 0},
	},
	{
		{SK_LETTURA, 0, -1, 0, 104, 30, "Lettura", 0},
		{SK_SABBIA, 0, 0, 0, 64, 58, "Sabbia negli occhi", 0},
		{SK_RIAVVOLGI, 0, 0, 1, 144, 58, "Riavvolgi", 0},
		{SK_PRESTITO, 0, 1, 1, 40, 86, "Tempo in prestito", 0},
		{SK_CAPOVOLGI, 0, 2, 2, 168, 86, "Capovolgi", 0},
		{0, PS_GRANELLO, 3, 1, 64, 114, "Granello d'oro", "Ogni parata perfetta: +1 Granello."},
		{SK_CLESSIDRINA, 0, 4, 2, 144, 114, "Clessidrina", 0},
	},
	{
		{SK_RILIEVO, 0, -1, 0, 104, 30, "Rilievo", 0},
		{SK_TRATTEGGIO, 0, 0, 0, 64, 58, "Tratteggio", 0},
		{SK_BUSSOLA, 0, 0, 1, 144, 58, "Bussola", 0},
		{0, PS_LENTE, 1, 1, 40, 86, "Lente", "La Mira di Ottavio fa +50% di danno."},
		{0, PS_MEMORIA, 2, 1, 168, 86, "Memoria", "Inizia ogni battaglia con 1 Inchiostro."},
		{SK_PUNTA, 0, 3, 2, 64, 114, "Punta secca", 0},
		{SK_CARTOGRAFIA, 0, 4, 2, 144, 114, "Cartografia", 0},
	},
};

const VetrinoDef VETRINO[VT_COUNT] = {
	{"Ultimo Fiato", "+1 Fiato all'inizio della battaglia.", {0, 0, 0, 0, 0}, 2},
	{"Vetro Temprato", "Il primo colpo subito è dimezzato.", {0, 0, 2, 0, 0}, 2},
	{"Eco del Rintocco", "Parata perfetta: cura il 5% dei PV.", {0, 0, 1, 0, 0}, 2},
	{"Granello Rubato", "Chi abbatte un nemico ottiene +1 Fiato.", {0, 1, 0, 0, 0}, 1},
	{"Sguardo Fine", "Punti deboli: +25% di danno.", {0, 0, 0, 0, 2}, 2},
	{"Cenere Calda", "L'attacco base scotta (30%).", {0, 2, 0, 0, 0}, 3},
	{"Passo Leggero", "Schivata più facile da prendere.", {0, 0, 0, 2, 0}, 2},
	{"Coccio Tagliente", "Mira: +50% di danno.", {0, 1, 0, 0, 0}, 2},
	{"Vetro Cantante", "Ogni accordo di Bruno: +20 Calore a Tessa.", {0, 0, 0, 0, 0}, 1},
	{"Pagina della 18a", "Una pagina di diario. +12 PV, +2 ATK.", {12, 2, 0, 0, 0}, 3},
	{"Lente d'Osservatorio", "Mira: i punti deboli nascosti si vedono sempre.", {0, 0, 0, 0, 2}, 2},
	{"Cristallo di sale", "Sale del Consiglio. +3 Tempra, +10 PV.", {10, 0, 3, 0, 0}, 2},
	{"Campana di Bruno", "Parata perfetta: +1 Fiato anche all'alleato più stanco.", {0, 1, 1, 0, 0}, 3},
};

const AttackDef ATTACK[AT_COUNT] = {
	{"Chela doppia", ATK_NORMAL, 50, 2, {0, 26}, 70},
	{"Pizzico", ATK_NORMAL, 34, 1, {0}, 90},
	{"Picchiata", ATK_NORMAL, 28, 1, {0}, 100},
	{"Raffica", ATK_WAVE, 48, 1, {0}, 115},
	{"Colpo di coda", ATK_NORMAL, 40, 2, {0, 14}, 70},
	{"Morso rovente", ATK_RED, 46, 1, {0}, 140},
	{"Valzer di vetro", ATK_NORMAL, 40, 5, {0, 20, 40, 60, 100}, 50},
	{"Lamento", ATK_WAVE, 52, 2, {0, 44}, 80},
	{"Tre rintocchi", ATK_NORMAL, 48, 3, {0, 30, 60}, 65},
	{"Battacchio", ATK_RED, 58, 1, {0}, 150},
	{"Rintocco lungo", ATK_WAVE, 64, 1, {0}, 140},
	{"Contrattempo", ATK_NORMAL, 44, 4, {0, 18, 45, 52}, 58},
	{"Richiamo della sabbia", ATK_SUMMON, 40, 0, {0}, 0},
	{"Fiamma di falena", ATK_NORMAL, 36, 2, {0, 16}, 75},
	{"Abbaglio", ATK_RED, 50, 1, {0}, 125},
	{"Risucchio", ATK_WAVE, 48, 1, {0}, 110},
	{"Spire", ATK_NORMAL, 40, 3, {0, 14, 28}, 60},
	{"Piatti della bilancia", ATK_NORMAL, 46, 2, {0, 30}, 85},
	{"Sentenza", ATK_RED, 60, 1, {0}, 150},
	{"Morso della Gola", ATK_NORMAL, 48, 2, {0, 20}, 90},
	{"Inghiottire", ATK_RED, 64, 1, {0}, 165},
	{"Mareggiata", ATK_WAVE, 56, 2, {0, 36}, 95},
	{"Denti d'ingranaggio", ATK_NORMAL, 34, 4, {0, 14, 28, 42}, 50},
	{"Carica a molla", ATK_RED, 52, 1, {0}, 140},
	{"Nota sola", ATK_WAVE, 44, 1, {0}, 100},
	{"Coro", ATK_NORMAL, 40, 3, {0, 22, 36}, 65},
	{"Grave, media, acuta", ATK_NORMAL, 44, 3, {0, 24, 48}, 70},
	{"Accordo spezzato", ATK_WAVE, 52, 1, {0}, 130},
	{"Campana a morto", ATK_RED, 60, 1, {0}, 160},
	{"Scala", ATK_NORMAL, 40, 3, {0, 12, 24}, 62},
	{"Capovolta", ATK_WAVE, 60, 1, {0}, 140},
	{"Lancette", ATK_NORMAL, 40, 4, {0, 16, 32, 48}, 60},
	{"Sabbia che cade", ATK_NORMAL, 50, 6, {0, 14, 28, 42, 56, 70}, 38},
	{"L'ultimo numero", ATK_RED, 70, 1, {0}, 185},
};

#define PEND 0xFF
#define SMALL .crack_zone = -1
const EnemyDef ENEMY[EN_COUNT] = {
	[EN_CRAB] = {"Scheggione", 56, 12, 6, 6, 18, 40, G_E_CRAB_IDLE0, G_I_CRAB, G_FE_CRAB0, 64,
		{{22, 34, 24, 10, Z_WEAK, 0}, {14, 14, 38, 16, Z_ARMOR, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_CHELA, AT_PIZZICO, PEND}, {PEND}, SMALL},
	[EN_BIRD] = {"Mantice", 55, 14, 3, 15, 20, 30, G_E_BIRD_IDLE0, G_I_BIRD, G_FE_BIRD0, 64,
		{{20, 30, 12, 12, Z_WEAK, 0}, {2, 16, 16, 10, Z_ARMOR, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_PICCHIATA, AT_PICCHIATA, AT_RAFFICA, PEND}, {PEND}, SMALL},
	[EN_LIZARD] = {"Fuso", 85, 16, 6, 9, 26, 45, G_E_LIZARD_IDLE0, G_I_LIZARD, G_FE_LIZARD0, 64,
		{{44, 26, 18, 14, Z_WEAK, 1}, {6, 24, 22, 14, Z_NORMAL, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_CODA, AT_MORSO, PEND}, {PEND}, SMALL},
	[EN_SINGER] = {"Cantore Perduto", 300, 19, 8, 12, 120, 80, G_E_SINGER_IDLE0, G_I_SINGER, G_FE_SINGER0, 64,
		{{22, 14, 14, 12, Z_WEAK, 0}, {16, 30, 30, 30, Z_NORMAL, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_VALZER, AT_LAMENTO, AT_VALZER, PEND}, {PEND}, SMALL},
	[EN_SEXTON] = {"Sagrestano di Sabbia", 800, 21, 8, 8, 400, 140, G_X_SEXTON_IDLE0, G_I_SEXTON, G_FE_SEXTON0, 128,
		{{8, 58, 40, 46, Z_WEAK, 0}, {54, 8, 40, 40, Z_NORMAL, 0}, {54, 52, 62, 70, Z_ARMOR, 0}},
		{AT_TRE, AT_BATTACCHIO, AT_TRE, PEND}, {AT_LUNGO, AT_CONTRATTEMPO, AT_EVOCA, AT_TRE, AT_BATTACCHIO, PEND},
		G_X_SEXTON2_IDLE0, 0, EN_CRAB, "Il Sagrestano suona più forte!", "La campana si incrina!"},
	/* Act II */
	[EN_LUCERNA] = {"Lucerna", 120, 22, 7, 17, 44, 50, G_E_LUCERNA_IDLE0, G_I_LUCERNA, G_FE_LUCERNA0, 64,
		{{25, 22, 14, 16, Z_WEAK, 0}, {4, 18, 16, 20, Z_NORMAL, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_FALENA, AT_FALENA, AT_ABBAGLIO, PEND}, {PEND}, SMALL},
	[EN_RISUCCHIO] = {"Risucchio", 165, 24, 10, 8, 52, 60, G_E_RISUCCHIO_IDLE0, G_I_RISUCCHIO, G_FE_RISUCCHIO0, 64,
		{{14, 10, 14, 14, Z_WEAK, 0}, {6, 44, 52, 16, Z_ARMOR, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_SPIRE, AT_RISUCCHIO, PEND}, {PEND}, SMALL},
	[EN_BILANCIA] = {"Bilancia", 230, 26, 16, 6, 66, 70, G_E_BILANCIA_IDLE0, G_I_BILANCIA, G_FE_BILANCIA0, 64,
		{{26, 12, 10, 10, Z_WEAK, 1}, {20, 26, 24, 30, Z_ARMOR, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_PIATTI, AT_PIATTI, AT_SENTENZA, PEND}, {PEND}, SMALL},
	[EN_GOLA] = {"La Gola", 1100, 28, 10, 9, 900, 180, G_X_GOLA_IDLE0, G_I_GOLA, G_FE_GOLA0, 128,
		{{24, 30, 22, 24, Z_WEAK, 0}, {64, 14, 50, 50, Z_NORMAL, 0}, {10, 90, 108, 30, Z_ARMOR, 0}},
		{AT_MORSO_GOLA, AT_MAREGGIATA, AT_MORSO_GOLA, AT_INGHIOTTIRE, PEND},
		{AT_MAREGGIATA, AT_EVOCA, AT_MORSO_GOLA, AT_INGHIOTTIRE, AT_MAREGGIATA, PEND},
		G_X_GOLA2_IDLE0, 0, EN_RISUCCHIO, "La Gola risale! La sabbia si muove", "La lanterna nella Gola si spegne!"},
	/* Act III */
	[EN_INGRANAGGIO] = {"Ingranaggio", 270, 30, 18, 12, 90, 80, G_E_INGRANAGGIO_IDLE0, G_I_INGRANAGGIO,
		G_FE_INGRANAGGIO0, 64,
		{{26, 24, 12, 12, Z_WEAK, 0}, {6, 10, 52, 10, Z_ARMOR, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_DENTI, AT_CARICA, AT_DENTI, PEND}, {PEND}, SMALL},
	[EN_ECO] = {"Eco", 210, 32, 8, 18, 90, 60, G_E_ECO_IDLE0, G_I_ECO, G_FE_ECO0, 64,
		{{22, 6, 20, 16, Z_WEAK, 0}, {20, 24, 24, 30, Z_NORMAL, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_CORO, AT_NOTA, PEND}, {PEND}, SMALL},
	[EN_CANTORE] = {"Cantore di Bruno", 1000, 31, 12, 12, 800, 160, G_X_BRUNOSAND_IDLE0, G_I_BRUNOSAND,
		G_FE_BRUNOSAND0, 128,
		{{44, 18, 22, 18, Z_WEAK, 0}, {34, 40, 50, 50, Z_NORMAL, 0}, {20, 96, 84, 24, Z_ARMOR, 0}},
		{AT_SABBIA_GMA, AT_ACCORDO_ROTTO, AT_SABBIA_GMA, AT_MORTO, PEND},
		{AT_SCALA, AT_ACCORDO_ROTTO, AT_EVOCA, AT_SABBIA_GMA, AT_MORTO, PEND},
		0, -1, EN_ECO, "La sabbia suona un accordo che conosci", 0},
	[EN_ROVESCIO] = {"Il Rovescio", 1600, 34, 14, 10, 1000, 200, G_X_ROVESCIO_IDLE0, G_I_ROVESCIO, G_FE_ROVESCIO0,
		128,
		{{50, 56, 26, 16, Z_WEAK, 0}, {40, 20, 50, 34, Z_NORMAL, 0}, {26, 8, 76, 12, Z_ARMOR, 0}},
		{AT_LANCETTE, AT_CAPOVOLTA, AT_CADUTA, AT_LANCETTE, AT_ULTIMO, PEND},
		{AT_CADUTA, AT_CAPOVOLTA, AT_EVOCA, AT_LANCETTE, AT_ULTIMO, PEND},
		G_X_ROVESCIO2_IDLE0, 0, EN_INGRANAGGIO, "La Clessidra gira più in fretta!", "Il collo di vetro si incrina!"},
};

/* ---------------------------------------------------------------- hero helpers */
int hero_has_passive(int h, int ps) {
	for (int i = 0; i < TREE_NODES; ++i)
		if (tree_of(h)[i].passive == ps && (S.hero[h].tree >> i & 1)) return 1;
	return 0;
}

int hero_has_skill(int h, int sk) {
	for (int i = 0; i < TREE_NODES; ++i)
		if (tree_of(h)[i].skill == sk && (S.hero[h].tree >> i & 1)) return 1;
	return 0;
}

int hero_stat(int h, int st) {
	const Hero *H = &S.hero[h];
	int v = hd(h)->base[st] + hd(h)->grow[st] * (H->level - 1) / 10;
	v += H->alloc[st] * (st == ST_HP ? 6 : 1);
	for (int i = 0; i < 3; ++i)
		if (H->vetrini[i] >= 0) v += VETRINO[(int)H->vetrini[i]].bonus[st];
	if (st == ST_HP && hero_has_passive(h, PS_SPALLE)) v += v * 15 / 100;
	return v;
}

int hero_maxhp(int h) { return hero_stat(h, ST_HP); }

int hero_lume_cap(int h) { return 2 + S.hero[h].level / 2; }

int hero_lume_used(int h) {
	int n = 0;
	for (int v = 0; v < VT_COUNT; ++v)
		if (S.hero[h].riflessi >> v & 1) n += VETRINO[v].lume;
	return n;
}

int hero_has_effect(int h, int vt) {
	const Hero *H = &S.hero[h];
	for (int i = 0; i < 3; ++i)
		if (H->vetrini[i] == vt) return 1;
	return (H->riflessi >> vt) & 1;
}

int exp_to_next(int level) { return 30 + level * level * 12; }

void hero_init(int h) {
	Hero *H = &S.hero[h];
	memzero(H, sizeof(*H));
	H->level = 1;
	for (int i = 0; i < 3; ++i) H->vetrini[i] = -1;
	for (int i = 0; i < TREE_NODES; ++i)
		if (tree_of(h)[i].cost == 0) H->tree |= 1u << i;
	H->hp = hero_maxhp(h);
}

void party_heal_full(void) {
	for (int h = 0; h < H_COUNT; ++h) S.hero[h].hp = hero_maxhp(h);
	S.items[IT_AMPOLLA] = S.flask_max;
}
