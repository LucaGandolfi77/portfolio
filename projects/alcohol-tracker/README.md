# AlcoTracker 3D — Tasso Alcolemico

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

Stima **local-first** del tasso alcolemico con il modello farmacocinetico **Widmark + Watson**, bicchiere 3D modellato in **Blender 5.3.1** e animato in **Three.js**, grafico interattivo, timeline trascinabile, profilo locale e **PWA offline** in **IT/EN**. Vietato ai minori di 18 anni. Non sostituisce un etilometro.

## Quickstart

```bash
# dalla root del portfolio
python3 -m http.server 8000
# apri http://localhost:8000/projects/alcohol-tracker/
```

1. Inserisci sesso, peso, altezza, età e metabolismo: l’app stima l’acqua corporea con la formula di Watson e il volume di distribuzione.
2. Scegli l’orario (o premi **Adesso**) e tocca una bevanda; aggiungi un pasto per rallentare l’assorbimento.
3. La dashboard mostra BAC stimato, stato rispetto al limite, stima guida, picco, ora in cui torni sobrio, curva interattiva e il bicchiere 3D.
4. Nella tab **Timeline** trascini bevande e pasti sull’orario, usi le chip con tastiera/touch o il form accessibile “Aggiungi con tastiera”.

## Modello farmacocinetico

Il modello è puro e testabile in `js/model.js`:

- **Etanolo**: `grammi = volume (ml) × ABV (%) / 100 × 0.789` (densità dell’etanolo).
- **Acqua corporea (Watson, 1980)**:
  - uomo: `2.447 − 0.09516 × età + 0.1074 × altezza + 0.3362 × peso`
  - donna: `−2.097 + 0.1069 × altezza + 0.2466 × peso`
  - pavimenti di sicurezza: 30 L (uomo), 23 L (donna).
- **Volume di distribuzione**: `Vd = TBW / 0.8` (frazione acquosa del sangue); `BAC = etanolo nel sangue / Vd` in g/L.
- **Due compartimenti**: stomaco → sangue (assorbimento del primo ordine) → eliminazione epatica a velocità costante `beta` (0.10 lento / 0.15 medio / 0.20 veloce g/L/h).
- **Pasti**: forza 0–1 (`foodFactor` 0.9 → 0.25, 0.8 → 0.5, 0.7 → 0.75, 0.6 → 1), costante di decadimento `tau = 60 + 120 × forza` minuti; la sazietà riduce `ka` da 6/h (vuoto) a 2/h (pieno). Il pasto rallenta l’assorbimento ancora nello stomaco, abbassa e ritarda il picco, non accelera mai lo smaltimento; un pasto dopo l’assorbimento non cambia la curva.
- **Integrazione**: griglia base 15 s con step esatti agli orari delle bevande; picco raffinato con interpolazione quadratica; incroci del limite interpolati e convertiti in date; orizzonte 72 h dopo l’ultimo evento; cap di sicurezza a 4 g/L segnalato (`capped`).
- **Limiti**: 0.5 g/L patente ordinaria (default), 0.0 g/L neopatentati/conducenti professionali, selezionabile nelle impostazioni e applicato a grafico, stato, anello 3D e stima guida.
- **Incroci e finestre**: `firstBelowAfter`, `finalBelowAfter`, `aboveWindows` distinguono la prima discesa, la discesa definitiva e le finestre sopra il limite, comprese le bevande programmate future.

> ⚠️ È una stima: ogni corpo assorbe ed elimina in modo diverso. Non usarla per decidere se guidare. Se hai bevuto, non guidare.

## 3D con Blender

- `blender/build_models.py` (Blender 5.3.1) costruisce proceduralmente:
  - `models/bar.glb`: bicchiere con pareti reali, liquido con origine alla base, superficie, anello del limite, ghiaccio, bottiglia, sottobicchiere, lime, jigger e portachiavi con LED;
  - render `blender/renders/bar.png` e sette thumbnail per le categorie di bevande in `blender/renders/drinks/`.
- `js/renderer3d.js` carica il GLB con Three.js locale (`vendor/`), imposta materiali vetro/liquido dinamici e mappa il BAC su:
  - altezza del liquido (`fill = clamp(bac / 1.0, 0, 1)` con minimo visibile);
  - colore mint → ambra → corallo in base a BAC/limite;
  - posizione e colore dell’anello `LimitRing` sul limite attivo;
  - LED del portachiavi e luce d’ambiente; ghiaccio e superficie animati.
- Camera orbitabile con drag, frecce e Home, reset vista, qualità alta/equilibrata/bassa, pausa quando la tab è nascosta o si passa alla timeline, `prefers-reduced-motion`.
- Fallback completo senza WebGL: il meter 2D CSS prende il posto del canvas e HUD, calcoli e timeline restano utilizzabili.

## Usabilità

- **Profilo**: validazione inline con messaggi localizzati, blocco minorenni con modale non aggirabile, barra profilo con modifica/chiudi.
- **Bevande**: 15 preset con thumbnail Blender, categorie, ricerca, bevanda personalizzata (nome, ml, ABV) con validazione; preferiti persistenti.
- **Sessione**: elenco ordinato con modifica orario inline, duplicazione, eliminazione con **Annulla**, ripeti ultima bevanda, svuota con conferma modale (niente `window.confirm`).
- **Timeline**: drag & drop con snap a 5 minuti e linea di drop, tap per aggiungere adesso, selezione e cancellazione, zoom 24/12/6/3 h, rotella, preferiti, agenda accessibile e form tastiera.
- **Guida**: stato prudente (“sotto il limite” / “non guidare” / “tasso zero”), distingue “sotto ora” da “definitivamente sotto”, avvisa se bevande programmate riportano sopra il limite e mostra la finestra intermedia.
- **Impostazioni**: limite 0.5/0.0, qualità 3D, riduzione movimento, export/import backup JSON, cancellazione dati con conferma.
- **Liquid Glass**: Project Shell, tema chiaro/scuro, aurora ambra/corallo/mint, pannelli in vetro con bordo prismatico, sheen e rifrazione SVG progressiva su Chromium desktop, target touch ≥ 44 px, focus trap nelle modali, Escape, skip link.

## Struttura

```text
projects/alcohol-tracker/
├── index.html · manifest.webmanifest · sw.js · icon.svg · version.json
├── css/app.css
├── js/
│   ├── model.js        modello Widmark-Watson, simulazione, incroci, self-test
│   ├── storage.js      stato pf.alcohol-tracker.state, migrazione v1/v2, backup
│   ├── drinks.js       catalogo bevande, pasti, categorie, preferiti
│   ├── i18n.js         dizionari IT/EN, locale e sync Project Shell
│   ├── renderer3d.js   scena Three.js, GLB, liquidi, camera, qualità
│   ├── chart.js        grafico Canvas della curva
│   ├── timeline.js     timeline Canvas, hit test, zoom
│   ├── glass.js        sheen e rifrazione SVG
│   └── app.js          controller UI, HUD, modali, timeline, 3D, eventi
├── vendor/             three.module.js + GLTFLoader + LICENSE-three
├── blender/
│   ├── build_models.py
│   └── renders/        bar.png + drinks/*.png
├── models/bar.glb
├── assets/             hero.webp + drinks/*.webp
├── icons/              icone PWA 192/512/maskable/apple + og-image.png
├── tools/make_icons.py
├── tests/              model, storage, i18n, structure
├── README.md · CHANGELOG.md
```

## Dati e privacy

Tutto resta nel browser: stato in `localStorage` sotto `pf.alcohol-tracker.state` (profilo, sessione, preferiti, bevande personalizzate, preferenze). Al primo caricamento i dati legacy `alcotracker_v2`/`alcotracker_v1` vengono migrati automaticamente, inclusi i preferiti salvati come indici. Tema e lingua sono condivisi con la Project Shell (`pf.theme`, `pf.lang`). Nessun account, analytics, font esterno o CDN.

## Sviluppo, Blender e verifica

Requisiti: Blender 5.3.1 (`/opt/homebrew/bin/blender` su macOS), Python con Pillow, Node 22+.

```bash
# rigenerare modello GLB, render e thumbnail (Blender)
/opt/homebrew/bin/blender -b -P projects/alcohol-tracker/blender/build_models.py
# solo GLB senza render
/opt/homebrew/bin/blender -b -P projects/alcohol-tracker/blender/build_models.py -- --no-render
# convertire i render in WebP e rigenerare icone/OG
python3 projects/alcohol-tracker/tools/make_icons.py

# test Node (modello, storage, i18n, struttura/GLB/PWA)
node --test projects/alcohol-tracker/tests/*.test.mjs
node scripts/run-tests.mjs projects/alcohol-tracker

# test Playwright desktop + mobile
cd tools/quality && npx playwright test e2e/alcohol-tracker.spec.mjs

# audit e versioning dalla root
npm run versions:check
node scripts/audit-projects.mjs --baseline=tools/quality/audit-baseline.json
node scripts/audit-pages.mjs
```

## PWA offline

Il service worker `sw.js` usa cache versionata `alcohol-tracker--<versione>--<build>` e precacha 35 risorse tra shell, moduli, Three.js vendor, `models/bar.glb`, thumbnail WebP, icone, OG e asset condivisi `projects/_shared/*`. Strategia network-first con fallback cache; il cleanup in `activate` elimina solo le cache del prefisso `alcohol-tracker--` e le vecchie cache legacy `alcotracker-*`.
