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

Done: **P0** (installable offline shell, EN/IT menu, procedural Hangar 2089).
Next: **P1** (flight core).

```bash
node scripts/run-tests.mjs games/chronodrone
blender -b --factory-startup -P games/chronodrone/blender/build_icons.py
```
