# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-22

### Added

- Gioco riscritto da zero come **Voci di Nebbia**: quattro casi originali con un filo comune e un finale che cambia con le scelte.
- Meccanica «si dice contro si prova»: voci da verificare, fiducia delle persone, chiacchiericcio, ore limitate, memoria del paese tra un caso e l'altro.
- Scene 3D esplorabili e 19 personaggi generati da script Blender headless; nebbia, stagioni e ore del giorno.
- Attività di laboratorio: battistrada e impronte, microscopio, cromatografia, luce radente, con note sulle semplificazioni.
- Tutorial dentro il primo caso, tre difficoltà con suggerimenti opzionali, italiano e inglese, impostazioni e salvataggio automatico.
- Validatore dei casi (risolvibilità, vicoli ciechi, contraddizioni, soluzione unica) e test automatici che risolvono ogni caso.
- Musica e suoni originali generati nel browser.
- Modelli 3D compressi con meshopt: da 2,35 a 0,76 MB, con un decoder da 25 KB incluso nel gioco.

### Changed

- Rimossi personaggi, titolo e stile ispirati a una serie televisiva; persone, luoghi del crimine e attività ora sono tutti inventati.
- Service worker «rete prima» con l'elenco dei nuovi file.
- Le partite della versione 0.1.0 non sono compatibili: si conserva solo l'impostazione dell'audio.

### Fixed

- Toccare una scheda mentre è aperto un dettaglio riporta all'elenco invece di non fare nulla.
- Il filo delle lettere anonime usa un motto inventato invece di un indirizzo reale.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
