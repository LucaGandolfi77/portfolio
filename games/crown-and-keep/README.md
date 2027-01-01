# Crown & Keep

<!-- versioning:start -->
**Versione:** `0.7.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.6.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**A complete medieval real-time strategy game that lives in a phone browser.** Gather, build, hold the Great Hall and win back a broken crown, in single matches or in two eight-mission campaigns. Installable, offline, English and Italian.

![A battle at the edge of the village](public/icons/screenshot-wide.jpg)

- **Platform:** PWA for iPhone and other phones, tablets and desktop. Made for both landscape and portrait: turn it whenever you like.
- **Stack:** TypeScript (strict), Vite, three.js, `vite-plugin-pwa`, Blender 5.3 for every model and animation.
- **Everything is original:** models, clips, icons, sounds and music are made by the code in this folder.

## The game

| | |
|---|---|
| **People** | Villager, Militia, Spearman, Archer, Scout, Battering Ram |
| **Peoples** | Twenty, see below: from elves, legionaries and Vikings to Salsomaggiore Terme, Fidenza, grannies, snail knights and emus |
| **Buildings** | A monument for each people, Great Hall, House, Lumber Camp, Mining Camp, Mill, Farm, Barracks, Archery Range, Stable, Siege Workshop, Market, Watchtower, Palisade, Gate |
| **Rivals** | Warlike, or defensive: the latter never attack, never leave their bounds and hold no places |
| **Ages** | Hamlet, Banner, Keep, with 14 things to research |
| **Lands** | Border Valley, Open Meadows, River and Fords, Highlands, Lakeland, Deep Forest |
| **Campaign** | A lesson and two stories of eight missions, up to three stars each, each with an ending, at the level it was written for or at any of the ten. *Forty Bells*: the Azure Crown against the Iron Banner. *The Lost Recipe*: a kitchen boy, eight pages, a different people to play in every chapter |
| **Almanac** | A historical note for every people and every chapter of The Lost Recipe, marked as true, handed down or false myth; sources in `docs/PROGRESS.md` |
| **Powers** | One for each people, on the round button (R on a keyboard), ready again after a minute and a half or two |
| **Places** | In skirmishes two to five away from the villages: a mill (food), a toll house (gold), an old bell (powers sooner). Hold all of them for three minutes, less in a long war, and you win; with several rivals more than half are enough, and against defensive ones only they do not win |
| **Weather** | Clear, dusk, rain, mist, snow; only for the eye and the ear |
| **Skirmish** | One, two or three rivals, everyone against everyone; land in three sizes (64, 96 or 128 tiles a side), ten levels, starting wealth, weather; a people for each side, 22 feats; charts at the end of each match |
| **Cheats** | Seven, off until switched on in the settings; a match where one was used is marked and earns nothing |

**Who beats whom:** spears stop horses, horses run down archers, archers thin out infantry, militia break spears and buildings, the ram breaks walls and halls but nothing else.

### Twenty peoples

In a skirmish both sides choose a people, or let chance decide. Each has a **gift** that changes how it is played, a **weakness**, soldiers with their own look and names, and a **monument** (second Age, only one) with a power that lasts while it stands. *Forty Bells* is played with the Azure Crown, *The Lost Recipe* with a different people every time. The models of a people are fetched when somebody first chooses it, and kept for playing offline.

| People | Gift | Weakness | Monument |
|---|---|---|---|
| **Azure Crown** | none: the reference for all the others | none | Founder’s Statue: +1 attack |
| **Elves** | archers never miss and shoot further, quick on foot | frail, light buildings | Moon Tree: wood |
| **Dwarves** | +1 armour, 30% faster mining, solid buildings | slow | Great Anvil: +1 armour |
| **Orcs** | the more they are hurt the harder they strike | dear research, shaky buildings | War Drum: faster training |
| **Mushroom Folk** | the fallen give back part of their price, larger houses | slow | Great Cap: 15 more people |
| **Salsomaggiore Terme** | wounds close near home, gold from salt | slippers: slow and soft | Palace of the Baths: heals everybody |
| **Fidenza** | pilgrims’ legs, houses earn gold | slow training | Cathedral of the Borgo: weaker blows |
| **Empire of the Nap** (cats) | some get up again after a deadly blow | lazy workers | Supreme Ball of Wool: more of them do |
| **Republic of the Geese** | stronger side by side, cheap and quick | very frail | Golden Egg: gold |
| **Grand Duchy of the Grannies** | villagers fight like soldiers, richer fields | slow | Sunday Cauldron: food |
| **County of the Anolini** | soldiers cost no gold and a little less, richer fields | poor miners, softer blows | Broth Fountain: heals nearby |
| **Ministry of the Stamp** | whoever they strike is slowed by paperwork, cheap research | everything takes longer | One-Stop Desk: enemies nearby queue |
| **Lost Legion** (Rome) | shields side by side halve the arrows, +1 armour | dearer soldiers | Aqueduct: more work done |
| **Vikings** | plunder from every enemy and building felled | poor farmers, wooden walls | Longship on land: quicker march |
| **Danse Macabre** | one fallen enemy in five or so joins the dance | bones: fragile | Midnight Bell: two in five |
| **Clockwork Court** | wound tighter with every Age: faster work and training | slow to gather, slow on foot | Elephant Clock: training leaps ahead |
| **Duchy of Parma** | stronger near its own buildings, rich fields | weaker far from home | Pink Baptistery: stronger still at home |
| **Umarells** | villagers standing by speed up building sites, cheaper buildings | slow walkers | Eternal Building Site: cheaper again |
| **Snail Knights** | below half strength they withdraw into the shell | they are snails | Illuminated Codex: faster research |
| **Undefeated Emus** | one blow in five misses them, quick on foot | thin walls, light bones | Podium of 1932: almost one in three |

The powers are in `src/core/powers.ts`, the places in `src/core/sites.ts`. `PLAIN=1` leaves both out of the scripted matches. The numbers are in `src/core/civs.ts`, the words in `src/core/civText.ts`. `MATCHES=peoples npx vitest run tests/matches.test.ts --disable-console-intercept` plays every people against the Crown from both sides. Salsomaggiore and Fidenza are affectionate jokes: so is Parma; their monuments are inspired by the Terme Berzieri, the cathedral of San Donnino and the baptistery of Parma, not copies of them.

**Losing the Great Hall** is not the end at once: there are 90 seconds to raise another.

### Ten levels

Seven fair levels and three that are not, and say so in the menu. At every level the rival pays the same prices and obeys the same population limit, and its one piece of secret knowledge is where your village stands. Up to Relentless it also gathers and trains exactly as you do: levels change how quickly it decides and builds, how many people and soldiers it aims for, how big its warbands are. Measured by scripts, no fair rival was harder than Relentless, so above it **people work and train faster than yours**.

Wins of four scripted players, from one who gives few and late orders to one who never gets distracted (two sides, small land, December 2026 and January 2027):

| Level | Advantage | beginner | casual | expert (Fierce) | tireless (Relentless) |
|---|---|---|---|---|---|
| 1 Sleepy | | 12 of 12 | | | |
| 2 Gentle | | 7 of 18, never lost | 12 of 12 | | |
| 3 Calm | | 0 of 12 | 12 of 12 | | |
| 4 Fair | | 0 of 12 | 6 of 12 | | |
| 5 Bold | | | 5 of 12 | 12 of 12 | |
| 6 Fierce | | | 2 of 12 | 9 of 12 | |
| 7 Relentless | | | | 1 of 12 | 6 of 12 |
| 8 Merciless | +15% | | | | 6 of 18, in 17 minutes |
| 9 Tyrant | +30% | | | | 1 of 18, in 15 |
| 10 Legendary | +60% | | | | 0 of 18, in 13 |

**In the campaign** every mission starts at the level it was written for, as before. Choosing another changes the rival, when it first attacks and how many soldiers it starts with; easier levels also give more time. Aims never change. Below its own level a mission gives two stars at most. By scripts all sixteen missions are won as written, by the beginner on Sleepy, and on Legendary (the hardest, Reed Ford, by one scripted player in four).

### Cheats

Off by default. Switch them on in the settings and the pause menu (`C` on a keyboard) offers: 1000 of everything, next Age, win the match; and switches for instant building, instant training, units and buildings that cannot be hurt, power always ready, whole map in sight. They help only you. The first one marks the match for good, in its saves too: no stars, feats or records. A separate setting opens every mission.

### Characters that do what they are doing

Every action is a skeletal clip authored in `blender/ck/clips.py`: a wind-up, a blow and a recovery. The simulation reads the moment of the blow from the same file (`src/core/clipTimes.json`), so the axe, the sound, the chips and the wood arrive together. Villagers fell trees, swing picks, pick berries, sow and reap, carry logs, sacks and stone in sight, hammer and repair; soldiers march, stand guard, strike, block, recoil and fall; archers draw and loose; horses walk, trot and gallop; rams are pushed and swung. Steps follow the ground covered, so feet do not slide. Buildings rise piece by piece, smoke, burn and collapse; trees fall; deposits shrink.

## Controls

**Touch:** tap to select or give an order, drag to move the view, pinch to zoom, double tap for all soldiers of a kind, hold and drag to draw a selection box. The buttons beside the map call idle villagers, the whole army, the build menu and the hall. Tap a numbered chip to recall a group, hold it to store one. Settings has a left-handed layout, picture quality, sound and music volume, vibration and language.

**Keyboard:** `WASD`/arrows and wheel move and zoom, `Space` pause, `Q` idle villager, `E` army, `F` attack-move, `X` stop, `H` hall, `Esc` cancel, `C` cheats when they are on, `1`–`9` groups (`Shift` or `Ctrl`/`Cmd` stores, `Alt` adds).

The game saves itself while you play, when you pause and when the app goes to the background. Saves from 0.1 and 0.2 open.

## Run it

```bash
npm install
npm run dev        # http://localhost:5180
npm run build      # writes site/, which is what the portfolio publishes
npm run preview    # http://localhost:4443
```

### Mobile / PWA over LAN HTTPS

Service workers, install prompts and orientation lock require a secure context. For quick phone tests use the self-signed dev certificate:

```bash
npm run dev:https
# open https://<YOUR-LAN-IP>:5180 on the phone, accept the certificate warning
```

For an installable, offline-capable production build:

```bash
npm run build
npm run preview:https
# open https://<YOUR-LAN-IP>:4443 and accept the self-signed certificate
```

The self-signed certificate is enough for layout/input checks, but Chromium will refuse to register the service worker from it. For real PWA install/offline testing use a **trusted** certificate via mkcert (see [`certs/README.md`](certs/README.md)):

```bash
mkcert -install
mkcert -key-file certs/dev-key.pem -cert-file certs/dev-cert.pem \
  localhost 127.0.0.1 ::1 <YOUR-LAN-IP>
npm run build
npm run preview:https
```

Install the mkcert root CA on the phone as described in [`certs/README.md`](certs/README.md), then open the HTTPS URL.

Android Chrome offers **Install app**; iOS Safari uses **Share → Add to Home Screen**. For a zero-configuration trusted HTTPS path, use a tunnel instead:

```bash
# terminal 1
npm run build
npm run preview          # local HTTP on 4443, trusted by desktop Chrome

# terminal 2
cloudflared tunnel --url http://localhost:4443
# open the printed https://*.trycloudflare.com URL on the phone
```

`ngrok http 4443` works equally well. The game itself never depends on a server after the service worker has precached the build.

## Checks

```bash
npm test           # rules, AI, maps, paths, campaign, saves, languages
npm run matches    # a scripted player plays every mission and 36 skirmishes (minutes)
                   # SIZE=128 PLAYERS=4 TEMPERS=guardian,warlike,warlike: larger lands, more sides
                   # BOT=beginner|casual|<level>: who plays; LEVEL=<level>: the rival, in missions too
npm run budget     # limits below, offline start and console errors, on the built game
```

`npm run budget` needs Playwright for the running checks; set `PLAYWRIGHT` to its folder if it is not in `tools/quality`, and `CHROMIUM` to use an installed browser.

| Limit | Value |
|---|---|
| First download, compressed | 3 MB |
| Models and animations | 1.75 MB |
| Models of the other peoples, one people, fetched when chosen | 0.12 MB |
| Draw calls, 200-unit battle, shadows included | 110 |
| Triangles, same battle | 350,000 |
| Texture memory | 32 MB |
| Script time per frame, same battle | 6 ms |

Script time is measured on a desktop computer. The limits leave room for phones but are not a measurement on one; the picture quality lowers itself when frames take too long.

## How it is made

```
src/core/      numbers, texts (EN/IT), maps, difficulty, feats, clip times
src/sim/       World: the whole match at a fixed 20 steps per second, no drawing
src/worker/    A* and flow fields in a Web Worker
src/ai/        the rival, on the same orders the player has
src/campaign/  the two campaigns: missions, objectives, progress
src/engine/    loop, commands, saving, quality
src/render/    scene, terrain, instanced crowd, fog, effects
src/ui/        HUD, menus, gestures, minimap
src/audio/     synthesised sounds and adaptive music
blender/       models, rigs, clips and icons (see blender/README.md)
dev/           model viewer, stage and the scripted player
```

- **Crowds:** bone matrices of every clip are baked into a texture. Each kind of character is drawn with instancing; the GPU picks and blends the frames, and people far away or in large crowds use simpler meshes.
- **Materials:** twelve shared materials, sculpted and baked in Blender, give every surface normals, occlusion, roughness and tone. 512 pixels per tile on high, 256 on medium, none on low: at the distance of the game a tile covers about a hundred pixels, so 2K or 4K for each object would cost memory without being seen.
- **Light:** sun with soft shadows, highlights by roughness, light from sky and ground, and reflections of a small high-range panorama painted again for each weather. High quality adds ambient occlusion in screen space and bloom; it needs about 113 MB of textures and targets on a 1600 x 900 screen. Phones start on medium, about 16 MB.
- **Safe starts:** without the textures the plain colours remain. If a model pack cannot be read the game starts with plain shapes. If the phone takes the 3D context away, the clock stops and the scene is rebuilt when it returns.
- Add `?debug` to the address to reach the running game as `window.crownKeep`.

## Limits

One player against up to three rivals; no online play, no alliances. The balance comes from scripted matches, not from many people playing.
