# People Simulator 3D — A Living Model of the USA

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Osservatorio **local-first** di una giornata negli Stati Uniti: tre coorti di popolazione (studenti 0–17, lavoratori 18–64, anziani 65+) con mix orari, 13 attività, 6 eventi iniettabili e metriche emergenti. Il cuore visivo è una **mappa 3D dei 51 stati costruita con Blender 5.3.1** e renderizzata con **Three.js locale**, dentro un’interfaccia **Liquid Glass** completa con Project Shell, tema chiaro/scuro, **IT/EN** e **PWA offline**. Nessun account, nessun tracciamento, nessuna risorsa esterna.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/people-simulator/
```

1. La mappa 3D mostra gli Stati Uniti: **l’altezza di ogni stato è proporzionale alla popolazione**, il **colore** all’attività dominante in quel momento (fuso orario, weekend e pausa pranzo inclusi).
2. Trascina per orbitare, usa rotella/pinch o i pulsanti per lo zoom, clicca uno stato (o sceglilo dal menu) per isolarlo; il pannello mostra popolazione, densità, PIL, reddito mediano e ora locale.
3. Usa **Play/Pausa**, velocità `1×/4×/20×/60×`, `+1 ora`, `+1 giorno` o clicca una cella della timeline per saltare avanti nel tempo.
4. Scegli un **evento** (neve, ondata di caldo, festività, game day, blackout) o applicalo dallo **Scenario editor**; confronta due regioni con **Compare**; salva gli stati con la stella nei **Preferiti**.
5. Tema chiaro/scuro e lingua IT/EN sono gestiti dal **Project Shell**; tutto resta nel browser.

## Modello a coorti

La logica pura è in `js/model.js` e `js/engine.js`, testabile senza DOM:

- **51 regioni** (50 stati + DC) con popolazione, PIL, reddito mediano, superficie, densità e fuso orario; dati vendoriati in `js/config.js`.
- **3 coorti** (22% / 63% / 15%) con profili notte/mattina/giorno/sera/tarda; weekend, pausa pranzo `12–13` e orario scolastico modificano i mix.
- **13 attività**: sonno, lavoro, scuola, viaggio, casa, faccende, tempo libero, shopping, pasti, cura personale, civico/religioso, sport, pensionamento.
- **6 eventi** con moltiplicatori sulle transizioni: `snow` (scuola −40%, viaggi −15%, casa +25%), `heat`, `holiday` (lavoro −45%, tempo libero +25%, shopping +15%), `gameday`, `blackout`, `none`.
- **Metriche** 0–100: felicità, traffico, consumo energetico, produttività, debito di sonno.
- **Motore** `Simulator`: orologio simulato (parte alle 17:00), play/pausa, velocità, `step`, `stepDay`, `setTime`, `jumpTo`, `setEvent`, `recompute`, hook `onChange`.
- **Finestra 24h**: `hourlySeries` restituisce 24 campioni orari con mix, metriche, attività dominante e timestamp ISO.

## 3D con Blender

- `blender/build_models.py` (Blender 5.3.1) legge il TopoJSON vendoriato `data/us-states-10m.json`, decodifica gli archi, proietta in stile Albers USA (con inset Alaska e Hawaii) e costruisce:
  - `models/people.glb`: `PeopleRoot`, `UsaBoard` e `BoardBase` (piastra arrotondata con bordo), **51 mesh** `State_<ABBR>` estrose con altezza log-popolazione, 51 materiali `State_*`, e `SelectorRing` (anello toro dorato per lo stato selezionato);
  - render `blender/renders/hero.png` e `blender/renders/icon.png` con palette vetrosa e luci cyan/violet/ambra.
- `tools/make_icons.py` converte i render in `assets/hero.webp`, genera icone PWA 192/512/maskable, apple-touch 180, OG image 1200×630 e `icon.svg` vettoriale (silhouette USA semplificata + anello + punti coorte).
- `js/renderer3d.js` (`MapScene`) carica il GLB con Three.js locale (`vendor/`):
  - aggiorna i colori degli stati dal mix corrente (`mixColor`), evidenzia hover e selezione, solleva lo stato selezionato e posiziona `SelectorRing`;
  - orbita con drag, pinch, rotella, frecce, Home, `+/-`, pulsanti zoom/reset; raycast per hover tooltip e click;
  - atmosfera reattiva agli eventi (luci e particelle per neve, caldo, festività, game day, blackout);
  - `prefers-reduced-motion`, resize, dispose e caricamento con fallback.
- **Fallback 2D**: se WebGL non è disponibile (o il GLB fallisce) `js/geo.js` costruisce la mappa SVG coropleta con D3 + TopoJSON vendoriati, zoomabile e cliccabile, con gli stessi dati e controlli.

## Interfaccia Liquid Glass

- **Project Shell** con titolo, navigazione, preferiti, condivisione, lingua EN/IT (`data-languages="en,it"`) e tema chiaro/scuro sincronizzati.
- Pannelli vetro con bordo prismatico, sheen al puntatore, rifrazione SVG progressiva su Chromium desktop, aurora cyan/violet/pink, grana soffice.
- Iconografia SVG locale (sprite in `index.html`): 13 attività, 6 eventi, 3 coorti, metriche e controlli; nessuna emoji come icona di gioco.
- **Stage 3D** con HUD ora locale/fuso, selettori stato/evento, badge evento, badge “Blender 3D · 51 stati”, zoom/reset, hint e pannello stato.
- **Toolbar** con play/pausa, velocità, +1 ora, +1 giorno, confronto, scenario e preferiti a chip.
- **Card**: Live pulse (attività dominante, donut, popolazione, evento), classifica 13 attività, metriche live + sparkline felicità 24h, demografia coorti, timeline 24 ore cliccabile.
- **Modali** accessibili (focus trap, Escape, click backdrop, ripristino focus): Come funziona con scorciatoie, Confronta stati (due menu + metriche e attività affiancate), Inietta evento (6 card con effetti).
- Scorciatoie: `Spazio` play/pausa, `F` +1 ora, `D` +1 giorno, `Home` reset vista, frecce per orbitare quando il canvas è focalizzato.
- Responsive da 320 px, target touch ≥ 44 px, nessun overflow orizzontale, `prefers-reduced-motion` rispettato.

## Dati locali

- Chiave unica `pf.people.save.v1` (versione 2): `{ version, settings: { wpm, speed, event, theme, lang }, favorites, scenarios, lastState }`.
- Normalizzazione tollerante: velocità solo `1/4/20/60`, eventi noti, preferiti validi deduplicati (max 20), scenari sanitizzati (max 12), `lastState` valido o `null`.
- Migrazione automatica da profili legacy senza `version`; lingua letta da `pf.lang`, `site_lang`, `pf.people.lang`, `lang` con fallback a `navigator.language`.

## PWA offline

- `manifest.webmanifest` con icone proprie, `display: standalone`, `start_url`/`scope` relativi.
- `sw.js` con blocco versionato (`people-simulator`, `0.2.0`), `BASE` relativo, precache di shell, CSS, 13 moduli JS, Three.js locale, D3/TopoJSON, GLB, dati, WebP, icone, OG e asset condivisi; strategia network-first con fallback cache e cleanup circoscritto al prefisso dell’app e alle cache legacy `pf-people-shell-*`.

## Test

```bash
# unit test Node (modello, motore, storage, i18n, struttura/GLB/PWA)
node --test projects/people-simulator/tests/*.test.mjs
node scripts/run-tests.mjs projects/people-simulator

# E2E Playwright (desktop + mobile, 3D, fallback 2D, legacy, offline)
cd tools/quality
npx playwright test e2e/people-simulator.spec.mjs --reporter=line --trace=off
```

## Struttura

```text
projects/people-simulator/
├── index.html · manifest.webmanifest · sw.js · icon.svg · version.json
├── css/app.css
├── js/
│   ├── config.js       51 stati, attività, coorti, eventi, dizionari EN/IT
│   ├── i18n.js         sync Project Shell, locale, applyStatic
│   ├── storage.js      pf.people.save.v1, normalizzazione, preferiti, scenari
│   ├── rng.js          RNG deterministico
│   ├── model.js        coorti, mix orari, metriche, serie 24h, helper
│   ├── engine.js       Simulator fixed-step
│   ├── geo.js          mixColor, topologia, mappa SVG 2D di fallback
│   ├── charts.js       barre attività, donut, sparkline, strip 24h
│   ├── icons.js        helper SVG sprite
│   ├── renderer3d.js   MapScene Three.js, GLB, luci, particelle, camera
│   ├── glass.js        sheen e rifrazione SVG
│   ├── ui.js           card, modali, controlli, tooltip, toast
│   └── main.js         orchestrazione, loop, scena, API debug
├── blender/
│   ├── build_models.py generatore GLB + render hero/icon
│   └── renders/        hero.png, icon.png
├── models/people.glb
├── assets/hero.webp
├── data/us-states-10m.json
├── icons/              icone PWA, apple-touch, og-image.png
├── tools/make_icons.py
├── vendor/             three.module.js, three-addons, d3.min.js, topojson.min.js, licenze
└── tests/              model, engine, storage, i18n, structure (+ legacy logic-test)
```

## Crediti e licenza

- Modello 3D e render generati proceduralmente con Blender 5.3.1.
- Three.js incluso localmente (licenza MIT in `vendor/LICENSE-three.txt`); D3 e TopoJSON vendoriati localmente; geometrie US TopoJSON incluse nel progetto.
- Nessun font o asset remoto: il progetto funziona interamente offline su hosting statico.
