/* CLESSIDRA - dialogue boxes with portraits, narration, menus. */
#include "game.h"

#define PORTRAIT_SLOT 896

static const struct { const char *name; int gfx; } WHO[] = {
	{"Tessa", G_PT_TESSA},
	{"Bruno", G_PT_BRUNO},
	{"Ninì", G_PT_NINI},
	{"Mastro Aurelio", G_PT_AURELIO},
	{"Aurelio, di vetro", G_PT_AURELIO_GLASS},
	{"Il Sagrestano", -1},
	{"Voce", -1},
	{"Carovaniere", -1},
	{"Ottavio", G_PT_OTTAVIO},
	{"Bruno, di vetro", G_PT_BRUNO_GLASS},
	{"La Fondatrice", -1},
	{"Registro del Consiglio", -1},
	{"Cantore di Bruno", -1},
};

void ui_reset_sprites(void) { obj_begin(); }

/* read by the emulator test scripts: 1 while a dialogue, narration or choice waits for a key */
volatile int dbg_dialog, dbg_menu;

void dialog(int who, const char *text) {
	int base = obj_count();
	const char *name = who >= 0 ? WHO[who].name : 0;
	int gfx = who >= 0 ? WHO[who].gfx : -1;
	if (gfx >= 0) spr_load(gfx, PORTRAIT_SLOT);
	dbg_dialog = 1;
	const char *page = text;
	while (*page) {
		int shown = 0, done = 0, consumed = 0, drawn = -1;
		txt_fill(0, 96, 240, 64, C_CLEAR);
		txt_box(2, 110, 236, 48);
		if (name) {
			int w = txt_width(name) + 10;
			txt_box(6, 99, w, 13);
			txt_draw(11, 101, name, C_GOLD);
		}
		for (;;) {
			/* the text only needs drawing while it is still appearing */
			int want = done ? 9999 : shown;
			if (want != drawn) {
				consumed = txt_wrap(9, 114, 222, page, C_WHITE, 10, 4, want);
				drawn = want;
				if (done && page[consumed]) txt_draw(226, 148, "|", C_GOLD);
			}
			obj_trunc(base);
			if (gfx >= 0) obj_spr(170, 46, gfx, PORTRAIT_SLOT, 0, OBJ_PRIO(0));
			frame();
			if (!done) {
				shown += 2;
				int total = 0;
				for (const char *c = page; c < page + consumed && *c; ++c)
					if ((*c & 0xC0) != 0x80) ++total;
				if (key_hit & (KEY_A | KEY_B)) shown = 9999;
				if (shown >= total) done = 1;
			} else if (key_hit & (KEY_A | KEY_B)) {
				sfx(SFX_MOVE);
				break;
			}
		}
		page += consumed;
		while (*page == ' ' || *page == '\n') ++page;
	}
	txt_fill(0, 96, 240, 64, C_CLEAR);
	obj_trunc(base);
	dbg_dialog = 0;
	frame();
}

void narrate(const char *text) {
	int base = obj_count();
	set_bright(0);
	const char *page = text;
	while (*page) {
		txt_fill(0, 0, 240, 160, C_INK);
		int consumed = txt_wrap(20, 46, 200, page, C_LGREY, 12, 6, 9999);
		obj_trunc(base);
		for (int i = 0; i < 20; ++i) frame();
		txt_draw(214, 140, "|", C_GOLD);
		wait_key(KEY_A | KEY_B);
		sfx(SFX_MOVE);
		page += consumed;
		while (*page == ' ' || *page == '\n') ++page;
	}
	txt_clear();
	frame();
}

int menu_choice(int x, int y, int w, const char *const *items, int n, int start) {
	int sel = start;
	int h = n * 12 + 8;
	dbg_dialog = 1;
	dbg_menu = 1;
	for (;;) {
		txt_box(x, y, w, h);
		for (int i = 0; i < n; ++i) {
			txt_draw(x + 14, y + 5 + i * 12, items[i], i == sel ? C_YELLOW : C_WHITE);
			if (i == sel) txt_draw(x + 4, y + 5 + i * 12, "}", C_GOLD);
		}
		frame();
		if (key_rep & KEY_UP) { sel = (sel + n - 1) % n; sfx(SFX_MOVE); }
		if (key_rep & KEY_DOWN) { sel = (sel + 1) % n; sfx(SFX_MOVE); }
		if (key_hit & KEY_A) { sfx(SFX_OK); txt_fill(x, y, w, h, C_CLEAR); dbg_dialog = dbg_menu = 0; return sel; }
		if (key_hit & KEY_B) { sfx(SFX_CANCEL); txt_fill(x, y, w, h, C_CLEAR); dbg_dialog = dbg_menu = 0; return -1; }
	}
}

void toast(const char *text) {
	int w = txt_width(text) + 16;
	int x = 120 - w / 2;
	txt_box(x, 6, w, 16);
	txt_draw(x + 8, 10, text, C_WHITE);
	for (int i = 0; i < 70; ++i) {
		frame();
		if (i > 10 && (key_hit & (KEY_A | KEY_B))) break;
	}
	txt_fill(x, 6, w, 16, C_CLEAR);
	frame();
}
