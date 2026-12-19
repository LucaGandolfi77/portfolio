# ALPINE SHRED — Alpenglow Edition

<!-- versioning:start -->
**Versione:** `1.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-19

## Stato del progetto

Alpenglow Edition: discesa libera 3D su neve con skyline alpino all'ora d'oro, tutorial interattivo, audio procedurale a strati, salvataggi per modalità e 19 test unitari. PWA offline installabile, pronta per il catalogo del portfolio.

## Versione corrente

`1.1.0` — Alpenglow Edition

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Discesa libera 3D su neve — snowboard o sci twin-tip — tra snowpark, rail, salti, cancelli slalom e pendii aperti. Carving, spin, flip, grab, boost e combo fino a ×12, con due modalità: **Slopestyle** (2.500 m, medaglie) e **Endless** (Freeride Peak).

Stack: **TypeScript strict**, **Three.js r170**, **Vite**, **Vite PWA** (Workbox) e modelli/texture PBR generati con **Blender**. Nessun motore fisico esterno.

## Alpenglow Edition (1.1.0)

- **Scenario**: cupola di cielo con gradiente e sole/luna, stelle, aurora, tre strati di montagne low-poly, neve che cade e tre preset di luce — *Noon*, *Sunset* (alpenglow) e *Night Park*.
- **Pista leggibile**: linee colorate sui bordi pista (arancio di giorno, ambra al tramonto, ciano di notte), bandierine arancio su kicker e rail, neve con pendii aperti che lasciano respirare lo skyline, roccia solo sulle pareti più ripide.
- **UI e onboarding**: rebrand caldo in stile poster alpino, menu compatto che tiene sempre visibile **DROP IN** anche su schermi 844×390, tutorial in tre passi al primo avvio e riaperto da **HOW TO PLAY**, legenda di grab e boost.
- **Audio**: colonna sonora procedurale a strati (pad, arpeggio di campanelle, basso) che si apre con velocità e boost, oltre agli effetti di carving, vento, grind, atterraggio e combo.
- **Affidabilità**: pausa/uscita registrano solo run valide (medaglie solo a slopestyle concluso, record endless al momento della pausa), reset progressi con conferma, salvataggi validati e render sospeso in pausa.
- **PWA**: icone PNG 192/512/maskable, manifest `standalone`, cache versionata con `cacheId` legato alla versione.

## Controlli

| Azione | Mobile (dual-thumb) | Desktop |
| --- | --- | --- |
| Carva / inclina | Joystick sinistro ← → | `A`/`D` o ← → |
| Tuck / Brake | Joystick su / giù | `W`/`S` o ↑ ↓ |
| Salto (carica e rilascia) | Tieni e rilascia **OLLIE** | Tieni e rilascia `Spazio` |
| Spin / Flip in aria | Joystick sx / su-giù | ← → / ↑ ↓ |
| Grab | Tieni **INDY**, **METHOD**, **TAIL** (con sterzo: Mute e Japan) | `J`, `K`, `L` |
| Boost | **BOOST** con adrenalina ≥ 30% | `Shift` |
| Pausa | Pulsante pausa | `P` / `Esc` |

## Asset Blender

I modelli `public/models/*.glb` (rider animato con 11 pose, kicker, tabletop, rail, funbox, arco finish, pino, masso, gate) e l'atlante PBR `public/textures/alpine_atlas_*.png` sono generati da `blender/generate_alpine_assets.py`. Se un GLB manca, `AssetManager` crea automaticamente equivalenti low-poly in Three.js.

```bash
blender --background --python blender/generate_alpine_assets.py
```

## Sviluppo

```bash
npm install
npm run dev          # server locale
npm run build        # typecheck + build PWA in dist/
npm run preview      # anteprima build
npm test             # 19 unit test (storage, trick engine, terreno/fisica)
```

Per i test end-to-end del portfolio:

```bash
cd tools/quality
npx playwright test e2e/alpine-shred.spec.mjs
```

La build pubblicata da `scripts/build-site.mjs` finisce in `_site/games/alpine-shred-pwa/`; gli e2e usano `games/alpine-shred-pwa/dist/`.
