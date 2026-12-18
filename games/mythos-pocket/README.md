# Mythos Pocket — The Keeper’s Cabinet

<!-- versioning:start -->
**Versione:** `0.3.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-18

## Stato del progetto

PWA mobile-first 3D costruita con TypeScript, Three.js, Blender headless e WebAudio. Il gioco vive in un gabinetto caldo e vissuto: scrivania in noce, lampada in ottone, candele, tè, camino, finestra con la pioggia e una civetta custode animata. 68 figure mitiche su 4 Pantheon (*Olimpo, Asgard, Duat, Giada Celeste*), 18 luoghi, buste con sigillo di ceralacca, carte olografiche con diorami 3D stencil-portal, e duelli simultanei in 6 turni su 3 Luoghi Mitici con Globo Surge (`1→2→4→8`).

## Versione corrente

`0.3.0` — Lost Folios: 68 figure mitiche su 4 Pantheon (8 nuove carte con codice EN/IT), accessibilità potenziata (target 44px, contrasto elevato, focus visibile) e smoke test e2e del sito compilato.

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Cosa c’è nel gabinetto

- **Ambiente Blender**: `study.glb` (scrivania, libreria, camino, finestra, tappeto, lampada, tè, album, lente, sigilli), `table.glb` (tavolo rotondo, plinti, supporto Surge, diario), `props.glb`, `shrines.glb`, `relics.glb`, `packs.glb`.
- **Civetta Custode animata**: `keeper_owl.glb` con rig e clip `idle`, `blink`, `headTilt`, `hoot`, `hop`, `sleep`.
- **18 diorami dei luoghi**: `locations.glb`, uno per ogni Luogo Mitico, montati sul tavolo da duello.
- **68 figure mitiche** con codice completo: dominio, simbolo, mito in due frasi, abilità allineate al motore, testo EN/IT. Include l'espansione **Lost Folios** (8 nuove carte: Demetra, Dioniso, Idun, Freyr, Ptah, Neith, Meng Po, Shennong).
- **Custode e rivali**: tutorial in tre pagine, battute contestuali, presentazioni e reazioni dei tre rivali.
- **Cronaca**: il diario del duello turno per turno, localizzato, con carte rivelate, Surge, ritirate ed esito.
- **Interfaccia cozy**: noce, ottone, pergamena, velluto, giada e luce di candela; tipografia serif per i testi e sans per i controlli.
- **Accessibilità**: comandi HTML reali, `prefers-reduced-motion`, quick-rip, skip, testi leggibili e fallback procedurali se un GLB non è disponibile.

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
['mythos-pocket', 'Mythos Pocket: The Keeper’s Cabinet', "A cozy 3D cabinet of myths: open wax-sealed packs, inspect holographic dioramas of 60 mythic figures, and duel across 3 locations in 3-minute rounds. Blender environment, animated owl keeper, EN/IT, offline PWA.", 'games/mythos-pocket/site/index.html', '🦉', 'strategy', ['Cards', '3D', 'Three.js', 'Blender', 'PWA', 'Offline', 'iPhone'], true],
```
