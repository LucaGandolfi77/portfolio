# BORGO SAN DONNINO — La Passeggiata

<!-- versioning:start -->
**Versione:** `0.13.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-18

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.12.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

An open-world walk through **Fidenza** at golden hour, built with the same low-poly visual language as the original BORGO. You arrive in Piazza Duomo, meet seven townsfolk, run six errands, collect twelve mosaic tiles and help the town prepare its evening walk — on foot, by bicycle, by car, over the rooftops in free flight, or beside the scheduled train at the station. Ring the bell, then light the **Festa di San Donnino**: lanterns, market stalls, a band, a procession and four postcards to keep.

The city includes **72 discoveries**, **45 pilgrim stamps** and **22 interiors**. Walk from the medieval gate to the sports district or along the Stirone. Find the four Francigena milestones and the pilgrim tavern. The seven residents change meeting points as the day progresses. Open the journal to see where to find them.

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
- **Town mail** in the journal collects five optional stories. Pet Copper and speak to Ada, or listen when the villagers discuss him. Follow the clue to a local activity, then speak to the indicated resident to receive a downloadable SVG postcard. Other leads depend on warm bread, helping a passenger, the red bike and the radio ending of Tomorrow’s ticket. Previously heard rumours are recovered on load.
- Seven residents walk between shifts using the paths in `src/data/walks.json`. The map shows moving residents. Look for conversations by the cathedral, obelisk and theatre at 09:38, 17:38 and 22:38, and at the obelisk at 13:16. Approach on foot to overhear them. Open the journal’s **Faces of the town** to see how far each story has travelled. Meetings spread news even if you sleep or wait for a train. The festival gathers everyone together and takes over the usual routes.
- **Tomorrow’s ticket** is a separate story. Track the 18:42 in the journal, order at a café, then board the evening service. At home the journal offers two endings. For a third, first follow the music to the Magnani piano. Play the four notes by hand, starting on high C. Recording is optional and playback does not solve the clue. Return home to choose, then switch on Radio Borgo for a dedication. Text and transitions live in `src/data/ticket.json`.
- At the station, meet a train at 18:42 or another arrival. Help five passengers in succession. After collecting all twelve mosaic tiles, follow the red bicycle, wait for the 18:42 train, then connect its undated ticket to the theatre overture and the evening bell to reveal the thirteenth mirrored tile.
- The sound collection adds voices to the festival score. Walk, ring a bicycle bell, listen to the train, visit the river and a café, play music and ring the cathedral bell.
- Start at the Garibaldi flag on foot, on a bicycle, in a car or in flight. Changing transport cancels a lap. The blue ghost shows your best recorded route. The bike has two extra gates, the car reverses the loop and the aerial route requires matching altitudes.
- Memory, timing and sequence challenges can be skipped. Reduced motion replaces moving timing markers with a manual slider. F3 displays render statistics. Eco targets 30 FPS. Resolution adjusts to measured rendering speed.
- Export or import progress in Settings. Photos remain in the local album. A backup of the preceding valid save is kept alongside the current v4 record. A new game clears the album.

### Your home

Look for Casa tua on the map in Piazza Duomo, a few steps from the starting point. Use the rug to furnish the apartment. Four welcome tokens, three per completed errand, two per Town mail postcard and one per four discoveries are credited retroactively. Purchases can be put away and redisplayed free of charge at fixed locations. Each of the seven errands leaves a physical keepsake on the shelf. The bookshelf also collects correspondence and the 18:42 story.

The wall has six frames. Order tripod prints from the Wall tab or pin one free photograph from its preview. Photos are local to this browser and stay separate from the JSON save. The wardrobe changes four clothing palettes, including on bicycles. After befriending Copper outside, invite him to his basket. Check a week of events, listen to Radio Borgo, choose a wake-up time or look out over Cathedral Square from the balcony. The garage to the right displays a car and bicycle. Select a vehicle to preview it or park it outside near the apartment.

### Eighties Arcade

Enter the arcade near the Magnani Theatre and interact with a cabinet. Stirone Slalom uses left and right, Signals After Dark uses Space, and Arcade Alley Maze uses the four arrows. Each cabinet also has touch controls. Completed runs can set a personal best, which is stored in the save and shown in the journal.

### Shops in Fidenza

The five new doors use OpenStreetMap coordinates (© OpenStreetMap contributors, ODbL) projected to nearby walkable ground. The rooms, activities and refreshments are game interpretations.

- [Scarlet Wine Cafè](https://www.openstreetmap.org/node/12388653873) · Piazza Duomo 13
- [Bar Incontro](https://www.openstreetmap.org/node/11897011482) · Via Cavour 50
- [Virgy Bar](https://www.openstreetmap.org/node/13778892733) · Via Berenini 65
- [Caffè della Palta](https://www.openstreetmap.org/node/9732562937) · Viale Martiri della Libertà 8/B
- [Giacomazzi 1968](https://www.openstreetmap.org/node/13778912859) · Via Berenini 29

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

### Time mirror, shared ghosts and scene editor

- Press `V` or tap ◐ while walking to look into the past near the Cathedral, the Magnani Theatre or Garibaldi Square. The tableaux are fictional memories.
- The mirror also opens on today's Via Emilia (Via Cavour, between Via Ponte Romano and Piazza Garibaldi): **Roman Fidentia** puts you on the same spot of the Roman road, with the Stirone bridge where Via Ponte Romano is today, and walking back to the present from the Roman road returns you to the matching spot. The Roman scene has milestones and a small marching camp.
- On the phone, the **Borgo** app collects your Postcard-mode photos on a neighbourhood board, where residents comment in a light Emilian dialect, and sets a photo challenge each game week.
- Open **Pause → Race ghosts** to export a recorded personal best or import a friend's file. The guest appears in races with the matching vehicle type. The selection lasts for the current browser session and your personal best is stored separately.
- Press `F4` outdoors on foot to open the scene editor, also available from Pause. See the authoring guide below.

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
- **Fidenza Dentro**: twenty-two interiors including churches, cafés, civic buildings and sports halls, with separate low-poly rooms, furniture, people, indoor lighting, portal prompts and safe save/load. The piazza now has pigeons, the tavern has a sleeping cat and a musician by the fire, and the town hall and bar are furnished as lived-in civic rooms.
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
- **East and south extension:** the snapshot above is no longer in the repository, so the ground east of the centre (Via Emilia Est, Via Galileo Ferraris) and south towards Coduro (Via Coduro, Casella Vecchia, Casella Nuova) was added from OpenStreetMap API 0.6 map tiles. `node scripts/osm-extract-tiles.mjs <dir>` turns the downloaded `.osm` tiles into `data/osm-extension.json`, and `node scripts/extend-fidenza.mjs` merges it into `src/data/fidenza.json` (no network; running it again gives the same file). Then `dbtr-heights.mjs fetch` / `apply`, `ortho-features.mjs --extension` (roofs and trees only for the new ground) and `street-widths.mjs` complete it.
- **License:** [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/) — the derived database remains subject to ODbL.
- **Heights:** `node scripts/dbtr-heights.mjs fetch` queries the public DBTR WMS (GetFeatureInfo, layer `UVL_Unita_volumetrica`) for points inside each footprint and caches the answers in `data/dbtr-heights.json`; `node scripts/dbtr-heights.mjs apply` writes the median `H_uvl` into `src/data/fidenza.json`. Buildings with no match keep the inferred height.
- **Roofs and trees:** `node scripts/ortho-features.mjs` samples the AGEA 2023 orthophoto (WMS of Regione Emilia-Romagna) inside every footprint for the roof colour, and plants trees where the orthophoto shows tree crowns (green, rough, darker than lawns) away from buildings, streets, pitches and the game's interaction points; OSM tree rows are planted every 7 m.
- **Street widths:** `node scripts/street-widths.mjs` measures the real carriageway across each street on the DBTR vehicular surface (class ACS) and keeps the OSM width in `wOsm`.
- **Check against the official maps:** `node scripts/map-report.mjs` compares the footprints with the cadastre (Agenzia delle Entrate, CC BY 4.0) and the DBTR at 1 m and writes `data/map-report.json` (precision, coverage, IoU). WMS tiles are cached in `.cache/wms`.
- **Attribution:** “© OpenStreetMap contributors” is shown in the title screen, map, pause menu and README.
- **Data changes:** the derived database is `src/data/fidenza.json`; the source snapshot and its full attribution are in `fidenza-city-v3/data/ATTRIBUTION.md`.
- Public street and landmark names come from OSM; businesses and characters are fictional, except the Dolce Vita bar, placed at its real address (Via Galileo Ferraris 14/c) with an invented interior and staff.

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
  world/interiors.ts        twenty-two enterable interior rooms and their colliders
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

## Officina del borgo

Open **F4** outside on foot, away from a race or procession. Choose **Set up 18:42** and **Play here**. Find the ticket, speak to the stationmaster with E and use C to photograph the platform sign from within 45 m. The projected target must be inside the picture. The journal tracks the watch and the unlocked memory. In normal play, the station gets mist at 18:42 on day four.

The map cursor is shared by placement and teleport. Click a spot or type X and Z, then use Center or the zoom controls. Select an existing record to move it, or New to add a lowercase ID. Use Create / move here to apply. Collision records are circular obstacles. For an NPC, enable Draw NPC path and click successive points. Routes reverse at their ends. The editor checks the player's destination and samples NPC paths against collisions. The underlying OSM buildings and the legacy story actors stay fixed.

Under Quests and JSON, enter ordered steps such as `find:vecchio-biglietto, talk:capostazione, photograph:binario-2`. Select the time and weather checkbox for conditional starts. Save the quest before testing. Paste a quest or a complete pack into JSON and validate to edit it visually. Play here opens a temporary copy of the game. F4 → End preview restores the original. Preview photos and progress stay out of local storage. Export before closing the draft or reloading.

Rendering cost lists the latest two-second FPS sample from each visited area plus draw calls, triangles and device pixel ratio for the sampled frame. These depend on the visible scene and device. An empty row means the area has no sample yet.

### Publishing content

- Export a single quest into `src/content/quests/`. Use the same filename to replace an existing definition. See [L'ultimo treno](src/content/quests/ultimo-treno.json).
- Export additions only into `src/content/packs/` for a new set of IDs. A full export is a snapshot for the editor and contains all bundled records. Replace the corresponding originals when using a snapshot in the source tree to avoid duplicate IDs. See [the station pack](src/content/packs/stazione.json).
- Vite discovers JSON files in both directories. Run `npm run check:content` to validate before publishing. The production build runs this check too. Keep IDs stable for saved games. Add English translations with `titleEn`, `nameEn`, `dialogueEn` or `textEn`. The Italian strings are the fallback.
- `start.location` accepts an outdoor discovery or pack entity. Optional conditions use local game time in HH:MM and clear, fog, rain or snow. Steps run in order. Find uses an item, talk uses a resident, NPC or shop, and photograph uses a place. Rewards can add an item and unlock a journal entry. Pack shops are outdoor stalls with dialogue. Edit `src/content/shops.json` for businesses with interiors and `src/content/events.json` for scheduled events.

### Runtime boundaries

The host in `src/app/app.ts` coordinates input, scene and UI. Core owns the frame clock, typed event bus, save format and engine. Simulation handles time, weather, local services, relationships and the apartment economy. Entities calculate movement. Gameplay handles quest progress, inventory, dialogue, achievements and arcade games. Rendering owns the camera, lighting, quality, effects and the projection of JSON entities. World owns collision queries, districts, interiors and visibility by distance. The editor loads on demand. Old import paths remain available for compatibility.

The simulation can run in Vitest without a browser. The legacy festival, driving and race sequences still have orchestration in BorgoApp. New quest verbs require gameplay code. Editing or adding a quest using the existing verbs only needs JSON.

## Atmosphere and seasonal play

One year lasts twelve game days. In autumn, look for five golden markers around Piazza Duomo. Collect at least three chestnuts with E or the touch action. During winter, visit the two stalls between 08:00 and 22:00 for a red scarf. Use the same action three times at the snow mound to build Fiocco. His scarf appears even if he was built before visiting the market. Progress persists through winter and resets in spring.

To rehearse the sequence, open F4 while walking outdoors. Choose Castagne, then Prova qui. Collect the chestnuts, open F4 again and choose Mercatino, then Prova qui. The season selector advances to the next matching date in the preview. Weather overrides remain active until set to auto. End preview restores the original save.

Shops use local game hours. Cafés and the tavern admit visitors from 07:00 until 22:00, the shopping centre and Giacomazzi from 08:00 until 20:00. Closed doors appear grey on the map. Players already inside may leave at any hour. The railway station stays accessible for travel and quests.

Rain changes road roughness, window highlights, wipers and filtered ambient noise. Night brings quiet streets, television light, passing cats, distant bells and occasional meteors under clear skies. Autumn uses overlapping banks of mist and leaves displaced by the driven car. Snow increases braking distance and leaves a bounded trail of footprints. Eco limits precipitation, footprints, pedestrians and reflection distance, and skips the extra fog layers, moths, rear wiper and meteors. The lamp reflections use a virtual light below the surface with no extra scene pass.

## Blender village models

Run this from the game directory with Blender 5.3 to rebuild `public/models/village.glb` after changing the shapes or the palettes in `src/content/outfits.json`.

```sh
blender -b --factory-startup -t 4 --python-exit-code 1 -P scripts/blender/build_village.py
```

Append `-- /path/to/gallery` to save an editable Blender scene and render the lineup. Keep the joint names, local origins and Tint vertex colors when editing. The game places each model independently of its position in the gallery. The ten moving parts per person follow the existing animation system. Only the player's geometry needs a private copy for wardrobe changes.

The PWA caches the GLB for offline use. The original procedural models remain available if loading fails. Repeated street furniture and the stationary flock use instancing. Run `npm test` after export to check the actual GLB against animation, wardrobe and placement requirements.

### Street kit

The same command builds the models in `scripts/blender/street.py`. Append `-- /path/to/gallery --street` for the street diorama and its editable Blender file. The studio wall is for staging only. In game, window frames and striped awnings use the actual outward normals of buildings in the centre. Trees and facade details are instanced in 96 m cells. Individually mapped trees use the sculpted plane tree, while rows and aerial survey canopies keep the lightweight geometry.

Vehicle paint uses the source swatch `0xc24632`. Wheel origins lie on the axle, with a radius of 0.35 m for bicycles and 0.34 m for cars. The compact car IDs in `src/world/vehicles.ts` select the two-tone body. Other cars retain their existing vintage body.

### Café terraces and neighbourhoods

Append `-- /path/to/gallery --cafe` to the Blender command for a staged view of the parasols, flower boxes and current protagonist. The actual terraces use the entrances of the ten venues marked `isBar`. Their two extra tables each have collision around the centre and the chairs. The centre aisle stays open. Shop angles are in radians and `facadeOffset` measures the distance back from the entrance towards the building in metres. Warm shop glass follows dusk without additional point lights.

Each district has its own ceramic pavement motif in `src/world/mosaics.ts`. Add a path in the 32-unit coordinate system when adding a district. The atlas holds up to 64 tiles. The placement search uses the walkable area near the centre of each zone.

### Character creation and café service

New Game opens a rotating 3D preview. Drag the figure or use the arrows. Random picks a new look. Back or Escape discards the draft, including on the restart path. With an existing save, Customize character on the title screen edits the same protagonist without resetting progress. Appearance lives in `life.appearance` and the clothing choice uses the apartment wardrobe. Older saves default to short brown hair and a beard.

The outdoor tables are staffed between 07:00 and 22:00 except during snowfall. Each café has four guests, a newspaper and a waiter alternating between the two tables. The animation uses the existing arm and leg pivots. The server follows an offset aisle so the entrance stays accessible. The conversations are visual gestures. Reduced motion keeps the poses still. The cast loads near the player and is hidden past 50 m, or 23 m in Eco. The `--cafe` gallery option saves the posed display scene as `passeggiata.blend` alongside a PNG.

### Animazioni dei personaggi

Il sistema in `src/animation/PersonMotion.ts` miscela le rotazioni delle
articolazioni e usa cinematica inversa a due segmenti per mani e piedi.
I modelli di `public/models/village.glb` hanno occhi e bocca separati,
generati da `scripts/blender/build_village.py`.

Pioggia e freddo modificano le pose dei personaggi all'aperto. Le conversazioni
animano gesti e bocca, mentre la modalità fotografia solleva la macchina
fotografica. Le panchine offrono l'azione Siediti, con uscita tramite movimento
o comando Alzati. La pedalata segue la rotazione dei pedali. Nei dehors
rimangono attivi i gesti di lettura, conversazione e consumo.

Il campionamento delle altezze dei piedi è disponibile in `plantGait` per
futuri percorsi con gradini. Il mondo esterno attuale usa un piano di movimento
orizzontale e non dispone ancora di scale percorribili.

Per rigenerare il modello con Blender 5.x dalla cartella del gioco:

```sh
blender -b -t 4 -P scripts/blender/build_village.py
```

### Catalogo degli interni

Dal Centro Commerciale raggiungi il leggio **Indice dei locali** e premi E.
L’indice apre 15 ambienti esplorabili, dal cinema alla vecchia scuola.
Ogni locale contiene un oggetto interattivo con una storia bilingue.
L’uscita riporta al Centro Commerciale. Le visite e le attività vengono
conservate nei normali salvataggi e contribuiscono al Timbro dei locali.

Le definizioni dei modelli e delle stanze sono in
`src/content/interior-catalog.json`. Il pacchetto di oggetti è in
`public/models/interiors.glb` e si rigenera dalla cartella del gioco con

```sh
blender -b -t 4 -P scripts/blender/build_interiors.py
```

Il catalogo arricchisce anche bar, abitazioni e botteghe esistenti.
