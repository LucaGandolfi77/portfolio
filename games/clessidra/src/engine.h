/* CLESSIDRA engine: frame loop, input, text layer, sprites, backdrops, fades. */
#ifndef ENGINE_H
#define ENGINE_H
#include "gba.h"
#include "../gen/assets.h"

/* ---------- frame & input ---------- */
extern u32 g_frame;
extern u16 key_held, key_hit, key_rep;
void eng_init(void);
void frame(void);
void wait_frames(int n);
int wait_key(u16 mask); /* waits for one of mask, returns the key hit */

/* ---------- random ---------- */
u32 rnd(void);
int rndr(int n); /* 0..n-1 */
void rnd_seed(u32 s);

/* ---------- text layer (BG0, a 240x160 4bpp canvas, palbank 15) ---------- */
enum { C_CLEAR = 0, C_WHITE, C_INK, C_NAVY, C_BORDER, C_GOLD, C_RED, C_CYAN, C_ORANGE, C_GREY, C_GREEN,
	C_DRED, C_LGREY, C_YELLOW, C_VIOLET, C_NAVY2 };
void txt_clear(void);
void txt_fill(int x, int y, int w, int h, int c);
void txt_box(int x, int y, int w, int h);
void txt_pixel(int x, int y, int c);
int txt_draw(int x, int y, const char *s, int col);     /* plain, returns end x */
int txt_draws(int x, int y, const char *s, int col);    /* with drop shadow */
int txt_width(const char *s);
int txt_drawn(int x, int y, int n, int col);            /* integer */
int txt_wrap(int x, int y, int w, const char *s, int col, int line_h, int max_lines, int max_chars);
void txt_center(int y, const char *s, int col);
void txt_bar(int x, int y, int w, int h, int val, int max, int col);
void txt_mark_dirty(void);
char *fmt_int(char *dst, int n);

/* ---------- sprites ---------- */
#define OBJ_HFLIP 0x1000
#define OBJ_PRIO(n) ((n) << 10)
void obj_begin(void);
int obj_count(void);
void obj_trunc(int n);
int obj_put(int x, int y, int w, int h, int tile, u16 a1flags, u16 prio);
void obj_spr(int x, int y, int gfx, int slot, u16 flags, u16 prio); /* any size, 128x128 as 4 parts */
void obj_aff(int x, int y, int gfx, int slot, int aff, u16 prio);  /* affine, double size */
void obj_set_aff(int idx, int scale256);
void spr_load(int gfx, int slot); /* queued upload in VBlank */

/* ---------- backgrounds ---------- */
void bg_image(const u8 *tiles, int ntiles, const u16 *map, int rows, const u16 *pal);
void bg_hide(void);
void bg_scroll(int x, int y);
void bg_field_mode(void);       /* BG2 64x64 tilemap with the field tileset */
void bg_field_put(int mx, int my, int meta);

/* ---------- fades ---------- */
void set_bright(int lv); /* 0 normal .. 16 black, negative = white flash (-16..-1) */
void fade_out(int speed);
void fade_in(int speed);
void flash(void);
extern int g_shake;

/* ---------- helpers ---------- */
int clamp(int v, int lo, int hi);
void memzero(void *p, int n);
int str_len(const char *s);

#endif
