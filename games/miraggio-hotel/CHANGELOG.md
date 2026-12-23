# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.2.0] - 2026-12-23

### Added
- Storia in otto capitoli con tre finali e gioco libero dopo la fine; un capitolo nuovo per ogni giorno in cui torni, senza penalità per i giorni saltati.
- Desideri degli ospiti che cambiano l'hotel; ospiti con orari, umore e memoria delle scelte nei dialoghi.
- Grafica isometrica pre-renderizzata in Blender: dieci stanze di giorno e di notte, 37 mobili, personaggi a strati con camminata, seduto, ballo, nuoto, servizio ed emote; Tino il gabbiano.
- Diario con mappa, desideri, gusti degli ospiti e ricordi; editor della camera; obiettivo sempre visibile.
- Musica originale per ogni stanza (WebAudio), più morbida di notte.
- Partita end-to-end nel browser e test Node della simulazione.

### Changed
- Riscritto da zero in moduli piccoli: contenuti come dati, simulazione separata dal disegno.
- Economia ribilanciata: monete solo dai minigiochi, dai desideri e dalla prima chiacchierata del giorno.
- Minigiochi ridotti a tre e rifiniti: Memoria, Gabbiani, Ritmo.
- Zoom del browser non più bloccato; tastiera che non copre la chat; target di almeno 44 px.

### Removed
- Funzioni poco curate o doppie: livelli, rispetto, motto, stanza della settimana, società segreta, slot e ruota della fortuna, animaletti, titoli, figurine, chat finta tra schede.

### Fixed
- Il testo dei codici camera e il nome del giocatore non vengono mai interpretati come HTML.
- Salvataggi 0.1.0 migrati con test; la vecchia chiave resta come copia di sicurezza.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
