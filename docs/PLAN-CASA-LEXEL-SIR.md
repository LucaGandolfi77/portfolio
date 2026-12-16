# Casa Lexel & Sir — piano di gioco e implementazione

Titolo di lavoro per una PWA 3D in terza persona, in italiano, da collocare in `games/casa-lexel-sir/`. Questo documento è la consegna per l’agente che realizzerà il gioco. Non contiene implementazione.

## 1. La prima partita

Tramonto sul vialetto. La camera passa sopra la terrazza, si abbassa dietro Lexel e lascia il controllo al giocatore. Sir aspetta davanti alla porta della sua stanza, dove si vedono scatoloni e un letto da rifare. Sulla minimappa compaiono anche gli altri lavori. Si può andare subito in giardino o seguire Sir.

Entrando in camera, si raccolgono gli abiti, si spostano le scatole e si rifà il letto. L’ultima azione attiva una breve inquadratura della stanza dallo stesso punto in cui la si era vista in disordine. Appaiono **NEW BORN** e il contatore che sale da 0% a 5%. Rientrando, si ritrova la camera sistemata. Se la prima missione è un’altra, il contatore parte dal valore effettivo.

Usare il riferimento a GTA VI per la libertà di movimento, il cambio di protagonista, le missioni segnalate nel mondo e la regia delle ricompense. Dare al gioco un’identità propria da commedia domestica italiana. Luce pesca sulle facciate, ombre viola, persiane verde petrolio, graniglia, mobili in noce e cartellini scritti a mano sulle scatole. Realizzare in Blender personaggi, ambienti, oggetti e animazioni originali.

**Scelte proposte da tenere configurabili.** Partita singola con Lexel e Sir alternabili e un unico restauro condiviso. Le attività si giocano nel mondo 3D. Le vendite usano euro virtuali. I pesi, l’elenco outdoor, l’aspetto di CAMMO e il calendario del pranzo sono proposte di progetto. Le soglie dei trofei seguono la richiesta.

## 2. Ricostruire la casa dal disegno

Ruotare il foglio di 90° in senso antiorario per leggere le scritte in orizzontale. Mantenere il vialetto in alto e il giardino in basso. Usare questo schema anche se la foto originale non è disponibile all’agente successivo.

```text
┌────────────────────── VIALETTO ───────────────────────────┐
│ TERRAZZA   ┌────── MANSARDA ───────┬──── SALA SPORT ───┐ │
│            ├──────────────────┬────┴─┬──────────────────┤ │
├────────────┤ CAMERA SIR       │      │                  │ │
│ ORTO       │                  │ COR- │     SALONE       │ │
├────────────┼──────────────┬───┤ RI-  │                  │ │
│ LEGNAIA    │ BAGNO        │   │ DOIO │                  │ │
│            ├──────────────┴───┴─┬────┴──────────────────┤ │
│            │ CAMERA LEXEL       │       CUCINA          │ │
│            └────────────────────┴───────────────────────┘ │
│                        GIARDINO                           │
└───────────────────────────────────────────────────────────┘
```

- Lo schema indica le adiacenze. Il foglio non specifica quote, porte o dislivelli. Proporre ingresso dal vialetto attraverso la sala sport, passaggio al salone e da lì al corridoio. Collegare entrambe le camere, bagno e cucina tramite il corridoio e un breve disimpegno. Aprire il salone verso la terrazza tramite la mansarda e la cucina verso il giardino. Tenere percorribile il perimetro esterno.
- Trattare la mansarda disegnata come zona di accesso alla soffitta. Una scala retrattile porta a un sottotetto esplorabile sopra la stessa porzione di casa. Prevedere un passaggio animato di salita e discesa, con minimappa del livello corretto. La soffitta vale una sola missione.
- Prima della modellazione dettagliata, costruire in Blender una versione in volumi semplici in scala metrica. Provare porte, svolte, trasporto delle scatole e visuale nel bagno con entrambi i protagonisti. Correggere gli ingombri preservando la disposizione.
- Ricavare minimappa, punti di interazione e collisioni dallo stesso modello. Mostrare il nome della stanza, l’obiettivo selezionato e il percorso attraverso porte e scale. Distinguere le icone per forma oltre che per colore.

## 3. Esplorazione e interazioni

- **Terza persona.** Camera libera dietro la spalla, distanza indicativa di 3 m in esterno e 1,5 m negli interni. Accorciare il braccio della camera davanti ai muri, sfumare gli ostacoli che coprono l’avatar e ripristinare gradualmente la distanza. Nessuna interazione attraverso le pareti.
- **Comandi.** Su telefono, levetta sinistra, trascinamento a destra per la visuale e pulsante contestuale. Su PC, WASD, mouse, E per agire, M per la mappa, Tab per cambiare personaggio, Esc per mettere in pausa. Aggiungere alternative al trascinamento prolungato e opzione per ridurre il movimento della camera.
- **Lexel e Sir.** Entrambi possono concludere ogni lavoro. Il cambio fuori da un’azione passa al punto in cui si trova l’altro personaggio. Conservare posizione e obiettivo, impedire che il compagno blocchi le porte. Mostrare chi ha eseguito il lavoro nel diario condiviso.
- **Ciclo di gioco.** Scegliere una missione dalla mappa o avvicinarsi all’oggetto, leggere il prossimo gesto, eseguirlo, vedere il cambiamento e ritrovare il risultato al riavvio. Salvare ogni sotto-obiettivo. Lasciare liberi ordine e interruzioni.
- **Interfaccia.** Percentuale permanente, minimappa e singolo obiettivo attivo durante l’esplorazione. Nel telefono di gioco raccogliere mappa, lavori, vendite, trofei e mascotte. Mostrare sempre il requisito mancante, per esempio “Sala sport pronta · vendi ancora i fumetti” oppure “Spese completate 7/10”. Consentire di saltare le sequenze di premiazione.

## 4. Le 18 missioni principali

Ogni punto equivale a un punto percentuale. Assegnare il peso una volta sola alla conclusione di tutti i gesti indicati. I progressi parziali restano nel diario. Le condizioni economiche influiscono solo sul trofeo associato.

| ID | Missione e zona | Azione e risultato visibile | Punti |
|---|---|---|---:|
| M01 | Riassetta la camera per Sir | Riponi vestiti e scatole, rifai il letto. La stanza rimane pronta per Sir. | 5 |
| M02 | Cambia il mobile lavandino in bagno | Rimuovi il vecchio mobile, posiziona il nuovo e allinea il lavabo. | 5 |
| M03 | Riassetta la sala sport | Libera il pavimento, ordina gli attrezzi sulla rastrelliera e stendi i tappetini. | 5 |
| M04 | Aggiusta il frigorifero in cucina | Risolvi un breve puzzle di componenti a incastro. La luce si accende e riparte il ronzio. | 5 |
| M05 | Pulisci il vialetto col pulivapor | Dirigi il getto sui settori sporchi. Le pietre bagnate si asciugano pulite. | 5 |
| M06 | Butta le mattonelle rotte in giardino | Raccogli tutti i mucchi e porta la carriola al punto di raccolta. | 3 |
| M07 | Butta la legna nella legnaia | Carica e trasporta le cataste fino a liberare il vano. | 4 |
| M08 | Svuota la soffitta | Separa gli oggetti in tre zone, porta giù le casse e libera il sottotetto. | 18 |
| M09 | Butta i ferrivecchi nel cortile | Raduna i pezzi e scegli fra conferimento gratuito e vendita. Entrambe le uscite liberano il cortile. | 4 |
| M10 | Vendi i fumetti in camera Lexel | Ordina le serie, prepara i lotti e accetta le offerte. Gli scaffali si svuotano. | 6 |
| M11 | Vendi i mobili antichi in mansarda | Valuta i pezzi e concorda il ritiro. I mobili venduti lasciano spazio libero. | 6 |
| M12 | Strappa le erbacce tra orto e giardino | Ripulisci i gruppi infestanti distinguendoli dalle piantine dell’orto. | 4 |
| M13 | Pulisci le tapparelle dall’interno | Abbassa ogni tapparella segnalata e passa il panno sulle fasce sporche. | 5 |
| M14 | Imbianca il corridoio | Passa il rullo sulle sezioni di parete fino alla copertura completa. | 5 |
| M15 | Stucca le crepe in casa | Segui le fessure segnalate con la spatola e leviga le superfici. | 5 |
| M16 | Cambia i battiscopa in casa | Rimuovi i tratti rotti e abbina a ogni tratto il ricambio della misura giusta. | 5 |
| M17 | Installa le telecamere all’esterno | Posiziona i modelli sui supporti indicati fra ingresso e giardino. | 5 |
| M18 | Lucida i lampadari di salone e corridoio | Pulisci i pendenti di entrambi i lampadari. Al termine torna il riflesso della luce. | 5 |
| | **Totale permanente** | | **100** |

**Soffitta.** Rendere il 18% percepibile con tre tappe persistenti, ciascuna con un’inquadratura della zona appena liberata. Il diario indica 1/3, 2/3 e 3/3. Accreditare i 18 punti e il trofeo all’ultima tappa. Separare le casse della soffitta da fumetti e mobili vendibili per prevenire blocchi.

**Lavori sovrapposti.** Gestire sporco, intonaco, pittura, battiscopa e arredi come stati indipendenti. Stuccare dopo aver dipinto deve mantenere il colore scelto. Ripristinare gli stati dai dati della partita ogni volta che una stanza viene caricata.

## 5. Vendite, trofei e finale

Prima di accettare un’offerta, mostrare importo, totale previsto e requisito del premio. Consentire di cercare un altro compratore. Prevedere offerte realmente capaci di superare le soglie. Per i fumetti sommare gli incassi dei lotti. Per i mobili sottrarre le spese di vendita mostrate in anticipo. Calcolare tutto in centesimi interi.

Come opzione di recupero, permettere di rigiocare una trattativa dal diario anche dopo uno smaltimento. Ogni tentativo riparte dagli stessi beni e sostituisce il risultato se migliore. Accreditare solo la differenza, senza sommare ricavi di tentativi alternativi, ricreare gli oggetti nella casa o ripetere i punti della missione.

| Trofeo | Condizione esatta |
|---|---|
| NEW BORN | M01 completata. |
| GREEN THEORY | M03 e M10 completate, in qualsiasi ordine e per qualsiasi incasso. |
| CHI BEN INCOMINCIA | M08 completata. |
| ROM | M09 conclusa con una vendita effettiva dei ferrivecchi. Il conferimento gratuito assegna solo i punti. |
| MANGAFÈ | M10 completata con incasso complessivo superiore a 1.000 €. |
| MERCATOPOLI | M11 completata con guadagno netto superiore a 3.000 €. |
| ai lobi lampadari come quelli che hai nel tuo soggiorno | M18 completata. Mostrare il titolo integrale su più righe. |
| FRATELLO MIO ANCHE UN MILIONE È PARTITO DA UNO | Somma delle missioni principali pari al 100%, indipendentemente da vendite speciali, attività ricorrenti e mascotte. |

Rivalutare tutte le condizioni dopo ogni risultato. Registrare insieme avanzamento e premi prima di mostrare le notifiche. Se si sbloccano più trofei, presentarli in sequenza una volta sola. Al 100% mostrare una carrellata prima/dopo dal vialetto alla cucina e una foto di Lexel e Sir in giardino. Tornare poi alla casa restaurata, con attività ricorrenti e premi mancanti ancora accessibili.

## 6. Attività ricorrenti e mascotte

Le due attività danno progressi dedicati e **0 punti permanenti**. Alla scadenza si riapre solo la relativa attività. Usare il calendario locale di `Europe/Rome`, ricalcolato all’avvio, alla ripresa e al cambio di periodo mentre l’app è aperta.

| ID | Attività giocabile | Periodo proposto |
|---|---|---|
| S01 | **Fai la spesa.** Prendi la lista in cucina, raggiungi il punto di ritiro sul vialetto, scegli i prodotti e sistema le borse in cucina. | Una volta per settimana, da lunedì alle 00:00 al lunedì successivo. |
| S02 | **Pranzo condominiale.** Prepara i piatti in cucina, apparecchia in terrazza, servi i vicini e sparecchia. | Interpreto “bimensilmente” come due volte al mese. Riapertura il 1° e il 16 alle 00:00. Rendere selezionabile anche la variante ogni due mesi. |

- Registrare una conclusione per attività e periodo, condivisa tra Lexel e Sir. Mostrare la prossima disponibilità. Saltare una settimana conserva il conteggio storico e non genera completamenti retroattivi.
- **RISDORA** compare alla decima spesa convalidata, anche in settimane non consecutive. Una donnina in grembiule tira la sfoglia al tavolo della cucina e saluta quando ci si avvicina. Aggiungere il suo ritratto sulla minimappa in cucina.
- **CAMMO** compare quando sono complete le sei sfide esterne proposte, M05, M06, M07, M09, M12 e M17. Per M09 basta anche lo smaltimento. M13 si esegue dall’interno. Mostrare nel diario i sei requisiti. Proposta visiva per CAMMO, un camaleonte con cappellino da giardiniere che passeggia tra orto e giardino. L’icona sulla minimappa ne segue la posizione.
- Ogni mascotte ha una scheda di sblocco permanente, un modello animato e una sola istanza nel mondo. Nessuna delle due ostacola passaggi o interazioni.

## 7. Realizzazione tecnica per il portfolio

1. **Struttura.** Partire da `games/_kit/template/` e dai moduli utili di `games/_kit/`. Usare Three.js con moduli ES locali e GLTFLoader. Separare dati delle missioni, regole di progressione, mondo 3D, input, interfaccia e persistenza. Tenere pesi, zone, dipendenze dei premi e calendario in un’unica configurazione leggibile.
2. **Blender.** Conservare i sorgenti di lavorazione separati dagli asset distribuiti. Seguire come riferimento `games/rally-beans/blender/README.md`. Esportare GLB modulari per esterno, interni, soffitta, personaggi, mascotte e oggetti interattivi. Usare proprietà glTF per identificare stanza, missione, punto d’azione, collisione semplificata e variante prima/dopo. Validare che ogni ID del catalogo trovi i suoi oggetti.
3. **Animazione e resa.** Scheletro condiviso per Lexel e Sir con attesa, cammino, corsa, raccolta, trasporto e gesti di lavoro. Allineare mani e utensili ai punti di presa. Usare luci precalcolate per gli elementi fissi, ombre leggere per i personaggi e materiali separati per gli interventi. Evitare ombre permanenti degli oggetti rimossi.
4. **Prestazioni.** Puntare a 30 fps stabili su uno smartphone di fascia media e 60 fps su desktop. Misurare il tragitto vialetto, bagno, soffitta e giardino. Caricare in memoria solo le zone vicine, riutilizzare i modelli ripetuti e abbassare prima risoluzione e ombre sui dispositivi lenti.
5. **Salvataggio.** IndexedDB con schema versionato e identificatore dedicato. Conservare protagonisti, posizioni, obiettivi parziali, esiti economici, periodi completati, trofei e mascotte. Derivare la percentuale dagli ID unici completati. Rendere atomico ogni completamento per resistere a doppio tocco e chiusura dell’app. Prevedere esportazione e importazione del salvataggio locale.
6. **PWA.** Applicare il README del repository. Percorsi relativi, manifest con `id`, `start_url` e `scope` a `./`, icone 192, 512 e maskable. Service worker limitato alla cartella, cache `casa-lexel-sir-__BUILD_ID__` e pulizia esclusiva delle vecchie cache del gioco. Salvare anche modelli, texture, audio e librerie. Mostrare “Pronto offline” solo dopo il download completo e verificato. Mantenere i salvataggi durante gli aggiornamenti.
7. **Integrazione.** Alla consegna del gioco aggiungere la voce in `assets/js/catalog-data.js`, seguire il versionamento del portfolio e verificare la pagina sotto `/portfolio/games/casa-lexel-sir/`. Nessuna modifica al catalogo nella fase di piano.

## 8. Ordine di lavoro e criteri di accettazione

| Fase | Risultato da verificare prima di proseguire |
|---|---|
| 1. Casa percorribile | Percorrere con entrambi i protagonisti l’intera pianta Blender, passare dalle porte e raggiungere la soffitta. Confrontare la vista dall’alto con il disegno. |
| 2. Prima missione completa | Giocare M01 con animazioni e comandi touch, ricevere NEW BORN, chiudere e riaprire al 5% nella camera in ordine. |
| 3. Restauro | Rendere giocabili tutte le 18 principali, comprese le tre tappe della soffitta e le trattative. Provare più ordini, verificare gli otto trofei e il finale. |
| 4. Calendario | Simulare settimane e mezzi mesi, controllare le due mascotte nella scena e sulla mappa. |
| 5. Finitura e consegna | Completare grafica, audio e accessibilità. Provare installazione, modalità aereo, aggiornamento e recupero dei dati su telefono e desktop. |

**Test automatici minimi** in `games/casa-lexel-sir/tests/*.test.mjs`, con orologio simulato.

- Verificare 18 ID principali univoci, due ricorrenti, 100 punti totali e 82 senza M08. Una seconda conferma della stessa missione non modifica il risultato.
- Verificare GREEN THEORY in entrambi gli ordini anche con fumetti venduti a 800 €. Provare ROM con vendita e smaltimento.
- Per MANGAFÈ e MERCATOPOLI, alla soglia esatta il premio rimane bloccato. Un centesimo in più lo sblocca. Provare mobili venduti a 3.150 € con 150 € di spese e con 149,99 € di spese.
- Con M03 già conclusa e M10 ultima principale sopra soglia, ricevere GREEN THEORY, MANGAFÈ e il trofeo finale una sola volta ciascuno.
- Verificare il passaggio domenica/lunedì, 15/16, fine mese, cambio d’anno e ora legale. Alla nona spesa RISDORA è assente, alla decima compare e all’undicesima resta unica. CAMMO è assente a cinque sfide su sei e presente alla sesta.
- Raggiungere il 100% senza svolgere le ricorrenti. Simulare due mesi di assenza e verificare che la casa rimanga restaurata e il totale resti al 100%.

**Collaudo finale.** Eseguire `npm run check`, `npm run build` e `npm run serve` secondo il README. Installare la PWA, attendere la disponibilità offline e riaprirla in modalità aereo. Visitare anche le aree mai esplorate online, completare una missione, riavviare e verificare scena, diario e premi. Controllare che l’aggiornamento lasci intatti salvataggio e cache delle altre app del portfolio.
