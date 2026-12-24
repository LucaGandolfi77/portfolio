# Modelli

`build_models.py` costruisce tutti i modelli da primitive, con seed fissi, ed
esporta un GLB per modello in `../models/` (circa 350 KB in totale, senza
texture: colori piatti e materiali emissivi).

```bash
blender --background --factory-startup --python blender/build_models.py
```

La palette è scritta in sRGB e convertita in lineare prima dell'export.
Provato con Blender 5.3.
