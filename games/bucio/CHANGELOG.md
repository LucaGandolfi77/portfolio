# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-22

### Added

- **Corsa all'Oro**: terza modalità (100 s, mappa Città, densità +15%, oro ogni 10 s in coppia da 750 punti con primo spawn a 6 s e durata 12 s, potenziamenti ogni 11 s, senza knockout).
- **Otto potenziamenti**: oltre a Turbo, Magnetismo, Punti dorati, Inghio, Scudo e Colpo di fortuna arrivano **Gelo** (congela i rivali vicini per 4 s, con ripiego sul più vicino) e **Tempo extra** (+8 s reali al timer, tetto 360 s). Le gemme hanno 8 modelli Blender dedicati in `public/models/kit-powers.glb` (fulmine, magnete, stella, cubo, scudo, corona, fiocco, clessidra) con fallback procedurale, anello orbitante e fascio pulsante.
- **Progressione locale** (`src/game/progression.js`): XP (`punti/10 + raggio + 25 record + sfide`), curva `100 + (L-1)·45`, profilo in `localStorage`, statistiche totali, barra XP in menu e risultati, avviso di livello.
- **Sei skin del buco** sbloccabili col livello (Classico, Oro, Nebulosa, Smeraldo, Fuoco, Singolarità) con bordo, vortice, dischi di accrescimento e bolla di scudo ricolorati.
- **Tre sfide giornaliere** deterministiche dalla data (otto tipi, progressi nel menu, XP una tantum, riepilogo nella schermata risultati).
- **Sesto livello di crescita "Singolarità"** (da 12,6 m): +50% punti, raggio di divoramento maggiore, ondata più larga.
- **Combo potenziata**: barra del tempo residuo, moltiplicatore visibile e bonus punti fino a +52%; avvisi a x9, x15, x21.
- **Sette attrazioni animate** modellate in Blender (una per tema): ruota panoramica (Portomarina), torre del vento (Polvere Rossa), campanile con orologio (Nevegal), carosello (Giardino), insegna al neon (Notte Neon), mulino a vento (Colline del Vino), radar rotante (Base Lunare). Il kit supporta parti con perno (`<oggetto>__<parte>`) esportate come nodi separati e `PropWorld` le fa ruotare con `InstancedMesh` dedicati; ogni attrazione ha la gemella procedurale in `src/world/props-show.js`.
- **Palloncini fluttuanti** (universali, assenti sulla Luna) con oscillazione e galleggiamento.
- **Meteo per tema** (`src/world/weather.js`): pulviscolo caldo, polvere del canyon, neve, petali, scintille neon, lucciole e polvere lunare in un unico `Points` con texture a disco morbido.
- **Animazioni del buco e della scena**: dischi di accrescimento contro-rotanti, alone di livello, "boccone" quando mangia, ghiaccio del Gelo, bolla reticolata dello Scudo, FOV che si allarga col Turbo, colpi di camera (`kick`), coriandoli, banner HUD, pop del punteggio, rotazione dei giochi d'acqua e delle insegne.
- **Audio**: nuovi jingle sintetici per potenziamenti, gelo, sfide e livello.
- **Minimappa**: segna i potenziamenti attivi con il colore della gemma.

### Changed

- `npm run kit` ora passa da `scripts/kit.mjs` (cross-platform: trova Blender da `$BLENDER`, PATH o installazioni standard) e `pack-kit.mjs` lancia il CLI JS di gltfpack con Node (funziona anche su Windows). Aggiunto il kit speciale `__powers` in `kit-manifest.mjs` / `build_kit.py`.
- `npm run typecheck` è stato reso funzionante (aggiunto TypeScript e sistemati i tipi JSDoc esistenti).
- Menu ridisegnato a pannelli (profilo + sfide di oggi), selettore skin, Come si gioca aggiornato.
- Scritto il kit di Blender aggiornato: 201 oggetti cotti (7 kit di tema + gemme), GLB ricompressi con meshopt.

### Fixed

- Sistema di coordinate delle parti animate: il perno si legge dal nodo con nome (non dal figlio mesh quantizzato da gltfpack), così pale, ruote e lancette ruotano attorno all'asse giusto.
- `spawnGold` accetta la durata dell'oro dalla modalità; il primo oro è configurabile (`goldFirst`).

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
