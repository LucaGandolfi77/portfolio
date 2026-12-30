# 🍵 Matcha Gacha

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

Gioco idle e gacha con estetica matcha e bauli 3D renderizzati in **Blender**:
prepara il tè per guadagnare monete, compra oggetti, apri bauli, colleziona
**204 oggetti** e sblocca la **CHAOS MODE** con persone, amici, collaboratori,
aziende, nazioni, pianeti, follia, universi e multiversi. Offline PWA, EN/IT.

## Gameplay

- **Due valute**: Monete (🪙) e Foglie Matcha (🍃). Il pulsante *Prepara Matcha*
  dà monete immediate; gli oggetti posseduti generano reddito passivo.
- **204 oggetti** in 17 categorie:
  - **96 normali** in 8 categorie (Matcha Bar, Dolci, Tè & Attrezzi, Angolo
    Negozio, Arredo, Lifestyle, Tech del Tè, Stranezze);
  - **108 CHAOS** in 9 categorie (Persone, Amici, Collaboratori, Aziende,
    Nazioni, Pianeti, Follia, Universi, Multiversi).
  - rarità Comune → Raro → Epico → Leggendario → Mitico → Caos; alcuni
    oggetti sono **solo da baule**.
- **Bauli gacha stile matcha** in 5 tier (Bamboo, Ceramica, Giada, Oro, Chaos):
  probabilità visibili, apertura singola o ×10 (sconto 10%), animazione 3D con
  baule chiuso/aperto, reveal delle card, `NUOVO!` o duplicato convertito in
  foglie e monete, **pietà** per Epico+, Leggendario+ e nuovo garantito,
  contatori salvati.
- **Collezione**: 204 slot con silhouette per i mancanti, progresso per
  categoria e totale, 8 traguardi con ricompense, completamento finale.
- **CHAOS MODE**: si sblocca con 12 oggetti normali; ogni categoria si apre
  possedendo 3 oggetti della precedente; prezzi e redditi crescono fino ai
  multiversi, con tema neon viola/magenta/verde acido e baule Chaos dedicato.
- **Ritorno a giocare**: guadagni offline con modale di bentornato (cap base 2h,
  fino a 14h con Turno Notturno), regalo giornaliero a serie, 3 offerte del
  giorno scontate 25–35%, ordini a timer (fino a 3 in coda) con foglie.
- **8 potenziamenti**: Frusta d’Oro, Maestro Infusore, Turno Notturno, Aroma
  Fortunato, Talismano Negozio, Lanterna della Pietà, Frusta Automatica,
  Pressa di Foglie.
- **Salvataggio locale** versionato `pf.matcha.save.v1` con sanitizzazione,
  reset progressi con conferma, cambio lingua EN/IT e tema chiaro/scuro.

## Asset Blender

Scena procedurale headless (Blender 5.3.1, Cycles CPU + `cwebp`):

```bash
blender -b -P projects/ecommerce/blender/build_matcha_shop.py
blender -b -P projects/ecommerce/blender/build_matcha_shop.py -- --quick
python3 projects/ecommerce/tools/make_icons.py
```

Output in `assets/blender/`:

- `hero.webp` e `og.webp` (composizione matcha con baule, ciotola, frusta, boba);
- `chests/{bamboo,ceramic,jade,golden,chaos}-{closed,open}.webp`;
- `items/item-{chawan,chasen,boba,dorayaki,teapot,luckycat,lantern,bonsai,planet,multiverse}.webp`;
- `turntable/chest-00..11.webp` (12 frame, trascinabili o con frecce);
- `models3d/matcha-chest.glb` (modello sorgente) e `assets/blender/manifest.json`.

`tools/make_icons.py` genera `icons/icon-192.png` e `icons/icon-512.png` dal
render del baule. Nessuna libreria 3D nel browser: gli asset sono pre-renderizzati
e cachati dal service worker.

## Architettura

```
ecommerce/
├── index.html · css/app.css · manifest.webmanifest · icon.svg · icons/ · sw.js
├── blender/build_matcha_shop.py · tools/make_icons.py
├── assets/blender/{hero,og,manifest.json,chests/,items/,turntable/} · models3d/
├── js/
│   ├── catalog.js    204 oggetti, 17 categorie, rarità, 5 bauli, 8 upgrade, STR EN/IT
│   ├── economy.js    formule pure: reddito, tap, acquisti, gacha/pity, ordini, daily, offline, sanitize
│   ├── storage.js    save versionato `pf.matcha.save.v1`
│   ├── rng.js · i18n.js
│   ├── ui.js         viste, card, modali accessibili, gacha HTML, turntable
│   └── main.js       loop 250ms, event delegation, gacha controller, ticket, persistenza
└── tests/
    ├── logic-test.mjs      24 test su catalogo, economia, gacha, storage, asset Blender
    └── structure.test.mjs  7 test su HTML/CSS/i18n/asset/SW/Blender
```

## Test

```bash
node projects/ecommerce/tests/logic-test.mjs
node --test projects/ecommerce/tests/structure.test.mjs
```

E2E (Playwright, desktop + iPhone emulato):

```bash
cd tools/quality
npx playwright test e2e/ecommerce.spec.mjs
```

## Registro portfolio
`assets/js/projects-data.js` — id `e-commerce-platform`, badge "Idle · Gacha".
