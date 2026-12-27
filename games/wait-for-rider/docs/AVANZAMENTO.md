# Progress
Branch `claude/wait-for-rider-rework`, from `origin/main` e328dc73. Not pushed: the user decides.
Heavy files: `/Volumes/PortableSSD/portfolio-wait-for-rider-tmp` (old game captures in `before/`).
Old story content: `legacy-0.1.0.json`, extracted by script from the bundle (19 events, 9 endings).

## Done
- [x] review of 0.1.0, design page, spoiler
- [x] two mechanics compared by simulation (`docs/proto`), "nothing happens while you look at it" kept. Fun is a judgement, no person has played it.
- [x] `js/sim/night.js` + `js/data/story.js` (IT/EN) + `js/store.js`; `node --test test/night.test.mjs`; bots in `test/bot.mjs`
- [x] Blender scripts for flat, stairs, street, puppets: `BUILD_TMP=... blender/build.sh [home stairs street people]`
- [x] `js/view/shade.js` (one shader, four baked light groups) and `js/view/models.js` (reader); `dev.html` is a model viewer, remove before release

## Next
- [ ] check the final bakes (LM=1024 SAMPLES=320); street.bin must go under 1.5 MB
- [ ] `js/attesa.js` is a PLACEHOLDER: write stage (camera, gaze set -> `night.step`, spots, doors, puppets at 12 fps), UI, phone, captions, audio, i18n, css, new index.html
- [ ] test 20 (flags) was last seen failing on `gate`; now read in `pick()`, rerun
- [ ] the old `index.html`, `sw.js` and bundle are still the live game: replace them only when the new one plays
- [ ] slice gate, then icons, sw, version, changelog, README, catalog, e2e spec (`const APP = '/games/wait-for-rider/'`), upgrade from the old worker, `npm run verify`
- App name: Quasilì (FameZero dropped: "Fame Zero" is a UN goal). Title: the user decides.
