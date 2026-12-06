/* CLESSIDRA engine implementation. */
#include "engine.h"
#include "sound.h"

u32 g_frame;
u16 key_held, key_hit, key_rep;
static u16 key_prev;
static int rep_timer;
int g_shake;

/* ------------------------------------------------------------------ helpers */
int clamp(int v, int lo, int hi) { return v < lo ? lo : v > hi ? hi : v; }
void memzero(void *p, int n) {
	u8 *b = p;
	while (n--) *b++ = 0;
}
int str_len(const char *s) {
	int n = 0;
	while (s[n]) ++n;
	return n;
}
char *fmt_int(char *dst, int n) {
	char tmp[12];
	int i = 0;
	char *d = dst;
	if (n < 0) { *d++ = '-'; n = -n; }
	do { tmp[i++] = '0' + n % 10; n /= 10; } while (n);
	while (i) *d++ = tmp[--i];
	*d = 0;
	return dst;
}

/* ------------------------------------------------------------------ random */
static u32 rs = 0x2545F491;
void rnd_seed(u32 s) { rs = s ? s : 0x2545F491; }
u32 rnd(void) {
	rs ^= rs << 13;
	rs ^= rs >> 17;
	rs ^= rs << 5;
	return rs;
}
int rndr(int n) { return n <= 1 ? 0 : (int)((rnd() >> 8) % (u32)n); }

/* ------------------------------------------------------------------ text layer */
#define TXT_CB 2
#define TXT_SB 26
#define TXT_BYTES (600 * 32)
static u8 txt_buf[TXT_BYTES] EWRAM_BSS __attribute__((aligned(4)));
static int txt_dirty;
void txt_mark_dirty(void) { txt_dirty = 1; }

void txt_clear(void) {
	u32 *p = (u32 *)txt_buf;
	for (int i = 0; i < TXT_BYTES / 4; ++i) p[i] = 0;
	txt_dirty = 1;
}

static inline u8 *txt_at(int x, int y) { return &txt_buf[((y >> 3) * 30 + (x >> 3)) * 32 + (y & 7) * 4 + ((x & 7) >> 1)]; }

void txt_pixel(int x, int y, int c) {
	if ((unsigned)x >= 240 || (unsigned)y >= 160) return;
	u8 *p = txt_at(x, y);
	if (x & 1) *p = (*p & 0x0F) | (c << 4);
	else *p = (*p & 0xF0) | c;
}

void txt_fill(int x, int y, int w, int h, int c) {
	if (x < 0) { w += x; x = 0; }
	if (y < 0) { h += y; y = 0; }
	if (x + w > 240) w = 240 - x;
	if (y + h > 160) h = 160 - y;
	if (w <= 0 || h <= 0) return;
	u32 word = c * 0x11111111u;
	for (int yy = y; yy < y + h; ++yy) {
		int xx = x, x1 = x + w;
		while (xx < x1 && (xx & 7)) txt_pixel(xx++, yy, c);
		while (xx + 8 <= x1) {
			*(u32 *)&txt_buf[((yy >> 3) * 30 + (xx >> 3)) * 32 + (yy & 7) * 4] = word;
			xx += 8;
		}
		while (xx < x1) txt_pixel(xx++, yy, c);
	}
	txt_dirty = 1;
}

void txt_box(int x, int y, int w, int h) {
	txt_fill(x + 1, y + 1, w - 2, h - 2, C_NAVY);
	txt_fill(x + 1, y, w - 2, 1, C_BORDER);
	txt_fill(x + 1, y + h - 1, w - 2, 1, C_BORDER);
	txt_fill(x, y + 1, 1, h - 2, C_BORDER);
	txt_fill(x + w - 1, y + 1, 1, h - 2, C_BORDER);
	txt_fill(x + 2, y + 2, w - 4, 1, C_NAVY2);
}

static int glyph_of(const char **ps) {
	const u8 *s = (const u8 *)*ps;
	int c = *s++;
	int g;
	if (c < 0x80) {
		g = (c >= 32 && c < 127) ? c - 32 : '?' - 32;
	} else if (c == 0xC3) {
		int b = *s++;
		static const u8 map[] = {0xA0, 0xA8, 0xA9, 0xAC, 0xB2, 0xB9, 0x88, 0x80};
		g = '?' - 32;
		for (int i = 0; i < 8; ++i)
			if (map[i] == b) g = FONT_ACCENT_BASE + i;
		if (b == 0xA1 || b == 0xA2) g = FONT_ACCENT_BASE + 0;
	} else {
		while ((*s & 0xC0) == 0x80) ++s; /* skip unknown multibyte */
		g = '?' - 32;
	}
	*ps = (const char *)s;
	return g;
}

static int draw_glyph(int x, int y, int g, int col) {
	const u8 *rows = &font_rows[g * 8];
	int w = font_w[g];
	for (int r = 0; r < 8; ++r) {
		u8 bits = rows[r];
		for (int i = 0; bits; ++i, bits <<= 1)
			if (bits & 0x80) txt_pixel(x + i, y + r, col);
	}
	return w + 1;
}

int txt_width(const char *s) {
	int w = 0;
	while (*s) {
		if (*s == '\n') break;
		w += font_w[glyph_of(&s)] + 1;
	}
	return w;
}

int txt_draw(int x, int y, const char *s, int col) {
	while (*s && *s != '\n') x += draw_glyph(x, y, glyph_of(&s), col);
	txt_dirty = 1;
	return x;
}

int txt_draws(int x, int y, const char *s, int col) {
	txt_draw(x + 1, y + 1, s, C_INK);
	return txt_draw(x, y, s, col);
}

int txt_drawn(int x, int y, int n, int col) {
	char b[12];
	return txt_draw(x, y, fmt_int(b, n), col);
}

void txt_center(int y, const char *s, int col) { txt_draws(120 - txt_width(s) / 2, y, s, col); }

void txt_bar(int x, int y, int w, int h, int val, int max, int col) {
	txt_fill(x, y, w, h, C_INK);
	int f = max > 0 ? (w - 2) * clamp(val, 0, max) / max : 0;
	if (val > 0 && f == 0) f = 1;
	txt_fill(x + 1, y + 1, f, h - 2, col);
}

/* Word wrap. Draws at most max_chars characters (typewriter) and max_lines lines.
 * Returns the number of characters consumed by the lines that fit (to page long texts). */
int txt_wrap(int x, int y, int w, const char *s, int col, int line_h, int max_lines, int max_chars) {
	const char *start = s;
	int line = 0, cx = 0, drawn = 0;
	while (*s && line < max_lines) {
		if (*s == '\n') { ++s; ++line; cx = 0; continue; }
		if (*s == ' ' && cx == 0) { ++s; continue; }
		/* measure next word */
		const char *e = s;
		int ww = 0;
		while (*e && *e != ' ' && *e != '\n') ww += font_w[glyph_of(&e)] + 1;
		if (cx > 0 && cx + ww > w) { ++line; cx = 0; if (line >= max_lines) break; continue; }
		while (s < e) {
			int g = glyph_of(&s);
			if (drawn < max_chars) draw_glyph(x + cx, y + line * line_h, g, col);
			++drawn;
			cx += font_w[g] + 1;
		}
		if (*s == ' ') {
			if (drawn < max_chars) ++drawn;
			cx += font_w[0] + 1;
			++s;
		}
	}
	txt_dirty = 1;
	return (int)(s - start);
}

/* ------------------------------------------------------------------ sprites */
typedef struct { u16 a0, a1, a2, a3; } Oam;
static Oam oam[128] __attribute__((aligned(4)));
static int oam_n;

void obj_begin(void) { oam_n = 0; }
int obj_count(void) { return oam_n; }
void obj_trunc(int n) { if (n < oam_n) oam_n = n; }

static int shape_size(int w, int h, u16 *shape, u16 *size) {
	if (w == h) {
		*shape = 0;
		*size = w == 8 ? 0 : w == 16 ? 1 : w == 32 ? 2 : 3;
	} else if (w > h) {
		*shape = 1;
		*size = (w == 16 && h == 8) ? 0 : (w == 32 && h == 8) ? 1 : (w == 32 && h == 16) ? 2 : 3;
	} else {
		*shape = 2;
		*size = (w == 8 && h == 16) ? 0 : (w == 8 && h == 32) ? 1 : (w == 16 && h == 32) ? 2 : 3;
	}
	return 1;
}

int obj_put(int x, int y, int w, int h, int tile, u16 a1flags, u16 prio) {
	if (oam_n >= 128) return -1;
	if (x <= -w || x >= 240 || y <= -h || y >= 160) return -1;
	u16 shape, size;
	shape_size(w, h, &shape, &size);
	Oam *o = &oam[oam_n++];
	o->a0 = (y & 0xFF) | (1 << 13) | (shape << 14);
	o->a1 = (x & 0x1FF) | a1flags | (size << 14);
	o->a2 = (tile & 0x3FF) | prio;
	return oam_n - 1;
}

void obj_spr(int x, int y, int gfx, int slot, u16 flags, u16 prio) {
	int w = GFX[gfx].w, h = GFX[gfx].h;
	if (w <= 64 && h <= 64) {
		obj_put(x, y, w, h, slot, flags, prio);
		return;
	}
	/* 128x128: four 64x64 quarters stored one after another (see spr_load) */
	int flip = flags & OBJ_HFLIP;
	for (int q = 0; q < 4; ++q) {
		int qx = q & 1, qy = q >> 1;
		int dx = flip ? (1 - qx) * 64 : qx * 64;
		obj_put(x + dx, y + qy * 64, 64, 64, slot + q * 128, flags, prio);
	}
}

void obj_aff(int x, int y, int gfx, int slot, int aff, u16 prio) {
	int w = GFX[gfx].w, h = GFX[gfx].h;
	if (oam_n >= 128) return;
	u16 shape, size;
	shape_size(w, h, &shape, &size);
	Oam *o = &oam[oam_n++];
	o->a0 = ((y - h / 2) & 0xFF) | (3 << 8) | (1 << 13) | (shape << 14);
	o->a1 = ((x - w / 2) & 0x1FF) | (aff << 9) | (size << 14);
	o->a2 = (slot & 0x3FF) | prio;
}

void obj_set_aff(int idx, int scale256) {
	/* the matrix maps screen to texture: inverse scale */
	int inv = scale256 > 0 ? (256 * 256) / scale256 : 256;
	oam[idx * 4 + 0].a3 = inv;
	oam[idx * 4 + 1].a3 = 0;
	oam[idx * 4 + 2].a3 = 0;
	oam[idx * 4 + 3].a3 = inv;
}

/* upload queue, flushed in VBlank */
typedef struct { const void *src; u32 dst; u32 bytes; } Up;
static Up upq[48];
static int upn;

static void queue_up(const void *src, u32 dst, u32 bytes) {
	if (upn >= 48) { /* queue full: copy now (may tear, never loses data) */
		dma3_copy32((void *)dst, src, bytes);
		return;
	}
	upq[upn].src = src;
	upq[upn].dst = dst;
	upq[upn].bytes = bytes;
	++upn;
}

void spr_load(int gfx, int slot) {
	const SpriteGfx *g = &GFX[gfx];
	u32 base = 0x6010000 + slot * 32;
	if (g->w <= 64 && g->h <= 64) {
		queue_up(g->tiles, base, g->w * g->h);
		return;
	}
	/* 128x128 in row-major 8bpp tiles (16 per row) -> four 64x64 blocks; one queue entry per block row */
	for (int q = 0; q < 4; ++q) {
		int qx = q & 1, qy = q >> 1;
		for (int ty = 0; ty < 8; ++ty) {
			const u8 *src = g->tiles + ((qy * 8 + ty) * 16 + qx * 8) * 64;
			u32 dst = base + q * 4096 + ty * 512;
			if (upn >= 48) dma3_copy32((void *)dst, src, 512);
			else queue_up(src, dst, 512);
		}
	}
}

/* ------------------------------------------------------------------ backgrounds */
static int scroll_x, scroll_y;
void bg_scroll(int x, int y) { scroll_x = x; scroll_y = y; }

void bg_hide(void) { REG_DISPCNT &= ~DCNT_BG2; }

void bg_image(const u8 *tiles, int ntiles, const u16 *map, int rows, const u16 *pal) {
	dma3_fill32((void *)CHARBLOCK(0), 0, 64);
	dma3_copy32((void *)(CHARBLOCK(0) + 64), tiles, ntiles * 64);
	volatile u16 *sb = SCREENBLOCK(28);
	for (int i = 0; i < 32 * 32; ++i) sb[i] = 0;
	for (int y = 0; y < rows; ++y)
		for (int x = 0; x < 30; ++x) sb[y * 32 + x] = map[y * 30 + x] + 1;
	for (int i = 1; i < 240; ++i) MEM_PAL[i] = pal[i];
	MEM_PAL[0] = 0;
	REG_BGCNT(2) = BG_PRIO(3) | BG_CBB(0) | BG_8BPP | BG_SBB(28) | BG_SIZE(0);
	scroll_x = scroll_y = 0;
	REG_DISPCNT |= DCNT_BG2;
}

void bg_field_mode(void) {
	dma3_fill32((void *)CHARBLOCK(0), 0, 64);
	dma3_copy32((void *)(CHARBLOCK(0) + 64), ts_tiles, TS_NTILES * 64);
	for (int i = 1; i < 240; ++i) MEM_PAL[i] = ts_pal[i];
	MEM_PAL[0] = 0;
	volatile u16 *sb = SCREENBLOCK(28);
	for (int i = 0; i < 4 * 1024; ++i) sb[i] = 0;
	REG_BGCNT(2) = BG_PRIO(3) | BG_CBB(0) | BG_8BPP | BG_SBB(28) | BG_SIZE(3);
	REG_DISPCNT |= DCNT_BG2;
}

void bg_field_put(int mx, int my, int meta) {
	for (int q = 0; q < 4; ++q) {
		int tx = mx * 2 + (q & 1), ty = my * 2 + (q >> 1);
		int blk = (tx >> 5) + (ty >> 5) * 2;
		SCREENBLOCK(28 + blk)[(ty & 31) * 32 + (tx & 31)] = ts_meta[meta * 4 + q] + 1;
	}
}

/* ------------------------------------------------------------------ fades */
static int bright;
void set_bright(int lv) { bright = lv; }
static void apply_bright(void) {
	if (bright > 0) {
		REG_BLDCNT = 0x3F | (3 << 6);
		REG_BLDY = bright > 16 ? 16 : bright;
	} else if (bright < 0) {
		REG_BLDCNT = 0x3F | (2 << 6);
		REG_BLDY = -bright > 16 ? 16 : -bright;
	} else {
		REG_BLDCNT = 0;
	}
}
void fade_out(int speed) {
	for (int i = 0; i <= 16; i += speed) { set_bright(i); frame(); }
	set_bright(16);
	frame();
}
void fade_in(int speed) {
	for (int i = 16; i >= 0; i -= speed) { set_bright(i); frame(); }
	set_bright(0);
	frame();
}
void flash(void) {
	for (int i = -12; i <= 0; i += 3) { set_bright(i); frame(); }
}

/* ------------------------------------------------------------------ frame */
static void vsync(void) {
	while (REG_VCOUNT >= 160) {}
	while (REG_VCOUNT < 160) {}
}

void eng_init(void) {
	REG_WAITCNT = 0x4317; /* faster ROM waitstates + prefetch */
	REG_DISPCNT = DCNT_BLANK;
	/* text layer: cells 0..599 own tiles, tile 600 blank */
	dma3_fill32((void *)CHARBLOCK(2), 0, 0x4000);
	dma3_fill32((void *)CHARBLOCK(3), 0, 0x3000);
	volatile u16 *sb = SCREENBLOCK(TXT_SB);
	for (int y = 0; y < 32; ++y)
		for (int x = 0; x < 32; ++x)
			sb[y * 32 + x] = (x < 30 && y < 20) ? ((y * 30 + x) | (15 << 12)) : (600 | (15 << 12));
	REG_BGCNT(0) = BG_PRIO(0) | BG_CBB(TXT_CB) | BG_SBB(TXT_SB);
	for (int i = 0; i < 16; ++i) MEM_PAL[240 + i] = ui_pal[i];
	for (int i = 0; i < 256; ++i) MEM_PAL_OBJ[i] = obj_pal[i];
	for (int i = 0; i < 128; ++i) { oam[i].a0 = 0x200; oam[i].a1 = 0; oam[i].a2 = 0; }
	txt_clear();
	snd_init();
	REG_DISPCNT = DCNT_MODE0 | DCNT_OBJ_1D | DCNT_BG0 | DCNT_OBJ;
}

void frame(void) {
	for (int i = oam_n; i < 128; ++i) oam[i].a0 = 0x200; /* hide */
	vsync();
	dma3_copy32(MEM_OAM, oam, sizeof(oam));
	for (int i = 0; i < upn; ++i) dma3_copy32((void *)upq[i].dst, upq[i].src, upq[i].bytes);
	upn = 0;
	if (txt_dirty) {
		dma3_copy32((void *)CHARBLOCK(TXT_CB), txt_buf, TXT_BYTES);
		txt_dirty = 0;
	}
	int sx = 0, sy = 0;
	if (g_shake > 0) {
		sx = (rndr(5) - 2) * (g_shake > 8 ? 2 : 1);
		sy = (rndr(5) - 2);
		--g_shake;
	}
	REG_BGHOFS(2) = scroll_x + sx;
	REG_BGVOFS(2) = scroll_y + sy;
	REG_BGHOFS(0) = 0;
	REG_BGVOFS(0) = 0;
	apply_bright();
	snd_tick();
	key_prev = key_held;
	key_held = ~REG_KEYINPUT & 0x3FF;
	key_hit = key_held & ~key_prev;
	key_rep = key_hit;
	if (key_held & 0xF0) {
		if (key_hit & 0xF0) rep_timer = 16;
		else if (--rep_timer <= 0) { key_rep |= key_held & 0xF0; rep_timer = 4; }
	}
	++g_frame;
}

void wait_frames(int n) {
	while (n-- > 0) frame();
}

extern volatile int dbg_dialog;
int wait_key(u16 mask) {
	dbg_dialog = 1;
	for (;;) {
		frame();
		if (key_hit & mask) { dbg_dialog = 0; return key_hit & mask; }
	}
}
