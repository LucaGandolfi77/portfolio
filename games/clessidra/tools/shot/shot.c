/* shot: run a GBA ROM headless in libmgba with a key script and save PNG screenshots.
 *
 *   shot <rom.gba> <script.txt> <outdir>
 *
 * Script, one command per line ('#' starts a comment):
 *   w N          wait N frames
 *   h KEYS N     hold KEYS for N frames, then release
 *   t KEYS [K]   tap KEYS (3 frames down, 3 up), K times
 *   p NAME       save <outdir>/NAME.png
 *   d KEYS       keep KEYS held (until 'u')
 *   u            release everything
 *   n N [W]      N times: tap A, then wait W frames (default 26) - to read through dialogue
 *   r ADDR [N]   print N (default 1) 32-bit words read from hex ADDR (e.g. a symbol from the .elf)
 *   U ADDR OP V [MAX]  run until the 32-bit word at hex ADDR compares OP (== != < >) to V
 *                (decimal, may be negative); gives up after MAX frames (default 3000) with a note
 *   Q ADDR OP V  if the condition holds now, skip the following lines up to the next line "}"
 *   }            end of a Q block
 *   G PY_ADDR AXIS T  walk the field player (words py,px at hex PY_ADDR, 24.8 fixed point) along AXIS
 *                (x or y) until its tile coordinate is T (tile centre); stops early when stuck
 *   P N          profile: step the CPU for N frames, print the hottest program counters
 *   S NAME       save a savestate to <outdir>/NAME.ss
 *   L NAME       load the savestate <outdir>/NAME.ss (so a script can start mid-game)
 * KEYS: A B s(select) S(start) > < ^ v R L, e.g. "A", "^>", "LR".
 * Builds against the libmgba that Homebrew's mgba installs; see tools/shot/Makefile.
 */
#include <mgba/core/core.h>
#include <mgba/core/config.h>
#include <mgba/core/log.h>
#include <mgba/core/serialize.h>
#include <fcntl.h>
#include <mgba/internal/arm/arm.h>
#include <stdarg.h>
#include <mgba-util/vfs.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
#include <zlib.h>

static void nolog(struct mLogger *l, int cat, enum mLogLevel lv, const char *fmt, va_list a) {
	(void)l; (void)cat; (void)lv; (void)fmt; (void)a;
}
static struct mLogger quiet = {.log = nolog};

static struct mCore *core;
static color_t *buf;
static unsigned W, H;
static uint32_t held;
static long frame_no;

static uint32_t keymask(const char *s) {
	uint32_t m = 0;
	for (; *s; ++s) {
		switch (*s) {
		case 'A': m |= 1 << 0; break;
		case 'B': m |= 1 << 1; break;
		case 's': m |= 1 << 2; break;
		case 'S': m |= 1 << 3; break;
		case '>': m |= 1 << 4; break;
		case '<': m |= 1 << 5; break;
		case '^': m |= 1 << 6; break;
		case 'v': m |= 1 << 7; break;
		case 'R': m |= 1 << 8; break;
		case 'L': m |= 1 << 9; break;
		}
	}
	return m;
}

static void run(int n, uint32_t keys) {
	for (int i = 0; i < n; ++i) {
		core->setKeys(core, keys | held);
		core->runFrame(core);
		++frame_no;
	}
}

static void put32(unsigned char *p, uint32_t v) {
	p[0] = v >> 24; p[1] = v >> 16; p[2] = v >> 8; p[3] = v;
}

static void chunk(FILE *f, const char *type, const unsigned char *data, uint32_t len) {
	unsigned char hdr[8];
	put32(hdr, len);
	memcpy(hdr + 4, type, 4);
	fwrite(hdr, 1, 8, f);
	if (len) fwrite(data, 1, len, f);
	uLong crc = crc32(0, (const Bytef *) type, 4);
	if (len) crc = crc32(crc, data, len);
	unsigned char c[4];
	put32(c, (uint32_t) crc);
	fwrite(c, 1, 4, f);
}

static void save_png(const char *path, int scale) {
	unsigned w = W * scale, h = H * scale;
	size_t rowlen = 1 + w * 3;
	unsigned char *raw = malloc(rowlen * h);
	for (unsigned y = 0; y < h; ++y) {
		unsigned char *row = raw + y * rowlen;
		row[0] = 0;
		for (unsigned x = 0; x < w; ++x) {
			color_t c = buf[(y / scale) * W + x / scale];
			row[1 + x * 3] = c & 0xFF;
			row[2 + x * 3] = (c >> 8) & 0xFF;
			row[3 + x * 3] = (c >> 16) & 0xFF;
		}
	}
	uLongf zlen = compressBound(rowlen * h);
	unsigned char *z = malloc(zlen);
	compress2(z, &zlen, raw, rowlen * h, 9);
	FILE *f = fopen(path, "wb");
	if (!f) { perror(path); exit(1); }
	static const unsigned char sig[8] = {137, 80, 78, 71, 13, 10, 26, 10};
	fwrite(sig, 1, 8, f);
	unsigned char ihdr[13];
	put32(ihdr, w); put32(ihdr + 4, h);
	ihdr[8] = 8; ihdr[9] = 2; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
	chunk(f, "IHDR", ihdr, 13);
	chunk(f, "IDAT", z, (uint32_t) zlen);
	chunk(f, "IEND", NULL, 0);
	fclose(f);
	free(raw);
	free(z);
}

int main(int argc, char **argv) {
	if (argc < 4) {
		fprintf(stderr, "usage: shot rom.gba script.txt outdir [scale]\n");
		return 2;
	}
	int scale = argc > 4 ? atoi(argv[4]) : 2;
	mLogSetDefaultLogger(&quiet);
	core = mCoreFind(argv[1]);
	if (!core || !core->init(core)) { fprintf(stderr, "no core\n"); return 1; }
	mCoreInitConfig(core, NULL);
	core->desiredVideoDimensions(core, &W, &H);
	buf = calloc(W * H, sizeof(color_t));
	core->setVideoBuffer(core, buf, W);
	if (!mCoreLoadFile(core, argv[1])) { fprintf(stderr, "cannot load rom\n"); return 1; }
	core->reset(core);
	FILE *sc = fopen(argv[2], "r");
	if (!sc) { perror(argv[2]); return 1; }
	char line[256];
	int shots = 0, skipping = 0;
	while (fgets(line, sizeof line, sc)) {
		/* Q ... } blocks nest: count the Q lines met while skipping */
		if (skipping) {
			if (line[0] == 'Q' && line[1] == ' ') ++skipping;
			else if (line[0] == '}') --skipping;
			continue;
		}
		char cmd[8] = "", a[64] = "", b[64] = "", c[64] = "", d[64] = "";
		char *hash = strchr(line, '#');
		if (hash) *hash = 0;
		if (sscanf(line, "%7s %63s %63s %63s %63s", cmd, a, b, c, d) < 1) continue;
		if (!strcmp(cmd, "w")) run(atoi(a), 0);
		else if (!strcmp(cmd, "h")) { run(atoi(b), keymask(a)); run(1, 0); }
		else if (!strcmp(cmd, "t")) {
			int k = b[0] ? atoi(b) : 1;
			for (int i = 0; i < k; ++i) { run(3, keymask(a)); run(3, 0); }
		}
		else if (!strcmp(cmd, "n")) {
			int k = atoi(a), wt = b[0] ? atoi(b) : 26;
			for (int i = 0; i < k; ++i) { run(3, keymask("A")); run(wt, 0); }
		}
		else if (!strcmp(cmd, "d")) held |= keymask(a);
		else if (!strcmp(cmd, "u")) held = 0;
		else if (!strcmp(cmd, "G")) {
			uint32_t ad = strtoul(a, NULL, 16);
			int xaxis = b[0] == 'x';
			int target = atoi(c) * 16 + (xaxis ? 8 : 10);
			int last = -99999, still = 0, f = 0;
			for (; f < 900; ++f) {
				int v = (int32_t) core->busRead32(core, ad + (xaxis ? 4 : 0)) >> 8;
				int dlt = target - v;
				if (dlt >= -1 && dlt <= 1) break;
				if (v == last) { if (++still > 20) break; } else still = 0;
				last = v;
				run(1, xaxis ? (dlt > 0 ? 1 << 4 : 1 << 5) : (dlt > 0 ? 1 << 7 : 1 << 6));
			}
			run(1, 0);
			int x = (int32_t) core->busRead32(core, ad + 4) >> 8, y = (int32_t) core->busRead32(core, ad) >> 8;
			printf("frame %ld: G %s %s -> at (%d,%d) px (%d,%d)%s\n", frame_no, b, c, x / 16, y / 16, x, y, still > 20 ? " STUCK" : "");
		}
		else if (!strcmp(cmd, "Q")) {
			uint32_t ad = strtoul(a, NULL, 16);
			int32_t v = atoi(c), x = (int32_t) core->busRead32(core, ad);
			skipping = !strcmp(b, "==") ? x == v : !strcmp(b, "!=") ? x != v : !strcmp(b, "<") ? x < v : x > v;
		}
		else if (!strcmp(cmd, "U")) {
			uint32_t ad = strtoul(a, NULL, 16);
			int32_t v = atoi(c);
			int max = d[0] ? atoi(d) : 3000, f = 0;
			for (; f < max; ++f) {
				int32_t x = (int32_t) core->busRead32(core, ad);
				int ok = !strcmp(b, "==") ? x == v : !strcmp(b, "!=") ? x != v : !strcmp(b, "<") ? x < v : x > v;
				if (ok) break;
				run(1, 0);
			}
			if (f == max) printf("frame %ld: U %s %s %s timed out\n", frame_no, a, b, c);
		}
		else if (!strcmp(cmd, "P")) {
			enum { NB = 4096 };
			static uint32_t pcs[NB], cnt[NB];
			memset(cnt, 0, sizeof cnt);
			struct ARMCore *cpu = core->cpu;
			uint32_t f0 = core->frameCounter(core), total = 0;
			int nf = atoi(a);
			core->setKeys(core, held);
			while (core->frameCounter(core) - f0 < (uint32_t) nf) {
				core->step(core);
				uint32_t pc = (uint32_t) cpu->gprs[getenv("SHOT_LR") ? 14 : 15] & ~3u;
				uint32_t hh = (pc >> 2) * 2654435761u % NB;
				while (cnt[hh] && pcs[hh] != pc) hh = (hh + 1) % NB;
				pcs[hh] = pc; ++cnt[hh]; ++total;
			}
			frame_no += nf;
			for (int k = 0; k < 15; ++k) {
				int best = -1;
				for (int i = 0; i < NB; ++i) if (cnt[i] && (best < 0 || cnt[i] > cnt[best])) best = i;
				if (best < 0) break;
				printf("  %08x %5.1f%%\n", pcs[best], 100.0 * cnt[best] / total);
				cnt[best] = 0;
			}
		}
		else if (!strcmp(cmd, "r")) {
			uint32_t ad = strtoul(a, NULL, 16);
			int k = b[0] ? atoi(b) : 1;
			printf("frame %ld %08x:", frame_no, ad);
			for (int i = 0; i < k; ++i) printf(" %08x", core->busRead32(core, ad + i * 4));
			printf("\n");
		}
		else if (!strcmp(cmd, "S") || !strcmp(cmd, "L")) {
			char path[512];
			snprintf(path, sizeof path, "%s/%s.ss", argv[3], a);
			int save = cmd[0] == 'S';
			struct VFile *vf = VFileOpen(path, save ? O_CREAT | O_TRUNC | O_RDWR : O_RDONLY);
			if (!vf) { perror(path); return 1; }
			int ok = save ? mCoreSaveStateNamed(core, vf, SAVESTATE_SAVEDATA) : mCoreLoadStateNamed(core, vf, SAVESTATE_SAVEDATA);
			vf->close(vf);
			if (!ok) { fprintf(stderr, "savestate %s failed\n", path); return 1; }
		}
		else if (!strcmp(cmd, "p")) {
			char path[512];
			snprintf(path, sizeof path, "%s/%s.png", argv[3], a);
			save_png(path, scale);
			++shots;
			printf("frame %ld -> %s\n", frame_no, path);
		}
	}
	fclose(sc);
	core->deinit(core);
	return 0;
}
