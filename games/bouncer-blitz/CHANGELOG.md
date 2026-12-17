# Changelog

## [6.0.0] - 2026-12-17

- Rebuilt **Vitto** and all **10 Lucone outfits** (including Boss Snorlax) in Blender using continuous Catmull-Rom lofted torsos, single-piece parallel-transport curved limbs, seamless sculpted heads/beards/hair, fluted Chef Toque, sculpted sneakers/boots with laces, sculpted hands, wristwatch, belt buckles, and richer garment details — eliminating visible ball-joint segmentation.
- Added **3-tier Adaptive Graphics Quality (`BASSO` / `MEDIO` / `ALTO` + `AUTO`)** in [quality.js](./js/quality.js), automatically detecting device hardware/GPU capability and monitoring live FPS to adapt DPR, real-time soft 3D shadow maps, rim/muzzle/neon lights, skyline, and particle/shell budgets, with instant manual selection in the Start Screen and Pause Menu.

## [5.0.0] - 2026-12-17

- Upgraded all Blender character & prop meshes and PBR shaders for higher resolution and realism (subsurface skin shading, fabric sheen, finer micro-bump detail, higher-resolution Cycles sprite sheets up to `240x240` per frame and `384x240` props, plus crisp `512x512` asphalt tile).
- Added **destructible environment props** in both 2D Top-Down and 3D Third-Person: wooden supply crates, VIP cocktail tables with glasses/bottles, terracotta terrace planters, and chain-reaction explosive red barrels — with hit-flash, shake, tumbling debris physics, break sounds, and loot drops.
- Added **comic-book impact & pickup FX** in both 2D and 3D: jagged comic starbursts with thick ink outlines and flying stars on enemy KOs (`BONK!`, `WHACK!`, `SLASH!`, `BLAM!`, `SNAPPED!`, `MEGA K.O.!!`), puffy comic pop clouds on item pickups (`+35 HP!`, `OVERDRIVE!!`, `POWER UP!!`, `ZOOM!!`), and breakable prop smashes (`CRACK!`, `CRASH!`, `SHATTER!`, `KABOOM!!`).

## [4.0.0] - 2026-12-16

- Modeled **Vitto** in Blender (tall lean build, swept-up dark hair, light off-white short-sleeve tee, light-wash jeans & white sneakers) consistently across 2D sprites (Bat/Katana/AK-47) and 3D `.glb`.
- Modeled **Lucone** consistently across all 10 enemy variants (round friendly-tough face, neat short brown hair, trim jawline beard, iconic dark-framed eyeglasses) and increased height, width, and HP across the board.
- Added 3 detailed new Blender outfits for Lucone: **Starred Chef** (double-breasted coat, neckerchief, black apron, steel ladle, pleated toque), **Leather Biker** (studded moto jacket, diagonal silver zip, burgundy tee, chain), and **Shogun Samurai** (crimson/black O-Yoroi armor, tiered sode pauldrons, Kabuto helmet with golden crescent horns), plus updated **Lucone Casual** (open cream hoodie over black crest tee) and **Lucone Snorlax** (Snorlax plush hood framing Lucone's face & glasses).

## [3.0.0] - 2026-12-16

- Overhauled all Blender character models with realistic matte PBR materials, Bat → Katana → AK-47 weapon progression, Armored Titan, and Snorlax Final Boss.

## [2.0.0] - 2026-12-16

- Added full 3D Third-Person Shooter mode with Three.js and Blender `.glb` models plus Start Screen mode selector.

## [1.0.0] - 2026-12-15

- Initial release of Bouncer Blitz PWA.
