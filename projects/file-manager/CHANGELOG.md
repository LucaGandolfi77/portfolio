# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.2.0] - 2026-12-23

### Added

- Nuova interfaccia "liquid glass": barra superiore e barra delle schede
  fluttuanti che si riducono scorrendo, pulsante + che si trasforma in menu,
  fogli e menu di vetro, rifrazione reale dove supportata (Chromium), temi
  chiaro/scuro, interruttore "meno vetro", supporto a riduzione trasparenza,
  riduzione movimento e contrasto elevato.
- Archivio in IndexedDB con contenuti indicizzati per id e scritture atomiche.
- Migrazione automatica dei dati della 0.1.0, con ripresa e verifica; la vecchia
  copia resta finché l'utente non la rimuove.
- Cestino con ripristino, preferiti, recenti, cartelle preferite nella barra
  laterale, selezione multipla, duplica, copia in, vista griglia con miniature.
- Ricerca per nome e contenuto con estratto evidenziato.
- Import di cartelle e trascinamento (anche cartelle); doppioni rinominati;
  gestione di spazio esaurito e importazioni interrotte.
- Esportazione ZIP di file, cartelle e selezioni; condivisione con Web Share;
  backup completo ZIP con preferiti e ripristino (anche dei backup JSON 0.1.0).
- Visualizzatori: Markdown, CSV/TSV, audio, video, ZIP (con estrazione),
  anteprima HTML protetta, SVG; zoom immagini a pizzico e doppio tocco; PDF con
  ricerca nel testo e memoria della pagina.
- Editor di testo con annulla/ripeti, salvataggio esplicito e avviso modifiche.
- Scorciatoie da tastiera, trascinamento per spostare, menu contestuali, scorri
  per azioni rapide con alternativa sempre visibile ("…").
- Italiano e inglese. Spazio usato, quota e archiviazione persistente nelle
  Impostazioni; promemoria di backup.

### Changed

- Codice diviso in moduli ES senza passo di build.
- pdf.js incluso nel progetto (prima da CDN): niente richieste esterne, PDF
  leggibili offline. Rimossi i font Google: font di sistema.
- Content Security Policy rigorosa.

### Fixed

- Rinomina e spostamento non possono più perdere contenuti (prima l'albero
  veniva salvato prima di copiare i file, e gli errori erano ignorati).
- La 0.1.0 scriveva nella radice OPFS condivisa con altre app del portfolio:
  ora nessun dato finisce lì.
- L'indicatore di spazio mostrava l'uso di tutto il dominio come se fosse
  dell'app.
- Esc nell'editor non scarta più le modifiche senza chiedere.
- Il ripristino di un backup non lascia più contenuti orfani.
- I file importati vengono copiati davvero nell'archivio: non dipendono più
  dal file originale (che poteva essere spostato o cancellato) e si salvano
  anche nella navigazione privata di Safari.
- Se il salvataggio del contenuto fallisce, non resta un file vuoto in elenco.
- I file oltre circa 130 MB si salvano anche in Chrome (prima superavano il
  limite di un singolo valore IndexedDB).

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
