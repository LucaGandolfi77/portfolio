# Fruit Eater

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

Catch falling fruits with your mouth using MediaPipe FaceMesh!

## Features

- **2D Emoji Mode**: classic falling emoji fruits (`🍎 🍌 🍇 🍊 🍓 🍒 🍑 🍍 🥝 🍉`) with MediaPipe FaceMesh lip & face oval tracking, mouth center indicator, and rising `+10` score popups.
- **3D Blender Mode**: toggleable 3D mode rendering 10 stylized 3D fruits sculpted in Blender (`blender/make_fruits.py` → `models/fruits.glb`) via Three.js with real-time tumbling, studio lighting, and depth.
- **Camera Controls**: front/rear camera switching with automatic mirroring and counter-mirrored score popups, plus Best Score persistence and Restart.
