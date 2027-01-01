# Changelog — Ember Meridian

## [0.8.0] - 2027-01-01
- Flight windows: pilot, ship, map, log, story, bounty, radar and squad each have their own. With a mouse they can be dragged by the title and put away, and they remember their place; Options puts them back in order.
- Icon bar in the upper left corner: it brings windows back and opens the main pages of the command deck with one click. Ammunition is shown as coloured slots, with the name in the tip.
- Space is darker, with a huge planet filling the view, seen from a different side in every sector. The same planet appears in the 2D battery saver.
- The name of the sector appears in large letters on arrival.
- Command deck in night blue with page titles, a strip to change ship and the ship's figures in tiles.

## [0.7.0] - 2027-01-01
- New look for flight, closer to the classic browser space shooters: a high, almost flat camera, ships a quarter larger with plated hulls, painted nebulae that fill the screen, planets with a dark side, a distant sun and whirling gates.
- Combat: pairs of thick parallel laser bolts, a full shield bubble when hit, ragged fireballs and a red lock ring around the target. Hull and shield bars sit above every ship, yours included, with the name below.
- Flight display made of compact steel windows with title strips and notched gauges. On wide screens the map moves to the lower right corner and the flight log to the lower left.
- The 2D battery saver gets the same skies and planets, and draws faster than before.
- Command deck: six tabs instead of nine, each split into short sections. On a phone the hangar no longer needs 14 screens of scrolling, nor the star map 17.
- Star map: picking a sector shows its level, its dangers and two choices, flying there for free or jumping for 50 LUM. A tap no longer spends Lumen by itself.
- Buttons show the price and, when they cannot be pressed, the reason: missing money, level or a free slot. Before, nothing happened.
- Lessons: only what they teach is on screen, and on low phone screens the instructions stay visible while the radio speaks. Ammunition arrives after the lessons, with its damage on each button.
- Start screen: with a save, resuming comes first, and a new pilot warns that it replaces the current one. Erasing the pilot asks twice.
- Italian everywhere: command deck, flight display and combat messages were partly in English. The first visit follows the browser language.
- Fixed: the Halcite trade button did nothing; keys fired weapons while the command deck was open; on phones the target card could cover the story card and messages.
- Escape closes the command deck, and the star map works by keyboard.

## [0.6.0] - 2026-12-30
- Guided start: seven short lessons at the home station, which can be skipped. Older saves go straight to the campaign.
- Campaign: six chapters for each company, with hunts, escorts, defences, chases, recoveries and a final boss. Dying, leaving or reloading restarts only the current step, and rival pilots in the chapter's sector do not attack unless provoked.
- Three new bosses: Slag Colossus, Hollow Herald and Blighted Matron.
- Eight rare modules with three ranks and two slots, from ricocheting lasers to shields that explode. Elites, bosses and chapters give them.
- Original score played live: themes for flight, combat and bosses, in a different key for each company's space. Fights between distant pilots no longer change the music.
- During a chapter a destroyed ship returns in the same sector instead of at the home base.

## [0.5.0] - 2026-12-30
- Lighter action bar: four actions at the start, the others unlock with levels and wait in a tray. Drawn icons replace emojis on the buttons, the joystick shows only on touch screens, and the site bar hides during play (Options has an exit).
- Every sector has its own nebula colours, plus asteroid fields, wrecks and civilian traffic. New home station with hangar arms, a habitat ring and lights.
- Each ammunition has its own shot. Shields ripple from the side that was hit, hulls shed plates, and destroyed units break into burning pieces.
- Mixed enemy packs from the first sector. Home sectors gain a third species, so the first levels take slightly longer.

## [0.4.0] - 2026-12-25
- Navigator: pick a sector in the star map and the ship flies there portal by portal, around the black hole.
- Auto-orbit (O), Flare combo (Y), squad of two allies (N), home jump (L) and automatic return fire. Options moved to P.
- Each configuration keeps its own shield; the one in reserve recharges outside combat.
- Chain bounties, wanted pilots, kill feed, radar list and company counts.
- Live events in rotation (Brood surge, Comet Ball, Empress hunt) with higher rewards in their sector.
- A portal in C-4 leads to the Last Banner Arena, where a storm closes in.
- The home station repairs ships docked nearby. Wheel and pinch zoom, easier target taps, arrows for distant targets.

## [0.3.0] - 2026-12-25
- New title, Ember Meridian, and original names for companies, ships, aliens, gear, currencies and sectors. Existing saves still load.
- 22 redesigned alien and pirate models with matching 2D sprites; new cover and app icons.
- Bosses fight in three phases with their own attacks: pulls, bolt rings, spirals, webs, charges, walking blasts and summoned broods. Boss hulls are larger so fights last about a minute.
- Options menu for graphics, cine-cam, music, sound and language. It works by keyboard (O) and on phones.
- Name labels sit above large ships; the radar keeps its corner on medium screens.
- New address, `games/ember-meridian/`. The old one forwards here and progress carries over.
- Fixed console errors caused by shared scripts loaded the wrong way.

## [0.2.0] - 2026-12-25
- Sectors are four times larger in area (7200x5200), with faster ships and a cruise drive outside combat.
- New alien AI: packs that alert each other, four combat roles, patrols, leashes, retreats and elite leaders.
- New pilot AI: reaction delay, target choice by distance and health, spacing, dodging and retreats. Pilots leave beginners alone until attacked.
- Fights: marked strikes, rams and plasma bolts that can be dodged, ambushes, pack bonuses, squad battles, target chaining.
- Ten rebuilt ship models with matching 2D sprites and hangar portraits.
- Rendering: all transient effects share one buffer, far units are skipped, resolution adapts to slow devices, movement no longer depends on frame rate. New nebula, planets, reflections and camera.
- Phone HUD redesigned: radar visible, one action row, controls no longer overlap.
- Dead enemies leave no crates. Kills made by other pilots no longer pay the player.

## [0.1.0] - 2026-12-04
- Initial unified release merging `kalaazu`, `warorbit`, `blackhole-orbit`, and `space-universe`.
- Added Blender 5.3 `.glb` procedural 3D models & NLA animations for all ships, drones, aliens, bosses, structures, and props.
- Added 2.5D Three.js renderer, WebAudio synth, EN/IT localization, Node unit tests, and `?test=1` browser self-test engine.
