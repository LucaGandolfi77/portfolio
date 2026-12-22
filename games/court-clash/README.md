# Dunk Deck (titolo provvisorio)

> Cartella: `games/court-clash/` (resta così finché non scegli il titolo definitivo; il nome mostrato è in `js/i18n.js` → `TITLE`).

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

Basket tattico a carte, **originale**, giocabile su telefono in verticale con un pollice. Le partite durano 2 minuti: non muovi i giocatori, **li schieri**. Scegli chi entra, dove e quando, e poi giocano da soli.

- **Live:** https://lucagandolfi77.github.io/portfolio/games/court-clash/
- PWA installabile, funziona offline. Nessun acquisto, nessuna pubblicità, nessun dato inviato.

## Come si gioca

| | |
|---|---|
| Campo | Verticale: difendi il canestro in basso e attacchi quello in alto. |
| Carica | Va da 0 a 10 e sale di +1 ogni 2,6 s. Negli ultimi 30 s ("Finale caldo") sale al doppio della velocità. |
| Mazzo | 8 carte, 4 in mano, con l'anteprima della prossima. La carta giocata torna in fondo al mazzo. |
| Giocatori | Entrano nella tua metà campo e restano per un turno (12-20 s, anello bianco). Al massimo 3 per squadra più il capitano ★. |
| Giocate | Contropiede, Blocco, Pressing (ad area), Time-out, Alzata (solo con la palla). |
| Punti | 2, oppure 3 da lontano. Con 3 canestri di fila si accende la **Fiamma**: il canestro successivo vale +1. |
| Pareggio | Supplementare: vince il primo canestro (al massimo 60 s). |
| Controlli | Tocca la carta e poi il campo, oppure trascina la carta sul campo. Da tastiera: 1-4 per scegliere, clic per giocare, Esc per annullare o mettere in pausa. |

**Ruoli:**

| Ruolo | Cosa fa |
|---|---|
| Regista | passa e dà +3% ai tiri dei compagni |
| Cecchino | tira da tre |
| Pivot | rimbalzi, stoppate, tiri vicino |
| Mastino | ruba palla |
| Fulmine | velocità |
| Jolly | un po' di tutto |

## Progressione

- **Coppe e campi**:

  | Campo | Coppe | Livello massimo delle carte |
  |---|---:|---:|
  | Cortile | 0 | 3 |
  | Palestra | 300 | 4 |
  | Molo | 700 | 5 |
  | Tetto | 1200 | 6 |
  | Hangar | 1800 | 7 |
  | Arena Aurora | 2600 | 9 |

  Le coppe per partita dipendono dalla difficoltà:

  | Difficoltà | Vittoria | Sconfitta |
  |---|---:|---:|
  | Facile | +20 | -12 |
  | Normale | +30 | -18 |
  | Difficile | +38 | -18 |

  Non si scende mai sotto il campo già raggiunto.
- **Percorso coppe**: premi fissi e visibili (monete, carte precise, scelte al draft).
- **Draft**: scegli 1 tra 3 giocatori mostrati. Non ci sono scatole casuali.
- **Potenziamenti**:
  - servono esperienza della carta (si ottiene schierandola) e monete (`40 × livello^1,7`);
  - ogni livello dà +6% alle abilità.
- **Stagioni** (mese di calendario):
  - 4 obiettivi visibili;
  - a fine stagione le coppe oltre 1200 si dimezzano verso 1200 e ricevi un premio per il campo migliore.
- **Avversari**: 9 allenatori con stili diversi (muro, corsa, tiro da tre, pivot, gemelle veloci, equilibrato, pressing, tattiche, finale).
- **Difficoltà** (misurata con 100 partite simulate, giocatore "sensato" contro bot):

  | Difficoltà | Vittorie del giocatore |
  |---|---:|
  | Facile | circa 70% |
  | Normale | circa 55% |
  | Difficile | circa 40% |

## Pronostici (monete di gioco)

- **Le monete**:
  - si guadagnano **solo giocando**;
  - non si comprano;
  - non si convertono in nulla;
  - non danno premi reali.
- **Partita tua**:
  - probabilità stimata (modello di livello + tuoi risultati recenti) e quota con margine dichiarato del 5%;
  - pareggio = rimborso.
- **Lega Ombra**:
  - 8 squadre inventate giocano col motore vero;
  - le probabilità vengono da 60 simulazioni per coppia (`tools/gen-league-odds.mjs`);
  - la giornata si gioca dopo 2 tue partite: non c'è un orologio da inseguire;
  - ogni partita della Lega si può rivedere.
- **Tetto**: il 20% del saldo, al massimo 200 (per la Lega, in totale per giornata).
- **Rimbalzo**: con meno di 50 monete, ogni partita ti riporta ad almeno 60.
- **Interruttore** nelle Impostazioni: con i pronostici spenti la progressione resta identica (verificato in `docs/ECONOMIA.md`).
- **Cosa non c'è**: conti alla rovescia, offerte, effetti "quasi vinto" e cash-out.

## Architettura

```
js/core/rng.js         RNG mulberry32 con seme, hash, chiavi giorno/mese
js/data/               carte, bot, campi, percorso, quote Lega (generate)
js/sim/match.js        simulazione pura a passo fisso 20 Hz (nessun DOM, nessun Math.random)
js/sim/bot.js          controller dei bot (stile + difficoltà), con seme
js/sim/headless.js     partite intere senza grafica: quote, Lega, test
js/meta/               salvataggio v4 + migrazione, economia, progressione, Lega Ombra
js/render/court.js     renderer canvas (prospettiva, figure, effetti)
js/render/portrait.js  ritratti delle carte disegnati a runtime
js/ui/match-view.js    ciclo a passo fisso, input, HUD, tutorial
js/main.js             schermate, modali, collegamenti
tools/                 generatore quote Lega, simulazione economica
```

## Comandi

```bash
node --test games/court-clash/test/*.test.mjs        # test (dalla radice del repo)
node games/court-clash/tools/gen-league-odds.mjs      # rigenera le quote dopo modifiche al motore
node games/court-clash/tools/economy-sim.mjs --write  # rigenera docs/ECONOMIA.md
```

## Online (passo futuro facoltativo)

L'hosting statico non può ospitare partite tra persone. Per giocare online servirebbero:
- un server autoritativo che esegua `sim/match.js`, già deterministico (lockstep o server che invia lo stato);
- account e matchmaking per coppe;
- anti-cheat e salvataggi sul server;
- moderazione e una nuova informativa privacy;
- un rating per età aggiornato.

Stima: un piccolo server Node/WebSocket più un database, con costi mensili e manutenzione. Non è incluso.

## Documenti

[Design](./docs/DESIGN.md) · [Economia](./docs/ECONOMIA.md) · [Distribuzione](./docs/DISTRIBUZIONE.md)
