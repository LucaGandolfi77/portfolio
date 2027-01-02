# Sottovoce

<!-- versioning:start -->
**Versione:** `0.2.0`<br>
**Stato:** Alpha<br>
**Ultimo aggiornamento:** 2026-12-24

## Stato del progetto

Questo contenuto è ancora precedente alla versione 1.0.0. Funzionalità, interfacce, asset, salvataggi e formati possono cambiare tra versioni 0.x.

## Versione corrente

`0.2.0`

Consulta [CHANGELOG.md](./CHANGELOG.md) per la cronologia delle modifiche.
<!-- versioning:end -->

Un giro per la vera Fidenza: a piedi, in bici, in monopattino, in motorino o con il jetpack, in prima o in terza persona. Senza punti e senza fretta: **più vai piano, più senti**.
A passo svelto ci sono il vento e le gomme; quando rallenti si aprono i suoni della città; se ti fermi, un suono
diventa una storia di due o tre righe, che cambia con ora, stagione e tempo.

## Cosa c'è

- Il centro (Piazza Duomo, Porta San Donnino, Via Cavour, Piazza Garibaldi, Teatro Magnani, Piazza Matteotti), la
  stazione con i treni, la Via Emilia, lo Stirone e i campi. Otto partenze e cinque giri accompagnati.
- Cinque modi di muoversi. Il motorino si spegne quando ti fermi e lascia sentire la città; il jetpack arriva a 75 m,
  scavalca i tetti e atterra solo in strada.
- Ogni auto parcheggiata si può guidare: ti avvicini, sali, e la lasci dove vuoi. Freno a mano, sbandate, urti contro muri e altre
  auto; davanti alle persone frena sempre da sola, e loro si scansano: nessuno si fa male. Ce n'è una vicino a ogni partenza.
- Lavoretti: consegne, taxi e tre gare a tempo, con frecce sulla strada e un cerchio dove fermarsi. Non si perde mai: chi è svelto e
  non urta guadagna di più. I soldi, finti, si spendono in bottega: giacche, colori per i mezzi e per l'auto, clacson.
- **Autoradio**: quattro stazioni inventate con musica originale, calcolata dal dispositivo. Il pulsante con la radio, o T, cambia stazione e dopo l'ultima la spegne.
- **Vigili**: in auto, se esageri, ti inseguono: paghi una multa (5, 10 o 18 € finti) o li semini. Non urtano nessuno e si spengono dalle impostazioni.
- 41 bar, ristoranti, gelaterie e panifici veri, con il loro nome: si cercano dalla mappa e si parte dalla porta.
- Sei ore del giorno, quattro stagioni, sereno, velato, nebbia e pioggia.
- Minimappa che gira con te e mappa apribile con la strada già fatta, cartoline fotografiche, italiano e inglese, uso senza rete.

## Comandi

| | Avanti | Gira | Frena | Altro |
|---|---|---|---|---|
| Un dito | tieni premuto | sposta di lato | sposta in basso | mezzo, visuale, campanello e "va da sé" a schermo |
| Due pollici | un pollice | l'altro pollice | pollice in basso | si può invertire per i mancini |
| Inclinazione | tieni premuto | inclina il telefono | sposta in basso | chiede il permesso |
| Tastiera | W o ↑ | A D o ← → | S o ↓ | 1-5 mezzo, V visuale, Spazio campanello, E va da sé, M mappa, L lavoretti, P cartolina; jetpack: R o Spazio sale, F scende |
| In auto | W, con Maiusc corre | A D | S, poi retromarcia | F sale e scende, Spazio freno a mano, H clacson, T autoradio; sul telefono i pulsanti a destra |
| Gamepad | grilletto destro | levetta sinistra | grilletto sinistro | A campanello, Y va da sé, B visuale; jetpack: dorsali per salire e scendere; auto: Y sale e scende, A freno a mano, levetta sinistra premuta clacson, croce a destra e a sinistra autoradio |

Nelle impostazioni: movimento ridotto, oscillazione della testa, campo visivo, aiuto al manubrio, minimappa, volumi, grafica.

## Vero, stimato, inventato

| | Cosa | Da dove |
|---|---|---|
| **Vero** | Pianta delle case, tracciato e nomi delle strade, ferrovia, torrente, alberi mappati | OpenStreetMap |
| **Vero** | Nome, tipo, indirizzo e posizione di 41 locali (dati del 1° dicembre 2026: qualcuno può aver chiuso o cambiato nome) | OpenStreetMap |
| **Vero** | Altezza di circa 95 edifici su 100 nell'area del giro (90 su 100 contando la periferia sullo sfondo) | Regione Emilia-Romagna, Database Topografico |
| **Vero** | Colore medio dei tetti | ortofoto AGEA 2023 |
| **Vero** | Posizione del sole per data e ora | calcolo astronomico |
| **Stimato** | Porte, archi, finestre e proporzioni di Duomo, Porta, Municipio, Teatro e stazione | ricostruiti a occhio da fotografie con licenza libera |
| **Stimato** | Larghezza di alcune strade, altezze mancanti, alveo dello Stirone, scavo del ponte romano | regole generali |
| **Non c'è** | Rilievo del terreno: la città è piana. Di portici ci sono solo le arcate del Municipio. Mancano la Galleria Montanari e il sottopasso di Via Marconi | nessun dato nel repo |
| **Inventato** | Colori, finestre e portoni delle altre case, altre botteghe, grafica delle insegne, tavolini e arredi, rattoppi, macchie e tombini delle strade, auto e dove sono parcheggiate (senza marca, con targhe che non dicono nulla), persone e abiti, voci e storie, vigili e multe, stazioni radio e i loro brani, lavoretti con paghe e destinazioni (vie vere, mai la porta di un locale vero) | questo progetto |

Le facciate delle case comuni sono plausibili, non fedeli: chi ci abita non riconoscerà la propria finestra.

## Come è fatto

- `js/sim`: mezzi, città, guida automatica, vita, ascolto. Nessuna grafica, provato in Node.
- `js/render`: facciate generate sul telefono dai dati di ogni edificio, in riquadri da 80 m costruiti da worker.
- `js/audio/synth.js`: tutti i suoni e le musiche sono calcolati, nessuna registrazione.
- `blender/`: script che rifanno bici, mani, motorino, monopattino, jetpack e figura (`mezzi.py`), monumenti, arredi, persone, alberi e mezzi:
  `blender -b --factory-startup -P blender/landmarks.py -- duomo`
  Persone e auto sono scolpite in `figures.py` e `cars.py` con gli attrezzi di `sculpt.py`; `life.py -- people` e `-- traffic` le rifanno in circa mezzo minuto ciascuna.
- `scripts/build-data.mjs`, `build-textures.mjs`, `vendor.mjs`: dati, superfici e copia ridotta di three.js.

## Peso e fluidità

- Circa 8,1 MB per il primo giro: è già tutta la città, che poi resta sul telefono.
- Su un Mac M1, finestra da iPhone (390 × 844): circa 5 ms per disegnare un fotogramma su 16,7 disponibili, da 0,6 a
  1,2 milioni di triangoli e 90-165 chiamate di disegno. In terza persona e in volo a 70 m il costo misurato è lo stesso. La risoluzione si adatta da sola.
- Misura del 2 gennaio 2027 su un PC Windows, stessa finestra a densità 2, tre luoghi e cinque atmosfere: con le nuove persone e auto
  da 0,3 a 1,3 milioni di triangoli e 57-175 chiamate di disegno; un fotogramma costa dal 2 al 20% in più di prima, secondo il luogo.
- **Non provato** su un iPhone vero: fluidità, calore, audio e inclinazione vanno verificati lì.

## Crediti

- Dati della mappa © collaboratori di [OpenStreetMap](https://www.openstreetmap.org/copyright), licenza ODbL.
- Altezze: Database Topografico Regionale, Regione Emilia-Romagna, CC BY 4.0. Tetti: ortofoto AGEA 2023 tramite Regione Emilia-Romagna.
- [three.js](https://threejs.org), licenza MIT.
- Fotografie di Wikimedia Commons usate solo per guardare i monumenti: nessuna immagine è nel progetto.
- Modelli, superfici, suoni, musiche e testi sono originali.
