# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.3.0] - 2026-12-30

### Added

- **Cinema Prism Mk II** (Blender 5.3, `blender/build_cinema_prism.py`): fascio di proiezione volumetrico, 6 razze della bobina, 3 card di pellicola, 3 biglietti, 16 moti di polvere, nuovi materiali (`BeamCyan`, `TicketIce`, `DustMote`); render di `hero.webp` 1600×1000, `og.webp` 1200×630, 5 still di stato (`idle`, `searching`, `playing`, `paused`, `error`), 3 dettagli (`reel`, `lens`, `marquee`) e 36 frame turntable; opzioni `--quick`, `--only`, `--frames`, `--icons-only`, `--og-only`.
- **Stage dal vivo Three.js**: `js/stage.js` + `js/viewer3d.js` caricano il GLB con Three.js/GLTFLoader vendorizzati localmente (`vendor/`), animano bobina, marquee, fascio, play, card, biglietti e polvere, gestiscono orbita drag/frecce e palette per stato; fallback automatico a turntable/still su mobile, SwiftShader, `prefers-reduced-motion` o `saveData`.
- **Player v0.3**: fino a 4 sorgenti selezionate e ordinate per film (`selectVideos`), selettore sorgente, fallback automatico sulla sorgente successiva mantenendo la posizione, prompt di ripresa con “Riprendi”/“Ricomincia”, modalità teatro (`body.is-theater`), PiP e fullscreen sincronizzati, Media Session con `seekto` e `setPositionState`, autoplay persistente.
- **Libreria e scoperta**: rail “Continua a guardare”, ricerche recenti (max 6) con pulizia, barre di avanzamento nella cronologia, deep link `?url=` per URL diretti/YouTube, navigazione tab con frecce/Home/End, focus restituito dopo i dialoghi.
- **Design system**: font locali Inter + Cormorant Garamond, sprite di icone SVG al posto delle emoji, nuovi componenti (recenti, resume chip, source picker, continue rail), stili theater, tema chiaro e responsive.
- **Storage v3** (`pf.streaming.save.v3`) con migrazione da v2/v1, sorgenti multiple, recenti e autoplay.
- Test unitari, E2E desktop/mobile aggiornati e nuovi test per fallback sorgenti, recenti, teatro, autoplay, tab da tastiera e deep link URL.

### Changed

- Hero, player e stati vuoti usano i nuovi render Mk II; le icone PWA e Open Graph sono rigenerate da `icon-source.png`.
- Service worker e manifest aggiornati alla v0.3.0 con precache di moduli, `vendor/`, font locali, GLB, 5 still, 3 dettagli, 36 frame e 11 icone categoria.
- README e catalogo aggiornati alla versione 0.3.0.

### Fixed

- Coerenza tra file scelto e ordine delle sorgenti restituite da `getVideo`.
- Posizione di trascinamento del viewer 3D allineata all’asse Y-up di glTF; cleanup di pointer capture e hi-res render.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-29

### Added

- Modello 3D Blender 5.3 **Cinema Prism** in vetro liquido (`models3d/cinema-prism.glb`) con schermo play, bobina, lente, luci marquee e card di pellicola; pipeline headless `blender/build_cinema_prism.py`.
- Render Blender in `assets/cinema/`: hero, immagine Open Graph 1200×630, 4 still di stato, 24 frame per il turntable interattivo e 11 icone vetro per le collezioni; icone PWA any/maskable/apple e favicon rigenerate con `tools/make_icons.py`.
- Turntable vanilla senza WebGL obbligatorio: drag mouse/touch, frecce tastiera, rotazione automatica con pausa fuori schermo e rispetto di `prefers-reduced-motion`.
- Rifacimento completo dell'interfaccia in Liquid Glass: hero con Cinema Prism, command bar, chips collezioni illustrate, filtri, player theater con transport custom, tab libreria (Risultati/Coda/Preferiti/Cronologia/URL), bottom tab bar mobile, empty state illustrati, dialoghi accessibili e toast.
- Player custom: play/pause, seek, durata, volume, muta, velocità 0.75×–2×, PiP, fullscreen, precedente/successivo, condivisione, Media Session, ripresa dalla posizione salvata su pausa/chiusura/tab nascosta e gestione errori con retry.
- Deep link `?q=&cat=&id=` sincronizzati con l'URL, condivisione/copia link e supporto YouTube privacy-enhanced (`youtube-nocookie.com`) e URL diretti.
- Strumento `tools/check-links.mjs` per verificare link interni e endpoint live di Internet Archive/YouTube.
- Test unitari (`logic-test.mjs`, `structure.test.mjs`, `persistence.test.mjs`) e suite E2E Playwright desktop + mobile con mock API e fixture video.

### Changed

- Storage portato a `pf.streaming.save.v2` con migrazione automatica da `pf.streaming.save.v1`, sanitizzazione dei dati e cache ricerche con TTL, limite voci/byte e fallback in memoria in caso di quota piena.
- Tema e lingua ora sono gestiti dal Project Shell condiviso (rimossi i controlli duplicati); l'app sincronizza `project:langchange` e `data-theme`.
- Service worker aggiornato con precache di shell, moduli, GLB, still, 24 frame, 11 icone categoria e icone PWA; risposte cross-origin (API/media) solo rete.

### Fixed

- Filtro anno corretto per intervalli aperti (`year:[1930 TO *]`, `year:[* TO 1960]`) e query collezioni senza clausole duplicate.
- Registrazione del service worker rilevata dall'audit `pwa-sw`; rimossi handler inline dalle thumbnail e aggiunti alt/aria/tipi espliciti sui bottoni.
- Ricerca offline con ultimo risultato in cache, stato offline visibile, errore con retry e ripristino automatico al ritorno online.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
