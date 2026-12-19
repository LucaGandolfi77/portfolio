# Fidenza attraverso le epoche

Lo Specchio temporale offre dodici panorami selezionabili. Premi V o il pulsante ◐.
Per partire dal presente avvicinati entro 25 metri a un portale in Piazza Duomo,
presso il Teatro Magnani o in Piazza Garibaldi. Durante il viaggio puoi aprire lo
Specchio da qualsiasi punto. Lo Specchio si apre anche sulla Via Emilia di oggi
(Via Cavour e l'inizio di Via Berenini, fra Via Ponte Romano e Piazza Garibaldi):
scegliendo Fidentia romana arrivi nello stesso punto della strada romana, con il
ponte sullo Stirone dove oggi c'è Via Ponte Romano, e tornando al presente dalla
strada romana ritrovi il punto corrispondente di oggi. Nei nuovi panorami, avvicinati ai punti dorati e
interagisci con E per leggere le note. Il taccuino del diario conserva le note
lette. Tornando al presente ritrovi la posizione di partenza.

## Panorami

- Età del Bronzo: villaggio immaginato su pali, passerelle, terreno umido e ceramiche,
  ispirato alla terramara documentata a Castione Marchesi.
- Età del Ferro: piccolo abitato ispirato agli scambi culturali attestati nel
  territorio. A Case Nuove di Siccomonte è documentato un villaggio etrusco con
  contatti liguri e di cultura celtica.
- Fidentia romana: Via Emilia, ponte, portico, botteghe di fantasia, pietre miliari
  e un piccolo accampamento (castra) con vallo, palizzata e tende.
- San Donnino: racconto della tradizione agiografica e della memoria del santo.
- Borgo medievale: piccolo centro di pellegrinaggio e architetture romaniche.
- Fine Ottocento, anni Cinquanta, Settanta, Ottanta e Novanta.
- Presente e futuro immaginario.

I nuovi scenari sono scene 3D autonome con terreno, limiti percorribili,
collisioni, edifici e oggetti procedurali. Gli abitati antichi hanno meno edifici e
un'estensione ridotta. Gli anni Ottanta mantengono il centro storico percorribile
del mondo moderno con un livello visivo dedicato. Nei panorami autonomi si
esplora a piedi o in jetpack. La mappa moderna e la fotografia sono sospese. Il salvataggio
conserva epoca, posizione, punto di ritorno e note.

## Fonti e limiti

- [Catalogo regionale, città romana di Fidentia](https://bbcc.regione.emilia-romagna.it/dettaglio-si/?s_id=260465)
- [Soprintendenza, archeologia di Fidenza e territorio](https://sabap-pr.cultura.gov.it/wp-content/uploads/2019/01/CS_GAE_Giu2019.pdf#page=2)
- [Diocesi di Fidenza, storia della diocesi](https://www.diocesifidenza.it/diocesi/storia/)
- [Diocesi, la Cattedrale nella storia](https://www.diocesifidenza.it/cattedrale/la-cattedrale-nella-storia/)
- [Diocesi, lettura della facciata e tradizione di San Donnino](https://www.diocesifidenza.it/wp-content/uploads/sites/2/2024/01/MappaFacciataCattedraleFidenza-1.pdf#page=5)
- [Visit Fidenza, cartoline dal Teatro Magnani](https://visitfidenza.it/cartoline-dal-teatro-magnani/)
- [Comune di Fidenza, Biblioteca Civica Michele Leoni](https://www.comune.fidenza.pr.it/amministrazione/uffici/cultura/biblioteca-civica/)

Le fonti documentano reperti, luoghi e tradizioni. Le planimetrie, le dimensioni,
le facciate, gli oggetti e gli abitanti delle scene sono interpretazioni artistiche.
La terramara e i contatti celtici appartengono a periodi distinti. La scena
dedicata a Donnino presenta una tradizione religiosa con varianti, collegandola
alla formazione del borgo nei secoli successivi. Non rappresenta una cronaca
archeologica certa del martirio. Non sono incorporate fotografie d'archivio.
Per ricostruzioni filologiche occorrono ulteriori riscontri per ogni edificio.

## Modelli Blender e jetpack

La libreria contiene 54 modelli architettonici e oggetti, oltre a 22 figure articolate, in `art/historical-eras.blend`, esportati
nei pacchetti `public/models/history/<epoca>.glb`. Il generatore riproducibile è
`scripts/blender/build_historical_eras.py`. Dalla radice del progetto esegui
`blender -b -t 2 -P scripts/blender/build_historical_eras.py`.
Le varianti comprendono abitazioni su pali e depositi, officine dell’età del ferro,
taberne romane, ospizi medievali, studi della cattedrale e del teatro,
una stazione del dopoguerra, cinema, videoteche e strutture solari.
Ponti, carrozze, biciclette, motorini, cabine e altri oggetti sono modelli dedicati.
Negli anni Ottanta il centro storico riceve anche cabinati, insegne e motorini.
Le figure hanno abiti di periodo e articolazioni animate per testa, busto,
braccia e gambe. Gli scenari conservano una versione procedurale di riserva.

I modelli condividono un materiale a colori per vertice e la geometria tra le
istanze. I modelli delle epoche sono interpretazioni artistiche delle fonti.
Le anteprime renderizzate con Blender sono in
`art/historical-eras-detail-preview.png` e `art/historical-people-preview.png`.
Per rigenerarle esegui `blender -b art/historical-eras.blend -t 4 -P scripts/blender/preview_historical_details.py`.
Aggiungi `-- --people` per il foglio degli abitanti. Se il caricamento fallisce, gli scenari usano le forme procedurali di riserva.

Il jetpack è disponibile nelle epoche storiche con F. Usa WASD o le frecce per
spostarti, Spazio per salire e Shift per scendere. Su touch usa i controlli di
volo. F o l’azione di atterraggio terminano il volo quando il terreno è libero.
Negli scenari autonomi il volo rispetta i volumi degli edifici e permette di
superare i tetti in quota. Negli anni Ottanta il volo resta entro il centro
storico. Aprire lo Specchio con V durante il volo consente di cambiare epoca;
il viaggio termina il volo e riposiziona il personaggio a terra.

## Nuovi dettagli di cultura materiale

La libreria include una rete da pesca per la terramara, un banco dell’età del
ferro, una fontana romana, un segno di pellegrinaggio, un banco medievale,
un’edicola ottocentesca, una cabina telefonica, un distributore anni Settanta,
uno sportello automatico e una panca solare. Negli anni Ottanta compare anche
uno scaffale di videocassette. Gli oggetti collocati negli spazi aperti
partecipano alle collisioni e ai controlli del volo. Sono ricostruzioni
interpretative coerenti con il periodo.

Per il nuovo percorso nel Duomo e i riferimenti fotografici consulta
[CATHEDRAL.md](CATHEDRAL.md).

I pacchetti vengono caricati su richiesta. Il passaggio a un’altra epoca
rilascia le geometrie della precedente. Gli anni Ottanta caricano il proprio
pacchetto anche durante le scene che lo richiedono. Da Impostazioni si possono
preparare i pacchetti per l’uso offline.
