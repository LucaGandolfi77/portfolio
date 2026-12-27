# Quota Quattro (ex Forza 4) — progetto

Titolo provvisorio. Alternative: **Filo di Cresta**, **In Cordata**, **Il Gufo di Quota 4000**, **Rifugio Disgelo**.
Una ricerca veloce sul web non ha trovato giochi con i primi tre nomi (non è una verifica di marchio).

## Cosa non andava nella 0.1.0
Provata il 27 dicembre 2026 a 390×844, 844×390 e 1280×800.

| Problema | Prova |
|---|---|
| Nome e aspetto di un prodotto in commercio | "FORZA 4" / "CONNECT FOUR", pedine gialle e rosse su tavola blu |
| La pedina non cade mai: compare e basta | il secondo `refresh()` cancella la classe dell'animazione (0 cadute su 12 mosse) |
| Telefono in orizzontale ingiocabile | la tavola finisce a 567 px su uno schermo alto 390 |
| Telefono in verticale: pagina lunga 1483 px | modalità e difficoltà sono sotto la tavola, fuori vista |
| Vittorie gonfiabili | Annulla dopo la vittoria e rivinci: da 1 a 4 vittorie con una partita |
| Difficoltà modificabile a partita in corso | si passa a "Difficile" una mossa prima di vincere (dal codice) |
| Premi anche con IA contro IA e in due | `depth.record('win')` senza controllo della modalità (dal codice) |
| Invio su un pulsante gioca anche una pedina | provato con il pulsante Suggerimento |
| Battute sbagliate | "Bravo!" quando vince l'IA; solo in italiano anche con l'interfaccia inglese |
| Le "personalità" cambiano solo le battute | la mossa scelta non dipende dalla personalità (dal codice) |
| Suggerimento senza motivo | dice solo il numero di colonna |

L'IA era veloce (mediana 4,5 ms a "Difficile", massimo 42 ms) ma vedeva 5 mosse: abbastanza per un principiante, poco per chi gioca bene.
Da tenere: regole pulite, tasti 1-7, annulla e suggerimento sempre a portata, il tono spiritoso.

## L'idea
Sali da un rifugio all'altro. In ognuno, sul tavolo, ti aspetta una statuina di legno che gioca a modo suo.
Fuori dalla finestra cambia l'ora: alba, tramonto, notte. Le pedine sono **quarzo** (chiaro, stella in rilievo) e
**smalto** (verde acqua, anello con il foro): si distinguono per forma, non solo per colore. Una corda da montagna passa nelle quattro pedine che vincono.

- **Classica**: le regole pure, sempre disponibili.
- **Disgelo**: quando si riempie l'ultimo spazio della riga in basso, quella riga si scioglie e tutto scende di un passo.
  Può salvarti (scioglie una pedina della linea avversaria) e quasi elimina i pareggi.

| Avversario | Come gioca |
|---|---|
| Nocciola, ghiro | sonnolento: gioca vicino all'ultima pedina, spesso non vede le diagonali |
| Tilde, marmotta | fa muro: si mette in mezzo alle tue linee |
| Corrado, stambecco | si arrampica: impila e attacca |
| Zenobia, volpe | tende trappole: ti lascia poche colonne sicure |
| Nerio, gracchio | paziente: tiene minacce in alto per il finale |
| Ermete, gufo reale | calcola fino in fondo appena la posizione lo permette |

## Variante scelta con i numeri
40 partite simulate per regola, stesso giocatore automatico semplice (prototipo usa e getta):

| Regola | Pareggi | Vince il primo / il secondo | Lunghezza mediana |
|---|---|---|---|
| Classica | 2 | 23 / 15 | 33 pedine |
| Disgelo | 0 | 19 / 21 | 37 |
| Pietra neutra (scartata) | 7 | 13 / 20 | 36, pietre spese quasi subito |

Sono campioni piccoli: indicano una direzione, non una misura precisa. Se è divertente lo dice solo chi gioca.
