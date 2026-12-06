# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-06

### Added

- **Nuova UI liquid glass**: aurora animata, card traslucide, tipografia display, layout responsive e fallback per `prefers-reduced-motion`.
- **Showcase 3D**: modello GPU core modellato in Blender (`assets/gpu-core.glb`, 15.4k triangoli, materiali PBR, clearcoat e transmission), ambiente PBR procedurale, ombre, particelle, drag-to-rotate e contatore FPS live con sparkline.
- **Benchmark GPU reale**: tre prove (fill rate ALU, banda texture a 8 tap, 360k triangoli) sincronizzate con `readPixels`, più il tempo di compilazione di uno shader da 420 istruzioni. Preset Rapido / Standard / Profondo.
- **Indice composito e tier**: Software, Entry, Balanced, Fast, High-end, Extreme, con barre di breakdown e rail di confronto.
- **Cronologia locale** degli ultimi 24 benchmark, record personale e grafico delle esecuzioni.
- **Scheda tecnica completa**: backend e driver (masked/unmasked), limiti hardware, feature check, dispositivo, display, refresh stimato e adapter WebGPU con feature e limiti.
- **Esploratore estensioni WebGL** con ricerca live e copia dell'elenco.
- **Stress mode** nello showcase: aumenta risoluzione e particelle per osservare il calo di FPS.
- **Report esportabile** in JSON, copia del riepilogo, download e Web Share API.
- **Fallback** procedurale se il GLB non è disponibile e fallback grafico se WebGL non è disponibile.
- Script Blender riproducibile: `tools/blender/webgl_diagnostics_assets.py`.

### Changed

- Titolo, manifest, service worker e metadata aggiornati a **GPU Lab — WebGL Diagnostics & Benchmark**.
- Il service worker ora precarica moduli JS, GLB, Three.js e add-on; cache scoped e fallback offline per la navigazione.
- La pagina è ora un modulo ES con Three.js condiviso da `games/_vendor` (niente CDN runtime).
- Versione minima del progetto portata a `0.2.0`.

### Removed

- Rimosso il link **← Torna al Tamagotchi**: la pagina è ora autonoma e ha un link neutro a tutti i giochi.
- Rimossa la dipendenza da `cdnjs.cloudflare.com` per Three.js.
- Rimossi i riferimenti "Tamagotchi" da titolo, manifest e pagine legacy.

### Fixed

- Il vecchio test del cubo non gestiva il contesto perso, il ridimensionamento o il DPR.
- Il benchmark evita il vsync e misura il lavoro GPU effettivo con sincronizzazione esplicita.
- I contesti WebGL temporanei vengono rilasciati dopo la lettura delle capacità.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
