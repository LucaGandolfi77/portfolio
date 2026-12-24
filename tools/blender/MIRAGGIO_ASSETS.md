# Miraggio Hotel — Blender asset contract

> **0.2.0:** questi asset (`assets/generated/`) appartenevano alla 0.1.0 e sono stati rimossi. La 0.2.0 usa `games/miraggio-hotel/assets/v2/`, prodotti da `miraggio_iso_world.py` e `miraggio_iso_chars.py`.


Shared spec between `miraggio_characters.py`, `miraggio_environment.py` and the game
(`games/miraggio-hotel/js/core.js`). Everything is rendered with Blender 5.x (EEVEE, headless)
and shipped as WebP in `games/miraggio-hotel/assets/generated/`. The game keeps its procedural
canvas/emoji drawing as a **fallback** when an asset is missing, so scripts can be re-run safely.

Run (needs the GPU, so outside restricted sandboxes):

```
blender -b --factory-startup --python tools/blender/miraggio_characters.py -- all
blender -b --factory-startup --python tools/blender/miraggio_environment.py -- all
```

## 1. Shared camera (MUST be identical for characters, props and room plates)

* Orthographic camera, looking at the scene from the **-Y side**, elevated **θ = 55°** above the
  horizon (camera azimuth 0: looks along +Y, tilted down). Screen-right = +X.
* Pixels per world unit in the game: **50** (game canvas units). Assets are rendered at **2×**:
  `PPU = 100` px per world unit in the images (the game draws them at 0.5 scale).
* Projection of a world point (x, y, z), with the floor at z = 0:
  `screen_x = x·PPU`, `screen_y_up = (y·sin θ + z·cos θ)·PPU`.
  A vertical object of height h therefore is `h·cos θ·PPU = 0.574·h·PPU` px tall on screen.
* World ↔ game coordinates of a room (700×440 game px, `walkTop = 96`):
  * `x_world = (gx − 350) / 50`            (so x ∈ [−7, 7])
  * `y_world = (440 − gy) / (50·sin θ)`    (near edge of floor y=0 ↔ gy=440, far edge/wall base y≈8.40 ↔ gy=96)
  * the back wall rises from y_world = 8.40 up to height **H = 3.35** (it covers game y 0…96).
* Characters are ~**1.85 world units** tall (chibi: head ≈ 45 % of height). Their foot point is the
  anchor.
* Lighting direction for everyone: key light from upper-left-front, soft fill from the right,
  warm. Use `view_transform = "Standard"` for character layers (see below) so a white albedo
  renders as ≈1.0 and multiplicative tinting is predictable.

## 2. Characters — `assets/generated/chars/`

Layered, recolourable sprite sheets. One shared grid for every layer:

* `cell = 128×160` px, anchor (feet centre) at **(64, 148)** inside a cell, `cols = 8`.
* Characters face screen-**right** (3/4 front view). The game mirrors for left.
* Animations are rows (frame `i` of anim at `col=i, row=anim.row`):

| anim  | row | frames | fps | loop |
|-------|-----|--------|-----|------|
| idle  | 0 | 4 | 5  | yes |
| walk  | 1 | 8 | 12 | yes |
| wave  | 2 | 6 | 10 | yes |
| dance | 3 | 8 | 10 | yes |
| jump  | 4 | 6 | 12 | no  |
| clap  | 5 | 4 | 10 | yes |
| laugh | 6 | 4 | 10 | yes |
| angry | 7 | 4 | 10 | yes |
| heart | 8 | 4 | 8  | yes |

→ sheet size 1024×1440.

* `meta.json` describes all of this (see the character script header for the exact schema):
  `{cell:[128,160], anchor:[64,148], cols:8, anims:{idle:{row,frames,fps,loop},…}, layers:{…}, order:[…]}`.
* Layers (each is its own WebP sheet, RGBA, **disjoint pixels** — every layer is rendered with all
  other parts set to *holdout* so occlusion is right but only its own pixels remain):
  * tinted (rendered as **gray shading on white albedo**; the game multiplies by a colour):
    `skin` (tint `skin`), `pants` (`pants`), `top` (`top`: jacket/tracksuit incl. sleeves),
    `hair_short|hair_long|hair_curly|hair_puff` (`hair`), `acc_cap` (`top`).
  * fixed colour (final colours, no tint): `fixed` (eyes, mouth, brows, blush, shoes, zip, buttons),
    `acc_glasses`, `acc_headphones`, `acc_crown`, `acc_hat` (chef hat), `acc_santa_hat`,
    `acc_bunny_ears`, `acc_pumpkin_hat`.
  * `bald` has no layer.
* Draw order (back→front) is given in `meta.json.order`.
* Expressions are part of the animation frames (angry = brows down + frown, laugh = open mouth,
  heart = blowing a kiss/hands on cheeks, etc.), baked into `fixed`.
* Layers must be small: total character payload target < 3 MB.

## 3. Environment — `assets/generated/rooms/` and `assets/generated/props/`

### Room plates `rooms/<roomId>.webp`
`1400×880` px (= 700×440 game px ×2). Wall (top 192 px) + floor (rest), lit and themed, **no
furniture** (furniture are separate prop sprites) and **no characters**. Rooms:
`atrio, sala_giochi, piscina, discoteca, giardino, bar, terrazza, cucina, stanza_segreta, camera`.
The plate must look good under a day/night colour overlay applied in-game (so keep it neutral-ish,
not baked-night). Walls carry architecture and decoration (windows with sky, posters, lamps, wainscot,
neon, bunting, ...). Floors are tile/wood/stone/grass etc. with a subtle grid-free look (the old tile
grid was 46 px).

### Props `props/props.webp` + `props/props.json`
One shelf-packed atlas. `props.json`:

```json
{
  "ppu": 100,
  "atlas": "props.webp",
  "props": {
    "🖥️": { "x": 0, "y": 0, "w": 120, "h": 130, "ax": 60, "ay": 122, "s": 46, "frames": 1, "fps": 0 },
    "🪩": { "x": 0, "y": 140, "w": 100, "h": 140, "ax": 50, "ay": 130, "s": 70, "frames": 8, "fps": 8 }
  }
}
```

* Key = the exact emoji string used in `data.js` room `furniture[].e` (including variation selectors
  as they appear in that file).
* `x,y,w,h` = rectangle of the **first frame** in the atlas; animated props have their `frames`
  laid out left→right, each `w` px wide (frame `i` at `x + i·w`).
* `ax,ay` = anchor inside the frame (px) = the point on the floor under the object's centre.
  The game draws it at the furniture `(f.x, f.y)` — i.e. the anchor is the *floor contact point*.
* `s` = nominal game size: the furniture size `f.s` at which the sprite is drawn 1:1 (the game
  scales by `(f.s / s)·0.5`). Model every prop so its on-screen width ≈ `s` game px (≈ `s·2` px in
  the atlas) for its primary use in `data.js`.
* Props are rendered with the shared camera, transparent background, soft contact shadow **not**
  baked (the game draws its own ellipse shadow).
* Animated props: loops of 6–12 frames, seamless.

## 4. Style

Cozy, colourful toy / low-poly-with-bevels look (think Animal-Crossing × Habbo × claymation):
rounded forms, saturated palette matching the room `floor1/floor2/wall` colours in `data.js`,
soft shadows, no photoreal textures. Deterministic output (seeded randomness).
