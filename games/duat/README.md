# DUAT // THE TWELVE GATES

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-08

## Stato del progetto

Prima versione giocabile dall’inizio al finale su desktop e mobile. Non è ancora stata provata su dispositivi reali.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## The game

A sunlit first-person soulslike through the Egyptian afterlife that retells Dante's
journey. You are a Ba crossing four realms toward the Hall of the Golden Scales, where
Osiris weighs your heart against the feather of Ma'at.

- **The Sunken Colonnade of Isfet**: flooded lotus columns, jackal sentinels and
  wandering shades; boss **Ammit's Herald**.
- **The Terraces of Two Truths**: 42 altars of the Negative Confession; optional boss
  **Uly-Ses, Pillar of Sun**.
- **The Lake of Fire** (Dante's wall of fire): a causeway over a burning lake, flame
  geysers that burn enemies as well as you; boss **Apep, Coil of Night**; the barque of
  Ra carries you on.
- **The Hall of the Golden Scales**: Osiris and the Weighing, a physics-driven balance.

After an ending, **New Game+** starts the journey again with your growth: tougher and
more numerous enemies (some jackals come back as guardians of Anubis), bosses with a
bigger escort, and Behemoth with new things to say about it.

Your guide is **Behemoth**, a sarcastic black cat with a golden pectoral, who mocks
your deaths, comments on every sinner and sells amulets for Ka. The souls you meet,
Khar-On, Min-Os, Pa-Hotep and Fran-Seshet, Fari-Nata, Uly-Ses and Ugo-Nebu, are
Egyptian echoes of Dante's. Everything you say and confess changes the weight of your
heart, and the weight decides the ending.

Dante and Bulgakov are in the public domain; all writing, models and sounds here are
original. The game borrows the genre and the mood, not any existing game.

## Controls

| | Desktop | Touch |
| --- | --- | --- |
| Move / look | WASD, mouse (click to capture) | left stick, drag on the right |
| Light / heavy attack | LMB / Shift+LMB | Attack / Heavy |
| Parry, hold to guard | RMB | Parry |
| Dodge (i-frames) | Space | Dodge |
| Canopic Flask | R | Flask |
| Interact / talk | E | Use |
| Lock-on | Q | Lock |
| Spell (papyrus) | F | Spell |
| First / third person | V | 3P button |
| Leap attack | Shift+LMB right after a dodge | Heavy after Dodge |

A parry at the right moment is a **Golden Parry**: a solar flash, the enemy staggers,
and your next attack is a riposte.

**Weapons** (chosen at a brazier under Equipment): the Golden Khopesh you start with; the
**Glaive of Waset** (slow, long reach, thrust then sweep) and the **Twin Khopesh of
Montu** (four quick cuts, a whirling heavy, no shield), sold by Behemoth; the **Bow of
Sekhmet** (arrows, a fan of three burning ones on heavy), Uly-Ses' reward. Every weapon has
a leap attack (heavy at the end of a roll), and a dodge can pull a blow early in its
wind-up.

## Structure

- `data/duat_world.json`: every zone, enemy, item, amulet, dialogue, confession and ending.
- `src/sim/`: the simulation (combat, stats, world, heart, scales, Senet, saves), pure
  and tested in Node.
- `src/engine/`: three.js (vendored in `vendor/`) renderer, assets, input, audio, effects.
- `src/game/`: zones, enemies, the Weighing and the game loop. `src/ui/`: HUD and panels.
- `assets/models/`: the `.glb` models listed in `manifest.json`. Each has a procedural
  fallback; drop a `.glb` on the page to hot-swap it.
- `blender/`: headless scripts that build every model.

## Development

```bash
node --test games/duat/test/*.test.mjs
```

```bash
node games/duat/scripts/build-models.mjs
```

```bash
node games/duat/scripts/make-icons.mjs
```

```bash
node games/duat/scripts/update-sw.mjs
```

`build-models.mjs` needs Blender (`BLENDER=/path/to/blender` if it is not on the PATH)
and checks the triangle and size budgets. `update-sw.mjs` rewrites the service worker's
precache list; run it after adding or removing files. Add `?nosw` to the URL to skip the
service worker while developing.
