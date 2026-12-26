# Neon Paws – critica visiva e direzione artistica (1.9.0 → 1.10.0)

## Com'è oggi (1.9.0), senza sconti
1. **Non c'è nessun neon.** La "città sotterranea al neon" è pesca, salmone e lilla alla stessa luminosità ovunque. Tutto è chiaro, quindi niente brilla.
2. **Scatole.** Casse, tavoli, chioschi, bancone, forno, librerie: lo stesso cubo smussato con una sfumatura verticale. Senza il testo in alto non si capisce che cosa si sta guardando.
3. **Nessun materiale.** Mattone, legno, metallo, stoffa e acqua hanno la stessa superficie liscia. I pavimenti sono grandi piastrelle vuote e in verticale occupano oltre metà schermo.
4. **Nessun luogo.** Quattro pareti e un colore piatto al posto del cielo. Non c'è città dietro ai muri, né altezza, né segni di chi ci vive.
5. **Oggetti che galleggiano.** Mancano le ombre di contatto; gli aloni sono dischi uguali incollati sulle lampadine.
6. **Personaggi.** Pip è simpatico ma liscio come plastilina, con testa e corpo fusi da dietro. I Tinker sono quattro varianti della stessa sagoma.
7. **Bug visivi.** Nella Torre la telecamera finisce dentro i muri e riempie lo schermo di grigio; i cavi del vicolo sembrano travi; bordi seghettati (nessun antialias).

Misure (Mac M1, qualità alta): 19–78 draw call, 20–46 mila triangoli, 1,1–1,9 ms a fotogramma. C'è molto margine. Modelli: 5,3 MB.

## L'idea: la città dei rammendatori
Lumen Below è costruita da chi **aggiusta**. Non è una metropoli decaduta: è un quartiere di botteghe sotto una grande volta, con **portici ad arco, facciate di piastrelle smaltate, tende cucite a toppe, rame rattoppato**. Il neon è vetro piegato a mano come **filo da ricamo**. L'insegna tipica è scritta in **Filo**, un alfabeto inventato di anelli e punti su una riga continua. In alto, tram-campana appesi ai cavi. È la nostra distanza da _Stray_: niente vicoli fatiscenti, monitor, cartelli in stile asiatico o gatto realistico; botteghe, ceramica, stoffa e fiaba.

**Luce.** Ora blu con pozze calde: ombre petrolio e prugna sempre leggibili (mai nero), una luce guida calda verso l'obiettivo, neon come accento. Il neon colora muri e pavimento vicini. Bagliore contenuto, un solo tone mapping (ACES) per tutto.

| Livello | Ora e umore | Ombre | Luce guida | Accento | Punto di riferimento |
|---|---|---|---|---|---|
| Tetto | tramonto tardo | malva | arancio radente | insegna rosa | serbatoio, comignoli, skyline |
| Vicolo Gocciolante | sera dopo la pioggia | petrolio | lampioni ambra | rosa e ciano | arco del cancello, gocciolii |
| Mercato delle Lanterne | sera di festa | prugna caldo | lanterne ambra | rosa, menta | portico e tende cucite |
| Sotterraneo | notte in cisterna | blu-verde | funghi e lampade UV | viola | archi della cisterna |
| Torre | alba filtrata | indaco | fascio dall'alto | ciano → rosa salendo | ventole e portello |
| Giardino | crepuscolo | verde bosco | lanterne | lucciole menta | serra di vetro |
| Caffè | notte | cacao | camino | rosa tenue | camino e finestra tonda |
| Panetteria | alba | nocciola | sole dalla finestra | forno | forno a cupola |
| Biblioteca | pomeriggio lento | verde bottiglia | lampade da lettura | viola | scaffali fino al soffitto |
| Canale | sorgere del sole | azzurro nebbia | sole basso | lumini sull'acqua | ponte ad arco e sole |

**Materiali.** Una sola raccolta condivisa di superfici ripetibili originali (mattone, intonaco, piastrella, legno, metallo, pietra bagnata, stoffa, terra e foglie), tinte dai colori dei vertici, più un atlante per insegne, manifesti e finestre.

**Leggibilità.** Ogni ripiano raggiungibile ha un bordo chiaro consumato, uguale in tutto il gioco. Oggetti utili: forma riconoscibile, luce propria e segnale animato. Pericoli: forma, testo e icona, mai solo colore.

**Personaggi.** Pip resta fiaba: testa grande, orecchie nette, calzini crema, coda a piuma, pelo a ciocche. I Tinker diventano oggetti di casa riparati: teiera, cassettiera da cucito, lampada, orologio. Dot è un rocchetto con eliche-bottone.

## Budget
- Livello: in media 1,1 MB di GLB e 40 mila triangoli, mai oltre 1,55 MB e 50 mila (il Giardino, per via dell'erba), più 0,35 MB al massimo di luce precalcolata.
- Texture condivise: al massimo 0,8 MB in tutto. Totale grafica: al massimo 15 MB (prima 5,3). Il primo tetto, 14 MB, è stato alzato di un megabyte a lavoro finito.
- Draw call: in media 60, al massimo 91 (la Torre; Alta, riflessi compresi). Il tetto iniziale era 80: lo superano Torre, Vicolo e Giardino. Un solo livello in memoria alla volta.
- Collisioni, percorsi e dati di gioco identici alla 1.9.0, verificati da un confronto automatico.

## Misure finali (1.10.0)
Mac M1, qualità Alta, 1280×720; "tri" conta anche riflessi e ombre. Nessuna misura su un telefono vero.

| | 1.9.0 | 1.10.0 |
|---|---|---|
| Tempo per fotogramma | 1,1-1,9 ms | 1,8-2,9 ms |
| Draw call | 19-78 | 28-91 |
| Triangoli disegnati | 20-46 mila | 50-123 mila |
| Modelli e texture | 5,3 MB | 14,2 MB |

In Bassa il Vicolo scende a 33 draw call e 56 mila triangoli. Senza scheda grafica (WebGL disegnato dal processore) `Auto` sceglie il livello `bare`: 30-47 ms a immagine a 780×390 contro 74-96 della Media (la 1.9.1 in Media: 12-17), misurati su un Mac M1 occupato anche da altri programmi. Passando da un livello all'altro texture e geometrie in memoria restano costanti.

## Avanzamento
- Fatto: dieci livelli, Pip, Dot, Tinker, interfaccia, angolo cozy, elenco offline.
- Da fare: prova su un iPhone vero (fluidità, calore, leggibilità al sole).
