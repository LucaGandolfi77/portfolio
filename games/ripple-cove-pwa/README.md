# Ripple Cove — Cozy Fishing

<!-- versioning:start -->
**Versione:** `1.0.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-04

## Stato del progetto

Gioco completo e giocabile: quattro luoghi, 84 specie ittiche di cui 12 leggendarie, canne, barche, esche, negozi, missioni, ittica, cabina del nonno e salvataggi locali. PWA offline bilingue IT/EN con asset 3D renderizzati in Blender.

## Versione corrente

`1.0.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Il gioco

Ripple Cove è un fishing game cozy in portrait, pensato per iPhone e browser mobile.

- **Quattro luoghi** — fiume, lago, mare, oceano, con sblocco a livelli.
- **84 pesci** — 72 specie comuni e 12 leggende uniche, con condizioni di cattura, lore e indizi.
- **Ciclo giorno/notte, stagioni e meteo** — alba, tramonto, pioggia, neve e temporali cambiano l'atmosfera e le probabilità di cattura.
- **Canna, barca, esca** — cinque canne, quattro barche e cinque esche con statistiche diverse.
- **Battaglia del filo** — tieni premuto, segui la zona verde e rilascia prima che il filo si spezzi.
- **Cabina** — 12 slot per trofei e arredi, drag & drop, gatto che si aggira per la stanza.
- **Ittica, missioni, negozi, mercante** — progressione, ricette per le esche, collezione e acquisti.
- **Salvataggi** — localStorage, export/import JSON e guadagni offline.
- **IT/EN** — interfaccia e nomi dei pesci localizzati.

## Avvio

Il gioco è statico, senza build o dipendenze runtime.

```bash
# dalla root del portfolio
node tools/quality/serve.mjs
# aprire http://127.0.0.1:4173/games/ripple-cove-pwa/
```

## Asset Blender

Le immagini in `assets/generated/` sono generate da `tools/blender/ripple_cove_assets.py` con Blender 5.3:

- 84 sprite di pesci e leggende;
- 4 strati `shore-*` e 4 `foreground-*` per i diorami dei luoghi;
- 29 icone per canne, barche, esche, arredi, extra e mercante;
- icone PWA 192/512/maskable e Apple Touch.

```bash
blender -b --factory-startup --python tools/blender/ripple_cove_assets.py -- all
```

Il gioco conserva il rendering procedurale originale come fallback: se un'immagine non è ancora arrivata, la scena resta giocabile.

## Test

- Unit test delle regole ittiche: `node --test games/ripple-cove-pwa/tests/fish.test.mjs`
- E2E Playwright: `tools/quality/e2e/ripple-cove.spec.mjs`
- Controlli portfolio: `npm run versions:generate`, `npm run versions:validate`, `npm run e2e`

## Origine

Importato dal progetto originale `ripple-cove-pwa` di Luca Gandolfi, poi adattato al catalogo, al service worker versionato e al design system del portfolio.
