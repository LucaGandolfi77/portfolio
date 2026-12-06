/* CLESSIDRA - party menu: stats and attribute points, skill trees, Vetrini and Reflections, options. */
#include "game.h"

#define SLOT_PORTRAIT 896
static int cur_hero;

static const char *const STAT_NAMES[ST_COUNT] = {"Vigore (PV)", "Forza", "Tempra", "Agilità", "Fortuna"};

static void header(const char *title) {
	txt_fill(0, 0, 240, 160, C_NAVY);
	txt_fill(0, 14, 240, 1, C_BORDER);
	txt_draw(6, 3, title, C_GOLD);
	txt_draw(150, 3, "L/R eroe  B esci", C_GREY);
}

static int switch_hero(void) {
	if (key_hit & KEY_R) { cur_hero = (cur_hero + 1) % S.party_n; sfx(SFX_MOVE); return 1; }
	if (key_hit & KEY_L) { cur_hero = (cur_hero + S.party_n - 1) % S.party_n; sfx(SFX_MOVE); return 1; }
	return 0;
}

static void portrait(void) {
	obj_begin();
	spr_load(HERO[cur_hero].portrait, SLOT_PORTRAIT);
	obj_spr(172, 18, HERO[cur_hero].portrait, SLOT_PORTRAIT, 0, OBJ_PRIO(0));
}

/* ---------------------------------------------------------------- stats */
static void stats_screen(void) {
	int sel = 0;
	for (;;) {
		Hero *H = &S.hero[cur_hero];
		header("Stato");
		portrait();
		int x = txt_draw(8, 20, HERO[cur_hero].name, C_WHITE);
		txt_draw(x + 6, 20, HERO[cur_hero].job, C_LGREY);
		x = txt_draw(8, 31, "Età", C_LGREY);
		txt_drawn(x + 4, 31, HERO[cur_hero].age, C_WHITE);
		x = txt_draw(48, 31, "Livello", C_LGREY);
		txt_drawn(x + 4, 31, H->level, C_WHITE);
		x = txt_draw(8, 42, "Esp.", C_LGREY);
		x = txt_drawn(x + 4, 42, H->exp, C_WHITE);
		x = txt_draw(x + 2, 42, "/", C_LGREY);
		txt_drawn(x + 2, 42, exp_to_next(H->level), C_WHITE);
		x = txt_draw(8, 53, "PV", C_LGREY);
		x = txt_drawn(x + 4, 53, H->hp, C_WHITE);
		x = txt_draw(x + 2, 53, "/", C_LGREY);
		txt_drawn(x + 2, 53, hero_maxhp(cur_hero), C_WHITE);
		for (int s = 0; s < ST_COUNT; ++s) {
			int y = 70 + s * 12;
			txt_draw(18, y, STAT_NAMES[s], s == sel ? C_YELLOW : C_WHITE);
			txt_drawn(100, y, hero_stat(cur_hero, s), C_WHITE);
			if (H->alloc[s]) { txt_draw(122, y, "+", C_GREEN); txt_drawn(128, y, H->alloc[s], C_GREEN); }
			if (s == sel) txt_draw(8, y, "}", C_GOLD);
		}
		x = txt_draw(8, 134, "Punti attributo:", C_LGREY);
		txt_drawn(x + 4, 134, H->attr_points, H->attr_points ? C_YELLOW : C_GREY);
		txt_draw(8, 146, "A: assegna un punto (Vigore = +6 PV)", C_GREY);
		frame();
		if (switch_hero()) continue;
		if (key_rep & KEY_UP) { sel = (sel + ST_COUNT - 1) % ST_COUNT; sfx(SFX_MOVE); }
		if (key_rep & KEY_DOWN) { sel = (sel + 1) % ST_COUNT; sfx(SFX_MOVE); }
		if (key_hit & KEY_A) {
			if (H->attr_points) {
				int before = hero_maxhp(cur_hero);
				--H->attr_points;
				++H->alloc[sel];
				H->hp += hero_maxhp(cur_hero) - before;
				sfx(SFX_OK);
			} else sfx(SFX_MISS);
		}
		if (key_hit & KEY_B) { sfx(SFX_CANCEL); return; }
	}
}

/* ---------------------------------------------------------------- skill tree */
static void line(int x0, int y0, int x1, int y1, int c) {
	/* L-shaped connector */
	int ym = (y0 + y1) / 2;
	txt_fill(x0, y0 < ym ? y0 : ym, 1, (ym > y0 ? ym - y0 : y0 - ym) + 1, c);
	txt_fill(x0 < x1 ? x0 : x1, ym, (x1 > x0 ? x1 - x0 : x0 - x1) + 1, 1, c);
	txt_fill(x1, ym < y1 ? ym : y1, 1, (y1 > ym ? y1 - ym : ym - y1) + 1, c);
}

static void tree_screen(void) {
	int sel = 0;
	for (;;) {
		Hero *H = &S.hero[cur_hero];
		const TreeNode *T = TREE[cur_hero];
		header("Abilità");
		obj_begin();
		int x = txt_draw(8, 18, HERO[cur_hero].name, C_WHITE);
		x = txt_draw(x + 8, 18, "Punti abilità:", C_LGREY);
		txt_drawn(x + 4, 18, H->skill_points, H->skill_points ? C_YELLOW : C_GREY);
		for (int i = 0; i < TREE_NODES; ++i)
			if (T[i].parent >= 0) {
				const TreeNode *P = &T[T[i].parent];
				line(P->x + 20, P->y + 9, T[i].x + 20, T[i].y - 1, (H->tree >> i & 1) ? C_GOLD : C_GREY);
			}
		for (int i = 0; i < TREE_NODES; ++i) {
			int got = H->tree >> i & 1;
			int avail = !got && (T[i].parent < 0 || (H->tree >> T[i].parent & 1));
			int bx = T[i].x - 18, by = T[i].y - 1, bw = 76;
			txt_fill(bx, by, bw, 11, i == sel ? C_NAVY2 : C_INK);
			if (i == sel) { txt_fill(bx, by, bw, 1, C_YELLOW); txt_fill(bx, by + 10, bw, 1, C_YELLOW); }
			const char *nm = T[i].name;
			txt_draw(bx + 3, by + 2, nm, got ? C_GOLD : avail ? C_WHITE : C_GREY);
		}
		const TreeNode *N = &T[sel];
		const char *desc = N->skill ? SKILL[N->skill].desc : N->desc;
		txt_fill(0, 128, 240, 32, C_NAVY2);
		txt_wrap(6, 130, 228, desc, C_LGREY, 9, 2, 999);
		int got = H->tree >> sel & 1;
		if (got) txt_draw(6, 150, "Sbloccata", C_GOLD);
		else {
			x = txt_draw(6, 150, "Costo:", C_LGREY);
			txt_drawn(x + 4, 150, N->cost, C_WHITE);
			txt_draw(60, 150, N->skill ? "Tecnica" : "Passiva", C_LGREY);
			txt_draw(120, 150, "A: sblocca", C_GREY);
		}
		frame();
		if (switch_hero()) continue;
		if (key_rep & (KEY_RIGHT | KEY_DOWN)) { sel = (sel + 1) % TREE_NODES; sfx(SFX_MOVE); }
		if (key_rep & (KEY_LEFT | KEY_UP)) { sel = (sel + TREE_NODES - 1) % TREE_NODES; sfx(SFX_MOVE); }
		if (key_hit & KEY_A && !got) {
			int parent_ok = N->parent < 0 || (H->tree >> N->parent & 1);
			if (parent_ok && H->skill_points >= N->cost) {
				H->skill_points -= N->cost;
				H->tree |= 1u << sel;
				sfx(SFX_LEVEL);
				if (N->passive == PS_SPALLE) H->hp = hero_maxhp(cur_hero);
			} else sfx(SFX_MISS);
		}
		if (key_hit & KEY_B) { sfx(SFX_CANCEL); return; }
	}
}

/* ---------------------------------------------------------------- Vetrini */
static int owner_of(int v) {
	for (int h = 0; h < S.party_n; ++h)
		for (int k = 0; k < 3; ++k)
			if (S.hero[h].vetrini[k] == v) return h;
	return -1;
}

static void vetrini_screen(void) {
	int slot = 0, sel = 0, mode = 0; /* mode 0 = pick slot, 1 = pick Vetrino */
	for (;;) {
		Hero *H = &S.hero[cur_hero];
		header("Vetrini");
		obj_begin();
		txt_draw(8, 18, HERO[cur_hero].name, C_WHITE);
		for (int k = 0; k < 3; ++k) {
			int y = 30 + k * 11;
			int v = H->vetrini[k];
			txt_draw(18, y, v >= 0 ? VETRINO[v].name : "- vuoto -", (mode == 0 && k == slot) ? C_YELLOW : v >= 0 ? C_WHITE : C_GREY);
			if (mode == 0 && k == slot) txt_draw(8, y, "}", C_GOLD);
			if (v >= 0) {
				int w = S.vt_wins[v];
				txt_draw(150, y, w >= 4 ? "appreso" : "", C_GOLD);
				if (w < 4) { int x = txt_drawn(150, y, w, C_LGREY); txt_draw(x + 1, y, "/4 vittorie", C_LGREY); }
			}
		}
		txt_fill(0, 64, 240, 1, C_BORDER);
		int list[VT_COUNT], n = 0;
		for (int v = 0; v < VT_COUNT; ++v)
			if (S.vetrini_owned >> v & 1) list[n++] = v;
		for (int i = 0; i < n; ++i) {
			int v = list[i], y = 68 + i * 9;
			int o = owner_of(v);
			int col = (mode == 1 && i == sel) ? C_YELLOW : C_WHITE;
			txt_draw(18, y, VETRINO[v].name, col);
			if (o >= 0) txt_draw(130, y, HERO[o].name, C_LGREY);
			if (S.vt_wins[v] >= 4) txt_draw(170, y, "`", C_GOLD);
			if (mode == 1 && i == sel) txt_draw(8, y, "}", C_GOLD);
		}
		const char *desc = mode == 1 && n ? VETRINO[list[sel]].desc : (H->vetrini[slot] >= 0 ? VETRINO[(int)H->vetrini[slot]].desc : "Scegli uno slot, poi un Vetrino. A: equipaggia  SELECT: togli");
		txt_fill(0, 146, 240, 14, C_NAVY2);
		txt_draw(6, 149, desc, C_LGREY);
		frame();
		if (switch_hero()) { mode = 0; continue; }
		if (mode == 0) {
			if (key_rep & KEY_UP) { slot = (slot + 2) % 3; sfx(SFX_MOVE); }
			if (key_rep & KEY_DOWN) { slot = (slot + 1) % 3; sfx(SFX_MOVE); }
			if (key_hit & KEY_SELECT) { H->vetrini[slot] = -1; sfx(SFX_CANCEL); }
			if (key_hit & KEY_A && n) { mode = 1; sel = 0; sfx(SFX_OK); }
			if (key_hit & KEY_B) { sfx(SFX_CANCEL); return; }
		} else {
			if (key_rep & KEY_UP) { sel = (sel + n - 1) % n; sfx(SFX_MOVE); }
			if (key_rep & KEY_DOWN) { sel = (sel + 1) % n; sfx(SFX_MOVE); }
			if (key_hit & KEY_B) { mode = 0; sfx(SFX_CANCEL); }
			if (key_hit & KEY_A) {
				int v = list[sel];
				int before = hero_maxhp(cur_hero);
				/* take it from whoever has it */
				for (int h = 0; h < H_COUNT; ++h)
					for (int k = 0; k < 3; ++k)
						if (S.hero[h].vetrini[k] == v) S.hero[h].vetrini[k] = -1;
				H->vetrini[slot] = v;
				int after = hero_maxhp(cur_hero);
				H->hp += after - before;
				if (H->hp > after) H->hp = after;
				if (H->hp < 1) H->hp = 1;
				sfx(SFX_OK);
				mode = 0;
			}
		}
	}
}

/* ---------------------------------------------------------------- Reflections */
static void riflessi_screen(void) {
	int sel = 0;
	for (;;) {
		Hero *H = &S.hero[cur_hero];
		header("Riflessi");
		obj_begin();
		int x = txt_draw(8, 18, HERO[cur_hero].name, C_WHITE);
		x = txt_draw(x + 8, 18, "Lume:", C_LGREY);
		x = txt_drawn(x + 4, 18, hero_lume_used(cur_hero), C_WHITE);
		x = txt_draw(x + 2, 18, "/", C_LGREY);
		txt_drawn(x + 2, 18, hero_lume_cap(cur_hero), C_YELLOW);
		int list[VT_COUNT], n = 0;
		for (int v = 0; v < VT_COUNT; ++v)
			if (S.vt_wins[v] >= 4) list[n++] = v;
		if (!n) {
			txt_wrap(8, 40, 224, "Nessun effetto appreso. Vinci 4 battaglie con un Vetrino equipaggiato: il suo effetto diventa un Riflesso, che chiunque può usare spendendo Lume.", C_LGREY, 10, 6, 999);
		}
		for (int i = 0; i < n; ++i) {
			int v = list[i], y = 32 + i * 11;
			int on = H->riflessi >> v & 1;
			txt_draw(18, y, VETRINO[v].name, i == sel ? C_YELLOW : C_WHITE);
			txt_drawn(140, y, VETRINO[v].lume, C_LGREY);
			txt_draw(150, y, "Lume", C_LGREY);
			txt_draw(186, y, on ? "attivo" : "-", on ? C_GREEN : C_GREY);
			if (i == sel) txt_draw(8, y, "}", C_GOLD);
		}
		if (n) {
			txt_fill(0, 146, 240, 14, C_NAVY2);
			txt_draw(6, 149, VETRINO[list[sel]].desc, C_LGREY);
		}
		frame();
		if (switch_hero()) continue;
		if (n && (key_rep & KEY_UP)) { sel = (sel + n - 1) % n; sfx(SFX_MOVE); }
		if (n && (key_rep & KEY_DOWN)) { sel = (sel + 1) % n; sfx(SFX_MOVE); }
		if (n && (key_hit & KEY_A)) {
			int v = list[sel];
			if (H->riflessi >> v & 1) { H->riflessi &= ~(1u << v); sfx(SFX_CANCEL); }
			else if (hero_lume_used(cur_hero) + VETRINO[v].lume <= hero_lume_cap(cur_hero)) { H->riflessi |= 1u << v; sfx(SFX_OK); }
			else sfx(SFX_MISS);
		}
		if (key_hit & KEY_B) { sfx(SFX_CANCEL); return; }
	}
}

/* ---------------------------------------------------------------- options */
static void options_screen(void) {
	for (;;) {
		header("Opzioni");
		obj_begin();
		txt_draw(18, 30, "Tempismo facilitato:", C_WHITE);
		txt_draw(130, 30, S.easy_timing ? "SÌ" : "NO", S.easy_timing ? C_GREEN : C_LGREY);
		txt_wrap(8, 50, 224, "Allarga le finestre di schivata, parata e salto e rallenta gli anelli delle tecniche. A: cambia.", C_LGREY, 10, 4, 999);
		int x = txt_draw(8, 100, "Tempo di gioco:", C_LGREY);
		x = txt_drawn(x + 4, 100, S.play_minutes / 60, C_WHITE);
		x = txt_draw(x, 100, "h ", C_WHITE);
		txt_drawn(x, 100, S.play_minutes % 60, C_WHITE);
		frame();
		if (key_hit & KEY_A) { S.easy_timing ^= 1; sfx(SFX_OK); }
		if (key_hit & KEY_B) { sfx(SFX_CANCEL); return; }
	}
}

void party_menu(void) {
	static const char *const items[] = {"Stato", "Abilità", "Vetrini", "Riflessi", "Opzioni", "Esci"};
	int sel = 0;
	cur_hero = 0;
	obj_begin();
	for (;;) {
		txt_fill(0, 0, 240, 160, C_NAVY);
		txt_draw(8, 6, "CLESSIDRA", C_GOLD);
		txt_draw(8, 16, "La Ventinovesima Carovana", C_LGREY);
		for (int h = 0; h < S.party_n; ++h) {
			Hero *H = &S.hero[h];
			int y = 40 + h * 30;
			txt_draw(100, y, HERO[h].name, C_WHITE);
			int x = txt_draw(100, y + 10, "Lv", C_LGREY);
			txt_drawn(x + 3, y + 10, H->level, C_WHITE);
			txt_bar(140, y + 11, 50, 5, H->hp, hero_maxhp(h), C_GREEN);
			txt_drawn(194, y + 9, H->hp, C_WHITE);
			if (H->attr_points || H->skill_points) txt_draw(100, y + 19, "punti da spendere!", C_YELLOW);
		}
		int x = txt_draw(100, 134, "Ampolle", C_LGREY);
		x = txt_drawn(x + 4, 134, S.items[IT_AMPOLLA], C_WHITE);
		x = txt_draw(x + 1, 134, "/", C_LGREY);
		txt_drawn(x + 1, 134, S.flask_max, C_WHITE);
		x = txt_draw(100, 145, "Sale vivo", C_LGREY);
		txt_drawn(x + 4, 145, S.items[IT_SALE], C_WHITE);
		int c = menu_choice(6, 36, 84, items, 6, sel);
		if (c < 0 || c == 5) break;
		sel = c;
		switch (c) {
		case 0: stats_screen(); break;
		case 1: tree_screen(); break;
		case 2: vetrini_screen(); break;
		case 3: riflessi_screen(); break;
		case 4: options_screen(); break;
		}
		obj_begin();
	}
	txt_clear();
	obj_begin();
	frame();
}
