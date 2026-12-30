# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.2.0] - 2026-12-30

### Added

- **Caveau 3D Blender**: `blender/build_models.py` (Blender 5.3.1) genera proceduralmente `models/journal.glb` con `JournalRoot`, `Desk` (base, deck, rim, tacche, orbita), `Book` (copertine, pagine, righe, dorso, segnalibro, fermaglio), `VaultRig` (lucchetto con arco, vetro, toppa, nucleo, 2 core halo, 3 anelli), `EntryGroup` (6 cristalli + 6 aloni), `Quill` (piuma a doppio strato, asta, punta), `Ink` (boccetta, liquido, tappo) e 8 scintille; 70 mesh, 26 materiali, nessuna texture esterna; render `hero.png` e `icon.png`.
- **Renderer Three.js locale** (`js/renderer3d.js`, `JournalScene`): stati setup/locked/unlocked con nucleo e anelli color ambra→menta, lucchetto che si solleva, libro che si illumina, cristalli visibili in base alle voci archiviate (anche da bloccato), orbite e pulsazioni, orbita drag/pinch/rotella/frecce/`Home`/zoom, click su lucchetto/libro/cristalli, `prefers-reduced-motion`, dispose e API debug `window.__SILENT__`.
- **Fallback 2D**: senza WebGL lo stage mostra `assets/hero.webp` e il caveau Canvas 2D `js/visual2d.js` (lucchetto, libro, cristalli, alone, scintille) pilotato dallo stesso stato.
- **Interfaccia Liquid Glass completa**: nuovo `index.html` semantico e `css/app.css` con tema chiaro/scuro dal Project Shell, aurora lavanda/viola/rosa, pannelli vetro, sheen/rifrazione progressiva, stage scuro, sprite SVG locale con icone proprie.
- **Gestione archivio completa**: lettura in modale, modifica con ri-cifratura sullo stesso record, eliminazione con conferma, ricerca case-insensitive su titolo e testo, conteggio voci, stato vuoto e nessun risultato.
- **Sessione caveau**: creazione con conferma passphrase, sblocco, blocco immediato (`Lock now` / pulsante superiore) che azzera chiave, editor, modali e DOM decifrato; validazione lunghezza (min 8) e messaggi localizzati; toggle mostra/nascondi passphrase.
- **Informativa privacy** a schermo intero al primo avvio (`sj_privacy_ok`), riapribile dalla scheda Sicurezza; scheda Sicurezza con stato caveau, specifiche crittografiche, storage locale e nota zero-server.
- **Crittografia compatibile 0.1** (`js/crypto.js`): PBKDF2-SHA256 100.000 iterazioni, sale 16 byte, AES-256-GCM 256 bit, IV 12 byte, `sj_meta_v1` e payload `JSON.stringify({title,text})`; nuova gestione errori con codici (`weak_passphrase`, `wrong_passphrase`, `corrupt_meta`) senza sovrascrivere metadati corrotti.
- **IndexedDB compatibile 0.1** (`js/store.js`): database `SilentJournal`, store `entries` (`keyPath: id`, autoIncrement), record `{ id, encrypted, saved }`.
- **Modali accessibili**: Come funziona con 4 scorciatoie, Lettura voce, Conferma eliminazione; focus trap, Escape, backdrop e ripristino focus; toast.
- **Internazionalizzazione EN/IT** completa (163 chiavi allineate) con sync `pf.lang`/`site_lang` e aggiornamento dinamico di form, archivio, date, modali e gate.
- **Asset e social**: `tools/make_icons.py` genera `assets/hero.webp`, icone PWA 192/512/maskable, apple-touch 180, OG image 1200×630 e `icon.svg` vettoriale.
- **PWA offline versionata**: `manifest.webmanifest` con icone proprie, `sw.js` con blocco versioning, `BASE` relativo, precache di 30 risorse (shell, 11 moduli JS, Three.js, GLB, WebP, icone, OG, shared), network-first e cleanup circoscritto.
- **Test**: suite Node (modello, crypto e compatibilità 0.1 con WebCrypto reale, i18n, struttura/GLB/PWA) e spec Playwright desktop + mobile con verifica gate privacy, creazione, 3D, editor, archivio, lock/unlock, dati legacy, fallback 2D e offline.

### Changed

- `index.html` riscritto da pagina minimale a shell semantica con Project Shell, stage 3D, card caveau, pannello a schede, gate privacy, importmap Three.js, moduli ES e registrazione service worker inline; risolte le tre voci in `audit-baseline.json` (canonical, pwa-sw, zoom bloccato).
- `js/crypto.js` convertito in modulo ES con classe `SilentCrypto` e singleton `Crypto`, mantenendo invariato il formato dei dati; rimossi i vecchi file globali `app.js`, `styles.css` e la cartella duplicata `public/`.
- Nuova architettura modulare: `js/config.js`, `js/i18n.js`, `js/icons.js`, `js/model.js`, `js/store.js`, `js/renderer3d.js`, `js/visual2d.js`, `js/glass.js`, `js/ui.js`, `js/main.js`.
- Editor sostituito da input + textarea con conteggio caratteri, banner modifica e scorciatoia `Ctrl/⌘ + Invio`; archivio da elenco minimale a griglia di card con ricerca e azioni.
- Icone PWA/Apple/OG ora proprie del progetto in `icons/` e `icon.svg` invece dei file condivisi `../../assets/icon-*.png`.
- `vendor/` arricchito con Three.js locale (MIT), GLTFLoader e BufferGeometryUtils.

### Fixed

- Rimossi viewport bloccato, canonical mancante, service worker non registrato e icone condivise remote.
- Il caveau non mostra più titoli o frammenti decifrati quando è bloccato: lista, editor e modali vengono svuotati e la chiave rimossa dalla memoria.
- Metadati corrotti o JSON non validi non vengono sovrascritti con un nuovo caveau; il sale mancante o invalido produce un errore gestito.
- Voci non decifrabili vengono isolate e segnalate senza impedire l’accesso alle altre.
- Accessibilità: focus trap, ripristino focus, etichette ARIA, target touch ≥ 42 px, nessun overflow orizzontale, `prefers-reduced-motion`.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
