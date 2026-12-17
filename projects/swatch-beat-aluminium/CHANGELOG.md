# Changelog

Tutte le modifiche rilevanti a questo progetto sono documentate in questo file.
Il formato segue [Keep a Changelog](https://keepachangelog.com/it/1.1.0/) e il versionamento è [SemVer](https://semver.org/lang/it/).

## [1.0.0] - 2026-12-16

### Aggiunto

- Prima versione stabile della PWA **Beat Aluminium**, omaggio al Swatch Beat Aluminium.
- Interfaccia fedele: cassa in alluminio spazzolato, bracciale a maglie, lunetta incisa con logo e tick, LCD a segmenti con segmenti fantasma, quattro pulsanti laterali (`MODE`, `LIGHT`, `START`, `RESET`), vetro con riflesso e inclinazione 3D.
- Cinque modalità: Internet Time (`@000`–`@999`), ora locale 24/12h, sveglia, cronometro 1/100 s, timer 1–99 minuti.
- Retroilluminazione ciano con spegnimento automatico, suoneria sveglia/timer, bip dei comandi, toggle suoni.
- Pannello di lettura in tempo reale (ora Internet, BMT, ora locale, data, barra di avanzamento dei beat) e dock comandi con suggerimenti contestuali.
- Impostazioni persistenti in `localStorage` (`pf.swatchBeatAluminium.v1`) e supporto completo da tastiera (`M`, `L`, `Spazio`, `R`, `S`, frecce, `Esc`).
- PWA installabile e offline: manifest, icone PNG 192/512/maskable/180, `icon.svg`, service worker versionato con cache shell.
- Test automatici per logica (`.beat`, BMT, formattazione, sveglia, timer, sanitizzazione salvataggi) e contratto PWA.
