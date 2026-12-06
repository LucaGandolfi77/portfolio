# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

### Added

- Lune principali di tutti i pianeti (Terra, Marte, Giove, Saturno, Urano, Nettuno, Plutone) con periodi e raggi reali, orbite schematiche inclinate come l'asse del pianeta.
- Controlli del tempo completi: slider logaritmico (−10 anni/s … +10 anni/s), preset di velocità, salti istantanei, selettore data, pulsanti Oggi/Reset e scorciatoie da tastiera.
- Scala distanze **Compatta** (radice quadrata) o **Reale**, con orbite ricostruite al volo.
- Toggle Orbite / Nomi / Lune, chip dei pianeti, focus animato e info card con distanza dalla Terra, velocità orbitale e lune.
- Texture procedurali dei pianeti, anelli di Saturno, alone solare e cintura degli asteroidi.
- Scena Blender scaricabile dall'app e script `tools/blender/solar_system_scene.py` (scena animata un anno per frame, anteprime renderizzate).
- Tre.js e OrbitControls serviti in locale per il funzionamento offline.
- Self-test 🧪 con confronto diretto contro le effemeridi JPL Horizons.

### Changed

- Sostituiti gli elementi orbitali semplificati con la Tabella JPL completa (valori e variazioni per secolo).
- Interfaccia riorganizzata e info card espansa.

### Fixed

- Anomalia media errata (`M = L − ω` invece di `M = L − ϖ`) e rotazione orbitale incompleta: le posizioni ora coincidono con Horizons.
- Eclittica orientata correttamente (piano orizzontale nella scena), inclinazioni visibili.
- Etichette e zoom: dimensioni costanti sullo schermo e limiti di zoom più ampi.
- Manifest: `short_name` non più troncato.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
