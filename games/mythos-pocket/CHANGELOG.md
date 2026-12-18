# Changelog

## [0.6.0] - 2026-12-18
- **Reliquary Trials — Act II campaign**: Pantheon Road grows from 16 to 24 stages with eight new trials (two per pantheon) built from expansion cards and bossed by Hestia, Hera, Sól, Frigg, Khepri, Hathor, Jingwei and Susanoo. Every Act II deck has 12 unique valid cards with at least four expansion cards, and the campaign screen shows an Act II banner plus the localized 24-trial subtitle.
- **Daily missions**: deterministic three-mission board per UTC date (win 2 duels, win with 4+ cards of a rotating pantheon, plus one rotating Surge / Draft Arena / Pantheon Road trial), persisted in the profile, reset on a new day and auto-claiming Stardust once per mission. The battle hub shows localized title, description, progress bar and reward, and the result panel reports missions claimed with the turn.
- **Battle feedback & glossary**: new `src/core/battle-feedback.ts` snapshots lane and card Power before `resolveTurn` and diffs it afterwards. The HUD shows floating lane deltas, per-card power deltas and reveal trigger chips, plus a polite `role="status"` announcer; `Board3DBackground.pulseLane` bounces the diorama, halo and lantern of changed lanes. The card inspector gains an EN/IT keyword glossary covering every trigger, Ambrosia, Power and the Surge Orb.
- **Lazy per-pantheon card GLBs**: `blender/build_cards.py` now emits `cards_olympus.glb`, `cards_asgard.glb`, `cards_duat.glb` and `cards_jade.glb` (~0.93 MB and 23 relief cards each, 1200 KB budget per file; total model set 6991 KB). The old 3.7 MB `cards.glb` is gone; `createCard3D` loads only the pantheon of the card being shown and upgrades the inspector/pack fallback in place when it lands. PWA precache limit drops back to 2 MiB (27 entries, ~7971.66 KiB).
- **Typed ability registry**: `src/core/abilities.ts` now exports `ABILITY_TRIGGERS` (51 typed ids), `AbilityId`, `abilityTriggerOf`, `ABILITY_BEHAVIOR_IDS` and data-driven On Reveal, Ongoing, End Turn, On Move, On Sacrifice and lane-aura registries instead of a free-form string and a giant switch. `CardDef.abilityId` is typed and content tests assert trigger/registry/implementation coherence.
- **Tests**: 71 tests pass across 10 files — new `missions.test.ts` and `battle-feedback.test.ts`, Act II campaign/deck tests, glossary and ability-registry checks, per-pantheon GLB geometry/material tests and lazy-load wiring checks.
- **E2E smoke and screenshots**: `scripts/smoke-e2e.mjs` now covers lazy Jade GLB inspector upgrade, keyword glossary, 24-stage Pantheon Road with Act II, three daily missions, a Quick Duel with resolved-turn feedback + aria status, Italian codex/glossary, zero console errors, and saves `screenshots/qa-battle-feedback.png` alongside refreshed card screenshots.
- **Docs and metadata**: README, STORE-LISTING, package version `0.6.0`, manifest/meta descriptions, rebuilt `site/` bundle and refreshed root catalog.

## [0.5.0] - 2026-12-18
- **Amber Reliquary expansion**: 12 new cards — Hestia, Eros, Hera (Olympus), Sól, Eir, Frigg (Asgard), Khepri, Wepwawet, Hathor (Duat), Jingwei, Bai Suzhen, Susanoo (Jade) — taking the game to **92 cards (23 per pantheon)** with rarities 27 bronze / 37 silver / 24 gold / 4 mythic. Every card has EN/IT names, titles, ability copy and lore plus a two-sentence Codex myth (domain and symbol included); all abilities reuse existing engine IDs (Achilles/Neith solo aura, Valkyrie next-card buff, Tyr comeback aura, Apollo energy, Guanyin heal, Isis adjacent buff, Hermes lane shift, Poseidon push, Orpheus ally buff, Medjed zap, Sif movement growth, Set sandstorm). New artSeeds are 701–712.
- **Blender cards rebuilt**: `blender/build_cards.py` now emits 92 roots `card_<id>` and 92 bas-relief meshes `card_<id>_relief` in `cards.glb` with the same matte-bronze / glossier-silver-gold-mythic material set. `scripts/build-assets.mjs` and `tests/models.test.ts` raise the `cards.glb` budget to 4200 KB while keeping the 8 MB total model budget.
- **Tests**: 60 tests pass — new content test for the Amber Reliquary expansion (12 cards, three per pantheon, artSeed and Codex coverage, 92 unique artSeeds), updated counts in content/AI tests and new roots in the model checks.
- **E2E smoke and screenshots**: `scripts/smoke-e2e.mjs` covers 92 cards, opens the new Susanoo gold card, asserts the Blender relief model and Amber Reliquary codex, saves `screenshots/qa-card-amber.png` and verifies its Italian title/domain in the reopened inspector, with zero console errors.
- **Docs and metadata**: README, STORE-LISTING, package version `0.5.0`, manifest/meta descriptions, rebuilt `site/` bundle and refreshed root catalog.

## [0.4.0] - 2026-12-18
- **Moonlit Archive expansion**: 12 new cards — Hebe, Persephone, Nike (Olympus), Njord, Bragi, Hel (Asgard), Khonsu, Nephthys, Amun (Duat), Mazu, Houyi, Nüwa (Jade) — taking the game to **80 cards (20 per pantheon)** with rarities 23 bronze / 33 silver / 20 gold / 4 mythic. Every card has EN/IT names, titles, ability copy, lore and a two-sentence Codex myth; all abilities reuse existing engine IDs (Hermes, Hades, Baldur, Apollo, Valkyrie, Anubis, Fenrir, Osiris, Ra, Jade Rabbit, Artemis, Guanyin).
- **Blender bas-relief cards**: new `blender/build_cards.py` builds one `cards.glb` with 80 roots `card_<id>` and child meshes `card_<id>_relief` (~58.7k tris, ~3226 KB). Each card is a low-poly bas-relief plaque with rounded slab, raised border and inner ridge, corner jewels, sculpted emblem per `emblemType`, medallion disc/halo ring/seed-varied rays, nameplate, cost and power pips, rarity studs and pantheon sigil; mythic cards use an open portal window frame. `blender/common.py` now supports custom material sets.
- **Rarity materials**: shared PBR materials driven by vertex colours — `card_bronze` is matte (roughness 0.94, metallic 0), `card_silver` (0.56/0.35), `card_gold` (0.34/0.55) and `card_mythic` (0.18/0.68) get progressively glossier and more metallic.
- **Card renderer**: `src/render/card-3d.ts` clones the Blender relief and its materials per instance, adds a transparent additive holographic film only for higher rarities and fancy flairs, fills the mythic portal window with a back-side room, pantheon shrine and rotating emblem relic, and keeps a textured fallback slab (with rarity-matched roughness) while `cards.glb` loads. `cards.glb` preloads in the background (`data-cards-model="ready"`), and the inspector exposes `data-card-source="blender"` for QA.
- **Pipeline and PWA**: `scripts/build-assets.mjs` derives card IDs from `cards.ts`, validates 80 `card_<id>` roots, budget `cards.glb` at 3600 KB (total model budget 8 MB), and adds `build_cards.py` to the asset build. Vite PWA cache limit raised to 4 MiB; precache now holds 24 entries (~7449.84 KiB).
- **Tests**: 59 tests pass — content/balance checks updated to 80 cards and 20 per pantheon plus a Moonlit Archive localisation/Codex test; model tests assert relief geometry, material naming, matte-to-glossy roughness/metallic ordering and renderer/preload wiring.
- **E2E smoke and screenshots**: `scripts/smoke-e2e.mjs` now covers 80 cards, Moonlit Archive entries, Blender-model assertions, inspector and codex in EN/IT, zero console errors, and saves `screenshots/qa-card-bronze.png`, `qa-card-gold.png`, `qa-card-mythic.png`.
- Package version `0.4.0`, manifest/meta descriptions and rebuilt `site/` bundle updated.

## [0.3.0] - 2026-12-18
- **Lost Folios expansion**: 8 new cards (68 total, 17 per pantheon) with complete EN/IT names, titles, ability copy, lore and two-sentence Codex myths — Demeter, Dionysus (Olympus), Idun, Freyr (Asgard), Ptah, Neith (Duat), Meng Po and Shennong (Jade).
- **Accessibility pass**: 44px icon buttons (40px on small phones), `prefers-contrast: more` palette and stronger focus ring, reduced-motion and safe-area rules preserved.
- **E2E smoke**: `scripts/smoke-e2e.mjs` serves the compiled `site/`, boots it in headless Chrome with mobile emulation, dismisses the Keeper tutorial, opens the Binder, checks all 68 cards (including Lost Folios) and the card inspector codex, switches EN/IT and verifies zero console errors. The inspector is a labelled `role="dialog"` / `aria-modal="true"` overlay.
- **Tests**: content/AI tests updated to 68 cards (17 per pantheon); new `tests/a11y.test.ts` locks the viewport, language-switch, touch-target, focus, reduced-motion and high-contrast contract.
- Package version `0.3.0`, manifest text and rebuilt `site/` bundle updated.

## [0.2.0] - 2026-12-05
- **La Grande Cabina dei Miti**: nuova direzione artistica cozy con ambiente 3D Blender — scrivania in noce, libreria, camino, finestra con pioggia, candele, tè, album e lampada in ottone.
- **Civetta Custode**: modello riggato con clip `idle`, `blink`, `headTilt`, `hoot`, `hop`, `sleep`; reagisce alle buste e alle carte mitiche.
- **Buste Blender**: cinque edizioni con sigillo di ceralacca, stemmi e striscia di strappo incurvabile in tempo reale.
- **Tavolo da duello**: tavolo rotondo, tre plinti, supporto del Globo Surge, candele e diario; 18 diorami dei Luoghi Mitici montati sul tavolo.
- **Portali mitici**: i diorami stencil-portal ora contengono i quattro santuari dei Pantheon e dodici reliquie emblematiche.
- **Codice delle carte**: 60 voci complete con Dominio, Simbolo e Mito in due frasi, in inglese e italiano.
- **Testi**: tutorial del Custode in tre pagine, battute contestuali, voci dei tre rivali, cronaca localizzata e flavour dei 18 luoghi.
- **Abilità**: testi allineati al motore per Iris, Efesto, Orfeo, Guanyin, Anubi e token evocati (Martello della Tempesta, Ombra, Illusione, Clone di Capelli).
- **UI cozy**: palette noce/ottone/pergamena/giada, tipografia serif, pannelli in legno, cronaca a fisarmonica, modale carte con visuale 3D libera.
- **PWA**: nuovi GLB nel precache, manifest e metadata aggiornati, versione `0.2.0` beta.
- **Test**: 52 test con verifica contenuti, parità EN/IT, cronaca, mappatura abilità e budget/root/clip dei modelli Blender.

## [0.1.0] - 2026-12-04
- Initial alpha release of **Mythos Pocket 3D: Pantheon Pack & Snap**.
- 60 public-domain mythological cards across Olympus, Asgard, Duat, and Celestial Jade.
- 18 Mythic Locations with deterministic turn and ongoing rules.
- Tactile 3D swipe-to-rip booster packs, GLSL holographic foil & stencil-portal 3D diorama cards.
- 6-turn simultaneous 3-lane battler with Pantheon Surge Orb (`1 → 2 → 4 → 8`), Retreat, 16-stage Pantheon Road campaign, Quick Duel, Draft Arena, and Daily Oracle Duel.
- Full EN/IT localization, WebAudio procedural SFX, 1080×1350 PNG share export, and Capacitor native bridge.
