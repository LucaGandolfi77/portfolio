# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-05

### Added

- Versione inglese completa con selettore IT/EN in ogni schermata.
- Schede del Sapere raggiungibili (prima non si aprivano mai), con link alle fonti.
- Personaggi, scena del menu, fiori e petali renderizzati con Blender.
- Test per softmax, top-p e BPE.

### Changed

- Minigiochi rifatti: BPE reale, softmax e top-p calcolati, budget di token; senza timer, con spiegazione dopo ogni risposta e scelta fra riprova, scheda e continua.
- Accessibilità: zoom abilitato, pulsanti veri, contrasto, riduzione del movimento.

### Fixed

- Il Giardino Infinito andava in errore a ogni poesia.
- Fatti errati: contesto di GPT-3 (2.048, non 4.096), default di temperatura/top-p, origine dell'RLHF, funzionamento di LoRA, attention causale, modalità di Claude, ruolo dei "persona prompt", statistica inventata sui dati di addestramento.
- Formula del minigioco della temperatura (non era una softmax) e cursore che si interrompeva durante il trascinamento.
- Risposte sbagliate o irrisolvibili nei minigiochi di tokenizzazione e attention.
- Margini di pagina ignorati (calc() non valido) e refusi nei testi.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
