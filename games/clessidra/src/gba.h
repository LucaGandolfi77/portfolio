/* CLESSIDRA - minimal GBA hardware layer, written for this game (no external library). */
#ifndef GBA_H
#define GBA_H
#include <stdint.h>

typedef uint8_t u8;
typedef uint16_t u16;
typedef uint32_t u32;
typedef int8_t s8;
typedef int16_t s16;
typedef int32_t s32;

#define REG16(a) (*(volatile u16 *)(a))
#define REG32(a) (*(volatile u32 *)(a))

#define REG_DISPCNT REG16(0x4000000)
#define REG_DISPSTAT REG16(0x4000004)
#define REG_VCOUNT REG16(0x4000006)
#define REG_BGCNT(n) REG16(0x4000008 + 2 * (n))
#define REG_BGHOFS(n) REG16(0x4000010 + 4 * (n))
#define REG_BGVOFS(n) REG16(0x4000012 + 4 * (n))
#define REG_BLDCNT REG16(0x4000050)
#define REG_BLDALPHA REG16(0x4000052)
#define REG_BLDY REG16(0x4000054)
#define REG_KEYINPUT REG16(0x4000130)
#define REG_WAITCNT REG16(0x4000204)

/* sound */
#define REG_SND1SWEEP REG16(0x4000060)
#define REG_SND1CNT REG16(0x4000062)
#define REG_SND1FREQ REG16(0x4000064)
#define REG_SND2CNT REG16(0x4000068)
#define REG_SND2FREQ REG16(0x400006C)
#define REG_SND3SEL REG16(0x4000070)
#define REG_SND3CNT REG16(0x4000072)
#define REG_SND3FREQ REG16(0x4000074)
#define REG_SND4CNT REG16(0x4000078)
#define REG_SND4FREQ REG16(0x400007C)
#define REG_SNDDMGCNT REG16(0x4000080)
#define REG_SNDDSCNT REG16(0x4000082)
#define REG_SNDSTAT REG16(0x4000084)
#define REG_WAVE_RAM ((volatile u32 *)0x4000090)

/* DMA 3 */
#define REG_DMA3SAD REG32(0x40000D4)
#define REG_DMA3DAD REG32(0x40000D8)
#define REG_DMA3CNT REG32(0x40000DC)
#define DMA_ON (1u << 31)
#define DMA_32 (1u << 26)
#define DMA_16 0
#define DMA_SRC_FIXED (2u << 23)

#define MEM_PAL ((volatile u16 *)0x5000000)
#define MEM_PAL_OBJ ((volatile u16 *)0x5000200)
#define MEM_VRAM ((volatile u16 *)0x6000000)
#define MEM_VRAM_OBJ ((volatile u16 *)0x6010000)
#define MEM_OAM ((volatile u16 *)0x7000000)
#define MEM_SRAM ((volatile u8 *)0xE000000)

#define CHARBLOCK(n) (0x6000000 + (n) * 0x4000)
#define SCREENBLOCK(n) ((volatile u16 *)(0x6000000 + (n) * 0x800))

/* DISPCNT */
#define DCNT_MODE0 0
#define DCNT_OBJ_1D (1 << 6)
#define DCNT_BLANK (1 << 7)
#define DCNT_BG0 (1 << 8)
#define DCNT_BG1 (1 << 9)
#define DCNT_BG2 (1 << 10)
#define DCNT_BG3 (1 << 11)
#define DCNT_OBJ (1 << 12)

/* BGCNT */
#define BG_PRIO(n) (n)
#define BG_CBB(n) ((n) << 2)
#define BG_8BPP (1 << 7)
#define BG_SBB(n) ((n) << 8)
#define BG_SIZE(n) ((n) << 14)

/* keys */
#define KEY_A 0x001
#define KEY_B 0x002
#define KEY_SELECT 0x004
#define KEY_START 0x008
#define KEY_RIGHT 0x010
#define KEY_LEFT 0x020
#define KEY_UP 0x040
#define KEY_DOWN 0x080
#define KEY_R 0x100
#define KEY_L 0x200

static inline void dma3_copy32(volatile void *dst, const void *src, u32 bytes) {
	REG_DMA3SAD = (u32)src;
	REG_DMA3DAD = (u32)dst;
	REG_DMA3CNT = DMA_ON | DMA_32 | (bytes >> 2);
}

static inline void dma3_fill32(volatile void *dst, u32 value, u32 bytes) {
	static volatile u32 v;
	v = value;
	REG_DMA3SAD = (u32)&v;
	REG_DMA3DAD = (u32)dst;
	REG_DMA3CNT = DMA_ON | DMA_32 | DMA_SRC_FIXED | (bytes >> 2);
}

#define EWRAM_BSS __attribute__((section(".sbss")))
#define IWRAM_CODE __attribute__((section(".iwram"), long_call))

#endif
