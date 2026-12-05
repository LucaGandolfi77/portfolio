# MYTHOS POCKET 3D: Pantheon Pack & Snap — Developer Agent Blueprint

> **Implemented in 0.2.0 beta — “The Keeper’s Cabinet”.** The blueprint below is the original 0.1.0 design brief and is kept for historical context. The current project uses the Blender pipeline in `games/mythos-pocket/blender/`, the assets listed in `games/mythos-pocket/README.md`, and the cozy cabinet direction described in the 0.2.0 changelog.

> **Target Folder:** `games/mythos-pocket/` → published at `/portfolio/games/mythos-pocket/site/` (and native-ready for iOS/Android via Capacitor).
> **Genre Inspiration (Mechanics Only):** Tactile 3D booster-pack opening, holographic tilt inspection & binder collecting (*Pokémon TCG Pocket* feel) fused with a 3-minute, 6-turn, 3-Location simultaneous lane battler (*Marvel Snap* pacing).
> **Clean-Room IP Rule:** **Zero** references, names, terms, icons, or designs from *Pokémon*, *Nintendo*, *Marvel*, or *Second Dinner*. Every deity, relic, monster, and location comes 100% from **public-domain world mythology** (*Olympus*, *Asgard*, *Duat*, *Celestial Jade*) with original epithets, shaders, procedural art/3D meshes, and lore.

---

## 1. Product Vision & Core Loop

**Elevator Pitch:** Rip open shimmering 3D foil booster packs with your thumb, tilt your phone to inspect holographic and stencil-portal 3D diorama cards of ancient gods, build tight 12-card synergies, and clash across three shifting Mythic Locations in tense 3-minute simultaneous duels.

### Core Player Loop (Designed for 2–5 Minute Mobile Sessions)
1. **Rip & Collect (Dopamine Hook):** Spin a carousel of 3D foil booster packs, slice the top seam with a horizontal swipe, peel through 5 cards with rising rarity glow, and slot new pulls into a 3D Collection Binder.
2. **Curate & Upgrade:** Build 12-card Pantheon decks (auto-deck wizard included for 1-tap play) and upgrade duplicate cards into **Prismatic Foil**, **Gilded Relief**, and **3D Portal Diorama** finishes.
3. **3-Minute Simultaneous Duel:** Play 6 brisk turns across 3 Mythic Locations that reveal on Turns 1–3. Raise the stakes with the **Pantheon Surge Orb** (`1 → 2 → 4 → 8 Seals`) or tactically **Withdraw** before the trap springs.

---

## 2. Folder & File Architecture

Follow the repository's Vite + TypeScript + Three.js + Vitest + PWA `site/` convention (`projects/tarot-sanctuary/` reference):

```text
games/mythos-pocket/
├── index.html
├── package.json                 # "portfolio": { build, test, out: "site", publishAt: "games/mythos-pocket/site" }
├── tsconfig.json
├── vite.config.ts               # base: './', outDir: 'site', manualChunks: { three }, VitePWA
├── capacitor.config.json        # webDir: "site", appId: "com.lucagandolfi.mythospocket" (ignored by Pages build)
├── README.md                    # includes <!-- versioning:start --> ... <!-- versioning:end -->
├── CHANGELOG.md                 # 0.1.0 initial entry
├── blender/
│   └── build_mythos_assets.py   # Headless Blender generator → public/models/mythos_pack.glb
├── scripts/
│   └── gen-icons.mjs            # Generates 192, 512, maskable PNG icons
├── public/
│   ├── icons/
│   └── models/                  # mythos_pack.glb (pack foil mesh, surge orb, 8 emblem relics)
├── src/
│   ├── main.ts                  # Bootstraps app, PWA registration, i18n, theme & safe-area
│   ├── styles/
│   │   └── main.css             # Tokens, portrait layout, 100dvh, safe-area insets, reduced-motion
│   ├── platform/
│   │   └── native-bridge.ts     # Web ↔ Capacitor adapter (Haptics, Gyro, Storage, Share, Entitlements)
│   ├── i18n/
│   │   ├── index.ts
│   │   ├── en.ts
│   │   └── it.ts
│   ├── data/
│   │   ├── pantheons.ts         # 4 Pantheons: Olympus, Asgard, Duat, Celestial Jade
│   │   ├── cards.ts             # 60 deterministic CardDefs (15 per pantheon, Costs 1–6)
│   │   ├── locations.ts         # 18 Mythic LocationDefs with turn/ongoing rules
│   │   └── campaign.ts          # 16 Pantheon Road stages + 3 AI rival personas
│   ├── core/                    # ZERO DOM/Three.js imports — pure deterministic TS for Vitest & Native
│   │   ├── rng.ts               # Seeded Mulberry32 PRNG (daily duel & pack reproducibility)
│   │   ├── pack-sim.ts          # Booster rarity slot weights, pity counter, Stardust conversion
│   │   ├── battle-state.ts      # Immutable/serializable 6-turn, 3-lane simultaneous battle engine
│   │   ├── abilities.ts         # Composable ability resolver (onReveal, ongoing, onMove, endTurn)
│   │   ├── ai.ts                # Heuristic lookahead AI (evaluates 3 lanes + Surge bluff/retreat)
│   │   └── collection.ts        # Save state, 12-card deck validator, auto-builder, pack timer
│   ├── render/
│   │   ├── scene-manager.ts     # Adaptive DPR, 60fps demand/active loop, context-loss recovery
│   │   ├── fallback-meshes.ts   # Procedural Three.js pack, card bevel, dioramas & orb (boots without .glb)
│   │   ├── pack-ceremony.ts     # 3D pack carousel, vertex-bent tear strip, particles & 5-card reveal stack
│   │   ├── card-3d.ts           # Custom GLSL holo-foil, normal emboss & stencil-portal 3D diorama card
│   │   ├── card-art-gen.ts      # Crisp high-DPI procedural mythological illustration generator (OffscreenCanvas)
│   │   └── board-3d.ts          # 3-lane marble/obsidian tabletop, Surge Orb, flying card splines & VFX
│   ├── audio/
│   │   └── synth-sfx.ts         # WebAudio foil crinkle/tear, harp/horn stingers, card slam, Surge chime
│   └── ui/
│       ├── shell.ts             # Bottom 5-tab thumb navigation (Packs, Binder, Decks, Battle, Pantheon)
│       ├── pack-screen.ts       # Pack timer, free starter packs, swipe guide, pull summary
│       ├── card-inspector.ts    # Fullscreen gyro/touch 3D card viewer + Foil Upgrade studio + Share PNG
│       ├── deck-builder.ts      # 12-card curve chart, Pantheon filter, 1-tap Auto-Complete
│       ├── battle-hud.ts        # Portrait 3-lane HUD, Ambrosia counter, Surge Cube button, turn log
│       └── share-card.ts        # 1080×1350 Pull Showcase & Decklist PNG generator
└── tests/
    ├── pack-sim.test.ts         # Rarity distribution, pity guarantee, duplicate → Stardust math
    ├── battle-engine.test.ts    # Simultaneous reveal priority, all ability triggers, tie-breakers
    ├── locations.test.ts        # All 18 Mythic Locations deterministic rule checks
    └── ai-and-deck.test.ts      # 12-card validation, auto-deck legality, AI full 6-turn match completion
```

---

## 3. Content Design: 4 Pantheons, 60 Cards & 18 Mythic Locations

### 3.1 The 4 Pantheons (15 Cards Each = 60 Launch Cards)

| Pantheon | Visual Palette & Foil Signature | Signature Tactical Archetype | Example Cards (Cost / Power — Ability) |
| :--- | :--- | :--- | :--- |
| **1. Olympus** *(Greek)* | Marble ivory, cobalt sky, electric gold lightning foil | **On-Reveal & High-Power Bolts** (triggers effects on arrival; punishes crowded enemy lanes) | **Hermes** (`1/2` — Moves right next turn), **Medusa** (`2/2` — On Reveal: -1 Power to enemies here), **Athena** (`3/3` — Ongoing: +1 Power when you play here), **Poseidon** (`4/5` — On Reveal: Push lowest-power enemy away), **Zeus** (`6/9` — On Reveal: Strike -2 Power on strongest enemy at each other location) |
| **2. Asgard** *(Norse)* | Frosted slate, rune-cyan aurora, hammered iron trim | **Bifrost Movement & Valor Scaling** (gains power by moving between lanes or surviving clashes) | **Huginn & Muninn** (`1/1` — On Reveal: Peek top card of deck), **Valkyrie** (`2/3` — On Reveal: Give next card played +2 Power), **Loki** (`3/4` — On Reveal: Swap sides with weakest enemy here if able, or copy random enemy), **Thor** (`4/6` — Shuffles *Storm-Hammer* `0/4` buff into deck), **Odin** (`6/8` — On Reveal: Re-trigger friendly On-Reveal abilities here) |
| **3. Duat** *(Egyptian)* | Obsidian basalt, lapis lazuli, solar amber-gold leaf | **Sacrifice, Rebirth & Soul Scales** (banishes/sacrifices weak units to awaken massive avatars) | **Scarab Swarm** (`1/2` — When sacrificed, spawn two `1/2` Scarabs in other lanes), **Bastet** (`2/3` — Ongoing: +2 Power if alone here), **Thoth** (`3/3` — On Reveal: Draw 1 card), **Anubis** (`4/4` — Ongoing: +2 Power for each card sacrificed this match), **Ra, Solar Barque** (`6/10` — Ongoing: Adjacent lanes gain +2 Power) |
| **4. Celestial Jade** *(Eastern)* | Vermilion lacquer, jade nephrite, swirling cloud-gold foil | **Clone Trickery & Harmony Combo** (summons illusions, rewards playing multiple cards in a turn) | **Jade Rabbit** (`1/2` — On Reveal: +1 Ambrosia next turn if lane has 3 cards), **Ne Zha** (`2/3` — Can move once; gains +2 Power when moved), **Nine-Tailed Fox** (`3/4` — Ongoing: +1 Power per unique Pantheon at this location), **Sun Wukong** (`4/4` — On Reveal: Summon a `4/2` Hair-Clone in each other lane), **Jade Sovereign** (`6/7` — Ongoing: All your Cost-1 and Cost-2 cards have +2 Power) |

### 3.2 18 Mythic Locations (3 Chosen Randomly Each Match, Revealed Turns 1, 2, 3)
Include balanced, instantly readable rule modifiers:
1. **Peak of Olympus:** Cards with Cost 5 or 6 gain +3 Power here.
2. **Bifrost Rainbow:** After Turn 4, move all cards here one lane to the right.
3. **Scales of Ma'at:** Whoever has *fewer* cards here gains +4 total Power.
4. **Peach Orchard of Immortality:** The first card you play here each turn gains +2 Power.
5. **Labyrinth of Crete:** Only 1 card can be played here per turn by each player.
6. **Well of Mimir:** On Reveal abilities trigger **twice** at this location.
7. **River Styx:** When a card is played here, sacrifice your weakest other card here to give the newcomer +3 Power.
8. **Forge of Hephaestus:** On Turn 3, grant +1 Ambrosia Energy to both players.
9. **Hall of Valhalla:** At end of Turn 5, the strongest card here gains +4 Power.
10. **Mirage of the Sahara:** Location text transforms into one of the other two locations on Turn 4.
11. **Jade Palace:** Cards cannot be destroyed or have their Power reduced here.
12. **Whirlpool of Charybdis:** On Turn 4, pull one random card from an adjacent lane to here.
13. **Library of Alexandria:** When revealed, both players draw 1 card.
14. **Ragnarok Twilight:** Power here is **doubled** on Turn 6 if Pantheon Surge is ≥ 4 Seals.
15. **Lotus Pond:** Cost-1 cards have +3 Power here.
16. **Sunken Atlantis:** Locks after Turn 4 (no cards can be played directly here after Turn 4, though cards can still move in).
17. **Oracle of Delphi:** Reveals Turn 6 plays face-up for the player currently winning this lane.
18. **Pillars of Creation:** Vanilla baseline (+1 Power to the first card played here).

---

## 4. Signature 3D Visuals & Shaders

### 4.1 Tactile 3D Booster Pack Opening (`src/render/pack-ceremony.ts`)
- **Pack Geometry:** Beveled pillowed foil pouch (`mythos_pack.glb` + procedural extruded rounded-foil fallback) with crimped top/bottom ridges.
- **Swipe-to-Rip Interaction:**
  - User drags horizontally across the glowing top perforation line.
  - Vertex displacement bends and curls the top foil strip in real time following pointer X progress (`0.0 → 1.0`).
  - `nativeBridge.hapticImpact('light')` fires every 15% of tear progress, culminating in `'heavy'` + burst of golden starlight particles and harmonic synth chord at `100%`.
  - Accessibility / Quick-Open: Always provide a **1-Tap Rip** / **Skip Animation** button respecting `prefers-reduced-motion`.
- **5-Card Reveal Stack:**
  - Cards 1–3 = Bronze/Silver; Card 4 = Silver/Gold; Card 5 = Guaranteed Silver+ with **Pity Timer** (every 5th pack guarantees at least 1 **Mythic 3D Diorama** card!).
  - Edge Rim Pre-Glow: Before swiping the 4th card off, the 5th card's edge emits gold or prismatic violet light if a high-rarity pull awaits.

### 4.2 Custom Holographic & Stencil-Portal 3D Diorama Card (`src/render/card-3d.ts`)
- **Gyroscope + Touch Tilt:** Smooth damped spring (`pitch`, `roll` clamped to `±22°`) driven by `nativeBridge.onOrientation` on mobile or pointer hover/drag on desktop.
- **4 Rarity Visual Tiers:**
  - **Tier 1 (Bronze):** Carved stone border, crisp multi-layer procedural illustration (`card-art-gen.ts`).
  - **Tier 2 (Silver Foil):** Specular metallic normal map + diagonal sheen band tied to tilt angle.
  - **Tier 3 (Gold Holo):** Iridescent rainbow diffraction grating GLSL fragment shader (`sin/cos` spectral dispersion masked to background sky & runes).
  - **Tier 4 (Mythic 3D Immersive Diorama):** Uses Three.js `stencilWrite` / `stencilRef` portal rendering so looking through the card's front window reveals a **true 3D interior room** extending deep *behind* the flat card back—containing foreground clouds/columns, a rotating 3D Blender relic/emblem centerpiece, and an animated starry nebula!

---

## 5. Deterministic 6-Turn Simultaneous Battle Engine (`src/core/battle-state.ts`)

1. **Deck & Hand:** 12 unique cards per deck. Opening hand = 3 cards + draw 1 each turn (max hand 7).
2. **Turns & Ambrosia Energy:** Exactly **6 Turns**. Turn `T` grants `T` Ambrosia (`1` through `6`, plus any bonus energy).
3. **Simultaneous Staging & Priority Reveal:**
   - Each lane holds up to **4 cards** per player.
   - Players drag cards from hand to any unlocked lane during planning, then tap **End Turn** (undoable before confirming).
   - **Initiative:** The player currently winning more locations (tie-broken by total Power, then seeded coin flip) reveals first. Cards reveal in play order, triggering `onReveal` immediately.
4. **Victory Condition:** After Turn 6 resolves, win **2 out of 3 Locations**. If tied `1–1` (because one location is tied), winner is determined by greatest **Total Power Differential** across all 3 locations.
5. **Pantheon Surge Stakes (`1 → 2 → 4 → 8` Triumph Seals):**
   - Base match = `1` Seal (`2` if Turn 6 completes).
   - Either player can tap the **Surge Orb** once per match to double stakes next turn (`×2`), and the opponent can Surge back (`×4`, max `8` on Turn 6)—or tap **Retreat** to escape for the current un-doubled cost!

---

## 6. Ethical Economy, Game Modes & Progression

- **Zero Pay-to-Win / Instant Portfolio Enjoyment:**
  - New profile starts with a **Starter Deck (12 cards)** + **6 Free Pantheon Booster Packs** ready to rip immediately so any recruiter, player, or tester experiences the full pack-opening thrill in the first 10 seconds!
  - **Pantheon Hourglass:** Generates 1 free pack every 12 hours (up to 2 stored), plus packs earned by clearing **Pantheon Road** stages and **Daily Oracle Duels**.
  - **Stardust Crafting:** Duplicate cards beyond 2 copies convert into **Stardust** to craft any specific missing card directly or unlock cosmetic **Card Flair** (*Prismatic*, *Solar Gold*, *Void Ink*).
- **4 Playable Modes:**
  1. **Pantheon Road (Campaign):** 16 curated stages across Greece → Scandinavia → Egypt → Celestial Mountains with custom boss decks and first-clear pack rewards.
  2. **Quick Duel:** Instant match against 3 selectable AI difficulty personas (*Acolyte*, *Strategos*, *Oracle*).
  3. **Draft Arena:** Draft 12 cards (pick 1 of 3 × 12) and play a 5-match gauntlet with your drafted deck.
  4. **Daily Oracle Duel:** Seeded daily date puzzle (`YYYY-MM-DD`) with fixed locations + shareable result badge.

---

## 7. Implementation Phases & Acceptance Gates

| Phase | Deliverables | Acceptance Gate |
| :--- | :--- | :--- |
| **P0 — Scaffold & Native Bridge** | `package.json`, `vite.config.ts`, `tsconfig.json`, `capacitor.config.json`, `native-bridge.ts`, EN/IT i18n skeleton, icons script, responsive portrait shell | `npm run build` produces `site/index.html` with relative paths; zero console errors |
| **P1 — Pure Core Engine & Data** | 60 `CardDef`s, 18 `LocationDef`s, `pack-sim.ts`, `battle-state.ts`, `abilities.ts`, `ai.ts`, `collection.ts` + Vitest suites | `npm test` passes ≥ 35 unit tests covering pack odds, pity timer, abilities, tie-breakers, and full AI vs. AI simulated matches |
| **P2 — 3D Pack Ceremony & Shaders** | `fallback-meshes.ts`, `blender/build_mythos_assets.py`, `card-art-gen.ts`, `pack-ceremony.ts` (swipe tear), `card-3d.ts` (holo shader + stencil 3D diorama) | Smooth 60 fps pack rip & gyro/pointer card tilt inspector; works with or without `.glb` |
| **P3 — Binder & Deckbuilder UI** | 3D/grid Collection Binder (filter by Pantheon/Rarity/Owned), Card Inspector + Flair Studio, 12-card Deckbuilder + 1-tap Auto-Builder | Player can open 6 starter packs, inspect Mythic 3D card, upgrade flair, and save 3 custom decks |
| **P4 — 3D Battle Tabletop & Modes** | `board-3d.ts`, `battle-hud.ts`, Surge Orb stakes, Pantheon Road (16 stages), Quick Duel, Draft Arena, Daily Oracle Duel | Full 6-turn duel playable with one thumb on `390×844` iPhone viewport; Retreat & Surge stakes verified |
| **P5 — Audio, Share PNG & A11y** | `synth-sfx.ts`, `share-card.ts` (1080×1350 Pull & Deck PNG export), `prefers-reduced-motion` fast mode, high-contrast power badges | Share PNG exports cleanly; EN/IT toggle translates 100% of UI, cards, and locations |
| **P6 — Release Docs & Final Gate** | `README.md` (with versioning block + `catalog-data.js` snippet), `CHANGELOG.md`, `docs/STORE-LISTING.md` (EN/IT) | `npm test && npm run build` green; bundle budget verified (`three` chunk separated, initial app JS < 250 KB gzipped) |

### Catalog Registration Snippet (for `assets/js/catalog-data.js` → `games` array)
```js
['mythos-pocket', 'Mythos Pocket 3D: Pantheon Pack & Snap', "Rip open 3D foil booster packs with your thumb, tilt holographic & stencil-portal 3D diorama cards of 60 ancient gods across 4 mythologies, and clash in 3-minute 3-Location simultaneous duels. Offline PWA (EN/IT).", 'games/mythos-pocket/site/index.html', '⚡', 'strategy', ['Cards', '3D', 'Three.js', 'Blender', 'PWA', 'Offline', 'iPhone'], true],
```
