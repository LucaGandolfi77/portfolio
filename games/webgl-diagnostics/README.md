# 🧊 GPU Lab — WebGL Diagnostics & Benchmark

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Laboratorio GPU nel browser: diagnostica WebGL/WebGL2/WebGPU, benchmark reale, scheda tecnica del driver e showcase 3D con un modello costruito in Blender. Interfaccia **liquid glass**, tema scuro, responsive, PWA offline.

**Live:** <https://lucagandolfi77.github.io/portfolio/games/webgl-diagnostics/>

## Cosa fa

| Sezione | Contenuto |
| --- | --- |
| **Panoramica** | Showcase 3D interattivo, FPS/frame time/draw call live, stress mode, indice GPU e statistiche rapide |
| **Benchmark** | Fill rate ALU, banda texture, throughput geometrico, compilazione shader, indice composito, tier e cronologia |
| **Capacità** | Backend e driver, limiti hardware, feature check, estensioni WebGL ricercabili, dispositivo e adapter WebGPU |
| **Report** | JSON completo, copia, download, condivisione, nuovo scan e log diagnostico |

### Benchmark

Le tre prove principali usano un canvas WebGL fuori schermo a risoluzione fissa per preset:

- **Fill rate** — fragment shader con 24 iterazioni trigonometriche, misurato in **MPix/s**.
- **Banda texture** — texture 2048² campionata 8 volte per pixel, misurata in **GTexel/s**.
- **Geometria** — 360 000 triangoli non indicizzati con vertex shader animato, misurati in **MTri/s**.
- **Compilazione** — shader da 420 istruzioni compilato, linkato e forzato con un draw: **ms**.

Ogni batch viene sincronizzato con `readPixels`, così il tempo misurato è lavoro GPU effettivo e non solo accodamento JavaScript. Il punteggio composito pesa fill rate 42%, texture 28% e geometria 30% rispetto a reference fisse; è un indice relativo a questo workload, **non una stima di FPS nei giochi**.

Soglie dell'indice: **Software** < 50, **Entry** 50–129, **Balanced** 130–279, **Fast** 280–549, **High-end** 550–899, **Extreme** 900+.

I preset cambiano risoluzione e durata della misura, non il carico per pixel/vertice:

| Preset | Risoluzione | Durata |
| --- | --- | --- |
| Rapido | 640 × 360 | ~5 s |
| Standard | 960 × 540 | ~8 s |
| Profondo | 1280 × 720 | ~11 s |

La cronologia (ultime 24 esecuzioni) resta in `localStorage`; nessun dato viene inviato.

## Grafica

Il GPU core è modellato da zero in Blender dallo script [`tools/blender/webgl_diagnostics_assets.py`](../../tools/blender/webgl_diagnostics_assets.py): basetta octagonale, piste emissive, componenti SMD, cristallo a faccette con materiale in transmission, core emissivo, anelli orbitali e shard animati. L'export è un GLB di circa 430 KB con 15.4k triangoli e 13 mesh.

Il render Three.js usa:

- ambiente PBR procedurale (CanvasTexture + PMREM) per riflessi e rifrazione;
- ombre soft, luci direzionali/puntuali, tone mapping ACES;
- materiali del GLB con transmission, IOR, clearcoat ed emission strength;
- particelle additive, drag-to-rotate, auto-rotazione e stress mode a risoluzione maggiorata.

Three.js e `GLTFLoader` arrivano da `games/_vendor/`, quindi non c'è alcuna dipendenza da CDN a runtime.

## Architettura

```text
games/webgl-diagnostics/
├─ index.html                 # struttura, import map, registrazione SW
├─ style.css                  # UI liquid glass, responsive, reduced motion
├─ js/
│  ├─ app.js                  # stato, UI, report, cronologia, eventi
│  ├─ info.js                 # capacità WebGL/WebGPU e info dispositivo
│  ├─ benchmark.js            # sonde GPU, timing e punteggio
│  └─ showcase.js             # scena Three.js e modello Blender
├─ assets/gpu-core.glb        # export Blender
├─ sw.js                      # precache scoped + fallback offline
└─ manifest.webmanifest
```

## Privacy e limiti

- Tutto gira nel browser; il report viene generato localmente.
- Un renderer che contiene `SwiftShader`, `llvmpipe` o `lavapipe` è un rasterizzatore software: i punteggi saranno molto bassi ma la diagnostica resta valida.
- Il benchmark richiede un contesto WebGL; se WebGL manca, la pagina continua a mostrare la scheda tecnica e il report.
- I punteggi dipendono da risoluzione, preset, risparmio energetico, refresh del display e carico del sistema. Confronta sessioni con lo stesso preset.

Lo script Blender vive in `tools/blender/webgl_diagnostics_assets.py` (fuori dalla cartella pubblicata).

## Sviluppo

Non c'è una build: apri il sito con un server statico qualsiasi (i moduli ES e il GLB richiedono HTTP, non `file://`).

```bash
npm run build:fast
npm run serve
# http://localhost:4180/portfolio/games/webgl-diagnostics/
```

Per rigenerare il modello Blender:

```bash
blender -b --factory-startup -P tools/blender/webgl_diagnostics_assets.py
```

Con Blender aperto si può anche usare:

```python
exec(open("tools/blender/webgl_diagnostics_assets.py").read())
main()
```

## Crediti

- Modello 3D e materiali: generati proceduralmente in Blender, script incluso nel repository.
- Render: [Three.js](https://threejs.org/), licenza MIT.
- UI e benchmark: codice originale del portfolio.
