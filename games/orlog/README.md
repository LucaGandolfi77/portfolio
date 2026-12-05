# ⚔️ Orlog — Cozy Longhouse Edition

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un duello di dadi vichingo, ma al caldo. Una longhouse in legno, il fuoco acceso, la neve fuori dalla finestra e dieci ospiti che si siedono al tavolo per una partita tra amici. Con 11 favori degli dèi, reliquie, talenti, 6 modalità e testi completi in inglese e italiano.

**Live:** <https://lucagandolfi77.github.io/portfolio/games/orlog/>

## La longhouse

La scena 3D è costruita in Blender ed esportata in GLB:

- stanza in legno con travi, camino, tavolo, panche, pelli, lanterne, scudi, boccali, pane, dadi e rune;
- fuoco, braci, neve e luci calde animate a runtime;
- 10 ospiti low-poly con ritratti Blender, idle, saluto, provocazione, colpo, vittoria e sconfitta;
- fallback statico se WebGL non è disponibile.

## Come si gioca

1. **Tira**: 6 dadi, fino a 3 tiri; tocca un dado per bloccarlo.
2. **Favore**: spendi i gettoni ⌘ per invocare un dio, oppure passa.
3. **Risolvi**: ⚔️ corpo a corpo, 🏹 distanza, 🛡️/🔰 blocco, 🪙 furto, ✨ guadagno. Porta l’ospite a 0 HP.

## Modalità

| Modalità | Descrizione |
| --- | --- |
| Classic | Duello con un ospite casuale |
| Campaign | 10 ospiti con storie, stelle e avanzamento |
| Tournament | Tre ospiti consecutivi |
| Endless | Onde infinite con difficoltà crescente |
| Daily | Seed del giorno, stessa partita per tutti e streak |
| Chaos | Mutatori: dado extra, danni doppi, favori gratis, specchio |

## Contenuti

- **11 favori**: Thor, Idun, Odin, Tyr, Freya, Loki, Baldr, Hel, Frey, **Frigg** e **Njord**.
- **6 reliquie** passive, **6 talenti** permanenti, combo e AI adattiva.
- **10 ospiti** con titolo, lore, dialoghi e ritratto.
- **UI cozy**: pergamena, legno, ambra, ombre calde, font serif e microcopy da longhouse.
- **Audio WebAudio**: dadi, favori, colpi, cura, vittoria, sconfitta e ambiente.
- **Lingua IT/EN** con toggle in-game, sincronizzato con la lingua del sito.
- **PWA offline** con Three.js, modelli, ritratti e service worker versionato.

## Struttura

```text
games/orlog/
├─ index.html / README.md / CHANGELOG.md
├─ css/app.css                 # UI cozy, pannelli, dialoghi, ritratti
├─ blender/
│  ├─ common.py                # materiali, primitive, export GLB, NLA
│  ├─ build_longhouse.py       # stanza, tavolo, camino, props
│  ├─ build_bosses.py          # 10 ospiti e animazioni
│  └─ render_portraits.py      # ritratti PNG trasparenti
├─ models/
│  ├─ longhouse.glb
│  ├─ bosses/*.glb
│  └─ portraits/*.png
├─ vendor/three.js             # Three.js + GLTFLoader locale
├─ js/
│  ├─ config.js                # dadi, favori, reliquie, boss, modalità
│  ├─ engine.js                # motore puro
│  ├─ scene.js                 # longhouse 3D, luci, fuoco, boss, camera
│  ├─ strings.js / i18n.js     # testi EN/IT
│  ├─ dialogue.js              # bark dei boss
│  ├─ modes.js / progression.js
│  ├─ share.js / audio.js / ui.js / main.js
├─ tests/engine.test.mjs / i18n.test.mjs
└─ sw.js / manifest.webmanifest
```

La logica usa PRNG deterministico (`mulberry32`) per Daily e riproducibilità; `localStorage` (chiave `orlog-v2`) conserva impostazioni, lingua, progresso, talenti e reliquie. La UI DOM resta la source of truth: il 3D è uno strato di presentazione, quindi il gioco funziona anche senza WebGL.

## Blender

```bash
blender -b --python games/orlog/blender/build_longhouse.py
blender -b --python games/orlog/blender/build_bosses.py
blender -b --python games/orlog/blender/render_portraits.py
```

Gli script usano primitive low-poly, materiali vertex-color e animazioni per oggetto esportate come clip GLB (`Idle_*`, `Greet_*`, `Taunt_*`, `Hit_*`, `Win_*`, `Lose_*`). I GLB e i ritratti sono committati: non serve Blender per giocare.

## Sviluppo e test

```bash
python3 -m http.server 8080
# http://localhost:8080/games/orlog/

node --test games/orlog/tests/*.test.mjs
node --check games/orlog/js/main.js
node --check games/orlog/js/scene.js
```

Per una modalità leggera (o per i test automatici) aggiungi `?scene=off` all’URL: la UI resta completa e usa il fallback statico al posto della longhouse 3D.

## Privacy

Tutto resta nel browser: nessun account, nessuna analytics, nessuna richiesta di rete dopo il primo caricamento. La longhouse, i boss e i dadi sono asset locali.
