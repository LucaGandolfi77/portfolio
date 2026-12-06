# 🪐 Solar System Tracker 3D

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

Il sistema solare in 3D nel browser: posizioni reali dei pianeti calcolate con gli elementi orbitali approssimati del JPL e l'equazione di Keplero, lune dei pianeti, controllo completo del tempo, zoom con focus animato e due scale di distanza (compatta o reale). Funziona offline come PWA statica su GitHub Pages.

## Dati e accuratezza

- Elementi kepleriani JPL (Tabella 1, valida 1800–2050) con le loro variazioni per secolo: `a, e, i, L, ϖ, Ω`.
- Anomalia media corretta `M = L − ϖ` e rotazione completa `Rz(−Ω)·Rx(−I)·Rz(−ω)`.
- Le posizioni sono confrontate con le effemeridi reali **JPL Horizons** (vettori eliocentrici al 2026-01-01) dentro il pannello 🧪 Test: tutti i pianeti sono entro 0,02 UA (Saturno il massimo, 0,0125 UA).
- Fuori dall'intervallo 1800–2050 gli elementi JPL diventano approssimativi.
- Le distanze delle lune nella scena sono schematiche (esagerate per essere visibili), mentre periodi e raggi sono reali.

## Lune incluse

| Pianeta | Lune principali |
| --- | --- |
| Terra | Luna |
| Marte | Phobos, Deimos |
| Giove | Io, Europa, Ganimede, Callisto |
| Saturno | Mimas, Encelado, Teti, Dione, Rea, Titano, Giapeto |
| Urano | Miranda, Ariel, Umbriel, Titania, Oberon |
| Nettuno | Proteo, Tritone, Nereide |
| Plutone | Caronte, Stige, Notte, Cerbero, Idra |

Mercurio e Venere non hanno lune.

## Controlli

- **Tempo:** pausa/ripresa, slider logaritmico da −10 anni/s a +10 anni/s, preset (anche 1 giorno/s, 1 mese/s, 1 anno/s), salti istantanei di ±1 giorno/mese/anno/10 anni, data esatta con selettore, pulsante Oggi e Reset.
- **Tastiera:** `spazio` pausa, `←`/`→` ±1 giorno (`shift` ±1 mese), `↑`/`↓` velocità ×2/÷2, `N` oggi.
- **Vista:** trascina per ruotare, rotella/pizzico per zoom, tocca un pianeta (o la chip in alto) per centrarlo e aprire i dati.
- **Toggles:** Orbite, Nomi, Lune, scala Compatta/Reale.

## Pannello dati

Per ogni pianeta: distanza dal Sole e dalla Terra, velocità orbitale istantanea (vis-viva), raggio, periodo, durata del giorno, numero di lune, massa, fatto curioso e lune principali con raggio e periodo.

## Blender

Il pulsante **🧊 Blender** scarica una scena pronta: pianeti, lune, orbite, anelli di Saturno, materiali procedurali e animazione (un fotogramma = un anno) costruita con gli stessi elementi JPL.

Lo script che la genera è [`tools/blender/solar_system_scene.py`](../../tools/blender/solar_system_scene.py):

```bash
blender -b --factory-startup -P tools/blender/solar_system_scene.py -- \
  --date 2026-12-06 \
  --save projects/solar-system-tracker/assets/blender/solar-system.blend \
  --render projects/solar-system-tracker/assets/blender/solar-system-preview.png \
  --render-close projects/solar-system-tracker/assets/blender/solar-system-inner.png
```

Anteprime: [sistema completo](./assets/blender/solar-system-preview.png) · [sistema interno](./assets/blender/solar-system-inner.png).

## Architettura

```text
projects/solar-system-tracker/
├─ index.html              # app completa (Three.js, dati, UI, test)
├─ assets/vendor/          # Three.js + OrbitControls (offline)
├─ assets/blender/         # scena .blend e anteprime renderizzate
├─ manifest.webmanifest / sw.js / version.json
└─ CHANGELOG.md / README.md
```

Nessun build step: `index.html` contiene l'app, Three.js è servito in locale.
