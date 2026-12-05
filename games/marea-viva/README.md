# Marea Viva

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-05

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Slot originale di **simulazione**, per telefono: solo crediti finti. Nessun denaro vero, acquisto, pubblicità o premio.

## Gioco

Griglia 6×6, vincite a grappolo. La creatura più grande di ogni grappolo sopravvive e cresce (×2, ×3);
le perle vicine alzano il moltiplicatore; tre perle in un giro aprono l'"Alta marea" (giri gratis con
moltiplicatore che si accumula). Regole complete e tabella dei pagamenti sono nel gioco (tasto **?**);
i numeri stanno in `js/engine.mjs`, unica fonte per gioco, regole, simulazione e test.

## RTP

Circa **95,8%** su 20 milioni di giri simulati (4 serie da 5 milioni, semi 1–4: 95,6–96,0%).
Grappoli nel 30,4% dei giri, Alta marea in media ogni 143 giri, tetto 5000× la puntata.

```bash
node games/marea-viva/sim/rtp.mjs 5000000 1
```

Dopo ogni modifica alle regole: rimisurare e aggiornare `js/rtp.mjs`, `sw.js` (versione) e questo file.

## Comandi

```bash
node scripts/run-tests.mjs games/marea-viva
```

```bash
blender -b --factory-startup --python games/marea-viva/blender/render_assets.py -- all
```

Il comando Blender va lanciato dalla radice del repository e riscrive `assets/` e `icons/`.

## Originalità

Nome, tema, creature, grafica, suoni (sintetizzati al volo), testi, tabella dei pagamenti e codice sono
scritti per questo progetto. Il genere (griglia con vincite a cascata) è comune a molte video slot;
nessuna risorsa di terzi è stata scaricata o riprodotta.
