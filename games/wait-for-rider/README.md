# 🛵 Wait for Rider Simulator

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

> *"Il tuo ordine arriva tra 2 minuti."* Da un po'.

A comic night of suspense in a small apartment building, in first person. You ordered dinner. A rider called Gennaro (4.9 ★) is two minutes away. The app **Quasilì** says so, and its assistant Zeno agrees.

**The one rule: if you watch it, it won't happen.** The pot does not boil, the chair does not move and the minutes do not pass while they are in view. Turn away, listen, answer, cook, look through the peephole, and go down in your socks if you must.

- 34 events, 12 clues that stay on the fridge from one night to the next, 12 endings, and a mystery with an answer
- a night lasts about 8 to 12 minutes and changes every time (seeded)
- flat, stairwell, street and puppets modelled in Blender, with baked light that can be switched lamp by lamp
- all sound is synthesised, with captions that say where it comes from
- Italian and English, offline, one thumb, keyboard and screen reader; longer or unlimited answer times, gentler scares, less motion

Contains no real brand. `docs/SPOILER.md` tells the whole story: read it last.

## How it is made

No build step: ES modules and a vendored three.js.

| Path | What |
|---|---|
| `js/sim/night.js` | the rules: one seeded night, no DOM and no clock |
| `js/data/story.js` | every text, `[italiano, english]` |
| `js/view/` | stage, puppets (12 poses a second), the one shader, the model reader |
| `js/attesa.js` | screen, hands and sound around the rules |
| `js/audio.js` | all sounds |
| `js/store.js` | save `wfr.save.v2`; reads the endings found in 0.1.0 |
| `blender/` | scripts that rebuild every model: `blender/build.sh [home stairs street people]` |

```bash
node --test games/wait-for-rider/test/night.test.mjs
```
