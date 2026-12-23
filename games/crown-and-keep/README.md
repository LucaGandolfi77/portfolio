# Crown & Keep

<!-- versioning:start -->
**Versione:** `0.3.1`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-23

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.3.1`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

**A complete medieval real-time strategy game that lives in a phone browser.** Gather, build, hold the Great Hall and win back a broken crown, in single matches or in an eight-mission campaign. Installable, offline, English and Italian.

![A battle at the edge of the village](public/icons/screenshot-wide.jpg)

- **Platform:** PWA for iPhone and other phones, tablets and desktop. Made for both landscape and portrait: turn it whenever you like.
- **Stack:** TypeScript (strict), Vite, three.js, `vite-plugin-pwa`, Blender 5.3 for every model and animation.
- **Everything is original:** models, clips, icons, sounds and music are made by the code in this folder.

## The game

| | |
|---|---|
| **People** | Villager, Militia, Spearman, Archer, Scout, Battering Ram |
| **Buildings** | Great Hall, House, Lumber Camp, Mining Camp, Mill, Farm, Barracks, Archery Range, Stable, Siege Workshop, Market, Watchtower, Palisade, Gate |
| **Ages** | Hamlet, Banner, Keep, with 14 things to research |
| **Lands** | Border Valley, Open Meadows, River and Fords, Highlands, Lakeland, Deep Forest |
| **Campaign** | A lesson and eight missions with a story, up to three stars each, and an ending |
| **Skirmish** | Land, rival, starting wealth; 14 feats; charts at the end of each match |

**Who beats whom:** spears stop horses, horses run down archers, archers thin out infantry, militia break spears and buildings, the ram breaks walls and halls but nothing else.

**Losing the Great Hall** is not the end at once: there are 90 seconds to raise another.

**The rival plays fair.** At every level it pays the same prices, gathers at the same speed and obeys the same population limit. Levels change how quickly it decides, how many people and soldiers it aims for and how big its warbands are. Its one advantage is that it knows where your village stands from the start.

### Characters that do what they are doing

Every action is a skeletal clip authored in `blender/ck/clips.py`: a wind-up, a blow and a recovery. The simulation reads the moment of the blow from the same file (`src/core/clipTimes.json`), so the axe, the sound, the chips and the wood arrive together. Villagers fell trees, swing picks, pick berries, sow and reap, carry logs, sacks and stone in sight, hammer and repair; soldiers march, stand guard, strike, block, recoil and fall; archers draw and loose; horses walk, trot and gallop; rams are pushed and swung. Steps follow the ground covered, so feet do not slide. Buildings rise piece by piece, smoke, burn and collapse; trees fall; deposits shrink.

## Controls

**Touch:** tap to select or give an order, drag to move the view, pinch to zoom, double tap for all soldiers of a kind, hold and drag to draw a selection box. The buttons beside the map call idle villagers, the whole army, the build menu and the hall. Tap a numbered chip to recall a group, hold it to store one. Settings has a left-handed layout, picture quality, sound and music volume, vibration and language.

**Keyboard:** `WASD`/arrows and wheel move and zoom, `Space` pause, `Q` idle villager, `E` army, `F` attack-move, `X` stop, `H` hall, `Esc` cancel, `1`–`9` groups (`Shift` or `Ctrl`/`Cmd` stores, `Alt` adds).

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
npm run budget     # limits below, offline start and console errors, on the built game
```

`npm run budget` needs Playwright for the running checks; set `PLAYWRIGHT` to its folder if it is not in `tools/quality`.

| Limit | Value |
|---|---|
| First download, compressed | 3 MB |
| Models and animations | 1.75 MB |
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
src/campaign/  missions, objectives, progress
src/engine/    loop, commands, saving, quality
src/render/    scene, terrain, instanced crowd, fog, effects
src/ui/        HUD, menus, gestures, minimap
src/audio/     synthesised sounds and adaptive music
blender/       models, rigs, clips and icons (see blender/README.md)
dev/           model viewer, stage and the scripted player
```

- **Crowds:** bone matrices of every clip are baked into a texture. Each kind of character is drawn with instancing; the GPU picks and blends the frames, and people far away or in large crowds use simpler meshes.
- **Safe starts:** if a model pack cannot be read the game starts with plain shapes. If the phone takes the 3D context away, the clock stops and the scene is rebuilt when it returns.
- Add `?debug` to the address to reach the running game as `window.crownKeep`.

## Limits

One player against one rival; no online play. The balance comes from scripted matches, not from many people playing.
