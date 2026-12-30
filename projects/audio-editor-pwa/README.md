# Audio Editor — Prism Studio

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

Editor audio multi-traccia privato con interfaccia **Liquid Glass “Lagoon”** e una console 3D viva, **Audio Prism Mk II**, modellata e renderizzata con **Blender 5.3**. Importa audio, taglia e disponi le clip sulla timeline, regola volume, fade, tempo, tonalità, EQ, filtri, riverbero e compressore, poi esporta WAV o MP3. Tutto avviene nel browser: nessun upload, nessun server, nessuna CDN.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/audio-editor-pwa/index.html
```

1. Premi **Carica mix demo** per esplorare subito un progetto sintetico di 8 secondi con tre tracce, oppure trascina un file audio nella scena.
2. Seleziona una clip sulla timeline per modificarne volume, fade, tempo e pitch nell’**Inspector**; seleziona una traccia per pan, EQ, filtri e riverbero.
3. Trascina sulla riga del tempo per selezionare una regione; premi **Esporta selezione…** per renderizzare solo quella.
4. Il progetto e i file sorgente vengono salvati automaticamente in IndexedDB su questo dispositivo.

## Funzionalità

### Studio e interfaccia
- **Lagoon Glass**: nuova identità visiva a tre livelli di vetro (chrome, pannello, campo) con blu oceano, ciano, menta, ambra e corallo; temi **Abisso** (dark) e **Opal** (light) tramite Project Shell. Inter locale (`fonts/inter-latin.woff2`, OFL) e monospace di sistema, nessuna CDN.
- **Layout desktop a tre zone**: Studio bar compatta, transport rail e scrivania con timeline + **rack laterale Inspector/Master**. Sotto i 1180 px il rack diventa un dock a tab; su mobile toolbar a menu, trasporto compatto e pannelli a scheda.
- **Welcome stage**: console 3D interattiva, drop zone con tre azioni (Importa, Mix demo, Apri progetto), tre dettagli Blender e lista funzionalità.
- **Mix demo deterministico** (`js/demo.js`): otto secondi di batteria, basso e pad stereo sintetizzati nel browser, con WAV generati e salvati come qualsiasi altro asset.
- **Timeline**: import multiplo, waveform, drag & drop, trim con snap, split al playhead, selezione regione, zoom 8–220 px/s, playhead e scroll sincronizzati, clip con rail colore e maniglie più leggibili.
- **Editing e annulla**: Undo/Redo (60 snapshot), duplicazione, eliminazione con conferma, rinomina tracce, nome progetto editabile.
- **Effetti**: volume, fade, tempo 0.5–2× e pitch ±12 semitoni indipendenti (SoundTouch vendorizzato), EQ 3 bande, passa-alto/basso, riverbero a convoluzione, EQ master e compressore.
- **Solo/Mute corretti**: il mute effettivo è `muted || (anySolo && !solo)` sia nel playback live sia nel render offline.
- **Export**: WAV 16/24-bit o MP3 128–320 kbps, intero progetto o regione, 44.1/48 kHz, progress reale, encoding MP3 asincrono annullabile, modale con focus trap.
- **Persistenza locale**: autosave IndexedDB, flush su `pagehide`/tab nascosta, export/import progetto JSON con audio incorporato, pulizia asset orfani.
- **PWA offline**: precache di shell, moduli, font, Three.js/GLTFLoader locale, GLB, 36 frame, still e dettagli; network-first con fallback cache.
- **Accessibilità e i18n**: EN/IT completi, skip link, landmark, focus visibile, target principali ≥44 px, `prefers-reduced-motion`, `aria-live` per stato e export.

### Audio Prism Mk II e pipeline Blender
```bash
# Blender 5.3.1 con CLI
blender --version

# rigenera GLB, hero, OG, still, dettagli e 36 frame turntable
blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py

# anteprima rapida in una cartella temporanea
blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --quick

# solo una sezione: hero | og | stills | details | frames | glb
blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --only stills
blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --only frames --frames=36

# icone PWA, favicon e OG PNG dagli asset Blender (richiede Pillow)
python3 projects/audio-editor-pwa/tools/make_icons.py
```

La scena `blender/build_audio_prism.py` costruisce tutto da zero, senza asset esterni: corpo in vetro a più strati, 36 barre waveform con nomi stabili (`EQ_Bar_00…35`), tre fader in vetro, doppio meter VU, manopola master con anello e zigrinatura, prism playhead, nucleo cristallino, tre tessere traccia e gocce sospese. Materiali fisici con trasmissione, IOR, coat ed emissioni; luci area ciano/menta/ambra/corallo; Cycles CPU con denoise e AgX; conversione WebP con `cwebp`.

| Output | Uso |
| --- | --- |
| `models3d/audio-prism.glb` (~0.9 MB) | modello 3D con nodi e materiali nominati, usato dal viewer Three.js e incluso nella cache offline |
| `assets/audio/turntable/audio-prism-00..35.webp` | 36 frame trasparenti 480×600 per il turntable di fallback |
| `assets/audio/state-{idle,playing,rendering,error}.webp` | still 720×900 con posa/luce dedicate per transport, export e stati |
| `assets/audio/detail-{wave,knob,meter}.webp` | dettagli Blender per la welcome screen |
| `assets/audio/hero.webp` · `og.webp` | hero 1200×1500 e Open Graph 1200×630 |
| `icons/*.png`, `icon.svg` | icone PWA any/maskable/apple, OG PNG e favicon |

### Viewer 3D e fallback
- `js/viewer3d.js` carica il GLB con **Three.js r160** e **GLTFLoader** vendorizzati localmente (`vendor/`), genera un environment map PMREM da una panoramica disegnata su canvas e applica luci fisiche.
- Nello stato vuoto desktop il modello ruota lentamente, si trascina per orbitare (anche con le frecce da tastiera) e cambia palette con gli stati `idle`, `playing`, `rendering`, `error`. Le 36 barre e il playhead sono animati; l’energia del master è esposta da un `AnalyserNode` in `audio.js`.
- Il caricamento di `viewer3d.js` è differito e avviene solo su desktop con puntatore fine, senza `saveData`, `prefers-reduced-motion` o renderer software (SwiftShader/llvmpipe).
- Fallback progressivo: **WebGL GLB** → **turntable 36 frame** → **still**. Se WebGL non è disponibile o il modulo fallisce, il palco resta utilizzabile senza errori; mobile e reduced motion usano lo still.

## Architettura

```
audio-editor-pwa/
├── index.html · style.css · manifest.webmanifest · icon.svg
├── sw.js · legacy-audio-editor-pwa.html
├── blender/build_audio_prism.py     pipeline Blender 5.3 headless
├── models3d/audio-prism.glb         Audio Prism Mk II nominato
├── assets/audio/                    turntable, still, dettagli, hero, og
├── icons/                           icone PWA e OG PNG
├── tools/make_icons.py              compositing icone da Blender (Pillow)
├── fonts/                           Inter latin + licenza OFL
├── vendor/                          three.module.js, GLTFLoader, BufferGeometryUtils, lame, soundtouch
├── js/
│   ├── i18n.js                      EN/IT + sync Project Shell
│   ├── glass.js                     sheen + rifrazione SVG progressiva
│   ├── stage.js                     orchestrazione viewer 3D / turntable / still
│   ├── viewer3d.js                  scena Three.js, luci, materiali, energia
│   ├── demo.js                      sintesi pura del mix demo
│   └── app.js                       controller: timeline, audio, export, UI
├── project.js · audio.js            modello puro e grafo Web Audio
├── wav.js · mp3.js · waveform.js · store.js · st-global.js
└── tests/                           test Node (logica, audio, demo, i18n, struttura, WAV)
```

I moduli `project.js`, `audio.js`, `wav.js`, `mp3.js`, `waveform.js` e `store.js` restano UMD senza DOM. `audio.js` aggiunge un `AnalyserNode` solo nel grafo live (non nel render offline) e lo espone in `graph.nodes.analyser`. `js/demo.js` è puro e deterministico, testabile in Node.

## Scorciatoie da tastiera

| Tasto | Azione |
| --- | --- |
| `Spazio` | Play / pausa |
| `S` | Dividi la clip selezionata al playhead |
| `Canc` / `Backspace` | Elimina clip o traccia selezionata |
| `←` / `→` | Sposta il playhead di una griglia (con `Shift`: 1 s) |
| `Home` / `End` | Inizio / fine progetto |
| `Ctrl/⌘ Z` | Annulla |
| `Shift Ctrl/⌘ Z` o `Ctrl/⌘ Y` | Ripeti |
| `Ctrl/⌘ S` | Salva subito |
| `Esc` | Chiude menu/modale o deseleziona |
| `←` / `→` su console 3D | Ruota la console nello stato vuoto |

## Test

```bash
# 29 test Node (logica, audio, demo, i18n, struttura, WAV)
node --test projects/audio-editor-pwa/tests/*.test.mjs

# test browser desktop + mobile emulato (9 test × 2 progetti = 18 run)
cd tools/quality
npx playwright test e2e/audio-editor-pwa.spec.mjs --project=chromium --project=mobile-chromium
```

I test Node coprono modello progetto, scheduling audio e analyser, WAV 16/24-bit, waveform, MP3, sintesi demo deterministica, dizionari EN/IT, struttura HTML/CSS, nodi e materiali del GLB, 36 frame, still, dettagli, service worker e pagina legacy. La spec Playwright verifica shell e lingua/tema, viewer 3D o fallback, asset Blender, demo mix, import, playback, split, undo/redo, regressione ruler scrollato, solo/mute, trim, export WAV/MP3 con focus trap, salvataggio/ripristino, export/import progetto, layout mobile, cache offline e legacy.

## Limiti

- Il rendering offline e l’encoding MP3 avvengono nel browser: file molto lunghi richiedono tempo e memoria; l’export viene renderizzato per intero prima di ritagliare la regione.
- SoundTouch processa i clip con tempo/pitch modificati in memoria all’avvio del playback: clip molto lunghi possono richiedere qualche istante.
- L’import accetta fino a 150 MB per file e i formati decodificabili da `AudioContext.decodeAudioData` del browser (MP3, WAV, OGG, M4A, FLAC, AAC secondo supporto).
- Il viewer Three.js è pensato per desktop con WebGL; su mobile, `saveData` o reduced motion si usa il turntable/still per risparmiare dati e batteria.
- IndexedDB può non essere disponibile in navigazione privata o con storage bloccato: l’app funziona ma il progetto non viene ripristinato al reload.
- La pagina legacy `legacy-audio-editor-pwa.html` è solo un ingresso vetro verso la nuova app.

## Privacy

L’audio viene decodificato, mixato e codificato interamente nel browser con Web Audio, lamejs e SoundTouch vendorizzati. Nessun dato, file o metrica lascia il dispositivo; progetto e sorgenti restano in IndexedDB locale. Anche Three.js, font e GLB sono serviti localmente.
