# 🎬 Streaming — Liquid Glass Cinema

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-30

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Browser per film liberi e archivi pubblici di **Internet Archive**, con player
integrato, coda, preferiti, cronologia con ripresa, URL diretti/YouTube e
un'interfaccia **Liquid Glass** completata da un modello 3D **Blender** in
vetro liquido: **Cinema Prism Mk II**, visibile in tempo reale con Three.js
oppure con turntable pre-renderizzato.

Solo contenuti pubblici: nessun upload, nessuna registrazione, nessun tracking.

## ✨ Novità 0.3.0 — Cinema Prism Mk II

- **Cinema Prism Mk II (Blender 5.3)**: modello 3D originale arricchito con
  fascio di proiezione volumetrico, 6 razze della bobina, 3 card di pellicola,
  3 biglietti del cinema e 16 moti di polvere luminosi, esportato in
  `models3d/cinema-prism.glb` e renderizzato in:
  - `assets/cinema/hero.webp` (1600×1000) + `assets/cinema/og.webp` (1200×630,
    usata anche come immagine Open Graph);
  - **5 still di stato** trasparenti (`state-idle`, `state-searching`,
    `state-playing`, `state-paused`, `state-error`);
  - **3 dettagli** (`detail-reel`, `detail-lens`, `detail-marquee`);
  - **36 frame** per il turntable interattivo (`assets/cinema/turntable/`);
  - **11 icone vetro** per le collezioni (`assets/cinema/categories/`);
  - icone PWA 192/512/maskable/apple + favicon SVG rigenerate da
    `assets/cinema/icon-source.png`.
- **Stage dal vivo con Three.js locale**: nella hero il modello GLB viene
  animato in WebGL (bobina, marquee, fascio, play, card, biglietti e polvere)
  con orbita via drag e frecce, stati di colore `idle/searching/playing/paused/error`
  e pulsazione sulla riproduzione. Solo GPU hardware su desktop; su mobile,
  SwiftShader, `prefers-reduced-motion` o `saveData` resta il turntable a 36
  frame (con still di stato per ricerca/errore). Three.js e GLTFLoader sono
  vendorizzati in `vendor/`, nessuna CDN.
- **Player più completo**: selezione automatica di **fino a 4 sorgenti video**
  per ogni film, selettore sorgente manuale, **fallback automatico** sulla
  sorgente successiva in caso di errore mantenendo la posizione, prompt di
  **ripresa** (“Riprendi da …” / “Ricomincia”), **modalità teatro**, PiP e
  fullscreen con stato sincronizzato, Media Session con `seekto` e
  `setPositionState`, toggle **autoplay** persistente.
- **Libreria e scoperta**: rail **Continua a guardare**, **ricerche recenti**
  (max 6, con pulizia), barre di avanzamento nella cronologia, deep link
  `?url=` per URL diretti e YouTube, navigazione delle tab con frecce/Home/End,
  focus restituito dopo i dialoghi.
- **Design system rifinito**: font locali Inter + Cormorant Garamond (nessun
  font remoto), set di **icone SVG** al posto delle emoji, tema chiaro/scuro,
  target ≥ 44px, z-index e focus ring coerenti, `body.is-theater` per il
  cinema a schermo pieno.
- **Storage v3** (`pf.streaming.save.v3`): migrazione automatica da v2 e v1,
  sanitizzazione, sorgenti multiple, ricerche recenti, impostazione autoplay,
  cache quota-safe invariata.
- **PWA v0.3**: service worker versionato con shell, moduli, vendor Three.js,
  font locali, GLB, 5 still, 3 dettagli, 36 frame e 11 icone categoria.

## 🎮 Funzionalità

- **Collezioni curate**: Trending, Documentari, Prelinger Archives, Film
  classici, Cartoni, NASA, Cinegiornali, Concerti, Scienza, Film muti, Italia.
- **Ricerca e filtri**: ricerca libera, filtro pubblico dominio
  (`licenseurl:*publicdomain*`), anno da/a, ordinamento per settimana/mese/sempre/
  recenti/titolo, paginazione “Carica altri” fino a 200 risultati, cache 10 minuti.
- **Player**: video diretti (mp4/webm/ogv/mov) e YouTube privacy-friendly
  (`youtube-nocookie.com`), Media Session, Picture-in-Picture, fullscreen,
  velocità, volume persistente, ripresa dalla posizione salvata, coda con
  next/prev, autoplay dell’elemento successivo, theater mode.
- **Libreria locale**: preferiti, coda, cronologia con posizione salvata e
  progress bar, continua a guardare, conferme modali accessibili, tutto in
  `localStorage` (`pf.streaming.save.v3`).
- **Deep link e condivisione**: `?q=…&cat=…&id=…&url=…` sincronizzati con
  l’URL, copia link/condivisione nativa.
- **PWA offline**: service worker versionato con shell, moduli, vendor, font,
  modello GLB, still, 36 frame e 11 icone; manifest con icone any/maskable;
  tema e lingua gestiti dal Project Shell condiviso.
- **Accessibilità**: skip link, landmark e un solo `<h1>`, ruoli tab/panel con
  roving tabindex, `aria-pressed`, focus visibile, target ≥ 40–44px,
  `prefers-reduced-motion`, focus trap/restore nei dialoghi.

## 🧊 Modello 3D e pipeline Blender

```bash
# rigenera modello, hero, still, dettagli, 36 frame e icone categorie (Blender 5.3, Cycles CPU)
blender -b -P projects/streaming/blender/build_cinema_prism.py

# solo le icone delle categorie / solo OG / anteprima veloce
blender -b -P projects/streaming/blender/build_cinema_prism.py -- --icons-only
blender -b -P projects/streaming/blender/build_cinema_prism.py -- --og-only
blender -b -P projects/streaming/blender/build_cinema_prism.py -- --quick

# icone PWA + Open Graph con testo (richiede Pillow)
python3 projects/streaming/tools/make_icons.py
```

Lo script `blender/build_cinema_prism.py` costruisce tutto da zero, senza asset
esterni: corpo in vetro spesso con bevel, pannello navy, schermo con triangolo
play e halo, fascio di proiezione, striscia pellicola, bobina con 6 razze e
anello luminoso, lente, pulsanti, 11 lampadine marquee, 3 card di pellicola,
3 biglietti, 16 moti di polvere e gocce di vetro. Esporta il GLB con materiali
fisici (trasmissione, IOR, coat, emissioni) e converte i render PNG in WebP con
`cwebp`. I file generati sono inclusi nel progetto: Blender serve solo per
rigenerarli.

| Output | Uso |
| --- | --- |
| `models3d/cinema-prism.glb` | modello 3D per lo stage Three.js, incluso nella cache offline |
| `assets/cinema/hero.webp` | sfondo hero + base per Open Graph |
| `assets/cinema/og.webp` · `icons/og-image.png` | immagine Open Graph 1200×630 |
| `assets/cinema/state-*.webp` | 5 still di stato del player e degli stati vuoti |
| `assets/cinema/detail-{reel,lens,marquee}.webp` | dettagli del modello nella hero |
| `assets/cinema/turntable/cinema-00..35.webp` | 36 frame del turntable interattivo |
| `assets/cinema/categories/<id>.webp` | 11 icone vetro delle collezioni |
| `assets/cinema/icon-source.png` | still trasparente per la generazione icone |
| `icons/*.png`, `icon.svg` | icone PWA any/maskable/apple e favicon |

## 🏗️ Architettura

```
streaming/
├── index.html · manifest.webmanifest · icon.svg · sw.js · version.json
├── css/app.css                  design system Liquid Glass + responsive + theater
├── js/
│   ├── config.js                API, collezioni, sort, costanti, stringhe EN/IT
│   ├── i18n.js                  sync lingua col Project Shell
│   ├── storage.js               profilo v3, migrazione v2/v1, cache quota-safe
│   ├── api.js                   query builder, normalizzazione, multi-sorgente, URL Archive/YouTube
│   ├── cinema.js                turntable frame-by-frame vanilla + still di stato
│   ├── stage.js                 stage adattivo: viewer Three.js o fallback turntable/still
│   ├── viewer3d.js              scena Three.js locale con GLB, animazioni e stati
│   ├── glass.js                 rifrazione SVG Chromium con feature detection
│   ├── player.js                video/YouTube, transport, sorgenti, resume, teatro, PiP
│   ├── ui.js                    card, libreria, continua a guardare, recenti, dialoghi
│   └── main.js                  bootstrap, ricerca, player, libreria, URL state
├── vendor/                      Three.js + GLTFLoader/BufferGeometryUtils (MIT, locale)
├── fonts/                       Inter + Cormorant Garamond (OFL, locali)
├── blender/build_cinema_prism.py  pipeline Blender headless Mk II
├── models3d/cinema-prism.glb
├── assets/cinema/               hero, og, 5 still, 3 dettagli, 36 frame, 11 icone categoria
├── icons/                       icone PWA + og-image
├── tools/make_icons.py          icone + OG da render Blender (Pillow)
├── tools/check-links.mjs        verifica link interni + endpoint live
└── tests/                       logic-test, structure, persistence
```

## 🔗 Fonti e link verificati

Endpoint usati dall’app (nessuna CDN, nessun font remoto):

- [Internet Archive Advanced Search API](https://archive.org/advancedsearch.php) — ricerca (`output=json`, CORS `*`)
- [Internet Archive Metadata API](https://archive.org/metadata/) — selezione dei file video
- [Internet Archive Download](https://archive.org/download/) · [Details](https://archive.org/details/movies) · [Thumbnail service](https://archive.org/services/img/)
- [YouTube privacy-enhanced embeds](https://support.google.com/youtube/answer/171780) — solo per URL YouTube incollati dall’utente

Verifica automatica di link interni ed endpoint:

```bash
node projects/streaming/tools/check-links.mjs          # interno + live
node projects/streaming/tools/check-links.mjs --offline # solo link interni
```

## 🧪 Test

```bash
node projects/streaming/tests/logic-test.mjs
node --test projects/streaming/tests/structure.test.mjs projects/streaming/tests/persistence.test.mjs
cd tools/quality && npx playwright test e2e/streaming.spec.mjs   # desktop + mobile
```

## Note

- I contenuti arrivano da Internet Archive: nessun file è ospitato in questo
  repository. Il filtro “pubblico dominio” si basa sui metadati caricati dagli
  utenti: verifica sempre i diritti prima del riuso.
- La ricerca richiede rete; offline restano disponibili shell, Blender asset e
  l’ultima ricerca in cache. I video già avviati possono riprendere dalla
  posizione salvata quando il file è ancora raggiungibile.
