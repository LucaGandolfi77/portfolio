# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.1.0] - 2026-12-03

### Added

### Changed

### Fixed

## [Unreleased]

## [1.2.1] - 2026-12-10

### Fixed

- Il boss andava in crash sparando: il ventaglio di tre proiettili iterava un numero (`(-0.24, 0, 0.24)`) invece di un array (`[-0.24, 0, 0.24]`).
- Il service worker non si installava più: `Cache.addAll()` falliva su `./version.json`, che il build del portfolio esclude dalla pubblicazione. Rimosso dal precache e cache aggiornata a `alien-invasion--1.2.1`.
- Aggiunto `<meta name="mobile-web-app-capable">` accanto al meta Apple deprecato.

## [1.2.0] - 2026-12-07

Nuova grafica: dallo stile neon a un low poly morbido e simpatico. Regole di gioco e bilanciamento invariati.

### Changed

- Modelli Blender rifatti (script in `blender/`, `blender/build_all.sh`): simbionte menta con occhioni, guance e zanne, drone a ciottolo, equipaggio paffuto con espressioni distinte (scienziato spaventato con occhiali, guardia imbronciata con visiera ambra, hazmat con serbatoio, cecchino con sopracciglia cattive, boss mech con faccia da cockpit). Ombreggiatura piatta, nessun bagliore.
- Scena: piattaforma fluttuante a scacchi con sfondo spaziale a pochi poligoni (pianeti, asteroidi, nuvole, stelle a facce), luce direzionale morbida calda, ombre a macchia sotto i personaggi.
- Esplosioni a frammenti poligonali al posto delle particelle luminose; proiettili a gemme sfaccettate (corallo = equipaggio, arancio più grande = boss); tentacoli e scudo a facce.
- HUD, menu, laboratorio, schermata iniziale e popup in stile adesivo crema con bordi spessi e ombre nette; palette calda coerente; icone PWA e ritratto rigenerati da Blender.
- Colori di capitoli, potenziamenti e anello di cattura aggiornati alla nuova palette (solo grafica).

### Added

- Qualità adattiva: se i frame restano lenti, il rapporto di pixel scende a gradini e le esplosioni si riducono.
- Rispetto di `prefers-reduced-motion`: niente scuotimento camera, niente rotazioni decorative né frammenti rotanti, esplosioni ridotte, popup senza movimento.
- Test sul peso dei modelli e sulla riduzione del movimento.

### Notes

- Cache del service worker aggiornata a `alien-invasion--1.2.0` perché gli utenti ricevano la nuova grafica.
- Non provato su dispositivi reali.

## [1.0.0] - 2026-12-06

Prima versione: RPG simbionte 3D con campagna, potenziamenti e alberi EXP/Evoluzione.
