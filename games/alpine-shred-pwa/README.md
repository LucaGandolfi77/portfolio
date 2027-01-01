# ALPINE SHRED — Alpenglow Edition

<!-- versioning:start -->
**Versione:** `2.0.0`<br>
**Stato:** Stable<br>
**Ultimo aggiornamento:** 2026-12-19

## Stato del progetto

Release stabile **Vetta 2.0.0**: discesa libera 3D su neve con skyline alpino all'ora d'oro, **Discesa del Giorno** con seed e tema giornaliero, **Carta della Montagna** in SVG, linee curate per zona, interfaccia completa **IT/EN**, tutorial interattivo, audio procedurale a strati, **card risultato condivisibili in PNG** (1080×1350), pausa automatica in background, 40 test unitari e 7 test e2e. PWA offline installabile con screenshot nel manifest e scorciatoie offline.

## Versione corrente

`2.0.0` — Alpenglow Edition · Vetta

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Discesa libera 3D su neve — snowboard o sci twin-tip — tra snowpark, rail, salti, cancelli slalom e pendii aperti. Carving, spin, flip, grab, boost e combo fino a ×12, con tre modalità: **Slopestyle** (2.500 m, medaglie), **Endless** (Freeride Peak) e **Daily** (Discesa del Giorno, 1.500 m con percorso e tema del giorno).

Stack: **TypeScript strict**, **Three.js r170**, **Vite**, **Vite PWA** (Workbox) e modelli/texture PBR generati con **Blender**. Nessun motore fisico esterno.

## Vetta 2.0.0 — rifinitura e release stabile

- **Card risultato condivisibili (PNG 1080×1350)**: dal risultato di Slopestyle o Daily il pulsante **SHARE** disegna su canvas un poster Alpenglow (sole, montagne, rider, punteggio, combo, velocità, distanza, medaglia/streak e kit sbloccati) e lo condivide col foglio nativo (`navigator.share`) oppure lo scarica come PNG (`alpine-shred-slopestyle-<score>.png` / `alpine-shred-daily-<data>.png`). Localizzato IT/EN.
- **Pausa automatica**: se la scheda va in background durante la run, il gioco mette in pausa da solo (niente wipeout o record regalati).
- **Accessibilità**: menu e risultati portano il focus sull'azione primaria, i gruppi segmentati e i kit espongono `aria-pressed`/`role="group"`, i kit bloccati sono `disabled`, il pulsante di condivisione ha `aria-label` e stato annunciato via `aria-live`.
- **PWA**: manifest con due screenshot reali 1280×720 (`screenshots/daily-descent.png`, `screenshots/mountain-map.png`), `navigateFallback: 'index.html'` nel service worker così anche le scorciatoie `?mode=...` funzionano offline, cache versionata `alpine-shred-pwa-2.0.0`.
- **Test**: 40 test unitari (nuovi `shareCard.test.ts` su nomi file, titoli e testi condivisi IT/EN) e 7 test e2e (nuovo test su export PNG 1080×1350, focus pausa/risultati, manifest, screenshot e service worker).

## Fase 2 — Daily, Mappa e IT/EN (1.2.0)

- **Discesa del Giorno (Daily)**: ogni giorno un percorso di 1.500 m con seed deterministico (feature, ostacoli e decorazioni rimescolati ogni giorno), tema luci a rotazione (Tramonto Alpenglow → Mezzogiorno → Parco Notturno) bloccato per la run, record giornaliero, serie di giorni consecutivi (🔥 streak), medaglie Slopestyle intatte. Si registra solo al traguardo; le run abbandonate non contano.
- **Carta della Montagna**: mappa SVG della pista generata dallo stesso terreno deterministico del gioco — zone, linee curate, kicker, rail, porte slalom, boschi interni, partenza, arrivo e posizione del rider quando si apre dalla pausa. Accessibile da menu e pausa/risultati, con focus trap, Esc e ritorno del focus.
- **Linee curate**: ogni chunk è una sequenza firmata dalla zona. Lo Snow Park accoppia sempre kicker/tabletop/quarterpipe a un rail allineato alla traiettoria di atterraggio; Slalom Curves ha tripli cancelli; Pine Glades un corridoio nel bosco; Cliff Drops apre sempre con un salto. L'HUD mostra il nome della linea corrente.
- **Interfaccia IT/EN**: tutti i testi dell'interfaccia, tutorial, risultati, mappa, HUD e messaggi di gioco sono tradotti; lingua rilevata dal browser al primo avvio, interruttore **EN | IT** nel menu con preferenza salvata.
- **PWA e accessibilità**: scorciatoie manifest per Slopestyle / Daily / Endless (`?mode=...`), regione live per screen reader su pausa e risultati, dialoghi con `role="dialog"`/`aria-modal`, rispetto di `prefers-reduced-motion` anche per camera shake e rollio, focus visibile su tutti i controlli, layout compatto 844×390 per menu, tutorial e mappa.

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

Modelli e texture sono generati da script Python per Blender (5.3), senza file `.blend` né asset scaricati:

```bash
npm run assets:blender                 # tutto (diversi minuti: cottura con Cycles su CPU)
npm run assets:blender -- pine rider   # solo alcuni gruppi
```

Gruppi: `tiles`, `mountains`, `pine`, `boulder`, `trim`, `park`, `rider`. Blender viene cercato in `$BLENDER`, nel `PATH` e nelle cartelle di installazione abituali; `ALPINE_THREADS` limita i core usati.

- **High-poly → low-poly**: le forme nascono come superfici dense (campi di distanza, erosione per le montagne) e vengono cotte su mesh leggere in mappe separate: albedo senza ombre dipinte, normal, e AO/roughness/metallic.
- **Collisioni**: le superfici di kicker, tabletop, quarterpipe e rail seguono le stesse formule di `MountainTerrain`; il gioco le adagia poi sul pendio.
- **Materiali**: i GLB (Draco) non contengono immagini. Il gioco assegna i materiali in base al nome (`TRIM`, `LAMP`, `PINE`, `ROCK`, `RIDER`, `GEAR`), così le texture WebP sono condivise.
- **Ripiego**: se un GLB o una texture manca, `AssetManager` crea equivalenti low-poly in Three.js.

## Livelli grafici

| | Low | Medium | High |
| --- | --- | --- | --- |
| Risoluzione massima (DPR) | 1 | 1,25 | 1,75 |
| Texture (1 = piena; neve, rider e colore del park un livello più su) | 1/4 | 1/2 | 1 |
| Luce ambiente dal cielo (IBL) | – | sì | sì |
| Ombre in tempo reale | – | 1024 | 2048 |
| Antialiasing | del canvas | MSAA 2× | MSAA 4× |
| Bloom | – | sì | sì |
| Occlusione ambientale (SSAO) | – | – | sì |

Se i fotogrammi rallentano, Medium e High riducono da soli risoluzione, occlusione e frequenza delle ombre. Sotto circa 9 FPS sostenuti, o da subito se manca la GPU, il gioco disegna come Low. Il livello scelto dal giocatore resta salvato.

## Sviluppo

```bash
npm install
npm run dev          # server locale
npm run build        # typecheck + build PWA in dist/
npm run preview      # anteprima build
npm test             # 40 unit test (storage, daily, i18n, share card, trick engine, terreno/fisica)
```

Per i test end-to-end del portfolio:

```bash
cd tools/quality
npx playwright test e2e/alpine-shred.spec.mjs
```

La build pubblicata da `scripts/build-site.mjs` finisce in `_site/games/alpine-shred-pwa/`; gli e2e usano `games/alpine-shred-pwa/dist/`.
