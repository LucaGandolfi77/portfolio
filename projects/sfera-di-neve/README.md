# Sfera di Neve — Un mondo sotto il vetro

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-23

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Una **sfera di neve 3D interattiva** costruita interamente dal codice: nessun modello, texture, immagine o suono esterno. Un piccolo studio di grafica in tempo reale in cui una tempesta alpina gira sotto il vetro, con un villaggio, un trenino, un lago ghiacciato e fulmini emissivi.

**Live:** <https://lucagandolfi77.github.io/portfolio/projects/sfera-di-neve/>

## Cosa c'è dentro

- **Modellazione procedurale**: pedestal in legno tornito, collare in ottone con borchie, targhetta curva incisa, palla di vetro, montagne, pini, case, campanile con orologio, pupazzo di neve, laghetto, binari e trenino animato, nuvole temporalesche. Tutto generato da profili, matrici, rumore deterministico e fusione di geometrie.
- **Bevel e suddivisione**: `roundedBox` (RoundedBoxGeometry) per case, tetti, targhetta, traversine e finestre; raccordi quadratici sui profili torniti (`roundLatheProfile`); **Loop subdivision** reale (`loopSubdivide`) applicata due volte al terreno innevato e alle nuvole, con maschera di vertice e di bordo.
- **Materiali PBR**: `MeshPhysicalMaterial` e `MeshStandardMaterial` con legno procedurale (venatura, pori, nodi, roughness e bump dipinti su canvas), ottone spazzolato, neve con sheen/clearcoat, ghiaccio con crepe, smalti e metalli.
- **Vetro in trasmissione**: `MeshPhysicalMaterial` con `transmission: 1`, IOR 1.46, spessore, attenuazione azzurra, clearcoat e un bordo Fresnel dedicato; ambiente PMREM procedurale con softbox HDR sferiche.
- **Fulmini emissivi**: canali ramificati generati con midpoint displacement, nucleo `LineSegments` + guaina `TubeGeometry` additiva, luce puntiforme fredda, nuvole illuminate a ogni scarica, lampo HUD; partono da soli e con il pulsante **Fulmine**.
- **Ombre morbide**: `VSMShadowMap` con radius e blurSamples configurabili, più ombra di contatto radiale sotto la base e luce di rimbalzo frontale.
- **Neve a particelle**: fino a **2.600 fiocchi** in un unico `Points` con shader dedicato (dimensione prospettica, twinkle, disco morbido), vortice, contenimento sferico e risveglio della neve posata quando scuoti.
- **Depth of field**: `BokehPass` con fuoco dinamico sulla sfera e luci dello sfondo trasformate in sfere sfocate.
- **Bloom e color grading**: `UnrealBloomPass` per fulmini, lampioni, finestre e orologio; `OutputPass` ACES; shader di grading con lift/gamma/gain, temperatura, tinta, contrasto, saturazione, vignetta, grana animata e aberrazione cromatica. Quattro preset: **Naturale**, **Cinema**, **Polare**, **Caldo**.
- **Audio sintetico**: vento filtrato, pad di armonica, campanelline allo scuotimento e tuoni in Web Audio. Nessun file audio.
- **Interazione**: trascina per orbitare, scorri/pinza per avvicinare, tocca la sfera o premi **Scuoti** per la tormenta, **Fulmine**, **Foto** (PNG ad alta risoluzione), **Reinquadra**; scorciatoie `Spazio`, `L`, `P`, `R`, `M`.
- **Qualità automatica**: Alta / Media / Bassa / Automatica in base a memoria, core, touch, schermo e renderer (SwiftShader/llvmpipe → Bassa). In Bassa la profondità di campo è sospesa e i fiocchi scendono a 900.
- **PWA offline**: manifest, icone 192/512/maskable, service worker con precache della shell e cache-first degli asset con hash; audio e geometrie non richiedono rete.

## Comandi

```bash
npm install
npm run dev        # http://localhost:5188
npm run build      # typecheck + build in dist/
npm run preview    # vite preview
npm test           # 25 test Vitest (geometria, subdivision, neve, fulmini, grading, villaggio)
npm run typecheck  # tsc --noEmit
npm run icons      # rigenera icone PWA e favicon con sharp
```

Parametri URL utili: `?q=low`, `?q=med`, `?q=high` per forzare la qualità.

## Struttura

```
src/
├─ main.ts                 boot, UI, scorciatoie, dialoghi, API di debug, service worker
├─ style.css               interfaccia in vetro, pannelli, loader, responsive
├─ core/
│  ├─ rng.ts               RNG deterministico e matematica
│  ├─ quality.ts           profili qualità e rilevamento hardware
│  └─ audio.ts             audio sintetico (vento, pad, campanelle, tuoni)
├─ render/
│  ├─ constants.ts         misure della sfera e del ripiano
│  ├─ geometry.ts          roundedBox, lathe con raccordi, Loop subdivision, merge
│  ├─ textures.ts          legno, neve, ottone, targhetta, ghiaccio, fondale, ombra
│  ├─ materials.ts         materiali PBR, vetro in trasmissione, ambiente PMREM
│  ├─ lightning.ts         generatore di fulmini + sistema emissivo
│  ├─ snow.ts              simulazione neve pura + Points shader
│  ├─ village.ts           terreno, case, campanile, pini, lago, treno, nuvole
│  ├─ world.ts             base, collare, targhetta, vetro, studio, luci, bokeh
│  ├─ colorGrade.ts        preset e shader di color grading
│  ├─ postfx.ts            composer: Render → Bokeh → Bloom → Output → Grade
│  └─ experience.ts        orchestratore WebGL, qualità, foto, API
public/
├─ manifest.webmanifest · sw.js · icons/
tests/                     geometria, neve, fulmini, grading, villaggio
```

## Test

```bash
npm test
```

I test verificano la matematica della Loop subdivision (conteggio triangoli, maschera di bordo, stabilità), i raccordi dei profili torniti, la simulazione della neve (contenimento sferico, determinismo, impulso e rilascio dal fondo), i fulmini (estremi, rami, confinamento nella sfera, inviluppo del lampo), i preset di color grading, la qualità automatica e il rilievo procedurale del villaggio.

La suite Playwright è in `tools/quality/e2e/sfera-di-neve.spec.mjs` (desktop e mobile): carica la build, controlla vetro in trasmissione, PBR, ombre, bloom/DOF, PWA e service worker, poi prova scuotimento, fulmine, impostazioni, grading, pannello dettagli, download della foto e scorciatoie da tastiera.

## Crediti

Geometrie, materiali, luci, shader, audio e interfaccia scritti a mano con Three.js, TypeScript e Vite. Nessuna risorsa esterna, nessun font remoto, nessuna immagine.
