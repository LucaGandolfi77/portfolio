# ⚔️ Orlog — Cozy Longhouse Edition

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-18

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x. La 0.3.0 aggiunge **La Saga del Gelo**: 15 ospiti, 13 favori, 7 reliquie, 7 talenti, localizzazione completa EN/IT (nomi dei boss inclusi), accessibilità e test e2e.

## Versione corrente

`0.3.0` — La Saga del Gelo: 5 nuovi ospiti, 2 favori, 1 reliquia, 1 talento, accessibilità e QA.

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un duello di dadi vichingo, ma al caldo. Una longhouse in legno, il fuoco acceso, la neve fuori dalla finestra e quindici ospiti che si siedono al tavolo per una partita tra amici. Con 13 favori degli dèi, 7 reliquie, 7 talenti, 6 modalità, testi completi in inglese e italiano e accessibilità curata.

**Live:** <https://lucagandolfi77.github.io/portfolio/games/orlog/>

## La longhouse

La scena 3D è costruita in Blender ed esportata in GLB:

- stanza in legno con travi, camino, tavolo, panche, pelli, lanterne, scudi, boccali, pane, dadi e rune;
- fuoco, braci, neve e luci calde animate a runtime;
- 10 modelli e ritratti Blender per gli ospiti (idle, saluto, provocazione, colpo, vittoria e sconfitta); i 5 ospiti de La Saga del Gelo riusano al momento i ritratti/modelli di Bjorn, Skadi, Ragnar, Freydis e Odin tramite `BOSS_ART` in attesa di render dedicati;
- fallback statico se WebGL non è disponibile (e `?scene=off` per la modalità leggera).

## Come si gioca

1. **Tira**: 6 dadi, fino a 3 tiri; tocca un dado per bloccarlo.
2. **Favore**: spendi i gettoni ⌘ per invocare un dio, oppure passa.
3. **Risolvi**: ⚔️ corpo a corpo, 🏹 distanza, 🛡️/🔰 blocco, 🪙 furto, ✨ guadagno. Porta l’ospite a 0 HP.

## Modalità

| Modalità | Descrizione |
| --- | --- |
| Classic | Duello con un ospite casuale |
| Campaign | 15 ospiti in due atti: i 10 classici + La Saga del Gelo (b11–b15), con storie, stelle e avanzamento |
| Tournament | Tre ospiti consecutivi |
| Endless | Onde infinite con difficoltà crescente |
| Daily | Seed del giorno, stessa partita per tutti e streak |
| Chaos | Mutatori: dado extra, danni doppi, favori gratis, specchio |

## Contenuti

- **13 favori**: Thor, Idun, Odin, Tyr, Freya, Loki, Baldr, Hel, Frey, Frigg, Njord, **Bragi** (cura 1 + guadagna 3 gettoni) e **Forseti** (blocca corpo a corpo e distanza per il round).
- **7 reliquie** passive (aggiunta **Draupnir**: +1 gettone con Furto), **7 talenti** permanenti (aggiunto **Scaldo**: cura 1 HP quando invochi un favore), combo e AI adattiva.
- **La Saga del Gelo — 5 nuovi ospiti**: **Hakon il Glaciale** (L’Orso di Ghiaccio, 30 HP), **Ylva** (La Cacciatrice di Neve, 32 HP), **Fenrir** (Il Lupo Incatenato, 34 HP), **Aegir** (Il Birraio del Mare, 36 HP) e **Surtr** (L’Ultima Fiamma, 40 HP), ciascuno con titolo, lore, 6 battute localizzate IT/EN, progressione stelle e ritratto/modello riusato.
- **UI cozy**: pergamena, legno, ambra, ombre calde, font serif e microcopy da longhouse.
- **Audio WebAudio**: dadi, favori, colpi, cura, vittoria, sconfitta e ambiente.
- **Lingua IT/EN completa**: nomi, titoli, lore e dialoghi dei 15 ospiti, favori, reliquie, talenti, modalità, tutorial, registro e condivisione; toggle in-game sincronizzato con la lingua del sito.
- **Accessibilità**: dialog con `role="dialog"`, `aria-modal`, `aria-labelledby`, gestione focus ed Escape; `aria-label` su tutti i controlli icona e sui preferiti; elenco talenti/reliquie attivabile da tastiera; target touch da 44px; `prefers-contrast: more`; `prefers-reduced-motion`; viewport zoomabile; `role="log"` sul registro del round.
- **PWA offline** con Three.js, modelli, ritratti e service worker versionato.

## Test

```bash
node --test games/orlog/tests/*.test.mjs
node --check games/orlog/js/main.js
node --check games/orlog/js/scene.js
node --check games/orlog/js/strings.js
node games/orlog/scripts/smoke-e2e.mjs
```

- `tests/engine.test.mjs`: registro (6 dadi, 13 favori, 15 ospiti, 6 modalità), nuovo favore `blockAll` di Forseti, Bragi, Draupnir, Skald (talento), sblocco della campagna fino a `b15`, arte riusata.
- `tests/i18n.test.mjs`: parità chiavi EN/IT, nomi/titoli/lore/battute di tutti i 15 ospiti, nuovi contenuti, condivisione.
- `tests/a11y.test.mjs`: viewport, dialog, focus, target 44px, contrasto elevato, alias artistici.
- `scripts/smoke-e2e.mjs`: Chrome headless su `?scene=off`, viewport mobile 390×844, screenshot in `screenshots/qa-*.png`.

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
├─ tests/engine.test.mjs / i18n.test.mjs / a11y.test.mjs
├─ scripts/smoke-e2e.mjs          # e2e mobile con screenshot
├─ screenshots/                   # qa-start-en.png, qa-battle-favors.png, qa-lore-saga.png, qa-victory.png
└─ sw.js / manifest.webmanifest
```

La logica usa PRNG deterministico (`mulberry32`) per Daily e riproducibilità; `localStorage` (chiave `orlog-v2`) conserva impostazioni, lingua, progresso, talenti e reliquie. La UI DOM resta la source of truth: il 3D è uno strato di presentazione, quindi il gioco funziona anche senza WebGL.

## Blender

```bash
blender -b --python games/orlog/blender/build_longhouse.py
blender -b --python games/orlog/blender/build_bosses.py
blender -b --python games/orlog/blender/render_portraits.py
```

Gli script usano primitive low-poly, materiali vertex-color e animazioni per oggetto esportate come clip GLB (`Idle_*`, `Greet_*`, `Taunt_*`, `Hit_*`, `Win_*`, `Lose_*`). I GLB e i ritratti sono committati: non serve Blender per giocare. I 5 ospiti della Saga del Gelo (b11–b15) non hanno ancora GLB/ritratti dedicati: `BOSS_ART` in `js/config.js` li mappa su b3, b8, b6, b2 e b10.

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
