# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- **Kernel picker Liquid Glass** all’avvio: profili `Linux 6.8` (Buildroot, consigliato), `Linux 4` (classico leggero), `KolibriOS` (desktop grafico), `FreeDOS 7.22` (retro DOS) e `Custom / Heavy` per caricare ISO/IMG/bzImage proprie (file locale o URL con CORS).
- Opzioni di avvio: RAM regolabile per profilo, rete via relay WebSocket, dispositivo di boot (CD-ROM/HDD/Floppy/bzImage), display seriale/VGA e cmdline kernel per il profilo custom.
- Loader in vetro con progresso download, verifica **SHA-256** delle immagini incluse, fasi di boot, annullamento, errore e retry.
- Runtime in vetro: barra con badge kernel/stato, cambiare kernel senza ricaricare, riavvio, toggle Terminale/VGA, pannello info con comandi/librerie/scorciatoie, dock soft-key rifatta (Ctrl a serratura, Esc, Tab, frecce, simboli, tastiera).
- **EN/IT** completi sincronizzati con la Project Shell, temi Midnight/Opal e formattazione locale delle dimensioni.
- PWA offline: manifest con icone proprie, OG 1200×630, service worker versionato con precache di shell, moduli, vendor, BIOS, wasm e immagini incluse; cache runtime per immagini custom via URL.
- Test Node (profili/hash/immagini, logica preferenze, i18n, struttura/PWA/CSS) e spec Playwright desktop/mobile.

### Changed

- Rimossi tutti i CDN: xterm.js 5.5.0, addon-fit 0.10.0, v86 0.5.441, wasm e BIOS ora vivono in `vendor/` con licenze e `NOTICE.md`.
- Riscritto `index.html` con Project Shell, sprite SVG e modulo ES (`js/app.js`, `vm.js`, `storage.js`, `profiles.js`, `i18n.js`, `glass.js`); rimossi `top_buttons.js`, CSS/JS inline e dipendenze da `copy/v86@master`.
- v86 ora riceve le immagini come `ArrayBuffer` verificati e può essere distrutto/ricreato al cambio profilo; supporto integrato per display VGA testuale/grafico (KolibriOS, FreeDOS).

### Fixed

- La pagina ora è una vera PWA offline (prima nessun manifest né service worker) e supera i controlli audit: `h1`, canonical, description, viewport senza blocco zoom.
- Gestione corretta di kernel senza seriale (prima il loader restava bloccato): rilevamento output VGA e fallback di boot.
- Nessun `innerHTML` nel rendering di profili, opzioni, loader e pannello info; focus trap su loader/modale e `aria-live` sullo stato.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
