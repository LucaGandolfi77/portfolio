# Gruccia — Il tuo guardaroba, su di te

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-30

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Fotografi i tuoi vestiti, l'app li ritaglia e li fa indossare a un avatar scelto
da te. Tutto avviene sul dispositivo: nessun invio, nessun account, nessuna
statistica.

## Cosa fa

- **Importa** molte foto insieme, una cartella intera (computer, e iPhone recenti)
  o uno scatto. Una foto alla volta, con pausa e ripresa anche dopo la chiusura.
  Doppioni, file rovinati e HEIC non leggibili vengono spiegati, non ignorati.
- **Ritaglia** in automatico. Se il risultato è incerto lo dice e chiede un tocco;
  ci sono anche pennello, gomma e proposte alternative.
- **Riordina**: propone categoria, colori e stagione, sempre modificabili.
- **Veste** sei figure (cinque persone e un manichino), con pelle, capelli, barba e
  proporzioni regolabili. I capi seguono spalle, braccia e gambe, con ordine degli
  strati, giacche aperte, maglie dentro o fuori, ombre di contatto. Ogni capo si
  sposta, ridimensiona e corregge nei punti di aggancio, e lo ricorda.
- **Look**: salvataggio, idee con colori che stanno bene insieme, filtri per stagione
  e occasione, settimana, capi non messi da un po', immagine da condividere.
- **Copia di sicurezza** in un unico file ZIP, da ripristinare altrove.
- Italiano e inglese, tema chiaro e scuro, tastiera e lettore di schermo, offline.

## Che cosa non può fare

È un'anteprima di abbinamento. Da una foto piatta non si ricavano la taglia, la
vestibilità o la caduta reale del tessuto. Le collane sottili vanno quasi sempre
rifinite a mano. Il browser può cancellare i dati dell'app: conviene una copia ogni
tanto.

## Come funziona

- `js/cut/`: MobileSAM (Apache-2.0) con ONNX Runtime Web (MIT), in un worker. Modelli
  e runtime sono quelli già presenti in `../peel/`, circa 34 MB al primo uso, e non
  vengono duplicati. `auto.js` interroga il modello da più punti, confronta le
  risposte con lo sfondo e sceglie; `refine.js` rifinisce il bordo.
- `js/dress/`: legge spalle, ascelle, orlo e polsi dal contorno del capo e lo deforma
  sulle misure dell'avatar con un piccolo rasterizzatore, senza WebGL.
- `js/data/`: IndexedDB, coda, abbinamenti, ZIP di backup.
- `blender/`: script che generano avatar, capelli, capi di esempio e foto di prova.
  Tutto è originale. I risultati di prova vanno in `work/`, fuori da git.

## Prove

```bash
node --test projects/guardaroba/tests/*.test.mjs
```

Le prove nel browser sono in `tools/quality/e2e/guardaroba.spec.mjs`. Per WebKit:

```bash
cd tools/quality && node_modules/.bin/playwright test -c ../../projects/guardaroba/tests/webkit.config.mjs
```

`tests/bench-cut.mjs` misura il ritaglio sulle foto sintetiche generate in `work/`.
