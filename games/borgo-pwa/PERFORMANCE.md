# Prestazioni e caricamento

## Strategie

La città è suddivisa in celle di 128 metri. Gli edifici vicini mantengono
facciate, finestre e dettagli. Quelli lontani conservano sagoma, altezza e
tetto. Una fascia di 25 metri evita continui cambi di dettaglio sul confine.
Le celle vengono costruite al massimo due per aggiornamento e rimosse oltre
il raggio di streaming più 80 metri di margine. Entrando in un interno o in
un'epoca alternativa si liberano le geometrie urbane generate.

Finestre e dettagli di facciata usano istanze raggruppate per cella. Gli
arredi stradali e i componenti dei dehors sono raggruppati per modello e
area, così il renderer può scartare i gruppi fuori campo. I materiali e le
geometrie condivise restano disponibili per il riuso.

I nove monumenti Blender vengono caricati vicino al giocatore, con al massimo
due richieste contemporanee. Durante il caricamento è disponibile il volume
procedurale degli edifici sostituiti. Le risorse dei monumenti vengono liberate
quando si allontana il giocatore. La PWA conserva in cache i monumenti visitati.
Da Impostazioni, **Prepara monumenti offline** scarica tutti e nove nella cache
della PWA già attiva. Il browser può eliminare la cache quando lo spazio scarseggia.

Terreno, collisioni, dati della mappa e alcuni oggetti condivisi rimangono
globali. Lo streaming riguarda la geometria generata degli edifici e i
monumenti, non tutte le risorse del gioco.

## Profili

| Profilo | DPR massimo mobile / desktop | Mappa ombre mobile / desktop | Dettaglio vicino | Streaming | Residenti visibili ordinari |
| --- | --- | --- | --- | --- | --- |
| Eco | 0,85 / 1 | disattivate | 65 m | 450 m | 4 |
| Normale | 1,25 / 1,75 | 1024 / 2048 | 110 m | 760 m | 14 |
| Alta | 1,75 / 2,25 | 2048 / 4096 | 170 m | 940 m | 30 |

I residenti entro 8 metri restano visibili anche oltre il limite ordinario.
La simulazione delle loro routine continua a distanza. Anche gli abitanti
ambientali hanno un limite per profilo. Alla prima apertura i telefoni
iPhone e Android identificati come telefoni partono in Eco, i tablet e i
desktop in Normale. Le preferenze di una partita salvata hanno precedenza.

Il sistema riduce la scala dei pixel quando gli FPS scendono e può abbassare
il profilo dopo due campioni sotto 32 FPS. Dopo cinque campioni sopra 55 FPS
prova a recuperare un livello. Ogni campione dura circa due secondi.
Eco limita il ciclo a circa 30 aggiornamenti al secondo quando selezionato.

## Misurare

Apri Pausa, Impostazioni e seleziona **Mostra o nascondi prestazioni**.
Su tastiera puoi usare F3. Il pannello mostra FPS, p95 del tempo di fotogramma,
draw call, triangoli, geometrie, texture e DPR effettivo. I contatori di
Three.js non misurano il tempo GPU né la RAM.

Per confrontare dispositivi usa la stessa versione, qualità e percorso.
Misura 60 secondi in Piazza Duomo, al luna park affollato e volando in
Fidentia romana. Ripeti dopo almeno 10 minuti e annota modello, browser,
risoluzione, profilo, FPS e p95. Verifica separatamente il primo caricamento
e quello con cache calda.

| Dispositivo | Profilo iniziale consigliato | Obiettivo da verificare |
| --- | --- | --- |
| iPhone 14 | Eco | 30 FPS stabili, p95 vicino a 33 ms |
| iPhone 17 | Normale oppure Eco | 60 FPS in Normale, 30 in Eco |
| iPad | Eco o Normale | 30 FPS, valutare 60 secondo il modello |
| PC desktop | Normale | 60 FPS con GPU e risoluzione adeguate |

Gli obiettivi richiedono misure su hardware reale. Una verifica locale nel
browser ha mostrato la piazza e il cambio a Eco senza errori di console.
Un campione ha mostrato 1.073 draw call e circa 1,40 milioni di triangoli
in Normale, e un campione successivo in Eco 923 draw call e circa 1,29
milioni di triangoli. Sono osservazioni di una singola sessione, senza
hardware identificato. Restano costi rilevanti nelle altre scene e nei
personaggi.

Per misurare le dimensioni esegui `python3 scripts/measure_size.py`.
Dopo la build il comando conta anche `dist`. Usa `--build /percorso/build`
per una cartella diversa. I conteggi sono byte logici, senza seguire link
simbolici. Il trasferimento HTTP dipende dalla compressione e dalla cache.

## Alberi a celle e prova a misura di telefono (0.13.0)

Gli alberi dell'ortofoto e dei filari OSM (circa 4.400) erano un'unica geometria
di circa 350.000 triangoli, disegnata e messa in ombra da qualunque punto della
città, anche dove non se ne vedeva nessuno. Ora sono divisi in celle di 256 metri:
vicino al giocatore (raggio di dettaglio del profilo più 50 metri) l'albero
completo con ombra, più lontano una chioma semplice senza ombra, oltre la nebbia
niente.

Misura in Eco, vista 375×812 con emulazione touch nel browser di sviluppo
(non è hardware di un telefono: valgono i triangoli e le draw call, non gli FPS),
con `window.__borgo` disponibile solo con `npm run dev`:

| Punto | Draw call prima / dopo | Triangoli prima / dopo |
| --- | --- | --- |
| Centro (Obelisco) | 295 / 303 | 1,08 M / 0,73 M |
| Stazione | 104 / 118 | 0,58 M / 0,24 M |
| Zona est (Dolce Vita) | 46 / 48 | 0,53 M / 0,18 M |
| Via Coduro | 25 / 24 | 0,51 M / 0,16 M |

Gli edifici lontani erano già semplificati dallo streaming a celle (sagoma e tetto
oltre il raggio di dettaglio), anche nella zona nuova: il costo fisso veniva dagli
alberi. Le draw call in più sono le celle di alberi vicine.

## Abitanti animati e oggetti dinamici

Il renderer raggruppa le parti rigide dei personaggi per geometria, materiale
e area. Ogni parte conserva la trasformazione della propria articolazione.
Le varianti con colori diversi usano una texture di colori per istanza.
I materiali trasparenti, le mesh non compatibili e il protagonista restano
sul percorso di rendering originale. Il sistema ripristina le mesh originali
quando una parte non può essere raggruppata.

Il pannello F3 riporta anche parti NPC, batch e chiamate risparmiate nei
gruppi attivi. Una verifica locale in Piazza Duomo ha mostrato 107 parti in
36 batch, con 71 chiamate risparmiate. Il totale delle draw call comprende
anche il resto della scena. Questi contatori descrivono i batch, senza
misurare direttamente il guadagno in millisecondi sulla GPU.

I dehors vengono creati quando sono vicini e rilasciati oltre 75 metri.
Le scene di quartiere vengono create entro 135 metri e rilasciate oltre
195 metri. Automobili, autobus e furgoni del traffico sono creati entro
65 metri in Eco o 155 metri negli altri profili, con un margine di
55 metri prima del rilascio. Gli oggetti raccoglibili vengono costruiti
entro 55 metri e rilasciati oltre 85 metri. La simulazione e lo stato
delle missioni rimangono disponibili durante il rilascio delle visuali.

La costruzione è distribuita su più aggiornamenti per limitare i picchi.
Alcune risorse, come i personaggi narrativi, le collisioni e i mezzi
parcheggiati utilizzabili, rimangono globali. Per valutare il beneficio
complessivo servono misure sullo stesso percorso e dispositivo.

## Caricamento progressivo

Le epoche hanno pacchetti GLB separati in `public/models/history`. Il gioco
scarica soltanto il periodo richiesto, conserva le risorse durante la visita
e le rilascia quando cambia epoca. Un caricamento fallito lascia disponibile
la scena procedurale. Gli interni sono costruiti alla prima visita. Il Duomo
usa un modello ridotto in Eco e a distanza. In Normale e Alta il modello
completo viene richiesto avvicinandosi al centro.

I dialoghi opzionali, i minigiochi, l’editor e le scene narrative sono caricati
su richiesta. La PWA conserva i file visitati e può preparare tutti i contenuti
offline da Impostazioni. La prima visita a contenuti opzionali richiede una
connessione, salvo preparazione anticipata. Lo spazio disponibile nella cache
dipende dal browser.

Il generatore Blender storico produce un file temporaneo e lo suddivide usando
`scripts/split_historical_glb.py` e `src/data/historicalPacks.json`.
Il livello ridotto del Duomo si rigenera con
`scripts/blender/build_cathedral_lod.py`.

## Misure esportabili

In Impostazioni scegli **Esporta misure prestazioni**. Il JSON contiene tempi
di avvio e caricamento, risorse osservate dal browser, campioni FPS e p95 per
zona, draw call, triangoli e DPR. L’heap JavaScript viene riportato solo se
il browser lo espone. I dati restano sul dispositivo fino all’esportazione.
I contatori Three.js non misurano la RAM complessiva o il tempo GPU.

Per confrontare i pacchetti di una build esegui
`python3 scripts/measure_bundle.py dist`. Con una build precedente aggiungi
`--compare /percorso/build-precedente`. Le dimensioni gzip sono stime locali
per file. Il trasferimento effettivo dipende da server, rete e cache.

Su iPhone 14, iPhone 17, iPad e PC ripeti lo stesso percorso con qualità,
ora e camera uguali. Esporta i dati dopo almeno 60 secondi in Piazza Duomo,
durante un viaggio storico e dentro la cattedrale. Ripeti a cache calda e
dopo più cambi di epoca. Il confronto su hardware reale rimane necessario.
