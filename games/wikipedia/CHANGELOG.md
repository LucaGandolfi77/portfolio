# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Fixed

- Telefono in orizzontale: nel pannello della risposta il titolo e i pulsanti
  restano sempre visibili, scorre solo il testo.
- Schermi piccoli e caratteri più larghi: i pannelli non tagliano più il loro
  testo (si riduce solo l'immagine, poi scorre la schermata), la meta del
  Percorso non finisce sopra il numero di mosse e in "Più letta" il pannello
  della risposta non esce più dal bordo destro.

## [0.2.0] - 2026-12-25

Il gioco è stato rifatto da capo e si chiama, per ora, **Lemma**.

### Added

- **Più letta**: quale di due voci si legge di più? Letture mensili reali
  (mediana di 12 mesi), dieci coppie con differenza sempre più piccola.
- **Identikit**: indizi dal più difficile, sei risposte della stessa categoria.
- **Percorso**: da una voce all'altra con link davvero presenti nelle voci;
  ogni partenza ha una strada e non esistono vicoli ciechi.
- **Giro del giorno**: gli stessi turni per tutti, nelle due lingue, con un
  risultato da condividere senza rivelare i titoli.
- Raccolta delle voci incontrate, con inizio della voce letto da Wikipedia
  (licenza, autori e link sempre indicati).
- 168 voci scelte, con indizi e curiosità scritti per il gioco in italiano e
  inglese; si gioca tutto anche senza rete, dopo una sola visita.
- Grafica di vetro: una tela WebGL disegna lo sfondo e lo rifrange sotto i
  pannelli, anche in Safari. Temi chiaro e scuro, vetro opaco, movimento
  ridotto, luce che segue il dito o l'inclinazione (a scelta).
- Nove oggetti di vetro modellati in Blender, nuova icona.
- Test di logica e nel browser.

### Changed

- Si gioca senza fretta; il tempo è una scelta nelle impostazioni.
- Nome mostrato, manifest e catalogo; cartella e id restano gli stessi.
- I primati della 0.1.0 restano salvati e si leggono nelle impostazioni, a parte:
  la scala dei punti è un'altra.

### Fixed

- Il timer toglieva 100 millisecondi per volta da un tempo in secondi: ogni
  domanda scadeva in meno di un decimo di secondo.
- Le letture mancanti nella risposta dell'API erano contate come zero, e la
  difficoltà era quindi casuale.
- Il titolo compariva quasi sempre nel testo della domanda.
- Senza rete il gioco non partiva: mancavano file nella copia locale.

### Removed

- Modalità "Classico", che dava punti a chi dichiarava di sapere la risposta.
- Le 36 voci di riserva: alcune descrivevano articoli inesistenti.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
