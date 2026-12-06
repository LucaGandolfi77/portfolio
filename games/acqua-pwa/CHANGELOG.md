# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

Prima versione integrata nel portfolio, con miglioramenti su gameplay, salvataggi e grafica.

### Added

- Art in Blender: illustrazione del frontespizio, sprite 3D per sorgente, castellum e i quattro edifici della città, nuove icone PWA (`tools/blender/acqua_assets.py`).
- Salvataggio e ripresa della partita: nodi, segmenti, edifici, cassa, anno, stagione e terreno.
- Stagioni che contano davvero sulla portata (primavera +15%, estate −20%, autunno 0, inverno −10%).
- Barra del malcontento e indicatore di soddisfazione nell'HUD.
- Selezione dei segmenti toccando la loro etichetta, con riparazione mirata del segmento rotto o più usurato.
- `js/hydraulics.js`, fisica pura condivisa tra gioco e test, e `tests/hydraulics.test.mjs`.
- Service worker versionato con precache completo (prima mancava anche la registrazione del SW nel gioco).

### Changed

- Il gioco si mette in pausa mentre è aperto un modale.
- Le etichette delle pendenze sono disegnate in spazio schermo: leggibili anche su schermi piccoli.
- Il punteggio conta solo l'acqua arrivata alla città dopo il castellum.
- Il colore del cielo e del terreno cambia con la stagione.
- Le coordinate degli edifici cercano di non sovrapporsi.
- Il README documenta i sistemi reali, il salvataggio e i test.

### Fixed

- Ristagno ed erosione crescevano a ogni frame (piena in meno di un secondo) invece che al secondo: erano dipendenti dal frame rate.
- La probabilità di rottura era per frame, non per secondo.
- La portata iniziale mostrava 12 anche senza alcun canale.
- Il pulsante di riparazione diceva “Ripaga” ed era raggiungibile solo per l'ultimo segmento.
- “Ripara segmenti” selezionava sempre l'ultimo segmento invece di quello rotto.
- Il canale poteva essere selezionato/riparato solo casualmente: non c'era hit-testing.
- La schermata di aiuto non metteva in pausa la simulazione.

## [0.1.0] - 2026-12-06

### Added

- Importazione della versione originale da `random2/acqua-pwa`: profilo altimetrico, archi, cunicoli, canali, città e minigioco di riparazione.
