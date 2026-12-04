# STORMTIDE CREW — plan for `games/stormtide/`

## Context
You asked for a game like PokeSurvivor set in the One Piece world. One Piece and PokeSurvivor belong to other people, and your portfolio rule is that games must be original. You chose an **original pirate crew** instead. So we keep the *genre* (a "survivors" game: the hero attacks by itself, you move around hordes of enemies, pick up XP gems, choose upgrades when you level up, and fight a boss at the end) and make everything else new: the world, the islands, the characters, their names, looks and powers. The mood is an anime pirate adventure. Characters, enemies and islands are modelled with Blender scripts. It is a mobile-first PWA that also works on PC, built in phases like CHRONODRONE, and published only when you say so.

**Originality rule:** no One Piece or Pokémon names, words, designs, powers or story beats. No rubber bodies, devil fruits, Grand Line, Marines, berries or straw hats. Powers come from our own idea: **Tide Relics**, shells from a drowned god that give each crew member one element.

## Game in one paragraph
*The sea god Maraveth was shattered, and his relics wash up on cursed islands. Your crew sails the Stormtide archipelago to collect them before the Iron Admiralty does.* A run lasts 10 minutes (there is also a 5-minute mobile mode). You move with one thumb, or WASD on PC, and attacks fire by themselves. XP gems level you up, and each level offers 3 cards (new weapon, weapon upgrade or relic). A full weapon plus the right relic **evolves** into a stronger version. Every character has an **Ultimate** that fills up as you kill enemies and is fired with one button. A miniboss arrives at 5 minutes and the island boss at 10. Doubloons you earn pay for permanent ship upgrades and unlock new crew members.

## Crew (8 original characters, each with their own kit)
| Character | Role / look | Starting weapon (auto) | Passive | Ultimate |
|---|---|---|---|---|
| **Marla Vey "Anchorfist"** | captain, huge anchor on a chain | Anchor Orbit: anchor circles around her | +10% HP per level | **Seabed Slam**: shockwave + stun |
| **Kenji Tsuru** | swordsman, two coral-blue cutlasses | Tide Crescent: water slashes forward | crits leave puddles that slow enemies | **Whirlpool Dance**: dashing spin that pulls enemies in |
| **Pip Lantern** | young navigator, storm compass | Compass Spark: chain lightning | +XP pickup range | **Pocket Squall**: storm pushes enemies away and hits them |
| **Bruno Cask** | cook, iron pans | Hot Pan: pans fly out and come back like boomerangs | kills sometimes drop stew (heals) | **Grease Fire Ring**: ring of fire |
| **Ines Gale** | sniper, harpoon crossbow | Harpoon Bolt: pierces, aims at the farthest enemy | standing still = +crit | **Harpoon Volley**: 12 homing harpoons |
| **Doc Otto** | octopus surgeon wearing glasses | Ink Cloud: slow + damage over time | regenerates HP | **Eight-Arm Rush**: slaps every enemy nearby |
| **Rhea Coral** | shipwright with a toolbelt | Deploy Turret: little cannon turrets | turrets last longer | **Broadside**: an off-screen ship fires a cannon barrage |
| **Sable Moth** | ghost lantern spirit | Soul Wisps: flames orbit her | steals life on kill | **Phantom Crew**: 4 ghost sailors fight for 8 s |

A shared pool of ~12 weapons and ~10 relics (Compass Rose, Salted Heart, Barnacle Armor, Gull Feather…) gives 8 evolutions (for example Anchor Orbit + Barnacle Armor → **Leviathan Chain**).

## Islands (one boss each)
1. **Coral Shoals** (beach, palms, wrecks): crabs, gulls, jelly blobs → boss **King Clawdius** (giant crab)
2. **Fogbone Isle** (fog, graves): skeleton deckhands, lantern ghosts → **Captain Hollowgrin**
3. **Ember Reef** (volcano, lava): magma eels, fire imps → **Pyre Kraken**
4. **Frostmast Wreck** (frozen fleet): ice walruses, frost sprites → **The Rimebound Admiral**
5. **Iron Admiralty Fortress** (clockwork fort): automaton soldiers, cannons → **Grand Admiral Gearheart** (final boss)

## Tech (reusing what already works in the repo)
- **three.js r186**, vendored the same way as `games/chronodrone/vendor/` and `games/aviator/vendor/`. Top-down 3/4 camera with an orthographic-style look and anime toon shading (`MeshToonMaterial` + outline pass).
- **`games/_kit/`** for i18n (it/en), audio, storage and PWA helpers.
- **Blender pipeline** copied from CHRONODRONE: `blender/common.py`, `scripts/build-models.mjs`, `scripts/budgets.mjs`, plus meshopt packing like `games/morfalia/scripts/pack.mjs`. Headless scripts: `build_crew.py` (8 chibi characters with a simple armature and idle/run/attack/ult/hit animations), `build_enemies.py` (low-poly, made for instancing), `build_islands.py` (terrain tiles, props, boss arenas), `build_bosses.py`, `build_icons.py` (card and portrait renders).
- **Fallback first:** each model has a procedural stand-in, so the game runs and the tests pass before the `.glb` files exist.
- **Performance target:** 400 enemies and 300 projectiles at 60 fps on a mid-range phone. Enemies use `InstancedMesh` with bob/squash animation in the vertex shader. Collisions use a spatial hash, objects come from pools, nothing is allocated per frame, and quality scales automatically (pattern from `chronodrone/src/render/quality.js`).
- **Simulation separate from rendering** (`src/sim/`), with a fixed timestep and a seeded RNG, so it can be tested in Node.

Layout: `games/stormtide/{index.html, styles.css, manifest.webmanifest, sw.js, version.json, README.md, CHANGELOG.md, vendor/, models/, blender/, scripts/, src/{sim,render,ui,data,audio,i18n}, test/}`. Plus `docs/PLAN-STORMTIDE.md` (this plan, in English).

## Phases (one commit per phase, gate checks, push to main only with your OK)
- **P0 Core loop:** skeleton, PWA, joystick/WASD, Marla + 1 weapon, 3 enemy types with procedural stand-ins, XP/level-up cards, 5-minute timer, game-over screen. Unit tests for the simulation.
- **P1 Blender pipeline:** Marla, Kenji and Pip models with animations, Coral Shoals island, crab/gull/jelly enemies, toon shading and outlines.
- **P2 Full crew:** all 8 characters with weapons, passives and Ultimates, the weapon/relic pool and evolutions.
- **P3 Islands and bosses:** islands 2–5, minibosses, 5 bosses with attack patterns, the 10-minute mode.
- **P4 Meta:** ship hub, doubloons, permanent upgrades, crew unlocks, bestiary, achievements, saves.
- **P5 Polish and release:** music/SFX, juice (hit-stop, screen shake, damage numbers), it/en, performance pass, catalog entry, versioning, screenshots, publish.

## Execution rules (same as before)
- New sibling worktree from `origin/main` (`../portfolio-stormtide`, branch `feat/stormtide`). The main checkout has other people's changes and is not touched. First check that `games/stormtide` does not already exist.
- Relative paths, scoped SW caches (`stormtide-*`, `__BUILD_ID__` versioning block), no `user-scalable=no`.
- Catalog: add the game to `assets/js/catalog-data.js`, then run `scripts/versioning/generate-catalog.js`. Use the same temporary workaround as before for the three missing games, and restore the file afterwards.

## Verification (every phase)
- `node --test games/stormtide/test/*.mjs`: deterministic simulation (spawns, damage, XP curve, evolutions, a seeded 10-minute bot run that must not crash).
- Repo gates: `node scripts/run-tests.mjs`, `scripts/check-syntax.mjs`, `scripts/versioning/{validate-versions,check-pwa-caches}.js`, `scripts/audit-pages.mjs`, `scripts/audit-projects.mjs --baseline=…`.
- Playwright (from `tools/quality/node_modules`): boot, play 60 s with automated input, a level-up card, an Ultimate, offline reload, a mobile viewport, and a perf benchmark with 400 enemies that reports fps. I send you the screenshots.
- Blender: the build scripts run headless, and `budgets.mjs` checks triangle and size budgets.
