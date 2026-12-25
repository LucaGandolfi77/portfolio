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
- `matches.mjs 300 lv`: squadre pari 2,59 gol, 1X2 45/27/28 con il fattore campo, 0-0 7%; +6 di forza in casa 67% vittorie, −6 17%.
- Piano contro piano (160 partite a coppia, pari forze): media punti 1,27-1,43; nessun piano vince sempre.
- `seasons.mjs 5 3` (1.680 partite per riga): 2,6 gol, 25% pareggi, 5-6% scarti oltre 3; primi 31 punti, ultimi 8.
  Borgorivo affidato al vice e con scelte a caso: 15 ultimi posti su 15 (misurato prima del ritocco al vice qui sotto).
- `thumb.mjs 160`, vittorie/pari/sconfitte. Vice ritoccato (visione 0,5 → 0,3) perché in attacco segnava quanto chi gioca:

| Livello | tutto al vice | pollice maldestro | medio | preciso |
|---|---|---|---|---|
| Passeggiata | 30/35/35 | 31/36/34 | 55/34/11 | 55/29/16 |
| Domenica | 22/32/46 | 14/35/51 | 44/27/29 | 46/36/18 |
| Derby | 19/22/59 | 14/30/56 | 36/21/43 | 31/34/35 |
| Campanile | 15/29/56 | 9/29/61 | 24/28/48 | 23/26/51 |

- Partite in tempo reale con gesti simulati: 4 min 12 s (Chromium, casa) e 4 min 24 s (WebKit, trasferta); 13-14 azioni, 4-14 s l'una.
- Fluidità su questo Mac, 390x844 a densità 3: 60 fps, p99 16,8 ms anche con CPU rallentata 6 volte (la GPU resta quella del Mac).
  WebKit a densità 2, durante la registrazione video: mediana 17 ms, p95 24 ms.
- Peso: prima pagina 0,31 MB, con il campo 2,9 MB, tutto offline 3,3 MB (non compressi).
- Piede a terra: scivola di circa l'8% della velocità di corsa (30% al passo lento).
- Contrasto dei testi sul vetro: minimo 5,3:1 con nero o bianco puro dietro.
- `season-e2e.mjs`: stagioni intere dall'interfaccia. Chromium it online, Chromium en offline (2), WebKit it online, WebKit en offline (server spento). Quasi tutte le partite affidate al vice, 3-5 aperte in campo.

## Non verificato
iPhone vero, suono ascoltato da una persona, difficoltà con giocatori veri, simulatore iOS (Xcode non installato).

## Tagliato
Stipendi e contratti, trattative tra squadre, staff, stadio da costruire, multigiocatore, commento parlato.
I dettagli delle regole (fuorigioco sì; VAR, supplementari, vantaggio no) sono semplificati.

## Controlli su main prima di iniziare
Tutti verdi tranne validate-versions: 2 errori già presenti in `ago-e-fieno`, non toccati.
