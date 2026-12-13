# BORGO SAN DONNINO — La Passeggiata

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

An open-world walk through **Fidenza** at golden hour, built with the same low-poly visual language as the original BORGO. You arrive in Piazza Duomo, meet seven townsfolk, run six errands, collect twelve mosaic tiles and help the town prepare its evening walk — on foot, by bicycle, by car, over the rooftops in free flight, or beside the scheduled train at the station. Ring the bell, then light the **Festa di San Donnino**: lanterns, market stalls, a band, a procession and four postcards to keep.

The city includes **67 discoveries**, **40 pilgrim stamps** and **17 interiors**. Walk from the medieval gate to the sports district or along the Stirone. Find the four Francigena milestones and the pilgrim tavern. The seven residents change meeting points as the day progresses. Open the journal to see where to find them.

The city layout, street names and public landmarks are derived from **OpenStreetMap** data (© OpenStreetMap contributors, **ODbL 1.0**). Building heights come from the **DBTR** of Regione Emilia-Romagna (class *Unità volumetrica*, field `H_uvl`, measured from the regional DTM/DSM; © Regione Emilia-Romagna, **CC BY 4.0**). Characters, dialogue, descriptions, code, textures and all 3D geometry are original.

## Play

- Live: `games/borgo-pwa/` on the portfolio (built by the portfolio Pages workflow)
- Local: `npm install && npm run dev`

## The walk

- Start in **Piazza Duomo**, facing the cathedral.
- Meet **Ada, Elio, Marta, Beppe, Lidia, Sara** and **Nino**.
- Complete six errands across the centre, from the Teatro Magnani to the station.
- Three core errands unlock the **dusk bell** in the campanile beside the Duomo.
- Find **12 mosaic tiles** and follow the clues in the journal to uncover a thirteenth piece.
- Earn **40 Timbri del Pellegrino**. Several stops can contribute to one stamp.
- Hospitality points raise your rank from *Forestiero* to *Cittadino onorario*.
- After the dusk bell, a golden lantern in Piazza Duomo opens the **Festa di San Donnino**: 5 lanterns, 3 musicians, Marta’s olive garland and a traveller from the station. Three activities are enough to start the procession, the band and the lantern release.
- The feast leaves the square decorated and adds **four postcards** to the journal; it never touches the twelve mosaic tiles.

## Life in town

- The clock starts at 17:00. One second of active play advances it by one minute. Wait in the pause menu to jump to the next morning, lunch, afternoon or evening. Seasons change every three days. Weather and the sky follow the clock. The light button overrides it.
- Free mode preserves immediate flight and fast travel. Switch to Walk in Pause → Settings to disable fast travel, find places on the ground and unlock flight by matching one photo. At the cathedral, theatre or Garibaldi tripod, rotate until the diamond appears and take the shot. These sepia tableaux are fictional memories.
- Open the journal to track a specific errand or festival activity. Deliver the bread within 150 seconds for extra friendship. A late delivery still completes the errand. Talk to each resident on different days to hear confidences.
- At the station, meet a train at 18:42 or another arrival. Help five passengers in succession. After collecting all twelve mosaic tiles, follow the red bicycle, wait for the 18:42 train, then connect its undated ticket to the theatre overture and the evening bell to reveal the thirteenth mirrored tile.
- The sound collection adds voices to the festival score. Walk, ring a bicycle bell, listen to the train, visit the river and a café, play music and ring the cathedral bell.
- Start at the Garibaldi flag on foot, on a bicycle, in a car or in flight. Changing transport cancels a lap. The blue ghost shows your best recorded route. The bike has two extra gates, the car reverses the loop and the aerial route requires matching altitudes.
- Memory, timing and sequence challenges can be skipped. Reduced motion replaces moving timing markers with a manual slider. F3 displays render statistics. Eco targets 30 FPS. Resolution adjusts to measured rendering speed.
- Export or import progress in Settings. Photos remain in the local album. A backup of the preceding valid save is kept alongside the current v4 record. A new game clears the album.

### Your home

Look for Casa tua on the map in Piazza Duomo, a few steps from the starting point. The apartment displays the photos stored in your local album. Use the radio, change the rug, open the journal or rest until 08:00 from inside the room.

### Eighties Arcade

Enter the arcade near the Magnani Theatre and interact with a cabinet. Stirone Slalom uses left and right, Signals After Dark uses Space, and Arcade Alley Maze uses the four arrows. Each cabinet also has touch controls. Completed runs can set a personal best, which is stored in the save and shown in the journal.

## Controls

| Action | Keyboard / mouse | Touch |
| --- | --- | --- |
| First / third person on foot | `B` | Pause → First / third person |
| Walk | `WASD` / arrows | left joystick |
| Run | hold `Shift` | `CORRI` toggle |
| Jump | `Space` | — |
| Interact / advance / get on / get off / land | `E` or `Enter` | `OK` button |
| Drive or cycle | `W` `S` accelerate/reverse, `A` `D` steer, `Space` brake | joystick + `FRENO` |
| Horn / bicycle bell | `H` | — |
| Radio Borgo FM on/off (in a vehicle) | `P` | — |
| Reset a stuck vehicle | `R` | `RIPARA` |
| Free flight | `F` to take off or land; `Space` climb, `Shift` descend, `WASD` steer | `VOLO`, then `SU` / `GIÙ` and joystick |
| Map | `M` | map button |
| Journal | `J` | journal button |
| Pause | `Esc` | pause button |
| Look around | drag / scroll | drag the scene |

Cars, bicycles and the jetpack are immediately available in Free mode. Vehicles are parked around the centre and their position is saved. At Fidenza station, walk to platform 1 and select **Wait until 18:42** to catch the evening service. Press `E` or tap the action button when the train is stopped. Drag the scene to look out the carriage window as the train travels along the existing siding. At the return stop, use **Get off** or wait for automatic disembarkation. Other stopped services can also be boarded. Flight ignores building collisions above the rooftops but never allows landing inside geometry.

### Time mirror, shared ghosts and route editor

- Press `V` or tap ◐ while walking to look into the past near the Cathedral, the Magnani Theatre or Garibaldi Square. The tableaux are fictional memories.
- Open **Pause → Race ghosts** to export a recorded personal best or import a friend's file. The guest appears in races with the matching vehicle type. The selection lasts for the current browser session and your personal best is stored separately.
- In the development server, press `F4` outdoors on foot to mark the current position. Resume walking to add more points, then export the route as JSON from the editor.

## Tech

- Vite 7 + TypeScript (strict) + Three.js 0.180.
- **2,840 × 2,000 m** playable area, about 2,800 buildings, 1,375 street runs, the Stirone waterways and the eastern, southern and northern districts extracted from the OSM snapshot.
- Polygon collision with an 8 m spatial hash, plus the original box/circle colliders for props.
- City buildings split into 240 m chunks for frustum culling; a larger ground plane, extended fog, camera range and an adaptive shadow map that follows the player across the new districts.
- City geometry: extruded footprints, hip/flat roofs, street-facing windows and doors, landmark models, real street ribbons, piazza paving, trees and furniture.
- Full map with two zoom levels, waterways, vehicle markers and collision-aware labels.
- Procedural canvas textures and WebAudio synthesis — no downloaded game assets.
- **Festa di San Donnino**: a one-time evening event in Piazza Duomo with merged stalls, a bandstand, string lights, a moving procession, fireworks and ambient crowd.
- **Peripheral Fidenza**: OSM east, south, west and north districts, Le Azalee with its piazza, park, shopping centre, skatepark and MB-326 monument, the Cigala sports centre, the southern Stadio Ballotta, PalaPratizzoli, indoor pool, Piazza La Pira and Giardino di Charlie, the northern Istituto Agrario, Scalo di Fidenza and Parco Nord, the recovered Sacro Cuore, Parco gli Olmi, Santa Maria, San Michele, Parco De Gasperi and Parcobaleno, park gates, a bus shelter, the Luce artwork, the churches of San Paolo and Sant’Antonio, the Stirone river park, hedgerows and poplar rows as natural map edges.
- **Fidenza Dentro**: seventeen interiors including churches, cafés, civic buildings and sports halls, with separate low-poly rooms, furniture, people, indoor lighting, portal prompts and safe save/load. The piazza now has pigeons, the tavern has a sleeping cat and a musician by the fire, and the town hall and bar are furnished as lived-in civic rooms.
- **La Via Francigena**: four shell-marked milestones from the Ponte Romano to Piazza Matteotti, the Taverna del Pellegrino as the fifth and final stop, a **Credenziale del Pellegrino** in the journal, a dotted route on the map, a final stamp and pilgrim walkers along the road.
- **Obiettivo Fidenza**: six photo spots with golden tripods, from the Duomo to the Stirone and the southern sports district. Each shot becomes a framed postcard in a separate **photo album**, downloadable and saved on the device; new games start with a clean album.
- **I Belvedere**: five telescope viewpoints at Piazza Garibaldi, the Stirone, the station, Parco della Pace and the Ballotta stadium. Each opens a circular telescope view that can be panned around; a single **Panorami di Fidenza** stamp rewards all five.
- **12 cars and 12 bicycles** with arcade physics, dynamic parked-vehicle colliders and saved positions.
- **Free jetpack flight** with altitude HUD, map bounds, rooftop-safe landing checks and a custom low-poly pack.
- **Animated regional train** with an approximately 76-second dwell/depart/arrive cycle, platform, shelter, waiting passengers, synthesized whistle and a canvas departure board.
- Versioned `localStorage` save (`borgo.save.v4`) with migration from `borgo.save.v3`, `borgo.save.v2` and `borgo.save.v1`; quest progress, vehicles, postcards and feast progress survive, while an in-progress drive or flight restarts safely on the ground.
- Installable PWA with an offline service worker.
- Bilingual UI and dialogue (Italian default, English toggle).

## Map data

`src/data/fidenza.json` is generated by:

```sh
node scripts/build-fidenza.mjs
```

The script reads the tracked OSM-derived snapshot `fidenza-city-v3/data/city.json` and `fidenza-city-v3/maps/fidenza/map.json`, clips the playable centre, simplifies footprints and writes a compact 2,800-building database with roads, areas, trees, furniture and waterways. It does not use the network and never runs in the browser.

- **Source:** [OpenStreetMap](https://www.openstreetmap.org/) via Overpass, snapshot from `fidenza-city-v3/data/city.json`.
- **License:** [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) — the derived database remains subject to ODbL.
- **Heights:** `node scripts/dbtr-heights.mjs fetch` queries the public DBTR WMS (GetFeatureInfo, layer `UVL_Unita_volumetrica`) for points inside each footprint and caches the answers in `data/dbtr-heights.json`; `node scripts/dbtr-heights.mjs apply` writes the median `H_uvl` into `src/data/fidenza.json`. Buildings with no match keep the inferred height.
- **Roofs and trees:** `node scripts/ortho-features.mjs` samples the AGEA 2023 orthophoto (WMS of Regione Emilia-Romagna) inside every footprint for the roof colour, and plants trees where the orthophoto shows tree crowns (green, rough, darker than lawns) away from buildings, streets, pitches and the game's interaction points; OSM tree rows are planted every 7 m.
- **Street widths:** `node scripts/street-widths.mjs` measures the real carriageway across each street on the DBTR vehicular surface (class ACS) and keeps the OSM width in `wOsm`.
- **Check against the official maps:** `node scripts/map-report.mjs` compares the footprints with the cadastre (Agenzia delle Entrate, CC BY 4.0) and the DBTR at 1 m and writes `data/map-report.json` (precision, coverage, IoU). WMS tiles are cached in `.cache/wms`.
- **Attribution:** “© OpenStreetMap contributors” is shown in the title screen, map, pause menu and README.
- **Data changes:** the derived database is `src/data/fidenza.json`; the source snapshot and its full attribution are in `fidenza-city-v3/data/ATTRIBUTION.md`.
- Public street and landmark names come from OSM; businesses and characters are fictional.

## Structure

```
scripts/build-fidenza.mjs   OSM snapshot → compact game data
src/
  app/app.ts                scene, loop, state machine, interactions
  data/fidenza.json         derived city database with waterways (ODbL)
  data/stamps.ts            forty pilgrim stamps mapped to discoveries
  data/francigena.ts        Via Francigena stages, route and credential
  data/photo.ts             photo spots and the local postcard album
  data/belvedere.ts         five telescope viewpoints and their directions
  data/town.ts              NPCs, quests, collectibles, zones
  data/dialogue.ts          original bilingual conversations
  game/errands.ts           quest acceptance and resident indicators
  game/interactions.ts      interaction selection and bilingual prompts
  game/objectives.ts        tracking and festival priorities
  game/life.ts              clock, schedules, relationships, ghost interpolation
  game/stories.ts           travellers, memories and mosaic clues
  game/                     quest state, sanitising and persistence
  world/streetLife.ts       walkers, animals, seasons and fog
  world/memories.ts         three original postcard tableaux
  ui/challenges.ts          accessible challenges and timing controls
  player/                   movement, polygon collision, camera, input
  world/city.ts             buildings, roads, waterways, piazzas, landmarks, signs
  world/interiors.ts        seventeen enterable interior rooms and their colliders
  world/                    sky, lighting, props, NPCs, waypoint
  ui/                       HUD, city map, journal, photo postcards, dialogue, touch controls
tests/                      collision, reachability, quests, saves, strings, data
```

## Commands

```sh
npm install
npm run dev
npm test
npm run typecheck
npm run build
npm run preview
```

The layout tests perform a breadth-first walk over the real collision grid, from Piazza Duomo to every character, collectible, delivery point and landmark, and check that every parked vehicle sits on free ground. The expanded map is checked as one 2,840 × 2,000 m walkable rectangle, including the eastern, southern and northern districts. The physics tests cover acceleration, braking, steering, walls, map bounds, jetpack ceiling and the deterministic train cycle. The feast tests cover unlock, lanterns, musicians, garland, guest, the closed procession loop and the festival colliders. The stamp tests cover all thirty-two districts, the two-park requirement, the Le Azalee, southern, northern and recovered groups and the Stirone bridge crossing. The interior tests check every portal, room bound, spawn, exit, discovery and stamp link; the Francigena tests check the four stones, the five-stage credential, the final stamp and the dotted route; the photo tests check the six spots, the album and its storage rules. The browser QA covers entry, discovery, exit, map lock and save/load from inside.

## PWA

`public/manifest.webmanifest` and `public/sw.js` are copied into `dist/` by Vite. The service worker precaches the shell and caches hashed assets on first use; the page reports its used resources to the worker so even the first session is available offline.

## Deployment

The GitHub Pages workflow builds this folder and publishes `dist/` at `/borgo-pwa/`. The source folder is excluded from the repository-wide `rsync` so `node_modules` and the Vite source are never served.
