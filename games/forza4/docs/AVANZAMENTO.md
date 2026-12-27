# Quota Quattro: avanzamento e misure

Stato al 2026-12-27, versione 0.2.0 alpha. Titolo provvisorio. Non pubblicato.

## Fatto

- Motore, avversari, consigli e revisione provati in Node; ricerca in un worker.
- Cammino di sei rifugi, Classica e Disgelo, In due, Problema del giorno (141 problemi verificati, vittoria in 2-5 mosse).
- Tavola, pedine, stanza e sei statuine fatte con Blender (circa 2,6 MB di modelli). Suoni e musica generati dal codice.
- Tavola piatta senza WebGL, tastiera, testo per lettore di schermo, italiano e inglese, uso senza rete.

## Forza degli avversari

Partite vinte dal più forte dei due, colori alternati, prima pedina a caso.

| Coppia | Classica | Disgelo |
| --- | --- | --- |
| Marmotta contro ghiro | 83 su 100 | 35 su 40 |
| Stambecco contro marmotta | 63 su 100 | 31 su 40 |
| Volpe contro stambecco | 51 su 60 | 29 su 40 |
| Gracchio contro volpe | 48 su 60 | 35 su 40 |
| Gufo contro gracchio | 18 su 24 | 15 su 16 |

Sono partite tra programmi: non dicono quanto un avversario sia difficile o divertente per una persona.
Il gufo ha un limite di tempo: su un telefono lento può vedere meno mosse avanti.

## Varianti provate, 40 partite ciascuna

| Regola | Patte / primo / secondo | Pedine (mediana) | Esito |
| --- | --- | --- | --- |
| Classica | 2 / 23 / 15 | 33 | tenuta |
| Disgelo | 0 / 19 / 21 | 37 | tenuta |
| Pietra neutra | 7 / 13 / 20 | 36 | scartata |

## Prove nel browser

`tools/quality/e2e/quota-quattro.spec.mjs`, 21 prove con clic e tasti veri: partita intera a 390x664, 375x553, 844x390 e 1280x800, schede che non coprono la tavola, rotazione con il menu aperto, un fotogramma al secondo, lettura da Miraggio Pass, Disgelo in due, consiglio e annulla, problema del giorno, tastiera, tavola piatta, ricarica e uso senza rete, scorrimento del dito, sette misure di schermo.

- Chromium con scheda grafica: tutte superate.
- WebKit: 20 superate. Una saltata: Playwright non sa ricaricare senza rete una pagina con service worker in WebKit.
- In CI, senza scheda grafica, le partite intere usano la tavola piatta: in 3D durano oltre un minuto ciascuna. In locale usano il 3D.

## Telefoni lenti

Il gioco aspettava la fine delle animazioni, che avanzavano con i fotogrammi: con pochi fotogrammi il risultato arrivava molto tardi, e un timer poteva cancellare gli annunci prima della lettura. Ora ogni animazione ha un termine a tempo e gli ultimi tre annunci restano. Dall'ultima mossa alla scheda finale, 3D disegnato dal processore di un Mac M1 (una misura per caso):

| Carico | Prima | Dopo |
| --- | --- | --- |
| Nessuno | 5,5 s | 3,2 s |
| 14 processi | 16,1 s | 4,8 s |

## Passaggio dalla 0.1.0

Provato in Chromium e WebKit con il vecchio service worker installato e la nuova versione sullo stesso indirizzo. Il primo tentativo restava fermo sul caricamento: il vecchio worker rispondeva con il vecchio `js/main.js`. Per questo il file d'ingresso ora si chiama `js/quota.js`: non riusare i nomi dei file JS della 0.1.0. Ora parte alla prima visita e i vecchi totali si vedono in Risultati.

## Tolto

IA contro IA, scelta dell'aspetto delle pedine, nome e carattere dell'avversario a scelta, variante con la pietra neutra.

## Da verificare

- iPhone vero: fluidità, consumo, dito, zone sicure, uso senza rete in Safari.
- Suoni e musica ascoltati da una persona.
- Divertimento e difficoltà con giocatori veri.
- Un lettore di schermo vero (VoiceOver).
- Titolo: la ricerca sul web non ha trovato giochi chiamati Quota Quattro, Filo di Cresta o In Cordata; non è una verifica dei marchi. Il Gufo di Quota 4000 e Rifugio Disgelo non sono stati cercati.
