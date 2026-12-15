# Trasporti di Borgo

La collezione comprende scooter anni Sessanta, ciclomotore anni Ottanta, motocarro, autobus, taxi, furgone, camion dei rifiuti, trattore, bici da corsa, tandem, skateboard e monopattino.

## Come giocare

Avvicinati a un mezzo e premi E per salire o scendere. Usa WASD o le frecce per guidare e Spazio per frenare. B alterna la visuale esterna e quella di bordo. P accende o spegne la radio. In Casa tua → Garage puoi selezionare un mezzo, parcheggiarlo vicino a casa e, per i modelli della collezione, scegliere colore e accessorio. La stazione radio è configurabile per ogni mezzo. I comandi touch esistenti restano disponibili.

La sterzata è progressiva. Le ruote, le sospensioni, le porte e le luci dei modelli articolati rispondono alla guida. Gli indicatori si attivano durante la svolta. La pedalata delle biciclette è legata alla distanza percorsa. Con la riduzione del movimento attiva viene saltata l’animazione di salita e discesa.

## Sorgenti Blender

Il file `art/transport-collection.blend` contiene i dodici modelli originali, con gerarchie per ruote, sterzo, sospensioni, porte, luci e pedali dove applicabili. Per rigenerare il file e l’esportazione GLB dalla radice del progetto

```sh
blender -b -t 2 -P scripts/blender/build_transport.py
```

L’anteprima è in `art/transport-preview.png`. Per rigenerarla dalla radice usa `blender -b art/transport-collection.blend -t 4 -P scripts/blender/preview_transport.py`.

L’esportazione viene salvata in `public/models/transport-collection.glb` e inclusa nella cache offline della PWA. Se il caricamento fallisce, il gioco usa i modelli procedurali di riserva.

## Limiti della simulazione

La guida usa una fisica arcade con collisioni circolari e sospensioni visive. Gli autobus sono guidabili dal posto di guida. Non sono presenti un sistema di salita dei passeggeri o una simulazione meccanica completa dei singoli assi. La radio riproduce brevi sequenze originali sintetizzate localmente.
