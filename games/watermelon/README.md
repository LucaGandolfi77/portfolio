# Watermelon Merge

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-03

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Come giocare

Tocca il cesto o trascina e rilascia per lanciare il frutto. Da tastiera usa le frecce e Spazio oppure i tasti da 1 a 5 per lanciare in cinque posizioni. Con P o Esc metti in pausa. Dal menu di pausa puoi anche cambiare lingua.

Unisci due frutti uguali per ottenere il successivo. Ogni fusione entro 1,6 secondi dalla precedente aumenta il moltiplicatore fino a ×5. Hai 2,5 secondi per liberare spazio quando la frutta supera la linea.

- In Classica crea l’anguria e scegli se continuare. Due angurie liberano spazio nel cesto.
- In 30 lanci cerca il punteggio più alto prima di esaurire i frutti.
- In Giornaliera hai 50 lanci e la sequenza dipende dalla data locale.

I record per modalità e le preferenze audio restano sul dispositivo.

## Sviluppo

Avvia un server HTTP dalla radice del portfolio e apri `/games/watermelon/`. Esegui `node games/watermelon/test/logic-test.mjs` per verificare la simulazione.

Il carattere Lilita One è distribuito con [licenza SIL OFL](FONT-LICENSE.txt).
