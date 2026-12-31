# The Royal Derby — Liquid Glass Meeting

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Simulatore di corse ippiche britanniche in stile **Liquid Glass Meeting**: scommesse, paddock, tre ippodromi, telecronaca bilingue, cavalli e fantini modellati in **Blender** e un **fotofinish 3D** Three.js con orbita libera.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/horse-simulator/>

## Cosa fa

- **Liquid Glass Meeting**: hero/onboarding con turntable Blender a 24 frame, HUD in vetro sintetico sopra i canvas attivi, vetro sfocato con rifrazione SVG su hero e dialoghi, tema scuro “Evening Meeting” e tema chiaro “Racecard” sincronizzati con la Project Shell, italiano e inglese.
- **Cavalli Blender 5.3**: modello `models/royal-horse.glb` (cavallo anatomico, criniera e coda, sella, sottosella, briglie, fantino in crouch, silks e frustino) con gerarchia articolata (`Root`, `BodyPivot`, `Neck`, `Head`, `Tail`, zampe con ginocchia, `Jockey`) e materiali nominati per ricolorare mantello e silks.
- **Asset render**: hero `assets/derby/hero.webp`, Open Graph 1200×630, 4 still di stato, 24 frame turntable, 4 ritratti WebP 512×512 dei mantelli, 4 icone vetro delle scommesse e 4 icone meteo; icone PWA e favicon rigenerate con Pillow.
- **Paddock**: 8 schede con ritratto Blender, tag del mantello, silks modificabili, statistiche e carriera; rinomina e colori persistono.
- **Fotofinish 3D**: scena Three.js r170 con tribuna, palco reale, folla, siepi, aiuole, prato falciato, bunting tartan, striscione d'arrivo, luci e coriandoli; quattro camere con transizioni fluide, orbita libera (`OrbitControls`), velocità 0.25×/0.5×/1×, pausa e scrub. Fallback procedurale se il GLB non è disponibile.
- **Corsa 2D**: pista a corsie ridisegnata con prato a bande, tribune, bunting tartan, linea d'arrivo, meteo, polvere, leader e puntate evidenziate; timer e giro in overlay.
- **Gioco**: Win, Place, Each-way, Forecast; quote dinamiche; meteo e terreno; Ascot, Epsom e Newmarket; stagione, trofei e carriera in `localStorage`.
- **Audio ed export**: effetti sintetizzati, verdetto in dialogo vetro con ritratto, sigillo in ceralacca ed export PNG 1200×760.
- **PWA offline**: service worker versionato con precache di shell, moduli, Three.js r170 e addon, GLB, hero, still, 24 frame, ritratti, icone, font e Project Shell; nessuna richiesta a CDN.

## Asset e pipeline

```text
projects/horse-simulator/
├─ blender/build_royal_horse.py   # GLB + hero, still, turntable, ritratti, token
├─ tools/make_icons.py            # icone PWA, og.webp, icon.svg, token meteo
├─ tools/check-links.mjs          # verifica asset, vendor, precache, README
├─ models/royal-horse.glb         # ~253 KB, ~14.8k triangoli, nessuna texture
├─ assets/derby/                  # hero, og, state-*, turntable/, bets/, weather/
├─ img/horses/portrait-*.webp     # baio, castano, morello, grigio
├─ fonts/                         # Cormorant Garamond + licenza OFL
├─ vendor/three/                  # Three.js r170 + addon locali
├─ css/app.css                    # design system Liquid Glass
├─ js/                            # config, i18n, sim, storage, audio, glass,
│                                 # turntable, track, finish3d, ui, main
├─ sw.js, manifest.webmanifest
└─ tests/                         # sim, storage, assets/structure
```

Rigenerare gli asset:

```bash
blender --background --python projects/horse-simulator/blender/build_royal_horse.py
python3 projects/horse-simulator/tools/make_icons.py
```

Per un'anteprima veloce: aggiungere `-- --quick`; per rigenerare solo il GLB: `-- --glb-only`.
La pipeline usa Cycles CPU (24 campioni, denoise) e converte i render in WebP con `cwebp`.

## Dati e privacy

- `pf.derby.save.v2` (v2): wallet, nomi, colori, jockey, carriera, classifica stagionale e preferenza audio. Include sanitizzazione dei campi e gestione quota.
- I vecchi salvataggi `royalderby_v1` vengono migrati automaticamente e rimossi dopo il primo salvataggio riuscito.
- `royalderby.lang` resta sincronizzato con `pf.lang` della Project Shell.
- Nessun dato lascia il dispositivo; nessuna richiesta a CDN.

## Sviluppo e test

```bash
node scripts/run-tests.mjs projects/horse-simulator
cd tools/quality && npx playwright test e2e/horse-simulator.spec.mjs
node projects/horse-simulator/tools/check-links.mjs
```

Gli hook `window.__DERBY__` espongono `snapshot()`, `simulateRace()`, `runFull()`, `step()`, `startCountdown()`, `newMeeting()`, `toggleBet()`, `setStake()`, `setBetType()`, `clearBets()`, `select()`, `setTab()`, `finishInfo()`, `modelReady`, `modelKind` e `horseCount` per i test end-to-end.

## Riferimenti

- [Three.js](https://threejs.org/)
- [Blender](https://docs.blender.org/)
- [MDN — Canvas API](https://developer.mozilla.org/en-US/docs/Web/API/Canvas_API)
