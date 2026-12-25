# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-22

Rifacimento completo: resta solo l'idea (indagine scientifica a Milano). Titolo di lavoro **Nebbia e Reperti**.

### Added

- Motore d'indagine data-driven: reperti, laboratorio, colloqui, contestazioni e accusa su tre pilastri (presenza, mezzo, tempo), con credibilità.
- Quattro casi originali collegati dal filo del «quaderno rosso», con tre epiloghi: Ripa di Porta Ticinese (tutorial), Isola, Città Studi, Brera.
- Sette attività di laboratorio giocabili (impronte, suole, fibre, inchiostri, vetro, orologi, tossicologia) con note di realismo.
- Tre livelli di difficoltà, suggerimenti facoltativi, voto a stelle, italiano e inglese, testo grande, movimento ridotto.
- Scene 3D, personaggi con espressioni e gesti, ritratti, key art e icone generati da script Blender headless riproducibili (`blender/`).
- Musica e suoni originali sintetizzati con WebAudio, per caso e per meteo.
- Validatore dei casi (risolvibilità, niente vicoli ciechi, prove non contraddittorie), test unitari, risoluzione automatica di tutti i casi e playthrough Playwright desktop/telefono.

### Changed

- Nuova interfaccia a schede pensata per il telefono; vista pianta 2D come ripiego e come opzione di qualità.
- Nuovo formato di salvataggio (`csi-milano.nebbia.v1`): i progressi della 0.1.0 non vengono importati, il gioco lo segnala.

### Removed

- Tutti i riferimenti a serie TV, personaggi e marchi reali presenti nella 0.1.0; PixiJS e GSAP non sono più usati.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
