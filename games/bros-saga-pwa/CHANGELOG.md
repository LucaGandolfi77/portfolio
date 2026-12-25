# Changelog

Tutte le modifiche rilevanti sono documentate in questo file.

## [Unreleased]

## [0.8.0] - 2026-12-22

### Added

- **Twin Link** central mechanic: per-twin basic verbs (Nib SPRING KICK marks STAGGERED, Tock MAGNET PULL marks CHARGED); the other twin's solo hit on a marked enemy is a LINK (×1.5 damage, +2 LINK, +8 Spark, link arcs, sound). The BP meter is now the LINK meter.
- **Difficulty** Relaxed / Normal / Hard (timing window ×1.35/×1/×0.8, enemy damage ×0.7/×1/×1.25) in Settings.
- **Mobile**: one-zone 8-way D-pad with dead zone and nub, pointer-captured buttons (released on up/cancel/lost capture), adjustable button size, left-handed layout, real portrait layout (scene on top, control deck below), larger landscape-phone targets; pause + audio suspend on `visibilitychange`/`pagehide`; iOS audio unlock on touchend/click/keydown.
- **Engine**: fixed 60 Hz simulation with render interpolation, automatic quality governor (backing store 960×540 ↔ 480×270), cached static tile layer, pooled particles, allocation-free input frames, change-only HUD writes, idle-time backdrop warm-up of the next area.
- **2.5D art**: Blender sprite atlas re-rendered at 3× with studio lighting (WebP, ~106 KB), new Nib/Tock silhouettes and enemy designs (Boltbug, Visecrab, Lumoss, Mimicap), horseshoe-magnet visuals, battle parallax (backdrop / fighters / foreground motes), reduced-motion setting. Bake-off real-time three.js vs pre-rendered sprites documented in `docs/DESIGN.md`.
- **Original score**: `src/audio/composer.ts` turns compact themes into 8-bar A/B loops (pad, bass, lead, arpeggio, fills); 19 themes (menu, 13 areas, battle, boss, final boss, minigame, ending); adaptive layers, low-HP heartbeat, beat-aligned theme switches, master limiter; new LINK sound.
- **Italian / English**: browser-detected language, switchable in Settings; DOM observer + `L()` for canvas text; pattern-based dynamic messages.
- **Ending**: illustrated epilogue with run stats, credits, New Game+ shortcut and its own theme.
- **Tests**: automated campaign run (bot clears every boss on each difficulty), composer, i18n coverage, Twin Link, engine, save migration; smoke tests extended with the story ending and forced to English.
- Docs: `docs/AUDIT.md`, `docs/ORIGINALITY.md`, `docs/DESIGN.md`.

### Changed

- Originality pass: moves, items, powers and enemies renamed to original designs (SPRING KICK, MAGNET PULL, EMBER KICK, STATIC PULL, SPRING HOP, MAGNET TOSS, SPRING ROPE; Ember Bun, Spark Root, Second Wind; Boltbug, Visecrab, Lumoss). Save **v5** with tested v4 migration of item and move ids.
- Removed the HUD `backdrop-filter` (largest frame-time cost on phones).

### Fixed

- Beating Starling or Sky Tyrant mid-campaign showed the ending; only the Night Emperor ends the story now.
- The service worker precached a missing `atlas.png`, so the game never became available offline.
- Taps shorter than one frame were lost (input is now latched until read).
- Hold buttons could stick when a finger slid off (`pointerleave` release replaced by pointer capture).
- Music scheduling stalled on long frames (now a 25 ms timer with lookahead).

## [0.7.0] - 2026-12-17

### Added

- **BP economy & Winding Key**:
  - New item `winding` (**WINDING KEY**, kind `bp`, value 3): restores 3 BP in battle (capped at 10), starts in the inventory, can be found in chests (`CHEST_ITEMS = ['mushroom', 'pepper', 'oneup', 'winding']`) and is sold in the shop. `HeroFx` draws a spinning golden key with rising BP sparks (`item_winding`).
  - Resolved attacks now grant +2 BP on a **PERFECT** grade (instead of +1); Spark/heal item animations and menu entries include the Winding Key.
  - New badge `battery_core` (**WIND-UP CORE**, 20 coins, `effects.bpStart: 2`): every battle starts with 3 + bonus BP (cap 10). `BadgeSystem.bonus()` aggregates `bpStart`.
- **Enemy traits** (`EnemyTrait`: `spiky`, `healer`, `bomber`, `shielded`, `thief`):
  - `spiky` (Shroom, Ash Golem, Crystal Bug): jumps deal ×0.25 damage and append `SPIKY!`.
  - `healer` (Gusto, Shroom): instead of attacking, heals the most wounded living ally below 70% HP for 18% max HP (`onHeal` callback, `+X` popup/ring/emote).
  - `bomber` (Emberling, Void Moth): detonates on defeat for 25% max HP to every other living enemy, chains through bombers, shows `BOOM!` and reports damage (`onBoom` callback).
  - `shielded` (Pebble, Copper Cap): starts with a shield of `round(hp * 0.3)`; hammers strip shield twice as fast, overflow carries to HP; canvas shield pill and enemy-chip shield line.
  - `thief` (Mimicap, Flitta): steals 6 coins on a landed hit (`onSteal`) and returns all stolen coins when defeated (`onRecover`), with messages and popups.
  - `TRAIT_INFO` documents all traits; Bestiary shows trait tags and descriptions; enemy chip titles list traits + shield.
- **Dual-target enemy attacks**:
  - `EnemyAttackDef.partnerCues` + `CueSpec.target: 'active' | 'partner'` for nine enemies: Emberling, Sandworm, Skyfin, Tide Wraith, Dune King, Frost Warden, Sky Tyrant, Storm Herald and Night Emperor. `defenseCuesFor()` appends partner cues after the base or enraged chain.
  - `BattleSystem` tracks per-target hits/perfects/needs/misses; a miss on one target's cue still lets the partner answer their chain. Each cogmouse resolves independently (`defendResult`/`defendPartnerResult`, `defendButton`/`defendPartnerButton`, `defendPerfect`/`defendPartnerPerfect`): success counters, failure takes damage, and partner messages are prefixed with the mouse's name.
  - `BattleCueView.target` and `BattleView.attackPartnerButton` expose partner prompts. UI cue hints show `TOCK: PARRY!`-style labels; Renderer moves the cue ring, brace/hammer poses, defend contexts and enemy attack travel to the right hero, and draws both cogmice's defence animations.
- **Twin Art ranks**:
  - `BattleMove.ranks` defines RANK II / RANK III for Cog Combo (4/6 BP, power 36/45, 3/4 cues), Gearstorm (7/9 BP, power 44/54, 4/5 cues) and Clockstar Rush (9/10 BP, power 58/68, 5/6 cues, hold-release finish).
  - Rank comes from persistent `twinUses` (`twinRankForUses`: RANK II at 2+ successful uses, RANK III at 5+). Successful uses increment through `onTwinUse(moveId, uses, rank)`; total misses do not count. Menu entries show `· RANK II/III`, rank BP cost and detail; unaffordable Twin Arts are greyed out until affordable (`menu[].disabled`). `moveAtRank()` selects effective BP/power/cues.
  - `twinUses` persists in the v4 save, is passed into `BattleSystem`, restored on load/New Game+ and reset on New Game.
- **Emotes & banter**:
  - Renderer `emoteBro()` / `emoteEnemy()` comic bubbles (cream rounded bubble with tail, pop-in, world + battle anchors) for `!`, `?`, `!!`, `★`, `>_<`, `...`; triggered on battle start, PERFECT hits, hero hurt, low HP, boss enrage, cog pickups and twin locks.
  - Nib/Tock banter quips for non-boss battle starts, occasional PERFECT hits and low HP via `Game.banterText`/`banterTimer`; floating tip priority is tutorial → boss/enraged quote → banter, with a dedicated banter style.
- **Cobble Town Cog Shop**:
  - New supply stall in Cobble Town (`Overworld.shop`, rendered as a striped awning stall with shopkeeper and SHOP sign; A near it fires `onShop`).
  - `UI.shop()` lists Ember Bun (8), Spark Root (10), Second Wind (18), Winding Key (12) with owned counts, coin total, buy buttons and purchase feedback; `Game.openShop()/buyItem()/closeShop()` handle pause/world transitions, saving and SFX.
- **Hidden Clockstar cogs**:
  - `generateArea()` places 3 deterministic walk-over collectibles (`AreaData.collectibles`) per area (39 total). `Overworld` collects them on contact (`onCog`), persists keys in `cogs`/`getProgress()`, and `Game` rewards 5 coins per cog (+25 bonus for all 3), unlocks `${areaId}:${index}` in the new `cogs` collection category (CLOCKSTAR COGS x/39) and shows dialogue/emote/popups. Renderer draws spinning glowing brass gears.
- **Area twin locks**:
  - One `AreaData.coopLock` pedestal per area, persisted in `coopLocks`/`getProgress()`. Press A near the spring socket to latch it (5-second window, timer bar rendered), then B near the hammer socket to release it for +15 coins (`onCoop`); wrong order or timeout resets with feedback. Renderer draws a two-socket A/B pedestal, primed glow/timer and unlocked check mark.

### Changed

- `BattleEnemyView` adds `traits`, `shield`, `stolen`; `BattleCallbacks` adds `onHeal`, `onBoom`, `onSteal`, `onRecover`, `onTwinUse`; `WorldCallbacks` adds optional `onCog`, `onCoop`, `onShop` and extended `getProgress` fields; `UICallbacks` adds `onBuyItem`/`onShopBack`.
- `Overworld` map generation now includes collectibles and twin lock without changing chest/cache positions; tests/callbacks without the new optional hooks stay compatible.
- UI command-grid signature includes rank labels/disabled state so Twin Art rank unlocks refresh immediately; How to Play and Bestiary copy updated.
- README/CHANGELOG updated; version bumped to 0.7.0; catalog description and generated catalog refreshed.

### Tests

- Logic suite expanded from 49 to **71 tests**: BP item/perfect BP/WIND-UP CORE, all five traits (spiky, healer, bomber, shield, thief), dual-target data and per-target resolution (including enraged partner chains), Twin rank data/menu/cost/unlock/miss, shop stock/prices, cog collection/bonus/persistence, twin-lock timer/order/persistence/shop interaction, and 3 cogs + twin lock in every area.
- Browser smoke expanded with town shop purchase flow, pebble shield/traits chip + banter tip + Winding Key animation, Emberling dual-target partner cue resolution, RANK II menu/chain/perfect use/persistence, cog pickup + Collections `/39`, twin lock prime/release + save, and Bestiary traits/dual cues; refreshed screenshots include `06-town-shop.png`, `06b-shop.png`, `07-pebble-traits.png`, `07b-winding-key.png`, `08b-dual-partner-cue.png`, `08c-dual-resolve.png`, `09-twin-rank-menu.png`, `09b-twin-rank-perfect.png`, `10-cog-world.png`, `10c-collections-cogs.png`, `11b-twin-lock-primed.png`, `12-bestiary-traits.png`.
- Mobile smoke expanded with the responsive shop, banter tip, thief trait chip, dual-target partner cue layout/resolution and RANK II mobile menu (`mobile-02c-shop.png`, `mobile-03c-dual-partner-cue.png`, `mobile-03d-twin-rank.png`); all existing desktop/mobile/PWA checks remain green.

## [0.6.0] - 2026-12-17

### Added

- **OK / GOOD / PERFECT hit grading**:
  - The timing press is now graded in three bands: **PERFECT** in the white core, **GOOD** in the inner band of the yellow window and **OK** on the outer rim. `judgeCursor()` returns the cue grade; `onGoodCue(grade)` tracks ok/good/perfect presses, Spark gain (1/3/7) and a dedicated `ok` blip.
  - At the end of a move `BattleSystem` computes `hitGrade` (`miss` | `ok` | `good` | `perfect`, exposed on `BattleView`): all cues perfect → `perfect`; strong average (inner-band/good presses) → `good`; partial chain or mostly OK presses → `ok`; no cues → `miss`. Multipliers now scale: single-cue perfect 1.5× / good 1.15× / ok 1.0×, multi-cue gets +6% on good chains, +12% on perfect chains. Counters carry their own counter grade (`perfect` on all-perfect guards, `good` otherwise).
  - **Fun hit effects scaling with the grade**: PERFECT hits trigger a gold screen flash, 26-particle burst, 4-point sparkle ring, double shockwave ring, a bigger damage number and a large **PERFECT HIT!** popup with a heavy screen kick; GOOD hits get a cyan ring + light flash + **GOOD HIT!**; OK hits get a small **OK HIT!** popup; MISS/weak hits stay muted. Perfect defence counters add a cyan flash and ring at the defender.
  - New Renderer effect toolkit: `ring()`, `flash()`, `sparkBurst()`, `confetti()`, spark/confetti particle shapes, pop-in scaled popups with outlines and bigger popup sizes.
- **Post-battle animations**:
  - **Victory**: defeated enemies spin, shrink and poof away; confetti fountains fall for ~3 s; Nib and Tock hop and cheer with twinkling stars; a bouncing **VICTORY!** banner pops in with side stars; flash/kick on transition. The celebration keeps running while the victory panel with CONTINUE is shown.
  - **Defeat**: red flash, a **DEFEATED...** banner pops in over the stage and dizzy stars circle above both fallen cogmice while the RETRY panel is shown.

### Changed

- `AudioSystem` adds the `ok` cue blip; `Game` callbacks route cue popups (`OK!`, `GOOD!`, `PERFECT!`) and resolved-hit popups (`OK HIT!`, `GOOD HIT!`, `PERFECT HIT!`) plus grade-scaled bursts, rings, flashes and shakes; `onHit` also handles status ticks separately.
- README/CHANGELOG updated; logic tests expanded to 49 (three-band grading, damage ordering, partial/mixed chains, miss grade, `ok` sound); browser smoke checks the perfect hammer grade and the running victory celebration animation; refreshed screenshots including the new victory/hero FX.

## [0.5.0] - 2026-12-17

### Added

- **Overworld persistence & post-battle grace**:
  - Opened chests and smashed spark caches are now saved per area (`openedChests` / `openedCaches` in the v4 save) and restored by `Overworld.load()` through `getProgress`, so reloading an area or the save no longer respawns loot. New Game+ resets them.
  - Winning a roaming battle removes that enemy instance (`clearDefeatedEnemy()`) and starts a 1.6 s encounter grace window (`startGrace()`), preventing an instant re-encounter with the same enemy; losing a battle reloads the area and sets a 1.2 s grace. Run modes also grant grace on return to the overworld.
- **Separate audio volumes & dedicated SFX**:
  - Settings now has independent **Music** and **Sound effects** sliders persisted in `bros-saga:settings` (`musicVolume`, `sfxVolume`; legacy `volume` is migrated).
  - `AudioSystem` routes music/SFX through separate gain buses plus one-shot filtered-noise bursts. New sounds: `fire`, `thunder`, `cogs`, `spark`, `shield`, `heal`, `parry`, `dodge`, `enrage`.
  - Move-specific SFX play when selecting JUMP/HAMMER/Cinder Hand/Arc Hand/Twin Arts/items, parry and dodge sounds play on successful defence, and ENRAGED bosses speed up the score (+14% tempo) with an extra octave/percussion drive layer.
- **Bestiary** in the main menu (`UI.bestiary()`): lists all 25 enemies with seen/unseen state, WEAK/RESIST info, signature attack name and cue chain, enraged chain for bosses and the enemy's note/dialogue. Enemies are unlocked in collections on first encounter. Enemy cards in battle now show a compact `WK … · RS …` line (and tooltip) for living enemies.
- **Enemy quotes in battle**: boss encounters show the enemy's `dialogue` as an intro quote on the floating stage banner; turning ENRAGED shows the boss's new `enragedLine` (added for all 10 bosses) for a few seconds, alongside the ENRAGED! popup.
- **Early/Late timing feedback**: `BattleSystem` exposes `missKind` (`early` | `late` | `wrong` | `slow` | `miss`), set for wrong buttons, early/late taps and hold releases, and timeout. Feedback popups now read **EARLY!**, **LATE!**, **WRONG!**, **TOO SLOW** instead of a generic MISS (stun skips no longer show MISS).

### Changed

- `UI.settings()` renders two volume ranges (`data-vol="music"` / `data-vol="sfx"`); `UICallbacks.onVolume(kind, value)` updates `Game.updateVolume()` without re-rendering the screen.
- `UI.setTutorialTip()` accepts a `tutorial` / `quote` style; `Game.updateBattleTip()` shares the floating banner between tutorial tips and boss quotes.
- `WorldCallbacks` gains `getProgress`; `onChest`/`onCache` now pass the `"x,y"` key for persistence.
- README and CHANGELOG updated; tests expanded to 48 logic tests (early/late/wrong feedback, hold early release, bestiary data, roaming-enemy clearing + grace, chest/cache persistence) and browser/mobile smoke checks (volume sliders persistence, bestiary screen, boss intro/enraged quotes, enraged card highlight, post-battle grace, mobile volume sliders) with a new `05c-bestiary.png` screenshot.

## [0.4.0] - 2026-12-17

### Added

- **Hero defence animations** (`HeroFx.ts`, `Renderer.ts`, `BattleSystem.ts`):
  - While an enemy attack is approaching, the defender braces for the required cue: crouched stance with a gold ring for A cues, raised hammer with a cyan ring for B cues.
  - `heroDefendPose()` / `drawHeroDefend()` animate the resolve: a backward hop with trail and landing ring for **dodge**, a forward lunge with a hammer swing and deflect star burst for **parry**, and a knockback wobble with red impact slashes for **hit** (plus a damage popup).
  - `BattleView` now exposes `defendResult` (`dodge` | `parry` | `hit`), `defendButton` and `defendPerfect`; new `onHeroHit` callback feeds the hero damage popup.
  - Enemy hit reactions: `Renderer.flashEnemy()` makes struck enemies flash, tremble and scale briefly on every hit, including counters and status ticks.
- **Guided first-battle tutorial** (`src/game/Tutorial.ts`, `Game.ts`, `UI.ts`, `styles.css`):
  - First normal New Adventure starts a tutorial battle (first enemy gets boosted HP) with a floating golden tip on the stage and the command menu gated to the right move: pick **JUMP** → press **A** in the window → answer the enemy callout in defence → pick **HAMMER** → press **B** → completion tip (stored in `localStorage` under `bros-saga:tutorial`).
  - Works on desktop and mobile; disabled commands are dimmed; keyboard shortcuts respect the gate.
- **Boss guardians & sealed exits** (`areas.ts`, `Overworld.ts`, `Renderer.ts`, `Game.ts`):
  - Boss areas now mark the right exit with `requiresBoss`; `Overworld.exitLocked()` blocks it until the area boss is defeated and shows "The way is sealed! Defeat … to break the seal."
  - Locked doors render with a pulsing golden padlock; roaming bosses wear a golden crown marker.
  - Defeating the area boss removes it from the overworld, breaks the seal and shows "The seal on the way ahead is broken!"; defeated bosses no longer spawn when reloading the area, and New Game+ resets boss progress so every gate is sealed again.
- **Boss phase 2 (ENRAGED)**:
  - Every boss has an `attackMove.enragedCues` chain in `src/data/enemies.ts` (longer and faster than the base chain; e.g. Starling A→B→A, Clockwork Duo B→A→B, Night Emperor A→B→A→B).
  - Crossing 50% HP switches the boss to phase 2: red aura and embers on the sprite, `ENRAGED` pill, red callout banner/wind-up ring, `[ENRAGED]` in messages, red enemy card highlight, `ENRAGED!` popup and +20% attack damage. The view exposes `BattleEnemyView.enraged`; `onEnrage` callback drives the feedback.

### Changed

- `BattleSystem` tracks per-enemy `phase`, uses `enragedCues` in `beginNextEnemy()` and `update()`, and checks enrage after player attacks, counters, Link Guard counters and status ticks.
- How to Play copy documents boss seals and enraged phase 2.
- README and CHANGELOG updated (boss phase table, tutorial, defence animations).
- Tests: logic suite expanded to 44 tests (enraged cue chains, phase 2 trigger/chain/damage, defence outcomes/poses, tutorial state machine, sealed exits and overworld gate); browser and mobile smoke tests cover the tutorial (desktop + mobile), dodge/parry resolve feedback, boss enrage popup and sealed boss areas, with new screenshots `02c-tutorial.png`, `02d-tutorial-defend.png`, `02e-tutorial-hammer.png`, `05d-boss-enraged.png`, `mobile-02b-tutorial.png`.

## [0.3.2] - 2026-12-17

### Added

- **Shared ground line on the battle stage** (`src/render/battleLayout.ts`): Nib and Tock (left) and all enemies (right) now stand on the same feet line (`STAGE_FEET_Y = 164`), so every attack crosses the stage horizontally — enemies right → left, protagonists left → right. Hero slots are aligned at the same height too.
- **Protagonist attack animations** (`src/render/HeroFx.ts`): every player move and item now has its own left-to-right animation driven by the cue engine. `heroAttackPoses()` moves the active mouse (or both for Twin Arts) from the left slot toward the target as cues are hit and walks them home during the resolve window; `drawHeroAttack()` renders the effects:
  - JUMP (two bounces onto the target), SPRING STORM (three spinning hops), HAMMER (step-in + golden hammer swing + slash arc), Cinder Hand (trailing fireball), Arc Hand (charged lightning bolt), Cog Combo (Nib spring + Tock hammer), Gearstorm (cogwheel volley across all enemies), Clockstar Rush (golden clockstar sweep), Anvil Drop (leap + giant anvil-hammer slam with target zone), Forge Rush (three-gate fire dash), Arc Tether (chain lightning to every enemy), Link Guard (shield bubble around both heroes), Spark Burst (cyan/gold energy wave), Ember Bun / Spark Root / Second Wind (floating item icons and sparkles/wind swirls).
- **BattleView move animation state**: `moveId`, `moveProgress` (latched with the timing cursor and per-cue hits) and `resolveProgress`; `BattleSystem` tracks `cueAnim`, `lastMoveProgress`, `resolveTotal` across `select`, `onGoodCue`, `resolveAttack`, `resolveDefend` and items.

### Changed

- Enemy attack effects (`BattleFx.ts`) now launch horizontally at the heroes' height; the callout banner sits above the stage at y≈54.
- Bursts, damage popups and PERFECT/GOOD/MISS feedback re-anchored to the new ground line (player feedback in the clear middle area, defence feedback beside the cue ring).
- Battle HUD compacted so the lower-right command panel stays below the characters: desktop grid is 4 columns × 2 visible rows with vertical scroll; short landscape phones use a 4-column compact strip with descriptions hidden and the enemy-card heading removed. The panel now starts around canvas y≈183 on both desktop and mobile.
- How to Play copy mentions the shared stage line and the left-to-right protagonist attacks; README documents both attack tables.
- Tests: logic suite expanded to 36 tests (same-ground-line alignment, protagonist move progress/resolve windows, pose choreography left → right and return, all moves finite); browser and mobile smoke tests verify the protagonist hammer/jump animation progress and resolve follow-through, with refreshed screenshots (`03-battle.png`, `03b-power.png`, `03c-hammer-cue.png`, `04-action.png`, `04b-enemy-attack.png`, `mobile-02-battle.png`, `mobile-03-timing.png`, `mobile-03b-enemy-attack.png`).

## [0.3.1] - 2026-12-17

### Added

- **Battle stage layout** (`src/render/battleLayout.ts`): Nib and Tock stay on the left side of the battle canvas while 1–3 enemies are staged on the right side. Shared by the renderer and by hit/feedback anchoring in `Game.ts`.
- **Smaller enemies**: enemy sprites are rendered at 1.7× (single), 1.45× (pair) and 1.3× (triple) instead of 2.6×/2.0×/1.65×, with bosses at +6%, target markers and status pills repositioned to fit the right-hand stage.
- **Unique signature attack for every enemy**: all 25 enemies now own a distinct `attackMove` (name + kind + defence cues) in `src/data/enemies.ts` — e.g. Grubbo's BELLY BOUNCE, Snapper's JAW SNAP, Flitta's DIVE PECK, Copper Cap's SHIELD RAM, Starling's STARFALL, Night Emperor's ECLIPSE BEAM.
- **Right-to-left attack animations** (`src/render/BattleFx.ts`): 25 bespoke procedural attack visuals (projectiles, arcs, jaws, waves, beams, bolts, cogs, eclipse) travel from the acting enemy toward the defending cogmouse, plus a dotted wind-up telegraph, a rotating charge ring and an attack callout banner (`! NAME [A/B]`).
- **BattleView attack state**: `enemyActing`, `attackName`, `attackKind`, `attackButton`, `attackProgress`; enemy cards also expose `attackName`/`attackKind` and a tooltip.

### Changed

- `BattleSystem` uses each enemy's `attackMove.cues` for defence instead of shared telegraph defaults; wind-up and defend messages name the attack (`GRUBBO uses BELLY BOUNCE!`, `FLITTA: DIVE PECK! DUCK! — press A`).
- Bursts, damage popups and PERFECT/GOOD/MISS feedback now anchor to the real enemy/hero stage slots; player-attack popups moved to the clear middle of the canvas so they no longer drift under the enemy cards.
- Mobile battle HUD compaction on short landscape screens: enemy-card heading hidden, command grid in three compact columns with single-line descriptions, so the battle panel starts below the right-side enemy stage and enemies stay visible.
- How to Play copy mentions the per-enemy signature attacks and the left/right stage layout.
- Tests: logic suite expanded to 34 tests (unique attacks, layout bounds/ordering, wind-up/defend attack state, multi-enemy signature rotation); browser and mobile smoke tests now cover the enemy attack flow, callout/cue match and mobile layout, with fresh `04b-enemy-attack.png` and `mobile-03b-enemy-attack.png` screenshots.

## [0.3.0] - 2026-12-17

### Added

- **Rebrand to TWINSPARK SAGA — The Clockstar Letter**: new original duo **Nib & Tock**, two cogmice of the Clockwork Wards (round forge-mouse with brass goggles, ember scarf, spring tail and hammer gauntlet; tall storm-rat with long ears, monocle, striped scarf, coil pack and magnetic glove). No caps, moustaches or overalls.
- **Multi-enemy battles (up to 3)**: enemy formations scale with area encounters, bosses bring escorts (up to 2), enemy HP cards are clickable to pick a target, `TARGET` button/Q cycles, `SWAP` button/Tab chooses the next cogmouse, per-enemy statuses and attack queues.
- **A/B cue engine**: data-driven cue sequences (`CueSpec`) with `tap` and `hold` (press & release) kinds, per-cue speed/window scaling, white perfect core, wrong-button and miss handling, partial chain damage.
- **New move sets**: JUMP is a two-bounce A chain; HAMMER is a timed B swing that stuns; Cinder Hand/Arc Hand; Twin Arts **Cog Combo** (A,B), **Gearstorm** (A,B,A, all enemies), **Clockstar Rush** (A,B,B, hold-release A, all enemies); Spark techniques **Spring Storm**, **Anvil Drop** (A + hold-release B, all), **Forge Rush**, **Arc Tether** (hold-release B, all, shock), **Link Guard** (timed B counter shield) and the **Spark Burst** finisher unlocked by the new **Spark meter** (0–100).
- **Defence patterns**: jump-telegraph low attacks use A, hammer-telegraph heavy attacks use B parry, blasts use a tighter A dodge; bosses chain multiple cues (Starling A→B, Clockwork Duo B→A, Sky Tyrant A→B, Storm Herald A→B, Night Emperor A→B→A).
- **Overworld updates**: hammer-smashable **spark caches** for coins, jump vs hammer pre-emptive openings, renamed field powers and dialogues.
- **Settings**: Timing Assist (wider good/perfect windows) and Haptics toggles persisted in `bros-saga:settings`; the pause-settings flow restores the previous scene.
- **Blender art refresh**: Nib & Tock sprite poses in `sprites/atlas.png` and procedurally rendered title/key art, OG image, app icons and `icon.svg` featuring the cogmice and golden Clockstar gear.
- **Save v4 migration**: v1–v3 saves with `pip`/`pop` are normalised to `nib`/`tock` with stat/level clamping; legacy IDs keep working.
- Terminological cleanup: Ember Bun / Spark Root / Second Wind items, Twin Heart badge, Helpful Cogmice achievement, Warm Paws quest, Inbox/UI copy rewritten for Nib & Tock.

### Changed

- BattleSystem rewritten around a turn-order queue: player action → all living enemies act in order (status ticks, stun skips, Link Guard counters) → next cogmouse, with proper return to command phase.
- UI battle HUD rebuilt for multi-enemy cards, target/swap buttons, Spark gauge, A/B cue buttons with pointerdown/up hold handling, panel-top message line and mobile layout.
- Renderer draws up to three enemies with target marker, per-enemy status badges, jump/parry pose motion and a canvas cue ring (A/B with label).
- Menu, intro, ending, How to Play, settings, manifest, metadata and docs rebranded to TWINSPARK SAGA.
- Smoke tests rewritten for cross-platform Chrome detection, new branding, spark caches, multi-enemy flow, B/hold cues, Timing Assist and boss escorts; logic suite expanded to 30 tests.

## [0.2.0] - 2026-12-03

### Added

- Blender art pipeline (`blender/build_art.py`) with one deterministic 480×270 diorama for each of the 13 areas.
- Pre-rendered title/key art and 1200×630 social image, plus 192/512/maskable PWA icons.
- Area-aware battle backdrops with a procedural fallback while art loads.
- Key-art hero panel on the main menu.
- Blender sprite pipeline (`blender/build_sprites.py`): both brothers (walk + action poses), all 25 enemies (idle frames) and the treasure chest, packed into `public/art/sprites/atlas.png` + `atlas.json`.
- Sprite atlas loader with the original procedural sprites as a fallback.
- Blender tile pipeline (`blender/build_tiles.py`): 4 ground and 2 wall variants for all 13 areas, a themed exit arch and a hooded quest NPC per area, packed into `public/art/tiles/atlas.png` + `atlas.json`.
- Tile atlas loader with the original procedural tiles as a fallback; the overworld camera is snapped to whole pixels and chests now use their native 32×16 sprite.
- Per-area ambient particle layers (pollen, fireflies, embers, snow, rain, sand, bubbles, gold motes and more) with camera parallax and reduced-motion support.
- Exit arches pulse their accent gem and quest NPCs idle-bob.
- Runtime chiptune score (`src/data/music.ts` + `src/systems/AudioSystem.ts`): one theme per area plus battle, boss, final-boss and minigame tracks, with square/triangle/saw leads, noise drums and echoes.
- Theme switching follows area changes and battle starts; a victory fanfare plays over a stopped loop.
- Title/menu theme that starts on the first interaction and returns when leaving Settings or the ending screen.
- Sound Room in Settings with previews for all 18 tracks, plus a Stop button.
- Pause-menu Settings now returns to the pause menu; resuming restores the area, battle or minigame theme.
- Browser smoke test covers the Sound Room track count and theme preview.
- q90 WebP variants of the title and all 13 area backdrops (`blender/optimize_art.sh`), cutting the startup image payload from ~1.5 MB to ~33 KB.
- Area backdrops are lazy-loaded on area entry or battle start instead of all 13 at boot; the service worker precaches the WebP set for offline play.
- Mobile battle UI: a visible timing bar and TAP TO STRIKE button inside the battle panel, plus a MENU button that opens the pause screen.
- The battle panel is right-aligned so both brothers stay visible; the HUD is aligned to the 16:9 canvas on wide screens.
- Compact menu/Settings layouts for short landscape screens, with a 4-column Sound Room.
- `tests/mobile-smoke.mjs` + `npm run test:mobile` covering manifest validity, eager-payload size, lazy backdrops, touch movement, battle layout, timing tap, pause and portrait Settings.

### Changed

- PWA manifest, apple-touch icon and Open Graph/Twitter metadata now use the new art.
- The service worker precaches the title art, PWA icons, the sprite atlas, the tile atlas and the 13 WebP area backdrops.
- Battle enemy shadows sit closer to the enemy; the chest uses a native 32×16 sprite.
- The brothers now idle on frame 0 and only animate the walk cycle while moving (overworld and battle).
- `AudioSystem` uses a Web Audio lookahead sequencer instead of the old fixed 12-note loop.

### Fixed

- Battle status text is drawn on a translucent plate so it stays readable over bright backdrops.
- Mobile battle timing is now tappable, the battle can be paused from the HUD, and both brothers stay visible beside the command panel.
- The HUD, battle panel and battle menu are confined to the 16:9 canvas, and short-screen Settings no longer clip the Stop/Back controls.

## [0.1.0] - 2026-12-03

### Added

- Imported the standalone BROS. SAGA PWA from `LucaGandolfi77/random2` at commit `61c9987`.
- Integrated the game into the portfolio catalog, Vite build and versioned service worker.
- Prima versione pubblica documentata.
