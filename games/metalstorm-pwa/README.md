# AEROSTRIKE — Mobile-First 3D Aerial Combat PWA

A 60 FPS mobile-first Progressive Web App inspired by *Metalstorm*, built with **TypeScript**, **Vite**, **Three.js**, **Vite PWA Plugin**, and a standardized **Blender `bpy`** asset pipeline.

## Theatres

The four real-world maps use Natural Earth coastlines and a low, broad terrain
profile:

| Theatre | Size | Character |
| --- | --- | --- |
| Italy | 50 × 50 km | accurate boot, Sicily, Sardinia, low Alps and Apennines |
| Europe | 70 × 70 km | UK, Iberia, Scandinavia, Mediterranean and western Russia |
| Africa | 70 × 70 km | Sahara, Nile, Congo, Atlas, East African plateau and Madagascar |
| World | 90 × 90 km | all continents with a compact global silhouette |

Every theatre can be flown at **STANDARD, LARGE, HUGE, COLOSSAL or INSANE**
size. The largest settings multiply the map by up to 4× (the world theatre
reaches 360 × 360 km), while terrain height stays low and readable.

Mountains are deliberately lower and fewer than in the fantasy theatres, so the
coastlines, rivers and landmarks stay readable from the air.

## New aircraft, loadouts & Special Ops

The Blender fleet now has 27 aircraft, including sixteen role specialists:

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

## Arcade Blitz (standalone)

A separate, streamlined mobile-first mode:

- 90-second score attack with combo multiplier and saved best score.
- Fixed Italy 50 × 50 km arena, clear weather and no SAM belt.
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
