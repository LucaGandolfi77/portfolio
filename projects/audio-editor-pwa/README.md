# Audio Editor — Liquid Glass Studio

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-28

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Editor audio multi-traccia con interfaccia **liquid glass** e una console 3D in vetro generata con **Blender 5.3**. Importa file audio, taglia e disponi le clip sulla timeline, regola volume, fade, tempo, tonalità, EQ, filtri, riverbero e compressore, poi esporta WAV o MP3. Tutto avviene nel browser: nessun upload, nessun server, nessun CDN.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/audio-editor-pwa/index.html
```

1. Trascina un file audio nella scena oppure premi **Importa audio**.
2. Seleziona una clip sulla timeline per modificarla nell'**Ispettore**; seleziona una traccia per volume, pan, EQ e filtri.
3. Trascina sulla riga del tempo per selezionare una regione; premi **Esporta selezione…** per renderizzare solo quella.
4. Il progetto e i file sorgente vengono salvati automaticamente in IndexedDB su questo dispositivo.

## Funzionalità

- **Interfaccia liquid glass completa**: Project Shell condivisa, temi **Midnight Glass** e **Opal Glass**, sfondo aurora, pannelli in vetro con sheen, bordo iridescente e rifrazione SVG progressiva su Chromium desktop; icone SVG coerenti.
- **Modello 3D Blender**: console **Audio Prism** in vetro spesso con waveform 3D, playhead luminoso, tessere traccia fluttuanti, manopola master e nucleo liquido. Export `models3d/audio-prism.glb`, 24 frame di turntable, 4 still di stato, hero, immagine Open Graph e icone PWA.
- **Turntable interattivo**: nello stato vuoto su desktop il modello si trascina per ruotarlo (anche con le frecce da tastiera) e ruota lentamente a riposo; su mobile, con `prefers-reduced-motion` o senza frame mostra lo still Blender. Nessun WebGL obbligatorio.
- **Deck di stato**: durante playback, rendering/export ed errori la console compatta nel transport mostra lo still corrispondente e un micro-equalizer animato.
- **Timeline multi-traccia**: import multiplo, waveform, drag & drop, trim con snap alla griglia, split al playhead, selezione regione, zoom 8–220 px/s, scroll sincronizzato fra tracce e timeline, playhead e regione.
- **Editing e annulla**: Undo/Redo (fino a 60 snapshot), duplicazione ed eliminazione clip/tracce con conferma, rinomina tracce, nome progetto editabile.
- **Effetti**: volume, fade in/out, tempo 0.5–2× e pitch ±12 semitoni indipendenti (SoundTouch vendorizzato), EQ 3 bande per traccia, passa-alto/passa-basso, invio riverbero, EQ master, riverbero a convoluzione con impulso generato, compressore.
- **Solo/Mute corretti**: il mute effettivo è `muted || (anySolo && !solo)` sia nel playback live sia nel render offline; lo stato scelto dall'utente non viene più alterato.
- **Export**: WAV 16/24-bit o MP3 128/192/256/320 kbps, intero progetto o regione selezionata, 44.1/48 kHz; progress reale, encoding MP3 asincrono annullabile, nomi file derivati dal progetto.
- **Persistenza locale**: autosave in IndexedDB (progetto + blob audio), flush su `pagehide`/tab nascosta, ripristino al reload, export/import progetto JSON con audio incorporato in base64, pulizia asset orfani.
- **PWA offline**: service worker network-first per la shell (con fallback cache) e precache di shell, moduli condivisi, vendor, GLB, still e 24 frame; manifest e icone any/maskable.
- **Accessibilità e i18n**: EN/IT completi, `<h1>` e landmark, skip link, focus trap e ripristino del focus nella modale export, `aria-label`/`aria-pressed`, focus visibile, target principali ≥44 px, `prefers-reduced-motion`.

## Modello 3D e pipeline Blender

```bash
# una volta sola (macOS): Blender 5.3.1 con CLI inclusa
brew install --cask blender
blender --version

# rigenera modello, turntable, still, hero e Open Graph
blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py

# anteprima veloce in una cartella temporanea
blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --quick

# solo immagine Open Graph 1200×630
blender -b -P projects/audio-editor-pwa/blender/build_audio_prism.py -- --og-only

# icone PWA e Open Graph PNG dagli asset Blender (richiede Pillow)
python3 projects/audio-editor-pwa/tools/make_icons.py
```

Lo script `blender/build_audio_prism.py` costruisce tutto da zero, senza asset esterni: lastra in vetro con bevel, pannello interno navy, copertura in vetro, 23 barre waveform con materiali emissivi ciano/viola/corallo/menta, playhead con alone e marker a diamante, tre tessere traccia in vetro, manopola master con anello luminoso, gocce di vetro e sfondo gradiente. Usa Cycles CPU con denoise, luci area colorate e AgX; esporta il GLB con i materiali fisici (trasmissione, IOR, coat, emissioni) e converte i render in WebP con `cwebp` (fallback PNG se assente). I file generati sono inclusi nel progetto: Blender serve solo per rigenerarli.

| Output | Uso |
| --- | --- |
| `models3d/audio-prism.glb` | modello 3D riutilizzabile, incluso nella cache offline |
| `assets/audio/turntable/audio-prism-00..23.webp` | 24 frame trasparenti per il turntable desktop |
| `assets/audio/state-idle.webp` | still a riposo, fallback mobile e base per le icone |
| `assets/audio/state-playing.webp` | still durante la riproduzione |
| `assets/audio/state-rendering.webp` | still durante export, elaborazione tempo/pitch e dialogo export |
| `assets/audio/state-error.webp` | still per errori di export/import |
| `assets/audio/hero.webp` | render di riferimento del modello |
| `assets/audio/og.webp` | immagine Open Graph 1200×630 |
| `icons/*.png`, `icon.svg` | icone PWA any/maskable/apple, Open Graph PNG e favicon |

## Architettura

```
audio-editor-pwa/
├── index.html · style.css · manifest.webmanifest · icon.svg · sw.js
├── blender/build_audio_prism.py   pipeline Blender 5.3 headless
├── models3d/audio-prism.glb       modello procedurale
├── assets/audio/                  turntable, still, hero, og
├── icons/                         icone PWA generate dagli asset Blender
├── tools/make_icons.py            compositing icone con Pillow
├── js/
│   ├── i18n.js                    dizionari EN/IT e sync Project Shell
│   ├── glass.js                   sheen + rifrazione SVG progressiva
│   ├── stage.js                   turntable Blender e still di stato
│   └── app.js                     controller: timeline, audio, export, UI
├── project.js                     modello puro (clip, split, normalize, solo)
├── audio.js                       grafo Web Audio, scheduling, render offline
├── wav.js · mp3.js                encoder WAV 16/24 e MP3 (lamejs)
├── waveform.js                    picchi e disegno waveform
├── store.js                       persistenza IndexedDB progetto + asset
├── st-global.js                   bootstrap SoundTouch + promise di ready
├── vendor/                        lame.min.js, soundtouch.min.js
└── tests/                         test Node (modello, audio, WAV, i18n, struttura)
```

I moduli `project.js`, `audio.js`, `wav.js`, `mp3.js`, `waveform.js` e `store.js` sono UMD senza DOM: la logica di timeline, scheduling ed encoding è testabile in Node. `app.js` è un modulo ES che orchestra DOM, Web Audio, IndexedDB e la scena Blender.

## Come funziona

- **Playback**: il grafo Web Audio ricostruisce tracce e clip a ogni play/seek; `scheduleClips` programma le sorgenti e applica fade/volume. I clip con tempo o pitch diversi da 1× vengono pre-processati con SoundTouch (`window.__soundTouchReady`) e il loro offset nel buffer processato viene calcolato in tempo sorgente/tempo.
- **Export offline**: `OfflineAudioContext` renderizza l'intero progetto (o la regione), poi `sliceBuffer` estrae l'intervallo richiesto; WAV viene codificato in modo sincrono, MP3 in chunk asincroni che cedono il thread per aggiornare la progress bar e restare annullabile.
- **Persistenza**: il progetto serializzato e i metadati degli asset stanno in `project`, i blob audio in `assets` nello stesso database IndexedDB. Il restore decodifica i blob in memoria; il salvataggio progetto esporta anche l'audio in base64.
- **Solo/Mute**: ogni traccia conserva il proprio `muted`; il solo non modifica gli altri flag. `applyTrackParams` e il render offline calcolano il silenziamento effettivo.
- **Ruler**: le coordinate puntatore usano la `getBoundingClientRect()` del canvas già compensata dallo scroll orizzontale; la riga del tempo resta sticky in verticale.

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

## Test

```bash
# test Node dell'app
node --test projects/audio-editor-pwa/tests/*.test.mjs

# test browser (desktop + mobile emulato)
npx playwright test tools/quality/e2e/audio-editor-pwa.spec.mjs --project=chromium --project=mobile-chromium
```

I test Node coprono modello progetto (split, trim, snap, normalizzazione, solo/mute), scheduling audio (buffer processati tempo/pitch, fade, solo/mute, master, slice, impulso), WAV 16/24-bit, waveform, MP3, dizionari EN/IT, struttura HTML/CSS, asset Blender, service worker e pagina legacy. La spec Playwright verifica stato vuoto e turntable, temi/lingue, import, playback, split, undo/redo, regressione ruler scrollato, solo/mute, trim, export WAV/MP3 con focus trap, salvataggio/ripristino e export/import progetto, layout mobile, cache offline e legacy.

## Limiti

- Il rendering offline e l'encoding MP3 avvengono nel browser: file molto lunghi richiedono tempo e memoria; l'export viene renderizzato per intero prima di ritagliare la regione.
- SoundTouch processa i clip con tempo/pitch modificati in memoria all'avvio del playback: clip molto lunghi possono richiedere qualche istante (la console mostra lo stato Rendering).
- L'import accetta fino a 150 MB per file e i formati decodificabili da `AudioContext.decodeAudioData` del browser (MP3, WAV, OGG, M4A, FLAC, AAC secondo supporto).
- Il turntable completo è pensato per desktop; su mobile si usa lo still per risparmiare dati e batteria.
- IndexedDB può non essere disponibile in navigazione privata o con storage bloccato: in tal caso l'app funziona ma il progetto non viene ripristinato al reload.
- La pagina legacy `legacy-audio-editor-pwa.html` è solo un ingresso vetro verso la nuova app.

## Privacy

L'audio viene decodificato, mixato e codificato interamente nel browser con Web Audio, lamejs e SoundTouch vendorizzati. Nessun dato, file o metrica lascia il dispositivo; progetto e sorgenti restano in IndexedDB locale.
