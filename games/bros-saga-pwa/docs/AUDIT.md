# Twin Spark Saga — audit (v0.7.0 → v0.8.0, 2026-12-22)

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

---

# After (v0.8.0, 2026-12-22)

## Bugs 1–8
1. **Fixed** — fixed 60 Hz simulation with interpolation (`src/game/FixedStep.ts`); timing no longer depends on frame rate.
2. **Fixed** — `visibilitychange`/`pagehide` pause the game, clear held input, suspend audio and save; the clock resets on return.
3. **Fixed** — music is scheduled from a 25 ms timer with 0.2 s lookahead, independent of frames.
4. **Fixed** — audio unlock on `touchend`/`click`/`keydown` with a silent buffer (iOS).
5. **Fixed** — real portrait layout: scene on top, control deck below, rotate hint removed; deck scrolls instead of covering the enemy cards.
6. **Fixed** — one-zone D-pad with dead zone, pointer capture on every button, adjustable size, left-handed layout.
7. **Fixed** — particle pool with in-place compaction; input frames reuse one object.
8. **Fixed** — sprites re-rendered at 3× and drawn 1.55× larger in battle; distinct silhouettes (round Nib with spring boots, tall Tock with horseshoe magnet).

## Bugs found while working (all with tests)
- Beating **Starling** or **Sky Tyrant** mid-campaign showed the ending (game over at one third). Only the last area's boss ends the story now (`isFinalVictory`, unit + smoke test).
- The service worker precached `atlas.png`, which no longer existed, so installation failed and the game never worked **offline** (smoke test "menu loads offline").
- **Taps shorter than one frame were lost** (press and release between two frames). Input is latched until read (unit test).
- The HUD `backdrop-filter: blur()` cost more than the whole game logic per frame on phones; removed.
- Smoke tests left headless Chrome processes running when a step failed; they now always close Chrome.

## Frame times (after)
Same hardware (Apple M1, headless Chromium with SwiftShader software rendering, phone views throttled 4×). **The machine was heavily loaded by other programs during the final runs (load average 20–210 on 8 cores)**, so wall-clock frame times from those runs are not usable. Two measurements are reported instead:

**1. CPU time per frame (main thread), old 0.7.0 vs new 0.8.0, interleaved, two rounds each** — CDP `Performance.getMetrics`, 3 s samples; much less sensitive to load than wall time. Italian and English cost the same.

| View | Scene | JS ms/frame 0.7.0 | JS ms/frame 0.8.0 (EN / IT) | main-thread task ms/frame 0.7.0 → 0.8.0 |
| --- | --- | --- | --- | --- |
| phone 390×844 (4×) | world | 3.4–3.8 | 1.2–1.3 / 1.2 | 7.1–8.0 → 5.6–6.2 |
| phone 390×844 (4×) | battle | 3.3–4.0 | 1.9–2.1 / 2.0 | 12.1–14.1 → 11.3–12.6 |
| desktop 1280×720 | world | 1.2–1.3 | 0.4–0.6 / 0.4 | 2.3–2.6 → 1.7–2.6 |
| desktop 1280×720 | battle | 1.1–1.4 | 0.6–0.7 / 0.6 | 3.8–5.0 → 3.0–3.9 |

Game logic and HUD now take about a third of the JS time; the rest of a phone frame is software rasterisation, which a real phone GPU does far faster.

**2. Wall clock on a quiet machine (mid-session, after the engine work, same probe):** world 16.6 ms average / 16.8 ms p95 in all three views; battle 16.6–17.8 ms (desktop), 16.6–21 ms (phone landscape), 16.6–21.9 ms (phone portrait), against 19–50 ms averages before. Some frames over 33 ms remain at battle start and scene changes (first draw of a new scene); a steady 60 fps on a real phone is **not verified**.

Load: 955 KB first load (was 770 KB): +58 KB for the 3× sprite atlas, +25 KB gzip of JS (Italian dictionary, composer, Twin Link). The next area's backdrop is fetched in idle time instead of all at once.

## Tests (after)
96 Vitest tests (engine, input latch, save v5 migration from a real v4 save, Twin Link, composer, Italian coverage, campaign run per difficulty, story ending) and the two Chrome smoke scripts (desktop 100 checks, phone 47 checks, both green), plus the repo gates.
