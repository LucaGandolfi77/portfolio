# Changelog

## [7.0.1] - 2026-12-20

- **New original look for the two big bosses**, re-rendered in Blender (2D sprites and 3D models):
  - Iron Lucone (titan): gunmetal plate armour with copper trim, a plain riveted iron work glove, an iron skull-cap and welder-amber lenses.
  - Lucone Colossus (final boss): a giant doorman in a burgundy greatcoat with brass buttons, gold epaulettes, a knitted scarf, leather gloves and a peaked cap.
- Boss auras, shockwaves and danger rings now use the new colours: copper for the titan, crimson for the Colossus.
- The Blender scripts can render or export only some outfits (`-- titan boss`).

## [7.0.0] - 2026-12-20

- **AK-47 ammo is now limited:** magazine plus a reserve that only grows from ammo found in the level (enemy drops, broken props, ammo caches on the ground with a compass to the nearest). An empty gun falls back to melee and switches back when ammo is picked up; overdrive reloads from the reserve instead of creating rounds.
- **5 new guns:** Compact SMG, Pump Shotgun, Hand Cannon (piercing), Grenade Launcher (splash) and Flamethrower (burn), each with its own magazine, reserve, tracer and sound; weapon switching with 1-8, mouse wheel, Tab or the touch SWAP button.
- **8 levels × 3 waves** with remixed arenas, ground tints, a boss wave per level, weapon supply drops, then endless Overtime.
- **5 new Lucone crews** with their own behaviour (Sprinter, Bottle Thrower, Firecracker, Riot Shield, Medic) and gold-ringed elites.
- **5 new power-ups:** shield, magnet, double damage, slow-mo, area bomb.
- **Run upgrades:** pick 1 of 3 after every wave from 14 ranked upgrades.
- **6 difficulties** (Rookie to Inferno) scaling enemy health and attack, with best score and wave saved per difficulty.
- Enemy attack now scales with wave and difficulty everywhere (melee, lunge and shockwave).
- Renamed the titan and the boss to original names (Lucone Titan, Lucone Colossus) and the titan KO word to `CRUSHED!`.
- Node tests for the balance rules (`tests/balance.test.mjs`).

## [6.0.0] - 2026-12-17

- Rebuilt **Vitto** and all **10 Lucone outfits** (including the Colossus boss) in Blender using continuous Catmull-Rom lofted torsos, single-piece parallel-transport curved limbs, seamless sculpted heads/beards/hair, fluted Chef Toque, sculpted sneakers/boots with laces, sculpted hands, wristwatch, belt buckles, and richer garment details — eliminating visible ball-joint segmentation.
- Added **3-tier Adaptive Graphics Quality (`BASSO` / `MEDIO` / `ALTO` + `AUTO`)** in [quality.js](./js/quality.js), automatically detecting device hardware/GPU capability and monitoring live FPS to adapt DPR, real-time soft 3D shadow maps, rim/muzzle/neon lights, skyline, and particle/shell budgets, with instant manual selection in the Start Screen and Pause Menu.

## [5.0.0] - 2026-12-17

- Upgraded all Blender character & prop meshes and PBR shaders for higher resolution and realism (subsurface skin shading, fabric sheen, finer micro-bump detail, higher-resolution Cycles sprite sheets up to `240x240` per frame and `384x240` props, plus crisp `512x512` asphalt tile).
- Added **destructible environment props** in both 2D Top-Down and 3D Third-Person: wooden supply crates, VIP cocktail tables with glasses/bottles, terracotta terrace planters, and chain-reaction explosive red barrels — with hit-flash, shake, tumbling debris physics, break sounds, and loot drops.
- Added **comic-book impact & pickup FX** in both 2D and 3D: jagged comic starbursts with thick ink outlines and flying stars on enemy KOs (`BONK!`, `WHACK!`, `SLASH!`, `BLAM!`, `CRUSHED!`, `MEGA K.O.!!`), puffy comic pop clouds on item pickups (`+35 HP!`, `OVERDRIVE!!`, `POWER UP!!`, `ZOOM!!`), and breakable prop smashes (`CRACK!`, `CRASH!`, `SHATTER!`, `KABOOM!!`).

## [4.0.0] - 2026-12-16

- Modeled **Vitto** in Blender (tall lean build, swept-up dark hair, light off-white short-sleeve tee, light-wash jeans & white sneakers) consistently across 2D sprites (Bat/Katana/AK-47) and 3D `.glb`.
- Modeled **Lucone** consistently across all 10 enemy variants (round friendly-tough face, neat short brown hair, trim jawline beard, iconic dark-framed eyeglasses) and increased height, width, and HP across the board.
- Added 3 detailed new Blender outfits for Lucone: **Starred Chef** (double-breasted coat, neckerchief, black apron, steel ladle, pleated toque), **Leather Biker** (studded moto jacket, diagonal silver zip, burgundy tee, chain), and **Shogun Samurai** (crimson/black O-Yoroi armor, tiered sode pauldrons, Kabuto helmet with golden crescent horns), plus updated **Lucone Casual** (open cream hoodie over black crest tee) and **Lucone Colossus** (the final boss in a plush costume).

## [3.0.0] - 2026-12-16

- Overhauled all Blender character models with realistic matte PBR materials, Bat → Katana → AK-47 weapon progression, Armored Titan, and the Colossus final boss.

## [2.0.0] - 2026-12-16

- Added full 3D Third-Person Shooter mode with Three.js and Blender `.glb` models plus Start Screen mode selector.

## [1.0.0] - 2026-12-15

- Initial release of Bouncer Blitz PWA.
