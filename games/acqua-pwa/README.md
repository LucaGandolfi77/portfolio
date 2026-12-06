# ACQUA — L'ingegnere degli acquedotti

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

> Porta l'acqua a una città romana con la sola gravità. Traccia canali lungo il
> terreno, lancia archi sulle valli, scava cunicoli sotto le colline — e leggi
> l'acqua: **la portata è la capacità del tuo segmento peggiore.** Troppo piana
> e ristagna, troppo ripida e il canale si erode.

*L'ingegnere degli acquedotti.* Nessun build step, nessuna dipendenza. L'art è
generata in Blender e caricata come sprite WebP (con fallback procedurale).

**Gioca:** `index.html` da un server statico qualsiasi.

```bash
python3 -m http.server 8080
# apri http://localhost:8080/games/acqua-pwa/
```

---

## La regola unica

**La portata è il minimo delle capacità dei segmenti, non la media.**

`js/hydraulics.js` è il cuore puro e testabile: `computeFlow()` parte dalla
portata della sorgente (con siccità e stagione) e prende il minimo tra tutti i
segmenti. Un solo tratto mal pendato strozza l'intero acquedotto, quindi il
profilo è un puzzle e non una decorazione.

`capFactor(seg)` vale 0.12 sotto pendenza 0.04, 0.55 sotto 0.09, 1 tra 0.09 e
0.35, 0.85 fino a 0.55, poi cala come `max(0.3, 0.75 − (s−0.55)·0.6)`; è scalato
da salute, rotto (×0.1) e decurtato del 50% per unità di ristagno e di erosione.

## I sistemi

| | Regola, come implementata |
|---|---|
| **Degrado** | salute −0.0022/s. Peggio fuori banda: +0.006/s sopra 0.55, +0.004/s sotto 0.05, minimo 0.35. Una pendenza sbagliata distrugge davvero il canale |
| **Siccità** | ogni 50–110 s, 55% di probabilità di 30–55 s a metà portata (più probabile d'estate) |
| **Rotture** | probabilità al secondo che un segmento sotto 0.75 di salute ceda. Riparazione: `40 + len·0.1` |
| **Stagioni** | la portata cambia con la stagione (primavera +15%, estate −20%, autunno 0, inverno −10%) e, prima del castellum, ogni stagione porta una sovvenzione di 300 |
| **La città** | appare solo dopo il castellum. Un nuovo edificio richiede crescita > 11 s, soddisfazione > 0.72 e meno di 24 edifici |
| **Sconfitta** | `demand > 3` e soddisfazione < 0.4 per 45 s (ribellione), o cassa sotto −300 |
| **Terreno** | seed giornaliero da `R2.dailySeed()`, lo stesso per tutti per tutta la giornata |
| **Ripresa** | l'acquedotto in corso viene salvato in `localStorage` e riproposto all'avvio |

## I numeri

Mondo largo 1720, 640 di escursione · giorno = 180 s su 4 stagioni ·
`SOURCE_FLOW 12` · 11 punti di controllo del terreno più jitter · il castellum
deve stare a x ≥ 1000 · pendenza minima 0.018 · costi 1.2 canale / 2.0 arco
/ 3.0 cunicolo per unità, pilastri 0.5 · cassa iniziale 3500, più una
sovvenzione di 300 a ogni stagione finché il castellum non è costruito · 4 tipi
di edificio (domanda 2 / 1 / 1.5 / 5) · punteggio
`floor(totalWater/10 + buildings·20)`.

## Controlli

| Azione | |
|---|---|
| Costruire | trascina sul profilo altimetrico |
| Riparare | tocca un segmento (area dell'etichetta) |
| Aiuto / audio | pulsanti in alto a destra |

## Come è costruito

```
acqua-pwa/
├── index.html
├── styles.css
├── game.js            # terreno, città, rendering, loop
├── arcade.js          # micro-libreria condivisa random2 (R2)
├── js/hydraulics.js   # fisica pura, testata in Node
├── manifest.json
├── sw.js              # service worker versionato
├── assets/            # art Blender (WebP)
├── icons/
└── tests/hydraulics.test.mjs
```

La portata è disegnata come una linea tratteggiata animata il cui offset scala
con `state.flow`, così l'acqua rallenta visibilmente nei tratti peggiori. Il
mondo si adatta automaticamente alla canvas; le etichette delle pendenze sono in
spazio schermo per restare leggibili anche su telefono.

## Salvataggio

`localStorage["acqua-best"]` per il record e `localStorage["acqua-save-v1"]` per
la partita in corso (nodi, segmenti, edifici, cassa, anno, stagione, terreno).
La partita viene salvata ogni 5 s, dopo ogni costruzione/riparazione e alla
chiusura della pagina. Una nuova partita cancella il salvataggio.

## Test

```bash
node --test games/acqua-pwa/tests/hydraulics.test.mjs
```

## Grafica

Gli asset sono generati da `tools/blender/acqua_assets.py` (dalla root):

```bash
blender -b --factory-startup --python tools/blender/acqua_assets.py -- all
```

## Copyright & licenza

**© 2026 Luca Gandolfi.** Codice sotto licenza **MIT**.
Base originale: [random2/acqua-pwa](https://github.com/LucaGandolfi77/random2/tree/main/acqua-pwa).
