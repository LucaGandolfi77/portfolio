# Progress note (for resuming)
Branch `claude/rasputin-game`, worktree `/Volumes/PortableSSD/portfolio-worktrees/rasputin`. No push, PR, merge or tag without the user's OK.
Heavy files: `/Volumes/PortableSSD/portfolio-rasputin-tmp` (never the internal disk). Design: `docs/DESIGN.md`.

## State: 0.2.0, complete from title to three endings in both languages
- Simulation, five places, eight enemies, five bosses, story, sound, workshop, saves, offline app, catalogue entry.
- Logic tests (`node --test test/*.test.mjs`) include a pretend player through every room; the browser spec plays the whole story through the real interface.

## Not verified
- A real iPhone (speed, heat, touch feel), sound heard by a person, fun and difficulty with real players.

## Notes
- `gltfpack` must run with `-vtf`: material kind lives in uv.x and quantised coordinates lose it.
- Bake one place at a time: `scripts/build-place.sh <place> 2048 40`, about two minutes each on the M1.
