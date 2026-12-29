# Progress note (for resuming)
Branch `claude/rasputin-game`, worktree `/Volumes/PortableSSD/portfolio-worktrees/rasputin`. No push, PR, merge or tag without the user's OK.
Heavy files: `/Volumes/PortableSSD/portfolio-rasputin-tmp` (never the internal disk). Design: `docs/DESIGN.md`.

## State: 0.6.0, complete from title to three endings in both languages
- Simulation, five places, twelve enemies, five bosses, story, sound, workshop, saves, offline app, catalogue entry.
- Anastasia subplot, six real guests (view only, `GUESTS` in story.js), the `lastre` choice, the Album of true things with sources in `docs/FONTI.md`.
- Music: `music.js` holds tunes as notes and chords, `instruments.js` computes one sample every three semitones, prepared while a place loads. Balance measured per instrument, never judged by a person.
- Rooms with a task: one per place, `goal` in places.js, rules in sim/goals.js, pictures in render/goals.js, `scripts/goals.mjs` compares them with plain waves.
- Figures (0.5.0): `folk.body()` melts a dressed figure with folds, fingers and soles; `Skin`/`drape`/`strap`/`boots` lay things on the surface; `cuts` gives clean edges between materials. About 25% more triangles on screen than 0.4.0, same measured frame cost on the Mac.
- Recruits (0.6.0): numbers in enemies.js (`split`, `burst`, `back`, `turn`, `sweep`, `chain`), rules in foes.js and `kill()`, models in blender/foes.py, `RECRUITS` get a hint once (`save.met`). Small dolls are the same kind with `small`, born after the step so the same blow never hits them.
- Logic tests (`node --test test/*.test.mjs`) include a pretend player through every room; the browser spec plays the whole story through the real interface.

## Not verified
- A real iPhone (speed, heat, touch feel), sound heard by a person, fun and difficulty with real players.

## Notes
- `gltfpack` must run with `-vtf`: material kind lives in uv.x and quantised coordinates lose it.
- Bake one place at a time: `scripts/build-place.sh <place> 2048 40`, about two minutes each on the M1.
