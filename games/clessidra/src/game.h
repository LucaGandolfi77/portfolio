/* CLESSIDRA - game data and shared state. */
#ifndef GAME_H
#define GAME_H
#include "engine.h"
#include "sound.h"

/* ---------------------------------------------------------------- heroes */
enum { H_TESSA, H_BRUNO, H_NINI, H_COUNT };
enum { ST_HP, ST_ATK, ST_DEF, ST_AGI, ST_LUCK, ST_COUNT };

/* Bruno's notes */
enum { NOTE_NONE, NOTE_LOW, NOTE_MID, NOTE_HIGH };

typedef struct {
	u8 level;
	u16 exp;
	s16 hp;
	u8 fiato;
	u8 alive_in_party;
	u8 base[ST_COUNT];   /* stats from levels */
	u8 alloc[ST_COUNT];  /* points the player assigned */
	u8 attr_points;
	u8 skill_points;
	u32 tree;            /* unlocked tree nodes, bit per node */
	s8 vetrini[3];       /* equipped Vetrini (-1 none) */
	u32 riflessi;        /* learned effects equipped as Reflections (bit per Vetrino) */
	/* class state, battle-only but kept here */
	u8 heat;             /* Tessa 0..100 */
	u8 notes[3];         /* Bruno, last three notes (0 newest) */
	u8 grains;           /* Nini 0..3 */
	u8 debt;             /* Nini: skips next turn */
	s16 last_hit;        /* damage of the last hit taken (Riavvolgi) */
	s16 shield;
	u8 status;           /* bit 0 burn, 1 deaf, 2 sanded */
	u8 status_t[3];
} Hero;

typedef struct {
	const char *name;
	const char *job;
	u8 age;
	u8 base[ST_COUNT];   /* level 1 */
	u8 grow[ST_COUNT];   /* per level, x10 */
	u8 portrait, icon;   /* GFX ids */
	u8 battle_base;      /* first battle pose GFX id */
	u8 field_base;       /* first field GFX id */
} HeroDef;
extern const HeroDef HERO[H_COUNT];

/* battle poses, same order as the converter */
enum { P_IDLE0, P_IDLE1, P_WINDUP, P_STRIKE, P_HURT, P_DODGE, P_PARRY, P_CAST, P_KO };

/* ---------------------------------------------------------------- skills */
enum { TGT_ENEMY, TGT_ALL_ENEMIES, TGT_ALLY, TGT_PARTY, TGT_SELF };
enum {
	SK_NONE,
	/* Tessa */
	SK_SOFFIO, SK_COLATA, SK_TEMPRA, SK_ROVENTE,
	/* Bruno */
	SK_GRAVE, SK_MEDIO, SK_ACUTO, SK_MARTELLO, SK_CARILLON,
	/* Nini */
	SK_LETTURA, SK_SABBIA, SK_RIAVVOLGI, SK_CAPOVOLGI, SK_PRESTITO, SK_CLESSIDRINA,
	SK_COUNT
};
typedef struct {
	const char *name;
	const char *desc;
	u8 owner;
	u8 cost;        /* Fiato */
	u8 grains;      /* Granelli cost (Nini) */
	u8 target;
	u8 power;       /* % of ATK per hit */
	u8 hits;
	const char *keys; /* timed prompts: A B L R ^ */
	u8 note;        /* Bruno */
	u8 heat;        /* Tessa heat gained */
	u8 crepa;       /* extra break per hit */
} SkillDef;
extern const SkillDef SKILL[SK_COUNT];

/* skill tree: nodes per hero */
#define TREE_NODES 7
typedef struct {
	u8 skill;       /* SK_* or 0 for a passive */
	u8 passive;     /* PS_* */
	s8 parent;      /* node index or -1 */
	u8 cost;        /* skill points */
	u8 x, y;        /* layout on the tree screen */
	const char *name;
	const char *desc;
} TreeNode;
enum { PS_NONE, PS_POLMONI, PS_MANI, PS_RICOTTURA, PS_ORECCHIO, PS_SPALLE, PS_GRANELLO, PS_PASSO };
extern const TreeNode TREE[H_COUNT][TREE_NODES];

/* ---------------------------------------------------------------- Vetrini */
enum {
	VT_ULTIMO_FIATO, VT_TEMPRATO, VT_ECO, VT_RUBATO, VT_SGUARDO, VT_CENERE, VT_PASSO, VT_COCCIO, VT_CANTANTE,
	VT_DIARIO, VT_COUNT
};
typedef struct {
	const char *name;
	const char *desc;
	s8 bonus[ST_COUNT];
	u8 lume;
} VetrinoDef;
extern const VetrinoDef VETRINO[VT_COUNT];

/* ---------------------------------------------------------------- enemies */
enum { ATK_NORMAL, ATK_RED, ATK_WAVE, ATK_SUMMON };
typedef struct {
	const char *name;
	u8 type;
	u8 windup;      /* frames of telegraph */
	u8 nhits;
	u8 at[6];       /* hit frames after the windup */
	u8 power;       /* % of ATK per hit */
} AttackDef;

enum { Z_NORMAL, Z_WEAK, Z_ARMOR };
typedef struct { s8 x, y, w, h; u8 type; u8 hidden; } Zone;

enum { EN_CRAB, EN_BIRD, EN_LIZARD, EN_SINGER, EN_SEXTON, EN_COUNT };
typedef struct {
	const char *name;
	u16 hp;
	u8 atk, def, agi;
	u16 exp;
	u8 crepa;       /* break gauge size */
	u8 gfx;         /* first pose GFX */
	u8 icon;
	u8 size;        /* 64 or 128 */
	Zone zones[3];
	u8 pattern[6];  /* indexes into ATTACK, 0xFF ends */
	u8 pattern2[6]; /* phase 2 (boss) */
} EnemyDef;
extern const EnemyDef ENEMY[EN_COUNT];
extern const AttackDef ATTACK[];
enum { AT_CHELA, AT_PIZZICO, AT_PICCHIATA, AT_RAFFICA, AT_CODA, AT_MORSO, AT_VALZER, AT_LAMENTO, AT_TRE, AT_BATTACCHIO,
	AT_LUNGO, AT_CONTRATTEMPO, AT_EVOCA, AT_COUNT };

/* ---------------------------------------------------------------- items */
enum { IT_AMPOLLA, IT_SALE, IT_COUNT };

/* ---------------------------------------------------------------- save state */
#define FLAG(n) (n)
enum {
	F_PROLOGUE_DONE, F_BEACH_INTRO, F_TUTORIAL_FIGHT, F_BRUNO_JOINED, F_BEACH_FIGHT2, F_REEDS_INTRO, F_NINI_JOINED,
	F_AIM_TUTORIAL, F_WRECK_DIARY, F_SINGER_BEATEN, F_GAP_INTRO, F_BOSS_BEATEN, F_ACT1_DONE, F_CAMP_SEEN,
	F_FIRST_LANTERN, F_REEDS_FIGHT, F_COUNT
};

typedef struct {
	u32 magic;
	Hero hero[H_COUNT];
	u8 party_n;
	u8 items[IT_COUNT];
	u8 flask_max;
	u32 vetrini_owned;     /* bit per Vetrino */
	u8 vt_wins[VT_COUNT];  /* battles won while equipped (4 = learned) */
	u32 flags;
	u32 chests;            /* opened chests, bit per chest id */
	u32 beaten;            /* field enemies beaten since last rest, bit per id */
	u8 bond[H_COUNT];      /* bond with Tessa (Bruno, Nini) */
	u8 bond_talked;        /* talked this rest, bit per hero */
	u8 zone, lantern;      /* where to respawn */
	u8 easy_timing;
	u8 hope;               /* hidden value for later acts */
	u16 play_minutes;
	u16 checksum;
} Save;
extern Save S;

static inline int flag(int f) { return (S.flags >> f) & 1; }
static inline void set_flag(int f) { S.flags |= 1u << f; }

/* hero helpers (stats with level, allocation, Vetrini) */
int hero_stat(int h, int st);
int hero_maxhp(int h);
int hero_lume_cap(int h);
int hero_lume_used(int h);
int hero_has_effect(int h, int vt); /* equipped Vetrino or Reflection */
int hero_has_passive(int h, int ps);
int hero_has_skill(int h, int sk);
void hero_init(int h);
int exp_to_next(int level);
void party_heal_full(void);

/* ---------------------------------------------------------------- modules */
/* ui.c */
void dialog(int who, const char *text);        /* who: portrait GFX id, or -1 narrator */
void narrate(const char *text);                /* centred text on black */
int menu_choice(int x, int y, int w, const char *const *items, int n, int start);
void toast(const char *text);
void ui_reset_sprites(void);
#define WHO_NONE (-1)
enum { W_TESSA = 0, W_BRUNO, W_NINI, W_AURELIO, W_AURELIO_GLASS, W_SEXTON, W_VOICE, W_CAROVANA };

/* battle.c */
enum { BR_WIN, BR_LOSE, BR_FLEE };
int battle(const u8 *enemies, int n, int arena, int boss, int first_strike);
enum { AR_BEACH, AR_REEDS, AR_BELFRY };

/* field.c */
enum { Z_PLAZA, Z_BEACH, Z_REEDS, Z_WRECK, Z_GAP, Z_COUNT };
int field_run(int zone, int entry);  /* returns next destination */
enum { DEST_WORLDMAP = 100, DEST_TITLE };

/* world.c */
int worldmap(void);
void camp(void);

/* menu.c */
void party_menu(void);
void show_levelups(void);

/* story.c */
void prologue(void);
void story_event(int id);
void act1_ending(void);

/* save.c */
int save_write(void);
int save_read(void);
int save_exists(void);
void new_game(void);

#endif
