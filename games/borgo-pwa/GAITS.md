# Camminata e corsa

Apri `art/borgo-gaits.blend` in Blender e scegli l’azione `walk` o `run` nell’Action Editor. Il file contiene lo scheletro di riferimento senza mesh. Ogni ciclo dura 32 fotogrammi. Il fotogramma 33 chiude il ciclo.

Per ricostruire il file Blender e le rotazioni usate dal gioco, modifica il generatore e dalla radice di Borgo esegui

```sh
blender -b -t 2 --python-exit-code 1 -P scripts/blender/build_gaits.py
```

La rigenerazione sovrascrive il file Blender e `src/animation/gaits.json`. Le modifiche manuali al file Blender vanno salvate separatamente.

Il gioco interpola i campioni e li applica ai segmenti del personaggio per conservare vestiti, proporzioni e istanze. Il protagonista avanza nel ciclo in base allo spostamento dopo le collisioni. I residenti usano lo spostamento interpolato e la loro scala. Le comparse con itinerari sceneggiati mantengono le rispettive cadenze. Le pose per bici e gesti continuano a usare la cinematica inversa.

Per una verifica nel gioco, passa dalla camminata alla corsa, urta frontalmente un muro e poi riparti di lato. Ripeti sotto la pioggia e prova a saltare. La posa delle gambe deve tornare a riposo quando il muro arresta il movimento.
