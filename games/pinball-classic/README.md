# Pinball Classic 3D — Glass Cabinet

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Pinball 3D per GitHub Pages: **quattro tavoli originali** modellati in **Blender 5.3.1** ed esportati in GLB, fisica planare a passo fisso **120 Hz**, rendering **Three.js** e interfaccia **Liquid Glass** con Project Shell, EN/IT e PWA offline. Nessun CDN, nessun font esterno: Three.js e i modelli sono serviti localmente.

## Quickstart

```bash
python3 -m http.server 8000
# http://localhost:8000/games/pinball-classic/index.html
```

## Tavoli, regole e mosse distintive

| Tavolo | Tema | Mossa distintiva | Regole e bonus |
|---|---|---|---|
| **Orbital Cadet** | Spazio | **Overdrive** — 8s di punti ×2 | Skill Shot sull'orbita di lancio, corsie C-D-T per il Cadet Bonus, 3 orbite per il Warp, saucer → Satellite Swarm (multiball), ogni 3 bumper arma il Rocket Kickback |
| **Clockwork Alchemist** | Orologeria e alchimia | **Time Dilation** — 6s di fisica rallentata (×0.62) e punti ×3 | Ingranaggi in sequenza 0→1→2 (kickback e moltiplicatore), Ignis+Aqua+Aer per la Trasmutazione (×2 per 12s), spinner carica la mossa, campana Midnight Bell, Magna-Diverter devia la palla |
| **Abyssal Pearl** | Abisso marino | **Tide Surge** — inverte la marea, punti ×2 per 10s e corrente più forte | Sensori di marea, 4 perle per aprire la vongola e il Pearl Jackpot, cannone (fuoco manuale o automatico dopo 4s) che apre la finestra Kraken → Kraken multiball |
| **Vinyl Rush** | Musica e vinile | **Scratch Burst** — 6s di punti ×3 e finestra ritmica più larga | Beat Sync (±90 ms) su bumper, bersagli, slingshot e spinner; Groove 8/8 → Drop the Bass (multiball, ×2 e moltiplicatore); banca tracce A-B-C-D; jukebox bonus |

Ogni tavolo ha **3 missioni** con bonus in punti, salvataggio locale e indicazione del progresso nella schermata di selezione e nel modale delle regole.

### Grand Circuit

Quattro tavoli di fila, tre palline ciascuno: i punti si sommano in un'unica cavalcata e il totale migliore viene salvato nel profilo locale.

## Funzionalità

- **Cabinet 3D**: modelli GLB Blender con flipper, bumper, bersagli, spinner, saucer, gate, cannone e centerpiece animati dal renderer Three.js.
- **Fisica**: motore planare deterministico a passo fisso 120 Hz con flipper a collisione continua, launch lane con gate unidirezionale, drain tra i flipper, anti-stuck di sicurezza, multitball fino a 4 palline, nudge con tilt.
- **Liquid Glass**: pannelli con blur, bordi speculari e rifrazione SVG su Chromium; tema chiaro/scuro sincronizzato con Project Shell.
- **Profilo locale versionato** (`pf.pinball-classic.profile`): record per tavolo, classifica top-5, partite giocate, missioni completate, miglior circuito e numero di circuiti.
- **Impostazioni** (`pf.pinball-classic.prefs`): qualità (alta/equilibrata/bassa), camera (classica/cabinet/close-up), audio, movimento ridotto.
- **Audio**: effetti WebAudio procedurali (flipper, bumper, jackpot, skill shot, campana, cannone, tilt…) e tema ritmico per tavolo; il beat clock pilota anche il Beat Sync di Vinyl Rush.
- **EN/IT** con sincronizzazione Project Shell, **tema** chiaro/scuro, **reduced motion**, **PWA offline** con service worker versionato e precache di shell, moduli, Three.js, GLB, preview, icone e shared assets.
- **Fallback WebGL**: senza WebGL 2 il 3D viene sostituito da un avviso ma HUD, lanci e punteggi restano giocabili.
- **Accessibilità**: skip link, focus ring, modali con focus trap ed Escape, aria-label dinamici, touch target ≥ 44 px, viewport zoomabile.

## Controlli

| Azione | Tastiera | Touch / mouse |
|---|---|---|
| Flipper sinistro | `←` o `Z` | pulsante / zona sinistra del dock |
| Flipper destro | `→` o `M` | pulsante / zona destra del dock |
| Lanciare / cannone | tieni premuto e rilascia `Spazio` o `Invio` | tieni premuto e rilascia **Launch** |
| Mossa distintiva | `F` o `Shift` | pulsante **Move** (si carica giocando) |
| Spinta / nudge | `N` | pulsante **Nudge** (dove visibile) |
| Pausa | `P` | pulsante pausa |
| Camera | `C` | menu Pausa → Camera |

## Architettura

```
games/pinball-classic/
├── index.html · manifest.webmanifest · sw.js · icon.svg · version.json
├── css/app.css                 UI Liquid Glass, HUD, dock, modali, responsive
├── js/
│   ├── tables.js               layout fisici, temi, missioni, metadati
│   ├── physics.js              fisica planare 120 Hz, flipper, sensori, gate
│   ├── rules.js                punteggi, moltiplicatori, modalità, missioni, multiball
│   ├── renderer3d.js           scena Three.js, GLB animati, camera, qualità, burst
│   ├── app.js                  controller UI, input, HUD, modali, Grand Circuit
│   ├── audio.js                SFX WebAudio e temi ritmici
│   ├── storage.js              prefs e profilo locale versionati
│   ├── i18n.js                 dizionari EN/IT e sync Project Shell
│   └── glass.js                rifrazione SVG e sheen pointer
├── models/                     orbital.glb · clockwork.glb · abyssal.glb · vinyl.glb
├── blender/
│   ├── build_tables.py         generatore Blender 5.3.1 di tutti i GLB + render
│   └── renders/                render 720×900 dei quattro tavoli
├── assets/                     preview WebP, hero, og.webp
├── icons/                      icone PWA 192/512/maskable/apple-touch
├── tools/make_icons.py         conversione render → WebP, icone, OG 1200×630
├── test/logic.test.mjs         test Node (fisica, regole, storage, i18n, GLB)
└── README.md · CHANGELOG.md
```

Three.js e `GLTFLoader` sono importati da `../../games/_vendor/`; gli shared assets da `../../projects/_shared/`. La fisica usa coordinate tavolo `100 × 166.67` mappate nel mondo Three.js con `x = (px − 50) × 0.02`, `z = (py − 83.33) × 0.02`.

## Rigenerare modelli e asset

Requisiti: Blender 5.3.1 (percorso `/opt/homebrew/bin/blender` su macOS) e Python con Pillow.

```bash
# tutti i tavoli + render
/opt/homebrew/bin/blender -b -P games/pinball-classic/blender/build_tables.py
# solo GLB, senza render
/opt/homebrew/bin/blender -b -P games/pinball-classic/blender/build_tables.py -- --no-render
# un solo tavolo
/opt/homebrew/bin/blender -b -P games/pinball-classic/blender/build_tables.py -- --only orbital --no-render
# preview WebP, icone PWA e OG image dai render
python3 games/pinball-classic/tools/make_icons.py
```

I render in `blender/renders/` sono prodotti con Cycles; se si rigenerano i GLB senza render, le preview WebP esistenti restano valide.

## Test

```bash
# unit test Node (12 test)
node --test games/pinball-classic/test/logic.test.mjs

# E2E Playwright (desktop + mobile, incluso offline e fallback WebGL)
cd tools/quality && npx playwright test e2e/pinball-classic.spec.mjs

# audit statico e versioning dalla radice
npm run versions:check
node scripts/audit-projects.mjs --baseline=tools/quality/audit-baseline.json
node scripts/audit-pages.mjs
```

## PWA e offline

Il service worker `sw.js` usa cache versionata `pinball--<versione>--<build>` e precacha 34 risorse tra cui i quattro GLB, Three.js, i moduli applicativi, le preview, le icone e gli shared assets. La strategia è network-first con fallback cache; il cleanup in `activate` cancella solo le cache del prefisso `pinball--` e le vecchie cache legacy dell'app.
