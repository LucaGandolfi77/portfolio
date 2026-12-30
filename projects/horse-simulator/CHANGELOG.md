# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.3.0] - 2026-12-29

### Added

- Rifacimento completo **Liquid Glass Meeting**: hero/onboarding con h1, turntable Blender interattivo a 24 frame e riepilogo carriera; HUD in vetro sintetico, top bar con meeting/meteo/terreno/tesoreria, enclosure a tab, action dock, dialoghi `<dialog>` accessibili per guida, conferma nuova riunione e verdetto, toast e scorciatoie tastiera.
- Pipeline Blender 5.3 rinnovata (`blender/build_royal_horse.py`): GLB articolato con materiali migliorati, scena “Derby Glass Core” con plinto in vetro, ferro di cavallo e corona; render Cycles CPU di `hero.webp`, `og.webp` 1200×630, 4 still di stato, 24 frame turntable, 4 ritratti WebP 512×512, 4 token scommessa e `icon-source.png`; modalità `--quick` e `--glb-only`.
- Nuovi asset in `assets/derby/` (hero, OG, still, turntable, token scommesse e meteo) e ritratti WebP in `img/horses/`; `tools/make_icons.py` genera icone PWA 192/512/maskable/apple, `og-image.png`, `og.webp`, `icon.svg` e le 4 icone meteo.
- Three.js r170 e addon locali in `vendor/three/` (`GLTFLoader`, `BufferGeometryUtils`, `OrbitControls`, `EffectComposer`, `RenderPass`, `UnrealBloomPass`, `OutputPass`, shader): fotofinish 3D con bloom leggero, transizioni camera fluide, orbita libera, pausa/scrub, DPR adattivo, pausa rendering a tab nascosta e dispose delle risorse.
- Pista 2D ridisegnata con prato a bande, corsie, tribune, bunting tartan, meteo, polvere, silks e mantelli dei cavalli; selettore cavallo evidenziato e overlay timer/giro.
- Storage `pf.derby.save.v2` con migrazione automatica da `royalderby_v1`, sanitizzazione, gestione quota e helper `hasProgress`; `royalderby.lang` resta compatibile.
- Nuovo `tools/check-links.mjs`; test unitari `storage.test.mjs`, `assets.test.mjs` aggiornati e suite E2E Playwright desktop + mobile riscritta.

### Changed

- Identità visiva da Tartan & Turf a **Liquid Glass Meeting**: palette smeraldo/navy/ottone/burgundy, vetro sintetico sopra i canvas e blur/rifrazione su hero e dialoghi, temi “Evening Meeting” e “Racecard”.
- Verdetto trasformato in dialogo vetro con ritratto Blender, sigillo e azioni Replay 3D / Export PNG / Nuova corsa; export PNG 1200×760 ridisegnato con hero, medaglione del vincitore, righe delle puntate e cornice tartan.
- Fotofinish 3D più leggibile: rimosso il palo d'arrivo lato camera, camera Tribuna più cinematografica con tramonto visibile, siepi e torri faro con luci calde.
- Project Shell, tema e lingua sincronizzati; etichette i18n ampliate e chiave duplicata `bet.place` corretta in `bet.place` + `bet.back`.
- Service worker 0.3.0 con precache completo di moduli, vendor, GLB, asset Blender, font e shell; manifest e meta Open Graph aggiornati.
- Catalogo portfolio e documentazione allineati a “The Royal Derby — Liquid Glass Meeting” 0.3.0.

### Fixed

- Il wallet non scala più due volte la puntata perdente: al verdetto viene accreditato il payout completo (la puntata era già stata detratta al piazzamento).
- La lingua italiana non mostra più “Punta” al posto di “Piazzato” (chiave duplicata risolta).
- Il menu mobile non taglia più i nomi di meeting e tesoreria; il sigillo del verdetto non copre i pulsanti su schermi stretti.
- `simulateRace` conserva la riunione e le puntate correnti quando la fase è idle, così i test e i replay mantengono le scommesse piazzate.

## [0.2.0] - 2026-12-29

### Added

- Restyle completo **Tartan & Turf**: tartan tessuto su testata, tab, banner, certificato e fotofinish; palette racing green/navy/burgundy/ottone/tweed; tema chiaro “Racecard”.
- Cavalli e fantini modellati in **Blender** (`blender/build_royal_horse.py` → `models/royal-horse.glb`) con gerarchia articolata, materiali nominati e animazione del galoppo nel replay.
- 4 ritratti Blender (baio, castano, morello, grigio) usati nel Paddock e nel certificato del vincitore; tag del mantello e nuovo layout delle schede.
- Scena 3D del fotofinish rinnovata: tribuna con palco reale e folla, siepi, aiuole, prato falciato, bunting tartan, striscione d'arrivo, coriandoli e nuova camera “Bordo pista”.
- Fallback procedurale se il GLB non è disponibile.
- Nuove icone PWA locali (192/512/maskable/apple-touch) con cresta tartan di cavallo a ferro di cavallo e corona.
- Test Node sugli asset (GLB, ritratti, service worker, i18n, niente CDN) e test Playwright desktop/mobile.

### Changed

- Adottata la **Project Shell** condivisa del portfolio: rimossi `top_buttons.js` e il toggle lingua interno; tema e lingua passano dal menu del portfolio.
- Font Cormorant Garamond, Three.js e GLTFLoader ora sono **locali** (niente Google Fonts né unpkg); il fotofinish 3D funziona offline.
- Pista 2D rifinita con bunting e tribune tartan, linea d'arrivo bordata e nomi dei cavalli nascosti prima della partenza.
- Export PNG del verdetto ridisegnato con cornice tartan e carta avorio; viewport con zoom consentito e target touch da 44 px.
- Service worker aggiornato con GLB, ritratti, font e vendor; versione `0.2.0`.

### Fixed

- I nomi dei cavalli non si sovrappongono più sulla linea di partenza prima della corsa.
- Il pannello del fotofinish e il certificato restano leggibili su mobile e in tema chiaro.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
