# 🔥 Arena Royale 2 — Twin Stick Royale 3D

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

Battle royale **twin-stick 3D single-player** con modelli e render realizzati in
**Blender**: mappa 260×260, **20 armi**, **6 archetipi di nemici** (incluso il
boss Capitano dell'Arena), **4 difficoltà**, **missioni**, **oggetti**, **skin**,
**easter egg** e tempesta che si restringe. PWA **offline** per iPhone, Android e PC.

## 🆕 Cosa c'è in questa versione

- **Asset 3D Blender** (`models/*.glb`): eroe con skin alternativa, 5 nemici + boss
  con pivot animati (gambe, braccia, torso, testa, ancoraggio arma), 20 armi con
  volata, props (casse, barili, pilastri, rocce, 3 varianti di pino), pickup e
  segreti (Monolite 42, Paperella d'Oro). Se il caricamento GLB fallisce, il gioco
  usa automaticamente modelli procedurali di riserva.
- **Render Blender** in `art/` per menu, OG image, icone PWA, ritratti nemici e
  anteprime di tutte le 20 armi mostrate nell'HUD.
- **20 armi**: le 12 storiche (Pugni, Peacemaker, AR, SMG, Shotgun, Sniper,
  Doppietta, SCAR, KAR99, Minigun, Bazooka, Quadzooka) più Revolver, Burst Rifle,
  Crossbow (perforante), Flamethrower (brucia), Grenade Launcher (esplosiva),
  Laser Rifle (perforante, lungo raggio), Frost Blaster (rallenta) e Plasma Cannon.
  Ogni arma ha una variante leggendaria con danno potenziato.
- **6 nemici**: Runner (assalto), Bruiser (carro armato), Sniper (tiene la
  distanza), Bomber (granate), Warden (scudo rigenerante), Capitano dell'Arena
  (boss con scudo, granate e fase furiosa sotto il 50% di vita).
- **4 difficoltà**: Facile (6 bot, ×0.8 XP), Normale (9 bot), Difficile (13 bot,
  Capitano, tempesta ×1.2, ×1.5 XP), Leggenda (16 bot, Capitano, tempesta ×1.45,
  ×2.2 XP).
- **Due slot armi** + pugni: raccolta automatica restando sull'oggetto per 1s,
  scambio con `Q`/`Tab` o toccando gli slot; l'arma scartata ricade a terra.
- **Azioni**: scatto con scia e cooldown, granate, kit medici, scudo, adrenalina
  (velocità), overclock (danno), barili esplosivi, casse che rilasciano loot.
- **AI migliorata**: line-of-sight con ostacoli, ricerca di munizioni/cure,
  ritirata quando ferita, strafe, evitamento tra bot, fuga dalla tempesta e
  comportamento dedicato per ogni archetipo.
- **Missioni**: 10 missioni persistenti + sfida giornaliera deterministica, XP,
  livelli (fino a 14), skin sbloccabili (Cremisi, Ombra, Oro), tracciamento della
  missione attiva nell'HUD e riepilogo a fine partita.
- **6 easter egg**: KONAMI code → Modalità Leggenda, `gg` → coriandoli,
  `chaos` → Festa Caos, Paperella d'Oro → skin Oro, Monolite 42 → loot leggendario,
  Capitano sconfitto → Cappello del Capitano.
- **PWA offline**: service worker versionato con cache di tutti i moduli JS,
  Three.js locale, `GLTFLoader` + `BufferGeometryUtils`, GLB e render WebP.
- **Accessibilità e lingua**: interfaccia completa IT/EN, focus visibile,
  rispetto di `prefers-reduced-motion`, layout responsive con safe-area.

## 🎮 Controlli

| Azione | 📱 Touch | 🖥️ Tastiera / Mouse |
|---|---|---|
| Muoversi | joystick sinistro | WASD / frecce |
| Mirare e sparare | joystick destro | mouse + click |
| Scatto | bottone ⚡ | Spazio / Shift |
| Granata | bottone 💣 | G |
| Kit medico | bottone 🩹 | H / E |
| Cambia arma / pugni | bottone 🔫 o slot | Q |
| Scambia slot 1 ↔ 2 | tocca slot 1 / 2 | Tab / 1 / 2 |
| Pausa | bottone ⏸ | Esc / P |

Si gioca in **orizzontale** su mobile (overlay di rotazione incluso).

## 🗺️ Difficoltà

| Difficoltà | Nemici | Boss | Vita/Danno bot | XP | Tempesta |
|---|---|---|---|---|---|
| Facile | 6 | — | ×0.75 / ×0.7 | ×0.8 | ×0.75 |
| Normale | 9 | — | ×1 / ×1 | ×1 | ×1 |
| Difficile | 13 | 👑 | ×1.25 / ×1.25 | ×1.5 | ×1.2 |
| Leggenda | 16 | 👑 | ×1.6 / ×1.5 | ×2.2 | ×1.45 |

## 🎯 Missioni e segreti

Le 10 missioni (Primo Sangue, Collezionista, Squadra Demolizioni, Tiratore
Scelto, Cavaliere della Tempesta, Ammazzacapitano, Prova della Leggenda,
Cacciatore di Segreti, Vittoria Difficile, Maestro dell'Arena) avanzano tutte in
automatico; la missione fissata viene mostrata nell'HUD. La sfida giornaliera
ruota ogni giorno in modo deterministico e si rinnova a mezzanotte.

I segreti sono elencati nella scheda **Segreti** del menu con indizi IT/EN.
I progressi sono salvati in `ar2.profile.v2` con migrazione automatica dal
vecchio `ar2.stats.v1`.

## 🧊 Pipeline Blender

```
games/arena-royale-2/blender/
├── common.py        # helper materiali / export GLB / render
├── make_models.py   # genera hero.glb, enemies.glb, weapons.glb, props.glb
└── render_art.py    # render EEVEE di hero/OG/ritratti/armi/icona/paperella
```

Rigenerazione completa (richiede Blender con EEVEE — testato con 5.3 — e Pillow per le icone):

```bash
blender -b -P games/arena-royale-2/blender/make_models.py
blender -b -P games/arena-royale-2/blender/render_art.py
python3 games/arena-royale-2/icons/make_icons.py
```

## 🧪 Test

```bash
# Unit test Node (config, missioni, profilo, persistenza, segreti, i18n, asset Blender)
node --test games/arena-royale-2/test/*.test.mjs

# E2E Playwright (desktop + mobile, modelli, difficoltà, pickup, boss, segreti, offline)
cd tools/quality && npx playwright test e2e/arena-royale-2.spec.mjs
```

## 📁 File

```
games/arena-royale-2/
├── index.html         # menu a schede, HUD, overlay
├── style.css          # design system, layout responsive, HUD
├── manifest.json      # PWA landscape
├── sw.js              # precache offline versionato
├── js/
│   ├── main.js        # bootstrap, loop, bridge eventi → missioni
│   ├── config.js      # 20 armi, 4 difficoltà, 6 archetipi, pickup, skin
│   ├── state.js       # stato runtime
│   ├── store.js       # profilo v2, migrazione, impostazioni
│   ├── models.js      # GLTFLoader locale, cloni, skin, pivot, instancing
│   ├── events.js      # bus eventi gameplay → meta
│   ├── missions.js    # 10 missioni, sfida giornaliera, curve XP
│   ├── secrets.js     # 6 easter egg e trofei
│   ├── rng.js         # RNG deterministico (seed/hash)
│   ├── world.js       # arena, props GLB, loot, segreti, collisioni, LOS
│   ├── entities.js    # giocatore, AI archetipi, pickup, animazioni
│   ├── combat.js      # proiettili, esplosioni, granate, boss, esiti
│   ├── storm.js       # fasi tempesta scalate per difficoltà
│   ├── input.js       # twin-stick touch, tastiera, bottoni, segreti
│   ├── ui.js          # menu, HUD, minimappa, tracker missioni
│   ├── effects.js     # particelle, confetti, feedback
│   ├── audio.js       # WebAudio + haptics
│   ├── dispose.js     # cleanup GPU (rispetta le risorse condivise)
│   └── i18n.js        # stringhe IT/EN
├── models/            # hero.glb, enemies.glb, weapons.glb, props.glb
├── art/               # render WebP (hero, OG, nemici, armi, paperella)
├── blender/           # script di generazione modelli e render
├── icons/             # icone PWA + make_icons.py
└── test/              # test unitari Node
```

Three.js e gli addon sono vendorizzati in `games/_vendor/` (nessuna CDN).
