#ifndef ASSETS_H
#define ASSETS_H
#include <stdint.h>

extern const uint8_t font_w[103];
extern const uint8_t font_rows[824];
#define FONT_FIRST 32
#define FONT_ACCENT_BASE 95
extern const uint16_t ui_pal[16];
extern const uint16_t obj_pal[256];
typedef struct { const uint8_t *tiles; uint8_t w, h; } SpriteGfx;
extern const uint8_t gfx_f_tessa_d0[512];
extern const uint8_t gfx_f_tessa_d1[512];
extern const uint8_t gfx_f_tessa_d2[512];
extern const uint8_t gfx_f_tessa_u0[512];
extern const uint8_t gfx_f_tessa_u1[512];
extern const uint8_t gfx_f_tessa_u2[512];
extern const uint8_t gfx_f_tessa_s0[512];
extern const uint8_t gfx_f_tessa_s1[512];
extern const uint8_t gfx_f_tessa_s2[512];
extern const uint8_t gfx_f_bruno_d0[512];
extern const uint8_t gfx_f_bruno_d1[512];
extern const uint8_t gfx_f_bruno_d2[512];
extern const uint8_t gfx_f_bruno_u0[512];
extern const uint8_t gfx_f_bruno_u1[512];
extern const uint8_t gfx_f_bruno_u2[512];
extern const uint8_t gfx_f_bruno_s0[512];
extern const uint8_t gfx_f_bruno_s1[512];
extern const uint8_t gfx_f_bruno_s2[512];
extern const uint8_t gfx_f_nini_d0[512];
extern const uint8_t gfx_f_nini_d1[512];
extern const uint8_t gfx_f_nini_d2[512];
extern const uint8_t gfx_f_nini_u0[512];
extern const uint8_t gfx_f_nini_u1[512];
extern const uint8_t gfx_f_nini_u2[512];
extern const uint8_t gfx_f_nini_s0[512];
extern const uint8_t gfx_f_nini_s1[512];
extern const uint8_t gfx_f_nini_s2[512];
extern const uint8_t gfx_f_carovaniere_d0[512];
extern const uint8_t gfx_f_carovaniere_d1[512];
extern const uint8_t gfx_f_carovaniere_d2[512];
extern const uint8_t gfx_f_carovaniere_u0[512];
extern const uint8_t gfx_f_carovaniere_u1[512];
extern const uint8_t gfx_f_carovaniere_u2[512];
extern const uint8_t gfx_f_carovaniere_s0[512];
extern const uint8_t gfx_f_carovaniere_s1[512];
extern const uint8_t gfx_f_carovaniere_s2[512];
extern const uint8_t gfx_f_aurelio_d0[512];
extern const uint8_t gfx_f_aurelio_d1[512];
extern const uint8_t gfx_f_aurelio_d2[512];
extern const uint8_t gfx_f_aurelio_u0[512];
extern const uint8_t gfx_f_aurelio_u1[512];
extern const uint8_t gfx_f_aurelio_u2[512];
extern const uint8_t gfx_f_aurelio_s0[512];
extern const uint8_t gfx_f_aurelio_s1[512];
extern const uint8_t gfx_f_aurelio_s2[512];
extern const uint8_t gfx_f_aurelio_glass[512];
extern const uint8_t gfx_p_chest[256];
extern const uint8_t gfx_p_chest_open[256];
extern const uint8_t gfx_p_flask[256];
extern const uint8_t gfx_p_lantern[512];
extern const uint8_t gfx_p_bellpost[512];
extern const uint8_t gfx_b_tessa_idle0[1024];
extern const uint8_t gfx_b_tessa_idle1[1024];
extern const uint8_t gfx_b_tessa_windup[1024];
extern const uint8_t gfx_b_tessa_strike[1024];
extern const uint8_t gfx_b_tessa_hurt[1024];
extern const uint8_t gfx_b_tessa_dodge[1024];
extern const uint8_t gfx_b_tessa_parry[1024];
extern const uint8_t gfx_b_tessa_cast[1024];
extern const uint8_t gfx_b_tessa_ko[1024];
extern const uint8_t gfx_b_bruno_idle0[1024];
extern const uint8_t gfx_b_bruno_idle1[1024];
extern const uint8_t gfx_b_bruno_windup[1024];
extern const uint8_t gfx_b_bruno_strike[1024];
extern const uint8_t gfx_b_bruno_hurt[1024];
extern const uint8_t gfx_b_bruno_dodge[1024];
extern const uint8_t gfx_b_bruno_parry[1024];
extern const uint8_t gfx_b_bruno_cast[1024];
extern const uint8_t gfx_b_bruno_ko[1024];
extern const uint8_t gfx_b_nini_idle0[1024];
extern const uint8_t gfx_b_nini_idle1[1024];
extern const uint8_t gfx_b_nini_windup[1024];
extern const uint8_t gfx_b_nini_strike[1024];
extern const uint8_t gfx_b_nini_hurt[1024];
extern const uint8_t gfx_b_nini_dodge[1024];
extern const uint8_t gfx_b_nini_parry[1024];
extern const uint8_t gfx_b_nini_cast[1024];
extern const uint8_t gfx_b_nini_ko[1024];
extern const uint8_t gfx_e_crab_idle0[4096];
extern const uint8_t gfx_e_crab_idle1[4096];
extern const uint8_t gfx_e_crab_windup[4096];
extern const uint8_t gfx_e_crab_strike[4096];
extern const uint8_t gfx_e_crab_hurt[4096];
extern const uint8_t gfx_fe_crab0[1024];
extern const uint8_t gfx_fe_crab1[1024];
extern const uint8_t gfx_i_crab[256];
extern const uint8_t gfx_e_bird_idle0[4096];
extern const uint8_t gfx_e_bird_idle1[4096];
extern const uint8_t gfx_e_bird_windup[4096];
extern const uint8_t gfx_e_bird_strike[4096];
extern const uint8_t gfx_e_bird_hurt[4096];
extern const uint8_t gfx_fe_bird0[1024];
extern const uint8_t gfx_fe_bird1[1024];
extern const uint8_t gfx_i_bird[256];
extern const uint8_t gfx_e_lizard_idle0[4096];
extern const uint8_t gfx_e_lizard_idle1[4096];
extern const uint8_t gfx_e_lizard_windup[4096];
extern const uint8_t gfx_e_lizard_strike[4096];
extern const uint8_t gfx_e_lizard_hurt[4096];
extern const uint8_t gfx_fe_lizard0[1024];
extern const uint8_t gfx_fe_lizard1[1024];
extern const uint8_t gfx_i_lizard[256];
extern const uint8_t gfx_e_singer_idle0[4096];
extern const uint8_t gfx_e_singer_idle1[4096];
extern const uint8_t gfx_e_singer_windup[4096];
extern const uint8_t gfx_e_singer_strike[4096];
extern const uint8_t gfx_e_singer_hurt[4096];
extern const uint8_t gfx_fe_singer0[1024];
extern const uint8_t gfx_fe_singer1[1024];
extern const uint8_t gfx_i_singer[256];
extern const uint8_t gfx_x_sexton_idle0[16384];
extern const uint8_t gfx_x_sexton_idle1[16384];
extern const uint8_t gfx_x_sexton_windup[16384];
extern const uint8_t gfx_x_sexton_strike[16384];
extern const uint8_t gfx_x_sexton_hurt[16384];
extern const uint8_t gfx_x_sexton2_idle0[16384];
extern const uint8_t gfx_x_sexton2_idle1[16384];
extern const uint8_t gfx_x_sexton2_windup[16384];
extern const uint8_t gfx_x_sexton2_strike[16384];
extern const uint8_t gfx_x_sexton2_hurt[16384];
extern const uint8_t gfx_fe_sexton0[4096];
extern const uint8_t gfx_fe_sexton1[4096];
extern const uint8_t gfx_i_sexton[256];
extern const uint8_t gfx_pt_tessa[4096];
extern const uint8_t gfx_pt_bruno[4096];
extern const uint8_t gfx_pt_nini[4096];
extern const uint8_t gfx_pt_aurelio[4096];
extern const uint8_t gfx_pt_aurelio_glass[4096];
extern const uint8_t gfx_i_tessa[256];
extern const uint8_t gfx_i_bruno[256];
extern const uint8_t gfx_i_nini[256];
extern const uint8_t gfx_u_ring[1024];
extern const uint8_t gfx_u_reticle[256];
extern const uint8_t gfx_u_btn_a[256];
extern const uint8_t gfx_u_btn_b[256];
extern const uint8_t gfx_u_btn_l[256];
extern const uint8_t gfx_u_btn_r[256];
extern const uint8_t gfx_u_btn_up[256];
extern const uint8_t gfx_u_alert[256];
extern const uint8_t gfx_u_alert_red[256];
extern const uint8_t gfx_u_alert_wave[256];
extern const uint8_t gfx_u_spark0[256];
extern const uint8_t gfx_u_spark1[256];
extern const uint8_t gfx_u_shard[64];
extern const uint8_t gfx_u_cursor[64];
enum {
  G_F_TESSA_D0,
  G_F_TESSA_D1,
  G_F_TESSA_D2,
  G_F_TESSA_U0,
  G_F_TESSA_U1,
  G_F_TESSA_U2,
  G_F_TESSA_S0,
  G_F_TESSA_S1,
  G_F_TESSA_S2,
  G_F_BRUNO_D0,
  G_F_BRUNO_D1,
  G_F_BRUNO_D2,
  G_F_BRUNO_U0,
  G_F_BRUNO_U1,
  G_F_BRUNO_U2,
  G_F_BRUNO_S0,
  G_F_BRUNO_S1,
  G_F_BRUNO_S2,
  G_F_NINI_D0,
  G_F_NINI_D1,
  G_F_NINI_D2,
  G_F_NINI_U0,
  G_F_NINI_U1,
  G_F_NINI_U2,
  G_F_NINI_S0,
  G_F_NINI_S1,
  G_F_NINI_S2,
  G_F_CAROVANIERE_D0,
  G_F_CAROVANIERE_D1,
  G_F_CAROVANIERE_D2,
  G_F_CAROVANIERE_U0,
  G_F_CAROVANIERE_U1,
  G_F_CAROVANIERE_U2,
  G_F_CAROVANIERE_S0,
  G_F_CAROVANIERE_S1,
  G_F_CAROVANIERE_S2,
  G_F_AURELIO_D0,
  G_F_AURELIO_D1,
  G_F_AURELIO_D2,
  G_F_AURELIO_U0,
  G_F_AURELIO_U1,
  G_F_AURELIO_U2,
  G_F_AURELIO_S0,
  G_F_AURELIO_S1,
  G_F_AURELIO_S2,
  G_F_AURELIO_GLASS,
  G_P_CHEST,
  G_P_CHEST_OPEN,
  G_P_FLASK,
  G_P_LANTERN,
  G_P_BELLPOST,
  G_B_TESSA_IDLE0,
  G_B_TESSA_IDLE1,
  G_B_TESSA_WINDUP,
  G_B_TESSA_STRIKE,
  G_B_TESSA_HURT,
  G_B_TESSA_DODGE,
  G_B_TESSA_PARRY,
  G_B_TESSA_CAST,
  G_B_TESSA_KO,
  G_B_BRUNO_IDLE0,
  G_B_BRUNO_IDLE1,
  G_B_BRUNO_WINDUP,
  G_B_BRUNO_STRIKE,
  G_B_BRUNO_HURT,
  G_B_BRUNO_DODGE,
  G_B_BRUNO_PARRY,
  G_B_BRUNO_CAST,
  G_B_BRUNO_KO,
  G_B_NINI_IDLE0,
  G_B_NINI_IDLE1,
  G_B_NINI_WINDUP,
  G_B_NINI_STRIKE,
  G_B_NINI_HURT,
  G_B_NINI_DODGE,
  G_B_NINI_PARRY,
  G_B_NINI_CAST,
  G_B_NINI_KO,
  G_E_CRAB_IDLE0,
  G_E_CRAB_IDLE1,
  G_E_CRAB_WINDUP,
  G_E_CRAB_STRIKE,
  G_E_CRAB_HURT,
  G_FE_CRAB0,
  G_FE_CRAB1,
  G_I_CRAB,
  G_E_BIRD_IDLE0,
  G_E_BIRD_IDLE1,
  G_E_BIRD_WINDUP,
  G_E_BIRD_STRIKE,
  G_E_BIRD_HURT,
  G_FE_BIRD0,
  G_FE_BIRD1,
  G_I_BIRD,
  G_E_LIZARD_IDLE0,
  G_E_LIZARD_IDLE1,
  G_E_LIZARD_WINDUP,
  G_E_LIZARD_STRIKE,
  G_E_LIZARD_HURT,
  G_FE_LIZARD0,
  G_FE_LIZARD1,
  G_I_LIZARD,
  G_E_SINGER_IDLE0,
  G_E_SINGER_IDLE1,
  G_E_SINGER_WINDUP,
  G_E_SINGER_STRIKE,
  G_E_SINGER_HURT,
  G_FE_SINGER0,
  G_FE_SINGER1,
  G_I_SINGER,
  G_X_SEXTON_IDLE0,
  G_X_SEXTON_IDLE1,
  G_X_SEXTON_WINDUP,
  G_X_SEXTON_STRIKE,
  G_X_SEXTON_HURT,
  G_X_SEXTON2_IDLE0,
  G_X_SEXTON2_IDLE1,
  G_X_SEXTON2_WINDUP,
  G_X_SEXTON2_STRIKE,
  G_X_SEXTON2_HURT,
  G_FE_SEXTON0,
  G_FE_SEXTON1,
  G_I_SEXTON,
  G_PT_TESSA,
  G_PT_BRUNO,
  G_PT_NINI,
  G_PT_AURELIO,
  G_PT_AURELIO_GLASS,
  G_I_TESSA,
  G_I_BRUNO,
  G_I_NINI,
  G_U_RING,
  G_U_RETICLE,
  G_U_BTN_A,
  G_U_BTN_B,
  G_U_BTN_L,
  G_U_BTN_R,
  G_U_BTN_UP,
  G_U_ALERT,
  G_U_ALERT_RED,
  G_U_ALERT_WAVE,
  G_U_SPARK0,
  G_U_SPARK1,
  G_U_SHARD,
  G_U_CURSOR,
  G_COUNT };
extern const SpriteGfx GFX[G_COUNT];
extern const uint16_t ts_pal[240];
extern const uint8_t ts_tiles[5696];
extern const uint16_t ts_meta[92];
#define TS_NTILES 89
#define MT_VOID 0
#define MT_SAND 1
#define MT_SAND2 2
#define MT_SHARDS 3
#define MT_STILLSEA 4
#define MT_STILLSEA2 5
#define MT_ROCK 6
#define MT_PLANK 7
#define MT_HULL 8
#define MT_CRYSTAL 9
#define MT_GRASS 10
#define MT_REEDS 11
#define MT_MUD 12
#define MT_WATER 13
#define MT_COBBLE 14
#define MT_ROOF 15
#define MT_WALL 16
#define MT_FLOOR 17
#define MT_RUBBLE 18
#define MT_RUIN 19
#define MT_BELLSHARD 20
#define MT_PATH 21
#define MT_FLOWERS 22
#define MT_COUNT 23
extern const uint16_t bg_title_pal[240];
extern const uint8_t bg_title_tiles[19264];
extern const uint16_t bg_title_map[510];
#define BG_TITLE_NTILES 301
#define BG_TITLE_ROWS 17
extern const uint16_t bg_worldmap_pal[240];
extern const uint8_t bg_worldmap_tiles[31680];
extern const uint16_t bg_worldmap_map[510];
#define BG_WORLDMAP_NTILES 495
#define BG_WORLDMAP_ROWS 17
extern const uint16_t bg_camp_pal[240];
extern const uint8_t bg_camp_tiles[21440];
extern const uint16_t bg_camp_map[420];
#define BG_CAMP_NTILES 335
#define BG_CAMP_ROWS 14
extern const uint16_t bg_beach_pal[240];
extern const uint8_t bg_beach_tiles[21888];
extern const uint16_t bg_beach_map[420];
#define BG_BEACH_NTILES 342
#define BG_BEACH_ROWS 14
extern const uint16_t bg_reeds_pal[240];
extern const uint8_t bg_reeds_tiles[26816];
extern const uint16_t bg_reeds_map[420];
#define BG_REEDS_NTILES 419
#define BG_REEDS_ROWS 14
extern const uint16_t bg_belfry_pal[240];
extern const uint8_t bg_belfry_tiles[23360];
extern const uint16_t bg_belfry_map[420];
#define BG_BELFRY_NTILES 365
#define BG_BELFRY_ROWS 14

#endif
