/* CLESSIDRA - battery save in cartridge SRAM (32 KB, byte access only). */
#include "game.h"

Save S;

/* emulators and flash carts look for this tag to give the cartridge SRAM */
const char sram_tag[] __attribute__((used, aligned(4))) = "SRAM_V113";

#define MAGIC 0x43534532u /* "CSE2": Acts II and III, 64 flags */

static u16 sum(const Save *s) {
	const u8 *p = (const u8 *)s;
	u16 c = 0x1D3A;
	for (unsigned i = 0; i < __builtin_offsetof(Save, checksum); ++i) /* never the checksum itself */ c = (u16)(c * 31 + p[i]);
	return c;
}

int save_write(void) {
	S.magic = MAGIC;
	S.checksum = sum(&S);
	const u8 *p = (const u8 *)&S;
	for (unsigned i = 0; i < sizeof(Save); ++i) MEM_SRAM[i] = p[i];
	return 1;
}

static int load_into(Save *dst) {
	u8 *p = (u8 *)dst;
	for (unsigned i = 0; i < sizeof(Save); ++i) p[i] = MEM_SRAM[i];
	return dst->magic == MAGIC && dst->checksum == sum(dst);
}

int save_exists(void) {
	static Save tmp;
	return load_into(&tmp);
}

int save_read(void) {
	static Save tmp;
	if (!load_into(&tmp)) return 0;
	S = tmp;
	return 1;
}

void new_game(void) {
	memzero(&S, sizeof(S));
	S.magic = MAGIC;
	for (int h = 0; h < H_COUNT; ++h) hero_init(h);
	S.party_n = 1;
	S.flask_max = 3;
	S.items[IT_AMPOLLA] = 3;
	S.items[IT_SALE] = 1;
	S.vetrini_owned = 1u << VT_ULTIMO_FIATO;
	S.hero[H_TESSA].vetrini[0] = VT_ULTIMO_FIATO;
	S.hero[H_TESSA].hp = hero_maxhp(H_TESSA);
	S.zone = Z_PLAZA;
	S.hope = 5;
}
