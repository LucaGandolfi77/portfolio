# Note di lavoro

Per riprendere il lavoro dopo una pausa. Ultimo aggiornamento: 24 dicembre 2026.

## A che punto è

Tutto il giro è percorribile: centro, stazione, Via Emilia, Stirone, campi. Mappa, luci, stagioni, tempo, cartoline,
giri accompagnati, due lingue, uso senza rete. Le prove stanno in `test/` e in `tools/quality/e2e/sottovoce-fidenza.spec.mjs`.

## Come si lavora

- Dati: `node scripts/build-data.mjs` (legge `projects/fidenza-3d` e le altre fonti già nel repo, non le modifica).
- Modelli: `cd blender && blender -b --factory-startup -P landmarks.py -- duomo` (anche `life.py -- people`, `bike.py`).
- Superfici: `node scripts/build-textures.mjs`. three.js ridotto: `MODULES=… node scripts/vendor.mjs`.
- `window.sottovoce` nella pagina dà lo stato (`.s`) e sposta la bici (`.put`, `.mood`, `.ride`).
- Indirizzi di prova: `?p=porta&s=winter&t=morning&w=fog&lang=en`.

## Convenzioni

Metri; x est, z sud; direzione 0 = nord, in senso orario. Nei vertici `aDat` = superficie, seme, luce, parte del corpo.
Formato `.svm` descritto in `blender/kit.py` e `js/render/models.js`.

## Idee aperte

- Il rilievo del terreno: non c'è nei dati del repo. Servirebbe una fonte aperta, da scaricare con il consenso dell'utente.
- Colori veri delle case principali: li può indicare solo chi conosce le strade.
- Provare su un iPhone vero: fluidità, calore, audio, inclinazione.

## Stato al 24 dicembre 2026

Versione 0.1.0 (alpha) completa in locale, non pubblicata. Prove Node, prove Playwright (Chromium da telefono e da desktop,
WebKit) e controlli del repo superati. Restano: titolo definitivo, prova su un iPhone vero, ascolto dei suoni da parte
di una persona, giudizio di chi abita a Fidenza, eventuale rilievo del terreno (richiede uno scaricamento da autorizzare).
