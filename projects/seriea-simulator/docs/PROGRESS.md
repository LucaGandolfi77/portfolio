# Avanzamento — Campanile (titolo provvisorio, ex Serie A Simulator)

Branch `claude/italian-football-game-8acb6d` (da origin/main d59fe6c5). Nessun push senza OK.
Temporanei: `/Volumes/PortableSSD/portfolio-italian-football-tmp` (before/, blend/, render/, look/).

## Controllo della 0.1.0
- Unica scelta: due squadre. 90 righe di testo, poi il risultato. Riserve, tattica, cartellini: senza effetto.
- Bug: falli assegnati a chi attacca (7-0) mentre i cartellini vanno a chi difende; `rnd(TXT.var[1])`
  estrae un carattere; xG deciso dopo il gol (0,75 per ogni rete); espulsi che continuano a giocare;
  id duplicati, nessun h1, niente canonical, zoom bloccato, sw con cache che nasconde i file mancanti.
- Da tenere: partita breve, velocità, risultato condivisibile, voti e migliore in campo.

## Direzioni provate (prototipi 2D sullo stesso motore, bot su 660 azioni ciascuno)
| Direzione | Gol per azione | Giudizio |
|---|---|---|
| A momenti con il dito, q 0.9 / 0.3 / a caso | 19% / 11% / 1,7% | le decisioni contano: scelta |
| B solo tattica dal vivo (contro-piano perso / pari / vinto) | 11,7 / 12,7 / 14,7% | si guarda soltanto; tenuta come livello strategico |
| C schema disegnato prima dell'azione | 8,8% | si subisce, non si reagisce |

## Baseline dei controlli su main (prima di toccare)
run-tests 124/124 · check-syntax ok · check-pwa-caches 0 errori · audit-pages 0 errori ·
audit-projects 0 nuovi · catalog ok · **validate-versions: 2 errori già presenti (`ago-e-fieno`)**.
