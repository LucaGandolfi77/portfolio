# Ultimo Miglio

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Storia completa (6 capitoli, 16 missioni) con epilogo e città libera. Provato in Chromium con emulazione di telefono; non ancora su dispositivi reali.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Il gioco

Nina Ferraro porta cene in bicicletta a Ponteviva e vuole diventare pilota. Bici, scooter, auto,
furgone, aereo: si guida, si scende a piedi, si fanno consegne, gare e fughe dai vigili, si
raccolgono i 30 aeroplanini con le pagine del libretto del nonno. Italiano e inglese, salvataggio
nel browser, installabile e giocabile offline.

È un gioco originale: del genere "città aperta alla guida" prende solo l'idea. Storia, personaggi,
luoghi, modelli, testi e musica sono stati creati per questo progetto.
Piano e trama: [docs/PLAN-ULTIMO-MIGLIO.md](../../docs/PLAN-ULTIMO-MIGLIO.md).

## Comandi

| | Telefono | Tastiera |
|---|---|---|
| Sterzo / cammino | leva a sinistra | frecce o WASD |
| Gas e freno | pedali a destra | ↑ / ↓ |
| Scendi e sali | 🚶 | E o Invio |
| Mappa e pausa | ❚❚ o minimappa | M, Esc, P |
| Volo | leva su/giù + pedali | ↑↓ quota, ←→ virata, W gas, S freno |

## Struttura

- `src/sim/` — simulazione pura (città, mezzi, volo, vigili, missioni) e pilota automatico dei test.
- `src/render/`, `src/ui/` — three.js, comandi, mappa.
- `blender/` — tutta la grafica: modelli, ritratti, copertina, icone.
- `models/`, `img/`, `icons/` — risultati generati, da non modificare a mano.

```bash
node games/ultimo-miglio/scripts/build-assets.mjs
```

```bash
node --test games/ultimo-miglio/test/*.test.mjs
```

`vendor/three.js` è three.js r186 (licenza MIT).
