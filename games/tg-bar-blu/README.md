# TG Bar Blu

<!-- versioning:start -->
**Versione:** `0.5.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-19

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.5.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Stampa [NON SCANSIONARE](./qr.svg) con il bordo bianco. Il QR apre
https://lucagandolfi77.github.io/portfolio/games/tg-bar-blu/ dopo la pubblicazione.

Usate un solo telefono. Votate a turno e passate il telefono. Prima del primo voto
potete scegliere **Modalità serata** per giocare cinque edizioni con titoli distinti.
Tutti i primi, anche a pari merito, accedono alla finalissima con i voti azzerati.
Salvate il PNG prima di proseguire. Per ricominciare confermate «Azzera serata».

Dopo la prima apertura online attendete «Disponibile offline». Il browser salva
solo lo stato del gioco, i titoli estratti tramite ID, i conteggi e la data di chiusura.
Per personalizzare le notizie modificate `news` in `config.js` tra una serata e l’altra.
Mantenete almeno 30 righe con ID distinti e stabili, rubrica, titolo e battuta.

Dalla radice eseguite `node --test games/tg-bar-blu/tests/game.test.mjs`.
Per il collaudo con Playwright e Chromium eseguite `npm run build`, poi
`npm run serve` e in un altro terminale `node games/tg-bar-blu/tests/smoke.cjs`.
Per ripetere il collaudo con WebKit installato, anteponete `TG_BROWSER=webkit` al comando di test.
