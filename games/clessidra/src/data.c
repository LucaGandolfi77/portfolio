/* CLESSIDRA - all the numbers and names of Act I. */
#include "game.h"

const HeroDef HERO[H_COUNT] = {
	{"Tessa", "Soffiatrice", 24, {90, 14, 6, 11, 5}, {90, 15, 8, 8, 5}, G_PT_TESSA, G_I_TESSA, G_B_TESSA_IDLE0,
		G_F_TESSA_D0},
	{"Bruno", "Campanaro", 28, {120, 12, 9, 7, 4}, {120, 12, 12, 5, 4}, G_PT_BRUNO, G_I_BRUNO, G_B_BRUNO_IDLE0,
		G_F_BRUNO_D0},
	{"Ninì", "Lettrice di sabbia", 15, {75, 10, 5, 14, 8}, {70, 9, 6, 10, 8}, G_PT_NINI, G_I_NINI, G_B_NINI_IDLE0,
		G_F_NINI_D0},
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
};

const TreeNode TREE[H_COUNT][TREE_NODES] = {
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
};

#define PEND 0xFF
const EnemyDef ENEMY[EN_COUNT] = {
	{"Scheggione", 56, 12, 6, 6, 18, 40, G_E_CRAB_IDLE0, G_I_CRAB, 64,
		{{22, 34, 24, 10, Z_WEAK, 0}, {14, 14, 38, 16, Z_ARMOR, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_CHELA, AT_PIZZICO, PEND}, {PEND}},
	{"Mantice", 55, 14, 3, 15, 20, 30, G_E_BIRD_IDLE0, G_I_BIRD, 64,
		{{20, 30, 12, 12, Z_WEAK, 0}, {2, 16, 16, 10, Z_ARMOR, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_PICCHIATA, AT_PICCHIATA, AT_RAFFICA, PEND}, {PEND}},
	{"Fuso", 85, 16, 6, 9, 26, 45, G_E_LIZARD_IDLE0, G_I_LIZARD, 64,
		{{44, 26, 18, 14, Z_WEAK, 1}, {6, 24, 22, 14, Z_NORMAL, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_CODA, AT_MORSO, PEND}, {PEND}},
	{"Cantore Perduto", 300, 19, 8, 12, 120, 80, G_E_SINGER_IDLE0, G_I_SINGER, 64,
		{{22, 14, 14, 12, Z_WEAK, 0}, {16, 30, 30, 30, Z_NORMAL, 0}, {0, 0, 0, 0, 0, 0}},
		{AT_VALZER, AT_LAMENTO, AT_VALZER, PEND}, {PEND}},
	{"Sagrestano di Sabbia", 800, 21, 8, 8, 400, 140, G_X_SEXTON_IDLE0, G_I_SEXTON, 128,
		{{8, 58, 40, 46, Z_WEAK, 0}, {54, 8, 40, 40, Z_NORMAL, 0}, {54, 52, 62, 70, Z_ARMOR, 0}},
		{AT_TRE, AT_BATTACCHIO, AT_TRE, PEND}, {AT_LUNGO, AT_CONTRATTEMPO, AT_EVOCA, AT_TRE, AT_BATTACCHIO, PEND}},
};

/* ---------------------------------------------------------------- hero helpers */
int hero_has_passive(int h, int ps) {
	for (int i = 0; i < TREE_NODES; ++i)
		if (TREE[h][i].passive == ps && (S.hero[h].tree >> i & 1)) return 1;
	return 0;
}

int hero_has_skill(int h, int sk) {
	for (int i = 0; i < TREE_NODES; ++i)
		if (TREE[h][i].skill == sk && (S.hero[h].tree >> i & 1)) return 1;
	return 0;
}

int hero_stat(int h, int st) {
	const Hero *H = &S.hero[h];
	int v = HERO[h].base[st] + HERO[h].grow[st] * (H->level - 1) / 10;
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
		if (TREE[h][i].cost == 0) H->tree |= 1u << i;
	H->hp = hero_maxhp(h);
}

void party_heal_full(void) {
	for (int h = 0; h < H_COUNT; ++h) S.hero[h].hp = hero_maxhp(h);
	S.items[IT_AMPOLLA] = S.flask_max;
}
