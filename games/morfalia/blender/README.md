# Morfalia: personaggi

## Mimo (modello originale)

`build_mimo.py` costruisce in Blender, senza interfaccia e da una scena vuota, il
protagonista: uno spirito-germoglio di porcellana (testa avorio, due foglie e un
viticcio, fascia intrecciata verde acqua, nucleo ambra che i poteri illuminano,
mani a foglia). Stesse 7 ossa dei personaggi Kenney, sei animazioni proprie.

    blender -b --factory-startup --python games/morfalia/blender/build_mimo.py

Scrive `models/mimo.glb` (2272 triangoli, 114 kB senza compressione). Il gioco lo
carica se c'è; se manca, o con `?mimo=kenney`, usa il Mimo Kenney.

## Personaggi Kenney

Il Prof. Intreccio e i visitatori (e il Mimo di riserva) sono i
[Mini Characters di Kenney](https://kenney.nl/assets/mini-characters), licenza CC0.

Il pacchetto sorgente non è in git. Per rigenerare i modelli:

1. scarica `kenney_mini-characters.zip` dalla pagina sopra e copia `License.txt`
   e la cartella `Models/GLB format` in `blender/kenney/`;
2. in Blender esegui `build_kenney.py` (svuota la scena aperta): crea
   `personaggi.raw.glb` (un solo mesh e una sola texture per personaggio, 7 ossa,
   senza animazioni) e `animazioni.raw.glb` (le 10 clip usate, una volta sola);
3. `node games/morfalia/scripts/pack.mjs` comprime entrambi in `models/` con gltfpack.

Risultato: 9 personaggi da 690-930 triangoli in 99 kB, animazioni in 30 kB
(i 9 file originali con le 32 animazioni ripetute pesano 2,2 MB).
