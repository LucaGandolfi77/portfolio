# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.1.0] - 2026-12-29

### Added

- Nuovo progetto **Casa Meridiana — Gabinetto degli orologi**: rifacimento completo da zero con identità originale, senza marchi o nomi di modelli reali.
- **11 orologi modellati in Blender 5.3** (`blender/build_collection.py` → `models3d/*.glb`) e 11 render 3/4 trasparenti (`renders/cards/*.png`): Abisso 300, Pista 62, Meridiano 24, Selene, Annuario, Regolatore 60, Rotta 9, Quarzo 84, Esploratore 43, Solare e il segreto Notturno 00.
- **Visualizzatore 3D live** con Three.js e GLTFLoader locali: lancette in tempo reale, lunetta girevole, pulsanti e corona cliccabili, bilanciere e tourbillon animati, dorso apribile, vista esplosa, Lume e zoom/rotazione touch.
- Finestre dinamiche su canvas: data, fase lunare reale, quattro contatori del calendario perpetuo, cielo sidereo e display LCD a 7 segmenti.
- Complicazioni interattive per ogni pezzo: subacqueo, cronografo con tachimetro e flyback, GMT con 12 città, fase lunare e luna blu, calendario perpetuo gregoriano (2100 non bisestile), scheletrato con carica e vetrina, regolo circolare, digitale con sveglia/crono/timer, bussola solare e hacking, solare con carica e risparmio.
- **Easter egg**: sistema di chord multi-pulsante sul Quarzo 84 (Onda arcobaleno, Pioggia di pixel, Glitch countdown, Wormhole) che sblocca **Notturno 00**; flyback show sul Pista 62; vetrina accelerata toccando tre volte il bilanciere; luna blu su Selene; avviso gregoriano sul 2100.
- **Time Machine** condivisa con badge `SIM`, audio sintetico WebAudio, preferiti, stato persistente in `pf.casaMeridiana.v1`.
- Project Shell condivisa, tema chiaro/scuro, IT/EN, font Cormorant Garamond e Inter locali, target touch 44 px.
- **PWA offline** con service worker versionato che precarica tutti i GLB, le card, i font e i vendor; nuove icone e immagine Open Graph.
- Test Node per logica orologiera, chord, contratto Blender/PWA e scansione anti-marchio; test Playwright desktop + mobile.

### Changed

- Il precedente progetto dell’orologio è stato ritirato: il vecchio URL reindirizza a `projects/casa-meridiana/`, il catalogo non contiene più riferimenti al vecchio marchio e l’id storico resta solo come alias tecnico.

### Fixed

- Nessuna correzione specifica.
