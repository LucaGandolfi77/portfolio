#ifndef SOUND_H
#define SOUND_H

enum { MUS_NONE, MUS_TITLE, MUS_FIELD, MUS_BATTLE, MUS_BOSS, MUS_CAMP, MUS_VICTORY, MUS_REEDS, MUS_DUNES,
	MUS_ARCHIVE, MUS_FINAL, MUS_LAMENT, MUS_COUNT };
enum { SFX_MOVE, SFX_OK, SFX_CANCEL, SFX_HIT, SFX_PARRY, SFX_DODGE, SFX_PERFECT, SFX_HURT, SFX_BELL, SFX_ALERT,
	SFX_LEVEL, SFX_SHARD, SFX_CHEST, SFX_HEAL, SFX_MISS, SFX_BREAK, SFX_CHORD, SFX_COUNT };

void snd_init(void);
void snd_tick(void);
void music_play(int track);
void music_stop(void);
void sfx(int id);
extern int g_music;

#endif
