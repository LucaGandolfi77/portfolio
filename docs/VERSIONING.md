# Versioning

This repository versions the website and every published project, game, PWA and
film independently. All content is still pre-1.0.

## Semantic Versioning pre-1.0

Versions use `MAJOR.MINOR.PATCH`. Until the first stable edition the major
number stays at `0`:

- `0.1.0` — first usable public prototype/documentation baseline;
- `PATCH` — fixes, metadata, subtitles, compatible changes;
- `MINOR` — new features, levels, scenes, modes or significant changes;
- `1.0.0` — first declared stable version;
- prereleases: `0.4.0-alpha.1`, `0.6.0-beta.1`, `0.9.0-rc.1`.

### Migration baseline

The repository had no Git tags, no item CHANGELOGs and inconsistent legacy
versions in `package.json` (`0.0.0`, `0.0.1`, `1.0.0`, `2.0.0`, `3.0.0`,
`3.5.0`). That is not a verifiable release history, so the migration on
2026-12-03 assigned **`0.1.0`** to every canonical item and to the website.
The choice is documented here and must not be silently repeated in the future.

## Website and items

There are two levels:

- the **website** (`website`, root `package.json`) has its own version, shown in
  the home and in `data/catalog.json`;
- every **item** (project, game, PWA, film) has an independent version.

A release of one item does not change the website or the other items.

## Authoritative sources

| Element | Version source | Extra metadata |
|---|---|---|
| Website | root `package.json` (`version`) | `data/website.json` (name, status, updated) |
| Item with `package.json` | `package.json` (`version`) | `versioning` block in the same file |
| Item without `package.json` | `version.json` in the item directory | same file |
| Film | `package.json` (`version`) | `metadata.json`, validated and kept in sync |

`data/catalog.json` is generated. Never edit it by hand.

The only allowed duplication is the film `metadata.json`, because it carries
duration, language, subtitles and AI disclosure. `versions:validate` fails if
`metadata.json.version` differs from `package.json.version`.

## Statuses

Allowed values:

`prototype`, `alpha`, `beta`, `release-candidate`, `stable`, `maintenance`,
`archived`, `rough-cut`, `final-cut`.

`rough-cut` and `final-cut` are reserved for audiovisual content. The initial
migration uses `alpha` for public apps, `archived` for items on the archive
shelf and `rough-cut` for the three animated films. The badge always shows the
text label, never colour alone.

## Catalog and aliases

`data/catalog.json` contains:

- `website` — name, version, status, updated;
- `items` — one canonical entry per project/game/film with version, status,
  source, URL, README, CHANGELOG, PWA files;
- `aliases` — cards that represent an older URL or a collection and inherit the
  canonical item's version (for example the individual quizzes inherit
  `quiz-lab`).

URLs are stored site-relative (without the `/portfolio/` base) so GitHub Pages
previews and custom domains both resolve correctly.

Aliases never have their own version file and never generate tags.

## Qualified tags

Use namespaced tags so a monorepo cannot collide:

```text
<item-id>/v<version>

website/v0.1.0
shhh-reader/v0.2.0
les-miserables-film/v0.1.0
```

Tags are **never created automatically**. `npm run versions:release-notes`
prints the commands; the release engineer runs them explicitly.

## PWA caches

Every service worker contains a generated block:

```js
// versioning:start
const __VERSIONED_APP_ID = "shhh-reader";
const __VERSIONED_APP_VERSION = "0.1.0";
const __VERSIONED_BUILD_ID = "__BUILD_ID__";
const __VERSIONED_CACHE_NAME = `${__VERSIONED_APP_ID}--${__VERSIONED_APP_VERSION}--${__VERSIONED_BUILD_ID}`;
// versioning:end
```

The double hyphen after the app id is deliberate: ids such as `scalpel` and
`scalpel-2` must not share a cache prefix. `build-site.mjs` replaces
`__BUILD_ID__` with the commit SHA, so every deploy invalidates the previous
cache. `activate` deletes only caches owned by the same app; legacy prefixes
are kept explicitly and are validated for collisions.

The manifest `version` field is not used for updates: the cache name and the
service worker lifecycle are the only update mechanism. Apps that let
`vite-plugin-pwa` generate a Workbox worker set
`workbox.cacheId` to `<id>-${APP_VERSION}` in their `vite.config` so the
generated cache namespace follows the package version.

## Commands

```bash
npm run versions:discover
npm run versions:generate
npm run versions:generate -- --check
npm run versions:validate
npm run versions:set -- --id shhh-reader --version 0.2.0
npm run versions:check-caches
npm run versions:release-notes -- --id shhh-reader
npm run versions:test
npm run versions:check
```

`versions:set` refuses equal versions, downgrades, unknown ids and invalid
SemVer. It supports `--dry-run`, `--force` and `--allow-downgrade`.
