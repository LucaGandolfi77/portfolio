# Changelog

## [Unreleased]

### Added

- Ten levels instead of four, from Sleepy to Legendary, each measured with scripted players. Seven are fair; the last three openly let the rival's people work and train 15, 30 and 60% faster.
- The campaign can be played at any level. Left as written, every mission is the same as before.
- Cheats, off by default: resources, next Age, instant building and training, no harm, power always ready, whole map, win the match, open every mission. A match where one was used is marked and earns no stars, feats or records.
- A feat for beating the Legendary level.
- Materials with real relief: stone, timber, shingles, thatch, paving, bark, leaves, cloth and metal, sculpted and baked in Blender.
- Reflections and highlights that follow the roughness of each material and the weather of the match.
- High picture quality: shade in corners and folds, and a soft glow around what shines.

### Changed

- Rounder trees, towers and people, and bevelled timbers and ridges.
- Model packs are about 40% smaller, which makes room for the textures: the first download goes from 2.7 to 2.9 MB.

## [0.7.0] - 2026-12-25

### Added

- Up to four sides in a skirmish: you and one, two or three rivals, everyone against everyone. A beaten rival leaves the field and the others go on. Each side has a colour of its own on the field, on the map and in the results.
- Two larger sizes for every land: Large has over twice the ground of before, Huge four times as much, with crossing rivers, more hills, lakes and deposits. Three and four sides need one of them.
- Defensive rivals, chosen one by one: they never attack, never leave their own bounds and hold no places.
- Defensive rivals only: places still give their goods, but every Great Hall has to fall.
- Relentless, a fourth level, for who found Fierce too easy.

### Changed

- The rival builds and trains at a pace that follows the level. Before, all levels raised buildings equally fast, three at a time.
- Calm, Fair and Fierce are gentler: first attack after about seven, five and four minutes, with fewer buildings and soldiers. Border Watch asks for the new Fierce, so that it can still be lost.
- On large lands, holding two places is enough to win after twenty-five minutes if nobody else holds as many. With three or four sides more than half of the places are enough before that.

### Fixed

- After a few attacks a rival could wait for ever for a warband larger than the army it can have, idle with full stores.

## [0.6.0] - 2026-12-24

### Added

- A power for every people, used with the round button and ready again after a while: slippers from the sky, thermal steam, a collective nap, a closed counter and sixteen more. The rival uses its own. Missions have them too, except the lesson.
- Two or three places in the middle of every skirmish: a lost mill gives food, a toll house gold, an old bell makes the power ready sooner. Soldiers next to one win it over. Holding all of them long enough wins the match; the longer the war, the sooner.
- Weather: clear, dusk, rain with puddles, mist and snow. It can be chosen for skirmishes and follows the story in the missions. It changes no rule.
- A richer land: clover, dry grass and flowers in the ground, ferns, bushes and mushrooms around the trees, tufts in clumps, pebbles in the roads.
- Two feats, about powers and places.

### Changed

- Small plants thin out during large battles, so soldiers keep their detail.

## [0.5.0] - 2026-12-24

### Added

- The Lost Recipe, a second campaign: eight missions, each played with a different people, three stars each, an ending of its own. The first campaign is still there, now called Forty Bells.
- Eight more peoples: the Lost Legion, Vikings, Danse Macabre, Clockwork Court, Duchy of Parma, Umarells, Snail Knights and the Undefeated Emus, each with its own gift, weakness, soldiers and monument.
- An almanac with a historical note for every people and every chapter won. A label says whether it is true, handed down or a false myth.
- Two feats about The Lost Recipe.

### Changed

- The models of a people are fetched only when somebody chooses it, or opens a mission it appears in; after that they work offline. The picker says whether they are ready.
- Objectives call monuments and soldiers by the names of the people being played.

## [0.4.0] - 2026-12-24

### Added

- Twelve peoples for skirmishes, chosen for you and for the rival or left to chance: Azure Crown, Elves, Dwarves, Orcs, Mushroom Folk, Salsomaggiore Terme, Fidenza, and the unserious ones: cats, geese, grannies, anolini and the Ministry of the Stamp. Each has a gift, a weakness, its own names for soldiers and its own look built in Blender.
- Twelve monuments, one for each people, with a power that lasts while they stand. The rival builds its own.
- Three feats about the peoples.

### Changed

- The other peoples' models are fetched in the background, so the first download stays under its limit.
- `npm run budget` checks the large battle with two of the most detailed peoples in the last Age.

### Fixed

- The rival's soldiers who had chased an attack far from home no longer stand there for the rest of the match: they join the next warband.

## [0.3.1] - 2026-12-23

### Changed

- Upright phones have a layout of their own: stores across the top, map on one side and buttons on the other at the bottom, standing on the panel; left-handed mirrors it. On the smallest screens the goals fold while something is selected.
- The camera puts what it is asked to show in the part of the screen the interface leaves free, and a new building always starts in sight.
- Turning the phone keeps the place and adjusts the zoom.

### Fixed

- Upright: the Age no longer hides behind the goals, large stores fit, and the pause button stays on the screen at 320 points.

## [0.3.0] - 2026-12-23

### Added

- New characters, animals, buildings, trees and icons built in Blender, with skeletal clips for every action: felling, mining, picking, sowing, reaping, carrying, hammering, marching, guarding, striking, blocking, shooting, riding, ramming, falling, cheering.
- Battering ram, Mill, Siege Workshop, Market with trading, Watchtower, Palisade and Gate; eight more things to research.
- Five more lands with rivers, fords, cliffs and lakes. Buildings rise piece by piece, burn and collapse; trees fall and deposits shrink; sheep and deer.
- Campaign of eight missions with a story, stars and an ending; skirmish options; 14 feats; end-of-match charts.
- Italian and English throughout, adaptive music, separate sound and music volumes.
- Left-handed layout, usable portrait, game speed, hold-and-drag selection, automatic picture quality.
- `npm run matches` (scripted full matches) and `npm run budget` (size, drawing and offline limits).

### Changed

- Damage, sound and particles land on the blow of the animation instead of before it.
- New interface for phones: less of the screen covered, larger buttons, safe areas respected.
- Losing the Great Hall gives 90 seconds to raise another. A field without wood to resow gives a thin crop instead of nothing. Villagers carry more and gather faster, trees hold more wood.
- The rival uses the market, towers, rams and retreats according to its level, and no longer leaves idle warbands.
- Models are two compressed packs instead of 43 GLB files and a Draco decoder; the first download is less than half of what it was.

### Fixed

- Workers and soldiers face what they work on or fight.
- Villagers enclosed by trees push their way out.
- The game survives the loss of the 3D context and stops the clock meanwhile.

### Saves

- Saves, settings and mission times from 0.2.0 are kept and brought up to date.

## [0.2.0] - 2026-12-19

### Added

- Vitest suite (51 tests) for pathfinding, map generation, simulation, AI, saves, control groups, tutorial and campaign (`npm test`).
- Control groups 1–9 (Shift/Ctrl/Cmd+digit assigns, Alt+digit adds, digit recalls, double-press centres) with touch chips (tap / long-press), stored in the autosave.
- More hotkeys: `E` and `Ctrl/Cmd+A` select the army.
- Three AI difficulty levels (Squire, Knight, Marshal) chosen on the main menu and kept in settings and saves.
- Interactive tutorial, "The Steward's Lesson", with a mission card and step hints.
- Four-mission campaign (Timber and Toll, The Border Watch, Banner Raid, The Iron Banner) with objectives, bonuses, time limit, best times and mission-aware victory screens.

### Changed

- Ages and research renamed to original names: Hamlet / Banner / Keep Age; Weaver's Loom, Hand Cart, Broad Axe, Chain Hauberk, Feathered Shafts. Save data is unaffected (ids unchanged).
- Saves gain optional `controlGroups`, `difficulty`, `scenarioId` and `aiGrace` fields; `version: 1` saves from 0.1.0 still load.
- README no longer names a commercial game.

### Fixed

- Mission objectives already met are kept across save and reload; start units can no longer be boxed in by start buildings; short screens keep the active goal visible.
- Villagers sent to a tree buried inside a forest froze forever; they now switch to another node after 5 seconds (also repairs part of the AI's stalled wood economy).
- `World.restore()` bumped the unit id counter once per restored unit on every save/load cycle.

## [0.1.0] - 2026-12-10

- Initial playable prototype.
- Deterministic symmetric 64×64 skirmish map with forests, berries, gold/stone deposits and contested center.
- Fixed-step 20 Hz simulation with worker A*/flow-field pathfinding, spatial hash neighbours and custom collision.
- Economy, construction, repair, farms, drop-offs, population, three Ages and six technologies.
- Five counter-based unit types, stances, attack-move, projectiles, garrisoning and Town Center arrows.
- Skirmish AI with economy, construction, research, defense, mixed armies and escalating waves.
- GPU fog of war, instanced low-poly renderer, team-color mask shader, minimap and mobile HUD.
- Procedural Web Audio SFX and haptics.
- IndexedDB autosave/resume, persistent settings and match history.
- Complete Blender 5.3 generator for 43 Draco/WebP GLBs with atlas/ORM and rigged unit clips.
- PWA precache (including all assets, manifests and the Draco decoder) verified offline.
