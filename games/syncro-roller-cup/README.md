# Syncro Roller Cup (v1.0.0)

**Syncro Roller Cup** is an iOS portrait-optimized Progressive Web App (PWA) for managing a **16-girl synchronized artistic roller skating team** on the road from Regional Open to the **World Skate Synchronized Roller World Cup**.

## Highlights
- **16-Girl Synchronized Squad (`#01`–`#16`)**: Manage 4 Pivots, 4 Outer Wings, 4 Edge Anchors, and 4 Artistic Sparks, each with distinct stats (`Drive`, `Balance`, `Sync`, `Stamina`), energy, level progression, traits, private drills, and squad recovery.
- **Round-by-Round Choreography Builder**: Before each of the 3 competition rounds, pair one of **6 Synchronized Formations** (*Traveling Circle, 4-Spoke Pinwheel, 4×4 Phalanx Block, Twin Starburst, Cross-Pass Intersection, Serpentine Whip*) with **6 Technical Elements** (*Edge Harmony, No-Hold Footwork, Tempo Surge, 16-Skater Twizzle, Mirror Axis Flip, World Showcase*) to trigger golden **Synergy Combos** and fresh-figure bonuses.
- **Live Push vs Balance Coaching**: Watch all 16 girls skate live on the maple parquet rink and on the zero-scroll 4×4 squad deck below. Check whether a highlighted girl is lagging (**⚡ PUSH**) or wobbling on her quad edges (**⚖️ BALANCE**), call the right cue for Judge GOE combos, and charge the **✨ Sync Pulse** wave!
- **Blender 5.3 Cycles 3D Graphics**: All skater sprites, quad roller skate icons, varnished maple parquet competition rink, hero 16-skater starburst arena, World Cup trophy, medals, and Push/Balance badges are procedurally modeled and Cycles-rendered in `blender/build_assets.py`.
- **iOS Portrait PWA**: `100dvh` safe-area layout, standalone manifest, Apple touch icons, offline service worker, and iOS-safe Web Audio API arena soundtrack & SFX.

## Regenerating Blender 3D Assets
```bash
blender --background --python games/syncro-roller-cup/blender/build_assets.py
```

## Running Tests
```bash
node --test games/syncro-roller-cup/test/engine.test.mjs
```
