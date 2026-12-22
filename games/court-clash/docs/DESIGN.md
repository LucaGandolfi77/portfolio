# Design in una pagina — "Dunk Deck"

> **Nota:** questo è il piano iniziale inviato prima dello sviluppo. Alcuni numeri sono cambiati con la taratura, ad esempio coppe, difficoltà, Carica nel finale e supplementare. I valori attuali sono nel [README](../README.md).

> Cartella e URL restano `games/court-clash/` finché non scegli il titolo definitivo.

## Audit della versione 0.1.0 (prima)

| Area | Stato |
|---|---|
| Ciclo di gioco | Non c'è una partita giocabile: scegli una squadra, una puntata e guardi un risultato simulato. L'unica scelta durante la partita è il "cash-out", preso dalle scommesse reali. |
| Divertimento | Basso: niente abilità, solo attesa e forzieri. |
| Grafica | Interfaccia scura pulita ma generica; nessuna rappresentazione del campo. |
| Controlli | Solo pulsanti; il pulsante "Play match" su telefono resta sotto la barra di navigazione. |
| Architettura | Moduli ES ordinati (sim/, game/, data/), RNG con seme, salvataggio versionato v1→v3. `app.js` di 1.900 righe mescola UI e logica. |
| Test | 3 script Node sulla logica; nessun test della simulazione. |
| Bug | Nessun errore in console. Il pulsante principale è coperto dalla barra su 390×844. |

**Materiale non originale trovato (da sostituire tutto):**
- `js/data/teams.js`: 30 franchigie NBA reali con nomi, sigle, colori e giocatori reali.
- `js/data/player-stats.js`: dichiara "Real 2024-25 season averages" di giocatori NBA reali.
- Testi, README, manifest: "NBA Card Collector", "300 NBA players".
- Struttura copiata quasi uno a uno dal gioco commerciale di riferimento: forzieri Legno/Argento/Oro/Leggendario con timer, 4 slot e accelerazione a monete, "Trophy Road", arene, wildcard, nome "Court Clash".
- Meccaniche in conflitto con le regole fisse: cash-out, forzieri casuali come unica via per i giocatori, timer con accelerazione a pagamento in monete, bonus di login a serie, monete giornaliere gratuite.

## Il gioco

Partite di basket in tempo reale da **2 minuti**, in verticale, giocabili con un pollice. Non comandi i giocatori: **li schieri**, e scegli dove e quando.

- **Campo verticale**: il tuo canestro è in basso, quello avversario in alto.
- **Capitano**: ogni squadra ha sempre in campo un capitano tuttofare, quindi c'è sempre qualcuno che difende.
- **Carica**: una barra da 0 a 10 che si riempie da sola, +1 ogni 2,6 s. Nell'ultimo mezzo minuto ("Finale caldo") si riempie al doppio della velocità.
- **Mazzo**: 8 carte, 4 in mano, con l'anteprima della prossima.
- **Carte giocatore**: tocchi la carta, poi un punto della tua metà campo, e il giocatore entra lì.
  - Resta in campo per un **turno** (12-20 s, mostrato da un anello), poi torna in panchina.
  - Al massimo 3 giocatori più il capitano per squadra.
- **Carte giocata** (tattiche):
  - Blocco: il prossimo tiro è libero.
  - Pressing: rallenta gli avversari in un'area.
  - Contropiede: la tua squadra è più veloce.
  - Time-out: +2 carica e azzeramento dei 12 s.
  - Alzata: tiro garantito al giocatore più vicino al canestro.
- **Punteggio**:
  - 2 punti, oppure 3 da lontano.
  - **Fiamma**: con 3 canestri di fila senza subirne, il canestro successivo vale +1.
  - Pareggio: supplementare a "canestro d'oro".
- **Ruoli originali**:

  | Ruolo | Cosa fa |
  |---|---|
  | Regista | passa e migliora i tiri dei compagni |
  | Cecchino | tira bene da lontano |
  | Pivot | rimbalzi, stoppate, tiri vicino |
  | Mastino | ruba palla |
  | Fulmine | veloce, penetra |
  | Jolly | un po' di tutto |

- **Controlli**: tocca o trascina la carta sul campo; da tastiera, i tasti 1-4 scelgono la carta e il clic la piazza.

## Pronostici (le "scommesse virtuali")

Si possono **disattivare** dalle Impostazioni: con il pronostico spento la progressione resta completa.

- **Monete**:
  - si guadagnano solo giocando;
  - non si comprano mai e non si convertono in nulla;
  - nessun premio reale, nessuna pubblicità.
- **Sulla tua partita**: prima del fischio puoi puntare su te stesso.
  - Le quote si vedono come "probabilità 58% → quota 1,63". Per la tua partita la probabilità è stimata da un modello di livello unito ai tuoi risultati recenti, non da simulazioni del motore. Per la Lega Ombra vengono invece da 60 simulazioni del motore per ogni coppia.
  - Il margine è dichiarato (5%).
- **Lega Ombra**: 8 squadre inventate giocano partite simulate dallo stesso motore. Puoi pronosticare il risultato e rivedere la partita sul campo.
- **Tetto alla puntata**: il 20% del saldo, al massimo 200.
- **Ritorno gratuito**: sotto le 50 monete, ogni partita ne paga almeno 60 e l'allenamento ne garantisce 40.
- **Cosa non c'è**: conti alla rovescia, offerte a tempo, effetti "quasi vinto" e cash-out.

## Collezione, progressione, difficoltà

- **Giocatori**: 18 giocatori inventati, ciascuno con nome, ruolo, costo e statistiche.
- **Come si ottengono, sempre con regole visibili**:
  - **Percorso coppe**: premi fissi, visibili in anticipo;
  - **Scelta al draft**: ai traguardi scegli 1 su 3 giocatori mostrati.
  - Nessuna scatola casuale.
- **Livelli**: da 1 a 9. Si sale con monete ed esperienza della carta, che cresce schierandola. I livelli sono limitati dalla lega, così il distacco non esplode.
- **Coppe e leghe**: 6 campi.

  | Campo | Coppe |
  |---|---:|
  | Cortile | 0 |
  | Palestra | 300 |
  | Molo | 700 |
  | Tetto | 1.200 |
  | Hangar | 1.800 |
  | Arena Aurora | 2.600 |

  La vittoria vale +28-34 coppe, la sconfitta -18.
- **Stagioni**: durano un mese di calendario. A fine stagione:
  - le coppe oltre 1.200 si dimezzano verso 1.200;
  - c'è un premio in monete in base al campo migliore raggiunto.
- **Avversari bot con stili diversi**:

  | Avversario | Stile |
  |---|---|
  | Nonna Ines | muro difensivo |
  | Rocco Razzo | corsa e contropiede |
  | Iris Arco | tiro da tre |
  | Dottor Mole | pivot |
  | Le Gemelle Brezza | doppio Fulmine |
  | Maestro Ottavio | equilibrato |
  | Capitan Ruggine | pressing |
  | Zia Lampo | tattiche |
- **Difficoltà**:

  | Livello | Velocità di carica del bot | Reazioni |
  |---|---:|---|
  | Facile | 80% | lente |
  | Normale | 100% | normali |
  | Difficile | 115% | rapide |

## Direzione artistica: "Gesso e neon"

- **Campo**: un campetto su un tetto di città al tramonto, con linee a gesso e luci al neon.
- **Giocatori**: figure tondeggianti con maglie a tinta unita e numeri, senza loghi.
- **Interfaccia**: stile fanzine, con carta crema, inchiostro nero, bordi spessi, ombre sfalsate e colori arancio, verde acqua e viola. È diversa di proposito dallo stile legno/oro/blu-rosso del gioco commerciale.
- **Audio**: suoni e musica sintetizzati in WebAudio, tutti originali (rimbalzo, retina, sirena, pubblico, groove).

## Architettura

- **Codice separato per ruolo**:
  - `sim/`: simulazione a passo fisso (20 Hz) con seme, senza DOM;
  - `render/`: canvas;
  - `ui/`: le schermate;
  - `data/`: carte, bot e campi.
- **Test**:
  - determinismo della simulazione;
  - equilibrio fra i bot;
  - simulazione economica su 500 partite, con e senza pronostici.
- **Salvataggi**: la v3 viene migrata alla v4.
  - Monete, coppe, esperienza e statistiche si conservano.
  - Le vecchie carte NBA diventano scelte al draft.
- **Online (passo facoltativo futuro)**: richiederebbe un server autoritativo, account e anti-cheat, non realizzabili con l'hosting statico.

## Titolo scelto: Dunk Deck

Alternative valutate:

1. **Dunk Deck** — "mazzo da schiacciata". Scelto: una ricerca web veloce non ha trovato giochi con questo nome.
2. **Rimbalzo!**
3. **Tabellone**
4. **Gesso & Canestro**
5. **Hoop Tactics** — scartato: troppo simile a "Hoop League Tactics", già sugli store.

Prima di pubblicare sugli store serve comunque una ricerca sui marchi registrati: non è stata fatta.
