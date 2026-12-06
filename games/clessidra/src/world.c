/* CLESSIDRA - the map of the Still Sea and the camp (Bivacco) with the bonds between companions. */
#include "field.h"

typedef struct { const char *name; const char *hint; u8 x, y; s8 zone; } Node;
static const Node NODES[] = {
	{"Vetraria", "Non si torna indietro.", 79, 122, -1},
	{"Spiaggia dei Cocci", "Dove si è spezzata la Lanterna.", 116, 106, Z_BEACH},
	{"Canneto Sonoro", "Canne che fischiano tutte un La.", 158, 98, Z_REEDS},
	{"Relitto della Diciottesima", "Facoltativo. Qualcuno canta.", 74, 80, Z_WRECK},
	{"Varco delle Campane", "Una torre caduta sbarra il passo.", 130, 62, Z_GAP},
	{"Monte Rovescio", "La Clessidra. (Atto II)", 125, 18, -2},
};
#define NNODES 6

static int unlocked(int i) {
	switch (i) {
	case 0: return 1;
	case 1: return 1;
	case 2: return flag(F_BRUNO_JOINED);
	case 3: case 4: return flag(F_NINI_JOINED);
	case 5: return flag(F_BOSS_BEATEN);
	}
	return 0;
}

static void draw_bar(int i) {
	txt_fill(0, 136, 240, 24, C_NAVY);
	txt_fill(0, 136, 240, 1, C_BORDER);
	txt_draw(6, 139, NODES[i].name, C_GOLD);
	txt_draw(6, 149, NODES[i].hint, C_LGREY);
	txt_draw(236 - txt_width("SELECT bivacco"), 139, "SELECT bivacco", C_GREY);
	txt_draw(236 - txt_width("START gruppo"), 149, "START gruppo", C_GREY);
}

int worldmap(void) {
	bg_image(bg_worldmap_tiles, BG_WORLDMAP_NTILES, bg_worldmap_map, BG_WORLDMAP_ROWS, bg_worldmap_pal);
	music_play(MUS_FIELD);
	static int cur = 1;
	if (cur == 0 || !unlocked(cur)) cur = 1;
	spr_load(G_F_TESSA_D0, 0);
	spr_load(G_U_CURSOR, 16);
	txt_clear();
	draw_bar(cur);
	int mx = NODES[cur].x << 8, my = NODES[cur].y << 8;
	obj_begin();
	frame();
	fade_in(3);
	for (;;) {
		obj_begin();
		int tx = NODES[cur].x << 8, ty = NODES[cur].y << 8;
		mx += (tx - mx) / 4;
		my += (ty - my) / 4;
		obj_put((mx >> 8) - 8, (my >> 8) - 28, 16, 32, 0, 0, OBJ_PRIO(1));
		for (int i = 0; i < NNODES; ++i)
			if (unlocked(i) && ((g_frame >> 4) & 1 || i != cur)) obj_put(NODES[i].x - 4, NODES[i].y - 2, 8, 8, 16, 0, OBJ_PRIO(1));
		frame();
		u16 k = key_rep & 0xF0;
		if (k) {
			int best = -1, bestd = 1 << 30;
			for (int i = 0; i < NNODES; ++i) {
				if (i == cur || !unlocked(i)) continue;
				int dx = NODES[i].x - NODES[cur].x, dy = NODES[i].y - NODES[cur].y;
				int ok = (k & KEY_LEFT && dx < 0 && -dx >= (dy < 0 ? -dy : dy) / 2) ||
					(k & KEY_RIGHT && dx > 0 && dx >= (dy < 0 ? -dy : dy) / 2) ||
					(k & KEY_UP && dy < 0 && -dy >= (dx < 0 ? -dx : dx) / 2) ||
					(k & KEY_DOWN && dy > 0 && dy >= (dx < 0 ? -dx : dx) / 2);
				int d = dx * dx + dy * dy;
				if (ok && d < bestd) { bestd = d; best = i; }
			}
			if (best >= 0) { cur = best; sfx(SFX_MOVE); draw_bar(cur); }
		}
		if (key_hit & KEY_A) {
			if (NODES[cur].zone >= 0) {
				sfx(SFX_OK);
				fade_out(3);
				obj_begin();
				txt_clear();
				bg_hide();
				frame();
				return NODES[cur].zone;
			}
			sfx(SFX_MISS);
			if (NODES[cur].zone == -1) dialog(W_TESSA, "Vetraria è dietro di noi. Davanti c'è solo il Monte.");
			else dialog(W_NINI, "Il Monte è ancora lontano. La sabbia dice: non ancora. (Atto II, prossimamente)");
			draw_bar(cur);
		}
		if (key_hit & KEY_SELECT) {
			fade_out(3);
			obj_begin();
			camp();
			bg_image(bg_worldmap_tiles, BG_WORLDMAP_NTILES, bg_worldmap_map, BG_WORLDMAP_ROWS, bg_worldmap_pal);
			spr_load(G_F_TESSA_D0, 0);
			spr_load(G_U_CURSOR, 16);
			txt_clear();
			draw_bar(cur);
			music_play(MUS_FIELD);
			frame();
			fade_in(3);
		}
		if (key_hit & KEY_START) {
			party_menu();
			txt_clear();
			spr_load(G_F_TESSA_D0, 0);
			spr_load(G_U_CURSOR, 16);
			draw_bar(cur);
		}
	}
}

/* ---------------------------------------------------------------- camp */
static void bond_scene(int h) {
	int lv = S.bond[h] + 1;
	if (h == H_BRUNO) {
		switch (lv) {
		case 1:
			dialog(W_BRUNO, "Sai perché i campanari contano i rintocchi ad alta voce? Perché la campana non sbaglia mai, siamo noi che perdiamo il conto.");
			dialog(W_TESSA, "E tu non lo perdi mai?");
			dialog(W_BRUNO, "Una volta. Il giorno che si è fatta vetro Ilde, la mia Ilde. Avevo contato fino a undici e poi più niente.");
			dialog(W_BRUNO, "Tieni. Un pezzo di vetro che ho trovato sulla Spiaggia. Se lo tieni vicino quando suono, lo senti vibrare.");
			S.vetrini_owned |= 1u << VT_CANTANTE;
			toast("Vetrino: Vetro Cantante");
			break;
		case 2: {
			dialog(W_TESSA, "Bruno, quanti anni hai?");
			dialog(W_BRUNO, "Ventotto. Per ora.");
			dialog(W_TESSA, "Per ora?");
			dialog(W_BRUNO, "Il mio compleanno è fra due lune. Ventinove. Il numero dell'anno scorso.");
			static const char *const opts[] = {"\"Ci arriveremo prima.\"", "\"Perché sei partito?\""};
			int c = menu_choice(60, 40, 120, opts, 2, 0);
			if (c == 0) {
				dialog(W_BRUNO, "Mi piace come lo dici. Come se fosse una cosa che si può fare. Va bene, ci arriveremo prima.");
				++S.hope;
			} else {
				dialog(W_BRUNO, "Perché preferisco diventare vetro camminando che seduto in campanile ad aspettare.");
			}
			break;
		}
		default:
			dialog(W_BRUNO, "Ho scritto il tuo nome sulla campana, Tessa. Col coltello, sotto il bordo. Così chi la trova sa che siamo passati in due.");
			dialog(W_TESSA, "In tre.");
			dialog(W_BRUNO, "In tre. Ninì non ha un cognome da incidere, però. Le inventeremo un cognome.");
			++S.hope;
			break;
		}
	} else {
		switch (lv) {
		case 1:
			dialog(W_NINI, "Stringi la sabbia. No, più forte. Senti niente?");
			dialog(W_TESSA, "Sabbia. Calda.");
			dialog(W_NINI, "Io sento un uomo che chiede dove ha messo le chiavi. Da tre anni. Le cerca ancora.");
			dialog(W_NINI, "Gli rispondo sempre: nella tasca sinistra. Non mi sente. Ma mi sembra giusto rispondergli.");
			break;
		case 2:
			dialog(W_NINI, "Tessa, se un giorno la sabbia dicesse qualcosa su di me, tu vorresti saperlo? Anche se fosse brutto?");
			{
				static const char *const opts[] = {"\"Sì. Sempre.\"", "\"Solo se lo vuoi tu.\""};
				int c = menu_choice(60, 40, 120, opts, 2, 0);
				if (c == 0) dialog(W_NINI, "Allora te lo dirò per prima. Promesso su un granello.");
				else { dialog(W_NINI, "...Nessuno mi aveva mai chiesto cosa volessi io. Grazie."); ++S.hope; }
			}
			++S.items[IT_SALE];
			toast("Ninì ti dà un Sale vivo");
			break;
		default:
			dialog(W_NINI, "Ho deciso il mio cognome. Ninì Arcà. Come te. Tanto il tuo maestro non c'è più a lamentarsi.");
			dialog(W_TESSA, "Gli sarebbe piaciuto. Diceva sempre che il vetro buono si fa in due.");
			++S.hope;
			break;
		}
	}
	++S.bond[h];
}

static void camp_draw(void) {
	obj_begin();
	static const s16 X[3] = {58, 152, 104}, Y[3] = {64, 66, 74};
	for (int h = 0; h < S.party_n; ++h) {
		int pose = (g_frame >> 5) & 1;
		obj_put(X[h], Y[h], 32, 32, h * 32 + pose * 0, h == 1 ? OBJ_HFLIP : 0, OBJ_PRIO(1));
	}
}

void camp(void) {
	set_flag(F_CAMP_SEEN);
	bg_image(bg_camp_tiles, BG_CAMP_NTILES, bg_camp_map, BG_CAMP_ROWS, bg_camp_pal);
	music_play(MUS_CAMP);
	for (int h = 0; h < S.party_n; ++h) spr_load(HERO[h].battle_base + P_IDLE0, h * 32);
	txt_clear();
	camp_draw();
	frame();
	fade_in(3);
	for (;;) {
		const char *items[6];
		int ids[6], n = 0;
		if (S.party_n >= 2) { items[n] = "Parla con Bruno"; ids[n++] = 0; }
		if (S.party_n >= 3) { items[n] = "Parla con Ninì"; ids[n++] = 1; }
		items[n] = "Riposa e salva"; ids[n++] = 2;
		items[n] = "Gruppo"; ids[n++] = 3;
		items[n] = "Riparti"; ids[n++] = 4;
		txt_fill(0, 112, 240, 48, C_NAVY);
		txt_fill(0, 112, 240, 1, C_BORDER);
		txt_draw(6, 116, "Bivacco", C_GOLD);
		txt_draw(6, 128, "Legami:", C_LGREY);
		if (S.party_n >= 2) { txt_draw(48, 128, "Bruno", C_WHITE); txt_drawn(80, 128, S.bond[H_BRUNO], C_GOLD); }
		if (S.party_n >= 3) { txt_draw(48, 138, "Ninì", C_WHITE); txt_drawn(80, 138, S.bond[H_NINI], C_GOLD); }
		txt_draw(6, 150, "Dopo ogni vittoria c'è qualcosa da dirsi.", C_GREY);
		camp_draw();
		int c = menu_choice(140, 4, 96, items, n, 0);
		camp_draw();
		if (c < 0 || ids[c] == 4) break;
		int id = ids[c];
		if (id == 0 || id == 1) {
			int h = id == 0 ? H_BRUNO : H_NINI;
			txt_fill(0, 112, 240, 48, C_CLEAR);
			if (S.bond[h] >= 3) dialog(h == H_BRUNO ? W_BRUNO : W_NINI, h == H_BRUNO ? "Domani si cammina. Dormi, Tessa. Conto io le stelle." : "Shh. Sto ascoltando la sabbia. Racconta di un pescatore che rideva sempre.");
			else if (S.bond_talked >> h & 1) dialog(h == H_BRUNO ? W_BRUNO : W_NINI, h == H_BRUNO ? "Ne parliamo dopo la prossima battaglia. Adesso guardo il fuoco." : "Dopo. Prima voglio vedere ancora un po' di strada.");
			else { bond_scene(h); S.bond_talked |= 1 << h; }
		} else if (id == 2) {
			party_heal_full();
			save_write();
			sfx(SFX_HEAL);
			toast("Riposati. Partita salvata.");
		} else if (id == 3) {
			party_menu();
			for (int h = 0; h < S.party_n; ++h) spr_load(HERO[h].battle_base + P_IDLE0, h * 32);
			txt_clear();
		}
	}
	fade_out(3);
	obj_begin();
	txt_clear();
	bg_hide();
	frame();
}
