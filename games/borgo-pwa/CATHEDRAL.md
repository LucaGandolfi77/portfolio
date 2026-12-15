# Il Duomo e la memoria di San Donnino

Entra nel Duomo da Piazza Duomo nel presente. La guida vicino all’ingresso avvia
il percorso «San Donnino · La memoria del Duomo». Il diario mostra la prossima
tappa. Consulta la guida ai rilievi nella navata laterale destra, scendi da uno
dei due accessi laterali, osserva l’altare della cripta e torna nella navata.
Alla fine scegli la memoria dei capitelli o del pellegrinaggio. La scelta e
l’avanzamento sono conservati nel salvataggio. Gli accessi funzionano anche
prima di iniziare la missione.

## Ricostruzione e riferimenti

La navata e la cripta sono studi artistici percorribili. La pianta generale
riprende le tre navate, i pilastri alternati, le gallerie e le volte della
cattedrale. La cripta è rappresentata con due file di colonne, capitelli,
volte e l’altare che custodisce l’urna. Le dimensioni della navata si ispirano
alle misure pubblicate dalla diocesi. Le geometrie, i colori, la rosa e i
pannelli figurati sono interpretazioni, privi di rilievo metrico sul posto.
La guida presenta i rilievi della facciata, che nella realtà si trovano
all’esterno. Le scale sono rappresentate visivamente e il passaggio tra
ambienti avviene con una breve dissolvenza.

Il racconto distingue la tradizione agiografica dagli elementi documentati.
La posizione e la data del martirio appartengono alla tradizione. Il
sarcofago quattrocentesco è stato trasferito nel 2018 alla Cappella della
Ferrata. Il modello della cripta rappresenta l’urna custodita nell’altare.

Fonti e fotografie consultate

- [Diocesi di Fidenza · L’interno](https://www.diocesifidenza.it/cattedrale/linterno/)
- [Diocesi di Fidenza · La cripta](https://www.diocesifidenza.it/cattedrale/la-cripta/)
- [Diocesi di Fidenza · I bassorilievi](https://www.diocesifidenza.it/cattedrale/i-bassorilievi/)
- [Diocesi di Fidenza · La cattedrale nella storia](https://www.diocesifidenza.it/cattedrale/la-cattedrale-nella-storia/)
- [Museo del Duomo · Antelami a Fidenza](https://www.museoduomofidenza.it/show-item/antelami-a-fidenza/)
- [Wikimedia Commons · Foto storica della cripta di Sailko](https://commons.wikimedia.org/wiki/File:Duomo_di_fidenza,_interno,_cripta,_arca_di_san_donnino.JPG)
  La foto mostra la precedente collocazione dell’arca.
- [Wandering Italy · Fotografie del Duomo](https://www.wanderingitaly.com/places/fidenza.html)

Le fotografie sono riferimenti visivi esterni. Nessuna fotografia è incorporata
nei modelli o distribuita con il gioco.

## File Blender

- `art/fidenza-cattedrale.blend` contiene le radici indipendenti
  `CathedralNave` e `CathedralCrypt`.
- `public/models/fidenza-cattedrale.glb` è l’esportazione per il gioco.
  Il modello viene caricato alla prima visita. In caso di errore rimane
  disponibile la geometria procedurale di riserva.
- `scripts/blender/build_fidenza_cathedral.py` rigenera i modelli.
- `scripts/blender/preview_fidenza_cathedral.py` produce le anteprime
  `art/fidenza-nave-preview.png` e `art/fidenza-crypt-preview.png`.

Dalla radice del progetto

```sh
blender -b -t 2 --python-exit-code 1 -P scripts/blender/build_fidenza_cathedral.py
blender -b art/fidenza-cattedrale.blend -t 4 --python-exit-code 1 -P scripts/blender/preview_fidenza_cathedral.py
```

## Livelli di dettaglio

Il modello ridotto `public/models/fidenza-cattedrale-low.glb` viene usato in
Eco e a distanza in Normale e Alta. Il modello completo viene caricato quando
ci si avvicina al centro della navata o della cripta. I modelli hanno gli stessi
riferimenti di collisione. Uscendo dal Duomo le risorse vengono rilasciate.

Per rigenerare il livello ridotto dopo aver modificato il file Blender

```sh
blender -b art/fidenza-cattedrale.blend -t 2 --python-exit-code 1 -P scripts/blender/build_cathedral_lod.py
```
