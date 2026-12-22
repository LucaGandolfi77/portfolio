# Simulazione economica

Generato da `node tools/economy-sim.mjs --write`: 100 giocatori simulati per profilo, 400 partite ciascuno a difficoltà Normale (circa 8 partite al giorno).
La simulazione usa le **vere** funzioni del gioco (`applyMatch`, potenziamenti, tetto alle puntate, quote, saldo della Lega). Solo l'esito delle partite è estratto da un modello di probabilità (55% a Normale, +8 punti per livello di vantaggio) invece di giocarle.
Ogni giocatore simulato fa sempre il potenziamento più economico disponibile per il proprio mazzo.

| Profilo | Monete a 50 | a 100 | a 200 | a 400 | 10°–90° perc. a 400 | Minimo visto | Partite sotto 50 (mediana) | Coppe a 400 | Livello mazzo a 100 / 400 |
|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|
| Pronostici spenti | 171 | 273 | 324 | 630 | 164–1168 | 0 | 25 | 2624 | 4.4 / 7.0 |
| Prudente (10% del tetto, solo favoriti) | 170 | 272 | 388 | 585 | 186–1042 | 0 | 24 | 2672 | 4.4 / 7.0 |
| Sempre al tetto | 173 | 250 | 295 | 467 | 171–999 | 0 | 13 | 2600 | 4.4 / 7.0 |
| Sempre al tetto sugli sfavoriti | 148 | 230 | 286 | 444 | 172–826 | 0 | 13 | 2604 | 4.3 / 7.0 |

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
