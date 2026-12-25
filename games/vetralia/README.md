# Vetralia — Automi a Carica

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-22

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Arena 3 contro 3 vista dall'alto in una città di vetrai inventata. Gli eroi sono automi a molla: **ogni colpo consuma carica e per ricaricarti devi fermarti**. Si gioca contro bot, anche offline.

## Il Carillon

Raccogli gli ingranaggi e montali sul tuo carillon: con 8 la melodia è completa e vinci. Ogni ingranaggio aggiunge una nota. Puoi rubarli dal carillon avversario restando nel suo cerchio. Dopo 3 minuti vince chi ne ha di più; in parità decide il prossimo.

## Automi

| Automa | Ruolo | Colpo | Mossa piena |
|---|---|---|---|
| Ottavia | Difensore | Ventaglio di bulloni | Scudo a lamelle frontale |
| Soffiotto | Lanciatore | Ampolla ad arco che lascia una pozza | Pioggia di vetro |
| Silfo | Esploratore | Doppio dardo | Si smonta e riappare 6 m più avanti |
| Ghisa | Curatrice | Getto di vapore che cura i compagni e scotta i nemici | Ricarica la molla di tutta la squadra e la cura |
| Cardano | Tiratore | Colpo lungo che rimbalza una volta | Specchio rotante che rimanda i colpi |
| Pinna | Disturbatrice | Bolle che rallentano | Marea: chi c'è dentro non può girare la chiave |

Ogni squadra schiera un automa per linea: davanti (Ottavia o Ghisa), in mezzo (Soffiotto o Pinna), a distanza (Silfo o Cardano).

## Comandi

| Azione | Telefono | Computer |
|---|---|---|
| Muoviti | trascina a sinistra | WASD / frecce |
| Mira e spara | trascina a destra; tocco breve = bersaglio più vicino | mouse + clic (J = bersaglio più vicino) |
| Gira la chiave | tieni premuto Chiave | Spazio |
| Mossa piena | tasto Mossa | E / clic destro |
| Pausa | tasto in alto a destra | Esc / P |

Nelle Opzioni: comandi per mancini, meno movimento, vibrazione, suoni, musica, lingua.

## Struttura

- `js/sim.js` regole della partita, senza DOM né grafica; `js/ai.js` bot; `js/map.js` mappa e percorsi; `js/config.js` numeri di bilanciamento.
- `js/render.js` scena Three.js; `js/input.js`, `js/audio.js`, `js/i18n.js`, `js/store.js`, `js/main.js`.
- `blender/build_models.py` rigenera i modelli: `blender -b --factory-startup -P games/vetralia/blender/build_models.py`.
- `test/` regole, IA, bilanciamento e PWA: `node scripts/run-tests.mjs games/vetralia`.
- `?seed=123` rende ripetibile una partita.

Personaggi, mondo, modelli, melodie e testi sono originali.
