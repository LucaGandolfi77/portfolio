# Brawl Arena

<!-- versioning:start -->
**Versione:** `0.2.1`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Remake 3D in alpha: arene, sei brawler, abilità e power-up possono cambiare tra le versioni 0.x. La 0.2.1 rende i brawler più piccoli e chibi in partita e rallenta i proiettili del 15%.

## Versione corrente

`0.2.1`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Arena 3v3 originale, ispirata al genere dei brawler competitivi ma con personaggi, nomi e asset originali. Sei brawler con attacco, super, gadget e star power distinti, power-up in arena e modelli low-poly generati con Blender.

## Modalità

- **Gem Grab 3v3** — la miniera centrale produce gemme. Tieni 10 gemme per 15 secondi per vincere; alla morte le gemme cadono.
- **Showdown** — sei brawler, casse, power cube, zona velenosa che si restringe. Vince l'ultimo.
- **Training** — campo libero con bersagli per provare attacchi, super e gadget.

Tutte le modalità sono giocate contro bot con ruoli, ritirata e uso delle abilità. Non c'è multiplayer online.

## I sei brawler

| Brawler | Ruolo | Kit |
| --- | --- | --- |
| Rocco | Tank | Doppietta a cinque pallini, carica che sfonda, cura con scudo, velocità a vita piena |
| Vex | Assassin | Raffica a tre colpi, scatto d'ombra, invisibilità, danni extra ai bersagli deboli |
| Lumen | Support | Raggio che cura gli alleati e colpisce i nemici, zona di cura, scudo, ricarica super per gli alleati |
| Mara | Controller | Bomba ad arco che rallenta, onda, trascinamento, rallentamenti più lunghi |
| Pip | Artillery | Granata che rimbalza, bombardamento, tripla granata, zona infuocata |
| Nyx | Marksman | Colpo perforante, railgun attraverso i muri, colpo che ignora i muri, più danni a distanza |

## Power-up

- **Gadget**: due cariche per partita, pulsante dedicato.
- **Star Power**: passiva unica per brawler.
- **Power-up di arena**: cura, scudo, velocità e danno.
- **Power Cube**: solo Showdown, aumentano vita e danno e cadono alla morte.

## Comandi

| Azione | Telefono | Desktop |
| --- | --- | --- |
| Muoviti | stick sinistro | WASD / frecce |
| Mira e spara | stick destro, tap per auto-aim | mouse + click sinistro |
| Super | pulsante ★ | E / tasto destro |
| Gadget | pulsante ⚙ | Q |
| Pausa | pulsante II | Esc / P |

## Grafica Blender

Tutti i modelli sono generati da script riproducibili:

```bash
cd games/brawl-stars/blender
blender -b -P make_brawlers.py
blender -b -P make_arena.py
blender -b -P make_props.py
blender -b -P render_portraits.py
```

- `models/brawlers.glb` — scheletro condiviso a 18 ossa, sei corpi, otto clip (`idle`, `run`, `attack`, `super`, `hit`, `defeat`, `spawn`, `victory`).
- `models/arena.glb` — pavimento, miniera, spawn pad, rocce e stendardi.
- `models/props.glb` — muri, cespugli, casse, gemme, cubi e pickup.
- `icons/brawler-*.png` — ritratti 512 px renderizzati con EEVEE e sfondo trasparente.

I materiali `Skin` e `Team` usano vertex color; il gioco tinge `Team` con il colore della squadra e applica `MeshToonMaterial` con ombreggiatura a gradini.

## Architettura

- **Simulazione pura** (`js/game.js`, `js/arena.js`, `js/roster.js`): nessun DOM e nessun Three.js. Testabile con Node.
- **Rendering** (`js/world.js`): Three.js vendorizzato in `games/_vendor`, camera ortografica, cloni scheletrici, proiettili, FX e barre vita.
- **Input** (`js/input.js`): doppio stick touch, WASD + mouse, auto-aim.
- **UI** (`js/ui.js`, `index.html`, `styles.css`): lobby, selezione brawler, HUD, pausa e risultato. Italiano e inglese.
- **Audio** (`js/audio.js`): sintesi WebAudio, nessun asset audio.

## Qualità e offline

- PWA installabile e offline: il service worker mette in cache moduli, GLB e ritratti.
- Test unitari: `node --test games/brawl-stars/test/*.test.mjs`.
- Test GLB: verifica scheletro, corpi, clip, materiali e budget di triangoli.
- Test PWA: presenza di tutti gli asset in cache, versione sincronizzata, manifest valido.

## Sviluppo

```bash
node scripts/run-tests.mjs games/brawl-stars
node scripts/audit-pages.mjs
node scripts/build-site.mjs --skip-builds
```

Il gioco non richiede build: è servito direttamente da GitHub Pages.
