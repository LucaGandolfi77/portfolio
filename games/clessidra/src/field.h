/* CLESSIDRA - field (exploration) definitions shared by maps.c, field.c and story.c */
#ifndef FIELD_H
#define FIELD_H
#include "game.h"

enum { ENT_END, ENT_NPC, ENT_STATUE, ENT_CHEST, ENT_LANTERN, ENT_FOE, ENT_BOSS, ENT_TRIGGER, ENT_EXIT };

typedef struct {
	u8 type, x, y, id;
	u16 a, b;
	u8 w, h;
} Ent;

typedef struct {
	const char *name;
	const char *const *rows;
	u8 w, h;
	const Ent *ents;
	u8 arena, music;
	u8 start_x, start_y;
} ZoneDef;
extern const ZoneDef ZONES[Z_COUNT];

typedef struct { u8 n; u8 e[3]; } Group;
enum { GRP_CRAB, GRP_CRAB2, GRP_BIRD, GRP_BIRD2, GRP_LIZARD, GRP_LIZARD2, GRP_BIRD_LIZ, GRP_CRAB_LIZ, GRP_SINGER,
	GRP_BOSS,
	GRP_LUCERNA, GRP_LUCERNA2, GRP_RISUCCHIO, GRP_RIS2, GRP_RIS_LUC, GRP_BILANCIA, GRP_BIL_LUC, GRP_GOLA,
	GRP_INGR, GRP_ECO, GRP_ECO_INGR, GRP_INGR2, GRP_CANTORE, GRP_ROVESCIO, GRP_COUNT };
extern const Group GROUPS[GRP_COUNT];

/* field enemies: one bit each in S.beaten */
enum { FOE_BEACH_A, FOE_BEACH_B, FOE_BEACH_C, FOE_REEDS_A, FOE_REEDS_B, FOE_REEDS_C, FOE_REEDS_D, FOE_WRECK_SINGER,
	FOE_GAP_A, FOE_GAP_B, FOE_GAP_C, FOE_BOSS, FOE_TUTORIAL, FOE_NINI_BIRDS,
	FOE_DUNES_A, FOE_DUNES_B, FOE_DUNES_C, FOE_SALT_A, FOE_SALT_B, FOE_SALT_C, FOE_MAW_A, FOE_MAW_B,
	FOE_SLOPE_A, FOE_SLOPE_B, FOE_SLOPE_C, FOE_ARCH_A, FOE_ARCH_B, FOE_ARCH_C, FOE_BOSS2 };

/* chests: one bit each in S.chests */
enum { CH_BEACH_FLASK, CH_BEACH_VT, CH_REEDS_VT1, CH_REEDS_VT2, CH_REEDS_FLASK, CH_REEDS_SALE, CH_WRECK_DIARY,
	CH_WRECK_ECO, CH_GAP_RUBATO, CH_GAP_SGUARDO, CH_GAP_CENERE,
	CH_DUNES_LENTE, CH_DUNES_FLASK, CH_SALT_SALE, CH_SALT_VT, CH_MAW_FLASK, CH_SLOPE_SALE, CH_SLOPE_FLASK,
	CH_ARCH_FLASK };
enum { IT_FLASK_SHARD = 10, IT_VETRINO, IT_SALT };

/* story events */
enum { EV_NONE, EV_AURELIO, EV_PLAZA_GUARD, EV_BEACH_WAKE, EV_TUTORIAL, EV_BRUNO, EV_BRUNO_BELL, EV_REEDS_ENTER,
	EV_NINI, EV_NINI_TALK, EV_WRECK_ENTER, EV_GAP_ENTER, EV_GAP_BOSS, EV_LEAVE_PLAZA,
	/* Act II */
	EV_DUNES_ENTER, EV_OTTAVIO, EV_SALT_ENTER, EV_DOOR, EV_MAW_ENTER, EV_MAW_BOSS, EV_BRUNO_GLASS,
	/* Act III */
	EV_SLOPE_ENTER, EV_CANTORE, EV_ARCHIVE_ENTER, EV_FOUNDERS, EV_ROVESCIO };

/* one-line texts for statues */
enum { TX_STATUE_BREAD, TX_STATUE_MINUTE, TX_STATUE_MAMMA, TX_STATUE_OLDCARAVAN, TX_STATUE_SAILOR,
	TX_TWELFTH_A, TX_TWELFTH_B, TX_TWELFTH_C, TX_SALT_WORKER, TX_LANTERNA, TX_SLOPE_CLIMBER, TX_JAR_A, TX_JAR_B,
	TX_JAR_C, TX_JAR_AURELIO };
int boss_beaten(int ev);  /* has the boss behind this event fallen? */
const char *statue_text(int id);

/* events can ask the field to change things */
void field_set_npc_gfx(int ent_id, int gfx);
void field_hide_npc(int ent_id);
void field_show_npc(int ent_id);
void field_hide_follower(int on); /* hide the second party member (story scenes) */
void field_wake_foes(void);
void field_player_face(int dir);
void field_goto(int dest);      /* leave the zone after the current event */
int field_battle(int group, int first_strike, int foe_id);
void field_restore(void); /* redraw the zone after a battle or a full-screen scene */

#endif
