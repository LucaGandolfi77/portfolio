# Watermelon Fall

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Archived<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Comandi

Trascina sul vetro per mirare e rilascia per lanciare. Puoi anche toccare direttamente il campo o usare le frecce e Spazio. La fila di ritratti in basso apre la guida. Il menu di pausa permette di ricominciare.

Le prime due bolle mostrano la stessa foto. Ogni coppia uguale vale 20 punti e produce il personaggio successivo. L’ultima coppia scompare. La partita termina se la pila supera la linea per due secondi.

## Verifica

Dalla radice del portfolio esegui `node --test games/watermelon-fall/test/physics.test.mjs`. Il simulatore usa un campo fisso e passi di 1/120 s. Il ridimensionamento del canvas non modifica le posizioni fisiche.

I sette JPEG originali sono in `assets/images/games/`. L’interfaccia disegna bordi e riflessi su canvas e conserva il record sul dispositivo.
