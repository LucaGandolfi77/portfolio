/* CLESSIDRA - La Ventinovesima Carovana. Game Boy Advance.
 * Title screen and the top-level flow between the field, the world map and the story. */
#include "field.h"

/* big title text: the font scaled up by pixel doubling */
static int big_text(int x, int y, const char *s, int col, int sc) {
	while (*s) {
		int c = (u8)*s++;
		int g = c - 32;
		const u8 *rows = &font_rows[g * 8];
		for (int r = 0; r < 8; ++r)
			for (int i = 0; i < 8; ++i)
				if (rows[r] & (0x80 >> i)) {
					txt_fill(x + i * sc + 1, y + r * sc + 1, sc, sc, C_INK);
					txt_fill(x + i * sc, y + r * sc, sc, sc, col);
				}
		x += (font_w[g] + 1) * sc;
	}
	return x;
}

static int big_width(const char *s, int sc) {
	int w = 0;
	while (*s) w += (font_w[(u8)*s++ - 32] + 1) * sc;
	return w;
}

static int title(void) {
	bg_image(bg_title_tiles, BG_TITLE_NTILES, bg_title_map, BG_TITLE_ROWS, bg_title_pal);
	music_play(MUS_TITLE);
	txt_clear();
	big_text(120 - big_width("CLESSIDRA", 3) / 2, 10, "CLESSIDRA", C_GOLD, 3);
	{
		const char *sub = "La Ventinovesima Carovana";
		txt_draws(120 - txt_width(sub) / 2, 122, sub, C_WHITE);
	}
	txt_fill(0, 136, 240, 24, C_INK);
	int has_save = save_exists();
	const char *items[3];
	int n = 0;
	items[n++] = "Nuova partita";
	if (has_save) items[n++] = "Continua";
	items[n++] = "Tempismo facilitato";
	obj_begin();
	frame();
	fade_in(2);
	int sel = has_save ? 1 : 0;
	u32 seed = 0;
	for (;;) {
		txt_fill(0, 136, 240, 24, C_INK);
		for (int i = 0; i < n; ++i) {
			int x = 12 + i * 78;
			txt_draw(x, 144, items[i], i == sel ? C_YELLOW : C_LGREY);
		}
		if (S.easy_timing) txt_draw(204, 128, "facile", C_GREEN);
		else txt_fill(204, 128, 36, 8, 0);
		frame();
		++seed;
		if (key_rep & KEY_LEFT) { sel = (sel + n - 1) % n; sfx(SFX_MOVE); }
		if (key_rep & KEY_RIGHT) { sel = (sel + 1) % n; sfx(SFX_MOVE); }
		if (key_hit & (KEY_A | KEY_START)) {
			sfx(SFX_OK);
			rnd_seed(seed * 2654435761u + 1);
			if (sel == n - 1) { S.easy_timing ^= 1; continue; }
			int cont = has_save && sel == 1;
			/* hidden test modes: hold L+R+SELECT on "Nuova partita" (with Up: Act II, with Down: Act III) */
			if (!cont && (key_held & (KEY_L | KEY_R | KEY_SELECT)) == (KEY_L | KEY_R | KEY_SELECT))
				return key_held & KEY_UP ? 3 : key_held & KEY_DOWN ? 4 : 2;
			fade_out(2);
			txt_clear();
			bg_hide();
			frame();
			return cont;
		}
	}
}

static void test_mode(int act) {
	int easy = S.easy_timing;
	new_game();
	S.easy_timing = easy;
	S.party_n = 3;
	static const u8 act1[] = {F_PROLOGUE_DONE, F_BEACH_INTRO, F_TUTORIAL_FIGHT, F_BRUNO_JOINED, F_REEDS_INTRO,
		F_NINI_JOINED, F_AIM_TUTORIAL, F_FIRST_LANTERN};
	static const u8 act2[] = {F_GAP_INTRO, F_BOSS_BEATEN, F_ACT1_DONE, F_CAMP_SEEN, F_WRECK_DIARY};
	static const u8 act3[] = {F_DUNES_INTRO, F_OTTAVIO_MET, F_SALT_INTRO, F_COUNCIL_TRUTH, F_DOOR_OPEN,
		F_BRUNO_BIRTHDAY, F_MAW_INTRO, F_GOLA_BEATEN, F_BRUNO_LOST, F_ACT2_DONE};
	for (unsigned i = 0; i < sizeof(act1); ++i) set_flag(act1[i]);
	if (act >= 2)
		for (unsigned i = 0; i < sizeof(act2); ++i) set_flag(act2[i]);
	if (act >= 3)
		for (unsigned i = 0; i < sizeof(act3); ++i) set_flag(act3[i]);
	int lv = act == 1 ? 6 : act == 2 ? 10 : 14;
	for (int h = 0; h < H_COUNT; ++h) {
		hero_init(h);
		Hero *H = &S.hero[h];
		H->level = lv;
		H->skill_points = lv - 1;
		H->attr_points = (lv - 1) * 3;
		H->hp = hero_maxhp(h);
	}
	S.vetrini_owned = act == 1 ? 0x3FF : 0x7FF;
	S.flask_max = S.items[IT_AMPOLLA] = 3 + act;
}

int main(void) {
	eng_init();
	S.easy_timing = 0;
	for (;;) {
		int t = title();
		int zone;
		int entry = 0;
		if (t >= 2) {
			test_mode(t - 1);
			zone = t == 2 ? Z_GAP : t == 3 ? Z_DUNES : Z_SLOPE;
		} else if (t == 1 && save_read()) {
			zone = S.zone;
			entry = 1;
		} else {
			int easy = S.easy_timing;
			new_game();
			S.easy_timing = easy;
			prologue();
			zone = Z_PLAZA;
		}
		u32 start_frame = g_frame;
		for (;;) {
			int dest = field_run(zone, entry);
			entry = 0;
			S.play_minutes += (g_frame - start_frame) / 3600;
			start_frame = g_frame - (g_frame - start_frame) % 3600;
			if (dest == DEST_TITLE) break;
			if (zone == Z_PLAZA) { zone = Z_BEACH; continue; }
			if (dest >= DEST_ZONE(0)) { zone = dest - DEST_ZONE(0); continue; }
			zone = worldmap();
		}
	}
}
