# AETHER // DREADNOUGHTS

A Victorian steampunk / Tesla-punk sky-naval combat game (3D PWA, English, offline-first). Brass-and-iron airships fight above a sea of clouds.
A genre-level homage to naval-combat games (heavy inertia, broadsides, armour angling, citadel hits); every name, ship and asset is original.

## Play
- **Campaign: The Aether War** – eight missions through all five theaters and both bosses; two bonus objectives each (three stars), first-clear rewards that unlock liveries, figureheads and ships.
- **Training Flight** – a calm sky, a moored target and a coach that follows what you actually do (throttle, rudder, altitude, aiming, HE/AP, venting). Skippable.
- **Sky Domination** – 5v5 against AI captains. Hold beacons A/B/C to 1,000 points or sink the enemy fleet.
- **Colossus Hunt** – you and four allies against the Brass Leviathan, a 40,000 hp steam fortress with Aether Pulses, drone waves and two enrage phases; hit its glowing core with AP.
- **Carrier Siege** – the Halcyon Matriarch, a flying hangar. Its Aegis field turns 70% of every shell aside while three or more drones fly: clear the swarm, then crack the hull.
- **Convoy Raid: Escort / Intercept** – solo, through a canyon of floating rocks, around a gold-bullion zeppelin.
- **Naval Command** – sea-level fleet action, no altitude: four 1940s-style warships (Kestrel destroyer, Marlin light cruiser, Warden heavy cruiser, Monarch battleship), four seas (Blue Water, Iron Squall, Channel Fog, Moonlit Strait), surface torpedoes, buoys to hold. Same rules as Sky Domination.
- **Drydock** – interactive 3D scene: spend Brass Sovereigns and Aether XP on ships, Boiler / Turret / Tesla-coil upgrades, brass figureheads and six liveries (saved in `localStorage`).
- **Replay** – every match can be watched again from any of three cameras at up to 8×. Replays are re-simulated from the recorded commands (the sim is deterministic), kept in memory until you reload.
- **Captains** – AI captains have personalities (Brawler, Sniper, Skirmisher, Guardian, Opportunist) that change range, altitude, target choice and when they run.
- **Music and ambience** – generative score and a wind/weather bed per theater; the music heats up with the fight. Sound, Music and Graphics (Auto, Battery saver 30 fps, Low–Ultra) are separate switches; `F3` shows frame rate.

Controls (press **H** in game): `W/S` telegraph (6 steps), `A/D` `Q/E` rudder, `R/F` altitude tiers, mouse look + click/Space fire (hold it and the camera rides the shell),
`Shift` spyglass, `1/2/3` HE · AP · torpedoes/Tesla Arc, `C` damage control, `V` vent, `G` class ability, `B` overdrive, `M` mute, `F9` hot-reload models.
Touch: virtual rudder, throttle lever, altitude buttons, fire buttons, spyglass.

## Theaters
Pick one on the menu; it applies to every mode and pays a bonus on the harder ones.

| Theater | What changes |
|---|---|
| Golden Sunset | the classic cloud sea at dusk |
| Thunderhead Gauntlet | permanent storm: telegraphed lightning hits the stratosphere, Tesla hulls drink it |
| Maelstrom of Gears | whirlpool current round a calm eye, orbiting islands (Sky Domination) |
| Midnight Lantern | night: detection ×0.55, beacons light ships around them for their owner |
| Orbital Ring | ringed planet, gravity ×0.4 (long flat shells), solar wind, falling meteors |

## Ship classes
| Class | Speed | Notes |
|---|---|---|
| Aether Skiff "Hornet" | 45 kn | flak, Sky-Torpedoes (fly along an altitude band), Steam-Cloud Shroud, Boiler Overdrive |
| Gale Frigate "Harrier" | 40 kn | three single-barrel flak turrets, Sky-Torpedoes, Aether Radar, Boiler Overdrive |
| Tesla Cruiser "Volta" | 34 kn | incendiary flak, AP brass, chaining Tesla Arc (jams steering), Aether Radar |
| Storm Battlecruiser "Tempest" | 29 kn | four twin turrets, Storm Coil Array (4-ship Tesla chain), Aether Radar |
| Sky-Dreadnought "Sovereign" | 24 kn | triple 400mm Steam-Rail cannons, Gatling point defence, Emergency Hull Patching |
| Siege Monitor "Bastion" | 16 kn | armoured citadel on twin gasbags, two forward quad-barrel turrets, longest reach, Gatling point defence, hull patching |

## Naval ships
| Ship | Speed | Notes |
|---|---|---|
| Kestrel destroyer | 38 kn | four 5-inch singles, three-torpedo salvos, smoke generator, flank speed |
| Marlin light cruiser | 33 kn | four twin 6-inch, torpedo tubes, radar, flank speed |
| Warden heavy cruiser | 31 kn | three triple 8-inch, radar, damage-control party |
| Monarch battleship | 27 kn | three triple 16-inch, thick belt, secondary battery point defence, damage control |

Seas: Blue Water (clear), Iron Squall (rain, heavy swell, scattered fire), Channel Fog (detection ×0.5, +25% pay), Moonlit Strait (night, +20% pay).

## Layout
```
src/sim/      physics, ballistics, armour, boiler, AI, modes: pure JS, fixed 1/60 step, seeded RNG, no DOM (tested in Node)
src/render/   three.js stage, GLSL cloud sea + sky, particles, ship views, AssetManager, camera rig, quality scaler
src/ui/       HUD canvas, minimap, DOM screens, keyboard/mouse and touch input
src/audio/    Web Audio synthesis (no sample files): effects, engine, generative music (music.js is pure and tested)
assets/models/{airships,turrets,islands}/*.glb   built by blender/*.py
blender/      headless Blender scripts (common.py = PBR palette + hardpoint helpers)
scripts/      build-models.mjs (build + budgets), gen-sw.mjs (service-worker asset list), e2e.mjs (Playwright)
test/         node --test suites
```

### Models and hardpoints
`AssetManager` loads `skiff_corsair`, `cruiser_tesla`, `dreadnought_sovereign`, the four naval hulls (`destroyer_kestrel`, `lcruiser_marlin`, `hcruiser_warden`, `battleship_monarch`, with `turret_n1..n4`), turrets (`turret_flak/twin/triple`, `tesla_coil`, `gatling`) and islands
(`island_a/b/c`). Every model has a **procedural fallback**, so the game runs with no glb at all. Hardpoint nodes inside the ship models:
`mount_turret_N`, `mount_tesla_1`, `mount_gatling_N`, `chimney_N`, `figurehead_1`, `propeller_left`, `propeller_right` (the game spins the propeller empties).
Overwrite a glb and press **F9** (or call `__aether.assets.reload()`) to hot-swap it.

```bash
node games/aether-dreadnoughts/scripts/build-models.mjs     # Blender (set BLENDER=...) + triangle/size/hardpoint budgets
node games/aether-dreadnoughts/scripts/build-models.mjs --check   # budgets only
node games/aether-dreadnoughts/scripts/gen-sw.mjs          # refresh sw.js ASSETS after adding files
node --test games/aether-dreadnoughts/test/*.test.mjs
PLAYWRIGHT=/path/to/playwright/index.mjs node games/aether-dreadnoughts/scripts/e2e.mjs
```

## Offline
Everything is same-origin and precached by `sw.js` (cache `aether-dreadnoughts--<version>--<build>`); no CDN. three.js is vendored in `vendor/`.
