# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-22

### Added

- **Gioco completamente nuovo e originale** ("Dunk Deck", titolo provvisorio): basket a carte in tempo reale, partite da 2 minuti in verticale, mazzo da 8 carte con 4 in mano, Carica che si riempie da sola e capitano sempre in campo.
- **Carte**: 18 giocatori inventati divisi in 6 ruoli, più 5 carte Giocata (Contropiede, Blocco, Pressing, Time-out, Alzata).
- **Regole originali**:
  - Fiamma: 3 canestri di fila fanno valere il successivo +1;
  - +1 Carica per ogni stop difensivo;
  - "Gambe fresche": chi entra ruba meglio per 2,6 s;
  - Finale caldo: Carica ×1,5 negli ultimi 30 s;
  - supplementare "primo a 2 punti";
  - turni in campo a tempo.
- **Avversari**: 9 allenatori bot con stili diversi, tre difficoltà tarate su 100 partite simulate ciascuna, più un manichino per il tutorial.
- **Progressione**:
  - 6 campi (Cortile → Arena Aurora) e un percorso coppe con premi visibili;
  - draft "scegli 1 su 3" con i giocatori mostrati;
  - potenziamenti con monete ed esperienza della carta, con tetto di livello per campo;
  - stagioni mensili con obiettivi e premio legato alle partite giocate; le coppe non vengono azzerate.
- **Pronostici con monete di gioco**:
  - sulla propria partita e sulla Lega Ombra (8 squadre inventate simulate dal motore);
  - probabilità e quote sempre visibili, margine dichiarato del 5% e tetto alla puntata;
  - "Rimbalzo" gratuito quando il saldo è basso;
  - interruttore per spegnere i pronostici;
  - replay delle partite della Lega.
- Una partita interrotta (app chiusa) conta come sconfitta per abbandono e la puntata non viene restituita. Il gioco va in pausa quando l'app passa in background.
- **Tutorial guidato**, aiuto in gioco, interfaccia in italiano e inglese, controlli touch, trascinamento e tastiera (1-4, Esc).
- **Audio originale** sintetizzato in WebAudio: effetti, pubblico e un groove che accelera nel finale.
- **Effetti di gioco**: scossa dello schermo, coriandoli, numeri sui canestri, scritte per rubate e stoppate. Possono essere ridotti dalle impostazioni.
- **Test**: determinismo della simulazione, regole delle carte, salvataggi e migrazione, pronostici e quote, Lega, simulazione economica.
- **Documentazione**: `docs/DESIGN.md`, `docs/ECONOMIA.md` e `docs/DISTRIBUZIONE.md` (store, icone, privacy, costi, classificazione per età).

### Changed

- Simulazione separata dal rendering: passo fisso a 20 Hz, RNG con seme, contenuti definiti come dati.
- Nuova grafica "Gesso e neon": campo su un tetto al tramonto, figure tonde originali e interfaccia stile fanzine.
- Nuove icone e nuovo manifest. Il service worker mette in cache tutto il gioco, che funziona offline.
- Salvataggio v4. I salvataggi v1-v3 vengono migrati: monete (fino a 3000), coppe (fino a 1200) e statistiche si conservano; le vecchie carte diventano scelte al draft. La vecchia chiave resta intatta.

### Removed

- Tutti i riferimenti alla NBA: squadre, giocatori, statistiche reali e nomi.
- I forzieri casuali con timer e accelerazione a monete, il cash-out, le monete giornaliere gratuite e la serie di login.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
