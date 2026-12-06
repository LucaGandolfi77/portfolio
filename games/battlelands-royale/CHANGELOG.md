# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

Non ancora provata su telefono reale: verificata nel browser a dimensioni telefono e desktop e con test simulati.

### Added

- Personaggi e animazioni costruiti con Blender in modalità headless (`blender/build_characters.py`): camminata, corsa, mira, sparo, pugno, morte e reazione al colpo (da davanti e da dietro). Tre tipi di nemico riconoscibili dall'equipaggiamento.
- Reazione al colpo su giocatore e nemici: scossone del corpo, lampo rosso, rinculo, barra della vita sui nemici, bordo rosso e scossa di camera sul giocatore, vibrazione sui telefoni.
- Nemici che cadono con un'animazione di morte invece di sparire.
- Proiettili nuovi con scia luminosa, razzi con fiamma e fumo, bagliore alla bocca dell'arma, scintille e onde d'urto all'impatto.
- IA dei nemici in `src/logic.js`: percorsi che aggirano gli edifici e passano dalle porte, tre tipi (Assalitore, Tiratore, Cecchino), copertura dietro alberi, rocce e angoli, schivata dei proiettili, mira imperfetta che migliora col tempo, rilevamento dei blocchi.
- Test simulati su collisioni, proiettili, navigazione, IA e modelli (`test/`).

### Changed

- Collisioni con edifici, alberi e rocce rifatte: il corpo scivola lungo i muri e non si incastra negli angoli; i proiettili sono controllati lungo tutto il percorso e non attraversano più i muri, nemmeno a bassa velocità di aggiornamento.
- Movimento, tempi di ricarica e zona ora dipendono dal tempo e non dai frame: stessa velocità a 30, 60 o 120 fps.
- I pugni non colpiscono più attraverso i muri.
- Le porte degli edifici non si aprono più su un edificio vicino; alberi e rocce non ostruiscono più porte e cortili. I razzi esplodono con danno ad area e raggio d'azione limitato dai muri.
- I nemici raccolgono anche cure e scudi quando sono feriti e fuggono dalla zona che si chiude.

### Fixed

- Proiettili che nascevano oltre un muro quando chi spara era attaccato alla parete.
- Nemici fermi contro i muri dopo aver puntato dritto verso il bersaglio.
- Il bersaglio tra nemici cambiava a caso a ogni frame.
- Le impronte dei nemici erano legate alla posizione nell'elenco e si confondevano quando un nemico moriva.
- Oggetti da raccogliere generati dentro muri o alberi, e quindi irraggiungibili.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
