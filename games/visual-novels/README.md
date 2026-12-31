# Visual Novels — Teatro 3D

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Cinque storie interattive, cinque diorami costruiti in **Blender 5.3** e animati in **Three.js**: un teatro di carta digitale con dialoghi IT/EN, scelte con conseguenze, tre finali per volume e una PWA completamente offline.

**Live:** <https://lucagandolfi77.github.io/portfolio/games/visual-novels/>

## I cinque volumi

| N° | Volume | Genere | Scene 3D | Finali |
|---|---|---|---|---|
| I | **Fidenza’s Roundabout — L’uscita mai presa** | Storia originale · dramma | rotonda (tramonto/notte/alba), auto, ospedale, casa, grano, isola | 3 |
| II | **Ai Tale — Unità 734 e il chip empatico** | Storia originale · fantascienza | laboratorio, nucleo, tetto all’alba | 3 |
| III | **Proust — Alla ricerca del tempo perduto** | Adattamento originale · memoria | camera con lanterna magica, Combray, salone, Bois de Boulogne | 3 |
| IV | **I Fratelli Karamazov** | Adattamento originale · filosofia | monastero, casa/taverna, strada innevata, tribunale | 3 |
| V | **Luca: A Study in Ego** | Storia originale · psicologico | stanza dello specchio, infanzia, giovinezza, caos | 3 |

Ogni volume ha 3–5 **ricordi** da collezionare nel Diario, scelte bloccate finché non hai vissuto un certo passaggio, salvataggio automatico, tre slot manuali, cronologia, modalità Auto e impostazioni di velocità/volume.

## Come si gioca

- **Tocca / clicca** il riquadro del dialogo (o `Spazio` / `Invio`) per completare la battuta e avanzare.
- **1–9** per scegliere nelle diramazioni; `A` attiva l’Auto; `Esc` apre il menu di pausa.
- Il **Diario** raccoglie i ricordi sbloccati; le scelte bloccate mostrano cosa manca.
- I salvataggi (`pf.visualNovels.v1`) restano in `localStorage`: puoi riprendere dal hub, ricominciare un volume o caricare uno dei tre slot.
- Impostazioni: velocità testo, pausa Auto, volume, scena 3D on/off (fallback copertina), riduci movimento, suoni. Lingua e tema passano dalla Project Shell.

## Gli asset Blender

Tutti i modelli sono generati da script Python headless in `blender/` e vivono in `models/`:

- **21 diorami** (`models/sets/*.glb`, ~2,5 MB): ogni volume ha 3–6 scene costruite con primitive, materiali Principled ed emissivi per lampade, finestre, schermi e cristalli. Gli oggetti con nomi speciali (`Cars`, `WiperL/R`, `CoreRingA/B`, `LanternDrum`, `Shard*`, `MirrorGlass`, `Core`, `RiftCore`) vengono animati a runtime.
- **23 personaggi** (`models/cast/*.glb`, ~1,1 MB): gerarchie leggere con nodi stabili (`Root`, `Body`, `HeadPivot`, `ArmLPivot`, `ArmRPivot`, `EyeL/R`, `Mouth`) e accessori distintivi (cappelli, occhiali, barba, grembiule, maschera robotica, specchio crepato).
- **5 copertine** (`covers/*.png`, 960×600) renderizzate in Blender EEVEE con luci da scena e cast importato dai GLB.
- **Runtime**: Three.js + GLTFLoader locali da `games/_vendor/`; luci per scena, nebbia, particelle (pioggia, neve, polvere, braci, vapore, schegge), regia camera, idle/parlato/gesti/blink e transizioni.

Rigenerare tutto:

```bash
blender -b --factory-startup -P games/visual-novels/blender/build_sets.py
blender -b --factory-startup -P games/visual-novels/blender/build_cast.py
blender -b --factory-startup -P games/visual-novels/blender/render_covers.py
node tools/quality/generate-visual-novels-icons.mjs
```

## Struttura

```text
games/visual-novels/
├─ index.html               # hub + lettore + Project Shell
├─ css/app.css              # Teatro 3D, vetro, dialogo, pannelli, mobile
├─ js/
│  ├─ engine.js             # macchina a stati pura (ENCE, scelte, flag, validazione)
│  ├─ story-kit.js          # helper di scrittura dei copioni
│  ├─ stories/{fidenza,aitale,proust,karamazov,luca}.js
│  ├─ main.js               # hub, lettore, salvataggi, diario, impostazioni
│  ├─ stage.js              # Three.js, GLB, luci, particelle, animazioni
│  ├─ stage-config.js       # camera/luci/fx per ogni scena
│  ├─ audio.js              # ambienti e suoni sintetici WebAudio
│  └─ i18n.js               # interfaccia IT/EN
├─ blender/                 # pipeline Blender headless
├─ models/sets + cast/      # GLB
├─ covers/ icons/ fonts/    # copertine, icone PWA/OG, font OFL
├─ sw.js / manifest.webmanifest
├─ tests/                   # test Node su motore, copioni, asset e PWA
└─ README.md / CHANGELOG.md / version.json
```

## Test

```bash
node --test games/visual-novels/tests/*.test.mjs
npx playwright test tools/quality/e2e/visual-novels.spec.mjs
```

- **Node**: stato del motore (say/choice/flag/ricordi/ending/restore), validazione di tutti i copioni (label esistenti, traduzioni IT/EN complete, flag impostati, scene e personaggi noti, finali raggiungibili), contratto PWA (manifest, service worker versionato, precache locale completo, nessun CDN), budget asset.
- **Playwright** (desktop + mobile): hub, apertura volumi, scena 3D caricata, dialoghi/scelte, diario, salvataggio automatico dopo reload, slot manuali, finale, lingua/tema, modalità copertina (`?scene=off`), offline reale e redirect dei vecchi URL.
- Hook: `window.__VN__` espone `storyId`, `state`, `profile`, `stageInfo`, `openStory`, `backToHub`, `advance`, `choose`.

## Note su testi e licenze

- **Fidenza’s Roundabout**, **Ai Tale** e **Luca: A Study in Ego** sono storie originali.
- **Proust** e **I Fratelli Karamazov** sono adattamenti originali ispirati alle opere di Marcel Proust e Fëdor Dostoevskij (testi di pubblico dominio); i dialoghi sono riscritti per questo gioco.
- Modelli, copertine, ambienti, suoni, interfaccia e traduzioni sono realizzati per questo progetto.
- Font: Cormorant Garamond e Inter (SIL OFL 1.1, licenze in `fonts/`). Three.js e addons: MIT (`games/_vendor/three-addons/LICENSE-three.txt`).
- Nessun dato lascia il dispositivo, nessuna CDN a runtime.
