# MAISON // ZERO

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-06

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Gioco gestionale originale su una casa di moda, **in inglese**, in 3D con Three.js. È una PWA che funziona offline e si gioca su telefono e su computer.

Fondi MAISON ZERO nel 2027 e affronti un calendario di sfilate: Fall/Winter, Spring/Summer, Resort in tre località, Haute Couture su invito e capsule con marchi partner. Per ogni stagione:

1. **Atelier**: da 4 a 8 look su un manichino 3D. Scegli capo, tessuto (15, con materiali PBR), colore (18), vestibilità e dettagli. Il misuratore di coerenza giudica palette, silhouette e stagione.
2. **Showrunner**: location (5 più 3 per il Resort), luci, nebbia o pioggia, colonna sonora procedurale. Poi la prima fila: 6 posti, VIP con rivalità e alleanze.
3. **Sfilata**: la passerella in 3D con quattro camere (pit, front row, drone, dettaglio), regia automatica, giro finale e inchino. A volte c'è un imprevisto da risolvere prima.
4. **Recensione**: il critico di *KERF* scrive la recensione, poi arrivano gli indicatori (prestigio, hype, ordini, cassa) e la classifica contro 8 maison rivali originali. Il lookbook si esporta in PNG o si condivide.

Ci sono 7 segreti nascosti. Le maison, le persone e la rivista sono inventate.

## Comandi

| Dove | Cosa |
| --- | --- |
| Manichino | Trascina per ruotare, pizzica o rotella per lo zoom |
| Sfilata | AUTO / PIT / FRONT ROW POV / DRONE / DETAIL, ×2 accelera |
| Ovunque | MENU in alto a destra: impostazioni, audio, qualità, nuova partita |

## Struttura

- `src/logic/`: regole del gioco, senza rendering. Generatore casuale con seme, dati, calendario, coerenza, prima fila, imprevisti, critico, punteggio, salvataggi versionati (`maison-zero.save`, v2, con migrazioni).
- `src/render/`: scena Three.js (`vendor/three.js`, r186). Manichini e capi procedurali, location, atmosfera, sfilata, qualità automatica (low/medium/high in base agli fps; sui telefoni al massimo medium).
- `src/ui/`, `src/audio/`: schermate e musica procedurale con Web Audio.
- `test/`: test unitari della logica e del contratto degli asset (`npm test` dalla radice).

## Modelli Blender (`.glb` drop-in)

Ogni modello elencato in `assets/manifest.json` sostituisce la versione procedurale; se un file manca o non si carica, il gioco usa quella procedurale. Si può anche trascinare un `.glb` sulla finestra per provarlo al volo. Il contratto completo è in [docs/PLAN-MAISON-ZERO.md](../../docs/PLAN-MAISON-ZERO.md):

- Il manichino deve avere i nodi `anchor_head`, `anchor_torso`, `anchor_outerwear`, `anchor_legs`, `anchor_footwear` e `pivot_leg_L/R`, `pivot_arm_L/R`.
- I capi sono modellati rispetto all'origine della loro ancora. Le parti `sleeve_*`, `leg_*`, `shoe_*` con `_L`/`_R` seguono braccia e gambe.
- I materiali `fabric`, `fabric2`, `trim`, `hardware` e `skin` sono sostituiti dalle scelte del giocatore. Gli altri restano come sono.
- Limiti: manichino ≤ 8000 triangoli / 250 kB, capo ≤ 5000 / 200 kB, texture ≤ 300 kB.

Rigenerare manichino, quattro capi e tre normal map con Blender in modalità headless:

```bash
node games/maison-zero/scripts/build-models.mjs
```

Dopo aver cambiato file dell'app, aggiorna l'elenco della cache offline:

```bash
node games/maison-zero/scripts/precache.mjs
```
