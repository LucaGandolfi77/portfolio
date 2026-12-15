# Personalizzazione del protagonista

Il creatore si apre dal comando di personalizzazione nella schermata del titolo. L’armadio di casa continua a offrire le palette degli abiti disponibili. Nel creatore si possono ruotare il modello e passare dalla figura intera al viso.

Il Salone Gelsomino e L’Armadio del Borgo si trovano vicino a Piazza Duomo, agli ingressi con segnaletica sulla mappa. Il salone modifica capelli e barba. La boutique permette di provare i capi e gli accessori. Le scelte si salvano nella partita e si applicano anche al ciclista. Le impostazioni stagionali aggiungono uno strato leggero in primavera, maniche corte in estate, uno strato in autunno e cappotto e sciarpa in inverno.

I residenti generati usano lo stesso rig e una combinazione deterministica derivata dall’identificativo. I personaggi narrativi mantengono i modelli dedicati. I salvataggi precedenti vengono letti con valori predefiniti per i nuovi campi.

## Acconciature Blender

Il file sorgente è `art/character-hair.blend`. Per rigenerarlo dalla radice del progetto

```sh
blender -b -t 2 -P scripts/blender/build_character_hair.py
```

Il comando aggiorna anche `public/models/character-hair.glb`. Il gioco conserva acconciature procedurali di riserva quando il pacchetto non è disponibile. Il rig articolato e i capi sono generati in TypeScript.
