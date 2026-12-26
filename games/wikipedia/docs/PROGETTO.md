# Lemma — progetto (ex Wikipedia Game)

## Cosa non andava nella 0.1.0 (provato giocando, 25/12/2026)

| Difetto | Prova |
|---|---|
| Ogni domanda scade subito | il timer toglie 100 (millisecondi) da un tempo in secondi: "Tempo scaduto" 43–96 ms dopo la domanda, partita persa in circa 3 s |
| Difficoltà finta | in un lotto da 50 l'API dà le letture di 5 voci e il testo di 20; il gioco ignora il seguito (`continue`). 63 voci su 100 scartate, 34 su 37 (it) e 29 su 37 (en) con "0 letture" perché mancanti, non perché sconosciute |
| La risposta è nel testo | titolo presente nell'estratto in 32 voci su 37 (it) e 29 su 37 (en) |
| Attesa | circa 8 s prima della prima domanda |
| Senza rete non parte | il service worker salva `main.js` ma non i moduli che importa |
| Voci di riserva inattendibili | "Metelimumab biosimilar", "Antwerp Central (soundtrack)", "Vidyasagar (filmography appendix)"… e notorietà inventate |
| Modalità Classico | punti a chi dichiara di sapere, senza verifica |
| Tocco | pulsanti alti 30–38 px; link sempre alla Wikipedia inglese in modalità offline |

## Il gioco nuovo

- **Più letta** — due voci, tocca la più letta. Letture reali (mediana di 12 mesi, dicembre 2025 – novembre 2026; per «ʻOumuamua» in italiano 9 mesi, perché la voce ha cambiato nome a marzo 2026). Dopo la risposta il vetro diventa il grafico.
- **Identikit** — indizi dal più difficile; 100, 80, 60, 40, 20 punti. Risposte della stessa categoria. Con la rete, due turni su cinque usano il testo vero della voce, con titolo nascosto.
- **Percorso** — da una voce all'altra con link veri. Il grafo contiene solo voci che si raggiungono tutte a vicenda: nessun vicolo cieco.
- **Giro del giorno** — 4 duelli, 2 identikit, 1 percorso, uguali per tutti e in entrambe le lingue; risultato condivisibile senza titoli. Cambia a mezzanotte locale.
- **Raccolta** delle voci incontrate, spiegazione alla prima partita, tempo spento per scelta iniziale.

Contenuto: 168 voci scelte (niente stragi, cronaca, persone viventi), 96 con indizi scritti a mano, più gli snodi per Percorso. Nessuna voce casuale o "di tendenza": anche dal vivo si leggono solo voci di questa lista.

## Il vetro

Una sola tela WebGL disegna lo sfondo e lo rifrange sotto i pannelli: funziona anche in Safari, dove i filtri SVG in `backdrop-filter` non si vedono. Le gocce vicine si fondono, la luce segue il dito (o l'inclinazione, a scelta). Le schermate che scorrono usano un vetro CSS, e così i dispositivi senza accelerazione grafica o che restano sotto i 22 fps. Nove oggetti di vetro fatti in Blender indicano le categorie.

## Titolo (da scegliere)

1. **Lemma** — uguale in italiano e inglese: la parola in testa a una voce. *Provvisorio nel gioco.*
2. **Controluce / Backlight**
3. **Voce per voce / Entry by Entry**
4. **Rimandi / See Also**
5. **Vetrario / Glasswork**

Cartella `games/wikipedia/` e id `wikipedia` non cambiano.

## Verifiche (25/12/2026)

- Giro del giorno: 730 giorni simulati, sempre 4 duelli, 2 identikit e 1 percorso, con la stessa voce più letta in italiano e in inglese; nessun giorno ripetuto.
- Test: 20 di logica e contenuto; 18 nel browser, passati in Chromium (con e senza scheda grafica) e in WebKit: tutte le modalità dall'inizio alla fine, in italiano e inglese. Nei test Wikipedia è simulata, presente o irraggiungibile.
- Con la Wikipedia vera (una partita di Identikit in italiano, WebKit): una sola richiesta, primo turno dopo 0,4 s, titolo nascosto, licenza e link presenti.
- Senza rete: dopo una visita e con il server spento, tutte le modalità partono in entrambi i motori.
- Formati: 320×568, 375×667, 390×844, 667×375, 844×390, 1280×800; ogni titolo dell'elenco, nelle due lingue, sta nel suo riquadro.
- Contrasto misurato sui pixel in WebKit, chiaro e scuro: testo almeno 6,4:1, titolo grande almeno 4,3:1.
- Fluidità su Mac a 390×844 @3x: circa 60 fps in Chromium (anche con CPU rallentata 4 volte) e in WebKit; fotogramma peggiore 87 ms.
- Fatti: numeri e nomi confrontati in automatico con le voci; il senso di ogni frase non è stato riletto da una seconda persona.
- **Non verificato:** iPhone reale, Safari del simulatore (Xcode non installato), luce con l'inclinazione su un dispositivo vero.
