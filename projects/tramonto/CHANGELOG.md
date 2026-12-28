# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [0.3.0] - 2026-12-28

### Added

- **Cielo Blender**: `models/tramonto.glb` include ora `SkyDome` con campo stelle (`Stars`), banda della Via Lattea (`MilkyWay`) e `Moon` con crateri (`Moon_Core`, `Moon_Crater_*`), visibili in blue hour/notte.
- **Time travel nella Timeline**: slider ±12 ore con etichetta offset, pulsante **Ora** per tornare al presente; aggiorna in tempo reale sole, fase, countdown, scena 3D e righe timeline.
- **Rimozione singola ostacoli**: tap su un marker in AR per rimuoverlo (senza cancellare gli altri) e tap su un marker 3D nella bussola tramite proiezione schermo; resta il pulsante Cancella ostacoli.
- **Qualità adattiva 3D**: pixel ratio ridotto su dispositivi con pochi core, downscale automatico se il frame rate cala, rendering su richiesta con `prefers-reduced-motion`.
- Nuovi test Playwright per time travel e rimozione ostacoli; test GLB esteso a nodi/materiali del cielo.

### Changed

- GLB aggiornato (~496 KB, ~11.300 triangoli) e `blender/preview.png` rigenerata con Luna e stelle; icone PWA invariate.
- `window.__tramonto` espone `cameraActive`, `timeOffsetMin` ed `effectiveNow`; stringhe IT/EN aggiornate per time travel e rimozione ostacoli.
- Versione portata a 0.3.0 (Alpha); README e descrizione catalogo aggiornati.

### Fixed

- Luna e stelle compaiono solo nelle fasi notturne e restano dietro il diorama; niente overlay sul quadrante.
- Le gesture sulla bussola distinguono drag e tap per evitare rotazioni accidentali durante la rimozione ostacoli.

## [0.2.0] - 2026-12-28

### Added

- **Rifacimento completo Liquid Glass · Golden Hour**: onboarding con diorama 3D, HUD in vetro, card tramonto con anello di progresso, dock flottante, pannelli traslucidi con blur/saturazione, bordi speculari e fallback senza `backdrop-filter`.
- **Scena 3D Blender** (`blender/make_tramonto.py` → `models/tramonto.glb`, ~275 KB): base in ossidiana, anello montagne low-poly, bussola in ottone con tacche e lettere cardinali, sole e nuvole; render di anteprima `blender/preview.png`.
- **Renderer Three.js** (`js/scene3d.js`): sole posizionato con azimut/altitudine reali, bussola e orizzonte rotanti con l'heading, luce e materiali dinamici per le fasi giorno/golden/blue/notte, nuvole in movimento, marker ostacoli 3D e fallback SVG se WebGL/GLB non sono disponibili.
- **Icone PWA da Blender** (`blender/make_icons.py`): medaglione vetro con sole e montagne esportato in SVG, 192, 512, maskable e apple-touch; collegamento in `index.html` e manifest.
- **Tema a 4 fasi** con palette CSS dedicate, stelle, grana e transizioni; tipografia e micro-interazioni con target touch ≥44px anche su 320px.
- **AR camera**: overlay percorso solare −30/+120 min, tap per segnare ostacoli, toast, clear, fallback in vetro se la fotocamera è negata; ostacoli in `pf.tramonto.obstacles` con migrazione da `sunset_obstacles`.
- **Timeline** ridisegnata con barre di altitudine, marker azimut, eventi tramonto/golden/blue e indicazione ostacoli; **lingua** in `pf.tramonto.lang` sincronizzata con `lang`/`site_lang`.
- Test unitari Node (`test/solar.test.mjs`, `test/glb.test.mjs`, `test/pwa.test.mjs`) e spec Playwright `tools/quality/e2e/tramonto.spec.mjs` (onboarding, 3D, drag/orientamento, fasi, AR, fallback camera, timeline, lingua, offline).

### Changed

- Markup e CSS riscritti da zero (`index.html`, `styles.css`); moduli JS riorganizzati con nuovo `scene3d.js`; `render.js` aggiornato per overlay AR, timeline e fallback.
- Motore solare NOAA conservato e irrobustito: casi polari, formattazione oraria robusta, flag `polarDay`/`polarNight`.
- Service worker riscritto con blocco versionato corretto: precache di shell, JS, icone, GLB, Three.js vendor/addon; navigazione network-first con fallback offline; cleanup cache solo `tramonto--`/legacy `sunset-`; rimossi `top_buttons.js` e precache i18n non usati.
- Manifest aggiornato con descrizione, `lang`, `categories`, icone locali e colori tema; versione portata a 0.2.0 (Alpha).
- Rimosso `top_buttons.js`, riabilitato lo zoom mobile, aggiunti canonical, descrizione e singolo `<h1>`.

### Fixed

- Risolti i rilievi audit `canonical`, `zoom-blocked` e `pwa-sw` (registrazione service worker visibile in `index.html`).
- Heading bussola: i listener vengono registrati anche quando `DeviceOrientationEvent.requestPermission` esiste ma non concede il permesso (Chromium/desktop), con supporto drag manuale e tastiera.
- Fallback camera AR e cleanup dello stream quando si cambia vista.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata (bussola solare, camera AR, timeline, PWA).
