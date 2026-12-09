# Changelog

## [Unreleased]

## [0.6.0] - 2026-12-09

### Added
- **Naval Command**: a fleet action at sea level with no altitude at all. Four original 1940s-style warships: the Kestrel destroyer (4 single 5-inch guns, surface torpedoes, smoke, flank speed), the Marlin light cruiser (4 twin 6-inch, torpedo tubes, radar), the Warden heavy cruiser (3 triple 8-inch, radar, damage control) and the Monarch battleship (3 triple 16-inch behind a thick belt, secondary battery for point defence, damage control). New Blender models (`build_naval.py`, four ships and four gun turrets) with the usual hardpoints and a procedural fallback.
- Four seas: Blue Water, Iron Squall (rain, rolling swell, wide shell spread), Channel Fog (short sight, bonus pay) and Moonlit Strait (night). Each has its own sky, water colours, music and ambience; Squall adds thunder.
- A new GLSL ocean: swell normals, sky reflection, sun glint, whitecaps and fog; ships heave, pitch and roll on it (render only), leave a wake and bow wave, and shell splashes are water columns. Torpedoes run on the surface with a bubble trail. Low rocky islets and Anchorage buoys replace floating rocks and beacons.
- A Naval screen on the menu (ships, seas, buy and select), naval names for the Drydock upgrades (Engines, Gunnery, Fire Control), and a Naval flagship and sea saved separately from the sky ones.
- Naval HUD: compass card, sea-state and damage panel instead of the altitude gauge and boiler; bearing readout in the target panel; the altitude buttons and vent are hidden.
- Tests for the naval classes, fixed water level, determinism, seas, surface torpedoes, saves and replay, plus an end-to-end block.

### Changed
- Shell spread can be scaled per theater (`spreadMul`); the AI plans torpedo shots from the torpedo's real range.

## [0.5.0] - 2026-12-09

### Added
- **Campaign: The Aether War**: eight missions (Sky Domination, Escort, Intercept and both bosses across the five theaters) with scenario rosters, two bonus objectives each (up to three stars), a one-time first-clear reward and unlocks (liveries, figureheads, ships). Missions open in order; progress is saved.
- **Training Flight**: a safe, moored-target sandbox with a nine-step coach (touch and keyboard wording) that advances on what the player does; first completion pays a small purse. The menu highlights it for new captains.
- **Carrier Siege** and the **Halcyon Matriarch** (new `carrier_halcyon.glb`): drones launch continuously; while three or more fly, an Aegis dome (shown in the sky) turns 70% of damage aside. Enrages at half hull. HUD shows Aegis state and drone count; the AI clears drones before the hull.
- **AI personalities**: Brawler, Sniper, Skirmisher, Guardian, Opportunist. They differ in preferred range, altitude, how often they change the side they present, target choice, AP use and when they retreat. The target panel shows a captain's personality.
- **Liveries**: six ship skins (hull, canvas and trim tints), bought in the Drydock or unlocked by the campaign.
- **Replay**: re-simulation from the recorded player commands (run-length encoded; the sim is deterministic). Watch from the result screen or the menu with pause, 1–8× speed and three cameras.
- **Music and ambience** per theater: a generative score (key, mode, tempo and timbre per theater) that adds bass and drums as the fight heats up, plus wind, rain, drone or cricket beds. Separate Music switch.
- **Graphics profiles**: Auto, Battery saver (lowest level, 30 fps), Low, Medium, High, Ultra, saved. Auto starts lower on phones and small-memory devices. The game now pauses when the tab is hidden. `F3` / `?fps=1` shows a frame-rate meter.
- Tests for all of the above (including an exact-match replay test) and e2e coverage.

### Changed
- Boss matches share one set-up (`bossSetup`); the Leviathan's allied roster without a player now ends with a Dreadnought.
- Result-screen secondary buttons are readable on the parchment panel.

## [0.4.0] - 2026-12-09

### Added
- **Colossus Hunt**, a new boss mode: you and four allied ships against the **Brass Leviathan**, a 330 m, 40,000 hp twin-gasbag steam fortress with six triple turrets, point defence and a glowing Aether Core under the keel (the citadel: AP shells that reach it deal citadel damage).
  - Every 28 s it charges an **Aether Pulse**: a red ring that follows it, 820 m across, warned 2.6 s ahead on the sky and the minimap. It hits at any altitude, jams rudders and surges boilers, and spares its own side.
  - It enrages at 66% and 33% hull: faster, quicker reload, shorter pulse timer, and it launches waves of drone raiders.
  - The HUD shows its hull bar with phase marks, allies and drones left.
  - Bonus +700 Sovereigns and +350 XP for sinking it; the AI fleet alone can win about two matches in three.
- New model `leviathan_colossus.glb` (≈32k triangles), with a pulsing core glow that reddens as it is hurt. Blender envelopes accept an optional lengthwise offset so gasbags can sit in tandem.
- Tests for the boss mode (setup, pulse, phases, win/lose, AI fleet in every theater) and an e2e block for it.

## [0.3.0] - 2026-12-09

### Added
- **Theaters**: five battle environments, picked on the main menu (the menu background previews the choice) and combined with every mode:
  - **Golden Sunset**: the classic.
  - **Thunderhead Gauntlet**: permanent Tesla storm. Lightning hunts ships in the stratosphere and, more weakly, the mid tier; a glowing column and a minimap ring warn 1.8 s ahead, bolts jam the rudder, Tesla-coil ships drink the bolt and get their Arc back, and the AI stays low and runs from columns.
  - **Maelstrom of Gears**: a clockwork whirlpool with a calm golden eye. A drift current sweeps every hull and shell round and slightly inward; in Sky Domination the islands orbit the eye like cogs.
  - **Midnight Lantern**: night with stars, moon and aurora. Detection is cut to 55%; a captured beacon lights enemy ships around it for its owner.
  - **Orbital Ring**: a ringed planet, aurora and thin air. Gravity is 40%, so shells fly long and flat; a solar wind pushes ships sideways and meteors fall with a 2.4 s warning.
- Harder theaters pay more (+20% to +30% Sovereigns and XP).
- Sky shader rebuilt around a per-theater palette with stars, moon, aurora and a ray-traced ringed planet; the cloud sea gained palette uniforms and a vortex swirl. The reflection environment is rebuilt for each theater.
- `?theater=<id>` URL parameter for testing; the choice is saved.

### Changed
- AI aim and the spyglass lead solution use the world's gravity.

## [0.2.0] - 2026-12-09

### Added
- Three new playable ship classes (six in all), each with its own Blender model:
  - **Gale Frigate** (Harrier Class, 40 kn): three single-barrel flak turrets, Sky-Torpedoes, Aether Radar, Boiler Overdrive.
  - **Storm Battlecruiser** (Tempest Class, 29 kn): four twin turrets, Storm Coil Array (4-ship Tesla chain), Aether Radar; main envelope plus two flank envelopes.
  - **Siege Monitor** (Bastion Class, 16 kn): armoured citadel on twin gasbags, two forward quad-barrel turrets, the longest reach, Gatling point defence, hull patching.
- New `turret_quad` model; class data gained `pd` (Gatling point defence) and `look` (fallback model layout), and `scripts/budgets.mjs` covers the new glb files.
- Drydock: the class tabs and the menu cards scale to six ships (compact tabs, hint moved clear of the panel).
- AI fleets draw from all six classes.

### Fixed
- AI ships no longer scrape an island for minutes: a hull that touches a rock backs off (a stopped hull cannot steer) and then turns away, slow-turning ships look further ahead,
  and collisions only block the speed component pointing into the rock. Crashes over eight 5v5 test matches fell from dozens per ship to a handful.

## [0.1.2] - 2026-12-09

### Added
- Altitude: pressing the opposite button during a climb or dive levels the ship off at its current height (it flies parallel to the clouds);
  the next press heads for the next tier in that direction. Works for the touch buttons and R/F / arrow keys.

### Fixed
- iOS (Safari and Chrome): a long press on the touch controls no longer selects text or opens the callout / magnifier.
- Ship ids now restart with every match, so one seed always plays out identically (they used to depend on earlier matches in the session).

## [0.1.1] - 2026-12-09

### Added
- Shell camera: keep the fire button held and the view rides the last salvo until it lands (or splashes); let go and the camera swings back.
  Mouse-look is ignored while the shell flies; the followed shell is drawn larger with its tracer.

### Changed
- Airships rebuilt with far more detail: rounded hull with tumblehome and sheer, planked deck, bulwark and brass rail, riveted iron belt,
  portholes, a lathe-built envelope with brass bands, cradle straps and tail fins, rigging, sponsons with flared chimneys, tiered bridges,
  barbettes, lifeboats and shrouded propeller pods (about 10-14k triangles per ship, up from 2-4k).
- Model budgets (ships and turrets) raised accordingly (`scripts/budgets.mjs`); iron is a little lighter so it no longer reads as black.

## [0.1.0] - 2026-12-09

First playable build.

### Added
- Headless simulation (`src/sim`): six-step telegraph, gradual rudder with heel, three altitude tiers, shell ballistics with armour angling,
  ricochets and Aether Core citadel hits, HE fires, boiler leaks, Tesla Arc chains, Sky-Torpedoes, boiler pressure (Redline, valve blowout, venting),
  damage control, detection and smoke, AI captains with personalities, seeded RNG, Node tests.
- Modes: Sky Domination 5v5 and Zeppelin Convoy Raid (escort / intercept).
- Three.js renderer: GLSL cloud sea and sunset/stormy sky, floating islands with waterfalls, beacons, particles, third-person and spyglass cameras.
- Blender pipeline (`blender/`): three airships, five turrets/coils, three islands, PWA icons; budgets checked by `scripts/build-models.mjs`.
- `AssetManager` with hot-swappable glb files and procedural fallbacks.
- Brass-and-parchment HUD, 3D-aware minimap, ribbons, drydock with persistence, Web Audio synthesis, touch controls, automatic quality scaling.
- Offline-first PWA.
