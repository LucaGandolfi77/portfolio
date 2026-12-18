# Cena della Ditta 2026 — Red Curtain Edition

<!-- versioning:start -->
**Versione:** `2.0.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-18

## Stato del progetto

Red Curtain Edition: teatro 3D in tempo reale (Blender + Three.js) con fallback 2D, nuova identità visiva ispirata a `@cena_della_ditta`, cinque minigiochi, PWA offline e localizzazione IT/EN.

## Versione corrente

`2.0.0` — Red Curtain Edition

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**Posto nuovo, stessa ricetta.** Cinque minigiochi teatrali ispirati alla locandina e al profilo Instagram di `@cena_della_ditta`: sipario rosso di velluto, insegna luminosa giallo zolfo, archi di Fidenza e luci di scena.

Nessuna build e nessun bundler: HTML, CSS, Canvas 2D, Web Audio e Three.js r160 locale (`games/_vendor/`). Tutto funziona offline come PWA.

## Palcoscenico 3D e hub

- **Teatro in tempo reale** — `assets/models/cdd-theatre.glb` (modello architettonico generato in Blender 5.3: proscenio, colonne, arco di Fidenza, sipari, americana con lampadine, tavoli apparecchiati, pista e palla da discoteca) reso con Three.js r160 in `stage3d.js`, luci calde da palco, polvere luminosa e parallasse al puntatore.
- **Fallback 2D automatico** — se WebGL o il GLB non sono disponibili, `html[data-cdd-stage="2d"]` e l'hub usa lo sfondo dipinto `assets/generated/bg/hub.webp`. L'avvio non si blocca mai.
- **Titolo marquee** — tre livelli sovrapposti (contorno bianco adesivo, contorno inchiostro, riempimento giallo zolfo) con tagline «Non voglio mica la luna…», data di Fidenza e biglietti dei minigiochi scuro/oro.
- **Prestazioni** — il render 3D gira solo nell'hub (si sospende durante minigiochi e overlay); su rasterizzatori software (SwiftShader/llvmpipe) scende a 0.66x di risoluzione e frame limitati. `prefers-reduced-motion` spegne oscillazioni, rotazione della palla e particelle.

## Minigiochi

1. **NON SALTARE SUI TAVOLI** — runner a 3 corsie: schiva i tavoli, salta solo gli ostacoli bassi. Se salti su un tavolo, la cena è finita.
2. **USA & GETTA** — lancia i piatti di carta verso i bersagli della trattoria.
3. **RIFFA** — ferma i tre rulli e prova a fare tris.
4. **MIGLIOR OUTFIT** — otto situazioni, tre look, una giuria spietata.
5. **DJ SET** — finale a ritmo, sbloccato dopo gli altri quattro.

## Asset e Blender

- `tools/blender/cdd_stage.py` genera il modello `games/cdd/assets/models/cdd-theatre.glb` (7 mesh aggregate, ~47.8k triangoli, materiali `CDD_*`) e rigenera sfondi 2D (`assets/generated/bg/*.webp`) e icone PWA (`icons/*.png`) nello stile Red Curtain.
- `tools/blender/cdd_assets.py` resta il generatore di personaggi, oggetti, collezionabili e power-up.

```bash
blender -b --factory-startup --python tools/blender/cdd_stage.py -- all
blender -b --factory-startup --python tools/blender/cdd_stage.py -- stage hub icons
```

Il gioco non richiede Blender a runtime e non scarica nulla dalla rete: Three.js e il GLB sono locali e in cache nel service worker.

## Sviluppo

```bash
node tools/quality/serve.mjs
# aprire http://127.0.0.1:4173/games/cdd/
```

Test e2e: `tools/quality/e2e/cdd.spec.mjs` (boot 3D e livelli marquee, fallback senza GLB, hub, outfit, cinque minigiochi e pagella). Chiavi di cache e service worker sono gestiti dallo script `versions:generate`.
