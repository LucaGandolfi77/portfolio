# DUAT 1.0: progress note (for resuming)

Branch `claude/duat-twelve-gates-rework`. **Not pushed, no PR, no tag**: the user decides. Design: `docs/PROGETTO-1.0.md`.
Renders, captures and tools: `/Volumes/PortableSSD/portfolio-duat-tmp` (`tools/tour.mjs`, `bosses.mjs`, `finale.mjs`, `menus.mjs`, `perf.mjs`, `sound.mjs`).

## Done
Twelve hours, five bosses and the optional last fight, five endings, four difficulties, music, IT/EN, offline by region, migration of 0.1.0 saves, docs, catalogue entry.

## How it is checked
- `node --test games/duat/test/*.test.mjs`: rules, levels reachable, whole nights to every ending (`ENDING=rowers` for one), saves, texts, budgets, offline lists.
- `test/browser/phone.mjs chromium|webkit [folder with 0.1.0]`: fingers on a phone-sized page.
- `test/browser/night.mjs chromium|webkit [hours] [ending]`: the automatic player inside the real page, every step through the game's own frame; it found two faults the Node tests cannot see. `HZ=120` for fast screens.
- Balance: the automatic player at three skills against each boss; levels on arrival are in `test/night.mjs` (`LEVEL`).

## Not checked
A real iPhone (heat, frame rate, thumbs), the music by ear, difficulty with real people.

## Cut
The scarab hive of Khepri; a separate realm for Nut (her stars are the bridges of hour VIII).
