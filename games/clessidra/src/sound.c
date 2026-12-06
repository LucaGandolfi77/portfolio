/* CLESSIDRA sound: a tiny sequencer on the GBA's DMG channels.
 *  ch2 square = melody, ch3 wave = bass, ch4 noise = drums, ch1 square (+sweep) = effects.
 * All music below is original, written note by note for this game. */
#include "gba.h"
#include "sound.h"

int g_music;

/* note numbers are MIDI; 0 = rest, 0xFF = end (loop) */
#define END 0xFF
/* drums: 1 kick, 2 snare, 3 hat */

/* "Ascolta" - title and the Night of Turning (A minor, slow) */
static const u8 t_title_m[] = {69, 2, 72, 2, 76, 4, 74, 2, 72, 2, 71, 4, 69, 2, 71, 2, 72, 4, 64, 4, 0, 4,
	65, 2, 69, 2, 72, 4, 71, 2, 67, 2, 76, 4, 74, 4, 72, 2, 71, 2, 69, 8, END};
static const u8 t_title_b[] = {45, 8, 45, 8, 41, 8, 40, 8, 41, 8, 43, 8, 40, 8, 45, 8, END};
/* "Mare Fermo" - field (D dorian) */
static const u8 t_field_m[] = {74, 2, 77, 2, 81, 4, 79, 2, 77, 2, 76, 4, 74, 2, 76, 2, 77, 2, 74, 2, 72, 4, 69, 4,
	71, 2, 72, 2, 74, 4, 77, 2, 76, 2, 72, 4, 74, 8, 0, 8, END};
static const u8 t_field_b[] = {50, 4, 45, 4, 50, 4, 45, 4, 50, 4, 45, 4, 48, 4, 43, 4, 43, 4, 50, 4, 45, 4, 48, 4,
	50, 4, 45, 4, 50, 8, END};
static const u8 t_field_d[] = {1, 4, 3, 4, 2, 4, 3, 4, END};
/* "Canneto" - the whistling reeds (G mixolydian, airy) */
static const u8 t_reeds_m[] = {79, 3, 74, 1, 76, 2, 77, 2, 79, 4, 81, 2, 79, 2, 77, 4, 74, 4,
	72, 2, 74, 2, 77, 2, 76, 2, 74, 8, 0, 4, 67, 2, 71, 2, 74, 4, 72, 4, 71, 8, END};
static const u8 t_reeds_b[] = {43, 6, 50, 2, 41, 6, 48, 2, 43, 6, 50, 2, 45, 6, 50, 2, 43, 8, 41, 8, END};
static const u8 t_reeds_d[] = {3, 2, 3, 2, 2, 2, 3, 2, END};
/* "Rintocco" - battle (E minor, fast) */
static const u8 t_battle_m[] = {76, 1, 0, 1, 76, 1, 79, 1, 83, 2, 81, 2, 79, 1, 78, 1, 76, 2, 74, 2, 71, 2,
	72, 2, 74, 2, 76, 2, 79, 2, 78, 2, 75, 2, 76, 4,
	76, 1, 0, 1, 76, 1, 79, 1, 83, 2, 84, 2, 83, 1, 81, 1, 79, 2, 78, 2, 76, 2,
	72, 2, 71, 2, 69, 2, 71, 2, 72, 2, 75, 2, 76, 4, END};
static const u8 t_battle_b[] = {40, 1, 52, 1, 40, 1, 52, 1, 40, 1, 52, 1, 40, 1, 52, 1, 36, 1, 48, 1, 36, 1, 48, 1,
	36, 1, 48, 1, 36, 1, 48, 1, 38, 1, 50, 1, 38, 1, 50, 1, 38, 1, 50, 1, 38, 1, 50, 1,
	35, 1, 47, 1, 35, 1, 47, 1, 35, 1, 47, 1, 35, 1, 47, 1, END};
static const u8 t_battle_d[] = {1, 1, 3, 1, 2, 1, 3, 1, END};
/* "Il Sagrestano" - boss (C phrygian, 6/8) */
static const u8 t_boss_m[] = {72, 3, 73, 3, 72, 3, 67, 3, 68, 3, 67, 3, 65, 3, 63, 3, 72, 3, 75, 3, 79, 3, 80, 3,
	79, 6, 73, 6, 84, 2, 85, 1, 84, 3, 79, 3, 80, 3, 79, 3, 77, 3, 75, 3, 73, 6, 72, 6, 0, 6, END};
static const u8 t_boss_b[] = {36, 3, 48, 3, 36, 3, 48, 3, 44, 3, 56, 3, 44, 3, 43, 3, 48, 3, 48, 3, 51, 3, 53, 3,
	43, 6, 49, 6, 36, 3, 48, 3, 36, 3, 48, 3, 44, 3, 44, 3, 43, 3, 43, 3, 41, 6, 36, 6, 36, 6, END};
static const u8 t_boss_d[] = {1, 3, 2, 3, 1, 1, 1, 2, 2, 3, END};
/* "Bivacco" - camp waltz (F major) */
static const u8 t_camp_m[] = {72, 2, 77, 2, 81, 2, 79, 4, 77, 2, 76, 2, 79, 2, 72, 2, 77, 6, 81, 2, 82, 2, 81, 2,
	79, 2, 77, 2, 74, 2, 72, 2, 76, 2, 79, 2, 77, 6, END};
static const u8 t_camp_b[] = {53, 6, 48, 6, 48, 6, 53, 6, 50, 6, 46, 6, 48, 6, 53, 6, END};
/* victory fanfare (no loop) */
static const u8 t_win_m[] = {67, 2, 72, 2, 76, 2, 79, 4, 76, 2, 79, 10, 0, 40, END};
static const u8 t_win_b[] = {48, 2, 52, 2, 55, 2, 55, 4, 52, 2, 48, 10, 0, 40, END};

typedef struct { const u8 *m, *b, *d; u8 tick; u8 loop; } Track;
static const Track tracks[MUS_COUNT] = {
	{0, 0, 0, 1, 0},
	{t_title_m, t_title_b, 0, 10, 1},
	{t_field_m, t_field_b, t_field_d, 8, 1},
	{t_battle_m, t_battle_b, t_battle_d, 6, 1},
	{t_boss_m, t_boss_b, t_boss_d, 6, 1},
	{t_camp_m, t_camp_b, 0, 9, 1},
	{t_win_m, t_win_b, 0, 5, 0},
	{t_reeds_m, t_reeds_b, t_reeds_d, 7, 1},
};

typedef struct { const u8 *data; int pos; int left; } Chan;
static Chan cm, cb, cd;
static int tick_left, tick_len, loop;
static int sfx_timer, sfx_noise_timer;

static const u16 base100[12] = {26163, 27718, 29366, 31113, 32963, 34923, 36999, 39200, 41530, 44000, 46616, 49388};
static u32 note_f100(int m) {
	int o = m / 12 - 1;
	u32 f = base100[m % 12];
	return o >= 4 ? f << (o - 4) : f >> (4 - o);
}
static u16 sq_rate(int m) { return 2048 - 13107200u / note_f100(m); }
static u16 wv_rate(int m) { return 2048 - 6553600u / note_f100(m); }

static void wave_load(void) {
	/* soft, slightly hollow bass: half sine + flat */
	static const u32 wave[4] = {0x89ABCDEF, 0xFEDCBA98, 0x76543210, 0x01234567};
	REG_SND3SEL = 0x40;
	for (int i = 0; i < 4; ++i) REG_WAVE_RAM[i] = wave[i];
	REG_SND3SEL = 0x00;
	for (int i = 0; i < 4; ++i) REG_WAVE_RAM[i] = wave[i];
	REG_SND3SEL = 0x80;
}

void snd_init(void) {
	REG_SNDSTAT = 0x80;
	REG_SNDDMGCNT = 0xFF77;
	REG_SNDDSCNT = 2;
	REG_SND1SWEEP = 0x08;
	wave_load();
}

static void chan_start(Chan *c, const u8 *d) {
	c->data = d;
	c->pos = 0;
	c->left = 0;
}

void music_play(int t) {
	if (t == g_music) return;
	g_music = t;
	if (!t) { music_stop(); return; }
	chan_start(&cm, tracks[t].m);
	chan_start(&cb, tracks[t].b);
	chan_start(&cd, tracks[t].d);
	tick_len = tracks[t].tick;
	tick_left = 0;
	loop = tracks[t].loop;
}

void music_stop(void) {
	g_music = 0;
	cm.data = cb.data = cd.data = 0;
	REG_SND2CNT = 0;
	REG_SND2FREQ = 0x8000;
	REG_SND3CNT = 0;
}

static int chan_step(Chan *c, int *note) {
	if (!c->data) return 0;
	if (c->left > 0) { --c->left; return 0; }
	if (c->data[c->pos] == END) {
		if (!loop) { c->data = 0; return 0; }
		c->pos = 0;
	}
	*note = c->data[c->pos];
	c->left = c->data[c->pos + 1] - 1;
	c->pos += 2;
	return 1;
}

static void drum(int k) {
	if (sfx_noise_timer > 0) return;
	switch (k) {
	case 1: REG_SND4CNT = 0xC100 | 0; REG_SND4FREQ = 0x8000 | (5 << 4) | 3; break;
	case 2: REG_SND4CNT = 0x9100; REG_SND4FREQ = 0x8000 | (2 << 4) | 1; break;
	case 3: REG_SND4CNT = 0x5100; REG_SND4FREQ = 0x8000 | (1 << 4) | 0 | 8; break;
	}
}

void snd_tick(void) {
	if (sfx_timer > 0) --sfx_timer;
	if (sfx_noise_timer > 0) --sfx_noise_timer;
	if (!g_music) return;
	if (--tick_left > 0) return;
	tick_left = tick_len;
	int n;
	if (chan_step(&cm, &n)) {
		if (n) {
			REG_SND2CNT = (0xB << 12) | (3 << 8) | (2 << 6);
			REG_SND2FREQ = 0x8000 | sq_rate(n);
		} else {
			REG_SND2CNT = 0;
			REG_SND2FREQ = 0x8000;
		}
	}
	if (chan_step(&cb, &n)) {
		if (n) {
			REG_SND3SEL = 0x80;
			REG_SND3CNT = (1 << 13);
			REG_SND3FREQ = 0x8000 | wv_rate(n);
		} else {
			REG_SND3CNT = 0;
		}
	}
	if (chan_step(&cd, &n) && n) drum(n);
	if (!cm.data && !cb.data && !loop) g_music = 0;
}

/* ------------------------------------------------------------ effects on ch1 / ch4 */
static void sq1(int midi, int vol, int step, int sweep, int duty) {
	REG_SND1SWEEP = sweep;
	REG_SND1CNT = (vol << 12) | (step << 8) | (duty << 6);
	REG_SND1FREQ = 0x8000 | sq_rate(midi);
}
static void noise(int vol, int step, int clk, int div, int width7) {
	REG_SND4CNT = (vol << 12) | (step << 8);
	REG_SND4FREQ = 0x8000 | (clk << 4) | div | (width7 ? 8 : 0);
	sfx_noise_timer = 12;
}

void sfx(int id) {
	sfx_timer = 8;
	switch (id) {
	case SFX_MOVE: sq1(84, 6, 1, 0x08, 2); break;
	case SFX_OK: sq1(88, 9, 2, 0x16, 2); break;
	case SFX_CANCEL: sq1(76, 8, 2, 0x1E, 2); break;
	case SFX_HIT: noise(13, 2, 3, 2, 0); sq1(55, 10, 1, 0x1F, 1); break;
	case SFX_PARRY: sq1(96, 15, 4, 0x08, 0); noise(9, 1, 1, 0, 1); break;
	case SFX_DODGE: noise(8, 2, 2, 1, 0); break;
	case SFX_PERFECT: sq1(100, 12, 3, 0x08, 2); break;
	case SFX_HURT: noise(15, 3, 6, 4, 0); sq1(45, 12, 2, 0x1F, 1); break;
	case SFX_BELL: sq1(81, 15, 7, 0x08, 0); break;
	case SFX_ALERT: sq1(91, 9, 1, 0x08, 1); break;
	case SFX_LEVEL: sq1(84, 12, 5, 0x15, 2); break;
	case SFX_SHARD: sq1(98, 10, 1, 0x1C, 0); noise(5, 1, 0, 0, 1); break;
	case SFX_CHEST: sq1(79, 12, 4, 0x14, 2); break;
	case SFX_HEAL: sq1(72, 10, 5, 0x13, 2); break;
	case SFX_MISS: sq1(52, 9, 2, 0x1D, 3); break;
	case SFX_BREAK: noise(15, 5, 5, 3, 0); sq1(40, 14, 4, 0x1F, 0); break;
	case SFX_CHORD: sq1(88, 13, 6, 0x13, 0); break;
	}
}
