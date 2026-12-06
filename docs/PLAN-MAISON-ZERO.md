# MAISON // ZERO — plan

> An offline-first fashion-house PWA in English. The player is the Creative Director of an
> independent house: design seasonal collections in a 3D atelier, stage the show, seat the
> front row, survive the backstage, read the review, export the lookbook, and carry a
> legacy across fashion years.
>
> **Originality rule.** Every house, magazine, venue, VIP and collaborator is invented.
> No real brand names or imitations of them, no real people, no logos, monograms,
> trademarked product names or trade-dress details. The eight rival houses are
> archetypes of design DNA, nothing more.

## 1. Stack

| Area | Choice | Why |
|---|---|---|
| Shell | Vanilla HTML/CSS + ES modules, no build | Same as the repo's other 3D games |
| 3D | three.js r186 vendored at `vendor/three.js` (bundle with `GLTFLoader`, `MeshoptDecoder`, `mergeGeometries`, copied from `games/chronodrone/vendor/`) | Proven offline in the repo |
| Audio | WebAudio, every sound and loop synthesised at runtime | No copyrighted music, nothing to download |
| Saves | `localStorage`, versioned (`maison-zero.save` with `v`), migrations in `src/logic/save.js` | Legacy across years |
| Tests | `node --test games/maison-zero/test/*.test.mjs` (picked up by `npm test`) | Logic is pure and DOM-free |
| Models | Blender headless → `.glb`, budgets checked by `scripts/budgets.mjs` | Mirrors `games/chronodrone` |

## 2. Folder structure

```
games/maison-zero/
  index.html  styles.css  manifest.webmanifest  sw.js  version.json  README.md  CHANGELOG.md
  icons/                      install icons (Playwright-rendered)
  vendor/three.js
  assets/
    manifest.json             asset manifest: which ids have a .glb or texture
    models/mannequins/*.glb   mannequins with the standard anchors
    models/garments/*.glb     drop-in garments, authored relative to their anchor
    textures/*.png            fabric normal maps (optional; procedural fallback)
  blender/                    common.py, build_mannequins.py, build_garments.py, build_textures.py
  scripts/                    build-models.mjs (runs Blender, then budgets), budgets.mjs
  src/
    main.js                   boot, screen router
    logic/                    PURE game logic, no DOM, no three.js
      rng.js data.js houses.js calendar.js coherence.js frontrow.js crisis.js
      eggs.js critic.js scoring.js season.js save.js
    render/                   three.js only
      stage.js quality.js materials.js mannequin.js garments.js assets.js
      venues.js lights.js weather.js runway.js capture.js
    audio/score.js            procedural soundtracks and UI sounds
    ui/                       DOM screens: title, studio, atelier, show, review, lookbook, archive
  test/                       unit tests for every logic module + asset manifest + budgets
```

## 3. The `.glb` drop-in contract

Every mannequin exposes the same node graph (procedural or Blender):

| Node | Where (rest pose, metres, Y up) | Holds |
|---|---|---|
| `anchor_head` | head centre, y≈1.66 | hats, veils, eyewear |
| `anchor_torso` | base of the neck, y≈1.47 | base layer, corsetry, chains |
| `anchor_outerwear` | base of the neck, y≈1.47 | coats, jackets, capes |
| `anchor_legs` | hip centre, y≈0.98 | skirts, trains, trouser waistbands |
| `anchor_footwear` | ground under the body, y=0 | rarely used directly |
| `pivot_leg_L/R`, `pivot_arm_L/R` | hip and shoulder joints | walk cycle rotates these about X |
| `anchor_legs_L/R`, `anchor_footwear_L/R`, `anchor_arm_L/R` | inside the pivots | side parts that must swing |

A garment `.glb` is authored **relative to its anchor's origin**. Child nodes whose names start
with `sleeve_`, `leg_` or `shoe_` and end with `_L`/`_R` are re-parented (world transform kept)
to the matching side anchor, so they swing with the walk. Mesh materials named `fabric`,
`fabric2`, `trim` or `hardware` are replaced at runtime by the player's chosen PBR fabric,
second fabric, trim colour or metal; any other material is kept.

`assets/manifest.json`:

```json
{
  "v": 1,
  "mannequins": { "classic": { "src": "models/mannequins/mannequin_classic.glb" } },
  "garments":   { "coat_opera": { "src": "models/garments/coat_opera.glb", "anchor": "anchor_outerwear" } },
  "textures":   { "boucle": { "normal": "textures/boucle_n.png" } }
}
```

An id listed here loads its `.glb`; any failure (missing, 404, bad file) keeps the
procedural piece. No code changes: add the file, add one manifest line. A `.glb` dropped on
the atelier canvas hot-swaps the selected slot (or the mannequin, if it carries anchors).

**Budgets (phones):** mannequin ≤ 8k triangles and ≤ 250 kB; garment ≤ 5k triangles and
≤ 200 kB; textures 256² PNG. Checked by `scripts/budgets.mjs` and a unit test.

## 4. Game design

**Calendar (one fashion year):** Jan Haute Couture (by invitation: Prestige ≥ 55) → Feb/Mar
FW ready-to-wear → May Cruise (destination: cliff villa, desert monolith, temple garden) → Jul
Haute Couture → Sep/Oct SS ready-to-wear → next year. A Capsule/Drop is offered once in
every gap for emergency cash. The first playable event is **FW27, February 2027**.

**Season rules** live in `calendar.js` (`SEASONS`): target fabric weight, palette moods,
cost multiplier, order multiplier, prestige multiplier and penalties (FW: sheer/light fabrics
without an avant-garde justification; SS: heavy shearling and furs; Couture ignores money).

**Atelier:** 4–8 looks. Slots: base, outerwear, bottoms, footwear, accessory; fabric for the
top layer and for the rest; two colours; fit (Fitted/Tailored/Oversized/Sculptural); tweak
(Tucked/Draped/Deconstructed). Live Coherence meter = colour story + silhouette progression
(opening → statement middle → finale or bridal) + seasonal alignment.

**Showrunner:** five venues (concrete warehouse, glass nave, flooded mirror runway, disused
metro, sunlit brutalist villa) plus the three cruise destinations; lights (Harsh Strobe,
Golden Hour, Cold Industrial, Spotlight Noir); fog, rain; soundtrack (128 BPM techno,
minimalist strings, industrial drone, silent). Front row: six VIPs on six seats 1A–1F.

**Rival houses** (`houses.js`): ASHFALL (dystopian oversized outerwear), ENVERS
(deconstruction, anonymity), CALIBRO (intellectual ugly-chic nylon), OSSEA (gothic
minimalism), SOMNIA (surrealist couture, brass anatomy), NOCTAMBULE (razor tailoring, night
rock), TACET (quiet luxury), TRECCIA (bouclé, braid, pearl). Each has DNA tags, signature
fabrics, a palette and two archive pieces; beating a house in a season's ranking unlocks one.

**Show → review:** crisis roll (15%) → runway playback with four cameras → critic engine →
KPIs: Prestige, Hype, Orders (€), Archive Value → season ranking → unlocks → lookbook.
Fictional magazine: **KERF**.

**Easter eggs (never in the tutorial):** the editor in 1A, the hidden back-collar detail on
ENVERS pieces (Anonymity trait), split-toe boot after three consecutive avant-garde looks,
backstage crises, the Upcycled Archive badge for leftover fabric, the silent couture
runway, and the hidden Colour of the Year.

## 5. Phases

| Phase | Content | Done when |
|---|---|---|
| P0 | Plan, folder, PWA shell, vendored three.js, versioned SW | Boots offline, repo checks pass |
| P1 | Logic modules + unit tests | `npm test` green |
| P2 | Stage, quality scaler, PBR fabrics, procedural mannequin and garments, AssetLoader | Atelier renders at 60 fps desktop, auto-scales |
| P3 | Venues, lights, weather, runway playback and cameras, procedural audio | Full show plays |
| P4 | Screens: title, studio/calendar, atelier, showrunner, front row, crisis, review | First season playable end to end |
| P5 | Lookbook exporter | PNG cover and zine card download |
| P6 | Saves with legacy and migrations | Reload continues; old saves migrate |
| P7 | Blender pipeline: mannequins, garments, textures; budgets | `.glb` files load in place of procedural ones |
| P8 | README, CHANGELOG, version, catalog, screenshots, browser checks | Phone + desktop clean |

Later: more garments per house in Blender, skinned walk cycles, multi-year narrative events,
EN/IT.
