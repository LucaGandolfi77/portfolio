# CHRONODRONE

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Prototype<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## The game

An FPV drone adventure across eras and multiverses. The full design is in
[docs/PLAN-CHRONODRONE.md](../../docs/PLAN-CHRONODRONE.md).

Done: **P0** (installable offline shell, EN/IT menu, procedural Hangar 2089) and
**P1** (free flight: assist/angle/horizon/acro, rate presets, touch, keyboard and
gamepad, FPV/chase/line-of-sight cameras, OSD, crash and reset) and **P2** (six
drones, props and the Hangar 2089 kit built by Blender scripts).
Next: **P3** (mission system and Flight School).

Models (`BLENDER=/path/to/blender` if it is not on the PATH):

```bash
node games/chronodrone/scripts/build-models.mjs
```

The pieces use vertex colours with faked shading instead of palette textures, and
are not meshopt-compressed yet (about 1.8 MB in all).

P1 simplifications: thrust is collective (per-motor mixing arrives with damage),
no motor audio yet, gamepad uses the standard mapping (radio calibration is P8).

```bash
node scripts/run-tests.mjs games/chronodrone
blender -b --factory-startup -P games/chronodrone/blender/build_icons.py
```
