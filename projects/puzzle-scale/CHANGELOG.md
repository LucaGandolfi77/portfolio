# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Diorama Blender 5.3 “La Scala di Prisma”: GLB procedurale con gradoni di vetro, 9 piastrelle e inserti luminosi, `PathThread`, prisma faro, 5 prismi modalità, arco, schegge e particelle; 36 frame turntable, 4 stati, 3 dettagli, hero e OG image.
- Titolo vivo Three.js + GLTFLoader locali con fallback progressivo GLB → frame → still per GPU software, mobile, `prefers-reduced-motion` e `saveData`.
- Interfaccia Liquid Glass completa (tema notte + tema chiaro “Opale”), Project Shell, font locali Inter/Cormorant, HUD in vetro, selettore modalità/difficoltà con icone SVG, griglia livelli 1–200 paginata, statistiche, XP/ranghi e traguardi.
- Motore esteso: velocità come run continua da 60 s con auto-avanzamento, zen senza perdita vite, preview legata a `DIFFICULTY.preview`, modalità giornaliera con livello e seed del giorno.
- Salvataggi `pf.puzzle-scale.save.v2` con normalizzazione, migrazione automatica da v1, record per modalità, XP, daily, streak e impostazioni volume/effetti/contrasto.
- Audio procedurale in vetro con ambienti per modalità, volume e mute persistenti; FX riducibili; alto contrasto.
- Accessibilità: griglia giocabile da tastiera con cursore visibile, live region, focus trap nei modal, scorciatoie Ctrl+Z/H/Esc.
- PWA rinnovata: manifest, icone 192/512/maskable/apple, service worker versionato con cache di shell, GLB, still e turntable.
- Test Node su generatore, engine, salvataggi, storage, i18n e struttura; suite Playwright desktop + mobile; script icone/OG.

### Changed

- Riscrittura di `index.html`, `css/app.css` e dei moduli UI/main; riscritti `render.js`, `audio.js`, `fx.js`, `storage.js`, `i18n.js`; aggiunti `save.js`, `stage.js`, `viewer3d.js`.
- Generatore zigzag reso una permutazione valida senza celle duplicate; controlli su tutti i livelli e modalità.
- Progressione livelli estesa a tutte le 200 pagine selezionabili; statistiche e traguardi realmente visualizzati.
- `legacy` non presente: rimossa la vecchia suite `logic-test.mjs` in favore di `node --test`.

### Fixed

- Traduzione mancante `cancel` nel modal di reset e allineamento completo EN/IT.
- Preview che ignorava i valori di difficoltà e poteva rallentare su frame rate bassi.
- Celle duplicate possibili in zigzag e pattern non validati su seed personalizzati.
- `detect()` ora legge `pf.lang` della Project Shell.
- Pulsante audio, reset progressi e sincronizzazione impostazioni corretti.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
