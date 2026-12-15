# AEROSTRIKE — Mobile-First 3D Aerial Combat PWA

A 60 FPS mobile-first Progressive Web App inspired by *Metalstorm*, built with **TypeScript**, **Vite**, **Three.js**, **Vite PWA Plugin**, and a standardized **Blender `bpy`** asset pipeline.

## Theatres

The four real-world maps use Natural Earth coastlines and a low, broad terrain
profile, while Mars, the Moon and the Asteroid Belt use procedural space
terrain, starfield skies, outpost labels and day/night lighting:

| Theatre | Size | Character |
| --- | --- | --- |
| Italy | 200 × 200 km | accurate boot, Sicily, Sardinia, Alps, Apennines and 114 labelled cities/towns |
| Europe | 280 × 280 km | UK/Ireland and Mediterranean islands, 194 labelled cities/towns |
| Africa | 280 × 280 km | Sahara, Nile, Congo, Atlas, East African plateau and 91 labelled cities/towns |
| World | 360 × 360 km | all continents with 161 labelled cities/towns |
| Japan | 64 × 64 km | Honshu, Hokkaido, Kyushu, Shikoku and 51 labelled cities |
| Arctic | 64 × 64 km | polar fjords, glaciers and radar outposts |
| Crimson Canyon | 21.6 × 21.6 km | red-rock archipelago and natural arches |
| Mars | 240 × 240 km | Olympus Mons, Valles Marineris, Tharsis, Elysium, Hellas, polar caps and 32 labelled outposts |
| Moon | 200 × 200 km | maria, Tycho, Copernicus, Plato, Shackleton craters, Earthless starfield sky and 27 lunar stations |
| Asteroid Belt | 120 × 120 km | Ceres, Vesta, Pallas, Eros, Psyche stations, floating asteroid field, starfield and 18 labelled outposts |

All theatres now use a **4× base size**; Italy is 200 × 200 km and the World
map is 360 × 360 km by default. The size selector offers five steps from
**STANDARD 4× up to INSANE 8×** the original theatre.

Maps build a higher-resolution terrain mesh, cached coastline distance field,
denser city clusters with skyscraper cores and suburbs, terrain-hugging road
networks, extra forests and hundreds of small in-world city labels (with radar
blips). Labels declutter automatically and fade by distance; major cities are
slightly brighter than towns.

## New aircraft, loadouts & Special Ops

The Blender fleet now has 35 aircraft & invented spaceships, including twenty-four role specialists:

- **F-35B Lightning II** — stealth multirole, six missiles, high lock resistance.
- **F-14D Super Tomcat** — fleet interceptor with eight long-range missiles.
- **A-10C Thunderbolt II** — 175 HP gun platform with the heavy GAU-8 cannon.
- **B-2A Spirit** — flying-wing stealth bomber, 210 HP and extreme lock resistance.
- **V-22B Osprey** — twin tiltrotor utility aircraft for low-speed rescue routes.
- **Bf 109 G-6** — WWII energy fighter and classic dogfighter.
- **Su-57 Felon** — 5th-gen super-maneuverable air superiority fighter.
- **F-117A Nighthawk** — faceted low-observable stealth strike aircraft.
- **MQ-25A Stingray** — carrier-based unmanned tanker drone with long endurance.
- **F-4E Phantom II** — Cold War twin-engine interceptor with heavy missile load.
- **F-15E Strike Eagle** — modern heavy multi-role strike fighter.
- **Mi-24V Hind-E** — armored attack helicopter gunship and troop carrier.
- **Leonardo M-346 Master** — twin-engine jet trainer / light attack.
- **Leonardo MB-339A Frecce** — single-engine trainer with tip tanks.
- **Leonardo AW129 Mangusta** — light attack helicopter with tandem cockpit.
- **Leonardo AW101 Merlin** — three-engine medium-lift SAR helicopter.
- **Helios VX-9 Solaris** — invented twin-ion space-superiority hyperfighter with cyan energy conduits.
- **Nyx SR-7 Specter** — invented faceted stealth orbital strike craft with quad plasma engines.
- **Atlas HK-4 Leviathan** — invented armored deep-space gunship with outrigger pods, turrets, bridge and hangar decks.
- **Orion C-7 Comet** — invented light space scout/racer with needle hull and triple thrusters.
- **Valkyrie MK-II Aegis** — invented twin-boom escort fighter with connecting wing and canted tails.
- **Nova R-1 Pulsar** — invented toroidal ring-drive plasma interceptor.
- **Tempest H-2 Reaver** — invented forward-swept heavy strike interceptor with twin rail cannons.
- **Kraken DS-9 Bastion** — invented orbital carrier/bomber with flight decks, twin islands and turret battery.

Note: Eurofighter Typhoon and F-35B Lightning II are already in the fleet and also
have significant Leonardo industrial participation.

Every aircraft can use one of four loadouts:

| Loadout | Effect |
| --- | --- |
| Balanced | Standard airframe, missiles and cannon |
| Interceptor | +2 missiles, +20% missile range, slightly lower agility |
| Strike | +25% armor, +1 flare, slightly lower agility |
| Gunner | +40% cannon damage, faster cooling, -2 missiles |

Three always-available **Special Ops** missions live in the Grand Tour tab and
force the intended aircraft/loadout:

- **SEAD Umbrella** — F-35B, storm, Italy; destroy three SAM sites.
- **Fleet Shield** — F-14D, sunset, Europe; long-range interception.
- **Iron Thunder** — A-10C, sandstorm, Africa; gun-run score attack.
- **Midnight Hammer** — B-2A, fog, World; stealth SAM-site strike.
- **Night Rescue** — V-22B, snow, Arctic; fly the rescue checkpoint route.
- **Battle of Britain** — Bf 109 G-6, sunset, Europe; classic dogfight.
- **Vector Storm** — Su-57, storm, Europe; seven-kill air superiority.
- **Nighthawk Silence** — F-117A, fog, Italy; stealth SAM-site strike.
- **Pacific Shadow** — MQ-25A, clear, Japan; hold the beacons to 400 points.
- **Operation Linebacker** — F-4E, sunset, Italy; six-kill Cold War interception.
- **Eagle Strike** — F-15E, clear, World; destroy three SAM sites.
- **Hind Sweep** — Mi-24V, sandstorm, Africa; survive two survival waves.
- **Master Class** — M-346, clear, Italy; five-kill light attack sortie.
- **Frecce Tricolori** — MB-339A, clear, Italy; landmark ring tour.
- **Mangusta Hunt** — AW129, sunset, Africa; gunner helicopter sortie.
- **Merlin Rescue** — AW101, storm, Europe; survive two survival waves.
- **Solaris Over Mars** — Helios VX-9, Mars; seven-kill interceptor sortie.
- **Specter on the Moon** — Nyx SR-7, Moon; stealth strike on three SAM sites.
- **Leviathan Belt** — Atlas HK-4, Asteroid Belt; survive two survival waves.
- **Orion Scout Run** — Orion C-7, Mars; six-kill recon sortie.
- **Valkyrie Lunar Watch** — Valkyrie MK-II, Moon; survive two survival waves.
- **Pulsar Ring Run** — Nova R-1, Asteroid Belt; fly the checkpoint ring course.
- **Reaver Rail Strike** — Tempest H-2, Mars; destroy three SAM sites.
- **Bastion of the Belt** — Kraken DS-9, Asteroid Belt; hold the beacons to 400 points.

## Arcade Blitz (standalone)

A separate, streamlined mobile-first mode:

- 90-second score attack with combo multiplier and saved best score.
- Fixed Italy 200 × 200 km arena, clear weather and no SAM belt.
- Auto-level, auto-target and cannon aim assist.
- Four easy respawning hostiles; instant respawn instead of game over.
- Simplified touch HUD: no gear, ECM or photo buttons.
- Open it from the **ARCADE** tab, `./arcade.html`, or `./?mode=arcade`.

## Campaign & systems

- **Grand Tour**: 16 generated missions across Italy, Europe, Africa and the
  world, with sequential unlocks and persistent rewards.
- **Daily Sortie**: a date-seeded map/mode/weather challenge with local best
  score and streak.
- **Weather**: clear, sunset, storm, sandstorm, snow and fog presets. Weather
  changes the sky, fog, lighting and particle field, and degrades IR locks and
  SAM radar range.
- **SAM belt & ECM**: destructible procedural SAM sites around major cities,
  radar-lock warnings, incoming-missile RWR, and a five-second ECM jammer with
  cooldown.
- **Tactical map**: press `M` (or the HUD `MAP` button) to pause and open the
  full-screen theatre map. Pan by dragging, zoom with the wheel / `+` `−`
  buttons, `CENTER` on your aircraft, and read coastlines, rivers, city labels,
  airbases, SAM sites, capture zones, rings, allies, hostiles and target.
- **Day/night cycle**: a six-minute day/night cycle layers sunrise, daylight,
  sunset, moonlight and warm city lights over every weather preset. Clouds dim
  at night. Disable it from *Upgrades & Options → Day/Night Cycle* (saved in
  local storage) or toggle it live with `N` during a sortie; when disabled it
  freezes at daytime/current phase.
- **Runway recovery**: lower the gear, line up with an airbase runway and slow
  down to refuel, rearm and repair in a touch-and-go.
- **Photo mode**: freeze the sim, orbit the aircraft, zoom and save a PNG frame.

## Quick Start
```bash
npm install
npm run dev
```

## Test Over HTTPS on Smartphone (Same Wi-Fi)
PWA installability, Service Worker caching, Fullscreen/Orientation Lock, and Mobile Haptics require a secure HTTPS context when accessing from another device on your LAN:

```bash
npm run dev:https
```
Open the `https://<YOUR-LOCAL-IP>:5173` URL printed by Vite on your smartphone (accept the self-signed dev certificate warning, or generate a trusted LAN cert with `mkcert`).

## Production Build & Offline Preview
```bash
npm run build
npm run preview:https
```

## Generate Fighter 3D Asset in Blender
```bash
blender --background --python blender/generate_fighter.py -- --out public/models/fighter.glb
```
See `blender/BLENDER_PIPELINE.md` for full specifications, Draco/WebP/KTX2 compression, and hierarchy details.
