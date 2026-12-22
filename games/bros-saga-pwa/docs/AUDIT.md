# Twin Spark Saga — audit (v0.7.0, 2026-12-22)

Folder `games/bros-saga-pwa/` (catalog id kept for links and saves). TypeScript + Vite, Canvas 2D at 480×270 scaled by CSS, Web Audio synthesised score, localStorage save v4, service worker.

## Core loop and fun
Overworld (13 areas, chests, caches, cogs, twin locks) → turn-based battles with timed A/B cues → XP, badges, next area after the boss. Battles are the strongest part: readable cues, OK/GOOD/PERFECT grades, enemy traits, enrage phases. Weak points:
- The two heroes are mostly interchangeable: both JUMP and HAMMER, the "twin" idea is limited to alternating turns, a few Twin Arts and partner defence cues.
- The overworld is a flat tile field with few decisions; encounters are frequent and samey.
- No difficulty choice besides "challenge modes"; English only; the ending is a single text screen.

## Originality (see `ORIGINALITY.md`)
The names were rebranded in 0.3, but the structure still mirrors a well-known two-brother timed-action RPG series: A/B jump + hammer as the two base attacks in and out of battle, "Bros." points spent on combo attacks, the same three starter items under the hood (`mushroom`, `pepper`, `oneup`), field powers modelled on that series, and the folder/save key `bros-saga`. Several enemy sprites (brown walking ball, toadstool, snapping red jaw) read as close cousins of that series' cast.

## Bugs and issues found
1. Simulation runs on variable `dt` clamped to 50 ms: a stall slows the timing cursor, so cue windows feel different on slow phones (timing depends on frame rate).
2. No `visibilitychange` handling: music keeps the already scheduled notes, the game does not pause, the battle resumes mid-cue when the app comes back.
3. Music is scheduled from `requestAnimationFrame`: any long frame causes audible gaps/bunching; there is no lookahead scheduler.
4. AudioContext is created on first `pointerdown`/`keydown`; on iOS it must be resumed inside a `touchend`/`click` gesture, otherwise it can stay suspended.
5. Portrait: the 16:9 canvas sits in a strip in the middle (≈45% of the screen unused), a "landscape recommended" text overlaps the POWER button.
6. Touch buttons: fixed size, no left-handed layout, D-pad only (no analogue/drag), `pointerleave` releases A when the thumb slides slightly.
7. Particles/popups/rings are allocated per event and spliced from arrays (GC churn in big Twin Arts).
8. Heroes are ~30 px tall on a 480×270 stage: in phone landscape they are about 1 cm high; silhouettes of the two heroes are similar in size.

## Controls
Keyboard (arrows/WASD, Z/X, Tab, Q, Esc) and on-screen D-pad + A/B/SWAP/POWER. Battle commands are HTML buttons: thumb-reachable in landscape, but eight equal buttons in a grid on phones.

## Frame times (before)
Hardware: Apple M1 MacBook, headless Chromium (Playwright, SwiftShader software GL), phone views with CPU throttling 4× to approximate a mid-range phone. 4-second samples. Headless software rendering is much slower than a real GPU, so these numbers are only useful to compare before/after on the same machine.

| View | Scene | avg ms | p95 ms | max ms | frames >33 ms |
| --- | --- | --- | --- | --- | --- |
| desktop 1280×720 | world | 49.6 | 66.7 | 83.4 | 58/81 |
| desktop 1280×720 | battle | 31.1 | 50.1 | 400.1 | 33/130 |
| phone 844×390 (4×) | world | 24.5 | 33.4 | 33.4 | 15/164 |
| phone 844×390 (4×) | battle | 19.4 | 33.4 | 66.7 | 8/207 |
| phone 390×844 (4×) | world | 29.6 | 50.0 | 83.3 | 20/136 |
| phone 390×844 (4×) | battle | 31.1 | 66.6 | 83.4 | 30/129 |

Memory: ~9.5 MB JS heap in every scene. Load: 770 KB transferred on first load (JS 65 KB gz, art ~600 KB incl. a 357 KB `title.png` that is never used at runtime). No console errors.

## Architecture
Good base: data in `src/data`, systems (`BattleSystem`, `Overworld`, `AudioSystem`) separate from render, BattleSystem exposes a plain `view` the renderer reads. Problems: `Game.ts` (1.2k lines) mixes loop, save, UI flow and banter; renderer files are large procedural drawing code (Renderer 1.2k, HeroFx 1k, BattleFx 0.8k); no fixed timestep; no i18n layer.

## Tests
71 Vitest unit tests (pass), two Chrome-CDP smoke scripts (desktop and mobile). No test that plays the campaign to the end.
