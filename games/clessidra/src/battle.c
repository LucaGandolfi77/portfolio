/* CLESSIDRA - reactive turn-based battle.
 *
 * Turn order from an initiative counter; heroes spend Fiato on timed techniques,
 * enemies telegraph fixed, learnable attacks that the player dodges (A), parries (B)
 * or jumps (Up). Free aim (Mira) shoots glass shards at weak points; the Crepa gauge
 * breaks enemies. Each hero has a class mechanic: Heat, Bell notes, Grains of sand.
 */
#include "game.h"

/* ---------------------------------------------------------------- VRAM slots */
#define SLOT_HERO(i) ((i) * 32)
#define SLOT_ICON(i) (736 + (i) * 8)
#define SLOT_RING 784
#define SLOT_BTN 816 /* A B L R ^ : 8 each */
#define SLOT_RETICLE 856
#define SLOT_ALERT 864 /* yellow, red, blue */
#define SLOT_SPARK 888
#define SLOT_SHARD 904
#define SLOT_CURSOR 906

#define MAX_FOES 3
#define CT_FULL 1000

typedef struct {
	u8 def, alive;
	s16 hp, maxhp;
	s16 crepa;
	u8 broken, deaf, sanded, burn;
	u8 pat, phase, revealed, bell_hits, cracked, mapped;
	s16 x, y, ox, oy;
	u8 pose, loaded_pose;
	u16 slot;
	u8 flash;
	s32 ct;
} Foe;

typedef struct {
	s16 ox, oy;
	u8 pose, loaded_pose;
	s32 ct;
	u8 temprato_used;
	u8 extra;     /* pending extra turns */
	u8 in;        /* takes part */
} HeroB;

static Foe foe[MAX_FOES];
static int nfoes;
static HeroB hb[H_COUNT];
static int is_boss, arena_id, alarm, g_won;
static int panel_dirty;
static int aim_x, aim_y;
static const s16 HX[3] = {44, 22, 56}, HY[3] = {44, 62, 78};

/* popups (floating text in the arena area) */
typedef struct { char text[20]; s16 x, y; u8 col, t; } Pop;
static Pop pops[6];
static int pops_dirty;
static char banner[40];
static int banner_t;

/* turn-order preview */
static s8 order[7];
static int norder;

/* forward decls */
static void draw(void);
static void step(int n);

/* ---------------------------------------------------------------- small helpers */
static void pop(int x, int y, const char *s, int col) {
	int best = 0;
	for (int i = 0; i < 6; ++i)
		if (pops[i].t < pops[best].t) best = i;
	Pop *p = &pops[best];
	int n = 0;
	while (s[n] && n < 19) { p->text[n] = s[n]; ++n; }
	p->text[n] = 0;
	p->x = x;
	p->y = y;
	p->col = col;
	p->t = 50;
	pops_dirty = 1;
}

static void popn(int x, int y, int v, int col) {
	char b[12];
	pop(x, y, fmt_int(b, v), col);
}

static void set_banner(const char *s, int t) {
	int n = 0;
	while (s[n] && n < 39) { banner[n] = s[n]; ++n; }
	banner[n] = 0;
	banner_t = t;
	panel_dirty = 1;
}

static int party_alive(void) {
	int n = 0;
	for (int h = 0; h < S.party_n; ++h)
		if (S.hero[h].hp > 0) ++n;
	return n;
}

static int foes_alive(void) {
	int n = 0;
	for (int i = 0; i < nfoes; ++i)
		if (foe[i].alive) ++n;
	return n;
}

static int foe_w(int i) { return ENEMY[foe[i].def].size; }
static int foe_cx(int i) { return foe[i].x + foe[i].ox + foe_w(i) / 2; }
static int foe_cy(int i) { return foe[i].y + foe[i].oy + foe_w(i) / 2; }
static int hero_cx(int h) { return HX[h] + hb[h].ox + 16; }
static int hero_cy(int h) { return HY[h] + hb[h].oy + 16; }

static int foe_gfx(int i) {
	const EnemyDef *E = &ENEMY[foe[i].def];
	if (foe[i].cracked && E->crack_gfx) return E->crack_gfx + foe[i].pose;
	return E->gfx + foe[i].pose;
}

static int hero_agi(int h) { return hero_stat(h, ST_AGI); }

/* ---------------------------------------------------------------- turn order */
static int next_actor(s32 *ctf, s32 *cth, int commit) {
	/* returns hero index (0..2) or 10+foe index */
	for (int guard = 0; guard < 2000; ++guard) {
		int best = -1;
		s32 bestv = CT_FULL - 1;
		for (int h = 0; h < S.party_n; ++h)
			if (hb[h].in && S.hero[h].hp > 0 && cth[h] > bestv) { bestv = cth[h]; best = h; }
		for (int i = 0; i < nfoes; ++i)
			if (foe[i].alive && ctf[i] > bestv) { bestv = ctf[i]; best = 10 + i; }
		if (best >= 0) {
			if (best >= 10) ctf[best - 10] -= CT_FULL;
			else cth[best] -= CT_FULL;
			return best;
		}
		for (int h = 0; h < S.party_n; ++h)
			if (S.hero[h].hp > 0) cth[h] += 40 + hero_agi(h) * 3;
		for (int i = 0; i < nfoes; ++i)
			if (foe[i].alive) {
				int a = ENEMY[foe[i].def].agi;
				if (foe[i].sanded) a /= 2;
				ctf[i] += 40 + a * 3;
			}
	}
	(void)commit;
	return 0;
}

static void compute_order(void) {
	s32 ctf[MAX_FOES], cth[H_COUNT];
	for (int i = 0; i < MAX_FOES; ++i) ctf[i] = foe[i].ct;
	for (int h = 0; h < H_COUNT; ++h) cth[h] = hb[h].ct;
	norder = 0;
	if (!party_alive() || !foes_alive()) return;
	while (norder < 7) order[norder++] = next_actor(ctf, cth, 0);
	panel_dirty = 1;
}

/* ---------------------------------------------------------------- drawing */
static int cmd_h = -1, cmd_sel; /* the command menu, while it is open */
static void draw_cmds(int h, int sel, int n);

static void draw_panel(void) {
	txt_fill(0, 112, 240, 48, C_NAVY);
	txt_fill(0, 112, 240, 1, C_BORDER);
	for (int h = 0; h < S.party_n; ++h) {
		Hero *H = &S.hero[h];
		int y = 115 + h * 15;
		int col = H->hp > 0 ? C_WHITE : C_GREY;
		txt_draw(4, y, hd(h)->name, col);
		int mh = hero_maxhp(h);
		txt_bar(34, y + 1, 44, 5, H->hp, mh, H->hp * 4 < mh ? C_RED : C_GREEN);
		txt_drawn(80, y - 1, H->hp > 0 ? H->hp : 0, col);
		/* Fiato pips */
		for (int k = 0; k < 9; ++k) txt_fill(34 + k * 5, y + 8, 4, 3, k < H->fiato ? C_CYAN : C_NAVY2);
		/* class gauge */
		int id = who(h);
		if (id == ID_TESSA) {
			txt_bar(102, y + 1, 40, 5, H->heat, 100, H->heat >= 100 ? C_YELLOW : H->heat >= 50 ? C_ORANGE : C_DRED);
			txt_draw(102, y + 6, H->heat >= 100 ? "INCAND." : H->heat >= 50 ? "Fusa" : "Calore", C_ORANGE);
		} else if (id == ID_BRUNO) {
			for (int k = 0; k < 3; ++k) {
				int n = H->notes[2 - k];
				const char *s = n == NOTE_LOW ? "G" : n == NOTE_MID ? "M" : n == NOTE_HIGH ? "A" : "-";
				txt_draw(104 + k * 10, y + 2, s, n ? C_GOLD : C_GREY);
			}
			txt_draw(134, y + 2, "~", C_GOLD);
		} else if (id == ID_OTTAVIO) {
			for (int k = 0; k < 3; ++k) txt_fill(104 + k * 8, y + 2, 5, 6, k < H->grains ? C_VIOLET : C_NAVY2);
			txt_draw(130, y + 2, "inch.", C_VIOLET);
		} else {
			for (int k = 0; k < 3; ++k) txt_draw(104 + k * 8, y + 2, "@", k < H->grains ? C_GOLD : C_NAVY2);
			if (H->debt) txt_draw(130, y + 2, "debito", C_VIOLET);
		}
		if (H->shield > 0) txt_draw(92, y + 6, "$", C_CYAN);
	}
	/* top strip: banner or turn order */
	txt_fill(0, 0, 240, 19, C_NAVY);
	txt_fill(0, 19, 240, 1, C_BORDER);
	if (banner_t > 0) {
		txt_center(6, banner, C_YELLOW);
	} else {
		txt_draw(4, 6, "Turni", C_GREY);
	}
	if (cmd_h >= 0) draw_cmds(cmd_h, cmd_sel, 5);
}

static int menu_open; /* a menu box sits in the arena: leave the arena text alone */

static void draw_pops(void) {
	if (menu_open) return;
	txt_fill(0, 20, 240, 92, C_CLEAR);
	/* life and Crepa under each enemy */
	for (int i = 0; i < nfoes; ++i) {
		if (!foe[i].alive) continue;
		const EnemyDef *E = &ENEMY[foe[i].def];
		int w = E->size == 128 ? 48 : 32;
		int x = foe[i].x + E->size / 2 - w / 2;
		int y = foe[i].y + E->size - (E->size == 128 ? 18 : 6);
		if (y > 104) y = 104;
		txt_bar(x, y, w, 4, foe[i].hp, foe[i].maxhp, foe[i].hp * 4 < foe[i].maxhp ? C_RED : C_GREEN);
		if (foe[i].broken) txt_bar(x, y + 4, w, 3, 1, 1, C_CYAN);
		else txt_bar(x, y + 4, w, 3, foe[i].crepa, E->crepa, C_LGREY);
	}
	int rx[6], ry[6], rw[6], nr = 0;
	for (int i = 0; i < 6; ++i)
		if (pops[i].t) {
			int dy = (50 - pops[i].t) / 4;
			int y = pops[i].y - dy;
			if (y < 22) y = 22; /* stay inside the arena: above it is the banner */
			int w = txt_width(pops[i].text), x = clamp(pops[i].x - w / 2, 2, 238 - w);
			/* do not write over a pop already drawn this frame */
			for (int k = 0; k < nr; ++k)
				if (x < rx[k] + rw[k] && rx[k] < x + w && y < ry[k] + 9 && ry[k] < y + 9) { y = ry[k] + 10; k = -1; }
			if (y > 102) y = 102;
			rx[nr] = x; ry[nr] = y; rw[nr] = w; ++nr;
			txt_draws(x, y, pops[i].text, pops[i].col);
		}
}

static void ensure_loaded(void) {
	for (int h = 0; h < S.party_n; ++h)
		if (hb[h].pose != hb[h].loaded_pose) {
			spr_load(hd(h)->battle_base + hb[h].pose, SLOT_HERO(h));
			hb[h].loaded_pose = hb[h].pose;
		}
	for (int i = 0; i < nfoes; ++i) {
		int g = foe_gfx(i);
		if (g != foe[i].loaded_pose) {
			spr_load(g, foe[i].slot);
			foe[i].loaded_pose = g;
		}
	}
}

/* extra sprites for the current frame (rings, cursor...), set by the callers */
typedef struct { s16 x, y; s16 gfx, slot; s16 aff; s16 scale; } Extra;
static Extra extras[12];
static int nextras;
static void extra(int x, int y, int gfx, int slot) {
	if (nextras < 12) { extras[nextras].x = x; extras[nextras].y = y; extras[nextras].gfx = gfx;
		extras[nextras].slot = slot; extras[nextras].aff = -1; ++nextras; }
}
static void extra_aff(int x, int y, int gfx, int slot, int scale) {
	if (nextras < 12) { extras[nextras].x = x; extras[nextras].y = y; extras[nextras].gfx = gfx;
		extras[nextras].slot = slot; extras[nextras].aff = 0; extras[nextras].scale = scale; ++nextras; }
}

static void draw(void) {
	ensure_loaded();
	obj_begin();
	for (int i = 0; i < nextras; ++i) {
		Extra *e = &extras[i];
		if (e->aff >= 0) {
			obj_set_aff(0, e->scale);
			obj_aff(e->x, e->y, e->gfx, e->slot, 0, OBJ_PRIO(0));
		} else {
			obj_spr(e->x, e->y, e->gfx, e->slot, 0, OBJ_PRIO(0));
		}
	}
	/* turn order icons */
	if (banner_t <= 0) {
		for (int k = 0; k < norder; ++k) {
			int a = order[k];
			int slot = a >= 10 ? SLOT_ICON(3 + (a - 10)) : SLOT_ICON(a);
			obj_put(34 + k * 20, 2, 16, 16, slot, 0, OBJ_PRIO(0));
		}
		if (norder) obj_put(34, 12, 8, 8, SLOT_CURSOR, 0, OBJ_PRIO(0));
	}
	for (int h = 0; h < S.party_n; ++h) {
		if (!hb[h].in) continue;
		int fl = 0;
		obj_spr(HX[h] + hb[h].ox, HY[h] + hb[h].oy, hd(h)->battle_base + hb[h].pose, SLOT_HERO(h), fl, OBJ_PRIO(1));
	}
	for (int i = 0; i < nfoes; ++i) {
		if (!foe[i].alive && !foe[i].flash) continue;
		if (foe[i].flash && (foe[i].flash & 2)) continue;
		obj_spr(foe[i].x + foe[i].ox, foe[i].y + foe[i].oy, foe_gfx(i), foe[i].slot, 0, OBJ_PRIO(2));
	}
	if (panel_dirty) { draw_panel(); panel_dirty = 0; }
	int any = 0;
	for (int i = 0; i < 6; ++i)
		if (pops[i].t) { --pops[i].t; any = 1; }
	if (any || pops_dirty) { draw_pops(); pops_dirty = any; }

	if (banner_t > 0 && --banner_t == 0) panel_dirty = 1;
	for (int i = 0; i < nfoes; ++i)
		if (foe[i].flash) --foe[i].flash;
	frame();
}

static void step(int n) {
	while (n-- > 0) draw();
}

/* ---------------------------------------------------------------- damage */
static int roll(int v) { return v * (90 + rndr(21)) / 100; }

static void foe_die(int i, int killer) {
	foe[i].alive = 0;
	foe[i].flash = 24;
	sfx(SFX_BREAK);
	if (killer >= 0 && hero_has_effect(killer, VT_RUBATO) && S.hero[killer].fiato < 9) ++S.hero[killer].fiato;
}

static void add_crepa(int i, int amount) {
	Foe *F = &foe[i];
	if (!F->alive || F->broken) return;
	F->crepa += amount;
	if (F->crepa >= ENEMY[F->def].crepa) {
		F->crepa = 0;
		F->broken = 1;
		sfx(SFX_BREAK);
		pop(foe_cx(i), foe_cy(i) - 26, "INFRANTO!", C_CYAN);
		g_shake = 12;
	}
}

/* mult in % ; returns damage */
static int hit_foe(int h, int i, int power, int mult, int crepa, int zone_type) {
	Foe *F = &foe[i];
	if (!F->alive) return 0;
	const EnemyDef *E = &ENEMY[F->def];
	int atk = hero_stat(h, ST_ATK);
	int d = roll(atk * power / 100) * mult / 100 - E->def / 2;
	if (F->broken) d = d * 3 / 2;
	if (F->mapped) d = d * 5 / 4;
	int crit = rndr(100) < hero_stat(h, ST_LUCK);
	if (crit) d = d * 3 / 2;
	if (zone_type == Z_WEAK && hero_has_effect(h, VT_SGUARDO)) d = d * 5 / 4;
	if (d < 1) d = 1;
	F->hp -= d;
	F->flash = 8;
	F->pose = P_HURT;
	popn(foe_cx(i) + rndr(9) - 4, foe_cy(i) - 10, d, crit ? C_YELLOW : C_WHITE);
	sfx(SFX_HIT);
	add_crepa(i, crepa);
	if (F->hp <= 0) { F->hp = 0; foe_die(i, h); }
	return d;
}

static void heal(int h, int amount) {
	Hero *H = &S.hero[h];
	if (H->hp <= 0) return;
	int mh = hero_maxhp(h);
	H->hp += amount;
	if (H->hp > mh) H->hp = mh;
	popn(hero_cx(h), hero_cy(h) - 18, amount, C_GREEN);
	panel_dirty = 1;
}

static void gain_fiato(int h, int n) {
	Hero *H = &S.hero[h];
	int f = H->fiato + n;
	H->fiato = f > 9 ? 9 : f < 0 ? 0 : f;
	panel_dirty = 1;
}

/* ---------------------------------------------------------------- timed prompts */
static int btn_gfx(char k) {
	switch (k) {
	case 'B': return G_U_BTN_B;
	case 'L': return G_U_BTN_L;
	case 'R': return G_U_BTN_R;
	case '^': return G_U_BTN_UP;
	default: return G_U_BTN_A;
	}
}
static int btn_slot(char k) {
	switch (k) {
	case 'B': return SLOT_BTN + 8;
	case 'L': return SLOT_BTN + 16;
	case 'R': return SLOT_BTN + 24;
	case '^': return SLOT_BTN + 32;
	default: return SLOT_BTN;
	}
}
static u16 btn_key(char k) {
	switch (k) {
	case 'B': return KEY_B;
	case 'L': return KEY_L;
	case 'R': return KEY_R;
	case '^': return KEY_UP;
	default: return KEY_A;
	}
}

/* read by the emulator test scripts (tests/s*.txt): frames until the ring closes or the next enemy hit lands */
volatile int dbg_ring = -1000, dbg_hit = -1000, dbg_atk, dbg_battle;

/* one ring closing on a button; returns 2 perfect, 1 good, 0 miss, -1 wrong key */
static int prompt(char k, int x, int y) {
	int dur = S.easy_timing ? 40 : 32;
	int perfect = S.easy_timing ? 4 : 3, good = S.easy_timing ? 10 : 7;
	u16 want = btn_key(k);
	for (int f = 0; f <= dur + good; ++f) {
		dbg_ring = dur - f;
		nextras = 0;
		int scale = 256 + 256 * (dur - f) / dur; /* 2.0 -> 1.0 */
		if (scale < 256) scale = 256;
		extra(x - 8, y - 8, btn_gfx(k), btn_slot(k));
		extra_aff(x, y, G_U_RING, SLOT_RING, scale);
		draw();
		u16 hit = key_hit & (KEY_A | KEY_B | KEY_L | KEY_R | KEY_UP);
		if (hit) {
			dbg_ring = -1000;
			nextras = 0;
			int dt = f - dur;
			if (dt < 0) dt = -dt;
			if (!(hit & want)) { sfx(SFX_MISS); pop(x, y - 28, "Sbagliato", C_GREY); return -1; }
			if (dt <= perfect) { sfx(SFX_PERFECT); pop(x, y - 28, "Perfetto!", C_YELLOW); return 2; }
			if (dt <= good) { pop(x, y - 28, "Buono", C_WHITE); return 1; }
			sfx(SFX_MISS);
			pop(x, y - 28, "Mancato", C_GREY);
			return 0;
		}
	}
	dbg_ring = -1000;
	nextras = 0;
	sfx(SFX_MISS);
	pop(x, y - 28, "Mancato", C_GREY);
	return 0;
}

static const int RESULT_MULT[3] = {50, 100, 150};

/* ---------------------------------------------------------------- target selection */
static int pick_foe(int start) {
	int sel = start;
	if (!foe[sel].alive)
		for (sel = 0; sel < nfoes && !foe[sel].alive; ++sel) {}
	for (;;) {
		nextras = 0;
		extra(foe_cx(sel) - 8, foe[sel].y + foe[sel].oy + (foe_w(sel) == 128 ? 20 : 4), G_U_CURSOR, SLOT_CURSOR);
		set_banner(ENEMY[foe[sel].def].name, 2);
		draw();
		if (key_rep & (KEY_RIGHT | KEY_DOWN)) {
			for (int k = 1; k <= nfoes; ++k) { int j = (sel + k) % nfoes; if (foe[j].alive) { sel = j; break; } }
			sfx(SFX_MOVE);
		}
		if (key_rep & (KEY_LEFT | KEY_UP)) {
			for (int k = 1; k <= nfoes; ++k) { int j = (sel + nfoes - k) % nfoes; if (foe[j].alive) { sel = j; break; } }
			sfx(SFX_MOVE);
		}
		if (key_hit & KEY_A) { sfx(SFX_OK); nextras = 0; banner_t = 1; return sel; }
		if (key_hit & KEY_B) { sfx(SFX_CANCEL); nextras = 0; banner_t = 1; return -1; }
	}
}

static int pick_ally(int dead_ok) {
	int sel = 0;
	for (;;) {
		nextras = 0;
		extra(hero_cx(sel) - 4, HY[sel] - 8, G_U_CURSOR, SLOT_CURSOR);
		set_banner(hd(sel)->name, 2);
		draw();
		if (key_rep & (KEY_DOWN | KEY_RIGHT)) { sel = (sel + 1) % S.party_n; sfx(SFX_MOVE); }
		if (key_rep & (KEY_UP | KEY_LEFT)) { sel = (sel + S.party_n - 1) % S.party_n; sfx(SFX_MOVE); }
		if (key_hit & KEY_A) {
			if (!dead_ok && S.hero[sel].hp <= 0) { sfx(SFX_MISS); continue; }
			if (dead_ok == 2 && S.hero[sel].hp > 0) { sfx(SFX_MISS); continue; }
			sfx(SFX_OK); nextras = 0; banner_t = 1; return sel;
		}
		if (key_hit & KEY_B) { sfx(SFX_CANCEL); nextras = 0; banner_t = 1; return -1; }
	}
}

/* ---------------------------------------------------------------- hero actions */
static void lunge(int h, int on) {
	hb[h].ox = on ? 18 : 0;
}

static void bruno_note(int note, int target) {
	Hero *B = &S.hero[H_BRUNO];
	B->notes[2] = B->notes[1];
	B->notes[1] = B->notes[0];
	B->notes[0] = note;
	panel_dirty = 1;
	int a = B->notes[2], b = B->notes[1], c = B->notes[0];
	int chord = 0;
	if (a == NOTE_LOW && b == NOTE_MID && c == NOTE_HIGH) chord = 1;
	else if (a == NOTE_HIGH && b == NOTE_HIGH && c == NOTE_HIGH) chord = 2;
	else if (a == NOTE_LOW && b == NOTE_LOW && c == NOTE_LOW) chord = 3;
	else if (a == NOTE_MID && b == NOTE_LOW && c == NOTE_MID) chord = 4;
	if (!chord) return;
	int boost = hero_has_passive(H_BRUNO, PS_ORECCHIO) ? 150 : 100;
	step(10);
	sfx(SFX_CHORD);
	flash();
	switch (chord) {
	case 1:
		set_banner("Accordo: SCALA! +2 Fiato a tutti", 60);
		for (int h = 0; h < S.party_n; ++h)
			if (S.hero[h].hp > 0) gain_fiato(h, boost > 100 ? 3 : 2);
		break;
	case 2:
		set_banner("Accordo: ALLARME! Difese facili", 60);
		alarm = boost > 100 ? 2 : 1;
		break;
	case 3:
		set_banner("Accordo: CAMPANA A MORTO!", 60);
		if (target >= 0 && foe[target].alive) {
			hit_foe(H_BRUNO, target, 150 * boost / 100, 100, 50, Z_NORMAL);
			g_shake = 16;
		}
		break;
	case 4:
		set_banner("Accordo: NINNANANNA. Cura", 60);
		for (int h = 0; h < S.party_n; ++h)
			if (S.hero[h].hp > 0) heal(h, hero_maxhp(h) * 15 * boost / 10000);
		break;
	}
	if (hero_has_effect(H_TESSA, VT_CANTANTE) || hero_has_effect(H_BRUNO, VT_CANTANTE)) {
		Hero *T = &S.hero[H_TESSA];
		T->heat = T->heat + 20 > 100 ? 100 : T->heat + 20;
	}
	B->notes[0] = B->notes[1] = B->notes[2] = 0;
	step(30);
}

static void add_heat(int amount) {
	Hero *T = &S.hero[H_TESSA];
	if (hero_has_passive(H_TESSA, PS_MANI)) amount = amount * 3 / 2;
	int v = T->heat + amount;
	T->heat = v > 100 ? 100 : v;
	panel_dirty = 1;
}

static void basic_attack(int h, int t) {
	hb[h].pose = P_WINDUP;
	lunge(h, 1);
	int r = prompt('A', foe_cx(t), foe_cy(t));
	if (r < 0) r = 0;
	hb[h].pose = P_STRIKE;
	extra(foe_cx(t) - 8, foe_cy(t) - 8, G_U_SPARK0, SLOT_SPARK);
	hit_foe(h, t, 100, RESULT_MULT[r], 6 + r * 2, Z_NORMAL);
	if (hero_has_effect(h, VT_CENERE) && foe[t].alive && rndr(100) < 30) {
		foe[t].burn = 3;
		pop(foe_cx(t), foe_cy(t) + 8, "Scotta", C_ORANGE);
	}
	step(16);
	nextras = 0;
	gain_fiato(h, 1);
	if (h == H_TESSA) add_heat(10);
	step(10);
	hb[h].pose = P_IDLE0;
	lunge(h, 0);
}

static void do_skill(int h, int sk, int target) {
	const SkillDef *K = &SKILL[sk];
	Hero *H = &S.hero[h];
	H->fiato -= K->cost;
	H->grains -= K->grains;
	panel_dirty = 1;
	set_banner(K->name, 50);
	int nk = str_len(K->keys);
	int results[6] = {1, 1, 1, 1, 1, 1};
	hb[h].pose = P_CAST;

	/* Tessa's heat states, read before the technique */
	int fusa = h == H_TESSA && H->heat >= 50 && K->power;
	int incand = h == H_TESSA && H->heat >= 100 && K->power;

	if (K->power) {
		/* damaging technique: prompt per hit, extra hits reuse the last result */
		lunge(h, 1);
		int last = 1, wrong = 0;
		for (int i = 0; i < K->hits; ++i) {
			int tgt = target;
			if (K->target == TGT_ALL_ENEMIES) {
				/* each hit sweeps all enemies */
				tgt = -1;
			}
			int tx = tgt >= 0 ? foe_cx(tgt) : 180, ty = tgt >= 0 ? foe_cy(tgt) : 56;
			if (tgt >= 0 && !foe[tgt].alive) break;
			hb[h].pose = P_WINDUP;
			if (i < nk && !wrong) {
				int r = prompt(K->keys[i], tx, ty);
				if (r < 0) { wrong = 1; r = 0; }
				last = r;
			} else {
				step(8);
			}
			int r = wrong ? 0 : last;
			results[i < 6 ? i : 5] = r;
			hb[h].pose = P_STRIKE;
			int mult = RESULT_MULT[r];
			if (fusa) mult = mult * 130 / 100;
			if (incand) mult *= 2;
			if (tgt >= 0) {
				extra(tx - 8, ty - 8, G_U_SPARK0, SLOT_SPARK);
				hit_foe(h, tgt, K->power, mult, 3 + K->crepa, sk == SK_PUNTA ? Z_WEAK : Z_NORMAL);
				if (fusa && foe[tgt].alive) foe[tgt].burn = 3;
			} else {
				for (int j = 0; j < nfoes; ++j)
					if (foe[j].alive) hit_foe(h, j, K->power, mult, 3 + K->crepa, Z_NORMAL);
			}
			if (sk == SK_ACUTO && tgt >= 0 && foe[tgt].alive && rndr(100) < (r == 2 ? 50 : 25)) {
				foe[tgt].deaf = 1;
				pop(tx, ty + 10, "Assordato", C_VIOLET);
			}
			step(12);
			nextras = 0;
			if (!foes_alive()) break;
		}
		lunge(h, 0);
	} else {
		/* support technique: one prompt sequence decides the quality */
		int q = 1;
		for (int i = 0; i < nk; ++i) {
			int r = prompt(K->keys[i], hero_cx(h) + 20, hero_cy(h) - 10);
			if (r < 0) { q = 0; break; }
			if (r < q || i == 0) q = r;
		}
		results[0] = q;
		int pct = RESULT_MULT[q];
		switch (sk) {
		case SK_TEMPRA: {
			int heat = H->heat;
			for (int a = 0; a < S.party_n; ++a)
				if (S.hero[a].hp > 0) {
					S.hero[a].shield = hero_maxhp(a) * heat * pct / 20000;
					pop(hero_cx(a), hero_cy(a) - 18, "Scudo", C_CYAN);
				}
			H->heat = 0;
			sfx(SFX_HEAL);
			break;
		}
		case SK_CARILLON:
			for (int a = 0; a < S.party_n; ++a)
				if (S.hero[a].hp > 0) heal(a, hero_maxhp(a) * 12 * pct / 10000);
			sfx(SFX_BELL);
			break;
		case SK_LETTURA:
			for (int j = 0; j < nfoes; ++j) foe[j].revealed = 1;
			pop(180, 40, "Punti deboli rivelati", C_GOLD);
			if (H->grains < 3) ++H->grains;
			break;
		case SK_RIAVVOLGI:
			if (S.hero[target].last_hit > 0) {
				heal(target, S.hero[target].last_hit * pct / 100);
				S.hero[target].last_hit = 0;
			} else {
				pop(hero_cx(target), hero_cy(target) - 18, "Niente da riavvolgere", C_GREY);
			}
			break;
		case SK_CAPOVOLGI:
			hb[target].extra++;
			pop(hero_cx(target), hero_cy(target) - 18, "Turno extra!", C_GOLD);
			sfx(SFX_CHORD);
			break;
		case SK_PRESTITO:
			hb[h].extra++;
			H->debt = 1;
			pop(hero_cx(h), hero_cy(h) - 18, "Tempo in prestito", C_VIOLET);
			break;
		case SK_BUSSOLA:
			for (int a = 0; a < S.party_n; ++a)
				if (S.hero[a].hp > 0) gain_fiato(a, 1);
			alarm = q == 2 ? 2 : 1;
			pop(hero_cx(h), hero_cy(h) - 18, "La rotta è chiara", C_CYAN);
			break;
		case SK_CLESSIDRINA:
			for (int a = 0; a < S.party_n; ++a)
				if (S.hero[a].hp > 0) { heal(a, hero_maxhp(a) * 25 * pct / 10000); gain_fiato(a, 1); }
			if (H->grains < 3) ++H->grains;
			break;
		}
		step(20);
	}
	/* class bookkeeping */
	if (h == H_TESSA && K->heat) {
		if (incand) {
			H->heat = 0;
			if (!hero_has_passive(H_TESSA, PS_RICOTTURA)) gain_fiato(h, -1);
			pop(hero_cx(h), hero_cy(h) - 24, "Raffreddata", C_ORANGE);
		} else {
			add_heat(K->heat);
		}
	}
	if (who(h) == ID_OTTAVIO) {
		if (sk == SK_RILIEVO && target >= 0 && foe[target].alive) {
			foe[target].mapped = 3;
			foe[target].revealed = 1;
			pop(foe_cx(target), foe_cy(target) + 8, "Mappato", C_VIOLET);
			if (H->grains < 3) ++H->grains;
		}
		if (sk == SK_CARTOGRAFIA)
			for (int j = 0; j < nfoes; ++j)
				if (foe[j].alive) { foe[j].mapped = 3; foe[j].revealed = 1; }
	}
	if (who(h) == ID_BRUNO) {
		if (sk == SK_MEDIO) {
			int best = -1;
			for (int a = 0; a < S.party_n; ++a)
				if (a != H_BRUNO && S.hero[a].hp > 0 && (best < 0 || S.hero[a].fiato < S.hero[best].fiato)) best = a;
			if (best >= 0) { gain_fiato(best, 1); pop(hero_cx(best), hero_cy(best) - 18, "+1 Fiato", C_CYAN); }
		}
		if (K->note) bruno_note(K->note, target);
	}
	if (h == H_NINI && sk == SK_SABBIA && target >= 0 && foe[target].alive) {
		foe[target].sanded = 3;
		if (H->grains < 3) ++H->grains;
	}
	hb[h].pose = P_IDLE0;
	panel_dirty = 1;
	(void)results;
}

/* free aim: returns 1 if at least one shard was thrown */
static int free_aim(int h) {
	Hero *H = &S.hero[h];
	int shots = 0;
	/* start on the last aimed enemy if it still stands, else on the first one alive */
	int on = -1;
	for (int i = 0; i < nfoes; ++i)
		if (foe[i].alive && aim_x >= foe[i].x && aim_x < foe[i].x + foe_w(i) && aim_y >= foe[i].y && aim_y < foe[i].y + foe_w(i)) on = i;
	if (on < 0)
		for (int i = 0; i < nfoes; ++i)
			if (foe[i].alive) { aim_x = foe_cx(i); aim_y = foe_cy(i); break; }
	set_banner("MIRA  A: tira (1 Fiato)  B: fine", 9999);
	hb[h].pose = P_WINDUP;
	for (;;) {
		nextras = 0;
		int spd = (key_held & KEY_R) ? 1 : 2;
		if (key_held & KEY_LEFT) aim_x -= spd;
		if (key_held & KEY_RIGHT) aim_x += spd;
		if (key_held & KEY_UP) aim_y -= spd;
		if (key_held & KEY_DOWN) aim_y += spd;
		aim_x = clamp(aim_x, 4, 236);
		aim_y = clamp(aim_y, 22, 110);
		/* weak point markers */
		for (int i = 0; i < nfoes; ++i) {
			if (!foe[i].alive) continue;
			const EnemyDef *E = &ENEMY[foe[i].def];
			for (int z = 0; z < 3; ++z) {
				const Zone *Z = &E->zones[z];
				if (Z->type != Z_WEAK || !Z->w) continue;
				if (Z->hidden && !foe[i].revealed && !hero_has_effect(h, VT_LENTE)) continue;
				if (z == E->crack_zone && foe[i].cracked) continue;
				if ((g_frame >> 3) & 1) extra(foe[i].x + Z->x + Z->w / 2 - 4, foe[i].y + Z->y + Z->h / 2 - 4,
					G_U_CURSOR, SLOT_CURSOR);
			}
		}
		extra(aim_x - 8, aim_y - 8, G_U_RETICLE, SLOT_RETICLE);
		draw();
		if (key_hit & KEY_B) break;
		if (key_hit & KEY_A) {
			if (H->fiato < 1) { sfx(SFX_MISS); pop(aim_x, aim_y - 14, "Senza Fiato", C_GREY); continue; }
			gain_fiato(h, -1);
			sfx(SFX_SHARD);
			hb[h].pose = P_STRIKE;
			int sx = hero_cx(h), sy = hero_cy(h);
			for (int f = 0; f <= 10; ++f) {
				nextras = 0;
				extra(aim_x - 8, aim_y - 8, G_U_RETICLE, SLOT_RETICLE);
				extra(sx + (aim_x - sx) * f / 10 - 4, sy + (aim_y - sy) * f / 10 - 4, G_U_SHARD, SLOT_SHARD);
				draw();
			}
			++shots;
			hb[h].pose = P_WINDUP;
			/* hit test, front-most (last drawn) enemy first */
			int hit = 0;
			for (int i = nfoes - 1; i >= 0 && !hit; --i) {
				Foe *F = &foe[i];
				if (!F->alive) continue;
				int lx = aim_x - F->x, ly = aim_y - F->y, w = foe_w(i);
				if (lx < 0 || ly < 0 || lx >= w || ly >= w) continue;
				const EnemyDef *E = &ENEMY[F->def];
				int type = -1;
				int zi = -1;
				for (int z = 0; z < 3; ++z) {
					const Zone *Z = &E->zones[z];
					if (!Z->w) continue;
					if (lx >= Z->x && ly >= Z->y && lx < Z->x + Z->w && ly < Z->y + Z->h) {
						if (type < 0 || Z->type == Z_WEAK) { type = Z->type; zi = z; }
					}
				}
				if (type < 0) {
					/* inside the box: is it a solid pixel? approximate with the inner 70% */
					if (lx < w / 6 || lx > w * 5 / 6 || ly < w / 8) continue;
					type = Z_NORMAL;
				}
				if (zi >= 0 && zi == E->crack_zone && F->cracked) type = Z_NORMAL;
				hit = 1;
				int mult = type == Z_WEAK ? 250 : type == Z_ARMOR ? 30 : 100;
				if (hero_has_effect(h, VT_COCCIO)) mult = mult * 3 / 2;
				if (who(h) == ID_OTTAVIO && hero_has_passive(h, PS_LENTE)) mult = mult * 3 / 2;
				if (type == Z_WEAK && who(h) == ID_OTTAVIO && H->grains < 3) { ++H->grains; panel_dirty = 1; }
				int crepa = type == Z_WEAK ? 25 : type == Z_ARMOR ? 0 : 6;
				extra(aim_x - 8, aim_y - 8, G_U_SPARK1, SLOT_SPARK + 8);
				if (type == Z_WEAK) pop(aim_x, aim_y - 24, "Punto debole!", C_YELLOW);
				if (type == Z_ARMOR) { pop(aim_x, aim_y - 24, "Corazzato", C_GREY); sfx(SFX_PARRY); }
				hit_foe(h, i, 50, mult, crepa, type);
				if (E->crack_gfx && zi == E->crack_zone && type == Z_WEAK && !F->cracked && F->alive) {
					if (++F->bell_hits >= 3) {
						F->cracked = 1;
						F->loaded_pose = 0xFF;
						sfx(SFX_BREAK);
						g_shake = 20;
						set_banner(E->crack_line, 90);
						flash();
						/* outside Act I a cracked boss also reels for a turn */
						if (F->def != EN_SEXTON) { F->broken = 1; F->crepa = 0; }
					}
				}
			}
			if (!hit) { sfx(SFX_MISS); pop(aim_x, aim_y - 14, "Mancato", C_GREY); }
			step(10);
			if (!foes_alive()) break;
			set_banner("MIRA  A: tira (1 Fiato)  B: fine", 9999);
		}
	}
	nextras = 0;
	banner_t = 1;
	hb[h].pose = P_IDLE0;
	return shots;
}

/* ---------------------------------------------------------------- menus */
static const char *const CMDS[] = {"Attacco", "Tecnica", "Mira", "Oggetto", "Fuga"};

static int skill_menu(int h, int *sk_out) {
	int list[8], n = 0;
	for (int i = 0; i < TREE_NODES; ++i)
		if (tree_of(h)[i].skill && (S.hero[h].tree >> i & 1)) list[n++] = tree_of(h)[i].skill;
	int sel = 0;
	menu_open = 1;
	txt_fill(0, 20, 240, 92, C_CLEAR);
	for (;;) {
		txt_box(4, 21, 232, 18 + n * 11 + 14);
		for (int i = 0; i < n; ++i) {
			const SkillDef *K = &SKILL[list[i]];
			int ok = S.hero[h].fiato >= K->cost && S.hero[h].grains >= K->grains;
			int col = !ok ? C_GREY : i == sel ? C_YELLOW : C_WHITE;
			if (i == sel) txt_draw(8, 26 + i * 11, "}", C_GOLD);
			txt_draw(18, 26 + i * 11, K->name, col);
			char b[8];
			txt_draw(150, 26 + i * 11, fmt_int(b, K->cost), C_CYAN);
			txt_draw(158, 26 + i * 11, "@", C_CYAN);
			if (K->grains) {
				txt_drawn(172, 26 + i * 11, K->grains, C_GOLD);
				txt_draw(180, 26 + i * 11, who(h) == ID_OTTAVIO ? "inchiostro" : "granelli", C_GOLD);
			}
			int kx = 212;
			for (const char *c = K->keys; *c; ++c) {
				char s[2] = {*c, 0};
				kx = txt_draw(kx, 26 + i * 11, s, C_LGREY) + 1;
			}
		}
		txt_fill(8, 27 + n * 11, 224, 18, C_NAVY);
		txt_wrap(8, 28 + n * 11, 224, SKILL[list[sel]].desc, C_LGREY, 9, 2, 999);
		draw();
		if (key_rep & KEY_UP) { sel = (sel + n - 1) % n; sfx(SFX_MOVE); }
		if (key_rep & KEY_DOWN) { sel = (sel + 1) % n; sfx(SFX_MOVE); }
		if (key_hit & KEY_B) { sfx(SFX_CANCEL); txt_fill(0, 20, 240, 92, 0); menu_open = 0; pops_dirty = 1; return 0; }
		if (key_hit & KEY_A) {
			const SkillDef *K = &SKILL[list[sel]];
			if (S.hero[h].fiato < K->cost || S.hero[h].grains < K->grains) { sfx(SFX_MISS); continue; }
			sfx(SFX_OK);
			txt_fill(0, 20, 240, 92, 0);
			menu_open = 0;
			pops_dirty = 1;
			*sk_out = list[sel];
			return 1;
		}
	}
}

static int item_menu(int h) {
	(void)h;
	const char *names[2] = {"Ampolla", "Sale vivo"};
	int sel = 0;
	menu_open = 1;
	for (;;) {
		txt_box(140, 60, 96, 40);
		for (int i = 0; i < 2; ++i) {
			txt_draw(152, 66 + i * 12, names[i], i == sel ? C_YELLOW : C_WHITE);
			txt_drawn(214, 66 + i * 12, S.items[i], C_GOLD);
			if (i == sel) txt_draw(144, 66 + i * 12, "}", C_GOLD);
		}
		draw();
		if (key_rep & (KEY_UP | KEY_DOWN)) { sel ^= 1; sfx(SFX_MOVE); }
		if (key_hit & KEY_B) { txt_fill(140, 60, 96, 40, 0); menu_open = 0; pops_dirty = 1; return 0; }
		if (key_hit & KEY_A) {
			if (!S.items[sel]) { sfx(SFX_MISS); continue; }
			txt_fill(140, 60, 96, 40, 0);
			menu_open = 0;
			pops_dirty = 1;
			int t = pick_ally(sel == IT_SALE ? 2 : 0);
			if (t < 0) return 0;
			--S.items[sel];
			if (sel == IT_AMPOLLA) heal(t, hero_maxhp(t) / 2);
			else { S.hero[t].hp = 1; heal(t, hero_maxhp(t) * 3 / 10); hb[t].pose = P_IDLE0; }
			sfx(SFX_HEAL);
			step(30);
			return 1;
		}
	}
}

static void draw_cmds(int h, int sel, int n) {
	txt_fill(150, 113, 90, 47, C_NAVY2);
	txt_fill(150, 113, 1, 47, C_BORDER);
	for (int i = 0; i < n; ++i) {
		int col = i == sel ? C_YELLOW : C_WHITE;
		if (i == 4 && is_boss) col = C_GREY;
		txt_draw(162, 114 + i * 9, CMDS[i], col);
		if (i == sel) txt_draw(153, 114 + i * 9, "}", C_GOLD);
	}
	(void)h;
}

/* returns 0 if the turn was used, 1 to flee */
static int hero_turn(int h) {
	Hero *H = &S.hero[h];
	static int last_target;
	int sel = 0;
	set_banner(hd(h)->name, 9999);
	hb[h].pose = P_IDLE1;
	for (;;) {
		cmd_h = h;
		cmd_sel = sel;
		panel_dirty = 1;
		draw();
		int done = 0;
		for (;;) {
			nextras = 0;
			extra(hero_cx(h) - 4, HY[h] - 6, G_U_CURSOR, SLOT_CURSOR);
			hb[h].pose = (g_frame >> 4) & 1 ? P_IDLE1 : P_IDLE0;
			draw();
			if (key_rep & KEY_UP) { sel = (sel + 4) % 5; sfx(SFX_MOVE); cmd_sel = sel; draw_cmds(h, sel, 5); }
			if (key_rep & KEY_DOWN) { sel = (sel + 1) % 5; sfx(SFX_MOVE); cmd_sel = sel; draw_cmds(h, sel, 5); }
			if (key_hit & KEY_A) { sfx(SFX_OK); done = 1; break; }
		}
		cmd_h = -1;
		nextras = 0;
		if (!done) continue;
		banner_t = 1;
		if (sel == 0) {
			int t = pick_foe(last_target);
			if (t < 0) continue;
			last_target = t;
			panel_dirty = 1;
			draw();
			basic_attack(h, t);
			return 0;
		}
		if (sel == 1) {
			int sk;
			panel_dirty = 1;
			if (!skill_menu(h, &sk)) continue;
			int t = -1;
			const SkillDef *K = &SKILL[sk];
			if (K->target == TGT_ENEMY) { t = pick_foe(last_target); if (t < 0) continue; last_target = t; }
			else if (K->target == TGT_ALLY) { t = pick_ally(0); if (t < 0) continue; }
			panel_dirty = 1;
			draw();
			do_skill(h, sk, t);
			return 0;
		}
		if (sel == 2) {
			if (H->fiato < 1) { sfx(SFX_MISS); set_banner("Serve almeno 1 Fiato", 50); continue; }
			panel_dirty = 1;
			if (free_aim(h)) return 0;
			continue;
		}
		if (sel == 3) {
			panel_dirty = 1;
			if (item_menu(h)) return 0;
			continue;
		}
		if (sel == 4) {
			if (is_boss) { sfx(SFX_MISS); set_banner("Non si fugge da qui", 50); continue; }
			if (rndr(100) < 60) return 1;
			set_banner("La sabbia vi trattiene!", 50);
			step(40);
			return 0;
		}
	}
}

/* ---------------------------------------------------------------- enemy turn */
static void summon(int boss_i) {
	int kind = ENEMY[foe[boss_i].def].minion;
	for (int i = 1; i < MAX_FOES; ++i)
		if (!foe[i].alive) {
			Foe *F = &foe[i];
			memzero(F, sizeof(*F));
			F->def = kind;
			F->alive = 1;
			F->hp = F->maxhp = ENEMY[kind].hp;
			F->x = 104 + (i == 1 ? -30 : 10);
			F->y = 44;
			F->slot = 608;
			F->loaded_pose = 0xFF;
			F->ct = 0;
			if (i >= nfoes) nfoes = i + 1;
			spr_load(ENEMY[kind].icon, SLOT_ICON(3 + i));
			pop(F->x + 32, F->y, ENEMY[kind].name, C_YELLOW);
			step(30);
			return;
		}
}

static int pick_target(void) {
	int alive[3], n = 0;
	for (int h = 0; h < S.party_n; ++h)
		if (S.hero[h].hp > 0) alive[n++] = h;
	return n ? alive[rndr(n)] : 0;
}

static void damage_hero(int h, int i, int power) {
	Hero *H = &S.hero[h];
	int d = roll(ENEMY[foe[i].def].atk * power / 100) - hero_stat(h, ST_DEF) / 2;
	if (d < 1) d = 1;
	if (hero_has_effect(h, VT_TEMPRATO) && !hb[h].temprato_used) { d /= 2; hb[h].temprato_used = 1; }
	if (H->shield > 0) {
		int a = d < H->shield ? d : H->shield;
		H->shield -= a;
		d -= a;
		pop(hero_cx(h), hero_cy(h) - 26, "Scudo", C_CYAN);
	}
	H->hp -= d;
	H->last_hit = d;
	popn(hero_cx(h), hero_cy(h) - 14, d, C_RED);
	sfx(SFX_HURT);
	g_shake = 8;
	hb[h].pose = P_HURT;
	if (H->hp <= 0) { H->hp = 0; hb[h].pose = P_KO; pop(hero_cx(h), hero_cy(h) - 24, "K.O.", C_RED); }
	panel_dirty = 1;
}

static void enemy_turn(int i) {
	Foe *F = &foe[i];
	const EnemyDef *E = &ENEMY[F->def];
	if (F->burn) {
		int d = E->hp / 20 + 2;
		F->hp -= d;
		--F->burn;
		popn(foe_cx(i), foe_cy(i) - 10, d, C_ORANGE);
		step(20);
		if (F->hp <= 0) { F->hp = 0; foe_die(i, -1); step(20); return; }
	}
	if (F->sanded) --F->sanded;
	if (F->mapped) --F->mapped;
	if (F->broken) {
		--F->broken;
		set_banner("Infranto: perde il turno", 50);
		step(40);
		return;
	}
	if (F->deaf) {
		F->deaf = 0;
		set_banner("Assordato: perde il turno", 50);
		step(40);
		return;
	}
	/* boss phase */
	if (E->phase_line && !F->phase && F->hp * 2 < F->maxhp) {
		F->phase = 1;
		F->pat = 0;
		set_banner(E->phase_line, 80);
		sfx(SFX_BELL);
		g_shake = 30;
		step(80);
	}
	const u8 *pat = F->phase ? E->pattern2 : E->pattern;
	if (pat[F->pat] == 0xFF) F->pat = 0;
	int at = pat[F->pat++];
	if (pat[F->pat] == 0xFF) F->pat = 0;
	if (at == AT_LUNGO && F->cracked) at = AT_TRE; /* the broken bell cannot ring long */
	if (at == AT_EVOCA) {
		int free = 0;
		for (int k = 1; k < MAX_FOES; ++k)
			if (!foe[k].alive) free = 1;
		if (foes_alive() >= 2 || !free) at = F->def == EN_SEXTON ? AT_CONTRATTEMPO : E->pattern[0];
		else {
			set_banner(ATTACK[at].name, 60);
			F->pose = P_WINDUP;
			sfx(SFX_BELL);
			step(40);
			summon(i);
			F->pose = P_IDLE0;
			return;
		}
	}
	const AttackDef *A = &ATTACK[at];
	int t = pick_target();
	set_banner(A->name, A->windup + A->at[A->nhits - 1] + 30);
	int alert_gfx = A->type == ATK_RED ? G_U_ALERT_RED : A->type == ATK_WAVE ? G_U_ALERT_WAVE : G_U_ALERT;
	int alert_slot = SLOT_ALERT + (A->type == ATK_RED ? 8 : A->type == ATK_WAVE ? 16 : 0);
	sfx(SFX_ALERT);

	/* defence windows */
	int easy = S.easy_timing || alarm;
	int w_dodge = 10 + (easy ? 6 : 0) + (hero_has_effect(t, VT_PASSO) ? 4 : 0);
	int w_parry = 5 + (easy ? 3 : 0);
	int w_jump = 12 + (easy ? 6 : 0);
	alarm = 0;

	int total = A->windup + A->at[A->nhits - 1] + 24;
	int hitn = 0, parried = 0, jumped = 0;
	int press_f = -1000, press_k = 0, cooldown = 0;
	int big = E->size == 128;
	int home_x = F->x, home_y = F->y;
	int tx = HX[t] + 40 - (big ? 0 : 0), ty = HY[t] - 18;
	F->pose = P_WINDUP;
	dbg_atk = A->type;
	for (int f = 0; f < total; ++f) {
		dbg_hit = hitn < A->nhits ? A->windup + A->at[hitn] - f : -1000;
		nextras = 0;
		if (f < A->windup) {
			if ((f >> 2) & 1) extra(hero_cx(t) - 8, HY[t] - 18, alert_gfx, alert_slot);
			if (!big) {
				int k = f * 256 / A->windup;
				F->ox = (tx - home_x) * k / 256;
				F->oy = (ty - home_y) * k / 256;
			}
		}
		/* input */
		if (cooldown > 0) --cooldown;
		u16 k = key_hit & (KEY_A | KEY_B | KEY_UP);
		if (k && cooldown == 0) {
			press_f = f;
			press_k = k;
			cooldown = (k & KEY_B) ? 14 : 20;
			if (k & KEY_A) { hb[t].pose = P_DODGE; hb[t].ox = -10; sfx(SFX_DODGE); }
			else if (k & KEY_B) { hb[t].pose = P_PARRY; }
			else { hb[t].pose = P_DODGE; hb[t].oy = -18; }
		}
		if (cooldown == 0 && S.hero[t].hp > 0 && hb[t].pose != P_HURT) {
			hb[t].pose = P_IDLE0; hb[t].ox = 0; hb[t].oy = 0;
		}
		/* strike pose around each hit */
		int near = 0;
		for (int n = 0; n < A->nhits; ++n) {
			int T = A->windup + A->at[n];
			if (f >= T - 4 && f <= T + 5) near = 1;
		}
		if (f >= A->windup) F->pose = near ? P_STRIKE : P_WINDUP;
		/* resolve hits two frames late, to allow a late press */
		if (hitn < A->nhits && f == A->windup + A->at[hitn] + 2) {
			int T = A->windup + A->at[hitn];
			int dt = T - press_f; /* >0 early */
			int ok = 0;
			if (A->type == ATK_WAVE) {
				if ((press_k & KEY_UP) && dt >= -2 && dt <= w_jump) ok = 3;
			} else {
				if ((press_k & KEY_B) && dt >= -2 && dt <= w_parry && A->type != ATK_RED) ok = 2;
				else if ((press_k & KEY_A) && dt >= -2 && dt <= w_dodge) ok = 1;
			}
			if (big) g_shake = 6;
			if (F->def == EN_SEXTON || F->def == EN_CANTORE) sfx(SFX_BELL);
			if (ok == 2) {
				++parried;
				sfx(SFX_PARRY);
				pop(hero_cx(t), hero_cy(t) - 20, "PARATA!", C_CYAN);
				extra(hero_cx(t) - 8, hero_cy(t) - 8, G_U_SPARK0, SLOT_SPARK);
				gain_fiato(t, 1);
				if (hero_has_effect(t, VT_ECO)) heal(t, hero_maxhp(t) / 20);
				if (t == H_NINI && hero_has_passive(H_NINI, PS_GRANELLO) && S.hero[t].grains < 3) ++S.hero[t].grains;
				if (who(t) == ID_OTTAVIO && S.hero[t].grains < 3) ++S.hero[t].grains;
				if (hero_has_effect(t, VT_CAMPANA)) {
					int best = -1;
					for (int a = 0; a < S.party_n; ++a)
						if (a != t && S.hero[a].hp > 0 && (best < 0 || S.hero[a].fiato < S.hero[best].fiato)) best = a;
					if (best >= 0) gain_fiato(best, 1);
				}
			} else if (ok == 1) {
				pop(hero_cx(t), hero_cy(t) - 20, "Schivata", C_WHITE);
			} else if (ok == 3) {
				++jumped;
				pop(hero_cx(t), hero_cy(t) - 28, "Salto!", C_WHITE);
			} else {
				if (A->type == ATK_RED && (press_k & KEY_B) && dt >= -2 && dt <= w_parry)
					pop(hero_cx(t), hero_cy(t) - 30, "Non si para!", C_RED);
				if (A->type == ATK_WAVE && press_k && !(press_k & KEY_UP))
					pop(hero_cx(t), hero_cy(t) - 30, "Salta! (Su)", C_YELLOW);
				extra(hero_cx(t) - 8, hero_cy(t) - 8, G_U_SPARK1, SLOT_SPARK + 8);
				damage_hero(t, i, A->power);
				cooldown = 0;
			}
			press_f = -1000;
			press_k = 0;
			if (++hitn >= A->nhits) dbg_atk = -1;
			if (!party_alive()) break;
		}
		draw();
	}
	dbg_hit = -1000;
	dbg_atk = -1;
	nextras = 0;
	/* counterattack */
	if (S.hero[t].hp > 0 && A->nhits > 0 && ((A->type == ATK_NORMAL && parried == A->nhits) ||
		(A->type == ATK_WAVE && jumped == A->nhits))) {
		set_banner(A->type == ATK_WAVE ? "CONTRATTACCO AEREO!" : "CONTRATTACCO!", 50);
		hb[t].pose = P_STRIKE;
		hb[t].ox = 30;
		sfx(SFX_PERFECT);
		step(6);
		hit_foe(t, i, A->type == ATK_WAVE ? 100 : 120, 100, 12, Z_NORMAL);
		step(20);
		hb[t].ox = 0;
	}
	/* return home */
	for (int f = 8; f >= 0; --f) {
		F->ox = F->ox * f / 9;
		F->oy = F->oy * f / 9;
		draw();
	}
	F->ox = F->oy = 0;
	if (F->alive) F->pose = P_IDLE0;
	for (int h = 0; h < S.party_n; ++h) {
		hb[h].ox = hb[h].oy = 0;
		if (S.hero[h].hp > 0) hb[h].pose = P_IDLE0;
	}
	step(10);
}

/* ---------------------------------------------------------------- results */
static void victory(void) {
	menu_open = 1; /* the results box sits in the arena */
	dbg_battle = 2;
	music_play(MUS_VICTORY);
	int exp = 0;
	for (int i = 0; i < nfoes; ++i) exp += ENEMY[foe[i].def].exp;
	set_banner("Vittoria!", 9999);
	for (int h = 0; h < S.party_n; ++h)
		if (S.hero[h].hp > 0) hb[h].pose = P_CAST;
	step(30);
	txt_fill(0, 20, 240, 92, C_CLEAR);
	txt_box(30, 34, 180, 70);
	txt_center(40, "La sabbia torna ferma.", C_GOLD);
	char b[40], n[12];
	int y = 54;
	for (int h = 0; h < S.party_n; ++h) {
		Hero *H = &S.hero[h];
		int gain = H->hp > 0 ? exp : exp / 2;
		H->exp += gain;
		int lv = 0;
		while (H->exp >= exp_to_next(H->level) && H->level < 30) {
			H->exp -= exp_to_next(H->level);
			++H->level;
			H->attr_points += 3;
			H->skill_points += 1;
			++lv;
		}
		int x = txt_draw(40, y, hd(h)->name, C_WHITE);
		x = txt_draw(x + 4, y, "+", C_LGREY);
		x = txt_draw(x, y, fmt_int(n, gain), C_LGREY);
		txt_draw(x + 2, y, "esp", C_LGREY);
		if (lv) {
			txt_draw(130, y, "Livello", C_YELLOW);
			txt_drawn(166, y, H->level, C_YELLOW);
			sfx(SFX_LEVEL);
			if (H->hp > 0) H->hp = hero_maxhp(h);
		}
		y += 11;
	}
	(void)b;
	/* Vetrini learning */
	for (int h = 0; h < S.party_n; ++h)
		for (int k = 0; k < 3; ++k) {
			int v = S.hero[h].vetrini[k];
			if (v < 0 || S.vt_wins[v] >= 4) continue;
			if (++S.vt_wins[v] == 4) {
				txt_draw(40, y, "Appreso:", C_GOLD);
				txt_draw(84, y, VETRINO[v].name, C_GOLD);
				y += 11;
			}
		}
	step(20);
	wait_key(KEY_A | KEY_B);
	for (int h = 0; h < S.party_n; ++h) S.hero[h].shield = 0;
}

/* ---------------------------------------------------------------- entry point */
int battle(const u8 *enemies, int n, int arena, int boss, int first_strike) {
	dbg_battle = 1;
	int prev_music = g_music;
	is_boss = boss;
	arena_id = arena;
	alarm = 0;
	g_won = 0;
	aim_x = aim_y = 0;
	memzero(pops, sizeof(pops));
	pops_dirty = 1;
	menu_open = 0;
	memzero(hb, sizeof(hb));
	memzero(foe, sizeof(foe));
	banner_t = 0;
	nextras = 0;
	/* transition */
	sfx(SFX_BELL);
	for (int i = 0; i < 3; ++i) { flash(); }
	fade_out(4);
	obj_begin();
	txt_clear();
	switch (arena) {
	case AR_REEDS: bg_image(bg_reeds_tiles, BG_REEDS_NTILES, bg_reeds_map, BG_REEDS_ROWS, bg_reeds_pal); break;
	case AR_BELFRY: bg_image(bg_belfry_tiles, BG_BELFRY_NTILES, bg_belfry_map, BG_BELFRY_ROWS, bg_belfry_pal); break;
	case AR_DUNES: bg_image(bg_dunes_tiles, BG_DUNES_NTILES, bg_dunes_map, BG_DUNES_ROWS, bg_dunes_pal); break;
	case AR_SALT: bg_image(bg_salt_tiles, BG_SALT_NTILES, bg_salt_map, BG_SALT_ROWS, bg_salt_pal); break;
	case AR_MAW: bg_image(bg_maw_tiles, BG_MAW_NTILES, bg_maw_map, BG_MAW_ROWS, bg_maw_pal); break;
	case AR_SLOPE: bg_image(bg_slope_tiles, BG_SLOPE_NTILES, bg_slope_map, BG_SLOPE_ROWS, bg_slope_pal); break;
	case AR_ARCHIVE: bg_image(bg_archive_tiles, BG_ARCHIVE_NTILES, bg_archive_map, BG_ARCHIVE_ROWS, bg_archive_pal); break;
	default: bg_image(bg_beach_tiles, BG_BEACH_NTILES, bg_beach_map, BG_BEACH_ROWS, bg_beach_pal); break;
	}
	music_play(boss == 2 ? MUS_FINAL : boss ? MUS_BOSS : MUS_BATTLE);
	/* heroes */
	for (int h = 0; h < S.party_n; ++h) {
		Hero *H = &S.hero[h];
		hb[h].in = 1;
		hb[h].loaded_pose = 0xFF;
		hb[h].pose = H->hp > 0 ? P_IDLE0 : P_KO;
		hb[h].ct = rndr(300) + (first_strike ? 700 : 0);
		H->fiato = 2 + (hero_has_effect(h, VT_ULTIMO_FIATO) ? 1 : 0) + (hero_has_passive(h, PS_POLMONI) ? 1 : 0);
		H->heat = 0;
		H->notes[0] = H->notes[1] = H->notes[2] = 0;
		H->grains = h == H_NINI ? 1 : (who(h) == ID_OTTAVIO && hero_has_passive(h, PS_MEMORIA)) ? 1 : 0;
		H->debt = 0;
		H->last_hit = 0;
		H->shield = 0;
		spr_load(hd(h)->icon, SLOT_ICON(h));
	}
	/* foes */
	nfoes = n;
	static const s16 PX[3][3] = {{150, 0, 0}, {108, 176, 0}, {100, 176, 138}};
	static const s16 PY[3][3] = {{30, 0, 0}, {18, 44, 0}, {10, 20, 48}};
	for (int i = 0; i < n; ++i) {
		Foe *F = &foe[i];
		F->def = enemies[i];
		F->alive = 1;
		F->hp = F->maxhp = ENEMY[F->def].hp;
		F->x = PX[n - 1][i];
		F->y = PY[n - 1][i];
		if (ENEMY[F->def].size == 128) { F->x = 106; F->y = -14; }
		F->slot = 96 + i * 128;
		F->loaded_pose = 0xFF;
		F->ct = rndr(300);
		if (first_strike) F->crepa = ENEMY[F->def].crepa / 2;
		spr_load(ENEMY[F->def].icon, SLOT_ICON(3 + i));
	}
	/* interface sprites */
	spr_load(G_U_RING, SLOT_RING);
	spr_load(G_U_BTN_A, SLOT_BTN);
	spr_load(G_U_BTN_B, SLOT_BTN + 8);
	spr_load(G_U_BTN_L, SLOT_BTN + 16);
	spr_load(G_U_BTN_R, SLOT_BTN + 24);
	spr_load(G_U_BTN_UP, SLOT_BTN + 32);
	spr_load(G_U_RETICLE, SLOT_RETICLE);
	spr_load(G_U_ALERT, SLOT_ALERT);
	spr_load(G_U_ALERT_RED, SLOT_ALERT + 8);
	spr_load(G_U_ALERT_WAVE, SLOT_ALERT + 16);
	spr_load(G_U_SPARK0, SLOT_SPARK);
	spr_load(G_U_SPARK1, SLOT_SPARK + 8);
	spr_load(G_U_SHARD, SLOT_SHARD);
	spr_load(G_U_CURSOR, SLOT_CURSOR);
	panel_dirty = 1;
	compute_order();
	draw();
	fade_in(4);
	if (first_strike) { set_banner("Primo colpo! La Crepa dei nemici è a metà", 80); step(60); }

	int result = BR_WIN;
	for (;;) {
		if (!foes_alive()) { result = BR_WIN; break; }
		if (!party_alive()) { result = BR_LOSE; break; }
		/* extra turns first */
		int actor = -1;
		for (int h = 0; h < S.party_n; ++h)
			if (hb[h].extra && S.hero[h].hp > 0) { --hb[h].extra; actor = h; break; }
		if (actor < 0) {
			s32 ctf[MAX_FOES], cth[H_COUNT];
			for (int i = 0; i < MAX_FOES; ++i) ctf[i] = foe[i].ct;
			for (int h = 0; h < H_COUNT; ++h) cth[h] = hb[h].ct;
			actor = next_actor(ctf, cth, 1);
			for (int i = 0; i < MAX_FOES; ++i) foe[i].ct = ctf[i];
			for (int h = 0; h < H_COUNT; ++h) hb[h].ct = cth[h];
		}
		compute_order();
		if (actor >= 10) {
			enemy_turn(actor - 10);
		} else {
			Hero *H = &S.hero[actor];
			if (H->debt && !hb[actor].extra) {
				H->debt = 0;
				set_banner("Ninì restituisce il tempo", 50);
				panel_dirty = 1;
				step(40);
				continue;
			}
			if (hero_turn(actor)) {
				set_banner("Fuga riuscita", 40);
				step(40);
				result = BR_FLEE;
				break;
			}
		}
		/* fade out the dead */
		step(2);
	}
	if (result == BR_WIN) victory();
	if (result == BR_LOSE) {
		set_banner("La sabbia vi copre...", 9999);
		step(90);
	}
	fade_out(3);
	nextras = 0;
	obj_begin();
	txt_clear();
	bg_hide();
	frame();
	for (int h = 0; h < S.party_n; ++h) {
		S.hero[h].heat = 0;
		S.hero[h].debt = 0;
		if (result != BR_LOSE && S.hero[h].hp <= 0) S.hero[h].hp = 1;
	}
	music_play(prev_music);
	dbg_battle = 0;
	return result;
}
