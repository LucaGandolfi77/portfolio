# Fidenza 3D

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Fidenza ricostruita in Blender a partire dai dati di OpenStreetMap e mostrata come un plastico da
sorvolare, dal telefono o dal computer: il centro storico, i quartieri, la periferia fino alle
frazioni vicine, con negozi e locali. Funziona anche offline.

Apri: <https://lucagandolfi77.github.io/portfolio/projects/fidenza-3d/>

## Cosa c'è

- **Circa 4.900 edifici** su un'area di circa 7,5 × 6,5 km. Nel centro e nei quartieri (2.800) l'altezza
  è misurata dalla Regione; in periferia viene dai piani indicati su OpenStreetMap o, se mancano, dal tipo
  di edificio, quindi è una stima. Tetti a padiglione con gronda e zoccolo; capannoni a tetto piano.
- **Strade** con le larghezze vere, piazze pedonali, ciclabili, parchi, campi sportivi, parcheggi,
  ferrovia con i marciapiedi della stazione, il torrente Stirone e **3.000 alberi**.
- **Modellati a mano:** il Duomo di San Donnino (facciata con torri, portali, protiro, rosone e
  abside), la Porta di San Donnino con i merli e la facciata del Teatro Magnani.
- **Oltre 300 luoghi:** i 22 principali con una scheda scritta a mano (il volo verso Duomo, Porta e
  Teatro li inquadra di fronte), circa 140 negozi, 70 tra bar e ristoranti, servizi, scuole, hotel e i
  nomi di quartieri e frazioni. Le schede di negozi e locali mostrano indirizzo, orari, telefono e sito
  quando OpenStreetMap li conosce.
- **Tende colorate** sulle facciate di negozi, bar e ristoranti, così le vie commerciali si leggono dall'alto.

## Comandi

| | Telefono | Computer |
|---|---|---|
| Spostarsi | un dito | trascina |
| Ruotare e inclinare | due dita | tasto destro |
| Ingrandire | pizzica | rotella |

- **📍 Luoghi:** l'elenco, con la ricerca (per nome, tipo o via) e i filtri «Da vedere», «Negozi»,
  «Mangiare e bere», «Servizi», «Tutto». Il filtro scelto vale anche per i segnaposti sulla mappa.
- **🏠 Centro:** torna alla vista iniziale sul centro storico.
- **🛰️ Dall'alto:** vista dritta dall'alto, come una mappa.
- **N** in alto a destra: la bussola. Toccala per rimettere il nord in alto.

## Come è fatto

```
OpenStreetMap (Overpass)        scripts/fetch-osm.mjs   → data/osm-raw.json (non tracciato)
+ mappa di Borgo (altezze DBTR)  scripts/build-data.mjs  → data/fidenza-city.json
        │  blender/build_city.py  (Blender 5.x, anche dal MCP)
        ▼
blender/fidenza.blend, *.raw.glb  (non tracciati)
        │  scripts/pack.mjs       (gltfpack: meshopt, posizioni float)
        ▼
models/fidenza.glb (centro e luoghi, ~3,6 MB) → poi models/fidenza-periferia.glb (~1,5 MB)
```

- Il centro si apre subito; la periferia arriva dopo, mentre si esplora già.
- Ogni superficie ha il suo colore nei vertici: tutta la città usa **un materiale**; gli edifici sono
  divisi in riquadri (500 m nel centro, 1 km in periferia) che three.js scarta quando sono fuori vista.
- Strade, aree e acqua stanno a quote diverse di 4 cm, così non si sovrappongono.
- Il sole segue la vista e le ombre si allargano quando ci si allontana. La scena si ridisegna
  solo quando qualcosa si muove, per non scaricare la batteria.
- I luoghi sono oggetti vuoti `poi_<id>` nella scena di Blender, con nome, categoria, indirizzo e
  orari; i testi dei 22 luoghi principali, le categorie e i nomi italiani dei tipi di negozio sono in
  `js/places.js`.

### Ricostruire

```bash
node projects/fidenza-3d/scripts/fetch-osm.mjs      # solo per aggiornare i dati (server lenti: riprende da solo)
node projects/fidenza-3d/scripts/build-data.mjs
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
