# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Diorama Blender 5.3 “Il Giardino dei Due Lumi”: GLB procedurale con Milo/Tito in vetro, cloche, foresta, lanterna e 12 `MemoryOrb`; 36 frame turntable, 4 stati, 3 dettagli, ritratti HUD, hero e OG image.
- Titolo vivo Three.js + GLTFLoader vendorizzati con fallback progressivo GLB → frame → still per GPU software, mobile, `prefers-reduced-motion` e `saveData`.
- Interfaccia Liquid Glass completa (tema notte + tema chiaro “Alba”), Project Shell, tipografia locale Inter/Cormorant, HUD, diario memorie, obiettivo, dialoghi in vetro, menu pausa/inventario/impostazioni e toast.
- Salvataggio/autosave in `localStorage` (`pf.dueLumi.save.v1`) con normalizzazione, schermata titolo **Continua / Nuovo viaggio** e ripristino di stanza, posizione, vita, noxia, inventario, memorie e flag.
- Localizzazione completa EN/IT di interfaccia, dialoghi, storia, nemici, zone e oggetti.
- Audio: mute persistente, colonne sonore per zona, SFX corretti e sblocco AudioContext.
- PWA: manifest, icone 192/512/maskable/apple, service worker versionato con cache di shell, GLB, still e turntable.
- Controlli touch in vetro sotto il canvas (D-pad + A/B/START), joystick sul canvas, tap sul dialogo, gamepad con stato pulito.
- Test Node (salvataggio, i18n, mondo, dialoghi, struttura, asset Blender/PWA) e suite Playwright desktop + mobile con verifica offline.

### Changed

- Riscrittura di `index.html`, `style.css` e dei moduli UI/main; adattati motore, input, audio, mondo, overworld, battaglie, dialoghi, storia e oggetti.
- Loop di gioco a passo fisso 60 Hz e canvas pixel responsivo con testo hi-res.
- Battaglie ribilanciate e cura parziale alla vittoria; uso oggetti singolo anche con duplicati in inventario.
- `legacy-due-lumi.html` trasformata in pagina vetro locale senza CDN Three.js né handler inline; manifest e service worker legacy riallineati.

### Fixed

- Parametri SFX passati come volume errato e gamepad che restava premuto.
- Ingresso del menu e input bloccati durante i dialoghi; scala del testo hi-res dopo il resize.
- Ricordo della memoria e deduplica degli oggetti; ripristino corretto dopo “Continua”.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
