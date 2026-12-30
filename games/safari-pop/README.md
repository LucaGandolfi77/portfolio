# Safari Pop

<!-- versioning:start -->
**Versione:** `0.1.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-29

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.1.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

## Esplorazione dell’arcipelago

Le dieci isole sono collegate da tredici ponti. Si può esplorare tutto il mondo a piedi. La mappa permette anche di acquistare il viaggio rapido verso una riserva ancora inesplorata. Le mete già visitate sono gratuite.

- Usa joystick, WASD o frecce per muoverti. Trascina per ruotare la visuale oppure usa Q e R.
- Segui la freccia verso un uovo e premi **Prendi** o E quando sei a portata.
- Cammina 25 metri per la schiusa. **Corri** offre una breve accelerazione. Le distanze dei viaggi rapidi non contano.
- Apri il **Nido** per scegliere chi ti segue. Ogni nuova specie nel nido rende 35 monete, ogni doppione 15. Il nido e l’album sono raccolte indipendenti.
- Con **Foto** o F apri il safari fotografico della riserva. **Esplora** o F riporta al personaggio.

## Safari fotografico

Avvia un server HTTP dalla radice del portfolio e apri `/games/safari-pop/` con WebGL attivo. Trascina o usa le frecce per esplorare, tocca un animale o premi Spazio per fotografare il centro del mirino. Z cambia lo zoom.

L’album conserva sul dispositivo il miglior scatto di ogni specie. Le immagini provengono dalla scena 3D del gioco. Non è necessario accedere alla fotocamera del dispositivo.

Ottieni una combo fotografando animali entro quattro secondi. Cerca le scintille dorate per 15 monete bonus. Nel negozio trovi il teleobiettivo 3×, la Pro 5×, la visione notturna, il sensore termico e la fotocamera leggendaria. Con i dieci guardiani puoi ottenere 210 stelle.

## Riserve e album

Sessanta specie abitano dieci riserve. Prato Turchese e Fattoria felice sono accessibili subito. Puoi raggiungere le altre otto riserve in qualsiasi ordine. Ogni pagina dell’album raccoglie sei specie e assegna 50 monete al completamento. Tocca una scheda in una riserva già aperta per orientare la fotocamera verso l’animale.

Gli indici in `wildlife.js` identificano gli scatti salvati. Gli indici da 60 a 69 sono riservati ai guardiani in `expedition.js`.

## Base personale

Segui il ponte a sud del Prato Turchese o scegli **Base → Visita la base**. Dal Nido puoi scegliere le varianti, il compagno e gli ospiti del recinto. I primi due posti sono gratuiti. Gli altri costano rispettivamente 100, 200 e 300 monete. Puoi cambiare il colore della casa gratuitamente.

Ogni ospite produce una moneta al minuto più una per livello di rarità e due per grado di mutazione. Il pulsante **Riscuoti** trasferisce le monete intere al portafoglio. Il gioco usa l’orologio del dispositivo per calcolare fino a quattro ore di produzione per assenza.

Il ciclo giorno e notte dura tre minuti di gioco. Per 30 secondi durante la notte, una pioggia di stelle aumenta la probabilità di rarità alte e mutazioni. Per le uova libere le caratteristiche vengono determinate alla cattura, per quelle fotografate al momento dello scatto. Il Nido conserva il grado di rarità più alto per ogni combinazione di specie e variante.

## Messa a fuoco

In **Foto**, premi **Fuoco · Auto** o il tasto M per passare alla modalità manuale. La preferenza resta salvata sul dispositivo. Tocca un animale o inquadralo e premi Spazio. Entro 10 secondi, sposta il cursore con il dito o le frecce e tienilo nella fascia verde per 0,6 secondi. Lo scatto parte da solo e assegna 8 monete extra. Un maggiore ingrandimento restringe la fascia. Con × o Esc puoi annullare senza consumare lo scatto.

## Dallo scatto alla schiusa

Con **Insegui** hai 30 secondi per prendere l’uovo della specie fotografata. Il Nido conserva la traccia migliore per specie fino alla cattura. Puoi ritentare dal Nido o dall’Album. Due stelle garantiscono almeno la rarità Insolito, tre almeno Raro. Con tre stelle in manuale aumentano le probabilità di mutazione e durante la pioggia di stelle ottieni almeno un Leggendario.

Le uova più rare saltano più in alto e da Leggendario in su possono teletrasportarsi. Compra retino, scarpe e trappola nel negozio. Fotografa le sei specie di una riserva per rivelare il guardiano e ottenere la sua traccia segreta fotografandolo.

Scegli **Nido → Incubatrice** per inviare un uovo alla base e liberare lo zaino. I tre livelli richiedono 60, 40 e 20 secondi anche a gioco chiuso e offrono rispettivamente l’8%, il 24% e il 45% di probabilità di tentare una mutazione extra. I potenziamenti si applicano dal deposito successivo. Premi **Schiudi** per ritirare il nuovo compagno. Nell’Album passa da Foto ad Animali per vedere le varianti ottenute.
