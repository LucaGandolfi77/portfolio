# Sunset Compass — Liquid Glass · Golden Hour

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

PWA installabile · GPS + Bussola 3D + Camera AR · EN/IT · Scena Blender · Offline

Scopri quando il sole scende sotto l'orizzonte, seguilo nel diorama 3D in vetro, nella realtà aumentata e nella timeline delle prossime 12 ore. Tutto viene calcolato sul dispositivo: nessun dato di posizione, camera o orientamento lascia il telefono.

## Funzionalità

### Diorama 3D in vetro
- **Scena Blender** (`blender/make_tramonto.py` → `models/tramonto.glb`): base in ossidiana, anello di montagne low-poly, bussola in ottone con tacche, lettere cardinali, sole emissivo, nuvole sospese, **Luna con crateri**, **campo stelle** e **Via Lattea**.
- Renderizzato con Three.js locale (`games/_vendor`) e luce dinamica: il sole si posiziona in base ad **azimut e altitudine reali**, la bussola ruota con l'heading e il tema cambia con la fase solare (**giorno → golden → blue → notte**); stelle e Via Lattea compaiono in blue hour/notte e la Luna accompagna il cielo notturno.
- **Qualità adattiva**: pixel ratio ridotto su dispositivi con pochi core, downscale automatico se il frame rate cala, rendering su richiesta con `prefers-reduced-motion`.
- Fallback automatico alla bussola vettoriale SVG se WebGL o il modello non sono disponibili.

### Bussola e sensori
- Heading da `deviceorientationabsolute` / `deviceorientation`, con supporto alla richiesta permessi iOS.
- Rotazione manuale della bussola con drag (desktop e dispositivi senza giroscopio) e frecce ← → da tastiera.
- Geolocalizzazione con fallback alla modalità demo su Milano se il GPS non è disponibile.
- Countdown al prossimo tramonto (o alla prossima alba) con anello di progresso.

### Camera AR
- Camera posteriore con overlay del percorso solare da −30 a +120 minuti.
- Tap sull'orizzonte per segnare un ostacolo (azimut + altitudine); **tap su un marker esistente per rimuoverlo singolarmente** (anche nella bussola 3D), più pulsante per cancellare tutti.
- Gli ostacoli sono salvati in `pf.tramonto.obstacles` con migrazione automatica dalla chiave legacy `sunset_obstacles`.
- Fallback in vetro quando la fotocamera è negata o non disponibile.

### Timeline solare e time travel
- Prossime 12 ore con altitudine, azimut, punto cardinale, barra di riempimento e marker direzionale.
- Eventi evidenziati: tramonto, golden hour, blue hour e indicazione quando il sole passa sotto un ostacolo.
- **Time travel** con slider ±12 ore: sposta il tempo simulato e aggiorna sole, fase, countdown, scena 3D e timeline; pulsante **Ora** per tornare al presente.

### PWA offline
- Service worker versionato con precache di shell, CSS, moduli JS, `models/tramonto.glb`, Three.js vendor, addon `GLTFLoader`/`BufferGeometryUtils` e icone locali; fallback offline per la navigazione e cleanup cache limitato all'app.
- Icone PWA dedicate in stile Liquid Glass generate da Blender (`blender/make_icons.py`): SVG, 192, 512, maskable e apple-touch.
- Manifest completo (`lang`, `categories`, icone locali) e lingua IT/EN persistita in `pf.tramonto.lang` (sincronizzata con `lang` / `site_lang` del sito).

## Calcolo astronomico

Algoritmo **NOAA Solar Calculator** (Julian Day, declinazione, Equation of Time, Hour Angle) con:
- azimut e altitudine corretti per qualsiasi posizione;
- timestamp reali per alba, tramonto, golden hour e blue hour (corretti anche a cavallo di mezzanotte);
- gestione dei casi polari (`polarDay` / `polarNight`) senza eventi fittizi.

## Pipeline Blender

```bash
blender --background --python projects/tramonto/blender/make_tramonto.py
blender --background --python projects/tramonto/blender/make_icons.py
sips -z 192 192 projects/tramonto/icons/icon-512.png --out projects/tramonto/icons/icon-192.png
sips -z 180 180 projects/tramonto/icons/icon-512.png --out projects/tramonto/icons/apple-touch-icon.png
cp projects/tramonto/icons/icon-512.png projects/tramonto/icons/icon-maskable.png
```

`make_tramonto.py` esporta `models/tramonto.glb` (~496 KB, ~11.300 triangoli, con stelle/Via Lattea/Luna) e genera `blender/preview.png` per la revisione visiva.

## Sviluppo e test

```bash
node --test projects/tramonto/test/*.test.mjs
npm --prefix tools/quality test -- e2e/tramonto.spec.mjs
node scripts/audit-projects.mjs --baseline=tools/quality/audit-baseline.json
npm run versions:check
```

- `test/solar.test.mjs`: NOAA, eventi, fasi, poli, timeline, helper bussola.
- `test/glb.test.mjs`: validazione GLB (nodi, materiali, budget triangoli) e sorgenti Blender.
- `test/pwa.test.mjs`: HTML/accessibilità, manifest, service worker e asset locali.
- `e2e/tramonto.spec.mjs`: onboarding 3D, drag/orientamento, fasi solari, AR con ostacoli aggiunti/rimossi e fallback camera, timeline + time travel, lingua, offline.

## Struttura

```text
projects/tramonto/
├─ index.html                 # shell Liquid Glass
├─ styles.css                 # design system Golden Hour (4 fasi)
├─ manifest.webmanifest
├─ sw.js                      # offline shell + GLB + Three.js
├─ blender/
│  ├─ make_tramonto.py        # scena 3D → models/tramonto.glb + preview
│  ├─ make_icons.py           # icone PWA da render Blender
│  └─ preview.png
├─ models/
│  └─ tramonto.glb
├─ icons/                     # SVG, 192, 512, maskable, apple-touch
├─ js/
│  ├─ config.js               # stringhe IT/EN, fasi, cardinali
│  ├─ i18n.js                 # lingua + sync sito
│  ├─ sun.js                  # NOAA + eventi/polari
│  ├─ compass.js              # GPS + orientamento
│  ├─ camera.js               # camera AR + ostacoli + geometria
│  ├─ tracker.js              # timeline 12h
│  ├─ render.js               # fallback SVG, overlay AR, timeline
│  ├─ scene3d.js              # Three.js + GLB + luce dinamica
│  └─ main.js                 # bootstrap, sensori, router, HUD
└─ test/                      # test unitari Node
```
