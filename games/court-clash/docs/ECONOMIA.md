# Simulazione economica

Generato da `node tools/economy-sim.mjs --write`: 100 giocatori simulati per profilo, 400 partite ciascuno a difficoltà Normale (circa 8 partite al giorno).
La simulazione usa le **vere** funzioni del gioco (`applyMatch`, potenziamenti, tetto alle puntate, quote, saldo della Lega). Solo l'esito delle partite è estratto da un modello di probabilità (55% a Normale, +8 punti per livello di vantaggio) invece di giocarle.
Ogni giocatore simulato fa sempre il potenziamento più economico disponibile per il proprio mazzo.

| Profilo | Monete a 50 | a 100 | a 200 | a 400 | 10°–90° perc. a 400 | Minimo visto | Partite sotto 50 (mediana) | Coppe a 400 | Livello mazzo a 100 / 400 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Pronostici spenti | 171 | 273 | 324 | 598 | 231–987 | 0 | 26 | 2738 | 4.4 / 7.1 |
| Prudente (10% del tetto, solo favoriti) | 171 | 294 | 341 | 612 | 155–1039 | 0 | 24 | 2810 | 4.4 / 7.1 |
| Sempre al tetto | 167 | 256 | 345 | 382 | 167–800 | 0 | 13 | 2766 | 4.4 / 7.0 |
| Sempre al tetto sugli sfavoriti | 181 | 229 | 279 | 419 | 186–792 | 0 | 13 | 2702 | 4.3 / 7.0 |

## Come leggerla

- **Nessuna corsa al rialzo**:
  - Le monete servono ai potenziamenti, il cui costo cresce col livello (`40 × livello^1,7`).
  - Il tetto di livello per campo impedisce di accumulare un vantaggio enorme.
  - Puntare ha valore atteso negativo: il margine del 5% è dichiarato.
  - Per questo chi punta molto **non** guadagna più di chi gioca senza puntare.
- **Niente obbligo di "grind"**:
  - Il mazzo sale di livello giocando normalmente.
  - Chi non punta mai ha lo stesso percorso di coppe e di carte: le coppe dipendono solo dalle partite.
- **Ritorno gratuito**:
  - Sotto 50 monete ogni partita porta il saldo ad almeno 60 (il "Rimbalzo").
  - Il saldo minimo non è mai negativo e nessun profilo resta bloccato.
