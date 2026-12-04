# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [1.0.0] - 2026-12-04

### Added

- Import completo di Ripple Cove come PWA statica in `games/ripple-cove-pwa/`.
- Quattro luoghi (fiume, lago, mare, oceano), 84 pesci di cui 12 leggende, ittica con condizioni e lore.
- Loop di pesca con lancio, abboccata, battaglia del filo, secchio, vendita, montaggio e ricette per le esche.
- Cabina con 12 slot, drag & drop, arredi, trofei ittici e gatto.
- Negozi, mercante, missioni, statistiche, export/import dei salvataggi e guadagni offline.
- Interfaccia bilingue italiano/inglese e ciclo giorno/notte, stagioni e meteo.
- Asset pack 3D generato con Blender 5.3: 84 pesci, 4 diorami shore, 4 foreground, 29 oggetti, icone PWA.
- Service worker versionato con cache `ripple-cove-pwa--1.0.0--<build>` e pulizia limitata alle cache dell'app.
- Manifest PWA con icone 192/512/maskable e Apple Touch.
- Test unitari delle regole ittiche e test Playwright dedicato.
- Link discreto al catalogo Portfolio nelle opzioni.

### Changed

- Adattata la scena Canvas per usare gli sprite Blender con fallback procedurale.
- Ittica, secchio, negozio, cabina, carta cattura e battaglia mostrano le immagini 3D.
- Cache del service worker originale (`ripple-cove-v4`) migrata alla cache versionata del portfolio.
- Catalogo del portfolio aggiornato con la scheda Ripple Cove.

### Fixed

- Il service worker originale cancellava tutte le cache dell'origine: ora rimuove solo le cache `ripple-cove-*`.
- Evitato il blocco del gioco mentre gli asset vengono caricati in background.
