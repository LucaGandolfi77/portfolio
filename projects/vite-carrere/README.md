# VITE — Le molte vite di Emmanuel Carrère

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

Un'esperienza interattiva letteraria che attraversa 8 opere di Emmanuel Carrère attraverso 8 minigiochi unici.

**Zero dipendenze. Offline-first. Solo lettura e meraviglia.**

## Gioca

Apri `index.html` nel browser, oppure visitalo online dopo il deploy.

## Come funziona

- Apri il libro dalla schermata iniziale e scegli un capitolo dalla mappa.
- Ogni capitolo alterna un racconto breve, una citazione e un minigioco.
- I capitoli si sbloccano in ordine; il Quaderno raccoglie le citazioni e la schermata Obiettivi tiene traccia dei traguardi.
- La lingua si cambia con il pulsante in alto a destra (IT/EN), il tema con l'icona accanto.
- I progressi sono salvati in `localStorage`; dopo la prima visita il service worker rende tutto disponibile offline.

| Capitolo | Opera | Minigioco |
|----------|-------|-----------|
| 1. Il treno per Kotelnitch | La vita come un romanzo russo (2007) | Puzzle — riassembla la foto |
| 2. I baffi | I baffi (1986) | Spot the difference |
| 3. Io sono vivo, voi siete morti | Philip K. Dick (1993) | Swipe — realtà o finzione |
| 4. L'Avversario | L'Avversario (2000) | Tower — rimuovi le bugie |
| 5. Il Regno | Il Regno (2014) | Fragments — ricostruisci il testo |
| 6. Vite che non sono la mia | Vite che non sono la mia (2009) | Gentle — parole di luce |
| 7. Yoga | Yoga (2020) | Breathing — respiro guidato |
| 8. V13 | V13 (2022) | Listening — memoria |

## Tech Stack

- Vanilla JavaScript (IIFE modules, nessun build step)
- CSS custom properties, responsive
- Web Audio API (suoni sintetizzati)
- localStorage per salvataggio e preferenze
- Service Worker (offline-first)
- Web App Manifest (PWA)
- Art generata in Blender (WebP), con fallback tipografico se un asset manca

**Zero dipendenze. Zero build step. Zero supply-chain risk.**

## Struttura

```
vite-carrere/
├── index.html            # Entry point
├── style.css             # Design system
├── sw.js                 # Service Worker
├── manifest.json         # PWA manifest
├── privacy.html          # Privacy policy
├── assets/               # Hero e emblemi dei capitoli (WebP, da Blender)
├── js/
│   ├── data.js           # Contenuti IT (8 capitoli)
│   ├── data.en.js        # Contenuti EN (8 capitoli)
│   ├── i18n.js           # Stringhe UI IT/EN
│   ├── engine.js         # Stato, salvataggi, obiettivi
│   ├── minigames.js      # 8 minigiochi
│   └── ui.js             # Rendering + audio
├── tests/
│   └── engine.test.mjs   # Test Node di motore, salvataggi e dati
└── icons/
    ├── icon.svg
    ├── icon-192.png
    ├── icon-512.png
    └── apple-touch-icon.png
```

## Grafica

L'art è generata da `tools/blender/vite_carrere_assets.py` (dalla root del portfolio):

```bash
blender -b --factory-startup --python tools/blender/vite_carrere_assets.py -- all
```

Produce `assets/hero-book.webp` (la natura morta del frontespizio) e un emblema a sigillo di cera per ciascun capitolo (`assets/emblem-<id>.webp`).

## Sviluppo e test

```bash
# server statico qualsiasi, per esempio
python3 -m http.server 8000

# test del motore e dei contenuti
node --test projects/vite-carrere/tests/engine.test.mjs
```

## Pubblicazione

### Google Play Store (TWA)
```bash
npm install -g @bubblewrap/cli
bubblewrap init --manifest=https://tu-dominio.com/manifest.json
bubblewrap build
# Upload il .aab su Google Play Console
```

### Web PWA
Deploy su Vercel/Netlify. Il service worker gestisce l'offline automaticamente.

## Privacy

VITE non raccoglie dati: tutto resta sul dispositivo. Dettagli in [privacy.html](./privacy.html).

## License

MIT
