# Avanzamento: Campanile (titolo provvisorio, ex Serie A Simulator)

Branch `claude/italian-football-game-8acb6d`, da origin/main d59fe6c5. Nessun push senza OK.
File pesanti in `/Volumes/PortableSSD/portfolio-italian-football-tmp` (before/, blend/, render/, video/).

## Fatto (0.2.0)
Partita, tutorial, partita veloce, carriera completa, due lingue, vetro, suoni generati, offline, test.

## Scelta del gioco (prototipi 2D sullo stesso motore, 660 azioni ciascuno)
| Direzione | Gol per azione | Giudizio |
|---|---|---|
| A momenti con il dito, buono / scarso / a caso | 19% / 11% / 1,7% | le decisioni contano: scelta |
| B solo tattica dal vivo (piano perso / pari / vinto) | 11,7 / 12,7 / 14,7% | si guarda soltanto; tenuta come livello strategico |
| C schema disegnato prima dell'azione | 8,8% | si subisce, non si reagisce |

## Numeri misurati (25-12-2026)
- `matches.mjs 300 lv`: squadre pari 2,49 gol, 1X2 44/26/30 con il fattore campo, 0-0 6%; +6 di forza in casa 68% vittorie, −6 17%, +12 90%.
- Tipi di azione: quello del piano scelto è il 39-40% del totale, le punizioni il 5-6%.
  Corretto qui un errore: dopo la prima punizione una squadra poteva ricevere solo punizioni (peso mancante, NaN). C'è un test.
- Piano contro piano (130 partite a coppia, pari forze): medie da 1,29 a 1,54 punti; ogni piano ne batte due e perde contro due.
- `seasons.mjs`: 2,6 gol, 23-26% pareggi, 4-6% scarti oltre 3; primi 30-31 punti, ultimi 8-10.
  Peso delle scelte fuori dal campo, Borgorivo, partite tutte al vice, stessi semi:
  prima stagione (30 carriere) 20,9 punti con scelte sensate, 17,2 senza scelte; in 10 carriere da 4 stagioni 12 promozioni contro 2.
  Scelte a caso, formazione compresa: sempre ultimi (1,6 punti). Cimadoro, la più forte, con scelte sensate: 11 titoli su 18 stagioni.
- `thumb.mjs 260`, vittorie/pari/sconfitte e gol segnati a partita:

| Livello | tutto al vice | pollice maldestro | medio | preciso |
|---|---|---|---|---|
| Passeggiata | 33/29/38, 0,88 | 37/34/29, 0,90 | 57/30/13, 1,27 | 62/28/10, 1,27 |
| Domenica | 20/32/48, 0,77 | 22/32/47, 0,70 | 35/40/25, 0,93 | 48/35/17, 1,08 |
| Derby | 20/29/52, 0,81 | 12/25/63, 0,62 | 28/30/43, 0,93 | 33/34/32, 0,92 |
| Campanile | 20/27/53, 0,84 | 12/23/65, 0,57 | 20/28/53, 0,78 | 21/27/52, 0,81 |

  Il vice ha visione 0,3 (0,5 all'inizio; le squadre del computer 0,66 nelle altre partite): il gioco lo dice accanto al pulsante.
  La bravura pesa più in difesa che in attacco: tra medio e preciso i gol segnati cambiano poco (si equivalgono ovunque tranne a Domenica).
  A Campanile giocare rende quanto affidarsi al vice: resta il livello da ritarare con persone vere.
  `attack.mjs` prova attaccanti diversi sulle stesse azioni: maldestro 12%, medio 15%, preciso 18% di gol.
- Partite in tempo reale con gesti simulati: 4 min 12 s, 4 min 59 s (Chromium, casa) e 4 min 24 s (WebKit, trasferta); 13-14 azioni, da 2 a 32 s l'una.
- Rigori di coppa giocati nel gioco vero (WebKit): serie finita 5-6 e registrata in carriera.
- Fluidità su questo Mac, 390x844 a densità 3: 60 fps, p99 16,8 ms anche con CPU rallentata 6 volte (la GPU resta quella del Mac; misurati i primi 16 s di partita).
  WebKit a densità 2, durante la registrazione video: mediana 17 ms, p95 24 ms.
- Peso: prima pagina 0,31 MB, con il campo 2,9 MB, tutto offline 3,3 MB (non compressi).
- Piede a terra: scivola di circa l'8% della velocità di corsa (30% al passo lento).
- Contrasto dei testi sul vetro: minimo 5,3:1 con nero o bianco puro dietro.
- `season-e2e.mjs`: stagioni intere dall'interfaccia. Sul codice finale: Chromium it e WebKit en, offline con il server spento. Prima: Chromium it e WebKit it online, Chromium en offline (2 stagioni). Quasi tutte le partite affidate al vice, 3-5 aperte in campo.

## Non verificato
iPhone vero, suono ascoltato da una persona, difficoltà con giocatori veri, simulatore iOS (Xcode non installato).

## Tagliato
Stipendi e contratti, trattative tra squadre, staff, stadio da costruire, multigiocatore, commento parlato.
I dettagli delle regole (fuorigioco sì; VAR, supplementari, vantaggio no) sono semplificati.

## Controlli su main prima di iniziare
Tutti verdi tranne validate-versions: 2 errori già presenti in `ago-e-fieno`, non toccati.
