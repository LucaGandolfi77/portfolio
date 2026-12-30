# Privacy Audit 3D — Local Data Transparency

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-30

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Laboratorio di trasparenza **local-first**: ispeziona ciò che JavaScript può leggere in questa scheda (cookie, chiavi `localStorage`, database e record IndexedDB, permessi, stato PWA), lo trasforma in una **scansione 3D viva** costruita con **Blender 5.3.1** e renderizzata con **Three.js locale**, e offre pulizia granulare con conferma digitata, export JSON/TXT oscurato e registro attività. Interfaccia **Liquid Glass** completa con Project Shell, tema chiaro/scuro, **EN/IT** e **PWA offline**. Nessun dato lascia il dispositivo.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/privacy-audit/
```

1. All’avvio l’**osservatorio di vetro** scansiona subito l’origine: il punteggio parte da 100 e scende di 3 punti per ogni elemento leggibile (cookie, chiave `localStorage`, record IndexedDB).
2. I **quattro token orbitali** (Cookie, localStorage, IndexedDB, Permessi) si accendono in base a ciò che trovano: spenti quando puliti, colorati quando presenti, con alone rosso per esposizioni elevate.
3. Clicca un token direttamente nel 3D (o una delle card di riepilogo) per aprire ed evidenziare la sezione di dettaglio corrispondente; trascina per orbitare, usa rotella/pinch, frecce, `+`/`-`, `Home` per resettare la vista.
4. Nella scheda **Controlli** cancella cookie, `localStorage` o IndexedDB scegliendo tra **Solo dati app** (`pa:*`, `pa_*`, `PrivacyAuditDB`) e **Tutti i dati del sito** (con avviso e conferma digitata `DELETE ALL`).
5. Nella scheda **Esporta** scarica un report JSON o TXT: i valori sono oscurati di default, con opzione per includerli.
6. La scheda **Attività** mostra pulizie, export e aperture della guida notifiche; il registro (`pa:log`) resta locale.

## Cosa viene ispezionato

- **Cookie leggibili** (`document.cookie`) con origine `App` (`pa_*`), `Altra app` o `Sconosciuto`; i cookie `HttpOnly` sono invisibili a JavaScript e non vengono contati né cancellati.
- **localStorage**: chiavi con dimensione in byte e scope (`App` per `pa:*`, `Altra app` per prefissi noti come `pf.`, `site_lang`, `spotify`, `oes:`, `ol:`, `index_scroll`).
- **IndexedDB**: database con versione, store e conteggio record tramite `indexedDB.databases()`; `PrivacyAuditDB` è lo store dell’app.
- **Permessi**: stato di notifiche e geolocalizzazione normalizzato (`granted`, `denied`, `default`, `unsupported`).
- **PWA**: contesto sicuro, service worker registrato/controller e modalità standalone.

## Osservatorio 3D con Blender

- `blender/build_models.py` (Blender 5.3.1) costruisce proceduralmente `models/privacy.glb`:
  - `PrivacyRoot` con `Lab` (base, deck, underside, rim, `OrbitTrack`, 8 tacche `Lab_Tick_0..7`);
  - `Vault` (dome in vetro `PrivacyDome`, `DomeRim`, `DomeRim_Glow`, `VaultGem`, 2 core halo, 3 anelli di scansione `ScanRing_0..2`);
  - quattro gruppi orbitali: `TokenGroup_Cookies` (3 dischi + 5 chip + alone), `TokenGroup_Storage` (3 drawer + 3 slot + alone), `TokenGroup_Database` (3 cilindri + 3 linee + alone), `TokenGroup_Permission` (anello chiave, asta, 2 denti, alone).
  - 50 mesh, 14 materiali (vetro, gemma, anelli emissivi, metallo, token colorati), nessuna texture esterna, GLB ~270 KB.
- Render `blender/renders/hero.png` e `icon.png`; `tools/make_icons.py` genera `assets/hero.webp`, icone PWA 192/512/maskable, apple-touch 180, OG image 1200×630 e `icon.svg` vettoriale.
- `js/renderer3d.js` (`AuditScene`) carica il GLB con Three.js locale (`vendor/`):
  - orbita i quattro token con velocità legata al loro tono, pulsa la gemma centrale con il punteggio, accende gli anelli di scansione a ogni riscansione e colora il dominio in base a tono e tema;
  - orbita drag/pinch/rotella/frecce/`Home`/`+`/`-`, zoom e reset, raycast sui token con priorità ai token rispetto agli anelli, resize, dispose e `prefers-reduced-motion`;
  - API di debug `window.__PRIVACY__` (stato, snapshot, log, `sceneDebug`, `tokenScreenPoint`, `tick`, `setManual`, azioni) usata dai test.
- **Fallback 2D**: senza WebGL lo stage mostra `assets/hero.webp` con lo scanner Canvas 2D `js/visual2d.js` (anelli di scansione, token orbitali colorati, alone pulsante) pilotato dallo stesso snapshot; dettagli, controlli, export e registro restano completi.

## Interfaccia Liquid Glass

- **Project Shell** con titolo, navigazione, preferiti, condivisione, lingua EN/IT (`data-languages="en,it"`) e tema chiaro/scuro sincronizzati.
- Palette “glass observatory”: indaco/ciano/viola, aurora soffice, pannelli vetro con bordo prismatico, sheen al puntatore e rifrazione SVG progressiva su Chromium desktop; stage scuro con luce radiale.
- Iconografia SVG locale (sprite in `index.html`: logo, cookie, storage, database, permessi, download, zoom, reset, tutorial…), nessuna emoji di controllo.
- **Stage 3D** con badge “Blender 3D · live privacy scan”, zoom/reset, hint e orario ultima scansione.
- **Card punteggio** con anello di progresso, etichetta di tono, 4 card statistiche cliccabili e pill di stato (contesto sicuro, service worker, standalone).
- **Pannello a schede**: Dettagli (sezioni per cookie, localStorage, IndexedDB, permessi, PWA), Controlli (6 pulsanti di pulizia con scope + guida notifiche), Esporta (JSON/TXT, valori grezzi), Attività (registro).
- **Modali accessibili** (Come funziona con scorciatoie, Conferma azione con frase digitata, Guida notifiche) con focus trap, Escape, click backdrop e ripristino focus; toast.
- Scorciatoie: `R` riscansiona, `1–4` cambiano scheda; frecce/`Home`/`+`/`-` sul canvas.
- Responsive 320→desktop, schede 2×2 su mobile, target touch ≥ 42 px, nessun overflow, `prefers-reduced-motion`.

## Export e privacy

- `js/exporter.js` genera un report locale con riepilogo (inclusi `privacyScore`, `privacyTone`, `readableSurface`), cookie, `localStorage`, IndexedDB, permessi, stato PWA e note.
- I valori sono oscurati di default (`••••`); l’opzione “Includi valori grezzi” li mostra solo su richiesta.
- Tutto avviene nel browser: nessuna richiesta di rete, nessun account, nessun tracciamento, nessun font o script remoto.

## Dati locali

- Scope app: chiavi `pa:*`, cookie `pa_*`, database `PrivacyAuditDB`.
- Registro attività: `pa:log` (max 50 voci normalizzate con data ISO, azione, dettaglio, stato).
- Preferenze lingua/tema: `pf.lang`, `site_lang`, `pf.theme` (Project Shell).
- Le azioni “Tutti i dati del sito” richiedono la frase `DELETE ALL` e avvisano che verranno rimossi anche dati di altre app della stessa origine.

## PWA offline

- `manifest.webmanifest` con icone proprie, `display: standalone`, `start_url`/`scope` relativi.
- `sw.js` versionato (`privacy-audit`, `0.2.0`) con `BASE` relativo, precache di 31 risorse (shell, CSS, 12 moduli JS, Three.js locale, GLB, WebP, icone, OG e shared), network-first con fallback cache e cleanup circoscritto (`privacy-audit--*`, legacy `pa-v2`, `privacy-audit-*`).

## Test

```bash
# unit test Node (modello, audit/export/actions, i18n, struttura/GLB/PWA)
node --test projects/privacy-audit/tests/*.test.mjs
node scripts/run-tests.mjs projects/privacy-audit

# E2E Playwright (desktop + mobile: 3D, token, tabs, pulizie, export, log, lingua/tema, fallback, offline)
cd tools/quality
npx playwright test e2e/privacy-audit.spec.mjs --reporter=line --trace=off
```

## Struttura

```text
projects/privacy-audit/
├── index.html · manifest.webmanifest · sw.js · icon.svg · version.json
├── css/app.css
├── js/
│   ├── config.js       costanti, colori categoria, dizionari EN/IT
│   ├── i18n.js         sync Project Shell, locale, applyStatic
│   ├── icons.js        helper SVG sprite
│   ├── model.js        logica pura: punteggio, toni, scope, frasi di conferma, log
│   ├── audit.js        snapshot read-only (cookie, localStorage, IndexedDB, permessi, PWA)
│   ├── actions.js      pulizie con scope e registro attività
│   ├── exporter.js     report JSON/TXT con redazione
│   ├── renderer3d.js   AuditScene Three.js, GLB, token, camera, raycast
│   ├── visual2d.js     scanner Canvas 2D di fallback
│   ├── glass.js        sheen e rifrazione SVG
│   ├── ui.js           dettagli, controlli, export, log, modali, toast
│   └── main.js         orchestrazione, loop, refresh automatico, API debug
├── blender/
│   ├── build_models.py generatore GLB + render hero/icon
│   └── renders/        hero.png, icon.png
├── models/privacy.glb
├── assets/hero.webp
├── icons/              icone PWA, apple-touch, og-image.png
├── tools/make_icons.py
├── vendor/             three.module.js, three-addons, LICENSE-three.txt
└── tests/              model, audit, i18n, structure
```

## Crediti e licenza

- Osservatorio 3D e render generati proceduralmente con Blender 5.3.1.
- Three.js incluso localmente (licenza MIT in `vendor/LICENSE-three.txt`).
- Nessun font, script o asset remoto.
