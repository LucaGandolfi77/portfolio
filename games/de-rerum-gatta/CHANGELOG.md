# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Added

### Changed

### Fixed

## [0.3.0] - 2026-12-18 — Lost Folios d'inverno, IT/EN completo

### Added

- **Due nuovi fiori e gatti d'inverno**: *Il Glicine di Gödel* (Gatto Gödel, teoremi di incompletezza) e *Il Papavero di Turing* (Gatto Turing, macchina di Turing e problema della fermata). Il giardino passa a 20 fiori (5 per stagione), 20 gatti e 20 minigiochi; percorso Passeggiata a 26 passi.
- **Due nuovi minigiochi giocabili IT/EN**: *La Frase di Gödel* (`incompletezza`, tre domande con spiegazioni) e *Il Nastro di Turing* (`macchina`, nastro a 5 celle da 00000 a 11111 con testina, regola q0 e stato di arresto).
- **Localizzazione inglese completa**: `js/data-en.js` traduce fiori, battute, lettere, domande, capitoli, fiori del calendario, costellazioni, FAQ, nota sulle citazioni, onboarding e informazioni dei 20 minigiochi; `js/i18n.js` applica l'overlay ai dati, traduce i testi statici (`data-i18n-en*`), espone `I18n.L(it, en)` e il pulsante lingua nel menu (preferenza in `lang` del salvataggio e in `lang`/`site_lang`). Tutti i 18 minigiochi esistenti e `main.js` usano testi bilingui.
- **Contenuti editoriali**: 4 nuove domande filosofiche nel Quaderno (12 totali, costellazione dei Pensieri a 12 stelle) e 2 nuove FAQ formali su Gödel e Turing (14 totali).
- **Accessibilità**: dialoghi (`story`, `concept`, `cal-flower`) con `role="dialog"`, `aria-modal`, `aria-labelledby`, gestione focus e chiusura con Escape; target touch da 44px (bottoni indietro, `.btn.small`, `.mg-btn`, tab, siepe), base CSS per `.mg-btn`, `prefers-contrast: more` con bordi/focus rafforzati, `prefers-reduced-motion` esteso, `aria-live` su cielo e testi, `aria-label` per i controlli.
- **Test**: nuovi `test/i18n.test.mjs` e `test/data.test.mjs` aggiornati (24 test Node), più `scripts/smoke-e2e.mjs` (Chrome headless/CDP, 390×844, touch) con screenshot `screenshots/qa-menu-en.png`, `qa-garden-en.png`, `qa-godel-win.png`, `qa-turing-tape.png`, `qa-calendar-en.png`.

### Changed

- `js/3d/garden.js` e `js/3d/assets.js`: i due nuovi fiori d'inverno sono nell'aiuola e riusano i modelli 3D di Leopardi/Lorenz ed Einstein (in attesa di GLB dedicati), con guardia sui template mancanti.
- `js/save.js`: aggiunto `lang` ai default (compatibile con i salvataggi esistenti); versione 0.3.0 in `package.json`, `package-lock.json`, `manifest.webmanifest`, `sw.js` (precache di `data-en.js` e `i18n.js`), README e `www/` sincronizzato.
- Metriche e descrizioni aggiornate a 20 gatti, 20 minigiochi, 14 FAQ, 12 domande.

### Fixed

- `main.js`: `showConcept` chiude con Escape/focus ripristinato; la selezione delle costellazioni e i testi dinamici seguono la lingua; il quaderno esportato è localizzato.

## [0.2.0] - 2026-12-05

### Added

- **Il Giardino che Respira**: diorama 3D cozy per menu e giardino con albero, panchina, serra, stagno, fontana, cancello, lanterne, quattro aiuole, fiori bud/bloom, particelle stagionali, cielo giorno/notte, stelle, lucciole e modalità lettura 2D.
- **18 gatti Blender**: un rig condiviso, palette, markings e accessori unici; caricamento lazy e comparsa nel giardino alla fioritura. La Gatta Filosofa ha `stretch`, `walk`, `wave` e `reading` in più.
- **Ritratto 3D nel dialogo**: nicchia cozy con finestra, cuscino, tè e lanterna; la gatta/felino recita le battute con clip `idle`, `purr`, `blink`, `happy`, `curious`, `sleep`, `sit`, `reading`.
- **Pipeline Blender riproducibile**: `blender/common.py`, `cat_common.py`, `build_gatta.py`, `build_cats.py`, `build_garden.py`, `build_flowers.py`, `build_props.py`, `scripts/build-models.mjs`, `scripts/sync-www.mjs`.
- **Audio cozy**: pioggia, vento, uccellini, tè, carta, carillon, fioritura e miagolii per gatto, tutto in WebAudio.
- **Test**: `data.test.mjs`, `text.test.mjs`, `models.test.mjs`; verifica GLB con budget e clip; bridge 3D e fallback.

### Changed

- **Revisione editoriale completa**: 18 storie in battute con voce e umore per ogni gatto; sei lettere e finale riscritti; P.S. chiarito (le lettere sono di Lui, la Gatta le ha custodite); aggiunta la “Nota sulle citazioni”.
- **Citazioni corrette**: sostituiti il verso apocrifo di Dickinson e l'aforisma di Einstein; Novalis, Keplero, Lorenz, Galileo e Leibniz/Linneo ora dichiarati come verificati, attribuiti o parafrasi.
- **Nomi**: “L'Iris di Maxwell”, “Il Fiore del Solstizio d'Estate/Inverno”; README, STORE_LISTING e DEPLOYMENT allineati a 18 fiori, 18 gatti, 7 costellazioni e 18 minigiochi.
- **Menu ridisegnato** in sezioni (primarie, “Il libro del giardino”, utility) per stare comodamente su mobile; card con blur sul diorama.
- **Service worker**: cache dei core 3D, fallback solo per navigazione, versione 0.2.0; `www/` sincronizzato per Capacitor.

### Fixed

- Formula dei tips di Fibonacci nel minigioco dei petali.
- Guardia `walkEntry()` per fiori mancanti.
- Ritorno alla FAQ dal minigioco (non perde più la partita).
- Toggle notte duplicato e `theme-color` aggiornato.
- Damping eccessivo del pendolo.
- Blocco della scatola di Schrödinger dopo la sconfitta.
- Viewport accessibile (`user-scalable` rimosso).
- Doppio caricamento `cats/cats/<id>.glb` nel ritratto 3D.
- Catalogo e README che dichiaravano 8 minigiochi / 12 gatti.

## [0.1.0] - 2026-12-03

### Added

- Prima versione pubblica documentata.
