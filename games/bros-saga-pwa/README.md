# TWINSPARK SAGA — The Clockstar Letter

<!-- versioning:start -->
**Versione:** `0.8.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-22

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.8.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Novità 0.8.0 (mobile, Twin Link, musica, italiano)

- **Twin Link**: ogni gemello ha la sua mossa base. Il **SPRING KICK** di Nib (A, A) lascia il nemico **STAGGERED**; il **MAGNET PULL** di Tock (B) lo lascia **CHARGED**. Quando l'altro gemello colpisce un nemico segnato è un **LINK**: danni ×1,5 e +2 LINK (il vecchio indicatore LINK ora si chiama **LINK**). Tutorial in 4 passi che insegna proprio questo.
- **Difficoltà** Rilassata / Normale / Difficile (finestre di tempismo ×1,35 / ×1 / ×0,8, danni nemici ×0,7 / ×1 / ×1,25), cambiabile in ogni momento.
- **Telefono prima di tutto**: croce direzionale a zona unica con zona morta, tasti con cattura del puntatore, **dimensione tasti regolabile**, **modalità mancino**, layout verticale vero (scena in alto, comandi sotto), aree sicure, pausa e audio sospeso in background, sblocco audio iOS, tocchi rapidi mai persi.
- **Fluidità**: passo fisso a 60 Hz con interpolazione, governatore automatico di qualità (960×540 ↔ 480×270), strato delle mattonelle in cache, particelle in pool, nessuna allocazione per frame nell'input, HUD aggiornato solo quando cambia; rimosso il `backdrop-filter` che costava più di tutto il resto.
- **Grafica 2.5D**: sprite Blender rifatti a 3× con luce da studio, nuove silhouette per Nib (rotondo, stivali a molla) e Tock (alto, magnete a ferro di cavallo), nemici ridisegnati (Boltbug, Visecrab, Lumoss, Mimicap), parallasse in battaglia e "movimento ridotto". Confronto 3D in tempo reale vs sprite prerenderizzati in `docs/DESIGN.md`.
- **Musica originale nuova**: un compositore genera per ogni area, battaglia, boss, boss finale, minigiochi e finale un loop di 8 battute con sezioni A/B, pad, basso, melodia, arpeggio e rullata di chiusura; strati adattivi (più calma mentre scegli il comando, piena durante l'azione, battito cardiaco quando entrambi i topi sono a terra), cambi di tema a tempo, limitatore.
- **Italiano e inglese**: lingua rilevata dal browser, cambiabile nelle Impostazioni; test che verifica la traduzione di tutti i contenuti.
- **Finale illustrato** con epilogo, statistiche della partita e riconoscimenti. Corretto il finale che partiva battendo Starling o Sky Tyrant a metà campagna.
- **Test**: campagna completa giocata da un bot per ogni difficoltà, test del compositore, salvataggio v5 con migrazione dalla v4 provata su un salvataggio reale, test di smoke desktop e telefono aggiornati.
- Documenti: `docs/AUDIT.md`, `docs/ORIGINALITY.md`, `docs/DESIGN.md`.

> Rebranded from **BROS. SAGA** (`bros-saga-pwa`, originally imported from `LucaGandolfi77/random2` at commit `61c9987`) into **TWINSPARK SAGA — The Clockstar Letter**. The catalog ID and URL stay `games/bros-saga-pwa/` for compatibility.

A mobile-first 2D timed-action RPG about **Nib and Tock**, two cogmice of the Clockwork Wards who set out when the Clockstar goes dark. Explore an overworld with both mice at once, then win turn-based battles with **A/B timing cues, Nib's spring kicks, Tock's magnet pulls, LINK combos, charged hold-release attacks and cooperative Twin Arts** — against up to **three enemies** at a time.

Characters, names, world, story and art are original. No third-party assets or characters are used.

## Nib & Tock

- **NIB** — round forge-mouse: ember scarf, brass goggles, leather apron, spring-loaded boots and a coiled tail. Fire-aligned, sturdier, spring-jump specialist.
- **TOCK** — tall storm-rat: long ears, monocle, striped scarf, and an oversized horseshoe magnet. Thunder-aligned, faster, precise charged attacks.
- Both are original non-human cogmouse designs built procedurally in Blender; no caps, moustaches or overalls. Existing saves with `pip`/`pop` are migrated automatically to `nib`/`tock`.

## Directory

```
bros-saga-pwa/
├── index.html, package.json, tsconfig.json, vite.config.ts
├── public/
│   ├── manifest.webmanifest, sw.js, icon.svg
│   └── art/       Blender-rendered backdrops, key art, sprite/tile atlases and PWA icons
├── blender/       build_art.py, build_sprites.py, build_tiles.py and the bros-saga.blend source scene
├── src/
│   ├── main.ts
│   ├── game/      Types, constants, first-battle tutorial and the game orchestrator (save v5 + migration, settings)
│   ├── data/      Cogmice, enemies (with escorts and unique signature attacks), areas, items, moves, powers
│   ├── systems/   Overworld, BattleSystem cue engine, audio, minigames, meta progression
│   ├── render/    Sprite/tile atlas loaders, battle layout, attack FX, procedural fallback and canvas renderer
│   ├── input/     Keyboard and touch controls
│   └── ui/        Menus, HUD, dialogue, multi-enemy battle interface
├── tests/         Logic tests, browser smoke test, mobile smoke test and screenshots
└── dist/          Production build (generated)
```

## Technology

TypeScript · Vite · Canvas 2D · Web Audio API · localStorage · Service Worker.
The 13 area backdrops, title/key art, PWA icons, hero/enemy sprites (3× WebP atlas) and overworld tiles are pre-rendered with **Blender 5.3** (Workbench, flat materials, no external textures); sound effects and the 19-theme original score are generated at runtime by `src/audio/composer.ts`. Procedural sprites and tiles remain as a fallback while atlases load.

## Gameplay

### Overworld
- Move with arrows/WASD or the touch D-pad; the other cogmouse follows. **SWAP** changes the leader.
- **A**: Nib's spring hop, open chests, talk to quest NPCs, open the Cobble Town shop and latch **spring sockets** on twin locks; strikes roaming enemies first (jump opening: softened enemies).
- **B**: Tock's magnet pull — breaks **spark caches** for coins, pulls **magnet sockets** on twin locks and strikes first with a magnet opening (cracked armour).
- **Cobble Town Cog Shop**: a striped supply stall sits along the town's central road. Talk to the shopkeeper (A) to buy **Ember Buns (8 coins)**, **Spark Roots (10)**, **Second Wind (18)** and **Winding Keys (12)**. Purchases spend coins immediately, save, and update the stock counter.
- **Clockstar Cogs**: each of the 13 areas hides **3 spinning brass cogs** (39 total) on walkable tiles. Walking over one collects it for +5 coins and records it under Collections → Clockstar Cogs; collecting all 3 in an area awards a +25 coin area bonus.
- **Twin locks**: every area has one twin-lock pedestal. Press **A** near its gold spring socket to latch it, then press **B** near the cyan magnet socket within **5 seconds** to release the lock for +15 coins. Waiting too long lets the spring socket spring back; released locks persist per area.
- **POWER**: uses unlocked field powers — Spring Hop (double jump), Anvil Drop, Coil Glide, Forge Dash / Volt Dash and Link Guard.
- **Boss guardians & seals**: each boss patrols its area under a golden crown marker. The road ahead is **sealed** (padlock on the exit) until the boss is defeated; once it falls the boss disappears from the map, the seal breaks and the next area unlocks. Touching a boss shows its intro line; when it turns ENRAGED it delivers an enraged quote.
- **World persistence**: opened chests and spark caches, collected Clockstar cogs, released twin locks and Twin Art use counts are saved in the v5 save (`openedChests`/`openedCaches` plus optional `cogs`/`coopLocks`/`twinUses`), so reloading an area or the save no longer respawns loot. Winning a roaming battle removes that enemy instance and opens a short post-battle grace window before another encounter can trigger.
- First **normal New Adventure** starts with a guided tutorial battle: Nib's SPRING KICK staggers the enemy, defence is explained on the first enemy callout, and Tock's MAGNET PULL lands the first LINK (saved in `bros-saga:tutorial`).
- 13 deterministic areas, 10 bosses, chests (which can hold Winding Keys), spark caches, hidden cog collectibles, twin locks, side quests and roaming multi-enemy encounters.

### Battle: A/B cue engine
Battles support **1–3 enemies** (regular encounters scale with area; bosses bring escorts). **Nib and Tock hold the left side of the stage while enemies are staged on the right on the same ground line** (`src/render/battleLayout.ts`), smaller than before and shrinking when more enemies share the field (1.7× single, 1.45× pair, 1.3× triple, bosses +6%). Because everyone stands on the same line, **enemies attack right → left and the protagonists attack left → right**, each side with its own animated moves. Each round alternates Nib and Tock; **SWAP** (Tab or button) chooses who acts, **TARGET** (Q, button or tapping an enemy HP card) picks the target.

Cues are data-driven per move:

| Move | Cues | Notes |
| --- | --- | --- |
| **SPRING KICK** (Nib) | A, A | Two timed bounces; leaves the target STAGGERED for a Tock LINK. |
| **MAGNET PULL** (Tock) | B | Magnetic yank; tears shields, can stun, leaves the target CHARGED for a Nib LINK. |
| **Ember Kick / Static Pull** | A | Elemental kick (Nib) / charged magnet snap that shocks (Tock). |
| **Cog Combo** (3 LINK) | A, B | Single-target Twin Art. RANK II 4 LINK A,B,A; RANK III 6 LINK A,B,A,B. |
| **Gearstorm** (5 LINK) | A, B, A | Hits every enemy. RANK II 7 LINK A,B,A,B; RANK III 9 LINK A,B,A,B,A. |
| **Clockstar Rush** (8 LINK) | A, B, B, hold-release A | Final Twin Art, hits every enemy. RANK II 9 LINK adds an A spin cue; RANK III 10 LINK adds A,B before the hold. |
| **Spring Storm** (3 LINK) | A, A, A | Stuns the target. |
| **Anvil Drop** (2 LINK) | A, hold-release B | Quakes and stuns all enemies. |
| **Forge Rush** (3 LINK) | A, A, A | Burns the target. |
| **Arc Tether** (3 LINK) | hold-release B | Shocks every enemy. |
| **Link Guard** (4 LINK) | B | Counters the next enemy attack for free. |
| **Spark Burst** (100% Spark) | A, B, B, hold-release A | Unlocked by filling the Spark meter; blasts all enemies. |

- **Twin Art ranks**: every Twin Art has **HARD (RANK II)** and **SUPER (RANK III)** versions unlocked by successful uses — 2 successful uses reach RANK II, 5 reach RANK III. Higher ranks cost more LINK and add longer, faster cue chains with higher power (see table). The command menu labels them `· RANK II` / `· RANK III`; unaffordable Twin Arts stay visible but greyed out. Uses persist in the save (`twinUses`) across battles and New Game+.
- **LINK economy**: every resolved attack restores **+1 LINK**, or **+2 LINK** when the resolved move is graded **PERFECT HIT!** The new **Winding Key** item restores **3 LINK** in battle (starts in the inventory, appears in chests and the shop), and the **WIND-UP CORE** badge adds **+2 LINK at the start of every battle** (base start is 3 LINK, capped at 10).
- **Enemy traits**: some enemies carry special behaviours shown on their battle card, canvas pill and Bestiary entry:

| Trait | Enemies | Effect |
| --- | --- | --- |
| **SPIKY** | Lumoss, Ash Golem, Crystal Bug | Kicks deal only 25% damage and pop `SPIKY!`. |
| **HEALER** | Gusto, Lumoss | On its turn, mends the most wounded living ally below 70% HP for 18% max HP instead of attacking. |
| **BOMBER** | Emberling, Void Moth | Explodes on defeat (`BOOM!`), dealing 25% of its max HP to every other living enemy — chains through other bombers. |
| **SHIELDED** | Pebble, Copper Cap | Starts with an extra shield worth 30% max HP. Magnet Pull strips shields twice as fast; leftover damage overflows to HP. |
| **THIEF** | Mimicap, Flitta | Steals 6 coins whenever it lands a hit; defeating it recovers all stolen coins. |

- **Dual-target attacks**: nine enemies add a partner cue chain after their base (or enraged) chain that must be answered by the other cogmouse — Emberling (B PARRY), Sandworm (B SLAM), Skyfin (B PARRY), Tide Wraith (B BRACE), Dune King (A HOP), Frost Warden (B PARRY), Sky Tyrant (B GUARD), Storm Herald (B GUARD → A HOP) and Night Emperor (B PARRY → A LEAP). The cue ring, brace poses, attack travel and popups move to the right hero, and both cogmice resolve individually: a hero who completes their chain counters, while a hero who fails takes damage (partner messages are prefixed with their name). `BattleView` exposes `cue.target`, `attackPartnerButton`, `defendPartnerResult`, `defendPartnerButton` and `defendPartnerPerfect`.
- **Emotes & banter**: comic emote bubbles (`!`, `?`, `!!`, `★`, `>_<`, `...`) pop over heroes and enemies on battle start, perfect hits, low HP, boss enrage, cog pickups and twin locks. Non-boss battles open with a Nib/Tock banter quip on the floating tip, with occasional quips after perfect hits and when a hero drops to 30% HP; the banner priority is tutorial tip → boss/enraged quote → banter.
- **Timing windows & grades**: press when the cursor hits the yellow window. Each press is graded **OK** (outer rim), **GOOD** (inner band) or **PERFECT** (white core). The resolved move is graded from the cue chain — **PERFECT HIT!** (all cues perfect, gold flash + sparkles + double shockwave + big damage), **GOOD HIT!** (solid chain, cyan ring + flash) or **OK HIT!** (partial/edge timing) — with escalating particle bursts, screen shake, enemy flash and popups. Wrong button or a miss weakens/ends the chain and pops **EARLY!**, **LATE!**, **WRONG!** or **TOO SLOW**.
- **Post-battle animations**: winning triggers a celebration on the stage — defeated enemies spin and poof away, confetti fountains fall from the sky, Nib and Tock hop and cheer with twinkling stars around them while a bouncing **VICTORY!** banner pops in; losing fades the cogmice with a **DEFEATED...** banner and dizzy stars.
- **Enemy cards** show WEAK/RESIST hints for each living enemy (and toggle the ENRAGED highlight for bosses in phase 2); the **Bestiary** in the main menu records every enemy you meet with weaknesses, signature attack cues, enraged chain and notes (`? ? ?` until encountered).
- **Hold-release cues**: press and hold before the window closes, then release inside the window.
- **Spark meter** (0–100): builds with good/perfect cues, perfect guards, counters and Link Guard. At 100% Spark Burst appears in the command menu.
- **Defence**: when an enemy's turn comes it winds up its own **signature attack** (a callout banner appears on the stage and the message names the move), then launches it from the right toward the cogmouse on the left. Answer the matching cue during the timing window: A to hop/duck/dodge or B to magnet-parry. Bosses chain multiple cues (e.g. A → B, B → A, or A → B → A for the Night Emperor). Good defence dodges and counters; perfect defence adds extra Spark.
- **Defence animations**: while the attack approaches, the defender braces for the required cue (crouched with a gold ring for A, magnet raised with a cyan ring for B). On a successful cue the hero hops over the blow (dodge) or snaps the magnet into a deflect burst (parry); on a miss the hero is knocked back with a red impact flash. Hit enemies flash, tremble and pop their damage number.
- **Boss phase 2 (ENRAGED)**: when a boss drops to 50% HP or below it turns **ENRAGED** — a red aura, an `ENRAGED` pill, a red callout banner and a `[ENRAGED]` message mark it. Enraged attacks hit 20% harder and use a longer, faster cue chain:

| Boss | Base chain | Enraged chain |
| --- | --- | --- |
| Copper Cap | B | B → B |
| Vapor King | A | A → A |
| Starling | A → B | A → B → A |
| Dune King | B | B → B → A |
| Frost Warden | A | A → A |
| Sky Tyrant | A → B | A → B → A |
| Sunken Warden | B | B → A |
| Clockwork Duo | B → A | B → A → B |
| Storm Herald | A → B | A → B → A |
| Night Emperor | A → B → A | A → B → A → B |

- **Statuses**: burn/shock tick damage at the start of the enemy's action; stun skips a turn; defence-down softens armour.
- **Timing Assist** and **Haptics** are toggleable in Settings (saved under `bros-saga:settings`), together with separate **Music** and **Sound effects** volume sliders.
- **Audio**: dedicated SFX for kicks, magnet pulls, LINK hits, fire, thunder, cogwheels, sparks, shields, healing, parry and dodge cues; an ENRAGED boss speeds up the score and adds an extra drive layer.

### Enemy signature attacks (right → left)
Every enemy has a unique attack name, animation and defence cue, defined in `src/data/enemies.ts` (`attackMove`) and drawn procedurally by `src/render/BattleFx.ts`:

| Enemy | Attack | Visual | Defence cue |
| --- | --- | --- | --- |
| Boltbug | KEY SPIN | spinning wind-up beetle | A HOP! |
| Visecrab | VISE CLAMP | clamping bench vise | B PARRY! |
| Flitta | DIVE PECK | swooping blue dart | A DUCK! |
| Emberling | CINDER LOB | arcing fireball with ember trail | A DODGE! |
| Lumoss | GLOW PUFF | glowing lantern puffs | A LEAP! |
| Pebble | BOULDER ROLL | rolling boulder | B PARRY! |
| Gusto | GALE BLAST | layered wind crescents | A BRACE! |
| Mimicap | LID SNAP | chomping golden chest | A HOP! |
| Copper Cap (boss) | SHIELD RAM | ramming copper shield | B PARRY! |
| Vapor King (boss) | VAPOR WAVE | drifting rain cloud | A DODGE! |
| Starling (boss) | STARFALL | volley of golden stars | A DODGE! → B PARRY! |
| Sandworm | BURROW STRIKE | sand mound & eruption | A LEAP! |
| Iceling | ICICLE SPEAR | three ice spears | B SMASH! |
| Skyfin | SONIC RING | violet sound crescents | A DUCK! |
| Dune King (boss) | SAND QUAKE | cresting sand waves | B PARRY! |
| Frost Warden (boss) | FROST BREATH | widening frost beam | A DODGE! |
| Sky Tyrant (boss) | THUNDER DIVE | storm cloud & lightning | A DODGE! → B PARRY! |
| Crystal Bug | PRISM SHARDS | spinning crystal shards | A WEAVE! |
| Ash Golem | MAGMA SLAM | glowing rock arc & embers | B PARRY! |
| Tide Wraith | TIDAL CRASH | curling wave with foam | A DODGE! |
| Void Moth | VOID ORB | pulsing dark orb | A SLIP! |
| Sunken Warden (boss) | BEACON FLARE | rotating rays & lance | B REFLECT! |
| Clockwork Duo (boss) | GEAR BARRAGE | flying cogwheels | B PARRY! → A DODGE! |
| Storm Herald (boss) | TEMPEST BOLTS | twin bolts & rain | A DODGE! → B PARRY! |
| Night Emperor (final boss) | ECLIPSE BEAM | dark sun & eclipse beam | A DODGE! → B PARRY! → A LEAP! |

Dual-target partner cues follow the base or enraged chain for Emberling, Sandworm, Skyfin, Tide Wraith, Dune King, Frost Warden, Sky Tyrant, Storm Herald and Night Emperor (see the traits & dual-target section above).

### Protagonist attack animations (left → right)
Every player move and item has its own left-to-right choreography, drawn procedurally by `src/render/HeroFx.ts`. The active hero (or both cogmice for Twin Arts) advances across the stage as the timing cues are hit, lands the blow on the enemies on the right, then walks back during the resolve window:

| Move | Animation (left → right) |
| --- | --- |
| **SPRING KICK** | Nib bounds twice across the stage on spring boots, landing on the target with a bounce ring. |
| **MAGNET PULL** | Tock aims the horseshoe magnet; field waves and rings yank the target. |
| **Ember Kick** | Nib's heated spring kick launches a trailing ember. |
| **Static Pull** | Tock charges the magnet and fires a crackling arc. |
| **Cog Combo** | Nib springs in, then Tock follows with a magnet pull (combo impact flash). |
| **Gearstorm** | Both heroes spin to mid-stage and unleash a volley of cogwheels across every enemy. |
| **Clockstar Rush** | Both heroes charge a golden clockstar at mid-stage, then sweep it across all enemies. |
| **Spring Storm** | Three spinning hops to the target with spring rings. |
| **Anvil Drop** | Hero leaps high, then a giant anvil drops onto the enemy row with a shockwave. |
| **Forge Rush** | Nib dashes through three forge gates in a trail of fire, burning the target. |
| **Arc Tether** | Tock charges a static orb, then chains lightning to every enemy. |
| **Link Guard** | Both heroes brace inside a rotating cyan/gold shield bubble. |
| **Spark Burst** | Both heroes gather sparks, advance and unleash a cyan-gold energy wave across all enemies. |
| **Ember Bun / Spark Root / Second Wind / Winding Key** | Floating bun or root with healing/boosting sparkles, a green-cyan wind swirl around both heroes, or a spinning golden brass wind-up key with rising LINK sparks. |

### Items, progression and replay
- **Ember Bun** heals 30 HP; **Spark Root** boosts power for the battle; **Second Wind** revives a fainted mouse at half HP; **Winding Key** restores 3 LINK (internal IDs stay save-compatible).
- Six field powers unlock by level and double as battle techniques; **14 badges** (max 2 equipped) tune stats, timing windows, loot, perfect hits and starting LINK (WIND-UP CORE).
- XP levels each mouse independently to level 20; choose POWER / DEFENCE / SPEED on level-up.
- Five minigames, six side quests, achievements, collections (including 39 Clockstar cogs), four challenge modes, New Game+, endless dungeon, boss rush, daily seeded challenges and local leaderboards.
- Save format is **v5** (`bros-saga:save`); v4 saves migrate automatically (old item/move ids renamed), v1–v3 saves are normalised, and optional `twinUses`, `cogs` and `coopLocks` fields are restored when present. Chests can hold Ember Buns, Spark Roots, Second Wind or Winding Keys.

## Art pipeline

The dioramas are built procedurally in Blender and rendered with the Workbench engine at 480×270 with anti-aliasing off. Re-running the scripts is deterministic.

```bash
blender --background --factory-startup --python blender/build_art.py
blender --background --factory-startup --python blender/build_sprites.py
blender --background --factory-startup --python blender/build_tiles.py
```

- `build_art.py` outputs `public/art/areas/<area>.png` plus `title.png`, `og.png` and all PWA/apple-touch icons (`title.webp` is converted from `title.png` for the web shell). The title art now features Nib and Tock under the golden Clockstar gear.
- `build_sprites.py` renders Nib, Tock (5 poses: idle, walk ×3, action), 25 enemies (2 frames each) and the chest into `public/art/sprites/atlas.webp` + `atlas.json`. A contact sheet is written to the system temp directory (`bros-sprites-preview/`).
- `build_tiles.py` renders 4 ground and 2 wall variants per area plus themed exit arches and quest NPCs into `public/art/tiles/atlas.png` + `atlas.json`.

### Ambient life and score
Per-area particle layers (pollen, fireflies, embers, snow, rain, sand, bubbles, gold motes…) and reduced-motion support. `src/systems/AudioSystem.ts` plays the 18 runtime-synthesised tracks from `src/data/music.ts` plus new cue sounds (`good`, `timing`, `miss`, `warn`, `counter`, `hurt`); the Sound Room in Settings previews every track.

## Mobile and PWA

Landscape-first (`orientation: landscape`), safe-area insets, on-screen D-pad and A/B/SWAP/POWER touch buttons in the overworld. In battle the command panel sits inside the 16:9 canvas, enemy cards line the top, both cue buttons live in the panel with pointerdown/pointerup hold support. The command grid uses four columns with two visible rows and vertical scrolling (so the panel stays compact below the characters' ground line even with many moves), and the message/popup feedback is anchored to the shared stage line. On short landscape phones the enemy-card heading is hidden, the command grid becomes a compact four-column strip with descriptions hidden, and the battle panel starts well below the right-side enemy stage. The UI also stacks into a single column in portrait Settings. The service worker precaches the shell, title, icons, sprite/tile atlases and 13 WebP backdrops (lazy-loaded per area); manifest and offline reload are covered by the smoke tests.

## Install and run

```bash
cd games/bros-saga-pwa
npm ci
npm run dev        # http://localhost:5175/
npm run build
npm run preview
npm test
npm run test:browser   # headless Chrome desktop smoke; pass base URL as first arg
npm run test:mobile    # landscape/portrait mobile checks; pass base URL as first arg
```

`CHROME_PATH` can point to Chrome/Chromium for the smoke scripts; common Windows/macOS/Linux paths are auto-detected.

## Controls

### Touch
- **D-pad** — move the leading mouse; the other follows.
- **A** — Nib: spring hop / open chests / pre-emptive kick; in battle: active A cue (also hold-release).
- **B** — Tock: magnet pull / spark caches / pre-emptive pull; in battle: active B cue (also hold-release).
- **SWAP** — change the leader in the overworld; in battle select which mouse acts next.
- **POWER** — field abilities.
- **MENU** — pause; in battle cards/buttons let you `TARGET` an enemy, `SWAP` the active mouse and press `A`/`B` cue buttons.

### Desktop
Arrows/WASD move · J/Space/Enter = A · K/X = B · Tab/Shift = SWAP (field and battle) · Q = cycle battle target · Esc = menu. In battle: number keys 1–9 select commands, A/B keys handle cues (hold for charged cues), `T`/target cards also select targets.

## Testing

```bash
npm test              # 71/71 logic tests
npm run test:browser  # settings, tutorial, multi-enemy battles, cue feedback, hit grades, victory celebration, boss quotes/enrage, bestiary traits, seals, 14 badges, Winding Key, dual cues, Twin ranks, shop, cogs, twin locks, offline PWA, screenshots
npm run test:mobile   # 844x390 + 390x844 layout, tutorial overlay, same-height stage, protagonist/enemy attacks, shop layout, traits/banter, dual-target partner cues, Twin rank menu, volume sliders, settings, screenshots
```

Tests (`npm test`, 96 tests): Twin Link, engine (fixed step, quality governor, input latch), save v5 migration from a real v4 save, the score composer, Italian coverage and an automated campaign run per difficulty. The logic suite covers the new cogmice, save migration, double-bounce timing, wrong-button/miss handling, hold-release cues, OK/GOOD/PERFECT hit grading, Twin Art LINK costs and ranks (RANK II/III unlock, menu labels, onTwinUse, misses), Winding Key/perfect LINK/WIND-UP CORE, Spark Burst, Timing Assist, three-enemy target/round flow, magnet parry, Link Guard, item names, all five enemy traits (spiky damage, healer AI, bomber explosions, shields and magnet stripping, thief steal/recover), dual-target partner cues and per-hero defence outcomes, escorts, unique enemy attacks, same-ground-line stage layout, right-to-left attack progress, left-to-right protagonist move progress/poses (including item_winding), defence outcomes and poses, tutorial state machine, boss enraged chains/phase 2 and sealed exits, early/late/wrong timing feedback, bestiary data, post-battle grace/enemy clearing, chest/cache/cog/twin-lock persistence, deterministic spark caches, 3 cogs + twin lock per area and the 39-entry cog collection.
