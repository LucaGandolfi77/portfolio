# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.2.0] - 2026-12-13

### Added

### Changed

### Fixed

## [Unreleased]

### Added

- **Dito e tastiera**: ora si gioca senza videocamera (trascina il dito, frecce/WASD, Spazio o il pulsante PICCHIATA per scendere veloce). La modalità a braccia resta, ma è una scelta: MediaPipe si carica solo se la scegli.
- **Grafica Blender**: uccello e scenografia (pini, alberi, cespugli, rocce, nuvole, anello, mulini, faro, capanne, mongolfiera, barca) modellati con script `bpy` in `blender/`, esportati in `.glb` con ombre di occlusione cotte nei colori dei vertici (128 KB in tutto, controllo di budget con `scripts/check-models.mjs`). Se i modelli non si caricano si usano forme procedurali.
- **Un mondo vero**: terreno a colori, acqua animata, mulini che girano, nuvole, tre momenti del giorno (pomeriggio, alba, tramonto), nebbia, ombra dell'uccello, volo con ali che battono.
- **Gioco**: anelli in sequenza con freccia-guida e distanza, combo e punti, «fiato» che cala mentre voli e si ricarica con gli anelli e con le **termiche** (colonne d'aria calda), sfioro del suolo con bonus, livelli che aumentano la difficoltà, medaglie bronzo/argento/oro.
- **Flusso completo**: schermata iniziale, conto alla rovescia, pausa (Esc, pulsante, o automatica se la scheda va in secondo piano), fine corsa con riepilogo e record, 11 trofei, opzioni (sensibilità, inversione assi, suono, movimento ridotto).
- **Suoni sintetizzati** con Web Audio (vento che segue la velocità, battito d'ali, tintinnio pentatonico crescente con la combo, termica, avviso di quota, schianto) e ripresa dopo le interruzioni di iOS. Particelle e leggero scuotimento di camera, disattivabili.
- **Test** (`node --test projects/vola-pwa/test/*.test.mjs`): fisica, percorso, termiche, punteggio, trofei, salvataggio e migrazione, controlli (dito/tastiera/pose), audio, budget dei modelli e contratto PWA.
- Icone, icona maschera (maskable) e immagine di presentazione renderizzate con Blender (`blender/make_icons.py`); documento di audit in `docs/AUDIT.md`.

### Changed

- Il codice è diviso in moduli: logica pura in `js/core/` (testabile con Node), rendering, UI, audio, input e pose in file separati.
- Three.js non arriva più da una CDN: si usa la copia già presente nel repo (`games/_vendor`), quindi il gioco parte anche offline.
- Il service worker precarica tutto il gioco (codice, modelli, icone, three.js), usa la rete per prima per la pagina e la cache per i file pesanti; i file di MediaPipe si salvano alla prima volta che si usa la modalità braccia.
- Interfaccia a misura di telefono: HUD leggibile, area sicura, striscia della videocamera solo in modalità braccia, rispetto di «riduci movimento» e del contrasto alto.
- Salvataggi in `vola_save_v2`, con migrazione dei vecchi record, trofei e opzioni.

### Fixed

- Il gioco non si poteva usare senza videocamera.
- Lo zoom della pagina non è più bloccato; aggiunti canonical e registrazione del service worker.
- Il trofeo «Alta quota» non si sblocca più da solo al decollo.
- Con la posa persa i comandi non restano più «incollati»: tornano lentamente in assetto.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
