# Fidenza 3D

Fidenza ricostruita in Blender a partire dai dati di OpenStreetMap e mostrata come un plastico da
sorvolare, dal telefono o dal computer. Funziona anche offline.

Apri: <https://lucagandolfi77.github.io/portfolio/projects/fidenza-3d/>

## Cosa c'è

- **2.800 edifici**, quasi tutti con l'altezza misurata, tetti a padiglione con gronda e zoccolo; capannoni e
  centri commerciali a tetto piano.
- **Strade** con le larghezze vere, piazze pedonali, ciclabili, parchi, campi sportivi, parcheggi,
  ferrovia con i marciapiedi della stazione, il torrente Stirone e **3.000 alberi**.
- **Modellati a mano:** il Duomo di San Donnino (facciata con torri, portali, protiro, rosone e
  abside), la Porta di San Donnino con i merli e la facciata del Teatro Magnani.
- **22 luoghi** con segnaposto e scheda; il volo verso Duomo, Porta e Teatro li inquadra di fronte.

## Comandi

| | Telefono | Computer |
|---|---|---|
| Spostarsi | un dito | trascina |
| Ruotare e inclinare | due dita | tasto destro |
| Ingrandire | pizzica | rotella |

- **📍 Luoghi:** l'elenco; toccane uno per volarci.
- **🏠 Centro:** torna alla vista iniziale sul centro storico.
- **🛰️ Dall'alto:** vista dritta dall'alto, come una mappa.
- **N** in alto a destra: la bussola. Toccala per rimettere il nord in alto.

## Come è fatto

```
games/borgo-pwa/src/data/fidenza.json   dati OSM già estratti per Borgo
        │  blender/build_city.py        (Blender 5.x, anche dal MCP)
        ▼
blender/fidenza.blend + fidenza.raw.glb  (non tracciati, 25 MB)
        │  scripts/pack.mjs             (gltfpack: meshopt, posizioni float)
        ▼
models/fidenza.glb  ~3,5 MB  →  js/app.js (three.js r186)
```

- Ogni superficie ha il suo colore nei vertici: tutta la città usa **un materiale** e 38 oggetti
  (gli edifici divisi in riquadri di 500 m, che three.js scarta quando sono fuori vista).
- Strade, aree e acqua stanno a quote diverse di 4 cm, così non si sovrappongono.
- Il sole segue la vista e le ombre si allargano quando ci si allontana. La scena si ridisegna
  solo quando qualcosa si muove, per non scaricare la batteria.
- I luoghi sono oggetti vuoti `poi_<id>` nella scena di Blender, con nome e categoria; i testi
  delle schede sono in `js/places.js`.

### Ricostruire

```bash
# in Blender (anche headless)
blender -b --factory-startup --python projects/fidenza-3d/blender/build_city.py
node projects/fidenza-3d/scripts/pack.mjs      # comprime il modello
node projects/fidenza-3d/scripts/vendor.mjs    # rigenera vendor/three.js (solo per aggiornare three.js)
node tools/quality/generate-fidenza-3d-icons.mjs
```

Prove: `tools/quality/e2e/fidenza-3d.spec.mjs`. Hook: `window.__fidenza` (`camera`, `controls`,
`places`, `flyTo`).

## Fonti e licenze

- Mappa: © OpenStreetMap contributors, licenza ODbL 1.0.
- Altezze degli edifici e larghezze delle strade: DBTR © Regione Emilia-Romagna, CC BY 4.0.
- three.js: licenza MIT.
