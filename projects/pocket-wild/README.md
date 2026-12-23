# Pocket Wild

<!-- versioning:start -->
**Versione:** `0.9.0`<br>
**Stato:** Beta<br>
**Ultimo aggiornamento:** 2026-12-23

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.9.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Avventura 3D in terza persona, in italiano e in inglese, pensata per l'iPhone. Il mondo è il quaderno che Lina non ha finito: il Bianco lo sta cancellando. Lavi le creature macchiate con un pennello gigante, le **disegni** ricalcandone il contorno prima che si muovano, e loro ti aiutano: combattono al tuo fianco, si cavalcano, planano, nuotano e mandano avanti la base. Dove le creature stanno bene, torna il colore.

- 20 creature originali con scheletro e animazioni, 6 regioni, 6 guardiani, 24 pagine di Lina, un finale.
- Base viva: taglio, scavo, semina, acqua, raccolto, cucina, fusione, trasporto e guardia; fame, sonno, umore.
- Costruzione a griglia, albero delle idee, Notti Bianche da respingere, tre difficoltà, disegno facilitato, comandi per mancini.
- Funziona senza rete dopo la prima visita. Nessun dato lascia il dispositivo.

## Com'è fatto

| Cartella | Contenuto |
| --- | --- |
| `src/sim/` | Le regole, senza grafica: passo fisso, casualità con seme, si prova in Node |
| `src/render/` | three.js: colore/matita, terreno a blocchi, istanze, animazioni, effetti |
| `src/app/` | Comandi, HUD, pannelli, audio sintetizzato, salvataggi |
| `src/data/` | Creature, oggetti, regioni, missioni, storia: tutto a tabelle |
| `blender/` | Script che generano ogni modello (`blender/build.sh <cartella temporanea>`) |
| `docs/` | [DESIGN.md](./docs/DESIGN.md) e [PROGRESS.md](./docs/PROGRESS.md) |

Non c'è un passo di build: si serve la cartella e si apre `index.html`. Se aggiungi un file, aggiungilo anche ad `ASSETS` in `sw.js` (un test lo controlla).

## Prove

```bash
node --test projects/pocket-wild/tests/sim.test.mjs
```

Le prove nel browser sono in `tools/quality/e2e/pocket-wild.spec.mjs`.

## Salvataggi

La partita sta in `pocketwild3d_save`, con una copia in `pocketwild3d_backup`. Il salvataggio del vecchio gioco 2D (`pocketwild_save`) non si può convertire: non viene toccato, si può scaricare dal titolo e vale un piccolo regalo all'inizio.

## Licenze

`vendor/three.js` è three.js r186 (MIT). Modelli, testi, suoni e musica sono originali.
