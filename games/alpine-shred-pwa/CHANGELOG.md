# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

### Changed

- **Rider**: nuovo modello con skinning, tuta, casco, maschera e zaino cotti da high-poly. I piedi restano negli attacchi e le mani raggiungono davvero la tavola nei grab. Il `rider.glb` precedente veniva scaricato ma mai mostrato.
- **Snowpark**: kicker, tabletop, rail, funbox, arco e porte hanno bordi smussati e materiali PBR condivisi, e ora seguono il pendio e la traiettoria usata dalla fisica.
- **Ambiente**: montagne erose, pini innevati a due livelli di dettaglio, massi con neve, paletti a bordo pista.
- **Neve**: battitura a coste, rilievo del vento, cristalli che riflettono il sole, solchi lasciati da tavola e sci.
- **Luce**: illuminazione ambiente ricavata dal cielo di ogni preset, ombre in tempo reale, nuvole; SSAO, antialiasing e bloom regolati dal livello grafico. Palette di Noon, Sunset e Night Park mantenute.
- `npm run assets:blender` trova Blender anche fuori dal `PATH` e accetta i singoli gruppi.

### Fixed

- Le montagne sullo sfondo non sfarfallano più: le cime lontane non si contendono i pixel con quelle davanti.

### Removed

- Atlante `alpine_atlas_*.png`, sostituito dalle nuove mappe WebP.

## [2.0.0] - 2026-12-19

### Added

- **Card risultato condivisibili in PNG (1080×1350)**: nuovo modulo `src/shareCard.ts` con poster Alpenglow disegnato su canvas 2D (paesaggio alpino, rider, punteggio, combo, velocità, distanza, medaglia o streak Daily, kit sbloccati) e condivisione via `navigator.share` con fallback al download (`alpine-shred-slopestyle-<score>.png`, `alpine-shred-daily-<data>.png`). Pulsante **SHARE** nel riepilogo risultati (nascosto in pausa), stato "SAVED!/SALVATA!" annunciato via live region, card e testi localizzati IT/EN.
- **Pausa automatica** quando la scheda va in background (`visibilitychange`), per non perdere la run.
- **Screenshot PWA reali** (`public/screenshots/daily-descent.png`, `public/screenshots/mountain-map.png`, 1280×720) dichiarati nel manifest e precacheati.
- **Service worker**: `navigateFallback: 'index.html'` per aprire offline anche le scorciatoie `?mode=slopestyle|daily|endless`; `cacheId` aggiornato a `alpine-shred-pwa-2.0.0`.
- Test unitari `test/shareCard.test.ts` (nome file, titoli, kicker e testi condivisi EN/IT) e nuovo test e2e su export PNG (header PNG, dimensioni 1080×1350, download, stato pulsante, focus).

### Changed

- **Accessibilità**: focus iniziale su **DROP IN** nel menu, su **RESUME** in pausa e su **RIDE AGAIN** a fine run; gruppi segmentati con `role="group"`/`aria-labelledby` e `aria-pressed` aggiornato; chip kit con `aria-pressed` e kit bloccati `disabled`; pulsante di condivisione con `aria-label` dedicato.
- Layout risultati con 4 azioni su una riga (Share, Map, Retry, Menu) e card risultati allargata a 500px; chip versione `v2.0.0`.
- Promozione a release **stable** 2.0.0 nel catalogo e nel versioning.

## [1.2.0] - 2026-12-19

### Added

- **Discesa del Giorno (Daily)**: modalità da 1.500 m con seed deterministico giornaliero (layout di kicker, rail, porte e decorazioni diverso ogni giorno), tema luci a rotazione quotidiana (Tramonto Alpenglow, Mezzogiorno, Parco Notturno), record giornaliero, combo del giorno e serie di giorni consecutivi. Si registra solo al traguardo; pausa/uscita non contano.
- **Carta della Montagna**: dialog con mappa SVG generata dal terreno deterministico — fasce delle zone, linee curate, kicker, rail, porte slalom, pini interni, partenza/arrivo e marker del rider quando aperta da pausa o risultati. Accessibile da menu e pausa, con focus trap, Esc e ritorno del focus.
- **Linee curate**: generazione per zona con firma precisa — Snow Park con coppia kicker/tabletop/quarterpipe + rail allineato alla traiettoria, Slalom Curves con tripli cancelli, Pine Glades con corridoio nel bosco, Cliff Drops con salto garantito. L'HUD mostra il nome della linea corrente (`#hud-line`).
- **Internazionalizzazione IT/EN completa**: dizionario tipizzato (`src/i18n.ts`), rilevamento lingua dal browser, interruttore EN | IT nel menu persistito nel salvataggio; tradotti HUD, menu, tutorial, risultati, mappa, popup e messaggi di gioco.
- **PWA e accessibilità**: scorciatoie manifest (Slopestyle, Daily, Endless via `?mode=...`), `role="dialog"`/`aria-modal` su menu, risultati e mappa, regione `aria-live` per pausa/risultati, rispetto di `prefers-reduced-motion` anche per camera shake e rollio, `aria-pressed` sul selettore lingua.
- **Test**: 37 test unitari (nuovi `daily.test.ts`, `i18n.test.ts`, copertura storage/terreno/fisica per daily, seed e linee curate) e 6 test e2e Playwright (daily, mappa, scorciatoie PWA, lingua IT/EN con persistenza).

### Changed

- Statistiche del menu a quattro colonne (Miglior run, Miglior combo, Miglior medaglia, Daily di oggi con streak), selettore modalità a tre pulsanti e pulsante **Carta della Montagna**.
- Risultati Daily dedicati (nuovo record / discesa completata, badge, tema e serie) mantenendo medaglie e record Slopestyle separati; le skin si sbloccano anche col punteggio Daily.
- Salvataggi migrati con nuovi campi (`language`, `dailyDate`, `dailyBestScore`, `dailyBestCombo`, `dailyStreak`) normalizzati in lettura; il reset progressi azzera anche i record Daily ma conserva lingua e preferenze.
- Layout compatto 844×390 esteso a mappa, risultati a quattro pulsanti e etichette italiane più lunghe.

## [1.1.0] - 2026-12-19

### Added

- Direzione artistica **Alpenglow Edition**: cupola di cielo con gradiente e sole/luna, stelle, aurora, tre strati di montagne low-poly, neve che cade e nuovi preset di luce (Noon, Sunset, Night Park) con esposizione dedicata.
- Linee colorate sui bordi pista (arancio/ambra/ciano), bandierine arancio su kicker e rail, pendii aperti che lasciano visibile lo skyline e shader neve con luccichii a puntini.
- Tutorial interattivo in tre passi al primo avvio, riaperto da **HOW TO PLAY**, con focus trap e ritorno del focus.
- Colonna sonora procedurale a strati (pad, arpeggio, basso) che reagisce a velocità e boost.
- Pulsante **RESET PROGRESS** con doppia conferma, icona PNG 192/512/maskable, manifest `standalone` e shortcut di versione nell'hub.
- Test unitari `test/*.test.ts` (19 test: storage, trick engine, terreno e fisica) e test e2e Playwright `tools/quality/e2e/alpine-shred.spec.mjs`.
- Scheda in `assets/js/catalog-data.js`, blocco `versioning` in `package.json`, voce in `data/catalog.json`, README e `package-lock.json`.

### Changed

- Menu compatto in landscape (844×390): **DROP IN** e **HOW TO PLAY** sempre visibili senza scorrere; HUD, touch control e modali ristilizzati nella palette calda alpina.
- Pausa e uscita registrano solo run valide: medaglie solo a slopestyle concluso, record endless quando si mette in pausa o si lascia la run, run slopestyle abbandonate ignorate.
- Salvataggi sanitizzati in lettura (`loadSaveData`) e render sospeso durante pausa/risultati; pool riutilizzabile per gli ostacoli del park.
- Camera chase con FOV dinamico e look-ahead, contatto neve più leggibile e audio aggiornato.

### Fixed

- Corretto il winding delle facce del terreno: la neve veniva scartata dal back-face culling e si vedevano solo alberi e ostacoli sospesi.
- Eliminato il warning Three.js `toNonIndexed(): BufferGeometry is already non-indexed`.
- Corretti i luccichii della neve che apparivano come tasselli bianchi piatti.

## [1.0.0] - 2026-12-11

### Added

- Prima versione: discesa 3D Three.js con carving, kicker/tabletop/quarterpipe, rail a spline, spin/flip, grab, boost e combo; modalità Slopestyle e Endless, quattro kit sbloccabili, tre preset di luce e tre livelli grafici.
- Asset pack Blender (9 GLB Draco + atlante PBR), PWA offline, audio WebAudio procedurale e controlli dual-thumb + tastiera.
