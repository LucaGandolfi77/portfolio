# Mythos Pocket — The Keeper’s Cabinet

<!-- versioning:start -->
**Versione:** `0.6.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-18

## Stato del progetto

PWA mobile-first 3D costruita con TypeScript, Three.js, Blender headless e WebAudio. Il gioco vive in un gabinetto caldo e vissuto: scrivania in noce, lampada in ottone, candele, tè, camino, finestra con la pioggia e una civetta custode animata. 92 figure mitiche su 4 Pantheon (*Olimpo, Asgard, Duat, Giada Celeste*), 18 luoghi, 24 prove del Sentiero del Pantheon, missioni giornaliere, buste con sigillo di ceralacca, modelli Blender bas-rilievo per ogni carta divisi in quattro GLB per Pantheon caricati su richiesta (comuni in bronzo opaco, argento/oro/mitiche progressivamente più lucide e metalliche) con finitura olografica e diorami 3D stencil-portal per le mitiche, feedback di battaglia con numeri fluttuanti e glossario, e duelli simultanei in 6 turni su 3 Luoghi Mitici con Globo Surge (`1→2→4→8`).

## Versione corrente

`0.6.0` — Reliquary Trials: Sentiero del Pantheon esteso a 24 prove con l'Atto II costruito sulle espansioni (Estia, Era, Sól, Frigg, Khepri, Hathor, Jingwei, Susanoo), 3 missioni giornaliere deterministiche con ricompense automatiche in Polvere Stellare, feedback di battaglia con delta di Forza, chip degli inneschi, annuncio `aria-live` e impulso dei diorami 3D, glossario delle parole chiave nell'inspector, carte bas-rilievo divise in `cards_olympus/asgard/duat/jade.glb` caricate solo quando servono e registro abilità tipizzato con 51 ID; 71 test e smoke test e2e aggiornati.

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Cosa c’è nel gabinetto

- **Ambiente Blender**: `study.glb` (scrivania, libreria, camino, finestra, tappeto, lampada, tè, album, lente, sigilli), `table.glb` (tavolo rotondo, plinti, supporto Surge, diario), `props.glb`, `shrines.glb`, `relics.glb`, `packs.glb`, `cards_<pantheon>.glb`.
- **Civetta Custode animata**: `keeper_owl.glb` con rig e clip `idle`, `blink`, `headTilt`, `hoot`, `hop`, `sleep`.
- **18 diorami dei luoghi**: `locations.glb`, uno per ogni Luogo Mitico, montati sul tavolo da duello.
- **Carte bas-rilievo Blender**: quattro GLB per Pantheon (`cards_olympus.glb`, `cards_asgard.glb`, `cards_duat.glb`, `cards_jade.glb`, ~930 KB ciascuno, 23 modelli per file = 92 totali; root `card_<id>`): lastra arrotondata con bordo rialzato, medaglione, emblema scolpito, raggi variabili, targhetta, pip di costo/forza, gemme di rarità e sigillo del Pantheon. I materiali seguono la rarità: `card_bronze` opaco (roughness 0.94, metallic 0), `card_silver` (0.56/0.35), `card_gold` (0.34/0.55), `card_mythic` (0.18/0.68). Le carte mitiche hanno una finestra-portale aperta con santuario e reliquia rotante; il renderer carica solo il GLB del Pantheon della carta mostrata e aggiorna in place il fallback procedurale quando il modello arriva, aggiungendo il velo olografico alle rarità superiori e ai flair.
- **92 figure mitiche** con codice completo: dominio, simbolo, mito in due frasi, abilità allineate al motore, testo EN/IT. Include l'espansione **Lost Folios** (8 carte: Demetra, Dioniso, Idun, Freyr, Ptah, Neith, Meng Po, Shennong), **Moonlit Archive** (12 carte: Ebe, Persefone, Nike, Njord, Bragi, Hel, Khonsu, Nephthys, Amun, Mazu, Houyi, Nüwa) e **Amber Reliquary** (12 carte: Estia, Eros, Era, Sól, Eir, Frigg, Khepri, Wepwawet, Hathor, Jingwei, Bai Suzhen, Susanoo).
- **Sentiero del Pantheon (Atto I & II)**: 24 prove mitiche (16 della campagna base + 8 dell'Atto II con boss delle espansioni), mazzi da 12 carte uniche costruite con le nuove uscite; prima vittoria +1 busta, ripetizione +35 Polvere Stellare.
- **Missioni giornaliere**: tre missioni deterministiche al giorno (2 vittorie, 4+ carte di un Pantheon scelto, prova speciale a rotazione tra Surge, Draft e Campagna) con progresso persistente, reset giornaliero e ricompense in Polvere Stellare riscosse automaticamente una sola volta.
- **Feedback di battaglia e glossario**: snapshot/diff di Forza per corsia e per carta, chip degli inneschi (Rivela, Continuo, Fine Turno, Quando si Sposta, Se Sacrificato), delta fluttuanti, annuncio `aria-live` accessibile, impulso di diorama/lampada in `board-3d.ts` e glossario delle parole chiave EN/IT nell'inspector.
- **Abilità tipizzate**: `ABILITY_TRIGGERS` in `src/core/abilities.ts` definisce l'unione `AbilityId` (51 ID) e registri data-driven per Rivela, Continua, Fine Turno, Movimento, Sacrificio e aure; `CardDef.abilityId` è tipizzato e i test verificano che ogni carta abbia trigger coerente e implementazione.
- **Custode e rivali**: tutorial in tre pagine, battute contestuali, presentazioni e reazioni dei tre rivali.
- **Cronaca**: il diario del duello turno per turno, localizzato, con carte rivelate, Surge, ritirate ed esito.
- **Interfaccia cozy**: noce, ottone, pergamena, velluto, giada e luce di candela; tipografia serif per i testi e sans per i controlli.
- **Accessibilità**: comandi HTML reali, `prefers-reduced-motion`, quick-rip, skip, testi leggibili, annuncio dei turni per screen reader e fallback procedurali se un GLB non è disponibile.

## Asset e pipeline

I modelli sono generati da Blender 5.3 con materiali PBR e colori per vertice, senza texture esterne. Ogni asset ha un budget verificato:

| Asset | Contenuto | Budget |
| --- | --- | ---: |
| `study.glb` | Il gabinetto del Custode | 1600 KB |
| `keeper_owl.glb` | Civetta riggata con 6 clip | 320 KB |
| `packs.glb` | 5 edizioni di buste + strisce | 640 KB |
| `relics.glb` | 12 reliquie emblematiche | 480 KB |
| `shrines.glb` | 4 santuari dei Pantheon | 1000 KB |
| `table.glb` | Tavolo da duello e plinti | 600 KB |
| `locations.glb` | 18 diorami | 1900 KB |
| `props.glb` | Vassoio, leggio, candela, tè, libri | 480 KB |
| `cards_olympus/asgard/duat/jade.glb` | 4 GLB per Pantheon, 23 carte bas-rilievo ciascuno (92 totali) | 1200 KB ciascuno |

```bash
npm run assets        # Blender headless + validazione root/clip/budget
npm run assets:check  # sola validazione
```

The built PWA output is located in `site/`.

## Development

```bash
npm install
npm run icons
npm run assets
npm run typecheck
npm test
npm run build
```

## Catalog Registration Snippet

For `assets/js/catalog-data.js` (`games` array):

```js
['mythos-pocket', 'Mythos Pocket: The Keeper’s Cabinet', "A cozy 3D cabinet of myths: open wax-sealed packs, inspect lazily-loaded bas-relief Blender cards and portal dioramas of 92 mythic figures, walk 24 Mythic Trials, complete daily missions and duel across 3 locations in 3-minute rounds. Blender environment, animated owl keeper, EN/IT, offline PWA.", 'games/mythos-pocket/site/index.html', '🦉', 'strategy', ['Cards', '3D', 'Three.js', 'Blender', 'PWA', 'Offline', 'iPhone'], true],
```
