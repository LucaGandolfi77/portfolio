# Lemma (Wikipedia Game)

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-25

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Tre giochi sulle voci di Wikipedia, più una sfida del giorno. In italiano e in
inglese, per telefono e computer, anche senza rete. Il titolo è provvisorio:
le alternative sono in [docs/PROGETTO.md](docs/PROGETTO.md).

Gioco indipendente: usa contenuti di Wikipedia ma non è affiliato a Wikimedia
Foundation né approvato da essa.

## Com'è fatto

| File | Compito |
|---|---|
| `js/app.js` | schermate, partita, risultati, raccolta, impostazioni |
| `js/modes/` | un file per modalità; ogni turno restituisce punti e voci viste |
| `js/core/` | regole pure: domande, punti, percorsi, sfida del giorno, titolo nascosto, timer |
| `js/glass.js` | sfondo e vetro in WebGL; `js/spring.js` le molle dei movimenti |
| `js/live.js` | testi dal vivo: solo voci dell'atlante, a gruppi, con copia di 7 giorni |
| `data/atlas.js`, `data/hubs.js` | voci del gioco e snodi per Percorso |
| `data/clues.js` | indizi e curiosità, scritti per il gioco |
| `data/measured.js` | generato: letture mensili, link, elementi Wikidata |

## Contenuti e licenze

- Indizi e curiosità sono scritti per il gioco a partire da fatti; i numeri e i
  nomi sono stati confrontati con le voci (`tools/check-facts.mjs`).
- Il testo preso dal vivo è di Wikipedia, licenza CC BY-SA 4.0: è accorciato,
  il titolo è nascosto negli indizi, e la voce e i suoi autori sono sempre
  collegati. Nessuna immagine viene da Wikipedia.
- Letture e link sono dati pubblici di Wikimedia, misurati una volta con
  `tools/measure.mjs`; il gioco non li richiede mai.
- Oggetti di vetro: modellati in Blender per questo gioco
  (`tools/blender_objects.py`).

## Dati del giocatore

Tutto resta nel browser, nella chiave `wikipedia-game:v2` di localStorage. I
primati della 0.1.0 (`wiki_game_records_v1`) vengono letti e mai modificati.

## Prove

```bash
node --test games/wikipedia/tests/*.test.mjs
npm --prefix tools/quality test -- lemma.spec.mjs
```
