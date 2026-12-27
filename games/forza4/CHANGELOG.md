# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-27

### Added

- Gioco rifatto con nome, ambientazione e pedine originali: Quota Quattro. Tavola, pedine, tavolo, stanza e sei statuine fatti con Blender.
- Sei avversari con forza e stile diversi, il cammino con tre fiocchi per rifugio, la regola Disgelo.
- Consigli con il motivo, revisione del momento decisivo con "Riprendi da qui", problema del giorno verificato dal risolutore.
- Suoni e musica generati, livelli di grafica automatici, tavola piatta senza WebGL, lettore di schermo, uso completo senza rete.

### Changed

- Il vecchio gioco è stato sostituito. I suoi totali si leggono in Risultati. I vecchi salvataggi restano nel browser; `forza4_scores` e `forza4_lang` continuano ad aggiornarsi perché li legge Miraggio Pass.
- Tolti: IA contro IA, scelta dell'aspetto delle pedine, nome e carattere dell'avversario a scelta.

### Fixed

- La pedina ora cade davvero. La tavola sta nello schermo anche con il telefono in orizzontale.
- Annulla e cambio di difficoltà non possono più gonfiare le vittorie. Invio su un pulsante non gioca più una pedina.
- Su un telefono lento turni, risultato e annunci per il lettore di schermo seguono l'orologio e non i fotogrammi disegnati.
- Chi aveva già aperto la 0.1.0 passa alla nuova versione senza restare fermo sul caricamento.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
