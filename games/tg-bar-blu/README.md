# TG Bar Blu

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-18

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Stampa [NON SCANSIONARE](./qr.svg) con il bordo bianco. Il QR apre
https://lucagandolfi77.github.io/portfolio/games/tg-bar-blu/ dopo la pubblicazione.

Usate un solo telefono. A ogni turno scegliete un titolo e passate il telefono.
Chiudete le votazioni per vedere i conteggi e scaricare il PNG. Sui telefoni compatibili «Condividi il PNG» apre il menu di condivisione. Per ricominciare,
confermate «Azzera serata». Il browser conserva solo fase e conteggi locali.

Per cambiare le battute modifica `config.js` tra una serata e l’altra.
Mantieni tre voci in `titoli` e tre battute nello stesso ordine in `commenti` e azzera prima di cambiarne l’ordine.

Per il test mobile con Playwright e Chromium installati, esegui dalla radice
`npm run build`, poi `npm run serve` e, in un altro terminale,
`node games/tg-bar-blu/tests/smoke.cjs`.
