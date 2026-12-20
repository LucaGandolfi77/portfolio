# SOLARIS-9: The Last Gardener — Interactive 3D Film Universe

<!-- versioning:start -->
**Versione:** `0.1.1`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-20

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.1`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Interactive 3D animated feature companion app for **SOLARIS-9: The Last Gardener** (*LumenFrame Pictures*, 2027) built with **TypeScript + Vite + Three.js + Blender + WebAudio + Capacitor-ready Native Bridge**.

## Features
- **3D Cast Turntable & Render Lab:** Inspect 5 articulated 3D rigs (*Bramble-7*, *Pip*, *Sentinel-0*, *Aether-Manta*, *Genesis Seed Core*) with 5 render passes (`Final PBR`, `Clay`, `Wireframe`, `UV Grid`, `Exploded Cutaway`), 4 lighting moods, and 3D-to-2D callout pins.
- **Tidally-Locked 3D Planet & 6 Dioramas:** Spin Solaris-9 in 3D and fly into 6 interactive miniature sets with musical Basalt Organ pillars and a Botanical Scanner.
- **Real-Time 60s 3D Teaser Director:** 2.39:1 letterbox teaser with cubic-bezier camera choreography, 24/50/85mm virtual lenses, Free-Cam override, Director Commentary pins, EN/IT subtitles, and procedural WebAudio score.
- **16 Gyro-Tilting GLSL Lenticular Cards:** Cross-fade between 2D Blueprint Sketches and 3D Final Renders via device gyro or pointer drag.
- **Grand-Dome Seat Sightline & Premiere Ticket Studio:** Tap any of 96 curved-dome seats to preview exact eye-level FOV & Acoustic Sweet-Spot score, then export a `1080×1920` Premiere Pass PNG.

## Commands
```bash
npm install
npm run icons
npm run assets
npm test
npm run build
```

## Catalog Registration Snippet (`assets/js/catalog-data.js` → `projectExtras`)
```js
['solaris-9', 'SOLARIS-9: The Last Gardener — 3D Film Universe', 'Interactive 3D movie companion for an original animated sci-fi film: inspect 5 rigs with Clay/Wireframe/Cutaway modes, explore 6 planet dioramas, direct a real-time 60s 3D teaser, and mint holographic Premiere Tickets. Offline PWA (EN/IT).', 'projects/solaris-9/site/index.html', '🌱', 'creative', ['3D', 'Three.js', 'Blender', 'Cinema', 'PWA', 'Offline', 'iPhone']],
```
