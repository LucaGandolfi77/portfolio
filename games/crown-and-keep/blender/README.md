# Crown & Keep: Blender pipeline

Headless scripts that build every model, rig, clip, texture and icon in the game from nothing. The results are committed in `public/`, so Blender (5.3) is only needed to change them.

```bash
npm run blender    # characters, buildings and nature, the peoples, the detail textures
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
| `build_detail.py` | the detail textures: twelve materials sculpted in high detail and baked |

## The `.ckp` pack

A compressed file with a JSON header and quantised arrays. `units.ckp` has each character at three levels of detail, plus the clips baked to bone matrices. `props.ckp` has buildings and nature; every piece of a building knows when it appears during construction and to which Age it belongs. `folk_<people>.ckp` holds the kit and the monument of one people; the game welds the kit to the common body and leaves out what cannot be seen (`src/render/gl/folk.ts`). The reader is `src/render/gl/pack.ts`.

## The detail textures

`build_detail.py` models a square metre or two of each material in high detail (wood, stone, plaster, thatch, shingles, leaves, needles, bark, rock, cloth, metal, paving) and bakes it with Cycles onto a flat tile that repeats: normals in `detail_normal.webp` (2048 x 3072, 512 per tile), occlusion, roughness and tone in `detail_maps.webp` (1024 x 2304, 256 per tile). For leaves and needles the roughness tile says where there is a leaf. Nothing is painted by hand, downloaded or enlarged.

The models carry no texture coordinates. The shader (`DETAIL` in `src/render/gl/shading.ts`) lays the tile flat on each face along its grain, in metres, so the scale is even everywhere. `SURFACES`, the order of the tiles and the sizes in the shader must stay in step.

## Conventions

- Colour is per vertex, without painted shadows. One material value marks the team colour.
- Every face also knows its surface (`SURFACES` in `ck/geo.py`) and the axis of its grain. `Tint(0x8a5a30, 'wood')` says it outright; otherwise it is guessed from colour and material.
- Curves are smooth with enough sides to hide the corners at the distance of the game; edges that catch the light have small bevels.
- `build_units.py` also writes the blow times to `src/core/clipTimes.json`, which the simulation reads. Change a clip, rebuild, and damage follows the new timing.
- Tools (axe, pick, hammer, sickle, loads) are parts of the same mesh, shown or hidden per action.
- After changing something look at it in the running game or in `dev/stage.html`, not only in a render.
