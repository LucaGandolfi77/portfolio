/* CLESSIDRA - exploration: tile zones, collisions, visible enemies, chests, lanterns, followers. */
#include "field.h"

#define FP 8
#define MAX_OBJ 24
#define SLOT_P 0
#define SLOT_F1 16
#define SLOT_F2 32
#define SLOT_OBJ(i) (48 + (i) * 32)

typedef struct {
	const Ent *e;
	s32 x, y;           /* feet, 8.8 */
	s32 hx, hy;
	u8 alive, dir, hidden;
	s16 gfx, loaded;
	u16 slot, stun;
	s8 vx, vy;
	u8 wt;
} Obj;

static const ZoneDef *Zc;
static int zone_id;
static Obj objs[MAX_OBJ];
static int nobj;
static s32 px, py;
static int pdir, pmove;
static int cam_x, cam_y;
static s32 hist_x[64], hist_y[64];
static u8 hist_d[64];
static int hist_i;
static int ploaded[3];
static int in_trigger = -1;
static int swing_t;
static int pending_dest = -1;

/* ---------------------------------------------------------------- map */
static int meta_of(char c) {
	switch (c) {
	case '.': return MT_SAND;
	case ',': return MT_SAND2;
	case ':': return MT_SHARDS;
	case '~': return MT_STILLSEA;
	case '=': return MT_STILLSEA2;
	case '#': return MT_ROCK;
	case '_': return MT_PLANK;
	case 'H': return MT_HULL;
	case '*': return MT_CRYSTAL;
	case 'g': return MT_GRASS;
	case 'Y': return MT_REEDS;
	case 'm': return MT_MUD;
	case 'w': return MT_WATER;
	case 'o': return MT_COBBLE;
	case '^': return MT_ROOF;
	case '|': return MT_WALL;
	case 'f': return MT_FLOOR;
	case 'r': return MT_RUBBLE;
	case 'R': return MT_RUIN;
	case 'b': return MT_BELLSHARD;
	case 'p': return MT_PATH;
	case '+': return MT_FLOWERS;
	case 'S': return MT_SALT;
	case 'B': return MT_BRINE;
	case 'd': return MT_DUNE;
	case 'O': return MT_OBSFLOOR;
	case 'G': return MT_GLASSWALL;
	case 'k': return MT_GEAR;
	case 'L': return MT_SHELF;
	case 'F': return MT_SANDFALL;
	case 'M': return MT_MAW;
	case 'x': return MT_SCREE;
	default: return MT_VOID;
	}
}

static int solid_char(char c) {
	switch (c) {
	case '.': case ',': case ':': case '_': case 'g': case 'm': case 'o': case 'f': case 'p': case '+':
	case 'S': case 'O': case 'k': case 'x': return 0;
	default: return 1;
	}
}

static char map_at(int mx, int my) {
	if (mx < 0 || my < 0 || mx >= Zc->w || my >= Zc->h) return ' ';
	return Zc->rows[my][mx];
}

static int obj_hit(const Obj *o, int x, int y) {
	int t = o->e->type;
	if (!o->alive || o->hidden || t == ENT_FOE || t == ENT_TRIGGER || t == ENT_EXIT) return 0;
	int ox = o->x >> FP, oy = o->y >> FP;
	int hw = t == ENT_BOSS ? 22 : 7, hh = t == ENT_BOSS ? 14 : 10;
	return x >= ox - hw && x <= ox + hw && y >= oy - hh && y <= oy + 3;
}

static const s8 box_x[4] = {-5, 4, -5, 4}, box_y[4] = {-5, -5, 0, 0};

/* an object that already overlaps the player (one shown in a scene on top of her) never traps her */
static int obj_blocks(int x, int y) {
	for (int i = 0; i < nobj; ++i) {
		if (!obj_hit(&objs[i], x, y)) continue;
		int inside = 0;
		for (int k = 0; k < 4 && !inside; ++k)
			inside = obj_hit(&objs[i], (px >> FP) + box_x[k], (py >> FP) + box_y[k]);
		if (!inside) return 1;
	}
	return 0;
}

static int blocked(int x, int y) {
	for (int k = 0; k < 4; ++k) {
		int X = x + box_x[k], Y = y + box_y[k];
		if (X < 0 || Y < 0) return 1;
		if (solid_char(map_at(X >> 4, Y >> 4))) return 1;
		if (obj_blocks(X, Y)) return 1;
	}
	return 0;
}

static void draw_map(void) {
	bg_field_mode();
	for (int y = 0; y < 32; ++y)
		for (int x = 0; x < 32; ++x) bg_field_put(x, y, meta_of(map_at(x, y)));
}

/* ---------------------------------------------------------------- objects */
static int foe_gfx_of(int group) { return ENEMY[GROUPS[group].e[0]].fgfx; }

static int hide_f1;
void field_hide_follower(int on) { hide_f1 = on; }

int boss_beaten(int ev) {
	switch (ev) {
	case EV_GAP_BOSS: return flag(F_BOSS_BEATEN);
	case EV_MAW_BOSS: return flag(F_GOLA_BEATEN);
	case EV_CANTORE: return flag(F_BRUNO_CANTORE);
	case EV_ROVESCIO: return flag(F_ROVESCIO_BEATEN);
	}
	return 0;
}

static void spawn(void) {
	nobj = 0;
	for (const Ent *e = Zc->ents; e->type != ENT_END && nobj < MAX_OBJ; ++e) {
		Obj *o = &objs[nobj];
		memzero(o, sizeof(*o));
		o->e = e;
		o->x = o->hx = (e->x * 16 + 8) << FP;
		o->y = o->hy = (e->y * 16 + 14) << FP;
		o->alive = 1;
		o->slot = SLOT_OBJ(nobj);
		o->loaded = -1;
		switch (e->type) {
		case ENT_NPC: o->gfx = e->a; break;
		case ENT_STATUE: o->gfx = e->a ? e->a : G_F_AURELIO_GLASS; break;
		case ENT_CHEST: o->gfx = (S.chests >> e->id & 1) ? G_P_CHEST_OPEN : G_P_CHEST; break;
		case ENT_LANTERN: o->gfx = G_P_LANTERN; break;
		case ENT_FOE:
			o->gfx = foe_gfx_of(e->a);
			if (S.beaten >> e->id & 1) o->alive = 0;
			break;
		case ENT_BOSS:
			o->gfx = foe_gfx_of(e->a);
			o->y += 8 << FP;
			if (boss_beaten(e->b)) o->alive = 0;
			break;
		default: o->gfx = -1; break;
		}
		/* story-dependent visibility */
		if (zone_id == Z_PLAZA && e->type == ENT_NPC && e->id == 0 && flag(F_PROLOGUE_DONE)) o->gfx = G_F_AURELIO_GLASS;
		if (zone_id == Z_REEDS && e->type == ENT_NPC && e->id == 2 && flag(F_NINI_JOINED)) o->hidden = 1;
		if (zone_id == Z_BEACH && e->type == ENT_NPC && e->id == 3) o->gfx = G_P_BELLPOST;
		if (zone_id == Z_BEACH && e->type == ENT_NPC && e->id == 6 && flag(F_BRUNO_JOINED)) o->hidden = 1;
		/* the beach crabs stay buried until the tutorial fight is over */
		if (zone_id == Z_BEACH && e->type == ENT_FOE && !flag(F_TUTORIAL_FIGHT)) o->alive = 0;
		/* Act II: Ottavio leaves his observatory once he joins; Bruno stays at the Maw, in glass */
		if (zone_id == Z_DUNES && e->type == ENT_NPC && e->id == 0 && flag(F_BRUNO_LOST)) o->hidden = 1;
		if (zone_id == Z_SALT && e->type == ENT_NPC && e->id == 0 && flag(F_DOOR_OPEN)) o->gfx = G_P_DOOR_OPEN;
		if (zone_id == Z_MAW && e->type == ENT_NPC && e->id == 1 && !flag(F_BRUNO_LOST)) o->hidden = 1;
		++nobj;
	}
}

static void draw_field(void);

void field_set_npc_gfx(int ent_id, int gfx) {
	for (int i = 0; i < nobj; ++i)
		if (objs[i].e->type == ENT_NPC && objs[i].e->id == ent_id) objs[i].gfx = gfx;
	draw_field();
}

void field_wake_foes(void) {
	for (int i = 0; i < nobj; ++i)
		if (objs[i].e->type == ENT_FOE && !(S.beaten >> objs[i].e->id & 1)) objs[i].alive = 1;
}

void field_show_npc(int ent_id) {
	for (int i = 0; i < nobj; ++i)
		if (objs[i].e->type == ENT_NPC && objs[i].e->id == ent_id) objs[i].hidden = 0;
	draw_field();
}

void field_hide_npc(int ent_id) {
	for (int i = 0; i < nobj; ++i)
		if (objs[i].e->type == ENT_NPC && objs[i].e->id == ent_id) objs[i].hidden = 1;
	draw_field();
}

void field_player_face(int dir) { pdir = dir; }
void field_goto(int dest) { pending_dest = dest; }

/* ---------------------------------------------------------------- drawing */
typedef struct { s16 x, y, gfx, slot; u16 flags; s32 key; } DrawItem;

static int hero_gfx(int h, int dir, int fr) {
	int d = dir == 0 ? 0 : dir == 1 ? 1 : 2;
	return hd(h)->field_base + d * 3 + fr;
}

static void draw_field(void) {
	DrawItem it[MAX_OBJ + 3];
	int n = 0;
	/* player and followers */
	static const u8 walk[4] = {1, 0, 2, 0};
	int fr = pmove ? walk[(g_frame >> 3) & 3] : 0;
	for (int k = 0; k < S.party_n && k < 3; ++k) {
		if (k == 1 && hide_f1) continue;
		s32 x, y;
		int d;
		if (k == 0) { x = px; y = py; d = pdir; }
		else {
			int idx = (hist_i - k * 12) & 63;
			x = hist_x[idx]; y = hist_y[idx]; d = hist_d[idx];
		}
		int g = hero_gfx(k, d, fr);
		int slot = k == 0 ? SLOT_P : k == 1 ? SLOT_F1 : SLOT_F2;
		if (ploaded[k] != g) { spr_load(g, slot); ploaded[k] = g; }
		it[n].x = (x >> FP) - 8 - cam_x;
		it[n].y = (y >> FP) - 30 - cam_y;
		it[n].gfx = g;
		it[n].slot = slot;
		it[n].flags = d == 3 ? OBJ_HFLIP : 0;
		it[n].key = y + (k == 0 ? 1 : 0);
		++n;
	}
	for (int i = 0; i < nobj; ++i) {
		Obj *o = &objs[i];
		if (!o->alive || o->hidden || o->gfx < 0) continue;
		int g = o->gfx;
		if (o->e->type == ENT_FOE || o->e->type == ENT_BOSS) g += (g_frame >> 4) & 1;
		if (o->stun && (o->stun & 4)) continue;
		if (o->loaded != g) { spr_load(g, o->slot); o->loaded = g; }
		int w = GFX[g].w, h = GFX[g].h;
		it[n].x = (o->x >> FP) - w / 2 - cam_x;
		it[n].y = (o->y >> FP) - h + 2 - cam_y;
		it[n].gfx = g;
		it[n].slot = o->slot;
		it[n].flags = (o->e->type == ENT_FOE && o->vx > 0) ? OBJ_HFLIP : 0;
		it[n].key = o->y;
		++n;
	}
	/* sort by depth: nearer (bigger y) first so it is drawn on top */
	for (int i = 1; i < n; ++i) {
		DrawItem t = it[i];
		int j = i - 1;
		while (j >= 0 && it[j].key < t.key) { it[j + 1] = it[j]; --j; }
		it[j + 1] = t;
	}
	obj_begin();
	if (swing_t > 0) {
		static const s8 dx[4] = {0, 0, -14, 14}, dy[4] = {10, -22, -8, -8};
		obj_put((px >> FP) + dx[pdir] - 8 - cam_x, (py >> FP) + dy[pdir] - 8 - cam_y, 16, 16, 1000, 0, OBJ_PRIO(1));
		--swing_t;
	}
	for (int i = 0; i < n; ++i) obj_spr(it[i].x, it[i].y, it[i].gfx, it[i].slot, it[i].flags, OBJ_PRIO(1));
}

static void camera(void) {
	int mw = Zc->w * 16, mh = Zc->h * 16;
	cam_x = clamp((px >> FP) - 120, 0, mw > 240 ? mw - 240 : 0);
	cam_y = clamp((py >> FP) - 84, 0, mh > 160 ? mh - 160 : 0);
	bg_scroll(cam_x, cam_y);
}

static void refresh_all(void) {
	for (int i = 0; i < nobj; ++i)
		if (objs[i].e->type == ENT_BOSS && boss_beaten(objs[i].e->b)) objs[i].alive = 0;
	txt_clear();
	draw_map();
	for (int k = 0; k < 3; ++k) ploaded[k] = -1;
	for (int i = 0; i < nobj; ++i) objs[i].loaded = -1;
	spr_load(G_U_SPARK0, 1000);
	camera();
	draw_field();
}

void field_restore(void) {
	refresh_all();
	frame();
	fade_in(4);
}

/* put the player on a free spot next to a lantern: below, right, left or above it */
static void place_at_lantern(const Obj *o) {
	static const s8 dx[4] = {0, 1, -1, 0}, dy[4] = {1, 0, 0, -1};
	for (int k = 0; k < 4; ++k) {
		s32 x = o->x + (dx[k] * 16 << FP), y = o->y + (dy[k] * 16 << FP);
		if (!blocked(x >> FP, y >> FP)) { px = x; py = y; return; }
	}
	px = o->x;
	py = o->y + (16 << FP);
}

/* ---------------------------------------------------------------- battles from the field */
int field_battle(int group, int first_strike, int foe_id) {
	const Group *G = &GROUPS[group];
	int r = battle(G->e, G->n, Zc->arena, ENEMY[G->e[0]].size == 128, first_strike);
	if (r == BR_WIN && foe_id >= 0) S.beaten |= 1u << foe_id;
	if (r == BR_WIN) S.bond_talked = 0;
	if (r == BR_LOSE) {
		/* wake at the last lantern of this zone (or its start) */
		party_heal_full();
		S.beaten = 0;
		refresh_all();
		fade_in(4);
		dialog(W_TESSA, "...La sabbia mi ha risputata. Siamo di nuovo alla luce della lanterna.");
		for (int i = 0; i < nobj; ++i)
			if (objs[i].e->type == ENT_LANTERN) place_at_lantern(&objs[i]);
		{
			for (int i = 0; i < nobj; ++i)
				if (objs[i].e->type == ENT_FOE) objs[i].alive = !(S.beaten >> objs[i].e->id & 1);
		}
	}
	refresh_all();
	frame();
	fade_in(4);
	return r;
}

/* ---------------------------------------------------------------- interactions */
static void give(const Ent *e) {
	char buf[48];
	int n = 0;
	const char *pre = "Trovato: ";
	const char *what = "?";
	switch (e->a) {
	case IT_FLASK_SHARD: ++S.flask_max; ++S.items[IT_AMPOLLA]; what = "frammento d'Ampolla (+1)"; break;
	case IT_SALT: ++S.items[IT_SALE]; what = "Sale vivo"; break;
	case IT_VETRINO: S.vetrini_owned |= 1u << e->b; what = VETRINO[e->b].name; pre = "Vetrino: "; break;
	}
	while (*pre) buf[n++] = *pre++;
	while (*what && n < 46) buf[n++] = *what++;
	buf[n] = 0;
	sfx(SFX_CHEST);
	toast(buf);
	if (e->a == IT_VETRINO) dialog(WHO_NONE, "Equipaggia i Vetrini dal menu (START). Dopo 4 vittorie il loro effetto si apprende per sempre.");
}

static void lantern(Obj *o) {
	static const char *const items[] = {"Riposa e salva", "Bivacco", "Gruppo", "Riparti"};
	S.zone = zone_id;
	S.lantern = o->e->id;
	if (!flag(F_FIRST_LANTERN)) {
		set_flag(F_FIRST_LANTERN);
		dialog(WHO_NONE, "Le Lanterne delle carovane passate bruciano ancora. Riposare qui cura il gruppo e salva, ma la sabbia rianima i nemici sconfitti.");
	}
	for (;;) {
		int c = menu_choice(120, 40, 112, items, 4, 0);
		if (c == 0) {
			party_heal_full();
			S.beaten = 0;
			S.bond_talked = 0;
			for (int i = 0; i < nobj; ++i)
				if (objs[i].e->type == ENT_FOE) objs[i].alive = 1;
			save_write();
			sfx(SFX_HEAL);
			flash();
			toast("Riposati. Partita salvata.");
		} else if (c == 1) {
			fade_out(3);
			obj_begin();
			camp();
			refresh_all();
			fade_in(3);
		} else if (c == 2) {
			party_menu();
			refresh_all();
		} else {
			return;
		}
	}
}

static void interact(void) {
	static const s8 dx[4] = {0, 0, -1, 1}, dy[4] = {1, -1, 0, 0};
	int fx = (px >> FP) + dx[pdir] * 14, fy = (py >> FP) + dy[pdir] * 14 - 3;
	for (int i = 0; i < nobj; ++i) {
		Obj *o = &objs[i];
		if (!o->alive || o->hidden) continue;
		int t = o->e->type;
		int ox = o->x >> FP, oy = o->y >> FP;
		int r = t == ENT_BOSS ? 28 : 11;
		if (fx < ox - r || fx > ox + r || fy < oy - r - 6 || fy > oy + r) continue;
		switch (t) {
		case ENT_NPC: story_event(o->e->b); refresh_all(); return;
		case ENT_STATUE: dialog(WHO_NONE, statue_text(o->e->b)); return;
		case ENT_CHEST:
			if (S.chests >> o->e->id & 1) { dialog(WHO_NONE, "È vuoto."); return; }
			S.chests |= 1u << o->e->id;
			o->gfx = G_P_CHEST_OPEN;
			draw_field();
			frame();
			give(o->e);
			return;
		case ENT_LANTERN: lantern(o); return;
		case ENT_BOSS: story_event(o->e->b); refresh_all(); return;
		default: break;
		}
	}
	/* nothing to talk to: swing the blowpipe */
	swing_t = 8;
	sfx(SFX_DODGE);
	for (int i = 0; i < nobj; ++i) {
		Obj *o = &objs[i];
		if (!o->alive || o->e->type != ENT_FOE || o->stun) continue;
		int ox = o->x >> FP, oy = o->y >> FP;
		if (fx > ox - 16 && fx < ox + 16 && fy > oy - 20 && fy < oy + 12) {
			draw_field();
			frame();
			int r = field_battle(o->e->a, 1, o->e->id);
			if (r == BR_WIN) o->alive = 0;
			else if (r == BR_FLEE) o->stun = 120;
			return;
		}
	}
}

/* ---------------------------------------------------------------- enemies */
static void update_foes(void) {
	for (int i = 0; i < nobj; ++i) {
		Obj *o = &objs[i];
		if (!o->alive || o->e->type != ENT_FOE) continue;
		if (o->stun) { --o->stun; continue; }
		int dx = (px - o->x) >> FP, dy = (py - o->y) >> FP;
		int dist = (dx < 0 ? -dx : dx) + (dy < 0 ? -dy : dy);
		s32 sp = 0x90;
		if (dist < 64) {
			o->vx = dx > 4 ? 1 : dx < -4 ? -1 : 0;
			o->vy = dy > 4 ? 1 : dy < -4 ? -1 : 0;
			sp = 0xE0;
		} else if (o->wt-- == 0) {
			o->wt = 40 + rndr(60);
			int r = rndr(5);
			o->vx = r == 1 ? 1 : r == 2 ? -1 : 0;
			o->vy = r == 3 ? 1 : r == 4 ? -1 : 0;
			/* stay near home */
			if (((o->x - o->hx) >> FP) > 40) o->vx = -1;
			if (((o->x - o->hx) >> FP) < -40) o->vx = 1;
			if (((o->y - o->hy) >> FP) > 40) o->vy = -1;
			if (((o->y - o->hy) >> FP) < -40) o->vy = 1;
		}
		s32 nx = o->x + o->vx * sp, ny = o->y + o->vy * sp;
		if (!solid_char(map_at((nx >> FP) >> 4, ((o->y >> FP) - 2) >> 4))) o->x = nx;
		if (!solid_char(map_at((o->x >> FP) >> 4, ((ny >> FP) - 2) >> 4))) o->y = ny;
		if (dist < 14) {
			int r = field_battle(o->e->a, 0, o->e->id);
			if (r == BR_WIN) o->alive = 0;
			else o->stun = 150;
			return;
		}
	}
}

/* ---------------------------------------------------------------- triggers & exits */
static int check_areas(void) {
	int mx = (px >> FP) >> 4, my = ((py >> FP) - 2) >> 4;
	int now = -1;
	for (int i = 0; i < nobj; ++i) {
		const Ent *e = objs[i].e;
		if (e->type != ENT_TRIGGER && e->type != ENT_EXIT) continue;
		if (mx >= e->x && mx < e->x + e->w && my >= e->y && my < e->y + e->h) { now = i; break; }
	}
	if (now != in_trigger) {
		in_trigger = now;
		if (now >= 0) {
			const Ent *e = objs[now].e;
			if (e->type == ENT_TRIGGER) {
				story_event(e->b);
				refresh_all();
			} else {
				/* exits */
				if (zone_id == Z_PLAZA && !flag(F_PROLOGUE_DONE)) {
					dialog(W_TESSA, "Non ancora. Il maestro Aurelio mi aspetta in piazza.");
					py -= 10 << FP;
					return -1;
				}
				if (zone_id == Z_PLAZA) { story_event(EV_LEAVE_PLAZA); return DEST_WORLDMAP; }
				if (zone_id == Z_BEACH && !flag(F_BRUNO_JOINED)) {
					dialog(W_TESSA, "Quella campana... qualcuno è vivo. Prima devo trovarlo.");
					py -= 10 << FP;
					return -1;
				}
				return e->b;
			}
		}
	}
	return -1;
}

/* ---------------------------------------------------------------- main loop */
void field_place_player(int mx, int my) {
	px = (mx * 16 + 8) << FP;
	py = (my * 16 + 14) << FP;
}

int field_run(int zone, int entry) {
	zone_id = zone;
	Zc = &ZONES[zone];
	S.zone = zone;
	spawn();
	field_place_player(Zc->start_x, Zc->start_y);
	if (entry == 1)
		for (int i = 0; i < nobj; ++i)
			if (objs[i].e->type == ENT_LANTERN && objs[i].e->id == S.lantern) place_at_lantern(&objs[i]);
	pdir = 1;
	for (int i = 0; i < 64; ++i) { hist_x[i] = px; hist_y[i] = py; hist_d[i] = pdir; }
	hist_i = 0;
	in_trigger = -1;
	pending_dest = -1;
	music_play(Zc->music);
	refresh_all();
	frame();
	fade_in(3);
	toast(Zc->name);
	/* entering may trigger the start event */
	int d = check_areas();
	if (d >= 0) return d;
	for (;;) {
		pmove = 0;
		s32 sp = (key_held & KEY_B) ? 0x200 : 0x168;
		s32 nx = px, ny = py;
		if (key_held & KEY_LEFT) { nx -= sp; pdir = 2; pmove = 1; }
		else if (key_held & KEY_RIGHT) { nx += sp; pdir = 3; pmove = 1; }
		if (key_held & KEY_UP) { ny -= sp; if (!(key_held & (KEY_LEFT | KEY_RIGHT))) pdir = 1; pmove = 1; }
		else if (key_held & KEY_DOWN) { ny += sp; if (!(key_held & (KEY_LEFT | KEY_RIGHT))) pdir = 0; pmove = 1; }
		if (nx != px && !blocked(nx >> FP, py >> FP)) px = nx;
		if (ny != py && !blocked(px >> FP, ny >> FP)) py = ny;
		if (pmove) {
			if (((g_frame & 1) == 0)) {
				hist_i = (hist_i + 1) & 63;
				hist_x[hist_i] = px;
				hist_y[hist_i] = py;
				hist_d[hist_i] = pdir;
			}
		}
		camera();
		update_foes();
		if (key_hit & KEY_A) interact();
		if (key_hit & KEY_START) {
			sfx(SFX_OK);
			party_menu();
			refresh_all();
		}
		d = check_areas();
		if (d >= 0) {
			fade_out(3);
			obj_begin();
			txt_clear();
			bg_hide();
			frame();
			return d;
		}
		if (pending_dest >= 0) {
			obj_begin();
			txt_clear();
			bg_hide();
			frame();
			return pending_dest;
		}
		draw_field();
		frame();
	}
}

const char *statue_text(int id) {
	switch (id) {
	case TX_STATUE_BREAD: return "Un Cantore di vetro. Il vento gli passa attraverso e canta: \"...il pane è nel forno...\"";
	case TX_STATUE_MINUTE: return "Una donna di vetro con le mani alzate. Canta piano: \"...ancora un minuto...\"";
	case TX_STATUE_MAMMA: return "Un uomo di vetro, girato verso il mare. Canta: \"...mamma?...\"";
	case TX_STATUE_OLDCARAVAN: return "Vetro vecchio, incrostato di sabbia. Sul mantello c'è un numero: 7. La Settima Carovana. Non canta più.";
	case TX_STATUE_SAILOR: return "Un marinaio di vetro, aggrappato a una cima che non c'è più. Canta: \"...tenete la rotta...\"";
	case TX_TWELFTH_A: return "Una donna di vetro con il bastone da capocarovana. Sulla fibbia: Lisa Ferro, Dodicesima. Canta: \"...ancora dieci passi...\"";
	case TX_TWELFTH_B: return "Due ragazzi di vetro, schiena contro schiena. Cantano insieme, sfasati di un soffio: \"...non lasciarmi...\"";
	case TX_TWELFTH_C: return "Un vecchio di vetro seduto su una cassa di mappe vuota. Canta: \"...Ottavio, corri...\"";
	case TX_SALT_WORKER: return "Un salinaro di vetro con il rastrello alzato. Il sale gli copre i piedi. Non canta: il sale gli ha chiuso la bocca.";
	case TX_LANTERNA: return "Un carovaniere della Lanterna. Vetro nuovo, ancora lucido. Canta: \"...tenetevi alla corda...\"";
	case TX_SLOPE_CLIMBER: return "Uno scalatore di vetro aggrappato alla roccia, più in alto di chiunque altro. Canta: \"...si vede la cima...\"";
	case TX_JAR_A: return "Un barattolo di vetro. Dentro, una voce di bambino: \"...posso tenere il cane?...\" Sull'etichetta: anno 41.";
	case TX_JAR_B: return "Un barattolo. Una donna ride, poi dice: \"...domani, te lo prometto...\" Sull'etichetta: anno 87.";
	case TX_JAR_C: return "Un barattolo. Un uomo fischia la nota delle canne del Canneto: un La, un po' calante.";
	case TX_JAR_AURELIO: return "Un barattolo con l'etichetta di quest'anno. Dentro, una voce che Tessa conosce bene: \"...Ascolta...\"";
	}
	return "";
}
