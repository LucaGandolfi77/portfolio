# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

### Added

- Campagna narrativa **Il Cuore dell'Orto**: 6 capitoli, spiriti (Fata, Gnomo, Gufo, Serra, Bruma, Cuore), diario, scelte con doni permanenti e nebbia di Bruma.
- Nuova scheda **Storia** con obiettivi, momenti narrativi e riepilogo.
- Sfondi stagionali, ritratti degli spiriti, 17 piante e icone PWA renderizzati in Blender (`tools/blender/orto_magico_assets.py`).
- Annaffia-tutto e raccogli-tutto nell'orto.
- Seed picker a schermo per scegliere cosa piantare.
- Test estesi per storia, azioni collettive, offline e Bruma.

### Changed

- Curva XP più equilibrata e ricompense delle sfide (time attack, quotidiana, serra) riviste.
- Rendering dell'interfaccia a firma: aggiornamenti parziali senza ridisegnare tutto l'orto.
- Offline report corretto (velocità e tetto ore) e riepilogo al ritorno.
- Manifest e favicon passano alle icone PNG generate.

### Fixed

- Doppio bonus della sprite dei mutanti.
- Contatori di sessione non aggiornati per le sfide.
- Plurale errato nel suggerimento dell'orto ("filari liberi").
- Overlay storia che mostrava l'immagine del capitolo precedente.
- Service worker aggiornato con tutti i nuovi moduli e asset.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
