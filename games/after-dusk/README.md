# After Dusk — Keep the Line Open

<!-- versioning:start -->
**Versione:** `0.9.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.9.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

A first-person horror story for headphones. Emma, who is terrified of the dark, spends five November nights in her late grandmother's house. Stay in the light, breathe, and keep someone on the line until six. English and Italian, touch, keyboard and mouse, or gamepad; offline once loaded.

`docs/SPOILER.md` holds the whole story. Do not open it before playing.

## Commands

```bash
npm install
npm run dev       # http://localhost:5173
npm test          # rules, script, saves, and an automatic player that reaches every ending
npm run build     # type check and production build in dist/
npm run budget    # download, draw and texture budgets of dist/
```

In real browsers (needs Playwright, found in `tools/quality`), always on the production build:

```bash
node tests/browser/app.mjs chromium            # first run, thumbs, saves, both hands, offline
node tests/browser/night.mjs webkit 3 9        # the automatic player plays night 3 at 9x
```

## How it is made

- `src/sim`: the rules, with no screen and no clock of their own. The same seed plays the same night.
- `src/content`: nights, calls and texts, each in Italian and English.
- `src/view`: three.js, one shader for the world, light baked in three switchable lamp groups, one torch with real shadows.
- `src/audio`: everything is synthesised while you play. Voices on the phone are wordless murmurs; the words are in the subtitles.
- `blender/`: the places, props, hands and creatures, all scripts. `BAKE=/some/folder npm run kit` rebuilds them (Blender 5) into `src/assets`, which is committed because the site build has no Blender.

## Comfort

The game asks before the first night. Sudden sounds, light flashes, camera movement and distortion can each be turned down; there is a story mode, a brightness check, larger subtitles, written noises and left-handed controls. Nothing strobes.
