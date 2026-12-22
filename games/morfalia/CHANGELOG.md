# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-22

### Added

- Mimo è un modello originale fatto in Blender (`blender/build_mimo.py`, `models/mimo.glb`): uno spirito-germoglio di porcellana con sei animazioni proprie; i poteri accendono il nucleo sul petto. Se il file non si carica, o con `?mimo=kenney`, resta il Mimo Kenney.
- `docs/ANALISI.md`: revisione con misure, verifica di originalità, proposte di design e di architettura, piano a fasi.
- Test di regressione per la camminata bloccata contro un ostacolo; test e2e per il nuovo Mimo e per il fallback.

### Changed

- Crediti, battuta d'introduzione del Professore e note di build aggiornati al nuovo Mimo.

### Fixed

- Le geometrie rimosse dalla scena vengono liberate: dopo il giro delle 5 regioni restavano 2529 geometrie in memoria, ora 584.
- Le schede dei pannelli (Habitat, Biopedex, Crea…) non sono più schiacciate fino a sparire.
- Sul telefono la pillola della regione non finisce più sotto l'orologio.
- "Accarezza" dà Armonia una volta al giorno per Biomino, non all'infinito.
- Il gioco salva anche quando l'app viene chiusa o messa in background.
- Il tocco per camminare non resta più bloccato contro un ostacolo (per esempio piazzando una Panchina subito dietro un Falò); se dietro l'ostacolo c'è un Biomino o il Professore a portata, Mimo ci parla da lì.
- Mimo non può più restare murato: un oggetto solido o uno stagno non si possono creare su una casella che il suo corpo tocca, e se è già incastrato (salvataggi vecchi) può uscire.
- La descrizione della pagina indica 50 Habitat, come il gioco.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
