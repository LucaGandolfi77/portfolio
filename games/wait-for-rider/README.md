# 🛵 Wait for Rider Simulator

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

> *"Your order is arriving in 2 minutes."* It has been 2 minutes for a while.

A first-person 3D thriller-comedy PWA for mobile. You order food. A rider called Gennaro (4.9 ★) is on his way.
You wait — at home or downstairs — while things get strange, and you make choices that are scary, silly, or both.

**Phase 1 prototype** — playable end-to-end: 2 locations, 16 events, 9 endings, FameZero tracking phone, offline PWA.

## Play / develop
```bash
npm install
npm run dev        # http://localhost:5173 (also on your LAN, to test on a phone)
npm run build      # outputs dist/
```
Deploy: copy `dist/` to `portfolio/games/wait-for-rider/` (the build uses relative paths, so any subfolder works).

## How it works
| Path | What |
|---|---|
| `src/world.js` | 3D scenes (Three.js). Interactive objects are tagged with `userData.hotspot` |
| `src/game.js` | State (hunger / fear / dignity / battery), event scheduler, endings |
| `src/events.json` | **All story content.** Add an event here — no engine code needed |
| `src/endings.json` | Endings and their receipts |
| `src/phone.js` | In-game FameZero app: map, ETA, chat |
| `src/audio.js` | Procedural sound (no audio files) |
| `src/tween.js` | Hand-rolled tweening; all animation is JS-driven |
| `public/sw.js` | Offline-first service worker (bump `VERSION` on release) |

### Writing an event
```json
{
  "id": "my_event", "loc": "home", "min": 10, "need": ["some_flag"],
  "text": "Something happens.", "sfx": "buzz",
  "choices": [
    { "label": "Do X", "fx": { "fear": 8, "dignity": -3 }, "flags": ["did_x"], "result": "Consequence text.", "next": "other_event" }
  ]
}
```
Fields: `loc` (`home`/`street`/`any`), `min` (game minutes), `need` (flags), `minFear`, `internal` (only fired by `next`), choice `fx` (hunger/fear/dignity/battery), `goto`, `map` (`approach`/`circle`/`inside`/`red`), `chat`, `peep`, `ending`.

## Roadmap
- [x] Phase 1 — playable prototype (procedural low-poly geometry)
- [ ] Phase 3 — Blender models (GLB, baked lighting) read via custom properties (`interact: "fridge"`)
- [ ] More events/endings, timed choices, the "what changed?" trick, the rider chat that replies
