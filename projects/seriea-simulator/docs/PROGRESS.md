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
- `matches.mjs 300 lv`: squadre pari 2,55 gol, 1X2 46/26/28 con il fattore campo, 0-0 5%; +6 di forza in casa 66% vittorie, −6 19%.
- Piano contro piano (130 partite a coppia, pari forze): medie da 1,28 a 1,55 punti; ogni piano ne batte due e perde contro due.
- `seasons.mjs`: 2,6 gol, circa 25% pareggi, 4-6% scarti oltre 3; primi 30-31 punti, ultimi 8-9.
  Peso delle scelte fuori dal campo, partite tutte al vice, stessi semi, 10 carriere da 4 stagioni:
  scelte sensate 12 promozioni su 40 stagioni, nessuna scelta 2. Nella sola prima stagione (30 carriere) la differenza è piccola: 19,5 punti contro 18,2.
  Scelte a caso (formazione compresa): sempre ultimi (misurato prima degli ultimi ritocchi).
- `thumb.mjs 260`, vittorie/pari/sconfitte e gol segnati a partita:

| Livello | tutto al vice | pollice maldestro | medio | preciso |
|---|---|---|---|---|
| Passeggiata | 30/30/39, 0,87 | 37/32/31, 0,86 | 57/29/14, 1,27 | 65/25/10, 1,38 |
| Domenica | 23/27/50, 0,78 | 22/29/48, 0,73 | 39/27/35, 1,00 | 47/32/21, 1,07 |
| Derby | 17/22/61, 0,73 | 17/23/60, 0,67 | 33/24/43, 0,98 | 37/28/35, 0,93 |
| Campanile | 15/26/58, 0,72 | 13/21/66, 0,56 | 17/27/56, 0,69 | 24/25/51, 0,78 |

  Il vice ha visione 0,3 (0,5 all'inizio; le squadre del computer 0,66 nelle altre partite): il gioco lo dice accanto al pulsante.
  La bravura pesa più in difesa che in attacco: tra medio e preciso i gol segnati cambiano poco (nel Derby si equivalgono).
  `attack.mjs` prova attaccanti diversi sulle stesse azioni: maldestro 12%, medio 16%, preciso 18% di gol.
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
