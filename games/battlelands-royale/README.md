# Battlelands Royale 3D

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Archived<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Sviluppo

- `src/map.js` – elenco degli edifici e generazione di alberi e rocce (condivisi da gioco e test).
- `src/logic.js` – collisioni, navigazione A* e IA dei nemici, senza dipendenze dal browser.
- `src/characters.js`, `src/effects.js` – personaggi animati e proiettili/effetti, da `models/characters.json`.
- `blender/build_characters.py` – genera `models/characters.json` con Blender in modalità headless:

  ```bash
  node games/battlelands-royale/scripts/build-models.mjs
  ```

  (usa `BLENDER=/percorso/blender` se `blender` non è nel PATH; il file generato è versionato.)
- Test: `node scripts/run-tests.mjs games/battlelands-royale`.
- `index.html?debug=1` espone `window.__battlelands` per controlli manuali.
