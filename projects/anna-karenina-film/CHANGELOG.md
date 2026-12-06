# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [1.1.0] - 2026-12-06

Integrazione nel portfolio e revisione creativa.

### Added

- Props 3D renderizzati in Blender (cavallo, trenino di legno, guanto rosso, porta chiusa, fagotto, valigia) con `tools/blender/anna_karenina_props.py` e fallback SVG.
- Animazioni prop dedicate: cavallo che respira, trenino che avanza, fagotto che respira, guanto che oscilla.
- Micro-animazione d'ingresso per ogni sottotitolo.
- Deriva "a mano libera" della camera e scrolloni d'impatto sui cue sonori drammatici (treno, tonfo, sospiro, battito).
- `metadata.json` del film e blocco `portfolio`/`versioning` in `package.json`.
- Test del motore, della timeline, dei salvataggi e della coerenza IT/EN.

### Changed

- I dialoghi sono stati riscritti in stile tolstojano: più interiorità, più fisicità, più pietà e più crudeltà. La tabella dei sottotitoli è ora la fonte unica del testo.
- Il testo di scena viene risolto da `src/subtitles/it.ts` tramite `line()`, così sceneggiatura e sottotitoli non possono divergere.
- I crediti e il README indicano il percorso del film nel portfolio.

### Fixed

- L'app non si avviava: `Engine.init()` e `UI.init()` non venivano mai chiamati.
- Il minigioco swipe andava in crash su un `querySelector` inesistente.
- Il puzzle si bloccava: la casella vuota iniziale non aveva listener.
- Lo "spot the difference" avanzava anche con tocchi sbagliati.
- I timer dei minigiochi continuavano dopo aver lasciato il capitolo.
- Il salvataggio non veniva migrato e statistiche e obiettivi contavano risultati errati.
- La sezione finale lasciava la schermata del titolo invisibile dopo "Ricomincia".

## [1.0.0] - 2026-12-03

### Added

- Prima versione del film: 12 sequenze, 79 inquadrature, 136 cue, colonna sonora e sound design in Web Audio, PWA offline.
