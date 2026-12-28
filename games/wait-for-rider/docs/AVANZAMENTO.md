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

- [x] 0.2.0 playable from order to receipt: `js/attesa.js`, `js/view/stage.js`, `js/view/puppets.js`, `js/audio.js`, `js/i18n.js`, `css/attesa.css`
- [x] old bundle removed; new service worker, manifest, icons, catalog entry; `tools/quality/e2e/wait-for-rider.spec.mjs`
- [x] all 12 endings played through the real page by the bots of `test/bot.mjs`

## Open
- [ ] a real iPhone, sound heard by a person, whether it is funny: nobody has checked these
- [ ] title and publication: the user decides. Nothing has been pushed.
- App name: Quasilì (FameZero dropped: "Fame Zero" is a UN goal).
