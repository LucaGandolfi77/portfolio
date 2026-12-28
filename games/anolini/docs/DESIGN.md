# Casa Anolini 2.0: progetto in una pagina

**Idea.** Un pomeriggio d'inverno in una cucina emiliana. La luce entra bassa dalla finestra, il tagliere è infarinato, il brodo sobbolle. Si cucina con un dito solo, senza fretta, e alla fine si mangia insieme.

**Originalità.** Dal video prendo solo l'atmosfera: calma, morbidezza, un gesto alla volta, spazio vuoto. Oggetti, piatti, colori, testi, caratteri, suoni e menu sono nuovi e nascono da una cucina di casa tra Parma e Piacenza.

## Oggi: cosa tengo e cosa cambio

- **Buono:** i cinque passi sono chiari, il salvataggio funziona, il pulsante permette di giocare senza gesti.
- **Rigido:** gli oggetti sono figure ferme che si scambiano di colpo; la pasta non cede sotto il dito; conta il numero di mosse, non il gesto.
- **Frettoloso:** la lancetta della cottura corre, e fuori tempo dice «Troppo cotti!» e fa ricominciare.

## I gesti

| Passo | Gesto | Risposta |
|---|---|---|
| Impasto | giri nella farina, poi spinte sulla pasta | la farina si sposta davvero, le uova si mescolano, la palla cede e torna su |
| Sfoglia | mattarello avanti e indietro, in ogni direzione | la pasta si allarga e si assottiglia fino a far intravedere il legno |
| Ripieno | tieni premuto | la noce di ripieno cresce, cade, si assesta |
| Chiusura e taglio | tira il lembo, poi premi lo stampo o passa la rotella | la sfoglia si piega e prende la forma del ripieno |
| Cottura | versa, mescola piano, alza la schiumarola | gli anolini affondano, girano con il brodo, tornano a galla |
| Tavola | scegli tovaglia e piatto, grattugia, mangia | cena apparecchiata; ogni tocco sul piatto è un boccone, il brodo cala, e sul vetro appannato si disegna |

**Niente stress.** Nessun tempo da rispettare. Gli anolini salgono a galla e aspettano: scolarli presto li fa più sodi, tardi più morbidi, sempre buoni. A ogni passo «Dammi una mano» fa il gesto al posto tuo, e si vede.

## Il quaderno

Tre ricette, una forma ciascuna: **anolini di Parma** (tondi, in brodo), **anvëin di Piacenza** (mezzaluna, con lo stracotto), **tortelli d'erbetta** (rettangolari, burro e Parmigiano). Ogni pagina dice dove le famiglie fanno diverso. Dopo cena la pagina conserva com'è andata: tovaglia, piatto, cottura. Tutto è disponibile da subito: niente punti, serie o ricompense a tempo.

## Aspetto e tecnica

Tavolo chiaro quasi vuoto, ombre lunghe della finestra, legno, rame, canovaccio a quadri. Le istruzioni stanno su un foglio a quadretti in fondo allo schermo. Oggetti modellati in Blender con script nel progetto. Il passo dell'impasto viene provato in due modi, immagini precalcolate e 3D in tempo reale, e scelgo in base a qualità, peso e fluidità.

Restano: stesso indirizzo, partite salvate, uso senza rete, italiano e inglese, meno movimento, testo grande, tastiera.

## Confronto: immagini precalcolate o 3D in tempo reale

Provato sul passo dell'impasto, con la stessa pasta e la stessa spinta (`blender/look.py`, Mac M1, 26 dicembre 2026).

| | Immagini Cycles | 3D in tempo reale |
|---|---|---|
| Qualità | luce e ombre migliori, soprattutto nella fossetta | molto vicina dopo la messa a punto di luce e colore |
| Peso | 53 kB per una sola spinta (12 immagini da 406×385) in una sola direzione | 229 kB di modelli e 133 kB compressi di three.js per tutto il passo |
| Risposta | segue solo i percorsi già calcolati | segue il dito ovunque, a qualunque velocità |
| Fluidità | nessun calcolo | sul Mac, 60 immagini al secondo in Chromium in tutti i passi, anche con processore rallentato di 4 volte; circa 59 in WebKit nei primi passi. iPhone vero: da provare |
| Preparazione | circa 5 secondi per immagine | nessuna |

Scelta: **3D in tempo reale**. Il gioco vive della pasta che risponde al dito, e coprire ogni direzione con immagini moltiplicherebbe il peso a ogni passo. Una sola pasta attraversa impasto, sfoglia, piega e taglio senza cambi di oggetto. Un iPhone vero resta da provare: se rallenta, il gioco riduce i pixel e non il gesto.
