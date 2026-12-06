# SOLE // VAULT

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Offline-first PWA about collectible sneaker cards. Rip foil boosters, open drop crates, inspect 3D holo cards, build a binder and a LED wall, and play quick Drip Battles. English UI. No purchases, no ads.

Only the *genre* of collectible card apps is used. Every sneaker, brand, designer and collaborator is **invented**: no real brands, logos or recognisable silhouettes. The **Archive** tab is text only and tells real milestones in our own words; disputed claims are marked as such.

## Run

Serve the repo root over HTTP and open `games/sole-vault/index.html`. Vanilla ES modules, Three.js vendored in `vendor/`.

## Tests

```bash
TZ=UTC node --test games/sole-vault/test/*.test.mjs
```

Covers drop rates (200k-pack simulation), economy and timers, battle rules, saves and migration, quality scaling, shoe geometry, and the model budgets.

## Layout

- `src/logic/`: pure game rules (no DOM, no three.js), seeded RNG.
- `src/render/`: WebGL scenes, GLSL holo card, AssetManager.
- `src/ui/`: HUD, views, springs, Web Audio synthesis, tilt and shake.
- `data/`: catalogue (`sneakers.json`, generated), silhouettes, archive.
- `blender/`: headless scripts. `node scripts/build-models.mjs [SKU|all]` rebuilds `assets/models/` and checks budgets (shoe ≤ 6,000 tris / 350 KB, crate ≤ 5,000 tris / 300 KB).

## Adding a Blender model

Export `assets/models/shoes/{sku}.glb` with material names `upper, overlay, midsole, outsole, lining, laces, accent`, then list it in `assets/manifest.json`. A shoe without a `.glb` falls back to the procedural builder.

## Hidden things

Not in the tutorial. Find them.
