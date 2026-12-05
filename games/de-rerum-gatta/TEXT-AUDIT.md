# De Rerum Gatta — Revisione editoriale e citazioni (0.2.0)

Questo documento registra la revisione dei testi e delle citazioni della versione 0.2.0.
Il gioco è in italiano; le citazioni sono riportate in forma breve per uso culturale.

## 1. Voce dei personaggi

Ogni gatto ha un tic verbale e un motivo sensoriale ricorrente:

| Gatto | Voce | Motivo |
|---|---|---|
| La Gatta Filosofa | lirica, ironica, un filo malinconica | pioggia, tè, buste |
| Felicetto Fibonacci | conta tutto, fatica a smettere | petali, semi |
| Micetto Pitagora | parla per intervalli e accordi | corde, fusa |
| Micio Euclide | preciso, costruisce frasi come dimostrazioni | compasso, coda |
| Micetto Leibniz | barocco, vede infinitesimi ovunque | violetta, acqua |
| Micia Gauss | asciutta, metodica, con umorismo secco | taccuino, margherite |
| Gatta Galilea | «e se…?», misura per credere | pendolo, sole |
| Micio Newton | distratto, affettuoso | mele, cesto |
| Micio Keplero | sognatore, orbite e attese | palla di lana, stelle |
| Micio Maxwell | sinestetico, colori e onde | pelo che brilla, prisma |
| Micio Faraday | pratico, meraviglia delle mani | graffette, campi |
| Micia Schrödinger | ambigua, assonnata, sibillina | scatola, velluto |
| Gatta Eratostene | paziente, setaccia | numeri, foglie |
| Gatta Pascal | giocatrice, scommette su tutto | dadi, cuore |
| Gatto Clausius | malinconico, osserva la materia | ghiaccio, davanzale |
| Gatto Archimede | esuberante, bagnato | vasca, spruzzi |
| Gatto Einstein | saggio, bonario, fuori tempo | coperta, tè |
| Micio Lorenz | imprevedibile, giocoso | farfalla, vento |

## 2. Struttura delle storie

Le 18 storie sono passate da un paragrafo unico a **2–3 battute** (`beats`) con:
- `who`: `narrator` o `cat`;
- `mood`: usato dal ritratto 3D per scegliere la clip;
- `closing`: la reazione del gatto dopo la fioritura;
- `seed`: un rimando al fiore successivo.

La Modalità Passeggiata unisce le battute in un'unica pagina, e il finale mostra il P.S. in un riquadro separato.

## 3. Tabella delle citazioni

| Fiore | Citazione | Fonte | Stato |
|---|---|---|---|
| Fibonacci | «Il grande libro dell'universo…» | Galileo, *Il Saggiatore* | verificata |
| Pitagora | «La matematica pura è religione.» | Novalis, *Frammenti* | verificata |
| Euclide | «Non esiste una via regia verso la geometria.» | Euclide, via Proclo | attribuita |
| Calcolo | «Natura non facit saltus.» | Leibniz / Linneo | attribuita |
| Statistica | «La statistica è la grammatica della scienza.» | Karl Pearson | verificata |
| Galilea | «E pur si muove!» | Galileo, tradizione | attribuita |
| Newton | «L'amor che move il sole e l'altre stelle.» | Dante, *Paradiso* XXXIII | verificata |
| Keplero | «Pensavo i pensieri di Dio dopo di Lui.» | Keplero, tradizione | parafrasi |
| Maxwell | «La luce è sufficiente a se stessa.» | Emily Dickinson, J862 | verificata (trad.) |
| Faraday | «Nulla è troppo meraviglioso per essere vero.» | Faraday, *Diario* | verificata |
| Schrödinger | «Siamo tutti matti qui.» | Carroll, *Alice* | verificata (trad.) |
| Eratostene | «I numeri primi sono gli atomi dell'aritmetica.» | aforisma della tradizione | attribuita |
| Pascal | «Il cuore ha le sue ragioni…» | Pascal, *Pensées* | verificata |
| Clausius | «Spesso il male di vivere ho incontrato…» | Montale, *Ossi di seppia* | verificata |
| Archimede | «Eureka!» | Archimede, tradizione | attribuita |
| Leopardi | «Sempre caro mi fu quest'ermo colle…» | Leopardi, *L'infinito* | verificata |
| Einstein | «La distinzione tra passato, presente e futuro…» | Einstein, lettera alla famiglia Besso (1955) | verificata |
| Lorenz | «Il battito d'ali di una farfalla…» | Lorenz, tradizione | parafrasi |

### Sostituzioni

- **Emily Dickinson**: il verso «La luce è il primo amore del mondo» non è attestato; è stato sostituito con «La luce è sufficiente a se stessa» (J862).
- **Albert Einstein**: «Il tempo è ciò che impedisce che tutto accada insieme» è un aforisma di Ray Cummings, non di Einstein; è stato sostituito con la citazione autentica della lettera alla famiglia Besso (1955).
- **Novalis**: «La matematica è la vita degli dèi» è una parafrasi italiana; è stata usata la formulazione «La matematica pura è religione» (*Frammenti*).
- **Keplero, Lorenz, Galileo, Leibniz/Linneo, Eratostene**: segnalati come parafrasi o attribuzioni della tradizione, non come citazioni certe.
- La suggestione della *musica delle sfere* è presentata come concetto pitagorico, non come citazione.

## 4. Correzioni di lingua e stile

- «Catturale» → «Prendi le mele al volo» (Newton).
- Citazioni con virgolette caporali coerenti; apostrofi tipografici nei testi narrativi.
- «Il Girasole di Maxwell» → «L'Iris di Maxwell» (evita il doppio girasole).
- «Il Fiore dell'Infinito» (dicembre) → «Il Fiore del Solstizio d'Inverno»; giugno → «Il Fiore del Solstizio d'Estate».
- «Benvenuto, Giardiniere» → «Benvenuto, viandante» (apertura più inclusiva; il ruolo di Giardiniere resta nel gioco).
- P.S. del finale risolto: le lettere sono di Lui; la Gatta le ha custodite.
- Aggiunta la «Nota sulle citazioni» nelle FAQ e nell'Erbario la provenienza dichiarata.

## 5. Verifica

I test `test/data.test.mjs`, `test/text.test.mjs` e `test/models.test.mjs` controllano:
- 18 fiori, 18 gatti, 18 minigiochi, 4 stagioni, 6 lettere, 24 passi, 12 fiori del calendario, 7 costellazioni, 8 domande, FAQ e nota citazioni;
- assenza delle citazioni apocrife e presenza delle sostituzioni;
- coerenza del P.S. finale;
- battute, chiusure, seed e GLB (root, clip, skin, budget).
