# Crown & Keep: Blender pipeline

Headless scripts that build every model, rig, clip and icon in the game from nothing. The results are committed in `public/`, so Blender (5.3) is only needed to change them.

```bash
npm run blender    # characters, buildings and nature, then the peoples
npm run icons      # app icons
# one thing at a time, for trying out
blender --background --factory-startup --python blender/build_units.py -- --out /tmp/try --only villager
blender --background --factory-startup --python blender/build_props.py -- --out /tmp/try --only house,mill
```

`--only` writes a pack holding just those things: point `--out` somewhere other than `public/models`.

| File | What it holds |
|---|---|
| `ck/geo.py` | mesh building, baked ambient occlusion, decimation (`thin`) |
| `ck/rig.py` | the human skeleton (22 bones) and two-bone solving for arms and legs |
| `ck/people.py`, `horse.py`, `ram.py`, `beasts.py` | characters, their tools and what they carry |
| `ck/clips.py` | every action as key poses, with the moment of the blow |
| `ck/kit.py`, `buildings.py`, `nature.py` | timber, stone and roofs; buildings; trees, deposits and crops |
| `ck/folk.py`, `folk_history.py`, `wonders.py`, `wonders_history.py` | what each people wears over the common bodies; the monuments |
| `ck/pack.py` | the `.ckp` writer |

## The `.ckp` pack

A compressed file with a JSON header and quantised arrays. `units.ckp` has each character at three levels of detail, plus the clips baked to bone matrices. `props.ckp` has buildings and nature; every piece of a building knows when it appears during construction and to which Age it belongs. `folk_<people>.ckp` holds the kit and the monument of one people; the game welds the kit to the common body and leaves out what cannot be seen (`src/render/gl/folk.ts`). The reader is `src/render/gl/pack.ts`.

## Conventions

- Colour is per vertex; there are no image textures. One material value marks the team colour.
- `build_units.py` also writes the blow times to `src/core/clipTimes.json`, which the simulation reads. Change a clip, rebuild, and damage follows the new timing.
- Tools (axe, pick, hammer, sickle, loads) are parts of the same mesh, shown or hidden per action.
- After changing something look at it in the running game or in `dev/stage.html`, not only in a render.
